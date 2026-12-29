# CeleBrease Full-Stack Audit Matrix

**Branch:** `audit/full-regression-perf-ui`  
**Last Updated:** 2026-12-29  

---

## 1. Baseline Build, Lint, Typecheck & Test Status (Phase 0)

| Package | Build | Typecheck (`tsc --noEmit`) | Lint (`eslint`) | Tests | Bundle Size (Raw) |
|---|---|---|---|---|---|
| **Backend** (`backend/`) | PASS (`nest build`) | PASS (0 errors) | PASS (`pnpm run lint` fixed: `common.module.ts`, `plans.service.ts`) | None configured | N/A |
| **Frontend** (`frontend/`) | PASS (`next build`, 58 static/SSG/dynamic routes) | PASS (0 errors) | `.netlify/**` ignored in `eslint.config.mjs` | Playwright: **41/41 passed** (`app`, `public-routes`, `consumer-seller-rbac`, `admin-portal`) | 56 JS chunks: 2,847,838 B (~2.72 MB) |
| **Admin** (`admin/`) | PASS (`vite build`, 2,291 modules) | **PASS** (0 errors — fixed 20 TS errors in `error-comp.tsx`, `settings.tsx`, unused `baseURL`) | Pending cleanup | Vitest: **2/2 passed** (`base.test.ts`); Playwright Admin E2E: **2/2 passed** | 75 JS chunks: 1,210,039 B (~1.15 MB); 1 CSS: 113,523 B (19.32 kB gzip) |

---

## 2. Baseline Core Web Vitals & API Latencies (Local Stack: `4000` / `4003` / `5000`)

| Surface / Route | HTTP | TTFB (ms) | FCP (ms) | LCP (ms) | CLS | Console / Page Errors | Failed Req |
|---|---|---|---|---|---|---|---|
| Consumer Home (`/`) | 200 | 26 | 184 | 184 | 0.0000 | 0 / 0 | 0 |
| Shop Kits (`/shop-kits`) | 200 | 3 | 64 | 212 | **0.4417** | 0 / 0 | 0 |
| Shop Kit Detail (`/shop-kits/christmas`) | 200 | 3 | 68 | 392 | **0.1288** | 0 / 0 | 0 |
| Marketplace (`/marketplace`) | 200 | 7 | 68 | 68 | 0.0012 | 0 / 0 | 0 |
| Subscription (`/subscription`) | 200 | 3 | 136 | 136 | 0.0031 | 0 / 0 | 0 |
| How It Works (`/how-it-works`) | 200 | 3 | 104 | 104 | 0.0000 | 0 / 0 | 0 |
| Sell Landing (`/sell`) | 200 | 7 | 68 | 68 | 0.0012 | 0 / 0 | 0 |
| Sign In (`/signin`) | 200 | 3 | 144 | 144 | 0.0388 | 0 / 0 | 0 |
| Sign Up (`/signup`) | 200 | 3 | 108 | 108 | 0.0000 | 0 / 0 | 0 |
| Admin Sign In (`http://localhost:4003/signin`) | 200 | 5 | 144 | 144 | 0.0002 | 0 / 0 | 0 |

### Baseline Multi-Viewport CWV (Tablet `768×1024` & Mobile `390×844`)
| Viewport | Route | FCP (ms) | LCP (ms) | CLS | Horizontal Overflow |
|---|---|---|---|---|---|
| Tablet (`768×1024`) | `/` | 168 | 168 | 0.0001 | No |
| Tablet (`768×1024`) | `/shop-kits` | 76 | 196 | **0.6035** | No |
| Tablet (`768×1024`) | `/shop-kits/christmas` | 56 | 384 | **0.2695** | No |
| Tablet (`768×1024`) | `/marketplace` | 72 | 72 | 0.0000 | No |
| Tablet (`768×1024`) | Admin `/signin` | 136 | 136 | 0.0001 | No |
| Mobile (`390×844`) | `/` | 116 | 116 | 0.0002 | No |
| Mobile (`390×844`) | `/shop-kits` | 56 | 56 | **0.4569** | No |
| Mobile (`390×844`) | `/shop-kits/christmas` | 96 | 96 | 0.0000 | No |
| Mobile (`390×844`) | `/marketplace` | 64 | 64 | 0.0000 | No |
| Mobile (`390×844`) | Admin `/signin` | 120 | 120 | 0.0002 | No |

