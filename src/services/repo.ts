import { supabase } from './supabase';
import {
  Board,
  BoardSummary,
  Column,
  Comment,
  ProfileComment,
  Role,
  Task,
  User,
  UserSettings,
} from '../types';

export function generateId(): string {
  return crypto.randomUUID();
}

// ---------------------------------------------------------------------------
// Row-Mapper (snake_case DB ↔ camelCase Frontend)
// ---------------------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase-Rows sind untypisiert */

function taskFromRow(row: any): Task {
  return {
    id: row.id,
    boardId: row.board_id,
    columnId: row.column_id ?? undefined,
    status: row.status,
    title: row.title,
    description: row.description ?? '',
    postText: row.post_text ?? undefined,
    color: row.color ?? undefined,
    priority: row.priority,
    publishDate: row.publish_date ? new Date(row.publish_date) : undefined,
    dueDate: row.due_date ? new Date(row.due_date) : undefined,
    tags: row.tags ?? [],
    hashtags: row.hashtags ?? [],
    platforms: row.platforms ?? [],
    mediaUrls: row.media_urls ?? [],
    assigneeIds: (row.task_assignees ?? []).map((a: any) => a.user_id),
    position: row.position,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function taskToRow(task: Partial<Task>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if ('boardId' in task) row.board_id = task.boardId;
  if ('columnId' in task) row.column_id = task.columnId ?? null;
  if ('status' in task) row.status = task.status;
  if ('title' in task) row.title = task.title;
  if ('description' in task) row.description = task.description;
  if ('postText' in task) row.post_text = task.postText ?? null;
  if ('color' in task) row.color = task.color ?? null;
  if ('priority' in task) row.priority = task.priority;
  if ('publishDate' in task) row.publish_date = task.publishDate?.toISOString() ?? null;
  if ('dueDate' in task) row.due_date = task.dueDate?.toISOString() ?? null;
  if ('tags' in task) row.tags = task.tags;
  if ('hashtags' in task) row.hashtags = task.hashtags;
  if ('platforms' in task) row.platforms = task.platforms;
  if ('mediaUrls' in task) row.media_urls = task.mediaUrls;
  if ('position' in task) row.position = task.position;
  return row;
}

function columnFromRow(row: any): Column {
  return {
    id: row.id,
    boardId: row.board_id,
    title: row.title,
    color: row.color ?? undefined,
    position: row.position,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function userFromRow(row: any): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    color: row.color,
    avatar: row.avatar_url ?? undefined,
    settings: row.settings ?? null,
    createdAt: new Date(row.created_at),
  };
}

function commentFromRow(row: any): Comment {
  return {
    id: row.id,
    taskId: row.task_id,
    authorId: row.author_id ?? undefined,
    text: row.text,
    createdAt: new Date(row.created_at),
  };
}

function profileCommentFromRow(row: any): ProfileComment {
  return {
    id: row.id,
    profileId: row.profile_id,
    authorId: row.author_id ?? undefined,
    text: row.text,
    createdAt: new Date(row.created_at),
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */

function fail(context: string, error: { message: string } | null): never {
  throw new Error(`${context}: ${error?.message ?? 'unbekannter Fehler'}`);
}

// ---------------------------------------------------------------------------
// Boards
// ---------------------------------------------------------------------------

export async function fetchBoards(): Promise<BoardSummary[]> {
  const { data, error } = await supabase
    .from('boards')
    .select('id, title, description')
    .order('created_at');
  if (error) fail('Boards laden', error);
  return (data ?? []).map(b => ({
    id: b.id,
    title: b.title,
    description: b.description ?? undefined,
  }));
}

export async function fetchBoard(boardId: string): Promise<Board | null> {
  const [boardRes, columnsRes, tasksRes] = await Promise.all([
    supabase.from('boards').select('*').eq('id', boardId).maybeSingle(),
    supabase.from('columns').select('*').eq('board_id', boardId).order('position'),
    supabase.from('tasks').select('*, task_assignees(user_id)').eq('board_id', boardId).order('position'),
  ]);
  if (boardRes.error) fail('Board laden', boardRes.error);
  if (!boardRes.data) return null;
  if (columnsRes.error) fail('Spalten laden', columnsRes.error);
  if (tasksRes.error) fail('Tasks laden', tasksRes.error);

  return {
    id: boardRes.data.id,
    title: boardRes.data.title,
    description: boardRes.data.description ?? undefined,
    columns: (columnsRes.data ?? []).map(columnFromRow),
    tasks: (tasksRes.data ?? []).map(taskFromRow),
    createdAt: new Date(boardRes.data.created_at),
    updatedAt: new Date(boardRes.data.updated_at),
  };
}

export async function updateBoard(
  boardId: string,
  updates: { title?: string; description?: string }
): Promise<void> {
  const { error } = await supabase.from('boards').update(updates).eq('id', boardId);
  if (error) fail('Board speichern', error);
}

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------

export async function createColumn(column: Column): Promise<void> {
  const { error } = await supabase.from('columns').insert({
    id: column.id,
    board_id: column.boardId,
    title: column.title,
    color: column.color ?? null,
    position: column.position,
  });
  if (error) fail('Spalte anlegen', error);
}

export async function updateColumn(
  columnId: string,
  updates: Partial<Pick<Column, 'title' | 'color' | 'position'>>
): Promise<void> {
  const row: Record<string, unknown> = {};
  if ('title' in updates) row.title = updates.title;
  if ('color' in updates) row.color = updates.color ?? null;
  if ('position' in updates) row.position = updates.position;
  const { error } = await supabase.from('columns').update(row).eq('id', columnId);
  if (error) fail('Spalte speichern', error);
}

export async function deleteColumn(columnId: string): Promise<void> {
  // FK on delete cascade räumt die aktiven Tasks der Spalte ab;
  // Backlog-Tasks haben column_id null und bleiben unberührt.
  const { error } = await supabase.from('columns').delete().eq('id', columnId);
  if (error) fail('Spalte löschen', error);
}

export async function updateColumnPositions(
  columns: { id: string; position: number }[]
): Promise<void> {
  // ponytail: n einzelne Updates statt Batch-RPC — Spaltenanzahl ist einstellig
  const results = await Promise.all(
    columns.map(c => supabase.from('columns').update({ position: c.position }).eq('id', c.id))
  );
  const failed = results.find(r => r.error);
  if (failed?.error) fail('Spalten umsortieren', failed.error);
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export async function createTask(task: Task): Promise<void> {
  const { error } = await supabase.from('tasks').insert({ id: task.id, ...taskToRow(task) });
  if (error) fail('Task anlegen', error);
  if (task.assigneeIds.length > 0) {
    const { error: assigneeError } = await supabase
      .from('task_assignees')
      .insert(task.assigneeIds.map(userId => ({ task_id: task.id, user_id: userId })));
    if (assigneeError) fail('Zuweisungen speichern', assigneeError);
  }
}

export async function updateTask(taskId: string, updates: Partial<Task>): Promise<void> {
  const row = taskToRow(updates);
  if (Object.keys(row).length > 0) {
    const { error } = await supabase.from('tasks').update(row).eq('id', taskId);
    if (error) fail('Task speichern', error);
  }
  if (updates.assigneeIds) {
    // Erst neue Zuweisungen einfügen, dann überzählige löschen — ein Teilfehler
    // kann so keine bestehenden Zuweisungen vernichten (delete-all + insert
    // wäre über zwei Requests nicht atomar).
    const target = updates.assigneeIds;
    if (target.length > 0) {
      const { error: upsertError } = await supabase
        .from('task_assignees')
        .upsert(
          target.map(userId => ({ task_id: taskId, user_id: userId })),
          { onConflict: 'task_id,user_id', ignoreDuplicates: true }
        );
      if (upsertError) fail('Zuweisungen aktualisieren', upsertError);
    }
    let removal = supabase.from('task_assignees').delete().eq('task_id', taskId);
    if (target.length > 0) removal = removal.not('user_id', 'in', `(${target.join(',')})`);
    const { error: deleteError } = await removal;
    if (deleteError) fail('Zuweisungen aktualisieren', deleteError);
  }
}

export async function deleteTask(taskId: string): Promise<void> {
  const { error } = await supabase.from('tasks').delete().eq('id', taskId);
  if (error) fail('Task löschen', error);
}

export async function updateTaskPositions(
  tasks: { id: string; columnId?: string; status?: Task['status']; position: number }[]
): Promise<void> {
  // ponytail: einzelne Updates, nicht atomar — draggen zwei Nutzer gleichzeitig
  // in derselben Spalte, können Positions-Duplikate entstehen. Die Sortierung
  // bleibt dank ID-Tiebreaker im Store stabil, der nächste Drag renummeriert
  // die Spalte. Atomarer RPC nachrüsten, falls das in der Praxis stört.
  const results = await Promise.all(
    tasks.map(t => {
      const row: Record<string, unknown> = { position: t.position };
      if ('columnId' in t) row.column_id = t.columnId ?? null;
      if (t.status) row.status = t.status;
      return supabase.from('tasks').update(row).eq('id', t.id);
    })
  );
  const failed = results.find(r => r.error);
  if (failed?.error) fail('Tasks verschieben', failed.error);
}

// ---------------------------------------------------------------------------
// Profiles
// ---------------------------------------------------------------------------

export async function fetchProfiles(): Promise<User[]> {
  const { data, error } = await supabase.from('profiles').select('*').order('name');
  if (error) fail('Team laden', error);
  return (data ?? []).map(userFromRow);
}

export async function updateProfile(
  userId: string,
  updates: { name?: string; color?: string; avatar?: string }
): Promise<void> {
  const row: Record<string, unknown> = {};
  if ('name' in updates) row.name = updates.name;
  if ('color' in updates) row.color = updates.color;
  if ('avatar' in updates) row.avatar_url = updates.avatar ?? null;
  const { error } = await supabase.from('profiles').update(row).eq('id', userId);
  if (error) fail('Profil speichern', error);
}

// Lädt das (bereits verkleinerte) Profilbild hoch und liefert die Public-URL.
// Dateiname = <userId>.jpg — die Storage-Policy erlaubt nur die eigene Datei.
export async function uploadAvatar(userId: string, blob: Blob): Promise<string> {
  const path = `${userId}.jpg`;
  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
  if (error) fail('Profilbild hochladen', error);
  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  // Cache-Buster: gleiche URL, neues Bild — sonst zeigt der Browser das alte
  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function setUserRole(userId: string, role: Role): Promise<void> {
  const { error } = await supabase.rpc('set_user_role', { target: userId, new_role: role });
  if (error) fail('Rolle ändern', error);
}

export async function saveMySettings(
  userId: string,
  settings: UserSettings | null
): Promise<void> {
  const { error } = await supabase.from('profiles').update({ settings }).eq('id', userId);
  if (error) fail('Einstellungen speichern', error);
}

// ---------------------------------------------------------------------------
// Kommentare
// ---------------------------------------------------------------------------

export async function fetchComments(taskId: string): Promise<Comment[]> {
  const { data, error } = await supabase
    .from('comments')
    .select('*')
    .eq('task_id', taskId)
    .order('created_at');
  if (error) fail('Kommentare laden', error);
  return (data ?? []).map(commentFromRow);
}

export async function addComment(taskId: string, authorId: string, text: string): Promise<Comment> {
  const { data, error } = await supabase
    .from('comments')
    .insert({ task_id: taskId, author_id: authorId, text })
    .select()
    .single();
  if (error) fail('Kommentar speichern', error);
  return commentFromRow(data);
}

export async function deleteComment(commentId: string): Promise<void> {
  const { error } = await supabase.from('comments').delete().eq('id', commentId);
  if (error) fail('Kommentar löschen', error);
}

export async function fetchProfileComments(profileId: string): Promise<ProfileComment[]> {
  const { data, error } = await supabase
    .from('profile_comments')
    .select('*')
    .eq('profile_id', profileId)
    .order('created_at');
  if (error) fail('Notizen laden', error);
  return (data ?? []).map(profileCommentFromRow);
}

export async function addProfileComment(
  profileId: string,
  authorId: string,
  text: string
): Promise<ProfileComment> {
  const { data, error } = await supabase
    .from('profile_comments')
    .insert({ profile_id: profileId, author_id: authorId, text })
    .select()
    .single();
  if (error) fail('Notiz speichern', error);
  return profileCommentFromRow(data);
}

export async function deleteProfileComment(commentId: string): Promise<void> {
  const { error } = await supabase.from('profile_comments').delete().eq('id', commentId);
  if (error) fail('Notiz löschen', error);
}

// ---------------------------------------------------------------------------
// Realtime
// ---------------------------------------------------------------------------

// Ein Kanal für alle Tabellen; der Callback stößt im Store einen debounced
// Refetch an. Kleinteiliges Patchen lohnt bei Team-Größe nicht.
export function subscribeToChanges(onChange: () => void): () => void {
  const channel = supabase
    .channel('db-changes')
    .on('postgres_changes', { event: '*', schema: 'public' }, onChange)
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
