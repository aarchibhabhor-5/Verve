# Verve — Frontend Product Requirements Document (FRONTEND_PRD.md)

Version 2.0 (Synchronized with Live Implementation) · December 2026  
Codebase Root: `frontend/` (`Next.js 14.2.18` App Router, React 18, TypeScript 5, Tailwind CSS 3.4.1)  
Companion Master & Backend Docs: [`Verve.md`](./Verve.md) · [`BACKEND_PRD.md`](./BACKEND_PRD.md)

---

## 1. Document Purpose & Audit Baseline

This Frontend PRD documents the **actual implemented and verified Next.js frontend** in `frontend/` and defines the exact UI state, user flows, client validation rules, data models, and backend integration contracts required for production wiring.

- **Verified Routes Inspected Live (`http://localhost:3000`)**:
  - Public & Auth: `/`, `/login`, `/brand/login`, `/creator/login`, `/invite/[token]`
  - Brand Portal: `/brand/opening`, `/brand/dashboard` (`/brand`), `/brand/campaigns`, `/brand/campaigns/new`, `/brand/campaigns/[campaignId]`, `/brand/collaborations/[collabId]/review`, `/brand/wallet`, `/brand/settings/team`
  - Creator Portal: `/creator/dashboard` (`/creator`), `/creator/marketplace`, `/creator/campaigns/[campaignId]`, `/creator/collaborations`, `/creator/collaborations/[collabId]`, `/creator/earnings`, `/creator/profile`
- **Notice on Legacy / Transitional Files**:
  - `frontend/src/app/creator/notifications/creator_notifications.tsx` exists on disk as a deprecated standalone feed component; notifications are now rendered exclusively via the in-page frosted notification dropdown inside `frontend/src/app/creator/layout.tsx` (`CREATOR_PORTAL_PAGES` has no standalone notifications route).

---

## 2. Frontend Tech Stack & Architecture

### 2.1 Packages & Capabilities (`frontend/package.json`)
- **Framework**: `next@14.2.18` (App Router, catch-all workspace routers `brand/[[...slug]]/page.tsx` and `creator/[[...slug]]/page.tsx`)
- **UI & Styling**: `tailwindcss@^3.4.1`, `clsx`, `tailwind-merge`, `lucide-react@^1.77.0`
- **Motion & Interaction**: `lenis@^1.3.28` (inertial landing scroll), `gsap@^3.15.1` (3D circular carousel & animations), `@use-gesture/react@^10.3.1` (interactive dome/gallery dragging)
- **Client PDF Engine**: `frontend/src/lib/tdsPdfGenerator.ts` (builds downloadable A4 PDF 1.4 Sec 194J receipts via pure `TextEncoder` + `Blob` without external runtime PDF dependencies)
- **Fonts (`frontend/src/app/layout.tsx`)**: `Bebas_Neue`, `DM_Sans`, `Space_Mono`, `Instrument_Serif`, `Newsreader`, `Plus_Jakarta_Sans`, `Syne`, `Space_Grotesk`, `JetBrains_Mono`, `Bricolage_Grotesque`

### 2.2 Folder & Registry Organization
- **Landing & Unified Auth**: `frontend/src/app/page.tsx`, `frontend/src/app/login/page.tsx`, `frontend/src/app/invite/[token]/page.tsx`
- **Brand Workspace (`frontend/src/app/brand/`)**:
  - Central route registry: `brand_pages.ts` (`BRAND_PORTAL_PAGES`, `BRAND_PAGE_REGISTRY`, `resolveBrandRoute`, `getBrandHeaderMeta`)
  - Shell & Catch-all Router: `layout.tsx`, `[[...slug]]/page.tsx`
  - Page Modules inside respective folders: `login/brand_login.tsx`, `opening/brand_opening.tsx`, `dashboard/brand_dashboard.tsx`, `campaigns/brand_campaign.tsx`, `campaigns/new/brand_campaign_new.tsx`, `campaigns/[campaignId]/brand_campaign_detail.tsx`, `collaborations/[collabId]/review/brand_collab_review.tsx`, `wallet/brand_wallet.tsx`, `settings/team/brand_team_settings.tsx`
