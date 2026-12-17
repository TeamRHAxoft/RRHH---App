-- Búsquedas: datos nuevos de cada búsqueda y de cada candidato,
-- historial de etapas (con fechas) y lugar privado para los CV.
-- No borra nada de lo que ya existe.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").

-- Datos de la búsqueda
alter table public.searches add column if not exists area text;
alter table public.searches add column if not exists solicitante text;
alter table public.searches add column if not exists consultora text;
alter table public.searches add column if not exists modalidad text;
alter table public.searches add column if not exists ubicacion text;
alter table public.searches add column if not exists vacantes int not null default 1;
alter table public.searches add column if not exists prioridad text;
alter table public.searches add column if not exists fecha_apertura date;
alter table public.searches add column if not exists motivo_cierre text;
alter table public.searches add column if not exists fecha_cierre date;

update public.searches set fecha_apertura = created_at::date where fecha_apertura is null;
alter table public.searches alter column fecha_apertura set default current_date;

-- Datos del candidato
alter table public.candidates add column if not exists fuente text;
alter table public.candidates add column if not exists psicologa text;
alter table public.candidates add column if not exists email text;
alter table public.candidates add column if not exists telefono text;
alter table public.candidates add column if not exists linkedin text;
alter table public.candidates add column if not exists cv_path text;
alter table public.candidates add column if not exists cv_nombre text;
alter table public.candidates add column if not exists motivo_descarte text;
alter table public.candidates add column if not exists etapa_desde timestamptz;

update public.candidates set etapa_desde = coalesce(updated_at, created_at) where etapa_desde is null;
alter table public.candidates alter column etapa_desde set default now();

-- Historial de etapas
create table if not exists public.candidate_etapas (
  id            uuid primary key default gen_random_uuid(),
  candidate_id  uuid not null references public.candidates(id) on delete cascade,
  stage         text not null,
  created_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);
create index if not exists candidate_etapas_candidate on public.candidate_etapas (candidate_id, created_at);

alter table public.candidate_etapas enable row level security;
drop policy if exists "Equipo gestiona candidate_etapas" on public.candidate_etapas;
create policy "Equipo gestiona candidate_etapas" on public.candidate_etapas
  for all to authenticated using (true) with check (true);

-- Cada vez que un candidato cambia de etapa, se anota solo
create or replace function public.anotar_etapa_candidato() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    new.etapa_desde := now();
  end if;
  return new;
end $$;

create or replace function public.historial_etapa_candidato() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    insert into public.candidate_etapas (candidate_id, stage) values (new.id, new.stage);
  end if;
  return null;
end $$;

drop trigger if exists candidatos_etapa_desde on public.candidates;
create trigger candidatos_etapa_desde before insert or update of stage on public.candidates
  for each row execute function public.anotar_etapa_candidato();

drop trigger if exists candidatos_historial on public.candidates;
create trigger candidatos_historial after insert or update of stage on public.candidates
  for each row execute function public.historial_etapa_candidato();

-- Para los candidatos que ya existían: su etapa actual como primer registro
insert into public.candidate_etapas (candidate_id, stage, created_at)
select c.id, c.stage, coalesce(c.updated_at, c.created_at)
from public.candidates c
where c.stage is not null
  and not exists (select 1 from public.candidate_etapas e where e.candidate_id = c.id);

-- Lugar privado para los CV (máximo 10 MB: PDF, Word o imagen)
insert into storage.buckets (id, name, public, file_size_limit)
values ('cvs', 'cvs', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "Equipo ve cvs" on storage.objects;
create policy "Equipo ve cvs" on storage.objects
  for select to authenticated using (bucket_id = 'cvs');

drop policy if exists "Equipo sube cvs" on storage.objects;
create policy "Equipo sube cvs" on storage.objects
  for insert to authenticated with check (bucket_id = 'cvs');

drop policy if exists "Equipo borra cvs" on storage.objects;
create policy "Equipo borra cvs" on storage.objects
  for delete to authenticated using (bucket_id = 'cvs');
