# WIKAGO — Product Requirements Document

## Original problem statement
WIKAGO (originally BizDesk) — All-in-One Business Management Platform for Indian D2C and marketplace sellers (1–10 person operations, ₹50K–₹10L monthly revenue) selling across 2–5 channels (Amazon, Meesho, Flipkart, WhatsApp, Instagram, Website, Shiprocket). Reference for feature parity: https://businesstharayil.github.io/wikago/

## Architecture
- **Frontend**: React (CRA + craco), Tailwind, Radix/shadcn UI primitives, Recharts, framer-motion, lucide-react. Mobile-first, Razorpay/CRED-lite "Swiss & High-Contrast" aesthetic. Indigo-900 primary, Cabinet Grotesk + Manrope fonts. Dark mode supported via `wikago_theme` localStorage key.
- **Backend**: FastAPI on port 8001, all routes prefixed `/api`. Modular routers in `/app/backend/app/routers/`.
- **Database**: Supabase Postgres (project `pjyrmydzlgtprpadmley`). Backend uses service_role key (bypasses RLS). Schema in `/app/backend/sql/migration.sql`.
- **Auth**: Custom HS256 JWT issued by backend. Two flows: (1) Email/Password with bcrypt-hashed passwords in `app_users.password_hash`; (2) Emergent-managed Google Auth via `https://auth.emergentagent.com/?redirect=...`.

## User personas
1. **D2C brand owner** — selling across Amazon, Meesho, own website; needs profit-per-channel clarity
2. **Marketplace seller** — Meesho/Flipkart heavy, COD-first, struggles with remittance tracking
3. **Small retail shop** — offline+online, tracks suppliers and stock for both

## What's been implemented

### v1.0 (May 23, 2026) — Initial MVP
- 7 core modules (Dashboard, Orders, Inventory, Purchases, Remittances, Analytics, Finance, Settings)
- Email/password + Google auth
- Multi-tenancy with business switcher
- Cross-tenant isolation enforced
- 30/30 backend pytest passing

### v1.1 (May 23, 2026) — WIKAGO rename + reference parity
- **Rebrand**: BizDesk → WIKAGO across all UI and storage keys (localStorage `wikago_*`)
- **Misc Entries page** (`/misc`): income/expense tracking with categories, type filter, totals cards
- **Templates UI** in Add Order: Save & one-tap apply order configs
- **Drafts UI** in Add Order: Save in-progress orders, pick up later
- **Quick Add modal on Dashboard**: Repeat last order with just qty/payment tweak — fastest path to logging an order
- **Settings: Dark Mode toggle** with persistent theme — wired to `documentElement.classList`
- **Settings: Currency selector** — ₹ / $ / € / £ / د.إ
- **Settings: Industry & Business Type dropdowns** matching reference (Home Lighting, Electronics, Fashion, etc.)
- **Settings: GST presets** (None / 5% / 12% / 18% / 28%)
- **Settings: Restore JSON Backup** — uploads a JSON file, wipes current data, restores
- **Settings: Danger Zone** — Clear All Orders (keeps inventory) & Reset Everything
- **Settings: About section** — version, storage info, business count
- **Backend admin router** with `/admin/clear-orders`, `/admin/reset-all`, `/admin/import-backup`

## Tech notes
- Supabase email validator rejects `.test` TLD. Use real-looking TLDs for new signups.
- httpx pinned to 0.27.2 for supabase-py compatibility.
- Backend hot reload watches `/app/backend/app/**`. Frontend hot reload on `/app/frontend/src/**`.
- localStorage keys all use `wikago_` prefix.

## Prioritized backlog

### P1 (next features)
- Sales channel emoji icons inside the badges (currently letter pair, reference uses emojis like 🛒, 💙)
- Restore Backup error feedback UI (currently raw alert)
- Tax-deductible expense category flag
- Multi-business cross-comparison view

### P2 (polish)
- PWA manifest + service worker + offline-first sync queue with conflict resolution
- Accent color actually re-skins UI (saved but unused)
- Multi-account local PIN profiles
- Pretty CSV export (renamed columns, INR formatting)
- Email/password reset flow

### P3 (future)
- Direct marketplace integrations (Shiprocket API, Meesho seller API) for auto-import
- WhatsApp Business order capture
- Mobile app wrapper (Capacitor)
- Team members per business with roles
- Shareable monthly P&L public link (PDF view)
