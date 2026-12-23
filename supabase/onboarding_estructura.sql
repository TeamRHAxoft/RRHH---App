-- Onboarding: áreas, equipos y puestos editables, avance de cada persona y mini encuesta. No borra nada y se puede correr más de una vez.
-- Correr en Supabase → SQL Editor → New query → Run. Va después de accesos.sql.

do $$ begin
  if to_regprocedure('public.es_rrhh()') is null then raise exception 'Primero hay que correr accesos.sql y después este archivo.'; end if;
end $$;

begin;

create table if not exists public.onboarding_estructura (
  id          uuid primary key default gen_random_uuid(),
  empresa     text not null check (empresa in ('principal', 'tfactura')),
  area        text not null check (btrim(area) <> ''),
  equipo      text check (btrim(equipo) <> ''),
  puesto      text check (btrim(puesto) <> ''),
  orden       integer not null default 0,
  oculto      boolean not null default false, -- quitada: no se muestra, pero sus pasos no se pierden
  created_at  timestamptz not null default now()
);
create unique index if not exists onboarding_estructura_unico on public.onboarding_estructura (empresa, area, coalesce(equipo, ''), coalesce(puesto, ''));

alter table public.onboarding_estructura enable row level security;
drop policy if exists "Ven los que tienen acceso" on public.onboarding_estructura;
create policy "Ven los que tienen acceso" on public.onboarding_estructura for select to authenticated using ((select public.mi_rol()) is not null);
drop policy if exists "RRHH gestiona" on public.onboarding_estructura;
create policy "RRHH gestiona" on public.onboarding_estructura
  for all to authenticated using ((select public.es_rrhh())) with check ((select public.es_rrhh()));

-- Las que ya estaban en la app. Solo la primera vez.
insert into public.onboarding_estructura (empresa, area, equipo, puesto, orden)
select * from (values
  ('principal', 'Desarrollo', null, null, 1),
  ('principal', 'Desarrollo', 'EECC', null, 2),
  ('principal', 'Desarrollo', 'Framework', null, 3),
  ('principal', 'Desarrollo', 'Plataforma', null, 4),
  ('principal', 'Desarrollo', 'Restó', null, 5),
  ('principal', 'Desarrollo', 'Nexo/Empleados', null, 6),
  ('principal', 'Desarrollo', 'E-commerce', null, 7),
  ('principal', 'Desarrollo', 'TeamQ', null, 8),
  ('principal', 'Desarrollo', 'Pedidos', null, 9),
  ('principal', 'Desarrollo', 'Pagos digitales', null, 10),
  ('principal', 'Desarrollo', 'Facturador', null, 11),
  ('principal', 'Desarrollo', 'Ventas', null, 12),
  ('principal', 'Desarrollo', 'Stock', null, 13),
  ('principal', 'Desarrollo', 'Tesorería', null, 14),
  ('principal', 'Desarrollo', 'Compras', null, 15),
  ('principal', 'Desarrollo', null, 'Programador', 16),
  ('principal', 'Desarrollo', null, 'QA', 17),
  ('principal', 'Desarrollo', null, 'Analista Funcional', 18),
  ('principal', 'Comercial', null, null, 19),
  ('principal', 'Comercial', 'Venta Canal', null, 20),
  ('principal', 'Comercial', 'Venta Directa', null, 21),
  ('principal', 'Comercial', null, 'Ejecutivo de Cuentas', 22),
  ('principal', 'Administración', null, null, 23),
  ('principal', 'Backoffice', null, null, 24),
  ('principal', 'Backoffice', 'Infraestructura', null, 25),
  ('principal', 'Backoffice', 'Desarrollo interno', null, 26),
  ('principal', 'Backoffice', 'Infraestructura', 'Sysadmin', 27),
  ('principal', 'Backoffice', 'Infraestructura', 'Técnico', 28),
  ('principal', 'Backoffice', 'Desarrollo interno', 'Programador', 29),
  ('principal', 'Backoffice', 'Desarrollo interno', 'QA', 30),
  ('principal', 'Servicios', null, null, 31),
  ('principal', 'Servicios', 'Soporte EECC', null, 32),
  ('principal', 'Servicios', 'Soporte Canal', null, 33),
  ('principal', 'Servicios', 'Soporte Técnico', null, 34),
  ('principal', 'Servicios', 'Soporte ERP', null, 35),
  ('principal', 'Servicios', 'Soporte Restó', null, 36),
  ('principal', 'Servicios', 'Tango University', null, 37),
  ('principal', 'Servicios', 'Recepción Soporte', null, 38),
  ('tfactura', 'Desarrollo', null, null, 39),
  ('tfactura', 'Desarrollo', null, 'Programador', 40),
  ('tfactura', 'Desarrollo', null, 'QA', 41),
  ('tfactura', 'Soporte', null, null, 42),
  ('tfactura', 'Comercial', null, null, 43),
  ('tfactura', 'Diseño', null, null, 44),
  ('tfactura', 'Funcional', null, null, 45)
) as v(empresa, area, equipo, puesto, orden)
where not exists (select 1 from public.onboarding_estructura);

