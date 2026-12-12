# Royal Care Clinic (`royal-care-clinic`)

A production-structured, bilingual (**English** / **Myanmar Unicode**) clinic management and **20-minute** doctor appointment booking platform built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, **next-intl**, and **Supabase (PostgreSQL, Auth, RLS, Realtime)**.

Default clinic timezone: **`Asia/Yangon`** (`UTC+06:30`).

---

## 1. Key Capabilities

- **Bilingual English & Myanmar Unicode (`EN` / `မြန်မာ`)**:
  - Powered by `next-intl` with separate translation catalogs (`messages/en.json`, `messages/my.json`).
  - Visible language switcher across public and authenticated portals, persisted without logging users out or changing roles.
  - Configured with `Inter` (English) and `Noto Sans Myanmar` (Myanmar Unicode — zero Zawgyi).
- **Four Server-Enforced Roles (RBAC + PostgreSQL RLS)**:
  - **Patient (`/patient/*`)**: Self-registration (locked to `patient` role), browse/filter doctors, book 20-minute slots, view upcoming & past appointments, cancel/reschedule within clinic cutoff policy, view bilingual notifications, update profile & language preference.
  - **Doctor (`/doctor/*`)**: View assigned appointments & calendar only (strict isolation from other doctors), manage weekly shifts & break windows, toggle availability, register time off / holidays, update permitted profile details, mark appointments completed/no-show.
  - **Clinic Staff (`/staff/*`)**: Daily & full clinic calendar/queues, patient search (`RCC-PT-XXXXXX`), book on behalf of patients, walk-in registration & booking, check-in management, completion/no-show/cancellation management.
  - **Clinic Administrator / Owner (`/admin/*`)**: Full clinic control — manage doctors, invite staff/doctors/admins via hashed invitation tokens, manage bilingual medical specialties, configure clinic timezone/slot duration/cancellation deadline/opening hours/contact info, manage clinic closures, view analytics reports & audit logs.
- **20-Minute Appointment Engine & Double-Booking Prevention**:
  - Deterministic slot generation respects working days, working hours, break times, doctor holidays/time-off, clinic closures, booked intervals, and current clinic time (`Asia/Yangon`).
  - Atomic booking RPC (`book_appointment_atomic`) acquires transaction advisory locks and is backed by PostgreSQL `btree_gist` exclusion constraints (`no_overlapping_doctor_appointments`) so concurrent double-booking is impossible at the database level.
  - Cancelling an appointment immediately releases the slot for other patients.

---

## 2. Project Structure

```text
royal-care-clinic-nextjs/
├── ERD_AND_SQL.md         # Single combined Mermaid ERD + complete runnable PostgreSQL/Supabase SQL
├── docs/                  # PRD, Architecture, Database, ERD, RBAC, Booking Logic, Test Plan, Deployment
├── messages/              # en.json & my.json bilingual Unicode catalogs
├── public/logo/           # Royal Care Clinic crown + medical cross SVG logo
├── scripts/               # Optional synthetic Supabase Auth seeder
├── src/
│   ├── app/               # Next.js App Router ([locale]/(public|auth|patient|doctor|staff|admin) & /api)
│   ├── components/        # Reusable UI primitives, layouts, shared widgets & role components
│   ├── config/            # Clinic defaults & per-role navigation config
│   ├── features/          # Server Actions & database queries separated from UI
│   ├── hooks/             # Supabase Realtime subscription hook
│   ├── i18n/              # next-intl routing, request, navigation
│   ├── lib/               # Supabase SSR/admin clients, auth guards, RBAC, Yangon date/slot engine, Zod, rate limit
│   ├── types/             # Strict TypeScript database & domain types
│   └── proxy.ts           # Next.js 16 proxy (next-intl + Supabase SSR session guard)
├── supabase/
│   ├── migrations/        # PostgreSQL schema, RLS policies & atomic booking RPCs
│   ├── seed.sql           # Synthetic specialties & clinic default config
│   └── tests/             # SQL verification checks
└── tests/
    ├── unit/              # Vitest unit tests (slot math, Asia/Yangon, RBAC, Zod, i18n Unicode parity)
    ├── integration/       # Vitest + PGlite real PostgreSQL migration, RPC, exclusion & RLS tests
    └── e2e/               # Playwright browser E2E suite (desktop + mobile)
```

---

## 3. Prerequisites & Installation

- **Node.js** 20+
- **pnpm** 10+
- A **Supabase** project (or local PostgreSQL / Supabase instance for live auth & persistence)

```bash
pnpm install
```

---

## 4. Environment Configuration

Copy `.env.example` to `.env.local` and supply your Supabase project credentials:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-public-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-secret-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
CLINIC_DEFAULT_TIMEZONE=Asia/Yangon
```

> **Security**: Never commit `.env.local` or expose `SUPABASE_SERVICE_ROLE_KEY` in client-side code.

---

## 5. Database Setup (Supabase PostgreSQL)

> **Combined ERD + SQL Reference**: See [ERD_AND_SQL.md](ERD_AND_SQL.md) for the full visual Mermaid Entity Relationship Diagram and complete runnable SQL in one single file (or run [supabase/setup_all.sql](supabase/setup_all.sql) directly in Supabase SQL Editor).

1. Apply the SQL migrations in order via Supabase SQL Editor or `supabase db push` (or run `supabase/setup_all.sql` in one shot):
   - `supabase/migrations/202612060001_initial_schema.sql`
   - `supabase/migrations/202612060002_rls_policies.sql`
   - `supabase/migrations/202612060003_booking_engine_rpc.sql`
   - `supabase/migrations/202612120004_security_hardening.sql`
2. Apply synthetic seed specialties and default settings:
   - `supabase/seed.sql`
3. Optional: Provision synthetic test accounts across all 4 roles using the Supabase Auth Admin API:
   ```bash
   pnpm exec tsx --env-file=.env.local scripts/seed-supabase-auth.ts
   ```
   *(On Windows, you can also run `powershell -ExecutionPolicy Bypass -File .\scripts\setup-supabase.ps1` to configure `.env.local` and run the seeder interactively.)*
4. Enable Supabase Realtime on `public.appointments` and `public.notifications` if live UI refresh across browser tabs is desired.

---

## 6. Running Locally

```bash
pnpm dev
```

Visit `http://localhost:3000` (automatically routes to `/en` or `/my`).

---

## 7. Verification & Tests

```bash
pnpm typecheck          # TypeScript strict verification
pnpm lint               # ESLint (Next.js 16 flat config)
pnpm test:unit          # Unit tests (20-min slot generator, Asia/Yangon math, RBAC, Zod, EN/MY Unicode)
pnpm test:integration   # Real PostgreSQL migration, exclusion constraint, RPC & RLS tests (PGlite)
pnpm test:e2e           # Playwright E2E suite across desktop & mobile viewports
pnpm build              # Production Next.js build
```

---

## 8. Documentation

- **[Combined ERD & Complete SQL (Single File)](ERD_AND_SQL.md)**
- [One-Click Supabase SQL Bundle](supabase/setup_all.sql)
- [PRD](docs/PRD.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database Design](docs/DATABASE.md)
- [ERD](docs/ERD.md)
- [RBAC Matrix](docs/RBAC.md)
- [Appointment Booking Logic](docs/BOOKING_LOGIC.md)
- [Test Plan](docs/TEST_PLAN.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
