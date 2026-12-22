-- Opciones de los desplegables (áreas, puestos, líderes y fuentes), para editarlas desde la app. No borra nada.
-- Correr una sola vez en Supabase → SQL Editor → New query → Run
-- (fijate que el botón al lado de "Save" NO diga "Logs").

create table if not exists public.opciones_listas (
  id         uuid primary key default gen_random_uuid(),
  lista      text not null check (lista in ('area', 'puesto', 'lider', 'fuente')),
  valor      text not null check (length(trim(valor)) between 1 and 120),
  created_at timestamptz not null default now(),
  unique (lista, valor)
);

alter table public.opciones_listas enable row level security;
drop policy if exists "Equipo gestiona opciones_listas" on public.opciones_listas;
create policy "Equipo gestiona opciones_listas" on public.opciones_listas
  for all to authenticated using (true) with check (true);

-- Carga las opciones que ya usa la app (solo si la tabla está vacía)
insert into public.opciones_listas (lista, valor)
select v.lista, v.valor from (values
  ('area', 'Desarrollo'),
  ('area', 'Tfactura'),
  ('area', 'Servicios'),
  ('area', 'Backoffice'),
  ('area', 'Ventas'),
  ('area', 'Administración'),
  ('area', 'Medios'),
  ('area', 'Tango University'),
  ('puesto', 'Analista Funcional (ATF)'),
  ('puesto', 'Analista QA'),
  ('puesto', 'Programador SSR'),
  ('puesto', 'Programador SR'),
  ('puesto', 'Programador JR'),
  ('puesto', 'Soporte técnico'),
  ('puesto', 'Soporte EECC'),
  ('puesto', 'Diseñador Multimedial web'),
  ('puesto', 'Ejecutivo de cuentas'),
  ('puesto', 'PM'),
  ('puesto', 'Recepción'),
  ('puesto', 'Soporte ERP'),
  ('puesto', 'Asistente técnico IT'),
  ('puesto', 'Soporte'),
  ('puesto', 'SysAdmin'),
  ('lider', 'Marcelo Monforte'),
  ('lider', 'Diego Ruiz'),
  ('lider', 'Carlos Jaimes'),
  ('lider', 'Sebastian Reggiani'),
  ('lider', 'Emiliano'),
  ('lider', 'Diego Becú'),
  ('lider', 'Dario Flores'),
  ('lider', 'Dario Korec'),
  ('lider', 'Alejandro Prieto'),
  ('lider', 'Andrea'),
  ('lider', 'Alejandro Barbaro'),
  ('lider', 'Mariano'),
  ('lider', 'Gonzalo López'),
  ('lider', 'Patricia Peña'),
  ('lider', 'Mariela Barrios'),
  ('lider', 'Marco'),
  ('lider', 'Leimy Yanes'),
  ('lider', 'Gustavo Katsicas'),
  ('lider', 'Michelle Cordero'),
  ('lider', 'Marcos Novo'),
  ('lider', 'Gonzalo Musicó'),
  ('lider', 'Cecilia Giocoli'),
  ('lider', 'Mariano Amalfi'),
  ('lider', 'Roxana Fugazza'),
  ('lider', 'Pablo Avola'),
  ('lider', 'Cristian Torres'),
  ('lider', 'Martin Demarchi'),
  ('lider', 'Selva Passarello'),
  ('lider', 'Alejo Saldaña'),
  ('lider', 'Matias Fiori'),
  ('lider', 'Emilse Ravazzani'),
  ('lider', 'Jorge Velazquez'),
  ('lider', 'Brenda Cioffi'),
  ('fuente', 'Universidades'),
  ('fuente', 'Computrabajo'),
  ('fuente', 'Referidos'),
  ('fuente', 'Linkedin'),
  ('fuente', 'Fundacion Forge'),
  ('fuente', 'Alkemy'),
  ('fuente', 'Consultora Daniela'),
  ('fuente', 'Consultora Elisabeth'),
  ('fuente', 'Reingreso'),
  ('fuente', 'Reclutamiento propio de Axoft'),
  ('fuente', 'Feria de empleo'),
  ('fuente', 'Academia'),
  ('fuente', 'Fundacion pescar'),
  ('fuente', 'Fundación Empujar')
) as v(lista, valor)
where not exists (select 1 from public.opciones_listas);

notify pgrst, 'reload schema';
