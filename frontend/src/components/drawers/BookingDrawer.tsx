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
import { DaypartIcon, formatSlotRange12h, formatTime12h } from '../../lib/timeFormat';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type {
  AppointmentOut,
  SelectedSlotTarget,
  UserProfile,
  VisitMode,
} from '../../types/clinic';
import { DoctorAvatar } from '../DoctorAvatar';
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
  const { t, tSpecialty } = useAppSettings();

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
        setErrorBanner(err.message);
        if (err.status === 409) {
          onRefreshDirectory();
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
        <motion.div
          key="booking-drawer-backdrop-wrapper"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-drawer-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex justify-end"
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
            className="atelier-scroll relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-hairline bg-white p-6 shadow-atelier-lg dark:border-white/10 dark:bg-[#12211C] sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-hairline pb-5 dark:border-white/10">
              <div>
                <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                  {confirmedAppointment ? 'Reservation Confirmed' : 'Appointment Details'}
                </span>
                <h2
                  id="booking-drawer-title"
                  className="mt-1 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1]"
                >
                  {confirmedAppointment ? 'Booking Complete' : 'Confirm Consultation'}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close booking drawer"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline text-clinic-slate transition-colors hover:bg-clinic-canvas hover:text-clinic-ink dark:border-white/10 dark:text-[#9BB2A9] dark:hover:bg-[#192D26] dark:hover:text-[#EEF4F1]"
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
                    <div className="rounded-3xl border border-hairline bg-clinic-canvas p-5 dark:border-white/10 dark:bg-[#192D26]">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <DoctorAvatar
                            doctorId={target.doctor.id}
                            name={target.doctor.name}
                            specialty={target.doctor.specialty}
                            size="md"
                          />
                          <div>
                            <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                              {tSpecialty(target.doctor.specialty)}
                            </span>
                            <h3 className="mt-1.5 font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
                              {target.doctor.name}
                            </h3>
                            <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
                              {target.doctor.credentials}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="block text-[11px] font-medium text-clinic-slate dark:text-[#9BB2A9]">
                            {t('dirFee')}
                          </span>
                          <span className="font-mono text-base font-semibold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                            {formatMmk(target.doctor.fee_mmk)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-hairline pt-4 font-mono text-xs tabular-nums text-clinic-ink dark:border-white/10 dark:text-[#EEF4F1]">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                          {formatMmtDateChip(target.slotDate, todayIso).fullLabel}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                          <DaypartIcon
                            daypart={formatTime12h(target.slotTime).daypart}
                            className="h-3.5 w-3.5"
                          />
                          {formatSlotRange12h(
                            target.slotTime,
                            target.doctor.slot_duration_minutes ?? 20
                          )}{' '}
                          MMT
                        </span>
                      </div>
                    </div>

                    <div>
                      <span className="mb-2 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                        Consultation Mode
                      </span>
                      <div className="relative isolate grid grid-cols-2 gap-2 rounded-2xl border border-hairline bg-clinic-canvas p-1.5 dark:border-white/10 dark:bg-[#0B1411]">
                        <button
                          type="button"
                          onClick={() => setVisitMode('IN_CLINIC')}
                          className={`relative flex min-h-[44px] items-center justify-center rounded-xl text-xs font-semibold transition-colors ${
                            visitMode === 'IN_CLINIC'
                              ? 'text-white'
                              : 'text-clinic-slate dark:text-[#9BB2A9]'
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
                            visitMode === 'VIDEO'
                              ? 'text-white'
                              : 'text-clinic-slate dark:text-[#9BB2A9]'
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

                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div>
                        <label
                          htmlFor="booking-patient-name"
                          className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                        >
                          Patient Full Name
                        </label>
                        <input
                          id="booking-patient-name"
                          type="text"
                          required
                          value={patientName}
                          onChange={(e) => setPatientName(e.target.value)}
                          placeholder=""
                          className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 text-sm text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                        />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="booking-patient-phone"
                            className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                          >
                            Myanmar Phone
                          </label>
                          <input
                            id="booking-patient-phone"
                            type="tel"
                            required
                            value={patientPhone}
                            onChange={(e) => setPatientPhone(e.target.value)}
                            placeholder="09123456789"
                            className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 font-mono text-sm tabular-nums text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="booking-patient-email"
                            className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                          >
                            Email Address
                          </label>
                          <input
                            id="booking-patient-email"
                            type="email"
                            required
                            value={patientEmail}
                            onChange={(e) => setPatientEmail(e.target.value)}
                            placeholder=""
                            className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 text-sm text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="booking-reason"
                          className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                        >
                          Brief Reason for Visit
                        </label>
                        <textarea
                          id="booking-reason"
                          required
                          rows={3}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="Describe main symptoms, follow-up needs, or questions..."
                          className="w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 p-4 text-sm text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                        />
                      </div>

                      <div className="pt-2">
                        <MagneticButton type="submit" disabled={submitting} className="w-full">
                          {submitting
                            ? 'Confirming your appointment...'
                            : `Confirm & Book ${formatTime12h(target.slotTime).full} MMT`}
                        </MagneticButton>
                      </div>

                      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-clinic-slate dark:text-[#9BB2A9]">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-clinic-teal dark:text-emerald-400" />
                        <span>
                          Your full name stays private to you; clinic staff see only your assigned Patient ID.
                        </span>
                      </p>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
