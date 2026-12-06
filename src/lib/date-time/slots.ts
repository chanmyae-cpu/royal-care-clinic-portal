import type { AppointmentStatus, DoctorScheduleRow, ScheduleExceptionRow } from "@/types/database";
import type { AppointmentSlot } from "@/types/domain";
import {
  DEFAULT_CLINIC_TIMEZONE,
  addDaysToYmd,
  getDayOfWeekFromYmd,
  getTodayYmdInTimeZone,
  minutesToHm,
  parseTimeToMinutes,
  zonedDateTimeToUtc,
} from "./yangon";

export interface SlotGenerationInput {
  targetDateYmd: string;
  doctorIsAvailable: boolean;
  schedules: DoctorScheduleRow[];
  exceptions: ScheduleExceptionRow[];
  existingAppointments: Array<{
    starts_at: string;
    ends_at: string;
    status: AppointmentStatus;
  }>;
  durationMinutes?: number;
  advanceDays?: number;
  timeZone?: string;
  now?: Date;
}

const BLOCKING_STATUSES = new Set<AppointmentStatus>(["confirmed", "completed", "no_show"]);

export function generateAvailableSlots({
  targetDateYmd,
  doctorIsAvailable,
  schedules,
  exceptions,
  existingAppointments,
  durationMinutes = 20,
  advanceDays = 30,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
  now = new Date(),
}: SlotGenerationInput): AppointmentSlot[] {
  if (!doctorIsAvailable || durationMinutes <= 0) {
    return [];
  }

  const todayYmd = getTodayYmdInTimeZone(now, timeZone);
  const maxYmd = addDaysToYmd(todayYmd, advanceDays);

  if (targetDateYmd < todayYmd || targetDateYmd > maxYmd) {
    return [];
  }

  const dayExceptions = exceptions.filter((ex) => ex.exception_date === targetDateYmd);

  // Full-day clinic closure or full-day doctor holiday/time-off removes all slots
  const hasFullDayBlock = dayExceptions.some(
    (ex) =>
      (ex.exception_type === "clinic_closure" ||
        ex.exception_type === "holiday" ||
        ex.exception_type === "time_off") &&
      ex.start_time === null &&
      ex.end_time === null
  );
  if (hasFullDayBlock) {
    return [];
  }

  const dow = getDayOfWeekFromYmd(targetDateYmd);
  const baseSchedule = schedules.find((s) => s.day_of_week === dow && s.is_active);
  const customHours = dayExceptions.find(
    (ex) => ex.exception_type === "custom_hours" && ex.start_time !== null && ex.end_time !== null
  );

  let startMin: number;
  let endMin: number;
  let breakStartMin: number | null = null;
  let breakEndMin: number | null = null;

  if (customHours && customHours.start_time && customHours.end_time) {
    startMin = parseTimeToMinutes(customHours.start_time);
    endMin = parseTimeToMinutes(customHours.end_time);
  } else if (baseSchedule) {
    startMin = parseTimeToMinutes(baseSchedule.start_time);
    endMin = parseTimeToMinutes(baseSchedule.end_time);
    if (baseSchedule.break_start && baseSchedule.break_end) {
      breakStartMin = parseTimeToMinutes(baseSchedule.break_start);
      breakEndMin = parseTimeToMinutes(baseSchedule.break_end);
    }
  } else {
    return [];
  }

  if (endMin <= startMin) {
    return [];
  }

  const partialBlockedWindows = dayExceptions
    .filter(
      (ex) =>
        (ex.exception_type === "clinic_closure" ||
          ex.exception_type === "holiday" ||
          ex.exception_type === "time_off") &&
        ex.start_time !== null &&
        ex.end_time !== null
    )
    .map((ex) => ({
      startMs: zonedDateTimeToUtc(targetDateYmd, ex.start_time!, timeZone).getTime(),
      endMs: zonedDateTimeToUtc(targetDateYmd, ex.end_time!, timeZone).getTime(),
    }));

  const activeBookings = existingAppointments
    .filter((appt) => BLOCKING_STATUSES.has(appt.status))
    .map((appt) => ({
      startMs: new Date(appt.starts_at).getTime(),
      endMs: new Date(appt.ends_at).getTime(),
    }));

  const nowMs = now.getTime();
  const slots: AppointmentSlot[] = [];

  for (let cursor = startMin; cursor + durationMinutes <= endMin; cursor += durationMinutes) {
    const slotEndMin = cursor + durationMinutes;

    // Exclude break window overlap
    if (
      breakStartMin !== null &&
      breakEndMin !== null &&
      cursor < breakEndMin &&
      slotEndMin > breakStartMin
    ) {
      continue;
    }

    const startTimeLocal = minutesToHm(cursor);
    const endTimeLocal = minutesToHm(slotEndMin);
    const startUtc = zonedDateTimeToUtc(targetDateYmd, startTimeLocal, timeZone);
    const endUtc = new Date(startUtc.getTime() + durationMinutes * 60_000);
    const startMs = startUtc.getTime();
    const endMs = endUtc.getTime();

    // Exclude past slots
    if (startMs <= nowMs) {
      continue;
    }

    // Exclude partial day exceptions
    const overlapsException = partialBlockedWindows.some(
      (w) => startMs < w.endMs && endMs > w.startMs
    );
    if (overlapsException) {
      continue;
    }

    // Exclude existing non-cancelled bookings
    const overlapsBooking = activeBookings.some((b) => startMs < b.endMs && endMs > b.startMs);
    if (overlapsBooking) {
      continue;
    }

    slots.push({
      startsAtIso: startUtc.toISOString(),
      endsAtIso: endUtc.toISOString(),
      startTimeLocal,
      endTimeLocal,
      label: `${startTimeLocal}–${endTimeLocal}`,
    });
  }

  return slots;
}

export function canPatientCancelAppointment(
  startsAtIso: string,
  cancellationDeadlineHours: number,
  now: Date = new Date()
): boolean {
  const startsMs = new Date(startsAtIso).getTime();
  const diffMs = startsMs - now.getTime();
  return diffMs >= cancellationDeadlineHours * 3_600_000;
}
