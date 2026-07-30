-- =============================================================================
-- Kanban-Board Schema für Supabase
-- Einmalig im SQL Editor des Supabase-Dashboards ausführen.
--
-- Danach im Dashboard:
--   1. Authentication → Sign In / Up → "Allow new users to sign up" DEAKTIVIEREN
--   2. Authentication → Users → "Invite user" → dich selbst einladen.
--      Der ERSTE angelegte User wird automatisch Admin.
-- =============================================================================

create extension if not exists moddatetime schema extensions;

-- ---------------------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------------------

-- Profil je Auth-User; wird per Trigger automatisch angelegt.
-- settings = persönliche Ansichts-Einstellungen (Default-Ansicht liegt fest im Code).
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text not null default '',
  email      text not null default '',
  color      text not null default '#3b82f6',
  avatar_url text,
  role       text not null default 'member' check (role in ('admin', 'member')),
  settings   jsonb,
  created_at timestamptz not null default now()
);

create table public.boards (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  -- true = neue Nutzer werden automatisch Mitglied (Standard-Board)
  is_default  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Mitgliedschaft = Sichtbarkeit. Admins sehen zusätzlich alle Boards.
create table public.board_members (
  board_id uuid not null references public.boards (id) on delete cascade,
  user_id  uuid not null references public.profiles (id) on delete cascade,
  role     text not null default 'member',
  primary key (board_id, user_id)
);

create table public.columns (
  id         uuid primary key default gen_random_uuid(),
  board_id   uuid not null references public.boards (id) on delete cascade,
  title      text not null,
  color      text,
  position   int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  board_id     uuid not null references public.boards (id) on delete cascade,
  -- null = Backlog-Idee ohne Spalte; Spalte-löschen trifft Backlog-Tasks damit nie
  column_id    uuid references public.columns (id) on delete cascade,
  status       text not null default 'active' check (status in ('backlog', 'active')),
  title        text not null,
  description  text not null default '',
  post_text    text,
  color        text,
  priority     text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  publish_date timestamptz,
  due_date     timestamptz,
  tags         text[] not null default '{}',
  hashtags     text[] not null default '{}',
  platforms    text[] not null default '{}',
  media_urls   text[] not null default '{}',
  position     int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index tasks_board_idx on public.tasks (board_id);

create table public.task_assignees (
  task_id uuid not null references public.tasks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (task_id, user_id)
);

-- Task-Kommentare: sichtbar für alle Board-Mitglieder
create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  author_id  uuid references public.profiles (id) on delete set null,
  text       text not null,
  created_at timestamptz not null default now()
);

create index comments_task_idx on public.comments (task_id);

-- Personen-Notizen: nur für Admins les- und schreibbar (RLS unten)
create table public.profile_comments (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  author_id  uuid references public.profiles (id) on delete set null,
  text       text not null,
  created_at timestamptz not null default now()
);

-- updated_at automatisch pflegen
create trigger set_updated_at before update on public.boards
  for each row execute function extensions.moddatetime (updated_at);
create trigger set_updated_at before update on public.columns
  for each row execute function extensions.moddatetime (updated_at);
create trigger set_updated_at before update on public.tasks
  for each row execute function extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen (security definer, damit RLS-Policies nicht rekursiv werden)
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

create or replace function public.is_board_member(b uuid)
returns boolean language sql stable security definer set search_path = public as
$$ select public.is_admin()
       or exists (select 1 from board_members where board_id = b and user_id = auth.uid()) $$;

create or replace function public.task_board(t uuid)
returns uuid language sql stable security definer set search_path = public as
$$ select board_id from tasks where id = t $$;

-- Rollen ändern nur über diese Funktion (direktes UPDATE auf profiles.role ist
-- per Spalten-Grant für alle gesperrt, damit sich niemand selbst befördert)
create or replace function public.set_user_role(target uuid, new_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Nur Admins dürfen Rollen ändern';
  end if;
  if new_role not in ('admin', 'member') then
    raise exception 'Ungültige Rolle: %', new_role;
  end if;
  update profiles set role = new_role where id = target;
end $$;

-- Neuer Auth-User → Profil anlegen + Standard-Boards beitreten.
-- Der allererste User wird Admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  first_user boolean;
begin
  select not exists (select 1 from profiles) into first_user;
  insert into profiles (id, name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.email, ''),
    case when first_user then 'admin' else 'member' end
  );
  insert into board_members (board_id, user_id)
  select id, new.id from boards where is_default;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles         enable row level security;
alter table public.boards           enable row level security;
alter table public.board_members    enable row level security;
alter table public.columns          enable row level security;
alter table public.tasks            enable row level security;
alter table public.task_assignees   enable row level security;
alter table public.comments         enable row level security;
alter table public.profile_comments enable row level security;

-- profiles: jeder Angemeldete sieht alle (Avatare, Zuweisungen);
-- ändern darf man sich selbst (Admins auch andere) — aber nie die role-Spalte
revoke update on public.profiles from anon, authenticated;
grant update (name, color, settings, avatar_url) on public.profiles to authenticated;

create policy profiles_select on public.profiles for select to authenticated
  using (true);
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- boards: sichtbar für Mitglieder + Admins; Struktur ändern nur Admins
create policy boards_select on public.boards for select to authenticated
  using (public.is_board_member(id));
create policy boards_write on public.boards for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- board_members: eigene Mitgliedschaften sehen; verwalten nur Admins
create policy board_members_select on public.board_members for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy board_members_write on public.board_members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- columns & tasks: volle Rechte für Board-Mitglieder
create policy columns_select on public.columns for select to authenticated
  using (public.is_board_member(board_id));
create policy columns_insert on public.columns for insert to authenticated
  with check (public.is_board_member(board_id));
create policy columns_update on public.columns for update to authenticated
  using (public.is_board_member(board_id)) with check (public.is_board_member(board_id));
create policy columns_delete on public.columns for delete to authenticated
  using (public.is_board_member(board_id));

create policy tasks_select on public.tasks for select to authenticated
  using (public.is_board_member(board_id));
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.is_board_member(board_id));
create policy tasks_update on public.tasks for update to authenticated
  using (public.is_board_member(board_id)) with check (public.is_board_member(board_id));
