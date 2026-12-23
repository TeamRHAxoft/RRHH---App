-- Accesos: RRHH administra todo; líderes y colaboradores entran y ven solo lo suyo. No borra nada.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").
-- Al terminar muestra la lista de quienes quedaron como RRHH: revisala.
--
-- IMPORTANTE para más adelante: cada tabla nueva tiene que sumar su regla "Solo RRHH"
-- (alcanza con volver a correr este archivo, que las pone en todas).

begin;

-- 1) Quién entra y como qué. "nombre" es el que figura en las evaluaciones.
create table if not exists public.accesos (
  email       text primary key check (email = lower(btrim(email)) and email like '%_@_%'),
  nombre      text not null check (char_length(btrim(nombre)) between 1 and 200),
  rol         text not null check (rol in ('rrhh', 'lider', 'colaborador')),
  created_at  timestamptz not null default now()
);

-- La primera vez, el equipo que ya usa la app queda como RRHH (solo cuentas de Axoft confirmadas)
insert into public.accesos (email, nombre, rol)
select lower(u.email), coalesce(nullif(btrim(p.display_name), ''), split_part(u.email, '@', 1)), 'rrhh'
from auth.users u left join public.profiles p on p.id = u.id
where u.email ilike '%axoft%' and u.email_confirmed_at is not null
  and not exists (select 1 from public.accesos)
on conflict (email) do nothing;

do $$ begin
  if not exists (select 1 from public.accesos where rol = 'rrhh') then
    raise exception 'No quedó nadie como RRHH. No se cambió nada: avisale a Claude.';
  end if;
end $$;

-- 2) Funciones para saber quién está usando la app
create or replace function public.mi_acceso() returns public.accesos
language sql stable security definer set search_path = '' as $$
  select a.* from auth.users u join public.accesos a on a.email = lower(u.email)
  where u.id = auth.uid() and u.email_confirmed_at is not null
$$;

create or replace function public.mi_rol() returns text
language sql stable security definer set search_path = '' as $$ select (public.mi_acceso()).rol $$;

create or replace function public.es_rrhh() returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce(public.mi_rol() = 'rrhh', false) $$;

