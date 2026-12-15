-- Comentarios sobre los feedbacks de cada equipo en Evaluación de Desempeño.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run.

create table if not exists public.desempeno_comentarios (
  id             uuid primary key default gen_random_uuid(),
  evaluacion_id  uuid not null references public.evaluacion_desempeno(id) on delete cascade,
  texto          text not null check (char_length(texto) between 1 and 4000),
  autor          text,
  created_by     uuid default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz
);

create index if not exists desempeno_comentarios_evaluacion
  on public.desempeno_comentarios (evaluacion_id, created_at);

alter table public.desempeno_comentarios enable row level security;

drop policy if exists "Equipo ve comentarios" on public.desempeno_comentarios;
create policy "Equipo ve comentarios" on public.desempeno_comentarios
  for select to authenticated using (true);

drop policy if exists "Equipo agrega comentarios" on public.desempeno_comentarios;
create policy "Equipo agrega comentarios" on public.desempeno_comentarios
  for insert to authenticated with check (true);

-- Cada persona edita y borra solo sus propios comentarios
drop policy if exists "Autor edita comentario" on public.desempeno_comentarios;
create policy "Autor edita comentario" on public.desempeno_comentarios
  for update to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid());

drop policy if exists "Autor borra comentario" on public.desempeno_comentarios;
create policy "Autor borra comentario" on public.desempeno_comentarios
  for delete to authenticated using (created_by = auth.uid());
