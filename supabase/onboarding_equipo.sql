-- Onboarding: el líder ve el avance de las personas que ingresaron a su equipo. No borra nada y se puede correr más de una vez.
-- Correr en Supabase → SQL Editor → New query → Run. Va después de formularios_ingreso.sql y onboarding_estructura.sql.

do $$ begin
  if to_regprocedure('public.es_mi_formulario(public.accesos, text, public.ingresos)') is null then raise exception 'Primero hay que correr formularios_ingreso.sql y después este archivo.'; end if;
  if to_regclass('public.onboarding_recorridos') is null then raise exception 'Primero hay que correr onboarding_estructura.sql y después este archivo.'; end if;
end $$;

begin;

-- El líder es el que figura en el ingreso, por nombre o por mail. Se ven los ingresos del último año.
-- La opinión de la mini encuesta no se incluye: es solo para RRHH.
-- "persona" es para «Ver como»: solo RRHH puede pedir lo que ve otro.
create or replace function public.onboarding_equipo(persona text default null) returns setof jsonb
language plpgsql stable security definer set search_path = '' as $$
declare yo public.accesos;
begin
  if persona is null then
    yo := public.mi_acceso();
  else
    if not public.es_rrhh() then raise exception 'Solo RRHH puede ver la app como otra persona.' using errcode = '42501'; end if;
    select * into yo from public.accesos a where a.email = lower(btrim(persona));
  end if;
  if yo.rol is distinct from 'lider' then return; end if;
  return query
    select t.dato from (
      select distinct on (r.email) i.nombre_apellido as nombre, jsonb_build_object(
        'nombre', i.nombre_apellido, 'ingreso', i.fecha_estimada_ingreso,
        'empresa', r.empresa, 'area', r.area, 'equipo', r.equipo, 'puesto', r.puesto,
        'hechos', (select coalesce(jsonb_agg(jsonb_build_object('paso', a.paso, 'hecho_el', a.hecho_el)), '[]'::jsonb) from public.onboarding_avance a where a.email = r.email)) as dato
      from public.ingresos i join public.onboarding_recorridos r on r.email = lower(btrim(i.mail_colaborador))
      where public.es_mi_formulario(yo, 'prueba', i) and not coalesce(i.renuncia, false)
        and (i.fecha_estimada_ingreso is null or i.fecha_estimada_ingreso > current_date - 365)
      order by r.email, i.fecha_estimada_ingreso desc nulls last) t
    order by t.nombre;
end $$;

revoke all on function public.onboarding_equipo(text) from public, anon, authenticated;
grant execute on function public.onboarding_equipo(text) to authenticated;

commit;

notify pgrst, 'reload schema';

select 'Avance del equipo listo' as resultado;
