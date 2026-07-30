-- Migration: Profilbilder (im SQL Editor ausführen, wenn schema.sql schon eingespielt ist)
-- Idempotent — kann auch nach einer älteren Version dieser Migration erneut laufen.

alter table public.profiles add column if not exists avatar_url text;

-- avatar_url zu den erlaubten Update-Spalten dazu (role bleibt gesperrt)
grant update (avatar_url) on public.profiles to authenticated;

-- Öffentlicher Bucket mit serverseitigem Größen-/MIME-Limit — das Client-
-- Downscaling wäre sonst per direktem API-Aufruf umgehbar (File-Hosting).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatars_select on storage.objects;
drop policy if exists avatars_insert on storage.objects;
drop policy if exists avatars_update on storage.objects;

-- select wird für den Upsert-Pfad des Storage-API gebraucht (Bild ersetzen);
-- Schreiben nur die EXAKT eigene Datei (<uid>.jpg), kein Wildcard-Muster.
create policy avatars_select on storage.objects for select to authenticated
  using (bucket_id = 'avatars');

create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '.jpg');

create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name = auth.uid()::text || '.jpg')
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '.jpg');
