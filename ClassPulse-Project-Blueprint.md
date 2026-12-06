# ClassPulse project blueprint

ClassPulse is an installable Progressive Web App for university cohorts. Class representatives enter an academic deadline once. Students get one feed for upcoming and past work, private progress tracking, and opt-in alerts for new, rescheduled, or cancelled deadlines. The shared feed also serves students who use a browser without push. The app sends students to existing submission portals when a deadline includes a link.

| User | What they need from ClassPulse |
| --- | --- |
| Students | Join with a class code, filter by course and assessment type, check countdowns and instructions, mark work done privately, and manage alerts. |
| CRs and GRs | Publish, edit, and cancel deadlines for their cohort, choose whether to announce a new post immediately, and view the active roster. The PDFs disagree on the expansion of GR. The plan retains the label GR. |
| Class admins | Create and archive cohorts, manage invite codes and roster roles, remove members, and manage deadlines with the same posting controls as representatives. |

**Core release.** Invite-based enrollment, isolated cohort feeds, assignments/quizzes/labs/projects/exams, private Done state, creation and lifecycle alerts, 48-hour/24-hour/2-hour reminders, notification preferences, iOS install guidance, and offline access to the most recent feed. The v2 roadmap reserves simultaneous multi-class enrollment, calendar sync, bots, and personal snooze. Submissions stay in external portals. Chat, grading, and native app-store releases are outside v1. [PRD §§2–6]

## 1. Decisions and gaps across the PDFs

These are planning choices for the scaffold. Each row names any unresolved policy that changes the implementation.

| Topic | Conflict or gap | Working choice |
| --- | --- | --- |
| Cohort membership | The PRD introduces a join table and an Add Class modal, then reserves simultaneous enrollment for v2. The architecture puts a single class and role on the user profile. The UI roadmap specifies `class_members`. | Use `class_members` as the source of membership and per-class roles. Multiple cohorts can exist. Each account has one active enrollment in v1. Join creates a Student membership and cannot replace an active one. Keep historical membership when a cohort archives. Show the archived state and a join action until the user joins a new class. Authenticated historical deep links remain available to retained members. |
| Invite codes and roles | The PRD specifies 8–12 alphanumeric characters but shows a hyphenated example. The UI and architecture use six. The UI allows CRs/GRs to view and copy codes, while the PRD assigns invite management to admins. | Use case-insensitive 8–12 letters/digits, e.g. `BSCS5A2026`. Accept a prefilled link or typed code. CR/GR/Admin may view and copy codes under the UI blueprint; only admins may generate or rotate them. Confirm representative visibility before launch. |
| Creating and administering classes | Admin ownership is mentioned, but initial creator eligibility, ownership transfer, and archive behavior are undefined. The schema also lacks an archive flag. | Have the project owner authorize initial class creators. Creation gives the creator a class-scoped Admin membership. Keep transfer operator-managed for v1 pending an ownership policy. Archiving closes enrollment and writes, preserves authorized historical reads, and stops alerts. Use a class lifecycle field in the schema. |
| Sign-in and session security | The PRD calls for Google and email/password plus HttpOnly refresh tokens. The UI offers a Magic Link alternative. The roadmap uses retired Auth Helpers. | Use Google and verified email/password with password reset. Use a server-managed Supabase session with Secure, HttpOnly cookies and server-side data access. Confirm account linking and failed recovery behavior during auth design. Configure custom SMTP for verification and recovery. [A–C] |
| Deadline fields | The PRD includes Exam and allows plain/rich text up to 1,000 characters. The UI and SQL enum omit Exam, and the detail view expects Markdown. Rubrics differ on countdown colors. | Include Exam throughout. Keep course text with suggestions from existing cohort values for v1. Allow a safe Markdown subset within the 1,000-character limit and HTTPS external links. Use neutral at 48h or more, subdued blue from 24h to under 48h, amber from 2h to under 24h, rose under 2h, and an explicit Past label. Keep labels readable without relying on color. |
| Done state and reminders | The PRD emphasizes local completion, the UI mentions profile sync, and the data plans name two different tables. “Uncompleted deadlines” leaves personal reminder suppression unclear. | Use `user_task_status` per user and deadline, plus a device cache. Sync changes when online. Default to cohort-wide alerts for active deadlines even when a student marks one done. Confirm whether Done should suppress that student’s scheduled reminders. Other students’ data and alerts are independent of this flag. |
| Publishing and cancellation | The PRD describes automatic creation alerts and cancellation broadcasts. The form gives publishers a default-on toggle, while the schema and API disagree on soft vs. hard deletion. | Keep the default-on creation toggle. A due-time edit sends an update and resets only reminder tiers ahead of the new due time. CR/GR/Admin can soft-cancel with confirmation, withdraw queued reminders, and send one retraction. Preserve a cancelled view for old links. Reserve hard purge for an admin workflow subject to an agreed retention policy. |
| Reminder cadence and delivery | Architecture uses 10-minute scans and broad windows. The PRD and UI use 15-minute scans, and the PRD gives both a ±15-minute window and a stricter after-threshold example. The UI assumes Vercel Hobby can run the job every 15 minutes. | Use Supabase Cron every 15 minutes against a protected Node route. Target the PRD’s stricter window, from the threshold to 15 minutes after it. Newly published items have only future tiers scheduled. Skip expired tiers and record scheduling misses. Use durable queue entries and atomic claims with retry and deduplication. Treat the PRD’s 30-second device delivery as a pilot target and track server dispatch separately. [D–E] |
| Push and fallback | Architecture leans on FCM or OneSignal and stores tokens. The PRD calls for standards-based Web Push and offers email or webhook fallback. Bots appear on the future roadmap. | Use direct Web Push with VAPID and one service worker. Store browser endpoints and encryption keys with per-device status. Offer opt-in email digests as the v1 fallback, with delivery timing and provider/domain approval pending. Keep webhook and bot integrations in v2. [F] |
| Offline, privacy and access | The PRD asks for recent cached deadlines but leaves session expiry, shared devices, removal, and cache boundaries unclear. The SQL does not cover all planned data. | Cache the shell and a minimal, read-only feed per user and cohort. Show last sync and an offline label. Clear private data on sign-out or account change, revalidate on reconnect, and use a bounded offline lifetime. Confirm cache lifetime, data retention, and the PRD’s TLS 1.3 enforcement requirement against the final hosting configuration. Remote revocation takes effect for server access immediately, and on an offline device once it reconnects or the local snapshot expires. |