-- Avance y mini encuesta. RRHH ve todo; cada persona, por medio de las funciones de abajo, solo lo suyo.
create table if not exists public.onboarding_recorridos (
  email       text primary key,
  nombre      text not null,
  empresa     text not null check (empresa in ('principal', 'tfactura')),
  area        text not null,
  equipo      text,
  puesto      text,
  puntaje     integer check (puntaje between 1 and 5),
  gusto       text,
  mejorar     text,
  opino_el    timestamptz,
  created_at  timestamptz not null default now()
);
create table if not exists public.onboarding_avance (
  email     text not null references public.onboarding_recorridos (email) on update cascade on delete cascade,
  paso      uuid not null references public.onboarding_recursos (id) on delete cascade,
  hecho_el  timestamptz not null default now(),
  primary key (email, paso)
);
do $$ declare t text; begin
  foreach t in array array['onboarding_recorridos', 'onboarding_avance'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "RRHH gestiona" on public.%I', t);
    execute format('create policy "RRHH gestiona" on public.%I for all to authenticated using ((select public.es_rrhh())) with check ((select public.es_rrhh()))', t);
  end loop;
end $$;

create or replace function public.mi_onboarding() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'recorrido', (select to_jsonb(r) - 'email' from public.onboarding_recorridos r where r.email = yo.email),
    'hechos', (select coalesce(jsonb_agg(a.paso), '[]'::jsonb) from public.onboarding_avance a where a.email = yo.email))
  from public.mi_acceso() yo
$$;

-- Interna: anota qué recorrido está haciendo quien usa la app
create or replace function public.anotar_recorrido(lugar jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare yo public.accesos := public.mi_acceso();
begin
  if yo.email is null then raise exception 'No tenés acceso.' using errcode = '42501'; end if;
  if btrim(coalesce(lugar ->> 'area', '')) = '' or length(lugar::text) > 1000 then raise exception 'Los datos no son válidos.'; end if;
  insert into public.onboarding_recorridos (email, nombre, empresa, area, equipo, puesto)
  values (yo.email, yo.nombre, lugar ->> 'empresa', lugar ->> 'area', lugar ->> 'equipo', lugar ->> 'puesto')
  on conflict (email) do update set nombre = excluded.nombre, empresa = excluded.empresa, area = excluded.area, equipo = excluded.equipo, puesto = excluded.puesto;
  return yo.email;
end $$;

create or replace function public.marcar_onboarding(paso uuid, hecho boolean, lugar jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare quien text := public.anotar_recorrido(lugar);
begin
  if not exists (select 1 from public.onboarding_recursos r where r.id = marcar_onboarding.paso) then raise exception 'Ese paso ya no existe. Actualizá la página.'; end if;
  if hecho then
    insert into public.onboarding_avance (email, paso) values (quien, marcar_onboarding.paso) on conflict do nothing;
  else
    delete from public.onboarding_avance a where a.email = quien and a.paso = marcar_onboarding.paso;
  end if;
end $$;

create or replace function public.opinar_onboarding(puntaje integer, gusto text, mejorar text, lugar jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare quien text;
begin
  if puntaje is null or puntaje not between 1 and 5 then raise exception 'Falta elegir un puntaje de 1 a 5.'; end if;
  quien := public.anotar_recorrido(lugar);
  update public.onboarding_recorridos r set puntaje = opinar_onboarding.puntaje, gusto = nullif(left(btrim(opinar_onboarding.gusto), 2000), ''),
    mejorar = nullif(left(btrim(opinar_onboarding.mejorar), 2000), ''), opino_el = now() where r.email = quien;
end $$;

revoke all on function public.mi_onboarding(), public.anotar_recorrido(jsonb), public.marcar_onboarding(uuid, boolean, jsonb),
  public.opinar_onboarding(integer, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.mi_onboarding(), public.marcar_onboarding(uuid, boolean, jsonb), public.opinar_onboarding(integer, text, text, jsonb) to authenticated;

commit;

notify pgrst, 'reload schema';

select empresa, count(*) filter (where equipo is null and puesto is null) as areas, count(*) filter (where equipo is not null and puesto is null) as equipos
from public.onboarding_estructura where not oculto group by empresa order by empresa;
