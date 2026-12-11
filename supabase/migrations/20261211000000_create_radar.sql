begin;

create table public.zones (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  south double precision not null check (south between -85 and 85),
  west double precision not null check (west between -180 and 180),
  north double precision not null check (north between -85 and 85),
  east double precision not null check (east between -180 and 180),
  grocery_count integer not null check (grocery_count >= 0),
  pharmacy_count integer not null check (pharmacy_count >= 0),
  restaurant_count integer not null check (restaurant_count >= 0),
  bakery_count integer not null check (bakery_count >= 0),
  is_published boolean not null default false,
  check (south < north and west < east)
);

create table public.attractors (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.zones(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  weight smallint not null check (weight between 1 and 5)
);

create index attractors_zone_id_idx on public.attractors (zone_id);
create index zones_published_name_idx on public.zones (name, id) where is_published;

alter table public.zones enable row level security;
alter table public.attractors enable row level security;

revoke all on public.zones, public.attractors from public, anon, authenticated;
grant select on public.zones, public.attractors to anon, authenticated;
grant select, insert, update, delete on public.zones, public.attractors to service_role;

create policy "Read published zones" on public.zones
  for select to anon, authenticated
  using (is_published);

create policy "Read attractors in published zones" on public.attractors
  for select to anon, authenticated
  using (exists (
    select 1 from public.zones
    where zones.id = attractors.zone_id and zones.is_published
  ));

commit;
