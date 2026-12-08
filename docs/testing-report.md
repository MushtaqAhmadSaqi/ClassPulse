# ClassPulse testing report — 8 December 2026

## Sharing decision

The current live deployment is **not ready for real class use**. It can be described as an interface demo only. The fixes in this checkout have not been deployed, and migration `0005_live_access.sql` has not been applied to the hosted Supabase project.

## Student view

Live browser checks covered opening the feed, opening instructions and due-time details, private completion, settings, sign-out, and rejection by the admin page. A new visitor was incorrectly signed in as the seeded student without authenticating.

Local browser checks covered search, the completed tab, marking done, and undo. The production session tests verify that localStorage cannot grant a role, a server 401 signs the user out, roles are scoped to the selected class, and cached offline identities cannot authenticate an online user. The mobile login viewport was checked at 390 × 844 with no horizontal overflow.

## CR and GR login and controls

The deployed login accepted an intentionally incorrect password for each existing seeded CR and GR identity. CR publishing controls and the read-only roster appeared; the roster hid private email addresses. This was preview identity switching, not a valid authenticated Supabase login.

Local browser checks covered CR publishing, rejection of a `javascript:` portal URL, and the GR preview seeing the CR's published deadline in the same demo state. PostgreSQL tests verify that both roles can publish/edit in their own active class, cannot administer memberships or purge deadlines, cannot write to archived classes, and cannot view classmates' email addresses.

## Admin login and controls

The deployed login also accepted an incorrect password for the existing seeded admin identity and exposed administrative controls. The patched local production login rejected the same invalid password and remained on the sign-in page. Anonymous `/dashboard` and `/admin` requests redirected to login with their destination preserved.

The local demo walkthrough covered publishing, editing, soft cancellation with a surviving historical detail page, and archive/restore. Database tests cover atomic class creation with its admin membership, role changes, removal, last-admin protection, and cancellation-only purging. Permanent deletion was tested only in the isolated PostgreSQL engine.

## Bugs addressed in this checkout

| Finding | Change |
| --- | --- |
| Passwords ignored and Google button selected a seed persona | Production forms use Supabase password/OAuth authentication and show provider failures. |
| Signup, recovery and verification displayed simulated success | Forms invoke real provider operations; reset requires a valid auth session. |
| Each browser had its own class data | Production uses an authenticated session endpoint and the existing database APIs, with periodic refresh. |
| Preview state could impersonate users in production | Seed state is available only with explicit demo mode; production ignores old preview storage. |
| Role from another cohort could carry over | Role derives from the selected cohort membership. |
| Recursive membership RLS and missing grants | Migration adds a guarded membership helper, explicit policies and required table grants. |
| New users lacked a profile | Migration adds a profile trigger and backfills existing identities. |
| Invite lookup blocked by member-only RLS; rejoining could downgrade admin | Atomic enrollment RPC validates the code and preserves an existing role. |
| Removed users could rejoin; multiple active enrollments were possible | Enrollment RPC rejects both cases. |
| Membership changes were non-atomic and could remove/demote the final admin | Locked admin-management RPC preserves at least one active admin. |
| Archived/cancelled records and completion needed stronger restrictions | Database and API checks enforce write restrictions; archived roster controls are disabled. |
| CR/GR database permissions could delete assignments | Separate admin-only cancellation purge policy replaces the broad write policy. |
| Every edit advanced reminder revision | Only a due-time change advances the scheduling revision. |
| Publish/reschedule/cancel did not queue real jobs | Database triggers queue events and withdraw superseded pending jobs. |
| Push reported delivery without sending | Real Web Push transport and failure reporting replace the stub; test endpoint checks transport results. |
| Dispatcher could process the same job or a stale revision | Claim results and current class/revision are checked before delivery. |
| Worker endpoints accepted requests when their secret was unset | Missing or incorrect secrets now fail closed. |
| Auth callbacks could appear successful with missing credentials | Missing codes/tokens redirect to an error destination. |
| API/save failures could appear successful | Publishing/enrollment/admin dialogs await results and show failures. |
| ESLint scanned generated Cloudflare bundles | Generated output is excluded. |
| Dependency audit found high/critical issues | Patched validation/test dependencies and Terser override; npm install audit reports zero vulnerabilities. |

## Verification

- 78 automated tests passed across 12 files, including React authentication/session tests, API authorization tests, and 18 isolated PostgreSQL integration tests.
- ESLint and TypeScript checks passed.
- Next.js production build passed.
- The complete OpenNext Cloudflare build passed and generated `.open-next/worker.js`. OpenNext warns that Windows and Node.js middleware support are experimental; the generated worker still needs a hosted runtime check.
- The real provider rejected an invalid password in the patched local browser app.
- The original four `tests/e2e` files and Playwright config were empty. They are not counted as browser automation coverage; browser walkthroughs were performed directly.

## Remaining hosted verification

A read-only service-role check of the configured Supabase project returned HTTP 403 for reads of `classes`, `class_members`, and `assignments`, citing missing SELECT grants. Migration 0005 includes those grants, but requires the project's SQL/migration access to apply.

After applying the migration and deploying the fixed build, repeat successful login and data-sharing tests with existing student, CR, GR and admin accounts. No valid passwords for those real accounts were supplied, so successful hosted authentication and cross-device persistence were not verified here.

Real push/email delivery, scheduler configuration, daily digests, iOS installation, and physical-device offline behavior are not certified by this report. The scheduler migration contains an example rather than an enabled schedule. No real notifications or emails were sent during these tests.

No real accounts were created, no live records were published/removed, and no new build was deployed. Temporary records existed only in the local demo and in-memory test database.
