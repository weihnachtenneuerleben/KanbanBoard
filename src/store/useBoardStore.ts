import { create } from 'zustand';
import { Session } from '@supabase/supabase-js';
import {
  Board,
  BoardSummary,
  Column,
  Filter,
  Role,
  Task,
  TaskStatus,
  User,
  UserSettings,
  ViewType,
} from '../types';
import * as repo from '../services/repo';
import { supabase, urlAuthType } from '../services/supabase';
import { htmlToText } from '../utils';

// Default-Ansicht: fest im Code (Entscheidung 2026-07-30).
// "Zurück zum Standard" setzt hierauf zurück.
export const DEFAULT_VIEW_SETTINGS: Required<UserSettings> = {
  view: 'kanban',
  filter: {},
  listGroupByAssignee: false,
};

const LAST_BOARD_KEY = 'kanban_last_board';

interface BoardState {
  // Auth
  session: Session | null;
  authReady: boolean; // getSession abgeschlossen → Login-Screen erst danach zeigen
  passwordRecovery: boolean; // Nutzer kam über Passwort-Reset-Link
  currentUser: User | null;

  // Daten
  users: User[];
  boards: BoardSummary[];
  currentBoard: Board | null;
  currentView: ViewType;
  filter: Filter;
  listGroupByAssignee: boolean;
  isLoading: boolean;
  error: string | null;
  // zählt bei jedem Realtime-Refresh hoch — Komponenten mit eigenem Fetch
  // (z. B. Kommentar-Thread im Modal) laden darüber nach
  realtimeTick: number;

  // Auth actions
  init: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<string | null>;
  updatePassword: (password: string) => Promise<string | null>;

  // Board actions
  selectBoard: (boardId: string) => Promise<void>;
  refresh: () => Promise<void>;
  updateBoardTitle: (title: string) => void;

  // Column actions
  addColumn: (title: string, color?: string) => void;
  updateColumn: (columnId: string, updates: Partial<Column>) => void;
  deleteColumn: (columnId: string) => void;
  reorderColumns: (columns: Column[]) => void;

  // Task actions
  addTask: (task: Omit<Task, 'id' | 'boardId' | 'position' | 'createdAt' | 'updatedAt'>) => void;
  updateTask: (taskId: string, updates: Partial<Task>) => void;
  deleteTask: (taskId: string) => void;
  moveTask: (taskId: string, targetColumnId: string, newPosition: number) => void;
  moveTaskToBoard: (taskId: string) => void;
  moveTaskToBacklog: (taskId: string) => void;

  // User actions
  updateProfile: (
    userId: string,
    updates: { name?: string; color?: string; avatar?: string }
  ) => void;
  setUserRole: (userId: string, role: Role) => void;
  getUser: (userId: string) => User | undefined;

  // View actions (werden pro Nutzer in Supabase gespeichert)
  setView: (view: ViewType) => void;
  setFilter: (filter: Filter) => void;
  setListGroupByAssignee: (value: boolean) => void;
  resetViewSettings: () => void;
  clearError: () => void;

  // Computed
  getFilteredTasks: () => Task[];
  getTasksByColumn: (columnId: string) => Task[];
  getBacklogTasks: () => Task[];
  getActiveTasks: () => Task[];
}

let initialized = false;
let unsubscribeRealtime: (() => void) | null = null;
// invalidiert laufende Board-Fetches, wenn der Nutzer inzwischen gewechselt hat
let boardRequestSeq = 0;
let realtimeTimer: ReturnType<typeof setTimeout> | null = null;
let settingsTimer: ReturnType<typeof setTimeout> | null = null;
let errorTimer: ReturnType<typeof setTimeout> | null = null;

// settings kommen als JSON aus der DB — Date-Felder wiederbeleben
function reviveSettings(settings: UserSettings | null | undefined): Required<UserSettings> {
  if (!settings) return DEFAULT_VIEW_SETTINGS;
  const filter: Filter = { ...(settings.filter ?? {}) };
  if (filter.dateRange) {
    filter.dateRange = {
      start: new Date(filter.dateRange.start),
      end: new Date(filter.dateRange.end),
    };
  }
  return {
    view: settings.view ?? DEFAULT_VIEW_SETTINGS.view,
    filter,
    listGroupByAssignee: settings.listGroupByAssignee ?? false,
  };
}

// ID als Tiebreaker: falls durch parallele Edits Positions-Duplikate entstehen,
// bleibt die Reihenfolge auf allen Clients trotzdem identisch und stabil
const byPosition = (a: { position: number; id: string }, b: { position: number; id: string }) =>
  a.position - b.position || a.id.localeCompare(b.id);

