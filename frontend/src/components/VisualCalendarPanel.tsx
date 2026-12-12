import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Bell,
  BellOff,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  RefreshCw,
  Sparkles,
  Users,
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
import { AnimatedSelect } from './ui/AnimatedSelect';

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
  const shouldReduceMotion = useReducedMotion();
  const [monthIso, setMonthIso] = useState<string>(() => currentMonthIso());
  const [filterDoctorId, setFilterDoctorId] = useState<string>('ALL');
  const [data, setData] = useState<CalendarMonthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [togglingDate, setTogglingDate] = useState(false);
  const requestIdRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);

  const loadMonth = useCallback(async () => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    const runAttempt = async (retriesLeft: number): Promise<void> => {
      try {
        const res = await clinicApi.getCalendarMonth(
          monthIso,
          filterDoctorId !== 'ALL' ? filterDoctorId : undefined,
          guestBookings
        );
        if (requestIdRef.current !== reqId) return;
        setData(res);
        setSelectedDate((prev) => {
          if (prev && prev.startsWith(monthIso)) return prev;
          if (res.today_mmt.startsWith(monthIso)) return res.today_mmt;
          const firstWithAppt = res.days.find((d) => d.appointments.length > 0);
          return firstWithAppt?.date ?? res.days[0]?.date ?? '';
        });
        setLoading(false);
      } catch (err) {
        if (requestIdRef.current !== reqId) return;
        const isTransient = !(err instanceof ApiError) || err.status >= 500;
        if (retriesLeft > 0 && isTransient) {
          retryTimerRef.current = window.setTimeout(() => {
            if (requestIdRef.current === reqId) {
              void runAttempt(retriesLeft - 1);
            }
          }, 1100);
          return;
        }
        setError(err instanceof ApiError ? err.message : 'Unable to load clinic calendar.');
        setLoading(false);
      }
    };

    await runAttempt(2);
  }, [monthIso, filterDoctorId, guestBookings, refreshSignal, user?.id]);

  useEffect(() => {
    void loadMonth();
    return () => {
      requestIdRef.current += 1;
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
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
      className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-20"
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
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

        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:shrink-0">
          {doctors.length > 0 && user?.role !== 'DOCTOR' && (
            <AnimatedSelect
              ariaLabel="Filter calendar by specialist"
              value={filterDoctorId}
              onChange={setFilterDoctorId}
              variant="pill"
              className="sm:w-64"
              menuClassName="min-w-[260px]"
              icon={<Users className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />}
              options={[
                {
                  value: 'ALL',
                  label: t('staffAllDoctors'),
                  sublabel: `${doctors.length} specialists`,
                },
                ...doctors.map((d) => ({
                  value: d.id,
                  label: d.name,
                  sublabel: tSpecialty(d.specialty),
                })),
              ]}
            />
          )}

          <div className="inline-flex min-h-[46px] w-full items-center justify-between gap-1 rounded-full border border-hairline bg-white px-1.5 py-1 shadow-sm dark:border-white/15 dark:bg-[#12211C] sm:w-auto sm:justify-center">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              whileHover={{ scale: 1.06 }}
              transition={SPRING_CALM}
              onClick={() => setMonthIso((m) => shiftMonth(m, -1))}
              aria-label={t('calPrevMonth')}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-clinic-ink transition-colors hover:bg-clinic-canvas dark:text-[#EEF4F1] dark:hover:bg-[#192D26]"
            >
              <ChevronLeft className="h-4 w-4" />
            </motion.button>
            <div className="min-w-[128px] overflow-hidden px-2 text-center sm:min-w-[146px]">
              <motion.span
                key={`${monthIso}-${lang}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="block font-display text-sm font-bold text-clinic-ink dark:text-[#EEF4F1]"
              >
                {formatMonthLabel(monthIso, lang)}
              </motion.span>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              whileHover={{ scale: 1.06 }}
              transition={SPRING_CALM}
              onClick={() => setMonthIso((m) => shiftMonth(m, 1))}
              aria-label={t('calNextMonth')}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-clinic-ink transition-colors hover:bg-clinic-canvas dark:text-[#EEF4F1] dark:hover:bg-[#192D26]"
            >
              <ChevronRight className="h-4 w-4" />
            </motion.button>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_CALM}
            onClick={() => void loadMonth()}
            disabled={loading}
            aria-label="Refresh calendar"
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-hairline bg-white px-4 text-xs font-semibold text-clinic-ink shadow-sm transition-colors hover:border-clinic-teal disabled:opacity-60 dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1]"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'my' ? 'ပြန်စစ်မည်' : 'Refresh'}</span>
          </motion.button>
        </div>
      </div>

      {error && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-clinic-terracotta/30 bg-clinic-terracotta/10 px-4 py-3 text-xs font-medium text-clinic-terracotta">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadMonth()}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-clinic-terracotta px-3 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            <RefreshCw className="h-3 w-3" />
            {lang === 'my' ? 'ထပ်စမ်းမည်' : 'Retry'}
          </button>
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

              {(data?.days ?? []).map((day, dayIdx) => {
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
                    initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.92, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.02 }}
                    whileTap={{ scale: 0.93 }}
                    transition={{
                      ...SPRING_CALM,
                      delay: shouldReduceMotion ? 0 : Math.min(dayIdx * 0.008, 0.22),
                    }}
                    onClick={() => setSelectedDate(day.date)}
                    className={`relative flex h-14 flex-col justify-between rounded-xl border p-1 text-left transition-colors sm:h-20 sm:rounded-2xl sm:p-2.5 ${
                      isSelected
                        ? 'border-transparent bg-clinic-sage/55 dark:bg-emerald-950/55'
                        : isToday
                          ? 'border-clinic-teal/50 bg-clinic-canvas/80 dark:border-emerald-400/50 dark:bg-[#192D26]'
                          : 'border-hairline bg-white hover:border-clinic-teal/40 dark:border-white/10 dark:bg-[#0B1411]/70 dark:hover:border-emerald-400/35'
                    } ${isPast && activeApptCount === 0 ? 'opacity-55' : ''}`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="calendar-day-selected-ring"
                        transition={SPRING_CALM}
                        className="pointer-events-none absolute inset-0 rounded-[inherit] border-2 border-clinic-teal ring-2 ring-clinic-teal/25 dark:border-emerald-400 dark:ring-emerald-400/20"
                      />
                    )}
                    <div className="relative z-10 flex items-center justify-between gap-1">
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

                    <div className="relative z-10 space-y-0.5 overflow-hidden">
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
        <div className="rounded-3xl border border-hairline bg-white p-5 shadow-atelier dark:border-white/10 dark:bg-[#12211C] sm:p-6 lg:col-span-5">
          {selectedDay ? (
            <motion.div
              key={selectedDay.date}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="flex h-full flex-col justify-between gap-5"
            >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4 dark:border-white/10">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                        <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
                        {t('calSelectDayHint')}
                      </span>
                      <h3 className="mt-1.5 flex flex-wrap items-center gap-2 font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1] sm:text-2xl">
                        <span>{formatMmtDateChip(selectedDay.date, data?.today_mmt).fullLabel}</span>
                        {data?.today_mmt === selectedDay.date && (
                          <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                            {t('heroToday')}
                          </span>
                        )}
                      </h3>
                    </div>

                    {/* Tactile Animated Per-Date Reminder Switch */}
                    <motion.button
                      type="button"
                      role="switch"
                      aria-checked={selectedDay.reminder_enabled}
                      disabled={togglingDate}
                      whileTap={{ scale: 0.94 }}
                      whileHover={{ y: -1 }}
                      transition={SPRING_CALM}
                      onClick={() => void handleToggleDateReminder(selectedDay)}
                      className={`inline-flex min-h-[42px] items-center gap-2.5 rounded-full border pl-2 pr-3.5 text-xs font-semibold transition-colors ${
                        selectedDay.reminder_enabled
                          ? 'border-clinic-teal bg-clinic-sage text-clinic-sage-ink dark:border-emerald-400/50 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'border-hairline bg-clinic-canvas text-clinic-slate dark:border-white/15 dark:bg-[#0B1411] dark:text-[#9BB2A9]'
                      }`}
                    >
                      <span
                        className={`relative flex h-6 w-10 items-center rounded-full p-0.5 transition-colors ${
                          selectedDay.reminder_enabled
                            ? 'bg-clinic-teal justify-end'
                            : 'bg-clinic-ink/20 dark:bg-white/20 justify-start'
                        }`}
                      >
                        <motion.span
                          layout
                          transition={SPRING_CALM}
                          className="flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm"
                        >
                          {selectedDay.reminder_enabled ? (
                            <Bell className="h-2.5 w-2.5 text-clinic-teal" />
                          ) : (
                            <BellOff className="h-2.5 w-2.5 text-clinic-slate" />
                          )}
                        </motion.span>
                      </span>
                      <span>
                        {selectedDay.reminder_enabled ? t('calReminderOn') : t('calReminderOff')}
                      </span>
                    </motion.button>
                  </div>

                  {!selectedDay.is_holiday &&
                    data &&
                    selectedDay.date >= data.today_mmt &&
                    selectedDay.open_slots_count > 0 && (
                      <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-clinic-teal/20 bg-clinic-sage/45 px-3.5 py-2.5 text-xs font-medium text-clinic-sage-ink dark:border-emerald-400/20 dark:bg-emerald-950/35 dark:text-emerald-200">
                        <Sparkles className="h-4 w-4 shrink-0 text-clinic-teal dark:text-emerald-400" />
                        <span>
                          {lang === 'my'
                            ? `ဤရက်တွင် မိနစ် ၂၀ စမ်းသပ်ချိန် ${selectedDay.open_slots_count} ခု လွတ်နေပါသည် — စောင့်ဆိုင်းရန်မလိုဘဲ ကြိုတင်ယူနိုင်ပါသည်။`
                            : `${selectedDay.open_slots_count} open 20-min specialist slots ready — skip the waiting room.`}
                        </span>
                      </div>
                    )}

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
                      selectedDay.appointments.map((appt, apptIdx) => {
                        const fmt = formatTime12h(appt.slot_time);
                        const rangeLabel = formatSlotRange12h(
                          appt.slot_time,
                          appt.duration_minutes ?? 20
                        );
                        return (
                          <motion.div
                            key={appt.booking_code}
                            initial={shouldReduceMotion ? false : { opacity: 0, x: 10 }}
                            animate={{ opacity: 1, x: 0 }}
                            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                            transition={{ ...SPRING_CALM, delay: apptIdx * 0.05 }}
                            className="rounded-2xl border border-hairline bg-clinic-canvas/70 p-4 shadow-sm transition-shadow hover:shadow-atelier dark:border-white/10 dark:bg-[#0B1411]"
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
                          </motion.div>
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
                    <motion.button
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      transition={SPRING_CALM}
                      onClick={() => onBookOnDate(selectedDay.date)}
                      className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-clinic-teal px-5 text-sm font-semibold text-white shadow-atelier transition-colors hover:bg-clinic-teal-hover"
                    >
                      {t('calBookOnDate')}
                    </motion.button>
                  )}
            </motion.div>
          ) : loading ? (
            <div className="space-y-4 py-2">
              <div className="h-5 w-32 animate-pulse rounded-full bg-clinic-canvas dark:bg-[#192D26]" />
              <div className="h-8 w-52 animate-pulse rounded-2xl bg-clinic-canvas dark:bg-[#192D26]" />
              <div className="h-24 w-full animate-pulse rounded-2xl bg-clinic-canvas dark:bg-[#192D26]" />
              <div className="h-24 w-full animate-pulse rounded-2xl bg-clinic-canvas dark:bg-[#192D26]" />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <p className="text-sm text-clinic-slate dark:text-[#9BB2A9]">
                {lang === 'my'
                  ? 'ပြက္ခဒိန် အချက်အလက် မရရှိသေးပါ။'
                  : 'Select a day or reload the calendar schedule.'}
              </p>
              <button
                type="button"
                onClick={() => void loadMonth()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-clinic-teal px-4 text-xs font-semibold text-white hover:bg-clinic-teal-hover"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {lang === 'my' ? 'ပြက္ခဒိန် ပြန်တင်မည်' : 'Reload Calendar'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