- **Creator Workspace (`frontend/src/app/creator/`)**:
  - Central route registry: `creator_pages.ts` (`CREATOR_PORTAL_PAGES`, `resolveCreatorRoute`, `getCreatorHeaderMeta`)
  - Shell & Catch-all Router: `layout.tsx` (wrapped in `CreatorNotificationsProvider`), `[[...slug]]/page.tsx`
  - Page Modules inside respective folders: `login/creator_login.tsx`, `dashboard/creator_dashboard.tsx`, `marketplace/creator_marketplace.tsx`, `campaigns/creator_campaign_detail.tsx`, `collaborations/creator_collaboration_studio.tsx`, `earnings/creator_earnings.tsx`, `profile/creator_profile.tsx`
- **Reusable Components (`frontend/src/components/`)**:
  - `Auth/BrandLoginForm.tsx`, `Auth/CreatorLoginForm.tsx`, `Auth/FloatingStickersBackground.tsx`
  - `CircularCarousel/CircularCarousel.tsx`
  - `Creator/CreatorSectionHeading.tsx`
  - `DomeGallery/BrandOpeningOverlay.tsx`, `DomeGallery/RandomBoxesGallery.tsx`, `DomeGallery/DomeGallery.tsx`, `DomeGallery/FlatBoxesGallery.tsx`
  - `TextPressure/TextPressure.tsx`
  - `Wallet/DepositButtonArtwork.tsx`, `Wallet/LedgerBridgeArtwork.tsx`
- **Client Data, Session & Helpers (`frontend/src/lib/`)**:
  - `brandMockData.ts` (campaigns, applicants, collaborations, timeseries, wallet/transactions/invoices, team members, `CAMPAIGN_CATEGORY_IMAGES`, `localStorage` key `verve_custom_campaigns_v1`)
  - `brandSession.ts` (`verve_brand_pending_intro` flag controlling one-time post-login `/brand/opening` playback)
  - `creatorMockData.ts` (active deals, payouts, notifications, 10 `MARKETPLACE_CAMPAIGNS`, studio drafts, audit logs, creator profile, `localStorage` key `verve_creator_applied_campaigns_v1`)
  - `creatorNotificationsContext.tsx` (global Creator notification store for unread badge, mark-read, mark-all-read, live updates)
  - `tdsPdfGenerator.ts` (`buildTdsReceiptPdfBytes`, `downloadTdsReceiptPdf`)

---

## 3. Dual Visual Design System (`frontend/src/app/globals.css`)

Both portals share the **Verve Brand Color Palette** while giving Brands an Editorial Brutalist ledger aesthetic and Creators a tactile Toy Claymorphism studio aesthetic:

| Token Role | Hex | Usage |
| :--- | :--- | :--- |
| Deep Burgundy / Wine | `#881A20`, `#5E1015` | Hero backdrop, primary Brand CTAs, Creator headings/accents & coral clay cards |
| Forest Green | `#173020`, `#244A32` | Showcase section, escrow-secured containers, verified & mint clay CTAs |
| Warm Amber Mustard | `#EAA023`, `#F7BE54` | Marquee type, active highlights, timeline markers, sunny clay CTAs |
| Cream & Parchment | `#FAF6EE`, `#FFFDF9`, `#EFE8DA` | Page canvas, cards, recessed wells, subtle paper surfaces |
| Espresso Ink & Muted Ink | `#1C1715`, `#453E3B`, `#766E6A` | Typography, Brand 2px ink borders & hard shadows |

