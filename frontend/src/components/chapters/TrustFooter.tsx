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
      className="relative scroll-mt-24 overflow-hidden bg-clinic-obsidian pb-16 pt-24 text-clinic-canvas lg:pt-32"
    >
      {/* Architectural 1px gridlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '88px 88px',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-14 max-w-2xl">
          <span className="font-mono text-xs uppercase tracking-widest text-clinic-sage">
            Chapter 04 · Clinical Precision &amp; Trust
          </span>
          <h2 className="mt-3 font-serif text-4xl tracking-editorial text-white sm:text-5xl">
            <MaskedTextReveal
              lines={[
                <>
                  Built for <em className="italic text-clinic-sage">calm</em> care in Mandalay.
                </>,
              ]}
            />
          </h2>
        </div>

        {/* Asymmetric 4-card Bento Trust Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Card 1: Live Clinic Telemetry (7 cols) */}
          <SpotlightBorderCard variant="obsidian" className="p-7 lg:col-span-7">
            <div className="flex h-full flex-col justify-between gap-8">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-widest text-clinic-sage">
                  01 · Live Telemetry
                </span>
                <span className="rounded-full border border-obsidian-hairline bg-white/5 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                  Real-Time Sync
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                <div>
                  <AnimatedCounter
                    value={meta?.total_specialists ?? 8}
                    className="text-4xl font-semibold text-white"
                  />
                  <p className="mt-1.5 text-xs text-white/65">Verified Senior Specialists</p>
                </div>
                <div>
                  <AnimatedCounter
                    value={meta?.total_open_slots_today ?? 0}
                    className="text-4xl font-semibold text-clinic-sage"
                  />
                  <p className="mt-1.5 text-xs text-white/65">Open Slots Today (MMT)</p>
                </div>
                <div>
                  <span className="font-mono text-4xl font-semibold tabular-nums text-white">
                    &lt;15s
                  </span>
                  <p className="mt-1.5 text-xs text-white/65">Average Reservation Lock</p>
                </div>
              </div>
            </div>
          </SpotlightBorderCard>

          {/* Card 2: Mandalay Location & Urgent Reception Hotline (5 cols) */}
          <SpotlightBorderCard variant="obsidian" className="p-7 lg:col-span-5">
            <div className="flex h-full flex-col justify-between gap-6">
              <span className="font-mono text-xs uppercase tracking-widest text-clinic-sage">
                02 · Mandalay Flagship
              </span>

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
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-white/50">
                      Urgent Reception Hotline
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-white">
                      {meta?.reception_hotline || '+95 9 788 410 200'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </SpotlightBorderCard>

          {/* Card 3: Privacy & Security Craft (5 cols) */}
          <SpotlightBorderCard variant="obsidian" className="p-7 lg:col-span-5">
            <div className="flex h-full flex-col justify-between gap-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-widest text-clinic-sage">
                  03 · Privacy Architecture
                </span>
                <ShieldCheck className="h-5 w-5 text-clinic-sage" />
              </div>

              <div>
                <h3 className="font-serif text-3xl text-white">Zero Public PII Exposure</h3>
                <p className="mt-3 text-sm leading-relaxed text-white/70">
                  Public slot grids reveal only availability windows. Patient phone numbers remain
                  masked inside the staff console until explicitly revealed and written to the
                  append-only audit trail.
                </p>
              </div>
            </div>
          </SpotlightBorderCard>

          {/* Card 4: In-Clinic & Video Flexibility (7 cols) */}
          <SpotlightBorderCard variant="obsidian" className="p-7 lg:col-span-7">
            <div className="flex h-full flex-col justify-between gap-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-widest text-clinic-sage">
                  04 · Hybrid Consultations
                </span>
                <Video className="h-5 w-5 text-clinic-sage" />
              </div>

              <div>
                <h3 className="font-serif text-3xl text-white">
                  Seamless In-Clinic Suites &amp; Remote Video Care
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-white/70">
                  Choose Chanayethazan Wing consultations for ECGs and physical exams, or switch to
                  encrypted Video Consultations for medication reviews across Upper Myanmar.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {FOOTER_SPECIALTIES.map((spec) => (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => onSelectSpecialty(spec)}
                      className="min-h-[38px] rounded-full border border-obsidian-hairline bg-white/5 px-3.5 text-xs font-medium text-white/85 transition-colors hover:border-clinic-sage/50 hover:bg-white/10"
                    >
                      {spec}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </SpotlightBorderCard>
        </div>

        {/* Oversized Editorial Closing CTA */}
        <div className="mt-24 border-t border-obsidian-hairline pt-16">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-clinic-sage">
                Royal Care Clinic · Mandalay
              </span>
              <h2 className="editorial-display mt-3 text-white">
                Care without the <em className="italic text-clinic-sage">wait</em>.
              </h2>
            </div>

            <MagneticButton variant="obsidian" onClick={onScrollToBooking}>
              Reserve Your Slot
            </MagneticButton>
          </div>

          <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-obsidian-hairline pt-8 font-mono text-xs text-white/50 sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} Royal Care Clinic Mandalay</span>
            <div className="flex flex-wrap gap-6">
              <span>Asia/Yangon (MMT)</span>
              <span>Chanayethazan Township</span>
              <span>Atomic Slot Protection</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
