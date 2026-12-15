-- Operator-run configuration for the shared non-production Supabase project.
-- This is NOT a database migration and must not be run until the owner approves
-- enabling pg_cron/pg_net and confirms the Vercel endpoint/environment.
--
-- Prerequisites:
-- 1. Enable pg_cron and pg_net from Supabase Database > Extensions.
-- 2. Vault is already enabled in the inspected project. Add these two Vault
--    secrets through the Supabase Dashboard; never commit their values:
--      simatu_vercel_reservation_expiry_url
--        = https://<approved-vercel-host>/api/marketplace-reservation-expiry
--      simatu_vercel_cron_secret
--        = the same random value configured as Vercel CRON_SECRET
-- 3. Configure Vercel SUPABASE_DB_RUNTIME_URL and
--    MARKETPLACE_RESERVATION_EXPIRY_ENABLED=true for the target environment.
-- 4. Verify one manual authenticated request and ensure the legacy Netlify
--    scheduler is not running before activating this job.
--
-- Supabase Cron records enqueue/run metadata in cron.job_run_details.
-- pg_net performs the HTTP request asynchronously; inspect net._http_response
-- for the actual HTTP status/result. pg_net response rows are retained briefly.

select cron.schedule(
  'simatu-marketplace-reservation-expiry',
  '*/10 * * * *',
  $job$
    select net.http_get(
      url := (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'simatu_vercel_reservation_expiry_url'
      ),
      headers := jsonb_build_object(
        'Authorization',
        'Bearer ' || (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'simatu_vercel_cron_secret'
        )
      ),
      timeout_milliseconds := 10000
    );
  $job$
);
