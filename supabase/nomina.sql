-- Nómina: todas las personas de la empresa y el historial de cambios de puesto, área, equipo y líder.
-- No borra nada y se puede correr más de una vez.
-- Correr en Supabase → SQL Editor → New query → Run. Va después de accesos.sql.

do $$ begin
  if to_regprocedure('public.es_rrhh()') is null then raise exception 'Primero hay que correr accesos.sql y después este archivo.'; end if;
end $$;

begin;

create table if not exists public.nomina (
  id              uuid primary key default gen_random_uuid(),
  nombre_apellido text not null check (btrim(nombre_apellido) <> '' and length(nombre_apellido) <= 200),
  legajo          text check (length(legajo) <= 50),
  mail            text check (length(mail) <= 320),
  puesto          text check (length(puesto) <= 200),
  area            text check (length(area) <= 200),
  equipo          text check (length(equipo) <= 200),
  lider           text check (length(lider) <= 200),
  fecha_ingreso   date,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz
);

-- Las bajas no se guardan acá: salen de la tabla egresos, la misma de Ingresos y Egresos.
create table if not exists public.nomina_cambios (
  id          uuid primary key default gen_random_uuid(),
  persona_id  uuid not null references public.nomina (id) on delete cascade,
  campo       text not null check (campo in ('puesto', 'area', 'equipo', 'lider')),
  antes       text,
  despues     text,
  fecha       date not null default current_date,  -- desde cuándo vale el cambio
  origen      text not null default 'manual' check (origen in ('manual', 'archivo', 'promocion')),
  created_at  timestamptz not null default now()
);
create index if not exists nomina_cambios_persona on public.nomina_cambios (persona_id);

-- Solo RRHH ve y modifica la nómina
alter table public.nomina enable row level security;
alter table public.nomina_cambios enable row level security;
drop policy if exists "RRHH gestiona" on public.nomina;
create policy "RRHH gestiona" on public.nomina
  for all to authenticated using ((select public.es_rrhh())) with check ((select public.es_rrhh()));
drop policy if exists "RRHH gestiona" on public.nomina_cambios;
create policy "RRHH gestiona" on public.nomina_cambios
  for all to authenticated using ((select public.es_rrhh())) with check ((select public.es_rrhh()));
revoke all on public.nomina, public.nomina_cambios from anon;

commit;

notify pgrst, 'reload schema';

select 'Listo: la nómina ya se puede cargar.' as resultado;
