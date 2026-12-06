-- Royal Care Clinic — MySQL 8.0 Setup Script
-- You can run this in MySQL Workbench or let the FastAPI backend create tables automatically.

CREATE DATABASE IF NOT EXISTS royal_care_clinic
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Optional dedicated least-privilege application user (recommended over root):
-- CREATE USER IF NOT EXISTS 'royal_care'@'127.0.0.1' IDENTIFIED BY 'StrongClinicPass2026!';
-- GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, ALTER ON royal_care_clinic.* TO 'royal_care'@'127.0.0.1';
-- FLUSH PRIVILEGES;
