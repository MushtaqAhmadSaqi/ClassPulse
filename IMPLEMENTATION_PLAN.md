# ClassPulse Implementation Plan: Two-Tier Access Model (`Manager` / `Student`), `Teacher` Role & Focused UI/UX Improvements

> **Target Executor:** Gemini (autonomous implementation agent)  
> **Repository:** `https://github.com/MushtaqAhmadSaqi/ClassPulse.git`  
> **Live Deployment Reference:** `https://classpulse.saqijanitormiki.workers.dev/` *(live runtime state marked `UNVERIFIED` from static repository audit; all findings below are verified directly against repository source code at `HEAD` `45a1191`)*

---

## 1. Summary

### Goal
Introduce a clean, defense-in-depth **two-level functional access model** (**Manager** vs. **Student**) to ClassPulse while preserving distinct cohort-scoped titles (**`Teacher`**, **`CR`**, **`GR`**, **`Admin`**, and **`Student`**), centralizing scattered permission and role-formatting logic into one shared module, enforcing permissions identically across UI, Demo Mode, Next.js API Route Handlers, and PostgreSQL Row-Level Security (RLS) / RPCs, and delivering focused, low-complexity UI/UX and accessibility upgrades that reuse ClassPulse's existing components and CSS design tokens.

### Scope
1. **Role & Access Model (`Manager` vs. `Student` + `Admin` governance):**
   - Add `'teacher'` to PostgreSQL enum `public.user_role` and `"teacher"` to TypeScript `UserRole`.
   - Group `teacher`, `cr`, `gr`, and `admin` into the **Manager** functional access level for shared deadline lifecycle actions (create, edit, reschedule, soft-cancel) and read-only roster / invite sharing, while keeping each member's specific title visible as a distinct `RoleBadge` (`Teacher`, `CR`, `GR`, `Admin`, `Student`).
   - Keep **Student** (`student`) strictly view-only for shared class content while preserving all personal actions (private completion tracking with Undo, push/email reminder preferences, `.ics` calendar export, and direct link copying).
   - Guarantee that new members join exclusively as `student` and cannot self-promote in UI, Demo Mode, API, or PostgreSQL.
   - Keep sensitive cohort governance actions **Admin-only** (`admin`): creating classes, approving/declining pending signups, viewing member email addresses, assigning/changing roles, removing members, rotating invite codes, archiving/restoring classes, and permanently purging soft-cancelled deadlines.
2. **Central Permission Helper:**
   - Create one pure, isomorphic permission module (`src/lib/permissions.ts`) used by client hooks (`src/hooks/useUserRole.ts`), UI components, Demo/Production context providers, Zod schemas, and server route guards (`src/lib/server/authorization.ts`).
3. **Database Migrations & RLS (Additive Only):**
   - Add `supabase/migrations/0007_add_teacher_role.sql` (enum value addition in its own committed migration) and `supabase/migrations/0008_teacher_permissions.sql` (`public.is_class_manager` helper, updated RLS policies on `class_members` and `assignments`, and updated `public.class_roster` RPC). Never edit `0001`–`0006`.
4. **Demo & Production Parity:**
   - Add a seeded **Teacher** demo persona (`Dr. Sana Malik`, `user-sana`) in `src/lib/seedData.ts`, safely merge missing seeded personas when hydrating older `localStorage` demo state, and enforce permission checks inside `DemoClassPulseProvider` mutations as well as `ProductionClassPulseProvider` / API routes.
5. **Focused UI/UX & Accessibility Improvements:**
   - **Manager:** Empty-state publish CTA, sensible defaults (active course filter prefill + quick PKT date/time preset chips), collapsible optional fields, inline **"Preview as student"** toggle before publishing, mobile-accessible quick **Edit** and focused **Reschedule** actions.
   - **Student:** Next-deadline spotlight feed free of disabled or irrelevant manager controls, Undo action on production completion toasts (matching demo mode), and hiding the dead-end `/settings` "Join class" CTA when already enrolled in an active cohort.
   - **Both:** Distinct WCAG AA `RoleBadge` styling for `Teacher`, `CR`/`GR`, `Admin`, and `Student` using existing `tokens.css` variables; visible role badge on mobile; complete handling of loading, empty, error, offline, success, and `403` permission-denied states; keyboard/focus/screen-reader polish and `44×44px` minimum touch targets.

