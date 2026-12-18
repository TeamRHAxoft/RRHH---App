-- Búsquedas: lo que se carga en la etapa de Screening de cada candidato
-- (un texto y/o un archivo PDF o Word). No borra nada.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").

alter table public.candidates add column if not exists screening_texto text;
alter table public.candidates add column if not exists screening_path text;
alter table public.candidates add column if not exists screening_nombre text;
