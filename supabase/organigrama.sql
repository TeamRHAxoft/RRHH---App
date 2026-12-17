-- Organigrama: personas, a quién reportan, área, ubicación y foto.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").

create table if not exists public.organigrama_personas (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (char_length(nombre) between 1 and 150),
  puesto      text check (char_length(puesto) <= 150),
  area        text check (char_length(area) <= 100),
  ubicacion   text check (char_length(ubicacion) <= 150),
  reporta_a   uuid references public.organigrama_personas(id) on delete set null,
  foto_path   text,
  orden       int not null default 0,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz,
  check (reporta_a is distinct from id)
);

alter table public.organigrama_personas enable row level security;

drop policy if exists "Equipo gestiona organigrama" on public.organigrama_personas;
create policy "Equipo gestiona organigrama" on public.organigrama_personas
  for all to authenticated using (true) with check (true);

-- Lugar privado para las fotos (máximo 5 MB, solo imágenes)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('organigrama', 'organigrama', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists "Equipo ve fotos organigrama" on storage.objects;
create policy "Equipo ve fotos organigrama" on storage.objects
  for select to authenticated using (bucket_id = 'organigrama');

drop policy if exists "Equipo sube fotos organigrama" on storage.objects;
create policy "Equipo sube fotos organigrama" on storage.objects
  for insert to authenticated with check (bucket_id = 'organigrama');

drop policy if exists "Equipo borra fotos organigrama" on storage.objects;
create policy "Equipo borra fotos organigrama" on storage.objects
  for delete to authenticated using (bucket_id = 'organigrama');
