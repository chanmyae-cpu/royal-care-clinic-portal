export type RoleType = 'PATIENT' | 'DOCTOR' | 'STAFF' | 'ADMIN';
export type VisitMode = 'IN_CLINIC' | 'VIDEO';
export type SlotStatus = 'AVAILABLE' | 'FILLING_FAST' | 'BOOKED' | 'BLOCKED';
export type AppointmentStatus =
  | 'BOOKED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'CANCELLED';

export interface ClinicMeta {
  clinic_name: string;
  city: string;
  address: string;
  timezone: string;
  current_time_mmt: string;
  current_date_mmt: string;
  hours: string;
  opening_time?: string;
  closing_time?: string;
  slot_duration_minutes?: number;
  cancel_cutoff_hours?: number;
  reception_hotline: string;
  total_specialists: number;
  total_open_slots_today: number;
  available_dates: string[];
  db_engine?: string;
  demo_login_enabled?: boolean;
}

export interface SlotOut {
  slot_time: string;
  status: SlotStatus;
  block_reason?: string | null;
}

export interface DoctorOut {
  id: string;
  name: string;
  specialty: string;
  credentials: string;
  experience_years: number;
  languages: string[];
  room_number: string;
  supports_in_clinic: boolean;
  supports_video: boolean;
  fee_mmk: number;
  bio: string;
  symptoms_tags: string[];
  work_start?: string;
  work_end?: string;
  break_start?: string | null;
  break_end?: string | null;
  working_days?: number[];
  slot_duration_minutes?: number;
  is_active?: boolean;
  is_holiday_on_date?: boolean;
  holiday_reason?: string | null;
  next_available_date: string | null;
  next_available_time: string | null;
  open_slots_count: number;
  slots: SlotOut[];
}

export interface DoctorsDirectoryResponse {
  meta: ClinicMeta;
  doctors: DoctorOut[];
}

export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  role: RoleType;
  doctor_id: string | null;
  patient_number?: string | null;
  is_active?: boolean;
}

export interface AuthResponse {
  access_token: string;
  token_type: 'bearer';
  user: UserProfile;
}

export interface AppointmentOut {
  id: number;
  booking_code: string;
  patient_number: string;
  doctor_id: string;
  doctor_name: string;
  doctor_specialty: string;
  doctor_credentials: string;
  room_number: string;
  fee_mmk: number;
  slot_date: string;
  slot_time: string;
  duration_minutes?: number;
  visit_mode: VisitMode;
  status: AppointmentStatus;
  patient_name: string;
  patient_phone: string;
  patient_email: string;
  reason: string;
  clinical_note: string;
  cancel_reason: string;
  is_walk_in: boolean;
  created_at: string;
  updated_at: string;
  can_self_cancel: boolean;
  cancel_token?: string | null;
}

export interface CreateAppointmentPayload {
  doctor_id: string;
  slot_date: string;
  slot_time: string;
  visit_mode: VisitMode;
  patient_name: string;
  patient_phone: string;
  patient_email: string;
  reason: string;
}

export interface StaffCreateAppointmentPayload extends CreateAppointmentPayload {
  is_walk_in?: boolean;
}

export interface StaffUpdateAppointmentPayload {
  doctor_id?: string;
  slot_date?: string;
  slot_time?: string;
  visit_mode?: VisitMode;
  reason?: string;
  clinical_note?: string;
  status?: Exclude<AppointmentStatus, 'CANCELLED'>;
}

export interface StaffKPIs {
  total_bookings: number;
  remaining_queue: number;
  completed_visits: number;
  open_slots: number;
}

export type StaffRowState =
  | 'AVAILABLE'
  | 'BOOKED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'BLOCKED';

export interface StaffScheduleRow {
  slot_key: string;
  doctor_id: string;
  doctor_name: string;
  doctor_specialty: string;
  room_number: string;
  fee_mmk: number;
  slot_date: string;
  slot_time: string;
  state: StaffRowState;
  appointment?: AppointmentOut | null;
  block_reason?: string | null;
}

export interface StaffScheduleResponse {
  date: string;
  kpis: StaffKPIs;
  rows: StaffScheduleRow[];
}

export interface RevealPhoneResponse {
  appointment_id: number;
  booking_code: string;
  patient_phone: string;
}

export interface AuditLogEntry {
  id: number;
  timestamp_mmt: string;
  actor_email: string;
  actor_name: string;
  actor_role: string;
  action: string;
  target_ref: string;
  details: string;
}

export interface PatientAccessSummary {
  patient_number: string;
  account_active: boolean;
  has_account: boolean;
  total_bookings: number;
  active_bookings: number;
  last_visit_date: string | null;
}

export interface SecurityStatusResponse {
  db_engine: string;
  db_status_message: string;
  environment: string;
  demo_login_enabled: boolean;
  protections: string[];
}

export interface SpecialtyOut {
  id: string;
  name_en: string;
  name_my: string;
  is_active: boolean;
}

export interface DoctorHolidayOut {
  id: number;
  doctor_id: string;
  holiday_date: string;
  reason: string;
  created_by: string;
  created_at: string;
}

export interface NotificationPreferenceOut {
  target_date: string;
  enabled: boolean;
  appointment_count: number;
  doctors_summary: string[];
}

export interface NotificationItemOut {
  id: number;
  target_date: string;
  booking_code: string | null;
  title: string;
  message: string;
  kind: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationsOverviewResponse {
  default_enabled: boolean;
  date_preferences: NotificationPreferenceOut[];
  notifications: NotificationItemOut[];
  unread_count: number;
}

export interface CalendarDaySummary {
  date: string;
  open_slots_count: number;
  booked_count: number;
  checked_in_count: number;
  completed_count: number;
  cancelled_count: number;
  is_holiday: boolean;
  holiday_reason: string | null;
  reminder_enabled: boolean;
  appointments: AppointmentOut[];
}

export interface CalendarMonthResponse {
  month: string;
  today_mmt: string;
  days: CalendarDaySummary[];
}

export interface ClinicSettingsOut {
  clinic_name: string;
  city: string;
  address: string;
  reception_hotline: string;
  timezone: string;
  opening_time: string;
  closing_time: string;
  slot_duration_minutes: number;
  cancel_cutoff_hours: number;
  notifications_default_on: boolean;
}

export interface AdminOverviewResponse {
  total_doctors: number;
  active_doctors: number;
  total_patients: number;
  active_patients: number;
  total_staff: number;
  total_appointments: number;
  booked_count: number;
  checked_in_count: number;
  completed_count: number;
  cancelled_count: number;
  no_show_count: number;
  by_specialty: Array<{
    specialty: string;
    total: number;
    completed: number;
    cancelled: number;
  }>;
  by_doctor: Array<{
    doctor_id: string;
    name: string;
    specialty: string;
    total: number;
    completed: number;
    cancelled: number;
  }>;
}

export interface SelectedSlotTarget {
  doctor: DoctorOut;
  slotDate: string;
  slotTime: string;
}
