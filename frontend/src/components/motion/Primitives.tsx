import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useAppSettings } from '../../contexts/AppSettingsContext';

export const SPRING_CALM = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 32,
  mass: 0.6,
};

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.5,
};

export const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function useIsCoarsePointer(): boolean {
  const [isCoarse, setIsCoarse] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: coarse)');
    setIsCoarse(mq.matches);
    const handler = (event: MediaQueryListEvent) => setIsCoarse(event.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return isCoarse;
}

interface MaskedTextRevealProps {
  lines: React.ReactNode[];
  className?: string;
  lineClassName?: string;
  delay?: number;
  once?: boolean;
}

export const MaskedTextReveal: React.FC<MaskedTextRevealProps> = ({
  lines,
  className = '',
  lineClassName = '',
  delay = 0,
  once = true,
}) => {
  return (
    <div className={className}>
      {lines.map((line, index) => (
        <span
          key={index}
          className={`block overflow-hidden py-[0.14em] -my-[0.08em] ${lineClassName}`}
        >
          <motion.span
            className="block"
            initial={{ y: '104%', opacity: 0.01 }}
            whileInView={{ y: '0%', opacity: 1 }}
            viewport={{ once, amount: 'some' }}
            transition={{
              duration: 0.62,
              delay: delay + index * 0.06,
              ease: EDITORIAL_EASE,
            }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </div>
  );
};

interface SpatialRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
  once?: boolean;
}

/**
 * Buttery GPU-composited scroll reveal (pure translateY + opacity — zero 3D scroll re-rasterization).
 */
export const SpatialReveal: React.FC<SpatialRevealProps> = ({
  children,
  className = '',
  delay = 0,
  yOffset = 18,
  once = true,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount: 0.1 }}
      transition={{
        duration: 0.5,
        delay,
        ease: EDITORIAL_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface ParallaxFloatProps {
  children: React.ReactNode;
  className?: string;
  offset?: number;
}

export const ParallaxFloat: React.FC<ParallaxFloatProps> = ({
  children,
  className = '',
  offset = 20,
}) => {
  const { spatialFx } = useAppSettings();
  const isCoarsePointer = useIsCoarsePointer();
  const ref = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const rawY = useTransform(scrollYProgress, [0, 1], [offset, -offset]);
  const smoothY = useSpring(rawY, { stiffness: 130, damping: 28, mass: 0.5 });

  const disabled = !spatialFx || isCoarsePointer;

  return (
    <div ref={ref} className={className}>
      <motion.div style={disabled ? undefined : { y: smoothY }} className="h-full w-full">
        {children}
      </motion.div>
    </div>
  );
};

interface SpatialTiltCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  lift?: number;
  sheenColor?: string;
}

/**
 * Silky critically-damped 3D tilt card with a 100% stationary outer pointer hit-zone
 * so card edges can never oscillate or jitter under the cursor.
 */
export const SpatialTiltCard: React.FC<SpatialTiltCardProps> = ({
  children,
  className = '',
  maxTilt = 5,
  sheenColor = 'rgba(255, 255, 255, 0.24)',
}) => {
  const { spatialFx } = useAppSettings();
  const isCoarsePointer = useIsCoarsePointer();
  const disableTilt = !spatialFx || isCoarsePointer;
  const containerRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const sheenOpacity = useMotionValue(0);

  // Critically damped silky tilt spring — smooth liquid glide, zero twitch
  const springConfig = { stiffness: 155, damping: 26, mass: 0.72 };
  const rotateX = useSpring(rawRotateX, springConfig);
  const rotateY = useSpring(rawRotateY, springConfig);
  const smoothSheen = useSpring(sheenOpacity, { stiffness: 200, damping: 28 });

  const sheenBackground = useMotionTemplate`radial-gradient(380px circle at ${pointerX}% ${pointerY}%, ${sheenColor}, transparent 66%)`;
  const borderSheen = useMotionTemplate`radial-gradient(280px circle at ${pointerX}% ${pointerY}%, rgba(0, 212, 164, 0.52), transparent 62%)`;

  const handlePointerEnter = () => {
    if (disableTilt || !containerRef.current) return;
    rectRef.current = containerRef.current.getBoundingClientRect();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disableTilt) return;
    const rect = rectRef.current || containerRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const xNorm = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const yNorm = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    rawRotateX.set((0.5 - yNorm) * 2 * maxTilt);
    rawRotateY.set((xNorm - 0.5) * 2 * maxTilt);
    pointerX.set(xNorm * 100);
    pointerY.set(yNorm * 100);
    sheenOpacity.set(1);
  };

  const handlePointerLeave = () => {
    rectRef.current = null;
    rawRotateX.set(0);
    rawRotateY.set(0);
    sheenOpacity.set(0);
  };

  return (
    <div
      ref={containerRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: disableTilt ? undefined : '1300px' }}
      className={`relative ${className}`}
    >
      <motion.div
        style={{
          rotateX: disableTilt ? 0 : rotateX,
          rotateY: disableTilt ? 0 : rotateY,
          transformStyle: disableTilt ? undefined : 'preserve-3d',
        }}
        className="relative h-full w-full"
      >
        {children}

        {!disableTilt && (
          <>
            <motion.div
              aria-hidden="true"
              style={{ background: sheenBackground, opacity: smoothSheen }}
              className="pointer-events-none absolute inset-0 rounded-[inherit]"
            />
            <motion.div
              aria-hidden="true"
              style={{
                background: borderSheen,
                opacity: smoothSheen,
                WebkitMask:
                  'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
                padding: '1.5px',
              }}
              className="pointer-events-none absolute inset-0 rounded-[inherit]"
            />
          </>
        )}
      </motion.div>
    </div>
  );
};

interface MagneticButtonProps {
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  variant?: 'primary' | 'mint' | 'secondary' | 'obsidian' | 'ghost';
  showArrow?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Zero-jitter MagneticButton:
 * - Stationary outer wrapper owns pointer events so the magnetic pull can NEVER
 *   shift the hit-target off the cursor edge or cause hover oscillation ("jitter").
 * - Smooth damped inner magnetic glide (±3.5px) + pure CSS group-hover sheen & kinetic arrow
 *   (zero React state re-renders on hover).
 */
export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  onClick,
  type = 'button',
  disabled = false,
  variant = 'primary',
  showArrow = true,
  className = '',
  ariaLabel,
}) => {
  const { spatialFx } = useAppSettings();
  const isCoarsePointer = useIsCoarsePointer();
  const disableMagnet = !spatialFx || isCoarsePointer || disabled;
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 190, damping: 24, mass: 0.55 });
  const y = useSpring(rawY, { stiffness: 190, damping: 24, mass: 0.55 });

  const handlePointerEnter = () => {
    if (!disableMagnet && wrapperRef.current) {
      rectRef.current = wrapperRef.current.getBoundingClientRect();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (disableMagnet) return;
    const rect = rectRef.current || wrapperRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const normX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
    const normY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
    rawX.set(normX * 3.5);
    rawY.set(normY * 2.5);
  };

  const handlePointerLeave = () => {
    rectRef.current = null;
    rawX.set(0);
    rawY.set(0);
  };

  const variantClasses: Record<NonNullable<MagneticButtonProps['variant']>, string> = {
    primary:
      'bg-clinic-teal text-white hover:bg-clinic-teal-hover shadow-atelier border border-transparent',
    mint:
      'bg-[#00d4a4] text-[#0a0a0a] hover:bg-[#00b48a] shadow-mint-glow border border-[#00b48a]/30 font-bold',
    secondary:
      'bg-white/95 text-clinic-ink hover:bg-clinic-sage/75 border border-hairline-strong shadow-atelier dark:bg-[#162721]/95 dark:text-white dark:border-obsidian-hairline dark:hover:bg-teal-900/50',
    obsidian:
      'bg-[#0a0a0a] text-white hover:bg-[#1c1c1e] border border-white/10 shadow-atelier-lg dark:bg-white dark:text-[#0a0a0a] dark:hover:bg-[#e6f7f2]',
    ghost:
      'bg-transparent text-clinic-ink hover:bg-clinic-ink/5 border border-hairline dark:text-white dark:border-obsidian-hairline dark:hover:bg-white/10',
  };

  // Preserve responsive width utilities on the stationary outer wrapper too
  const isFullWidth = /\bw-full\b/.test(className);
  const isSmAuto = /\bsm:w-auto\b/.test(className);
  const outerLayoutClass = isFullWidth
    ? isSmAuto
      ? 'flex w-full sm:inline-flex sm:w-auto'
      : 'flex w-full'
    : 'inline-flex';

  return (
    <span
      ref={wrapperRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`${outerLayoutClass} shrink-0`}
    >
      <motion.button
        type={type}
        disabled={disabled}
        aria-label={ariaLabel}
        onClick={onClick}
        style={{ x: disableMagnet ? 0 : x, y: disableMagnet ? 0 : y }}
        whileTap={disabled ? undefined : { scale: 0.97 }}
        transition={SPRING_SNAPPY}
        className={`group relative inline-flex min-h-[44px] items-center justify-center gap-2.5 overflow-hidden rounded-full px-6 py-3 text-sm font-semibold tracking-tight transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00d4a4] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${variantClasses[variant]} ${className}`}
      >
        {(variant === 'primary' || variant === 'mint' || variant === 'obsidian') && !disabled && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -translate-x-[150%] -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-500 ease-out group-hover:translate-x-[320%]"
          />
        )}
        <span className="relative z-10">{children}</span>
        {showArrow && (
          <span className="relative z-10 inline-flex h-4 w-4 items-center justify-center overflow-hidden">
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center transition-all duration-200 ease-out group-hover:translate-x-4 group-hover:opacity-0"
            >
              <ArrowRight className="h-4 w-4" />
            </span>
            <span
              aria-hidden="true"
              className="absolute inset-0 flex -translate-x-4 items-center justify-center opacity-0 transition-all duration-200 ease-out group-hover:translate-x-0 group-hover:opacity-100"
            >
              <ArrowRight className="h-4 w-4" />
            </span>
          </span>
        )}
      </motion.button>
    </span>
  );
};

