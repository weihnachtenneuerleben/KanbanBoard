import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Board, Column, Task } from '../types';

vi.mock('../services/supabase', () => ({ supabase: {} }));

vi.mock('../services/repo', () => {
  let counter = 0;
  return {
    generateId: vi.fn(() => `id-${counter++}`),
    createTask: vi.fn(async () => {}),
    updateTask: vi.fn(async () => {}),
    deleteTask: vi.fn(async () => {}),
    updateTaskPositions: vi.fn(async () => {}),
    createColumn: vi.fn(async () => {}),
    updateColumn: vi.fn(async () => {}),
    deleteColumn: vi.fn(async () => {}),
    updateColumnPositions: vi.fn(async () => {}),
    updateBoard: vi.fn(async () => {}),
    updateProfile: vi.fn(async () => {}),
    setUserRole: vi.fn(async () => {}),
    saveMySettings: vi.fn(async () => {}),
    fetchProfiles: vi.fn(async () => []),
    fetchBoards: vi.fn(async () => []),
    fetchBoard: vi.fn(async () => null),
    subscribeToChanges: vi.fn(() => () => {}),
  };
});

import * as repo from '../services/repo';
import { useBoardStore } from './useBoardStore';

const NOW = new Date('2026-07-01T10:00:00Z');

function makeTask(overrides: Partial<Task> & { id: string }): Task {
  return {
    boardId: 'b1',
    columnId: 'c1',
    status: 'active',
    title: 'Task',
    description: '',
    priority: 'medium',
    tags: [],
    hashtags: [],
    platforms: [],
    mediaUrls: [],
    assigneeIds: [],
    position: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function makeColumn(id: string, position: number): Column {
  return { id, boardId: 'b1', title: id, position, createdAt: NOW, updatedAt: NOW };
}

function makeBoard(columns: Column[], tasks: Task[]): Board {
  return { id: 'b1', title: 'Board', columns, tasks, createdAt: NOW, updatedAt: NOW };
}

function tasksIn(columnId: string): Task[] {
  return useBoardStore
    .getState()
    .currentBoard!.tasks.filter(t => t.columnId === columnId && t.status === 'active')
    .sort((a, b) => a.position - b.position);
}

function findTask(taskId: string): Task {
  const task = useBoardStore.getState().currentBoard!.tasks.find(t => t.id === taskId);
  expect(task).toBeDefined();
  return task!;
}

// Positionen 0..n-1, lückenlos, ohne Duplikate
function expectCompact(tasks: Task[], ids: string[]): void {
  expect(tasks.map(t => t.id)).toEqual(ids);
  expect(tasks.map(t => t.position)).toEqual(ids.map((_, i) => i));
}

beforeEach(() => {
  vi.clearAllMocks();
  useBoardStore.setState({
    currentBoard: null,
    users: [],
    currentUser: null,
    filter: {},
    error: null,
  });
});

describe('moveTask', () => {
  it('über Spalten: kompaktiert Quelle und Ziel, persistiert die Änderungen', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        [makeColumn('c1', 0), makeColumn('c2', 1)],
        [
          makeTask({ id: 'a0', columnId: 'c1', position: 0 }),
          makeTask({ id: 'a1', columnId: 'c1', position: 1 }),
          makeTask({ id: 'a2', columnId: 'c1', position: 2 }),
          makeTask({ id: 'b0', columnId: 'c2', position: 0 }),
        ]
      ),
    });

    useBoardStore.getState().moveTask('a1', 'c2', 0);

    expectCompact(tasksIn('c1'), ['a0', 'a2']);
    expectCompact(tasksIn('c2'), ['a1', 'b0']);
    const moved = findTask('a1');
    expect(moved.columnId).toBe('c2');
    expect(moved.status).toBe('active');
    expect(moved.position).toBe(0);

    expect(repo.updateTaskPositions).toHaveBeenCalledTimes(1);
    const payload = vi.mocked(repo.updateTaskPositions).mock.calls[0][0];
    expect(payload).toHaveLength(3);
    expect(payload).toEqual(
      expect.arrayContaining([
        { id: 'a1', columnId: 'c2', status: 'active', position: 0 },
        { id: 'b0', position: 1 },
        { id: 'a2', position: 1 },
      ])
    );
  });

  it('innerhalb einer Spalte: Positionen konsistent, keine Duplikate', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        [makeColumn('c1', 0)],
        [
          makeTask({ id: 'a0', columnId: 'c1', position: 0 }),
          makeTask({ id: 'a1', columnId: 'c1', position: 1 }),
          makeTask({ id: 'a2', columnId: 'c1', position: 2 }),
        ]
      ),
    });

    useBoardStore.getState().moveTask('a0', 'c1', 2);

    expectCompact(tasksIn('c1'), ['a1', 'a2', 'a0']);
    const positions = tasksIn('c1').map(t => t.position);
    expect(new Set(positions).size).toBe(positions.length);
  });
});

