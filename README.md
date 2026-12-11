# ClassPulse

ClassPulse is a calm, mobile-first Progressive Web App (PWA) for university cohorts. Class representatives (CRs/GRs) publish each academic deadline once, and students get one dependable feed for upcoming, past, and completed work—complete with live urgency badges, safe Markdown instructions, private completion tracking, opt-in Web Push / email digest reminders, iOS Home Screen installation guidance, and offline snapshots.

## Local demo preview

Set `NEXT_PUBLIC_DEMO_MODE=true` in your local environment to preview the seeded **BSCS-5A · Spring 2027** and archived **BSCS-4B · Fall 2026** cohorts. This mode stores changes in this browser only and is intended for interface testing. Leave demo mode disabled for a shared live class.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and explore:
- **Instant Role Preview**: Switch seamlessly between **Student (Zainab Tariq)**, **CR (Ayesha Khan)**, **GR (Bilal Ahmed)**, and **Admin (Hamza Raza)** from the sidebar or mobile header to test every workflow.
- **Student Feed (`/dashboard`)**: Filter by status (`Upcoming` / `Past` / `Completed`), search (`/`), filter by course or category, toggle private completion with Undo, open detail modals / mobile bottom sheets, export `.ics` calendar files, and copy direct links.
- **CR / GR Publishing**: Create, edit (with automatic reschedule notifications), and soft-cancel deadlines with live PKT previews and 1,000-character Markdown instructions.
- **Admin & Roster (`/admin`, `/settings/roster`)**: Create new cohorts, copy or rotate 8–12 character invite codes (`BSCS5A2027`), manage member roles, remove members, archive/restore classes, and purge eligible cancelled records.
- **PWA, Notifications & Offline (`/settings`, `/offline`)**: Test push notification statuses (`Enabled`, `Not enabled`, `Blocked`), iOS Safari 3-step install sheet, email digest fallback, and simulated offline mode.

## Verification

```bash
npm run typecheck
npm run test
npm run build
```

## Production Supabase Setup

1. Copy `.env.example` to `.env.local` and fill in your Supabase URL, anon key, service role key, VAPID keys, and cron secrets.
2. Apply the SQL migrations in `supabase/migrations/0001_core_schema.sql` through `0005_live_access.sql`. Existing installations need `0005_live_access.sql` as well: it fixes table grants, recursive role policies, enrollment, profile creation, and admin protection.
3. Use existing Supabase accounts for testing. The browser's seeded preview personas are not real Supabase accounts.
4. Configure the live URL, auth redirect allowlist, and server secrets as described in [deployment instructions](docs/deployment.md).

Live authentication and class data use Supabase. Failed or unavailable authentication never falls back to a demo account. See [the testing report](docs/testing-report.md) for the live findings and verification limits.

this the the new commit that i have been doing