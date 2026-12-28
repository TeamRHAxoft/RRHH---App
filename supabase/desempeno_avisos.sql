-- Desempeño: guarda cuándo se le avisó por mail al líder y al colaborador. No borra nada y se puede correr más de una vez.
-- Correr en Supabase → SQL Editor → New query → Run.
alter table public.evaluaciones_personales add column if not exists aviso_lider_el date;
alter table public.evaluaciones_personales add column if not exists aviso_auto_el date;
alter table public.evaluaciones_personales add column if not exists aviso_respuesta_el date;

notify pgrst, 'reload schema';

select 'Avisos de desempeño listos' as resultado;
