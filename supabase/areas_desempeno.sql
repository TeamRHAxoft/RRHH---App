-- Áreas de Evaluación de Desempeño → Seguimiento, para editarlas desde la app. No borra nada.
-- Correr en Supabase → SQL Editor → New query → Run. Se puede correr más de una vez.

do $$ begin
  if to_regclass('public.opciones_listas') is null then
    raise exception 'Primero hay que correr opciones_listas.sql y después este archivo.';
  end if;
end $$;

alter table public.opciones_listas drop constraint if exists opciones_listas_lista_check;
alter table public.opciones_listas add constraint opciones_listas_lista_check
  check (lista in ('area', 'puesto', 'lider', 'fuente', 'area_desempeno'));

-- Las áreas de hoy, en el mismo orden (solo si todavía no hay ninguna)
insert into public.opciones_listas (lista, valor, created_at)
select 'area_desempeno', v.valor, now() - (10 - v.orden) * interval '1 minute' from (values
  (1, 'Desarrollo'), (2, 'Comercial'), (3, 'Administración'), (4, 'Backoffice'), (5, 'Servicios'), (6, 'Tfactura')
) as v(orden, valor)
where not exists (select 1 from public.opciones_listas where lista = 'area_desempeno');

select valor as "Áreas de Seguimiento" from public.opciones_listas where lista = 'area_desempeno' order by created_at;
