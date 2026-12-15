-- Eventos, participaciones y donaciones/fundaciones (una lista por año).
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").

create table if not exists public.eventos_rse (
  id          uuid primary key default gen_random_uuid(),
  tipo        text not null check (tipo in ('evento', 'participacion', 'donacion')),
  year        int not null,
  titulo      text not null check (char_length(titulo) between 1 and 300),
  fecha       date,
  estado      text not null default 'Pendiente' check (estado in ('Pendiente', 'En curso', 'Hecho')),
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);

create index if not exists eventos_rse_tipo_year on public.eventos_rse (tipo, year);

alter table public.eventos_rse enable row level security;

drop policy if exists "Equipo gestiona eventos_rse" on public.eventos_rse;
create policy "Equipo gestiona eventos_rse" on public.eventos_rse
  for all to authenticated using (true) with check (true);
