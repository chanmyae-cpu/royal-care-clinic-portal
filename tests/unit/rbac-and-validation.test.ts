import { describe, expect, it } from "vitest";
import { canAccessPortal, getDefaultPortalPath, hasPermission } from "@/lib/permissions/rbac";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  bookAppointmentSchema,
  cancelAppointmentSchema,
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
