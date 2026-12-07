import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  Clock,
  Lock,
  Scale,
  UserCheck,
  X,
} from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { SPRING_CALM } from './motion/Primitives';

interface ClinicPolicyModalProps {
  open: boolean;
  onClose: () => void;
}

interface PolicyRule {
  icon: React.ComponentType<{ className?: string }>;
  title_en: string;
  body_en: string;
  title_my: string;
  body_my: string;
}

const POLICY_ITEMS: PolicyRule[] = [
  {
    icon: Clock,
    title_en: 'Dedicated 20-Minute Consultation Window',
    body_en:
      'Each booked appointment reserves a dedicated 20-minute visit in Myanmar Time (Asia/Yangon) so patients avoid crowded waiting rooms and doctors stay on schedule.',
    title_my: 'မိနစ် ၂၀ စမ်းသပ်ချိန် စနစ်',
    body_my:
      'ရက်ချိန်းတစ်ခုလျှင် မြန်မာစံတော်ချိန် (Asia/Yangon) ဖြင့် မိနစ် ၂၀ စမ်းသပ်ချိန် သီးသန့် သတ်မှတ်ပေးထားသောကြောင့် လူနာများ ကြာရှည်စွာ စောင့်ဆိုင်းရန် မလိုပါ။',
  },
  {
    icon: UserCheck,
    title_en: 'Arrival & Reception Check-In',
    body_en:
      'Please arrive 10 minutes before your scheduled appointment and present your booking pass code (RCC-XXXX) at reception so our front desk can check you in smoothly.',
    title_my: 'ဆေးခန်း ရောက်ရှိချိန် နှင့် မှတ်ပုံတင်ခြင်း',
    body_my:
      'သတ်မှတ်ချိန်ထက် ၁၀ မိနစ်ခန့် ကြိုတင်ရောက်ရှိပြီး ဧည့်ကြိုကောင်တာတွင် သင်၏ ရက်ချိန်းကုဒ် (RCC-XXXX) ကို ပြသပေးပါ။',
  },
  {
    icon: CalendarClock,
    title_en: 'Rescheduling & Cancellation Policy',
    body_en:
      'You may reschedule or cancel upcoming bookings online up to 2 hours before your appointment time. Within 2 hours of consultation, please contact clinic reception directly by phone.',
    title_my: 'ရက်ချိန်း ပြောင်းလဲခြင်း နှင့် ပယ်ဖျက်ခြင်း',
    body_my:
      'ရက်ချိန်းမတိုင်မီ ၂ နာရီအထိ အွန်လိုင်းမှတစ်ဆင့် အချိန်ပြောင်းခြင်း သို့မဟုတ် ပယ်ဖျက်နိုင်ပါသည်။ ၂ နာရီအတွင်း ဖြစ်ပါက ဆေးခန်း ဧည့်ကြိုဖုန်းသို့ တိုက်ရိုက် ဆက်သွယ်ပေးပါ။',
  },
  {
    icon: Lock,
    title_en: 'Strict Patient Privacy Protection (PT-XXXX)',
    body_en:
      'Your full real name is visible only to you on your confirmation pass. Clinic queues, doctor screens, and operational logs track visits strictly using your private Patient Number (PT-XXXX).',
    title_my: 'လူနာ အမည် နှင့် ကိုယ်ရေးလုံခြုံမှု ကာကွယ်ခြင်း',
    body_my:
      'သင်၏ အမည်အရင်းကို သင်တစ်ဦးတည်းသာ မြင်တွေ့ရမည် ဖြစ်ပြီး ဆရာဝန်နှင့် ဝန်ထမ်းစာရင်းများတွင် လူနာနံပါတ် (PT-XXXX) ဖြင့်သာ လုံခြုံစွာ မှတ်တမ်းတင်ပါသည်။',
  },
  {
    icon: Bell,
    title_en: 'Visual Calendar & Date Notifications',
    body_en:
      'Use the Calendar tab to inspect your visits across any month, and use the Notifications tab to switch reminder alerts ON or OFF for specific dates at any time.',
    title_my: 'ပြက္ခဒိန် နှင့် ရက်စွဲအလိုက် သတိပေးချက်',
    body_my:
      'ပြက္ခဒိန် စာမျက်နှာတွင် မိမိရက်ချိန်များကို ကြည့်ရှုနိုင်ပြီး အသိပေးချက် ကဏ္ဍတွင် နေ့စွဲအလိုက် သတိပေးချက်ကို ဖွင့်/ပိတ် စိတ်ကြိုက် ပြုလုပ်နိုင်ပါသည်။',
  },
  {
    icon: AlertTriangle,
    title_en: 'Medical Emergency Guidance',
    body_en:
      'Online booking is intended for planned outpatient specialist visits. If you experience chest pain, severe breathing difficulty, or sudden trauma, please seek emergency hospital care immediately.',
    title_my: 'အရေးပေါ် ကျန်းမာရေး အခြေအနေ လမ်းညွှန်',
    body_my:
      'အွန်လိုင်း ရက်ချိန်းစနစ်သည် ပုံမှန် အထူးကု ပြသမှုများအတွက် ဖြစ်ပါသည်။ အရေးပေါ် အသက်အန္တရာယ် ရှိနိုင်သော လက္ခဏာများ ခံစားရပါက နီးစပ်ရာ အရေးပေါ် ဆေးရုံသို့ ချက်ချင်း သွားရောက်ပါ။',
  },
];

export const ClinicPolicyModal: React.FC<ClinicPolicyModalProps> = ({ open, onClose }) => {
  const { lang, t } = useAppSettings();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="clinic-policy-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clinic-policy-title"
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
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={SPRING_CALM}
            className="atelier-scroll relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-hairline bg-white p-6 shadow-atelier-lg dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1] sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-hairline pb-5 dark:border-white/10">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/75 dark:text-emerald-300">
                  <Scale className="h-3.5 w-3.5" />
                  {t('policyBadge')}
                </span>
                <h2
                  id="clinic-policy-title"
                  className="mt-3 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-white"
                >
                  {t('policyTitle')}
                </h2>
                <p className="mt-1 text-sm text-clinic-slate dark:text-[#9BB2A9]">
                  {t('policySubtitle')}
                </p>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                transition={SPRING_CALM}
                onClick={onClose}
                aria-label={t('policyClose')}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline text-clinic-slate transition-colors hover:bg-clinic-canvas hover:text-clinic-ink dark:border-white/15 dark:text-white/75 dark:hover:bg-[#192D26] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </motion.button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4">
              {POLICY_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title_en}
                    className="flex items-start gap-4 rounded-2xl border border-hairline bg-clinic-canvas/75 p-4 dark:border-white/10 dark:bg-[#0B1411]"
                  >
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-clinic-sage text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-clinic-ink dark:text-[#EEF4F1] sm:text-base">
                        {lang === 'my' ? item.title_my : item.title_en}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-clinic-slate dark:text-[#9BB2A9] sm:text-sm">
                        {lang === 'my' ? item.body_my : item.body_en}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex justify-end border-t border-hairline pt-5 dark:border-white/10">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.95 }}
                transition={SPRING_CALM}
                onClick={onClose}
                className="min-h-[44px] rounded-full bg-clinic-teal px-7 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-clinic-teal-hover"
              >
                {t('policyClose')}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