> **Verified CLS Root Cause (Phase 0):** `useMarketplaceConfig()` in `holiday-grid.tsx` and `holiday-details.tsx` defaults `enabled: false` on SSR/initial render and dynamically injects filter bars/badges above the fold after fetching `/api/v1/marketplace/config`, plus `<Suspense fallback={<div>Loading...</div>}>` height mismatch in `HolidayGrid`. Targeted for Phase 2/3 fix.

### Baseline Public API Latencies (`http://localhost:5000`)
| Endpoint | Status | Latency (ms) | Notes |
|---|---|---|---|
| `GET /api/v1/holidays` | 200 | 14 | Cached |
| `GET /api/v1/plan` | 200 | 2 | Cached |
| `GET /api/v1/marketplace/kits` | 200 | **489** | Uncached heavy query |
| `GET /api/v1/marketplace/config` | 200 | 1 | Cached |
| `GET /api/v1/settings/public` | 200 | **353** | Uncached DB query |
| `GET /api/v1/review/active` | 200 | 72 | Uncached |

---

## 3. Complete Route, Modal & Flow Inventory

### A. Consumer & Auth Surface (`frontend/src/app`)

**Global Chrome & Shared Surfaces:**
- `Navbar` + Mobile Navigation Drawer (`frontend/src/components/main/navbar.tsx` — focus-trap claim in `accessibility/page.tsx` to be audited)
- `Footer` (`frontend/src/components/main/footer.tsx`), `CallToAction` (`frontend/src/components/main/call-to-action.tsx`), `StagingRibbon` (`frontend/src/components/main/staging-ribbon.tsx`), `NavigationProgressBar` (`frontend/src/components/main/navigation-progress-bar.tsx`)

