-- Encuestas de clima laboral (importadas del Excel de SurveyMonkey).
-- Se guardan solo las respuestas y el área: nada de IP, mail ni nombre.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").

create table if not exists public.clima_encuestas (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (char_length(nombre) between 1 and 200),
  year        int not null,
  respuestas  int not null default 0,
  datos       jsonb not null,
  es_ejemplo  boolean not null default false,
  subido_por  text,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);

alter table public.clima_encuestas enable row level security;

drop policy if exists "Equipo gestiona clima_encuestas" on public.clima_encuestas;
create policy "Equipo gestiona clima_encuestas" on public.clima_encuestas
  for all to authenticated using (true) with check (true);
