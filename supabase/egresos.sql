-- Egresos (bajas) del personal.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run.

create table if not exists public.egresos (
  id                 uuid primary key default gen_random_uuid(),
  year               int not null,
  nombre_apellido    text not null,
  area               text,
  puesto             text,
  fecha_ingreso      date,
  fecha_egreso       date,
  tipo_egreso        text,      -- Renuncia, Despido, No superó período de prueba, ...
  motivo             text,
  entrevista_salida  boolean,
  recontratable      boolean,
  observaciones      text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz
);

alter table public.egresos enable row level security;

drop policy if exists "Equipo puede ver egresos" on public.egresos;
create policy "Equipo puede ver egresos" on public.egresos
  for select to authenticated using (true);

drop policy if exists "Equipo puede agregar egresos" on public.egresos;
create policy "Equipo puede agregar egresos" on public.egresos
  for insert to authenticated with check (true);

drop policy if exists "Equipo puede editar egresos" on public.egresos;
create policy "Equipo puede editar egresos" on public.egresos
  for update to authenticated using (true) with check (true);

drop policy if exists "Equipo puede borrar egresos" on public.egresos;
create policy "Equipo puede borrar egresos" on public.egresos
  for delete to authenticated using (true);