## 2. Pages, overlays, and states

The six screens in UI Blueprint §1 are retained. Welcome and join have separate URLs. Dashboard cards open a detail modal and notification links open the same content as a standalone page. Notifications and class management share the original Settings flow, with a separate Admin route for privileged actions.

| Page or screen | Audience | Features and components | Data needed |
| --- | --- | --- | --- |
| Welcome / redirect `/` | Everyone | ClassPulse entry, invitation handoff, routing to login, join, active feed, or archived state. | Session status, active or latest archived membership, optional invite or safe internal return path. |
| Sign in `/login` | Signed-out users | Google button, email/password form, links to create an account or reset a password, validation and session-expired states. | Supabase Auth state, email/password input, safe return path, pending invite. |
| Create account `/signup` | New users | Name, email and password form, link to Google sign-in, verification instruction after submission. | Name, email, password, verification state, pending invite. |
| Verify email `/verify-email` | New email users | Check-inbox, resend, expired/invalid link states. Email confirmation flows through the server callback. | Current verification status, masked email if available, resend eligibility, approved return path. |
| Recover access `/forgot-password`, `/reset-password` | Email/password users | Request reset with a neutral confirmation, enter new password after verification, invalid or expired link recovery. | Email input, server-validated recovery session, new password, result and error state. |
| Join class `/join` | Signed-in users without an active class | Invite code field, link prefill, loading and success, invalid/rotated/archived code states, active membership conflict. The archived feed can link here. | Signed-in identity, input code, invite validation result, membership, resulting class summary. |
| Dashboard `/dashboard` | Enrolled users | Class and semester header, notification bell, date-sorted cards, course filter and category pills, Upcoming/Past/Completed views, urgency badge, Done toggle, role-gated Add button. Show empty, archived, loading, error and stale states. | Profile, cohort and role, assignments and status, course values, own completion rows, timezone, device permission/subscription state, last sync. |
| Deadline detail `/dashboard/deadlines/[id]` | Authorized cohort members | Card opens a modal. Direct URL or push opens the full page. Show sanitized instructions, due time, countdown, secure external link, author and timestamp, Done control, privileged Edit and Cancel actions, and unavailable/cancelled states. | Deadline ID, category, course, title, status, due time, description, link, author display name, timestamps, own Done state and role. |
| Add / Edit Deadline modal | CR, GR, Admin | Shared form with title, course quick-select/manual entry, category, local date/time, description, URL, publish/update action, errors and confirmation feedback. Show “Notify Class Immediately” for creation and clarify when a date edit will notify. | Class ID, role, course suggestions, category values, timezone, server clock for validation, current record on edit, creation-alert choice. |
| Cancel Deadline confirmation | CR, GR, Admin | Confirmation names the deadline and explains the cohort notification. Shows pending, success or failure. | Selected deadline ID, title, class ID, lifecycle status, caller role. |
| Settings `/settings` | Enrolled users | Notification status and permission guidance, subscribe/unsubscribe, self-only test notification, email digest enrollment, sign-out. CR/GR/Admin can copy invite code/link. Admin sees class management link. | Profile, class summary, role, device permission and subscription status, verified email and digest preference, permitted invite data. |
| iOS PWA install banner and sheet | iOS Safari users outside Home Screen mode | Dismissible guide for Share → Add to Home Screen → open ClassPulse → Enable Reminders. Keep the UI plan’s seven-day dismissal. Once installed, show the opt-in button and request permission on user tap. | Platform capabilities, display mode, permission state and dismissal timestamp. [F] |
| Class roster `/settings/roster` | CR, GR, Admin | Read-only roster for representatives. Admins go to Admin for role changes and removals. | Class ID, current membership/role, roster display names and cohort roles. Email and other private profile fields stay out of the representative view. |
| Class administration `/admin` | Class Admins and authorized creators | New cohort form, cohort status, invite rotation/copy, promote/demote Student/CR/GR, member removal, archive confirmation, and an admin-only purge confirmation for eligible cancelled records. | Creator eligibility and ownership, cohort name/department/semester/status, invite code, current memberships/roles, cancelled deadlines and purge eligibility. |
| Offline and unavailable states `/offline`, app error and not-found | Everyone | Cached feed and last-sync time when available, reconnect action, neutral unavailable view for inaccessible or missing records, and retry state for recoverable errors. | Device network status, account/class-scoped snapshot if still eligible, timestamp and error category. |

