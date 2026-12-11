alter table public.zones
  add column if not exists cafe_count integer check (cafe_count >= 0);
