-- Ingresos → Envíos: formularios que se completan en la app. No borra nada y se puede correr más de una vez.
-- Correr en Supabase → SQL Editor → New query → Run. Va después de ingresos_envios.sql y accesos.sql.

do $$ begin
  if to_regclass('public.ingreso_envios') is null then raise exception 'Primero hay que correr ingresos_envios.sql y después este archivo.'; end if;
  if to_regclass('public.accesos') is null then raise exception 'Primero hay que correr accesos.sql y después este archivo.'; end if;
end $$;

begin;

-- Las preguntas de cada formulario (una fila por envío)
create table if not exists public.ingreso_formularios (
  tipo        text primary key check (tipo in ('confirmacion', 'encuesta', 'seguimiento', 'prueba')),
  intro       text not null default '',
  campos      jsonb not null default '[]' check (jsonb_typeof(campos) = 'array'),
  updated_at  timestamptz not null default now()
);
alter table public.ingreso_formularios enable row level security;
drop policy if exists "RRHH gestiona" on public.ingreso_formularios;
create policy "RRHH gestiona" on public.ingreso_formularios
  for all to authenticated using ((select public.es_rrhh())) with check ((select public.es_rrhh()));

-- Las respuestas de cada persona: { respuestas, terminado, por, el, campos, intro }
alter table public.ingreso_envios add column if not exists formulario jsonb;

-- ¿Le toca este formulario a quien está usando la app? Por nombre o por mail.
create or replace function public.es_mi_formulario(yo public.accesos, tipo text, i public.ingresos) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(case
    when tipo in ('confirmacion', 'prueba') then yo.rol = 'lider'
      and (public.nombre_normal(i.lider) = nullif(public.nombre_normal(yo.nombre), '') or lower(btrim(i.mail_lider)) = yo.email)
      and public.nombre_normal(i.nombre_apellido) <> public.nombre_normal(yo.nombre)
    when tipo in ('encuesta', 'seguimiento') then yo.rol in ('lider', 'colaborador')
      and (public.nombre_normal(i.nombre_apellido) = nullif(public.nombre_normal(yo.nombre), '') or lower(btrim(i.mail_colaborador)) = yo.email)
    end, false)
$$;

-- Los formularios que le mandaron. De la planilla de Ingresos salen solo los datos que el formulario usa.
create or replace function public.mis_formularios() returns setof jsonb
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
  from public.mi_acceso() yo
  join public.ingreso_envios e on yo.rol in ('lider', 'colaborador') and e.enviado_el is not null
  join public.ingresos i on i.id = e.ingreso_id
  left join public.ingreso_formularios f on f.tipo = e.tipo
  cross join lateral (select coalesce((e.formulario ->> 'terminado')::boolean, false) as listo) t
  cross join lateral (select coalesce(case when t.listo then e.formulario -> 'campos' else f.campos end, '[]'::jsonb) as campos) c
  where jsonb_array_length(c.campos) > 0 and (t.listo or e.recibido_el is null) and public.es_mi_formulario(yo, e.tipo, i)
  order by t.listo, e.enviado_el desc
$$;

-- Guarda las respuestas. Lo usa también RRHH cuando completa uno. Las fechas las pone el sistema.
create or replace function public.guardar_mi_formulario(envio uuid, respuestas jsonb, terminado boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  yo public.accesos := public.mi_acceso();
  e public.ingreso_envios;
  i public.ingresos;
  f public.ingreso_formularios;
  limpias jsonb;
  falta text;
  fin boolean := coalesce(terminado, false);
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if yo.rol is null then raise exception 'No tenés acceso a este formulario.' using errcode = '42501'; end if;
  if jsonb_typeof(respuestas) is distinct from 'object' or length(respuestas::text) > 200000 then raise exception 'Los datos no son válidos.'; end if;
  select * into e from public.ingreso_envios where id = envio for update;
  select * into i from public.ingresos where id = e.ingreso_id;
  if e.id is null or not (yo.rol = 'rrhh' or (e.enviado_el is not null and public.es_mi_formulario(yo, e.tipo, i))) then
    raise exception 'No tenés acceso a este formulario.' using errcode = '42501';
  end if;
  if coalesce((e.formulario ->> 'terminado')::boolean, false) or (yo.rol <> 'rrhh' and e.recibido_el is not null) then
    raise exception 'El formulario ya está terminado. Si hay que corregir algo, pedíselo a RRHH.';
  end if;
  select * into f from public.ingreso_formularios x where x.tipo = e.tipo;
  if f.tipo is null then raise exception 'RRHH todavía no armó este formulario.'; end if;

  select coalesce(jsonb_object_agg(r.key, r.value), '{}'::jsonb) into limpias from jsonb_each(respuestas) r
    where exists (select 1 from jsonb_array_elements(f.campos) c where c ->> 'id' = r.key and c ->> 'tipo' <> 'titulo');
  if fin then
    select c ->> 'texto' into falta from jsonb_array_elements(f.campos) with ordinality as l(c, n)
      where c ->> 'tipo' <> 'titulo' and (c ->> 'obligatorio')::boolean and btrim(coalesce(limpias ->> (c ->> 'id'), '')) in ('', '[]') order by n limit 1;
    if falta is not null then raise exception 'Falta completar: %.', falta; end if;
  end if;

  update public.ingreso_envios set
    formulario = jsonb_build_object('respuestas', limpias, 'terminado', fin) || case when fin
      then jsonb_build_object('por', yo.nombre, 'el', hoy, 'campos', f.campos, 'intro', f.intro) else '{}'::jsonb end,
    enviado_el = case when fin then coalesce(e.enviado_el, hoy) else e.enviado_el end,
    recibido_el = case when fin then hoy else e.recibido_el end
  where id = e.id;

  -- La planilla de Ingresos queda al día
  if fin and e.tipo = 'prueba' then
    update public.ingresos set consulta_prueba_enviada = true, fecha_envio_consulta_prueba = coalesce(fecha_envio_consulta_prueba, e.enviado_el, hoy),
      paso_periodo_prueba = case limpias ->> 'confirma_puesto' when 'si' then true when 'no' then false end, updated_at = now() where id = i.id;
  elsif fin and e.tipo = 'seguimiento' then
    update public.ingresos set entrevista_seguimiento_hecha = true, fecha_entrevista_seguimiento = coalesce(fecha_entrevista_seguimiento, hoy), updated_at = now() where id = i.id;
  end if;
end $$;

revoke all on function public.es_mi_formulario(public.accesos, text, public.ingresos), public.mis_formularios(), public.guardar_mi_formulario(uuid, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.mis_formularios(), public.guardar_mi_formulario(uuid, jsonb, boolean) to authenticated;

commit;

notify pgrst, 'reload schema';

select 'Formularios listos' as resultado;
