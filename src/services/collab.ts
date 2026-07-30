import * as Y from 'yjs';
import {
  applyAwarenessUpdate,
  Awareness,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from 'y-protocols/awareness';
import { supabase } from './supabase';

// Live-Co-Editing für die Rich-Text-Felder eines Tasks: ein Y.Doc pro Session,
// Transport über Supabase Realtime Broadcast + Presence (ein Kanal pro Task),
// kein externer Provider, kein Server.

export interface CollabUser {
  id: string;
  name: string;
  color: string;
}

export interface CollabSession {
  doc: Y.Doc;
  // Form, die CollaborationCaret erwartet (provider.awareness)
  provider: { awareness: Awareness };
  isSeeder: boolean;
  // andere Nutzer im Kanal (ohne mich), fürs UI nach user.id dedupliziert
  onPeersChange: (cb: (peers: CollabUser[]) => void) => void;
  destroy: () => void;
}

// Presence-Payload, den jeder Client trackt
interface PresenceMeta {
  id: string;
  name: string;
  color: string;
  clientId: number;
}

// String.fromCharCode(...ganzesArray) sprengt bei großen Updates den Call-Stack —
// deshalb chunked konvertieren.
const CHUNK_SIZE = 0x8000;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK_SIZE));
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const DEFAULT_SYNC_TIMEOUT_MS = 1500;

