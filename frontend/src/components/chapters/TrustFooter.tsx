import React from 'react';
import { Clock, MapPin, PhoneCall, ShieldCheck, Video } from 'lucide-react';
import type { ClinicMeta } from '../../types/clinic';
import {
  AnimatedCounter,
  MagneticButton,
  MaskedTextReveal,
  SpotlightBorderCard,
} from '../motion/Primitives';

interface TrustFooterProps {
  meta: ClinicMeta | null;
  onScrollToBooking: () => void;
  onSelectSpecialty: (specialty: string) => void;
}

const FOOTER_SPECIALTIES = [
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Orthopedics',
  'Neurology',
  'General Medicine',
];

export const TrustFooter: React.FC<TrustFooterProps> = ({
  meta,
  onScrollToBooking,
  onSelectSpecialty,
}) => {
  return (
    <footer
      id="chapter-trust"
      className="relative scroll-mt-24 overflow-hidden bg-clinic-obsidian pb-16 pt-24 text-clinic-canvas lg:pt-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '88px 88px',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-12 max-w-2xl">
          <span className="text-xs font-semibold text-clinic-sage">
            Royal Care Clinic · Mandalay
          </span>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            <MaskedTextReveal lines={['Calm, protected healthcare built for Mandalay.']} />
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SpotlightBorderCard variant="obsidian" className="p-7 lg:col-span-7">
            <div className="flex h-full flex-col justify-between gap-8">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-clinic-sage">Live Clinic Numbers</span>
                <span className="rounded-full border border-obsidian-hairline bg-white/5 px-3 py-1 text-xs font-medium text-emerald-300">
                  Real-Time Sync
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                <div>
                  <AnimatedCounter
                    value={meta?.total_specialists ?? 8}
                    className="text-4xl font-bold text-white"
                  />
                  <p className="mt-1.5 text-xs text-white/70">Senior Specialists</p>
                </div>
                <div>
                  <AnimatedCounter
                    value={meta?.total_open_slots_today ?? 0}
                    className="text-4xl font-bold text-clinic-sage"
                  />
                  <p className="mt-1.5 text-xs text-white/70">Open Slots Today</p>
                </div>
                <div>
                  <span className="font-mono text-4xl font-bold tabular-nums text-white">
                    &lt;15s
                  </span>
                  <p className="mt-1.5 text-xs text-white/70">Average Booking Lock</p>
                </div>
              </div>
            </div>
          </SpotlightBorderCard>

          <SpotlightBorderCard variant="obsidian" className="p-7 lg:col-span-5">
            <div className="flex h-full flex-col justify-between gap-6">
              <span className="text-xs font-semibold text-clinic-sage">Visit &amp; Hotline</span>

              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-clinic-sage" />
                  <p className="text-sm leading-relaxed text-white/90">
                    {meta?.address ||
                      'No. 42, 78th Street (Between 31st & 32nd St), Chanayethazan Township, Mandalay'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="h-4 w-4 shrink-0 text-clinic-sage" />
                  <span className="font-mono text-xs tabular-nums text-white/80">
                    Daily {meta?.hours || '08:00 – 20:00 MMT'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <PhoneCall className="h-4 w-4 shrink-0 text-clinic-terracotta" />
                  <div>
                    <span className="block text-[11px] text-white/60">Urgent Reception Desk</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-white">
                      {meta?.reception_hotline || '+95 9 788 410 200'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </SpotlightBorderCard>

          <SpotlightBorderCard variant="obsidian" className="p-7 lg:col-span-5">
            <div className="flex h-full flex-col justify-between gap-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-clinic-sage">
                  Security &amp; Privacy Shield
                </span>
                <ShieldCheck className="h-5 w-5 text-clinic-sage" />
              </div>

              <div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Protected Patient Data
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-white/75">
                  Staff logins are shielded by 5-attempt lockout, DDoS rate limits, and token
                  revocation. Patient phones stay masked in staff schedules until explicitly
                  revealed and logged.
                </p>
              </div>
            </div>
          </SpotlightBorderCard>

          <SpotlightBorderCard variant="obsidian" className="p-7 lg:col-span-7">
            <div className="flex h-full flex-col justify-between gap-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-clinic-sage">Departments</span>
                <Video className="h-5 w-5 text-clinic-sage" />
              </div>

              <div>
                <h3 className="font-display text-2xl font-bold text-white">
                  In-Clinic Suites &amp; Video Consultations
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-white/75">
                  Visit our Chanayethazan clinic suites in person or book an online Video
                  Consultation across Upper Myanmar.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {FOOTER_SPECIALTIES.map((spec) => (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => onSelectSpecialty(spec)}
                      className="min-h-[38px] rounded-full border border-obsidian-hairline bg-white/5 px-3.5 text-xs font-medium text-white/90 transition-colors hover:border-clinic-sage/50 hover:bg-white/10"
                    >
                      {spec}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </SpotlightBorderCard>
        </div>

        <div className="mt-20 border-t border-obsidian-hairline pt-14">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <div>
              <span className="text-xs font-semibold text-clinic-sage">Ready to visit?</span>
              <h2 className="editorial-display mt-2 text-white">
                Specialist care without the wait.
              </h2>
            </div>

            <MagneticButton variant="obsidian" onClick={onScrollToBooking}>
              Book Your Appointment
            </MagneticButton>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-obsidian-hairline pt-8 text-xs text-white/55 sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} Royal Care Clinic Mandalay</span>
            <div className="flex flex-wrap gap-6">
              <span>Asia/Yangon (MMT)</span>
              <span>Chanayethazan Township</span>
              <span>Database: {(meta?.db_engine || 'sqlite').toUpperCase()}</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
