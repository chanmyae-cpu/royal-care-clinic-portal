import React, { useState } from 'react';
import { Check, Copy, MapPin, Printer, ShieldCheck, Video } from 'lucide-react';
import { formatMmk, formatMmtDateChip } from '../../lib/api';
import { DaypartIcon, formatSlotRange12h, formatTime12h } from '../../lib/timeFormat';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type { AppointmentOut } from '../../types/clinic';
import { MagneticButton, SpatialTiltCard } from '../motion/Primitives';
import { PrivacyShieldSurface } from '../security/PrivacyShieldSurface';

interface DigitalPass3DProps {
  appointment: AppointmentOut;
  todayIso?: string;
  onViewAppointments: () => void;
  onClose: () => void;
}

export const DigitalPass3D: React.FC<DigitalPass3DProps> = ({
  appointment,
  todayIso,
  onViewAppointments,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const dateChip = formatMmtDateChip(appointment.slot_date, todayIso);
  const timeFmt = formatTime12h(appointment.slot_time);
  const { t, tSpecialty } = useAppSettings();

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(appointment.booking_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center sm:text-left">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" />
          Appointment Locked
        </span>
        <h3 className="mt-3 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1]">
          Your Digital Clinic Pass
        </h3>
        <p className="mt-1 text-sm text-clinic-slate dark:text-[#9BB2A9]">
          Show this pass code at Royal Care reception or join your scheduled video room.
        </p>
      </div>

      <SpatialTiltCard maxTilt={8} sheenColor="rgba(230, 244, 241, 0.5)">
        <PrivacyShieldSurface
          watermarkText={`ROYAL CARE CLINIC · ${appointment.patient_number}`}
          className="rounded-[2rem]"
        >
          <div
            id="printable-digital-pass"
            className="relative overflow-hidden rounded-[2rem] border border-obsidian-hairline bg-clinic-obsidian text-clinic-canvas shadow-atelier-lg"
          >
            <div className="p-7 pb-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-medium text-clinic-sage">
                    Patient ID {appointment.patient_number} · Staff View Code
                  </span>
                  <p className="mt-1.5 font-mono text-3xl font-semibold tracking-wider text-white">
                    {appointment.booking_code}
                  </p>
                </div>
                <span className="rounded-full border border-obsidian-hairline bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                  Confirmed
                </span>
              </div>

              <div className="mt-6">
                <span className="block text-xs text-white/60">Specialist</span>
                <p className="mt-1 font-display text-2xl font-bold text-white">
                  {appointment.doctor_name}
                </p>
                <p className="mt-0.5 text-xs text-clinic-sage">
                  {tSpecialty(appointment.doctor_specialty)} · {appointment.doctor_credentials}
                </p>
              </div>
            </div>

            <div className="relative flex items-center justify-between px-4">
              <span className="-ml-7 h-6 w-6 rounded-full bg-white dark:bg-[#12211C]" />
              <div className="w-full border-t border-dashed border-white/20" />
              <span className="-mr-7 h-6 w-6 rounded-full bg-white dark:bg-[#12211C]" />
            </div>

            <div className="grid grid-cols-2 gap-5 p-7 pt-6">
              <div>
                <span className="block text-xs text-white/60">Date &amp; Time (MMT)</span>
                <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums text-white">
                  <DaypartIcon daypart={timeFmt.daypart} className="h-3.5 w-3.5" />
                  {dateChip.isToday ? t('heroToday') : dateChip.fullLabel} ·{' '}
                  {formatSlotRange12h(appointment.slot_time, appointment.duration_minutes ?? 20)}
                </p>
              </div>

              <div>
                <span className="block text-xs text-white/60">Consultation Fee</span>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-clinic-sage">
                  {formatMmk(appointment.fee_mmk)}
                </p>
              </div>

              <div>
                <span className="block text-xs text-white/60">Consultation Mode</span>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-white">
                  {appointment.visit_mode === 'VIDEO' ? (
                    <>
                      <Video className="h-3.5 w-3.5 text-emerald-300" />
                      Video Consultation
                    </>
                  ) : (
                    <>
                      <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                      In-Clinic Consultation
                    </>
                  )}
                </p>
              </div>

              <div>
                <span className="block text-xs text-white/60">Your Private Name</span>
                <p className="mt-1 truncate text-xs font-medium text-white">
                  {appointment.patient_name}
                </p>
              </div>
            </div>
          </div>
        </PrivacyShieldSurface>
      </SpatialTiltCard>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-hairline-strong bg-white px-5 text-sm font-semibold text-clinic-ink transition-colors hover:bg-clinic-sage/50 dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1] dark:hover:bg-[#213B32]"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
              <span>Copied {appointment.booking_code}</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-clinic-slate dark:text-[#9BB2A9]" />
              <span>Copy Pass Code</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-hairline-strong bg-white px-5 text-sm font-semibold text-clinic-ink transition-colors hover:bg-clinic-canvas dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1] dark:hover:bg-[#213B32]"
        >
          <Printer className="h-4 w-4 text-clinic-slate dark:text-[#9BB2A9]" />
          <span>Print Pass</span>
        </button>
      </div>

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onViewAppointments}
          className="min-h-[44px] text-sm font-semibold text-clinic-teal underline-offset-4 hover:underline dark:text-emerald-400"
        >
          Open {t('navMyBookings')}
        </button>
        <MagneticButton onClick={onClose} showArrow={false}>
          Done
        </MagneticButton>
      </div>
    </div>
  );
};