const nextPosition = (items: { position: number }[]) =>
  items.reduce((max, item) => Math.max(max, item.position), -1) + 1;

export const useBoardStore = create<BoardState>((set, get) => {
  // Fehlerbehandlung für alle Schreib-Operationen: optimistisches Update ist
  // schon gesetzt; schlägt das Persistieren fehl → Meldung + Refetch zum Heilen.
  const persist = (op: () => Promise<unknown>) => {
    op().catch((err: unknown) => {
      console.error(err);
      set({ error: err instanceof Error ? err.message : 'Speichern fehlgeschlagen' });
      if (errorTimer) clearTimeout(errorTimer);
      errorTimer = setTimeout(() => set({ error: null }), 8000);
      void get().refresh();
    });
  };

  const saveSettings = (debounceMs = 800) => {
    const { currentUser } = get();
    if (!currentUser) return;
    if (settingsTimer) clearTimeout(settingsTimer);
    settingsTimer = setTimeout(() => {
      const { currentView, filter, listGroupByAssignee, currentUser: user } = get();
      if (!user) return;
      persist(() =>
        repo.saveMySettings(user.id, { view: currentView, filter, listGroupByAssignee })
      );
    }, debounceMs);
  };

  const loadInitialData = async () => {
    const { session } = get();
    if (!session) return;
    set({ isLoading: true, error: null });

    // Realtime VOR den Fetches abonnieren — schlägt der Initial-Load fehl,
    // heilt ihn sonst kein späteres Event
    unsubscribeRealtime?.();
    unsubscribeRealtime = repo.subscribeToChanges(() => {
      if (realtimeTimer) clearTimeout(realtimeTimer);
      realtimeTimer = setTimeout(() => void get().refresh(), 300);
    });

    try {
      const [users, boards] = await Promise.all([repo.fetchProfiles(), repo.fetchBoards()]);
      if (get().session?.user.id !== session.user.id) return; // inzwischen abgemeldet

      const currentUser = users.find(u => u.id === session.user.id) ?? null;
      const settings = reviveSettings(currentUser?.settings);

      const lastBoardId = localStorage.getItem(LAST_BOARD_KEY);
      const boardId = boards.find(b => b.id === lastBoardId)?.id ?? boards[0]?.id;
      const currentBoard = boardId ? await repo.fetchBoard(boardId) : null;
      if (get().session?.user.id !== session.user.id) return;

      set({
        users,
        boards,
        currentUser,
        currentBoard,
        currentView: settings.view,
        filter: settings.filter,
        listGroupByAssignee: settings.listGroupByAssignee,
        isLoading: false,
      });
    } catch (err) {
      console.error(err);
      set({ isLoading: false, error: err instanceof Error ? err.message : 'Laden fehlgeschlagen' });
      // transiente Fehler (Netz weg beim App-Start) automatisch heilen
      setTimeout(() => {
        if (get().session && !get().currentBoard) void loadInitialData();
      }, 5000);
    }
  };

  return {
    session: null,
    authReady: false,
    passwordRecovery: false,
    currentUser: null,
    users: [],
    boards: [],
    currentBoard: null,
    currentView: DEFAULT_VIEW_SETTINGS.view,
    filter: {},
    listGroupByAssignee: false,
    isLoading: false,
    error: null,
    realtimeTick: 0,

    init: async () => {
      if (initialized) return; // React-StrictMode ruft Effekte doppelt auf
      initialized = true;

      // Invite-Links verifizieren als type=invite und feuern nur SIGNED_IN —
      // der Nutzer hat dann noch kein Passwort, also denselben Screen zeigen
      // wie beim Passwort-Reset.
      if (urlAuthType === 'invite' || urlAuthType === 'recovery') {
        set({ passwordRecovery: true });
      }

      supabase.auth.onAuthStateChange((event, session) => {
        const hadSession = !!get().session;
        if (event === 'PASSWORD_RECOVERY') set({ passwordRecovery: true });
        set({ session, authReady: true });
        if (session && !hadSession) void loadInitialData();
        if (!session && hadSession) {
          unsubscribeRealtime?.();
          unsubscribeRealtime = null;
          set({
            currentUser: null,
            users: [],
            boards: [],
            currentBoard: null,
            filter: {},
            currentView: DEFAULT_VIEW_SETTINGS.view,
          });
        }
      });

      const { data } = await supabase.auth.getSession();
      set({ session: data.session, authReady: true });
      if (data.session) await loadInitialData();
    },

    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return error ? error.message : null;
    },

    signOut: async () => {
      await supabase.auth.signOut();
    },

    resetPassword: async email => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      return error ? error.message : null;
    },

    updatePassword: async password => {
      const { error } = await supabase.auth.updateUser({ password });
      if (!error) set({ passwordRecovery: false });
      return error ? error.message : null;
    },

    selectBoard: async boardId => {
      const seq = ++boardRequestSeq; // macht laufende refresh()-Board-Writes ungültig
      localStorage.setItem(LAST_BOARD_KEY, boardId);
      set({ isLoading: true });
      try {
        const board = await repo.fetchBoard(boardId);
        if (seq !== boardRequestSeq) return; // Nutzer hat erneut gewechselt
        set({ currentBoard: board, isLoading: false });
      } catch (err) {
        console.error(err);
        if (seq === boardRequestSeq) {
          set({ isLoading: false, error: 'Board konnte nicht geladen werden' });
        }
      }
    },

    // Stiller Refetch (Realtime / nach Fehlern) — kein Loading-Spinner.
    // Nach den awaits wird geprüft, ob Session und gewähltes Board noch dieselben
    // sind: sonst würde ein alter Snapshot einen Logout oder Board-Wechsel
    // rückgängig machen bzw. fremde Daten nach dem Abmelden zurückschreiben.
    refresh: async () => {
      const { session, currentBoard } = get();
      if (!session) return;
      const boardId = currentBoard?.id ?? null;
      const seq = boardRequestSeq;
      try {
        const [users, boards, board] = await Promise.all([
          repo.fetchProfiles(),
          repo.fetchBoards(),
          boardId ? repo.fetchBoard(boardId) : Promise.resolve(null),
        ]);
        if (get().session?.user.id !== session.user.id) return;

        const currentUser = users.find(u => u.id === session.user.id) ?? null;
        set({ users, boards, currentUser, realtimeTick: get().realtimeTick + 1 });

        // Board nur übernehmen, wenn der Nutzer nicht inzwischen gewechselt hat
        if (seq !== boardRequestSeq || get().currentBoard?.id !== boardId) return;
        if (board) {
          set({ currentBoard: board });
        } else if (boards[0]) {
          // aktuelles Board gelöscht / Zugriff entzogen → aufs erste ausweichen
          const fallback = await repo.fetchBoard(boards[0].id);
          if (seq === boardRequestSeq && get().session?.user.id === session.user.id) {
            set({ currentBoard: fallback });
          }
        } else {
          set({ currentBoard: null });
        }
      } catch (err) {
        console.error('Refresh fehlgeschlagen:', err);
      }
    },

    updateBoardTitle: (title: string) => {
      const { currentBoard, boards } = get();
      if (!currentBoard) return;
      set({
        currentBoard: { ...currentBoard, title },
        boards: boards.map(b => (b.id === currentBoard.id ? { ...b, title } : b)),
      });
      persist(() => repo.updateBoard(currentBoard.id, { title }));
    },

    addColumn: (title, color) => {
      const { currentBoard } = get();
      if (!currentBoard) return;
      const now = new Date();
      const newColumn: Column = {
        id: repo.generateId(),
        boardId: currentBoard.id,
        title,
        color,
        // max+1 statt Anzahl: nach Löschungen wäre die Anzahl eine schon vergebene Position
        position: nextPosition(currentBoard.columns),
        createdAt: now,
        updatedAt: now,
      };
      set({ currentBoard: { ...currentBoard, columns: [...currentBoard.columns, newColumn] } });
      persist(() => repo.createColumn(newColumn));
    },

    updateColumn: (columnId, updates) => {
      const { currentBoard } = get();
      if (!currentBoard) return;
      set({
        currentBoard: {
          ...currentBoard,
          columns: currentBoard.columns.map(col =>
            col.id === columnId ? { ...col, ...updates, updatedAt: new Date() } : col
          ),
        },
      });
      persist(() => repo.updateColumn(columnId, updates));
    },

    deleteColumn: columnId => {
      const { currentBoard } = get();
      if (!currentBoard) return;
      // Nur Tasks dieser Spalte verschwinden (DB: FK cascade).
      // Backlog-Ideen haben keine columnId und bleiben erhalten.
      set({
        currentBoard: {
          ...currentBoard,
          columns: currentBoard.columns.filter(col => col.id !== columnId),
          tasks: currentBoard.tasks.filter(task => task.columnId !== columnId),
        },
      });
      persist(() => repo.deleteColumn(columnId));
    },

    reorderColumns: columns => {
      const { currentBoard } = get();
      if (!currentBoard) return;
      const renumbered = columns.map((col, index) => ({ ...col, position: index }));
      set({ currentBoard: { ...currentBoard, columns: renumbered } });
      persist(() =>
        repo.updateColumnPositions(renumbered.map(c => ({ id: c.id, position: c.position })))
      );
    },

    addTask: taskData => {
      const { currentBoard } = get();
      if (!currentBoard) return;
      const now = new Date();
      // max+1 statt Anzahl: nach Löschungen wäre die Anzahl eine schon vergebene Position
      const position =
        taskData.status === 'active' && taskData.columnId
          ? nextPosition(
              currentBoard.tasks.filter(
                t => t.columnId === taskData.columnId && t.status === 'active'
              )
            )
          : 0;
      const newTask: Task = {
        ...taskData,
        id: repo.generateId(),
        boardId: currentBoard.id,
        position,
        createdAt: now,
        updatedAt: now,
      };
      set({ currentBoard: { ...currentBoard, tasks: [...currentBoard.tasks, newTask] } });
      persist(() => repo.createTask(newTask));
    },

    updateTask: (taskId, updates) => {
      const { currentBoard } = get();
      if (!currentBoard) return;
      set({
        currentBoard: {
          ...currentBoard,
          tasks: currentBoard.tasks.map(task =>
            task.id === taskId ? { ...task, ...updates, updatedAt: new Date() } : task
          ),
        },
      });
      persist(() => repo.updateTask(taskId, updates));
    },

    deleteTask: taskId => {
      const { currentBoard } = get();
      if (!currentBoard) return;
      set({
        currentBoard: {
          ...currentBoard,
          tasks: currentBoard.tasks.filter(task => task.id !== taskId),
        },
      });
      persist(() => repo.deleteTask(taskId));
    },

    moveTask: (taskId, targetColumnId, newPosition) => {
      const { currentBoard } = get();
      if (!currentBoard) return;
      const task = currentBoard.tasks.find(t => t.id === taskId);
      if (!task) return;

      const activeIn = (columnId: string | undefined) =>
        currentBoard.tasks
          .filter(t => t.columnId === columnId && t.status === 'active' && t.id !== taskId)
          .sort(byPosition);

      // Zielspalte: Task einfügen, alles neu durchnummerieren
      const target = activeIn(targetColumnId);
      const clamped = Math.max(0, Math.min(newPosition, target.length));
      const moved: Task = {
        ...task,
        columnId: targetColumnId,
        status: 'active',
        updatedAt: new Date(),
      };
      target.splice(clamped, 0, moved);

      const changes = new Map<string, { columnId?: string; status?: TaskStatus; position: number }>();
      target.forEach((t, index) => {
        if (t.id === taskId) {
          changes.set(t.id, { columnId: targetColumnId, status: 'active', position: index });
        } else if (t.position !== index) {
          changes.set(t.id, { position: index });
        }
      });

      // Quellspalte kompaktieren (Lücken schließen), falls Spaltenwechsel
      if (task.columnId !== targetColumnId) {
        activeIn(task.columnId).forEach((t, index) => {
          if (t.position !== index) changes.set(t.id, { position: index });
        });
      }

      set({
        currentBoard: {
          ...currentBoard,
          tasks: currentBoard.tasks.map(t => {
            const change = changes.get(t.id);
            if (!change) return t;
            return {
              ...t,
              ...change,
              updatedAt: t.id === taskId ? moved.updatedAt : t.updatedAt,
            };
          }),
        },
      });
      persist(() =>
        repo.updateTaskPositions(
          Array.from(changes.entries()).map(([id, change]) => ({ id, ...change }))
        )
      );
    },

    moveTaskToBoard: taskId => {
      const { currentBoard, moveTask } = get();
      if (!currentBoard) return;
      const task = currentBoard.tasks.find(t => t.id === taskId);
      if (!task || task.status === 'active') return;
      const firstColumn = [...currentBoard.columns].sort(byPosition)[0];
      if (!firstColumn) return;
      // ans Ende der ersten Spalte
      const end = currentBoard.tasks.filter(
        t => t.columnId === firstColumn.id && t.status === 'active'
      ).length;
      moveTask(taskId, firstColumn.id, end);
    },

    moveTaskToBacklog: taskId => {
      const { currentBoard } = get();
      if (!currentBoard) return;
      const task = currentBoard.tasks.find(t => t.id === taskId);
      if (!task) return;

      const changes: { id: string; columnId?: string; status?: TaskStatus; position: number }[] = [
        { id: taskId, columnId: undefined, status: 'backlog', position: 0 },
      ];
      // Quellspalte kompaktieren
      currentBoard.tasks
        .filter(t => t.columnId === task.columnId && t.status === 'active' && t.id !== taskId)
        .sort(byPosition)
        .forEach((t, index) => {
          if (t.position !== index) changes.push({ id: t.id, position: index });
        });

      set({
        currentBoard: {
          ...currentBoard,
          tasks: currentBoard.tasks.map(t => {
            const change = changes.find(c => c.id === t.id);
            if (!change) return t;
            return {
              ...t,
              position: change.position,
              ...(t.id === taskId
                ? { status: 'backlog' as const, columnId: undefined, updatedAt: new Date() }
                : {}),
            };
          }),
        },
      });
      persist(() => repo.updateTaskPositions(changes));
    },

    updateProfile: (userId, updates) => {
      const { users, currentUser } = get();
      set({
        users: users.map(u => (u.id === userId ? { ...u, ...updates } : u)),
        currentUser:
          currentUser?.id === userId ? { ...currentUser, ...updates } : currentUser,
      });
      persist(() => repo.updateProfile(userId, updates));
    },

    setUserRole: (userId, role) => {
      const { users } = get();
      set({ users: users.map(u => (u.id === userId ? { ...u, role } : u)) });
      persist(() => repo.setUserRole(userId, role));
    },

    getUser: userId => get().users.find(user => user.id === userId),

    setView: view => {
      set({ currentView: view });
      saveSettings(0);
    },

    setFilter: filter => {
      set({ filter });
      saveSettings(); // debounced — Suchfeld feuert pro Tastendruck
    },

    setListGroupByAssignee: value => {
      set({ listGroupByAssignee: value });
      saveSettings(0);
    },

    resetViewSettings: () => {
      const { currentUser } = get();
      set({
        currentView: DEFAULT_VIEW_SETTINGS.view,
        filter: DEFAULT_VIEW_SETTINGS.filter,
        listGroupByAssignee: DEFAULT_VIEW_SETTINGS.listGroupByAssignee,
      });
      if (settingsTimer) clearTimeout(settingsTimer);
      if (currentUser) persist(() => repo.saveMySettings(currentUser.id, null));
    },

    clearError: () => set({ error: null }),

    getFilteredTasks: () => {
      const { currentBoard, filter } = get();
      if (!currentBoard) return [];

      let tasks = [...currentBoard.tasks];

      if (filter.searchQuery) {
        const query = filter.searchQuery.toLowerCase();
        tasks = tasks.filter(
          task =>
            task.title.toLowerCase().includes(query) ||
            htmlToText(task.description).toLowerCase().includes(query) ||
            htmlToText(task.postText).toLowerCase().includes(query)
        );
      }

      if (filter.priorities && filter.priorities.length > 0) {
        tasks = tasks.filter(task => filter.priorities!.includes(task.priority));
      }

      if (filter.tags && filter.tags.length > 0) {
        tasks = tasks.filter(task => task.tags.some(tag => filter.tags!.includes(tag)));
      }

      if (filter.assigneeIds && filter.assigneeIds.length > 0) {
        tasks = tasks.filter(task =>
          task.assigneeIds.some(id => filter.assigneeIds!.includes(id))
        );
      }

      if (filter.platforms && filter.platforms.length > 0) {
        tasks = tasks.filter(task =>
          task.platforms.some(platform => filter.platforms!.includes(platform))
        );
      }

      if (filter.dateRange) {
        // filtert auf publishDate (Entscheidung: Kalender & Datumsfilter = Veröffentlichung)
        tasks = tasks.filter(task => {
          if (!task.publishDate) return false;
          return (
            task.publishDate >= filter.dateRange!.start &&
            task.publishDate <= filter.dateRange!.end
          );
        });
      }

      return tasks;
    },

    getTasksByColumn: columnId => {
      return get()
        .getFilteredTasks()
        .filter(task => task.columnId === columnId && task.status === 'active')
        .sort(byPosition);
    },

    getBacklogTasks: () => {
      return get()
        .getFilteredTasks()
        .filter(task => task.status === 'backlog')
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },

    getActiveTasks: () => {
      return get()
        .getFilteredTasks()
        .filter(task => task.status === 'active');
    },
  };
});
