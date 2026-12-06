# 01 — Project Overview

**Document ID:** `RCC-SRS-01`  
**Project:** Royal Care Clinic — Bilingual Clinic Management & Appointment Booking System  
**Location / Default Timezone:** Mandalay, Myanmar (`Asia/Yangon`, MMT, UTC+06:30)  
**Supported Languages:** English (`EN`) and Myanmar (`မြန်မာ`, Unicode)

---

## 1. Project Background

**Royal Care Clinic** is a specialist outpatient clinic located in Chanayethazan Township, Mandalay, Myanmar. Daily clinical operations require coordinating specialist consultation schedules across multiple medical departments, managing online patient bookings and walk-in desk registrations, safeguarding personal patient identity, and offering clear bilingual communication in both **English** and **Myanmar Unicode** for local patients, doctors, front-desk receptionists, and clinic owners.

Historically, outpatient scheduling handled via phone calls or paper registers produces double-booked timeslots, unclear doctor break/holiday visibility, difficulty filtering available doctors by symptom or specialty, and privacy risks when patient personal details sit unmasked in shared reception views.

---

## 2. Problem Statement

Without a unified, role-separated bilingual web system:
1. **Double-Booking & Schedule Drift:** Two patients or a walk-in visitor and an online patient can accidentally be promised the same specialist slot.
2. **Inconsistent Slot Granularity:** Unstandardized consultation windows cause waiting-room bottlenecks and unpredictable wait times. Fixed, standardized **20-minute appointment intervals** are needed to schedule specialists predictably.
3. **Privacy Exposure:** Doctors and front-desk personnel need to coordinate queue flow and verify arrivals without unnecessary exposure of patient personal names in public directories or general staff screens.
4. **Language & Accessibility Barriers:** Healthcare software written purely in English or via awkward machine translation creates friction for Myanmar-speaking patients and clinic staff.
5. **Fragmented Role Visibility:** Patients, doctors, front-desk receptionists, and clinic administrators lack tailored views—each role needs strictly scoped access, clear visual calendars, and timely date-based appointment notifications.

---

## 3. Project Objectives

| Objective ID | Objective | Measurable Outcome |
| --- | --- | --- |
| `OBJ-01` | **Centralize Bilingual Scheduling** | Provide 100% English and natural Myanmar Unicode navigation, slot labels, forms, manuals, and status messaging across all four roles. |
| `OBJ-02` | **Guarantee Zero Double Booking** | Enforce 20-minute specialist slot generation, break/holiday exclusion, and atomic database slot locking in `Asia/Yangon` time. |
| `OBJ-03` | **Enforce Privacy-First Role Boundaries** | Assign anonymized Patient Numbers (`PT-XXXX`) for clinical/reception queue coordination while reserving full legal identity viewing for the patient and authorized administrative compliance needs. |
| `OBJ-04` | **Provide Visual Clarity & Reminders** | Equip users with a visual calendar view to inspect appointments across dates and an explicit date-based notification opt-in/opt-out control. |
| `OBJ-05` | **Enable Full Administrative Governance** | Provide an authenticated Administrator portal to manage doctor onboarding, staff provisioning, specialties, clinic operating hours, policies, reports, and immutable audit trails. |

---

## 4. Key Stakeholders Summary

| Stakeholder Group | Description | Primary Interest |
| --- | --- | --- |
| **Patients** | Registered clinic patients seeking specialist care in Mandalay | Fast specialist search, clear 20-min open slots, visual booking calendar, date reminders, privacy protection |
| **Doctors** | Attending medical specialists across clinic departments | Accurate daily/upcoming calendar, control over breaks/time off, assigned patient queue by `PT-XXXX`, concise visit notes |
| **Clinic Staff / Receptionists** | Front-desk coordinators managing arrivals and phone inquiries | Daily/weekly/monthly schedule visibility, walk-in booking, check-in workflow, audited emergency contact access |
| **Clinic Administrator / Owner** | Executive clinic management & system owner | Doctor/staff account provisioning, specialty setup, operating hours & cancellation policy governance, analytics, audit review |

---

## 5. High-Level Scope Summary

### Included in Scope
- Centralized web platform supporting **4 user roles** (`PATIENT`, `DOCTOR`, `STAFF`, `ADMIN`).
- Complete **English & Myanmar (`မြန်မာ`)** bilingual interface with Myanmar Unicode compliance.
- Specialist directory searchable by doctor name, medical specialty, and real-time availability.
- Standardized **20-minute appointment slot generation** governed by doctor schedules, breaks, holidays, and time off, defaulting to `Asia/Yangon`.
- Interactive **Visual Calendar** for browsing schedules and inspecting appointments across dates.
- **Notification Management & Date Reminder Toggle** (`ON`/`OFF` per appointment date + in-app booking/cancellation/schedule alerts).
- Server-enforced RBAC, public registration restricted exclusively to `PATIENT`, immutable operational audit logs, and clinic analytics.

### Excluded from Initial Scope (Unless Explicitly Approved)
- Online payment gateway processing and invoicing.
- Full Electronic Medical Records (EMR), clinical diagnoses repository, and e-prescriptions.
- Pharmacy dispensing and inventory control.
- Laboratory sample tracking and insurance claims.
- Multi-branch clinic federation.
- *(See [09_PROJECT_SCOPE_AND_CONSTRAINTS.md](./09_PROJECT_SCOPE_AND_CONSTRAINTS.md) and [10_OPEN_QUESTIONS.md](./10_OPEN_QUESTIONS.md) regarding existing Video Consultation metadata variance.)*