interface SpotlightBorderCardProps {
  children: React.ReactNode;
  variant?: 'alabaster' | 'obsidian';
  className?: string;
  enableMicroTilt?: boolean;
}

export const SpotlightBorderCard: React.FC<SpotlightBorderCardProps> = ({
  children,
  variant = 'alabaster',
  className = '',
  enableMicroTilt = true,
}) => {
  const { spatialFx } = useAppSettings();
  const isCoarsePointer = useIsCoarsePointer();
  const disableSpotlight = !spatialFx || isCoarsePointer;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const opacity = useMotionValue(0);
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);

  const smoothOpacity = useSpring(opacity, { stiffness: 220, damping: 28 });
  const rotateX = useSpring(rawRx, { stiffness: 165, damping: 26, mass: 0.7 });
  const rotateY = useSpring(rawRy, { stiffness: 165, damping: 26, mass: 0.7 });

  const isDark = variant === 'obsidian';
  const surfaceGlow = useMotionTemplate`radial-gradient(340px circle at ${mouseX}px ${mouseY}px, ${
    isDark ? 'rgba(0, 212, 164, 0.09)' : 'rgba(0, 212, 164, 0.065)'
  }, transparent 68%)`;

  const borderGlow = useMotionTemplate`radial-gradient(250px circle at ${mouseX}px ${mouseY}px, ${
    isDark ? 'rgba(124, 235, 203, 0.42)' : 'rgba(0, 180, 138, 0.52)'
  }, transparent 65%)`;

  const handlePointerEnter = () => {
    if (!disableSpotlight && wrapperRef.current) {
      rectRef.current = wrapperRef.current.getBoundingClientRect();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disableSpotlight) return;
    const rect = rectRef.current || wrapperRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    mouseX.set(relX);
    mouseY.set(relY);
    opacity.set(1);

    if (enableMicroTilt) {
      const xNorm = Math.max(0, Math.min(1, relX / rect.width));
      const yNorm = Math.max(0, Math.min(1, relY / rect.height));
      rawRx.set((0.5 - yNorm) * 2.4);
      rawRy.set((xNorm - 0.5) * 2.4);
    }
  };

  const handlePointerLeave = () => {
    rectRef.current = null;
    opacity.set(0);
    rawRx.set(0);
    rawRy.set(0);
  };

  return (
    <div
      ref={wrapperRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: disableSpotlight ? undefined : '1300px' }}
      className="h-full"
    >
      <motion.div
        style={{
          rotateX: disableSpotlight || !enableMicroTilt ? 0 : rotateX,
          rotateY: disableSpotlight || !enableMicroTilt ? 0 : rotateY,
        }}
        className={`relative rounded-3xl border transition-colors duration-200 ${
          isDark
            ? 'border-obsidian-hairline bg-[#101F1A]/94 text-clinic-canvas'
            : 'border-white/80 bg-white/93 text-clinic-ink shadow-atelier dark:border-obsidian-hairline dark:bg-[#0e1e18]/93 dark:text-[#EEF4F1]'
        } ${className}`}
      >
        {!disableSpotlight && (
          <>
            <motion.div
              aria-hidden="true"
              style={{ background: surfaceGlow, opacity: smoothOpacity }}
              className="pointer-events-none absolute inset-0 rounded-[inherit]"
            />
            <motion.div
              aria-hidden="true"
              style={{
                background: borderGlow,
                opacity: smoothOpacity,
                WebkitMask:
                  'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
                padding: '1.5px',
              }}
              className="pointer-events-none absolute inset-0 rounded-[inherit]"
            />
          </>
        )}
        <div className="relative z-10 h-full">{children}</div>
      </motion.div>
    </div>
  );
};

