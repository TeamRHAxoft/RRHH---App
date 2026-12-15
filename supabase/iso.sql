-- Checklist ISO: documentos que hay que tener subidos cada año.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run.

-- Ítems del checklist (se mantienen de un año a otro; se pueden sumar nuevos)
create table if not exists public.iso_items (
  id           uuid primary key default gen_random_uuid(),
  titulo       text not null check (char_length(titulo) between 1 and 200),
  codigo       text check (char_length(codigo) <= 40),
  descripcion  text check (char_length(descripcion) <= 1000),
  categoria    text not null default 'General' check (char_length(categoria) <= 60),
  desde_year   int not null default extract(year from now())::int,  -- año desde el que se pide
  hasta_year   int,                                                 -- si deja de pedirse
  orden        int not null default 0,
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz
);

-- Archivos subidos para cada ítem, por año
create table if not exists public.iso_archivos (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references public.iso_items(id) on delete cascade,
  year        int not null,
  file_path   text not null,
  file_name   text not null,
  file_size   bigint,
  mime_type   text,
  subido_por  text,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);

create index if not exists iso_archivos_item_year on public.iso_archivos (item_id, year);

alter table public.iso_items enable row level security;
alter table public.iso_archivos enable row level security;

drop policy if exists "Equipo gestiona iso_items" on public.iso_items;
create policy "Equipo gestiona iso_items" on public.iso_items
  for all to authenticated using (true) with check (true);

drop policy if exists "Equipo gestiona iso_archivos" on public.iso_archivos;
create policy "Equipo gestiona iso_archivos" on public.iso_archivos
  for all to authenticated using (true) with check (true);

-- Lugar privado donde se guardan los archivos (máximo 50 MB por archivo)
insert into storage.buckets (id, name, public, file_size_limit)
values ('iso', 'iso', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "Equipo ve archivos iso" on storage.objects;
create policy "Equipo ve archivos iso" on storage.objects
  for select to authenticated using (bucket_id = 'iso');

drop policy if exists "Equipo sube archivos iso" on storage.objects;
create policy "Equipo sube archivos iso" on storage.objects
  for insert to authenticated with check (bucket_id = 'iso');

drop policy if exists "Equipo borra archivos iso" on storage.objects;
create policy "Equipo borra archivos iso" on storage.objects
  for delete to authenticated using (bucket_id = 'iso');
