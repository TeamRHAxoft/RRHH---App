-- Búsquedas: lo que se carga en cada etapa de cada candidato
-- (un texto y/o un archivo PDF o Word por etapa). No borra nada.
-- Lo que ya estaba cargado en Screening se pasa solo a esta tabla.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").

create table if not exists public.candidate_etapa_datos (
  id            uuid primary key default gen_random_uuid(),
  candidate_id  uuid not null references public.candidates(id) on delete cascade,
  stage         text not null,
  texto         text,
  file_path     text,
  file_nombre   text,
  updated_at    timestamptz not null default now(),
  updated_by    uuid default auth.uid(),
  unique (candidate_id, stage)
);

alter table public.candidate_etapa_datos enable row level security;
drop policy if exists "Equipo gestiona candidate_etapa_datos" on public.candidate_etapa_datos;
create policy "Equipo gestiona candidate_etapa_datos" on public.candidate_etapa_datos
  for all to authenticated using (true) with check (true);

-- Pasar lo que ya estaba en Screening
insert into public.candidate_etapa_datos (candidate_id, stage, texto, file_path, file_nombre)
select id, 'Screening', screening_texto, screening_path, screening_nombre
from public.candidates
where (screening_texto is not null or screening_path is not null)
on conflict (candidate_id, stage) do nothing;
