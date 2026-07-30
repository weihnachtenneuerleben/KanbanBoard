import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';

// Fake-Supabase: alle Channels gleichen Namens teilen einen Bus. send() stellt
// asynchron (queueMicrotask) an alle ANDEREN Channels zu — wie broadcast
// { self: false }. Presence ist auf track()/presenceState()/join/leave/sync
// vereinfacht.
vi.mock('./supabase', () => {
  type Msg = Record<string, unknown>;
  type Handler = { type: string; event: string; cb: (msg: Msg) => void };

  const buses = new Map<string, Set<FakeChannel>>();

  class FakeChannel {
    handlers: Handler[] = [];
    tracked: Msg | null = null;
    presenceKey: string;

    constructor(
      public name: string,
      config?: { config?: { presence?: { key?: string } } }
    ) {
      this.presenceKey = config?.config?.presence?.key ?? String(Math.random());
    }

    private bus(): Set<FakeChannel> {
      let bus = buses.get(this.name);
      if (!bus) {
        bus = new Set();
        buses.set(this.name, bus);
      }
      return bus;
    }

    private deliverToOthers(type: string, event: string, msg: Msg) {
      queueMicrotask(() => {
        for (const ch of this.bus()) {
          if (ch === this) continue;
          for (const h of [...ch.handlers]) {
            if (h.type === type && h.event === event) h.cb(msg);
          }
        }
      });
    }

    on(type: string, filter: { event: string }, cb: (msg: Msg) => void): FakeChannel {
      this.handlers.push({ type, event: filter.event, cb });
      return this;
    }

    subscribe(cb?: (status: string) => void): FakeChannel {
      this.bus().add(this);
      queueMicrotask(() => cb?.('SUBSCRIBED'));
      return this;
    }

    send(msg: { type: string; event: string; payload: Msg }): Promise<string> {
      if (this.bus().has(this)) {
        this.deliverToOthers('broadcast', msg.event, {
          type: 'broadcast',
          event: msg.event,
          payload: msg.payload,
        });
      }
      return Promise.resolve('ok');
    }

    track(payload: Msg): Promise<string> {
      this.tracked = payload;
      this.deliverToOthers('presence', 'join', {
        event: 'join',
        key: this.presenceKey,
        currentPresences: [payload],
        newPresences: [payload],
      });
      this.deliverToOthers('presence', 'sync', {});
      return Promise.resolve('ok');
    }

    presenceState(): Record<string, Msg[]> {
      const state: Record<string, Msg[]> = {};
      for (const ch of this.bus()) {
        if (ch.tracked) state[ch.presenceKey] = [{ presence_ref: 'ref', ...ch.tracked }];
      }
      return state;
    }

    remove() {
      const bus = this.bus();
      if (!bus.has(this)) return;
      bus.delete(this);
      const left = this.tracked;
      if (!left) return;
      queueMicrotask(() => {
        for (const ch of bus) {
          for (const h of [...ch.handlers]) {
            if (h.type === 'presence' && h.event === 'leave') {
              h.cb({
                event: 'leave',
                key: this.presenceKey,
                currentPresences: [],
                leftPresences: [left],
              });
            }
          }
        }
      });
    }
  }

  return {
    supabase: {
      channel: (name: string, config?: { config?: { presence?: { key?: string } } }) =>
        new FakeChannel(name, config),
      removeChannel: (ch: FakeChannel) => {
        ch.remove();
        return Promise.resolve('ok');
      },
      __busSize: (name: string) => buses.get(name)?.size ?? 0,
    },
  };
});

import { supabase } from './supabase';
import { createTaskCollabSession } from './collab';

const busSize = (name: string) =>
  (supabase as unknown as { __busSize: (name: string) => number }).__busSize(name);

const userA = { id: 'user-a', name: 'Anna', color: '#ef4444' };
const userB = { id: 'user-b', name: 'Ben', color: '#3b82f6' };

// Kurzer echter Timeout statt Fake-Timern — die Microtask/Timer-Verzahnung des
// Handshakes ist so deutlich robuster zu testen.
const SYNC_TIMEOUT_MS = 30;

const tick = () => new Promise(resolve => setTimeout(resolve, 5));

describe('createTaskCollabSession', () => {
  it('erste Session allein im Kanal wird Seeder', async () => {
    const session = await createTaskCollabSession('task-a', userA, SYNC_TIMEOUT_MS);
    expect(session.isSeeder).toBe(true);
    session.destroy();
  });

  it('zweite Session synct den Stand der ersten (beide Richtungen)', async () => {
    const s1 = await createTaskCollabSession('task-b', userA, SYNC_TIMEOUT_MS);
    s1.doc.getXmlFragment('postText').insert(0, [new Y.XmlText('Hallo von A')]);

    const s2 = await createTaskCollabSession('task-b', userB, SYNC_TIMEOUT_MS);
    expect(s2.isSeeder).toBe(false);
    expect(s2.doc.getXmlFragment('postText').toString()).toContain('Hallo von A');

    // umgekehrt: B schreibt nach dem Sync, A sieht es
    s2.doc.getXmlFragment('description').insert(0, [new Y.XmlText('Notiz von B')]);
    await tick();
    expect(s1.doc.getXmlFragment('description').toString()).toContain('Notiz von B');

    s1.destroy();
    s2.destroy();
  });

  it('Live-Updates nach beidseitigem Ready kommen an', async () => {
    const s1 = await createTaskCollabSession('task-c', userA, SYNC_TIMEOUT_MS);
    const s2 = await createTaskCollabSession('task-c', userB, SYNC_TIMEOUT_MS);

    s1.doc.getXmlFragment('postText').insert(0, [new Y.XmlText('live getippt')]);
    await tick();
    expect(s2.doc.getXmlFragment('postText').toString()).toContain('live getippt');

    s1.destroy();
    s2.destroy();
  });

  it('destroy entfernt den Channel und ist idempotent', async () => {
    const s1 = await createTaskCollabSession('task-d', userA, SYNC_TIMEOUT_MS);
    const s2 = await createTaskCollabSession('task-d', userB, SYNC_TIMEOUT_MS);
    expect(busSize('task-collab:task-d')).toBe(2);

    s1.destroy();
    expect(busSize('task-collab:task-d')).toBe(1);
    expect(() => s1.destroy()).not.toThrow();
    expect(busSize('task-collab:task-d')).toBe(1);

    s2.destroy();
    expect(busSize('task-collab:task-d')).toBe(0);
  });
});