### Non-Goals
- Redesigning the visual theme, typography (`Manrope` / `Source_Sans_3`), or Selective Liquid Glass / Solid Fallback token system (`src/styles/tokens.css`, `src/styles/glass.css`).
- Adding new npm runtime dependencies.
- Supporting simultaneous active enrollment in multiple active student cohorts (v1's one-active-cohort enrollment rule in `public.join_cohort` remains unchanged, while historical archived memberships and multi-class admin/teacher memberships continue to work).
- Editing or re-ordering historical migrations `0001` through `0006`.
- Configuring external Cloudflare Cron Triggers, Resend domains, or hosted Supabase secrets (deployment operations remain manual release steps).

---

## 2. Current State

### 2.1 Verified Stack & Architecture
| Area | Verified Implementation | File References |
| --- | --- | --- |
| Framework & Runtime | Next.js `^16.0.0` App Router, React `^19.1.0`, TypeScript `^5.8.3`, request interception via `src/proxy.ts` (Next.js 16 proxy convention) | `package.json`, `AGENTS.md`, `src/proxy.ts` |
| Styling & Tokens | Tailwind CSS `^4.1.4` (`@tailwindcss/postcss`), semantic CSS custom properties in light & `[data-theme="dark"]` modes, glass/acrylic with `@supports` & `[data-reduce-transparency]` fallbacks | `src/styles/tokens.css`, `src/styles/globals.css`, `src/styles/glass.css`, `src/styles/animations.css` |
| Auth & Database | Supabase Auth (`@supabase/ssr` `^0.6.1`, `@supabase/supabase-js` `^2.49.4`), PostgreSQL 15 schema with RLS and `SECURITY DEFINER` RPCs across migrations `0001`–`0006` | `supabase/config.toml`, `supabase/migrations/0001_core_schema.sql`–`0006_admin_approval.sql` |
| Validation | Zod `^4.6.7` schemas for auth, deadlines, classes/roles, and notifications | `src/lib/validation/assignments.ts`, `src/lib/validation/auth.ts`, `src/lib/validation/classes.ts`, `src/lib/validation/notifications.ts` |
| State Providers | Build-time switch (`process.env.NEXT_PUBLIC_DEMO_MODE === "true"`) between `DemoClassPulseProvider` (`localStorage` + seed personas) and `ProductionClassPulseProvider` (`/api/session` + REST mutations + 30s/focus refresh) | `src/context/ClassPulseContext.tsx:157-161`, `src/context/ProductionClassPulseProvider.tsx:24-325` |
| Offline & PWA | Service worker shell cache (`classpulse-shell-v4`), IndexedDB + `localStorage` fallback snapshots with 24h TTL (`classpulse-offline-v1`), privilege-stripped offline identity (`classpulse_offline_identity_v1`) | `public/sw.js`, `src/lib/pwa/offlineStore.ts`, `src/lib/pwa/offlineSession.ts`, `src/components/pwa/OfflineDeadlineFeed.tsx` |
| Deployment & Tests | OpenNext Cloudflare adapter (`@opennextjs/cloudflare` `^1.20.20`, `wrangler` `^4.171.1`), Vitest `^5.1.2`, Testing Library, `@electric-sql/pglite` `^0.6.2` for live SQL/RLS tests | `open-next.config.ts`, `wrangler.jsonc`, `vitest.config.ts`, `tests/unit/*` |

### 2.2 Discrepancies Between Documentation and Code (Code Trusted)
1. **Completion Undo in Production vs. README:** `README.md:38` states users can *"Mark work complete, undo a change, and keep completion status personal."* In `DemoClassPulseProvider` (`src/context/ClassPulseContext.tsx:665-683`), `toggleDeadlineDone` pushes a toast with `actionLabel: "Undo"`. In `ProductionClassPulseProvider` (`src/context/ProductionClassPulseProvider.tsx:184-186`), `toggleDeadlineDone` pushes a toast **without** `actionLabel` or `onAction`.
2. **Migration Range in Deployment Guide vs. Repo:** `docs/deployment.md:5` instructs applying `0005_live_access.sql` after `0001`–`0004` and omits `0006_admin_approval.sql`, whereas `README.md:145` and `src/app/api/classes/[classId]/pending/route.ts:163` depend on `0006_admin_approval.sql` (`public.approve_cohort_member`).
3. **Empty Placeholder Files Linked in Docs:** `README.md:214-216` links `docs/semester-rollover.md` and `tests/manual/device-pilot.md` as guides, and the tree includes `scripts/check-environment.sh`, `scripts/generate-db-types.sh`, `playwright.config.ts`, `tests/e2e/*.spec.ts` (4 files), and `supabase/tests/*.sql` (2 files). All 11 files exist on disk with **0 bytes** (`docs/testing-report.md:54` confirms E2E files are empty).
4. **Typography Naming in UI Upgrade Report vs. Code:** `ClassPulse-UI-Upgrade-Report.md:202` specifies `Inter` and `JetBrains Mono`, while `src/app/layout.tsx:9-20` and `src/styles/globals.css:62-64` actually load Google Fonts `Manrope` (`--font-manrope`) and `Source_Sans_3` (`--font-source-sans`) with a system monospace stack.
5. **Project Directory Typo in README:** `README.md:116` renders `ClassPluse/` instead of `ClassPulse/`.
6. **Hosted Live Environment Status:** `docs/testing-report.md:58-64` records that as of 8 December 2026, migrations `0005`/`0006` had not yet been confirmed on the hosted Supabase database behind `classpulse.saqijanitormiki.workers.dev`. Current hosted DB migration state is **`UNVERIFIED`**.

### 2.3 Exhaustive Trace of Current Role Checks & Role Formatting
Every location where roles (`student`, `cr`, `gr`, `admin`) are currently defined, validated, checked, formatted, or persisted:

1. **TypeScript Models:**
   - `src/types/index.ts:1` — `export type UserRole = "student" | "cr" | "gr" | "admin";` (used by `ClassMember.role`, `Deadline.authorRole`, `Deadline.cancelledByRole`).
   - `src/types/database.ts:72, 81, 87` — Hand-maintained Supabase `Database["public"]["Tables"]["class_members"]` `Row`, `Insert`, `Update` literal unions (`"student" | "cr" | "gr" | "admin"`).
2. **Zod Validation:**
   - `src/lib/validation/classes.ts:29-31` — `updateMemberRoleSchema = z.object({ role: z.enum(["student", "cr", "gr", "admin"]) })`.
   - `src/app/api/classes/[classId]/pending/route.ts:15-18` — Duplicate inline `approveSchema` with `role: z.enum(["student", "cr", "gr", "admin"]).default("student")`.
3. **Server Authorization Helper (`src/lib/server/authorization.ts`):**
   - `L4-8`: `PRIVILEGED_PUBLISH_ROLES = ["cr", "gr", "admin"]`.
   - `L10-12`: `canPublishDeadlines(role)` (`PRIVILEGED_PUBLISH_ROLES.includes(role)`).
   - `L14-16`: `canAdministerClass(role)` (`role === "admin"`).
   - `L18-36`: `isMembershipClassActive(membership)` and `requireActiveMembership(classId, userId)` (imports `createSupabaseServerClient`, which imports `next/headers`, preventing client reuse).
4. **Client Role Hook (`src/hooks/useUserRole.ts`):**
   - `L9-13`: Independently re-implements `isAdmin = currentRole === "admin"`, `isRepresentative = currentRole === "cr" || currentRole === "gr"`, `canPublish = (isAdmin || isRepresentative) && !isArchived`, `canViewRoster = isAdmin || isRepresentative`, `canManageAdmin = isAdmin`.
5. **Scattered Component & Context Role Checks / Formatting:**
   - `src/components/deadlines/DeadlineDetail.tsx:100-104` — Inline check `cohortMember.role === "admin" || cohortMember.role === "cr" || cohortMember.role === "gr"`.
   - `src/components/deadlines/DeadlineDetail.tsx:157, 260` — Raw `.toUpperCase()` on `cancelledByRole ?? authorRole` and `authorRole` (turns `"admin"` into `"ADMIN"` and would turn `"teacher"` into `"TEACHER"`).
   - `src/components/ui/Badge.tsx:43-59` (`RoleBadge`) — Hardcoded `styles: Record<UserRole, string>` (where `cr`, `gr`, and `student` share identical grey styling) and inline `role === "student" ? "Student" : role === "admin" ? "Admin" : role.toUpperCase()`.
   - `src/components/layout/ClassHeader.tsx:146-147` — Inline `roleTag` ternary (`role === "student" ? null : role === "admin" ? "Admin" : role.toUpperCase()`).
   - `src/components/layout/ClassHeader.tsx:306-311` & `435-445` — Two separate hardcoded 4-persona switchers; mobile `<select>` uses a nested ternary ending in `: "Admin"`, which mislabels any 5th user in `DEMO_USERS` as `"Admin"`.
   - `src/components/layout/ClassHeader.tsx:347-349` — Inline `role === "cr" || role === "gr" ? role.toUpperCase() : role` with CSS `capitalize`.
   - `src/components/classes/RosterTable.tsx:146-149, 231-234, 307-310` — Three separate hardcoded `<option>` lists (`admin`, `cr`, `gr`, `student`) plus inline confirmation modal formatting at `L358-368`.
   - `src/components/classes/PendingApprovalsPanel.tsx:86, 227-230` — Hardcoded `<option>` list (`student`, `cr`, `gr`, `admin`) and `role.toUpperCase()` toast description.
   - `src/app/(dashboard)/settings/roster/page.tsx:22-23` & `src/components/classes/RosterTable.tsx:99-101` — Copy hardcodes `"Representatives & Admins only"` and `"Only CRs, GRs, and Class Admins..."`.
   - `src/context/ClassPulseContext.tsx:273-277, 321, 474, 517, 563-564, 574, 586-591, 708, 722, 778, 816, 828` — Default `"student"` fallback, `"admin"` last-admin checks, and `.toUpperCase()` role strings in demo notifications/toasts.
   - `src/context/ProductionClassPulseProvider.tsx:133` — `currentRole = activeMembers.find(m => m.userId === currentUser.id)?.role ?? "student"`.
   - `src/lib/appState.ts:26` — Fallback `authorName: author?.name ?? "Class representative", authorRole: author?.role ?? "cr"`.
   - `src/lib/pwa/offlineSession.ts:11` — Strips stored offline role to `"student"` (`role: "student", email: ""`) so cached device data never grants offline privileges.
   - `src/app/api/auth/signup/route.ts:39` — Queries `.eq("role", "admin")` via service-role worker to push-notify Class Admins of pending signups.
6. **API Route Handlers:**
   - `src/app/api/assignments/route.ts:24, 71-74` — `GET` checks `requireActiveMembership`; `POST` checks `canPublishDeadlines(membership.role) && isMembershipClassActive(membership)`.
   - `src/app/api/assignments/[id]/route.ts:47, 91-94, 182-185` — `GET` checks `requireActiveMembership`; `PATCH` (edit/reschedule/cancel) checks `canPublishDeadlines && isMembershipClassActive`; `DELETE` (purge) checks `canAdministerClass`.
   - `src/app/api/assignments/[id]/completion/route.ts:39-42` — `PUT` checks `requireActiveMembership && isMembershipClassActive && assignment.lifecycle === "active"`.
   - `src/app/api/classes/route.ts:37-45` — `POST` delegates to `createCohortClass` (`create_cohort` RPC) without an explicit API-layer role check first.
   - `src/app/api/classes/join/route.ts:44` — `POST` calls `join_cohort` RPC (enrolls caller as `'student'`).
   - `src/app/api/classes/[classId]/route.ts:39-42` — `PATCH` (`rotate_invite`, `archive`, `restore`) checks `canAdministerClass`.
   - `src/app/api/classes/[classId]/members/route.ts:38-41, 53-55` — `GET` checks `canPublishDeadlines` and conditionally includes `email` only when `canAdministerClass(membership.role)`.
   - `src/app/api/classes/[classId]/members/[userId]/route.ts:31-34, 58-61` — `PATCH` and `DELETE` check `canAdministerClass`.
   - `src/app/api/classes/[classId]/pending/route.ts:39-42, 128-138, 221-227` — `GET`, `POST`, and `DELETE` check `canAdministerClass` (`POST` also checks `isMembershipClassActive`).
   - `src/app/api/session/route.ts:13-39` — Loads profile, `classes`, `assignments`, `user_task_status`, `notification_preferences`, and calls `class_roster` RPC per class.
7. **Database Schema, RLS Policies & RPCs (`0001`–`0006`):**
   - `0001_core_schema.sql:3, 33` — `CREATE TYPE user_role AS ENUM ('student', 'cr', 'gr', 'admin');`, `class_members.role DEFAULT 'student'`.
   - `0005_live_access.sql:7` — `GRANT SELECT ON public.class_members TO authenticated;` (no direct `INSERT`/`UPDATE`/`DELETE` privilege for `authenticated`).
   - `0005_live_access.sql:15-22` — `public.current_class_role(target_class uuid)`.
   - `0005_live_access.sql:25-26` — `class_members_select`: `user_id = auth.uid() OR public.current_class_role(class_id) IN ('admin', 'cr', 'gr')`.
   - `0005_live_access.sql:32-34` — `classes_admin_update`: `public.current_class_role(id) = 'admin'`.
   - `0005_live_access.sql:40-49` — `assignments_publish` (`IN ('admin', 'cr', 'gr')` + active class), `assignments_edit` (`IN ('admin', 'cr', 'gr')` + active class), `assignments_purge` (`lifecycle = 'cancelled' AND current_class_role(class_id) = 'admin'`).
   - `0005_live_access.sql:62-74` — `public.class_roster(target_class uuid)` (returns full roster only to `'admin', 'cr', 'gr'`; masks `email` for non-admin; returns own row + `'admin', 'cr', 'gr'` rows to students for deadline author attribution).
   - `0005_live_access.sql:76-95` — `public.join_cohort(invite text)` (enrolls new member as `'student'`; preserves existing active role on idempotent rejoin).
   - `0005_live_access.sql:99-114` — `public.create_cohort(...)` (requires active `'admin'` membership in at least one class).
   - `0005_live_access.sql:116-134` — `public.manage_cohort_member(...)` (Admin-only, active class only, protects sole remaining `'admin'`).
   - `0006_admin_approval.sql:4-30` — `public.approve_cohort_member(..., assigned_role DEFAULT 'student')` (Admin-only, active class only).

### 2.4 Identified Mismatches Between UI, Demo Mode, API, and RLS
| # | Mismatch | Affected Layers & Files | Security / UX Impact |
| --- | --- | --- | --- |
| **M1** | **Demo provider has zero permission checks in state mutators.** `createDeadline`, `updateDeadline`, `cancelDeadline`, `purgeDeadline`, `createClass`, `rotateInviteCode`, `updateMemberRole`, `removeMember`, and `toggleArchiveClass` mutate state unconditionally; `toggleDeadlineDone` also allows toggling in archived/offline demo state. | Demo Context vs. UI/Prod (`src/context/ClassPulseContext.tsx:498-860`) | Violates Requirement 3 & 7 (*"Hiding buttons is not enough"*, *"Support both demo mode and production"*). Programmatic calls in demo mode bypass role and archive rules. |
| **M2** | **Client and server maintain separate, unshared role logic.** `src/lib/server/authorization.ts` imports `next/headers` via `supabaseServer.ts`, forcing `useUserRole.ts`, `DeadlineDetail.tsx`, `Badge.tsx`, `ClassHeader.tsx`, and `RosterTable.tsx` to hardcode role arrays and `.toUpperCase()` formatting. | UI vs. Server (`src/hooks/useUserRole.ts`, `src/lib/server/authorization.ts`, `src/components/deadlines/DeadlineDetail.tsx:100-104`) | Violates Requirement 2. Adding `"teacher"` without unification causes drift and renders `"TEACHER"` in uppercase metadata strings. |
| **M3** | **`PATCH /api/classes/[classId]` allows `rotate_invite` on archived classes.** `InvitePanel.tsx:86` disables `Rotate` when archived, and `manage_cohort_member` / `approve_cohort_member` reject archived classes, but `PATCH /api/classes/[classId]` (`src/app/api/classes/[classId]/route.ts:45-60`) and `classes_admin_update` RLS allow rotating invite codes on an archived class. | UI vs. API (`src/components/classes/InvitePanel.tsx:86`, `src/app/api/classes/[classId]/route.ts:45-60`) | Direct `PATCH` mutates an archived class's `invite_code` despite archived classes being read-only except for `restore` and cancelled-record `purge`. |
| **M4** | **`GET /api/session` leaks `classes.invite_code` in JSON to enrolled Students.** `NotificationSettings.tsx:309` hides `InvitePanel` from Students, and `offlineSession.ts:10` strips `inviteCode: ""`, but `/api/session` (`src/app/api/session/route.ts:35`) returns `mapClass` with raw `inviteCode` for all roles. | UI vs. Session API (`src/app/api/session/route.ts:35`, `src/components/notifications/NotificationSettings.tsx:309`) | Students can read rotated invite codes from DevTools network responses even though invite sharing is restricted to Managers/Admins. |
| **M5** | **`POST /api/classes` skips API-layer Admin check and maps all thrown errors to `403`.** | API vs. RPC (`src/app/api/classes/route.ts:37-46`) | Database connectivity or constraint failures masquerade as `403 Forbidden` instead of `400`/`503`, while non-admins hit the DB unnecessarily. |
| **M6** | **Unconfigured-Supabase fallback in API routes skips auth/role guards.** When `!isSupabaseConfigured()`, route handlers return mock `200`/`201` payloads without role checks; only `src/proxy.ts:19-21` blocks `/api/*` when `NEXT_PUBLIC_DEMO_MODE !== "true"`. | Proxy vs. Route Handlers (`src/proxy.ts:19`, `src/app/api/**/route.ts`) | Direct route invocation outside `proxy.ts` when env vars are missing returns `200`/`201` instead of failing closed (`503`) outside demo mode. |

### 2.5 Current User Journeys & Friction Points

#### Manager Journey (`Teacher`, `CR`, `GR`, `Admin`)
1. **Landing on `/dashboard`:** Sees class summary counters, `FilterTabs`, deadline cards, and top-right `Add deadline` button (`DeadlineFeed.tsx:159-164`).
   - *Friction:* On mobile (`< 640px`), `DeadlineCard.tsx:123` hides the quick `Edit` pencil button (`hidden sm:inline-flex`), forcing managers on phones to open the detail sheet, scroll past instructions and utility buttons, and tap `Edit`.
   - *Friction:* When `Upcoming` has 0 deadlines (`DeadlineFeed.tsx:293-297`), the empty state shows `"All caught up"` with **no CTA** to publish a deadline.
   - *Friction:* Mobile sticky header (`ClassHeader.tsx:389-480`) hides the active `RoleBadge` (screen-reader text only at `L393`), so a Teacher or CR switching cohorts on mobile has no visible indicator of their title in the active class.
2. **Publishing a deadline (`AddDeadlineModal.tsx`):** Fills 7 stacked fields and submits.
   - *Friction:* Even if the manager filtered the feed to `CS-304 Database Systems`, opening `AddDeadlineModal` defaults `Course` to `courses[0]` (`CS-301 Algorithms`).
   - *Friction:* No quick PKT date/time chips (`Tomorrow`, `+3 days`, `+7 days`, `5:00 PM` / `11:59 PM`), and optional `Instructions` + `Course portal link` occupy ~40% of vertical height on mobile sheets even when unused.
   - *Friction:* **No preview before publishing**—managers cannot verify rendered `SafeMarkdown`, urgency badge, author role badge, or push notification behavior before broadcasting to the cohort.
3. **Rescheduling a deadline:**
   - *Friction:* No dedicated **Reschedule** quick action exists on `DeadlineCard` or `DeadlineDetail`; shifting a quiz by 24 hours requires opening the full 7-field edit modal.

#### Student Journey (`Student`)
1. **Scanning `/dashboard` & completing work:** Sees `"Next deadline"` spotlight card first (`DeadlineFeed.tsx:101, 260`), chronological relative groups (`Today`, `Tomorrow`, `This week`, `Later`), search/filters, and `CompletionToggle`.
   - *Friction:* In production (`ProductionClassPulseProvider.tsx:184-186`), marking a deadline done removes it immediately from the `Upcoming` tab into `Completed` **without an `"Undo"` button** in the toast (unlike demo mode), making accidental taps on mobile tedious to reverse.
2. **Viewing `/settings` (`NotificationSettings.tsx`):** Configures push alerts, 48h/24h/2h tiers, email digest, and appearance.
   - *Friction:* `NotificationSettings.tsx:419-424` displays a `"Join class"` button next to `"Sign out"` even when the Student is already actively enrolled; tapping it leads to `/join` where submitting any invite code fails with `"You already have an active class"`.

---

## 3. Permission Matrix

Every role belongs to one of two functional access levels for class content:
- **Manager (`teacher`, `cr`, `gr`, `admin`):** Full deadline lifecycle + read-only roster & invite sharing (`admin` additionally holds cohort governance powers).
- **Student (`student`):** View-only on shared content + personal progress, reminders, and export utilities.

> **Global Modifiers:**
> - **Archived class (`classes.status = 'archived'`):** All deadline writes, personal completion writes, invite rotations, member approvals, and role/removal mutations are **Denied (`403`/`409` & RLS blocked)** for **all** roles. Only Admin `restore` (`PATCH /api/classes/[classId]`) and Admin `purge` of already-cancelled deadlines (`DELETE /api/assignments/[id]`) remain permitted.
> - **Offline (`!navigator.onLine` / `isOffline`):** Read-only snapshot mode for **all** roles; `offlineSession.ts` strips cached membership role to `"student"` and clears `inviteCode`.

| Action | Endpoint / RPC / Component | `Teacher` *(Manager)* | `CR` *(Manager)* | `GR` *(Manager)* | `Admin` *(Manager + Governance)* | `Student` *(View Only)* |
| --- | --- | :---: | :---: | :---: | :---: | :---: |
| **Join active class via invite code** (enrolls as `student` if not already active) | `POST /api/classes/join` · `public.join_cohort` · `/join` | Allowed *(preserves `teacher` on same-class rejoin)* | Allowed *(preserves `cr`)* | Allowed *(preserves `gr`)* | Allowed *(preserves `admin`)* | **Allowed** *(joins as `student`)* |
| **Self-promote role** (on join, profile update, or member PATCH) | `public.join_cohort` · `PATCH /api/classes/[id]/members/[uid]` | **Denied** (`403` / RLS) | **Denied** (`403` / RLS) | **Denied** (`403` / RLS) | N/A *(already `admin`)* | **Denied** (`403` / RLS) |
| **View deadline feed, search, filter & open deadline details** | `GET /api/session` · `GET /api/assignments` · `assignments_member_select` | **Allowed** | **Allowed** | **Allowed** | **Allowed** | **Allowed** |
| **Display role badge** (`Teacher`, `CR`, `GR`, `Admin`, `Student`) | `RoleBadge` · `ClassHeader` · `DeadlineDetail` · `RosterTable` | **`Teacher`** | **`CR`** | **`GR`** | **`Admin`** | **`Student`** |
| **Track private completion & Undo** (active class & active deadline) | `PUT /api/assignments/[id]/completion` · `user_task_status_owner_*` | **Allowed** *(private)* | **Allowed** *(private)* | **Allowed** *(private)* | **Allowed** *(private)* | **Allowed** *(private)* |
| **Manage personal push & email reminder preferences** | `POST/DELETE /api/push/subscribe` · `PUT /api/notification-preferences` | **Allowed** | **Allowed** | **Allowed** | **Allowed** | **Allowed** |
| **Export `.ics` calendar file & copy deadline link** | `DeadlineDetail` (`buildIcsCalendarFile`, clipboard) | **Allowed** | **Allowed** | **Allowed** | **Allowed** | **Allowed** |
| **View offline cached snapshot (24h TTL)** | `/offline` · `OfflineDeadlineFeed` | **Allowed** *(read-only)* | **Allowed** *(read-only)* | **Allowed** *(read-only)* | **Allowed** *(read-only)* | **Allowed** *(read-only)* |
| **Create / publish deadline** (active class, with optional push notify) | `POST /api/assignments` · `assignments_publish` · `AddDeadlineModal` | **Allowed** | **Allowed** | **Allowed** | **Allowed** | **Denied** *(UI hidden, `403`, RLS blocked)* |
| **Edit deadline title, course, type, instructions, portal URL** | `PATCH /api/assignments/[id]` · `assignments_edit` · `AddDeadlineModal` | **Allowed** | **Allowed** | **Allowed** | **Allowed** | **Denied** *(UI hidden, `403`, RLS blocked)* |
| **Quick-reschedule deadline due date/time** (advances `scheduling_revision`) | `PATCH /api/assignments/[id]` · `assignments_edit` · `queue_assignment_event` | **Allowed** | **Allowed** | **Allowed** | **Allowed** | **Denied** *(UI hidden, `403`, RLS blocked)* |
| **Soft-cancel active deadline** (withdraws queued reminders, notifies class) | `PATCH /api/assignments/[id]` (`lifecycle: "cancelled"`) · `CancelDeadlineDialog` | **Allowed** | **Allowed** | **Allowed** | **Allowed** | **Denied** *(UI hidden, `403`, RLS blocked)* |
| **View class roster (names, roles, join dates — emails masked)** | `/settings/roster` · `GET /api/classes/[id]/members` · `public.class_roster` | **Allowed** *(emails hidden)* | **Allowed** *(emails hidden)* | **Allowed** *(emails hidden)* | **Allowed** *(full emails visible)* | **Denied** *(UI blocked, `403`, RPC filtered)* |
| **View & copy active class invite code / invite link** | `InvitePanel` (`showRotate={false}`) · `GET /api/session` | **Allowed** | **Allowed** | **Allowed** | **Allowed** | **Denied** *(UI hidden, redacted in `/api/session`)* |
| **View member email addresses in roster** | `/admin` · `GET /api/classes/[id]/members` · `public.class_roster` | **Denied** *(own email only)* | **Denied** *(own email only)* | **Denied** *(own email only)* | **Allowed** | **Denied** *(own email only)* |
| **Approve or decline pending account signups** | `/admin` · `GET/POST/DELETE /api/classes/[id]/pending` · `approve_cohort_member` | **Denied** (`403` / RPC) | **Denied** (`403` / RPC) | **Denied** (`403` / RPC) | **Allowed** *(can assign any `UserRole`)* | **Denied** (`403` / RPC) |
| **Assign / change member roles** (`student`, `teacher`, `cr`, `gr`, `admin`) | `/admin` · `PATCH /api/classes/[id]/members/[uid]` · `manage_cohort_member` | **Denied** (`403` / RPC) | **Denied** (`403` / RPC) | **Denied** (`403` / RPC) | **Allowed** *(cannot demote last admin)* | **Denied** (`403` / RPC) |
| **Remove member from class** | `/admin` · `DELETE /api/classes/[id]/members/[uid]` · `manage_cohort_member` | **Denied** (`403` / RPC) | **Denied** (`403` / RPC) | **Denied** (`403` / RPC) | **Allowed** *(cannot remove last admin)* | **Denied** (`403` / RPC) |
| **Rotate class invite code** (active class only) | `/admin` · `PATCH /api/classes/[id]` (`rotate_invite`) · `classes_admin_update` | **Denied** (`403` / RLS) | **Denied** (`403` / RLS) | **Denied** (`403` / RLS) | **Allowed** *(active class only)* | **Denied** (`403` / RLS) |
| **Archive or restore class** | `/admin` · `PATCH /api/classes/[id]` (`archive`/`restore`) · `classes_admin_update` | **Denied** (`403` / RLS) | **Denied** (`403` / RLS) | **Denied** (`403` / RLS) | **Allowed** | **Denied** (`403` / RLS) |
| **Permanently purge soft-cancelled deadline** | `/admin` · `DELETE /api/assignments/[id]` · `assignments_purge` | **Denied** (`403` / RLS) | **Denied** (`403` / RLS) | **Denied** (`403` / RLS) | **Allowed** *(cancelled records only)* | **Denied** (`403` / RLS) |
| **Create new cohort class** | `/admin` · `POST /api/classes` · `public.create_cohort` | **Denied** (`403` / RPC) | **Denied** (`403` / RPC) | **Denied** (`403` / RPC) | **Allowed** | **Denied** (`403` / RPC) |

---

## 4. Technical Design

### 4.1 Role Model & Rejected Alternatives

#### Chosen Design: Cohort-Scoped `user_role` Enum Extension + Derived `AccessLevel`
Keep `public.class_members.role` (`user_role`) as the single source of truth with 5 titles (`'student' | 'teacher' | 'cr' | 'gr' | 'admin'`), and compute the functional two-level access tier (`"manager"` vs. `"student"`) deterministically in one shared module (`src/lib/permissions.ts`) and one SQL helper (`public.is_class_manager(uuid)`).

#### Rejected Alternatives
1. **Separate `access_level` + free-text `badge_title` columns on `class_members`:** Rejected because it requires backfilling existing data, changing the return signature of `class_roster`, `manage_cohort_member`, and `approve_cohort_member`, allows mismatched states (e.g., `access_level = 'student'` with `badge_title = 'Teacher'`), and opens UI injection/spoofing vectors if badge labels are not enum-constrained.
2. **Replacing `cr` / `gr` / `teacher` with a generic `'manager'` role in PostgreSQL:** Rejected because it destroys existing `cr`/`gr` distinctions (violating Requirement 6) and prevents displaying specific academic badges (`Teacher`, `CR`, `GR`).
3. **Global `users.role` column (account-level Teacher role):** Rejected because university TAs, lab instructors, and graduate students frequently act as `Teacher` or `CR` in one cohort while enrolled as a `Student` in another. Cohort-scoped `class_members` prevents cross-class privilege bleed.
4. **Granting sensitive governance powers to all Managers (`teacher`, `cr`, `gr`):** Rejected by default per Requirement 5 (trade-off detailed below).

#### Trade-Off Analysis: Why Sensitive Actions Stay Admin-Only (Requirement 5)
If all Managers (`Teacher`, `CR`, `GR`) were granted role assignment, member approval, invite rotation, class archiving, and record purging:
- **Pros:** Faster delegation in cohorts where a faculty `Teacher` or elected `CR` sets up the class without waiting for the original `Admin` owner; fewer bottlenecks during week-1 enrollment spikes.
- **Cons (decisive risks):**
  1. **Privilege Escalation & Lockout:** Any Manager who can assign roles could promote themselves or peers to `Admin` and demote or remove other representatives, collapsing the distinction between Manager and Admin entirely.
  2. **Cohort-Wide Disruption Radius:** A single student representative (`CR`/`GR`) accidentally clicking *Archive class* halts all scheduled reminders and locks completion tracking for 50–150 classmates; rotating an invite code invalidates syllabus links already distributed by faculty.
  3. **Student Email Privacy:** Member approval and user management require exposing full student email addresses (`u.email`), which ClassPulse currently masks from `CR`/`GR` in `public.class_roster` (`0005_live_access.sql:66`) to protect classmate privacy.
  4. **Irreversible Audit Loss:** Hard-purging cancelled deadlines (`DELETE FROM public.assignments`) permanently breaks historical notification deep links and removes cancellation attribution (`cancelled_by`). Keeping soft-cancellation open to all Managers while reserving permanent purge for Admins preserves accountability.
- **Escape Hatch:** When a faculty `Teacher` genuinely wants full cohort governance for their class, an existing `Admin` can simply assign that instructor the `Admin` role (or a multi-course instructor can be `Admin` in their own cohort and `Teacher` in a co-taught cohort).

### 4.2 Central Permission Helper (`src/lib/permissions.ts`)

Create `src/lib/permissions.ts` with **zero server-only or React imports** so it can be imported everywhere (Client Components, Hooks, Contexts, Zod Schemas, API Route Handlers, and Vitest tests):

```ts
import type { ClassLifecycle, DeadlineLifecycle, UserRole } from "@/types";

export const USER_ROLES = [
  "student",
  "teacher",
  "cr",
  "gr",
  "admin",
] as const satisfies readonly UserRole[];

export const MANAGER_ROLES = [
  "teacher",
  "cr",
  "gr",
  "admin",
] as const satisfies readonly UserRole[];

export const ADMIN_ROLES = ["admin"] as const satisfies readonly UserRole[];

export type AccessLevel = "manager" | "student";

export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  student: "Student",
  teacher: "Teacher",
  cr: "CR",
  gr: "GR",
  admin: "Admin",
};

/** Ordered options for Admin role-assignment <Select> menus */
export const ASSIGNABLE_ROLE_OPTIONS: ReadonlyArray<{
  value: UserRole;
  label: string;
}> = [
  { value: "student", label: ROLE_LABELS.student },
  { value: "teacher", label: ROLE_LABELS.teacher },
  { value: "cr", label: ROLE_LABELS.cr },
  { value: "gr", label: ROLE_LABELS.gr },
  { value: "admin", label: ROLE_LABELS.admin },
];

export function formatRoleLabel(role: UserRole | null | undefined): string {
  if (!role) return ROLE_LABELS.student;
  return ROLE_LABELS[role] ?? ROLE_LABELS.student;
}

export function isManagerRole(role: UserRole | null | undefined): role is "teacher" | "cr" | "gr" | "admin" {
  return Boolean(role && (MANAGER_ROLES as readonly string[]).includes(role));
}

export function isAdminRole(role: UserRole | null | undefined): role is "admin" {
  return role === "admin";
}

export function getAccessLevel(role: UserRole | null | undefined): AccessLevel {
  return isManagerRole(role) ? "manager" : "student";
}

export interface PermissionContext {
  classStatus?: ClassLifecycle;
  isOffline?: boolean;
  deadlineLifecycle?: DeadlineLifecycle;
}

/** Create, edit, reschedule, or soft-cancel deadlines in an active online class */
export function canManageDeadlines(
  role: UserRole | null | undefined,
  ctx: PermissionContext = {}
): boolean {
  const active = (ctx.classStatus ?? "active") === "active";
  const online = !ctx.isOffline;
  const deadlineEditable = (ctx.deadlineLifecycle ?? "active") === "active";
  return isManagerRole(role) && active && online && deadlineEditable;
}

/** View read-only cohort roster and active invite code panel */
export function canViewClassRoster(role: UserRole | null | undefined): boolean {
  return isManagerRole(role);
}

/** Access /admin governance view and perform non-archived-gated admin actions (restore, purge, create class) */
export function canAdministerClass(role: UserRole | null | undefined): boolean {
  return isAdminRole(role);
}

/** Perform active-class admin mutations: approve members, assign roles, remove members, rotate invites */
export function canMutateActiveClassAdmin(
  role: UserRole | null | undefined,
  ctx: Pick<PermissionContext, "classStatus" | "isOffline"> = {}
): boolean {
  return (
    isAdminRole(role) &&
    (ctx.classStatus ?? "active") === "active" &&
    !ctx.isOffline
  );
}

/** Permanently delete a soft-cancelled deadline record */
export function canPurgeCancelledDeadline(
  role: UserRole | null | undefined,
  deadlineLifecycle: DeadlineLifecycle,
  ctx: Pick<PermissionContext, "isOffline"> = {}
): boolean {
  return isAdminRole(role) && deadlineLifecycle === "cancelled" && !ctx.isOffline;
}

/** Toggle personal private completion on an active deadline in an active class */
export function canTrackPersonalCompletion(
  role: UserRole | null | undefined,
  ctx: PermissionContext = {}
): boolean {
  return (
    Boolean(role) &&
    (ctx.classStatus ?? "active") === "active" &&
    (ctx.deadlineLifecycle ?? "active") === "active" &&
    !ctx.isOffline
  );
}

export interface EvaluatedPermissions {
  role: UserRole;
  roleLabel: string;
  accessLevel: AccessLevel;
  isManager: boolean;
  isAdmin: boolean;
  isStudent: boolean;
  isRepresentative: boolean;
  isTeacher: boolean;
  isArchived: boolean;
  isOffline: boolean;
  canPublish: boolean;
  canManageDeadlines: boolean;
  canViewRoster: boolean;
  canManageAdmin: boolean;
  canMutateAdmin: boolean;
  canToggleCompletion: boolean;
}

export function getPermissions(params: {
  role: UserRole | null | undefined;
  classStatus?: ClassLifecycle;
  isOffline?: boolean;
}): EvaluatedPermissions {
  const resolvedRole: UserRole = params.role ?? "student";
  const isArchived = (params.classStatus ?? "active") === "active" ? false : true;
  const isOffline = Boolean(params.isOffline);
  const isManager = isManagerRole(resolvedRole);
  const isAdmin = isAdminRole(resolvedRole);
  const manageDeadlines = canManageDeadlines(resolvedRole, {
    classStatus: params.classStatus,
    isOffline,
  });

  return {
    role: resolvedRole,
    roleLabel: formatRoleLabel(resolvedRole),
    accessLevel: getAccessLevel(resolvedRole),
    isManager,
    isAdmin,
    isStudent: !isManager,
    isRepresentative: resolvedRole === "cr" || resolvedRole === "gr",
    isTeacher: resolvedRole === "teacher",
    isArchived,
    isOffline,
    canPublish: manageDeadlines,
    canManageDeadlines: manageDeadlines,
    canViewRoster: canViewClassRoster(resolvedRole),
    canManageAdmin: isAdmin,
    canMutateAdmin: canMutateActiveClassAdmin(resolvedRole, {
      classStatus: params.classStatus,
      isOffline,
    }),
    canToggleCompletion: canTrackPersonalCompletion(resolvedRole, {
      classStatus: params.classStatus,
      isOffline,
    }),
  };
}
```

### 4.3 Updating `useUserRole.ts` and `src/lib/server/authorization.ts`
- **`src/hooks/useUserRole.ts`:** Delegates 100% to `getPermissions({ role: currentRole, classStatus: activeClass.status, isOffline })` using values from `useClassPulse()`. All existing destructured properties (`role`, `isAdmin`, `isRepresentative`, `canPublish`, `canViewRoster`, `canManageAdmin`, `isArchived`) remain intact while exposing `accessLevel`, `isManager`, `isStudent`, `isTeacher`, `roleLabel`, `canManageDeadlines`, `canMutateAdmin`, and `canToggleCompletion`.
- **`src/lib/server/authorization.ts`:**
  - Re-exports `MANAGER_ROLES as PRIVILEGED_PUBLISH_ROLES`, `isManagerRole as canPublishDeadlines`, `canManageDeadlines`, `canViewClassRoster`, and `canAdministerClass` from `@/lib/permissions` (eliminating duplicate role arrays).
  - Adds `requireAnyActiveAdminMembership(userId: string)` for `POST /api/classes` so non-admins receive an immediate API-layer `403` before invoking `create_cohort`.
  - Adds standardized `AuthorizationErrorCode` and `forbiddenResponse(code, message)` / `conflictResponse(code, message)` helpers for consistent JSON error payloads across all route handlers.

### 4.4 API Changes & Standardized Error Responses

All protected API routes follow a strict 4-step guard sequence:
1. **Configuration check:** If `!isSupabaseConfigured()` and `process.env.NEXT_PUBLIC_DEMO_MODE !== "true"`, fail closed with `503 Service Unavailable` (`{ error: "The class database is not configured.", code: "DB_NOT_CONFIGURED" }`), matching `src/proxy.ts:19-21`.
2. **Input validation:** Validate JSON body / params with Zod (`USER_ROLES` imported from `@/lib/permissions` in `src/lib/validation/classes.ts` and `src/app/api/classes/[classId]/pending/route.ts`). Return `400` (malformed JSON / missing ID) or `422` (schema validation error).
3. **Authentication check:** Verify caller via `getAuthenticatedSessionUser()`. If missing, return `401 Unauthorized` (`{ error: "Unauthorized", code: "UNAUTHORIZED" }`).
4. **Cohort membership, role, and lifecycle check:** Load verified membership via `requireActiveMembership(classId, user.id)` and evaluate via `@/lib/permissions`:

| Condition | HTTP Status | JSON Payload (`error` preserved for existing clients + `code` added) |
| --- | :---: | --- |
| Unauthenticated session | `401` | `{ "error": "Unauthorized", "code": "UNAUTHORIZED" }` |
| Not an active member of target class | `403` | `{ "error": "You do not have access to this class.", "code": "FORBIDDEN_NOT_MEMBER" }` |
| Student attempting Manager action (`POST`/`PATCH` `/api/assignments*`, `GET /api/classes/[id]/members`) | `403` | `{ "error": "Manager access (Teacher, CR, GR, or Admin) is required.", "code": "FORBIDDEN_MANAGER_REQUIRED" }` |
| Student or non-Admin Manager (`teacher`/`cr`/`gr`) attempting Admin action (`/pending`, `/members/[uid]`, `PATCH /classes/[id]`, `DELETE /assignments/[id]`, `POST /classes`) | `403` | `{ "error": "Admin access required", "code": "FORBIDDEN_ADMIN_REQUIRED" }` |
| Write attempted on archived class (`POST`/`PATCH` `/api/assignments*`, `PUT /completion`, `POST /pending`, `PATCH /classes/[id]` with `rotate_invite`) | `403` or `409` | Keep `403` on `/api/assignments*` & `/completion` & `/pending` (`"Archived classes are read-only."`, `code: "CLASS_ARCHIVED"`) to preserve existing `tests/unit/api-authorization.test.ts:33` expectations; return `409` (`"Archived classes cannot rotate invite codes."`, `code: "CLASS_ARCHIVED"`) on `PATCH /api/classes/[id]` `rotate_invite`. |
| Editing a cancelled deadline or purging an active deadline | `409` | `{ "error": "Cancelled deadlines are read-only.", "code": "DEADLINE_READ_ONLY" }` / `{ "error": "Only soft-cancelled records may be purged.", "code": "PURGE_REQUIRES_CANCELLED" }` |
| Invalid role or field validation failure | `422` | `{ "error": "Validation failed", "code": "VALIDATION_ERROR", "fieldErrors": { ... } }` (or `{ "error": "Invalid role", "code": "VALIDATION_ERROR" }`) |

**Additional `/api/session` Privacy Hardening (`src/app/api/session/route.ts:35`):**
- When mapping `classes`, inspect the authenticated user's resolved role in `members` for each class: only include `inviteCode: row.invite_code` when `canViewClassRoster(memberRole)` is `true`; otherwise return `inviteCode: ""` so Students cannot extract active or rotated invite codes from `/api/session` responses.

**Client `403` Mid-Session Handling (`src/context/ProductionClassPulseProvider.tsx`):**
- Enhance `requestJson` (`L16-21`) to attach `status: response.status` and `code: result.code` onto a typed `ApiRequestError`.
- In `reportError` (`L43-45`), if `error instanceof ApiRequestError && error.status === 403`:
  1. Display a dedicated permission-denied toast (`title: "Permission denied"`, `description: error.message`, `variant: "error"`).
  2. Trigger `void refresh()` immediately so any mid-session demotion or removal updates `currentRole` and hides stale Manager/Admin controls without requiring a manual page reload.

**Demo Mode Context Enforcement (`src/context/ClassPulseContext.tsx`):**
- Guard `createDeadline`, `updateDeadline`, `cancelDeadline` with `canManageDeadlines(currentRole, { classStatus: targetClassStatus, isOffline })`. If denied, push an error toast (`title: "Permission denied"`, `description: "Only Teachers, CRs, GRs, and Admins can manage deadlines in an active class."`, `variant: "error"`) and throw/return early without mutating `state`.
- Guard `createClass`, `rotateInviteCode`, `updateMemberRole`, `removeMember`, `toggleArchiveClass`, and `purgeDeadline` with `canAdministerClass` / `canMutateActiveClassAdmin` / `canPurgeCancelledDeadline`.
- Guard `toggleDeadlineDone` with `canTrackPersonalCompletion(currentRole, { classStatus: activeClass.status, isOffline, deadlineLifecycle: target.lifecycle })` to match `ProductionClassPulseProvider.tsx:180`.
- Update all toast and demo-notification body strings (`L321, 574, 722, 778, 816`) to use `formatRoleLabel(role)` instead of `role.toUpperCase()`.

---

## 5. Database Changes

> **Immutable Migration Rule:** Never edit `0001_core_schema.sql` through `0006_admin_approval.sql`. Because PostgreSQL requires a newly added `ENUM` value to be committed before it can be referenced in function bodies, policy literals, or queries (`ERROR 55P04: unsafe use of new value "teacher" of enum type user_role`), the enum extension **must** reside in `0007_add_teacher_role.sql` and the RLS/RPC updates **must** reside in `0008_teacher_permissions.sql`.

### 5.1 Migration `supabase/migrations/0007_add_teacher_role.sql`

```sql
-- ClassPulse Migration 0007: Add 'teacher' title to user_role enum.
-- Must run outside an explicit multi-statement enum-consumer transaction so
-- PostgreSQL commits the new enum label before 0008 references it in policies/functions.

ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'teacher';
```

### 5.2 Migration `supabase/migrations/0008_teacher_permissions.sql`

```sql
-- ClassPulse Migration 0008: Two-level Manager/Student RLS & RPC support for 'teacher'.
-- Apply after 0007_add_teacher_role.sql.
-- Preserves all existing users, memberships, and Admin-only governance boundaries.

BEGIN;

-- 1. Central database helper for Manager access level (Teacher, CR, GR, Admin)
CREATE OR REPLACE FUNCTION public.is_class_manager(target_class uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    public.current_class_role(target_class) IN ('teacher', 'cr', 'gr', 'admin'),
    false
  );
$$;

REVOKE ALL ON FUNCTION public.is_class_manager(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_class_manager(uuid) TO authenticated;

-- 2. Cohort roster select policy: members read own row; all Managers (including Teacher) read class memberships
DROP POLICY IF EXISTS class_members_select ON public.class_members;
CREATE POLICY class_members_select ON public.class_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_class_manager(class_id)
  );

-- 3. Deadline publishing & editing policies: active Managers (Teacher, CR, GR, Admin) in active classes
DROP POLICY IF EXISTS assignments_publish ON public.assignments;
CREATE POLICY assignments_publish ON public.assignments
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.is_class_manager(class_id)
    AND EXISTS (
      SELECT 1 FROM public.classes
      WHERE id = class_id AND status = 'active'
    )
  );

DROP POLICY IF EXISTS assignments_edit ON public.assignments;
CREATE POLICY assignments_edit ON public.assignments
  FOR UPDATE TO authenticated
  USING (
    public.is_class_manager(class_id)
    AND EXISTS (
      SELECT 1 FROM public.classes
      WHERE id = class_id AND status = 'active'
    )
  )
  WITH CHECK (
    public.is_class_manager(class_id)
    AND EXISTS (
      SELECT 1 FROM public.classes
      WHERE id = class_id AND status = 'active'
    )
  );

-- Note: assignments_purge (0005) and classes_admin_update (0005) intentionally remain
-- restricted to public.current_class_role(...) = 'admin'.
-- Note: join_cohort (0005), create_cohort (0005), manage_cohort_member (0005), and
-- approve_cohort_member (0006) already accept public.user_role, enforce 'student' on
-- self-join, and enforce current_class_role = 'admin' on role/member/class governance.

-- 4. Update class_roster RPC:
--    a) Teachers (via is_class_manager) can view the read-only class roster.
--    b) Classmate emails remain visible ONLY to Class Admins (or the user's own row).
--    c) Students receive manager rows (including 'teacher') so Teacher-authored or
--       Teacher-cancelled deadlines resolve real author names and 'teacher' badges.
CREATE OR REPLACE FUNCTION public.class_roster(target_class uuid)
RETURNS TABLE(
  id uuid,
  user_id uuid,
  display_name text,
  email text,
  role public.user_role,
  joined_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    cm.id,
    cm.user_id,
    u.display_name,
    CASE
      WHEN public.current_class_role(target_class) = 'admin' OR cm.user_id = auth.uid()
      THEN u.email
      ELSE NULL
    END,
    cm.role,
    cm.joined_at
  FROM public.class_members cm
  JOIN public.users u ON u.id = cm.user_id
  WHERE cm.class_id = target_class
    AND cm.status = 'active'
    AND public.current_class_role(target_class) IS NOT NULL
    AND (
      public.is_class_manager(target_class)
      OR cm.user_id = auth.uid()
      OR cm.role IN ('teacher', 'cr', 'gr', 'admin')
    );
$$;

REVOKE ALL ON FUNCTION public.class_roster(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.class_roster(uuid) TO authenticated;

COMMIT;
```

### 5.3 Rollback Notes
1. **Reverting `0008_teacher_permissions.sql` (Policies, Functions & Data):**
   - Before rolling back application code that expects only 4 roles, convert any `'teacher'` memberships to `'cr'` (to retain deadline-publishing rights) or `'student'` (to revoke publishing rights), then restore `0005` policy definitions and drop `public.is_class_manager`:
   ```sql
   BEGIN;

   -- Reassign any live 'teacher' memberships before deploying pre-0007 app code
   UPDATE public.class_members
   SET role = 'cr', updated_at = now()
   WHERE role = 'teacher';

   DROP POLICY IF EXISTS class_members_select ON public.class_members;
   CREATE POLICY class_members_select ON public.class_members
     FOR SELECT TO authenticated
     USING (user_id = auth.uid() OR public.current_class_role(class_id) IN ('admin', 'cr', 'gr'));

   DROP POLICY IF EXISTS assignments_publish ON public.assignments;
   CREATE POLICY assignments_publish ON public.assignments
     FOR INSERT TO authenticated
     WITH CHECK (
       author_id = auth.uid()
       AND public.current_class_role(class_id) IN ('admin', 'cr', 'gr')
       AND EXISTS (SELECT 1 FROM public.classes WHERE id = class_id AND status = 'active')
     );

   DROP POLICY IF EXISTS assignments_edit ON public.assignments;
   CREATE POLICY assignments_edit ON public.assignments
     FOR UPDATE TO authenticated
     USING (
       public.current_class_role(class_id) IN ('admin', 'cr', 'gr')
       AND EXISTS (SELECT 1 FROM public.classes WHERE id = class_id AND status = 'active')
     )
     WITH CHECK (
       public.current_class_role(class_id) IN ('admin', 'cr', 'gr')
       AND EXISTS (SELECT 1 FROM public.classes WHERE id = class_id AND status = 'active')
     );

   CREATE OR REPLACE FUNCTION public.class_roster(target_class uuid)
   RETURNS TABLE(id uuid, user_id uuid, display_name text, email text, role public.user_role, joined_at timestamptz)
   LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
     SELECT cm.id, cm.user_id, u.display_name,
       CASE WHEN public.current_class_role(target_class) = 'admin' OR cm.user_id = auth.uid() THEN u.email ELSE NULL END,
       cm.role, cm.joined_at
     FROM public.class_members cm JOIN public.users u ON u.id = cm.user_id
     WHERE cm.class_id = target_class AND cm.status = 'active'
       AND public.current_class_role(target_class) IS NOT NULL
       AND (public.current_class_role(target_class) IN ('admin', 'cr', 'gr') OR cm.user_id = auth.uid() OR cm.role IN ('admin', 'cr', 'gr'));
   $$;
   REVOKE ALL ON FUNCTION public.class_roster(uuid) FROM PUBLIC;
   GRANT EXECUTE ON FUNCTION public.class_roster(uuid) TO authenticated;

   DROP FUNCTION IF EXISTS public.is_class_manager(uuid);

   COMMIT;
   ```
2. **PostgreSQL Enum Caveat (`0007_add_teacher_role.sql`):**
   - PostgreSQL does not support `ALTER TYPE ... DROP VALUE`. Leaving an unused `'teacher'` label on `public.user_role` after converting rows (`WHERE role = 'teacher'`) is completely inert and safe—no row will contain `'teacher'` and `0008`'s rollback policies exclude `'teacher'` from write/roster checks. Recreating the enum type is unnecessary and discouraged on live tables.

---

## 6. UI/UX Specification

### 6.1 Prioritized UI/UX & Accessibility Improvements

Every proposed change reuses existing components (`Button`, `Modal`, `Input`, `Textarea`, `Select`, `RoleBadge`, `StatusMessage`, `SafeMarkdown`, `ToastRegion`) and verified CSS tokens (`src/styles/tokens.css`), adding **zero new dependencies**.

| ID | Priority | Target Audience | Current Problem | Proposed Solution | Affected Files |
| --- | :---: | --- | --- | --- | --- |
| **UX-1** | **P0** | Both | `RoleBadge` (`src/components/ui/Badge.tsx:44-50`) styles `cr`, `gr`, and `student` identically, lacks `teacher`, and scattered `.toUpperCase()` calls (`DeadlineDetail.tsx:157,260`, `ClassHeader.tsx:147,348`, `RosterTable.tsx:358`) would render `"TEACHER"` / `"ADMIN"`. Moreover, mobile `/dashboard` header (`ClassHeader.tsx:393`) hides the user's role in `sr-only`. | Update `RoleBadge` to use `formatRoleLabel(role)` and distinct, contrast-verified semantic token pairs (`Admin`: indigo `--cp-primary-container`, `Teacher`: terracotta `--cp-accent-container`, `CR`/`GR`: academic blue `--cp-urgency-upcoming-bg`, `Student`: neutral `--cp-surface-container`). Render `<RoleBadge role={role} />` visibly in `DeadlineFeed` header / mobile header and `<RoleBadge role={deadline.authorRole} />` in `DeadlineDetail` attribution. Replace all `.toUpperCase()` role formatting with `formatRoleLabel`. | `src/components/ui/Badge.tsx`, `src/components/layout/ClassHeader.tsx`, `src/components/deadlines/DeadlineFeed.tsx`, `src/components/deadlines/DeadlineDetail.tsx`, `src/components/classes/RosterTable.tsx`, `src/components/classes/PendingApprovalsPanel.tsx`, `src/context/ClassPulseContext.tsx` |
| **UX-2** | **P0** | Manager | `AddDeadlineModal` (`src/components/deadlines/AddDeadlineModal.tsx`) shows all 7 fields expanded at once, ignores active course filters, requires manual calendar picking, and has **no preview before publishing** to the whole cohort. | 1) Prefill `Course` from `DeadlineFeed`'s active course filter when `selectedCourse !== "ALL"` (else `courses[0]`). 2) Add `44px` quick PKT preset chips (`Tomorrow`, `+3 days`, `+7 days`, and time toggle `11:59 PM` / `5:00 PM`). 3) Collapse optional `Instructions` + `Course portal link` behind an accessible disclosure toggle when empty on Create (auto-expanded when populated or on validation error). 4) Add a `Write` / `Preview as student` segmented toggle inside `AddDeadlineModal` rendering the exact student card + `SafeMarkdown` instructions + notification summary while keeping `Publish deadline` directly actionable in the footer. | `src/components/deadlines/AddDeadlineModal.tsx`, `src/components/deadlines/DeadlineFeed.tsx` |
| **UX-3** | **P0** | Manager | `DeadlineCard.tsx:123` hides the quick `Edit` button on mobile (`hidden sm:inline-flex`), and neither `DeadlineCard` nor `DeadlineDetail` offers a quick **Reschedule** flow—forcing managers through a 7-field form just to shift a due date. | Support `initialMode?: "full" | "reschedule"` in `AddDeadlineModal`. When `"reschedule"`, display a compact focused modal (`title="Reschedule deadline"`) with only the due date/time inputs, `+1 day` / `+2 days` / `+1 week` shift chips, live PKT countdown preview, and reschedule alert notice. Expose `44×44px` quick `Reschedule` (`CalendarClock`) and `Edit` (`Pencil`) actions for Managers on `DeadlineCard` (accessible on both mobile and desktop without cramping the card title) and a `Reschedule` button in `DeadlineDetail`. | `src/components/deadlines/AddDeadlineModal.tsx`, `src/components/deadlines/DeadlineCard.tsx`, `src/components/deadlines/DeadlineDetail.tsx`, `src/components/deadlines/DeadlineFeed.tsx` |
| **UX-4** | **P0** | Manager & Student | When an active class has 0 upcoming deadlines (`DeadlineFeed.tsx:293-297`), Managers see a passive `"All caught up"` empty state with no CTA, while Managers scrolling long mobile feeds lose sight of the top `Add deadline` button. | 1) On `DeadlineFeed` header, make `Add deadline` prominent (`w-full sm:w-auto`) and support keyboard shortcut `n` (outside inputs/modals) for Managers. 2) When `tab === "upcoming"` has 0 unfiltered items and `canManageDeadlines` is true, render a primary `"Publish first deadline"` button inside `StatusMessage` with manager-specific description; keep Student empty state clean with zero manager buttons. | `src/components/deadlines/DeadlineFeed.tsx` |
| **UX-5** | **P1** | Student & Both | 1) In production (`ProductionClassPulseProvider.tsx:184-186`), marking a deadline done omits the `"Undo"` toast button present in demo mode (`ClassPulseContext.tsx:666`). 2) `NotificationSettings.tsx:419-424` shows `"Join class"` to Students already enrolled in an active cohort, leading to an guaranteed error on `/join`. | 1) Add `actionLabel: "Undo"` and `onAction: () => toggleDeadlineDone(id, true)` to `ProductionClassPulseProvider.tsx`'s completion toast. 2) Only show the `"Join class"` link in `NotificationSettings` when `!activeClass.id || activeClass.status === "archived"`. | `src/context/ProductionClassPulseProvider.tsx`, `src/components/notifications/NotificationSettings.tsx` |
| **UX-6** | **P1** | Both (Demo & Nav) | 1) `ClassHeader.tsx:306-311` & `435-445` hardcode 4 demo personas and mislabel any 5th user as `"Admin"` on mobile. 2) Desktop sidebar shows Admins both `Roster` (read-only) and `Admin` (which already contains `RosterTable isAdminView`), unlike mobile's clean 3-tab nav. 3) Mobile `< 640px` hides `ThemeToggle` (`hidden sm:inline-flex`). | 1) Export `DEMO_PERSONAS` from `src/lib/seedData.ts` (including `Dr. Sana Malik · Teacher`) and render both desktop and mobile demo switchers from `DEMO_PERSONAS`. 2) Show `Roster` nav item in `ClassHeader` desktop sidebar for non-Admin Managers (`canViewRoster && !canManageAdmin`) so every role has at most 3 primary nav destinations on both desktop and mobile (`Deadlines`, `Settings`, and either `Roster` or `Admin`). 3) Keep `ThemeToggle` accessible on mobile header when demo switcher is off, and always accessible in `/settings`. | `src/lib/seedData.ts`, `src/components/layout/ClassHeader.tsx` |
| **UX-7** | **P1** | Both (States) | 1) `RosterPage` (`src/app/(dashboard)/settings/roster/page.tsx:22-23`) and `AdminPage` (`src/app/(dashboard)/admin/page.tsx:29-34`) omit Teachers from permission-denied copy, and `ProductionClassPulseProvider` shows generic `"Changes were not saved"` on `403` without refreshing stale session roles. 2) `DeadlineDetail` hides actions silently when offline, and `OfflineDeadlineFeed` freezes `nowMs` at mount. | 1) Update `RosterPage` & `AdminPage` permission-denied screens with accurate role copy and a `/settings/roster` shortcut for non-Admin Managers hitting `/admin`. 2) Handle HTTP `403` in `ProductionClassPulseProvider` with a `"Permission denied"` toast + automatic `refresh()`. 3) Show an inline offline read-only banner in `DeadlineDetail` when `isOffline`, and add a 30-second `nowMs` tick in `OfflineDeadlineFeed`. | `src/app/(dashboard)/settings/roster/page.tsx`, `src/app/(dashboard)/admin/page.tsx`, `src/context/ProductionClassPulseProvider.tsx`, `src/components/deadlines/DeadlineDetail.tsx`, `src/components/pwa/OfflineDeadlineFeed.tsx` |
| **UX-8** | **P2** | Both (A11y) | `ToastRegion.tsx:41-43` uses `aria-atomic="true"` on the container (re-reading old toasts when a new toast arrives) and treats error toasts identically to info toasts. | Remove `aria-atomic="true"` from the list wrapper and apply `role={variant === "error" ? "alert" : "status"}` per toast card so screen readers announce only the newly arrived status or permission error cleanly. | `src/components/ui/ToastRegion.tsx` |

