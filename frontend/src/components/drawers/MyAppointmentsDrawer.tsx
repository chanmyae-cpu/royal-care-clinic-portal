import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CalendarCheck2,
  MapPin,
  PhoneCall,
  Ticket,
  Video,
  X,
} from 'lucide-react';
import { ApiError, clinicApi, formatMmk, formatMmtDateChip } from '../../lib/api';
import type { AppointmentOut } from '../../types/clinic';
import { SPRING_CALM } from '../motion/Primitives';
import { DigitalPass3D } from './DigitalPass3D';

interface MyAppointmentsDrawerProps {
  open: boolean;
  appointments: AppointmentOut[];
  loading: boolean;
  todayIso?: string;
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
  onClose,
  onAppointmentUpdated,
  onOpenSignIn,
  isSignedIn,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('upcoming');
  const [cancellingCode, setCancellingCode] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('Schedule changed');
  const [submittingCancel, setSubmittingCancel] = useState(false);
  const [cancelError, setCancelError] = useState<{
    code: string;
    message: string;
    receptionPhone?: string;
  } | null>(null);
  const [inspectPass, setInspectPass] = useState<AppointmentOut | null>(null);

  useEffect(() => {
    if (!open) {
      setCancellingCode(null);
      setCancelError(null);
      setInspectPass(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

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
    setCancelError(null);
    try {
      await clinicApi.cancelAppointment(bookingCode, cancelReason);
      setCancellingCode(null);
      onAppointmentUpdated();
    } catch (err) {
      if (err instanceof ApiError) {
        setCancelError({
          code: bookingCode,
          message: err.message,
          receptionPhone: err.receptionPhone,
        });
      } else {
        setCancelError({
          code: bookingCode,
          message: 'Unable to cancel appointment right now.',
        });
      }
    } finally {
      setSubmittingCancel(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="my-appointments-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-clinic-obsidian/40 backdrop-blur-md"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_CALM}
            className="atelier-scroll relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-hairline bg-clinic-canvas p-6 shadow-atelier-lg sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-hairline pb-5">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-widest text-clinic-teal">
                  Patient Care Ledger
                </span>
                <h2
                  id="my-appointments-title"
                  className="mt-1 font-serif text-3xl tracking-editorial text-clinic-ink"
                >
                  My Appointments
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close appointments drawer"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-white text-clinic-slate transition-colors hover:text-clinic-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {inspectPass ? (
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => setInspectPass(null)}
                  className="mb-4 min-h-[44px] text-xs font-semibold text-clinic-teal hover:underline"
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
                {/* Tab Switcher */}
                <div className="relative isolate mt-5 grid grid-cols-3 gap-1 rounded-full border border-hairline bg-white p-1">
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
                          setCancelError(null);
                        }}
                        className={`relative min-h-[40px] rounded-full px-3 text-xs font-semibold transition-colors ${
                          active ? 'text-white' : 'text-clinic-slate hover:text-clinic-ink'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="my-appts-tab-pill"
                            transition={SPRING_CALM}
                            className="absolute inset-0 z-0 rounded-full bg-clinic-ink"
                          />
                        )}
                        <span className="relative z-10 tabular-nums">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {!isSignedIn && appointments.length === 0 && (
                  <div className="mt-6 rounded-3xl border border-hairline bg-white p-6 text-center shadow-atelier">
                    <CalendarCheck2 className="mx-auto h-7 w-7 text-clinic-teal" />
                    <h3 className="mt-3 font-serif text-2xl text-clinic-ink">
                      Sign in to sync your clinic history
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-clinic-slate">
                      Guest reservations made in this browser appear automatically, or sign in with
                      one tap to view seeded Mandalay appointments.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSignIn();
                      }}
                      className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-clinic-teal px-6 text-xs font-semibold text-white transition-colors hover:bg-clinic-teal-hover"
                    >
                      Sign In / Prototype Account
                    </button>
                  </div>
                )}

                <div className="mt-6 space-y-4">
                  {loading && appointments.length === 0 ? (
                    <div className="h-36 animate-pulse rounded-3xl border border-hairline bg-white p-6" />
                  ) : visibleList.length === 0 ? (
                    <div className="rounded-3xl border border-hairline bg-white p-8 text-center">
                      <p className="font-serif text-2xl text-clinic-ink">
                        No {activeTab} appointments
                      </p>
                      <p className="mt-1 text-xs text-clinic-slate">
                        Reservations under this tab will appear here immediately.
                      </p>
                    </div>
                  ) : (
                    <AnimatePresence mode="popLayout">
                      {visibleList.map((appt) => {
                        const chip = formatMmtDateChip(appt.slot_date, todayIso);
                        const isCancelling = cancellingCode === appt.booking_code;
                        const matchingError =
                          cancelError?.code === appt.booking_code ? cancelError : null;

                        return (
                          <motion.div
                            key={appt.booking_code}
                            layout
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                            transition={SPRING_CALM}
                            className="rounded-3xl border border-hairline bg-white p-6 shadow-atelier"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-clinic-teal">
                                    {appt.booking_code}
                                  </span>
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                                      appt.status === 'COMPLETED'
                                        ? 'bg-clinic-sage text-clinic-sage-ink'
                                        : appt.status === 'CANCELLED' || appt.status === 'NO_SHOW'
                                          ? 'bg-clinic-terracotta/10 text-clinic-terracotta'
                                          : 'bg-clinic-canvas text-clinic-ink'
                                    }`}
                                  >
                                    {appt.status.replace('_', ' ')}
                                  </span>
                                </div>
                                <h3 className="mt-2 font-serif text-2xl text-clinic-ink">
                                  {appt.doctor_name}
                                </h3>
                                <p className="text-xs text-clinic-slate">
                                  {appt.doctor_specialty} · {appt.room_number}
                                </p>
                              </div>

                              <span className="font-mono text-xs font-semibold tabular-nums text-clinic-ink">
                                {formatMmk(appt.fee_mmk)}
                              </span>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-hairline bg-clinic-canvas/65 px-4 py-3 font-mono text-xs tabular-nums text-clinic-ink">
                              <span>
                                {chip.isToday ? 'Today' : chip.fullLabel} · {appt.slot_time} MMT
                              </span>
                              <span className="text-clinic-ink/20">·</span>
                              <span className="inline-flex items-center gap-1 font-sans font-medium">
                                {appt.visit_mode === 'VIDEO' ? (
                                  <>
                                    <Video className="h-3.5 w-3.5 text-clinic-teal" />
                                    Video
                                  </>
                                ) : (
                                  <>
                                    <MapPin className="h-3.5 w-3.5 text-clinic-teal" />
                                    In-Clinic
                                  </>
                                )}
                              </span>
                            </div>

                            <p className="mt-3 text-xs leading-relaxed text-clinic-slate">
                              <strong className="font-semibold text-clinic-ink">Reason:</strong>{' '}
                              {appt.reason}
                            </p>

                            {appt.clinical_note && (
                              <div className="mt-3 rounded-2xl bg-clinic-sage/60 p-3.5 text-xs leading-relaxed text-clinic-sage-ink">
                                <span className="block font-mono text-[10px] uppercase tracking-wider">
                                  Clinician Note
                                </span>
                                <p className="mt-1">{appt.clinical_note}</p>
                              </div>
                            )}

                            {appt.cancel_reason && appt.status === 'CANCELLED' && (
                              <p className="mt-2 font-mono text-[11px] text-clinic-terracotta">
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
                                  <div className="mt-2.5 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 font-mono text-xs font-semibold tabular-nums text-clinic-ink">
                                    <PhoneCall className="h-3.5 w-3.5 text-clinic-terracotta" />
                                    Reception: {matchingError.receptionPhone}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Actions for BOOKED / CHECKED_IN */}
                            {(appt.status === 'BOOKED' || appt.status === 'CHECKED_IN') && (
                              <div className="mt-4 border-t border-hairline pt-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setInspectPass(appt)}
                                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-hairline px-4 text-xs font-semibold text-clinic-ink transition-colors hover:bg-clinic-sage/50"
                                  >
                                    <Ticket className="h-3.5 w-3.5 text-clinic-teal" />
                                    3D Digital Pass
                                  </button>

                                  {appt.status === 'BOOKED' && !isCancelling && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCancellingCode(appt.booking_code);
                                        setCancelReason('Schedule changed');
                                        setCancelError(null);
                                      }}
                                      className="inline-flex min-h-[44px] items-center rounded-full border border-clinic-terracotta/30 px-4 text-xs font-semibold text-clinic-terracotta transition-colors hover:bg-clinic-terracotta/10"
                                    >
                                      Cancel Online
                                    </button>
                                  )}
                                </div>

                                {/* Step 2: Reason Chips + Confirm */}
                                <AnimatePresence>
                                  {isCancelling && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: 'auto' }}
                                      exit={{ opacity: 0, height: 0 }}
                                      className="overflow-hidden"
                                    >
                                      <div className="mt-4 rounded-2xl border border-hairline bg-clinic-canvas/80 p-4">
                                        <span className="block font-mono text-[10px] uppercase tracking-wider text-clinic-slate">
                                          Select Cancellation Reason
                                        </span>
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                          {CANCEL_PRESETS.map((preset) => (
                                            <button
                                              key={preset}
                                              type="button"
                                              onClick={() => setCancelReason(preset)}
                                              className={`min-h-[34px] rounded-full px-3 text-[11px] font-medium transition-colors ${
                                                cancelReason === preset
                                                  ? 'bg-clinic-ink text-white'
                                                  : 'border border-hairline bg-white text-clinic-slate hover:text-clinic-ink'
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
                                          className="mt-3 min-h-[40px] w-full rounded-xl border border-hairline bg-white px-3 text-xs text-clinic-ink outline-none focus:border-clinic-teal"
                                        />

                                        <div className="mt-3 flex items-center justify-end gap-2">
                                          <button
                                            type="button"
                                            onClick={() => setCancellingCode(null)}
                                            className="min-h-[40px] rounded-full px-4 text-xs font-semibold text-clinic-slate hover:text-clinic-ink"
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
                                              ? 'Releasing...'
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
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
