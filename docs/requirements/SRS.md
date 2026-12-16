# Software Requirements Specification (SRS)
## Royal Care Clinic — Bilingual Clinic Management & Appointment Booking System

**Version:** 1.0  
**Target Environment:** Royal Care Clinic, Chanayethazan Township, Mandalay, Myanmar  
**Default Timezone:** `Asia/Yangon` (MMT, UTC+06:30)  
**Supported Languages:** English (`EN`) and Myanmar (`မြန်မာ`, Unicode)

---

## Executive Summary

This consolidated Software Requirements Specification governs **Royal Care Clinic**, a bilingual outpatient scheduling and clinic operations platform serving **Patients**, **Doctors**, **Front-Desk Staff/Receptionists**, and **Clinic Administrators** in Mandalay, Myanmar.

The architecture pairs a clean React + TypeScript bilingual interface (supporting Light & Dark mode, 12-hour `AM`/`PM` MMT scheduling, a visual calendar, per-date notification reminder toggles, and calm spatial interaction) with a hardened FastAPI + relational SQL backend enforcing **20-minute consultation intervals**, serialized atomic double-booking protection, strict four-role access control (`RBAC`), and `PT-XXXX` patient identity privacy.

---

## Specification Document Index

| Document | File | Purpose |
| --- | --- | --- |
| **01** | [01_PROJECT_OVERVIEW.md](./01_PROJECT_OVERVIEW.md) | Clinic context, problem statement, measurable objectives, scope summary |
| **02** | [02_STAKEHOLDER_REQUIREMENTS.md](./02_STAKEHOLDER_REQUIREMENTS.md) | Stakeholder groups, needs, detailed role boundaries (4 roles) |
| **03** | [03_FUNCTIONAL_REQUIREMENTS.md](./03_FUNCTIONAL_REQUIREMENTS.md) | Functional requirements `FR-001`–`FR-046` grouped across `FR-01`–`FR-17` |
| **04** | [04_NON_FUNCTIONAL_REQUIREMENTS.md](./04_NON_FUNCTIONAL_REQUIREMENTS.md) | Security, Performance, Usability, Reliability, Availability, Compatibility, Maintainability, Localization (`NFR-001`–`NFR-021`) |
| **05** | [05_BUSINESS_RULES.md](./05_BUSINESS_RULES.md) | Business rules `BR-001`–`BR-016`, 20-minute slot algorithm & worked table, conflict behavior |
| **06** | [06_ROLE_PERMISSION_MATRIX.md](./06_ROLE_PERMISSION_MATRIX.md) | Role-Permission Matrix across `PATIENT`, `DOCTOR`, `STAFF`, `ADMIN` |
| **07** | [07_USER_STORIES.md](./07_USER_STORIES.md) | Role-organized user stories `US-001`–`US-018` with acceptance criteria |
| **08** | [08_DATA_REQUIREMENTS.md](./08_DATA_REQUIREMENTS.md) | Required entities, ownership, sensitivity classes, EMR/payment exclusion boundaries |
| **09** | [09_PROJECT_SCOPE_AND_CONSTRAINTS.md](./09_PROJECT_SCOPE_AND_CONSTRAINTS.md) | Release 1.0 scope, excluded modules, variance notes, MoSCoW distribution |
| **10** | [10_OPEN_QUESTIONS.md](./10_OPEN_QUESTIONS.md) | Open Questions Requiring Stakeholder Approval (`OQ-001`–`OQ-012`) |
| **11** | [11_REQUIREMENTS_TRACEABILITY.md](./11_REQUIREMENTS_TRACEABILITY.md) | End-to-end Traceability Matrix (`TS-001`–`TS-011`) and SRS audit findings |

---

## High-Level System Highlights

1. **Four-Role Privilege Isolation:**
   - **Patients (`PATIENT`):** Book open 20-min slots, view/reschedule/cancel own visits (`RCC-XXXX`), inspect visual calendar, toggle per-date notification reminders `ON`/`OFF`.
   - **Doctors (`DOCTOR`):** Strict `doctor_id` queue isolation, anonymized `PT-XXXX` patient view, calendar, permitted break/holiday management, visit completion notes.
   - **Staff (`STAFF`):** Daily/weekly/monthly front-desk coordination, walk-in bookings, check-ins, documented cancellations, audited emergency phone lookup, patient access revocation.
   - **Administrator (`ADMIN`):** Privileged governance over doctor/staff accounts, specialty taxonomy, working schedules/holidays, clinic opening hours/policies, reports, and immutable audit logs.
2. **20-Minute Scheduling Determinism:** Slots calculate continuously from working windows minus breaks, holidays, blocked holds, active locks, and elapsed MMT times (`Asia/Yangon`).
3. **Privacy by Default (`PT-XXXX`):** Real patient identities stay confidential; queues and audit trails coordinate strictly through non-sequential `PT-XXXX` IDs and `RCC-XXXX` booking references.
4. **Natural Bilingual Craft & Authentic Clinic Presence:** Full English and natural Myanmar Unicode phrasing, working Light/Dark modes, clinic brand intro with humanitarian healthcare quotes, and consistent medical reception copy.

---

## Implementation Readiness & Recommended Phases

Based on the audit in [11_REQUIREMENTS_TRACEABILITY.md](./11_REQUIREMENTS_TRACEABILITY.md):
1. **Priority 1 (Core Integrity):** Introduce `ADMIN` 4th role, dynamic 20-minute doctor working schedules/breaks/holidays engine, and `clinic_settings` persistence in backend DB.
2. **Priority 2 (Core User Workflows):** Add `/api/notifications` + per-date notification preference toggle endpoints and visual calendar queries across all 4 roles.
3. **Priority 3 (Clinic Experience & Copy Polish):** Rebuild Intro with Royal Care Clinic logo, mission statement, verified Red Cross / nursing quote, smooth living motion, interactive visual calendar view, date Notification `ON`/`OFF` tab, Admin management workspace, and remove all placeholder/prototype wording across UI/translations.
4. **Priority 4 (Verification):** Extend automated security pentest (`backend/tests/test_security_pentest.py`) to verify `ADMIN` RBAC boundaries, 20-minute slot exclusivity, and notification scoping, then pass strict TypeScript and Vite builds.