Google returns through `/auth/callback`. Email verification and recovery links return through `/auth/confirm`. These handlers redirect to a page after validating the session and intended destination. The plan standardizes on the UI blueprint’s scheduler path, `/api/cron/reminders`, and keeps delivery dispatch private. A notification link may carry a safe internal destination through sign-in. The deadline route still checks cohort access before returning any data.

## 3. Data model and service boundaries

| Data | Proposed records and ownership |
| --- | --- |
| Identity | Supabase `auth.users` handles login and verification. `users` holds the profile and display name. Cohort authorization lives in memberships. |
| Cohorts and rosters | `classes` holds name, department, semester, owner, normalized invite code and archive state. `class_members` holds user, class, role and membership status, preserving archived history. Join looks up a code server-side and exposes only the enrollment result. |
| Deadlines | `assignments` holds class, author, title, course, type, UTC due timestamp, instructions, optional URL, lifecycle, scheduling revision, and audit timestamps. Course suggestions can be derived from cohort records. Scheduled reminder markers remain visible for operations. |
| Personal progress | `user_task_status` is unique per user and assignment. Owners may read or write their own status when they have matching class access. |
| Notification settings | `push_subscriptions` stores user/device endpoint, public encryption keys, platform or capability metadata, timezone, active status and last-seen time. `notification_preferences` stores digest opt-in and verified destination. The worker resolves recipients from current membership and device state when it sends. |
| Delivery and retries | `notification_jobs` records creation, updates, cancellations, reminder tiers and digest work. Tie deduplication to the event, deadline revision, and recipient or device as applicable. Record enough delivery outcome to retry transient errors and deactivate expired endpoints. |
| Local device data | CacheStorage holds the app shell. Account- and class-scoped IndexedDB holds a minimal recent feed, completion snapshot and last sync. Small device-only state such as install-banner dismissal can use local storage. |