create policy tasks_delete on public.tasks for delete to authenticated
  using (public.is_board_member(board_id));

-- task_assignees: wie der zugehörige Task
create policy task_assignees_select on public.task_assignees for select to authenticated
  using (public.is_board_member(public.task_board(task_id)));
create policy task_assignees_insert on public.task_assignees for insert to authenticated
  with check (public.is_board_member(public.task_board(task_id)));
create policy task_assignees_delete on public.task_assignees for delete to authenticated
  using (public.is_board_member(public.task_board(task_id)));

-- comments: lesen/schreiben für Board-Mitglieder, löschen Autor oder Admin
create policy comments_select on public.comments for select to authenticated
  using (public.is_board_member(public.task_board(task_id)));
create policy comments_insert on public.comments for insert to authenticated
  with check (author_id = auth.uid() and public.is_board_member(public.task_board(task_id)));
create policy comments_delete on public.comments for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());

-- profile_comments (Personen-Notizen): komplett Admin-only — DAS ist der RLS-Fall
create policy profile_comments_admin on public.profile_comments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Storage: Profilbilder
-- ---------------------------------------------------------------------------

-- Öffentlicher Bucket: Lesen über die Public-URL, Schreiben nur die EXAKT
-- eigene Datei (<uid>.jpg). Größen-/MIME-Limit serverseitig — das Client-
-- Downscaling wäre sonst per direktem API-Aufruf umgehbar (File-Hosting).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

-- select wird für den Upsert-Pfad des Storage-API gebraucht (Bild ersetzen)
create policy avatars_select on storage.objects for select to authenticated
  using (bucket_id = 'avatars');

create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '.jpg');

create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name = auth.uid()::text || '.jpg')
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '.jpg');

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

-- profile_comments bewusst NICHT in der Publication: Realtime-DELETE-Events
-- lassen sich nicht per RLS filtern und gingen an alle Subscriber. Die
-- Personen-Notizen werden ohnehin erst beim Aufklappen geladen.
alter publication supabase_realtime add table
  public.boards, public.board_members, public.columns, public.tasks,
  public.task_assignees, public.comments, public.profiles;

-- ---------------------------------------------------------------------------
-- Seed: zwei Boards
-- ---------------------------------------------------------------------------

insert into public.boards (title, description, is_default) values
  ('Social Media Management', 'Social Media Content Planung und Verwaltung', true),
  ('Leitung', 'Nur für berechtigte Nutzer sichtbar', false);

insert into public.columns (board_id, title, color, position)
select b.id, c.title, c.color, c.position
from public.boards b
join (values
  ('Idee', '#a855f7', 0),
  ('In Bearbeitung', '#f59e0b', 1),
  ('Review', '#3b82f6', 2),
  ('Bereit zum Posten', '#10b981', 3),
  ('Veröffentlicht', '#6b7280', 4)
) as c (title, color, position) on true
where b.is_default;

insert into public.columns (board_id, title, color, position)
select b.id, c.title, c.color, c.position
from public.boards b
join (values
  ('Zu erledigen', '#3b82f6', 0),
  ('In Arbeit', '#f59e0b', 1),
  ('Erledigt', '#10b981', 2)
) as c (title, color, position) on true
where b.title = 'Leitung';