### 6.2 Role Badge Visual Token Mapping (`src/components/ui/Badge.tsx`)
All four token combinations are pre-existing in `src/styles/tokens.css` (light and `[data-theme="dark"]`) and already pass `>= 4.5:1` WCAG AA text contrast in `tests/unit/design-tokens-contrast.test.ts:94-113`:

| `UserRole` | Visible Label (`formatRoleLabel`) | Access Level | Tailwind Token Classes (`RoleBadge`) |
| --- | --- | --- | --- |
| `"admin"` | `Admin` | Manager + Governance | `bg-primary-container text-on-primary-container border-primary/30` |
| `"teacher"` | `Teacher` | Manager | `bg-accent-container text-accent border-accent/30` |
| `"cr"` | `CR` | Manager | `bg-urgency-upcoming-bg text-urgency-upcoming-text border-urgency-upcoming-border` |
| `"gr"` | `GR` | Manager | `bg-urgency-upcoming-bg text-urgency-upcoming-text border-urgency-upcoming-border` |
| `"student"` | `Student` | Student (View Only) | `bg-surface-container text-on-surface-muted border-outline` |

### 6.3 Exact Copy & States Matrix
| State | Where | Exact Title & Body Copy | Action / Recovery |
| --- | --- | --- | --- |
| **Loading** | `/dashboard`, `/admin` (`PendingApprovalsPanel`), `DeadlineDetail` | `Loading deadlines` (`sr-only` + `DeadlineFeedLoading` skeletons); `Checking pending accounts…`; `Loading deadline…` (`role="status"`) | Automatic transition on `hydrated` / fetch completion |
| **Empty (Student Upcoming)** | `DeadlineFeed` (`!canManageDeadlines`, `upcoming`, unfiltered) | **All caught up** — *There are no upcoming deadlines for this class.* | None (no disabled or manager CTA) |
| **Empty (Manager Upcoming)** | `DeadlineFeed` (`canManageDeadlines`, `upcoming`, unfiltered) | **All caught up** — *There are no upcoming deadlines for {activeClass.name}. Publish the next assignment, quiz, lab, or exam.* | Primary button: **`Publish first deadline`** (opens `AddDeadlineModal`) |
| **Empty (Filtered Search)** | `DeadlineFeed` (`filteredResults && filtered.length === 0`) | **No matching deadlines** — *Clear the filters or try a different search.* | Secondary button: **`Clear filters`** (returns focus to active tab) |
| **Error (Network / Sync)** | `ProductionClassPulseProvider` / `(dashboard)/error.tsx` | Initial load failure: **Unable to connect to ClassPulse** + server message. Background refresh failure: **Could not refresh class data. Showing the last successful update.** | **`Try again`** / **`Retry`** button |
| **Offline** | Global banner (`ClassHeader`), `/dashboard`, `DeadlineDetail`, `/offline` | Global banner: **Offline · Last synced {time}**. Detail notice: **Offline read-only view. Reconnect to mark done or edit this deadline.** `/offline` expired: **Offline · Snapshot expired** — *Reconnect to refresh your class deadlines.* | **`Open saved deadlines`** (`/offline`) or **`Retry`** |
| **Success** | `AddDeadlineModal` (create), `ToastRegion` (edit / reschedule / cancel / completion) | Create modal: **Deadline published** — *{title} is now live for {className}.* Reschedule toast: **Deadline updated** — *Class notified of the new due time.* Completion toast (Demo & Prod): **Marked done (Private to you)** | Create modal: **`Back to deadlines`** / **`Open published deadline`**. Completion toast: **`Undo`** button |
| **Permission Denied (UI Route)** | `/settings/roster` (Student), `/admin` (Student or non-Admin Manager) | `/settings/roster`: **Class managers only** — *Only Teachers, CRs, GRs, and Class Admins can view the cohort roster and invite code.* `/admin`: **Class Admin access required** — *Only Class Admins can manage member approvals, role assignments, invite rotation, archiving, and cancelled record purging.* | **`Return to deadlines`** (plus **`View class roster`** secondary link on `/admin` when `canViewRoster` is true!) |
| **Permission Denied (API `403`)** | `ProductionClassPulseProvider` / `DemoClassPulseProvider` toast | **Permission denied** — *{server error message, e.g. "Manager access (Teacher, CR, GR, or Admin) is required."}* (`role="alert"`) | Automatically calls `refreshSession()` in production to sync demoted/removed role |

