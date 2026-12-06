# 10 — Open Questions Requiring Stakeholder Approval

**Document ID:** `RCC-SRS-10`  
**Rule:** Whenever clinic policy has not been formally ratified by the Clinic Owner / Medical Director, uncertainty is explicitly documented here rather than invented as permanent business law.

---

## Open Questions Registry

| ID | Topic | Question Requiring Approval | Current Baseline Assumption (If Any) | Impacted Requirements |
| --- | --- | --- | --- | --- |
| `OQ-001` | Patient Verification | Is email or OTP verification mandatory before a newly registered patient can log in and book an appointment? | Baseline allows immediate booking upon signup (`FR-001`) pending SMTP/SMS setup. | `FR-001`, `FR-003` |
| `OQ-002` | Cancellation Cutoff | What exact minimum lead time before the appointment must a patient respect to cancel online (e.g., `2 hours`, `12 hours`, `24 hours`, or anytime prior)? | Baseline codebase currently enforces **2 hours** in `Asia/Yangon` prior to `slot_start`. | `FR-020`, `BR-009`, `FR-042` |
| `OQ-003` | Patient Self-Rescheduling | Should patients be allowed to directly reschedule an active booking online, or must rescheduling after a certain window go through reception staff? | Baseline allows single-click atomic reschedule prior to same cutoff policy; needs formal confirmation. | `FR-022`, `BR-015` |
| `OQ-004` | Doctor Schedule Approval | Should doctors directly activate schedule changes, break edits, and time off immediately, or should doctors submit requests requiring Administrator approval? | Baseline allows Admin full edit and proposes doctor holiday/break submission with optional admin override. | `FR-016`, `FR-017`, `OBD-02` |
| `OQ-005` | Walk-In Accounts | Are reception walk-in patients booked solely as quick desk records (`PT-XXXX` without login credentials), or should reception auto-generate portal claims for them? | Walk-in creates an anonymized `PT-XXXX` + pass code (`RCC-XXXX`) immediately; portal credential optional. | `FR-029`, `US-012` |
| `OQ-006` | Multiple Doctors per Specialty | Can multiple specialists belong to the same specialty concurrently (e.g., two Cardiologists), and can a doctor hold a secondary sub-specialty? | Yes—existing catalog has 2 Cardiologists and 2 General Medicine physicians (`doc-1`/`doc-7`, `doc-6`/`doc-8`). Single primary specialty assumed unless sub-specialties approved. | `FR-011`, `FR-012` |
| `OQ-007` | Configurable Duration | May Administrators change consultation length per doctor (e.g., `15m`/`30m`), or must all doctors remain locked to the global clinic default (`20 minutes`)? | Global default (`clinic_settings.slot_duration_minutes = 20`) with Admin configurability proposed. | `FR-015`, `FR-042`, `BR-001` |
| `OQ-008` | External Notification Delivery | Beyond in-app notifications & date reminder tabs, will the clinic adopt local SMS (Myanmar telecom) or SMTP email alerts in a later phase? | Release 1 provides in-app alerts + persistent per-date `ON`/`OFF` toggles (`FR-031`, `FR-032`); SMS/SMTP deferred until gateway credentials exist. | `FR-031`..`FR-033` |
| `OQ-009` | Video Consultation Scope Variance | Section 12 excludes Video Consultations from initial scope unless approved, while existing workspace code supports selecting `"VIDEO"` vs `"IN_CLINIC"`. Should Video option be kept as a reception/remote callback tag or hidden for Release 1? | Flagged for Clinic Owner confirmation; keep backend schema clean while aligning UI toggle to stakeholder decision. | `FR-008`, `FR-018` |
| `OQ-010` | Clinic Operating Hours & Branches | Exact official daily hours (`08:00 AM – 08:00 PM MMT` vs `09:00 AM – 08:00 PM MMT`), public holiday closures (e.g., Thingyan), and confirmation of single-branch operation in Mandalay? | Baseline assumes single Chanayethazan Mandalay clinic, configurable in Admin Settings. | `FR-042`, `FR-017` |
| `OQ-011` | Date Notification Lead Time | When a user leaves Notification Reminder `ON` for an appointment date, how early should reminders trigger (e.g., 24h before, morning 7:00 AM MMT, and/or 1 hour before)? | Configurable Admin default recommended (`morning of appointment` + `in-app alert`). | `FR-031`, `FR-032` |
| `OQ-012` | Emergency Staff PII Access | When reception unlocks a masked phone number (`reveal-phone`) or Administrator inspects accounts, should Patients see an audit indicator in their own security notice? | All phone reveals append immutable `audit_logs` rows visible to Admin & Staff compliance view. | `FR-027`, `FR-044` |
