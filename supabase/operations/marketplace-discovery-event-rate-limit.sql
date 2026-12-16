-- Operator-run setup for the Vercel Hobby discovery-event request limiter.
-- Apply only to the approved shared non-production Simatu Supabase project.
-- This is a database schema change and is intentionally tracked separately
-- from application migrations until the pilot schema is promoted.
--
-- The Vercel handler sends a daily HMAC-SHA256 fingerprint of the trusted
-- proxy IP. No raw IP address or user-agent is persisted.
--
-- The function enforces an atomic fixed window of 60 POST requests per IP
-- per UTC minute. The private schema is not exposed through Supabase Data API.
-- The Vercel runtime connects as the postgres database role.

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;
grant usage on schema private to postgres;

create table if not exists private.marketplace_discovery_event_rate_limits (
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
  on private.marketplace_discovery_event_rate_limits (expires_at);

alter table private.marketplace_discovery_event_rate_limits
  enable row level security;

revoke all on table private.marketplace_discovery_event_rate_limits
  from public, anon, authenticated, service_role;
grant select, insert, update, delete
  on table private.marketplace_discovery_event_rate_limits
  to postgres;

create or replace function private.consume_marketplace_discovery_event_rate_limit(
  p_ip_fingerprint text
)
returns table (
  allowed boolean,
  remaining integer,
  reset_at timestamptz
)
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_bucket timestamptz := pg_catalog.date_trunc('minute', v_now);
  v_count integer := null;
begin
  if p_ip_fingerprint is null
     or p_ip_fingerprint !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid discovery-event rate-limit fingerprint.';
  end if;

  -- Keep the table bounded without requiring a paid scheduler.
  delete from private.marketplace_discovery_event_rate_limits
   where expires_at < v_now;

  insert into private.marketplace_discovery_event_rate_limits as current_bucket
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

revoke all on function private.consume_marketplace_discovery_event_rate_limit(text)
  from public, anon, authenticated, service_role;
grant execute on function private.consume_marketplace_discovery_event_rate_limit(text)
  to postgres;

commit;

-- Rollback (only if the application no longer calls this limiter):
-- begin;
-- drop function if exists private.consume_marketplace_discovery_event_rate_limit(text);
-- drop table if exists private.marketplace_discovery_event_rate_limits;
-- commit;