### 6.4 Responsive Behavior & Text Wireframes

#### Breakpoints
- **Mobile (`< 640px` / `sm`):** Sticky top glass header (`Brand`, cohort `<select>`, visible `RoleBadge` or demo switcher, notification `Bell` `44×44px`), single-column feed, full-width `Add deadline` CTA for Managers, bottom-sheet modals (`Modal variant="responsive"`), and fixed bottom glass navigation (`2` tabs for Students: `Deadlines`, `Settings`; `3` tabs for Managers: `Deadlines`, `Settings`, `Roster` or `Admin`).
- **Tablet (`640px`–`1023px` / `sm`–`md`):** Inline 3-column filter bar (`Course`, `Assessment type`, `Sort`), centered dialogs (`>= 768px`), header `ThemeToggle` visible.
- **Desktop (`>= 1024px` / `lg`):** Fixed `240px` left sidebar (`Brand`, cohort switcher, `<= 3` primary nav links, demo 5-persona switcher when enabled, account footer with `formatRoleLabel(role)`), top utility bar (`ThemeToggle`, `RoleBadge`, `Bell`), max-width `66rem` content container.

#### Wireframe A: Manager Feed & Card Actions (Mobile `< 640px`)
```text
+--------------------------------------------------+
| [BellLogo] [ BSCS-5A v ]          [Teacher] [🔔2]|
+--------------------------------------------------+
| BSCS-5A · Spring 2027               [Teacher]    |
| Deadlines                                        |
| Your class schedule and private progress.        |
| [ + Add deadline                               ] |
+--------------------------------------------------+
|  Upcoming: 4  |  Due in 24h: 1  |  Completed: 2  |
+--------------------------------------------------+
| [Upcoming 4] [Past 0] [Completed 2]              |
| [🔍 Search deadlines             ] [Filters (0)] |
+--------------------------------------------------+
| ┃ NEXT DEADLINE                                  |
| ┃ Quiz 2: Graph Traversal                   [✓]  |
| ┃ 🕒 Wed, 10 Mar at 3:30 PM PKT                  |
| ┃ CS-301 Algorithms · [Quiz] · [Due in 1h 35m]   |
| ┃ ---------------------------------------------- |
| ┃ [📅 Reschedule]  [✏️ Edit]                     |
+--------------------------------------------------+
|        [Deadlines]   [Settings]   [Roster]       |
+--------------------------------------------------+
```
*(Note: On `>= sm` desktop/tablet cards, `[📅]` and `[✏️]` render as compact `44×44px` icon buttons alongside `[✓]` on the right; on `< sm` mobile cards, placing `[Reschedule]` and `[Edit]` in a compact footer row inside the card preserves 100% of horizontal width for long course/assignment titles while guaranteeing `>= 44px` touch targets without accidental `[✓]` taps.)*

