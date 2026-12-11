begin;

-- Límite global diario de consultas a Google Places (Nearby Search Enterprise).
create table public.places_api_usage (
  usage_day date primary key,
  requests integer not null default 1 check (requests >= 1)
);

alter table public.places_api_usage enable row level security;
revoke all on public.places_api_usage from public, anon, authenticated;

create function public.claim_places_request(daily_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.places_api_usage (usage_day)
  values ((now() at time zone 'America/Guayaquil')::date)
  on conflict (usage_day) do update
    set requests = places_api_usage.requests + 1
    where places_api_usage.requests < daily_limit;
  return found;
end;
$$;

revoke all on function public.claim_places_request(integer) from public, anon, authenticated;
grant execute on function public.claim_places_request(integer) to service_role;

commit;