describe('moveTaskToBacklog', () => {
  it('setzt status backlog + columnId undefined und kompaktiert die Quellspalte', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        [makeColumn('c1', 0)],
        [
          makeTask({ id: 'a0', columnId: 'c1', position: 0 }),
          makeTask({ id: 'a1', columnId: 'c1', position: 1 }),
          makeTask({ id: 'a2', columnId: 'c1', position: 2 }),
        ]
      ),
    });

    useBoardStore.getState().moveTaskToBacklog('a1');

    const moved = findTask('a1');
    expect(moved.status).toBe('backlog');
    expect(moved.columnId).toBeUndefined();
    expectCompact(tasksIn('c1'), ['a0', 'a2']);
  });
});

describe('moveTaskToBoard', () => {
  it('setzt den Backlog-Task ans Ende der ersten Spalte', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        // c2 zuerst im Array, aber c1 hat position 0 → c1 ist die erste Spalte
        [makeColumn('c2', 1), makeColumn('c1', 0)],
        [
          makeTask({ id: 'a0', columnId: 'c1', position: 0 }),
          makeTask({ id: 'a1', columnId: 'c1', position: 1 }),
          makeTask({ id: 'bk1', columnId: undefined, status: 'backlog', position: 0 }),
        ]
      ),
    });

    useBoardStore.getState().moveTaskToBoard('bk1');

    const moved = findTask('bk1');
    expect(moved.status).toBe('active');
    expect(moved.columnId).toBe('c1');
    expect(moved.position).toBe(2); // Anzahl aktiver Tasks vor dem Verschieben
    expectCompact(tasksIn('c1'), ['a0', 'a1', 'bk1']);
  });
});

describe('deleteColumn', () => {
  it('entfernt aktive Tasks der Spalte, Backlog-Tasks bleiben', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        [makeColumn('c1', 0), makeColumn('c2', 1)],
        [
          makeTask({ id: 'a0', columnId: 'c1', position: 0 }),
          makeTask({ id: 'a1', columnId: 'c1', position: 1 }),
          makeTask({ id: 'b0', columnId: 'c2', position: 0 }),
          makeTask({ id: 'bk1', columnId: undefined, status: 'backlog', position: 0 }),
        ]
      ),
    });

    useBoardStore.getState().deleteColumn('c1');

    const board = useBoardStore.getState().currentBoard!;
    expect(board.columns.map(c => c.id)).toEqual(['c2']);
    expect(board.tasks.map(t => t.id).sort()).toEqual(['b0', 'bk1']);
  });
});

describe('addTask', () => {
  type TaskInput = Omit<Task, 'id' | 'boardId' | 'position' | 'createdAt' | 'updatedAt'>;
  const makeTaskInput = (overrides: Partial<TaskInput> = {}): TaskInput => ({
    status: 'active',
    title: 'Neu',
    description: '',
    priority: 'medium',
    tags: [],
    hashtags: [],
    platforms: [],
    mediaUrls: [],
    assigneeIds: [],
    ...overrides,
  });

  it('aktiver Task: position = Anzahl aktiver Tasks in der Zielspalte', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        [makeColumn('c1', 0)],
        [
          makeTask({ id: 'a0', columnId: 'c1', position: 0 }),
          makeTask({ id: 'a1', columnId: 'c1', position: 1 }),
        ]
      ),
    });

    useBoardStore.getState().addTask(makeTaskInput({ columnId: 'c1' }));

    const board = useBoardStore.getState().currentBoard!;
    const added = board.tasks.find(t => t.title === 'Neu')!;
    expect(added.position).toBe(2);
    expect(added.boardId).toBe('b1');
    expect(added.id).toMatch(/^id-\d+$/); // aus repo.generateId
    expect(repo.createTask).toHaveBeenCalledTimes(1);
  });

  it('Backlog-Task ohne columnId bekommt position 0', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        [makeColumn('c1', 0)],
        [makeTask({ id: 'a0', columnId: 'c1', position: 0 })]
      ),
    });

    useBoardStore.getState().addTask(makeTaskInput({ status: 'backlog', columnId: undefined }));

    const added = useBoardStore.getState().currentBoard!.tasks.find(t => t.title === 'Neu')!;
    expect(added.position).toBe(0);
    expect(added.columnId).toBeUndefined();
  });

  it('nach Löschung: position = max+1, keine Duplikat-Position', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        [makeColumn('c1', 0)],
        [
          makeTask({ id: 'a0', columnId: 'c1', position: 0 }),
          makeTask({ id: 'a1', columnId: 'c1', position: 1 }),
          makeTask({ id: 'a2', columnId: 'c1', position: 2 }),
        ]
      ),
    });

    useBoardStore.getState().deleteTask('a1');
    useBoardStore.getState().addTask(makeTaskInput({ columnId: 'c1' }));

    const added = useBoardStore.getState().currentBoard!.tasks.find(t => t.title === 'Neu')!;
    expect(added.position).toBe(3); // max(0,2)+1 — nicht Anzahl (wäre Duplikat von a2)
    const positions = tasksIn('c1').map(t => t.position);
    expect(new Set(positions).size).toBe(positions.length);
  });
});

