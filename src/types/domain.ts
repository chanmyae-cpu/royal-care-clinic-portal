import type {
  AppointmentRow,
  DoctorRow,
  DoctorScheduleRow,
  LocaleCode,
  PatientRow,
  ProfileRow,
  SpecialtyRow,
  UserRole,
} from "./database";

export interface AuthenticatedSession {
  userId: string;
  email: string;
  profile: ProfileRow;
  patientId: string | null;
  patientReference: string | null;
  doctorId: string | null;
}

export interface PublicDoctor {
  id: string;
  slug: string;
  profile_id: string;
  full_name: string;
  is_available: boolean;
  specialty_id: string;
  specialty: Pick<SpecialtyRow, "id" | "slug" | "name_en" | "name_my" | "icon_name">;
  qualification_en: string;
  qualification_my: string;
  bio_en: string;
  bio_my: string;
  consultation_info_en: string;
  consultation_info_my: string;
  languages_spoken: string[];
  avatar_url: string | null;
  schedules: DoctorScheduleRow[];
}

export interface AppointmentSlot {
  startsAtIso: string;
  endsAtIso: string;
  startTimeLocal: string;
  endTimeLocal: string;
  label: string;
}

export interface EnrichedAppointment extends AppointmentRow {
  doctor?: Pick<DoctorRow, "id" | "slug"> & {
    full_name: string;
    specialty_name_en: string;
    specialty_name_my: string;
  };
  patient?: Pick<PatientRow, "id" | "patient_reference"> & {
    full_name: string;
    phone: string | null;
    email: string;
  };
}

export interface ActionResult<T = void> {
  ok: boolean;
  data?: T;
  errorCode?: string;
  errorMessage?: string;
  fieldErrors?: Record<string, string>;
}

export interface RoleNavItem {
  href: string;
  labelKey: string;
  icon:
    | "layout-dashboard"
    | "calendar"
    | "calendar-plus"
    | "clock"
    | "history"
    | "bell"
    | "user"
    | "settings"
    | "stethoscope"
    | "users"
    | "user-plus"
    | "clipboard-check"
    | "bar-chart"
    | "shield-check"
    | "building-2";
}

export type RolePortalPrefix = "/patient" | "/doctor" | "/staff" | "/admin";

export interface NavSectionConfig {
  role: UserRole;
  portalPrefix: RolePortalPrefix;
  items: RoleNavItem[];
}

export interface LocalizedTextPair {
  en: string;
  my: string;
}

export function pickLocalizedText(
  locale: LocaleCode,
  enValue: string,
  myValue: string
): string {
  return locale === "my" && myValue.trim().length > 0 ? myValue : enValue;
}