- **Public, Auth & Brand Workspace (`Retro Editorial Brutalist`)**: Crisp `2px` `#1C1715` borders, hard offset shadows (`shadow-retro*`), tactile press animations (`.retro-btn`), `washi-bg.jpg` sidebar texture, `crumpled-paper.jpg` invoice ledger card texture, paired with `Instrument Serif`, `Bebas Neue`, `Newsreader`, and `Space Mono`.
- **Creator Portal & Creator Login (`Verve Toy Claymorphism`)**: Soft layered ambient canvas (`.creator-clay-bg`), puffy inflated `.clay-card`, `.clay-card-sm`, `.clay-card-mint`, `.clay-card-coral`, `.clay-card-sunny`, `.clay-card-blush`, recessed `.clay-well` & `.clay-input`, `.clay-btn*`, `.clay-pill`, and `.clay-progress-track/fill-*`, paired with `Bricolage Grotesque`, `Syne`, `Space Grotesk`, and `JetBrains Mono`.

---

## 4. Public & Authentication Pages (5 Routes)

### 4.1 `/` Landing Page (`src/app/page.tsx`)
1. **Animated Opening Preloader Curtain**: Burgundy curtain `#881A20` counting `000%` → `100%`, cycling 6 retro die-cut assets (`peace_emoji.png`, smiley SVG, `sticker_mug.png`, `sticker_laptop.png`, `sticker_pen.png`, sparkle SVG), lifting upward once loaded.
2. **Hero Sticky Track (`150vh` scroll travel, Lenis smooth scrolling)**:
   - Sticky top navigation (`VERVE ©2026`, `How It Works`, `Escrow Engine`, `Video Studio`, plus `Let's Talk` button).
   - **Role Selection Popover (`Let's Talk`)**: Prompts `"Are you a Brand or Creator?"` with `"I'm a Brand"` (`/brand/login`) and `"I'm a Creator"` (`/creator/login`).
   - Animated horizontal `VERVE ESCROW` marquee behind center cutout `/creator.png` + interactive pointermove sticker trail container.
   - Bottom hero bar with dual CTAs (`I'm a Brand` → `/brand/login`, `I'm a Creator` → `/creator/login`) and scroll cue `#forest-showcase`.
3. **Section 02 — Forest Showcase (`#forest-showcase`, `150vh`)**: Displays 3 live escrow campaign snapshot cards (`CMP-2026-001` Glow Hydration Serum, `CMP-2026-002` Tranca Heavyweight Hoodie, `CMP-2026-003` HyperVolt Energy Crunch).
4. **Section 03 — Interactive Escrow & Verification Simulator (`#escrow-demo`)**:
   - Budget slider (`₹20,000`–`₹3,00,000`), Creator Slots slider (`1`–`10`), Compensation model toggle (`Fixed Base Fee` vs `Base + CPC Bonus`).
   - Live ledger calculation cards: Locked Escrow, Per Creator Fee, 10% Sec 194J TDS deduction, Net Payout Each.
   - Interactive BullMQ 3-Day Watchdog Timeline (`Simulate 3-Day Happy Path` vs `Simulate Post Deletion` breach scenario + `Reset Verification Simulation`).
5. **Dark Footer**: LinkedIn & GitHub external links and copyright notice.

### 4.2 `/login` Unified Sign In (`src/app/login/page.tsx`)
- Switcher between `Brand Portal` (`arun@skincare.co`) and `Creator Portal` (`pooja@creators.in`).
- Submitting Brand calls `markBrandLoginIntroPending()` and routes to `/brand/opening`; Creator routes to `/creator/dashboard`. Includes quick links to portal-specific auth pages and dashboard skip links.

### 4.3 `/brand/login` Brand Portal Auth (`src/components/Auth/BrandLoginForm.tsx`)
- Tabbed `Sign In / Login` and `Sign Up` modes inside a retro card.
- **Sign In**: Work Email (`arun@skincare.co`), Password with show/hide eye toggle.
- **Sign Up**: Row 1 side-by-side Full Name + Organization Name (auto-generates URL slug preview `verve.in/org/<slug>`), Product Category selector, Work Email, Password with eye toggle.
- Both submit handlers call `markBrandLoginIntroPending()` and navigate to `/brand/opening`.