#### Wireframe B: Student Feed (Mobile `< 640px` — Zero Manager Chrome)
```text
+--------------------------------------------------+
| [BellLogo] [ BSCS-5A v ]          [Student] [🔔2]|
+--------------------------------------------------+
| BSCS-5A · Spring 2027                            |
| Deadlines                                        |
| Your class schedule and private progress.        |
+--------------------------------------------------+
|  Upcoming: 4  |  Due in 24h: 1  |  Completed: 2  |
+--------------------------------------------------+
| [Upcoming 4] [Past 0] [Completed 2]              |
| [🔍 Search deadlines             ] [Filters (0)] |
+--------------------------------------------------+
| ┃ NEXT DEADLINE                                  |
| ┃ Quiz 2: Graph Traversal                   [✓]  |
| ┃ 🕒 Wed, 10 Mar at 3:30 PM PKT                  |
| ┃ CS-301 Algorithms · [Quiz] · [Due in 1h 35m]   |
+--------------------------------------------------+
|             [Deadlines]      [Settings]          |
+--------------------------------------------------+
```

#### Wireframe C: `AddDeadlineModal` (Short Form + Quick Presets + Student Preview)
```text
+--------------------------------------------------+
| Add deadline                                 [X] |
| BSCS-5A · Spring 2027                            |
| [ ✏️ Write details ]  [ 👁 Preview as student ]  |
+--------------------------------------------------+
| Title *                                          |
| [ Midterm Exam: Operating Systems              ] |
|                                                  |
| Course *                 Type *                  |
| [ CS-301 Algorithms v ]  [ Exam              v ] |
|                                                  |
| +-- Deadline ----------------------------------+ |
| | Quick set: [Tomorrow] [+3 days] [+7 days]    | |
| |            [5:00 PM]  [11:59 PM]             | |
| | Due date *            Due time (PKT) *       | |
| | [ 2027-03-17       ]  [ 23:59              ] | |
| | Wed, 17 Mar at 11:59 PM PKT · Due in 7d      | |
| +----------------------------------------------+ |
|                                                  |
| [▸ Add instructions or portal link (optional)  ] |
|                                                  |
| [ Notify class now                         [✓] ] |
|   Send a push alert to BSCS-5A                   |
+--------------------------------------------------+
| [ Cancel ]                  [ Publish deadline ] |
+--------------------------------------------------+
```
When **`Preview as student`** is selected:
```text
+--------------------------------------------------+
| Add deadline                                 [X] |
| BSCS-5A · Spring 2027                            |
| [ ✏️ Write details ]  [ 👁 Preview as student ]  |
+--------------------------------------------------+
| Student feed & detail preview                    |
| +----------------------------------------------+ |
| | [Exam]  [Due in 7d]                          | |
| | Midterm Exam: Operating Systems              | |
| | CS-301 Algorithms                            | |
| | 🕒 Wed, 17 Mar at 11:59 PM PKT               | |
| | Instructions:                                | |
| | • Chapters 1–6 (rendered via SafeMarkdown)   | |
| | Posted by Dr. Sana Malik · [Teacher]         | |
| +----------------------------------------------+ |
| 🔔 Push alert will be queued for BSCS-5A         |
+--------------------------------------------------+
| [ Back to edit ]            [ Publish deadline ] |
+--------------------------------------------------+
```

---

## 7. File Change Table

Every file path below is verified against the repository tree. Existing migrations `0001`–`0006` are **untouched**.

