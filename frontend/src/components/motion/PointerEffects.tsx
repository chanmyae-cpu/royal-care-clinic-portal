import React, { useEffect, useRef, useState } from 'react';
import { useAppSettings } from '../../contexts/AppSettingsContext';

interface WaterRipple {
  id: number;
  x: number;
  y: number;
}

/**
 * Zero-layout-reflow 3D concentric water-drop tap/click ripples.
 * Uses pure GPU-composited CSS transform(scale) + opacity keyframes so clicks
 * have 0ms main-thread lag while keeping the standard OS mouse pointer untouched.
 */
export const PointerEffects: React.FC = () => {
  const { spatialFx } = useAppSettings();
  const [ripples, setRipples] = useState<WaterRipple[]>([]);
  const nextId = useRef(1);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (!spatialFx) return;

      const id = nextId.current++;
      setRipples((prev) => [...prev.slice(-4), { id, x: e.clientX, y: e.clientY }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 620);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [spatialFx]);

  if (ripples.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
    >
      {ripples.map((r) => (
        <div
          key={r.id}
          style={{
            transform: `translate3d(${r.x}px, ${r.y}px, 0)`,
          }}
          className="fixed left-0 top-0"
        >
          {/* Central splash dot — pure GPU transform */}
          <span className="rcc-ripple-dot absolute -left-1.5 -top-1.5 h-3 w-3 rounded-full bg-gradient-to-tr from-[#0f766e] via-[#00d4a4] to-white" />

          {/* Tilted 3D water plane rings — pure GPU scale(), zero width/height layout thrash */}
          <div style={{ transform: 'perspective(800px) rotateX(52deg)' }}>
            <span className="rcc-ripple-outer absolute -left-[74px] -top-[74px] h-[148px] w-[148px] rounded-full border-2 border-[#0f766e] dark:border-[#00d4a4]" />
            <span className="rcc-ripple-inner absolute -left-[52px] -top-[52px] h-[104px] w-[104px] rounded-full border-[1.5px] border-[#00d4a4] dark:border-[#7cebcb]" />
          </div>
        </div>
      ))}
    </div>
  );
};