**Server boundaries.** App routes handle sessions, enrollment, classes/roles, deadline reads and writes, personal completion, and notification preferences. Server-side requests acting for users use their session with PostgreSQL Row-Level Security. Check current class membership and role on writes. Authorize each mutation against current membership inside its database transaction. Coordinate concurrent writes and revocations so a write cannot commit under a stale role after a committed revocation. The delivery worker uses separately scoped privileged access and rechecks recipients and event status. Apply RLS or deny client access across supporting tables as appropriate. Keep authorization decisions, data caches, and secrets out of shared response caches.

**Delivery lifecycle.** A publish, due-date change or cancellation writes the assignment state and matching queue event together. A post-commit wake-up starts prompt delivery, and the protected scheduled route recovers work if that wake-up fails. Reminder scans create eligible jobs once per threshold and revision. Workers claim jobs atomically, retry within the applicable window, and skip cancelled, superseded, archived or expired work. Provider acceptance and device receipt are tracked as distinct outcomes. Use the same authorized detail URL in notification clicks.

## 4. Recommended stack

| Layer | Choice | Why it fits |
| --- | --- | --- |
| Web app and API | Next.js 16 App Router, React, TypeScript, supported Node.js LTS | Preserves the original route-based structure. Supports server rendering, Route Handlers and a routed modal with a standalone detail page. Next.js 16 is the supported upgrade from the roadmap’s version 14. [G–H] |
| Styling | Tailwind CSS, PostCSS and CSS tokens | Supports the mobile-first 360px layout, accessible urgency states, responsive cards, dialogs and forms. |
| Input and rendering | Zod and a restricted Markdown renderer | Reuse field rules on forms and the server. Render permitted Markdown features and validate external URLs independently. |
| Data and auth | Supabase PostgreSQL, RLS, Supabase Auth, `@supabase/ssr` with server-managed cookies | Relational cohort membership and completion, database-enforced isolation and managed Google/email authentication. Preserve the strict cookie requirement with server-mediated browser interactions. [A–C] |
| PWA and push | Web App Manifest, one service worker, Web Push with VAPID and a Node Web Push library | One worker handles the shell, push handling and notification click-through across the planned browser set. Use capability detection for push and optional app-icon badges. [F] |
| Offline | CacheStorage and IndexedDB | Keep static shell resources and structured private feed snapshots under separate cache rules. |
| Reminders and hosting | Vercel HTTPS hosting, Supabase Cron + pg_net, protected Next.js Node routes | Keeps the original deployment model and API route shape while supporting 15-minute requests. Vercel Hobby’s legacy Cron Jobs have a daily minimum interval. Confirm pilot usage and plan eligibility before treating hosting as zero-cost. [D–E] |
| Email fallback | Custom SMTP for Supabase Auth and a transactional email sender for app digests | Supports verification, recovery and opt-in digest delivery. Select a sender and verify domain and volume allowances before launch. [C] |
| QA | Vitest, Playwright, Supabase SQL policy tests and real-device testing | Covers validation, authorization, timing and browser flows. Installed iOS and Android push need real-device verification. |

## 5. Validation and project handoff

Keep the roadmap order: authentication and tenant isolation, the deadline feed and moderator workflows, PWA and push, then scheduling and the device pilot. Validate iOS installation and email sender setup early because each depends on production-like infrastructure.

- **Access.** Verify Student, CR, GR and Admin actions; invite rotation; class removal; role downgrades on the next write; account switching; and isolation across separate cohorts, including direct links, cached data and notification recipients.
- **Notifications.** Exercise opted-in/blocked browsers, the creation toggle, 48h/24h/2h boundaries, short lead times, delayed jobs, concurrent runs, retries, timezone display, extensions, cancellations, archived classes, stale endpoints and deep links.
- **PWA.** Test Android, desktop Chrome/Edge/Firefox and iOS with the Home Screen installation flow. Cover first-time offline use, warm-cache reads, sign-out cleanup, reconnect and 360px layout.
- **Pilot acceptance.** Use the roadmap’s 5–10 student pilot. Measure the PRD targets for 4G load (FCP under 1.5s, TTI under 2.0s), creation feedback (toast within 500ms), alert delivery (30s under supported online test conditions), and reminder dispatch (within 15 minutes after the threshold). Define the test network, device, timing method and reporting before measuring.

