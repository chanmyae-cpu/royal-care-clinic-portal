import type { LocaleCode } from "@/types/database";

const YMD_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})(?::\d{2})?$/;

export const DEFAULT_CLINIC_TIMEZONE = "Asia/Yangon";

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = Number.parseInt(part.value, 10);
    }
  }

  return {
    year: map.year ?? date.getUTCFullYear(),
    month: map.month ?? date.getUTCMonth() + 1,
    day: map.day ?? date.getUTCDate(),
    hour: map.hour === 24 ? 0 : (map.hour ?? 0),
    minute: map.minute ?? 0,
    second: map.second ?? 0,
  };
}

export function getTodayYmdInTimeZone(
  now: Date = new Date(),
  timeZone: string = DEFAULT_CLINIC_TIMEZONE
): string {
  const p = getZonedParts(now, timeZone);
  return `${String(p.year).padStart(4, "0")}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function getDateYmdInTimeZone(
  date: Date | string,
  timeZone: string = DEFAULT_CLINIC_TIMEZONE
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return getTodayYmdInTimeZone(d, timeZone);
}

export function addDaysToYmd(ymd: string, days: number): string {
  const match = YMD_PATTERN.exec(ymd);
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date: ${ymd}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

export function getDayOfWeekFromYmd(ymd: string): number {
  const match = YMD_PATTERN.exec(ymd);
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date: ${ymd}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function parseTimeToMinutes(timeStr: string): number {
  const match = TIME_PATTERN.exec(timeStr.trim());
  if (!match) {
    throw new Error(`Invalid HH:MM time: ${timeStr}`);
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export function minutesToHm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function zonedDateTimeToUtc(
  ymd: string,
  timeHm: string,
  timeZone: string = DEFAULT_CLINIC_TIMEZONE
): Date {
  const dateMatch = YMD_PATTERN.exec(ymd);
  const timeMatch = TIME_PATTERN.exec(timeHm.trim());
  if (!dateMatch || !timeMatch) {
    throw new Error(`Invalid date/time: ${ymd} ${timeHm}`);
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let guess = targetAsUtc;

  for (let i = 0; i < 2; i += 1) {
    const parts = getZonedParts(new Date(guess), timeZone);
    const actualAsUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
      0
    );
    const diff = actualAsUtc - targetAsUtc;
    guess -= diff;
  }

  return new Date(guess);
}

export function formatClinicDate(
  isoOrDate: string | Date,
  locale: LocaleCode,
  timeZone: string = DEFAULT_CLINIC_TIMEZONE
): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const intlLocale = locale === "my" ? "my-MM" : "en-GB";
  return new Intl.DateTimeFormat(intlLocale, {
    timeZone,
    year: "numeric",
    month: "short",
    day: "numeric",
    weekday: "short",
  }).format(date);
}

export function formatClinicTime(
  isoOrDate: string | Date,
  locale: LocaleCode,
  timeZone: string = DEFAULT_CLINIC_TIMEZONE
): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const intlLocale = locale === "my" ? "my-MM" : "en-US";
  return new Intl.DateTimeFormat(intlLocale, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatClinicDateTime(
  isoOrDate: string | Date,
  locale: LocaleCode,
  timeZone: string = DEFAULT_CLINIC_TIMEZONE
): string {
  return `${formatClinicDate(isoOrDate, locale, timeZone)} · ${formatClinicTime(isoOrDate, locale, timeZone)}`;
}