| Route | File | Auth / Role | Key Modals / Components | Phase 1 E2E Status | Phase 3 UI Status |
|---|---|---|---|---|---|
| `/` | `(main)/page.tsx` | Public | Hero, Holiday Carousel, Reviews, Newsletter | PASS (smoke) | Pending |
| `/shop-kits` | `(main)/shop-kits/page.tsx` | Public | `CatalogFilter`, `HolidayFilter`, `HolidayGrid` | PASS (smoke) | Pending (CLS 0.4417) |
| `/shop-kits/[slug]` | `(main)/shop-kits/[slug]/page.tsx` | Public | `HolidayDetails`, tier/addon selection, `AddOn Quick View` Dialog (`quickViewId`), `LocalSellersSection` | Pending full flow | Pending (CLS 0.1288) |
| `/marketplace` | `(main)/marketplace/page.tsx` | Public | `MarketplaceBrowseClient`, `MarketplaceGate` | Pending full flow | Pending |
| `/marketplace/kits/[id]` | `(main)/marketplace/kits/[id]/page.tsx` | Public | `KitDetailClient` | Pending full flow | Pending |
| `/shop/[slug]` | `(main)/shop/[slug]/page.tsx` | Public | `ShopClient` (seller storefront) | Pending full flow | Pending |
| `/subscription` | `(main)/subscription/page.tsx` | Public | `PlansGrid`, FAQ Accordion | PASS (smoke) | Pending |
| `/how-it-works` | `(main)/how-it-works/page.tsx` | Public | `HowItWorksClient` | Pending full flow | Pending |
| `/sell` | `(main)/sell/page.tsx` | Public | Seller landing CTA | Pending full flow | Pending |
| `/about` | `(main)/about/page.tsx` | Public | Static info | Pending | Pending |
| `/accessibility` | `(main)/accessibility/page.tsx` | Public | Static info | Pending | Pending |
| `/contact` | `(main)/contact/page.tsx` | Public | `ContactForm` | Pending | Pending |
| `/faqs` | `(main)/faqs/page.tsx` | Public | `FaqsClient`, `FaqAccordion` | Pending | Pending |
| `/privacy` | `(main)/privacy/page.tsx` | Public | Legal | Pending | Pending |
| `/rental-agreement` | `(main)/rental-agreement/page.tsx` | Public | Legal | Pending | Pending |
| `/return-policy` | `(main)/return-policy/page.tsx` | Public | Legal | Pending | Pending |
| `/returns-policy` | `(main)/returns-policy/route.ts` | Public | Redirect route | Pending | N/A |
| `/terms` | `(main)/terms/page.tsx` | Public | Legal | Pending | Pending |
| `/signin` | `(auth)/signin/page.tsx` | Guest | `SigninForm` | Pending full flow | Pending |
| `/signup` | `(auth)/signup/page.tsx` | Guest | `SignupForm` | Pending full flow | Pending |
| `/forgot-password` | `(auth)/forgot-password/page.tsx` | Guest | `ForgotPasswordForm` | Pending | Pending |
| `/reset-password` | `(auth)/reset-password/page.tsx` | Guest | `ResetPasswordForm` | Pending | Pending |
| `/verification` | `(auth)/verification/page.tsx` | Guest/Auth | `VerificationForm`, `input-otp` | Pending | Pending |
| `/account` | `(protected)/account/page.tsx` | Consumer | `AccountClient`, `ActiveRentals`, `RecentRentals`, `AddressDialog`, `PaymentCard`, `SubscriptionCard` | Pending | Pending |
| `/account/subscription` | `(protected)/account/subscription/page.tsx` | Consumer | Subscription management & holiday slots | Pending | Pending |
| `/cart` | `(protected)/cart/page.tsx` | Consumer | `CartPageClient`, `CartDetails`, `YouMightAlsoLove` | Pending | Pending |
| `/checkout` | `(protected)/checkout/page.tsx` | Consumer | `CheckoutClient`, `CheckoutDetails`, `CheckoutProgress` | Pending | Pending |
| `/checkout/success` | `(protected)/checkout/success/page.tsx` | Consumer | `SuccessClient` | Pending | Pending |
| `/checkout/cancel` | `(protected)/checkout/cancel/page.tsx` | Consumer | `CancelClient` | Pending | Pending |
| `/order-confirmation` | `(protected)/order-confirmation/page.tsx` | Consumer | Order confirmation | Pending | Pending |
| `/wishlist` | `(protected)/wishlist/page.tsx` | Consumer | `WishlistGrid` | Pending | Pending |
| `/api/revalidate` | `api/revalidate/route.ts` | Internal | On-demand ISR revalidation | Pending | N/A |
| `/robots.txt`, `/sitemap.xml` | `robots.ts`, `sitemap.ts` | Public | SEO metadata | Pending | N/A |

### B. Seller Surface (`frontend/src/app/(protected)/sell`)

| Route | File | Auth / Role | Key Modals / Components | Phase 1 E2E Status | Phase 3 UI Status |
|---|---|---|---|---|---|
| `/sell/apply` | `(protected)/sell/apply/page.tsx` | Authenticated | Seller onboarding application form | Pending | Pending |
| `/sell/dashboard` | `(protected)/sell/dashboard/page.tsx` | Seller | Listings, Orders, Payouts, `Mark Order as Shipped` Dialog (`shipOrder`), `Inspect Returned Kit` Dialog (`inspectOrder`) | Pending | Pending |
| `/sell/listings/new` | `(protected)/sell/listings/new/page.tsx` | Seller | `ListingForm` | Pending | Pending |
| `/sell/listings/[id]` | `(protected)/sell/listings/[id]/page.tsx` | Seller | `ListingForm` (edit) | Pending | Pending |

### C. Admin Portal Surface (`admin/src/routes`)

