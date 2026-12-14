import React, { memo, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Languages, Moon, Quote, Sun } from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { ClinicLogo } from './ClinicLogo';
import { EDITORIAL_EASE, MagneticButton } from './motion/Primitives';

interface IntroSceneProps {
  open: boolean;
  apiReady?: boolean;
  onEnter: () => void;
  onOpenAuth?: () => void;
}

interface VerifiedQuote {
  text_en: string;
  text_my: string;
  author: string;
  role_en: string;
  role_my: string;
}

const VERIFIED_QUOTES: VerifiedQuote[] = [
  {
    text_en:
      'Let us never consider ourselves finished nurses… we must be learning all of our lives.',
    text_my:
      'ကျွန်ုပ်တို့သည် ပြည့်စုံပြီးသော သူနာပြုများဟု မည်သည့်အခါမျှ မယူဆဘဲ တစ်သက်လုံး လေ့လာသင်ယူနေရမည်။',
    author: 'Florence Nightingale',
    role_en: 'Founder of Modern Nursing',
    role_my: 'ခေတ်သစ် သူနာပြုပညာရှင်',
  },
  {
    text_en:
      'You must never think of anything except the need, and how to meet it.',
    text_my:
      'လူနာ၏ လိုအပ်ချက်နှင့် ထိုလိုအပ်ချက်ကို မည်သို့ ကူညီဖြည့်ဆည်းပေးမည်ကိုသာ အမြဲ တွေးတောစောင့်ရှောက်ရမည်။',
    author: 'Clara Barton',
    role_en: 'Founder, American Red Cross',
    role_my: 'အမေရိကန် ကြက်ခြေနီအသင်း တည်ထောင်သူ',
  },
  {
    text_en:
      'They may forget your name, but they will never forget how you made them feel.',
    text_my:
      'သူတို့သည် သင့်အမည်ကို မေ့လျော့နိုင်သော်လည်း သင့်ကြောင့် ခံစားခဲ့ရသော နွေးထွေးမှုကို မည်သည့်အခါမျှ မမေ့နိုင်ပါ။',
    author: 'Maya Angelou',
    role_en: 'Poet & Healthcare Tribute',
    role_my: 'စာဆိုတော် (ကျန်းမာရေး ဂုဏ်ပြုစကား)',
  },
  {
    text_en:
      'Humanity and civilization call imperatively for compassionate care in times of suffering.',
    text_my:
      'ဝေဒနာ ခံစားနေရချိန်တွင် လူသားချင်း စာနာထောက်ထားသော ပြုစုစောင့်ရှောက်မှုသည် မရှိမဖြစ် လိုအပ်ပါသည်။',
    author: 'Henry Dunant',
    role_en: 'Co-Founder, Red Cross Movement',
    role_my: 'ကြက်ခြေနီ လှုပ်ရှားမှု ပူးတွဲတည်ထောင်သူ',
  },
];

/**
 * Antigravity Welcome Sanctuary:
 * - 100% stationary typography & CTA hitboxes (zero parent tilt/subpixel shimmer or button jitter)
 * - GPU compositor-thread orbital rings, pure vertical crest buoyancy, and static radial halo (zero blur-3xl repaints)
 * - Fixed-height crossfading quote stage (0px vertical layout shift across EN/MY quotes & all viewports)
 */
