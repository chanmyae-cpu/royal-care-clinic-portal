from __future__ import annotations

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

MMT_ZONE = ZoneInfo("Asia/Yangon")

CLINIC_INFO = {
    "clinic_name": "Royal Care Clinic",
    "city": "Mandalay, Myanmar",
    "address": "Chanayethazan Township, Mandalay",
    "timezone": "Asia/Yangon",
    "hours": "08:00 AM – 08:00 PM MMT",
    "opening_time": "08:00",
    "closing_time": "20:00",
    "slot_duration_minutes": 20,
    "cancel_cutoff_hours": 2,
    "reception_hotline": "+95 9 123 456 789",
}


def generate_20min_slots(
    work_start: str = "09:00",
    work_end: str = "19:00",
    break_start: str | None = "12:00",
    break_end: str | None = "13:00",
    duration_minutes: int = 20,
) -> list[str]:
    """Generate exact fixed-duration consultation slot starts (default 20 min) excluding breaks."""
    if duration_minutes not in {15, 20, 30, 45, 60}:
        duration_minutes = 20

    def _to_minutes(hhmm: str) -> int:
        parts = hhmm.strip().split(":")
        return int(parts[0]) * 60 + int(parts[1])

    start_m = _to_minutes(work_start)
    end_m = _to_minutes(work_end)
    b_start_m = _to_minutes(break_start) if break_start else None
    b_end_m = _to_minutes(break_end) if break_end else None

    slots: list[str] = []
    cursor = start_m
    while cursor + duration_minutes <= end_m:
        slot_end = cursor + duration_minutes
        in_break = (
            b_start_m is not None
            and b_end_m is not None
            and cursor < b_end_m
            and slot_end > b_start_m
        )
        if not in_break:
            slots.append(f"{cursor // 60:02d}:{cursor % 60:02d}")
        cursor += duration_minutes
    return slots


SPECIALTIES_SEED = [
    {"id": "spec-cardio", "name_en": "Cardiology", "name_my": "နှလုံး အထူးကု"},
    {"id": "spec-derm", "name_en": "Dermatology", "name_my": "အရေပြား အထူးကု"},
    {"id": "spec-peds", "name_en": "Pediatrics", "name_my": "ကလေး အထူးကု"},
    {"id": "spec-ortho", "name_en": "Orthopedics", "name_my": "အရိုးနှင့် အကြော အထူးကု"},
    {"id": "spec-neuro", "name_en": "Neurology", "name_my": "ဦးနှောက်နှင့် အာရုံကြော"},
    {"id": "spec-genmed", "name_en": "General Medicine", "name_my": "အထွေထွေ ရောဂါကု"},
]


