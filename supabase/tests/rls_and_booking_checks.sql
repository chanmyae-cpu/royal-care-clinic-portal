-- Royal Care Clinic — SQL Verification Queries (Non-destructive sanity checks)
-- Verify extension availability, exclusion constraints, and RLS enforcement flags.

SELECT extname FROM pg_extension WHERE extname IN ('pgcrypto', 'btree_gist');

SELECT conname, contype
FROM pg_constraint
WHERE conrelid = 'public.appointments'::regclass
  AND contype = 'x';

SELECT relname, relrowsecurity
FROM pg_class
WHERE relnamespace = 'public'::regnamespace
  AND relkind = 'r'
  AND relname IN (
    'profiles',
    'patients',
    'specialties',
    'doctors',
    'doctor_schedules',
    'schedule_exceptions',
    'appointments',
    'notifications',
    'clinic_settings',
    'staff_invitations',
    'audit_logs'
  )
ORDER BY relname;