### 4.4 `/creator/login` Creator Studio Auth (`src/components/Auth/CreatorLoginForm.tsx`)
- Coral Toy Clay auth card over ambient burgundy/forest clay spheres (floating stickers removed cleanly per design refinement).
- Tabbed `Sign In / Login` and `Sign Up` modes:
  - **Sign In**: Creator Email (`aarchi@creators.in`), Password with show/hide toggle.
  - **Sign Up**: Full Name + Primary Handle (side-by-side), Email + Primary Niche selector (`Skincare`, `Lifestyle`, `Streetwear`, `Tech`, `Fitness`), Password with show/hide toggle.
- Submitting navigates to `/creator/dashboard`.

### 4.5 `/invite/[token]` Team Invite Acceptance (`src/app/invite/[token]/page.tsx`)
- Parses invite token (`VALID`, `EXPIRED` if token contains `expired`, `USED` if token contains `used`) with interactive token-state preview controls.
- Displays Organization (`SkinCare Co.`), Inviter (`Arun Mehta`), Masked Email, and Invited Role badge (`CAMPAIGN_MANAGER` or `FINANCE_REVIEWER`).
- Supports `New User` (set full name & password) vs `Existing User` mode, routing upon acceptance to `/brand/dashboard`.

---

## 5. Brand Workspace Specification (9 Routes)

### 5.1 Shared Shell (`src/app/brand/layout.tsx`)
- Fixed Washi-textured sidebar with `VERVE. [BRAND]`, `SkinCare Co · [VERIFIED]`, 4 sidebar links (`Dashboard`, `Campaigns`, `Wallet & Escrow`, `Team & Invites`), `100% [SECURED] ESCROW` guarantee card, user footer (`Arun Mehta [BRAND_ADMIN]`), and logout button (`/brand/login`).
- Sticky top bar displaying active header title, breadcrumb (`BRAND WORKSPACE / ...`), `[AUDIT_ACTIVE] 24/7 Monitoring` pill, and Notification Bell popover with unread counter + `Mark all read`.
- **RBAC Target Requirement**: Enforce role gating in backend-connected UI (`OWNER` all tabs, `CAMPAIGN_MANAGER` no Wallet/Team, `FINANCE_REVIEWER` Wallet/Invoices & read-only analytics).

### 5.2 Pages & Functionality
1. **`/brand/opening` (`brand_opening.tsx`)**:
   - Consumes one-time login guard via `consumeBrandLoginIntro()`. Renders `BrandOpeningOverlay`: interactive variable-weight `TextPressure` (`"Scale creators with certainty"`) that blurs out as `RandomBoxesGallery` tiles fill the viewport (~6.8s or click-to-skip), then redirects cleanly to `/brand/dashboard`. Direct loads or page reloads without login redirect immediately to `/brand/dashboard`.
2. **`/brand/dashboard` (`brand_dashboard.tsx`)**:
   - Command Center banner with `Verify Live Posts Now` and `Simulate Breach` buttons appending real-time alerts and showing toast feedback.
   - Scroll-triggered 3D `CircularCarousel` featuring 10 campaign visual cards (`/carousel/slide-1..10.*`), rotating automatically when scrolled into primary viewport (>55% visible).
   - 4 KPI Cards (Active Campaigns, Locked Escrow, Pending Draft Reviews, Verified Clicks).
   - Interactive Alert Feed with filter pills (`ALL`, `BREACH`, `VERIFY`, `DRAFT`) and direct action links (`/brand/wallet`, `/brand/collaborations/collab-2/review`, etc.), plus Campaign Overview filter panel (`ALL`, `DRAFT`, `OPEN`, `ACTIVE`, `COMPLETED`).
