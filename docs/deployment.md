# Live deployment

The current public URL is https://classpulse.saqijanitormiki.workers.dev/.

## Required database update

Apply `supabase/migrations/0005_live_access.sql` using the existing Supabase project's SQL editor or your migration pipeline after migrations 0001–0004. The migration is transactional. It changes policies, grants and functions, adds the notification queue triggers, and backfills profiles for existing auth users. It does not create accounts or insert sample classes.

A read-only check on 8 December 2026 returned HTTP 403 for service-role reads of `classes`, `class_members` and `assignments`, with missing SELECT grants. The new migration includes those grants. It has been tested against an isolated PostgreSQL engine; it has not been applied to the hosted project in this task.

Use existing accounts to verify all four roles after migration. An existing class admin must be provisioned in `class_members` before the admin-only class-creation RPC can be used. Demo identities in localStorage do not grant database access.

## Environment and authentication

Use `.env.example` as the variable list. Keep `NEXT_PUBLIC_DEMO_MODE=false` for a live shared class. Public environment variables must be present when Next.js builds the client bundle. Configure server-only keys as Cloudflare Worker secrets; never use a `NEXT_PUBLIC_` prefix for a service key or private VAPID key.

Set `NEXT_PUBLIC_APP_URL=https://classpulse.saqijanitormiki.workers.dev`. In Supabase Authentication URL Configuration, use this site URL and allow `https://classpulse.saqijanitormiki.workers.dev/auth/callback` (and approved localhost callbacks during development). Enable and configure Google only if Google sign-in is offered. Configure confirmation/recovery email templates to send a PKCE code to `/auth/callback`, or a `token_hash` and appropriate `type` to `/auth/confirm`.

## Notifications

Configure matching public/private VAPID keys and a valid VAPID subject, plus a verified Resend sender if email is needed. Push now uses a real transport and reports delivery failures. Database triggers queue publish/reschedule/cancellation events. The scan and dispatcher require their respective bearer secrets even when no secret was configured previously.

Enable the reminder scan and dispatcher schedules using your existing scheduler. Migration 0004 contains an example, not an enabled schedule. Verify both endpoints and an opted-in existing device before relying on reminders. A scheduled daily digest is not configured by these changes.

## Release verification

Run `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, and `npx opennextjs-cloudflare build`. `npm run deploy` builds and publishes to Cloudflare; it was not run as part of this testing task.

After the database migration and deployment, use existing role accounts to confirm password rejection, successful login, joining by invite, publishing, cross-device visibility, private completion, roster privacy, admin management, archive/restore, and real notification delivery. Do not announce production readiness until those hosted checks pass.
