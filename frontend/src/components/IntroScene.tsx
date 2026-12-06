import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, MessageCircle, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { SPRING_CALM } from './motion/Primitives';

interface IntroSceneProps {
  open: boolean;
  apiReady: boolean;
  onEnter: () => void;
}

interface DialogueTurn {
  speaker: 'staff' | 'doctor';
  labelEn: string;
  labelMy: string;
  lineEn: string;
  lineMy: string;
}

const DIALOGUE_LOOP: DialogueTurn[] = [
  {
    speaker: 'staff',
    labelEn: 'Reception Desk · Ma Aye',
    labelMy: 'ဧည့်ကြိုဌာန · မအေး',
    lineEn: 'Mingalaba Doctor! Today’s Mandalay schedule is synced and ready.',
    lineMy: 'မင်္ဂလာပါဆရာ။ ယနေ့ မန္တလေးဆေးခန်းအချိန်ဇယား အားလုံးအသင့်ဖြစ်ပါပြီ။',
  },
  {
    speaker: 'doctor',
    labelEn: 'Dr. Kyaw Zin Htet',
    labelMy: 'ဒေါက်တာကျော်ဇင်ထက်',
    lineEn: 'Wonderful. Suite 201 and our video rooms are all set for patients.',
    lineMy: 'ကောင်းပါပြီ။ အခန်း ၂၀၁ နှင့် Video ဆွေးနွေးခန်းများ အဆင်သင့်ဖြစ်နေပါပြီ။',
  },
  {
    speaker: 'staff',
    labelEn: 'Reception Desk · Ma Aye',
    labelMy: 'ဧည့်ကြိုဌာန · မအေး',
    lineEn: 'Atomic slot locks and patient privacy shields are active everywhere!',
    lineMy: 'ရက်ချိန်းထပ်ခြင်းမရှိစေရန်နှင့် လူနာလုံခြုံရေးစနစ်များ စတင်လည်ပတ်နေပါပြီ။',
  },
  {
    speaker: 'doctor',
    labelEn: 'Dr. Kyaw Zin Htet',
    labelMy: 'ဒေါက်တာကျော်ဇင်ထက်',
    lineEn: 'Calm care with zero waiting lines. Ready whenever you are!',
    lineMy: 'စောင့်ဆိုင်းရန်မလိုဘဲ အကောင်းဆုံးကုသမှုပေးရန် အသင့်ဖြစ်ပါပြီ။',
  },
];

const SUNLIT_MOTES = [
  { left: '43%', top: '28%', delay: 0, dur: 4.2, size: 'h-1.5 w-1.5' },
  { left: '51%', top: '22%', delay: 1.1, dur: 4.8, size: 'h-2 w-2' },
  { left: '57%', top: '34%', delay: 0.6, dur: 3.9, size: 'h-1.5 w-1.5' },
  { left: '47%', top: '44%', delay: 1.8, dur: 5.1, size: 'h-1 w-1' },
];

