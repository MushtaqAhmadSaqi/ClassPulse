<p align="center">
  <img src="docs/assets/classpulse-banner.svg" alt="ClassPulse — your class deadlines, together. Illustration of a shared feed with urgency and private completion." width="1200" />
</p>

<h1 align="center">ClassPulse</h1>

<p align="center">
  <strong>One shared feed. Every deadline. A calmer semester.</strong><br />
  A mobile-first Progressive Web App for university cohorts, class representatives, and students.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-141B2D?style=flat-square" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-087EA4?style=flat-square" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-237A57?style=flat-square" alt="Supabase and PostgreSQL" />
  <img src="https://img.shields.io/badge/PWA-Installable-4939BB?style=flat-square" alt="Installable Progressive Web App" />
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#demo-walkthrough">Demo walkthrough</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#production-setup">Production setup</a> ·
  <a href="#documentation">Documentation</a>
</p>

---

## Why ClassPulse?

Assignments, quizzes, labs, and exams should be easy to find. ClassPulse gives each cohort one chronological feed: representatives publish a deadline once, and students can see what is due, read instructions, and track their own progress privately.

Built around everyday university workflows, it brings together Pakistan Standard Time (PKT) due dates, invite-based enrollment, role-specific controls, and an installable interface with offline snapshots.

## Features

| | Capability | What it offers |
| :---: | --- | --- |
| 📅 | **A focused deadline feed** | Upcoming, Past, and Completed views, with search, course/category filters, and live urgency badges. |
| ✍️ | **Representative publishing** | Create, edit, reschedule, and soft-cancel deadlines with PKT previews and safe Markdown instructions. |
| ✅ | **Private progress** | Mark work complete, undo a change, and keep completion status personal. |
| 🔗 | **Easy sharing** | Copy direct deadline links and export `.ics` calendar files. |
| 🔔 | **Opt-in reminders** | Web Push and email delivery support, plus 48-hour, 24-hour, and 2-hour reminder tiers. Requires provider and scheduler configuration. |
| 📱 | **An installable experience** | Mobile layouts, iOS Home Screen installation guidance, and saved offline feeds with a 24-hour expiry. |
| 👥 | **Cohort administration** | Invite codes, member approvals, role management, roster controls, and class archive/restore workflows. |
| 🎨 | **Thoughtful presentation** | Light and dark themes, clear urgency colors, and mobile bottom sheets for deadline details. |

### Built for each role

| Role | Primary workflow |
| --- | --- |
| **Student** | Join a cohort, browse deadlines, track private completion, and manage notification preferences. |
| **CR / GR** | Publish and maintain deadlines for the active class, with a read-only roster view. |
| **Admin** | Manage cohorts, approve members, assign roles, rotate invites, archive/restore classes, and purge eligible cancelled records. |

## Quick start

Use **Node.js 22.23 or newer in the 22.x line** and npm. Run these commands from the repository root:

```bash
npm install
```

Copy the environment template:

```powershell
# Windows PowerShell
Copy-Item .env.example .env.local
```

```bash
# macOS / Linux
cp .env.example .env.local
```

For a local interface preview, set these values in `.env.local`:

```dotenv
NEXT_PUBLIC_DEMO_MODE=true
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Start the development server:

```bash
npm run dev
```

Open **[localhost:3000](http://localhost:3000)**. Restart the development server after changing environment variables.

> **Demo mode:** Changes are stored in this browser only. Preview personas are seeded identities, not real Supabase accounts. For a shared class, use the [production setup](#production-setup) with demo mode disabled.

## Demo walkthrough

The preview includes **BSCS-5A · Spring 2027** and the archived **BSCS-4B · Fall 2026** cohort. Use **Instant Role Preview** in the sidebar or mobile header to explore each perspective.

| Try this | Where | What to explore |
| --- | --- | --- |
| **Browse as Zainab Tariq** · Student | `/dashboard` | Search with `/`, change status tabs, apply filters, open a deadline, and mark it complete with Undo. |
| **Publish as Ayesha Khan or Bilal Ahmed** · CR / GR | `/dashboard` | Add a deadline, preview its PKT due time, edit instructions, reschedule, or soft-cancel it. |
| **Manage as Hamza Raza** · Admin | `/admin`, `/settings/roster` | Create a cohort, rotate an invite code, manage roles, and archive or restore a class. |
| **Explore preferences** | `/settings`, `/offline` | Inspect notification states, install guidance, appearance controls, and offline behavior. |

The active demo cohort's invite code is **`BSCS5A2027`**. Live member approvals and real push/email delivery require configured services.

## Architecture

```mermaid
flowchart LR
    Representatives["CR / GR / Admin"] -->|Publish and update| App["ClassPulse · Next.js PWA"]
    Students["Students"] -->|Browse and complete| App
    App <-->|Authenticated requests| Supabase["Supabase Auth + PostgreSQL / RLS"]
    App -->|Save a snapshot| Offline["Browser offline storage"]
    Supabase -->|Queue deadline events| Jobs["Notification jobs"]
    Scheduler["Configured scheduler"] -->|Scan and dispatch| Jobs
    Jobs --> Delivery["Web Push / Resend email"]
    Delivery -->|Opt-in alerts| Students
