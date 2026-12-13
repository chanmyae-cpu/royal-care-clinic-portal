import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppSettings } from '../../contexts/AppSettingsContext';

interface WaterRipple {
  id: number;
  x: number;
  y: number;
}

/**
 * Spatial pointer tap/click feedback layer:
 * Keeps the standard OS mouse pointer untouched for pixel-accurate clicking
 * while rendering crisp 3D concentric water-drop ripples on taps & clicks.
 */
export const PointerEffects: React.FC = () => {
  const { spatialFx } = useAppSettings();
  const [ripples, setRipples] = useState<WaterRipple[]>([]);
  const nextId = useRef(1);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (!spatialFx) return;

      const id = nextId.current++;
      setRipples((prev) => [...prev.slice(-8), { id, x: e.clientX, y: e.clientY }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 920);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [spatialFx]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
    >
      {/* 3D Concentric Water-Drop Tap Ripples (Visible on both Android touch & Desktop) */}
      <AnimatePresence>
        {ripples.map((r) => (
          <div
            key={r.id}
            style={{
              left: r.x,
              top: r.y,
              perspective: '900px',
            }}
            className="fixed -translate-x-1/2 -translate-y-1/2"
          >
            {/* Central Water Splash Crown */}
            <motion.span
              initial={{ scale: 0.4, opacity: 0.95, y: 0 }}
              animate={{ scale: 1.5, opacity: 0, y: -16 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-clinic-teal via-teal-300 to-white shadow-[0_0_14px_rgba(20,184,166,0.9)]"
            />

            {/* Tilted 3D Water Plane Rings */}
            <div style={{ transform: 'rotateX(52deg)', transformStyle: 'preserve-3d' }}>
              {/* Primary outer wave */}
              <motion.span
                initial={{ width: 14, height: 14, opacity: 0.95 }}
                animate={{ width: 165, height: 165, opacity: 0 }}
                transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-clinic-teal shadow-[0_0_22px_rgba(15,118,110,0.65)] dark:border-emerald-300 dark:shadow-[0_0_26px_rgba(52,211,153,0.75)]"
              />

              {/* Secondary turquoise echo wave */}
              <motion.span
                initial={{ width: 10, height: 10, opacity: 0.9 }}
                animate={{ width: 120, height: 120, opacity: 0 }}
                transition={{ duration: 0.78, delay: 0.09, ease: [0.16, 1, 0.3, 1] }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-teal-400 shadow-[0_0_16px_rgba(45,212,191,0.55)] dark:border-cyan-300"
              />

              {/* Inner bright water crest */}
              <motion.span
                initial={{ width: 8, height: 8, opacity: 0.95 }}
                animate={{ width: 76, height: 76, opacity: 0 }}
                transition={{ duration: 0.68, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/90 bg-teal-300/20"
              />
            </div>
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
};
