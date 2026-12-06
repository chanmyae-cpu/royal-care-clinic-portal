import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, UserPlus, X } from 'lucide-react';
import { ApiError, clinicApi, formatMmtDateChip } from '../../lib/api';
import { formatTime12h } from '../../lib/timeFormat';
import type { DoctorOut, StaffScheduleRow, VisitMode } from '../../types/clinic';
import { MagneticButton, SPRING_CALM } from '../motion/Primitives';

interface WalkInModalProps {
  open: boolean;
  doctors: DoctorOut[];
  openRows: StaffScheduleRow[];
  selectedDate: string;
  todayIso?: string;
  initialDoctorId?: string;
  initialSlotTime?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const WalkInModal: React.FC<WalkInModalProps> = ({
  open,
  doctors,
  openRows,
  selectedDate,
  todayIso,
  initialDoctorId,
  initialSlotTime,
  onClose,
  onSuccess,
}) => {
  const [doctorId, setDoctorId] = useState('');
  const [slotTime, setSlotTime] = useState('');
  const [visitMode, setVisitMode] = useState<VisitMode>('IN_CLINIC');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableTimesByDoctor = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const row of openRows) {
      if (row.state !== 'AVAILABLE') continue;
      const list = map.get(row.doctor_id) ?? [];
      list.push(row.slot_time);
      map.set(row.doctor_id, list);
    }
    return map;
  }, [openRows]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPatientName('');
    setPatientPhone('');
    setPatientEmail('walkin@royalcare.mm');
    setReason('');
    setVisitMode('IN_CLINIC');

    const firstOpenDoc =
      initialDoctorId && (availableTimesByDoctor.get(initialDoctorId)?.length ?? 0) > 0
        ? initialDoctorId
        : openRows.find((r) => r.state === 'AVAILABLE')?.doctor_id || doctors[0]?.id || '';
    setDoctorId(firstOpenDoc);

    const slots = availableTimesByDoctor.get(firstOpenDoc) ?? [];
    setSlotTime(
      initialSlotTime && slots.includes(initialSlotTime) ? initialSlotTime : slots[0] || ''
    );
  }, [open, initialDoctorId, initialSlotTime, availableTimesByDoctor, openRows, doctors]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const currentDoctor = doctors.find((d) => d.id === doctorId);
  const candidateSlots = availableTimesByDoctor.get(doctorId) ?? [];

  const handleDoctorChange = (nextDocId: string) => {
    setDoctorId(nextDocId);
    const slots = availableTimesByDoctor.get(nextDocId) ?? [];
    setSlotTime(slots[0] || '');
    const doc = doctors.find((d) => d.id === nextDocId);
    if (doc && !doc.supports_video) setVisitMode('IN_CLINIC');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorId || !slotTime || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await clinicApi.createWalkIn({
        doctor_id: doctorId,
        slot_date: selectedDate,
        slot_time: slotTime,
        visit_mode: currentDoctor?.supports_video ? visitMode : 'IN_CLINIC',
        patient_name: patientName,
        patient_phone: patientPhone,
        patient_email: patientEmail,
        reason,
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to register walk-in patient.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="walkin-modal-wrapper"
          role="dialog"
          aria-modal="true"
          aria-labelledby="walkin-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={onClose}
            className="fixed inset-0 bg-clinic-obsidian/45 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={SPRING_CALM}
            className="relative z-10 w-full max-w-lg rounded-3xl border border-hairline bg-white p-7 shadow-atelier-lg dark:border-white/10 dark:bg-[#12211C]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                  <UserPlus className="h-3.5 w-3.5" />
                  Walk-In Registration
                </span>
                <h2
                  id="walkin-modal-title"
                  className="mt-1 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1]"
                >
                  Book Walk-In Patient
                </h2>
                <p className="mt-1 font-mono text-xs tabular-nums text-clinic-slate dark:text-[#9BB2A9]">
                  {formatMmtDateChip(selectedDate, todayIso).fullLabel} · Mandalay Time
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close walk-in modal"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline text-clinic-slate hover:text-clinic-ink dark:border-white/10 dark:text-[#9BB2A9] dark:hover:text-[#EEF4F1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-clinic-terracotta/25 bg-clinic-terracotta/10 p-3.5 text-xs font-medium text-clinic-terracotta">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="walkin-doctor"
                    className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    Doctor
                  </label>
                  <select
                    id="walkin-doctor"
                    value={doctorId}
                    onChange={(e) => handleDoctorChange(e.target.value)}
                    className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/60 px-3.5 text-sm font-medium text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
                  >
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id} className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                        {d.name} ({availableTimesByDoctor.get(d.id)?.length ?? 0} open)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="walkin-slot"
                    className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    Open Slot (MMT)
                  </label>
                  <select
                    id="walkin-slot"
                    required
                    value={slotTime}
                    onChange={(e) => setSlotTime(e.target.value)}
                    className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/60 px-3.5 font-mono text-sm tabular-nums text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
                  >
                    {candidateSlots.length === 0 ? (
                      <option value="" className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                        No open slots
                      </option>
                    ) : (
                      candidateSlots.map((t) => (
                        <option key={t} value={t} className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                          {formatTime12h(t).full} MMT
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="walkin-name"
                    className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    Patient Full Name
                  </label>
                  <input
                    id="walkin-name"
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder=""
                    className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 text-sm text-clinic-ink outline-none focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="walkin-phone"
                    className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    Phone
                  </label>
                  <input
                    id="walkin-phone"
                    type="tel"
                    required
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    placeholder="09123456789"
                    className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 font-mono text-sm tabular-nums text-clinic-ink outline-none focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="walkin-email"
                    className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    Email
                  </label>
                  <input
                    id="walkin-email"
                    type="email"
                    required
                    value={patientEmail}
                    onChange={(e) => setPatientEmail(e.target.value)}
                    className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 text-sm text-clinic-ink outline-none focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="walkin-mode"
                    className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    Visit Mode
                  </label>
                  <select
                    id="walkin-mode"
                    value={visitMode}
                    onChange={(e) => setVisitMode(e.target.value as VisitMode)}
                    className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/60 px-3.5 text-sm text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
                  >
                    <option value="IN_CLINIC" className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                      In-Clinic
                    </option>
                    {currentDoctor?.supports_video && (
                      <option value="VIDEO" className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                        Video
                      </option>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="walkin-reason"
                  className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                >
                  Reason for Visit
                </label>
                <input
                  id="walkin-reason"
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Walk-in consultation reason..."
                  className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 text-sm text-clinic-ink outline-none focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                />
              </div>

              <MagneticButton
                type="submit"
                disabled={submitting || candidateSlots.length === 0}
                className="w-full"
              >
                {submitting ? 'Booking walk-in...' : 'Confirm Walk-In Slot'}
              </MagneticButton>
              <p className="text-center text-xs text-clinic-slate dark:text-[#9BB2A9]">
                Saved in clinic schedule strictly under an anonymized Patient No. (PT-XXXX).
              </p>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
