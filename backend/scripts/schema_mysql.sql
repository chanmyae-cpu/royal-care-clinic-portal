-- ============================================================================
-- Royal Care Clinic (Mandalay, Myanmar) — Complete MySQL 8.0 Schema
-- Exact match to backend/app/db.py (_create_mysql_schema)
-- Run in MySQL Workbench or mysql CLI:
--   mysql -u root -p < backend/scripts/schema_mysql.sql
-- ============================================================================

CREATE DATABASE IF NOT EXISTS royal_care_clinic
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE royal_care_clinic;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(160) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    role ENUM('PATIENT', 'DOCTOR', 'STAFF', 'ADMIN') NOT NULL,
    doctor_id VARCHAR(32) NULL,
    patient_number VARCHAR(24) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS specialties (
    id VARCHAR(32) PRIMARY KEY,
    name_en VARCHAR(100) NOT NULL UNIQUE,
    name_my VARCHAR(140) NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS doctors (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    specialty VARCHAR(80) NOT NULL,
    credentials VARCHAR(200) NOT NULL,
    experience_years INT NOT NULL DEFAULT 5,
    languages_json VARCHAR(300) NOT NULL,
    room_number VARCHAR(120) NOT NULL,
    supports_in_clinic TINYINT(1) NOT NULL DEFAULT 1,
    supports_video TINYINT(1) NOT NULL DEFAULT 0,
    fee_mmk INT NOT NULL DEFAULT 30000,
    bio VARCHAR(600) NOT NULL,
    symptoms_json VARCHAR(500) NOT NULL DEFAULT '[]',
    work_start VARCHAR(8) NOT NULL DEFAULT '09:00',
    work_end VARCHAR(8) NOT NULL DEFAULT '18:00',
    break_start VARCHAR(8) NULL,
    break_end VARCHAR(8) NULL,
    working_days_json VARCHAR(64) NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
    is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS doctor_holidays (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id VARCHAR(32) NOT NULL,
    holiday_date VARCHAR(16) NOT NULL,
    reason VARCHAR(220) NOT NULL,
    created_by VARCHAR(160) NOT NULL,
    created_at VARCHAR(48) NOT NULL,
    UNIQUE KEY uq_doctor_holiday (doctor_id, holiday_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clinic_settings (
    id INT PRIMARY KEY,
    clinic_name VARCHAR(120) NOT NULL,
    city VARCHAR(120) NOT NULL,
    address VARCHAR(240) NOT NULL,
    reception_hotline VARCHAR(40) NOT NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Yangon',
    opening_time VARCHAR(8) NOT NULL DEFAULT '08:00',
    closing_time VARCHAR(8) NOT NULL DEFAULT '20:00',
    slot_duration_minutes INT NOT NULL DEFAULT 20,
    cancel_cutoff_hours INT NOT NULL DEFAULT 2,
    notifications_default_on TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_preferences (
    user_id INT NOT NULL,
    target_date VARCHAR(16) NOT NULL,
    enabled TINYINT(1) NOT NULL DEFAULT 1,
    updated_at VARCHAR(48) NOT NULL,
    PRIMARY KEY (user_id, target_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    target_date VARCHAR(16) NOT NULL,
    booking_code VARCHAR(24) NULL,
    title VARCHAR(180) NOT NULL,
    message VARCHAR(500) NOT NULL,
    kind VARCHAR(32) NOT NULL DEFAULT 'INFO',
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    created_at VARCHAR(48) NOT NULL,
    INDEX idx_notif_user (user_id, id DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    booking_code VARCHAR(24) NOT NULL UNIQUE,
    doctor_id VARCHAR(32) NOT NULL,
    slot_date VARCHAR(16) NOT NULL,
    slot_time VARCHAR(16) NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 20,
    visit_mode ENUM('IN_CLINIC', 'VIDEO') NOT NULL,
    status ENUM('BOOKED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CANCELLED') NOT NULL,
    active_slot_lock TINYINT NULL,
    patient_user_id INT NULL,
    patient_number VARCHAR(24) NOT NULL DEFAULT 'PT-1000',
    patient_name VARCHAR(120) NOT NULL,
    patient_phone VARCHAR(40) NOT NULL,
    patient_email VARCHAR(160) NOT NULL,
    reason VARCHAR(400) NOT NULL,
    clinical_note VARCHAR(600) NOT NULL DEFAULT '',
    cancel_reason VARCHAR(240) NOT NULL DEFAULT '',
    is_walk_in TINYINT(1) NOT NULL DEFAULT 0,
    created_at VARCHAR(48) NOT NULL,
    updated_at VARCHAR(48) NOT NULL,
    UNIQUE KEY uq_active_appointment_slot (doctor_id, slot_date, slot_time, active_slot_lock),
    INDEX idx_appt_date (slot_date, doctor_id),
    INDEX idx_appt_patient_email (patient_email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blocked_slots (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id VARCHAR(32) NOT NULL,
    slot_date VARCHAR(16) NOT NULL,
    slot_time VARCHAR(16) NOT NULL,
    reason VARCHAR(220) NOT NULL,
    blocked_by VARCHAR(160) NOT NULL,
    created_at VARCHAR(48) NOT NULL,
    UNIQUE KEY uq_blocked_slot (doctor_id, slot_date, slot_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    timestamp_mmt VARCHAR(48) NOT NULL,
    actor_email VARCHAR(160) NOT NULL,
    actor_name VARCHAR(120) NOT NULL,
    actor_role VARCHAR(32) NOT NULL,
    action VARCHAR(64) NOT NULL,
    target_ref VARCHAR(120) NOT NULL,
    details VARCHAR(500) NOT NULL,
    INDEX idx_audit_ts (id DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti VARCHAR(64) PRIMARY KEY,
    revoked_at VARCHAR(48) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