| Route | File | Auth / Role | Key Modals / Components | Phase 1 E2E Status | Phase 3 UI Status |
|---|---|---|---|---|---|
| `/signin` | `__auth/signin.tsx` | Guest | Admin login | Pending | Pending |
| `/forgot-password` | `__auth/forgot-password.tsx` | Guest | Password reset request | Pending | Pending |
| `/reset-password` | `__auth/reset-password.tsx` | Guest | Password reset | Pending | Pending |
| `/verification` | `__auth/verification.tsx` | Guest | Email verification | Pending | Pending |
| `/` | `__main/index.tsx` | Admin/Superadmin | `StatCard`, `RevenueCard`, `RevenueTrendsChart`, `HolidayDistributionChart` | Pending | Pending |
| `/holidays` | `__main/holidays.tsx` | Admin/Superadmin | `HolidayTable`, `HolidayCard`, `HolidayForm`, Delete `AlertDialog` | Pending | Pending |
| `/kits` | `__main/kits.tsx` | Admin/Superadmin | `KitsContent`, `KitsForm`, `KitsSidebar`, `KitsAddItemDialog`, `KitsItemTable`, `KitsAddonTable`, `KitsPreviewItems`, Delete `AlertDialog` | Pending | Pending |
| `/inventory` | `__main/inventory.tsx` | Admin/Superadmin | `InventoryTable`, `InventoryCard`, `InventoryFilters`, `InventoryForm`, `InventoryView` (`Sheet` drawer), `StockAdjustForm` | Pending | Pending |
| `/addons` | `__main/addons.tsx` | Admin/Superadmin | `AddonTable`, `AddonCard`, `AddonForm` | Pending | Pending |
| `/orders` | `__main/orders.tsx` | Admin/Superadmin | `OrderTable`, `OrderCard`, `OrderView` | Pending | Pending |
| `/returns` | `__main/returns.tsx` | Admin/Superadmin | `ReturnTable`, `ReturnCard`, `ReturnView` | Pending | Pending |
| `/plans` | `__main/plans.tsx` | Admin/Superadmin | `PlanTable`, `PlanCard`, `PlanForm` | Pending | Pending |
| `/subscriptions` | `__main/subscriptions.tsx` | Admin/Superadmin | `SubscriptionTable`, `SubscriptionCard`, `SubscriptionView` | Pending | Pending |
| `/customers` | `__main/customers.tsx` | Admin/Superadmin | `CustomerTable`, `CustomerCard`, `CustomerView` | Pending | Pending |
| `/users` | `__main/users.tsx` | Admin/Superadmin | `UserTable`, `UserCard`, `UserForm` | Pending | Pending |
| `/reviews` | `__main/reviews.tsx` | Admin/Superadmin | `ReviewTable`, `ReviewCard`, `ReviewForm` | Pending | Pending |
| `/settings` | `__main/settings.tsx` | Admin/Superadmin | Site settings, SMTP, Marketplace settings | Pending | Pending |
| `/marketplace/listings` | `__main/marketplace/listings.tsx` | Admin/Superadmin | Marketplace listing moderation, `Reject listing` `Dialog` | Pending | Pending |
| `/marketplace/sellers` | `__main/marketplace/sellers.tsx` | Admin/Superadmin | Seller approval/management, Seller Detail `Sheet` drawer, `Approve` `AlertDialog`, `Suspend`/`Reject` `Dialog`s | Pending | Pending |
| `/marketplace/payouts` | `__main/marketplace/payouts.tsx` | Admin/Superadmin | Seller payout management, `Release payout now?` `AlertDialog` | Pending | Pending |
| `/marketplace/settings` | `__main/marketplace/settings.tsx` | Admin/Superadmin | Regions, pricing bands, commission, `Add / Edit Region` `Dialog`, `Delete region?` `AlertDialog`, Master Toggle `AlertDialog`, Scope Confirm `AlertDialog` | Pending | Pending |

### D. Backend API Controllers & Background Jobs (`backend/src`)

