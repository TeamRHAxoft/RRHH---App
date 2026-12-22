-- Búsquedas: seniority del puesto y referencias laborales de los candidatos
-- (uno o más archivos y un texto). No borra nada.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").

alter table public.searches   add column if not exists seniority text;
alter table public.candidates add column if not exists referencias_texto text;

create table if not exists public.candidate_referencias (
  id            uuid primary key default gen_random_uuid(),
  candidate_id  uuid not null references public.candidates(id) on delete cascade,
  file_path     text not null,
  file_nombre   text,
  created_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);
create index if not exists candidate_referencias_candidate on public.candidate_referencias (candidate_id);

alter table public.candidate_referencias enable row level security;
drop policy if exists "Equipo gestiona candidate_referencias" on public.candidate_referencias;
create policy "Equipo gestiona candidate_referencias" on public.candidate_referencias
  for all to authenticated using (true) with check (true);

notify pgrst, 'reload schema';
