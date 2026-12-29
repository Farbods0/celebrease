# CeleBrease Autonomous Audit Decision Log

**Branch:** `audit/full-regression-perf-ui`  
**Started:** 2026-12-29  

---

## Decision 001: Local Test Environment & Data Safety Protocol (Phase 0)
- **Context:** Root `.env` contains the active Neon `DATABASE_URL`, whereas `backend/.env` had a stale `DATABASE_URL` causing `28P01` auth failure on local backend startup. Also, `frontend/next.config.ts` inlines `NEXT_PUBLIC_APP_SERVER` at build time.
- **Decision:** Run the local backend on port `5000` using root `.env`'s `DATABASE_URL` and local auth/CORS env vars (`CLIENT=http://localhost:4000,http://localhost:4003`), build `frontend` with `NEXT_PUBLIC_APP_SERVER=http://localhost:5000` on port `4000`, and build `admin` with `VITE_APP_SERVER=http://localhost:5000` on port `4003`. For write/E2E tests, create isolated test records (or clean up created test users/records) and never run destructive commands against existing data.
- **Rationale:** Ensures 100% real full-stack local E2E testing without mutating or destroying existing database records and without pushing to `main`.

## Decision 002: Phase 3 UI/UX Modernization & Accessibility Plan
- **Context:** Agent 3 proposed 6 high-impact UI/UX & WCAG AA upgrades across Consumer, Seller, and Admin. Agents 2 and 4 critiqued them and added mandatory CLS, stacking-context (`backdrop-filter` containing block), and semantic `<main>` landmark guardrails.
- **Decision:** Implement all 6 proposals cleanly with zero new dependencies:
  1. **Consumer Accessibility & Contrast:** Add `.cb-skip-link` in `navbar.tsx`, ensure single `<main id="main-content">` landmark per `(main)` route, convert mobile nav drawer to a `position: fixed` sibling overlay (`role="dialog"`, `aria-modal="true"`, `aria-expanded`, `Escape` close, Tab focus trap, focus return to `.cb-hamburger`), add global `.cb :focus-visible` & `@media (prefers-reduced-motion: reduce)`, and darken `--cb-ink-soft` to `#6D5D84`.
  2. **Consumer Filter Bar:** Move `.cb-filter-bar` sticky `top` (`--cb-nav-h`) and theme-aware tokens to `celebrease.css`, make search/sort responsive on mobile, and add a `Clear search` button (`padding-right: 34px` reserved to prevent reflow).
  3. **Seller Dashboard & Form:** Replace `window.confirm()` with a `<Dialog>` confirmation modal (with pending disable), gate order action buttons by `o.status`, and add `aria-label` + focus-first-invalid on `listing-form.tsx`.
  4. **Admin Mobile/Tablet Nav & Sign-Out:** Add a `≤1100px` mobile/tablet drawer trigger in `Topbar` rendering `Sidebar` as a sibling `position: fixed` `role="dialog" aria-modal="true"` (outside `.topbar` to avoid `backdrop-filter` containing block), wire `Topbar` search to a `NAV_GROUPS` quick-jumper, and scope `auth.signOut()` to an explicit button.
  5. **Admin Dashboard Honesty & Contrast:** Remove the dead `7 days / 30 days / YTD` toggle and hardcoded forecast/seasonality numbers, darken `--ink-soft` to `#6E5F82`, and add `:focus-visible` rings in `celebrease-admin.css`.
  6. **Admin Error Recovery:** Add `role="alert"`, `<Link to="/">Back to Dashboard</Link>`, and collapsible `<details>` with safe `try/catch` clipboard copy in `error-comp.tsx`.


## 2026-12-29 — Auto-Calculating ZIP Shipping Estimator & Carrier Platform
- **Decision:** Use a single unified shipping aggregator (`Shippo` when `SHIPPO_API_KEY` is configured, with a deterministic Zone 2–8 UPS Ground vs. FedEx Home Delivery rate & transit estimator fallback) that **automatically selects the cheapest carrier** on the backend rather than asking customers to manually choose between UPS and FedEx.
- **Rationale:**
  - Customers only need transparent arrival ETAs and the best shipping price without carrier-choice friction.
  - Operations / sellers manage one unified multi-carrier platform (e.g., Shippo/EasyPost) instead of maintaining separate carrier integrations or honoring suboptimal manual carrier selections.
  - Non-marketplace CeleBrease Original kits display `Included (Free both ways)` with carrier ETA & rate value so there is zero contradiction with `"Free shipping both ways"`.
  - Replaced `Add to Cart, $XX` with `Add to Cart · $XX` in `holiday-details.tsx` for visual consistency with marketplace kits.