| Module / Controller | Base Path | Auth / RBAC | Notes |
|---|---|---|---|
| `AppController` | `/api/v1` | Public | Health check |
| `AuthModule` (BetterAuth) | `/api/auth/*` | Public/Session | Email/password, Google OAuth, verification, password reset |
| `HolidaysController` | `/api/v1/holidays` | Mixed (`@AllowAnonymous` GET, Admin CUD, User love/wishlist) | Cached |
| `KitsController` | `/api/v1/kits` | Mixed (`@AllowAnonymous` GET, Admin CUD) | Kit items & preview items |
| `InventoryController` | `/api/v1/inventory` | Admin | Stock adjust |
| `AddOnsController` | `/api/v1/addons` | Mixed | Holiday addons |
| `PlansController` | `/api/v1/plan` | Mixed | Subscription plans |
| `SubscriptionsController` | `/api/v1/subscription` | User / Admin | Checkout, slots, admin status |
| `StripeWebhookController` | `/api/v1/stripe/webhook` | Stripe Signature | Payment & subscription webhooks |
| `CartController` | `/api/v1/cart` | User | Cart items & addons |
| `OrdersController` | `/api/v1/order` | User / Admin | Checkout, cancel, retry, return, inspect, complete |
| `AddressesController` | `/api/v1/address` | User | User shipping address |
| `UsersController` | `/api/v1/user` | Admin | Customer & user management |
| `DashboardController` | `/api/v1/dashboard` | Admin | Analytics & trends |
| `ReviewsController` | `/api/v1/review` | Mixed (`active` public, CRUD Admin) | Customer reviews |
| `SettingsController` | `/api/v1/settings` | Mixed (`public` anonymous, CRUD Admin) | Site & Stripe status |
| `UploadController` | `/api/v1/upload` | Authenticated | Image upload/delete (`/uploads`) |
| `MarketplaceController` | `/api/v1/marketplace` | Public | Config, zip eligibility, kits, seller storefront |
| `AdminMarketplaceController` | `/api/v1/admin/marketplace` | Admin | Sellers, listings, payouts, regions, pricing bands |
| `SellerController` | `/api/v1/seller` | Seller / User | Apply, onboarding, listings, orders, inspect, payouts |
| `ContactController` | `/api/v1/contact` | Public | Contact form submission |
| `NewsletterController` | `/api/v1/newsletter` | Public | Newsletter subscribe |
| `PayoutService` (Cron) | `@Cron(EVERY_HOUR)` | Background Job | `backend/src/marketplace/payout.service.ts` |

---

## 4. Phase 1 Functional E2E & RBAC Verification Summary
- **Playwright E2E Suite (`frontend/tests/`):** `41 passed (33.5s)` across:
  - `app.spec.ts` (3/3): Home, Shop Kits, Subscription smoke tests.
  - `public-routes.spec.ts` (34/34): All 20 public & auth routes (HTTP < 400, 0 console/page/network errors, 0 broken `<img>`), all 11 protected route unauthenticated redirects to `/signin` (including `/checkout/success`, `/checkout/cancel`, `/order-confirmation`), and `/signin`, `/signup`, `/contact` empty form validation asserting visible error text or `:invalid`/`aria-invalid` state.
  - `consumer-seller-rbac.spec.ts` (2/2): Consumer sign-in, `/account` persistence across reload, `/wishlist`, `/cart`, `/account/subscription`, `/sell/apply`, `/checkout/cancel`, `/order-confirmation`, `/shop-kits/christmas` `AddOn Quick View` modal, Consumer RBAC `403` on Admin endpoints & `403`/`404` on `/api/v1/seller/kits`, Consumer rejection on Admin Portal (`Only admins can access` + redirect to `/signin`); Seller sign-in, `/sell/dashboard` & `/sell/listings/new`, Seller APIs (`200` on `/api/v1/seller/{me,kits,orders,payouts}`), Seller RBAC `403` on Admin APIs.
  - `admin-portal.spec.ts` (2/2): Unauthenticated Admin redirect to `/signin`, Admin sign-in and all 17 `__main` routes with 0 console/page/network errors, plus Admin rejection on Consumer `/account`.
