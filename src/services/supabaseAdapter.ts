import { Board } from '../types';
import { StorageAdapter } from './storage';

/**
 * Supabase Realtime Adapter
 * 
 * SETUP-ANLEITUNG:
 * ================
 * 
 * 1. Supabase Projekt erstellen:
 *    - Gehe zu https://supabase.com/
 *    - Erstelle ein neues Projekt
 *    - Warte bis die Datenbank bereit ist
 * 
 * 2. Supabase SDK installieren:
 *    npm install @supabase/supabase-js
 * 
 * 3. Datenbank Schema erstellen:
 *    In Supabase SQL Editor folgendes ausführen:
 * 
 *    ```sql
 *    CREATE TABLE boards (
 *      id TEXT PRIMARY KEY,
 *      title TEXT NOT NULL,
 *      description TEXT,
 *      columns JSONB NOT NULL,
 *      tasks JSONB NOT NULL,
 *      created_at TIMESTAMP WITH TIME ZONE NOT NULL,
 *      updated_at TIMESTAMP WITH TIME ZONE NOT NULL
 *    );
 * 
 *    -- Enable Row Level Security (RLS)
 *    ALTER TABLE boards ENABLE ROW LEVEL SECURITY;
 * 
 *    -- Allow public read/write (für Entwicklung)
 *    -- ACHTUNG: Für Produktion mit echten Auth-Policies ersetzen!
 *    CREATE POLICY "Allow all" ON boards
 *      FOR ALL USING (true);
 * 
 *    -- Enable Realtime
 *    ALTER PUBLICATION supabase_realtime ADD TABLE boards;
 *    ```
 * 
 * 4. Supabase Konfiguration:
 *    - In Supabase Dashboard: Settings > API
 *    - Kopiere URL und anon key
 *    - Erstelle .env Datei mit:
 *      VITE_SUPABASE_URL=https://xxx.supabase.co
 *      VITE_SUPABASE_ANON_KEY=xxx
 * 
 * 5. Aktiviere diesen Adapter:
 *    In src/services/storage.ts:
 *    - Importiere SupabaseAdapter
 *    - Ersetze: export const storageAdapter = new SupabaseAdapter();
 * 
 * ECHTZEIT-KOLLABORATION:
 * =======================
 * Mit Supabase Realtime sehen alle Nutzer Änderungen sofort!
 * - PostgreSQL Backend (sehr robust)
 * - Echtzeit-Updates über WebSockets
 * - Row Level Security für sichere Daten
 * - Integrierte Authentication
 * 
 * BEISPIEL CODE (auskommentiert, da Supabase noch nicht installiert ist):
 */

/*
import { createClient, RealtimeChannel } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseAnonKey);

export class SupabaseAdapter implements StorageAdapter {
  private channels: Map<string, RealtimeChannel> = new Map();

  async getBoard(boardId: string): Promise<Board | null> {
    const { data, error } = await supabase
      .from('boards')
      .select('*')
      .eq('id', boardId)
      .single();

    if (error || !data) {
      return null;
    }

    return this.deserializeBoard(data);
  }

  async saveBoard(board: Board): Promise<void> {
    const serialized = {
      id: board.id,
      title: board.title,
      description: board.description,
      columns: board.columns,
      tasks: board.tasks,
      created_at: board.createdAt.toISOString(),
      updated_at: board.updatedAt.toISOString(),
    };

    const { error } = await supabase
      .from('boards')
      .upsert(serialized);

    if (error) {
      console.error('Error saving board:', error);
      throw error;
    }
  }

  async getAllBoards(): Promise<Board[]> {
    const { data, error } = await supabase
      .from('boards')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error || !data) {
      return [];
    }

    return data.map(board => this.deserializeBoard(board));
  }

  async deleteBoard(boardId: string): Promise<void> {
    const { error } = await supabase
      .from('boards')
      .delete()
      .eq('id', boardId);

    if (error) {
      console.error('Error deleting board:', error);
      throw error;
    }
  }

  // ECHTZEIT-UPDATES!
  subscribeToBoard(boardId: string, callback: (board: Board | null) => void): () => void {
    const channel = supabase
      .channel(`board:${boardId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'boards',
          filter: `id=eq.${boardId}`,
        },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            callback(null);
          } else {
            callback(this.deserializeBoard(payload.new));
          }
        }
      )
      .subscribe();

    this.channels.set(boardId, channel);

    // Return unsubscribe function
    return () => {
      supabase.removeChannel(channel);
      this.channels.delete(boardId);
    };
  }

  private deserializeBoard(data: any): Board {
    return {
      id: data.id,
      title: data.title,
      description: data.description,
      columns: data.columns.map((col: any) => ({
        ...col,
        createdAt: new Date(col.createdAt),
        updatedAt: new Date(col.updatedAt),
      })),
      tasks: data.tasks.map((task: any) => ({
        ...task,
        createdAt: new Date(task.createdAt),
        updatedAt: new Date(task.updatedAt),
        dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
        publishDate: task.publishDate ? new Date(task.publishDate) : undefined,
        status: task.status || 'active',
        platforms: task.platforms || [],
      })),
      createdAt: new Date(data.created_at),
      updatedAt: new Date(data.updated_at),
    };
  }
}
*/

// Temporärer Platzhalter
export class SupabaseAdapter implements StorageAdapter {
  async getBoard(): Promise<Board | null> {
    throw new Error('Supabase not configured. See supabaseAdapter.ts for setup instructions.');
  }
  async saveBoard(): Promise<void> {
    throw new Error('Supabase not configured. See supabaseAdapter.ts for setup instructions.');
  }
  async getAllBoards(): Promise<Board[]> {
    throw new Error('Supabase not configured. See supabaseAdapter.ts for setup instructions.');
  }
  async deleteBoard(): Promise<void> {
    throw new Error('Supabase not configured. See supabaseAdapter.ts for setup instructions.');
  }
}
