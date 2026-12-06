import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Clock,
  Lock,
  Video,
  X,
} from 'lucide-react';
import { ApiError, clinicApi, formatMmk, formatMmtDateChip } from '../../lib/api';
import type {
  AppointmentOut,
  SelectedSlotTarget,
  UserProfile,
  VisitMode,
} from '../../types/clinic';
import { MagneticButton, SPRING_CALM } from '../motion/Primitives';
import { DigitalPass3D } from './DigitalPass3D';

interface BookingDrawerProps {
  target: SelectedSlotTarget | null;
  todayIso?: string;
  user: UserProfile | null;
  onClose: () => void;
  onBookingCreated: (appointment: AppointmentOut) => void;
  onRefreshDirectory: () => void;
  onOpenMyAppointments: () => void;
}

export const BookingDrawer: React.FC<BookingDrawerProps> = ({
  target,
  todayIso,
  user,
  onClose,
  onBookingCreated,
  onRefreshDirectory,
  onOpenMyAppointments,
}) => {
  const [visitMode, setVisitMode] = useState<VisitMode>('IN_CLINIC');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [confirmedAppointment, setConfirmedAppointment] = useState<AppointmentOut | null>(null);

  useEffect(() => {
    if (!target) {
      setConfirmedAppointment(null);
      setErrorBanner(null);
      return;
    }
    setConfirmedAppointment(null);
    setErrorBanner(null);
    setVisitMode('IN_CLINIC');
    setReason('');
    if (user) {
      setPatientName(user.full_name);
      setPatientPhone(user.phone);
      setPatientEmail(user.email);
    }
  }, [target, user]);

  useEffect(() => {
    if (!target) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [target, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target || submitting) return;

    setErrorBanner(null);
    setSubmitting(true);
    try {
      const created = await clinicApi.createAppointment({
        doctor_id: target.doctor.id,
        slot_date: target.slotDate,
        slot_time: target.slotTime,
        visit_mode: target.doctor.supports_video ? visitMode : 'IN_CLINIC',
        patient_name: patientName,
        patient_phone: patientPhone,
        patient_email: patientEmail,
        reason,
      });
      setConfirmedAppointment(created);
      onBookingCreated(created);
      onRefreshDirectory();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setErrorBanner(err.message);
          onRefreshDirectory();
        } else if (err.status === 429) {
          setErrorBanner(err.message);
        } else {
          setErrorBanner(err.message);
        }
      } else {
        setErrorBanner('Unable to confirm reservation. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {target && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-drawer-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-clinic-obsidian/40 backdrop-blur-md"
          />

          {/* Slide-Over Panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_CALM}
            className="atelier-scroll relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-hairline bg-white p-6 shadow-atelier-lg sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-hairline pb-5">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-widest text-clinic-teal">
                  {confirmedAppointment ? 'Reservation Complete' : 'Atomic Slot Reservation'}
                </span>
                <h2
                  id="booking-drawer-title"
                  className="mt-1 font-serif text-3xl tracking-editorial text-clinic-ink"
                >
                  {confirmedAppointment ? 'Confirmed in Mandalay' : 'Confirm Consultation'}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close booking drawer"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline text-clinic-slate transition-colors hover:bg-clinic-canvas hover:text-clinic-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 flex-1">
              <AnimatePresence mode="wait">
                {confirmedAppointment ? (
                  <motion.div
                    key="pass"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={SPRING_CALM}
                  >
                    <DigitalPass3D
                      appointment={confirmedAppointment}
                      todayIso={todayIso}
                      onViewAppointments={() => {
                        onClose();
                        onOpenMyAppointments();
                      }}
                      onClose={onClose}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="space-y-6"
                  >
                    {/* Locked Specialist & Time Summary */}
                    <div className="rounded-3xl border border-hairline bg-clinic-canvas/85 p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-clinic-sage-ink">
                            {target.doctor.specialty}
                          </span>
                          <h3 className="mt-2 font-serif text-2xl text-clinic-ink">
                            {target.doctor.name}
                          </h3>
                          <p className="text-xs text-clinic-slate">{target.doctor.room_number}</p>
                        </div>
                        <div className="text-right">
                          <span className="block font-mono text-[10px] uppercase text-clinic-slate">
                            Fee
                          </span>
                          <span className="font-mono text-base font-semibold tabular-nums text-clinic-ink">
                            {formatMmk(target.doctor.fee_mmk)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-hairline pt-4 font-mono text-xs tabular-nums text-clinic-ink">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-clinic-teal" />
                          {formatMmtDateChip(target.slotDate, todayIso).fullLabel}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-clinic-teal" />
                          {target.slotTime} MMT (Asia/Yangon)
                        </span>
                      </div>
                    </div>

                    {/* Visit Mode Toggle */}
                    <div>
                      <span className="mb-2 block text-xs font-semibold text-clinic-ink">
                        Consultation Mode
                      </span>
                      <div className="relative isolate grid grid-cols-2 gap-2 rounded-2xl border border-hairline bg-clinic-canvas p-1.5">
                        <button
                          type="button"
                          onClick={() => setVisitMode('IN_CLINIC')}
                          className={`relative flex min-h-[44px] items-center justify-center rounded-xl text-xs font-semibold transition-colors ${
                            visitMode === 'IN_CLINIC' ? 'text-white' : 'text-clinic-slate'
                          }`}
                        >
                          {visitMode === 'IN_CLINIC' && (
                            <motion.span
                              layoutId="booking-visit-mode"
                              transition={SPRING_CALM}
                              className="absolute inset-0 z-0 rounded-xl bg-clinic-teal"
                            />
                          )}
                          <span className="relative z-10 inline-flex items-center gap-2">
                            <Building2 className="h-4 w-4" />
                            In-Clinic
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={!target.doctor.supports_video}
                          onClick={() => setVisitMode('VIDEO')}
                          className={`relative flex min-h-[44px] items-center justify-center rounded-xl text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                            visitMode === 'VIDEO' ? 'text-white' : 'text-clinic-slate'
                          }`}
                        >
                          {visitMode === 'VIDEO' && target.doctor.supports_video && (
                            <motion.span
                              layoutId="booking-visit-mode"
                              transition={SPRING_CALM}
                              className="absolute inset-0 z-0 rounded-xl bg-clinic-teal"
                            />
                          )}
                          <span className="relative z-10 inline-flex items-center gap-2">
                            <Video className="h-4 w-4" />
                            {target.doctor.supports_video ? 'Video Consultation' : 'In-Clinic Only'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {errorBanner && (
                      <div
                        role="alert"
                        className="flex items-start gap-3 rounded-2xl border border-clinic-terracotta/30 bg-clinic-terracotta/10 p-4 text-xs font-medium leading-relaxed text-clinic-terracotta"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{errorBanner}</span>
                      </div>
                    )}

                    {/* Patient Details Form */}
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div>
                        <label
                          htmlFor="booking-patient-name"
                          className="mb-1.5 block text-xs font-semibold text-clinic-ink"
                        >
                          Patient Full Name
                        </label>
                        <input
                          id="booking-patient-name"
                          type="text"
                          required
                          value={patientName}
                          onChange={(e) => setPatientName(e.target.value)}
                          placeholder="e.g. Daw May Thu Kyaw"
                          className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 text-sm text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white"
                        />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="booking-patient-phone"
                            className="mb-1.5 block text-xs font-semibold text-clinic-ink"
                          >
                            Myanmar Phone
                          </label>
                          <input
                            id="booking-patient-phone"
                            type="tel"
                            required
                            value={patientPhone}
                            onChange={(e) => setPatientPhone(e.target.value)}
                            placeholder="09 788 410 200"
                            className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 font-mono text-sm tabular-nums text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="booking-patient-email"
                            className="mb-1.5 block text-xs font-semibold text-clinic-ink"
                          >
                            Email Address
                          </label>
                          <input
                            id="booking-patient-email"
                            type="email"
                            required
                            value={patientEmail}
                            onChange={(e) => setPatientEmail(e.target.value)}
                            placeholder="name@example.mm"
                            className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 text-sm text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="booking-reason"
                          className="mb-1.5 block text-xs font-semibold text-clinic-ink"
                        >
                          Brief Reason for Visit
                        </label>
                        <textarea
                          id="booking-reason"
                          required
                          rows={3}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="Describe main symptoms, follow-up needs, or questions for the specialist..."
                          className="w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 p-4 text-sm text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white"
                        />
                      </div>

                      <div className="pt-2">
                        <MagneticButton
                          type="submit"
                          disabled={submitting}
                          className="w-full"
                        >
                          {submitting
                            ? 'Verifying atomic slot lock...'
                            : `Confirm & Lock ${target.slotTime} MMT`}
                        </MagneticButton>
                      </div>

                      <p className="flex items-center justify-center gap-1.5 font-mono text-[11px] text-clinic-slate">
                        <Lock className="h-3.5 w-3.5 text-clinic-teal" />
                        Zero double-booking guaranteed · Free cancellation up to 2h prior
                      </p>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
