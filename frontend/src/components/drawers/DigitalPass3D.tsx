import React, { useState } from 'react';
import { Check, Copy, MapPin, Printer, ShieldCheck, Video } from 'lucide-react';
import { formatMmk, formatMmtDateChip } from '../../lib/api';
import type { AppointmentOut } from '../../types/clinic';
import { MagneticButton, SpatialTiltCard } from '../motion/Primitives';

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

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(appointment.booking_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard is blocked
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center sm:text-left">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-clinic-sage px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-clinic-sage-ink">
          <ShieldCheck className="h-3.5 w-3.5" />
          Atomic Lock Confirmed
        </span>
        <h3 className="mt-3 font-serif text-3xl tracking-editorial text-clinic-ink">
          Your Digital Clinic Pass
        </h3>
        <p className="mt-1 text-sm text-clinic-slate">
          Present this pass code at Royal Care reception or join your scheduled consultation room.
        </p>
      </div>

      {/* Collectible 3D Spatial Boarding-Pass Card */}
      <SpatialTiltCard maxTilt={9} sheenColor="rgba(230, 244, 241, 0.5)">
        <div
          id="printable-digital-pass"
          className="relative overflow-hidden rounded-[2rem] border border-obsidian-hairline bg-clinic-obsidian text-clinic-canvas shadow-atelier-lg"
        >
          {/* Top Section */}
          <div className="p-7 pb-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-clinic-sage/85">
                  Royal Care Clinic · Mandalay
                </span>
                <p className="mt-2 font-mono text-3xl font-semibold tracking-wider text-white">
                  {appointment.booking_code}
                </p>
              </div>
              <span className="rounded-full border border-obsidian-hairline bg-white/10 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300">
                CONFIRMED
              </span>
            </div>

            <div className="mt-6">
              <span className="block font-mono text-[10px] uppercase tracking-wider text-white/55">
                Attending Specialist
              </span>
              <p className="mt-1 font-serif text-3xl text-white">{appointment.doctor_name}</p>
              <p className="mt-0.5 text-xs text-clinic-sage">
                {appointment.doctor_specialty} · {appointment.doctor_credentials}
              </p>
            </div>
          </div>

          {/* Perforated Ticket Divider */}
          <div className="relative flex items-center justify-between px-4">
            <span className="-ml-7 h-6 w-6 rounded-full bg-white" />
            <div className="w-full border-t border-dashed border-white/20" />
            <span className="-mr-7 h-6 w-6 rounded-full bg-white" />
          </div>

          {/* Bottom Telemetry Grid */}
          <div className="grid grid-cols-2 gap-5 p-7 pt-6">
            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-white/55">
                Date &amp; Time (MMT)
              </span>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
                {dateChip.isToday ? 'Today' : dateChip.fullLabel} · {appointment.slot_time}
              </p>
            </div>

            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-white/55">
                Consultation Fee
              </span>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-clinic-sage">
                {formatMmk(appointment.fee_mmk)}
              </p>
            </div>

            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-white/55">
                Location / Mode
              </span>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-white">
                {appointment.visit_mode === 'VIDEO' ? (
                  <>
                    <Video className="h-3.5 w-3.5 text-emerald-300" />
                    Video Consultation
                  </>
                ) : (
                  <>
                    <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                    {appointment.room_number}
                  </>
                )}
              </p>
            </div>

            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-white/55">
                Patient
              </span>
              <p className="mt-1 truncate text-xs font-medium text-white">
                {appointment.patient_name}
              </p>
            </div>
          </div>
        </div>
      </SpatialTiltCard>

      {/* Action Buttons */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-hairline-strong bg-white px-5 text-sm font-semibold text-clinic-ink transition-colors hover:bg-clinic-sage/50"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-clinic-teal" />
              <span>Copied {appointment.booking_code}</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-clinic-slate" />
              <span>Copy Code</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-hairline-strong bg-white px-5 text-sm font-semibold text-clinic-ink transition-colors hover:bg-clinic-canvas"
        >
          <Printer className="h-4 w-4 text-clinic-slate" />
          <span>Print Pass</span>
        </button>
      </div>

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onViewAppointments}
          className="min-h-[44px] text-sm font-semibold text-clinic-teal underline-offset-4 hover:underline"
        >
          Open My Appointments
        </button>
        <MagneticButton onClick={onClose} showArrow={false}>
          Done
        </MagneticButton>
      </div>
    </div>
  );
};
