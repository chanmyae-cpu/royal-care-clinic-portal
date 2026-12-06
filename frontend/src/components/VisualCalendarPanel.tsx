import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bell,
  BellOff,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
} from 'lucide-react';
import { ApiError, clinicApi, formatMmtDateChip, type StoredGuestBooking } from '../lib/api';
import { DaypartIcon, formatSlotRange12h, formatTime12h } from '../lib/timeFormat';
import { useAppSettings } from '../contexts/AppSettingsContext';
import type {
  CalendarDaySummary,
  CalendarMonthResponse,
  DoctorOut,
  UserProfile,
} from '../types/clinic';
import { SPRING_CALM } from './motion/Primitives';

interface VisualCalendarPanelProps {
  user: UserProfile | null;
  doctors?: DoctorOut[];
  guestBookings: StoredGuestBooking[];
  refreshSignal?: number;
  onBookOnDate?: (dateIso: string) => void;
  onOpenSignIn?: () => void;
  onNotificationMutated?: () => void;
}

const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_MY = ['တနင်္ဂနွေ', 'တနင်္လာ', 'အင်္ဂါ', 'ဗုဒ္ဓဟူး', 'ကြာသပတေး', 'သောကြာ', 'စနေ'];
const WEEKDAYS_MY_SHORT = ['နွေ', 'လာ', 'ဂါ', 'ဟူး', 'တေး', 'ကြာ', 'နေ'];

function currentMonthIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Yangon',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '12';
  return `${y}-${m}`;
}

