import React from 'react';
import { Clock, MapPin, PhoneCall, ShieldCheck, Video } from 'lucide-react';
import { useAppSettings } from '../../contexts/AppSettingsContext';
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
  const { t, tSpecialty } = useAppSettings();

  return (
    <footer
      id="chapter-trust"
      className="relative scroll-mt-24 overflow-hidden border-t border-hairline bg-[#EAEFEA] pb-16 pt-20 text-clinic-ink transition-colors duration-300 dark:border-white/10 dark:bg-[#08100D] dark:text-clinic-canvas lg:pt-24"
    >
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-12 max-w-2xl">
          <span className="text-xs font-semibold text-clinic-teal dark:text-clinic-sage">
            {t('footerBadge')}
          </span>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-clinic-ink dark:text-white sm:text-4xl">
            <MaskedTextReveal lines={[t('footerHeading')]} />
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SpotlightBorderCard className="bg-white/95 p-7 dark:border-white/10 dark:bg-[#12211C] lg:col-span-7">
            <div className="flex h-full flex-col justify-between gap-8">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-clinic-teal dark:text-clinic-sage">
                  {t('footerNumbers')}
                </span>
                <span className="rounded-full border border-hairline bg-clinic-sage px-3 py-1 text-xs font-medium text-clinic-sage-ink dark:border-white/10 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {t('footerRealtime')}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                <div>
                  <AnimatedCounter
                    value={meta?.total_specialists ?? 8}
                    className="text-4xl font-bold text-clinic-ink dark:text-white"
                  />
                  <p className="mt-1.5 text-xs text-clinic-slate dark:text-white/70">
                    {t('footerDoctorsStat')}
                  </p>
                </div>
                <div>
                  <AnimatedCounter
                    value={meta?.total_open_slots_today ?? 0}
                    className="text-4xl font-bold text-clinic-teal dark:text-emerald-300"
                  />
                  <p className="mt-1.5 text-xs text-clinic-slate dark:text-white/70">
                    {t('footerOpenStat')}
                  </p>
                </div>
                <div>
                  <span className="font-mono text-4xl font-bold tabular-nums text-clinic-ink dark:text-white">
                    &lt;15s
                  </span>
                  <p className="mt-1.5 text-xs text-clinic-slate dark:text-white/70">
                    {t('footerSpeedStat')}
                  </p>
                </div>
              </div>
            </div>
          </SpotlightBorderCard>

          <SpotlightBorderCard className="bg-white/95 p-7 dark:border-white/10 dark:bg-[#12211C] lg:col-span-5">
            <div className="flex h-full flex-col justify-between gap-6">
              <span className="text-xs font-semibold text-clinic-teal dark:text-clinic-sage">
                {t('footerVisitHotline')}
              </span>

              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-clinic-teal dark:text-emerald-400" />
                  <p className="text-sm leading-relaxed text-clinic-ink dark:text-white/90">
                    {meta?.address || 'Chanayethazan Township, Mandalay'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="h-4 w-4 shrink-0 text-clinic-teal dark:text-emerald-400" />
                  <span className="font-mono text-xs tabular-nums text-clinic-slate dark:text-white/80">
                    Daily 8:00 AM – 8:00 PM MMT
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <PhoneCall className="h-4 w-4 shrink-0 text-clinic-terracotta" />
                  <div>
                    <span className="block text-[11px] text-clinic-slate dark:text-white/60">
                      {t('footerUrgentDesk')} (Clinic Front Desk Only)
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-clinic-ink dark:text-white">
                      {meta?.reception_hotline || '+95 9 123 456 789'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </SpotlightBorderCard>

          <SpotlightBorderCard className="bg-white/95 p-7 dark:border-white/10 dark:bg-[#12211C] lg:col-span-5">
            <div className="flex h-full flex-col justify-between gap-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-clinic-teal dark:text-clinic-sage">
                  {t('footerPrivacyTag')}
                </span>
                <ShieldCheck className="h-5 w-5 text-clinic-teal dark:text-emerald-400" />
              </div>

              <div>
                <h3 className="font-display text-2xl font-bold text-clinic-ink dark:text-white">
                  {t('footerPrivacyTitle')}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-clinic-slate dark:text-white/75">
                  Staff and doctors see only anonymized Patient Numbers (PT-XXXX), never real
                  names. Anti-copy shields, 5-attempt lockouts, and rate limits run continuously.
                </p>
              </div>
            </div>
          </SpotlightBorderCard>

          <SpotlightBorderCard className="bg-white/95 p-7 dark:border-white/10 dark:bg-[#12211C] lg:col-span-7">
            <div className="flex h-full flex-col justify-between gap-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-clinic-teal dark:text-clinic-sage">
                  {t('footerDeptTag')}
                </span>
                <Video className="h-5 w-5 text-clinic-teal dark:text-emerald-400" />
              </div>

              <div>
                <h3 className="font-display text-2xl font-bold text-clinic-ink dark:text-white">
                  {t('footerDeptTitle')}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-clinic-slate dark:text-white/75">
                  {t('footerDeptDesc')}
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {FOOTER_SPECIALTIES.map((spec) => (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => onSelectSpecialty(spec)}
                      className="min-h-[38px] rounded-full border border-hairline bg-clinic-canvas px-3.5 text-xs font-medium text-clinic-ink transition-colors hover:border-clinic-teal/50 hover:bg-clinic-sage dark:border-white/15 dark:bg-white/5 dark:text-white/90 dark:hover:bg-white/10"
                    >
                      {tSpecialty(spec)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </SpotlightBorderCard>
        </div>

        <div className="mt-16 border-t border-hairline pt-12 dark:border-obsidian-hairline">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <div>
              <span className="text-xs font-semibold text-clinic-teal dark:text-clinic-sage">
                {t('footerReady')}
              </span>
              <h2 className="editorial-display mt-2 text-clinic-ink dark:text-white">
                {t('footerClosing')}
              </h2>
            </div>

            <MagneticButton onClick={onScrollToBooking}>{t('footerBookBtn')}</MagneticButton>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-hairline pt-8 text-xs text-clinic-slate dark:border-obsidian-hairline dark:text-white/55 sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} Royal Care Clinic</span>
            <div className="flex flex-wrap gap-6">
              <span>Asia/Yangon (MMT)</span>
              <span>Patient ID Privacy Enforced</span>
              <span>Real-Time Slot Protection</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
