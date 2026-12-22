-- Evaluaciones por persona: distingue la de desempeño anual de la de período de prueba.
-- No borra nada; las que ya existen quedan como anuales.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").

alter table public.evaluaciones_personales add column if not exists tipo text not null default 'anual';

notify pgrst, 'reload schema';
