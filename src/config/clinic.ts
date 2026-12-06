import type { ClinicOpeningHours } from "@/types/database";

export const CLINIC_DEFAULTS = {
  NAME_EN: "Royal Care Clinic",
  NAME_MY: "Royal Care ဆေးခန်း",
  TIMEZONE: process.env.CLINIC_DEFAULT_TIMEZONE || "Asia/Yangon",
  APPOINTMENT_DURATION_MINUTES: 20,
  CANCELLATION_DEADLINE_HOURS: 2,
  BOOKING_ADVANCE_DAYS: 30,
  OPENING_HOURS: {
    monday: { open: "08:30", close: "18:00", closed: false },
    tuesday: { open: "08:30", close: "18:00", closed: false },
    wednesday: { open: "08:30", close: "18:00", closed: false },
    thursday: { open: "08:30", close: "18:00", closed: false },
    friday: { open: "08:30", close: "18:00", closed: false },
    saturday: { open: "09:00", close: "16:00", closed: false },
    sunday: { open: null, close: null, closed: true },
  } satisfies ClinicOpeningHours,
} as const;

export const BRAND_TOKENS = {
  deepNavy: "#17324D",
  medicalTeal: "#159A91",
  softWhite: "#F8FAFC",
  white: "#FFFFFF",
  mutedGold: "#C7A45D",
  mainText: "#1E293B",
  secondaryText: "#64748B",
  border: "#E2E8F0",
} as const;
