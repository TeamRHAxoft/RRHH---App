-- Solapa "Recursos": repositorio de archivos del equipo de RRHH.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run.

-- 1) Tabla con los datos de cada archivo
create table if not exists public.recursos (
  id           uuid primary key default gen_random_uuid(),
  titulo       text not null,
  descripcion  text,
  categoria    text not null default 'Otros',
  file_path    text not null,          -- ruta dentro del bucket "recursos"
  file_name    text not null,          -- nombre original del archivo
  file_size    bigint,
  mime_type    text,
  created_by   text,                   -- nombre de quien lo subió
  created_at   timestamptz not null default now()
);

alter table public.recursos enable row level security;

drop policy if exists "Equipo puede ver recursos" on public.recursos;
create policy "Equipo puede ver recursos" on public.recursos
  for select to authenticated using (true);

drop policy if exists "Equipo puede agregar recursos" on public.recursos;
create policy "Equipo puede agregar recursos" on public.recursos
  for insert to authenticated with check (true);

drop policy if exists "Equipo puede editar recursos" on public.recursos;
create policy "Equipo puede editar recursos" on public.recursos
  for update to authenticated using (true) with check (true);

drop policy if exists "Equipo puede borrar recursos" on public.recursos;
create policy "Equipo puede borrar recursos" on public.recursos
  for delete to authenticated using (true);

-- 2) Carpeta privada (bucket) donde se guardan los archivos: máximo 50 MB por archivo
insert into storage.buckets (id, name, public, file_size_limit)
values ('recursos', 'recursos', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "Equipo puede ver archivos de recursos" on storage.objects;
create policy "Equipo puede ver archivos de recursos" on storage.objects
  for select to authenticated using (bucket_id = 'recursos');

drop policy if exists "Equipo puede subir archivos de recursos" on storage.objects;
create policy "Equipo puede subir archivos de recursos" on storage.objects
  for insert to authenticated with check (bucket_id = 'recursos');

drop policy if exists "Equipo puede borrar archivos de recursos" on storage.objects;
create policy "Equipo puede borrar archivos de recursos" on storage.objects
  for delete to authenticated using (bucket_id = 'recursos');
