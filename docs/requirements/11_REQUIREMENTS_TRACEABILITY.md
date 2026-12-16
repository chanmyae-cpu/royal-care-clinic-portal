# 11 — Requirements Traceability Matrix & Specification Audit

**Document ID:** `RCC-SRS-11`

---

## 1. End-to-End Traceability Matrix

| Stakeholder Need | FR / NFR / BR IDs | User Story | Acceptance Verification Criteria | Test Scenario |
| --- | --- | --- | --- | --- |
| `STK-01` Safe patient account creation | `FR-001`, `FR-007`, `NFR-001`, `BR-008` | `US-006` | Self-signup locks role to `PATIENT`, assigns unique `PT-XXXX`, hashes password via PBKDF2. | `TS-001` Attempt role injection in `/api/auth/register` -> role forced to `PATIENT` or rejected. |
| `STK-01..04` Secure 4-role authentication | `FR-002`, `FR-005`, `FR-006`, `NFR-002`, `NFR-003` | `US-007`, `US-015` | Wrong passwords trigger 5-attempt lockout; deactivated users fail immediately; logout kills `jti`. | `TS-002` Verify brute-force `429`, `jti` revocation `401`, and cross-role `403`. |
| `STK-01` Specialist search without PII leak | `FR-012`, `FR-013`, `FR-014`, `NFR-007` | `US-001` | Filters by name, specialty, open-slot toggle cleanly; public payload contains zero patient fields. | `TS-003` Query `GET /api/doctors` -> verify zero patient PII + valid filtering. |
| `STK-02/04` Standardized 20-minute scheduling | `FR-015`, `FR-016`, `FR-017`, `BR-001`, `BR-004` | `US-008`, `US-017` | Working hours minus breaks & holidays produce deterministic 20-min steps (e.g., `09:00..10:40`). | `TS-004` Set `09:00–11:00` schedule + break -> assert exact 6 slots / excluded break slots. |
| `STK-01/03` Zero double booking | `FR-018`, `FR-029`, `BR-002`, `BR-003`, `NFR-012` | `US-002`, `US-012` | Two concurrent requests for same 20-min slot produce one `201` and one `409 Conflict`. | `TS-005` Parallel booking contention test + past slot rejection test. |
| `STK-01/03` Cancellation releases slot | `FR-020`, `FR-021`, `BR-009`, `BR-010` | `US-005`, `US-013` | Valid cancellation sets `active_slot_lock=NULL` & restores open slot; completed/past stay closed. | `TS-006` Cancel `BOOKED` slot -> reappears open; try cancelling `COMPLETED` -> rejected. |
| `STK-01..04` Visual appointment calendar | `FR-023`, `FR-034`, `FR-035`, `FR-036` | `US-003`, `US-008`, `US-011` | Calendar highlights booked/open dates in MMT; day selection scopes strictly to role permissions. | `TS-007` Inspect month grid & select date across Patient, Doctor (`doc-1`), Staff, and Admin. |
| `STK-01..03` Date Notification `ON`/`OFF` tab | `FR-031`, `FR-032`, `FR-033`, `BR-014` | `US-004`, `US-010` | Toggling reminder per date persists cleanly; cancelling/booking adds role-scoped in-app alert. | `TS-008` Toggle date preference `ON`/`OFF` -> reload and assert persistence; book/cancel -> alert appears. |
| `STK-01/02/03` Patient privacy redaction (`PT-XXXX`) | `FR-027`, `FR-028`, `NFR-004`, `BR-011` | `US-006`, `US-013`, `US-014` | Doctor & Staff receive `Patient #PT-XXXX`; staff search rejects real-name oracle; phone reveal writes audit log. | `TS-009` Automated PII redaction, name search 0-result check, and revocation `401` pentest. |
| `STK-04` Admin onboarding, config & reporting | `FR-008`, `FR-009`, `FR-011`, `FR-030`, `FR-037`, `FR-038`, `FR-042` | `US-015`..`US-018` | Only `ADMIN` accesses `/api/admin/*`; adds doctors/staff/specialties, updates settings, views analytics. | `TS-010` Staff/Doctor calling `/api/admin/stats` returns `403`; Admin CRUD succeeds and logs audit. |
| `STK-01..04` Bilingual `EN` / `မြန်မာ` & human copy | `FR-040`, `FR-041`, `FR-043`, `FR-046`, `NFR-020`, `NFR-021` | `US-006`, `US-010` | Natural Myanmar clinical labels render with proper line-height, 12h AM/PM MMT times, and authentic medical reception copy. | `TS-011` Switch `EN`/`မြန်မာ` across all views + verify zero untranslated keys and authentic clinic copy. |

---

## 2. Requirements Specification Audit & Gap Review

Before moving from specification to implementation, all 11 preceding documents were audited against Section 17 quality checks:

| Audit Check Category | Audit Result & Findings | Resolution Applied in This SRS |
| --- | --- | --- |
| **Missing Role Coverage** | **Gap Found in Current App:** Current app has `PATIENT`, `DOCTOR`, and `STAFF` (3 roles), missing explicit `ADMIN` 4th role (`FR-006`, `FR-007`, `FR-008`, `FR-011`, `FR-030`, `FR-042`). | Documented complete 4-role model (`PATIENT`, `DOCTOR`, `STAFF`, `ADMIN`) across `02_`, `03_`, `06_` and queued implementation step for Phase 2. |
| **Appointment Interval Conflict** | **Gap Found in Current App:** Current `catalog.py` seeds coarse 60/90-min times (e.g. `11:00 -> 14:00`), whereas SRS `BR-001`/`FR-015` mandates exact **20-minute slot intervals** generated from working hours minus breaks/holidays. | Standardized 20-minute interval generation rule + `09:00–11:00` worked table in `05_BUSINESS_RULES.md` and queued backend alignment. |
| **Scope Conflict (`VIDEO` Consultations)** | **Conflict Identified:** Formal SRS Section 12 excludes Video Consultations unless approved, while existing workspace code supports `supports_video` and `visit_mode = "VIDEO"`. | Explicitly flagged as `OBD-04` (`05_BUSINESS_RULES.md`), `09_PROJECT_SCOPE_AND_CONSTRAINTS.md`, and `OQ-009` (`10_OPEN_QUESTIONS.md`). |
| **Missing Features Requested by Clinic Owner** | **Gaps Found:** Current app lacks (a) Clinic goal, logo & humanitarian Red Cross / nursing quotes in Intro, (b) Visual monthly/weekly appointment calendar, (c) Notification reminder `ON`/`OFF` tab by date, and (d) removal of placeholder or prototype phrasing (`Live Sync`, prototype mentions). | Captured explicitly in `FR-023`, `FR-031`, `FR-032`, `FR-043`, `FR-046` and scheduled into Phase 2 frontend/backend upgrades. |
| **Ambiguous Policies Not Yet Ratified** | Cancellation cutoff hours (`2h` vs other), direct patient rescheduling permission, doctor self-approval of leave vs admin approval, and external SMS/email gateway remain unconfirmed. | Separated cleanly into `10_OPEN_QUESTIONS.md` (`OQ-001..OQ-012`)—zero unverified policies treated as permanent business facts. |
| **Duplicate / Overlapping Requirements Check** | Checked `FR-001`..`FR-046` against `NFR-001`..`NFR-021`: clear split preserved between functional behaviors (`FR`), quality/security properties (`NFR`), and policy invariants (`BR`). | Zero duplicate IDs; cross-referenced in Traceability Matrix above. |
