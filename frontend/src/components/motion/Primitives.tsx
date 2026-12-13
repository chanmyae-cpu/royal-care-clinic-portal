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
  stiffness: 240,
  damping: 26,
  mass: 0.82,
};

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 28,
  mass: 0.65,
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
  const shouldReduceMotion = false;

  return (
    <div className={className}>
      {lines.map((line, index) => (
        <span
          key={index}
          className={`block overflow-hidden py-[0.14em] -my-[0.08em] ${lineClassName}`}
        >
          <motion.span
            className="block"
            initial={shouldReduceMotion ? { y: '0%', opacity: 1 } : { y: '108%', opacity: 0.01 }}
            whileInView={{ y: '0%', opacity: 1 }}
            viewport={{ once, amount: 'some' }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : {
                    duration: 0.76,
                    delay: delay + index * 0.08,
                    ease: EDITORIAL_EASE,
                  }
            }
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
 * Antigravity Y-axis floating depth entrance:
 * Elements glide gently upward out of subtle 3D perspective as they enter viewport.
 */
export const SpatialReveal: React.FC<SpatialRevealProps> = ({
  children,
  className = '',
  delay = 0,
  yOffset = 22,
  once = true,
}) => {
  const shouldReduceMotion = false;

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div style={{ perspective: '1100px' }} className={className}>
      <motion.div
        initial={{ opacity: 0, y: yOffset, scale: 0.975, rotateX: 4 }}
        whileInView={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
        viewport={{ once, amount: 0.12 }}
        transition={{
          duration: 0.62,
          delay,
          ease: EDITORIAL_EASE,
        }}
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </div>
  );
};

interface ParallaxFloatProps {
  children: React.ReactNode;
  className?: string;
  offset?: number;
}

/**
 * Scroll-linked vertical parallax wrapper for foreground/background 3D depth separation.
 */
export const ParallaxFloat: React.FC<ParallaxFloatProps> = ({
  children,
  className = '',
  offset = 24,
}) => {
  const { spatialFx } = useAppSettings();
  const shouldReduceMotion = false;
  const isCoarsePointer = useIsCoarsePointer();
  const ref = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const rawY = useTransform(scrollYProgress, [0, 1], [offset, -offset]);
  const smoothY = useSpring(rawY, { stiffness: 150, damping: 28, mass: 0.45 });

  const disabled = !spatialFx || Boolean(shouldReduceMotion) || isCoarsePointer;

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

export const SpatialTiltCard: React.FC<SpatialTiltCardProps> = ({
  children,
  className = '',
  maxTilt = 9,
  lift = 4,
  sheenColor = 'rgba(255, 255, 255, 0.42)',
}) => {
  const { spatialFx } = useAppSettings();
  const shouldReduceMotion = false;
  const isCoarsePointer = useIsCoarsePointer();
  const disableTilt = !spatialFx || Boolean(shouldReduceMotion) || isCoarsePointer;
  const containerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawLift = useMotionValue(0);
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const sheenOpacity = useMotionValue(0);

  const springConfig = { stiffness: 230, damping: 24, mass: 0.78 };
  const rotateX = useSpring(rawRotateX, springConfig);
  const rotateY = useSpring(rawRotateY, springConfig);
  const translateY = useSpring(rawLift, springConfig);
  const smoothSheen = useSpring(sheenOpacity, { stiffness: 260, damping: 30 });

  const sheenBackground = useMotionTemplate`radial-gradient(440px circle at ${pointerX}% ${pointerY}%, ${sheenColor}, transparent 66%)`;
  const borderSheen = useMotionTemplate`radial-gradient(300px circle at ${pointerX}% ${pointerY}%, rgba(0, 212, 164, 0.55), transparent 62%)`;

  const handlePointerEnter = () => {
    if (disableTilt) return;
    setActive(true);
    rawLift.set(-lift);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disableTilt || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const xNorm = (e.clientX - rect.left) / rect.width;
    const yNorm = (e.clientY - rect.top) / rect.height;

    rawRotateX.set((0.5 - yNorm) * 2 * maxTilt);
    rawRotateY.set((xNorm - 0.5) * 2 * maxTilt);
    pointerX.set(xNorm * 100);
    pointerY.set(yNorm * 100);
    sheenOpacity.set(1);
  };

  const handlePointerLeave = () => {
    setActive(false);
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawLift.set(0);
    sheenOpacity.set(0);
  };

  return (
    <div
      ref={containerRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: disableTilt ? undefined : '1200px' }}
      className={`relative ${className}`}
    >
      <motion.div
        style={{
          rotateX: disableTilt ? 0 : rotateX,
          rotateY: disableTilt ? 0 : rotateY,
          y: disableTilt ? 0 : translateY,
          transformStyle: disableTilt ? undefined : 'preserve-3d',
          willChange: active ? 'transform' : 'auto',
        }}
        className="relative h-full w-full"
      >
        {children}

        {!disableTilt && (
          <>
            <motion.div
              aria-hidden="true"
              style={{ background: sheenBackground, opacity: smoothSheen }}
              className="pointer-events-none absolute inset-0 rounded-[inherit] mix-blend-soft-light"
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
  const shouldReduceMotion = false;
  const isCoarsePointer = useIsCoarsePointer();
  const disableMagnet = !spatialFx || Boolean(shouldReduceMotion) || isCoarsePointer || disabled;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = useState(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 22, mass: 0.55 });
  const y = useSpring(rawY, { stiffness: 320, damping: 22, mass: 0.55 });

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disableMagnet || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const offsetX = Math.max(-10, Math.min(10, ((e.clientX - centerX) / rect.width) * 18));
    const offsetY = Math.max(-10, Math.min(10, ((e.clientY - centerY) / rect.height) * 18));
    rawX.set(offsetX);
    rawY.set(offsetY);
  };

  const handlePointerLeave = () => {
    setHovered(false);
    rawX.set(0);
    rawY.set(0);
  };

  const variantClasses: Record<NonNullable<MagneticButtonProps['variant']>, string> = {
    primary:
      'bg-clinic-teal text-white hover:bg-clinic-teal-hover shadow-atelier border border-transparent',
    mint:
      'bg-[#00d4a4] text-[#0a0a0a] hover:bg-[#00b48a] shadow-mint-glow border border-[#00b48a]/30 font-bold',
    secondary:
      'bg-white/90 text-clinic-ink hover:bg-clinic-sage/70 border border-hairline-strong shadow-atelier backdrop-blur-md dark:bg-[#162721]/90 dark:text-white dark:border-obsidian-hairline dark:hover:bg-teal-900/50',
    obsidian:
      'bg-[#0a0a0a] text-white hover:bg-[#1c1c1e] border border-white/10 shadow-atelier-lg dark:bg-white dark:text-[#0a0a0a] dark:hover:bg-[#e6f7f2]',
    ghost:
      'bg-transparent text-clinic-ink hover:bg-clinic-ink/5 border border-hairline dark:text-white dark:border-obsidian-hairline dark:hover:bg-white/10',
  };

  return (
    <motion.button
      ref={buttonRef}
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={handlePointerLeave}
      style={{
        x: disableMagnet ? 0 : x,
        y: disableMagnet ? 0 : y,
        willChange: hovered && !disableMagnet ? 'transform' : 'auto',
      }}
      whileTap={disabled || shouldReduceMotion ? undefined : { scale: 0.96 }}
      transition={SPRING_SNAPPY}
      className={`group relative inline-flex min-h-[44px] items-center justify-center gap-2.5 overflow-hidden rounded-full px-6 py-3 text-sm font-semibold tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00d4a4] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${variantClasses[variant]} ${className}`}
    >
      {(variant === 'primary' || variant === 'mint' || variant === 'obsidian') &&
        !shouldReduceMotion &&
        !disabled && (
        <motion.span
          aria-hidden="true"
          initial={{ x: '-140%' }}
          animate={hovered ? { x: '165%' } : { x: '-140%' }}
          transition={{ duration: 0.62, ease: EDITORIAL_EASE }}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />
      )}
      <span className="relative z-10">{children}</span>
      {showArrow && (
        <span className="relative z-10 inline-flex h-4 w-4 items-center justify-center overflow-hidden">
          <motion.span
            aria-hidden="true"
            animate={
              hovered && !shouldReduceMotion
                ? { x: 16, opacity: 0 }
                : { x: 0, opacity: 1 }
            }
            transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
            className="absolute inset-0 flex items-center justify-center"
          >
            <ArrowRight className="h-4 w-4" />
          </motion.span>
          <motion.span
            aria-hidden="true"
            initial={{ x: -16, opacity: 0 }}
            animate={
              hovered && !shouldReduceMotion
                ? { x: 0, opacity: 1 }
                : { x: -16, opacity: 0 }
            }
            transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
            className="absolute inset-0 flex items-center justify-center"
          >
            <ArrowRight className="h-4 w-4" />
          </motion.span>
        </span>
      )}
    </motion.button>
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
  const shouldReduceMotion = false;
  const isCoarsePointer = useIsCoarsePointer();
  const disableSpotlight = !spatialFx || Boolean(shouldReduceMotion) || isCoarsePointer;
  const cardRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);

  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const opacity = useMotionValue(0);
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);

  const smoothOpacity = useSpring(opacity, { stiffness: 250, damping: 28 });
  const rotateX = useSpring(rawRx, { stiffness: 210, damping: 26, mass: 0.75 });
  const rotateY = useSpring(rawRy, { stiffness: 210, damping: 26, mass: 0.75 });

  const isDark = variant === 'obsidian';
  const surfaceGlow = useMotionTemplate`radial-gradient(380px circle at ${mouseX}px ${mouseY}px, ${
    isDark ? 'rgba(0, 212, 164, 0.11)' : 'rgba(0, 212, 164, 0.08)'
  }, transparent 68%)`;

  const borderGlow = useMotionTemplate`radial-gradient(280px circle at ${mouseX}px ${mouseY}px, ${
    isDark ? 'rgba(124, 235, 203, 0.45)' : 'rgba(0, 180, 138, 0.58)'
  }, transparent 65%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disableSpotlight || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    mouseX.set(relX);
    mouseY.set(relY);
    opacity.set(1);

    if (enableMicroTilt) {
      const xNorm = relX / rect.width;
      const yNorm = relY / rect.height;
      rawRx.set((0.5 - yNorm) * 4.2);
      rawRy.set((xNorm - 0.5) * 4.2);
    }
  };

  const handlePointerEnter = () => {
    if (!disableSpotlight) setHovered(true);
  };

  const handlePointerLeave = () => {
    setHovered(false);
    opacity.set(0);
    rawRx.set(0);
    rawRy.set(0);
  };

  return (
    <div style={{ perspective: disableSpotlight ? undefined : '1200px' }} className="h-full">
      <motion.div
        ref={cardRef}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          rotateX: disableSpotlight || !enableMicroTilt ? 0 : rotateX,
          rotateY: disableSpotlight || !enableMicroTilt ? 0 : rotateY,
          willChange: hovered ? 'transform' : 'auto',
        }}
        className={`relative rounded-3xl border transition-colors duration-300 ${
          isDark
            ? 'border-obsidian-hairline bg-[#101F1A]/88 text-clinic-canvas backdrop-blur-xl'
            : 'border-white/75 bg-white/82 text-clinic-ink shadow-atelier backdrop-blur-xl dark:border-obsidian-hairline dark:bg-[#0e1e18]/84 dark:text-[#EEF4F1]'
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
  const shouldReduceMotion = false;
  const motionVal = useMotionValue(value);
  const springVal = useSpring(motionVal, { stiffness: 180, damping: 24, mass: 0.7 });
  const [displayValue, setDisplayValue] = useState<number>(value);

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayValue(value);
      return;
    }
    motionVal.set(value);
  }, [value, motionVal, shouldReduceMotion]);

  useEffect(() => {
    if (shouldReduceMotion) return;
    const unsubscribe = springVal.on('change', (latest) => {
      setDisplayValue(Math.round(latest));
    });
    return () => unsubscribe();
  }, [springVal, shouldReduceMotion]);

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {new Intl.NumberFormat('en-US').format(displayValue)}
      {suffix}
    </span>
  );
};

export const ScrollProgressBar: React.FC = () => {
  const { spatialFx } = useAppSettings();
  const shouldReduceMotion = false;
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  if (!spatialFx || shouldReduceMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-gradient-to-r from-[#0f766e] via-[#00d4a4] to-[#7cebcb] opacity-95"
    />
  );
};

export const FloatingStage: React.FC<{
  children: React.ReactNode;
  className?: string;
  amplitude?: number;
  duration?: number;
}> = ({ children, className = '', amplitude = 6, duration = 5.6 }) => {
  const { spatialFx } = useAppSettings();
  const shouldReduceMotion = false;
  const isCoarsePointer = useIsCoarsePointer();

  if (!spatialFx || shouldReduceMotion || isCoarsePointer) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      animate={{
        y: [0, -amplitude, 0],
        rotateZ: [-0.35, 0.35, -0.35],
      }}
      transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/**
 * Legacy hero/page atmosphere anchors kept lightweight because persistent
 * LiveAmbientCanvas at App root now provides a rock-solid 60fps background across views.
 */
export const AmbientOrbs: React.FC = () => null;
export const PageAtmosphere: React.FC = () => null;
