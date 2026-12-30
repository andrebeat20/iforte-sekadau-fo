-- ============================================================================
-- iForte Field FO — Setup Database Tim Real-Time + Auth + Private Photo Storage
-- Jalankan SEKALI saja di Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- KEAMANAN:
-- - HANYA teknisi yang sudah login (role: authenticated) yang bisa akses data & foto.
-- - Publik / orang luar (anon) DITOLAK 100% di level database & storage.
-- - Tambahkan akun teknisi di: Authentication -> Users -> Add User
-- - Matikan "Enable Sign Ups" di Authentication -> Providers -> Email agar orang luar
--   tidak bisa mendaftar sendiri.
-- ============================================================================

-- 1. Tabel workspace tim
create table if not exists public.field_workspaces (
  room_id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_by text default ''
);

-- 2. Aktifkan Row Level Security — KHUSUS USER LOGIN (authenticated) SAJA
alter table public.field_workspaces enable row level security;

drop policy if exists "team_workspaces_select" on public.field_workspaces;
create policy "team_workspaces_select"
  on public.field_workspaces for select
  to authenticated
  using (true);

drop policy if exists "team_workspaces_insert" on public.field_workspaces;
create policy "team_workspaces_insert"
  on public.field_workspaces for insert
  to authenticated
  with check (true);

drop policy if exists "team_workspaces_update" on public.field_workspaces;
create policy "team_workspaces_update"
  on public.field_workspaces for update
  to authenticated
  using (true)
  with check (true);

-- 3. Aktifkan Realtime agar perubahan 1 teknisi langsung muncul di HP/tablet tim lain
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'field_workspaces'
  ) then
    alter publication supabase_realtime add table public.field_workspaces;
  end if;
end $$;

-- 4. Bucket Storage PRIVAT (public = false) untuk foto ODP, JB, CIR, Marker — 1 GB Gratis!
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'field-photos',
  'field-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false;

-- 5. Kebijakan akses Storage — KHUSUS USER LOGIN (authenticated) SAJA
drop policy if exists "field_photos_read" on storage.objects;
create policy "field_photos_read"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'field-photos');

drop policy if exists "field_photos_insert" on storage.objects;
create policy "field_photos_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'field-photos');

drop policy if exists "field_photos_update" on storage.objects;
create policy "field_photos_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'field-photos');

drop policy if exists "field_photos_delete" on storage.objects;
create policy "field_photos_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'field-photos');
