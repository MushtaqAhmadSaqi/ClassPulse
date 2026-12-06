-- ClassPulse Scheduler Migration: 15-minute reminder scan via pg_cron + pg_net
-- Configure app.cron_url and app.cron_secret in your Supabase Vault/settings before enabling.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Example cron registration (uncomment after storing secrets in Vault):
-- SELECT cron.schedule(
--   'classpulse-reminder-scan',
--   '*/15 * * * *',
--   $$
--   SELECT net.http_post(
--     url := current_setting('app.cron_url', true) || '/api/cron/reminders',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'Authorization', 'Bearer ' || current_setting('app.cron_secret', true)
--     ),
--     body := '{}'::jsonb
--   );
--   $$
-- );
