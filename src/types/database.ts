export type UserRole = "patient" | "doctor" | "staff" | "admin";
export type LocaleCode = "en" | "my";
export type AppointmentStatus = "confirmed" | "cancelled" | "completed" | "no_show";
export type BookingSource = "online" | "staff" | "walk_in";
export type ExceptionType = "holiday" | "time_off" | "clinic_closure" | "custom_hours";
export type InvitationStatus = "pending" | "accepted" | "revoked" | "expired";

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  preferred_language: LocaleCode;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PatientRow {
  id: string;
  profile_id: string;
  patient_reference: string;
  date_of_birth: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface SpecialtyRow {
  id: string;
  slug: string;
  name_en: string;
  name_my: string;
  description_en: string;
  description_my: string;
  icon_name: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface DoctorRow {
  id: string;
  profile_id: string;
  specialty_id: string;
  slug: string;
  qualification_en: string;
  qualification_my: string;
  bio_en: string;
  bio_my: string;
  consultation_info_en: string;
  consultation_info_my: string;
  languages_spoken: string[];
  avatar_url: string | null;
  is_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface DoctorScheduleRow {
  id: string;
  doctor_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  break_start: string | null;
  break_end: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ScheduleExceptionRow {
  id: string;
  doctor_id: string | null;
  exception_date: string;
  start_time: string | null;
  end_time: string | null;
  exception_type: ExceptionType;
  reason: string;
  created_by: string | null;
  created_at: string;
}

export interface AppointmentRow {
  id: string;
  booking_reference: string;
  patient_id: string;
  doctor_id: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  booking_source: BookingSource;
  reason: string | null;
  cancellation_reason: string | null;
  cancelled_by: string | null;
  cancelled_at: string | null;
  checked_in_at: string | null;
  completed_at: string | null;
  rescheduled_from_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  type: string;
  title_en: string;
  title_my: string;
  message_en: string;
  message_my: string;
  related_appointment_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface OpeningHourEntry {
  open: string | null;
  close: string | null;
  closed: boolean;
}

export type ClinicOpeningHours = Record<
  "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday",
  OpeningHourEntry
>;

export interface ClinicSettingsRow {
  id: string;
  singleton_key: boolean;
  clinic_name_en: string;
  clinic_name_my: string;
  clinic_timezone: string;
  appointment_duration_minutes: number;
  cancellation_deadline_hours: number;
  booking_advance_days: number;
  clinic_opening_hours: ClinicOpeningHours;
  contact_address_en: string;
  contact_address_my: string;
  contact_phone: string;
  contact_email: string;
  notifications_enabled: boolean;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface StaffInvitationRow {
  id: string;
  email: string;
  full_name: string;
  invited_role: Exclude<UserRole, "patient">;
  specialty_id: string | null;
  token_hash: string;
  status: InvitationStatus;
  invited_by: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  actor_role: UserRole | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}