| File Path | Action | Exact Change | Reason |
| --- | :---: | --- | --- |
| `supabase/migrations/0007_add_teacher_role.sql` | **Create** | `ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'teacher';` | Adds `'teacher'` enum label in its own committed transaction before policies/functions reference it (Req 1, 5, 6). |
| `supabase/migrations/0008_teacher_permissions.sql` | **Create** | Add `public.is_class_manager(uuid)`; update `class_members_select`, `assignments_publish`, `assignments_edit` policies and `public.class_roster(uuid)` RPC. | Enforces two-level Manager/Student rules + Teacher roster/author attribution in PostgreSQL RLS while keeping Admin governance Admin-only (Req 1, 3, 4, 5, 6). |
| `src/types/index.ts` | **Modify** | Update `UserRole` (`L1`) to `"student" | "teacher" | "cr" | "gr" | "admin"`. | Extends core domain role union across the app (Req 1). |
| `src/types/database.ts` | **Modify** | Update `class_members` `Row.role` (`L72`), `Insert.role` (`L81`), and `Update.role` (`L87`) to `"student" | "teacher" | "cr" | "gr" | "admin"`. | Aligns Supabase TypeScript table types with migration `0007` (Req 1). |
| `src/lib/permissions.ts` | **Create** | Implement `USER_ROLES`, `MANAGER_ROLES`, `ADMIN_ROLES`, `ROLE_LABELS`, `ASSIGNABLE_ROLE_OPTIONS`, `formatRoleLabel`, `isManagerRole`, `isAdminRole`, `getAccessLevel`, `canManageDeadlines`, `canViewClassRoster`, `canAdministerClass`, `canMutateActiveClassAdmin`, `canPurgeCancelledDeadline`, `canTrackPersonalCompletion`, and `getPermissions`. | Single pure central permission & badge-label source of truth for UI, hooks, providers, validation, and API routes (Req 2, 3, 5). |
| `src/lib/validation/classes.ts` | **Modify** | Import `USER_ROLES` from `@/lib/permissions`; export `userRoleSchema = z.enum(USER_ROLES)` and use it in `updateMemberRoleSchema` (`L29-31`). | Eliminates hardcoded 4-role Zod enum and accepts `"teacher"` when Admins assign roles (Req 1, 2). |
| `src/lib/server/authorization.ts` | **Modify** | Re-export role predicates from `@/lib/permissions`; add `requireAnyActiveAdminMembership(userId)` and standardized `AuthorizationErrorCode` JSON response helpers. | Unifies server and client permission predicates without leaking `next/headers` into client bundles (Req 2, 3). |
| `src/hooks/useUserRole.ts` | **Modify** | Compute all flags via `getPermissions({ role: currentRole, classStatus: activeClass.status, isOffline })` from `@/lib/permissions` and `useClassPulse()`. | Replaces scattered client role booleans with the central permission helper and adds `isOffline` awareness (Req 2, 3). |
| `src/lib/seedData.ts` | **Modify** | Add `"user-sana"` (`Dr. Sana Malik`, `sana.malik@nu.edu.pk`, `"SM"`) to `DEMO_USERS`; export `DEMO_PERSONAS` list (`Student`, `Teacher`, `CR`, `GR`, `Admin`); add active `"teacher"` membership in `class-bscs-5a` and archived `"teacher"` membership in `class-bscs-4b`; attribute `dl-exam-midterm` (`L264`) to `user-sana` (`authorRole: "teacher"`). | Provides realistic Teacher demo persona across active and archived cohorts (Req 1, 6, 7). |
| `src/lib/appState.ts` | **Modify** | Keep `mapDeadline` author resolution accurate; use `"Class manager"` neutral fallback only when author row is absent. | Clean fallback label when mapping deadlines for all Manager titles (Req 1). |
| `src/context/ClassPulseContext.tsx` | **Modify** | 1) On `localStorage` hydration (`L191-202`), merge any missing `DEMO_USERS` and missing seeded persona memberships so existing demo browsers gain `user-sana` without losing custom deadlines. 2) Enforce `canManageDeadlines`, `canAdministerClass`, `canMutateActiveClassAdmin`, `canPurgeCancelledDeadline`, and `canTrackPersonalCompletion` in `DemoClassPulseProvider` mutators. 3) Replace `.toUpperCase()` role strings (`L321, 574, 722, 778, 816`) with `formatRoleLabel`. | Preserves existing demo users/data while enforcing real permission checks in demo mode (Req 2, 3, 6, 7). |
| `src/context/ProductionClassPulseProvider.tsx` | **Modify** | 1) Throw typed `ApiRequestError(status, code, message)` in `requestJson`. 2) On `403`, show `"Permission denied"` toast and call `void refresh()` to sync mid-session role changes. 3) Add `actionLabel: "Undo"` + `onAction` to `toggleDeadlineDone` completion toast (`L185`). | Handles mid-session role revocation gracefully and restores Student Undo parity in production (Req 3, UX-5, UX-7). |
| `src/app/api/session/route.ts` | **Modify** | Redact `inviteCode` (`""`) on mapped `classes` entries where caller's cohort role fails `canViewClassRoster(role)`. | Prevents Students from reading active/rotated invite codes in `/api/session` payloads (Req 3, M4). |
| `src/app/api/assignments/route.ts` | **Modify** | Fail closed (`503`) if `!isSupabaseConfigured()` outside demo mode; use `canManageDeadlines(membership.role, { classStatus })` and return structured `403` JSON (`code: "FORBIDDEN_MANAGER_REQUIRED"` / `"CLASS_ARCHIVED"`). | Enforces Manager access for `Teacher`, `CR`, `GR`, `Admin` and blocks `Student` at API layer (Req 2, 3). |
| `src/app/api/assignments/[id]/route.ts` | **Modify** | Fail closed (`503`) if `!isSupabaseConfigured()` outside demo mode; use `canManageDeadlines` on `PATCH` and `canAdministerClass` on `DELETE` with structured `403`/`409` JSON error codes. | Allows Teachers to edit/reschedule/cancel deadlines while keeping permanent purge Admin-only (Req 2, 3, 5). |
| `src/app/api/assignments/[id]/completion/route.ts` | **Modify** | Fail closed (`503`) outside demo mode; use `canTrackPersonalCompletion(membership.role, { classStatus, deadlineLifecycle: assignment.lifecycle })`. | Uses central permission helper for personal completion writes (Req 2, 3). |
| `src/app/api/classes/route.ts` | **Modify** | Fail closed (`503`) outside demo mode; check `requireAnyActiveAdminMembership(user.id)` before calling `createCohortClass`, returning `403` (`FORBIDDEN_ADMIN_REQUIRED`) for non-admins and `400` for other RPC errors. | Explicit API-layer Admin enforcement matching RPC boundary (Req 3, 5, M5). |
| `src/app/api/classes/[classId]/route.ts` | **Modify** | Fail closed (`503`) outside demo mode; enforce `canAdministerClass` (`403`) and reject `rotate_invite` when `!isMembershipClassActive(membership)` with `409` (`CLASS_ARCHIVED`). | Keeps invite rotation and archiving Admin-only and blocks invite rotation on archived cohorts (Req 3, 5, M3). |
| `src/app/api/classes/[classId]/members/route.ts` | **Modify** | Fail closed (`503`) outside demo mode; use `canViewClassRoster(membership.role)` (`403` for Students) and `canAdministerClass(membership.role)` to mask emails from `Teacher`, `CR`, and `GR`. | Grants Teachers read-only roster access while protecting student email privacy (Req 2, 3, 5). |
| `src/app/api/classes/[classId]/members/[userId]/route.ts` | **Modify** | Fail closed (`503`) outside demo mode; enforce `canMutateActiveClassAdmin` (`403` for non-admin, `409` if archived) and validate body via updated `updateMemberRoleSchema` (allowing `"teacher"`). | Allows Admins to assign `Teacher` while blocking self-promotion or non-Admin role edits (Req 1, 3, 4, 5). |
| `src/app/api/classes/[classId]/pending/route.ts` | **Modify** | Import `userRoleSchema` from `@/lib/validation/classes` (`default("student")`); fail closed (`503`) outside demo mode; keep `canAdministerClass` (`403` for `student`, `teacher`, `cr`, `gr`). | Allows Admins to approve a pending account directly as `Student` (default) or `Teacher`/`CR`/`GR`/`Admin` (Req 1, 2, 4, 5). |
| `src/components/ui/Badge.tsx` | **Modify** | Update `RoleBadge` (`L43-59`) to use `formatRoleLabel(role)` and distinct contrast-verified styles for `admin`, `teacher`, `cr`, `gr`, and `student`. | Renders distinct, accessible title badges in light and dark themes (Req 1, UX-1). |
| `src/components/ui/ToastRegion.tsx` | **Modify** | Remove container `aria-atomic="true"` and add per-toast `role={variant === "error" ? "alert" : "status"}`. | Cleaner screen-reader announcements for Undo and Permission Denied alerts (UX-8). |
| `src/components/layout/ClassHeader.tsx` | **Modify** | 1) Drive desktop & mobile demo switchers from `DEMO_PERSONAS` (fixing mobile 5th-persona `"Admin"` bug). 2) Show `<RoleBadge role={role} />` visibly on mobile header (when demo select is hidden) and use `formatRoleLabel(role)` in sidebar footer. 3) Render desktop sidebar `Roster` link for `canViewRoster && !canManageAdmin` so Admins don't see duplicate roster links. | Clear role badges, 5-persona demo support, and streamlined navigation across mobile & desktop (Req 1, 7, UX-1, UX-6). |
| `src/components/deadlines/DeadlineFeed.tsx` | **Modify** | 1) Show `<RoleBadge role={role} />` alongside cohort header on mobile/desktop. 2) Full-width mobile `Add deadline` CTA + `n` keyboard shortcut for Managers. 3) Pass `defaultCourse={course !== "ALL" ? course : undefined}` and `initialMode` (`"full"` vs `"reschedule"`) to `AddDeadlineModal`. 4) Add `"Publish first deadline"` CTA in empty `upcoming` state for Managers only. | Obvious Manager publishing actions, sensible course default, and clean Student feed (UX-1, UX-2, UX-3, UX-4). |
| `src/components/deadlines/DeadlineCard.tsx` | **Modify** | Add `onReschedule?: (deadline: Deadline) => void`; render accessible `44×44px` `Reschedule` and `Edit` controls for Managers on both mobile (compact card action row) and `>= sm` (icon buttons), and zero manager controls for Students. | Fast 1-tap Edit and Reschedule on mobile and desktop without cramping titles or showing Student clutter (UX-3). |
| `src/components/deadlines/AddDeadlineModal.tsx` | **Modify** | Add `defaultCourse?: string` and `initialMode?: "full" | "reschedule"`; add PKT quick date/time preset chips; make optional `Instructions` + `Course portal link` collapsible on Create; add `Write details` / `Preview as student` toggle rendering card + `SafeMarkdown` + author `RoleBadge` + alert summary. | Short form, sensible defaults, live student preview before publishing, and focused quick-reschedule modal (UX-2, UX-3). |
| `src/components/deadlines/DeadlineDetail.tsx` | **Modify** | 1) Replace inline `cohortMember.role === ...` (`L100-104`) with `canManageDeadlines(cohortMember.role, { classStatus: cohort.status, isOffline, deadlineLifecycle: deadline.lifecycle })`. 2) Render `<RoleBadge role={deadline.authorRole} />` and `formatRoleLabel` in cancelled banner (`L157, 260`). 3) Add `Reschedule` button alongside `Edit` and `Cancel deadline` (`3`-button responsive action bar for Managers). 4) Add inline offline read-only notice when `isOffline`. | Central permission check for cross-cohort detail views, proper `Teacher` attribution badge, quick reschedule, and clear offline state (Req 1, 2, UX-1, UX-3, UX-7). |
| `src/components/classes/RosterTable.tsx` | **Modify** | Populate all 3 role `<Select>` menus (`L145, 230, 306`) from `ASSIGNABLE_ROLE_OPTIONS` / `USER_ROLES`; use `formatRoleLabel` in role-change confirmation modal (`L358-368`); update subtitle copy to include Teachers. | Enables filtering and assigning `Teacher` role in `/admin` and `/settings/roster` without hardcoded options (Req 1, 2, 5). |
| `src/components/classes/PendingApprovalsPanel.tsx` | **Modify** | Populate role `<Select>` (`L226-231`) from `ASSIGNABLE_ROLE_OPTIONS` (default `"student"`) and use `formatRoleLabel(role)` in approval toast (`L86`). | Allows Admins to approve pending faculty/TA accounts directly as `Teacher` while keeping `"student"` default (Req 1, 4, 5). |
| `src/components/notifications/NotificationSettings.tsx` | **Modify** | Only render `"Join class"` link in Account card (`L419-424`) when `!activeClass.id || activeClass.status === "archived"`. | Removes dead-end enrollment button for already-enrolled Students (UX-5). |
| `src/app/(dashboard)/settings/roster/page.tsx` | **Modify** | Update permission-denied `StatusMessage` (`L22-23`) to `"Class managers only"` / `"Only Teachers, CRs, GRs, and Class Admins can view the cohort roster and invite code."` (with demo role-switcher hint when `NEXT_PUBLIC_DEMO_MODE === "true"`). | Accurate permission-denied state copy including `Teacher` (UX-7). |
| `src/app/(dashboard)/admin/page.tsx` | **Modify** | In permission-denied `StatusMessage` (`L23-46`), add a secondary `"View class roster"` link to `/settings/roster` when `canViewRoster` is true (`Teacher`, `CR`, `GR`). | Guides non-Admin Managers smoothly to their permitted read-only roster view when visiting `/admin` (UX-7). |
| `src/components/pwa/OfflineDeadlineFeed.tsx` | **Modify** | Update `nowMs` every `30_000` ms via `window.setInterval` (`L22`) matching `useAssignments.ts`. | Prevents stale countdown badges while viewing `/offline` (UX-7). |
| `tests/unit/permissions.test.ts` | **Create** | Exhaustive unit test matrix for every function in `src/lib/permissions.ts` across all 5 roles × `{ active, archived }` × `{ online, offline }` × `{ active, cancelled }`. | Verifies the central permission helper in isolation (Req 2, 3, 5). |
| `tests/unit/auth-and-class-validation.test.ts` | **Modify** | Assert `updateMemberRoleSchema` and `userRoleSchema` accept `"teacher"` and reject unknown roles (`"owner"`, `"dean"`). | Verifies Zod validation for `Teacher` (Req 1). |
| `tests/unit/database-access.test.ts` | **Modify** | Load `0007_add_teacher_role.sql` and `0008_teacher_permissions.sql` into PGlite; seed a `teacher` member; test Teacher deadline insert/edit/cancel, roster read with email masking, Student write rejection, Teacher blocked from `manage_cohort_member` / `approve_cohort_member` / `create_cohort` / `assignments` `DELETE` / `classes` `UPDATE`, and Student visibility of Teacher author metadata via `class_roster`. | Proves PostgreSQL enum migration + RLS/RPC enforcement end-to-end (Req 1, 3, 4, 5, 6). |
| `tests/unit/api-authorization.test.ts` | **Modify** | Parameterize API route tests across all 5 roles (`student`, `teacher`, `cr`, `gr`, `admin`) for `POST /api/assignments`, `PATCH /api/assignments/[id]` (edit & cancel), `DELETE /api/assignments/[id]`, `POST /api/classes`, `PATCH /api/classes/[classId]` (`rotate_invite` active vs archived, `archive`, `restore`), `GET /api/classes/[classId]/members`, `PATCH` & `DELETE /api/classes/[classId]/members/[userId]`, and `GET`/`POST`/`DELETE /api/classes/[classId]/pending`. | Proves Students cannot perform Manager actions directly via API and non-Admin Managers cannot perform Admin actions via API (Req 3, 4, 5). |
| `tests/unit/role-views.test.tsx` | **Modify** | Add `Teacher` view suite (`Add deadline`, student preview toggle, quick `Reschedule`, read-only `/settings/roster` without classmate emails, `/admin` blocked with `/settings/roster` link); verify Student sees zero manager controls, sees Undo toast on completion, and sees no `"Join class"` button on `/settings` when active; verify Admin can assign `"teacher"` in `RosterTable` and `PendingApprovalsPanel`. | End-to-end UI component verification across all 5 roles (Req 1, 3, 5, 7, UX-1–UX-7). |
| `tests/unit/production-session.test.tsx` | **Modify** | Test `403` mutation response triggering `"Permission denied"` toast + automatic `/api/session` refresh updating a demoted Manager down to `student`. | Verifies mid-session role demotion edge case (Section 10). |

