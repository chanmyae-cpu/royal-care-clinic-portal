from __future__ import annotations

import re
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


RoleType = Literal["PATIENT", "DOCTOR", "STAFF", "ADMIN"]
VisitMode = Literal["IN_CLINIC", "VIDEO"]
SlotStatus = Literal["AVAILABLE", "FILLING_FAST", "BOOKED", "BLOCKED"]
AppointmentStatus = Literal["BOOKED", "CHECKED_IN", "COMPLETED", "NO_SHOW", "CANCELLED"]

_UNSAFE_HTML_RE = re.compile(r"[<>]")


def _sanitize_clean_text(value: str, field_name: str) -> str:
    cleaned = value.replace("\x00", "").strip()
    if _UNSAFE_HTML_RE.search(cleaned):
        raise ValueError(f"{field_name} cannot contain '<' or '>' characters")
    return cleaned


class ClinicMeta(BaseModel):
    clinic_name: str
    city: str
    address: str
    timezone: str
    current_time_mmt: str
    current_date_mmt: str
    hours: str
    opening_time: str = "08:00"
    closing_time: str = "20:00"
    slot_duration_minutes: int = 20
    cancel_cutoff_hours: int = 2
    reception_hotline: str
    total_specialists: int
    total_open_slots_today: int
    available_dates: list[str]
    db_engine: str
    demo_login_enabled: bool = False


class SlotOut(BaseModel):
    slot_time: str
    status: SlotStatus
    block_reason: Optional[str] = None


class DoctorOut(BaseModel):
    id: str
    name: str
    specialty: str
    credentials: str
    experience_years: int
    languages: list[str]
    room_number: str
    supports_in_clinic: bool
    supports_video: bool
    fee_mmk: int
    bio: str
    symptoms_tags: list[str]
    work_start: str = "09:00"
    work_end: str = "19:00"
    break_start: Optional[str] = None
    break_end: Optional[str] = None
    working_days: list[int] = [0, 1, 2, 3, 4, 5, 6]
    slot_duration_minutes: int = 20
    is_active: bool = True
    is_holiday_on_date: bool = False
    holiday_reason: Optional[str] = None
    next_available_date: Optional[str] = None
    next_available_time: Optional[str] = None
    open_slots_count: int
    slots: list[SlotOut]


class DoctorsDirectoryResponse(BaseModel):
    meta: ClinicMeta
    doctors: list[DoctorOut]


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=4, max_length=120)


class DemoLoginRequest(BaseModel):
    role: RoleType


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=120)
    phone: str = Field(min_length=6, max_length=24)
    password: str = Field(min_length=8, max_length=120)

    @field_validator("full_name")
    @classmethod
    def check_name(cls, v: str) -> str:
        return _sanitize_clean_text(v, "Full name")

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        cleaned = _sanitize_clean_text(v, "Email").lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please enter a valid email address")
        return cleaned


class UserProfile(BaseModel):
    id: int
    email: str
    full_name: str
    phone: str
    role: RoleType
    doctor_id: Optional[str] = None
    patient_number: Optional[str] = None
    is_active: bool = True


class UpdateMyProfileRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    phone: Optional[str] = Field(default=None, min_length=6, max_length=24)

    @field_validator("full_name", "phone")
    @classmethod
    def check_profile_text(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return _sanitize_clean_text(v, "Profile field")


class AuthResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserProfile


class CreateAppointmentRequest(BaseModel):
    doctor_id: str
    slot_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    slot_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    visit_mode: VisitMode
    patient_name: str = Field(min_length=2, max_length=100)
    patient_phone: str = Field(min_length=6, max_length=24)
    patient_email: str = Field(min_length=5, max_length=120)
    reason: str = Field(min_length=2, max_length=400)

    @field_validator("patient_name", "reason")
    @classmethod
    def check_text(cls, v: str) -> str:
        return _sanitize_clean_text(v, "Field")

    @field_validator("patient_email")
    @classmethod
    def check_email(cls, v: str) -> str:
        cleaned = _sanitize_clean_text(v, "Email").lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please enter a valid email address")
        return cleaned

    @field_validator("patient_phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        cleaned = _sanitize_clean_text(value, "Phone")
        digits = [ch for ch in cleaned if ch.isdigit()]
        if len(digits) < 7:
            raise ValueError("Please enter a valid Myanmar phone number (e.g., 09123456789)")
        return cleaned


class WalkInAppointmentRequest(CreateAppointmentRequest):
    pass


class StaffCreateAppointmentRequest(CreateAppointmentRequest):
    is_walk_in: bool = False


class StaffUpdateAppointmentRequest(BaseModel):
    doctor_id: Optional[str] = None
    slot_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    slot_time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    visit_mode: Optional[VisitMode] = None
    reason: Optional[str] = Field(default=None, min_length=2, max_length=400)
    clinical_note: Optional[str] = Field(default=None, max_length=600)
    status: Optional[Literal["BOOKED", "CHECKED_IN", "COMPLETED", "NO_SHOW"]] = None

    @field_validator("reason", "clinical_note")
    @classmethod
    def check_staff_update_text(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return _sanitize_clean_text(v, "Appointment field")


class AppointmentOut(BaseModel):
    id: int
    booking_code: str
    patient_number: str
    doctor_id: str
    doctor_name: str
    doctor_specialty: str
    doctor_credentials: str
    room_number: str
    fee_mmk: int
    slot_date: str
    slot_time: str
    duration_minutes: int = 20
    visit_mode: VisitMode
    status: AppointmentStatus
    patient_name: str
    patient_phone: str
    patient_email: str
    reason: str
    clinical_note: str
    cancel_reason: str
    is_walk_in: bool
    created_at: str
    updated_at: str
    can_self_cancel: bool = True
    cancel_token: Optional[str] = None


class CancelAppointmentRequest(BaseModel):
    cancel_reason: str = Field(default="Schedule changed", max_length=240)
    confirm_email: Optional[str] = Field(default=None, max_length=120)
    cancel_token: Optional[str] = Field(default=None, max_length=128)

    @field_validator("cancel_reason")
    @classmethod
    def check_reason(cls, v: str) -> str:
        return _sanitize_clean_text(v, "Cancel reason")


class RescheduleAppointmentRequest(BaseModel):
    slot_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    slot_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    confirm_email: Optional[str] = Field(default=None, max_length=120)
    cancel_token: Optional[str] = Field(default=None, max_length=128)


class CompleteAppointmentRequest(BaseModel):
    clinical_note: str = Field(default="", max_length=600)

    @field_validator("clinical_note")
    @classmethod
    def check_note(cls, v: str) -> str:
        return _sanitize_clean_text(v, "Clinical note")


class BlockSlotRequest(BaseModel):
    doctor_id: str
    slot_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    slot_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    reason: str = Field(min_length=2, max_length=200)

    @field_validator("reason")
    @classmethod
    def check_block_reason(cls, v: str) -> str:
        return _sanitize_clean_text(v, "Block reason")


class UnblockSlotRequest(BaseModel):
    doctor_id: str
    slot_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    slot_time: str = Field(pattern=r"^\d{2}:\d{2}$")


class StaffScheduleRow(BaseModel):
    slot_key: str
    doctor_id: str
    doctor_name: str
    doctor_specialty: str
    room_number: str
    fee_mmk: int
    slot_date: str
    slot_time: str
    state: Literal["AVAILABLE", "BOOKED", "CHECKED_IN", "COMPLETED", "NO_SHOW", "BLOCKED"]
    appointment: Optional[AppointmentOut] = None
    block_reason: Optional[str] = None


class StaffKPIs(BaseModel):
    total_bookings: int
    remaining_queue: int
    completed_visits: int
    open_slots: int


class StaffScheduleResponse(BaseModel):
    date: str
    kpis: StaffKPIs
    rows: list[StaffScheduleRow]


class RevealPhoneResponse(BaseModel):
    appointment_id: int
    booking_code: str
    patient_phone: str


class AuditLogEntry(BaseModel):
    id: int
    timestamp_mmt: str
    actor_email: str
    actor_name: str
    actor_role: str
    action: str
    target_ref: str
    details: str


class PatientAccessSummary(BaseModel):
    patient_number: str
    account_active: bool
    has_account: bool
    total_bookings: int
    active_bookings: int
    last_visit_date: Optional[str] = None


class SecurityStatusResponse(BaseModel):
    db_engine: str
    db_status_message: str
    environment: str
    demo_login_enabled: bool
    protections: list[str]


class SpecialtyOut(BaseModel):
    id: str
    name_en: str
    name_my: str
    is_active: bool


class CreateSpecialtyRequest(BaseModel):
    name_en: str = Field(min_length=2, max_length=80)
    name_my: str = Field(min_length=2, max_length=120)

    @field_validator("name_en", "name_my")
    @classmethod
    def check_spec(cls, v: str) -> str:
        return _sanitize_clean_text(v, "Specialty")


class UpdateSpecialtyRequest(BaseModel):
    name_en: Optional[str] = Field(default=None, min_length=2, max_length=80)
    name_my: Optional[str] = Field(default=None, min_length=2, max_length=120)
    is_active: Optional[bool] = None


class DoctorScheduleConfigRequest(BaseModel):
    doctor_id: Optional[str] = None
    work_start: str = Field(pattern=r"^\d{2}:\d{2}$")
    work_end: str = Field(pattern=r"^\d{2}:\d{2}$")
    break_start: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    break_end: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    working_days: list[int] = Field(min_length=1, max_length=7)


class DoctorHolidayRequest(BaseModel):
    doctor_id: Optional[str] = None
    holiday_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    reason: str = Field(min_length=2, max_length=180)

    @field_validator("reason")
    @classmethod
    def check_hol_reason(cls, v: str) -> str:
        return _sanitize_clean_text(v, "Holiday reason")


class DoctorHolidayOut(BaseModel):
    id: int
    doctor_id: str
    holiday_date: str
    reason: str
    created_by: str
    created_at: str


class NotificationPreferenceOut(BaseModel):
    target_date: str
    enabled: bool
    appointment_count: int = 0
    doctors_summary: list[str] = []


class DateNotificationToggleRequest(BaseModel):
    target_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    enabled: bool


class NotificationItemOut(BaseModel):
    id: int
    target_date: str
    booking_code: Optional[str] = None
    title: str
    message: str
    kind: str
    is_read: bool
    created_at: str


class NotificationsOverviewResponse(BaseModel):
    default_enabled: bool
    date_preferences: list[NotificationPreferenceOut]
    notifications: list[NotificationItemOut]
    unread_count: int


class CalendarDaySummary(BaseModel):
    date: str
    open_slots_count: int
    booked_count: int
    checked_in_count: int
    completed_count: int
    cancelled_count: int
    is_holiday: bool = False
    holiday_reason: Optional[str] = None
    reminder_enabled: bool = True
    appointments: list[AppointmentOut] = []


class CalendarMonthResponse(BaseModel):
    month: str
    today_mmt: str
    days: list[CalendarDaySummary]


class ClinicSettingsOut(BaseModel):
    clinic_name: str
    city: str
    address: str
    reception_hotline: str
    timezone: str
    opening_time: str
    closing_time: str
    slot_duration_minutes: int
    cancel_cutoff_hours: int
    notifications_default_on: bool


class UpdateClinicSettingsRequest(BaseModel):
    clinic_name: str = Field(min_length=2, max_length=100)
    address: str = Field(min_length=2, max_length=200)
    reception_hotline: str = Field(min_length=6, max_length=32)
    opening_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    closing_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    slot_duration_minutes: int = Field(ge=15, le=60)
    cancel_cutoff_hours: int = Field(ge=0, le=72)
    notifications_default_on: bool = True

    @field_validator("clinic_name", "address", "reception_hotline")
    @classmethod
    def check_settings_text(cls, v: str) -> str:
        return _sanitize_clean_text(v, "Setting field")


class AdminCreateUserRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=120)
    phone: str = Field(min_length=6, max_length=24)
    password: str = Field(min_length=8, max_length=120)
    role: Literal["DOCTOR", "STAFF", "ADMIN", "PATIENT"]
    doctor_id: Optional[str] = None

    @field_validator("full_name", "phone")
    @classmethod
    def check_admin_user_text(cls, v: str) -> str:
        return _sanitize_clean_text(v, "User field")

    @field_validator("email")
    @classmethod
    def check_admin_email(cls, v: str) -> str:
        cleaned = _sanitize_clean_text(v, "Email").lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please enter a valid email address")
        return cleaned


class AdminUpdateUserStatusRequest(BaseModel):
    is_active: bool
    role: Optional[RoleType] = None
    doctor_id: Optional[str] = None


class AdminCreateDoctorRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    specialty: str = Field(min_length=2, max_length=80)
    credentials: str = Field(min_length=2, max_length=160)
    experience_years: int = Field(ge=1, le=70)
    languages: list[str] = Field(min_length=1)
    supports_in_clinic: bool = True
    supports_video: bool = False
    fee_mmk: int = Field(ge=1000, le=1000000)
    bio: str = Field(min_length=5, max_length=500)
    work_start: str = Field(default="09:00", pattern=r"^\d{2}:\d{2}$")
    work_end: str = Field(default="18:00", pattern=r"^\d{2}:\d{2}$")
    break_start: Optional[str] = Field(default="12:00", pattern=r"^\d{2}:\d{2}$")
    break_end: Optional[str] = Field(default="13:00", pattern=r"^\d{2}:\d{2}$")
    working_days: list[int] = [0, 1, 2, 3, 4, 5, 6]

    @field_validator("name", "specialty", "credentials", "bio")
    @classmethod
    def check_doc_text(cls, v: str) -> str:
        return _sanitize_clean_text(v, "Doctor field")


class AdminUpdateDoctorRequest(AdminCreateDoctorRequest):
    is_active: bool = True


class AdminOverviewResponse(BaseModel):
    total_doctors: int
    active_doctors: int
    total_patients: int
    active_patients: int
    total_staff: int
    total_appointments: int
    booked_count: int
    checked_in_count: int
    completed_count: int
    cancelled_count: int
    no_show_count: int
    by_specialty: list[dict[str, object]]
    by_doctor: list[dict[str, object]]
