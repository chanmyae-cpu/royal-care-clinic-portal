import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Clock, MapPin, PhoneCall, Scale, ShieldCheck } from 'lucide-react';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type { ClinicMeta } from '../../types/clinic';
import { MagneticButton, MaskedTextReveal, SPRING_CALM } from '../motion/Primitives';

interface TrustFooterProps {
  meta: ClinicMeta | null;
  onScrollToBooking: () => void;
  onSelectSpecialty: (specialty: string) => void;
  onOpenPolicy: () => void;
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
  onOpenPolicy,
}) => {
  const { t, tSpecialty } = useAppSettings();
  const shouldReduceMotion = useReducedMotion();

  return (
    <footer
      id="chapter-trust"
      className="relative scroll-mt-24 overflow-hidden border-t border-hairline bg-gradient-to-b from-[#edf3f1]/90 via-[#eaf0ee]/95 to-[#e3ece8] pb-28 pt-14 text-clinic-ink transition-colors duration-300 dark:border-white/10 dark:from-[#0b1512] dark:via-[#08100d] dark:to-[#060b09] dark:text-[#EEF4F1] lg:pb-14 lg:pt-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
              {t('footerBadge')}
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-4xl">
              <MaskedTextReveal lines={[t('footerHeading')]} />
            </h2>
            <p className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-clinic-slate dark:text-[#9BB2A9]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-clinic-teal dark:text-emerald-400" />
              {t('footerPrivacyLine')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start lg:self-end">
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.95 }}
              transition={SPRING_CALM}
              onClick={onOpenPolicy}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline-strong bg-white px-5 text-xs font-semibold text-clinic-ink shadow-sm transition-colors hover:border-clinic-teal hover:text-clinic-teal dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1] dark:hover:border-emerald-400 dark:hover:text-emerald-300"
            >
              <Scale className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
              {t('policyTitle')}
            </motion.button>
            <MagneticButton onClick={onScrollToBooking} className="shrink-0">
              {t('footerBookBtn')}
            </MagneticButton>
          </div>
        </div>

        {/* Clean Essential Clinic Information */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={SPRING_CALM}
          className="mint-glass-panel mt-10 grid grid-cols-1 gap-4 rounded-3xl border border-white/80 p-6 dark:border-white/10 md:grid-cols-3"
        >
          <div className="group flex items-start gap-3">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-clinic-teal transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 dark:text-emerald-400" />
            <div>
              <p className="text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                {t('clinicName')}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-clinic-slate dark:text-[#9BB2A9]">
                {meta?.address || 'Chanayethazan Township, Mandalay'}
              </p>
            </div>
          </div>

          <div className="group flex items-start gap-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-clinic-teal transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 dark:text-emerald-400" />
            <div>
              <p className="text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                {t('footerVisitHours')}
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-clinic-slate dark:text-[#9BB2A9]">
                {meta?.hours || '8:00 AM – 8:00 PM MMT'}
              </p>
            </div>
          </div>

          <div className="group flex items-start gap-3">
            <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-clinic-teal transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 dark:text-emerald-400" />
            <div>
              <p className="text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                {t('footerHotlineLabel')}
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-clinic-slate dark:text-[#9BB2A9]">
                {meta?.reception_hotline || '+95 9 123 456 789'}
              </p>
            </div>
          </div>
        </motion.div>

        {/* Minimal Department Links + Copyright */}
        <div className="mt-8 flex flex-col justify-between gap-4 border-t border-hairline pt-6 dark:border-white/10 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-2">
            {FOOTER_SPECIALTIES.map((spec) => (
              <motion.button
                key={spec}
                type="button"
                whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.04 }}
                whileTap={{ scale: 0.94 }}
                transition={SPRING_CALM}
                onClick={() => onSelectSpecialty(spec)}
                className="rounded-full border border-hairline bg-white/80 px-3 py-1.5 text-xs font-medium text-clinic-slate transition-colors hover:border-clinic-teal hover:text-clinic-ink dark:border-white/10 dark:bg-[#12211C] dark:text-[#9BB2A9] dark:hover:text-[#EEF4F1]"
              >
                {tSpecialty(spec)}
              </motion.button>
            ))}
          </div>
          <p className="text-xs text-clinic-slate dark:text-[#7A9188]">
            © {new Date().getFullYear()} {t('clinicName')} · {t('clinicSuffix')}
          </p>
        </div>
      </div>
    </footer>
  );
};