// syncTimeoutMs ist nur für Tests injizierbar (dort auf wenige ms verkürzt).
export function createTaskCollabSession(
  taskId: string,
  user: CollabUser,
  syncTimeoutMs: number = DEFAULT_SYNC_TIMEOUT_MS
): Promise<CollabSession> {
  const doc = new Y.Doc();
  const awareness = new Awareness(doc);
  awareness.setLocalStateField('user', { name: user.name, color: user.color });

  const presenceKey = `${user.id}:${doc.clientID}`;

  // Alte Channel-Instanzen zum selben Topic wegräumen (React-StrictMode mountet
  // doppelt; supabase-js dedupliziert per Topic und würde sonst die noch
  // joinende Instanz zurückgeben → 'cannot add presence callbacks' → Fallback)
  (supabase.getChannels?.() ?? [])
    .filter(c => c.topic === `realtime:task-collab:${taskId}`)
    .forEach(c => void supabase.removeChannel(c));

  // ponytail: Broadcast-Kanäle sind für jeden authentifizierten Nutzer joinbar,
  // der die Task-UUID kennt — team-intern akzeptiert. Härtung wären Supabase
  // Private Channels (RLS auf realtime.messages).
  const channel = supabase.channel(`task-collab:${taskId}`, {
    config: {
      broadcast: { self: false },
      presence: { key: presenceKey },
    },
  });

  let destroyed = false;
  let ready = false; // erst ab ready beantworten wir sync-requests
  let syncTimer: ReturnType<typeof setTimeout> | null = null;
  let peersCb: ((peers: CollabUser[]) => void) | null = null;

  const send = (event: string, payload: Record<string, unknown>) => {
    if (destroyed) return;
    void channel.send({ type: 'broadcast', event, payload });
  };

  doc.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin !== 'remote') send('yupdate', { u: toBase64(update) });
  });

  awareness.on(
    'update',
    (
      { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
      origin: unknown
    ) => {
      if (origin === 'remote') return;
      const changed = added.concat(updated).concat(removed);
      send('awareness', { u: toBase64(encodeAwarenessUpdate(awareness, changed)) });
    }
  );

  const notifyPeers = () => {
    if (!peersCb) return;
    const state = channel.presenceState<PresenceMeta>();
    const peers: CollabUser[] = [];
    const seen = new Set<string>();
    for (const [key, metas] of Object.entries(state)) {
      if (key === presenceKey) continue; // ich selbst (dieser Tab)
      for (const meta of metas) {
        // derselbe Mensch in zwei Tabs ist im Kanal doppelt ok,
        // fürs UI aber nach user.id dedupliziert
        if (!meta.id || seen.has(meta.id)) continue;
        seen.add(meta.id);
        peers.push({ id: meta.id, name: meta.name, color: meta.color });
      }
    }
    peersCb(peers);
  };

  const destroy = () => {
    if (destroyed) return; // idempotent
    destroyed = true;
    if (syncTimer) clearTimeout(syncTimer);
    void supabase.removeChannel(channel);
    awareness.destroy();
    doc.destroy();
  };

  const session: CollabSession = {
    doc,
    provider: { awareness },
    isSeeder: false,
    onPeersChange: cb => {
      peersCb = cb;
      notifyPeers();
    },
    destroy,
  };

  return new Promise<CollabSession>((resolve, reject) => {
    let settled = false;
    let attempts = 0;
    let handshakeStarted = false;

    const finish = (isSeeder: boolean) => {
      if (settled || destroyed) return;
      settled = true;
      ready = true;
      session.isSeeder = isSeeder;
      // während des Handshakes aufgelaufene Anfragen jetzt beantworten
      while (pendingSyncRequests.length > 0) {
        answerSyncRequest(pendingSyncRequests.shift()!);
      }
      resolve(session);
    };

    channel.on<{ u: string }>('broadcast', { event: 'yupdate' }, msg => {
      Y.applyUpdate(doc, fromBase64(msg.payload.u), 'remote');
    });

    channel.on<{ u: string }>('broadcast', { event: 'awareness' }, msg => {
      applyAwarenessUpdate(awareness, fromBase64(msg.payload.u), 'remote');
    });

    // Requests, die eintreffen bevor diese Session ready ist, werden gepuffert
    // und nach finish() beantwortet — sonst seedet ein Joiner, dessen einziger
    // Peer selbst noch im Handshake steckt, fälschlich ein zweites Mal.
    const pendingSyncRequests: { sv: string; from: number }[] = [];

    const answerSyncRequest = (req: { sv: string; from: number }) => {
      send('sync-response', {
        to: req.from,
        u: toBase64(Y.encodeStateAsUpdate(doc, fromBase64(req.sv))),
        // eigener State-Vector zurück, damit der Anfragende uns im Gegenzug
        // schickt, was UNS fehlt (bidirektionaler Sync, wichtig nach Reconnect)
        sv: toBase64(Y.encodeStateVector(doc)),
      });
    };

    channel.on<{ sv: string; from: number }>('broadcast', { event: 'sync-request' }, msg => {
      if (!ready) {
        pendingSyncRequests.push(msg.payload);
        return;
      }
      answerSyncRequest(msg.payload);
    });

    channel.on<{ to: number; u: string; sv?: string }>(
      'broadcast',
      { event: 'sync-response' },
      msg => {
        if (msg.payload.to !== doc.clientID) return;
        Y.applyUpdate(doc, fromBase64(msg.payload.u), 'remote');
        // Gegenrichtung: dem Antwortenden schicken, was ihm laut seinem
        // State-Vector fehlt (z. B. unsere Edits aus einer Offline-Phase)
        if (msg.payload.sv) {
          send('yupdate', {
            u: toBase64(Y.encodeStateAsUpdate(doc, fromBase64(msg.payload.sv))),
          });
        }
        finish(false);
      }
    );

    channel.on<PresenceMeta>('presence', { event: 'leave' }, payload => {
      // Awareness-State des Verlassenden sofort entfernen — sonst bleibt sein
      // Cursor bis zum Awareness-Timeout (30 s) stehen
      const gone = payload.leftPresences
        .map(p => p.clientId)
        .filter((id): id is number => typeof id === 'number');
      if (gone.length > 0) removeAwarenessStates(awareness, gone, 'remote');
      notifyPeers();
    });
    channel.on('presence', { event: 'join' }, () => notifyPeers());
    channel.on('presence', { event: 'sync' }, () => notifyPeers());

    const requestSync = () => {
      attempts++;
      send('sync-request', { sv: toBase64(Y.encodeStateVector(doc)), from: doc.clientID });
      syncTimer = setTimeout(onSyncTimeout, syncTimeoutMs);
    };

    const onSyncTimeout = () => {
      if (settled || destroyed) return;
      const clientIds = Object.values(channel.presenceState<PresenceMeta>())
        .flat()
        .map(meta => meta.clientId)
        .filter((id): id is number => typeof id === 'number');
      const others = clientIds.filter(id => id !== doc.clientID);
      // Deterministische Seeder-Wahl: allein im Kanal oder kleinste clientID unter
      // allen Membern → ich seede.
      if (others.length === 0 || (clientIds.length > 0 && Math.min(...clientIds) === doc.clientID)) {
        finish(true);
        return;
      }
      if (attempts >= 4) {
        // Andere sind laut Presence da, antworten aber seit mehreren Runden
        // nicht (Zombie-Peer, z. B. Laptop im Standby) → notfalls selbst seeden,
        // sonst hängt der Nutzer ewig auf "Verbinde…". Restrisiko doppelter
        // Inhalt, falls der Zombie später mit Bestand aufwacht — akzeptiert.
        finish(true);
        return;
      }
      requestSync();
    };

    channel.subscribe(status => {
      if (status === 'SUBSCRIBED') {
        const meta: PresenceMeta = {
          id: user.id,
          name: user.name,
          color: user.color,
          clientId: doc.clientID,
        };
        // Bei JEDEM (Re-)Join: realtime-js trackt Presence nach einem Reconnect
        // nicht von selbst neu — ohne Re-Track verschwindet der Client dauerhaft
        // aus der "Bearbeiten gerade mit"-Anzeige und der Seeder-Wahl.
        void channel.track(meta);
        if (!handshakeStarted) {
          handshakeStarted = true;
          requestSync();
        } else if (ready) {
          // Reconnect: Broadcast puffert nichts — was während der Trennung
          // gesendet wurde, ist weg, und alle Folge-Updates hingen sonst für
          // immer in der Yjs-Pending-Queue. Der Request holt Fehlendes nach,
          // die sv-Gegenrichtung in sync-response bringt unsere Offline-Edits
          // zu den Peers.
          send('sync-request', {
            sv: toBase64(Y.encodeStateVector(doc)),
            from: doc.clientID,
          });
        }
      } else if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && !settled) {
        settled = true;
        destroy();
        reject(new Error(`Collab-Kanal konnte nicht verbunden werden (${status})`));
      }
    });
  });
}
