# Entity Relationship Diagram — Royal Care Clinic

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 identity"
    PROFILES ||--o| PATIENTS : "patient profile"
    PROFILES ||--o| DOCTORS : "doctor profile"
    SPECIALTIES ||--o{ DOCTORS : "categorizes"
    DOCTORS ||--o{ DOCTOR_SCHEDULES : "weekly shifts"
    DOCTORS ||--o{ SCHEDULE_EXCEPTIONS : "holidays / time-off"
    PATIENTS ||--o{ APPOINTMENTS : "books"
    DOCTORS ||--o{ APPOINTMENTS : "attends"
    PROFILES ||--o{ APPOINTMENTS : "created_by / cancelled_by"
    APPOINTMENTS ||--o| APPOINTMENTS : "rescheduled_from"
    PROFILES ||--o{ NOTIFICATIONS : "receives"
    APPOINTMENTS ||--o{ NOTIFICATIONS : "triggers"
    PROFILES ||--o{ STAFF_INVITATIONS : "invited_by"
    SPECIALTIES ||--o{ STAFF_INVITATIONS : "optional specialty"
    PROFILES ||--o{ AUDIT_LOGS : "actor"

    PROFILES {
        uuid id PK
        text full_name
        text email UK
        text phone
        user_role role
        locale_code preferred_language
        boolean is_active
    }
    PATIENTS {
        uuid id PK
        uuid profile_id FK
        text patient_reference UK
        date date_of_birth
    }
    SPECIALTIES {
        uuid id PK
        text slug UK
        text name_en
        text name_my
        boolean is_active
    }
    DOCTORS {
        uuid id PK
        uuid profile_id FK
        uuid specialty_id FK
        text slug UK
        boolean is_available
    }
    DOCTOR_SCHEDULES {
        uuid id PK
        uuid doctor_id FK
        smallint day_of_week
        time start_time
        time end_time
        time break_start
        time break_end
        boolean is_active
    }
    SCHEDULE_EXCEPTIONS {
        uuid id PK
        uuid doctor_id FK
        date exception_date
        time start_time
        time end_time
        exception_type exception_type
        text reason
    }
    APPOINTMENTS {
        uuid id PK
        text booking_reference UK
        uuid patient_id FK
        uuid doctor_id FK
        timestamptz starts_at
        timestamptz ends_at
        appointment_status status
        text booking_source
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        text title_en
        text title_my
        boolean is_read
    }
    CLINIC_SETTINGS {
        uuid id PK
        text clinic_timezone
        integer appointment_duration_minutes
        integer cancellation_deadline_hours
    }
    STAFF_INVITATIONS {
        uuid id PK
        text email
        user_role invited_role
        text token_hash UK
        invitation_status status
    }
    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        text action
        text entity_type
        jsonb details
    }
```
