# Product Requirements Document — Royal Care Clinic

## 1. Overview
**Royal Care Clinic** (`royal-care-clinic`) is a bilingual (English / Myanmar Unicode) clinic management and 20-minute doctor appointment booking web application designed for a clinic operating in Myanmar (`Asia/Yangon`, UTC+06:30 default timezone).

### Workspace Note
Inspection of `C:\Users\Admin\.gemini\antigravity\scratch\` confirmed a pre-existing FastAPI + Vite prototype inside `scratch\royal-care-clinic`. To preserve all existing user work untouched, this Next.js + Supabase production implementation is housed cleanly in `C:\Users\Admin\.gemini\antigravity\scratch\royal-care-clinic-nextjs` (with `package.json` name `royal-care-clinic` and target private GitHub repository `royal-care-clinic`).

## 2. Target User Personas & Core Goals
| Role | Core Goals |
| --- | --- |
| **Patient** | Browse doctors & specialties, check real-time 20-minute slot availability in `Asia/Yangon`, book/reschedule/cancel own appointments within policy, manage own profile, receive bilingual notifications, switch `EN` / `မြန်မာ` anytime. |
| **Doctor** | Review today's & upcoming assigned appointments, manage weekly working schedule & break windows, request/register time off, update permitted profile info, mark completed/no-show for assigned appointments. |
| **Receptionist / Clinic Staff** | Monitor daily/weekly/monthly clinic queues, search patients, create appointments on behalf of patients or walk-ins, check in patients, manage appointment statuses & cancellations with reasons, view clinic-wide schedules. |
| **Clinic Administrator / Owner** | Full administrative control over doctors, staff invitations & role assignments, medical specialties, clinic-wide holidays/closures, clinic settings (`Asia/Yangon`, slot duration, cancellation window, opening hours, contact details), clinic reports/analytics, and immutable audit logs. |

## 3. Functional Scope & Non-Goals
### In Scope
- Bilingual UI (`en` and `my` Myanmar Unicode via `next-intl` + persisted preference without logging out).
- Public portal: Home, About, Doctors Directory, Medical Specialties, Doctor Profiles, Contact, Privacy Policy, Terms of Service, Login, Patient Self-Registration.
- Dedicated authenticated role portals under `/[locale]/patient/*`, `/[locale]/doctor/*`, `/[locale]/staff/*`, `/[locale]/admin/*`.
- Server-enforced RBAC + Supabase PostgreSQL Row Level Security (RLS).
- Deterministic 20-minute slot generation respecting working days, hours, breaks, existing appointments, doctor holidays/time-off, clinic closures, and current clinic time.
- Atomic PostgreSQL double-booking prevention (GiST exclusion constraint + transactional advisory lock RPC).
- Bilingual in-app notification stream with Supabase Realtime subscription support.
- Automated unit, PostgreSQL integration, and Playwright E2E test suites.

### Out of Scope (v1)
- Clinical diagnosis, electronic medical records (EMR), prescriptions, or unnecessary sensitive medical history storage (privacy-by-minimization).
- External SMS/email gateway delivery without verified provider credentials (staff/doctor invitations generate secure token links surfaced to admin and stored hashed in Postgres; email delivery is documented as an optional integration).
- Online payment processing.

## 4. Technical Risks & Mitigations
| Risk | Impact | Mitigation |
| --- | --- | --- |
| Concurrent booking race conditions | Double-booked doctor slot | PostgreSQL `btree_gist` partial exclusion constraint on `(doctor_id, tstzrange(starts_at, ends_at, '[)'))` + transaction advisory lock in `book_appointment_atomic` RPC. |
| Timezone drift (`UTC` vs `Asia/Yangon`) | Slots generated on wrong day or shifted by 6.5 hours | Store `timestamptz` in UTC, convert explicitly using `Asia/Yangon` (`Intl.DateTimeFormat` / Postgres `AT TIME ZONE`) in shared date-time module and SQL RPCs. |
| Privilege escalation on registration | User submits `role: 'admin'` from browser | Public registration hardcodes `patient`; DB trigger enforces `patient` on signup; role promotion only via verified admin action / hashed invitation token. |
| `next-intl` + Supabase cookie conflicts in `proxy.ts` | Session dropped on locale redirect | Run `next-intl` first, pass `intlResponse` through mutable `supabaseResponse`, and copy cookies onto redirects. |
| Myanmar script clipping / Zawgyi leakage | Unreadable labels | Load Google Font `Noto Sans Myanmar` with generous line height (`1.75`) and validate Unicode-only messages in tests. |
| Missing Supabase credentials in fresh dev environment | App crashes on start | Graceful unconfigured status banner on public pages, `.env.example` with placeholders, PGlite SQL test suite + E2E HTTP test harness. |
