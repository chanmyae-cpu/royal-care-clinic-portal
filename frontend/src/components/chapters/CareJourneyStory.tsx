import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CalendarCheck2, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { MaskedTextReveal, SPRING_CALM } from '../motion/Primitives';

export const CareJourneyStory: React.FC = () => {
  const { t } = useAppSettings();
  const shouldReduceMotion = useReducedMotion();

  const steps = [
    {
      num: '1',
      icon: CalendarCheck2,
      tag: t('journeyStep1Tag'),
      title: t('journeyStep1Title'),
      desc: t('journeyStep1Desc'),
    },
    {
      num: '2',
      icon: ShieldCheck,
      tag: t('journeyStep2Tag'),
      title: t('journeyStep2Title'),
      desc: t('journeyStep2Desc'),
    },
    {
      num: '3',
      icon: SlidersHorizontal,
      tag: t('journeyStep3Tag'),
      title: t('journeyStep3Title'),
      desc: t('journeyStep3Desc'),
    },
  ];

  return (
    <section
      id="chapter-journey"
      className="relative scroll-mt-24 overflow-hidden border-y border-hairline bg-gradient-to-b from-white/75 via-[#eef7f4]/55 to-white/80 py-20 backdrop-blur-sm transition-colors duration-300 dark:border-white/10 dark:from-[#0c1713]/80 dark:via-[#11241d]/70 dark:to-[#09110e]/80"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full bg-[#00d4a4]/12 blur-3xl dark:bg-[#00d4a4]/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-12 h-72 w-72 rounded-full bg-[#f5e9d8]/60 blur-3xl dark:bg-[#1a3d4a]/35"
      />
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="max-w-2xl">
          <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
            {t('journeyEyebrow')}
          </span>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-4xl">
            <MaskedTextReveal lines={[t('journeyHeading')]} />
          </h2>
        </div>

        <div className="relative mt-10 grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
          {/* Animated connecting progress line on desktop */}
          <motion.div
            aria-hidden="true"
            initial={shouldReduceMotion ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
            whileInView={{ scaleX: 1, opacity: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
            style={{ transformOrigin: '0% 50%' }}
            className="pointer-events-none absolute left-[12%] right-[12%] top-11 hidden h-8 w-[76%] text-clinic-teal/35 dark:text-emerald-400/25 md:block"
          >
            <svg viewBox="0 0 1000 40" preserveAspectRatio="none" className="h-full w-full" fill="none">
              <path
                d="M 10 20 Q 250 2, 500 20 T 990 20"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeDasharray="6 7"
                strokeLinecap="round"
              />
            </svg>
          </motion.div>

          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.num}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, margin: '-40px' }}
                whileHover={shouldReduceMotion ? undefined : { y: -8 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                transition={{ ...SPRING_CALM, delay: idx * 0.1 }}
                className="mint-glass-panel group relative z-10 flex h-full flex-col justify-between rounded-3xl border border-white/80 p-5 transition-colors duration-300 hover:border-[#00d4a4]/60 dark:border-white/10 dark:hover:border-[#00d4a4]/45 sm:p-7"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <motion.span
                      initial={shouldReduceMotion ? false : { scale: 0.65, opacity: 0 }}
                      whileInView={{ scale: 1, opacity: 1 }}
                      viewport={{ once: true }}
                      transition={{ ...SPRING_CALM, delay: 0.12 + idx * 0.1 }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0a0a0a] font-mono text-xs font-bold text-[#00d4a4] shadow-sm transition-transform duration-300 group-hover:scale-110 dark:bg-[#00d4a4] dark:text-[#0a0a0a]"
                    >
                      {step.num}
                    </motion.span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-clinic-sage text-clinic-sage-ink transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 dark:bg-emerald-950/70 dark:text-emerald-300">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-5 text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                    {step.tag}
                  </p>
                  <h3 className="mt-1.5 font-display text-xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1]">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-clinic-slate dark:text-[#9BB2A9]">
                    {step.desc}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
