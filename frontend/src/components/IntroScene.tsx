import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Languages,
  Lock,
  Moon,
  Search,
  ShieldCheck,
  Stethoscope,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { SPRING_CALM } from './motion/Primitives';

interface IntroSceneProps {
  open: boolean;
  apiReady: boolean;
  onEnter: () => void;
  onOpenAuth?: () => void;
}

interface GuideSlide {
  id: string;
  roleLabelEn: string;
  roleLabelMy: string;
  titleEn: string;
  titleMy: string;
  descEn: string;
  descMy: string;
}

const GUIDE_SLIDES: GuideSlide[] = [
  {
    id: 'discover',
    roleLabelEn: 'Step 1 · Patient Guide',
    roleLabelMy: 'အဆင့် ၁ · လူနာ လမ်းညွှန်',
    titleEn: 'Pick an appropriate specialist & AM/PM slot',
    titleMy: 'သင့်တော်သော အထူးကုဆရာဝန် နှင့် AM/PM အချိန် ရွေးချယ်ပါ',
    descEn:
      'Filter by department or symptom, check fees, and select Morning, Afternoon, or Evening clinic slots.',
    descMy:
      'ဌာန သို့မဟုတ် ရောဂါလက္ခဏာဖြင့် ရှာဖွေပြီး နံနက်/နေ့လယ်/ညနေ အချိန်များမှ ရွေးချယ်ပါ။',
  },
  {
    id: 'privacy',
    roleLabelEn: 'Step 2 · Privacy First',
    roleLabelMy: 'အဆင့် ၂ · ကိုယ်ရေးလုံခြုံမှု',
    titleEn: 'Saved to clinic staff strictly as Patient No. PT-XXXX',
    titleMy: 'ဝန်ထမ်းစာရင်းတွင် လူနာနံပါတ် PT-XXXX ဖြင့်သာ သိမ်းဆည်းသည်',
    descEn:
      'Only you see your full name on your booking pass. Staff desks display only your protected Patient Number.',
    descMy:
      'သင့်အမည်အရင်းကို သင်၏ကတ်တွင်သာ မြင်ရမည်ဖြစ်ပြီး ဝန်ထမ်းဘက်တွင် PT-XXXX နံပါတ်ဖြင့်သာ ပြသပါသည်။',
  },
  {
    id: 'pass',
    roleLabelEn: 'Step 3 · Digital Pass & Control',
    roleLabelMy: 'အဆင့် ၃ · ဒစ်ဂျစ်တယ်ကတ် နှင့် ပြင်ဆင်မှု',
    titleEn: 'Reschedule or cancel anytime up to 2h prior',
    titleMy: 'ရက်ချိန်းမတိုင်မီ ၂ နာရီအထိ အချိန်ပြောင်း သို့မဟုတ် ပယ်ဖျက်နိုင်',
    descEn:
      'Every confirmed booking gets a copy-protected Digital Pass and atomic lock so slots never double-book.',
    descMy:
      'အတည်ပြုပြီးတိုင်း လုံခြုံသော ဒစ်ဂျစ်တယ်ကတ် ရရှိပြီး ရက်ချိန်းထပ်ခြင်း လုံးဝမရှိပါ။',
  },
  {
    id: 'staff-roles',
    roleLabelEn: 'Step 4 · Doctor & Staff Manual',
    roleLabelMy: 'အဆင့် ၄ · ဆရာဝန် နှင့် ဝန်ထမ်း စနစ်',
    titleEn: 'Strict role separation & patient access removal',
    titleMy: 'ဆရာဝန် နှင့် ဧည့်ကြိုဝန်ထမ်း တာဝန်ခွဲခြားထားမှု',
    descEn:
      'Doctors see only their own queue by PT-XXXX. Reception staff manage check-ins, walk-ins, and can revoke patient access.',
    descMy:
      'ဆရာဝန်များသည် မိမိလူနာနံပါတ်စာရင်းကိုသာ ကြည့်နိုင်ပြီး ဧည့်ကြိုကသာ လူနာဝင်ခွင့် ဖျက်သိမ်းနိုင်သည်။',
  },
];

