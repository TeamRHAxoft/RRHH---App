-- ISO como lista: carpeta donde está cada documento y estado por año
-- (Pendiente / Subido). Adjuntar el archivo es opcional.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").

alter table public.iso_items add column if not exists carpeta text
  check (char_length(carpeta) <= 500);

create table if not exists public.iso_estados (
  item_id          uuid not null references public.iso_items(id) on delete cascade,
  year             int not null,
  estado           text not null default 'Pendiente' check (estado in ('Pendiente', 'Subido')),
  actualizado_por  text,
  updated_at       timestamptz not null default now(),
  primary key (item_id, year)
);

alter table public.iso_estados enable row level security;

drop policy if exists "Equipo gestiona iso_estados" on public.iso_estados;
create policy "Equipo gestiona iso_estados" on public.iso_estados
  for all to authenticated using (true) with check (true);