create or replace function public.es_perfil_rrhh(perfil uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.es_rrhh() and exists (
    select 1 from auth.users u join public.accesos a on a.email = lower(u.email) where u.id = perfil and a.rol = 'rrhh')
$$;

-- Compara nombres sin importar orden, tildes ni mayúsculas (igual que la app)
create or replace function public.nombre_normal(t text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(string_agg(x, ' ' order by x collate "C"), '')
  from regexp_split_to_table(lower(regexp_replace(normalize(coalesce(t, ''), NFD), U&'[\0300-\036F]', '', 'g')), '[\s,]+') x
  where x <> ''
$$;

-- Nadie se puede sacar a sí mismo: así siempre queda alguien de RRHH
create or replace function public.cuidar_accesos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.email = (public.mi_acceso()).email and (tg_op = 'DELETE' or new.rol <> old.rol or new.email <> old.email) then
    raise exception 'No podés cambiar tu propio acceso.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists cuidar_accesos on public.accesos;
create trigger cuidar_accesos before update or delete on public.accesos for each row execute function public.cuidar_accesos();

-- 3) Bloqueo de todas las tablas. Son reglas "restrictive": se suman a las que ya hay y mandan sobre ellas.
do $$
declare
  t record;
  leen text[] := array['organigrama_personas', 'recursos', 'onboarding_recursos', 'onboarding_estructura', 'evaluacion_competencias'];
  c text;
begin
  for t in select r.relname as nombre, r.relrowsecurity as con_rls from pg_class r
           where r.relnamespace = 'public'::regnamespace and r.relkind in ('r', 'p') loop
    foreach c in array array['todo', 'ver', 'agregar', 'editar', 'borrar'] loop
      execute format('drop policy if exists %I on public.%I', 'Solo RRHH ' || c, t.nombre);
    end loop;

    if not t.con_rls then
      execute format('alter table public.%I enable row level security', t.nombre);
      execute format('drop policy if exists "RRHH gestiona" on public.%I', t.nombre);
      execute format('create policy "RRHH gestiona" on public.%I for all to authenticated using ((select public.es_rrhh())) with check ((select public.es_rrhh()))', t.nombre);
    end if;

    if t.nombre = any (leen) or t.nombre in ('config_publica', 'turnos_rrhh', 'profiles') then
      if t.nombre = any (leen) then
        execute format('create policy "Solo RRHH ver" on public.%I as restrictive for select to public using ((select public.mi_rol()) is not null)', t.nombre);
      elsif t.nombre = 'turnos_rrhh' then
        execute format('create policy "Solo RRHH ver" on public.%I as restrictive for select to public using ((select public.es_rrhh()))', t.nombre);
      elsif t.nombre = 'profiles' then
        execute format('create policy "Solo RRHH ver" on public.%I as restrictive for select to public using (id = (select auth.uid()) or public.es_perfil_rrhh(id))', t.nombre);
      end if;
      if t.nombre <> 'turnos_rrhh' then -- cualquiera puede pedir una reunión
        execute format('create policy "Solo RRHH agregar" on public.%I as restrictive for insert to public with check ((select public.es_rrhh()))', t.nombre);
      end if;
      execute format('create policy "Solo RRHH editar" on public.%I as restrictive for update to public using ((select public.es_rrhh())) with check ((select public.es_rrhh()))', t.nombre);
      execute format('create policy "Solo RRHH borrar" on public.%I as restrictive for delete to public using ((select public.es_rrhh()))', t.nombre);
    else
      execute format('create policy "Solo RRHH todo" on public.%I as restrictive for all to public using ((select public.es_rrhh())) with check ((select public.es_rrhh()))', t.nombre);
    end if;
  end loop;
end $$;

-- 4) Archivos: líderes y colaboradores solo bajan los de Recursos y ven las fotos del organigrama
drop policy if exists "Solo RRHH ver archivos" on storage.objects;
create policy "Solo RRHH ver archivos" on storage.objects as restrictive for select to public
  using ((select public.es_rrhh()) or (bucket_id in ('recursos', 'organigrama') and (select public.mi_rol()) is not null));
drop policy if exists "Solo RRHH sube archivos" on storage.objects;
create policy "Solo RRHH sube archivos" on storage.objects as restrictive for insert to public with check ((select public.es_rrhh()));
drop policy if exists "Solo RRHH edita archivos" on storage.objects;
create policy "Solo RRHH edita archivos" on storage.objects as restrictive for update to public using ((select public.es_rrhh())) with check ((select public.es_rrhh()));
drop policy if exists "Solo RRHH borra archivos" on storage.objects;
create policy "Solo RRHH borra archivos" on storage.objects as restrictive for delete to public using ((select public.es_rrhh()));

-- 5) Evaluaciones: cada uno recibe solo las suyas o las de su equipo, y solo lo que ya está terminado de la otra parte
create or replace function public.mis_evaluaciones() returns setof jsonb
language sql stable security definer set search_path = '' as $$
  with yo as (select rol, public.nombre_normal(nombre) as n from public.mi_acceso() where rol in ('lider', 'colaborador')),
  e as (
    select v.*, public.nombre_normal(v.colaborador) as nc, public.nombre_normal(v.lider) as nl,
      v.year * 2 + (case when v.tipo = 'prueba' then 0 else 1 end) as momento
    from public.evaluaciones_personales v),
  m as (
    select e.*, case
      when e.nc = yo.n then 'colaborador'
      when yo.rol = 'lider' and e.nl = yo.n then 'lider'
      when yo.rol = 'lider' and e.lider_lista and exists (
        select 1 from e x where x.nl = yo.n and x.nc <> yo.n and x.momento > e.momento
          and case when btrim(coalesce(x.legajo, '')) <> '' and btrim(coalesce(e.legajo, '')) <> ''
            then btrim(x.legajo) = btrim(e.legajo) else x.nc = e.nc end) then 'anterior'
      end as soy
    from e cross join yo where yo.n <> '')
  select to_jsonb(m) - array['nc', 'nl', 'momento', 'created_by', 'datos_lider', 'datos_auto'] || jsonb_build_object(
    'datos_lider', case when m.soy = 'colaborador' and not m.lider_lista then '{}'::jsonb else m.datos_lider end,
    'datos_auto', case when m.soy = 'colaborador' or m.auto_lista then m.datos_auto
      else jsonb_strip_nulls(jsonb_build_object('comentarios_finales', m.datos_auto -> 'comentarios_finales', 'comentarios_el', m.datos_auto -> 'comentarios_el')) end)
  from m where m.soy is not null
  order by m.year desc, m.colaborador
