# Verve Frontend — Landing Page

Built with **Next.js 14 (App Router)**, **TypeScript**, and **Tailwind CSS**, styled in the retro-bold, high-impact aesthetic of **Micaela DL** ([Lapa Ninja Feature](https://www.lapa.ninja/post/micaela-dl/) & [Framer Showcase](https://framer.com/gallery/mdl-portfolio)).

---

## 🎨 Design System: The Micaela DL Retro-Bold Aesthetic

- **Color Palette**:
  - **Deep Signature Burgundy / Wine**: `#7A1515`, `#620F0F`, `#4E0B0B`
  - **Warm Mustard / Honey Amber**: `#EAA023`, `#D48F19`, `#FFF4DD`
  - **Oat & Parchment Cream Canvas**: `#FAF6EE`, `#FFFDF9`, `#EFE8DA`
  - **Rich Espresso Ink**: `#1C1715`, `#453E3B`, `#766E6A`
  - **Sage & Mint Compliance Green**: `#2D6A4F`, `#E3EFE8`
- **Typography**:
  - High-impact editorial headings: *Playfair Display* serif paired with *Plus Jakarta Sans* body and *Space Mono* UI metric labels.
- **Tactile Retro-Bold UI**:
  - Distinctive `2px` and `4px` ink borders with hard offset retro drop-shadows (`shadow-[4px_4px_0px_#1C1715]`).
  - Chunky pill buttons with micro-press physics (`hover:translate-x-[-2px] active:translate-x-[2px]`).
  - High-impact retro marquee ticker running across the fold.

---

## 🚀 Key Features Implemented

1. **Hero Section (PRD §12.2)**:
   - Oversized expressive typography: *"Where D2C Brands & Creators Lock Deals. Not Spreadsheets."*
   - Dual Call-to-Action buttons: **"I'm a Brand"** (`/register?role=brand`) and **"I'm a Creator"** (`/register?role=creator`).
   - Trust badges: 100% Escrow Protection, 24/7 Autonomous Verification, Instant UPI & Bank Payouts.

2. **3-Step Lifecycle Flow (PRD §12.2)**:
   - **Step 1: Brand Funds Escrow** — Transparent ledger lock before filming starts.
   - **Step 2: Frame-Accurate Video Review** — Timestamped pins on MP4 drafts.
   - **Step 3: Live Verification & Auto-Unlock** — BullMQ workers verify 3x daily and unlock funds upon completion.

3. **Interactive Escrow & Verification Simulator**:
   - Budget slider (₹20,000 to ₹3,00,000) and creator slot adjuster.
   - Real-time calculations: Locked Escrow, Base Fee, 10% Section 194J TDS deduction, and Net Payable.
   - **Simulate 3-Day Happy Path**: Live progression from Day 1 to Day 3 with payout unlock.
   - **Simulate Post Deletion**: Triggers breach protocol, freezes escrow, alerts brand, and penalizes reliability score.

4. **Frame-Accurate Video Review Player Preview (PRD §12.5)**:
   - Interactive timeline scrubber with timestamped feedback markers (`@00:14.02` overlay fix, `@00:26.15` disclaimer resolved).

5. **Old Way vs Verve Comparison**:
   - Compares chaotic DMs, deleted posts, and 60-day unpaid invoice purgatory against Verve's autonomous verification standard.

6. **Algorithmic Creator Reliability Scorecard**:
   - Public metric card showing 98/100 reliability score, on-time draft rate, and compliance history.

7. **Interactive FAQ Accordion & Retro Footer**:
   - Answers on deletion detection, TDS deduction, and watchdog schedules.

---

## 💻 How to Run

### Option 1: Next.js Development Server
```bash
cd frontend
pnpm install
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) to view the Next.js App Router application.

### Option 2: Production Build
```bash
cd frontend
pnpm build
pnpm start
```

### Option 3: Instant Standalone Preview
Double click `frontend/preview.html` to open directly in any web browser without running Node.js.
