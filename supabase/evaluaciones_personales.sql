-- Evaluación de desempeño por persona: parte del líder y autoevaluación. No borra nada.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").

create table if not exists public.evaluacion_competencias (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (char_length(nombre) between 1 and 200),
  orden       int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.evaluaciones_personales (
  id             uuid primary key default gen_random_uuid(),
  year           int not null,
  colaborador    text not null check (char_length(colaborador) between 1 and 200),
  lider          text,
  area           text,
  puesto         text,
  legajo         text,
  fecha_ingreso  date,
  es_senior      boolean not null default false,
  datos_lider    jsonb not null default '{}'::jsonb,
  datos_auto     jsonb not null default '{}'::jsonb,
  lider_lista    boolean not null default false,
  auto_lista     boolean not null default false,
  fecha_feedback date,
  created_by     uuid default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz
);
create index if not exists evaluaciones_personales_year on public.evaluaciones_personales (year);

alter table public.evaluacion_competencias enable row level security;
drop policy if exists "Equipo gestiona evaluacion_competencias" on public.evaluacion_competencias;
create policy "Equipo gestiona evaluacion_competencias" on public.evaluacion_competencias
  for all to authenticated using (true) with check (true);

alter table public.evaluaciones_personales enable row level security;
drop policy if exists "Equipo gestiona evaluaciones_personales" on public.evaluaciones_personales;
create policy "Equipo gestiona evaluaciones_personales" on public.evaluaciones_personales
  for all to authenticated using (true) with check (true);

notify pgrst, 'reload schema';
