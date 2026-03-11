import { Board } from '../types';
import { StorageAdapter } from './storage';

/**
 * Firebase Realtime Database Adapter
 * 
 * SETUP-ANLEITUNG:
 * ================
 * 
 * 1. Firebase Projekt erstellen:
 *    - Gehe zu https://console.firebase.google.com/
 *    - Erstelle ein neues Projekt
 *    - Aktiviere "Realtime Database" in der Firebase Console
 * 
 * 2. Firebase SDK installieren:
 *    npm install firebase
 * 
 * 3. Firebase Konfiguration:
 *    - In Firebase Console: Projekt-Einstellungen > Allgemein
 *    - Kopiere die Firebase Config
 *    - Erstelle eine .env Datei mit:
 *      VITE_FIREBASE_API_KEY=...
 *      VITE_FIREBASE_AUTH_DOMAIN=...
 *      VITE_FIREBASE_DATABASE_URL=...
 *      VITE_FIREBASE_PROJECT_ID=...
 *      VITE_FIREBASE_STORAGE_BUCKET=...
 *      VITE_FIREBASE_MESSAGING_SENDER_ID=...
 *      VITE_FIREBASE_APP_ID=...
 * 
 * 4. Aktiviere diesen Adapter:
 *    In src/services/storage.ts:
 *    - Importiere FirebaseAdapter
 *    - Ersetze: export const storageAdapter = new FirebaseAdapter();
 * 
 * ECHTZEIT-KOLLABORATION:
 * =======================
 * Mit Firebase Realtime Database sehen alle Nutzer Änderungen sofort!
 * - Wenn User A einen Task bearbeitet, sieht User B die Änderung live
 * - Keine Seiten-Neuladen notwendig
 * - Perfekt für Team-Collaboration
 * 
 * BEISPIEL CODE (auskommentiert, da Firebase noch nicht installiert ist):
 */

/*
import { initializeApp } from 'firebase/app';
import { 
  getDatabase, 
  ref, 
  set, 
  get, 
  remove,
  onValue,
  off
} from 'firebase/database';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

export class FirebaseAdapter implements StorageAdapter {
  private listeners: Map<string, (board: Board | null) => void> = new Map();

  async getBoard(boardId: string): Promise<Board | null> {
    const boardRef = ref(database, `boards/${boardId}`);
    const snapshot = await get(boardRef);
    
    if (!snapshot.exists()) {
      return null;
    }

    return this.deserializeBoard(snapshot.val());
  }

  async saveBoard(board: Board): Promise<void> {
    const boardRef = ref(database, `boards/${board.id}`);
    await set(boardRef, board);
  }

  async getAllBoards(): Promise<Board[]> {
    const boardsRef = ref(database, 'boards');
    const snapshot = await get(boardsRef);
    
    if (!snapshot.exists()) {
      return [];
    }

    const boards: Board[] = [];
    snapshot.forEach((childSnapshot) => {
      boards.push(this.deserializeBoard(childSnapshot.val()));
    });
    
    return boards;
  }

  async deleteBoard(boardId: string): Promise<void> {
    const boardRef = ref(database, `boards/${boardId}`);
    await remove(boardRef);
  }

  // ECHTZEIT-UPDATES!
  // Diese Methode kannst du im Store verwenden, um live Updates zu empfangen
  subscribeToBoard(boardId: string, callback: (board: Board | null) => void): () => void {
    const boardRef = ref(database, `boards/${boardId}`);
    
    const listener = (snapshot: any) => {
      if (snapshot.exists()) {
        callback(this.deserializeBoard(snapshot.val()));
      } else {
        callback(null);
      }
    };

    onValue(boardRef, listener);
    this.listeners.set(boardId, listener);

    // Return unsubscribe function
    return () => {
      off(boardRef, 'value', listener);
      this.listeners.delete(boardId);
    };
  }

  private deserializeBoard(board: any): Board {
    return {
      ...board,
      createdAt: new Date(board.createdAt),
      updatedAt: new Date(board.updatedAt),
      columns: board.columns.map((col: any) => ({
        ...col,
        createdAt: new Date(col.createdAt),
        updatedAt: new Date(col.updatedAt),
      })),
      tasks: board.tasks.map((task: any) => ({
        ...task,
        createdAt: new Date(task.createdAt),
        updatedAt: new Date(task.updatedAt),
        dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
        publishDate: task.publishDate ? new Date(task.publishDate) : undefined,
        status: task.status || 'active',
        platforms: task.platforms || [],
      })),
    };
  }
}
*/

// Temporärer Platzhalter
export class FirebaseAdapter implements StorageAdapter {
  async getBoard(): Promise<Board | null> {
    throw new Error('Firebase not configured. See firebaseAdapter.ts for setup instructions.');
  }
  async saveBoard(): Promise<void> {
    throw new Error('Firebase not configured. See firebaseAdapter.ts for setup instructions.');
  }
  async getAllBoards(): Promise<Board[]> {
    throw new Error('Firebase not configured. See firebaseAdapter.ts for setup instructions.');
  }
  async deleteBoard(): Promise<void> {
    throw new Error('Firebase not configured. See firebaseAdapter.ts for setup instructions.');
  }
}
