# CeleBrease Autonomous Audit Decision Log

**Branch:** `audit/full-regression-perf-ui`  
**Started:** 2026-12-29  

---

## Decision 001: Local Test Environment & Data Safety Protocol (Phase 0)
- **Context:** Root `.env` contains the active Neon `DATABASE_URL`, whereas `backend/.env` had a stale `DATABASE_URL` causing `28P01` auth failure on local backend startup. Also, `frontend/next.config.ts` inlines `NEXT_PUBLIC_APP_SERVER` at build time.
- **Decision:** Run the local backend on port `5000` using root `.env`'s `DATABASE_URL` and local auth/CORS env vars (`CLIENT=http://localhost:4000,http://localhost:4003`), build `frontend` with `NEXT_PUBLIC_APP_SERVER=http://localhost:5000` on port `4000`, and build `admin` with `VITE_APP_SERVER=http://localhost:5000` on port `4003`. For write/E2E tests, create isolated test records (or clean up created test users/records) and never run destructive commands against existing data.
- **Rationale:** Ensures 100% real full-stack local E2E testing without mutating or destroying existing database records and without pushing to `main`.
