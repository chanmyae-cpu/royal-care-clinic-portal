from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path: Path):
    db_file = tmp_path / "test_royal_care.db"
    os.environ["RCC_DB_PATH"] = str(db_file)
    os.environ["RCC_FORCE_SQLITE"] = "1"
    from app.db import init_db
    from app.main import app

    init_db(force_seed=True)
    with TestClient(app) as tc:
        yield tc


def test_doctors_directory_zero_pii_and_count(client: TestClient) -> None:
    res = client.get("/api/doctors")
    assert res.status_code == 200
    body = res.json()
    assert body["meta"]["total_specialists"] == 8
    assert len(body["doctors"]) == 8
    # Public response must never expose patient PII
    serialized = str(body)
    assert "Daw May Thu Kyaw" not in serialized
    assert "09794512380" not in serialized
    assert "RCC-" not in serialized


def test_atomic_booking_and_409_conflict(client: TestClient) -> None:
    docs = client.get("/api/doctors").json()["doctors"]
    target_doc = docs[0]
    tomorrow = client.get("/api/doctors").json()["meta"]["available_dates"][1]
    day_res = client.get(f"/api/doctors?date={tomorrow}").json()["doctors"][0]
    open_slot = next(s for s in day_res["slots"] if s["status"] in {"AVAILABLE", "FILLING_FAST"})

    payload = {
        "doctor_id": target_doc["id"],
        "slot_date": tomorrow,
        "slot_time": open_slot["slot_time"],
        "visit_mode": "IN_CLINIC",
        "patient_name": "Ko Htet Aung",
        "patient_phone": "09791234567",
        "patient_email": "htetaung@example.mm",
        "reason": "Cardiology checkup",
    }
    first = client.post("/api/appointments", json=payload)
    assert first.status_code == 201
    assert first.json()["booking_code"].startswith("RCC-")

    # Second booking for exact same slot must return 409 Conflict
    second = client.post("/api/appointments", json=payload)
    assert second.status_code == 409


def test_staff_auth_masking_reveal_and_block_conflict(client: TestClient) -> None:
    login = client.post("/api/auth/demo-login", json={"role": "STAFF"})
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    schedule = client.get("/api/staff/schedule", headers=headers)
    assert schedule.status_code == 200
    rows = schedule.json()["rows"]
    booked_row = next(r for r in rows if r["state"] in {"BOOKED", "CHECKED_IN"})
    assert booked_row["appointment"]["patient_phone"] == "ID-Only Privacy"
    assert booked_row["appointment"]["patient_email"] == "Private"
    assert booked_row["appointment"]["patient_name"].startswith("Patient #PT-")

    # Blocking an already-booked slot must return 409 with affected patient details
    block_res = client.post(
        "/api/staff/slots/block",
        headers=headers,
        json={
            "doctor_id": booked_row["doctor_id"],
            "slot_date": booked_row["slot_date"],
            "slot_time": booked_row["slot_time"],
            "reason": "Emergency meeting",
        },
    )
    assert block_res.status_code == 409
    assert block_res.json()["detail"]["code"] == "SLOT_ALREADY_BOOKED"

    # Reveal phone logs audit entry
    appt_id = booked_row["appointment"]["id"]
    reveal_res = client.post(f"/api/staff/appointments/{appt_id}/reveal-phone", headers=headers)
    assert reveal_res.status_code == 200
    assert "••••" not in reveal_res.json()["patient_phone"]