3. **`/brand/campaigns` (`brand_campaign.tsx`)**:
   - Portfolio header with live search bar (title, code, category, niche), `+ CREATE CAMPAIGN` CTA (`/brand/campaigns/new`), and hover helper banner with dismiss toggle.
   - Status filter bar (`ALL`, `DRAFT`, `OPEN`, `ACTIVE`, `COMPLETED`), merging seeded `INITIAL_CAMPAIGNS` with `localStorage` custom campaigns.
   - Campaign cards show cover thumbnail, `[CODE]`, `[STATUS]`, compensation badge, budget utilization progress bar, creator slot fill bar, applicant count, deadline, and contextual actions (`Publish Draft`, `Close Applications`, `Open Command Center`).
4. **`/brand/campaigns/new` (`brand_campaign_new.tsx`, supports `?edit=<campaignId>`)**:
   - **4-Step Wizard** with interactive progress bar + unboxed bottom `Previous`/`Next` and `Draft Campaign`/`Publish Campaign` buttons:
     - **Step 1 (Basics)**: Title, Product Category, Target Niches, Target Audience, plus **Campaign Cover Image** selector: 5 Studio Category Presets (`skincare`, `lifestyle`, `fitness`, `streetwear`, `tech`) OR local image file upload strictly validated for `.jpeg`, `.png`, `.jpg` only.
     - **Step 2 (Creative Brief)**: Markdown brief editor with live Toggle Preview (`Edit` vs `Preview`).
     - **Step 3 (Deliverables)**: Dynamic list of `{ type: SHORT | REEL | STORY | POST, count }` rows, mandatory `@mentions`, mandatory `#hashtags`.
     - **Step 4 (Compensation & Escrow Terms)**: Compensation Type (`FIXED`, `AFFILIATE_CPC`, `BARTER_CASH`), Base Payout INR, CPC rate & Max Bonus cap (or Barter summary), Live Duration Days (1–30), Draft Turnaround Days, Application Deadline, Creator Slots, Target Landing Page URL, Total Budget INR.
   - **Sticky Right Column**: Real-time **Escrow Summary** (`Lock per Accepted Creator`, `Contracted Slots`, `Full Slot Commitment`) compared against `Available Wallet` with deficit warning & `/brand/wallet` link.
5. **`/brand/campaigns/[campaignId]` (`brand_campaign_detail.tsx`)**:
   - Header displaying code, status badge, KPI summary (`SLOTS`, `COMMITTED`, `CLICKS`), `Edit Campaign`, `Publish`, and `Close Applications` actions.
   - **4 Command Tabs**:
     - `Brief`: Parsed markdown brief, deliverables list, mandatory tags, target URL.
     - `Applicants`: Filterable table (`Tier: ALL/NANO/MICRO/MID`, `Status`, `Min Reliability`), `Accept` (updates slots, committed budget, collaborations list, locks escrow), `Reject`, and clickable rows opening a slide-over **Applicant Media Kit Drawer** (handles, audience demographics, portfolio, reliability stats, pitch).
     - `Collaborations`: Active creator pipeline showing status, `daysVerified / contractedDays`, verified clicks, tracking slug, and `Review Draft` links.
     - `Analytics & ROI`: Per-creator click/conversion/blended-CPC breakdown and visual daily click timeseries bars (`CLICK_TIMESERIES_DEMO`).
6. **`/brand/collaborations/[collabId]/review` (`brand_collab_review.tsx`)**:
   - Frame-accurate **30fps** Video Review Studio supporting keyboard shortcuts (`Space` play/pause, `ArrowLeft`/`ArrowRight` step ±1 frame), previous/next frame buttons, timeline scrubber click-to-pin (`mm:ss.ff` + Frame `#`), hovered marker tooltip, version switcher (`v1` locked read-only vs `v2` active), unresolved filter toggle, resolve comment toggle, and action enforcement (`Request Changes` requires `>= 1` comment on active version; `Approve to Post` transitions to `APPROVED_TO_POST`).
