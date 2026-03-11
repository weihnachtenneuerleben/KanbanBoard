import { create } from 'zustand';
import { Board, Task, Column, ViewType, Filter, User } from '../types';
import { storageAdapter, createDefaultBoard, generateId } from '../services/storage';

interface BoardState {
  // State
  currentBoard: Board | null;
  currentView: ViewType;
  filter: Filter;
  isLoading: boolean;

  // Board actions
  loadBoard: (boardId: string) => Promise<void>;
  initializeDefaultBoard: () => Promise<void>;
  updateBoardTitle: (title: string) => void;
  
  // Column actions
  addColumn: (title: string, color?: string) => void;
  updateColumn: (columnId: string, updates: Partial<Column>) => void;
  deleteColumn: (columnId: string) => void;
  reorderColumns: (columns: Column[]) => void;
  
  // Task actions
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'position'>) => void;
  updateTask: (taskId: string, updates: Partial<Task>) => void;
  deleteTask: (taskId: string) => void;
  moveTask: (taskId: string, targetColumnId: string, newPosition: number) => void;
  
  // User actions
  addUser: (user: Omit<User, 'id' | 'createdAt'>) => void;
  updateUser: (userId: string, updates: Partial<User>) => void;
  deleteUser: (userId: string) => void;
  getUser: (userId: string) => User | undefined;
  
  // View actions
  setView: (view: ViewType) => void;
  setFilter: (filter: Filter) => void;
  
  // Computed
  getFilteredTasks: () => Task[];
  getTasksByColumn: (columnId: string) => Task[];
  getBacklogTasks: () => Task[];
  getActiveTasks: () => Task[];
  moveTaskToBoard: (taskId: string) => void;
  moveTaskToBacklog: (taskId: string) => void;
}

