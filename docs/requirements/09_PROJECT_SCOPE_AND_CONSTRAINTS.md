# 09 — Project Scope, Constraints, Assumptions & MoSCoW Prioritisation

**Document ID:** `RCC-SRS-09`

---

## 1. Included in Initial Scope (Release 1.0)

- Authenticated user account lifecycle for **4 roles**: `PATIENT`, `DOCTOR`, `STAFF`, `ADMIN`.
- Clinic brand welcome screen featuring clinic logo, mission/goal, and humanitarian healthcare quote (without artificial AI framing).
- Searchable doctor catalog filtered by doctor name, medical specialty, symptom keyword, date, and real-time open slots.
- **20-minute appointment slot engine** driven by doctor working days, working hours, breaks, holidays/time off, and `Asia/Yangon` clock validation.
- Atomic booking lock protection, unique `RCC-XXXX` confirmations, and anonymized Patient ID (`PT-XXXX`) tracking.
- **Visual Calendar** across Patient, Doctor, Staff, and Admin views for inspecting dates and appointments.
- **Per-Date Notification Reminder On/Off Tab** (`ON`/`OFF` per appointment date + in-app booking/cancellation/schedule-change alerts).
- Appointment cancellation, walk-in registration, queue check-in/completion/no-show tracking, and patient access revocation (`STAFF`/`ADMIN`).
- Complete **English (`EN`)** and natural **Myanmar Unicode (`မြန်မာ`)** bilingual experience.
- Administrative portal for doctor/staff onboarding, specialty CRUD, clinic operating settings, summary reports/analytics, and immutable audit logs.

---

## 2. Excluded from Initial Scope (Unless Explicitly Approved)

The following clinical and commercial modules are **outside Release 1.0**:
1. Online payment gateways (KBZPay, WavePay, cards) and automated billing invoices.
2. Clinical diagnosis entry (ICD-10 coding) and consultation charting.
3. Electronic prescriptions (e-Rx) and controlled medication workflows.
4. Full Electronic Medical Records (EMR) and document imaging archives.
5. Pharmacy inventory & dispensing systems.
6. Laboratory order tracking and diagnostic result delivery.
7. Insurance verification and claim submission.
8. Live telemedicine video streaming infrastructure *(see Scope Variance Note below)*.
9. Multi-branch clinic tenancy across different cities/locations.

> **Scope Variance Note (Video Consultation):** Formal SRS Section 12 excludes Video Consultations unless explicitly approved by clinic leadership, whereas the existing prototype codebase includes `supports_video` and `visit_mode = "VIDEO"` options in booking drawers. Tracked as **`OQ-009`** pending owner sign-off (retaining as consultation-type booking tag vs disabling until clinic telemedicine launch).

---

## 3. Possible Future Enhancements (Release 2.0+)

- SMS Gateway & Verified Email OTP notifications (Myanmar local telecom SMS integration).
- Online consultation deposit payments (KBZPay / WavePay / MPU) with webhook reconciliation.
- Telemedicine WebRTC consultation links for remote regional patients outside Mandalay.
- Multi-branch expansion (`Mandalay Main`, `Yangon Branch`, etc.) with branch-scoped schedules.
- Modular EMR / Laboratory & Pharmacy integration under separate medical-record compliance certification.

---

## 4. System Constraints & Assumptions

### Confirmed System Constraints
- **Platform:** Responsive web application compatible with modern desktop and mobile browsers (including Android touch webviews).
- **Timezone:** Single primary location anchored strictly to `Asia/Yangon` (`MMT`, UTC+06:30).
- **Default Interval:** Standard consultation block defaults to `20 minutes` (`BR-001`).
- **Role Governance:** Privileged roles (`DOCTOR`, `STAFF`, `ADMIN`) cannot be self-registered publicly (`BR-008`).
- **Persistence:** Relational ACID storage capable of serialized slot locking (`MySQL 8.0 InnoDB` / `SQLite WAL` dev mode).

### Key Project Assumptions *(Unconfirmed items flagged to `10_OPEN_QUESTIONS.md`)*
- Clinic users have reliable access to modern web browsers supporting Myanmar Unicode (`Pyidaungsu`/`Padauk`/`Noto Sans Myanmar`).
- Initial notifications operate primarily via in-app notification drawers/tabs until clinic leadership procures an SMS gateway or SMTP mail relay (`OQ-008`).
- Doctor appointments on initial rollout remain non-overlapping 20-minute windows (`OQ-007` determines whether Admins may later vary slot length per department).

---

## 5. MoSCoW Prioritisation Matrix

*(Distributed intentionally across Must / Should / Could / Won't so Release 1 stays focused and realistic.)*

| Priority | Feature Set & Requirements | Rationale |
| --- | --- | --- |
| **Must Have** | 4-Role RBAC (`FR-006`, `FR-007`), Public Patient Signup (`FR-001`), Doctor Search & Privacy Directory (`FR-013`, `FR-014`), 20-Min Schedule/Break/Holiday Engine (`FR-015`..`FR-017`), Atomic Booking & Conflict Lock (`FR-018`, `FR-019`, `NFR-012`), Cancellation Slot Release (`FR-020`, `FR-021`), Visual Calendar (`FR-023`), Date Notification `ON`/`OFF` Toggle (`FR-031`), Role Dashboards (`FR-034`..`FR-037`), Clinic Core Settings (`FR-042`), Natural `EN`/`မြန်မာ` Bilingual UI (`FR-040`), `PT-XXXX` Redaction (`FR-027`, `NFR-004`), Immutable Audit Logs (`FR-044`). | Minimum viable safe clinic operation preventing double booking, protecting patient privacy, and enforcing role governance. |
| **Should Have** | Password Recovery Workflow (`FR-003`), Appointment Rescheduling (`FR-022`), In-App Event Notification Feed (`FR-032`), Specialty CRUD (`FR-011`), Patient Access Revocation (`FR-028`), Clinic Statistics & Reports (`FR-038`), Doctor Self Profile & Break Updates (`FR-010`), Language Account Persistence (`FR-041`), Clinic Welcome Intro & Quotes (`FR-043`), Audit Filtering (`FR-045`), Anti-AI Clean Copy Polish (`FR-046`). | High operational value improving daily comfort for patients, staff, and clinic owners. |
| **Could Have** | Admin CSV/Print Analytics Export (`FR-039`), Global Default Notification Policy Presets (`FR-033`), Extended Multi-Week Schedule Templates. | Useful administrative convenience after core operational scheduling and access controls prove stable. |
| **Won't Have (Initial)** | Online Payments, Full EMR / E-Prescriptions / Diagnoses, Pharmacy & Lab Modules, Insurance Claims, Live Video Streaming Gateway, Multi-Branch Federation. | Explicitly deferred out of Release 1.0 unless separately commissioned. |
