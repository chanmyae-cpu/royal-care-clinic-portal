# System Architecture — Royal Care Clinic

## 1. High-Level Stack
- **Framework**: Next.js 16 (App Router, React 19, TypeScript strict mode)
- **Styling & UI**: Tailwind CSS v4 CSS-first `@theme`, shadcn/ui (`new-york` conventions), Lucide icons
- **Localization**: `next-intl` v4 with `[locale]` dynamic routing (`en`, `my`) and `messages/en.json`, `messages/my.json`
- **Backend & API**: Next.js Server Components, Server Actions (`src/features/*/actions.ts`), and Route Handlers (`src/app/api/**`)
- **Validation**: Shared Zod v4 schemas (`src/lib/validations/**`) integrated with React Hook Form (`@hookform/resolvers`) and validated identically on the server
- **Database, Auth & Realtime**: Supabase (PostgreSQL + Auth + RLS + Realtime) via `@supabase/ssr` and `@supabase/supabase-js`
- **Testing**: Vitest (unit & SQL integration) + Playwright (end-to-end)

## 2. Request & Security Boundary Flow
1. **Edge / Proxy (`src/proxy.ts`)**:
   - Executes `next-intl` middleware (`createMiddleware(routing)`) to resolve locale (`en` or `my`) and preserve `NEXT_LOCALE` cookie.
   - Refreshes Supabase SSR auth cookies using `createServerClient` (`getAll`/`setAll`) and validates user identity via `supabase.auth.getUser()`.
   - Blocks unauthenticated access to `/[locale]/patient/*`, `/[locale]/doctor/*`, `/[locale]/staff/*`, `/[locale]/admin/*`, redirecting to `/[locale]/login` while preserving cookies.
2. **Server Components & Layouts (`src/app/[locale]/*`)**:
   - Each role layout (`patient/layout.tsx`, `doctor/layout.tsx`, `staff/layout.tsx`, `admin/layout.tsx`) calls `requireRole([...])` on the server (`src/lib/auth/session.ts`) before rendering any UI or querying data.
   - Role mismatch redirects cleanly to the user's authorized portal home (or `/login` if inactive).
3. **Server Actions & Route Handlers**:
   - Every mutation validates session (`supabase.auth.getUser()`), verifies profile `role` and `is_active` from PostgreSQL, validates payload with Zod, checks rate limit (`src/lib/security/rate-limit.ts`), and delegates critical transactional state transitions (booking, cancellation, rescheduling, status updates, invitations) to PostgreSQL RPCs or RLS-guarded queries.
   - `SUPABASE_SERVICE_ROLE_KEY` is restricted exclusively to `src/lib/supabase/admin.ts` (server-only, never imported in client bundles) and used strictly for admin user creation / invitation provisioning and server-side audit tasks.
4. **PostgreSQL + RLS**:
   - Every table enforces Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`).
   - Even if an API bug occurred, PostgreSQL RLS and `SECURITY DEFINER` RPC guards prevent patients from viewing other patients' rows or doctors from viewing other doctors' schedules/appointments.

## 3. Directory Structure
```text
royal-care-clinic-nextjs/
├── public/
│   ├── images/
│   └── logo/royal-care-logo.svg
├── messages/
│   ├── en.json
│   └── my.json
├── src/
│   ├── app/
│   │   ├── api/                 # Route handlers (health, slots, appointments, auth, admin)
│   │   └── [locale]/
│   │       ├── (public)/        # Home, about, doctors, specialties, contact, privacy, terms
│   │       ├── (auth)/          # Login, register, invite acceptance
│   │       ├── patient/         # Patient portal pages
│   │       ├── doctor/          # Doctor portal pages
│   │       ├── staff/           # Staff portal pages
│   │       └── admin/           # Admin portal pages
│   ├── components/
│   │   ├── ui/                  # Design system primitives
│   │   ├── layout/              # Public navbar/footer & role portal shell
│   │   ├── shared/              # Logo, language switcher, calendar, status badges, skeletons
│   │   ├── patient/             # Patient booking flow & dashboard widgets
│   │   ├── doctor/              # Schedule editor, time-off & appointment views
│   │   ├── staff/               # Queue desk, check-in, walk-in & patient search
│   │   └── admin/               # Doctor/staff/specialty CRUD, clinic settings, audit logs, reports
│   ├── features/                # Domain queries & server actions separated from UI
│   │   ├── authentication/
│   │   ├── appointments/
│   │   ├── doctors/
│   │   ├── patients/
│   │   ├── schedules/
│   │   ├── notifications/
│   │   └── administration/
│   ├── lib/
│   │   ├── supabase/            # client.ts, server.ts, admin.ts, env.ts
│   │   ├── auth/                # session.ts, guards.ts
│   │   ├── permissions/         # rbac.ts (single source of truth role matrix)
│   │   ├── validations/         # Zod schemas
│   │   ├── date-time/           # Asia/Yangon helpers & 20-min slot calculation engine
│   │   ├── security/            # rate-limit.ts, tokens.ts
│   │   └── utils/               # cn.ts, format.ts
│   ├── hooks/                   # Realtime notifications & client helpers
│   ├── i18n/                    # routing.ts, request.ts, navigation.ts
│   ├── types/                   # Domain & database TypeScript types
│   ├── config/                  # Clinic defaults, navigation configs
│   └── proxy.ts                 # Next.js 16 proxy (next-intl + Supabase SSR)
├── supabase/
│   ├── migrations/
│   ├── seed.sql
│   └── tests/
├── docs/
└── tests/
    ├── unit/
    ├── integration/
    └── e2e/
```

## 4. Environment Variables
- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase public anon key (safe for browser, governed by RLS)
- `SUPABASE_SERVICE_ROLE_KEY`: Server-only privileged key (NEVER prefixed with `NEXT_PUBLIC_`)
- `NEXT_PUBLIC_APP_URL`: Canonical base URL (e.g., `http://localhost:3000`)
- `CLINIC_DEFAULT_TIMEZONE`: Fallback clinic timezone (`Asia/Yangon`)
