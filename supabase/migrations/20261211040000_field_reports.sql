begin;

-- Aportes de campo: negocios y puntos de afluencia marcados con el GPS por personas con cuenta.
-- Se muestran a todos al instante; quien modera puede ocultarlos cambiando status a 'rejected'.
create table public.field_reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('business', 'attractor')),
  name text not null check (length(trim(name)) between 2 and 80),
  category text check (category in (
    'grocery', 'pharmacy', 'restaurant', 'bakery', 'cafe', 'hardware', 'beauty', 'clothing', 'autoparts'
  )),
  weight smallint check (weight between 1 and 5),
  latitude double precision not null check (latitude between -0.701 and 0.019),
  longitude double precision not null check (longitude between -79.549 and -78.745),
  accuracy_m real not null check (accuracy_m > 0 and accuracy_m <= 100),
  status text not null default 'visible' check (status in ('visible', 'rejected')),
  created_at timestamptz not null default now(),
  check (
    (kind = 'business' and category is not null and weight is null) or
    (kind = 'attractor' and category is null and weight is not null)
  )
);

create index field_reports_visible_idx on public.field_reports (created_at desc) where status = 'visible';
create index field_reports_owner_day_idx on public.field_reports (owner_id, created_at desc);

alter table public.field_reports enable row level security;
revoke all on public.field_reports from public, anon, authenticated;
grant select (id, kind, name, category, weight, latitude, longitude, created_at, status)
  on public.field_reports to anon, authenticated;
grant insert (kind, name, category, weight, latitude, longitude, accuracy_m) on public.field_reports to authenticated;
grant all on public.field_reports to service_role;

create policy "Read visible field reports" on public.field_reports
  for select to anon, authenticated
  using (status = 'visible');

-- Cuenta los aportes de hoy (hora de Ecuador) sin exponer owner_id a los clientes.
create function public.field_reports_today()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.field_reports
  where owner_id = auth.uid()
    and created_at >= ((now() at time zone 'America/Guayaquil')::date at time zone 'America/Guayaquil');
$$;

revoke all on function public.field_reports_today() from public, anon;
grant execute on function public.field_reports_today() to authenticated;

-- Hasta 30 aportes por persona y día para frenar el abuso.
create policy "Insert own field reports" on public.field_reports
  for insert to authenticated
  with check (
    (select auth.uid()) = owner_id and status = 'visible' and public.field_reports_today() < 30
  );

commit;