describe('addColumn', () => {
  it('nach Löschung: position = max+1, keine Duplikat-Position', () => {
    useBoardStore.setState({
      currentBoard: makeBoard([makeColumn('c0', 0), makeColumn('c1', 1), makeColumn('c2', 2)], []),
    });

    useBoardStore.getState().deleteColumn('c1');
    useBoardStore.getState().addColumn('Neu');

    const columns = useBoardStore.getState().currentBoard!.columns;
    const added = columns.find(c => c.title === 'Neu')!;
    expect(added.position).toBe(3); // max(0,2)+1 — nicht Anzahl (wäre Duplikat von c2)
    const positions = columns.map(c => c.position);
    expect(new Set(positions).size).toBe(positions.length);
    expect(repo.createColumn).toHaveBeenCalledTimes(1);
  });
});

describe('getTasksByColumn', () => {
  it('gleiche position: stabil nach id sortiert', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        [makeColumn('c1', 0)],
        [
          // z9 zuerst im Array — ohne id-Tiebreaker bliebe die Array-Reihenfolge
          makeTask({ id: 'z9', columnId: 'c1', position: 0 }),
          makeTask({ id: 'a1', columnId: 'c1', position: 0 }),
        ]
      ),
    });

    expect(useBoardStore.getState().getTasksByColumn('c1').map(t => t.id)).toEqual(['a1', 'z9']);
  });
});

describe('getFilteredTasks', () => {
  it('searchQuery findet Text im HTML-postText', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        [makeColumn('c1', 0)],
        [
          makeTask({ id: 'a0', postText: '<p>Hallo <strong>Welt</strong></p>' }),
          makeTask({ id: 'a1', position: 1, postText: '<p>Nichts davon</p>' }),
        ]
      ),
      filter: { searchQuery: 'welt' },
    });

    expect(useBoardStore.getState().getFilteredTasks().map(t => t.id)).toEqual(['a0']);
  });

  it('assigneeIds-Filter matcht bei Überschneidung', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        [makeColumn('c1', 0)],
        [
          makeTask({ id: 'a0', assigneeIds: ['u1', 'u2'] }),
          makeTask({ id: 'a1', position: 1, assigneeIds: ['u3'] }),
          makeTask({ id: 'a2', position: 2, assigneeIds: [] }),
        ]
      ),
      filter: { assigneeIds: ['u2'] },
    });

    expect(useBoardStore.getState().getFilteredTasks().map(t => t.id)).toEqual(['a0']);
  });

  it('dateRange filtert auf publishDate, nicht dueDate', () => {
    useBoardStore.setState({
      currentBoard: makeBoard(
        [makeColumn('c1', 0)],
        [
          // publishDate im Bereich, dueDate außerhalb → drin
          makeTask({
            id: 'a0',
            publishDate: new Date('2026-07-15'),
            dueDate: new Date('2026-08-01'),
          }),
          // publishDate außerhalb, dueDate im Bereich → raus
          makeTask({
            id: 'a1',
            position: 1,
            publishDate: new Date('2026-08-01'),
            dueDate: new Date('2026-07-15'),
          }),
          // kein publishDate → raus
          makeTask({ id: 'a2', position: 2, dueDate: new Date('2026-07-15') }),
        ]
      ),
      filter: { dateRange: { start: new Date('2026-07-10'), end: new Date('2026-07-20') } },
    });

    expect(useBoardStore.getState().getFilteredTasks().map(t => t.id)).toEqual(['a0']);
  });
});