---

## 8. Phased Tasks

Complete each phase sequentially. Do **not** proceed to the next phase until the phase's verification commands succeed.

### Phase 0: Environment Pre-Flight & Baseline Check
- [ ] **0.1 Verify dependencies and clean baseline**
  - **Files:** `package.json`, `AGENTS.md`
  - **Steps:**
    1. Confirm `node_modules/` exists; if absent in a fresh checkout, run `npm ci` so project binaries (`eslint`, `tsc`, `vitest`, `next`) and `node_modules/next/dist/docs/` (per `AGENTS.md`) are available.
    2. Run the baseline test, typecheck, lint, and build suite before touching any source file.
  - **Acceptance Criteria:** Existing repository passes `lint`, `typecheck`, `test`, and `build` with zero modifications to tracked files.
  - **Verification Command:** `npm run lint && npm run typecheck && npm run test && npm run build`

### Phase 1: Role Types, Central Permission Helper & Zod Schemas
- [ ] **1.1 Add `"teacher"` to TypeScript role types and create `src/lib/permissions.ts`**
  - **Files:** `src/types/index.ts`, `src/types/database.ts`, `src/lib/permissions.ts`, `src/lib/validation/classes.ts`
  - **Steps:**
    1. Add `"teacher"` to `UserRole` in `src/types/index.ts:1` and to `class_members` `Row`/`Insert`/`Update` in `src/types/database.ts:72,81,87`.
    2. Create `src/lib/permissions.ts` implementing the exact exports specified in Section 4.2.
    3. Update `src/lib/validation/classes.ts` to export `userRoleSchema = z.enum(USER_ROLES)` and use it in `updateMemberRoleSchema`.
    4. Temporarily ensure any exhaustive `Record<UserRole, ...>` maps (such as `RoleBadge` in `src/components/ui/Badge.tsx:44`) include `"teacher"` so `tsc --noEmit` stays green at the end of Phase 1.
  - **Acceptance Criteria:** `src/lib/permissions.ts` has zero `next/*` or React imports; `formatRoleLabel("teacher")` returns `"Teacher"`; `isManagerRole` returns `true` for `teacher`, `cr`, `gr`, `admin` and `false` for `student`; `isAdminRole` returns `true` only for `admin`.
  - **Verification Command:** `npm run lint && npm run typecheck`

- [ ] **1.2 Write unit tests for permissions and role validation**
  - **Files:** `tests/unit/permissions.test.ts`, `tests/unit/auth-and-class-validation.test.ts`
  - **Steps:**
    1. Create `tests/unit/permissions.test.ts` covering every role (`student`, `teacher`, `cr`, `gr`, `admin`), `null`/`undefined` fallback, archived vs. active class status, online vs. offline state, and active vs. cancelled deadline lifecycle.
    2. Extend `tests/unit/auth-and-class-validation.test.ts` to assert `updateMemberRoleSchema` accepts `"teacher"` and rejects invalid role strings.
  - **Acceptance Criteria:** All unit tests in `permissions.test.ts` and `auth-and-class-validation.test.ts` pass.
  - **Verification Command:** `npm run lint && npm run typecheck && npm run test && npm run build`

### Phase 2: Database Migrations & PGlite RLS Verification
- [ ] **2.1 Author additive migrations `0007` and `0008`**
  - **Files:** `supabase/migrations/0007_add_teacher_role.sql`, `supabase/migrations/0008_teacher_permissions.sql`
  - **Steps:**
    1. Confirm `git diff supabase/migrations/0001* supabase/migrations/0002* supabase/migrations/0003* supabase/migrations/0004* supabase/migrations/0005* supabase/migrations/0006*` is completely empty.
    2. Create `supabase/migrations/0007_add_teacher_role.sql` with `ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'teacher';` (no transaction wrapper).
    3. Create `supabase/migrations/0008_teacher_permissions.sql` with the exact transactional SQL in Section 5.2 (`public.is_class_manager`, `class_members_select`, `assignments_publish`, `assignments_edit`, `public.class_roster`).
  - **Acceptance Criteria:** `0001`–`0006` are untouched; `0007` and `0008` apply cleanly in sequence on top of `0001`–`0006`.
  - **Verification Command:** `npx vitest run tests/unit/database-access.test.ts`

- [ ] **2.2 Expand PGlite RLS & RPC integration tests for `teacher` and `student`**
  - **Files:** `tests/unit/database-access.test.ts`
  - **Steps:**
    1. Append `"0007_add_teacher_role.sql"` and `"0008_teacher_permissions.sql"` to the migration loader array in `tests/unit/database-access.test.ts:27`.
    2. Add `teacher: "00000000-0000-0000-0000-000000000006"` to `ids`, insert its `auth.users` row, and insert its `class_members` row (`role = 'teacher'`).
    3. Add tests proving:
       - `teacher` can `INSERT`, `UPDATE` (edit & reschedule), and soft-cancel (`lifecycle = 'cancelled'`) rows in `public.assignments` for an active class, and is blocked when the class is archived.
       - `teacher` can call `public.class_roster(cohort)` and read all active members, with classmates' `email` values masked (`NULL`) and own `email` visible.
       - `student` calling `public.class_roster(cohort)` receives the `teacher` row (without email) so Teacher-authored deadlines resolve author metadata, while still NOT receiving other `student` classmates.
       - `teacher` is rejected (`Admin access required` or 0 rows affected) when attempting `manage_cohort_member`, `approve_cohort_member`, `create_cohort`, `UPDATE public.classes`, or `DELETE FROM public.assignments`.
       - `student` cannot self-promote via `UPDATE public.class_members` or `manage_cohort_member`, and `join_cohort` always assigns `'student'` to new joiners while preserving `'teacher'` on idempotent rejoin.
       - Last-admin protection blocks demoting the sole `'admin'` to `'teacher'`.
  - **Acceptance Criteria:** All PGlite tests pass with real PostgreSQL RLS enforcement.
  - **Verification Command:** `npm run lint && npm run typecheck && npm run test && npm run build`

### Phase 3: Server Authorization & API Route Enforcement
- [ ] **3.1 Unify `src/lib/server/authorization.ts` and harden all API routes**
  - **Files:** `src/lib/server/authorization.ts`, `src/app/api/session/route.ts`, `src/app/api/assignments/route.ts`, `src/app/api/assignments/[id]/route.ts`, `src/app/api/assignments/[id]/completion/route.ts`, `src/app/api/classes/route.ts`, `src/app/api/classes/[classId]/route.ts`, `src/app/api/classes/[classId]/members/route.ts`, `src/app/api/classes/[classId]/members/[userId]/route.ts`, `src/app/api/classes/[classId]/pending/route.ts`
  - **Steps:**
    1. Refactor `src/lib/server/authorization.ts` to delegate role checks to `@/lib/permissions` and add `requireAnyActiveAdminMembership(userId)` + structured error helpers.
    2. Update `src/app/api/classes/[classId]/pending/route.ts` to use `userRoleSchema.default("student")` from `@/lib/validation/classes`.
    3. Update `/api/assignments`, `/api/assignments/[id]`, `/api/assignments/[id]/completion`, `/api/classes`, `/api/classes/[classId]`, `/api/classes/[classId]/members`, `/api/classes/[classId]/members/[userId]`, and `/api/classes/[classId]/pending` per Section 4.4 (including failing closed with `503` when `!isSupabaseConfigured() && process.env.NEXT_PUBLIC_DEMO_MODE !== "true"` and returning `409` when `rotate_invite` is called on an archived class).
    4. Redact `inviteCode: ""` for non-Manager memberships in `GET /api/session` (`src/app/api/session/route.ts:35`).
  - **Acceptance Criteria:** Every protected API endpoint enforces the Section 3 Permission Matrix and returns consistent HTTP status codes and JSON `{ error, code }` bodies.
  - **Verification Command:** `npm run lint && npm run typecheck`

- [ ] **3.2 Expand direct API authorization tests across all 5 roles**
  - **Files:** `tests/unit/api-authorization.test.ts`
  - **Steps:**
    1. Test `student`, `teacher`, `cr`, `gr`, and `admin` against `POST /api/assignments`, `PATCH /api/assignments/[id]` (edit, reschedule, cancel), `DELETE /api/assignments/[id]`, `POST /api/classes`, `PATCH /api/classes/[classId]` (`rotate_invite` active & archived, `archive`, `restore`), `GET /api/classes/[classId]/members` (verifying email stripping for `teacher`/`cr`/`gr`), `PATCH` & `DELETE /api/classes/[classId]/members/[userId]`, and `GET`/`POST`/`DELETE /api/classes/[classId]/pending` (including approving a user with `role: "teacher"`).
  - **Acceptance Criteria:** Direct API requests from `student` to any Manager or Admin endpoint return `403`; direct API requests from `teacher`, `cr`, `gr` to any Admin endpoint return `403`; all allowed calls succeed.
  - **Verification Command:** `npm run lint && npm run typecheck && npm run test && npm run build`

### Phase 4: Context Providers, Hook Unification & Teacher Demo Persona
- [ ] **4.1 Update `useUserRole`, `seedData`, `DemoClassPulseProvider`, and `ProductionClassPulseProvider`**
  - **Files:** `src/hooks/useUserRole.ts`, `src/lib/seedData.ts`, `src/lib/appState.ts`, `src/context/ClassPulseContext.tsx`, `src/context/ProductionClassPulseProvider.tsx`, `tests/unit/production-session.test.tsx`
  - **Steps:**
    1. Rewrite `src/hooks/useUserRole.ts` around `getPermissions` from `@/lib/permissions`.
    2. Add `user-sana` (`Dr. Sana Malik`, `"teacher"`) and `DEMO_PERSONAS` to `src/lib/seedData.ts`; attribute `dl-exam-midterm` to `user-sana` (`authorRole: "teacher"`).
    3. Update `DemoClassPulseProvider` (`src/context/ClassPulseContext.tsx`): merge missing `DEMO_USERS` and missing seeded persona memberships on `localStorage` hydration; enforce central permission checks inside all demo mutators; replace `.toUpperCase()` role labels with `formatRoleLabel`.
    4. Update `ProductionClassPulseProvider` (`src/context/ProductionClassPulseProvider.tsx`): add `ApiRequestError` with `403` `"Permission denied"` toast + automatic `refresh()`; add `actionLabel: "Undo"` + `onAction` to `toggleDeadlineDone`.
    5. Add mid-session `403` demotion recovery test to `tests/unit/production-session.test.tsx`.
  - **Acceptance Criteria:** Switching to Teacher in demo mode works on both fresh and previously saved `localStorage` profiles; demo mutators reject unauthorized calls; production `403` auto-refreshes session role; production completion toast supports Undo.
  - **Verification Command:** `npm run lint && npm run typecheck && npm run test && npm run build`

### Phase 5: UI/UX, Role Badges, Manager Publishing/Reschedule Flows & Accessibility
- [ ] **5.1 Upgrade `RoleBadge`, navigation (`ClassHeader`), roster/admin role selectors, and permission-denied views**
  - **Files:** `src/components/ui/Badge.tsx`, `src/components/ui/ToastRegion.tsx`, `src/components/layout/ClassHeader.tsx`, `src/components/classes/RosterTable.tsx`, `src/components/classes/PendingApprovalsPanel.tsx`, `src/components/notifications/NotificationSettings.tsx`, `src/app/(dashboard)/settings/roster/page.tsx`, `src/app/(dashboard)/admin/page.tsx`, `src/components/pwa/OfflineDeadlineFeed.tsx`
  - **Steps:**
    1. Update `RoleBadge` in `src/components/ui/Badge.tsx` with Section 6.2 token classes and `formatRoleLabel`.
    2. Update `ToastRegion.tsx` (`role="alert"` for `error`, `role="status"` otherwise, remove container `aria-atomic`).
    3. Update `ClassHeader.tsx` to use `DEMO_PERSONAS`, `formatRoleLabel`, visible mobile `RoleBadge`, and non-redundant desktop `Roster` link (`canViewRoster && !canManageAdmin`).
    4. Update `RosterTable.tsx` and `PendingApprovalsPanel.tsx` to render `ASSIGNABLE_ROLE_OPTIONS` and `formatRoleLabel`.
    5. Hide `"Join class"` in `NotificationSettings.tsx` when already enrolled in an active cohort.
    6. Update `RosterPage` and `AdminPage` permission-denied copy and add `/settings/roster` link on `AdminPage` for non-Admin Managers.
    7. Add 30s `nowMs` interval in `OfflineDeadlineFeed.tsx`.
  - **Acceptance Criteria:** All 5 badges render distinctly with `>= 4.5:1` contrast in light/dark mode; Admins can filter/assign/approve `Teacher`; mobile users see their active role; no `"TEACHER"` all-caps strings remain.
  - **Verification Command:** `npm run lint && npm run typecheck`

- [ ] **5.2 Upgrade `DeadlineFeed`, `DeadlineCard`, `AddDeadlineModal` (defaults + preview + reschedule), and `DeadlineDetail`**
  - **Files:** `src/components/deadlines/DeadlineFeed.tsx`, `src/components/deadlines/DeadlineCard.tsx`, `src/components/deadlines/AddDeadlineModal.tsx`, `src/components/deadlines/DeadlineDetail.tsx`
  - **Steps:**
    1. Update `AddDeadlineModal.tsx` to support `defaultCourse`, `initialMode?: "full" | "reschedule"`, PKT date/time preset chips (`44px` min height), collapsible optional fields on Create, and `Write details` / `Preview as student` view (keeping `Publish deadline` / `Save changes` in the modal footer).
    2. Update `DeadlineCard.tsx` to expose `44×44px` Manager `Reschedule` and `Edit` actions across mobile and desktop while rendering zero manager controls for Students.
    3. Update `DeadlineFeed.tsx` with visible `RoleBadge`, full-width mobile `Add deadline` CTA, `n` keyboard shortcut, Manager empty-state `"Publish first deadline"` CTA, `defaultCourse` wiring, and `openReschedule` handler.
    4. Update `DeadlineDetail.tsx` to use `canManageDeadlines` from `@/lib/permissions`, render `<RoleBadge role={deadline.authorRole} />`, add `Reschedule` alongside `Edit` and `Cancel deadline`, and display the inline offline read-only notice when `isOffline`.
  - **Acceptance Criteria:** Managers can preview deadlines as a student before publishing, quick-reschedule in 2 taps on mobile or desktop, and publish directly from an empty feed; Students see a clean spotlight feed with zero manager controls.
  - **Verification Command:** `npm run lint && npm run typecheck`

