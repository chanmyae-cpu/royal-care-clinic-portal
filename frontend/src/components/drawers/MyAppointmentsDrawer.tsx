import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CalendarCheck2,
  CalendarClock,
  MapPin,
  PhoneCall,
  Ticket,
  Video,
  X,
} from 'lucide-react';
import { ApiError, clinicApi, formatMmk, formatMmtDateChip } from '../../lib/api';
import { DaypartIcon, formatTime12h } from '../../lib/timeFormat';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type { AppointmentOut, DoctorOut } from '../../types/clinic';
import { DoctorAvatar } from '../DoctorAvatar';
import { SPRING_CALM } from '../motion/Primitives';
import { PrivacyShieldSurface } from '../security/PrivacyShieldSurface';
import { DigitalPass3D } from './DigitalPass3D';

interface MyAppointmentsDrawerProps {
  open: boolean;
  appointments: AppointmentOut[];
  loading: boolean;
  todayIso?: string;
  availableDates: string[];
  onClose: () => void;
  onAppointmentUpdated: () => void;
  onOpenSignIn: () => void;
  isSignedIn: boolean;
}

type TabKey = 'upcoming' | 'completed' | 'cancelled';

const CANCEL_PRESETS = [
  'Schedule changed',
  'Symptoms improved',
  'Rescheduling time',
  'Travel delay in Mandalay',
];

