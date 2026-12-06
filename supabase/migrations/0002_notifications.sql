-- ClassPulse Notifications: device push subscriptions, digest preferences & durable job queue

CREATE TYPE notification_event_type AS ENUM (
  'created',
  'updated',
  'cancelled',
  'reminder_48h',
  'reminder_24h',
  'reminder_2h',
  'digest'
);

CREATE TYPE notification_job_status AS ENUM (
  'pending',
  'claimed',
  'sent',
  'failed',
  'skipped'
);

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  platform TEXT,
  timezone TEXT DEFAULT 'Asia/Karachi',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  email_digest_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  digest_frequency TEXT NOT NULL DEFAULT 'daily' CHECK (digest_frequency IN ('daily', 'urgent_only')),
  remind_48h BOOLEAN NOT NULL DEFAULT TRUE,
  remind_24h BOOLEAN NOT NULL DEFAULT TRUE,
  remind_2h BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  event_type notification_event_type NOT NULL,
  scheduling_revision INTEGER NOT NULL,
  dedupe_key TEXT NOT NULL UNIQUE,
  status notification_job_status NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  claimed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_jobs_pending
  ON public.notification_jobs (status, scheduled_for)
  WHERE status = 'pending';