### Source documents

- **PRD.** *Class Deadline PWA App - Project Requirements (PRD & SRS)*, §§1–6.
- **UI Blueprint.** *Class Deadline PWA App -UI Structure, Development Roadmap & Testing Plan*, §§1–5.
- **Architecture.** *Class Deadline PWA App - System Architecture & Database Design*, §§1–6.

### Platform documentation

- **A.** [Supabase migration from Auth Helpers to SSR](https://supabase.com/docs/guides/auth/server-side/migrating-to-ssr-from-auth-helpers)
- **B.** [Supabase SSR advanced guide](https://supabase.com/docs/guides/auth/server-side/advanced-guide)
- **C.** [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- **D.** [Supabase Cron quickstart](https://supabase.com/docs/guides/cron/quickstart)
- **E.** [Vercel Cron Jobs usage and pricing](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)
- **F.** [WebKit Web Push for iOS and iPadOS web apps](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- **G.** [Next.js support policy](https://nextjs.org/support-policy)
- **H.** [Next.js intercepting routes](https://nextjs.org/docs/app/api-reference/file-conventions/intercepting-routes)

## 6. Annotated folder and file structure

Paths match the downloadable scaffold. Every file in the archive is empty, including config and icon placeholders. The scaffold is a project layout for the implementation phase.

```text
classpulse/  # Project root and tooling configuration.
├── README.md  # Project setup and overview placeholder.
├── .gitignore  # Git exclusions for dependencies, local secrets and build outputs.
├── .env.example  # Names of required Supabase, VAPID, mail and scheduler settings.
├── package.json  # Dependencies and development, build and test commands.
├── next.config.ts  # Next.js build, runtime and public asset settings.
├── tsconfig.json  # TypeScript compiler settings and import aliases.
├── postcss.config.mjs  # Tailwind CSS build integration.
├── eslint.config.mjs  # Lint rules for Next.js and TypeScript.
├── vitest.config.ts  # Unit and service test configuration.
├── playwright.config.ts  # Browser end-to-end test configuration.
├── public/  # Files served directly from the public web root.
│   ├── favicon.ico  # Browser tab icon placeholder.
│   ├── manifest.json  # PWA name, start URL, theme, display mode and icon configuration.
│   ├── sw.js  # Service worker for offline shell, push and notification clicks.
│   ├── icons/  # Install and Home Screen icon artwork.
│   │   ├── icon-192x192.png  # Small standard PWA icon placeholder.
│   │   ├── icon-512x512.png  # Large standard PWA icon placeholder.
│   │   ├── maskable-512x512.png  # Maskable PWA icon placeholder.
│   │   └── apple-touch-icon.png  # Apple Home Screen icon placeholder.
│   └── branding/  # ClassPulse brand assets.
│       └── classpulse-logo.svg  # ClassPulse logo artwork placeholder.
├── src/  # Application source.
│   ├── proxy.ts  # Refreshes server sessions and handles route-level redirects where needed.
│   ├── app/  # Next.js pages, layouts and HTTP Route Handlers.
│   │   ├── layout.tsx  # Root page shell, metadata and global styles.
│   │   ├── page.tsx  # Welcome and invitation-aware entry at /.
│   │   ├── not-found.tsx  # Neutral unavailable page for unknown or inaccessible links.
│   │   ├── global-error.tsx  # Root-level application recovery screen.
│   │   ├── offline/  # Offline fallback URL.
│   │   │   └── page.tsx  # Last synced feed or first-use offline state.
│   │   ├── (auth)/  # Public account screens with shared layout.
│   │   │   ├── layout.tsx  # Shared branding and layout for authentication screens.
│   │   │   ├── actions.ts  # Server-side login, signup, resend and recovery form actions.
│   │   │   ├── login/  # Login route.
│   │   │   │   └── page.tsx  # Google and email/password sign-in.
│   │   │   ├── signup/  # Account registration route.
│   │   │   │   └── page.tsx  # New account registration form.
│   │   │   ├── verify-email/  # Email verification status route.
│   │   │   │   └── page.tsx  # Inbox instructions and verification retry options.
│   │   │   ├── forgot-password/  # Password reset request route.
│   │   │   │   └── page.tsx  # Email form and reset request feedback.
│   │   │   └── reset-password/  # Password replacement route.
│   │   │       └── page.tsx  # New password form for a verified recovery session.
│   │   ├── auth/  # Authentication callbacks and session endpoints.
│   │   │   ├── callback/  # OAuth callback endpoint.
│   │   │   │   └── route.ts  # Exchanges Google OAuth code and redirects to a validated destination.
│   │   │   ├── confirm/  # Email confirmation endpoint.
│   │   │   │   └── route.ts  # Validates email verification or recovery links.
│   │   │   └── signout/  # Sign-out endpoint.
│   │   │       └── route.ts  # Ends the server session on explicit sign-out.
│   │   ├── (dashboard)/  # Authenticated enrollment, feed, settings and administration.
│   │   │   ├── layout.tsx  # Guards authenticated screens and shares account context.
│   │   │   ├── error.tsx  # Recoverable failures in the signed-in experience.
│   │   │   ├── join/  # Invite enrollment route.
│   │   │   │   └── page.tsx  # Prefilled invitation entry and enrollment feedback.
│   │   │   ├── dashboard/  # Cohort feed and deadline detail routes.
│   │   │   │   ├── layout.tsx  # Cohort shell with a slot for the detail overlay.
│   │   │   │   ├── page.tsx  # Main feed including upcoming, past, completed and archived states.
│   │   │   │   ├── loading.tsx  # Feed and detail loading state.
│   │   │   │   ├── deadlines/  # Canonical deadline detail URL.
│   │   │   │   │   └── [id]/  # One deadline identified by URL.
│   │   │   │   │       └── page.tsx  # Full detail for direct navigation and notification links.
│   │   │   │   └── @modal/  # Parallel route slot for feed card details.
│   │   │   │       ├── default.tsx  # Empty slot fallback on a direct load.
│   │   │   │       ├── page.tsx  # Clears the overlay when navigating back to the feed.
│   │   │   │       └── (.)deadlines/  # Intercepts in-app navigation to the canonical detail URL.
│   │   │   │           └── [id]/  # Detail overlay for one deadline.
│   │   │   │               └── page.tsx  # Wraps the shared deadline detail in a modal.
│   │   │   ├── settings/  # Member preferences and roster routes.
│   │   │   │   ├── page.tsx  # Push, email fallback, invite sharing and sign-out.
│   │   │   │   └── roster/  # Privileged roster route.
│   │   │   │       └── page.tsx  # Cohort roster for CRs, GRs and Admins.
│   │   │   └── admin/  # Class creator and administrator route.
│   │   │       └── page.tsx  # Cohort setup, invite rotation, member roles, archive and eligible purge.
│   │   └── api/  # Server endpoints used by app screens and workers.
│   │       ├── assignments/  # Cohort deadline collection.
│   │       │   ├── route.ts  # Lists visible deadlines and publishes a deadline with optional alert.
│   │       │   └── [id]/  # One deadline resource.
│   │       │       ├── route.ts  # Reads, edits, soft-cancels or, for eligible Admins, purges a deadline.
│   │       │       └── completion/  # Personal completion resource for one deadline.
│   │       │           └── route.ts  # Writes only the caller’s completion status.
│   │       ├── classes/  # Cohort and membership endpoints.
│   │       │   ├── route.ts  # Creates a cohort for an authorized creator.
│   │       │   ├── join/  # Enrollment endpoint.
│   │       │   │   └── route.ts  # Validates the invite and creates a Student membership.
│   │       │   └── [classId]/  # Cohort lifecycle and settings resource.
│   │       │       ├── route.ts  # Returns authorized settings and handles invite rotation and archive.
│   │       │       └── members/  # Cohort roster resource.
│   │       │           ├── route.ts  # Returns permitted roster fields for representatives and admins.
│   │       │           └── [userId]/  # One cohort membership resource.
│   │       │               └── route.ts  # Admin-only role changes and member removal.
│   │       ├── push/  # Self-service device notification endpoints.
│   │       │   ├── subscribe/  # Browser subscription resource.
│   │       │   │   └── route.ts  # Registers, refreshes or deactivates the caller’s device subscription.
│   │       │   └── test/  # Self-only test notification endpoint.
│   │       │       └── route.ts  # Sends a test notification to the caller’s registered device.
│   │       ├── notification-preferences/  # Personal notification fallback preferences.
│   │       │   └── route.ts  # Reads and updates the caller’s email digest preference.
│   │       ├── cron/  # Private worker endpoints.
│   │       │   └── reminders/  # Supabase Cron target.
│   │       │       └── route.ts  # Scans eligible reminder and digest jobs and recovers pending work.
│   │       └── notifications/  # Private delivery wake-up endpoint.
│   │           └── dispatch/  # Post-commit worker target.
│   │               └── route.ts  # Claims queued lifecycle events for prompt dispatch.
│   ├── components/  # Reusable UI components by feature.
│   │   ├── ui/  # Shared accessible form and feedback primitives.
│   │   │   ├── Button.tsx  # Shared action button styles and states.
│   │   │   ├── Input.tsx  # Shared labeled input and field errors.
│   │   │   ├── Modal.tsx  # Accessible dialog with focus and keyboard handling.
│   │   │   ├── Badge.tsx  # Shared status and category label.
│   │   │   └── StatusMessage.tsx  # Shared loading, empty, error and confirmation feedback.
│   │   ├── auth/  # UI elements used in onboarding.
│   │   │   ├── AuthForm.tsx  # Shared presentation for account and recovery forms.
│   │   │   └── InviteCodeForm.tsx  # Invite entry, validation feedback and continuation action.
│   │   ├── layout/  # Reusable authenticated shell.
│   │   │   └── ClassHeader.tsx  # Class name, semester, navigation and notification bell.
│   │   ├── deadlines/  # Feed, detail and management UI.
│   │   │   ├── DeadlineFeed.tsx  # Chronological lists and dashboard view states.
│   │   │   ├── DeadlineCard.tsx  # Deadline summary and personal completion control.
│   │   │   ├── DeadlineDetail.tsx  # Shared content for the detail page and overlay.
│   │   │   ├── FilterTabs.tsx  # Course, type and view filters.
│   │   │   ├── CountdownBadge.tsx  # Labeled urgency and time remaining.
│   │   │   ├── CompletionToggle.tsx  # Personal Done control with state and feedback.
│   │   │   ├── AddDeadlineModal.tsx  # Shared create/edit form and publish confirmation.
│   │   │   └── CancelDeadlineDialog.tsx  # Confirmation and feedback for cohort cancellation.
│   │   ├── classes/  # Roster and administration UI.
│   │   │   ├── ClassForm.tsx  # Cohort creation fields for approved creators.
│   │   │   ├── InvitePanel.tsx  # Invite sharing and the Admin-only rotation control.
│   │   │   ├── RosterTable.tsx  # Shared roster with role edits and removal for admins.
│   │   │   └── ClassActions.tsx  # Admin archive and eligible purge confirmations.
│   │   ├── notifications/  # Notification preferences and install guidance.
│   │   │   ├── NotificationBanner.tsx  # Soft opt-in prompt with device-specific status.
│   │   │   ├── NotificationSettings.tsx  # Device toggle, test push and email digest controls.
│   │   │   └── IosInstallPrompt.tsx  # Dismissible Home Screen installation guide.
│   │   └── pwa/  # Service worker registration and offline view.
│   │       ├── ServiceWorkerRegistration.tsx  # Registers the application service worker.
│   │       └── OfflineDeadlineFeed.tsx  # Read-only local snapshot with freshness indicator.
│   ├── hooks/  # React hooks for interactive state.
│   │   ├── useAssignments.ts  # Feed refresh and completion updates.
│   │   ├── usePushNotifications.ts  # Capability detection, permission and subscription state.
│   │   └── useUserRole.ts  # UI affordances based on server-provided permissions.
│   ├── lib/  # Shared validation, server services and device storage.
│   │   ├── dates.ts  # UTC conversion, local formatting and countdown thresholds.
│   │   ├── validation/  # Shared validation rules and safe field formats.
│   │   │   ├── auth.ts  # Identity and recovery form validation.
│   │   │   ├── classes.ts  # Invite code, cohort and role input validation.
│   │   │   ├── assignments.ts  # Deadline fields, date, category and submission link validation.
│   │   │   └── notifications.ts  # Device subscription and notification preference validation.
│   │   ├── pwa/  # Browser cache and device-specific state.
│   │   │   ├── offlineStore.ts  # Account-scoped feed cache, expiry and cleanup.
│   │   │   └── installState.ts  # Device capabilities, display mode and guide dismissal state.
│   │   └── server/  # Modules used only on the server.
│   │       ├── supabaseServer.ts  # Request-scoped database access using the user’s server session.
│   │       ├── supabaseWorker.ts  # Separate database access for authorized background processing.
│   │       ├── session.ts  # Session lifecycle, secure cookies and safe redirects.
│   │       ├── authorization.ts  # Fresh role, ownership and cohort checks.
│   │       ├── classes.ts  # Enrollment, cohort lifecycle and roster operations.
│   │       ├── assignments.ts  # Deadline and completion persistence with event creation.
│   │       ├── notificationJobs.ts  # Reminder eligibility, job claims, deduplication and retries.
│   │       ├── notificationHelper.ts  # Recipient resolution, payload construction and delivery coordination.
│   │       ├── webPush.ts  # Direct VAPID push and expired subscription handling.
│   │       └── email.ts  # Digest generation and sending through the selected provider.
│   ├── styles/  # Shared application styles.
│   │   ├── globals.css  # Tailwind entry, global resets and base styles.
│   │   └── tokens.css  # Theme, typography, spacing and urgency tokens.
│   └── types/  # Shared TypeScript type definitions.
│       ├── database.ts  # Generated Supabase database types placeholder.
│       └── index.ts  # App-specific types and public type exports.
├── supabase/  # Local database configuration and versioned SQL.
│   ├── config.toml  # Local Supabase and Auth configuration placeholder.
│   ├── migrations/  # Ordered database migrations.
│   │   ├── 0001_core_schema.sql  # Identity profiles, cohorts, memberships, assignments and completion.
│   │   ├── 0002_notifications.sql  # Device subscriptions, preferences, delivery queue and job state.
│   │   ├── 0003_security_policies.sql  # RLS, membership checks and restricted privileges.
│   │   └── 0004_scheduler.sql  # Cron registration, protected HTTP target and maintenance jobs.
│   ├── seed.sql  # Local test cohorts, users and sample deadlines.
│   └── tests/  # Database policy and concurrency checks.
│       ├── cohort_access.sql  # Role enforcement and tenant isolation scenarios.
│       └── notification_jobs.sql  # Atomic job claims and reminder deduplication scenarios.
├── scripts/  # Local setup and maintenance helpers.
│   ├── generate-db-types.sh  # Regenerates TypeScript types after schema changes.
│   └── check-environment.sh  # Validates deployment settings before launch.
├── tests/  # App-level automated and manual verification.
│   ├── unit/  # Isolated validation and business rule tests.
│   │   ├── deadline-validation.test.ts  # Field, timezone and deadline validation cases.
│   │   └── reminder-timing.test.ts  # Threshold, rescheduling and expiry cases.
│   ├── e2e/  # Browser workflow tests.
│   │   ├── auth-and-enrollment.spec.ts  # Account entry, invitation and access flows.
│   │   ├── deadline-lifecycle.spec.ts  # Publish, deep-link, Done, edit and cancellation flows.
│   │   ├── admin-access.spec.ts  # Admin actions and rejected cross-role access.
│   │   └── pwa-offline.spec.ts  # Shell caching, offline feed, sign-out and reconnect behavior.
│   └── manual/  # Verification requiring device or browser configuration.
│       └── device-pilot.md  # Android, iOS Home Screen and desktop push checklist placeholder.
└── docs/  # Operational notes for implementation and rollout.
    ├── deployment.md  # Environment, secrets, SMTP, scheduler and hosting setup notes.
    └── semester-rollover.md  # Archive, provision and onboard the next cohort.
```
