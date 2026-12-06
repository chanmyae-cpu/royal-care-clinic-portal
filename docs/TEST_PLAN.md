# Test Plan — Royal Care Clinic

## 1. Test Pyramid
1. **Unit Tests (Vitest — `tests/unit/`)**:
   - 20-minute slot generator (working hours, breaks, holidays, clinic closures, past times, active vs cancelled appointments).
   - `Asia/Yangon` timezone formatting & date boundary transitions (late evening UTC vs next-day Yangon).
   - Cancellation deadline policy checks.
   - RBAC matrix & route guard logic.
   - Zod schemas (registration, booking, cancellation, schedule, clinic settings).
   - i18n parity & Myanmar Unicode verification (`messages/en.json` vs `messages/my.json`, ensuring zero missing keys and zero Zawgyi sequences).
2. **PostgreSQL Integration Tests (Vitest + PGlite — `tests/integration/`)**:
   - Executes real SQL migrations (`supabase/migrations/*`) and `supabase/seed.sql` against real PostgreSQL engine (via PGlite or Postgres connection).
   - Verifies registration trigger forces `patient` role regardless of signup metadata.
   - Verifies concurrent / duplicate booking attempts are rejected by exclusion constraint.
   - Verifies cancellation changes status to `cancelled` and releases the slot for immediate re-booking.
   - Verifies RLS & RPC ownership guards prevent cross-patient and cross-doctor access.
3. **End-to-End Tests (Playwright — `tests/e2e/`)**:
   - Public homepage, doctor search, specialty filter, doctor profile, EN <-> မြန်မာ language switch + persistence across reload.
   - Mobile (`390x844`), tablet (`768x1024`), desktop (`1280x800`) layout checks with zero horizontal overflow.
   - Patient registration (verifying role lock), login, 20-min slot selection, booking confirmation, double-booking error & slot refresh, cancellation & released slot reappearing.
   - Doctor login, own schedule isolation, working hours / time-off updates.
   - Staff login, patient search, walk-in booking, check-in, completion, cancellation.
   - Admin login, doctor/specialty management, staff invitation flow, clinic settings, reports, and audit logs.
   - Access control negative tests (patient cannot reach `/admin`, `/staff`, `/doctor`; staff cannot reach `/admin`; unauthenticated user redirected to `/login`).

## 2. Release Quality Gates
- `pnpm typecheck` (`tsc --noEmit`) — 0 errors
- `pnpm lint` (ESLint) — 0 errors
- `pnpm test:unit` & `pnpm test:integration` — 100% pass
- `pnpm test:e2e` — 100% pass
- `pnpm build` (`next build`) — clean production build