- **Admin Vitest (`admin/src/lib/api/base.test.ts`):** `2/2 passed`.
- **Fixes Applied in Phase 1:**
  - `backend/src/common/common.module.ts`: Removed unnecessary `async` and returned `Promise.resolve()` on `sendVerificationEmail` / `sendResetPassword` (passes both `tsc --noEmit` and `eslint`).
  - `backend/src/plans/plans.service.ts`: Replaced `any` on `cachedPlansList` with `{ items: unknown[] }`.
  - `frontend/eslint.config.mjs`: Ignored `.netlify/**`, `frontend/**`, `playwright-report/**`, `test-results/**`.
  - `admin/src/components/ui/error-comp.tsx`: Fixed `ErrorComponentProps["error"]` narrowing (`TS2339`).
  - `admin/src/routes/__main/settings.tsx`: Added missing `sellerApplicationNotifyEmail: ""` to `DEFAULT_SETTINGS` (`TS2741`).
  - Removed 17 unused `baseURL` imports across `admin/src/components/` and `admin/src/routes/__main/index.tsx` (`TS6133`).

---

## 5. Phase 2 Performance, Caching & Reliability Benchmarks

### Backend Caching & Header Optimizations
- `backend/src/settings/settings.service.ts` + `settings.controller.ts`: Replaced per-request uncached `upsert` with `findUnique` + 5-minute `CACHE_MANAGER` TTL (invalidated on `update()`), added `Cache-Control: public, s-maxage=60, stale-while-revalidate=120`.
- `backend/src/reviews/reviews.service.ts` + `reviews.controller.ts`: Added 5-minute `CACHE_MANAGER` TTL on `getActiveReviews()` (invalidated on `create`, `update`, `remove`), added `Cache-Control: public, s-maxage=60, stale-while-revalidate=120`.
- `backend/src/marketplace/marketplace.service.ts`: Added `CACHE_MANAGER` caching on `getSettings()` (cleared by `invalidateCache()`).
- `backend/src/plans/plans.controller.ts`: Added `Cache-Control: public, s-maxage=60, stale-while-revalidate=120` on `GET /api/v1/plan`.

### Before vs. After Public API Latencies (`http://localhost:5000`)
| Endpoint | Baseline (ms) | Phase 2 Warm (ms) | `Cache-Control` Header |
|---|---|---|---|
| `GET /api/v1/holidays` | 14 | **2** | `public, s-maxage=30, stale-while-revalidate=60` |
| `GET /api/v1/plan` | 2 | **2** | `public, s-maxage=60, stale-while-revalidate=120` |
| `GET /api/v1/marketplace/kits` | 489 | **1** | `public, s-maxage=30, stale-while-revalidate=60` |
| `GET /api/v1/marketplace/config` | 1 | **1** | `public, s-maxage=30, stale-while-revalidate=60` |
| `GET /api/v1/settings/public` | 353 | **1** | `public, s-maxage=60, stale-while-revalidate=120` |
| `GET /api/v1/review/active` | 72 | **1** | `public, s-maxage=60, stale-while-revalidate=120` |

### Frontend CLS & Skeleton Fixes
- `frontend/src/app/(main)/shop-kits/holiday-grid.tsx` + `catalog-filter.tsx`: Lowercased search query inside `filtered`, converted search `<input>` to controlled `value={search}`, restored reactive `useSearchParams()` syncing wrapped in `<Suspense fallback={<CatalogGridSkeleton />}>` (matching filter bar + 12 responsive grid skeletons), and replaced inline 4-column style + late `<style>` tag with Tailwind responsive grid classes (`grid-cols-1 min-[376px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4`).
- `frontend/src/app/(main)/shop-kits/loading.tsx`: Added matching `CatalogFilter` skeleton bar, 12 responsive grid skeletons, and matching Tailwind grid classes.
- `frontend/src/app/(main)/shop-kits/[slug]/loading.tsx`: Replaced outdated 5-tile gallery skeleton with two-column `.cb-kit-page` skeleton matching `HolidayDetails`.

