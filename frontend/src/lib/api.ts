import type {
  AdminOverviewResponse,
  AppointmentOut,
  AuditLogEntry,
  AuthResponse,
  CalendarMonthResponse,
  ClinicSettingsOut,
  CreateAppointmentPayload,
  DoctorHolidayOut,
  DoctorOut,
  DoctorsDirectoryResponse,
  NotificationPreferenceOut,
  NotificationsOverviewResponse,
  PatientAccessSummary,
  RevealPhoneResponse,
  RoleType,
  SecurityStatusResponse,
  SpecialtyOut,
  StaffCreateAppointmentPayload,
  StaffScheduleResponse,
  StaffUpdateAppointmentPayload,
  UserProfile,
} from '../types/clinic';

const TOKEN_STORAGE_KEY = 'rcc_auth_token_v1';
const GUEST_BOOKINGS_KEY = 'rcc_guest_bookings_v2';

export interface StoredGuestBooking {
  code: string;
  cancelToken: string;
}

export interface StructuredApiDetail {
  code?: string;
  message?: string;
  reception_phone?: string;
  affected_patient?: string;
  booking_code?: string;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  receptionPhone?: string;
  affectedPatient?: string;
  bookingCode?: string;

  constructor(status: number, message: string, structured?: StructuredApiDetail) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = structured?.code;
    this.receptionPhone = structured?.reception_phone;
    this.affectedPatient = structured?.affected_patient;
    this.bookingCode = structured?.booking_code;
  }
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getStoredGuestBookings(): StoredGuestBooking[] {
  try {
    const raw = window.localStorage.getItem(GUEST_BOOKINGS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredGuestBooking =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as StoredGuestBooking).code === 'string' &&
        typeof (item as StoredGuestBooking).cancelToken === 'string'
    );
  } catch {
    return [];
  }
}

export function addStoredGuestBooking(code: string, cancelToken?: string | null): void {
  if (!cancelToken) return;
  const normalized = code.trim().toUpperCase();
  const existing = getStoredGuestBookings().filter((b) => b.code !== normalized);
  try {
    window.localStorage.setItem(
      GUEST_BOOKINGS_KEY,
      JSON.stringify([{ code: normalized, cancelToken }, ...existing].slice(0, 20))
    );
  } catch {
    // Ignore storage errors
  }
}

export function getCancelTokenForCode(code: string): string | undefined {
  const normalized = code.trim().toUpperCase();
  return getStoredGuestBookings().find((b) => b.code === normalized)?.cancelToken;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
    response = await fetch(url, {
      cache: options.cache ?? 'no-store',
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      'Unable to reach Royal Care Clinic server. Confirm the FastAPI backend is running on port 8000.'
    );
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    if (
      response.status === 404 &&
      !API_BASE &&
      typeof window !== 'undefined' &&
      window.location.hostname.endsWith('.github.io')
    ) {
      message =
        'Backend API URL is not linked yet. Deploy backend via render.yaml, add VITE_API_BASE_URL in GitHub Actions Variables, and re-run Deploy GitHub Pages.';
    }
    let structured: StructuredApiDetail | undefined;
    try {
      const data: unknown = await response.json();
      if (data && typeof data === 'object' && 'detail' in data) {
        const detail = (data as { detail: unknown }).detail;
        if (typeof detail === 'string') {
          message = detail;
        } else if (Array.isArray(detail) && detail.length > 0) {
          const first = detail[0] as { msg?: unknown };
          if (first && typeof first.msg === 'string') {
            message = first.msg;
          }
        } else if (detail && typeof detail === 'object') {
          structured = detail as StructuredApiDetail;
          if (structured.message) {
            message = structured.message;
          }
        }
      }
    } catch {
      // Fallback to status message
    }
    throw new ApiError(response.status, message, structured);
  }

  return (await response.json()) as T;
}

