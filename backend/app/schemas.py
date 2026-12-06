from __future__ import annotations

import re
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


RoleType = Literal["PATIENT", "DOCTOR", "STAFF"]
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
    reception_hotline: str
    total_specialists: int
    total_open_slots_today: int
    available_dates: list[str]
    db_engine: str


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
