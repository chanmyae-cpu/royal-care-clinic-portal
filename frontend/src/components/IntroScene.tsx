import React, { useEffect, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import { ArrowRight, Languages, Moon, Quote, Sun } from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { ClinicLogo } from './ClinicLogo';
import { SPRING_CALM } from './motion/Primitives';

interface IntroSceneProps {
  open: boolean;
  apiReady: boolean;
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
 * Clinic Welcome Screen featuring Logo, Clinic Goal, Verified Red Cross / Nursing Quote, and Alive Motion.
 */
export const IntroScene: React.FC<IntroSceneProps> = ({ open, onEnter }) => {
  const shouldReduceMotion = useReducedMotion();
  const { t, lang, toggleLang, theme, toggleTheme } = useAppSettings();
  const [quoteIdx, setQuoteIdx] = useState<number>(() =>
    Math.floor(Math.random() * VERIFIED_QUOTES.length)
  );

  // Subtle pointer-reactive spatial float
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const floatX = useSpring(rawX, { stiffness: 90, damping: 20 });
  const floatY = useSpring(rawY, { stiffness: 90, damping: 20 });

  useEffect(() => {
    if (!open || shouldReduceMotion) return;
    const timer = window.setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % VERIFIED_QUOTES.length);
    }, 9000);
    return () => window.clearInterval(timer);
  }, [open, shouldReduceMotion]);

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

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || e.pointerType === 'touch') return;
    const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 18;
    const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 14;
    rawX.set(nx);
    rawY.set(ny);
  };

  const activeQuote = VERIFIED_QUOTES[quoteIdx] ?? VERIFIED_QUOTES[0];

  return (
    <AnimatePresence>
      {open && (
        <motion.section
          key="clinic-welcome-intro"
          aria-label="Royal Care Clinic Welcome"
          onPointerMove={handlePointerMove}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.015, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-[70] flex h-[100dvh] flex-col items-center justify-between overflow-y-auto overscroll-contain touch-pan-y bg-[#f8faf9] px-4 py-4 transition-colors duration-300 dark:bg-[#09110e] sm:px-8 sm:py-8"
        >
          {/* Mintlify Atmospheric Sky Wash + Antigravity Spatial Grid */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
            <div className="mint-hero-atmosphere absolute inset-0" />
            <div className="spatial-architectural-grid absolute inset-0 opacity-85" />
            <motion.div
              animate={
                shouldReduceMotion
                  ? undefined
                  : {
                      scale: [1, 1.12, 1],
                      opacity: [0.32, 0.54, 0.32],
                    }
              }
              transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00d4a4]/18 blur-3xl dark:bg-[#00d4a4]/14 sm:h-[680px] sm:w-[680px]"
            />
            <motion.div
              animate={
                shouldReduceMotion
                  ? undefined
                  : { rotate: 360 }
              }
              transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
              className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-clinic-teal/15 dark:border-emerald-400/15 sm:h-[560px] sm:w-[560px]"
            />
          </div>

          {/* Top Bar: Theme & Language Preference Controls */}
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-white/85 text-clinic-ink shadow-sm backdrop-blur-md transition-colors hover:border-clinic-teal dark:border-white/15 dark:bg-[#12211C]/90 dark:text-white sm:h-10 sm:w-10"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-hairline bg-white/85 px-3 text-xs font-semibold text-clinic-ink shadow-sm backdrop-blur-md transition-colors hover:border-clinic-teal dark:border-white/15 dark:bg-[#12211C]/90 dark:text-white sm:h-10 sm:px-3.5"
              >
                <Languages className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                <span>{lang === 'en' ? 'မြန်မာ' : 'EN'}</span>
              </button>
            </div>
          </div>

          {/* Center Sanctuary: Logo + Alive Motion Emblem + Clinic Goal + Verified Quote */}
          <motion.div
            style={shouldReduceMotion ? undefined : { x: floatX, y: floatY }}
            className="relative z-10 my-auto flex w-full max-w-2xl flex-col items-center py-3 text-center sm:py-6"
          >
            {/* Breathing Crest & Alive Pulse Wave */}
            <div className="relative flex h-28 w-28 items-center justify-center sm:h-40 sm:w-40">
              {!shouldReduceMotion && (
                <>
                  <motion.div
                    animate={{ scale: [0.85, 1.38], opacity: [0.45, 0] }}
                    transition={{ duration: 3.6, repeat: Infinity, ease: 'easeOut' }}
                    className="absolute inset-0 rounded-full border border-clinic-teal/35 dark:border-emerald-400/30"
                  />
                  <motion.div
                    animate={{ scale: [0.85, 1.38], opacity: [0.35, 0] }}
                    transition={{ duration: 3.6, repeat: Infinity, delay: 1.8, ease: 'easeOut' }}
                    className="absolute inset-0 rounded-full border border-clinic-teal/25 dark:border-emerald-400/20"
                  />
                </>
              )}

              <motion.div
                animate={
                  shouldReduceMotion
                    ? undefined
                    : { y: [0, -6, 0], scale: [1, 1.03, 1] }
                }
                transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                className="relative flex h-20 w-20 items-center justify-center rounded-full border border-hairline bg-white/95 shadow-atelier-xl backdrop-blur-xl dark:border-white/15 dark:bg-[#12211C]/95 sm:h-32 sm:w-32"
              >
                <ClinicLogo size="lg" />
              </motion.div>
            </div>

            {/* Subtle Alive Heartbeat Line */}
            <svg viewBox="0 0 180 28" className="mt-1 h-5 w-32 text-clinic-teal/75 dark:text-emerald-400/80 sm:h-7 sm:w-40" fill="none" aria-hidden="true">
              <motion.path
                d="M4 14 H58 L67 4 L78 24 L87 10 L93 14 H176"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="195"
                initial={{ strokeDashoffset: 195, opacity: 0.5 }}
                animate={
                  shouldReduceMotion
                    ? { strokeDashoffset: 0, opacity: 1 }
                    : { strokeDashoffset: [195, 0, -195], opacity: [0.45, 1, 0.45] }
                }
                transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
              />
            </svg>

            {/* Clinic Mission / Goal */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_CALM, delay: 0.1 }}
              className="mt-3 max-w-xl px-1 sm:mt-4"
            >
              <span className="inline-flex items-center gap-2 rounded-full bg-clinic-sage px-3 py-1 text-[11px] font-semibold text-clinic-sage-ink dark:bg-emerald-950/75 dark:text-emerald-300 sm:px-3.5 sm:text-xs">
                {t('introGoalTag')}
              </span>
              <h1 className="mt-2.5 font-display text-xl font-bold leading-snug tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:mt-3 sm:text-3xl">
                {t('introGoalHeadline')}
              </h1>
            </motion.div>

            {/* Rotating Verified Red Cross & Nursing Quote Card */}
            <div className="mt-4 w-full max-w-xl rounded-2xl border border-hairline bg-white/90 px-4 py-3.5 shadow-atelier backdrop-blur-md dark:border-white/10 dark:bg-[#12211C]/90 sm:mt-6 sm:rounded-3xl sm:px-6 sm:py-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={quoteIdx}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Quote className="mx-auto h-4 w-4 text-clinic-teal dark:text-emerald-400" />
                  <p className="mt-2 text-xs leading-relaxed text-clinic-ink dark:text-[#EEF4F1] sm:mt-2.5 sm:text-base">
                    &ldquo;{lang === 'my' ? activeQuote.text_my : activeQuote.text_en}&rdquo;
                  </p>
                  <p className="mt-2 text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9] sm:mt-2.5 sm:text-xs">
                    — {activeQuote.author} · {lang === 'my' ? activeQuote.role_my : activeQuote.role_en}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Enter Clinic Action */}
            <motion.button
              type="button"
              onClick={onEnter}
              whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-full bg-clinic-teal px-7 py-2.5 text-sm font-semibold text-white shadow-atelier-lg transition-colors hover:bg-clinic-teal-hover sm:mt-7 sm:min-h-[50px] sm:gap-2.5 sm:px-8 sm:py-3"
            >
              <span>{t('introEnterLabel')}</span>
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          </motion.div>

          {/* Bottom Hours Line */}
          <p className="relative z-10 text-center font-mono text-[11px] tabular-nums text-clinic-slate dark:text-[#9BB2A9] sm:text-xs">
            {t('introHours')}
          </p>
        </motion.section>
      )}
    </AnimatePresence>
  );
};