export const clinicApi = {
  getDoctors(params: {
    date?: string;
    specialty?: string;
    q?: string;
    availableOnly?: boolean;
  }): Promise<DoctorsDirectoryResponse> {
    const search = new URLSearchParams();
    if (params.date) search.set('date', params.date);
    if (params.specialty && params.specialty !== 'All') search.set('specialty', params.specialty);
    if (params.q && params.q.trim()) search.set('q', params.q.trim());
    if (params.availableOnly) search.set('available_only', 'true');
    const qs = search.toString();
    return requestJson<DoctorsDirectoryResponse>(`/api/doctors${qs ? `?${qs}` : ''}`);
  },

  login(email: string, password: string): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  demoLogin(role: RoleType): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  },

  logout(): Promise<{ status: string }> {
    return requestJson<{ status: string }>('/api/auth/logout', {
      method: 'POST',
    });
  },

  register(payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMe(): Promise<UserProfile> {
    return requestJson<UserProfile>('/api/auth/me');
  },

  createAppointment(payload: CreateAppointmentPayload): Promise<AppointmentOut> {
    return requestJson<AppointmentOut>('/api/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listMyAppointments(guestBookings: StoredGuestBooking[]): Promise<AppointmentOut[]> {
    if (guestBookings.length === 0) {
      return requestJson<AppointmentOut[]>('/api/appointments/my');
    }
    const codes = guestBookings.map((b) => b.code).join(',');
    const tokens = guestBookings.map((b) => b.cancelToken).join(',');
    return requestJson<AppointmentOut[]>(
      `/api/appointments/my?codes=${encodeURIComponent(codes)}&tokens=${encodeURIComponent(tokens)}`
    );
  },

  cancelAppointment(bookingCode: string, cancelReason: string): Promise<AppointmentOut> {
    const cancelToken = getCancelTokenForCode(bookingCode);
    return requestJson<AppointmentOut>(`/api/appointments/${encodeURIComponent(bookingCode)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({
        cancel_reason: cancelReason,
        cancel_token: cancelToken ?? null,
      }),
    });
  },

  rescheduleAppointment(
    bookingCode: string,
    slotDate: string,
    slotTime: string
  ): Promise<AppointmentOut> {
    const cancelToken = getCancelTokenForCode(bookingCode);
    return requestJson<AppointmentOut>(
      `/api/appointments/${encodeURIComponent(bookingCode)}/reschedule`,
      {
        method: 'POST',
        body: JSON.stringify({
          slot_date: slotDate,
          slot_time: slotTime,
          cancel_token: cancelToken ?? null,
        }),
      }
    );
  },

  getStaffSchedule(date: string, doctorId?: string, q?: string): Promise<StaffScheduleResponse> {
    const search = new URLSearchParams({ date });
    if (doctorId && doctorId !== 'ALL') {
      search.set('doctor_id', doctorId);
    }
    if (q && q.trim()) {
      search.set('q', q.trim());
    }
    return requestJson<StaffScheduleResponse>(`/api/staff/schedule?${search.toString()}`);
  },

  createWalkIn(payload: CreateAppointmentPayload): Promise<AppointmentOut> {
    return requestJson<AppointmentOut>('/api/staff/walk-in', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  createStaffAppointment(payload: StaffCreateAppointmentPayload): Promise<AppointmentOut> {
    return requestJson<AppointmentOut>('/api/staff/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateStaffAppointment(
    appointmentId: number,
    payload: StaffUpdateAppointmentPayload
  ): Promise<AppointmentOut> {
    return requestJson<AppointmentOut>(`/api/staff/appointments/${appointmentId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  checkInAppointment(appointmentId: number): Promise<AppointmentOut> {
    return requestJson<AppointmentOut>(`/api/staff/appointments/${appointmentId}/check-in`, {
      method: 'POST',
    });
  },

  completeAppointment(appointmentId: number, clinicalNote: string): Promise<AppointmentOut> {
    return requestJson<AppointmentOut>(`/api/staff/appointments/${appointmentId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ clinical_note: clinicalNote }),
    });
  },

  markNoShow(appointmentId: number): Promise<AppointmentOut> {
    return requestJson<AppointmentOut>(`/api/staff/appointments/${appointmentId}/no-show`, {
      method: 'POST',
    });
  },

  revealPatientPhone(appointmentId: number): Promise<RevealPhoneResponse> {
    return requestJson<RevealPhoneResponse>(`/api/staff/appointments/${appointmentId}/reveal-phone`, {
      method: 'POST',
    });
  },

  blockSlot(payload: {
    doctor_id: string;
    slot_date: string;
    slot_time: string;
    reason: string;
  }): Promise<{ status: string }> {
    return requestJson<{ status: string }>('/api/staff/slots/block', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  unblockSlot(payload: {
    doctor_id: string;
    slot_date: string;
    slot_time: string;
  }): Promise<{ status: string }> {
    return requestJson<{ status: string }>('/api/staff/slots/unblock', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listAuditLogs(limit = 60): Promise<AuditLogEntry[]> {
    return requestJson<AuditLogEntry[]>(`/api/staff/audit-logs?limit=${limit}`);
  },

  listPatientAccess(): Promise<PatientAccessSummary[]> {
    return requestJson<PatientAccessSummary[]>('/api/staff/patients');
  },

  revokePatientAccess(patientNumber: string): Promise<{ status: string; patient_number: string }> {
    return requestJson<{ status: string; patient_number: string }>(
      `/api/staff/patients/${encodeURIComponent(patientNumber)}/access`,
      { method: 'DELETE' }
    );
  },

  deleteStaffAppointment(appointmentId: number): Promise<{ status: string; booking_code: string }> {
    return requestJson<{ status: string; booking_code: string }>(
      `/api/staff/appointments/${appointmentId}`,
      { method: 'DELETE' }
    );
  },

  getSecurityStatus(): Promise<SecurityStatusResponse> {
    return requestJson<SecurityStatusResponse>('/api/staff/security-status');
  },

  getSpecialties(): Promise<SpecialtyOut[]> {
    return requestJson<SpecialtyOut[]>('/api/specialties');
  },

  getCalendarMonth(
    month?: string,
    doctorId?: string,
    guestBookings: StoredGuestBooking[] = []
  ): Promise<CalendarMonthResponse> {
    const search = new URLSearchParams();
    if (month) search.set('month', month);
    if (doctorId && doctorId !== 'ALL') search.set('doctor_id', doctorId);
    if (guestBookings.length > 0) {
      search.set('codes', guestBookings.map((b) => b.code).join(','));
      search.set('tokens', guestBookings.map((b) => b.cancelToken).join(','));
    }
    const qs = search.toString();
    return requestJson<CalendarMonthResponse>(`/api/calendar${qs ? `?${qs}` : ''}`);
  },

  getNotifications(): Promise<NotificationsOverviewResponse> {
    return requestJson<NotificationsOverviewResponse>('/api/notifications');
  },

  toggleDateNotification(targetDate: string, enabled: boolean): Promise<NotificationPreferenceOut> {
    return requestJson<NotificationPreferenceOut>('/api/notifications/date-toggle', {
      method: 'PUT',
      body: JSON.stringify({ target_date: targetDate, enabled }),
    });
  },

  markNotificationRead(id: number): Promise<{ status: string }> {
    return requestJson<{ status: string }>(`/api/notifications/${id}/read`, {
      method: 'POST',
    });
  },

  markAllNotificationsRead(): Promise<{ status: string }> {
    return requestJson<{ status: string }>('/api/notifications/read-all', {
      method: 'POST',
    });
  },

  getDoctorHolidays(doctorId?: string): Promise<DoctorHolidayOut[]> {
    const qs = doctorId ? `?doctor_id=${encodeURIComponent(doctorId)}` : '';
    return requestJson<DoctorHolidayOut[]>(`/api/doctor/holidays${qs}`);
  },

  createDoctorHoliday(payload: {
    doctor_id?: string;
    holiday_date: string;
    reason: string;
  }): Promise<DoctorHolidayOut> {
    return requestJson<DoctorHolidayOut>('/api/doctor/holidays', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteDoctorHoliday(id: number): Promise<{ status: string }> {
    return requestJson<{ status: string }>(`/api/doctor/holidays/${id}`, {
      method: 'DELETE',
    });
  },

  updateDoctorScheduleConfig(payload: {
    doctor_id?: string;
    work_start: string;
    work_end: string;
    break_start?: string | null;
    break_end?: string | null;
    working_days: number[];
  }): Promise<{ status: string; doctor_id: string; generated_slots: string[] }> {
    return requestJson('/api/doctor/schedule-config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  adminOverview(): Promise<AdminOverviewResponse> {
    return requestJson<AdminOverviewResponse>('/api/admin/overview');
  },

  adminListUsers(): Promise<UserProfile[]> {
    return requestJson<UserProfile[]>('/api/admin/users');
  },

  adminCreateUser(payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    role: RoleType;
    doctor_id?: string | null;
  }): Promise<UserProfile> {
    return requestJson<UserProfile>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adminUpdateUserStatus(
    userId: number,
    payload: { is_active: boolean; role?: RoleType; doctor_id?: string | null }
  ): Promise<UserProfile> {
    return requestJson<UserProfile>(`/api/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  adminListDoctors(): Promise<DoctorOut[]> {
    return requestJson<DoctorOut[]>('/api/admin/doctors');
  },

  adminCreateDoctor(payload: {
    name: string;
    specialty: string;
    credentials: string;
    experience_years: number;
    languages: string[];
    supports_in_clinic: boolean;
    supports_video: boolean;
    fee_mmk: number;
    bio: string;
    work_start: string;
    work_end: string;
    break_start?: string | null;
    break_end?: string | null;
    working_days: number[];
  }): Promise<DoctorOut> {
    return requestJson<DoctorOut>('/api/admin/doctors', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adminUpdateDoctor(
    doctorId: string,
    payload: {
      name: string;
      specialty: string;
      credentials: string;
      experience_years: number;
      languages: string[];
      supports_in_clinic: boolean;
      supports_video: boolean;
      fee_mmk: number;
      bio: string;
      work_start: string;
      work_end: string;
      break_start?: string | null;
      break_end?: string | null;
      working_days: number[];
      is_active: boolean;
    }
  ): Promise<DoctorOut> {
    return requestJson<DoctorOut>(`/api/admin/doctors/${encodeURIComponent(doctorId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  adminListSpecialties(): Promise<SpecialtyOut[]> {
    return requestJson<SpecialtyOut[]>('/api/admin/specialties');
  },

  adminCreateSpecialty(payload: { name_en: string; name_my: string }): Promise<SpecialtyOut> {
    return requestJson<SpecialtyOut>('/api/admin/specialties', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adminUpdateSpecialty(
    specId: string,
    payload: { name_en?: string; name_my?: string; is_active?: boolean }
  ): Promise<SpecialtyOut> {
    return requestJson<SpecialtyOut>(`/api/admin/specialties/${encodeURIComponent(specId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  adminGetSettings(): Promise<ClinicSettingsOut> {
    return requestJson<ClinicSettingsOut>('/api/admin/settings');
  },

  adminUpdateSettings(payload: {
    clinic_name: string;
    address: string;
    reception_hotline: string;
    opening_time: string;
    closing_time: string;
    slot_duration_minutes: number;
    cancel_cutoff_hours: number;
    notifications_default_on: boolean;
  }): Promise<ClinicSettingsOut> {
    return requestJson<ClinicSettingsOut>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
};

export function formatMmk(amount: number): string {
  return `${new Intl.NumberFormat('en-US').format(amount)} MMK`;
}

export function formatMmtDateChip(isoDate: string, todayIso?: string): {
  weekday: string;
  dayNum: string;
  month: string;
  isToday: boolean;
  fullLabel: string;
} {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  const weekday = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(utcDate);
  const month = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    timeZone: 'UTC',
  }).format(utcDate);
  const fullLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);

  return {
    weekday,
    dayNum: String(d),
    month,
    isToday: Boolean(todayIso && isoDate === todayIso),
    fullLabel,
  };
}

export function getLiveMandalayClock(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Yangon',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date());
}