$$;

-- Guarda solo la parte que le toca a quien está usando la app. Las fechas las pone el sistema.
create or replace function public.guardar_mi_evaluacion(evaluacion uuid, datos jsonb, terminada boolean, respuesta text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  yo public.accesos := public.mi_acceso();
  v public.evaluaciones_personales;
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  n text := public.nombre_normal(yo.nombre);
begin
  if yo.rol is null or yo.rol not in ('lider', 'colaborador') or n = '' then raise exception 'No tenés acceso a esta evaluación.' using errcode = '42501'; end if;
  if jsonb_typeof(datos) is distinct from 'object' or length(datos::text) > 300000 then raise exception 'Los datos no son válidos.'; end if;
  select * into v from public.evaluaciones_personales where id = evaluacion for update;
  if v.id is null or not (public.nombre_normal(v.colaborador) = n or (yo.rol = 'lider' and public.nombre_normal(v.lider) = n)) then
    raise exception 'No tenés acceso a esta evaluación.' using errcode = '42501';
  end if;
  if v.fecha_feedback is not null or btrim(coalesce(v.datos_auto ->> 'comentarios_finales', '')) <> '' then
    raise exception 'La evaluación ya está cerrada. Si hay que corregir algo, pedíselo a RRHH.';
  end if;

  if public.nombre_normal(v.colaborador) = n then
    datos := datos - array['comentarios_finales', 'comentarios_el'];
    if btrim(coalesce(respuesta, '')) <> '' then
      if not v.lider_lista then raise exception 'Todavía no podés responder: falta que tu líder termine su parte.'; end if;
      datos := datos || jsonb_build_object('comentarios_finales', left(btrim(respuesta), 4000));
      v.fecha_feedback := hoy;
    end if;
    update public.evaluaciones_personales
      set datos_auto = datos, auto_lista = coalesce(terminada, false), fecha_feedback = v.fecha_feedback, updated_at = now() where id = v.id;
  else
    if terminada and (btrim(coalesce(datos ->> 'comentarios', '')) = '' or btrim(coalesce(datos ->> 'resumen', '')) = '') then
      raise exception 'Para terminar faltan los comentarios del líder o el resumen cualitativo.';
    end if;
    datos := datos || jsonb_build_object('completada_el',
      case when not coalesce(terminada, false) then null when v.lider_lista then v.datos_lider -> 'completada_el' else to_jsonb(hoy) end);
    update public.evaluaciones_personales
      set datos_lider = datos, lider_lista = coalesce(terminada, false), updated_at = now() where id = v.id;
  end if;
end $$;

revoke all on function public.mis_evaluaciones(), public.guardar_mi_evaluacion(uuid, jsonb, boolean, text), public.cuidar_accesos() from public, anon;
grant execute on function public.mis_evaluaciones(), public.guardar_mi_evaluacion(uuid, jsonb, boolean, text) to authenticated;
grant execute on function public.mi_acceso(), public.mi_rol(), public.es_rrhh(), public.es_perfil_rrhh(uuid) to anon, authenticated;

commit;

notify pgrst, 'reload schema';

select nombre, email, rol from public.accesos order by rol, nombre;
