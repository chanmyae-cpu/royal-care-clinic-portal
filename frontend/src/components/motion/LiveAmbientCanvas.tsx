import React, { useEffect, useRef } from 'react';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type { AppViewMode } from '../Navbar';

interface LiveAmbientCanvasProps {
  activeView: AppViewMode;
}

interface DepthParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  radius: number;
  phase: number;
  alpha: number;
  kind: 'orb' | 'plus' | 'diamond';
  tint: 'mint' | 'sky' | 'cream';
}

interface ShockwavePulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  accent: 'mint' | 'sky';
}

interface ViewMood {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  waveHueShift: number;
}

const VIEW_MOODS: Record<AppViewMode, ViewMood> = {
  patient: { ax: 0.18, ay: 0.14, bx: 0.84, by: 0.22, cx: 0.52, cy: 0.72, waveHueShift: 0 },
  calendar: { ax: 0.74, ay: 0.16, bx: 0.22, by: 0.28, cx: 0.48, cy: 0.74, waveHueShift: 0.9 },
  notifications: { ax: 0.32, ay: 0.18, bx: 0.78, by: 0.26, cx: 0.58, cy: 0.68, waveHueShift: 1.7 },
  staff: { ax: 0.16, ay: 0.22, bx: 0.84, by: 0.18, cx: 0.44, cy: 0.72, waveHueShift: 2.3 },
  admin: { ax: 0.48, ay: 0.15, bx: 0.82, by: 0.3, cx: 0.26, cy: 0.74, waveHueShift: 3.0 },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function rgbaLerp(
  light: [number, number, number, number],
  dark: [number, number, number, number],
  darkBlend: number,
  alphaScale = 1
): string {
  const r = Math.round(lerp(light[0], dark[0], darkBlend));
  const g = Math.round(lerp(light[1], dark[1], darkBlend));
  const b = Math.round(lerp(light[2], dark[2], darkBlend));
  const a = +(lerp(light[3], dark[3], darkBlend) * alphaScale).toFixed(3);
  return `rgba(${r},${g},${b},${a})`;
}

/**
 * Create a tiny pre-rendered offscreen radial glow sprite once so drawImage()
 * renders soft Mintlify aurora clouds in <0.1ms instead of recalculating
 * full-screen createRadialGradient() every frame.
 */
function makeGlowSprite(inner: string, mid: string): HTMLCanvasElement {
  const size = 160;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = off.getContext('2d');
  if (c) {
    const r = size / 2;
    const g = c.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, inner);
    g.addColorStop(0.5, mid);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
  }
  return off;
}

/**
 * Ultra-lightweight (<1.5ms/frame) persistent 60fps Antigravity Spatial Canvas.
 * - Pre-rendered offscreen aurora glow sprites (zero per-frame radial gradient fill overhead)
 * - Batched perspective grid & constellation paths (minimal draw calls, zero Math.hypot)
 * - 1x logical backing resolution for smooth ambient vector graphics (75% less GPU fill-rate)
 * - Never unmounts across view changes or light/dark switches.
 */
