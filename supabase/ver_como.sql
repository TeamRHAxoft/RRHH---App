-- «Ver como»: RRHH mira la app como la ve un líder o un colaborador. No borra nada y se puede correr más de una vez.
-- Correr en Supabase → SQL Editor → New query → Run. Va después de accesos.sql y formularios_ingreso.sql.
-- Si más adelante se vuelve a correr alguno de esos dos, volver a correr también este.

do $$ begin
  if to_regprocedure('public.mis_evaluaciones()') is null then raise exception 'Primero hay que correr accesos.sql y después este archivo.'; end if;
  if to_regprocedure('public.mis_formularios()') is null then raise exception 'Primero hay que correr formularios_ingreso.sql y después este archivo.'; end if;
end $$;

begin;

-- 1) Qué ve cada persona. Son las reglas de siempre, pero sirven para cualquiera de la lista de accesos.
--    Son internas: nadie las puede llamar desde afuera.
create or replace function public.evaluaciones_de(persona public.accesos) returns setof jsonb
language sql stable security definer set search_path = '' as $$
  with yo as (select persona.rol, public.nombre_normal(persona.nombre) as n where persona.rol in ('lider', 'colaborador')),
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

create or replace function public.formularios_de(yo public.accesos) returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id, 'tipo', e.tipo, 'persona', i.nombre_apellido, 'puesto', i.puesto, 'ingreso', i.fecha_estimada_ingreso, 'enviado_el', e.enviado_el,
    'terminado', t.listo, 'por', e.formulario ->> 'por', 'el', e.formulario ->> 'el',
    'intro', case when t.listo then e.formulario ->> 'intro' else f.intro end,
    'campos', c.campos,
    'respuestas', coalesce(e.formulario -> 'respuestas', '{}'::jsonb),
    'datos', (select coalesce(jsonb_object_agg(d.key, d.value), '{}'::jsonb) from jsonb_each(jsonb_build_object(
        'nombre_apellido', i.nombre_apellido, 'puesto', i.puesto, 'area', i.area, 'fecha_estimada_ingreso', i.fecha_estimada_ingreso, 'lider', i.lider,
        'solicitado_por', i.solicitado_por, 'mail_colaborador', i.mail_colaborador, 'mail_lider', i.mail_lider, 'fuente_reclutamiento', i.fuente_reclutamiento)) d
      where d.key = 'fecha_estimada_ingreso' or exists (select 1 from jsonb_array_elements(c.campos) x where x ->> 'tipo' = 'dato' and x ->> 'dato' = d.key)))
  from public.ingreso_envios e
  join public.ingresos i on i.id = e.ingreso_id
  left join public.ingreso_formularios f on f.tipo = e.tipo
  cross join lateral (select coalesce((e.formulario ->> 'terminado')::boolean, false) as listo) t
  cross join lateral (select coalesce(case when t.listo then e.formulario -> 'campos' else f.campos end, '[]'::jsonb) as campos) c
  where yo.rol in ('lider', 'colaborador') and e.enviado_el is not null
    and jsonb_array_length(c.campos) > 0 and (t.listo or e.recibido_el is null) and public.es_mi_formulario(yo, e.tipo, i)
  order by t.listo, e.enviado_el desc
$$;

-- 2) Lo que ve quien está usando la app
create or replace function public.mis_evaluaciones() returns setof jsonb
language sql stable security definer set search_path = '' as $$ select public.evaluaciones_de(public.mi_acceso()) $$;

create or replace function public.mis_formularios() returns setof jsonb
language sql stable security definer set search_path = '' as $$ select public.formularios_de(public.mi_acceso()) $$;

-- 3) Lo que ve otra persona. Solo para RRHH y solo para mirar.
create or replace function public.ver_como(persona text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.accesos;
begin
  if not public.es_rrhh() then raise exception 'Solo RRHH puede ver la app como otra persona.' using errcode = '42501'; end if;
  select * into a from public.accesos x where x.email = lower(btrim(persona)) and x.rol in ('lider', 'colaborador');
  if a.email is null then raise exception 'Esa persona ya no tiene acceso de líder ni de colaborador.'; end if;
  return jsonb_build_object('rol', a.rol, 'nombre', a.nombre,
    'evaluaciones', (select coalesce(jsonb_agg(t.f order by t.n), '[]'::jsonb) from public.evaluaciones_de(a) with ordinality as t(f, n)),
    'formularios', (select coalesce(jsonb_agg(t.f order by t.n), '[]'::jsonb) from public.formularios_de(a) with ordinality as t(f, n)));
end $$;

revoke all on function public.evaluaciones_de(public.accesos), public.formularios_de(public.accesos), public.mis_evaluaciones(),
  public.mis_formularios(), public.ver_como(text) from public, anon, authenticated;
grant execute on function public.mis_evaluaciones(), public.mis_formularios(), public.ver_como(text) to authenticated;

commit;

notify pgrst, 'reload schema';

select '«Ver como» listo' as resultado;
