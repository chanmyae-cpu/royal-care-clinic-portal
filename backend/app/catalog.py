from __future__ import annotations

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

MMT_ZONE = ZoneInfo("Asia/Yangon")

CLINIC_INFO = {
    "clinic_name": "Royal Care Clinic",
    "city": "Mandalay, Myanmar",
    "address": "No. 42, 78th Street (Between 31st & 32nd St), Chanayethazan Township, Mandalay",
    "timezone": "Asia/Yangon",
    "hours": "08:00 – 20:00 MMT",
    "reception_hotline": "+95 9 788 410 200",
}

DOCTORS_CATALOG = [
    {
        "id": "doc-1",
        "name": "Dr. Kyaw Zin Htet",
        "specialty": "Cardiology",
        "credentials": "MBBS (Mdy), MMedSc, MRCP (UK)",
        "experience_years": 14,
        "languages": ["Burmese", "English"],
        "room_number": "Suite 201 · Wing A",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 45000,
        "bio": "Consultant cardiologist specializing in preventive heart care, hypertension control, ECG diagnostics, and post-discharge cardiac recovery.",
        "symptoms_tags": ["chest pain", "hypertension", "palpitations", "ecg", "heart", "blood pressure"],
        "daily_slots": ["09:00", "09:30", "10:00", "11:00", "14:00", "15:00", "16:30", "17:30", "18:30", "19:30"],
    },
    {
        "id": "doc-2",
        "name": "Dr. Su Myat Noe",
        "specialty": "Dermatology",
        "credentials": "MBBS (Ygn), MSc Dermatology (London)",
        "experience_years": 10,
        "languages": ["Burmese", "English"],
        "room_number": "Suite 104 · Wing B",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 35000,
        "bio": "Clinical dermatologist focused on eczema, acne therapy, tropical skin allergies, pigment disorders, and dermoscopic mole checks.",
        "symptoms_tags": ["rash", "acne", "eczema", "skin", "allergy", "itch"],
        "daily_slots": ["09:30", "10:30", "11:30", "13:30", "14:30", "16:00", "17:00", "18:00", "19:00"],
    },
    {
        "id": "doc-3",
        "name": "Dr. Thandar Win",
        "specialty": "Pediatrics",
        "credentials": "MBBS (Mdy), MMedSc (Paed), FRCPCH",
        "experience_years": 12,
        "languages": ["Burmese", "English", "Mandarin"],
        "room_number": "Suite 108 · Family Wing",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 30000,
        "bio": "Dedicated pediatrician providing infant wellness assessments, childhood asthma guidance, fever triage, and immunization schedules.",
        "symptoms_tags": ["child", "fever", "cough", "asthma", "vaccination", "baby", "pediatric"],
        "daily_slots": ["08:30", "09:30", "10:30", "11:30", "14:00", "15:30", "16:30", "17:30", "18:30"],
    },
    {
        "id": "doc-4",
        "name": "Dr. Min Khant Aung",
        "specialty": "Orthopedics",
        "credentials": "MBBS, MMedSc (Ortho), Sports Med Fellow",
        "experience_years": 11,
        "languages": ["Burmese", "English"],
        "room_number": "Suite 302 · Rehab Wing",
        "supports_in_clinic": True,
        "supports_video": False,
        "fee_mmk": 40000,
        "bio": "Orthopedic and sports medicine specialist managing knee ligament injuries, lumbar back pain, osteoarthritis, and mobility rehab.",
        "symptoms_tags": ["knee", "back pain", "joint", "fracture", "spine", "shoulder", "sports"],
        "daily_slots": ["09:00", "10:00", "11:00", "13:30", "15:00", "16:00", "17:30", "18:30"],
    },
    {
        "id": "doc-5",
        "name": "Dr. Hnin Wai Lwin",
        "specialty": "Neurology",
        "credentials": "MBBS (Mdy), DrMedSc (Neurology)",
        "experience_years": 13,
        "languages": ["Burmese", "English"],
        "room_number": "Suite 205 · Wing A",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 50000,
        "bio": "Senior neurologist treating chronic migraine, vertigo, stroke prevention, peripheral neuropathy, and memory consultations.",
        "symptoms_tags": ["migraine", "headache", "dizziness", "vertigo", "nerve", "stroke", "numbness"],
        "daily_slots": ["09:00", "10:00", "11:30", "14:30", "15:30", "17:00", "18:00", "19:30"],
    },
    {
        "id": "doc-6",
        "name": "Dr. Aung Ko Ko",
        "specialty": "General Medicine",
        "credentials": "MBBS (Mdy), DipFM, MRCGP (Int)",
        "experience_years": 9,
        "languages": ["Burmese", "English", "Shan"],
        "room_number": "Suite 101 · Atrium",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 25000,
        "bio": "Family and internal medicine physician for acute fevers, respiratory infections, diabetes care, thyroid checks, and annual screenings.",
        "symptoms_tags": ["fever", "flu", "diabetes", "checkup", "fatigue", "cough", "thyroid"],
        "daily_slots": ["08:30", "09:00", "10:00", "11:00", "13:30", "14:30", "15:30", "16:30", "17:30", "19:00"],
    },
    {
        "id": "doc-7",
        "name": "Dr. Ei Phyu Sin",
        "specialty": "Cardiology",
        "credentials": "MBBS, MMedSc (Cardiology), Echo Cert",
        "experience_years": 8,
        "languages": ["Burmese", "English"],
        "room_number": "Suite 203 · Wing A",
        "supports_in_clinic": True,
        "supports_video": True,
        "fee_mmk": 42000,
        "bio": "Non-invasive cardiologist focusing on echocardiography, women's cardiovascular wellness, lipid disorders, and arrhythmia monitoring.",
        "symptoms_tags": ["echo", "cholesterol", "heart", "shortness of breath", "blood pressure"],
        "daily_slots": ["09:30", "10:30", "11:30", "14:00", "15:00", "16:30", "18:00", "19:00"],
    },
    {
        "id": "doc-8",
        "name": "Dr. Ye Yint Tun",
        "specialty": "General Medicine",
        "credentials": "MBBS (Ygn), MMedSc (Int. Med)",
        "experience_years": 15,
        "languages": ["Burmese", "English", "Mandarin"],
        "room_number": "Suite 102 · Atrium",
        "supports_in_clinic": True,
        "supports_video": False,
        "fee_mmk": 28000,
        "bio": "Senior internal medicine physician overseeing digestive health, liver screening, chronic metabolic care, and executive checkups.",
        "symptoms_tags": ["stomach", "gastritis", "liver", "diabetes", "checkup", "digestion"],
        "daily_slots": ["08:30", "09:30", "11:00", "13:30", "14:30", "16:00", "17:00", "18:30"],
    },
]

DOCTORS_BY_ID = {doc["id"]: doc for doc in DOCTORS_CATALOG}


def now_mmt() -> datetime:
    """Current timezone-aware datetime in Asia/Yangon (MMT)."""
    return datetime.now(MMT_ZONE)


def next_seven_mmt_dates(base: datetime | None = None) -> list[str]:
    """Return 7 consecutive YYYY-MM-DD strings starting from today in MMT."""
    ref = base or now_mmt()
    return [(ref + timedelta(days=offset)).strftime("%Y-%m-%d") for offset in range(7)]


def slot_start_mmt(slot_date: str, slot_time: str) -> datetime:
    """Parse YYYY-MM-DD + HH:MM as an Asia/Yangon datetime."""
    dt = datetime.strptime(f"{slot_date} {slot_time}", "%Y-%m-%d %H:%M")
    return dt.replace(tzinfo=MMT_ZONE)