```

Production uses Supabase authentication and shared database APIs. Roles are scoped to cohort membership, and row-level security (RLS) enforces data access. Local demo state is enabled explicitly through `NEXT_PUBLIC_DEMO_MODE`.

### Technology stack

| Layer | Technology |
| --- | --- |
| Application | Next.js 16 App Router, React 19, TypeScript |
| Interface | Tailwind CSS 4, CSS design tokens, Lucide icons |
| Authentication & data | Supabase Auth, PostgreSQL, row-level security |
| Validation | Zod |
| Notifications | Web Push with VAPID, Resend email integration |
| Offline experience | Service worker, IndexedDB snapshots, localStorage fallback |
| Deployment | Cloudflare Workers through OpenNext |
| Verification | ESLint, TypeScript, Vitest, Testing Library, PGlite database tests |

### Project structure

```text
ClassPluse/
├── src/
│   ├── app/                 # Pages, layouts, auth callbacks, and API routes
│   ├── components/          # Auth, deadlines, classes, notifications, and UI
│   ├── context/             # Demo state and production session providers
│   ├── hooks/               # Deadline, role, and push-notification hooks
│   ├── lib/                 # Validation, server services, dates, and PWA storage
│   ├── styles/              # Theme tokens, global styles, glass, and animations
│   └── types/               # App models and database types
├── public/                  # Branding, app icons, manifest, and service worker
├── supabase/                # Ordered SQL migrations, seed, and database checks
├── tests/                   # Unit/integration tests and device-pilot notes
├── docs/                    # Deployment, testing, and semester rollover guides
└── .env.example             # Environment variable template
```

## Production setup

1. Copy [`.env.example`](.env.example) to `.env.local` and set `NEXT_PUBLIC_DEMO_MODE=false`.
2. Configure the Supabase project URL and anon key, then add the server-only service role key.
3. Apply **all migrations in order, `0001` through `0006`**, from [`supabase/migrations`](supabase/migrations). Existing installations also need `0005_live_access.sql` for access-policy fixes and `0006_admin_approval.sql` for member approvals.
4. Provision an initial admin membership in `class_members`. Class creation requires an existing admin; seeded preview personas do not grant live access.
5. Set `NEXT_PUBLIC_APP_URL` to your deployment origin and configure Supabase's site URL, allowed authentication redirects, and email templates.
6. Configure notification providers and scheduler endpoints if you need alerts, then run the verification commands below.

### Environment reference

| Purpose | Variables |
| --- | --- |
| App mode & origin | `NEXT_PUBLIC_DEMO_MODE`, `NEXT_PUBLIC_APP_URL` |
| Supabase browser configuration | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| Supabase server access | `SUPABASE_SERVICE_ROLE_KEY` |
| Web Push | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` |
| Email delivery | `RESEND_API_KEY`, `EMAIL_FROM` |
| Scheduler authentication | `CRON_SECRET`, `DISPATCH_SECRET` |

Keep service role keys, private VAPID keys, email credentials, and scheduler secrets server-side. Public variables must be available when the client bundle is built; configure production server secrets in Cloudflare.

Reminder scanning uses `/api/cron/reminders`, and delivery uses `/api/notifications/dispatch`. Each endpoint requires its respective bearer secret. The scheduler SQL contains an example rather than an enabled schedule; scheduled daily email digests are not configured. See the [deployment guide](docs/deployment.md) for details.

### Deployment status

The [testing report dated 8 December 2026](docs/testing-report.md) records outstanding hosted migration, authentication, cross-device, notification, and physical-device checks. Treat it as a dated verification record and complete the hosted checks before relying on a deployment for a real class.

## Development & verification

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm run lint` | Check ESLint rules. |
| `npm run typecheck` | Check TypeScript without emitting files. |
| `npm run test` | Run the Vitest test suite. |
| `npm run build` | Build the Next.js application for production. |
| `npm run start` | Serve a completed Next.js production build locally. |
| `npm run preview` | Build and preview with the OpenNext Cloudflare adapter. |
| `npm run deploy` | Build and publish to Cloudflare Workers. |

Before submitting a change, run:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

Cloudflare releases also need an OpenNext build and hosted runtime checks. Consult the testing report for the scope and limits of previous verification.

## Documentation

| Guide | Contents |
| --- | --- |
| [Deployment](docs/deployment.md) | Hosting, authentication redirects, secrets, notifications, and release checks. |
| [Testing report](docs/testing-report.md) | Recorded findings, fixes, verification scope, and remaining hosted checks. |
| [Semester rollover](docs/semester-rollover.md) | Cohort transitions and archive workflows. |
| [Device pilot](tests/manual/device-pilot.md) | Manual browser and device checks. |
| [Project blueprint](ClassPulse-Project-Blueprint.md) | Product requirements and technical planning. |
| [UI upgrade report](ClassPulse-UI-Upgrade-Report.md) | Interface design decisions and changes. |

---

<p align="center"><strong>ClassPulse</strong><br />Your class deadlines, together.</p>