function shiftMonth(monthIso: string, delta: number): string {
  const [y, m] = monthIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthIso: string, lang: 'en' | 'my'): string {
  const [y, m] = monthIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, 15));
  return new Intl.DateTimeFormat(lang === 'my' ? 'my-MM' : 'en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export const VisualCalendarPanel: React.FC<VisualCalendarPanelProps> = ({
  user,
  doctors = [],
  guestBookings,
  refreshSignal = 0,
  onBookOnDate,
  onOpenSignIn,
  onNotificationMutated,
}) => {
  const { t, lang, tSpecialty } = useAppSettings();
  const [monthIso, setMonthIso] = useState<string>(() => currentMonthIso());
  const [filterDoctorId, setFilterDoctorId] = useState<string>('ALL');
  const [data, setData] = useState<CalendarMonthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [togglingDate, setTogglingDate] = useState(false);

  const loadMonth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await clinicApi.getCalendarMonth(
        monthIso,
        filterDoctorId !== 'ALL' ? filterDoctorId : undefined,
        guestBookings
      );
      setData(res);
      setSelectedDate((prev) => {
        if (prev && prev.startsWith(monthIso)) return prev;
        if (res.today_mmt.startsWith(monthIso)) return res.today_mmt;
        const firstWithAppt = res.days.find((d) => d.appointments.length > 0);
        return firstWithAppt?.date ?? res.days[0]?.date ?? '';
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load clinic calendar.');
    } finally {
      setLoading(false);
    }
  }, [monthIso, filterDoctorId, guestBookings, refreshSignal]);

  useEffect(() => {
    void loadMonth();
  }, [loadMonth]);

  const leadingEmptyDays = useMemo(() => {
    const [y, m] = monthIso.split('-').map(Number);
    return new Date(Date.UTC(y, (m || 1) - 1, 1)).getUTCDay();
  }, [monthIso]);

  const selectedDay: CalendarDaySummary | null = useMemo(() => {
    if (!data || !selectedDate) return null;
    return data.days.find((d) => d.date === selectedDate) ?? null;
  }, [data, selectedDate]);

  const handleToggleDateReminder = async (day: CalendarDaySummary) => {
    if (!user) {
      onOpenSignIn?.();
      return;
    }
    setTogglingDate(true);
    try {
      const res = await clinicApi.toggleDateNotification(day.date, !day.reminder_enabled);
      setData((prev) =>
        prev
          ? {
              ...prev,
              days: prev.days.map((d) =>
                d.date === day.date ? { ...d, reminder_enabled: res.enabled } : d
              ),
            }
          : prev
      );
      onNotificationMutated?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update date notification.');
    } finally {
      setTogglingDate(false);
    }
  };

  const weekdayLabels = lang === 'my' ? WEEKDAYS_MY : WEEKDAYS_EN;
  const weekdayShortLabels = lang === 'my' ? WEEKDAYS_MY_SHORT : WEEKDAYS_EN;
  const isStaffOrAdmin = user?.role === 'STAFF' || user?.role === 'ADMIN';

  return (
    <section
      id="section-visual-calendar"
      className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6 lg:px-10"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
            {t('calEyebrow')}
          </span>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-4xl">
            {t('calHeading')}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-clinic-slate dark:text-[#9BB2A9]">
            {t('calSubtitle')}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
          {doctors.length > 0 && user?.role !== 'DOCTOR' && (
            <select
              aria-label="Filter calendar by specialist"
              value={filterDoctorId}
              onChange={(e) => setFilterDoctorId(e.target.value)}
              className="min-h-[42px] w-full max-w-full rounded-full border border-hairline bg-white px-4 text-xs font-semibold text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1] sm:w-auto"
            >
              <option value="ALL">{t('staffAllDoctors')}</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {tSpecialty(d.specialty)}
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white p-1 shadow-sm dark:border-white/15 dark:bg-[#12211C]">
            <button
              type="button"
              onClick={() => setMonthIso((m) => shiftMonth(m, -1))}
              aria-label={t('calPrevMonth')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-clinic-ink hover:bg-clinic-canvas dark:text-[#EEF4F1] dark:hover:bg-[#192D26]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[112px] px-2 text-center font-display text-sm font-bold text-clinic-ink dark:text-[#EEF4F1] sm:min-w-[140px]">
              {formatMonthLabel(monthIso, lang)}
            </span>
            <button
              type="button"
              onClick={() => setMonthIso((m) => shiftMonth(m, 1))}
              aria-label={t('calNextMonth')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-clinic-ink hover:bg-clinic-canvas dark:text-[#EEF4F1] dark:hover:bg-[#192D26]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-5 rounded-2xl border border-clinic-terracotta/30 bg-clinic-terracotta/10 px-4 py-3 text-xs font-medium text-clinic-terracotta">
          {error}
        </div>
      )}

      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Monthly Grid */}
        <div className="rounded-3xl border border-hairline bg-white p-3.5 shadow-atelier dark:border-white/10 dark:bg-[#12211C] sm:p-6 lg:col-span-7">
          <div className="grid grid-cols-7 gap-1 pb-3 text-center sm:gap-1.5">
            {weekdayLabels.map((wd, idx) => (
              <div
                key={wd}
                className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]"
              >
                <span className="sm:hidden">{weekdayShortLabels[idx]}</span>
                <span className="hidden sm:inline">{wd}</span>
              </div>
            ))}
          </div>

          {loading && !data ? (
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {Array.from({ length: 35 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-xl bg-clinic-canvas dark:bg-[#192D26] sm:h-20 sm:rounded-2xl"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {Array.from({ length: leadingEmptyDays }).map((_, i) => (
                <div key={`pad-${i}`} className="h-14 sm:h-20" />
              ))}

              {(data?.days ?? []).map((day) => {
                const dayNum = Number(day.date.split('-')[2]);
                const isToday = data?.today_mmt === day.date;
                const isSelected = selectedDate === day.date;
                const activeApptCount =
                  day.booked_count + day.checked_in_count + day.completed_count;
                const isPast = data ? day.date < data.today_mmt : false;

                return (
                  <motion.button
                    key={day.date}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_CALM}
                    onClick={() => setSelectedDate(day.date)}
                    className={`relative flex h-14 flex-col justify-between rounded-xl border p-1 text-left transition-colors sm:h-20 sm:rounded-2xl sm:p-2.5 ${
                      isSelected
                        ? 'border-clinic-teal bg-clinic-sage/60 ring-2 ring-clinic-teal/30 dark:border-emerald-400 dark:bg-emerald-950/60'
                        : isToday
                          ? 'border-clinic-teal/50 bg-clinic-canvas/80 dark:border-emerald-400/50 dark:bg-[#192D26]'
                          : 'border-hairline bg-white hover:border-clinic-teal/40 dark:border-white/10 dark:bg-[#0B1411]/70 dark:hover:border-emerald-400/35'
                    } ${isPast && activeApptCount === 0 ? 'opacity-55' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`font-mono text-xs font-bold tabular-nums sm:text-sm ${
                          isToday
                            ? 'text-clinic-teal dark:text-emerald-300'
                            : 'text-clinic-ink dark:text-[#EEF4F1]'
                        }`}
                      >
                        {dayNum}
                      </span>
                      {user && (
                        <span
                          title={
                            day.reminder_enabled
                              ? t('calReminderOn')
                              : t('calReminderOff')
                          }
                          className="shrink-0"
                        >
                          {day.reminder_enabled ? (
                            <Bell className="h-3 w-3 text-clinic-teal dark:text-emerald-400" />
                          ) : (
                            <BellOff className="h-3 w-3 text-clinic-slate/45 dark:text-[#6E857D]" />
                          )}
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 overflow-hidden">
                      {activeApptCount > 0 && (
                        <span className="block truncate rounded-md bg-clinic-teal px-1 py-0.5 text-center font-mono text-[10px] font-semibold text-white sm:px-1.5 sm:text-left">
                          {activeApptCount}
                          <span className="hidden sm:inline">
                            {' '}
                            {lang === 'my' ? t('calVisitsCount') : 'appt'}
                          </span>
                        </span>
                      )}
                      {day.is_holiday ? (
                        <span className="block truncate text-[10px] font-medium text-clinic-terracotta">
                          {lang === 'my' ? 'ပိတ်' : 'Off'}
                        </span>
                      ) : (
                        !isPast &&
                        day.open_slots_count > 0 &&
                        activeApptCount === 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-clinic-teal/80 dark:text-emerald-400/80">
                            <span className="h-1.5 w-1.5 rounded-full bg-clinic-teal dark:bg-emerald-400" />
                            <span className="hidden sm:inline">
                              {lang === 'my' ? 'ဖွင့်' : 'Open'}
                            </span>
                          </span>
                        )
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Selected Day Details + Date Notification ON/OFF Switch */}
        <div className="rounded-3xl border border-hairline bg-white p-6 shadow-atelier dark:border-white/10 dark:bg-[#12211C] lg:col-span-5">
          {selectedDay ? (
            <div className="flex h-full flex-col justify-between gap-5">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4 dark:border-white/10">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                      <CalendarIcon className="h-3.5 w-3.5" />
                      {t('calSelectDayHint')}
                    </span>
                    <h3 className="mt-1 font-display text-2xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
                      {formatMmtDateChip(selectedDay.date, data?.today_mmt).fullLabel}
                      {data?.today_mmt === selectedDay.date && (
                        <span className="ml-2 rounded-full bg-clinic-sage px-2.5 py-0.5 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                          {t('heroToday')}
                        </span>
                      )}
                    </h3>
                  </div>

                  {/* Direct Per-Date Notification Reminder Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={selectedDay.reminder_enabled}
                    disabled={togglingDate}
                    onClick={() => void handleToggleDateReminder(selectedDay)}
                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                      selectedDay.reminder_enabled
                        ? 'border-clinic-teal bg-clinic-sage text-clinic-sage-ink dark:border-emerald-400/50 dark:bg-emerald-950/70 dark:text-emerald-300'
                        : 'border-hairline bg-clinic-canvas text-clinic-slate dark:border-white/15 dark:bg-[#0B1411] dark:text-[#9BB2A9]'
                    }`}
                  >
                    {selectedDay.reminder_enabled ? (
                      <Bell className="h-3.5 w-3.5" />
                    ) : (
                      <BellOff className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {selectedDay.reminder_enabled ? t('calReminderOn') : t('calReminderOff')}
                    </span>
                  </button>
                </div>

                {selectedDay.is_holiday && (
                  <div className="mt-4 rounded-2xl border border-clinic-terracotta/30 bg-clinic-terracotta/10 px-4 py-3 text-xs font-semibold text-clinic-terracotta">
                    {t('calHolidayBadge')}: {selectedDay.holiday_reason}
                  </div>
                )}

                <div className="mt-5 space-y-3">
                  {selectedDay.appointments.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-hairline bg-clinic-canvas/60 px-5 py-8 text-center text-sm text-clinic-slate dark:border-white/10 dark:bg-[#0B1411]/60 dark:text-[#9BB2A9]">
                      {t('calNoVisitsOnDay')}
                    </div>
                  ) : (
                    selectedDay.appointments.map((appt) => {
                      const fmt = formatTime12h(appt.slot_time);
                      const rangeLabel = formatSlotRange12h(
                        appt.slot_time,
                        appt.duration_minutes ?? 20
                      );
                      return (
                        <div
                          key={appt.booking_code}
                          className="rounded-2xl border border-hairline bg-clinic-canvas/70 p-4 dark:border-white/10 dark:bg-[#0B1411]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                              <DaypartIcon daypart={fmt.daypart} className="h-3.5 w-3.5" />
                              <Clock className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                              {rangeLabel}
                            </span>
                            <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 text-[11px] font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                              {appt.status.replace('_', ' ')}
                            </span>
                          </div>

                          <p className="mt-2 font-display text-base font-bold text-clinic-ink dark:text-[#EEF4F1]">
                            {appt.doctor_name}
                          </p>
                          <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
                            {tSpecialty(appt.doctor_specialty)} · {appt.booking_code}
                          </p>

                          <div className="mt-2.5 flex items-center gap-2 text-xs font-medium text-clinic-ink dark:text-[#EEF4F1]">
                            {(user?.role === 'DOCTOR' || isStaffOrAdmin) && (
                              <Lock className="h-3 w-3 text-clinic-teal dark:text-emerald-400" />
                            )}
                            <span>{appt.patient_name}</span>
                            <span className="font-mono text-[11px] text-clinic-slate dark:text-[#9BB2A9]">
                              ({appt.patient_number})
                            </span>
                          </div>
                          {appt.reason && (
                            <p className="mt-1 line-clamp-2 text-xs text-clinic-slate dark:text-[#9BB2A9]">
                              {appt.reason}
                            </p>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {onBookOnDate &&
                data &&
                selectedDay.date >= data.today_mmt &&
                selectedDay.open_slots_count > 0 &&
                (!user || user.role === 'PATIENT') && (
                  <button
                    type="button"
                    onClick={() => onBookOnDate(selectedDay.date)}
                    className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-clinic-teal px-5 text-sm font-semibold text-white transition-colors hover:bg-clinic-teal-hover"
                  >
                    {t('calBookOnDate')}
                  </button>
                )}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};
