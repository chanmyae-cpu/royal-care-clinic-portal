import React, { useEffect, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
} from 'framer-motion';
import { Languages, Moon, Quote, Sun } from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { ClinicLogo } from './ClinicLogo';
import { MagneticButton, SPRING_CALM } from './motion/Primitives';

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
  const shouldReduceMotion = false;
  const { t, lang, toggleLang, theme, toggleTheme } = useAppSettings();
  const [quoteIdx, setQuoteIdx] = useState<number>(() =>
    Math.floor(Math.random() * VERIFIED_QUOTES.length)
  );

  // Subtle pointer-reactive 3D spatial float & counter-tilt
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const floatX = useSpring(rawX, { stiffness: 95, damping: 22 });
  const floatY = useSpring(rawY, { stiffness: 95, damping: 22 });
  const tiltX = useSpring(rawRx, { stiffness: 120, damping: 24 });
  const tiltY = useSpring(rawRy, { stiffness: 120, damping: 24 });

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
    const normX = e.clientX / Math.max(window.innerWidth, 1) - 0.5;
    const normY = e.clientY / Math.max(window.innerHeight, 1) - 0.5;
    rawX.set(normX * 20);
    rawY.set(normY * 14);
    rawRx.set(-normY * 5.5);
    rawRy.set(normX * 5.5);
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
          exit={{ opacity: 0, scale: 1.03, transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-[70] flex h-[100dvh] flex-col items-center justify-between overflow-y-auto overscroll-contain touch-pan-y bg-[#f8faf9]/62 px-4 py-4 backdrop-blur-[2px] transition-colors duration-300 dark:bg-[#09110e]/64 sm:px-8 sm:py-8"
        >
          {/* Floating Spatial Halo Rings layered softly over LiveAmbientCanvas */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
            <motion.div
              animate={
                shouldReduceMotion
                  ? undefined
                  : {
                      scale: [1, 1.12, 1],
                      opacity: [0.28, 0.5, 0.28],
                    }
              }
              transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-0 m-auto h-[480px] w-[480px] rounded-full bg-[#00d4a4]/16 blur-3xl dark:bg-[#00d4a4]/14 sm:h-[620px] sm:w-[620px]"
            />
            <motion.div
              animate={shouldReduceMotion ? undefined : { rotate: 360 }}
              transition={{ duration: 44, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0 m-auto h-[380px] w-[380px] rounded-full border border-dashed border-clinic-teal/20 dark:border-[#00d4a4]/20 sm:h-[520px] sm:w-[520px]"
            />
            <motion.div
              animate={shouldReduceMotion ? undefined : { rotate: -360 }}
              transition={{ duration: 64, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0 m-auto hidden h-[640px] w-[640px] rounded-full border border-[#87a8c8]/25 dark:border-[#7cebcb]/12 sm:block"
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
          <div style={{ perspective: '1200px' }} className="relative z-10 my-auto flex w-full max-w-2xl justify-center">
          <motion.div
            style={
              shouldReduceMotion
                ? undefined
                : { x: floatX, y: floatY, rotateX: tiltX, rotateY: tiltY }
            }
            className="flex w-full flex-col items-center py-3 text-center sm:py-6"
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
            <div className="mint-glass-panel relative mt-4 w-full max-w-xl overflow-hidden rounded-2xl border border-white/80 px-4 py-3.5 dark:border-white/15 sm:mt-6 sm:rounded-3xl sm:px-6 sm:py-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={quoteIdx}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -10, scale: 0.985 }}
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Quote className="mx-auto h-4 w-4 text-[#00b48a] dark:text-[#00d4a4]" />
                  <p className="mt-2 text-xs leading-relaxed text-clinic-ink dark:text-[#EEF4F1] sm:mt-2.5 sm:text-base">
                    &ldquo;{lang === 'my' ? activeQuote.text_my : activeQuote.text_en}&rdquo;
                  </p>
                  <p className="mt-2 text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9] sm:mt-2.5 sm:text-xs">
                    — {activeQuote.author} · {lang === 'my' ? activeQuote.role_my : activeQuote.role_en}
                  </p>
                </motion.div>
              </AnimatePresence>

              {/* Quote Indicator Dots + Mintlify Progress Track */}
              <div className="mt-3.5 flex items-center justify-center gap-1.5">
                {VERIFIED_QUOTES.map((q, idx) => (
                  <button
                    key={q.author}
                    type="button"
                    aria-label={`Show quote ${idx + 1}`}
                    onClick={() => setQuoteIdx(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      idx === quoteIdx
                        ? 'w-6 bg-[#00d4a4]'
                        : 'w-1.5 bg-clinic-ink/15 hover:bg-clinic-ink/30 dark:bg-white/20 dark:hover:bg-white/40'
                    }`}
                  />
                ))}
              </div>
              {!shouldReduceMotion && (
                <motion.div
                  key={`quote-bar-${quoteIdx}`}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 9, ease: 'linear' }}
                  style={{ transformOrigin: '0% 50%' }}
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#0f766e] via-[#00d4a4] to-[#7cebcb]"
                />
              )}
            </div>

            {/* Enter Clinic Action (Mintlify Obsidian Magnetic Pill) */}
            <div className="mt-5 sm:mt-7">
              <MagneticButton
                variant="obsidian"
                onClick={onEnter}
                className="min-h-[48px] px-8 py-3 text-sm sm:min-h-[52px] sm:px-9"
              >
                {t('introEnterLabel')}
              </MagneticButton>
            </div>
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
