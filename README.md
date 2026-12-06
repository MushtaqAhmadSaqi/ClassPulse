# ClassPulse

ClassPulse is a calm, mobile-first Progressive Web App (PWA) for university cohorts. Class representatives (CRs/GRs) publish each academic deadline once, and students get one dependable feed for upcoming, past, and completed work—complete with live urgency badges, safe Markdown instructions, private completion tracking, opt-in Web Push / email digest reminders, iOS Home Screen installation guidance, and offline snapshots.

## Quick Start (Zero-Config Interactive Mode)

ClassPulse runs out of the box with a seeded **BSCS-5A · Spring 2027** cohort and an archived **BSCS-4B · Fall 2026** cohort persisted in your browser (`localStorage` + IndexedDB):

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
2. Apply the SQL migrations in `supabase/migrations/0001_core_schema.sql` through `0004_scheduler.sql`.
3. Optionally seed initial cohorts using `supabase/seed.sql`.
