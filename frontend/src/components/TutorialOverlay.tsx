import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { SPRING_CALM } from './motion/Primitives';

interface TutorialOverlayProps {
  open: boolean;
  mode: 'patient' | 'staff';
  onClose: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ open, mode, onClose }) => {
  const { lang, t } = useAppSettings();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (open) {
      setStep(0);
    }
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const patientSteps =
    lang === 'my'
      ? [
          {
            icon: Search,
            title: '၁။ သင့်တော်သော အထူးကု နှင့် AM/PM အချိန် ရှာဖွေပါ',
            body: 'ရောဂါလက္ခဏာ သို့မဟုတ် အထူးကုဌာနဖြင့် ရှာဖွေပြီး နံနက်၊ နေ့လယ်၊ ညနေ အချိန်လွတ်များကို ရွေးချယ်နိုင်ပါသည်။',
          },
          {
            icon: Lock,
            title: '၂။ ဝန်ထမ်းစာရင်းတွင် လူနာနံပါတ် PT-XXXX ဖြင့်သာ သိမ်းဆည်းသည်',
            body: 'သင်၏ အမည်အရင်းကို သင်၏ ဒစ်ဂျစ်တယ်ကတ်တွင်သာ ပြသမည်ဖြစ်ပြီး ဝန်ထမ်းများ ဘက်တွင် လူနာနံပါတ် PT-XXXX နှင့် ရက်ချိန်းအချက်အလက်ကိုသာ ကြည့်နိုင်ပါသည်။',
          },
          {
            icon: CalendarCheck2,
            title: '၃။ ဒစ်ဂျစ်တယ်ကတ် နှင့် အွန်လိုင်း ပြင်ဆင်မှု',
            body: 'ရက်ချိန်းယူပြီးသည်နှင့် ကူးယူခြင်းမှ ကာကွယ်ထားသော ဒစ်ဂျစ်တယ်ကတ် ရရှိမည်ဖြစ်ပြီး ၂ နာရီ ကြို၍ အွန်လိုင်းမှ ပြောင်းလဲ/ပယ်ဖျက်နိုင်ပါသည်။',
          },
        ]
      : [
          {
            icon: Search,
            title: '1. Choose the Right Specialist for Your Symptoms',
            body: 'Filter by department, search symptoms, and select any open Morning, Afternoon, or Evening AM/PM slot across the 7-day schedule.',
          },
          {
            icon: Lock,
            title: '2. Privacy First: Saved to Staff UI Only as Patient No.',
            body: 'Your real full name stays visible strictly to you. Staff and doctor desks record and display only your Patient Number (PT-XXXX) and visit slot.',
          },
          {
            icon: CalendarCheck2,
            title: '3. Manage, Reschedule, or Cancel Online Anytime',
            body: 'Open My Bookings to inspect your Digital Clinic Pass, switch to a new slot, or cancel online up to 2 hours prior.',
          },
        ];

  const staffSteps =
    lang === 'my'
      ? [
          {
            icon: Stethoscope,
            title: '၁။ ဆရာဝန် နှင့် ဝန်ထမ်း ဝင်ရောက်ကြည့်ရှုခွင့် (RBAC)',
            body: 'ဆရာဝန်များသည် မိမိ၏ လူနာနံပါတ်စာရင်း (PT-XXXX) ကိုသာ မြင်နိုင်ပြီး ဧည့်ကြိုဝန်ထမ်းသည် ဆရာဝန်အားလုံး၏ အချိန်ဇယားကို စီမံနိုင်သည်။',
          },
          {
            icon: CheckCircle2,
            title: '၂။ Check In, Complete & Walk-In လုပ်ငန်းစဉ်',
            body: 'PT-XXXX သို့မဟုတ် RCC ကုဒ်ဖြင့် ရှာပြီး Check In နှင့် Complete & Note များကို မှတ်တမ်းတင်နိုင်ပါသည်။ လူနာအမည်အရင်းကို မမြင်ရပါ။',
          },
          {
            icon: Trash2,
            title: '၃။ လူနာ ဝင်ရောက်ခွင့် ဖျက်သိမ်းခြင်း နှင့် လုံခြုံရေး',
            body: 'ဧည့်ကြိုဝန်ထမ်းသည် Patient Access စာရင်းမှတစ်ဆင့် လူနာဝင်ရောက်ခွင့်ကို ဖျက်သိမ်းနိုင်ပြီး ဖန်သားပြင်ရိုက်ကူးခြင်း နှင့် ကူးယူခြင်းမှ ကာကွယ်ထားပါသည်။',
          },
        ]
      : [
          {
            icon: Stethoscope,
            title: '1. What Doctors vs. Reception Staff Can Access',
            body: 'Doctors access ONLY their own specialist queue & clinical notes. Reception Staff oversee all 8 queues, walk-ins, and slot holds. Neither role can see patients’ private real names.',
          },
          {
            icon: CheckCircle2,
            title: '2. Daily Check-In, Clinical Notes & Walk-In Queue',
            body: 'Search strictly by Patient No. (PT-XXXX) or RCC-XXXX booking code. Click Check In Patient on arrival and Complete & Note after consultation.',
          },
          {
            icon: ShieldAlert,
            title: '3. Deleting Patient Access & Copy / Capture Shield',
            body: 'Reception Staff can open the Patient Access panel to revoke portal access or remove bookings by Patient No. Copy, cloning, and unfocused captures are automatically blocked.',
          },
        ];

  const steps = mode === 'staff' ? staffSteps : patientSteps;
  const active = steps[step];
  const Icon = active.icon;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="tutorial-overlay-wrapper"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutorial-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={onClose}
            className="fixed inset-0 bg-clinic-obsidian/55 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={SPRING_CALM}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-[2rem] border border-hairline bg-white p-7 shadow-atelier-lg dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-clinic-teal/20 dark:text-teal-200">
                <BookOpen className="h-3.5 w-3.5" />
                <span>{mode === 'staff' ? t('tutStaffTag') : t('tutPatientTag')}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('tutSkip')}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-hairline text-clinic-slate hover:text-clinic-ink dark:border-white/15 dark:text-white/70 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Clear Role Summary */}
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-hairline bg-clinic-canvas px-4 py-3 text-xs leading-relaxed text-clinic-slate dark:border-white/10 dark:bg-[#0B1411] dark:text-white/80">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-clinic-teal dark:text-emerald-400" />
              <p>{mode === 'staff' ? t('tutStaffRoleSummary') : t('tutPatientRoleSummary')}</p>
            </div>

            {/* Animated Step Card */}
            <div className="mt-5 min-h-[160px]">
              <motion.div
                key={`${mode}-${step}`}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-clinic-teal/20 bg-clinic-sage/35 p-5 dark:border-teal-400/20 dark:bg-teal-950/35"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-clinic-teal text-white shadow-sm">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h2
                    id="tutorial-title"
                    className="font-display text-lg font-bold text-clinic-ink dark:text-white"
                  >
                    {active.title}
                  </h2>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-clinic-slate dark:text-white/85">
                  {active.body}
                </p>
              </motion.div>
            </div>

            {/* Progress Dots + Navigation */}
            <div className="mt-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5">
                {steps.map((s, idx) => (
                  <button
                    key={s.title}
                    type="button"
                    onClick={() => setStep(idx)}
                    aria-label={`Step ${idx + 1}`}
                    className={`h-2 rounded-full transition-all ${
                      step === idx
                        ? 'w-6 bg-clinic-teal'
                        : 'w-2 bg-clinic-ink/20 dark:bg-white/25'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                {step > 0 && (
                  <button
                    key="tutorial-back-btn"
                    type="button"
                    onClick={() => setStep((s) => Math.max(0, s - 1))}
                    className="min-h-[42px] rounded-full border border-hairline px-4 text-xs font-semibold text-clinic-slate hover:text-clinic-ink dark:border-white/15 dark:text-white/75 dark:hover:text-white"
                  >
                    {t('tutBack')}
                  </button>
                )}

                {step < steps.length - 1 ? (
                  <button
                    key="tutorial-next-btn"
                    type="button"
                    onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}
                    className="min-h-[42px] rounded-full bg-clinic-teal px-5 text-xs font-semibold text-white hover:bg-clinic-teal-hover"
                  >
                    {t('tutNext')}
                  </button>
                ) : (
                  <button
                    key="tutorial-done-btn"
                    type="button"
                    onClick={onClose}
                    className="min-h-[42px] rounded-full bg-clinic-teal px-5 text-xs font-semibold text-white hover:bg-clinic-teal-hover"
                  >
                    {t('tutDone')}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