export const IntroScene: React.FC<IntroSceneProps> = ({
  open,
  apiReady,
  onEnter,
  onOpenAuth,
}) => {
  const { theme, toggleTheme, lang, toggleLang, t } = useAppSettings();
  const shouldReduceMotion = useReducedMotion();
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % GUIDE_SLIDES.length);
    }, 4200);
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

  const current = GUIDE_SLIDES[slideIdx];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Royal Care Clinic walkthrough guide"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', scale: shouldReduceMotion ? 1 : 1.015 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto overflow-x-hidden bg-clinic-canvas text-clinic-ink transition-colors duration-300 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
        >
          {/* Minimal Clean Top Controls (Zero corner badge, zero + symbol) */}
          <div className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 pt-5 sm:px-8 sm:pt-7">
            <span className="font-display text-lg font-bold tracking-tight text-clinic-ink dark:text-white">
              {t('clinicName')}{' '}
              <span className="text-clinic-teal dark:text-emerald-400">{t('clinicSuffix')}</span>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-hairline bg-white px-3 text-xs font-semibold text-clinic-ink shadow-sm transition-colors hover:border-clinic-teal/40 dark:border-white/15 dark:bg-[#12211C] dark:text-amber-300"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Dark</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={toggleLang}
                aria-label="Switch language between English and Myanmar"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-hairline bg-white px-3 text-xs font-semibold text-clinic-ink shadow-sm transition-colors hover:border-clinic-teal/40 dark:border-white/15 dark:bg-[#12211C] dark:text-white"
              >
                <Languages className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                <span>{lang === 'en' ? 'EN · MY' : 'မြန်မာ · EN'}</span>
              </button>

              <button
                type="button"
                onClick={onEnter}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-hairline bg-white px-4 text-xs font-semibold text-clinic-slate shadow-sm transition-colors hover:text-clinic-ink dark:border-white/15 dark:bg-[#12211C] dark:text-white/80 dark:hover:text-white"
              >
                <span>{t('introSkip')}</span>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Center Welcome + Interactive Manual Showcase */}
          <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-8 px-5 py-6 sm:px-8 lg:grid-cols-12">
            {/* Left Intro Narrative */}
            <div className="space-y-6 lg:col-span-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-clinic-teal/25 bg-clinic-sage px-3.5 py-1.5 text-xs font-semibold text-clinic-sage-ink dark:border-emerald-400/25 dark:bg-emerald-950/60 dark:text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>
                  {lang === 'my'
                    ? 'လူနာအမည် လုံခြုံမှု · Patient ID ဖြင့်သာ မှတ်တမ်းတင်'
                    : 'Private by Design · Saved as Patient ID Only'}
                </span>
              </div>

              <div>
                <h1 className="editorial-display text-clinic-ink dark:text-white">
                  {t('introTitleSubtitle')}
                </h1>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-clinic-slate dark:text-[#9BB2A9] sm:text-base">
                  {t('introTagline')}
                </p>
              </div>

              {/* Clean System Status Strip */}
              <div className="max-w-sm rounded-2xl border border-hairline bg-white p-3.5 shadow-atelier dark:border-white/10 dark:bg-[#12211C]">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-2 text-clinic-ink dark:text-white">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {apiReady ? t('introReady') : t('introConnecting')}
                  </span>
                  <span className="font-mono text-[11px] text-clinic-teal dark:text-emerald-400">
                    8:00 AM – 8:00 PM
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onEnter}
                  className="group inline-flex min-h-[48px] items-center gap-3 rounded-full bg-clinic-teal px-7 py-3 text-sm font-semibold text-white shadow-atelier-lg transition-all hover:bg-clinic-teal-hover active:scale-[0.98]"
                >
                  <span>{t('introEnter')}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>

                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={() => {
                      onEnter();
                      onOpenAuth();
                    }}
                    className="inline-flex min-h-[48px] items-center rounded-full border border-hairline-strong bg-white px-5 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-teal/40 dark:border-white/15 dark:bg-[#12211C] dark:text-white"
                  >
                    {lang === 'my'
                      ? 'လူနာ / ဆရာဝန် / ဝန်ထမ်း ဝင်ရန်'
                      : 'Sign In (Patient · Doctor · Staff)'}
                  </button>
                )}
              </div>
            </div>

            {/* Right Interactive Tutorial Preview Screenshot Stage */}
            <div className="lg:col-span-7">
              <div className="rounded-[2rem] border border-hairline bg-white p-5 shadow-atelier-lg transition-colors dark:border-white/10 dark:bg-[#12211C] sm:p-7">
                {/* Step Selector Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4 dark:border-white/10">
                  <div>
                    <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                      {lang === 'my' ? current.roleLabelMy : current.roleLabelEn}
                    </span>
                    <h2 className="mt-1 font-display text-xl font-bold text-clinic-ink dark:text-white">
                      {lang === 'my' ? current.titleMy : current.titleEn}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {GUIDE_SLIDES.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSlideIdx(idx)}
                        className={`h-8 rounded-full px-3 text-xs font-semibold transition-all ${
                          slideIdx === idx
                            ? 'bg-clinic-ink text-white dark:bg-clinic-teal'
                            : 'bg-clinic-canvas text-clinic-slate hover:text-clinic-ink dark:bg-[#192D26] dark:text-[#9BB2A9]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Animated Interactive Visual Screenshot Card */}
                <div className="mt-5 min-h-[260px]">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${current.id}-${lang}`}
                      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -12 }}
                      transition={SPRING_CALM}
                      className="rounded-2xl border border-hairline bg-clinic-canvas p-5 dark:border-white/10 dark:bg-[#0B1411]"
                    >
                      {slideIdx === 0 && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-3 rounded-full border border-hairline bg-white px-4 py-2.5 text-xs text-clinic-slate dark:border-white/10 dark:bg-[#12211C] dark:text-[#9BB2A9]">
                            <Search className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
                            <span>
                              {lang === 'my'
                                ? 'နှလုံး၊ အရေပြား သို့မဟုတ် ရောဂါလက္ခဏာ ရှာဖွေပါ ...'
                                : 'Search department, specialist, or symptom...'}
                            </span>
                          </div>
                          <div className="rounded-2xl border border-hairline bg-white p-4 dark:border-white/10 dark:bg-[#12211C]">
                            <div className="flex items-center justify-between">
                              <div>
                                <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 text-[11px] font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                                  Cardiology
                                </span>
                                <p className="mt-1.5 text-sm font-bold text-clinic-ink dark:text-white">
                                  Specialist Consultation
                                </p>
                              </div>
                              <span className="font-mono text-xs font-semibold text-clinic-ink dark:text-white">
                                45,000 MMK
                              </span>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2 font-mono text-xs">
                              <span className="inline-flex items-center gap-1 rounded-xl border border-clinic-teal bg-clinic-sage px-3 py-1.5 font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                                <Sun className="h-3 w-3 text-amber-500" />
                                9:00 AM
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-xl border border-hairline bg-clinic-canvas px-3 py-1.5 text-clinic-ink dark:border-white/10 dark:bg-[#192D26] dark:text-white">
                                2:30 PM
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-xl border border-hairline bg-clinic-canvas px-3 py-1.5 text-clinic-ink dark:border-white/10 dark:bg-[#192D26] dark:text-white">
                                5:30 PM
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {slideIdx === 1 && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-2xl border border-hairline bg-white p-4 dark:border-white/10 dark:bg-[#12211C]">
                            <span className="text-[11px] font-semibold text-clinic-teal dark:text-emerald-400">
                              {lang === 'my' ? 'လူနာ မြင်ကွင်း (သင်တစ်ဦးတည်း)' : 'Your View (Private)'}
                            </span>
                            <p className="mt-2 text-sm font-bold text-clinic-ink dark:text-white">
                              {lang === 'my' ? 'သင့်အမည်အရင်း' : 'Your Real Full Name'}
                            </p>
                            <p className="mt-1 font-mono text-xs text-clinic-slate dark:text-[#9BB2A9]">
                              Patient ID: PT-1042
                            </p>
                          </div>
                          <div className="rounded-2xl border border-clinic-teal/30 bg-clinic-obsidian p-4 text-white">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                              <Lock className="h-3.5 w-3.5" />
                              {lang === 'my' ? 'ဝန်ထမ်းစာရင်း (အမည်ဖုံးကွယ်)' : 'Staff View (ID Only)'}
                            </span>
                            <p className="mt-2 font-mono text-sm font-bold text-white">
                              Patient #PT-1042
                            </p>
                            <p className="mt-1 text-xs text-white/75">
                              {lang === 'my'
                                ? 'အမည်အရင်း နှင့် ဖုန်းနံပါတ် လုံခြုံစွာ ဖုံးကွယ်ထားသည်'
                                : 'Real name hidden · Copy & capture shield active'}
                            </p>
                          </div>
                        </div>
                      )}

                      {slideIdx === 2 && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between rounded-2xl border border-hairline bg-white p-4 dark:border-white/10 dark:bg-[#12211C]">
                            <div>
                              <span className="font-mono text-xs font-bold text-clinic-teal dark:text-emerald-400">
                                RCC-8421 · PT-1042
                              </span>
                              <p className="mt-1 text-sm font-bold text-clinic-ink dark:text-white">
                                Today · 3:00 PM MMT
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                              <CalendarClock className="h-3.5 w-3.5" />
                              {lang === 'my' ? '၂ နာရီ ကြိုပြင်နိုင်' : '2h Free Reschedule'}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-clinic-slate dark:text-[#9BB2A9]">
                            {lang === 'my'
                              ? 'သင့်ရက်ချိန်းကို My Bookings မှတစ်ဆင့် အလွယ်တကူ ပြန်လည်ပြင်ဆင် သို့မဟုတ် ပယ်ဖျက်နိုင်ပါသည်။'
                              : 'Inspect your pass, pick a different open slot, or release your reservation online without calling reception.'}
                          </p>
                        </div>
                      )}

                      {slideIdx === 3 && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-2xl border border-hairline bg-white p-4 dark:border-white/10 dark:bg-[#12211C]">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-clinic-ink dark:text-white">
                              <Stethoscope className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
                              {lang === 'my' ? 'ဆရာဝန် ဝင်ခွင့်' : 'Doctor Access'}
                            </span>
                            <ul className="mt-2 space-y-1.5 text-xs text-clinic-slate dark:text-[#9BB2A9]">
                              <li className="flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                Own patient IDs (PT-XXXX) only
                              </li>
                              <li className="flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                Check-in &amp; clinical notes
                              </li>
                            </ul>
                          </div>
                          <div className="rounded-2xl border border-hairline bg-white p-4 dark:border-white/10 dark:bg-[#12211C]">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-clinic-ink dark:text-white">
                              <Users className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
                              {lang === 'my' ? 'ဧည့်ကြို ဝန်ထမ်း ဝင်ခွင့်' : 'Reception Access'}
                            </span>
                            <ul className="mt-2 space-y-1.5 text-xs text-clinic-slate dark:text-[#9BB2A9]">
                              <li className="flex items-center gap-1.5">
                                <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
                                Walk-ins &amp; slot holds (PT-XXXX)
                              </li>
                              <li className="flex items-center gap-1.5">
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                                Revoke / delete patient access
                              </li>
                            </ul>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                <p className="mt-4 text-xs leading-relaxed text-clinic-slate dark:text-[#9BB2A9]">
                  {lang === 'my' ? current.descMy : current.descEn}
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 pb-5 text-xs text-clinic-slate dark:text-white/55 sm:px-8 sm:pb-7">
            <span>{t('introHours')}</span>
            <span className="hidden sm:inline">{t('introHint')}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