const IntroSceneInner: React.FC<IntroSceneProps> = ({ open, onEnter }) => {
  const { t, lang, toggleLang, theme, toggleTheme } = useAppSettings();
  const [quoteIdx, setQuoteIdx] = useState<number>(0);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % VERIFIED_QUOTES.length);
    }, 9000);
    return () => window.clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        onEnter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onEnter]);

  const activeQuote = VERIFIED_QUOTES[quoteIdx] ?? VERIFIED_QUOTES[0];

  return (
    <AnimatePresence>
      {open && (
        <motion.section
          key="clinic-welcome-intro"
          aria-label="Royal Care Clinic Welcome"
          initial={false}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: 0.26, ease: EDITORIAL_EASE },
          }}
          className="fixed inset-0 z-[70] flex h-[100dvh] flex-col items-center justify-between overflow-y-auto overscroll-contain touch-pan-y bg-[#f8faf9]/65 px-4 py-3 transition-colors duration-200 dark:bg-[#09110e]/65 sm:px-8 sm:py-5 lg:py-7"
        >
          {/* Decorative Spatial Depth Layer — mathematically centered flex wrappers, GPU compositor-thread only */}
          <div
            className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden"
            aria-hidden="true"
          >
            <div className="rcc-intro-halo absolute h-[500px] w-[500px] shrink-0 rounded-full sm:h-[680px] sm:w-[680px]" />
            <div className="rcc-orbit-cw absolute h-[380px] w-[380px] shrink-0 rounded-full border border-dashed border-clinic-teal/20 dark:border-[#00d4a4]/20 sm:h-[520px] sm:w-[520px]" />
            <div className="rcc-orbit-ccw absolute hidden h-[640px] w-[640px] shrink-0 rounded-full border border-[#87a8c8]/25 dark:border-[#7cebcb]/15 sm:block" />
          </div>

          {/* Top Bar: Brand + Theme & Language Controls */}
          <div className="relative z-10 flex w-full max-w-4xl items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <ClinicLogo size="sm" />
              <span className="truncate font-display text-xs font-bold tracking-tight text-clinic-ink dark:text-white sm:text-base">
                {t('clinicName')}{' '}
                <span className="hidden text-clinic-teal dark:text-emerald-400 sm:inline">
                  {t('clinicSuffix')}
                </span>
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle Light/Dark theme"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-white/95 text-clinic-ink shadow-sm transition-colors duration-200 hover:border-clinic-teal dark:border-white/15 dark:bg-[#12211C]/95 dark:text-white sm:h-10 sm:w-10"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-300" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-hairline bg-white/95 px-3 text-xs font-semibold text-clinic-ink shadow-sm transition-colors duration-200 hover:border-clinic-teal dark:border-white/15 dark:bg-[#12211C]/95 dark:text-white sm:h-10 sm:px-3.5"
              >
                <Languages className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                <span>{lang === 'en' ? 'မြန်မာ' : 'EN'}</span>
              </button>
            </div>
          </div>

          {/* Center Sanctuary: 100% Stationary Text & CTA, Weightless Floating Crest */}
          <div className="relative z-10 my-auto flex w-full max-w-2xl flex-col items-center py-2 text-center sm:py-3 lg:py-5">
            {/* Weightless Crest & Compositor Pulse Rings */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
              className="relative flex h-24 w-24 items-center justify-center sm:h-32 sm:w-32"
            >
              <span
                aria-hidden="true"
                className="rcc-pulse-ring pointer-events-none absolute inset-0 rounded-full border border-clinic-teal/35 dark:border-emerald-400/30"
              />
              <span
                aria-hidden="true"
                className="rcc-pulse-ring-delayed pointer-events-none absolute inset-0 rounded-full border border-clinic-teal/25 dark:border-emerald-400/20"
              />

              <div className="rcc-crest-float relative flex h-20 w-20 items-center justify-center rounded-full border border-hairline bg-white shadow-atelier-xl dark:border-white/15 dark:bg-[#12211C] sm:h-24 sm:w-24">
                <ClinicLogo size="lg" />
              </div>
            </motion.div>

            {/* Smooth Heartbeat ECG Ribbon */}
            <svg
              viewBox="0 0 180 28"
              className="mt-1 h-5 w-32 text-clinic-teal/75 dark:text-emerald-400/80 sm:h-7 sm:w-40"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 14 H58 L67 4 L78 24 L87 10 L93 14 H176"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="opacity-20"
              />
              <path
                d="M4 14 H58 L67 4 L78 24 L87 10 L93 14 H176"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="rcc-ecg-trace"
              />
            </svg>

            {/* Clinic Mission / Goal */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06, ease: EDITORIAL_EASE }}
              className="mt-2.5 max-w-xl px-1 sm:mt-3.5"
            >
              <span className="inline-flex items-center gap-2 rounded-full bg-clinic-sage px-3 py-1 text-[11px] font-semibold text-clinic-sage-ink dark:bg-emerald-950/75 dark:text-emerald-300 sm:px-3.5 sm:text-xs">
                {t('introGoalTag')}
              </span>
              <h1 className="mt-2.5 font-display text-xl font-bold leading-snug tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:mt-3 sm:text-3xl">
                {t('introGoalHeadline')}
              </h1>
            </motion.div>

            {/* Fixed-Height Glass Quote Card — 0px Vertical Shift Across All Quotes & Languages */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12, ease: EDITORIAL_EASE }}
              data-intro-quote-card
              className="mint-glass-panel relative mt-3.5 w-full max-w-xl overflow-hidden rounded-2xl border border-white/80 px-4 py-3 dark:border-white/15 sm:mt-4 sm:rounded-3xl sm:px-6 sm:py-4"
            >
              <div className="relative h-[146px] w-full sm:h-[118px]">
                <AnimatePresence initial={false}>
                  <motion.div
                    key={`${quoteIdx}-${lang}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                    className="absolute inset-0 flex flex-col items-center justify-center"
                  >
                    <Quote className="mx-auto h-4 w-4 shrink-0 text-[#00b48a] dark:text-[#00d4a4]" />
                    <p className="mt-2 text-xs leading-relaxed text-clinic-ink dark:text-[#EEF4F1] sm:mt-2.5 sm:text-base">
                      &ldquo;{lang === 'my' ? activeQuote.text_my : activeQuote.text_en}&rdquo;
                    </p>
                    <p className="mt-2 text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9] sm:mt-2.5 sm:text-xs">
                      — {activeQuote.author} ·{' '}
                      {lang === 'my' ? activeQuote.role_my : activeQuote.role_en}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Quote Indicator Dots (Stationary Hit Targets + Smooth Width/Color Only) */}
              <div className="mt-2 flex items-center justify-center gap-1">
                {VERIFIED_QUOTES.map((q, idx) => (
                  <button
                    key={q.author}
                    type="button"
                    aria-label={`Show quote ${idx + 1}`}
                    aria-pressed={idx === quoteIdx}
                    onClick={() => setQuoteIdx(idx)}
                    className="inline-flex h-6 items-center justify-center px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00d4a4] rounded-full"
                  >
                    <span
                      className={`block h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                        idx === quoteIdx
                          ? 'w-6 bg-[#00d4a4]'
                          : 'w-1.5 bg-clinic-ink/15 hover:bg-clinic-ink/30 dark:bg-white/20 dark:hover:bg-white/40'
                      }`}
                    />
                  </button>
                ))}
              </div>

              {/* Pure Compositor-Thread 9s Progress Track */}
              <div
                key={`quote-bar-${quoteIdx}`}
                aria-hidden="true"
                className="rcc-quote-progress pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#0f766e] via-[#00d4a4] to-[#7cebcb]"
              />
            </motion.div>

            {/* Enter Clinic Action (Stationary Outer Hitbox + Silky Magnetic Pill) */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.18, ease: EDITORIAL_EASE }}
              className="mt-4 sm:mt-5"
            >
              <MagneticButton
                variant="obsidian"
                onClick={onEnter}
                className="min-h-[48px] px-8 py-3 text-sm sm:min-h-[52px] sm:px-9"
              >
                {t('introEnterLabel')}
              </MagneticButton>
            </motion.div>
          </div>

          {/* Bottom Hours Line */}
          <p className="relative z-10 text-center font-mono text-[11px] tabular-nums text-clinic-slate dark:text-[#9BB2A9] sm:text-xs">
            {t('introHours')}
          </p>
        </motion.section>
      )}
    </AnimatePresence>
  );
};

export const IntroScene = memo(IntroSceneInner);
