-- Ingresos → Envíos: archivos para mandar y registro de lo enviado a cada persona. No borra nada.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").
-- Los archivos se guardan en la carpeta privada "recursos", que ya existe.

alter table public.ingresos add column if not exists lider text;
alter table public.ingresos add column if not exists mail_lider text;
alter table public.ingresos add column if not exists mail_colaborador text;

create table if not exists public.ingreso_archivos (
  id          uuid primary key default gen_random_uuid(),
  tipo        text not null check (tipo in ('confirmacion', 'induccion', 'encuesta', 'seguimiento', 'prueba')),
  file_path   text,            -- archivo subido, o
  enlace      text,            -- enlace a un formulario
  file_nombre text not null,
  file_size   bigint,
  created_at  timestamptz not null default now(),
  check (file_path is not null or enlace is not null)
);

create table if not exists public.ingreso_envios (
  id          uuid primary key default gen_random_uuid(),
  ingreso_id  uuid not null references public.ingresos(id) on delete cascade,
  tipo        text not null check (tipo in ('confirmacion', 'induccion', 'encuesta', 'seguimiento', 'prueba')),
  enviado_el  date,
  recibido_el date,
  file_path   text,
  file_nombre text,
  created_at  timestamptz not null default now(),
  unique (ingreso_id, tipo)
);

alter table public.ingreso_archivos enable row level security;
drop policy if exists "Equipo gestiona ingreso_archivos" on public.ingreso_archivos;
create policy "Equipo gestiona ingreso_archivos" on public.ingreso_archivos
  for all to authenticated using (true) with check (true);

alter table public.ingreso_envios enable row level security;
drop policy if exists "Equipo gestiona ingreso_envios" on public.ingreso_envios;
create policy "Equipo gestiona ingreso_envios" on public.ingreso_envios
  for all to authenticated using (true) with check (true);

notify pgrst, 'reload schema';
