/* eslint-disable @typescript-eslint/no-explicit-any -- Datei wird durch Supabase-Repo ersetzt */
import { Board, Column } from '../types';

/**
 * Storage abstraction layer
 * Currently uses localStorage, but can be easily replaced with a backend API
 */
export interface StorageAdapter {
  getBoard(boardId: string): Promise<Board | null>;
  saveBoard(board: Board): Promise<void>;
  getAllBoards(): Promise<Board[]>;
  deleteBoard(boardId: string): Promise<void>;
}

class LocalStorageAdapter implements StorageAdapter {
  private readonly STORAGE_KEY = 'kanban_boards';

  async getBoard(boardId: string): Promise<Board | null> {
    const boards = await this.getAllBoards();
    const board = boards.find(b => b.id === boardId);
    
    if (!board) return null;

    // Convert date strings back to Date objects
    return this.deserializeBoard(board);
  }

  async saveBoard(board: Board): Promise<void> {
    const boards = await this.getAllBoards();
    const index = boards.findIndex(b => b.id === board.id);
    
    if (index >= 0) {
      boards[index] = board;
    } else {
      boards.push(board);
    }
    
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(boards));
  }

  async getAllBoards(): Promise<Board[]> {
    const data = localStorage.getItem(this.STORAGE_KEY);
    
    if (!data) {
      return [];
    }
    
    try {
      const boards = JSON.parse(data);
      return boards.map((board: Board) => this.deserializeBoard(board));
    } catch (error) {
      console.error('Failed to parse boards from localStorage:', error);
      return [];
    }
  }

  async deleteBoard(boardId: string): Promise<void> {
    const boards = await this.getAllBoards();
    const filtered = boards.filter(b => b.id !== boardId);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(filtered));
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
        // Ensure backwards compatibility
        status: task.status || 'active',
        platforms: task.platforms || [],
        // Migrate old assignee string to assigneeId
        assigneeId: task.assigneeId || (task.assignee ? undefined : undefined),
      })),
      users: (board.users || []).map((user: any) => ({
        ...user,
        createdAt: new Date(user.createdAt),
      })),
    };
  }
}

// Export a singleton instance
export const storageAdapter: StorageAdapter = new LocalStorageAdapter();

// Helper function to create a default board
export function createDefaultBoard(): Board {
  const now = new Date();
  const boardId = generateId();

  const columns: Column[] = [
    {
      id: generateId(),
      title: 'Idee',
      position: 0,
      color: '#a855f7',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId(),
      title: 'In Bearbeitung',
      position: 1,
      color: '#f59e0b',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId(),
      title: 'Review',
      position: 2,
      color: '#3b82f6',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId(),
      title: 'Bereit zum Posten',
      position: 3,
      color: '#10b981',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId(),
      title: 'Veröffentlicht',
      position: 4,
      color: '#6b7280',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const defaultUsers = [
    {
      id: generateId(),
      name: 'Max Mustermann',
      email: 'max@example.com',
      role: 'Content Creator',
      color: '#3b82f6',
      createdAt: now,
    },
    {
      id: generateId(),
      name: 'Anna Schmidt',
      email: 'anna@example.com',
      role: 'Social Media Manager',
      color: '#ec4899',
      createdAt: now,
    },
  ];

  return {
    id: boardId,
    title: 'Social Media Management',
    description: 'Social Media Content Planung und Verwaltung',
    columns,
    tasks: [],
    users: defaultUsers,
    createdAt: now,
    updatedAt: now,
  };
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