export const MyAppointmentsDrawer: React.FC<MyAppointmentsDrawerProps> = ({
  open,
  appointments,
  loading,
  todayIso,
  availableDates,
  onClose,
  onAppointmentUpdated,
  onOpenSignIn,
  isSignedIn,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('upcoming');
  const [cancellingCode, setCancellingCode] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('Schedule changed');
  const [submittingCancel, setSubmittingCancel] = useState(false);

  const [reschedulingAppt, setReschedulingAppt] = useState<AppointmentOut | null>(null);
  const [reschedDate, setReschedDate] = useState<string>(availableDates[0] ?? '');
  const [reschedDoctors, setReschedDoctors] = useState<DoctorOut[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submittingResched, setSubmittingResched] = useState(false);

  const [actionError, setActionError] = useState<{
    code: string;
    message: string;
    receptionPhone?: string;
  } | null>(null);
  const [inspectPass, setInspectPass] = useState<AppointmentOut | null>(null);
  const { t, tSpecialty } = useAppSettings();

  useEffect(() => {
    if (!open) {
      setCancellingCode(null);
      setReschedulingAppt(null);
      setActionError(null);
      setInspectPass(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!reschedulingAppt || !reschedDate) return;
    setLoadingSlots(true);
    clinicApi
      .getDoctors({ date: reschedDate })
      .then((res) => setReschedDoctors(res.doctors))
      .catch(() => setReschedDoctors([]))
      .finally(() => setLoadingSlots(false));
  }, [reschedulingAppt, reschedDate]);

  const grouped = useMemo(() => {
    return {
      upcoming: appointments.filter(
        (a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN'
      ),
      completed: appointments.filter(
        (a) => a.status === 'COMPLETED' || a.status === 'NO_SHOW'
      ),
      cancelled: appointments.filter((a) => a.status === 'CANCELLED'),
    };
  }, [appointments]);

  const visibleList = grouped[activeTab];

  const handleConfirmCancel = async (bookingCode: string) => {
    setSubmittingCancel(true);
    setActionError(null);
    try {
      await clinicApi.cancelAppointment(bookingCode, cancelReason);
      setCancellingCode(null);
      onAppointmentUpdated();
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError({
          code: bookingCode,
          message: err.message,
          receptionPhone: err.receptionPhone,
        });
      } else {
        setActionError({
          code: bookingCode,
          message: 'Unable to cancel appointment right now.',
        });
      }
    } finally {
      setSubmittingCancel(false);
    }
  };

  const handlePickRescheduleSlot = async (bookingCode: string, slotTime: string) => {
    if (!reschedDate || submittingResched) return;
    setSubmittingResched(true);
    setActionError(null);
    try {
      await clinicApi.rescheduleAppointment(bookingCode, reschedDate, slotTime);
      setReschedulingAppt(null);
      onAppointmentUpdated();
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError({
          code: bookingCode,
          message: err.message,
          receptionPhone: err.receptionPhone,
        });
      } else {
        setActionError({
          code: bookingCode,
          message: 'Unable to reschedule right now.',
        });
      }
    } finally {
      setSubmittingResched(false);
    }
  };

  const matchedReschedDoctor = reschedulingAppt
    ? reschedDoctors.find((d) => d.id === reschedulingAppt.doctor_id)
    : undefined;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="my-appointments-wrapper"
          role="dialog"
          aria-modal="true"
          aria-labelledby="my-appointments-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[80] flex justify-end"
        >
          <div
            onClick={onClose}
            className="fixed inset-0 bg-clinic-obsidian/40 backdrop-blur-md"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_CALM}
            className="atelier-scroll relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-hairline bg-clinic-canvas p-6 shadow-atelier-lg dark:border-white/10 dark:bg-[#0B1411] sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-hairline pb-5 dark:border-white/10">
              <div>
                <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                  Patient Bookings
                </span>
                <h2
                  id="my-appointments-title"
                  className="mt-1 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1]"
                >
                  {t('navMyBookings')}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close appointments drawer"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-white text-clinic-slate transition-colors hover:text-clinic-ink dark:border-white/10 dark:bg-[#12211C] dark:text-[#9BB2A9] dark:hover:text-[#EEF4F1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {inspectPass ? (
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => setInspectPass(null)}
                  className="mb-4 min-h-[44px] text-xs font-semibold text-clinic-teal hover:underline dark:text-emerald-400"
                >
                  ← Back to Appointments
                </button>
                <DigitalPass3D
                  appointment={inspectPass}
                  todayIso={todayIso}
                  onViewAppointments={() => setInspectPass(null)}
                  onClose={onClose}
                />
              </div>
            ) : (
              <>
                <div className="relative isolate mt-5 grid grid-cols-3 gap-1 rounded-full border border-hairline bg-white p-1 dark:border-white/10 dark:bg-[#12211C]">
                  {(
                    [
                      { key: 'upcoming', label: `Upcoming (${grouped.upcoming.length})` },
                      { key: 'completed', label: `Completed (${grouped.completed.length})` },
                      { key: 'cancelled', label: `Cancelled (${grouped.cancelled.length})` },
                    ] as const
                  ).map((tab) => {
                    const active = activeTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => {
                          setActiveTab(tab.key);
                          setCancellingCode(null);
                          setReschedulingAppt(null);
                          setActionError(null);
                        }}
                        className={`relative min-h-[40px] rounded-full px-3 text-xs font-semibold transition-colors ${
                          active
                            ? 'text-white'
                            : 'text-clinic-slate hover:text-clinic-ink dark:text-[#9BB2A9] dark:hover:text-[#EEF4F1]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="my-appts-tab-pill"
                            transition={SPRING_CALM}
                            className="absolute inset-0 z-0 rounded-full bg-clinic-ink dark:bg-clinic-teal"
                          />
                        )}
                        <span className="relative z-10 tabular-nums">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {!isSignedIn && appointments.length === 0 && (
                  <div className="mt-6 rounded-3xl border border-hairline bg-white p-6 text-center shadow-atelier dark:border-white/10 dark:bg-[#12211C]">
                    <CalendarCheck2 className="mx-auto h-7 w-7 text-clinic-teal dark:text-emerald-400" />
                    <h3 className="mt-3 font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
                      Sign in to sync your bookings
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-clinic-slate dark:text-[#9BB2A9]">
                      Bookings created in this browser appear automatically, or sign in to view
                      your full Mandalay visit history.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSignIn();
                      }}
                      className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-clinic-teal px-6 text-xs font-semibold text-white transition-colors hover:bg-clinic-teal-hover"
                    >
                      {t('navSignIn')}
                    </button>
                  </div>
                )}

                <div className="mt-6 space-y-4">
                  <PrivacyShieldSurface
                    watermarkText="MY PROTECTED BOOKINGS · ROYAL CARE"
                    className="space-y-4 rounded-3xl"
                  >
                  {loading && appointments.length === 0 ? (
                    <div className="h-36 animate-pulse rounded-3xl border border-hairline bg-white p-6 dark:border-white/10 dark:bg-[#12211C]" />
                  ) : visibleList.length === 0 ? (
                    <div className="rounded-3xl border border-hairline bg-white p-8 text-center dark:border-white/10 dark:bg-[#12211C]">
                      <p className="font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
                        No {activeTab} appointments
                      </p>
                      <p className="mt-1 text-xs text-clinic-slate dark:text-[#9BB2A9]">
                        Appointments under this section will appear here automatically.
                      </p>
                    </div>
                  ) : (
                    <AnimatePresence mode="popLayout">
                      {visibleList.map((appt) => {
                        const chip = formatMmtDateChip(appt.slot_date, todayIso);
                        const timeFmt = formatTime12h(appt.slot_time);
                        const isCancelling = cancellingCode === appt.booking_code;
                        const isRescheduling = reschedulingAppt?.booking_code === appt.booking_code;
                        const matchingError =
                          actionError?.code === appt.booking_code ? actionError : null;

                        return (
                          <motion.div
                            key={appt.booking_code}
                            layout
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                            transition={SPRING_CALM}
                            className="rounded-3xl border border-hairline bg-white p-6 shadow-atelier dark:border-white/10 dark:bg-[#12211C]"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3">
                                <DoctorAvatar
                                  doctorId={appt.doctor_id}
                                  name={appt.doctor_name}
                                  specialty={appt.doctor_specialty}
                                  size="sm"
                                />
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                                      {appt.booking_code}
                                    </span>
                                    <span className="rounded-full bg-clinic-canvas px-2 py-0.5 font-mono text-[11px] font-semibold text-clinic-slate dark:bg-[#192D26] dark:text-[#9BB2A9]">
                                      ID: {appt.patient_number}
                                    </span>
                                    <span
                                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                        appt.status === 'COMPLETED'
                                          ? 'bg-clinic-sage text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300'
                                          : appt.status === 'CANCELLED' || appt.status === 'NO_SHOW'
                                            ? 'bg-clinic-terracotta/10 text-clinic-terracotta'
                                            : 'bg-clinic-canvas text-clinic-ink dark:bg-[#192D26] dark:text-[#EEF4F1]'
                                      }`}
                                    >
                                      {appt.status.replace('_', ' ')}
                                    </span>
                                  </div>
                                  <h3 className="mt-1.5 font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
                                    {appt.doctor_name}
                                  </h3>
                                  <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
                                    {tSpecialty(appt.doctor_specialty)} · {appt.patient_name}
                                  </p>
                                </div>
                              </div>

                              <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                                {formatMmk(appt.fee_mmk)}
                              </span>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-hairline bg-clinic-canvas px-4 py-3 font-mono text-xs tabular-nums text-clinic-ink dark:border-white/10 dark:bg-[#192D26] dark:text-[#EEF4F1]">
                              <span className="inline-flex items-center gap-1.5">
                                <DaypartIcon daypart={timeFmt.daypart} className="h-3.5 w-3.5" />
                                {chip.isToday ? t('heroToday') : chip.fullLabel} · {timeFmt.full}{' '}
                                MMT
                              </span>
                              <span className="text-clinic-ink/20 dark:text-white/20">·</span>
                              <span className="inline-flex items-center gap-1 font-sans font-medium">
                                {appt.visit_mode === 'VIDEO' ? (
                                  <>
                                    <Video className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                                    Video
                                  </>
                                ) : (
                                  <>
                                    <MapPin className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                                    In-Clinic
                                  </>
                                )}
                              </span>
                            </div>

                            <p className="mt-3 text-xs leading-relaxed text-clinic-slate dark:text-[#9BB2A9]">
                              <strong className="font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                                Reason:
                              </strong>{' '}
                              {appt.reason}
                            </p>

                            {appt.clinical_note && (
                              <div className="mt-3 rounded-2xl bg-clinic-sage/65 p-3.5 text-xs leading-relaxed text-clinic-sage-ink dark:bg-emerald-950/60 dark:text-emerald-200">
                                <span className="block font-semibold">Doctor Note</span>
                                <p className="mt-1">{appt.clinical_note}</p>
                              </div>
                            )}

                            {appt.cancel_reason && appt.status === 'CANCELLED' && (
                              <p className="mt-2 text-xs text-clinic-terracotta">
                                Cancel reason: {appt.cancel_reason}
                              </p>
                            )}

                            {matchingError && (
                              <div
                                role="alert"
                                className="mt-4 rounded-2xl border border-clinic-terracotta/30 bg-clinic-terracotta/10 p-4 text-xs text-clinic-terracotta"
                              >
                                <div className="flex items-start gap-2.5 font-medium leading-relaxed">
                                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                  <span>{matchingError.message}</span>
                                </div>
                                {matchingError.receptionPhone && (
                                  <div className="mt-2.5 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 font-mono text-xs font-semibold tabular-nums text-clinic-ink dark:bg-[#192D26] dark:text-[#EEF4F1]">
                                    <PhoneCall className="h-3.5 w-3.5 text-clinic-terracotta" />
                                    Reception: {matchingError.receptionPhone}
                                  </div>
                                )}
                              </div>
                            )}

                            {(appt.status === 'BOOKED' || appt.status === 'CHECKED_IN') && (
                              <div className="mt-4 border-t border-hairline pt-4 dark:border-white/10">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setInspectPass(appt)}
                                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-hairline px-4 text-xs font-semibold text-clinic-ink transition-colors hover:bg-clinic-sage/50 dark:border-white/15 dark:text-[#EEF4F1] dark:hover:bg-[#192D26]"
                                    >
                                      <Ticket className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                                      Digital Pass
                                    </button>

                                    {appt.status === 'BOOKED' && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCancellingCode(null);
                                          setActionError(null);
                                          if (isRescheduling) {
                                            setReschedulingAppt(null);
                                          } else {
                                            setReschedulingAppt(appt);
                                            setReschedDate(
                                              availableDates.includes(appt.slot_date)
                                                ? appt.slot_date
                                                : availableDates[0] || appt.slot_date
                                            );
                                          }
                                        }}
                                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-clinic-teal/35 bg-clinic-sage/40 px-4 text-xs font-semibold text-clinic-sage-ink transition-colors hover:bg-clinic-sage dark:border-emerald-400/25 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
                                      >
                                        <CalendarClock className="h-3.5 w-3.5" />
                                        Reschedule
                                      </button>
                                    )}
                                  </div>

                                  {appt.status === 'BOOKED' && !isCancelling && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReschedulingAppt(null);
                                        setCancellingCode(appt.booking_code);
                                        setCancelReason('Schedule changed');
                                        setActionError(null);
                                      }}
                                      className="inline-flex min-h-[44px] items-center rounded-full border border-clinic-terracotta/30 px-4 text-xs font-semibold text-clinic-terracotta transition-colors hover:bg-clinic-terracotta/10"
                                    >
                                      Cancel Online
                                    </button>
                                  )}
                                </div>

                                {/* Inline Reschedule Picker */}
                                <AnimatePresence>
                                  {isRescheduling && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: 'auto' }}
                                      exit={{ opacity: 0, height: 0 }}
                                      className="overflow-hidden"
                                    >
                                      <div className="mt-4 rounded-2xl border border-clinic-teal/25 bg-clinic-canvas p-4 dark:border-emerald-400/25 dark:bg-[#0B1411]">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                                            Pick a new date &amp; time
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => setReschedulingAppt(null)}
                                            className="text-xs font-semibold text-clinic-slate hover:text-clinic-ink dark:text-[#9BB2A9] dark:hover:text-[#EEF4F1]"
                                          >
                                            Close
                                          </button>
                                        </div>

                                        <div className="atelier-scroll mt-3 flex gap-1.5 overflow-x-auto pb-1">
                                          {availableDates.map((d) => {
                                            const dChip = formatMmtDateChip(d, todayIso);
                                            const active = reschedDate === d;
                                            return (
                                              <button
                                                key={d}
                                                type="button"
                                                onClick={() => setReschedDate(d)}
                                                className={`min-h-[36px] shrink-0 rounded-xl px-3 text-xs font-semibold ${
                                                  active
                                                    ? 'bg-clinic-ink text-white dark:bg-clinic-teal'
                                                    : 'border border-hairline bg-white text-clinic-slate dark:border-white/10 dark:bg-[#192D26] dark:text-[#9BB2A9]'
                                                }`}
                                              >
                                                {dChip.isToday ? t('heroToday') : dChip.fullLabel}
                                              </button>
                                            );
                                          })}
                                        </div>

                                        <div className="mt-3">
                                          {loadingSlots ? (
                                            <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
                                              Loading open times...
                                            </p>
                                          ) : !matchedReschedDoctor ? (
                                            <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
                                              No open times available.
                                            </p>
                                          ) : (
                                            <div className="grid grid-cols-3 gap-2">
                                              {matchedReschedDoctor.slots
                                                .filter(
                                                  (s) =>
                                                    s.status === 'AVAILABLE' ||
                                                    s.status === 'FILLING_FAST'
                                                )
                                                .map((s) => {
                                                  const fmt = formatTime12h(s.slot_time);
                                                  return (
                                                    <button
                                                      key={s.slot_time}
                                                      type="button"
                                                      disabled={submittingResched}
                                                      onClick={() =>
                                                        void handlePickRescheduleSlot(
                                                          appt.booking_code,
                                                          s.slot_time
                                                        )
                                                      }
                                                      className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-clinic-teal/30 bg-white px-2 font-mono text-xs font-semibold tabular-nums text-clinic-ink hover:bg-clinic-teal hover:text-white disabled:opacity-50 dark:border-emerald-400/25 dark:bg-[#192D26] dark:text-[#EEF4F1] dark:hover:bg-clinic-teal"
                                                    >
                                                      <span>{fmt.time12}</span>
                                                      <span className="text-[10px] opacity-75">
                                                        {fmt.period}
                                                      </span>
                                                    </button>
                                                  );
                                                })}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>

                                {/* Two-step Cancel Confirmation */}
                                <AnimatePresence>
                                  {isCancelling && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: 'auto' }}
                                      exit={{ opacity: 0, height: 0 }}
                                      className="overflow-hidden"
                                    >
                                      <div className="mt-4 rounded-2xl border border-hairline bg-clinic-canvas p-4 dark:border-white/10 dark:bg-[#0B1411]">
                                        <span className="block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                                          Reason for cancelling
                                        </span>
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                          {CANCEL_PRESETS.map((preset) => (
                                            <button
                                              key={preset}
                                              type="button"
                                              onClick={() => setCancelReason(preset)}
                                              className={`min-h-[34px] rounded-full px-3 text-xs font-medium transition-colors ${
                                                cancelReason === preset
                                                  ? 'bg-clinic-ink text-white dark:bg-clinic-teal'
                                                  : 'border border-hairline bg-white text-clinic-slate hover:text-clinic-ink dark:border-white/10 dark:bg-[#192D26] dark:text-[#9BB2A9]'
                                              }`}
                                            >
                                              {preset}
                                            </button>
                                          ))}
                                        </div>

                                        <input
                                          type="text"
                                          value={cancelReason}
                                          onChange={(e) => setCancelReason(e.target.value)}
                                          placeholder="Optional note..."
                                          className="mt-3 min-h-[40px] w-full rounded-xl border border-hairline bg-white px-3 text-xs text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1]"
                                        />

                                        <div className="mt-3 flex items-center justify-end gap-2">
                                          <button
                                            type="button"
                                            onClick={() => setCancellingCode(null)}
                                            className="min-h-[40px] rounded-full px-4 text-xs font-semibold text-clinic-slate hover:text-clinic-ink dark:text-[#9BB2A9] dark:hover:text-[#EEF4F1]"
                                          >
                                            Keep Slot
                                          </button>
                                          <button
                                            type="button"
                                            disabled={submittingCancel}
                                            onClick={() => handleConfirmCancel(appt.booking_code)}
                                            className="min-h-[40px] rounded-full bg-clinic-terracotta px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                                          >
                                            {submittingCancel
                                              ? 'Cancelling...'
                                              : 'Confirm Cancellation'}
                                          </button>
                                        </div>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            )}
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  )}
                  </PrivacyShieldSurface>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