export const useBoardStore = create<BoardState>((set, get) => ({
  currentBoard: null,
  currentView: 'kanban',
  filter: {},
  isLoading: false,

  loadBoard: async (boardId: string) => {
    set({ isLoading: true });
    try {
      const board = await storageAdapter.getBoard(boardId);
      set({ currentBoard: board, isLoading: false });
    } catch (error) {
      console.error('Failed to load board:', error);
      set({ isLoading: false });
    }
  },

  initializeDefaultBoard: async () => {
    set({ isLoading: true });
    try {
      const boards = await storageAdapter.getAllBoards();
      
      let board: Board;
      if (boards.length === 0) {
        board = createDefaultBoard();
        await storageAdapter.saveBoard(board);
      } else {
        board = boards[0];
      }
      
      set({ currentBoard: board, isLoading: false });
    } catch (error) {
      console.error('Failed to initialize board:', error);
      set({ isLoading: false });
    }
  },

  updateBoardTitle: (title: string) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const updatedBoard = {
      ...currentBoard,
      title,
      updatedAt: new Date(),
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  addColumn: (title: string, color?: string) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const now = new Date();
    const newColumn: Column = {
      id: generateId(),
      title,
      color,
      position: currentBoard.columns.length,
      createdAt: now,
      updatedAt: now,
    };

    const updatedBoard = {
      ...currentBoard,
      columns: [...currentBoard.columns, newColumn],
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  updateColumn: (columnId: string, updates: Partial<Column>) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const now = new Date();
    const updatedBoard = {
      ...currentBoard,
      columns: currentBoard.columns.map(col =>
        col.id === columnId
          ? { ...col, ...updates, updatedAt: now }
          : col
      ),
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  deleteColumn: (columnId: string) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const now = new Date();
    const updatedBoard = {
      ...currentBoard,
      columns: currentBoard.columns.filter(col => col.id !== columnId),
      tasks: currentBoard.tasks.filter(task => task.columnId !== columnId),
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  reorderColumns: (columns: Column[]) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const now = new Date();
    const updatedBoard = {
      ...currentBoard,
      columns: columns.map((col, index) => ({ ...col, position: index })),
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  addTask: (taskData) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const now = new Date();
    const tasksInColumn = currentBoard.tasks.filter(t => t.columnId === taskData.columnId);
    
    const newTask: Task = {
      ...taskData,
      id: generateId(),
      position: tasksInColumn.length,
      createdAt: now,
      updatedAt: now,
    };

    const updatedBoard = {
      ...currentBoard,
      tasks: [...currentBoard.tasks, newTask],
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  updateTask: (taskId: string, updates: Partial<Task>) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const now = new Date();
    const updatedBoard = {
      ...currentBoard,
      tasks: currentBoard.tasks.map(task =>
        task.id === taskId
          ? { ...task, ...updates, updatedAt: now }
          : task
      ),
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  deleteTask: (taskId: string) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const now = new Date();
    const updatedBoard = {
      ...currentBoard,
      tasks: currentBoard.tasks.filter(task => task.id !== taskId),
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  moveTask: (taskId: string, targetColumnId: string, newPosition: number) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const task = currentBoard.tasks.find(t => t.id === taskId);
    if (!task) return;

    const now = new Date();
    const tasksInTargetColumn = currentBoard.tasks
      .filter(t => t.columnId === targetColumnId && t.id !== taskId)
      .sort((a, b) => a.position - b.position);

    tasksInTargetColumn.splice(newPosition, 0, { ...task, columnId: targetColumnId });

    const updatedTasks = currentBoard.tasks.map(t => {
      if (t.id === taskId) {
        return { ...t, columnId: targetColumnId, position: newPosition, updatedAt: now };
      }
      
      if (t.columnId === targetColumnId) {
        const newPos = tasksInTargetColumn.findIndex(task => task.id === t.id);
        return { ...t, position: newPos, updatedAt: now };
      }
      
      return t;
    });

    const updatedBoard = {
      ...currentBoard,
      tasks: updatedTasks,
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  setView: (view: ViewType) => {
    set({ currentView: view });
  },

  setFilter: (filter: Filter) => {
    set({ filter });
  },

  getFilteredTasks: () => {
    const { currentBoard, filter } = get();
    if (!currentBoard) return [];

    let tasks = [...currentBoard.tasks];

    if (filter.searchQuery) {
      const query = filter.searchQuery.toLowerCase();
      tasks = tasks.filter(task =>
        task.title.toLowerCase().includes(query) ||
        task.description.toLowerCase().includes(query) ||
        (task.postText && task.postText.toLowerCase().includes(query))
      );
    }

    if (filter.priorities && filter.priorities.length > 0) {
      tasks = tasks.filter(task => filter.priorities!.includes(task.priority));
    }

    if (filter.tags && filter.tags.length > 0) {
      tasks = tasks.filter(task =>
        task.tags.some(tag => filter.tags!.includes(tag))
      );
    }

    if (filter.assigneeIds && filter.assigneeIds.length > 0) {
      tasks = tasks.filter(task =>
        task.assigneeId && filter.assigneeIds!.includes(task.assigneeId)
      );
    }

    if (filter.platforms && filter.platforms.length > 0) {
      tasks = tasks.filter(task =>
        task.platforms.some(platform => filter.platforms!.includes(platform))
      );
    }

    if (filter.dateRange) {
      tasks = tasks.filter(task => {
        if (!task.dueDate) return false;
        return task.dueDate >= filter.dateRange!.start &&
               task.dueDate <= filter.dateRange!.end;
      });
    }

    return tasks;
  },

  getTasksByColumn: (columnId: string) => {
    const filteredTasks = get().getFilteredTasks();
    return filteredTasks
      .filter(task => task.columnId === columnId && task.status === 'active')
      .sort((a, b) => a.position - b.position);
  },

  getBacklogTasks: () => {
    const filteredTasks = get().getFilteredTasks();
    return filteredTasks
      .filter(task => task.status === 'backlog')
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  },

  getActiveTasks: () => {
    const filteredTasks = get().getFilteredTasks();
    return filteredTasks.filter(task => task.status === 'active');
  },

  moveTaskToBoard: (taskId: string) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const task = currentBoard.tasks.find(t => t.id === taskId);
    if (!task || task.status === 'active') return;

    // Move to first column
    const firstColumn = currentBoard.columns.sort((a, b) => a.position - b.position)[0];
    if (!firstColumn) return;

    const now = new Date();
    const updatedBoard = {
      ...currentBoard,
      tasks: currentBoard.tasks.map(t =>
        t.id === taskId
          ? { ...t, status: 'active' as const, columnId: firstColumn.id, position: 0, updatedAt: now }
          : t
      ),
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  moveTaskToBacklog: (taskId: string) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const now = new Date();
    const updatedBoard = {
      ...currentBoard,
      tasks: currentBoard.tasks.map(t =>
        t.id === taskId
          ? { ...t, status: 'backlog' as const, updatedAt: now }
          : t
      ),
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  addUser: (userData) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const now = new Date();
    const newUser: User = {
      ...userData,
      id: generateId(),
      createdAt: now,
    };

    const updatedBoard = {
      ...currentBoard,
      users: [...currentBoard.users, newUser],
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  updateUser: (userId: string, updates: Partial<User>) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const now = new Date();
    const updatedBoard = {
      ...currentBoard,
      users: currentBoard.users.map(user =>
        user.id === userId ? { ...user, ...updates } : user
      ),
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  deleteUser: (userId: string) => {
    const { currentBoard } = get();
    if (!currentBoard) return;

    const now = new Date();
    const updatedBoard = {
      ...currentBoard,
      users: currentBoard.users.filter(user => user.id !== userId),
      // Remove user assignment from tasks
      tasks: currentBoard.tasks.map(task =>
        task.assigneeId === userId ? { ...task, assigneeId: undefined } : task
      ),
      updatedAt: now,
    };

    set({ currentBoard: updatedBoard });
    storageAdapter.saveBoard(updatedBoard);
  },

  getUser: (userId: string) => {
    const { currentBoard } = get();
    if (!currentBoard) return undefined;
    return currentBoard.users.find(user => user.id === userId);
  },
}));