interface AnimatedCounterProps {
  value: number;
  className?: string;
  suffix?: string;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  className = '',
  suffix = '',
}) => {
  const motionVal = useMotionValue(value);
  const springVal = useSpring(motionVal, { stiffness: 220, damping: 28, mass: 0.6 });
  const [displayValue, setDisplayValue] = useState<number>(value);

  useEffect(() => {
    motionVal.set(value);
  }, [value, motionVal]);

  useEffect(() => {
    const unsubscribe = springVal.on('change', (latest) => {
      setDisplayValue(Math.round(latest));
    });
    return () => unsubscribe();
  }, [springVal]);

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {new Intl.NumberFormat('en-US').format(displayValue)}
      {suffix}
    </span>
  );
};

export const ScrollProgressBar: React.FC = () => {
  const { spatialFx } = useAppSettings();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  if (!spatialFx) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-gradient-to-r from-[#0f766e] via-[#00d4a4] to-[#7cebcb] opacity-95"
    />
  );
};

/**
 * Pure vertical buoyancy without rotateZ text-shimmer wobble.
 */
export const FloatingStage: React.FC<{
  children: React.ReactNode;
  className?: string;
  amplitude?: number;
  duration?: number;
}> = ({ children, className = '', amplitude = 5, duration = 6.8 }) => {
  const { spatialFx } = useAppSettings();
  const isCoarsePointer = useIsCoarsePointer();

  if (!spatialFx || isCoarsePointer) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      animate={{ y: [0, -amplitude, 0] }}
      transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const AmbientOrbs: React.FC = () => null;
export const PageAtmosphere: React.FC = () => null;