7. **`/brand/wallet` (`brand_wallet.tsx`)**:
   - 3 Balance Cards (`[TOTAL_RESERVE]`, `[LOCKED_IN_ESCROW]`, `[AVAILABLE_WALLET]`) + illustrated `DepositButtonArtwork` & `LedgerBridgeArtwork`.
   - `Deposit Funds (Simulated)` modal crediting wallet and writing `DEPOSIT` ledger row.
   - Filterable Creator Invoices Table (`ALL`, `LOCKED`, `UNLOCKED`, `PAID`, `VOID`) with Sec 194J 10% TDS math, `Mark Paid` (`UNLOCKED -> PAID`), **Breach Resolution** (`Refund Escrow` -> `VOID` & refund vs `Release` -> `UNLOCKED`), and Invoice Audit Modal.
   - Immutable Wallet Transaction Ledger (`DEPOSIT`, `ESCROW_LOCK`, `ESCROW_RELEASE`, `PAYOUT`, `REFUND`).
8. **`/brand/settings/team` (`brand_team_settings.tsx`)**:
   - Organization Name editor & Plan badge (`PRO`).
   - Invite Teammate form (`email`, `role: CAMPAIGN_MANAGER | FINANCE_REVIEWER | OWNER`, 7-day token lifecycle).
   - Members Table supporting role updates and member removal while enforcing the minimum 1 active `OWNER` invariant.

---

## 6. Creator Portal Specification (7 Active Routes)

### 6.1 Shared Shell (`src/app/creator/layout.tsx` + `CreatorNotificationsProvider`)
- Rounded Toy Clay floating sidebar (`VERVE✦ CREATOR`, `@aarchicreates · TIER 1`), 5 active navigation links:
  1. `Dashboard` (`/creator/dashboard`)
  2. `Find Campaigns` (`/creator/marketplace`)
  3. `Submission & Tracking` (`/creator/collaborations`)
  4. `Earnings & TDS` (`/creator/earnings`)
  5. `Media Kit & Profile` (`/creator/profile`)
- Guaranteed Payout sidebar card + creator profile footer (`Aarchi Bhabhor · ACTIVE CREATOR`) with logout (`/creator/login`).
- Sticky Top Clay Bar displaying page title and **In-Page Notification Bell Dropdown**:
  - Unread badge counter on bell icon.
  - Clicking opens a frosted blurred outer box (`bg-[#FAF6EE]/55 backdrop-blur-xl`) containing separate compact `clay-card-sm` alert cards (short 1-line title + brief summary + `Mark read` + action deep link), top-right `Mark all read` link (no colored banner/alerts title text), and footer count + `Close`.

### 6.2 Pages & Functionality
1. **`/creator/dashboard` (`creator_dashboard.tsx`)**:
   - **Highlights** (4 Toy Clay KPI Cards): `Upcoming Escrow`, `Unlocked Net`, `Revision Queue`, `Live Audits`.
   - **Review** Section: Urgent coral-blush banner when `CHANGES_REQUESTED` exists, displaying revision SLA countdown, pinned `@timecode` markers, and CTA to `/creator/collaborations/[collabId]`.
   - **Collaborations & Day X/N Audits**: Status filter pills (`ALL`, `REVISIONS`, `COUNTDOWN`, `POST LIVE`, `UNLOCKED`), progress bars, `Simulate Day 3 Poll` button (increments verification days, unlocks payout, dispatches real-time notification), tracking URL copy button, and studio link.
   - **Bottom Row**: Payout Schedule & 10% TDS Breakdown table (`Receipt` modal + real `.pdf` download via `downloadTdsReceiptPdf`) alongside the **Reliability Score Card** (`98/100`, on-time rate, compliance rate, 0 breaches).
