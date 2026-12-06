# ClassPulse UI Upgrade Report

> **Audit scope & mode:** Read-only UI, design-system, and flow audit of the ClassPulse Next.js App Router repository against [ClassPulse-Project-Blueprint.md](file:///d:/PastPaperPrep/ClassPluse/ClassPulse-Project-Blueprint.md). No application files were edited.
>
> **Evidence labels used throughout:**
> - **verified in running UI** — observed directly in a live browser render (none in this read-only pass; live capture deferred to implementation verification).
> - **visible in supplied design** — observed directly in an image/mockup export (the Stitch export zip `stitch_classpulse_student_deadlines_hub (1).zip` is deleted in the working tree, so no mockups remain).
> - **inferred from source** — derived directly from reading repository files and line numbers.
> - **computed** — calculated directly from inspected hex/rgba token values using the sRGB WCAG 2.x relative-luminance formula.
> - **unverified** — flows, viewports, or files not rendered or not read in full during this pass.

---

## 1. Executive Decision

### Chosen Direction: Concept A (Minimalist Solid Content + Selective Liquid Glass Chrome & Acrylic Transients) with Concept B as Automatic Fallback

Adopt **Concept A**: keep all deadline cards, forms, detail views, and roster/admin tables on high-contrast solid white (`#FFFFFF`) surfaces over the cool-neutral canvas (`#F7F8FC`), and apply **one restrained Liquid Glass treatment** exclusively to the fixed mobile bottom navigation bar and sticky mobile header (`12px` backdrop blur + `88%` white tint + `1px` specular top highlight), paired with a **higher-opacity Acrylic material** (`94%` canvas tint + `16px` blur) for the transient **Filters sheet** and **Recent alerts popover** chrome.

**Automatic fallback (Concept B):** Concept B uses the exact same markup, typography, and layout geometry with opaque solid surfaces (`#FFFFFF` + `1px` `#DCE2EC` border). It activates automatically via CSS `@supports not (backdrop-filter: blur(1px))` and `@media (prefers-reduced-transparency: reduce)`, and serves as the zero-risk manual fallback if any low-end Android device exhibits scroll jank.

### Three Highest-Priority Improvements

1. **P0 — Modal & popover keyboard/focus accessibility + control-border contrast:** [Modal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Modal.tsx#L28-L35) handles `Escape` but lacks initial focus placement, a Tab focus trap, and focus return on close; the notification popover in [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L340-L426) lacks `Escape` dismissal, dialog/region semantics, and a non-color unread count for screen readers. Simultaneously, `#DCE2EC` input/select borders on `#FFFFFF` compute to **1.3:1** contrast, failing WCAG 1.4.11 (3:1 required for UI boundaries).
2. **P1 — Unbury the mobile first screen:** [DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx#L91-L216) currently stacks the page header, progress summary strip, notification banner, segmented tabs, search input, 3 filter dropdowns, and a category pill row *above* the first deadline card. Promoting a compact **Next deadline** spotlight at the top, collapsing secondary filters into a single **Filters** sheet trigger, removing the duplicate category dropdown, and relocating the progress strip to the **Completed** tab (and desktop summary) brings the primary between-classes scan target above the fold on 360–390px viewports.
3. **P1 — Deadline card scan hierarchy, 44×44px touch targets & safe-area geometry:** [DeadlineCard.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineCard.tsx#L37-L73) places the exact due date/time last at `13px` muted/regular weight. Moving exact due time directly below the title at `14px` medium `tabular-nums`, enforcing `44×44px` minimum hit targets across tabs, pills, clear buttons, and utility actions, and adding `viewportFit: "cover"` plus `env(safe-area-inset-bottom)` padding eliminates clipped controls and obscured focus states.

---

## 2. Current-State Audit

### Evidence & Measurements (Inspected Repository Baseline)

#### Stack, Tooling & Git State *(inferred from source)*
- **Framework & runtime:** Next.js `^16.0.0` (App Router), React `^19.1.0`, TypeScript `^5.8.3`, Tailwind CSS `^4.1.4` via `@tailwindcss/postcss` and `@theme` in [globals.css](file:///d:/PastPaperPrep/ClassPluse/src/styles/globals.css#L1-L57), `lucide-react` `^0.487.0`, `zod` `^3.24.2`, `@supabase/ssr` `^0.6.1`, `@supabase/supabase-js` `^2.49.4` ([package.json](file:///d:/PastPaperPrep/ClassPluse/package.json)). No Radix UI or shadcn/ui packages are installed.
- **Typography:** `Inter` (`--font-inter`) and `JetBrains_Mono` (`--font-jetbrains-mono`) loaded via `next/font/google` in [layout.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/layout.tsx#L7-L17).
- **Tests:** Vitest `^3.1.1` (`npm test`) covers unit tests in `tests/unit/*`. Playwright specs exist in `tests/e2e/*`, but `@playwright/test` is **not** listed in [package.json](file:///d:/PastPaperPrep/ClassPluse/package.json).
- **Version control:** 3 commits (`c9f4117`, `54160a0`, `1169623`). Only local working-tree change is deletion of `stitch_classpulse_student_deadlines_hub (1).zip`; no local user CSS/component revisions remain outside the committed app source.

#### Routes & Files Reviewed *(inferred from source)*
- **App routes present:**
  - Auth: `(auth)/login`, `(auth)/signup`, `(auth)/forgot-password`, `(auth)/reset-password`, `(auth)/verify-email`
  - Dashboard & detail: `(dashboard)/dashboard`, `(dashboard)/dashboard/deadlines/[id]` (standalone), `(dashboard)/dashboard/@modal/(.)deadlines/[id]` (intercepted route modal), `(dashboard)/join`, `(dashboard)/settings`, `(dashboard)/settings/roster`, `(dashboard)/admin`
  - Offline & API: `/offline`, `/api/assignments/*`, `/api/classes/*`, `/api/push/*`, `/api/cron/reminders`, `/api/notification-preferences`, `/api/notifications/dispatch`
- **Files read in detail:** [ClassPulse-Project-Blueprint.md](file:///d:/PastPaperPrep/ClassPluse/ClassPulse-Project-Blueprint.md#L1-L120), [package.json](file:///d:/PastPaperPrep/ClassPluse/package.json), [tokens.css](file:///d:/PastPaperPrep/ClassPluse/src/styles/tokens.css), [globals.css](file:///d:/PastPaperPrep/ClassPluse/src/styles/globals.css), [layout.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/layout.tsx), [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx), [DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx), [DeadlineCard.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineCard.tsx), [FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx), [CompletionToggle.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/CompletionToggle.tsx), [CountdownBadge.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/CountdownBadge.tsx), [DeadlineDetail.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineDetail.tsx), [AddDeadlineModal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/AddDeadlineModal.tsx), [CancelDeadlineDialog.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/CancelDeadlineDialog.tsx), [Modal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Modal.tsx), [Input.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Input.tsx), [Button.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Button.tsx), [Badge.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Badge.tsx), [NotificationBanner.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/notifications/NotificationBanner.tsx), [loading.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/(dashboard)/dashboard/loading.tsx), [error.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/(dashboard)/error.tsx), [offline/page.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/offline/page.tsx), plus targeted reads of [ClassPulseContext.tsx](file:///d:/PastPaperPrep/ClassPluse/src/context/ClassPulseContext.tsx), [dates.ts](file:///d:/PastPaperPrep/ClassPluse/src/lib/dates.ts), [dashboard/deadlines/[id]/page.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/(dashboard)/dashboard/deadlines/%5Bid%5D/page.tsx), and [@modal/(.)deadlines/[id]/page.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/(dashboard)/dashboard/@modal/(.)deadlines/%5Bid%5D/page.tsx).

#### Existing Design Tokens *(inferred from source)*
[tokens.css](file:///d:/PastPaperPrep/ClassPluse/src/styles/tokens.css#L1-L65) already implements the requested baseline color system verbatim:
- Canvas `#F7F8FC`, Surface `#FFFFFF`, Container `#F1F3F9`, Ink `#172033`, Muted `#526078`, Outline `#DCE2EC`, Strong Outline `#CBD5E1`, Primary Indigo `#4338CA` (`hover #372ABF`, container `#EEF2FF`, on-primary-container `#1E1B4B`).
- Urgency bands (`critical` rose, `soon` amber, `upcoming` blue, `later` slate) and status tokens (`done` emerald, `cancelled` red, `warning-banner` amber).
- Radii (`8/12/16/20/9999px`) and motion (`100ms` state, `220ms` enter, `150ms` exit).
- Typography utilities (`headline-lg` `24/32` 700 down to `label-sm` `11/14` 600) and `@media (prefers-reduced-motion: reduce)` are defined in [globals.css](file:///d:/PastPaperPrep/ClassPluse/src/styles/globals.css#L77-L203).

#### Contrast Measurements *(computed, sRGB WCAG 2.x relative-luminance formula)*
| Pair | Foreground / Background | Computed Ratio | WCAG 2.2 AA Status |
| --- | --- | --- | --- |
| Primary ink on white | `#172033` / `#FFFFFF` | ~16.1:1 | Pass (AAA) |
| Muted text on white | `#526078` / `#FFFFFF` | ~6.2:1 | Pass (AA) |
| Muted text on canvas | `#526078` / `#F7F8FC` | ~5.9:1 | Pass (AA) |
| Primary on white / primary-container | `#4338CA` / `#EEF2FF` | ~6.5:1 | Pass (AA) |
| White on primary | `#FFFFFF` / `#4338CA` | ~7.9:1 | Pass (AAA) |
| Critical urgency badge | `#BE123C` / `#FFF1F2` | ~5.6:1 | Pass (AA) |
| Soon urgency badge | `#92400E` / `#FFFBEB` | ~6.9:1 | Pass (AA) |
| Upcoming urgency badge | `#1D4ED8` / `#EFF6FF` | ~5.9:1 | Pass (AA) |
| Later urgency badge | `#475569` / `#F1F5F9` | ~6.9:1 | Pass (AA) |
| Done status badge | `#047857` / `#ECFDF5` | ~5.2:1 | Pass (AA) |
| Cancelled status badge | `#B91C1C` / `#FEF2F2` | ~5.9:1 | Pass (AA) |
| **Input/select border on white (current)** | `#DCE2EC` / `#FFFFFF` | **~1.3:1** | **Fail (1.4.11 requires 3:1)** |
| **Proposed control border on white** | `#7C889E` / `#FFFFFF` | **~3.6:1** | **Pass (1.4.11)** |
| Ink on Concept A glass over worst backdrop (primary FAB `#4338CA` or critical badge `#BE123C` beneath `rgba(255,255,255,0.88)`) | `#172033` / blended tint | **≥12.0:1** | Pass (AAA, because ≥88% white tint bounds background luminance) |

### What to Preserve
- All semantic color, urgency, and status tokens in [tokens.css](file:///d:/PastPaperPrep/ClassPluse/src/styles/tokens.css#L1-L47), keeping neutral grey [CategoryBadge](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Badge.tsx#L5-L11) visually distinct from urgency badges.
- Dual-route detail architecture: intercepted modal [@modal/(.)deadlines/[id]/page.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/(dashboard)/dashboard/@modal/(.)deadlines/%5Bid%5D/page.tsx) and standalone [dashboard/deadlines/[id]/page.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/(dashboard)/dashboard/deadlines/%5Bid%5D/page.tsx) resolving the same authorized record from both card clicks and notification links.
- Empty-state distinction between filtered zero-results and truly empty tabs ([DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx#L218-L263)).
- Archived cohort read-only banner and `readOnly` card gating, collapsible cancelled deadlines archive, and separate [CancelDeadlineDialog.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/CancelDeadlineDialog.tsx) confirmation flow.
- Accessible [CompletionToggle.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/CompletionToggle.tsx#L43-L61) (`aria-pressed`, descriptive `aria-label`), `.ics` calendar export + copy-link utilities ([DeadlineDetail.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineDetail.tsx#L83-L107)), offline banner with `lastSyncedAt` ([ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L221-L239)), `/` keyboard search shortcut ([FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx#L42-L56)), and `@media (prefers-reduced-motion: reduce)` rules.

### Priority-Ranked Issues

| ID | Priority | Label | Current Issue | Evidence (Path & Lines) | User / System Impact |
| --- | --- | --- | --- | --- | --- |
| **AUD-01** | **P0** | Inferred from source | UI runs on `seedData` + `localStorage` and exposes an unconditional "Preview role" switcher in desktop sidebar and mobile header (even alongside `/api/*` routes). | [ClassPulseContext.tsx](file:///d:/PastPaperPrep/ClassPluse/src/context/ClassPulseContext.tsx#L24-L67), [ClassPulseContext.tsx](file:///d:/PastPaperPrep/ClassPluse/src/context/ClassPulseContext.tsx#L174-L203), [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L162-L191), [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L271-L293) | Misleading in production (students see CR/Admin role switcher) and steals `~84px` from the mobile top bar. |
| **AUD-02** | **P0** | Inferred from source | `Modal` handles `Escape` only; no initial focus placement, Tab focus trap, or focus restoration on close. Notification popover lacks `Escape`, focus move, dialog/region label, and text unread count (uses red dot only). | [Modal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Modal.tsx#L28-L35), [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L313-L315), [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L332-L426) | Keyboard and screen-reader users fall behind modal backdrops; screen-reader users miss unread alert count. |
| **AUD-03** | **P0** | Computed | Form control borders (`#DCE2EC`) against `#FFFFFF` measure ~1.3:1, failing WCAG 2.2 SC 1.4.11 (3:1 non-text contrast). | [tokens.css](file:///d:/PastPaperPrep/ClassPluse/src/styles/tokens.css#L10), [Input.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Input.tsx#L57), [FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx#L119-L170), [AddDeadlineModal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/AddDeadlineModal.tsx#L196-L215) | Inputs and selects lack distinguishable boundaries in bright daylight or low-contrast screens. |
| **AUD-04** | **P1** | Inferred from source | First screen on mobile is buried under title, progress strip, notification banner, tabs, search, 3 selects, and category pills before any deadline card renders. | [DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx#L91-L216), [FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx#L70-L217) | Slows the core "between classes" scan; likely pushes the first card below the fold on 390×844 *(viewport render unverified)*. |
| **AUD-05** | **P1** | Inferred from source | Duplicate category filter: both a `<select>` ("All types") and horizontal pill buttons render simultaneously. | [FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx#L150-L164), [FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx#L179-L207) | Visual clutter and redundant vertical height on mobile. |
| **AUD-06** | **P1** | Inferred from source | Multiple interactive controls fall below the `44×44px` mobile tap-target standard: status tabs (`40px`), pills (`~24px`), clear search (`~24px`), sign-out (`40px`), persona buttons (`32px`), popover text links, cancelled toggle, `.ics`/copy buttons (`38px`). | [FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx#L85), [FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx#L126), [FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx#L183-L198), [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L180), [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L211), [DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx#L311), [DeadlineDetail.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineDetail.tsx#L213-L221) | Mis-taps on phones while walking between classes. |
| **AUD-07** | **P1** | Inferred from source | Bottom navigation (`fixed bottom-0`) and FAB (`bottom-20`) ignore `env(safe-area-inset-bottom)`, viewport lacks `viewportFit: "cover"`, `Modal` uses `90vh` instead of `90dvh`, and `main` lacks `scroll-padding-bottom`. | [layout.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/layout.tsx#L42-L46), [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L433-L485), [DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx#L339), [Modal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Modal.tsx#L73) | Home-indicator overlap on iOS PWAs and focused cards obscured behind sticky bars (WCAG 2.4.11). |
| **AUD-08** | **P1** | Inferred from source | `AddDeadlineModal` submit row scrolls out of view instead of staying sticky when virtual keyboard opens; `dateStr` passes `error={errors.dueAt ? " " : undefined}` (non-semantic space); no `loading`/disabled state on submit. | [AddDeadlineModal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/AddDeadlineModal.tsx#L255), [AddDeadlineModal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/AddDeadlineModal.tsx#L329-L336) | Representatives editing on a phone must dismiss the keyboard to find "Publish deadline"; error association on date input is broken. |
| **AUD-09** | **P1** | Inferred from source | `DeadlineCard` renders exact due time last at `13px` muted/regular weight; group headings (`Today`, `Tomorrow`) omit explicit calendar dates. | [DeadlineCard.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineCard.tsx#L37-L73), [DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx#L268) | Slows rapid extraction of due time when scanning multiple courses. |
| **AUD-10** | **P2** | Inferred from source | Mobile class `<select>` hard-caps width at `max-w-[205px]` (truncating longer cohort names), and desktop notification bell occupies a separate vertical bar above the feed header. | [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L259), [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L321-L337) | Unnecessary vertical waste on desktop and avoidable truncation on mobile once the persona switcher moves out. |
| **AUD-11** | **P1** | Unverified | Live rendering at `360px`/`390px`/`768px`/`1440px`, `200%` zoom reflow, iOS Home Screen install sheet (`IosInstallPrompt.tsx`), push permission flows (`NotificationSettings.tsx`), `/offline` snapshots, `/admin` & `RosterTable.tsx` mobile layout, and `(auth)` / `/join` screens (`AuthForm.tsx`, `InviteCodeForm.tsx`). | [RosterTable.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/classes/RosterTable.tsx), [admin/page.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/(dashboard)/admin/page.tsx), [NotificationSettings.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/notifications/NotificationSettings.tsx), [AuthForm.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/auth/AuthForm.tsx) | Requires visual + interactive verification during implementation Phase 1 and Phase 2. |

---

## 3. Reference Findings & Style Comparison

> **Reference verification note:** External browsing was not executed in this read-only audit session. Each linked source below is cited for its documented design/engineering principle *(link not re-verified this session)* without inventing uninspected screenshot details.

### Applicable Patterns by Category

#### Visual Concepts *(principles — links not re-verified this session)*
- **[Dribbble · Education Mobile App UI (Ronas IT)](https://dribbble.com/shots/26072621-Education-Mobile-App-UI):** Principle: academic schedule cards pair the subject name and exact due/class time as the primary visual anchor before secondary metadata. → *Tie to ClassPulse:* Move `formatDueDatePKT` directly beneath the title in [DeadlineCard.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineCard.tsx) at `14px` weight `500` `tabular-nums`.
- **[Dribbble · Task Management App (Urvi Chaudhari)](https://dribbble.com/shots/26838228-Task-Management-App):** Principle: placing horizontal progress widgets and stats cards above the task list consumes primary mobile fold height and delays task recognition. → *Tie to ClassPulse:* Demote the progress bar in [DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx#L143-L195) out of the **Upcoming** top fold into the **Completed** tab summary (and optional wide desktop summary).
- **[Dribbble · LiquidGlass UI (Hitesh Tapaniya)](https://dribbble.com/shots/27571556-LiquidGlass-UI-Futuristic-Glassmorphism-Mobile-App-Design):** Principle: crisp `1px` top specular edge highlights paired with subtle translucent tint create perceived separation between floating navigation chrome and scrolling content. → *Tie to ClassPulse:* Apply solely to the mobile bottom navigation bar and sticky mobile header via static CSS.

#### Working Product Patterns *(principles — links not re-verified this session)*
- **[Todoist · Upcoming view](https://www.todoist.com/help/todoist/get-started/plan-your-week-with-the-upcoming-view-OKOg1mR8):** Principle: chronological task feeds stay immediately readable when day headers combine relative labels with explicit dates (`Today · Tue, 10 Mar`) and distinguish overdue/today work from later work. → *Tie to ClassPulse:* Enhance `groupedUpcoming` headers in [DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx#L266-L270).
- **[Linear · Interface redesign](https://linear.app/changelog/2024-03-20-new-linear-ui):** Principle: subdue persistent navigation chrome on quiet neutral surfaces so high-signal list rows hold visual priority without heavy card borders or extra top bars. → *Tie to ClassPulse:* Merge the orphaned desktop bell bar ([ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L321-L337)) into the main page header and keep the `240px` sidebar calm.

#### Technical Standards *(principles — links not re-verified this session)*
- **[Apple HIG · Materials](https://developer.apple.com/design/human-interface-guidelines/materials):** Principle: reserve translucent materials for navigation bars, tab bars, and transient overlays; never place primary reading/form content on translucent glass.
- **[Microsoft Fluent · Materials in Windows](https://learn.microsoft.com/en-us/windows/apps/design/signature-experiences/materials):** Principle: use higher-opacity Acrylic (`~94%` tint) on short-lived popovers and flyouts (Filters sheet chrome, Recent alerts header) while keeping scrollable bodies solid.
- **[W3C · WCAG 2.2](https://www.w3.org/TR/WCAG22/):** SC 1.4.3 Contrast (4.5:1 text), SC 1.4.11 Non-text Contrast (3:1 control borders), SC 2.4.7 Focus Visible, **SC 2.4.11 Focus Not Obscured (Minimum)** (sticky bottom nav and FAB must not cover focused cards), SC 2.5.8 Target Size, SC 1.4.10 Reflow at 200%/320px.
- **[MDN · backdrop-filter](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter)** & **[MDN · prefers-reduced-transparency](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-transparency):** Solid-first CSS enhanced with `@supports (backdrop-filter: blur(1px))` and overridden back to opaque `#FFFFFF` when `prefers-reduced-transparency: reduce` is active.
- **[shadcn/ui · Drawer](https://ui.shadcn.com/docs/components/base/drawer):** Evaluated and **skipped** — [Modal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Modal.tsx) already implements `variant="sheet" | "modal" | "responsive"`. Fixing focus trapping and `dvh` sizing in-place avoids adding `vaul` or Radix dependencies.

### Material & Layout Scoring Matrix (1 = Poor, 5 = Excellent)

| Approach | Legibility | Task Hierarchy | Accessibility | Mobile Render Cost | Codebase Fit | Outcome & Scope |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| **Glassmorphism** | 3 | 3 | 3 | 3 | 4 | **Limit** — small popover chrome only (`>=88%` white tint); never on cards. |
| **Liquid Glass** | 4 | 4 | 3 | 3 | 4 | **Use** — mobile bottom nav & sticky mobile header only, static CSS + solid fallback. |
| **Acrylic** | 4 | 4 | 4 | 4 | 4 | **Use** — transient Filters sheet header & notification popover shell (`94%` tint); solid `#FFFFFF` body. |
| **Neumorphism** | 2 | 2 | 1 | 4 | 2 | **Skip** — low-contrast extruded shadows destroy input/button boundaries. |
| **Claymorphism** | 3 | 2 | 3 | 3 | 2 | **Skip** — unnecessary weight in a daily utility feed (optional Phase 2 empty-state art only). |
| **Neubrutalism** | 4 | 3 | 4 | 5 | 2 | **Skip** — heavy `2–3px` black borders clash with calm academic feel; borrow crisp focus rings only. |
| **Flat Design / Minimalism** | 5 | 4 | 5 | 5 | 5 | **Use** — benchmark for all cards, detail views, forms, and automatic fallback. |
| **Bento Grid UI** | 4 | 3 | 4 | 5 | 3 | **Limit** — wide desktop (`>=1280px`) only: 2 compact summary tiles (*Next deadline*, *Due <=24h*), never displacing chronological feed order. |

### Concept Comparison on Shared Sample Content

*Sample scenario (fictional cohort): `BSCS-5A · Spring 2026`, next item `"Quiz 3 – Data Structures"` (`CS-301`, `Quiz`, `Due in 3h`, `Wed, 10 Mar at 3:30 PM PKT`), user checking on a 390px phone between lectures.*

- **Concept A (Recommended — Minimalist Solid Content + Liquid Glass Nav + Acrylic Transients):** Mobile top bar and bottom tab bar sit on frosted `rgba(255,255,255,0.88)` (`12px` blur + `1px` specular top edge). Below the compact header sits a solid `#FFFFFF` **Next deadline** spotlight card (`"Quiz 3 – Data Structures"` · `Wed, 10 Mar at 3:30 PM PKT` · `Due in 3h`), followed directly by `Upcoming / Past / Completed` tabs, a `Filters` sheet trigger, and the chronological feed. Filters and Recent alerts open with an acrylic header (`rgba(247,248,252,0.94)` + `16px` blur) and solid `#FFFFFF` body.
- **Concept B (Fallback — Pure Solid Flat Minimalism + Optional Desktop Bento):** Identical layout, typography, and spacing, but mobile top bar, bottom nav, and filter/alert overlays use opaque `#FFFFFF` with `1px` `#DCE2EC` dividers. On `>=1280px` desktop, an optional 2-tile bento header displays *Next deadline* and *Due <= 24h* above the chronological list.

| Dimension | Concept A (Chosen) | Concept B (Automatic & Manual Fallback) |
| --- | --- | --- |
| **First-screen scan speed** | High — Next deadline + first feed group sit above the fold on 390px. | Identical on mobile; slightly faster glance at <=24h count on `>=1280px` desktop. |
| **Contrast on worst backdrop** | `>=12.0:1` (`#172033` over `>=88%` white tint, even over `#4338CA` FAB or `#BE123C` badge). | `16.1:1` (`#172033` on `#FFFFFF`). |
| **Navigation clarity** | Subtle depth separates fixed nav from scrolling cards without adding heavy borders. | Crisp `1px` hairline separation; zero backdrop bleed. |
| **Touch comfort** | `44×44px` minimum targets + safe-area bottom padding. | Identical. |
| **Rendering risk** | Low — constrained to 2 small fixed elements (`blur(12px)`); auto-disabled if unsupported. | Zero GPU compositing overhead. |
| **Implementation effort** | Low — ~15 lines of progressive `@supports` CSS over existing tokens. | Lowest — default solid CSS. |

---

## 4. Design System Specification

### Proposals (Tokens, Material Rules & Fallbacks)

#### Color & Contrast Tokens
Preserve all existing tokens in [tokens.css](file:///d:/PastPaperPrep/ClassPluse/src/styles/tokens.css#L1-L47) and add the following semantic tokens:
- `--cp-outline-control: #7C889E;` *(computed ~3.6:1 on `#FFFFFF`; use on all `<input>`, `<select>`, `<textarea>`, checkbox, and `CompletionToggle` borders instead of `#DCE2EC`)*
- `--cp-glass-bg: rgba(255, 255, 255, 0.88);`
- `--cp-glass-border: #DCE2EC;`
- `--cp-glass-highlight: inset 0 1px 0 rgba(255, 255, 255, 0.7);`
- `--cp-glass-shadow: 0 -1px 0 rgba(23, 32, 51, 0.06), 0 -8px 24px rgba(23, 32, 51, 0.06);`
- `--cp-acrylic-bg: rgba(247, 248, 252, 0.94);`
- Keep **assessment categories** (`Quiz`, `Assignment`, `Lab`, `Project`, `Exam`) neutral (`#F1F3F9` fill / `#526078` text) and **urgency bands** (`Critical <=2h`, `Soon <24h`, `Upcoming <48h`, `Later >=48h`) strictly separated.

#### Material Placement & Solid-First Fallback CSS
| Surface | Material | Base / Tint | Blur & Border | Rule |
| --- | --- | --- | --- | --- |
| Mobile bottom nav & sticky mobile header | **Liquid Glass** (`.cp-glass`) | Fallback `#FFFFFF`; enhanced `rgba(255,255,255,0.88)` | `blur(12px) saturate(140%)`; `#DCE2EC` edge + `1px` top highlight | Never use on cards or forms. |
| Filters sheet header & Recent alerts popover chrome | **Acrylic** (`.cp-acrylic`) | Fallback `#F7F8FC`; enhanced `rgba(247,248,252,0.94)` | `blur(16px)`; `#DCE2EC` border | Scrollable list/form body stays solid `#FFFFFF`. |
| Deadline cards, Detail view, Forms, Roster/Admin rows, Alerts | **Solid Minimalist** | `#FFFFFF` / `#F7F8FC` | `1px solid #DCE2EC` (controls `#7C889E`) | Required for guaranteed readability. |

```css
.cp-glass {
  background-color: var(--cp-surface);
  border-color: var(--cp-glass-border);
}

@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
  .cp-glass {
    background-color: var(--cp-glass-bg);
    -webkit-backdrop-filter: blur(12px) saturate(140%);
    backdrop-filter: blur(12px) saturate(140%);
    box-shadow: var(--cp-glass-highlight), var(--cp-glass-shadow);
  }
  .cp-acrylic {
    background-color: var(--cp-acrylic-bg);
    -webkit-backdrop-filter: blur(16px);
    backdrop-filter: blur(16px);
  }
}

@media (prefers-reduced-transparency: reduce) {
  .cp-glass,
  .cp-acrylic {
    background-color: var(--cp-surface) !important;
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
    box-shadow: none !important;
  }
}
```

#### Typography Scale (`Inter` + `tabular-nums`, `JetBrains Mono` for invite codes)
| Role | Mobile (<768px) | Desktop (>=768px) | Weight | Wrapping / Truncation |
| --- | --- | --- | --- | --- |
| Page title (`h1`) | `22px / 28px` | `24px / 32px` | `700` | Wrap cleanly |
| Next-deadline spotlight title | `18px / 24px` | `18px / 24px` | `600` | `line-clamp-2` on card; full in detail |
| Card title (`h3`) | `16px / 22px` | `16px / 22px` | `600` | `line-clamp-2` (`break-words`) |
| Exact due date/time line | `14px / 20px` | `14px / 20px` | `500` | `tabular-nums`; **never truncate** |
| Meta / Course / Instructions | `13px / 18px` | `14px / 20px` | `400` | Course `truncate`; instructions wrap |
| Badges / Tab & Pill labels | `12px / 16px` | `12px / 16px` | `500` | `whitespace-nowrap` |

#### Spacing, Shape & Motion (`4/8px` grid)
- **Scale:** `4, 8, 12, 16, 24, 32px`.
- **Gutters & padding:** `16px` horizontal gutter (`360–767px`), `24px` (`768px+`); card padding `14px` mobile / `16px` desktop; card stack gap `8–10px`; sheet/modal padding `20px`.
- **Corner radii:** Controls/inputs/buttons `8px` (`--cp-radius-sm`), cards `12px` (`--cp-radius-md`), sheets/modals `20px` top/all (`--cp-radius-xl`), pills `9999px`.
- **Tap targets:** Minimum `44×44px` on all interactive buttons, tabs, pills, clear buttons, and nav items.
- **Motion tokens:** Update [tokens.css](file:///d:/PastPaperPrep/ClassPluse/src/styles/tokens.css#L57-L59) to `--cp-duration-state: 120ms;`, `--cp-duration-enter: 200ms;`, `--cp-duration-exit: 150ms;` using `opacity` and `transform` only. Under `@media (prefers-reduced-motion: reduce)`, disable transforms and cap opacity fades at `<=100ms`.

#### Responsive Breakpoints & Safe Areas
- **`360px / 390px` mobile:** Single-column feed; sticky `.cp-glass` top header (un-sticks under `@media (max-height: 480px)` for landscape/200% zoom) + fixed bottom nav with `padding-bottom: calc(8px + env(safe-area-inset-bottom))`; FAB at `bottom: calc(72px + env(safe-area-inset-bottom))`; `main` sets `scroll-padding-bottom: calc(96px + env(safe-area-inset-bottom))` so keyboard-focused cards are never hidden under the bottom bar.
- **`768px` tablet:** `24px` gutters, `max-w-3xl` centered feed, modal switches from bottom sheet to centered dialog (`max-h-[90dvh]`), inline `Edit` button visible on cards.
- **`1440px` desktop:** `240px` left sidebar + `max-w-3xl` main column; desktop bell merged into page header row; optional Phase-2 2-tile bento summary (`>=1280px`).
- **200% zoom:** Avoid fixed pixel heights on cards, headers, or banners; use `min-h-[44px]` and `flex-wrap` so text scales to 200% without clipping or horizontal overflow.

#### Accessibility Checklist (WCAG 2.2 AA)
- Visible `2px` `#4338CA` focus ring (`focus-visible:ring-2`) on all controls; `scroll-padding-bottom` ensures focus is never obscured (SC 2.4.11).
- Focus trap + `Escape` + initial focus + focus restoration inside `Modal` and notification popover.
- Control borders `#7C889E` (`~3.6:1` on `#FFFFFF`).
- Urgency, completion, cancelled state, and unread alert count always communicated in text/`aria-label` in addition to color.

---

## 5. Screen-by-Screen Changes

| Screen / State | Current Issue *(Evidence)* | Proposed Change | File / Component | Priority | Acceptance Check |
| --- | --- | --- | --- | --- | --- |
| **App Shell & Nav** | Persona switcher visible to all users ([ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L162-L191), [L271-L293](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L271-L293)); bell dot is color-only ([L313-L315](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L313-L315)); popover lacks `Escape`/focus; no safe-area padding; desktop bell in separate bar ([L321-L337](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx#L321-L337)). | Gate persona switcher behind `NEXT_PUBLIC_DEMO_MODE === "true"`; apply `.cp-glass` + `env(safe-area-inset-bottom)` to mobile header/nav; add unread count to bell `aria-label`; add `Escape` + focus management + `.cp-acrylic` header to popover; merge desktop bell into header. | [ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx), [layout.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/layout.tsx) | **P0** | Bell `aria-label` reads `"Notifications (n unread)"`; `Escape` closes popover and returns focus; mobile nav clears home indicator; persona switcher hidden when demo flag is off. |
| **Dashboard Feed** | Progress strip, banner, search, 3 selects, and pills push first card down ([DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx#L91-L216)); FAB ignores safe-area ([L339](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx#L339)); group headers lack dates ([L268](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx#L268)). | Render **Next deadline** spotlight at top of Upcoming; move progress strip into Completed tab; add calendar date to `Today`/`Tomorrow` headers; raise cancelled toggle to `44px`; offset FAB with `env(safe-area-inset-bottom)`. | [DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx) | **P1** | At `390×844`, top edge of the first deadline card/spotlight is `< 420px` from viewport top; empty vs filtered-empty states remain distinct. |
| **Filters & Search** | Duplicate type `<select>` + pills; tabs (`40px`), pills (`24px`), and clear search (`24px`) are `< 44px` ([FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx#L85-L216)). | Keep `Upcoming/Past/Completed` tabs (`min-h-[44px]`), compact search + one `Filters` button opening an `.cp-acrylic` bottom sheet for Course + Sort on mobile (inline on desktop), and `44px` scrollable type pills; remove type `<select>`. | [FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx) | **P1** | Only one type filter mechanism exists; all tabs, pills, search, clear button, and filter triggers measure `>=44px` height. |
| **Deadline Card** | Exact due time appears last at `13px` ([DeadlineCard.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineCard.tsx#L67-L73)); long titles can expand indefinitely. | Order card: `Course · CategoryBadge` + `CountdownBadge` → `Title` (`16px` `line-clamp-2`) → **Exact due time** (`14px` `font-medium tabular-nums`, never truncated) → independent `CompletionToggle` (`44×44px`). | [DeadlineCard.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineCard.tsx) | **P1** | Due date/time sits directly below title at `>=14px` `tabular-nums`; tapping `CompletionToggle` does not navigate to detail. |
| **Deadline Detail (Modal & Standalone)** | `Modal` lacks focus trap/restoration and uses `90vh` ([Modal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Modal.tsx#L28-L73)); utility buttons `.ics`/copy are `38px` ([DeadlineDetail.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineDetail.tsx#L213-L221)). | Add initial focus, Tab trap, focus return, and `max-h-[90dvh]` to `Modal`; place exact due time + countdown above instructions; raise `.ics`/copy buttons to `min-h-[44px]`. Preserve intercepted + standalone parity. | [Modal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Modal.tsx), [DeadlineDetail.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineDetail.tsx) | **P0** | Card click and notification link open identical authorized record; `Tab` stays inside modal and returns to trigger on close. |
| **CR/GR Publish & Edit** | Submit footer not sticky under mobile keyboard ([AddDeadlineModal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/AddDeadlineModal.tsx#L329-L336)); date input passes `error=" "` ([L255](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/AddDeadlineModal.tsx#L255)); no submit pending lock. | Add sticky solid footer slot in `Modal` so Publish/Save stays visible above virtual keyboard; tie both date & time inputs via `aria-describedby` to `errors.dueAt`; add `isSubmitting` guard; keep `Notify class now` on create and date-change warning on edit. | [AddDeadlineModal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/AddDeadlineModal.tsx), [Modal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Modal.tsx) | **P1** | Submit button remains clickable with mobile keyboard open; invalid date/time announces error via `role="alert"` and blocks duplicate submit. |
| **Cancel Confirmation** | Relies on `Modal` without focus trap ([CancelDeadlineDialog.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/CancelDeadlineDialog.tsx)). | Inherits `Modal` focus trap and sets initial focus on `"Keep deadline"` (safe default) while keeping cancellation separate from editing. | [CancelDeadlineDialog.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/CancelDeadlineDialog.tsx) | **P1** | Opening Cancel focuses safe action first; confirming marks deadline cancelled and keeps old links accessible. |
| **Join & Sign-in** *(Unverified — follow-up)* | [AuthForm.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/auth/AuthForm.tsx), [InviteCodeForm.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/auth/InviteCodeForm.tsx) not audited in UI. | Inherit `--cp-outline-control` (`#7C889E`) border contrast fix via [Input.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Input.tsx); verify return-to-deadline redirect and invite error states in Phase 2. | [Input.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Input.tsx), [AuthForm.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/auth/AuthForm.tsx), [InviteCodeForm.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/auth/InviteCodeForm.tsx) | **P2** | All auth/join inputs show `>=3:1` border contrast; expired/invalid invite shows inline recovery action. |
| **Settings & Install** *(Unverified — follow-up)* | [NotificationSettings.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/notifications/NotificationSettings.tsx), [IosInstallPrompt.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/notifications/IosInstallPrompt.tsx) not rendered; dismiss button in [NotificationBanner.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/notifications/NotificationBanner.tsx#L54-L98) is `36px`. | Raise banner dismiss buttons to `44×44px`; verify permission states (`enabled`, `not-enabled`, `blocked`, `unsupported`), test push control, email fallback, and 7-day iOS guide in Phase 2. | [NotificationBanner.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/notifications/NotificationBanner.tsx), [NotificationSettings.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/notifications/NotificationSettings.tsx) | **P2** | Dismiss button `>=44×44px`; blocked permission displays browser-reset guidance + digest fallback. |
| **Admin & Roster** *(Unverified — follow-up)* | [RosterTable.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/classes/RosterTable.tsx) and [admin/page.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/(dashboard)/admin/page.tsx) not audited visually at 360px. | Phase 2: convert wide table rows into stacked mobile cards `<768px`, ensure `44px` role/remove controls, and require confirmation for role changes/removal/archive. | [RosterTable.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/classes/RosterTable.tsx), [admin/page.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/(dashboard)/admin/page.tsx) | **P2** | Zero horizontal scroll on `360px` roster view; disruptive actions prompt confirmation. |
| **Cross-cutting States** | Skeleton, error, `/offline`, archived, cancelled, unavailable ([DeadlineDetail.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineDetail.tsx#L62-L76)) exist but need visual check. | Preserve neutral "Deadline unavailable" screen; verify `/offline` snapshot + no-snapshot state, archived `readOnly` gating across all actions, and `loading.tsx` skeleton alignment. | [loading.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/(dashboard)/dashboard/loading.tsx), [error.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/(dashboard)/error.tsx), [OfflineDeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/pwa/OfflineDeadlineFeed.tsx) | **P1** | Archived class hides Edit/Cancel/Done/Add; offline banner displays last-synced timestamp. |

---

## 6. Implementation Plan

### Phase 1 Budget & Scope
- **Budget:** One focused reviewable PR (~9 files, CSS + UI components only, **zero** new npm dependencies, no backend/Supabase wiring).
- **Dependency decision:** Do **not** install Radix Dialog or shadcn/ui (`vaul`) Drawer; extend existing [Modal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Modal.tsx) and reuse `Button`, `Input`, `Badge`, `StatusMessage`, `CompletionToggle`, `lucide-react`, and existing `cp-animate-*` keyframes.

### Ordered File-Level Steps
1. **[tokens.css](file:///d:/PastPaperPrep/ClassPluse/src/styles/tokens.css) & [globals.css](file:///d:/PastPaperPrep/ClassPluse/src/styles/globals.css):** Add `--cp-outline-control: #7C889E`, `--cp-glass-*`, and `--cp-acrylic-*` tokens; update motion durations to `120ms / 200ms / 150ms`; add `.cp-glass` / `.cp-acrylic` with `@supports` and `@media (prefers-reduced-transparency: reduce)`; add `scroll-padding-bottom` and `@media (max-height: 480px)` sticky header relax rule.
2. **[Input.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Input.tsx) & [layout.tsx](file:///d:/PastPaperPrep/ClassPluse/src/app/layout.tsx):** Apply `border-[var(--cp-outline-control)]` to form controls; add `viewportFit: "cover"` to `viewport` export.
3. **[Modal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/ui/Modal.tsx):** Add initial focus, Tab/Shift+Tab focus trap, focus restoration on close, `max-h-[90dvh]`, and an optional `footer` prop for sticky form actions.
4. **[ClassHeader.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/layout/ClassHeader.tsx):** Apply `.cp-glass` and `env(safe-area-inset-bottom)` to mobile header/bottom nav; gate persona switcher with `process.env.NEXT_PUBLIC_DEMO_MODE === "true"`; add unread count to bell `aria-label`; add `Escape` + focus return + `.cp-acrylic` header to popover; merge desktop bell into main layout header; enforce `>=44px` targets.
5. **[FilterTabs.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/FilterTabs.tsx):** Raise tabs, pills, and clear button to `min-h-[44px]`; drop duplicate category `<select>`; move Course + Sort into an `.cp-acrylic` mobile Filters sheet (inline on `sm+`).
6. **[DeadlineFeed.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineFeed.tsx) & [DeadlineCard.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineCard.tsx):** Add compact **Next deadline** spotlight at top of Upcoming; relocate progress strip to Completed tab; add calendar date to `Today`/`Tomorrow` group headers; offset FAB with `env(safe-area-inset-bottom)`; reorder card so exact `14px` `tabular-nums` due time sits directly under `line-clamp-2` title.
7. **[AddDeadlineModal.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/AddDeadlineModal.tsx) & [DeadlineDetail.tsx](file:///d:/PastPaperPrep/ClassPluse/src/components/deadlines/DeadlineDetail.tsx):** Move Publish/Save actions into sticky `Modal` `footer`; fix `dueAt` `aria-describedby` without space placeholder; add submit pending lock; elevate `.ics`/copy buttons in detail view to `min-h-[44px]`.

### Verification & Test Plan
- Run `npm run typecheck`, `npm run lint`, and `npm test` after edits.
- Capture and inspect screenshots in Chrome DevTools at `390×844` (mobile), `768×1024` (tablet), and `1440×900` (desktop) covering Dashboard, Deadline Detail (modal + `/dashboard/deadlines/[id]`), Publish form with virtual keyboard/viewport shrunk, and Settings.
- Run a keyboard-only Tab/Escape pass on modals and the alerts popover; toggle `prefers-reduced-transparency: reduce` and `prefers-reduced-motion: reduce` in DevTools Rendering panel; test `200%` browser zoom.
- *(Note: existing `tests/e2e/*.spec.ts` files require installing `@playwright/test` before execution — listed under open decisions.)*

---

## 7. Decisions Needed From You

1. **Persona switcher fate (P0):** Should we gate the sidebar/header "Preview role" switcher behind `NEXT_PUBLIC_DEMO_MODE === "true"` *(recommended)* or remove it completely?
2. **Material direction confirmation:** Confirm **Concept A** (Liquid Glass mobile nav/header + Acrylic transients + solid content) with **Concept B** as automatic fallback, or prefer pure **Concept B** everywhere.
3. **Implementation sequencing:** Proceed with this UI visual pass on the current client state first, or wire `ClassPulseContext` to `/api/*` + Supabase first?
4. **Playwright E2E setup:** Should `@playwright/test` be added as a devDependency to run `tests/e2e/*.spec.ts` in Phase 2?
5. **Timezone display policy:** Confirm keeping `PKT` fixed as currently coded ([dates.ts](file:///d:/PastPaperPrep/ClassPluse/src/lib/dates.ts#L69-L72)) or formatting in the student's local browser timezone with explicit zone label.

---

## GEMINI IMPLEMENTATION BRIEF

Implement **Phase 1** of the ClassPulse UI upgrade as a focused, single-sitting visual and accessibility pass on the existing Next.js 16 App Router + React 19 + TypeScript + Tailwind CSS v4 codebase. Do **not** add new npm packages (no Radix/shadcn) and do **not** wire backend Supabase calls in this pass.

**Selected Visual Direction:**
Adopt **Concept A**: solid minimalist content surfaces (`#FFFFFF` cards, forms, and detail bodies on `#F7F8FC` canvas) paired with **one restrained Liquid Glass layer** (`.cp-glass`: `rgba(255,255,255,0.88)`, `backdrop-filter: blur(12px) saturate(140%)`, `1px` top highlight, `#DCE2EC` border) on the sticky mobile header and fixed mobile bottom navigation bar, plus **Acrylic** (`.cp-acrylic`: `rgba(247,248,252,0.94)`, `backdrop-filter: blur(16px)`) on the transient Filters sheet header and Recent alerts popover chrome. **Concept B** (100% opaque `#FFFFFF` surfaces) must activate automatically via `@supports not (backdrop-filter: blur(1px))` and `@media (prefers-reduced-transparency: reduce)`.

**Exact Tokens to Add/Update (`src/styles/tokens.css` & `src/styles/globals.css`):**
- Preserve existing palette (`#F7F8FC`, `#FFFFFF`, `#172033`, `#526078`, `#DCE2EC`, `#4338CA`), urgency bands, status pills, and category neutral badges.
- Add `--cp-outline-control: #7C889E` (`~3.6:1` on `#FFFFFF`) for all inputs, selects, textareas, checkboxes, and `CompletionToggle` borders.
- Add `--cp-glass-bg: rgba(255, 255, 255, 0.88)`, `--cp-glass-highlight: inset 0 1px 0 rgba(255, 255, 255, 0.7)`, `--cp-glass-shadow: 0 -1px 0 rgba(23, 32, 51, 0.06), 0 -8px 24px rgba(23, 32, 51, 0.06)`, and `--cp-acrylic-bg: rgba(247, 248, 252, 0.94)`.
- Set motion tokens to `120ms` state, `200ms` enter, `150ms` exit; ensure `prefers-reduced-motion: reduce` removes transforms.
- Add `scroll-padding-bottom: calc(96px + env(safe-area-inset-bottom))` and un-stick the mobile header at `@media (max-height: 480px)`.

**Files to Touch in Order:**
1. `src/styles/tokens.css` and `src/styles/globals.css`: tokens, `.cp-glass`, `.cp-acrylic`, reduced-transparency/motion fallbacks, `scroll-padding-bottom`.
2. `src/app/layout.tsx`: add `viewportFit: "cover"` to `viewport`.
3. `src/components/ui/Input.tsx`: switch control border from `border-outline` to `border-[var(--cp-outline-control)]`.
4. `src/components/ui/Modal.tsx`: add initial focus, Tab/Shift+Tab focus trap, focus restoration on close, `max-h-[90dvh]`, and an optional sticky `footer` slot.
5. `src/components/layout/ClassHeader.tsx`: apply `.cp-glass` + `env(safe-area-inset-bottom)` to mobile header and bottom nav; gate the "Preview role" switcher behind `process.env.NEXT_PUBLIC_DEMO_MODE === "true"`; include unread count in the notification bell `aria-label`; add `Escape` handling, focus return, and `.cp-acrylic` header to the notification popover; enforce `>=44px` tap targets; merge desktop bell into header area.
6. `src/components/deadlines/FilterTabs.tsx`: enforce `min-h-[44px]` on tabs, pills, and clear button; remove the duplicate category `<select>`; keep scrollable category pills and move Course + Sort controls into an `.cp-acrylic` mobile Filters sheet (keep inline on `sm+`).
7. `src/components/deadlines/DeadlineFeed.tsx`: add a compact **Next deadline** spotlight at the top of Upcoming; move the progress strip into the `Completed` tab; add explicit calendar dates to `Today`/`Tomorrow` group headers; offset mobile FAB with `calc(72px + env(safe-area-inset-bottom))`.
8. `src/components/deadlines/DeadlineCard.tsx`: reorder to `Course · CategoryBadge` + `CountdownBadge` → `Title` (`16px` `line-clamp-2`) → exact due date/time (`14px` `font-medium tabular-nums`, never truncated); keep `CompletionToggle` independent.
9. `src/components/deadlines/AddDeadlineModal.tsx` and `src/components/deadlines/DeadlineDetail.tsx`: render form submit buttons in `Modal`'s sticky `footer`; connect both date and time inputs to `errors.dueAt` via `aria-describedby` without `" "` string hacks; add submit pending lock; raise `.ics` and Copy link buttons to `min-h-[44px]`.

**Behavior to Preserve:**
- Empty class vs filtered-empty messaging, archived `readOnly` banner and card locking, collapsible cancelled archive, separate `CancelDeadlineDialog`, intercepted `@modal/(.)deadlines/[id]` + standalone `/dashboard/deadlines/[id]` parity, offline banner with `lastSyncedAt`, `/` search shortcut, and `CompletionToggle` `aria-pressed` semantics.

**Acceptance Checks:**
- At `390×844`, the top edge of the first deadline card/spotlight is `< 420px` from the viewport top.
- Every interactive control (tabs, pills, clear buttons, nav links, utility buttons) measures `>=44×44px` on mobile.
- All input/select/checkbox borders achieve `>=3:1` contrast (`#7C889E` on `#FFFFFF`).
- `Tab` cycles inside open `Modal`s and restores focus to the trigger on close; `Escape` closes the notification popover.
- Mobile bottom nav and FAB clear safe-area insets and never obscure a focused card; `prefers-reduced-transparency: reduce` renders opaque `#FFFFFF` nav chrome.
- `npm run typecheck`, `npm run lint`, and `npm test` pass cleanly.

**Deferred to Phase 2:**
- Wiring `ClassPulseContext` to `/api/*` and Supabase, optional `>=1280px` desktop bento summary tiles, `<768px` stacked `RosterTable` & `/admin` redesign, `/login` and `/join` visual polish, optional empty-state illustration, and installing `@playwright/test`.
