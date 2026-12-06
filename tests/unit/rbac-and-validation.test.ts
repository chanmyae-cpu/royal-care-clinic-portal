import { describe, expect, it } from "vitest";
import { canAccessPortal, getDefaultPortalPath, hasPermission } from "@/lib/permissions/rbac";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  adminDoctorUpdateSchema,
  bookAppointmentSchema,
  cancelAppointmentSchema,
  clinicSettingsSchema,
  doctorScheduleSchema,
  registerPatientSchema,
} from "@/lib/validations/schemas";

describe("RBAC permissions, validation schemas, and rate limiting", () => {
  it("enforces strict portal boundaries per role", () => {
    expect(getDefaultPortalPath("patient")).toBe("/patient");
    expect(getDefaultPortalPath("doctor")).toBe("/doctor");
    expect(getDefaultPortalPath("staff")).toBe("/staff");
    expect(getDefaultPortalPath("admin")).toBe("/admin");

    expect(canAccessPortal("patient", "/patient/book")).toBe(true);
    expect(canAccessPortal("patient", "/admin")).toBe(false);
    expect(canAccessPortal("patient", "/staff")).toBe(false);
    expect(canAccessPortal("patient", "/doctor")).toBe(false);

    expect(canAccessPortal("doctor", "/doctor/schedule")).toBe(true);
    expect(canAccessPortal("doctor", "/admin")).toBe(false);
    expect(canAccessPortal("staff", "/staff/check-in")).toBe(true);
    expect(canAccessPortal("staff", "/admin/settings")).toBe(false);
    expect(canAccessPortal("admin", "/admin/settings")).toBe(true);
    expect(canAccessPortal("admin", "/staff/appointments")).toBe(true);

    expect(hasPermission("patient", "admin:manage_settings")).toBe(false);
    expect(hasPermission("staff", "admin:manage_settings")).toBe(false);
    expect(hasPermission("staff", "staff:walk_in")).toBe(true);
    expect(hasPermission("doctor", "doctor:own_schedule")).toBe(true);
    expect(hasPermission("admin", "admin:view_audit_logs")).toBe(true);
  });

  it("validates registration, booking, cancellation, and schedule break rules", () => {
    const validReg = registerPatientSchema.safeParse({
      fullName: "Ma Hnin Wai",
      email: "hninwai@example.com",
      phone: "+9591234567",
      password: "StrongPassword123!",
      confirmPassword: "StrongPassword123!",
      preferredLanguage: "my",
    });
    expect(validReg.success).toBe(true);

    const mismatchReg = registerPatientSchema.safeParse({
      fullName: "Ma Hnin Wai",
      email: "hninwai@example.com",
      phone: "+9591234567",
      password: "StrongPassword123!",
      confirmPassword: "DifferentPassword!",
      preferredLanguage: "en",
    });
    expect(mismatchReg.success).toBe(false);

    const invalidBreak = doctorScheduleSchema.safeParse({
      doctorId: "11111111-1111-4111-8111-111111111111",
      dayOfWeek: 1,
      startTime: "09:00",
      endTime: "12:00",
      breakStart: "12:30",
      breakEnd: "13:00",
      isActive: true,
    });
    expect(invalidBreak.success).toBe(false);

    expect(
      bookAppointmentSchema.safeParse({
        doctorId: "11111111-1111-4111-8111-111111111111",
        startsAtIso: "2026-12-10T02:30:00.000Z",
      }).success
    ).toBe(true);

    expect(
      cancelAppointmentSchema.safeParse({
        appointmentId: "11111111-1111-4111-8111-111111111111",
        cancellationReason: "No",
      }).success
    ).toBe(false);

    expect(
      adminDoctorUpdateSchema.safeParse({
        doctorId: "11111111-1111-4111-8111-111111111111",
        profileId: "22222222-2222-4222-8222-222222222222",
        fullName: "Dr. Kyaw Zin Win",
        specialtyId: "33333333-3333-4333-8333-333333333333",
        qualificationEn: "MBBS, MMedSc",
        qualificationMy: "MBBS, MMedSc",
        bioEn: "Experienced specialist physician at Royal Care Clinic.",
        bioMy: "Royal Care ဆေးခန်းမှ အတွေ့အကြုံရှိ အထူးကုဆရာဝန်။",
        consultationInfoEn: "20-minute consultations",
        consultationInfoMy: "မိနစ် ၂၀ တိုင်ပင်ဆွေးနွေးမှု",
        isAvailable: true,
      }).success
    ).toBe(true);

    const validHours = {
      monday: { open: "08:30", close: "18:00", closed: false },
      tuesday: { open: "08:30", close: "18:00", closed: false },
      wednesday: { open: "08:30", close: "18:00", closed: false },
      thursday: { open: "08:30", close: "18:00", closed: false },
      friday: { open: "08:30", close: "18:00", closed: false },
      saturday: { open: "09:00", close: "16:00", closed: false },
      sunday: { open: null, close: null, closed: true },
    };

    expect(
      clinicSettingsSchema.safeParse({
        clinicNameEn: "Royal Care Clinic",
        clinicNameMy: "Royal Care ဆေးခန်း",
        clinicTimezone: "Asia/Yangon",
        appointmentDurationMinutes: 20,
        cancellationDeadlineHours: 2,
        bookingAdvanceDays: 30,
        contactAddressEn: "Yangon",
        contactAddressMy: "ရန်ကုန်",
        contactPhone: "+959123456",
        contactEmail: "clinic@example.com",
        notificationsEnabled: true,
        clinicOpeningHours: validHours,
      }).success
    ).toBe(true);

    expect(
      clinicSettingsSchema.safeParse({
        clinicNameEn: "Royal Care Clinic",
        clinicNameMy: "Royal Care ဆေးခန်း",
        clinicTimezone: "Asia/Yangon",
        appointmentDurationMinutes: 20,
        cancellationDeadlineHours: 2,
        bookingAdvanceDays: 30,
        contactAddressEn: "Yangon",
        contactAddressMy: "ရန်ကုန်",
        contactPhone: "+959123456",
        contactEmail: "clinic@example.com",
        notificationsEnabled: true,
        clinicOpeningHours: {
          ...validHours,
          monday: { open: "18:00", close: "08:30", closed: false },
        },
      }).success
    ).toBe(false);
  });

  it("rate limits excessive requests in a sliding window", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000, 1000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000, 2000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 10_000, 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(checkRateLimit(key, 2, 10_000, 12_000).allowed).toBe(true);
  });
});