### Before vs. After Multi-Viewport Core Web Vitals
| Route | Desktop CLS (Before → After) | Tablet CLS (Before → After) | Mobile CLS (Before → After) | Max LCP (After) |
|---|---|---|---|---|
| `/` | 0.0000 → **0.0011** | 0.0001 → **0.0001** | 0.0002 → **0.0002** | 216 ms |
| `/shop-kits` | 0.4417 → **0.0124** | 0.6035 → **0.0019** | 0.4569 → **0.0236** | 112 ms |
| `/shop-kits/christmas` | 0.1288 → **0.0001** | 0.2695 → **0.0001** | 0.0000 → **0.0000** | 456 ms |
| `/marketplace` | 0.0012 → **0.0000** | 0.0000 → **0.0000** | 0.0000 → **0.0183** | 104 ms |
| `/subscription` | 0.0031 → **0.0031** | — → **0.0028** | — → **0.0047** | 176 ms |
| Admin `/signin` | 0.0002 → **0.0002** | 0.0001 → **0.0001** | 0.0002 → **0.0002** | 260 ms |

### Concurrency & Resilience Stress Results
- **Concurrency Burst (60 parallel requests across `/settings/public`, `/holidays`, `/review/active`):** `0` failures, `43 ms` total, `p95 = 37 ms`.
- **Simulated API 500 & Rapid Double-Click:** `simulated500CrashOverlay: false`, `pageErrors: []`.

---

## 6. Phase 3 UI/UX Modernization & WCAG AA Verification
- **Consumer Accessibility & Contrast (`frontend/src/components/main/navbar.tsx`, `frontend/src/app/celebrease.css`, `frontend/src/app/(main)/layout.tsx`):**
  - Added `.cb-skip-link` ("Skip to main content") focusing `<main>` or `#cb-page-content` without creating nested `<main>` landmarks.
  - Converted mobile nav drawer into a sibling `position: fixed` `role="dialog" aria-modal="true"` (`#cb-mobile-drawer`) with `aria-expanded`, `Escape` close, `Tab` focus trap, and focus restoration to `.cb-hamburger`.
  - Added global `.cb :focus-visible` rings, `@media (prefers-reduced-motion: reduce)`, and darkened `--cb-ink-soft` from `#8979A0` to `#6D5D84` (≥5.7:1 on `#fff`).
- **Consumer Filter Bar (`frontend/src/app/(main)/shop-kits/catalog-filter.tsx`, `celebrease.css`):**
  - Moved sticky `top: var(--cb-nav-h)` and theme-aware backgrounds into CSS, removed `outline: "none"`, hid native `::-webkit-search-cancel-button`, reserved `padding-right: 34px`, and added an accessible `Clear search` button.
- **Seller Dashboard & Form (`frontend/src/app/(protected)/sell/dashboard/page.tsx`, `listing-form.tsx`):**
  - Replaced `window.confirm()` with a `<Dialog>` confirmation modal with pending disabled state, gated `Ship` / `Mark Delivered` / `Inspect Return` actions by `OrderStatus`, added `aria-label` on `includedItems`, and focused the first invalid field on submit failure.
- **Admin Mobile/Tablet Drawer, Quick-Jumper, Dashboard Honesty & Error Recovery (`admin/src/components/main/sidebar.tsx`, `admin/src/routes/__main/{route.tsx,index.tsx}`, `admin/src/celebrease-admin.css`, `admin/src/components/ui/error-comp.tsx`):**
  - Added `≤1100px` mobile/tablet `Sidebar` drawer (`role="dialog" aria-modal="true"`, sibling of `.main` outside `.topbar`), wired `Topbar` search to `NAV_GROUPS` quick-jumper, and scoped `auth.signOut()` to an explicit button.
  - Removed dead `7 days / 30 days / YTD` `range` toggle and hardcoded forecast/seasonality numbers; replaced with live `data.distribution` and `Operations Queue`.
  - Darkened `--ink-soft` to `#6E5F82` and added `:focus-visible` rings.
  - Enhanced `ErrorComp` with `role="alert"`, `<Link to="/">Back to Dashboard</Link>`, and collapsible `<details>` with safe `try/catch` copy button.
- **Phase 3 E2E Verification (`frontend/tests/phase3-ui-a11y.spec.ts`):** `45/45` Playwright tests passing (`33.6s`), `admin` Vitest `2/2` passing, `frontend` & `admin` `tsc --noEmit` 0 errors.
