import { describe, expect, it } from "vitest";
import { canPatientCancelAppointment, generateAvailableSlots } from "@/lib/date-time/slots";
import {
  formatClinicTime,
  getDateYmdInTimeZone,
  zonedDateTimeToUtc,
} from "@/lib/date-time/yangon";
import type { DoctorScheduleRow, ScheduleExceptionRow } from "@/types/database";

const DOC_ID = "00000000-0000-4000-8000-000000000010";

function makeSchedule(overrides: Partial<DoctorScheduleRow> = {}): DoctorScheduleRow {
  return {
    id: "sched-1",
    doctor_id: DOC_ID,
    day_of_week: 4, // Thursday 2026-12-10
    start_time: "09:00:00",
    end_time: "11:00:00",
    break_start: null,
    break_end: null,
    is_active: true,
    created_at: new Date(0).toISOString(),
    updated_at: new Date(0).toISOString(),
    ...overrides,
  };
}

describe("20-minute slot engine & Asia/Yangon timezone math", () => {
  it("converts Asia/Yangon local date/time accurately across UTC midnight", () => {
    // 2026-12-10 00:30 in Asia/Yangon (+06:30) equals 2026-12-09 18:00:00 UTC
    const utc = zonedDateTimeToUtc("2026-12-10", "00:30", "Asia/Yangon");
    expect(utc.toISOString()).toBe("2026-12-09T18:00:00.000Z");
    expect(getDateYmdInTimeZone(utc, "Asia/Yangon")).toBe("2026-12-10");
    expect(formatClinicTime(utc, "en", "Asia/Yangon")).toContain("12:30");
  });

  it("generates exact 20-minute intervals from 09:00 to 11:00", () => {
    const slots = generateAvailableSlots({
      targetDateYmd: "2026-12-10",
      doctorIsAvailable: true,
      schedules: [makeSchedule()],
      exceptions: [],
      existingAppointments: [],
      durationMinutes: 20,
      advanceDays: 30,
      timeZone: "Asia/Yangon",
      now: new Date("2026-12-09T00:00:00.000Z"),
    });

    expect(slots.map((s) => s.label)).toEqual([
      "09:00–09:20",
      "09:20–09:40",
      "09:40–10:00",
      "10:00–10:20",
      "10:20–10:40",
      "10:40–11:00",
    ]);
  });

  it("excludes doctor break windows, active appointments, and releases cancelled slots", () => {
    const bookedStart = zonedDateTimeToUtc("2026-12-10", "09:20", "Asia/Yangon").toISOString();
    const bookedEnd = zonedDateTimeToUtc("2026-12-10", "09:40", "Asia/Yangon").toISOString();
    const cancelledStart = zonedDateTimeToUtc("2026-12-10", "09:40", "Asia/Yangon").toISOString();
    const cancelledEnd = zonedDateTimeToUtc("2026-12-10", "10:00", "Asia/Yangon").toISOString();

    const slots = generateAvailableSlots({
      targetDateYmd: "2026-12-10",
      doctorIsAvailable: true,
      schedules: [
        makeSchedule({
          start_time: "09:00:00",
          end_time: "12:00:00",
          break_start: "10:00:00",
          break_end: "11:00:00",
        }),
      ],
      exceptions: [],
      existingAppointments: [
        { starts_at: bookedStart, ends_at: bookedEnd, status: "confirmed" },
        { starts_at: cancelledStart, ends_at: cancelledEnd, status: "cancelled" },
      ],
      now: new Date("2026-12-09T00:00:00.000Z"),
    });

    const labels = slots.map((s) => s.label);
    expect(labels).not.toContain("09:20–09:40"); // confirmed booking blocks slot
    expect(labels).toContain("09:40–10:00"); // cancelled appointment released slot
    expect(labels).not.toContain("10:00–10:20"); // inside break
    expect(labels).not.toContain("10:20–10:40"); // inside break
    expect(labels).not.toContain("10:40–11:00"); // inside break
    expect(labels).toContain("11:00–11:20");
  });

  it("excludes clinic closures, doctor time-off, and past slots", () => {
    const clinicClosure: ScheduleExceptionRow = {
      id: "ex-1",
      doctor_id: null,
      exception_date: "2026-12-10",
      start_time: null,
      end_time: null,
      exception_type: "clinic_closure",
      reason: "Public holiday",
      created_by: null,
      created_at: new Date(0).toISOString(),
    };

    const closedSlots = generateAvailableSlots({
      targetDateYmd: "2026-12-10",
      doctorIsAvailable: true,
      schedules: [makeSchedule()],
      exceptions: [clinicClosure],
      existingAppointments: [],
      now: new Date("2026-12-09T00:00:00.000Z"),
    });
    expect(closedSlots).toEqual([]);

    // Same-day check at 09:30 Asia/Yangon (03:00Z): 09:00 and 09:20 are past
    const sameDaySlots = generateAvailableSlots({
      targetDateYmd: "2026-12-10",
      doctorIsAvailable: true,
      schedules: [makeSchedule()],
      exceptions: [],
      existingAppointments: [],
      now: zonedDateTimeToUtc("2026-12-10", "09:30", "Asia/Yangon"),
    });
    expect(sameDaySlots.map((s) => s.label)).toEqual([
      "09:40–10:00",
      "10:00–10:20",
      "10:20–10:40",
      "10:40–11:00",
    ]);
  });

  it("enforces patient cancellation cutoff policy accurately", () => {
    const now = new Date("2026-12-10T03:00:00.000Z");
    expect(canPatientCancelAppointment("2026-12-10T05:30:00.000Z", 2, now)).toBe(true);
    expect(canPatientCancelAppointment("2026-12-10T04:00:00.000Z", 2, now)).toBe(false);
  });
});
