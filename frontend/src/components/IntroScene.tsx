import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ShieldCheck, Sparkles, X } from 'lucide-react';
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
    labelEn: 'Reception Desk',
    labelMy: 'ဧည့်ကြိုဌာန',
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
    labelEn: 'Reception Desk',
    labelMy: 'ဧည့်ကြိုဌာန',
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

export const IntroScene: React.FC<IntroSceneProps> = ({
  open,
  apiReady,
  onEnter,
}) => {
  const { lang, toggleLang, t } = useAppSettings();
  const shouldReduceMotion = useReducedMotion();
  const [turnIdx, setTurnIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      setTurnIdx((prev) => (prev + 1) % DIALOGUE_LOOP.length);
    }, 3200);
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
  const staffTalking = currentTurn.speaker === 'staff';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Royal Care Clinic welcome intro"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: shouldReduceMotion ? 1 : 1.02 }}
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

          {/* Stylized Mandalay Horizon */}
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

              {/* Clean Clinical Readiness Bar (Zero DB Jargon) */}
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

            {/* Cute Animated Doctor & Staff Chatting Scene */}
            <div className="lg:col-span-7">
              <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-gradient-to-b from-white/12 to-white/5 p-5 shadow-atelier-lg backdrop-blur-xl sm:p-7">
                <div className="min-h-[84px]">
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
                      className={`mx-auto max-w-md rounded-2xl border px-4 py-3 shadow-atelier ${
                        doctorTalking
                          ? 'border-emerald-200/40 bg-white text-clinic-ink'
                          : 'border-amber-200/40 bg-[#FFF7ED] text-clinic-ink'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-clinic-teal">
                          {lang === 'my' ? currentTurn.labelMy : currentTurn.labelEn}
                        </span>
                        <span className="flex items-center gap-1">
                          {[0, 1, 2].map((dot) => (
                            <motion.span
                              key={dot}
                              animate={
                                shouldReduceMotion
                                  ? undefined
                                  : { opacity: [0.3, 1, 0.3], y: [0, -2, 0] }
                              }
                              transition={{
                                duration: 0.9,
                                repeat: Infinity,
                                delay: dot * 0.16,
                              }}
                              className="h-1.5 w-1.5 rounded-full bg-clinic-teal"
                            />
                          ))}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium leading-snug text-clinic-ink">
                        {lang === 'my' ? currentTurn.lineMy : currentTurn.lineEn}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="mt-3">
                  <svg
                    viewBox="0 0 640 310"
                    className="h-auto w-full"
                    role="img"
                    aria-label="Animated doctor and clinic staff talking warmly at Royal Care Clinic"
                  >
                    <defs>
                      <linearGradient id="clinicWindowSky" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.9" />
                        <stop offset="48%" stopColor="#FCA5A5" stopOpacity="0.72" />
                        <stop offset="100%" stopColor="#5EEAD4" stopOpacity="0.65" />
                      </linearGradient>
                    </defs>

                    <path
                      d="M170 250 L170 110 A150 110 0 0 1 470 110 L470 250 Z"
                      fill="url(#clinicWindowSky)"
                      stroke="rgba(255,255,255,0.45)"
                      strokeWidth="3"
                    />
                    <motion.g
                      style={{ transformOrigin: '205px 250px' }}
                      animate={shouldReduceMotion ? undefined : { rotate: [-2, 2, -2] }}
                      transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <path
                        d="M205 248 Q195 210 180 185"
                        stroke="#0B5D57"
                        strokeWidth="5"
                        strokeLinecap="round"
                        fill="none"
                      />
                      <path
                        d="M205 248 Q218 205 232 182"
                        stroke="#0F766E"
                        strokeWidth="5"
                        strokeLinecap="round"
                        fill="none"
                      />
                      <ellipse
                        cx="180"
                        cy="182"
                        rx="14"
                        ry="8"
                        fill="#10B981"
                        transform="rotate(-25 180 182)"
                      />
                      <ellipse
                        cx="232"
                        cy="178"
                        rx="14"
                        ry="8"
                        fill="#34D399"
                        transform="rotate(22 232 178)"
                      />
                    </motion.g>

                    <rect x="44" y="246" width="552" height="44" rx="18" fill="#F7F8F6" />
                    <rect x="44" y="246" width="552" height="10" rx="5" fill="#E6F4F1" />

                    <rect x="304" y="226" width="32" height="20" rx="6" fill="#0F766E" />
                    <path
                      d="M336 230 Q344 230 344 236 Q344 242 336 242"
                      stroke="#0F766E"
                      strokeWidth="3"
                      fill="none"
                    />
                    <motion.path
                      d="M314 220 Q310 210 316 202 M324 220 Q328 210 322 200"
                      stroke="#FFFFFF"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      fill="none"
                      animate={
                        shouldReduceMotion
                          ? undefined
                          : { opacity: [0.25, 0.85, 0.25], y: [0, -5, 0] }
                      }
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                    />

                    {/* Doctor */}
                    <motion.g
                      animate={
                        shouldReduceMotion
                          ? undefined
                          : doctorTalking
                            ? { y: [0, -5, 0], rotate: [0, 1.2, 0] }
                            : { y: [0, -2, 0] }
                      }
                      transition={{
                        duration: doctorTalking ? 1.4 : 2.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      style={{ transformOrigin: '205px 245px' }}
                    >
                      <path d="M148 246 C148 190 262 190 262 246 Z" fill="#FFFFFF" />
                      <path d="M188 196 L205 246 L222 196 Z" fill="#0F766E" />
                      <path
                        d="M178 195 Q172 228 205 234 Q238 228 232 195"
                        stroke="#111C18"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        fill="none"
                      />
                      <circle
                        cx="205"
                        cy="235"
                        r="7"
                        fill="#52635C"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <circle cx="205" cy="148" r="38" fill="#F3C6A5" />
                      <path
                        d="M167 142 C169 108 241 108 243 142 C233 124 180 124 167 142 Z"
                        fill="#1E293B"
                      />
                      <ellipse cx="182" cy="157" rx="6" ry="3.5" fill="#F4978E" opacity="0.55" />
                      <ellipse cx="228" cy="157" rx="6" ry="3.5" fill="#F4978E" opacity="0.55" />
                      <motion.g
                        style={{ transformOrigin: '205px 146px' }}
                        animate={shouldReduceMotion ? undefined : { scaleY: [1, 1, 0.1, 1, 1] }}
                        transition={{ duration: 4, repeat: Infinity, times: [0, 0.88, 0.92, 0.96, 1] }}
                      >
                        <circle cx="190" cy="146" r="4" fill="#111C18" />
                        <circle cx="220" cy="146" r="4" fill="#111C18" />
                      </motion.g>
                      <motion.path
                        d={doctorTalking ? 'M195 162 Q205 173 215 162 Z' : 'M195 163 Q205 171 215 163'}
                        fill={doctorTalking ? '#D95D39' : 'none'}
                        stroke="#111C18"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        animate={
                          doctorTalking && !shouldReduceMotion
                            ? { scaleY: [0.85, 1.25, 0.85] }
                            : undefined
                        }
                        transition={{ duration: 0.45, repeat: Infinity }}
                        style={{ transformOrigin: '205px 164px' }}
                      />
                      <motion.g
                        style={{ transformOrigin: '252px 225px' }}
                        animate={
                          doctorTalking && !shouldReduceMotion
                            ? { rotate: [-8, 8, -8] }
                            : { rotate: [0, 2, 0] }
                        }
                        transition={{ duration: 1.2, repeat: Infinity }}
                      >
                        <rect x="242" y="198" width="26" height="34" rx="5" fill="#0B5D57" />
                        <rect x="246" y="203" width="18" height="22" rx="2" fill="#E6F4F1" />
                        <circle cx="250" cy="226" r="8" fill="#F3C6A5" />
                      </motion.g>
                    </motion.g>

                    {/* Reception Staff */}
                    <motion.g
                      animate={
                        shouldReduceMotion
                          ? undefined
                          : staffTalking
                            ? { y: [0, -5, 0], rotate: [0, -1.2, 0] }
                            : { y: [0, -2, 0] }
                      }
                      transition={{
                        duration: staffTalking ? 1.4 : 2.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                        delay: 0.3,
                      }}
                      style={{ transformOrigin: '435px 245px' }}
                    >
                      <path d="M380 246 C380 192 490 192 490 246 Z" fill="#0F766E" />
                      <path d="M418 196 L435 246 L452 196 Z" fill="#E6F4F1" />
                      <rect x="448" y="216" width="18" height="12" rx="3" fill="#FFFFFF" />
                      <circle cx="435" cy="148" r="37" fill="#F5CBA7" />
                      <circle cx="468" cy="126" r="14" fill="#1E293B" />
                      <path
                        d="M398 142 C400 108 470 108 472 142 C455 122 414 124 398 142 Z"
                        fill="#1E293B"
                      />
                      <ellipse cx="412" cy="157" rx="6" ry="3.5" fill="#F4978E" opacity="0.55" />
                      <ellipse cx="458" cy="157" rx="6" ry="3.5" fill="#F4978E" opacity="0.55" />
                      <motion.g
                        style={{ transformOrigin: '435px 146px' }}
                        animate={shouldReduceMotion ? undefined : { scaleY: [1, 1, 0.1, 1, 1] }}
                        transition={{ duration: 3.6, repeat: Infinity, times: [0, 0.86, 0.91, 0.96, 1] }}
                      >
                        <circle cx="420" cy="146" r="4" fill="#111C18" />
                        <circle cx="450" cy="146" r="4" fill="#111C18" />
                      </motion.g>
                      <motion.path
                        d={staffTalking ? 'M425 162 Q435 173 445 162 Z' : 'M425 163 Q435 171 445 163'}
                        fill={staffTalking ? '#D95D39' : 'none'}
                        stroke="#111C18"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        animate={
                          staffTalking && !shouldReduceMotion
                            ? { scaleY: [0.85, 1.25, 0.85] }
                            : undefined
                        }
                        transition={{ duration: 0.45, repeat: Infinity }}
                        style={{ transformOrigin: '435px 164px' }}
                      />
                      <motion.g
                        style={{ transformOrigin: '386px 225px' }}
                        animate={
                          staffTalking && !shouldReduceMotion
                            ? { rotate: [8, -8, 8] }
                            : { rotate: [0, -2, 0] }
                        }
                        transition={{ duration: 1.2, repeat: Infinity }}
                      >
                        <rect x="370" y="200" width="28" height="34" rx="6" fill="#111C18" />
                        <rect x="374" y="204" width="20" height="24" rx="3" fill="#E6F4F1" />
                        <circle cx="388" cy="226" r="8" fill="#F5CBA7" />
                      </motion.g>
                    </motion.g>

                    <motion.g
                      animate={
                        shouldReduceMotion
                          ? undefined
                          : { y: [0, -14, 0], opacity: [0.45, 1, 0.45], scale: [0.9, 1.12, 0.9] }
                      }
                      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                      style={{ transformOrigin: '320px 140px' }}
                    >
                      <path
                        d="M320 152 C320 152 306 142 306 133 C306 128 310 124 315 124 C318 124 320 126 320 128 C320 126 322 124 325 124 C330 124 334 128 334 133 C334 142 320 152 320 152 Z"
                        fill="#FCA5A5"
                      />
                    </motion.g>
                  </svg>
                </div>

                <div className="mt-2 flex items-center justify-center gap-2">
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