DOCTORS_CATALOG = [
    {
        "id": "doc-1",
        "name": "Dr. Kyaw Zin Htet",
        "specialty": "Cardiology",
        "credentials": "MBBS (Mdy), MMedSc, MRCP (UK)",
        "experience_years": 14,
        "languages": ["Burmese", "English"],
        "room_number": "Cardiology Department",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 45000,
        "bio": "Consultant cardiologist specializing in preventive heart care, hypertension control, ECG diagnostics, and post-discharge cardiac recovery.",
        "symptoms_tags": ["chest pain", "hypertension", "palpitations", "ecg", "heart", "blood pressure"],
        "work_start": "09:00",
        "work_end": "19:00",
        "break_start": "12:00",
        "break_end": "13:20",
        "working_days": [0, 1, 2, 3, 4, 5, 6],
    },
    {
        "id": "doc-2",
        "name": "Dr. Su Myat Noe",
        "specialty": "Dermatology",
        "credentials": "MBBS (Ygn), MSc Dermatology (London)",
        "experience_years": 10,
        "languages": ["Burmese", "English"],
        "room_number": "Dermatology Department",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 35000,
        "bio": "Clinical dermatologist focused on eczema, acne therapy, tropical skin allergies, pigment disorders, and dermoscopic mole checks.",
        "symptoms_tags": ["rash", "acne", "eczema", "skin", "allergy", "itch"],
        "work_start": "09:20",
        "work_end": "19:20",
        "break_start": "12:20",
        "break_end": "13:40",
        "working_days": [0, 1, 2, 3, 4, 5, 6],
    },
    {
        "id": "doc-3",
        "name": "Dr. Thandar Win",
        "specialty": "Pediatrics",
        "credentials": "MBBS (Mdy), MMedSc (Paed), FRCPCH",
        "experience_years": 12,
        "languages": ["Burmese", "English", "Mandarin"],
        "room_number": "Pediatrics Department",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 30000,
        "bio": "Dedicated pediatrician providing infant wellness assessments, childhood asthma guidance, fever triage, and immunization schedules.",
        "symptoms_tags": ["child", "fever", "cough", "asthma", "vaccination", "baby", "pediatric"],
        "work_start": "08:20",
        "work_end": "18:40",
        "break_start": "12:00",
        "break_end": "13:20",
        "working_days": [0, 1, 2, 3, 4, 5, 6],
    },
    {
        "id": "doc-4",
        "name": "Dr. Min Khant Aung",
        "specialty": "Orthopedics",
        "credentials": "MBBS, MMedSc (Ortho), Sports Med Fellow",
        "experience_years": 11,
        "languages": ["Burmese", "English"],
        "room_number": "Orthopedics Department",
        "supports_in_clinic": True,
        "supports_video": False,
        "fee_mmk": 40000,
        "bio": "Orthopedic and sports medicine specialist managing knee ligament injuries, lumbar back pain, osteoarthritis, and mobility rehab.",
        "symptoms_tags": ["knee", "back pain", "joint", "fracture", "spine", "shoulder", "sports"],
        "work_start": "09:00",
        "work_end": "18:40",
        "break_start": "12:20",
        "break_end": "13:40",
        "working_days": [0, 1, 2, 3, 4, 5, 6],
    },
    {
        "id": "doc-5",
        "name": "Dr. Hnin Wai Lwin",
        "specialty": "Neurology",
        "credentials": "MBBS (Mdy), DrMedSc (Neurology)",
        "experience_years": 13,
        "languages": ["Burmese", "English"],
        "room_number": "Neurology Department",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 50000,
        "bio": "Senior neurologist treating chronic migraine, vertigo, stroke prevention, peripheral neuropathy, and memory consultations.",
        "symptoms_tags": ["migraine", "headache", "dizziness", "vertigo", "nerve", "stroke", "numbness"],
        "work_start": "09:00",
        "work_end": "19:40",
        "break_start": "12:20",
        "break_end": "14:00",
        "working_days": [0, 1, 2, 3, 4, 5, 6],
    },
    {
        "id": "doc-6",
        "name": "Dr. Aung Ko Ko",
        "specialty": "General Medicine",
        "credentials": "MBBS (Mdy), DipFM, MRCGP (Int)",
        "experience_years": 9,
        "languages": ["Burmese", "English", "Shan"],
        "room_number": "General Medicine",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 25000,
        "bio": "Family and internal medicine physician for acute fevers, respiratory infections, diabetes care, thyroid checks, and annual screenings.",
        "symptoms_tags": ["fever", "flu", "diabetes", "checkup", "fatigue", "cough", "thyroid"],
        "work_start": "08:20",
        "work_end": "19:40",
        "break_start": "12:00",
        "break_end": "13:20",
        "working_days": [0, 1, 2, 3, 4, 5, 6],
    },
    {
        "id": "doc-7",
        "name": "Dr. Ei Phyu Sin",
        "specialty": "Cardiology",
        "credentials": "MBBS, MMedSc (Cardiology), Echo Cert",
        "experience_years": 8,
        "languages": ["Burmese", "English"],
        "room_number": "Cardiology Department",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 42000,
        "bio": "Non-invasive cardiologist focusing on echocardiography, women's cardiovascular wellness, lipid disorders, and arrhythmia monitoring.",
        "symptoms_tags": ["echo", "cholesterol", "heart", "shortness of breath", "blood pressure"],
        "work_start": "09:20",
        "work_end": "19:20",
        "break_start": "12:20",
        "break_end": "13:40",
        "working_days": [0, 1, 2, 3, 4, 5, 6],
    },
    {
        "id": "doc-8",
        "name": "Dr. Ye Yint Tun",
        "specialty": "General Medicine",
        "credentials": "MBBS (Ygn), MMedSc (Int. Med)",
        "experience_years": 15,
        "languages": ["Burmese", "English", "Mandarin"],
        "room_number": "General Medicine",
        "supports_in_clinic": True,
        "supports_video": False,
        "fee_mmk": 28000,
        "bio": "Senior internal medicine physician overseeing digestive health, liver screening, chronic metabolic care, and executive checkups.",
        "symptoms_tags": ["stomach", "gastritis", "liver", "diabetes", "checkup", "digestion"],
        "work_start": "08:20",
        "work_end": "19:00",
        "break_start": "12:00",
        "break_end": "13:20",
        "working_days": [0, 1, 2, 3, 4, 5, 6],
    },
]

for _doc in DOCTORS_CATALOG:
    _doc["daily_slots"] = generate_20min_slots(
        str(_doc["work_start"]),
        str(_doc["work_end"]),
        str(_doc["break_start"]),
        str(_doc["break_end"]),
        20,
    )

DOCTORS_BY_ID = {doc["id"]: doc for doc in DOCTORS_CATALOG}


def now_mmt() -> datetime:
    """Current timezone-aware datetime in Asia/Yangon (MMT)."""
    return datetime.now(MMT_ZONE)


def next_n_mmt_dates(days: int = 7, base: datetime | None = None) -> list[str]:
    """Return N consecutive YYYY-MM-DD strings starting from today in MMT."""
    ref = base or now_mmt()
    return [(ref + timedelta(days=offset)).strftime("%Y-%m-%d") for offset in range(days)]


def next_seven_mmt_dates(base: datetime | None = None) -> list[str]:
    """Return 7 consecutive YYYY-MM-DD strings starting from today in MMT."""
    return next_n_mmt_dates(7, base)


def slot_start_mmt(slot_date: str, slot_time: str) -> datetime:
    """Parse YYYY-MM-DD + HH:MM as an Asia/Yangon datetime."""
    dt = datetime.strptime(f"{slot_date} {slot_time}", "%Y-%m-%d %H:%M")
    return dt.replace(tzinfo=MMT_ZONE)