export const LiveAmbientCanvas: React.FC<LiveAmbientCanvasProps> = ({ activeView }) => {
  const { theme } = useAppSettings();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<AppViewMode>(activeView);
  const themeRef = useRef(theme);

  viewRef.current = activeView;
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Pre-bake 6 tiny offscreen glow sprites (3 light Mintlify, 3 dark Mintlify) + 1 cursor mint glow
    const sprites = {
      lightSky: makeGlowSprite('rgba(135,168,200,0.40)', 'rgba(135,168,200,0.13)'),
      lightMint: makeGlowSprite('rgba(0,212,164,0.23)', 'rgba(124,235,203,0.10)'),
      lightCream: makeGlowSprite('rgba(245,233,216,0.62)', 'rgba(245,233,216,0.20)'),
      darkTeal: makeGlowSprite('rgba(26,61,74,0.78)', 'rgba(26,61,74,0.28)'),
      darkMint: makeGlowSprite('rgba(0,212,164,0.28)', 'rgba(45,90,79,0.12)'),
      darkForest: makeGlowSprite('rgba(45,90,79,0.44)', 'rgba(15,118,110,0.11)'),
      pointerMint: makeGlowSprite('rgba(0,212,164,0.14)', 'rgba(124,235,203,0.03)'),
    };

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;
    let pausedByTab = document.hidden;

    let darkBlend = themeRef.current === 'dark' ? 1 : 0;
    let scrollYTarget = window.scrollY || 0;
    let scrollYCurrent = scrollYTarget;
    let scrollVelocity = 0;
    const pointer = { x: 0.5, y: 0.34, targetX: 0.5, targetY: 0.34 };
    const mood: ViewMood = { ...VIEW_MOODS[viewRef.current] };

    const particles: DepthParticle[] = [];
    const pulses: ShockwavePulse[] = [];

    // Cached vertical gradient for perspective meridian rails (rebuilt only on resize or theme shift)
    let meridianGrad: CanvasGradient | null = null;
    let lastGradDarkBucket = -1;

    const rebuildMeridianGrad = () => {
      const horizonY = height * 0.38;
      const g = ctx.createLinearGradient(0, horizonY, 0, height + 40);
      g.addColorStop(0, 'rgba(0,212,164,0)');
      g.addColorStop(0.32, rgbaLerp([15, 118, 110, 0.11], [0, 212, 164, 0.13], darkBlend));
      g.addColorStop(1, rgbaLerp([15, 118, 110, 0.025], [0, 212, 164, 0.03], darkBlend));
      meridianGrad = g;
    };

    const seedParticles = (w: number, h: number) => {
      const targetCount = w < 640 ? 14 : w < 1024 ? 20 : 28;
      particles.length = 0;
      const tints: Array<DepthParticle['tint']> = ['mint', 'sky', 'cream'];
      for (let i = 0; i < targetCount; i++) {
        const plane = i % 3;
        const z = plane === 0 ? 0.38 : plane === 1 ? 0.68 : 0.96;
        const kind: DepthParticle['kind'] =
          i % 9 === 0 ? 'plus' : i % 7 === 0 ? 'diamond' : 'orb';
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 20 * z,
          vy: (-6 - Math.random() * 13) * z,
          z,
          radius: (1.5 + Math.random() * 2.0) * (0.75 + z * 0.6),
          phase: Math.random() * Math.PI * 2,
          alpha: (0.3 + Math.random() * 0.36) * (0.62 + z * 0.42),
          kind,
          tint: tints[i % tints.length],
        });
      }
    };

    const spawnPulse = (x: number, y: number, maxRadius: number, accent: 'mint' | 'sky' = 'mint') => {
      pulses.push({ x, y, radius: 14, maxRadius, alpha: 0.42, accent });
      if (pulses.length > 4) pulses.shift();
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      // Use 1x CSS resolution for ambient backdrop canvas — cuts GPU fill-rate 75% with silky curves
      canvas.width = Math.max(1, Math.floor(width));
      canvas.height = Math.max(1, Math.floor(height));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      lastGradDarkBucket = -1;
      rebuildMeridianGrad();
      if (particles.length === 0) {
        seedParticles(width, height);
      } else {
        for (const p of particles) {
          p.x = ((p.x % width) + width) % width;
          p.y = ((p.y % height) + height) % height;
        }
      }
    };

    resize();

    const stampSprite = (sprite: HTMLCanvasElement, cx: number, cy: number, radius: number, alpha = 1) => {
      if (alpha <= 0.01) return;
      const d = radius * 2;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, cx - radius, cy - radius, d, d);
    };

    const drawPerspectiveSpatialGrid = (t: number, px: number, py: number, scrollShift: number) => {
      const horizonY = height * 0.38 + py * 16;
      const vanishX = width * 0.5 + px * 52;
      const bottomY = height + 40;
      const gridHeight = bottomY - horizonY;
      if (gridHeight <= 80) return;

      const darkBucket = Math.round(darkBlend * 20);
      if (darkBucket !== lastGradDarkBucket || !meridianGrad) {
        lastGradDarkBucket = darkBucket;
        rebuildMeridianGrad();
      }

      ctx.lineWidth = 1;

      // 1) Horizontal depth latitudes (single batched path)
      const rowCount = width < 640 ? 6 : 9;
      const driftOffset = ((t * 0.14 + scrollShift * 0.00055) % 1 + 1) % 1;
      const rowYs: number[] = [];

      ctx.strokeStyle = rgbaLerp([15, 118, 110, 0.1], [124, 235, 203, 0.12], darkBlend);
      ctx.beginPath();
      for (let i = 0; i < rowCount; i++) {
        const linear = (i + driftOffset) / rowCount;
        const depth = linear * linear;
        const y = horizonY + depth * gridHeight;
        rowYs.push(y);
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // 2) Perspective meridian rails (single batched path + cached gradient!)
      const halfCols = width < 640 ? 3 : 6;
      const spread = width * 1.45;
      ctx.strokeStyle = meridianGrad!;
      ctx.beginPath();
      for (let c = -halfCols; c <= halfCols; c++) {
        const ratio = c / halfCols;
        const bottomX = vanishX + ratio * spread;
        ctx.moveTo(vanishX, horizonY);
        ctx.lineTo(bottomX, bottomY);
      }
      ctx.stroke();

      // 3) Subtle glowing intersection beacons on desktop/tablet
      if (width >= 768) {
        ctx.fillStyle = rgbaLerp([0, 180, 138, 0.48], [0, 212, 164, 0.58], darkBlend);
        for (let b = 0; b < 4; b++) {
          const rowIdx = Math.min(rowYs.length - 1, Math.floor((b * 2.1 + 2) % rowYs.length));
          const y = rowYs[rowIdx];
          const progress = (y - horizonY) / gridHeight;
          const colRatio = (b - 1.5) * 0.36;
          const x = vanishX + colRatio * spread * progress;
          const pulse = 0.55 + 0.45 * Math.sin(t * 2.1 + b * 1.7);
          ctx.beginPath();
          ctx.arc(x, y, 2.2 + progress * 1.7 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const drawAtmosphericSilkRibbons = (t: number, px: number, py: number, scrollShift: number) => {
      // Smooth continuous sine-wave vertical drift on scroll (ZERO modulo wrap jumps!)
      const ribbons = [
        {
          yBase: height * 0.3 + Math.sin(scrollShift * 0.0012) * 32 + py * 12,
          amp: 34,
          freq: 0.0024,
          speed: 0.56,
          phase: mood.waveHueShift,
          stroke: rgbaLerp([0, 180, 138, 0.3], [0, 212, 164, 0.34], darkBlend),
          lineWidth: 1.7,
        },
        {
          yBase: height * 0.55 + Math.cos(scrollShift * 0.0015 + 1.1) * 38 - py * 10,
          amp: 40,
          freq: 0.0019,
          speed: -0.44,
          phase: mood.waveHueShift + 2.1,
          stroke: rgbaLerp([100, 146, 188, 0.34], [124, 235, 203, 0.24], darkBlend),
          lineWidth: 1.4,
        },
        {
          yBase: height * 0.79 + Math.sin(scrollShift * 0.0018 + 2.4) * 30 + py * 8,
          amp: 26,
          freq: 0.0027,
          speed: 0.36,
          phase: mood.waveHueShift + 4.0,
          stroke: rgbaLerp([0, 180, 138, 0.22], [45, 90, 79, 0.38], darkBlend),
          lineWidth: 1.25,
        },
      ];

      const step = width < 640 ? 40 : 32;
      for (let rIdx = 0; rIdx < ribbons.length; rIdx++) {
        const r = ribbons[rIdx];
        ctx.beginPath();
        for (let x = 0; x <= width + step; x += step) {
          const nx = x + px * 28;
          const y =
            r.yBase +
            Math.sin(nx * r.freq + t * r.speed + r.phase) * r.amp +
            Math.cos(nx * r.freq * 1.8 - t * r.speed * 0.65 + r.phase) * (r.amp * 0.34);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = r.stroke;
        ctx.lineWidth = r.lineWidth;
        ctx.stroke();
      }
    };

    const drawSpatialOrbitalRig = (t: number, px: number, py: number) => {
      if (width < 768) return;
      const minDim = Math.min(width, height);
      const cx = width * 0.84 - px * 24;
      const cy = height * 0.25 - py * 16;
      const outerR = Math.min(205, minDim * 0.24);
      const midR = outerR * 0.76;

      ctx.save();
      ctx.translate(cx, cy);

      ctx.save();
      ctx.rotate(t * 0.06);
      ctx.setLineDash([5, 9]);
      ctx.strokeStyle = rgbaLerp([15, 118, 110, 0.14], [0, 212, 164, 0.18], darkBlend);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(-0.34 + Math.sin(t * 0.22) * 0.08);
      ctx.scale(1, 0.44);
      ctx.strokeStyle = rgbaLerp([135, 168, 200, 0.34], [124, 235, 203, 0.2], darkBlend);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 1.08, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(-t * 0.12);
      ctx.strokeStyle = rgbaLerp([255, 255, 255, 0.72], [124, 235, 203, 0.16], darkBlend);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, midR, 0, Math.PI * 2);
      ctx.stroke();

      // Orbiting mint beacon (uses cached sprite glow!)
      stampSprite(sprites.pointerMint, midR, 0, 22, 1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#00d4a4';
      ctx.beginPath();
      ctx.arc(midR, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    };

    const renderFrame = (dt: number) => {
      elapsed += dt;
      const t = elapsed;

      const targetDark = themeRef.current === 'dark' ? 1 : 0;
      const targetMood = VIEW_MOODS[viewRef.current];
      const blendRate = Math.min(1, dt * 4.5);
      darkBlend = lerp(darkBlend, targetDark, blendRate);
      mood.ax = lerp(mood.ax, targetMood.ax, blendRate * 0.65);
      mood.ay = lerp(mood.ay, targetMood.ay, blendRate * 0.65);
      mood.bx = lerp(mood.bx, targetMood.bx, blendRate * 0.65);
      mood.by = lerp(mood.by, targetMood.by, blendRate * 0.65);
      mood.cx = lerp(mood.cx, targetMood.cx, blendRate * 0.65);
      mood.cy = lerp(mood.cy, targetMood.cy, blendRate * 0.65);
      mood.waveHueShift = lerp(mood.waveHueShift, targetMood.waveHueShift, blendRate * 0.5);

      const prevScroll = scrollYCurrent;
      scrollYCurrent = lerp(scrollYCurrent, scrollYTarget, Math.min(1, dt * 5.5));
      const clampedDelta = Math.max(-36, Math.min(36, scrollYCurrent - prevScroll));
      scrollVelocity = lerp(scrollVelocity, clampedDelta * 0.24, Math.min(1, dt * 5));

      pointer.x = lerp(pointer.x, pointer.targetX, Math.min(1, dt * 5.5));
      pointer.y = lerp(pointer.y, pointer.targetY, Math.min(1, dt * 5.5));

      const px = pointer.x - 0.5;
      const py = pointer.y - 0.5;
      const pxOffset = px * 42;
      const pyOffset = py * 28;

      ctx.clearRect(0, 0, width, height);

      const maxDim = Math.max(width, height);
      const scrollParallaxDrift = Math.sin(scrollYCurrent * 0.0011) * 44;

      // LAYER 1: Focused Moving Mintlify Aurora Sprites (smooth continuous drift, zero wrap jump!)
      const orbRadius = Math.min(360, maxDim * 0.28);
      const orb1X = width * mood.ax + Math.sin(t * 0.3) * 38 + pxOffset * 0.7;
      const orb1Y = height * mood.ay + Math.cos(t * 0.24) * 24 + pyOffset * 0.55 + scrollParallaxDrift * 0.7;
      const orb2X = width * mood.bx + Math.cos(t * 0.23) * 42 - pxOffset * 0.8;
      const orb2Y = height * mood.by + Math.sin(t * 0.27) * 28 - pyOffset * 0.45 - scrollParallaxDrift * 0.55;

      const lightAlpha = 1 - darkBlend;
      if (lightAlpha > 0.01) {
        stampSprite(sprites.lightSky, orb1X, orb1Y, orbRadius, lightAlpha);
        stampSprite(sprites.lightMint, orb2X, orb2Y, orbRadius * 0.9, lightAlpha);
      }
      if (darkBlend > 0.01) {
        stampSprite(sprites.darkTeal, orb1X, orb1Y, orbRadius, darkBlend);
        stampSprite(sprites.darkMint, orb2X, orb2Y, orbRadius * 0.9, darkBlend);
      }

      if (width >= 768) {
        stampSprite(sprites.pointerMint, pointer.x * width, pointer.y * height, 175, 0.85);
      }
      ctx.globalAlpha = 1;

      // LAYER 2: Batched 3D Perspective Spatial Grid
      drawPerspectiveSpatialGrid(t, px, py, scrollYCurrent);

      // LAYER 3: Flowing Atmospheric Silk Wave Ribbons
      drawAtmosphericSilkRibbons(t, px, py, scrollYCurrent);

      // LAYER 4: Isometric Orbital Rig
      drawSpatialOrbitalRig(t, px, py);

      // LAYER 5: 3-Plane Parallax Particles + Single-Batch Constellation Filaments
      const linkDist = width < 640 ? 88 : 126;
      const linkDistSq = linkDist * linkDist;
      const xs = new Float32Array(particles.length);
      const ys = new Float32Array(particles.length);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt - scrollVelocity * p.z * 0.55;

        if (p.x < -16) p.x = width + 16;
        if (p.x > width + 16) p.x = -16;
        if (p.y < -16) p.y = height + 16;
        if (p.y > height + 16) p.y = -16;

        const rx = p.x + px * 24 * p.z;
        const ry = p.y + py * 16 * p.z;
        xs[i] = rx;
        ys[i] = ry;

        const alpha = p.alpha * (0.66 + 0.34 * Math.sin(t * 1.5 + p.phase));
        const color =
          p.tint === 'mint'
            ? rgbaLerp([0, 180, 138, 0.88], [0, 212, 164, 0.94], darkBlend, alpha)
            : p.tint === 'sky'
              ? rgbaLerp([135, 168, 200, 0.9], [124, 235, 203, 0.72], darkBlend, alpha)
              : rgbaLerp([15, 118, 110, 0.6], [238, 244, 241, 0.5], darkBlend, alpha);

        if (p.kind === 'plus') {
          const s = p.radius * 2.0;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(rx - s, ry);
          ctx.lineTo(rx + s, ry);
          ctx.moveTo(rx, ry - s);
          ctx.lineTo(rx, ry + s);
          ctx.stroke();
        } else if (p.kind === 'diamond') {
          const s = p.radius * 1.8;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(rx, ry - s);
          ctx.lineTo(rx + s, ry);
          ctx.lineTo(rx, ry + s);
          ctx.lineTo(rx - s, ry);
          ctx.closePath();
          ctx.stroke();
        } else {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(rx, ry, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Single batched draw call for all proximity constellation links (no Math.hypot!)
      ctx.strokeStyle = rgbaLerp([15, 118, 110, 0.11], [0, 212, 164, 0.14], darkBlend);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          if (Math.abs(particles[i].z - particles[j].z) > 0.35) continue;
          const dx = xs[i] - xs[j];
          const dy = ys[i] - ys[j];
          if (dx * dx + dy * dy < linkDistSq) {
            ctx.moveTo(xs[i], ys[i]);
            ctx.lineTo(xs[j], ys[j]);
          }
        }
      }
      ctx.stroke();

      // LAYER 6: Interactive Page-Shift Light Shockwaves
      for (let i = pulses.length - 1; i >= 0; i--) {
        const w = pulses[i];
        w.radius += dt * (w.maxRadius * 1.25);
        const progress = Math.min(1, w.radius / w.maxRadius);
        const curAlpha = w.alpha * (1 - progress * progress);

        if (progress >= 1 || curAlpha <= 0.005) {
          pulses.splice(i, 1);
          continue;
        }

        ctx.strokeStyle =
          w.accent === 'mint'
            ? rgbaLerp([0, 180, 138, 1], [0, 212, 164, 1], darkBlend, curAlpha)
            : rgbaLerp([135, 168, 200, 1], [124, 235, 203, 1], darkBlend, curAlpha);
        ctx.lineWidth = 1.5 * (1 - progress * 0.45);
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    };

    const tick = (now: number) => {
      if (pausedByTab) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;
      renderFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      window.cancelAnimationFrame(rafId);
      lastNow = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || width <= 0 || height <= 0) return;
      pointer.targetX = e.clientX / width;
      pointer.targetY = e.clientY / height;
    };

    const onScroll = () => {
      scrollYTarget = window.scrollY || 0;
    };

    const onViewShift = () => {
      spawnPulse(width * 0.5, height * 0.26, Math.max(width, height) * 0.52, 'mint');
      spawnPulse(width * 0.78, height * 0.22, Math.max(width, height) * 0.36, 'sky');
    };

    const onVisibilityChange = () => {
      pausedByTab = document.hidden;
      if (!pausedByTab) startLoop();
      else window.cancelAnimationFrame(rafId);
    };

    startLoop();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('rcc:view-shift', onViewShift);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('rcc:view-shift', onViewShift);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      style={{ contain: 'strict' }}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-500"
    >
      <div className="mint-hero-atmosphere absolute inset-0 opacity-95 transition-opacity duration-500" />
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </div>
  );
};