export const IntroScene: React.FC<IntroSceneProps> = ({ open, apiReady, onEnter }) => {
  const { lang, toggleLang, t } = useAppSettings();
  const shouldReduceMotion = useReducedMotion();
  const [turnIdx, setTurnIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      setTurnIdx((prev) => (prev + 1) % DIALOGUE_LOOP.length);
    }, 3400);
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

  const currentTurn = DIALOGUE_LOOP[turnIdx];
  const doctorTalking = currentTurn.speaker === 'doctor';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Royal Care Clinic welcome intro"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', scale: shouldReduceMotion ? 1 : 1.02 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto overflow-x-hidden bg-[#0E1E19] text-white"
        >
          {/* GTA-6-Inspired Golden Hour Mandalay Sky Backdrop */}
          <motion.div
            aria-hidden="true"
            animate={
              shouldReduceMotion ? undefined : { scale: [1, 1.04, 1], x: [0, -12, 0] }
            }
            transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 78% 22%, rgba(244, 184, 134, 0.45) 0%, rgba(217, 93, 57, 0.25) 28%, rgba(15, 118, 110, 0.32) 58%, #0E1E19 92%)',
            }}
          />

          {/* Stylized Mandalay Horizon Silhouette */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 420"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-64 w-full opacity-35"
          >
            <path
              d="M0 320 Q240 240 480 300 T980 270 T1440 310 L1440 420 L0 420 Z"
              fill="#0A1512"
            />
            <path
              d="M110 295 C140 230, 185 205, 225 185 M145 260 C190 225, 235 220, 270 235 M130 275 C90 230, 60 225, 32 242"
              stroke="#08120F"
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M1260 305 C1240 235, 1200 210, 1165 190 M1245 270 C1285 230, 1320 228, 1358 242"
              stroke="#08120F"
              strokeWidth="10"
              strokeLinecap="round"
              fill="none"
            />
          </svg>

          {/* Top Bar */}
          <div className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 pt-5 sm:px-8 sm:pt-7">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="font-mono text-xs font-medium tracking-wider text-white/90">
                MANDALAY · ROYAL CARE CLINIC
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLang}
                aria-label="Switch language between English and Myanmar"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/20"
              >
                <span>{lang === 'en' ? 'EN · MY' : 'မြန်မာ · EN'}</span>
              </button>

              <button
                type="button"
                onClick={onEnter}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-semibold text-white/90 backdrop-blur-md transition-colors hover:bg-white/20"
              >
                <span>{t('introSkip')}</span>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Main Stage */}
          <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-8 px-5 py-6 sm:px-8 lg:grid-cols-12">
            {/* Left Editorial Title Column */}
            <div className="space-y-6 lg:col-span-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/10 px-3.5 py-1 text-xs font-semibold text-amber-200">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Royal Care · Mandalay</span>
              </div>

              <div>
                <h1 className="font-display text-5xl font-extrabold tracking-tight text-white sm:text-6xl">
                  ROYAL{' '}
                  <span className="bg-gradient-to-r from-amber-200 via-teal-200 to-emerald-300 bg-clip-text text-transparent">
                    CARE
                  </span>
                </h1>
                <p className="mt-2 font-display text-lg font-medium text-white/85 sm:text-xl">
                  {t('introTitleSubtitle')}
                </p>
              </div>

              <p className="max-w-md text-sm leading-relaxed text-white/75">{t('introTagline')}</p>

              {/* Clean Clinical Readiness Bar */}
              <div className="max-w-sm space-y-2.5">
                <div className="flex items-center justify-between text-xs font-medium text-white/85">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-300" />
                    {apiReady ? t('introReady') : t('introConnecting')}
                  </span>
                  <span className="font-mono text-[11px] text-amber-200">MMT LIVE</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/15">
                  <motion.div
                    initial={{ x: '-65%' }}
                    animate={shouldReduceMotion ? { x: '0%' } : { x: ['-65%', '100%'] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                    className="h-full w-2/3 rounded-full bg-gradient-to-r from-teal-400 via-emerald-300 to-amber-300"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onEnter}
                  className="group inline-flex min-h-[50px] items-center gap-3 rounded-full bg-white px-7 py-3 text-sm font-bold text-clinic-obsidian shadow-atelier-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  <span>{t('introEnter')}</span>
                  <ArrowRight className="h-4 w-4 text-clinic-teal transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>

            {/* Right Animated Cartoon Stage (Pixar/Storybook Art + Layered Motion + Alternating Bubbles) */}
            <div className="lg:col-span-7">
              <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-gradient-to-b from-white/12 to-white/5 p-4 shadow-atelier-lg backdrop-blur-xl sm:p-6">
                {/* Directional Dialogue Strip (Alternates cleanly left=Doctor, right=Reception Staff) */}
                <div className="mb-3 flex min-h-[96px] items-end">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${lang}-${turnIdx}`}
                      initial={
                        shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.97 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={
                        shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.97 }
                      }
                      transition={SPRING_CALM}
                      className={`flex w-full ${doctorTalking ? 'justify-start' : 'justify-end'}`}
                    >
                      <div
                        className={`relative max-w-[92%] rounded-2xl border px-4 py-3 shadow-atelier sm:max-w-[78%] ${
                          doctorTalking
                            ? 'rounded-bl-sm border-emerald-200/50 bg-white text-clinic-ink'
                            : 'rounded-br-sm border-amber-200/50 bg-[#FFF8EE] text-clinic-ink'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-clinic-teal">
                            <MessageCircle className="h-3.5 w-3.5" />
                            {lang === 'my' ? currentTurn.labelMy : currentTurn.labelEn}
                          </span>

                          {/* Animated talking voice bars */}
                          <span className="flex h-3 items-center gap-0.5" aria-hidden="true">
                            {[0, 1, 2, 3].map((bar) => (
                              <motion.span
                                key={bar}
                                animate={
                                  shouldReduceMotion
                                    ? undefined
                                    : { scaleY: [0.35, 1, 0.45, 0.9, 0.35] }
                                }
                                transition={{
                                  duration: 0.9,
                                  repeat: Infinity,
                                  delay: bar * 0.14,
                                  ease: 'easeInOut',
                                }}
                                className="h-3 w-0.5 origin-bottom rounded-full bg-clinic-teal"
                              />
                            ))}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-medium leading-snug text-clinic-ink">
                          {lang === 'my' ? currentTurn.lineMy : currentTurn.lineEn}
                        </p>

                        {/* Directional pointer triangle toward active character */}
                        <span
                          aria-hidden="true"
                          className={`absolute -bottom-2 h-3 w-3 rotate-45 border-b border-r ${
                            doctorTalking
                              ? 'left-7 border-emerald-200/50 bg-white'
                              : 'right-7 border-amber-200/50 bg-[#FFF8EE]'
                          }`}
                        />
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Animated Widescreen Cartoon Scene */}
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-white/15 bg-[#0A1713] shadow-inner">
                  {/* Subtle breathing camera motion */}
                  <motion.img
                    src="/intro/clinic-welcome.jpg"
                    alt="Illustrated Royal Care Clinic doctor and receptionist talking warmly at golden hour"
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : {
                            scale: [1, 1.035, 1],
                            x: doctorTalking ? '0.6%' : '-0.6%',
                          }
                    }
                    transition={{
                      scale: { duration: 10, repeat: Infinity, ease: 'easeInOut' },
                      x: { duration: 0.9, ease: [0.22, 1, 0.36, 1] },
                    }}
                    className="h-full w-full object-cover object-center select-none"
                  />

                  {/* Moving Speaker Warm Spotlight Overlay */}
                  <motion.div
                    aria-hidden="true"
                    animate={
                      shouldReduceMotion
                        ? { opacity: 0.18 }
                        : {
                            left: doctorTalking ? '6%' : '52%',
                            opacity: [0.16, 0.28, 0.16],
                          }
                    }
                    transition={{
                      left: { duration: 0.75, ease: [0.22, 1, 0.36, 1] },
                      opacity: { duration: 2.8, repeat: Infinity, ease: 'easeInOut' },
                    }}
                    className="pointer-events-none absolute top-[12%] h-[78%] w-[42%] rounded-full blur-2xl"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(253, 224, 71, 0.48) 0%, rgba(45, 212, 191, 0.15) 55%, transparent 78%)',
                    }}
                  />

                  {/* GTA-6 Sunset Rim Shimmer across central arch window */}
                  <motion.div
                    aria-hidden="true"
                    animate={
                      shouldReduceMotion ? undefined : { opacity: [0.12, 0.26, 0.12] }
                    }
                    transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="pointer-events-none absolute inset-y-0 left-[32%] w-[36%] bg-gradient-to-b from-amber-200/25 via-rose-200/10 to-transparent mix-blend-screen"
                  />

                  {/* Animated Rising Coffee Cup Steam right above Receptionist's Mug (~59.5% X) */}
                  {!shouldReduceMotion && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-[34%] left-[59.5%] h-10 w-6 -translate-x-1/2"
                    >
                      {[0, 1].map((wisp) => (
                        <motion.div
                          key={wisp}
                          animate={{
                            y: [6, -16],
                            opacity: [0, 0.7, 0],
                            x: wisp === 0 ? [-2, 2, -1] : [2, -2, 1],
                          }}
                          transition={{
                            duration: 2.6,
                            repeat: Infinity,
                            delay: wisp * 1.2,
                            ease: 'easeOut',
                          }}
                          className="absolute bottom-0 left-1/2 h-4 w-1 -translate-x-1/2 rounded-full bg-white/80 blur-[1.5px]"
                        />
                      ))}
                    </div>
                  )}

                  {/* Floating Golden Sunlight Bokeh Particles */}
                  {!shouldReduceMotion &&
                    SUNLIT_MOTES.map((mote, i) => (
                      <motion.span
                        key={i}
                        aria-hidden="true"
                        style={{ left: mote.left, top: mote.top }}
                        animate={{
                          y: [0, -14, 0],
                          opacity: [0.25, 0.85, 0.25],
                          scale: [0.85, 1.2, 0.85],
                        }}
                        transition={{
                          duration: mote.dur,
                          repeat: Infinity,
                          delay: mote.delay,
                          ease: 'easeInOut',
                        }}
                        className={`pointer-events-none absolute ${mote.size} rounded-full bg-amber-100 shadow-[0_0_8px_rgba(253,224,71,0.8)]`}
                      />
                    ))}

                  {/* Subtle Obsidian Vignette for seamless blending */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      boxShadow: 'inset 0 0 42px rgba(10, 23, 19, 0.65)',
                    }}
                  />
                </div>

                {/* Loop Progress Selector Dots */}
                <div className="mt-3.5 flex items-center justify-center gap-2">
                  {DIALOGUE_LOOP.map((item, idx) => (
                    <button
                      key={item.lineEn}
                      type="button"
                      onClick={() => setTurnIdx(idx)}
                      aria-label={`Dialogue beat ${idx + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        turnIdx === idx ? 'w-7 bg-white' : 'w-2 bg-white/30 hover:bg-white/55'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 pb-5 text-xs text-white/60 sm:px-8 sm:pb-7">
            <span>{t('introHours')}</span>
            <span className="hidden sm:inline">{t('introHint')}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
