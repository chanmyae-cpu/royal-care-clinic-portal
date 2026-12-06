import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';

interface IntroSceneProps {
  open: boolean;
  apiReady: boolean;
  onEnter: () => void;
  onOpenAuth?: () => void;
}

/**
 * Text-free architectural spatial intro:
 * Smooth kinetic rings, breathing glass prism, and gentle water-like light wave loop.
 */
export const IntroScene: React.FC<IntroSceneProps> = ({ open, onEnter }) => {
  const { t } = useAppSettings();
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onEnter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onEnter]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Royal Care Clinic intro"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', scale: shouldReduceMotion ? 1 : 1.04 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          onClick={onEnter}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-clinic-canvas transition-colors duration-300 dark:bg-[#0B1411]"
        >
          {/* Pure Animated Geometric Kinetic Rings & Rotating Arc (No text clutter) */}
          <div className="relative flex h-[320px] w-[320px] items-center justify-center sm:h-[400px] sm:w-[400px]">
            {/* Outer Breathing Wave Ring 1 */}
            <motion.div
              aria-hidden="true"
              animate={
                shouldReduceMotion
                  ? undefined
                  : { scale: [0.92, 1.15, 0.92], opacity: [0.18, 0.5, 0.18] }
              }
              transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-4 rounded-full border border-clinic-teal/35 dark:border-emerald-400/35"
            />

            {/* Orbiting Glass Ring 2 */}
            <motion.div
              aria-hidden="true"
              animate={shouldReduceMotion ? undefined : { rotate: 360 }}
              transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-10 rounded-full border border-dashed border-clinic-teal/40 dark:border-emerald-400/35"
            >
              <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-clinic-teal shadow-[0_0_16px_rgba(15,118,110,0.8)] dark:bg-emerald-400" />
            </motion.div>

            {/* Counter-Rotating Architectural Ring 3 */}
            <motion.div
              aria-hidden="true"
              animate={shouldReduceMotion ? undefined : { rotate: -360 }}
              transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-20 rounded-full border-2 border-clinic-teal/20 border-t-clinic-teal dark:border-emerald-400/20 dark:border-t-emerald-300"
            />

            {/* Floating Spatial 3D Translucent Glass Sphere */}
            <motion.div
              animate={
                shouldReduceMotion
                  ? undefined
                  : { scale: [1, 1.06, 1], y: [0, -6, 0] }
              }
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
              className="relative flex h-28 w-28 items-center justify-center rounded-full border border-hairline bg-white/80 shadow-atelier-lg backdrop-blur-xl dark:border-white/15 dark:bg-[#12211C]/85"
            >
              {/* Animated Staggered Pulse Icon */}
              <motion.svg
                viewBox="0 0 64 64"
                className="h-12 w-12 text-clinic-teal dark:text-emerald-400"
                fill="none"
                aria-hidden="true"
              >
                <motion.path
                  d="M10 34 H21 L26 20 L33 44 L39 28 L43 34 H54"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="92"
                  initial={{ strokeDashoffset: 92, opacity: 0.6 }}
                  animate={
                    shouldReduceMotion
                      ? { strokeDashoffset: 0, opacity: 1 }
                      : { strokeDashoffset: [92, 0, 0, -92], opacity: [0.45, 1, 1, 0.45] }
                  }
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                />
              </motion.svg>
            </motion.div>
          </div>

          {/* Minimal Action Trigger Only (No long paragraphs or text blocks) */}
          <motion.button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEnter();
            }}
            aria-label={t('introEnterLabel')}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.96 }}
            className="mt-4 inline-flex min-h-[48px] items-center gap-2.5 rounded-full bg-clinic-teal px-7 py-2.5 text-sm font-semibold text-white shadow-atelier-lg transition-colors hover:bg-clinic-teal-hover"
          >
            <span>{t('introEnterLabel')}</span>
            <ArrowRight className="h-4 w-4" />
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