2. **`/creator/marketplace` (`creator_marketplace.tsx`)**:
   - Search & Filter Card: Full-width search input (`brand`, `product`, `niche`), Payout Type filter (`FIXED`, `AFFILIATE_CPC`, `BARTER_CASH`), Deadline filter (`Urgent <= 5d`, `Within 7d`), and 6 circular-thumbnail niche filter buttons below the search bar (`All Niches`, `Skincare`, `Lifestyle`, `Fitness`, `Streetwear`, `Tech` with images under `/images/niches/`).
   - **Open Briefs Grid**: Lists 10 seeded market campaigns (`MARKETPLACE_CAMPAIGNS` across `SkinCare Co.`, `Kopi Craft Roasters`, `HyperVolt Nutrition`, `Tranca Streetwear`, `Krono Audio Labs`, `Aurelia Botanics`, `VerveBrew Matcha`, `Kinetix Wear`, `VoltCharge Labs`, `PeakPulse Hydration`) plus any Brand-created `OPEN`/`ACTIVE` campaigns read from `localStorage`.
3. **`/creator/campaigns/[campaignId]` (`creator_campaign_detail.tsx`)**:
   - Hero brief card with cover photo, payout breakdown (Gross + Net post-10% TDS + click bonus), slots remaining, deadline, and smooth scroll-to-apply CTA.
   - Complete brief overview, hook requirements, ASCI compliance rules, and click-to-copy mandatory mentions/hashtags.
   - **Rich Application Specs & Pitch Form** at bottom (`#creator-apply-section`):
     - Primary Channel & Handle selector (`YOUTUBE`, `INSTAGRAM`, or `Cross-Post`)
     - Proposed Content Angle selector (`Daylight Routine & Hook`, `ASMR / Aesthetic B-Roll`, `Honest Product Review`, `Unboxing + First Impressions`)
     - Draft v1 Turnaround selector (`1..draftTurnaroundDays` days)
     - Estimated Publish Window selector
     - Featured Sample Clip selector (from creator portfolio)
     - Product Sample Logistics toggle (`Ship Sample` vs `Have Product`)
     - Compensation Preference toggle (`Accept Listed` vs `Custom Quote (₹)` inline input)
     - Checkboxes: 30-day organic repost/whitelisting rights + mandatory `#ad` & contracted public-lock confirmation
     - Pitch textarea (`>= 10` chars required) + `Apply Now` button, persisting application state in `localStorage` (`markCampaignApplied`).
4. **`/creator/collaborations` & `/creator/collaborations/[collabId]` (`creator_collaboration_studio.tsx`)**:
   - Top bar with `Back to Command Center`, `<select>` Active Collaboration Switcher (switching seamlessly between all deals in `INITIAL_CREATOR_DEALS`), and Escrow pill.
   - 5-stage Toy Clay Milestone Stepper (`Escrow Locked`, `Draft Review`, `Approved to Post`, `Live Watchdog`, `Payout Released`).
   - Left Video Monitor + Timeline Bar: play/pause/step frame controls (`30fps`), coral timeline pins click-to-seek, version pills (`v1`, `v2`, ...), `.mp4` drag/upload progress bar generating next draft version (`PENDING_REVIEW`). Right panel lists clickable timestamped Timeline Notes (`@00:14.02`, etc.).
   - Tracking Link & Live Watchdog Panels: one-click short URL generator (`https://vrv.io/go/...`) & full UTM copier; Live Post URL submission form (unlocked strictly when `status === "APPROVED_TO_POST"`, validated for YouTube/Instagram `https://`), triggering Day 1 audit log + transitioning to `LIVE_MONITORING`.
5. **`/creator/earnings` (`creator_earnings.tsx`)**:
   - 3 Summary Cards (`Escrow Locked (Net)`, `Unlocked Ready`, `Paid to Bank / UPI`) + `Withdraw Unlocked` button triggering instant simulated UPI settlement state update.
   - Per-Deal 4-stage milestone cards + capped CPC bonus progress bar (`verifiedClicks * cpcRatePaise` vs `maxBonusPerCreatorPaise`).
   - **Tax Ledger & Sec 194J Certificates** table with Receipt Modal preview and one-click real `.pdf` download (`CF-2026-XXXX-TDS-Receipt.pdf`).
