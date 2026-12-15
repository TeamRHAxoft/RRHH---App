-- Pedidos de reunión con RRHH (página pública tipo Calendly).
-- Correr una sola vez en Supabase → SQL Editor → New query → Run.

create table if not exists public.turnos_rrhh (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (char_length(nombre) between 2 and 120),
  email       text not null check (char_length(email) between 5 and 160),
  area        text check (char_length(area) <= 80),
  tema        text not null check (char_length(tema) <= 80),
  detalle     text check (char_length(detalle) <= 1000),
  fecha       date not null,
  hora        time not null,
  estado      text not null default 'pendiente' check (estado in ('pendiente', 'confirmado', 'cancelado')),
  atendido_por text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);

-- No se pueden pedir dos reuniones en el mismo horario (salvo que una esté cancelada)
create unique index if not exists turnos_rrhh_horario_unico
  on public.turnos_rrhh (fecha, hora) where estado <> 'cancelado';

alter table public.turnos_rrhh enable row level security;

-- Cualquier persona con el link puede PEDIR un turno (solo agregar, nunca ver ni cambiar).
-- Días hábiles, de 10 a 17 h, en bloques de 30 minutos, desde hoy hasta 60 días.
drop policy if exists "Cualquiera puede pedir turno" on public.turnos_rrhh;
create policy "Cualquiera puede pedir turno" on public.turnos_rrhh
  for insert to anon, authenticated
  with check (
    estado = 'pendiente'
    and atendido_por is null
    and fecha >= current_date
    and fecha <= current_date + 60
    and extract(isodow from fecha) between 1 and 5
    and hora >= '10:00' and hora < '17:00'
    and extract(minute from hora) in (0, 30)
    and extract(second from hora) = 0
  );

-- Solo el equipo de RRHH (usuarios con sesión) ve y gestiona los pedidos
drop policy if exists "Equipo ve turnos" on public.turnos_rrhh;
create policy "Equipo ve turnos" on public.turnos_rrhh
  for select to authenticated using (true);

drop policy if exists "Equipo edita turnos" on public.turnos_rrhh;
create policy "Equipo edita turnos" on public.turnos_rrhh
  for update to authenticated using (true) with check (true);

drop policy if exists "Equipo borra turnos" on public.turnos_rrhh;
create policy "Equipo borra turnos" on public.turnos_rrhh
  for delete to authenticated using (true);

-- La página pública solo necesita saber qué horarios están ocupados (sin nombres ni temas)
create or replace function public.turnos_ocupados(desde date, hasta date)
returns table (fecha date, hora time)
language sql
security definer
set search_path = public
as $$
  select t.fecha, t.hora
  from public.turnos_rrhh t
  where t.estado <> 'cancelado'
    and t.fecha between desde and least(hasta, desde + 62)
$$;

revoke all on function public.turnos_ocupados(date, date) from public;
grant execute on function public.turnos_ocupados(date, date) to anon, authenticated;

-- Datos que se muestran en la página pública (por ahora: contacto de Administración de Personal)
create table if not exists public.config_publica (
  clave      text primary key,
  valor      text,
  updated_at timestamptz default now()
);

alter table public.config_publica enable row level security;

drop policy if exists "Todos leen config publica" on public.config_publica;
create policy "Todos leen config publica" on public.config_publica
  for select to anon, authenticated using (true);

drop policy if exists "Equipo edita config publica" on public.config_publica;
create policy "Equipo edita config publica" on public.config_publica
  for all to authenticated using (true) with check (true);

insert into public.config_publica (clave, valor)
values ('adm_personal_contacto', '')
on conflict (clave) do nothing;

-- Para que los pedidos nuevos aparezcan solos en el calendario
do $$ begin
  alter publication supabase_realtime add table public.turnos_rrhh;
exception when duplicate_object then null; end $$;
