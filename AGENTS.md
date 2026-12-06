# AGENTS.md — Royal Care Clinic Engineering Rules

## Project Identity
- **Application**: Royal Care Clinic (`royal-care-clinic`)
- **Stack**: Next.js 16 (App Router) + React 19 + TypeScript (strict) + Tailwind CSS v4 + shadcn/ui + next-intl + Supabase (PostgreSQL, Auth, RLS, Realtime) + Zod + React Hook Form + Vitest + Playwright + pnpm.
- **Default Clinic Timezone**: `Asia/Yangon` (UTC+06:30).

## Non-Negotiable Architecture & Security Rules
1. **Server-Enforced RBAC**: Never trust `role`, `userId`, or `status` from the browser. Every protected page, Server Action, Route Handler, and SQL RPC validates the authenticated user via `supabase.auth.getUser()` and verifies `profiles.role` and `profiles.is_active` in PostgreSQL.
2. **Public Registration Lock**: Public self-registration only creates `patient` accounts. `doctor`, `staff`, and `admin` accounts must be provisioned or invited by an authenticated `admin`.
3. **Service Role Isolation**: `SUPABASE_SERVICE_ROLE_KEY` may ONLY be imported inside `src/lib/supabase/admin.ts` (`import "server-only"`). Never reference it in client components or `NEXT_PUBLIC_` variables.
4. **Double-Booking Prevention**: Slot availability and bookings must always be re-verified server-side and enforced at the database layer via `book_appointment_atomic` and PostgreSQL `btree_gist` exclusion constraints (`no_overlapping_doctor_appointments`).
5. **Bilingual & Unicode Hygiene**: Every user-facing string (navigation, labels, buttons, validation messages, statuses, empty/error states, dialogs, notifications) must come from `messages/en.json` and `messages/my.json`. Always use proper Myanmar Unicode (`Noto Sans Myanmar`), never Zawgyi.
6. **Privacy & Data Minimization**: Patients only access their own records; doctors only access appointments assigned to them. Do not collect unnecessary medical history or diagnosis fields. Use only synthetic data for seeds and tests.
7. **Code Quality**: Keep business logic in `src/features/` and `src/lib/`, separate from presentation components in `src/components/`. Avoid `any`, duplicate logic, and unvalidated inputs.

## Verification Commands
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:unit`
- `pnpm test:integration`
- `pnpm test:e2e`
- `pnpm build`

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
