import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { useAppSettings } from '../../contexts/AppSettingsContext';

interface WaterRipple {
  id: number;
  x: number;
  y: number;
}

/**
 * Spatial pointer feedback layer:
 * - Desktop (fine mouse pointer): smooth spring-tracked Syringe emoji cursor.
 * - Android / Touch & Desktop taps: very visible 3D tilted concentric water-drop wave ripples.
 */
export const PointerEffects: React.FC = () => {
  const { spatialFx } = useAppSettings();
  const shouldReduceMotion = useReducedMotion();
  const fxEnabled = spatialFx && !shouldReduceMotion;
  const [isFineMouse, setIsFineMouse] = useState(false);
  const [cursorVisible, setCursorVisible] = useState(false);
  const [pressing, setPressing] = useState(false);
  const [ripples, setRipples] = useState<WaterRipple[]>([]);
  const nextId = useRef(1);

  const rawX = useMotionValue(-100);
  const rawY = useMotionValue(-100);
  const smoothX = useSpring(rawX, { stiffness: 750, damping: 42, mass: 0.28 });
  const smoothY = useSpring(rawY, { stiffness: 750, damping: 42, mass: 0.28 });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const fineMq = window.matchMedia('(pointer: fine)');
    const coarseMq = window.matchMedia('(pointer: coarse)');

    const syncDeviceType = () => {
      const fine = fineMq.matches && !coarseMq.matches;
      setIsFineMouse(fine);
      if (fine && fxEnabled) {
        document.documentElement.classList.add('rcc-syringe-cursor');
      } else {
        document.documentElement.classList.remove('rcc-syringe-cursor');
      }
    };

    syncDeviceType();
    fineMq.addEventListener('change', syncDeviceType);
    coarseMq.addEventListener('change', syncDeviceType);
    return () => {
      document.documentElement.classList.remove('rcc-syringe-cursor');
      fineMq.removeEventListener('change', syncDeviceType);
      coarseMq.removeEventListener('change', syncDeviceType);
    };
  }, [fxEnabled]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        setCursorVisible(false);
        return;
      }
      rawX.set(e.clientX);
      rawY.set(e.clientY);
      if (isFineMouse) setCursorVisible(true);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setCursorVisible(false);
      } else if (e.pointerType === 'mouse' && isFineMouse) {
        rawX.set(e.clientX);
        rawY.set(e.clientY);
        setPressing(true);
      }

      if (!fxEnabled) return;

      const id = nextId.current++;
      setRipples((prev) => [...prev.slice(-8), { id, x: e.clientX, y: e.clientY }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 920);
    };

    const handlePointerUp = () => setPressing(false);
    const handleMouseLeave = () => {
      setCursorVisible(false);
      setPressing(false);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [isFineMouse, rawX, rawY, fxEnabled]);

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

      {/* Desktop Mouse Tracker: Crisp Tilted Syringe Emoji Cursor */}
      {isFineMouse && fxEnabled && cursorVisible && (
        <motion.div
          style={{ x: smoothX, y: smoothY }}
          animate={{
            scale: pressing ? 0.84 : 1,
            rotate: pressing ? -18 : -4,
          }}
          transition={{ duration: 0.12 }}
          className="fixed left-0 top-0 -ml-1 -mt-5 select-none text-[26px] leading-none drop-shadow-[0_4px_10px_rgba(15,118,110,0.38)]"
        >
          💉
        </motion.div>
      )}
    </div>
  );
};
