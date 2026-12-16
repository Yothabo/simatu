-- Operator-run setup for the Vercel Hobby discovery-event request limiter.
-- This is NOT an application migration. Do not execute against the hosted
-- Supabase project until the owner approves the schema change and Preview plan.
--
-- The Vercel handler sends a daily HMAC-SHA256 fingerprint of the trusted
-- proxy IP. No raw IP address or user-agent is persisted.
--
-- The function enforces a fixed window of 60 POST requests per IP per UTC
-- minute. It is atomic under concurrent requests and fails closed at the API
-- boundary if the function/table is unavailable.
--
-- Runtime access is restricted to the postgres database role used by
-- SUPABASE_DB_RUNTIME_URL. Supabase client roles cannot read the limiter table
-- or execute the function.

begin;

create table if not exists public.marketplace_discovery_event_rate_limits (
  bucket_started_at timestamptz not null,
  ip_fingerprint text not null
    check (ip_fingerprint ~ '^[0-9a-f]{64}$'),
  request_count integer not null
    check (request_count between 1 and 60),
  expires_at timestamptz not null,
  constraint marketplace_discovery_event_rate_limits_pkey
    primary key (bucket_started_at, ip_fingerprint)
);

create index if not exists marketplace_discovery_event_rate_limits_expiry_idx
  on public.marketplace_discovery_event_rate_limits (expires_at);

alter table public.marketplace_discovery_event_rate_limits
  enable row level security;

revoke all on table public.marketplace_discovery_event_rate_limits
  from public, anon, authenticated, service_role;

create or replace function public.consume_marketplace_discovery_event_rate_limit(
  p_ip_fingerprint text
)
returns table (
  allowed boolean,
  remaining integer,
  reset_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_now timestamptz := clock_timestamp();
  v_bucket timestamptz := date_trunc('minute', v_now);
  v_count integer := null;
begin
  if p_ip_fingerprint is null
     or p_ip_fingerprint !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid discovery-event rate-limit fingerprint.';
  end if;

  -- Keep the table bounded without requiring a paid scheduler.
  delete from public.marketplace_discovery_event_rate_limits
   where expires_at < v_now;

  insert into public.marketplace_discovery_event_rate_limits as current_bucket
    (bucket_started_at, ip_fingerprint, request_count, expires_at)
  values
    (v_bucket, p_ip_fingerprint, 1, v_bucket + interval '1 day')
  on conflict (bucket_started_at, ip_fingerprint)
  do update
    set request_count = current_bucket.request_count + 1
    where current_bucket.request_count < 60
  returning request_count into v_count;

  if v_count is null then
    return query select false, 0, v_bucket + interval '1 minute';
  else
    return query select true, 60 - v_count, v_bucket + interval '1 minute';
  end if;
end;
$function$;

revoke all on function public.consume_marketplace_discovery_event_rate_limit(text)
  from public, anon, authenticated, service_role;
grant execute on function public.consume_marketplace_discovery_event_rate_limit(text)
  to postgres;

commit;

-- Rollback (only if the application no longer calls this limiter):
-- begin;
-- drop function if exists public.consume_marketplace_discovery_event_rate_limit(text);
-- drop table if exists public.marketplace_discovery_event_rate_limits;
-- commit;