- [ ] **5.3 Expand UI & accessibility test suites and run full OpenNext verification**
  - **Files:** `tests/unit/role-views.test.tsx`, `tests/unit/ui-polish.test.tsx`
  - **Steps:**
    1. Add `Teacher` role test suite in `tests/unit/role-views.test.tsx` covering feed publishing, `Preview as student` toggle, quick `Reschedule`, read-only `/settings/roster` (emails hidden), `/admin` block with `/settings/roster` link, and `DeadlineDetail` `Teacher` badge + Edit/Reschedule/Cancel buttons.
    2. Add Student negative assertions (no `Add deadline`, no `Publish first deadline` on empty feed, no `Edit`/`Reschedule`/`Cancel`, no `"Join class"` in `/settings` when active, working `"Undo"` button on completion toast) and Admin `"teacher"` role assignment assertions.
    3. Add `RoleBadge` rendering and `ToastRegion` live-role tests in `tests/unit/ui-polish.test.tsx`.
    4. Run full verification (`lint`, `typecheck`, `test`, `build`).
  - **Acceptance Criteria:** 100% of unit, API, PGlite RLS, token-contrast, and React Testing Library tests pass; Next.js production build succeeds cleanly.
  - **Verification Command:** `npm run lint && npm run typecheck && npm run test && npm run build`

---

## 9. Tests

| Layer | Test File | Required Test Cases |
| --- | --- | --- |
| **Unit (Permissions & Validation)** | `tests/unit/permissions.test.ts`, `tests/unit/auth-and-class-validation.test.ts` | • `getAccessLevel` maps `teacher`, `cr`, `gr`, `admin` → `"manager"` and `student` / `null` → `"student"`.<br>• `canManageDeadlines` is `true` for `teacher`, `cr`, `gr`, `admin` in active online classes and `false` for `student`, archived classes, offline mode, or cancelled deadlines.<br>• `canAdministerClass` / `canMutateActiveClassAdmin` / `canPurgeCancelledDeadline` are `true` **only** for `admin` (and `false` for `teacher`, `cr`, `gr`, `student`).<br>• `formatRoleLabel` returns `"Teacher"`, `"CR"`, `"GR"`, `"Admin"`, `"Student"`.<br>• `updateMemberRoleSchema` & `userRoleSchema` accept `"teacher"` and reject `"owner"`. |
| **API Route Authorization** | `tests/unit/api-authorization.test.ts` | • **Students attempting Manager actions directly via API:** `POST /api/assignments` → `403`; `PATCH /api/assignments/[id]` (edit payload) → `403`; `PATCH /api/assignments/[id]` (`{ lifecycle: "cancelled" }`) → `403`; `GET /api/classes/[classId]/members` → `403` (zero DB writes invoked).<br>• **Students & non-Admin Managers (`teacher`, `cr`, `gr`) attempting Admin actions directly via API:** `DELETE /api/assignments/[id]` → `403`; `POST /api/classes` → `403`; `PATCH /api/classes/[classId]` (`rotate_invite`, `archive`, `restore`) → `403`; `PATCH` & `DELETE /api/classes/[classId]/members/[userId]` → `403`; `GET`/`POST`/`DELETE /api/classes/[classId]/pending` → `403`.<br>• **Teacher positive API cases:** `POST /api/assignments` → `201`; `PATCH /api/assignments/[id]` (reschedule & cancel) → `200`; `GET /api/classes/[classId]/members` → `200` with member `email` fields stripped.<br>• **Admin governance cases:** `PATCH /api/classes/[classId]/members/[userId]` with `{ role: "teacher" }` → `200`; `POST /api/classes/[classId]/pending` with `{ userId, role: "teacher" }` → `200` and default omitted `role` → `"student"`; `PATCH /api/classes/[classId]` `rotate_invite` on archived class → `409`. |
| **PostgreSQL RLS & RPCs (PGlite)** | `tests/unit/database-access.test.ts` | • Migrations `0001`–`0008` execute cleanly in order.<br>• `teacher` can `INSERT`, `UPDATE`, and soft-cancel `public.assignments` in active cohort; blocked when cohort is archived.<br>• `teacher` can query `public.class_roster(cohort)` (emails `NULL` except self) and `SELECT` `public.class_members`.<br>• `student` querying `public.class_roster(cohort)` sees `teacher` row (with `email = NULL`) for author attribution, cannot see other `student` rows, and is blocked by RLS from `INSERT`/`UPDATE`/`DELETE` on `public.assignments`.<br>• `teacher` is rejected by `manage_cohort_member`, `approve_cohort_member`, `create_cohort`, `classes_admin_update`, and `assignments_purge`.<br>• New user calling `join_cohort` joins as `'student'`; `teacher` re-calling `join_cohort` on same class retains `'teacher'`; sole `'admin'` cannot be demoted to `'teacher'`. |
| **UI, Demo/Prod Session & A11y** | `tests/unit/role-views.test.tsx`, `tests/unit/production-session.test.tsx`, `tests/unit/ui-polish.test.tsx`, `tests/unit/design-tokens-contrast.test.ts` | • **Student UI:** Featured next deadline renders first; zero `Add deadline`, `Publish first deadline`, `Edit`, `Reschedule`, or `Cancel deadline` buttons in feed or detail; completion toast triggers `PUT /completion` and `"Undo"` reverses it; `/settings/roster` and `/admin` render permission-denied messages.<br>• **Teacher UI:** Sees `Teacher` badge; opens `AddDeadlineModal`, switches to `Preview as student` (verifies `SafeMarkdown` + `Teacher` badge preview), publishes deadline; triggers quick `Reschedule` modal; views read-only `/settings/roster` without classmate emails; blocked from `/admin` with link to `/settings/roster`.<br>• **Admin UI:** Promotes member to `Teacher` in `RosterTable` (confirmation modal says `"Teacher"`, not `"TEACHER"`); approves pending account as `Teacher` in `PendingApprovalsPanel`.<br>• **Mid-session `403`:** `ProductionClassPulseProvider` catches `403`, displays `"Permission denied"` alert toast, re-fetches `/api/session`, and downgrades UI controls immediately. |

---

## 10. Edge Cases

1. **Role Changed or Member Removed Mid-Session:**
   - *Scenario:* A `Teacher` or `CR` has `/dashboard` open while a Class Admin demotes them to `Student` (or removes them) on another device.
   - *Defense:*
     1. Any immediate write (`POST`/`PATCH` `/api/assignments*`) fails at the API (`requireActiveMembership` + `canManageDeadlines`) and PostgreSQL RLS (`public.is_class_manager`) with HTTP `403`.
     2. `ProductionClassPulseProvider` detects `status === 403`, shows a `"Permission denied"` alert toast (`role="alert"`), and immediately invokes `refresh()` (`GET /api/session`), updating `currentRole` to `"student"` (or showing the `"Join a class"` empty state if removed) and closing/hiding Manager controls.
     3. Background `focus` listener and 30-second polling in `ProductionClassPulseProvider.tsx:92-97` also converge idle tabs automatically.
2. **Last Admin Removed or Demoted (Including Demotion to `Teacher`):**
   - *Scenario:* The sole active `Admin` of a class tries to change their own role to `Teacher` (expecting to keep full control) or remove themselves.
   - *Defense:* `public.manage_cohort_member` (`0005_live_access.sql:125-127`) locks the `public.classes` row (`FOR UPDATE`) and checks `target.role = 'admin' AND (remove_member OR next_role IS DISTINCT FROM 'admin') AND count(active admins) <= 1`, raising `'The class must keep at least one admin'` for demotions to `'teacher'`, `'cr'`, `'gr'`, or `'student'` alike. `DemoClassPulseProvider` (`ClassPulseContext.tsx:563-566, 591`) enforces the identical `role !== "admin" && adminCount <= 1` guard.
3. **Multiple Classes with Different Roles (Including Cross-Cohort Deep Links):**
   - *Scenario:* A graduate student is `Teacher` in `BSCS-2A` (active) and `Student` in `MSCS-1A` (active or archived), or opens a push notification deep link `/dashboard/deadlines/[id]` belonging to a cohort other than `activeClass`.
   - *Defense:*
     - `currentRole` derives dynamically per `activeClass.id` (`activeMembers.find(m => m.userId === currentUser.id)?.role ?? "student"`). Switching cohorts immediately updates `RoleBadge`, navigation links, and feed buttons.
     - `DeadlineDetail.tsx:69-77, 100` resolves `cohort` from `deadline.classId` (not `activeClass.id`!) and evaluates `canManageDeadlines(cohortMember.role, { classStatus: cohort.status, isOffline, deadlineLifecycle: deadline.lifecycle })` against the **deadline's own cohort membership**, preventing privilege bleed across cohorts.
     - Server API routes (`PATCH`/`DELETE` `/api/assignments/[id]`) look up `existing.class_id` from the database before calling `requireActiveMembership(existing.class_id, user.id)`.
4. **Archived Class (`classes.status = 'archived'`):**
   - *Defense:* `canManageDeadlines`, `canTrackPersonalCompletion`, and `canMutateActiveClassAdmin` all return `false` when `classStatus === "archived"`. `DeadlineFeed` displays the archived banner and hides `Add deadline`, `Edit`, `Reschedule`, and `CompletionToggle`; `InvitePanel` disables Copy/Rotate; `PATCH /api/classes/[classId]` rejects `rotate_invite` with `409`; `assignments_publish`, `assignments_edit`, `user_task_status_owner_*`, `manage_cohort_member`, and `approve_cohort_member` all enforce `classes.status = 'active'` in SQL. Only historical read access, `.ics` export, link copy, Admin `restore`, and Admin `purge` of already-cancelled records remain active.
5. **Stale Offline Data & Shared Device Safety:**
   - *Defense:*
     - `saveOfflineIdentity` (`src/lib/pwa/offlineSession.ts:10-12`) strips `inviteCode: ""` and forces `role: "student"` on cached offline identity records, so going offline never grants cached Manager/Admin UI privileges.
     - `readOfflineSnapshot` (`src/lib/pwa/offlineStore.ts:87-125`) enforces a strict 24-hour TTL (`SNAPSHOT_TTL_MS`), namespaces keys by `${userId}:${classId}`, sets a live expiry timer while `/offline` is open (`OfflineDeadlineFeed.tsx:35-37`), and clears snapshots on sign-out or user switch (`clearUserOfflineSnapshots`).
     - Adding the 30-second `nowMs` interval in `OfflineDeadlineFeed.tsx` keeps relative countdown badges accurate while reading an unexpired offline snapshot.
6. **Upgrading Browsers with Existing Demo `localStorage` (`classpulse_app_state_v1`):**
   - *Defense:* Hydrating `PersistedState` in `DemoClassPulseProvider` (`src/context/ClassPulseContext.tsx:191-202`) merges any missing entries from `DEMO_USERS` and missing `DEMO_PERSONAS` memberships in `class-bscs-5a` / `class-bscs-4b` so existing local demo users immediately get the `Teacher` (`Dr. Sana Malik`) persona without losing locally created deadlines or completions.

---

## 11. Risks and Open Questions

| # | Risk / Open Question | Impact | Recommended Default (Implement Unless Directed Otherwise) |
| --- | --- | --- | --- |
| **R1** | **Hosted Supabase Migration State (`0005`–`0008`):** `docs/testing-report.md` notes hosted migrations `0005`/`0006` were pending verification on 8 Dec 2026. Deploying app code with `"teacher"` before applying `0007` and `0008` in Supabase will cause `invalid input value for enum user_role: "teacher"` when assigning a Teacher role. | High (Production deploy order) | Keep `"student"` as default for all signups/joins so existing flows work immediately; document in release notes that SQL migrations `0005` → `0006` → `0007` → `0008` must be applied in Supabase **before** assigning `"teacher"` in production. |
| **R2** | **Should Teachers see student email addresses in `/settings/roster`?** University instructors sometimes expect student emails on a class roster, whereas student representatives (`CR`/`GR`) should not see private emails. | Medium (Privacy vs. faculty convenience) | **Keep classmate emails Admin-only (`NULL` for `Teacher`, `CR`, `GR`)** to honor the strict two-level `Manager` / `Student` permission model and Requirement 5. Instructors who need full roster email access can be assigned `Admin` for their class. |
| **R3** | **Should any Manager be allowed to edit/cancel a deadline created by *another* Manager (e.g., a CR editing a Teacher-posted exam)?** Currently `assignments_edit` allows any Manager in the cohort to edit/cancel any active deadline in that cohort. | Medium (Cohort collaboration) | **Allow all Managers (`Teacher`, `CR`, `GR`, `Admin`) to edit/reschedule/cancel any active deadline in their cohort**, matching current `CR`/`GR` collaborative behavior where CRs routinely update faculty exam rooms/times. Attribution (`authorRole`, `cancelledByRole`) remains visible. |
| **R4** | **Should Teachers be exempt from the one-active-class limit in `public.join_cohort`?** A student joins 1 active class per semester (`0005_live_access.sql:89-91`), whereas a professor might teach 2 cohorts simultaneously. Note: `approve_cohort_member` (`0006`) and `create_cohort` (`0005`) do **not** have the single-class restriction—only self-service `join_cohort` does! | Low–Medium (Multi-section faculty) | **Keep `join_cohort` unchanged (enrolls new self-joiners as `student` with single-active-class guard)** so Students cannot abuse invite codes to join multiple cohorts; Admins adding a multi-section instructor via **Pending Approvals** (`approve_cohort_member` with role `Teacher`) can already enroll that instructor into multiple active cohorts cleanly. |
| **R5** | **Table-level `GRANT SELECT ON public.classes TO authenticated` allows direct Supabase REST client queries to read `invite_code`.** `/api/session` will redact `inviteCode` for Students, but direct PostgREST queries with a user JWT can still `SELECT invite_code FROM classes` unless column-level grants are altered. | Low (Enrolled-member-only visibility) | **Redact `inviteCode` in `/api/session` without revoking table-level `SELECT` on `public.classes`**, avoiding breaking `SELECT *` in RPCs (`join_cohort`, `create_cohort`) and existing queries. Rotate invite codes via Admin whenever enrollment closes. |

---

## 12. Instructions for Gemini

Follow every rule below strictly during implementation:

1. **Read before coding:** Read this entire `IMPLEMENTATION_PLAN.md`, `AGENTS.md` (and `node_modules/next/dist/docs/` if touching Next.js App Router/Proxy APIs), and every referenced source file before making your first edit.
2. **Execute one phase at a time, in order:** Complete Phase 0 → Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 sequentially. **Stop immediately and report the exact failure if any phase fails verification.**
3. **Follow existing patterns and scope strictly:** Reuse ClassPulse's existing UI primitives (`Button`, `Modal`, `Input`, `Textarea`, `Select`, `StatusMessage`, `SafeMarkdown`, `Badge`, `ToastRegion`) and CSS tokens (`src/styles/tokens.css`). Do **not** install new dependencies and do **not** refactor unrelated notification, auth, or PWA modules.
4. **Protect security boundaries and migration history:**
   - **Never** edit, rename, or delete existing migrations (`0001_core_schema.sql` through `0006_admin_approval.sql`).
   - Keep `0007_add_teacher_role.sql` separate from `0008_teacher_permissions.sql` so PostgreSQL commits the new `user_role` enum value before policies and functions reference `'teacher'`.
   - Do **not** weaken RLS policies, expose `SUPABASE_SERVICE_ROLE_KEY` or private VAPID/Resend secrets to client bundles, or bypass `requireActiveMembership`.
5. **Mandatory verification after every phase:** After completing each phase, run all four commands and confirm zero errors:
   ```bash
   npm run lint
   npm run typecheck
   npm run test
   npm run build
   ```
6. **No guessing on mismatches:** If you encounter any file, schema, or test behavior that differs from what is documented in this plan, **stop and report the exact discrepancy** instead of guessing or working around it silently.