6. **`/creator/profile` (`creator_profile.tsx`)**:
   - Profile Hero with Avatar initials, Tier badge, Editable Niches, and Reliability Score Breakdown card (`98/100`, `96% On-Time`, `100% Compliance`).
   - Media Kit Form: Display Name, Tagline, Creator Bio (`Shown in Brand Applicant Drawer`), interactive niche toggle pills, and 3 **Audience Split Cards** (`TOP CITIES`, `AGE SPLIT`, `GENDER SPLIT`) formatted with **each demographic item on its own line**.
   - Connected Handles (`YouTube`, `Instagram` verified status, followers, engagement rate) + Masked Payout Details (`UPI` VPA / masked `BANK` account + masked PAN) + Portfolio Highlights adder.

---

## 7. Frontend → Backend Replacement Matrix

All client-side mock state and `localStorage` bridges currently in `src/lib/` map directly to backend modules defined in [`BACKEND_PRD.md`](./BACKEND_PRD.md):

| Current Frontend Mechanism | Screen(s) | Required Backend Contract |
| :--- | :--- | :--- |
| Form router redirects + `brandSession.ts` | `/login`, `/brand/login`, `/creator/login`, `/invite/[token]` | `POST /api/v1/auth/register`, `login`, `logout`, `GET /auth/me`, `GET /auth/socket-token`, `GET/POST /api/v1/invites/:token`, HTTP-only JWT cookie + Next middleware RBAC |
| `localStorage` `verve_custom_campaigns_v1` + DataURL cover | `/brand/campaigns`, `/brand/campaigns/new`, `/creator/marketplace` | `POST /api/v1/campaigns/cover-upload-url` (`.jpeg/.jpg/.png` to R2), `POST/PATCH/GET /api/v1/campaigns`, `/publish`, `/close`, `GET /api/v1/marketplace/campaigns` |
| `INITIAL_APPLICANTS` + `verve_creator_applied_campaigns_v1` | `/creator/campaigns/[id]`, `/brand/campaigns/[id]` | `POST /api/v1/campaigns/:id/apply` (full 10-field creator spec payload), `GET /campaigns/:id/applicants`, `POST /collaborations/:id/accept` & `/reject` |
| Simulated MP4 upload progress & 30fps mock player | `/creator/collaborations/*`, `/brand/collaborations/*/review` | `POST /drafts/upload-url`, `POST /drafts/:v/complete`, BullMQ FFmpeg 720p transcode + thumb, `GET /drafts/:v` signed preview URL, `POST/PATCH/DELETE /comments`, `/request-changes`, `/approve` |
| Client copyable `vrv.io/go/...` & `CLICK_TIMESERIES_DEMO` | `/creator/collaborations/*`, `/brand/campaigns/[id]` Analytics | `POST /collaborations/:id/tracking-link`, high-speed `GET /r/:slug` Redis redirect service, async `ClickEvent` batch worker, `GET /campaigns/:id/analytics*` |
| `Simulate 3-Day Poll` / `Verify Live Posts Now` / `Simulate Breach` | `/`, `/brand/dashboard`, `/creator/dashboard`, `/creator/collaborations/*` | `POST /live-post`, BullMQ `verification` worker (YouTube Data API v3 + DemoProvider + IG flag), `POST /verify-now`, `DEMO_MODE` endpoints |
| Simulated Deposit, `Refund Escrow`, `Withdraw`, `tdsPdfGenerator.ts` | `/brand/wallet`, `/creator/dashboard`, `/creator/earnings` | Mongo transactional Wallet/Escrow ledger (`DEPOSIT`, `ESCROW_LOCK`, `ESCROW_RELEASE`, `PAYOUT`, `REFUND`), BullMQ `settlement`, `pdfkit` invoice + Sec 194J R2 archive, `POST /invoices/:id/mark-paid`, `/resolve-breach` |
| `creatorNotificationsContext.tsx` + static `INITIAL_NOTIFICATIONS` | Brand Header Bell + Creator Frosted Notification Box | `Notification` collection (`GET /notifications`, `POST /notifications/read*`) + Socket.IO real-time events + Resend transactional email |
