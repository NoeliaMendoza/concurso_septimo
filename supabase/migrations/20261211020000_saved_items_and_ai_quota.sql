begin;

create table public.saved_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('search', 'report')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and payload @> '{"version":1}' and pg_column_size(payload) <= 32768),
  created_at timestamptz not null default now()
);

create index saved_items_owner_date_idx on public.saved_items (owner_id, created_at desc, id desc);
alter table public.saved_items enable row level security;
revoke all on public.saved_items from public, anon, authenticated;
grant select on public.saved_items to authenticated;
grant insert (kind, payload) on public.saved_items to authenticated;

create policy "Read own saved items" on public.saved_items
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Insert own saved items" on public.saved_items
  for insert to authenticated with check ((select auth.uid()) = owner_id);

create table public.report_ai_usage (
  owner_id uuid not null references auth.users(id) on delete cascade,
  usage_day date not null,
  requests integer not null default 1 check (requests between 1 and 10),
  primary key (owner_id, usage_day)
);

alter table public.report_ai_usage enable row level security;
revoke all on public.report_ai_usage from public, anon, authenticated;

create function public.claim_report_ai_request(request_owner uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.report_ai_usage (owner_id, usage_day)
  values (request_owner, (now() at time zone 'America/Guayaquil')::date)
  on conflict (owner_id, usage_day) do update
    set requests = report_ai_usage.requests + 1
    where report_ai_usage.requests < 10;
  return found;
end;
$$;

revoke all on function public.claim_report_ai_request(uuid) from public, anon, authenticated;
grant execute on function public.claim_report_ai_request(uuid) to service_role;

commit;
