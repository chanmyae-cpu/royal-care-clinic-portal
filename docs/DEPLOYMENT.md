# Deployment & Configuration Guide — Royal Care Clinic

## 1. Prerequisites
- Node.js 20+ (tested on Node 26)
- `pnpm` 10+
- A Supabase project (PostgreSQL 15+, Auth, Realtime enabled)
- Hosting platform supporting Next.js App Router (e.g., Vercel or Docker/Node host)

## 2. Environment Variables
Copy `.env.example` to `.env.local` and configure:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-secret-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
CLINIC_DEFAULT_TIMEZONE=Asia/Yangon
```
> **Security Rule**: Never expose `SUPABASE_SERVICE_ROLE_KEY` to client components or commit `.env.local`.

## 3. Supabase Database Setup
1. Apply migrations in order via Supabase Dashboard SQL Editor or Supabase CLI (`supabase db push`):
   - `supabase/migrations/202612060001_initial_schema.sql`
   - `supabase/migrations/202612060002_rls_policies.sql`
   - `supabase/migrations/202612060003_booking_engine_rpc.sql`
2. Enable Realtime replication on `appointments` and `notifications` tables in Supabase Dashboard (`Database > Replication`).
3. Optional development synthetic seed:
   - Run `supabase/seed.sql` (contains synthetic specialties, doctors, schedules, clinic settings, and sample appointments using synthetic test accounts — never real patient data).
   - Or run `pnpm db:seed-auth` with `SUPABASE_SERVICE_ROLE_KEY` to provision synthetic demo login accounts in Supabase Auth for `admin`, `staff`, `doctor`, and `patient`.

## 4. Production Build & Start
```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm start
```

## 5. GitHub CI/CD Workflow
`.github/workflows/ci.yml` executes `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm test:unit`, `pnpm test:integration`, and `pnpm build` on push and pull requests.
