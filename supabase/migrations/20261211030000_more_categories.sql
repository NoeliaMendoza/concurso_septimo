alter table public.zones
  add column if not exists hardware_count integer check (hardware_count >= 0),
  add column if not exists beauty_count integer check (beauty_count >= 0),
  add column if not exists clothing_count integer check (clothing_count >= 0),
  add column if not exists autoparts_count integer check (autoparts_count >= 0);
