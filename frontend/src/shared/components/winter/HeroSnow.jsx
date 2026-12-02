/**
 * Hero'nun yoğun ön plan karı. Sitenin tamamını kaplayan GlobalSnow zaten
 * hero'nun üstünde de yağıyor; bu katman ondan bir boy büyük ve daha sık
 * taneler ekliyor, hero'yu kar fırtınası gibi gösteriyor. Motor ortak
 * (snowEngine). Hero ekran dışındayken döngü duruyor. Reduced motion
 * açıkken tek bir sabit kare çiziliyor, döngü kurulmuyor.
 */
import React, { useRef } from 'react';
import { usePrefersReducedMotion } from './hooks';
import { SNOW_FONT, makeFlakes, useAsciiSnow } from './snowEngine';

const MOBILE_MAX = 640;

export { SNOW_FONT, makeFlakes };

// Uzaktan yakına; GlobalSnow katmanlarından bir boy büyük ve daha parlak.
export const SNOW_LAYERS = [
  { share: 0.36, size: 11, alpha: [0.28, 0.45], speed: [12, 18], sway: [5, 10], color: '#bae6fd', chars: ['.', '.', "'", '`', 'o'] },
  { share: 0.38, size: 15, alpha: [0.45, 0.68], speed: [20, 30], sway: [8, 15], color: '#bae6fd', chars: ['+', '.', '*', "'"] },
  { share: 0.26, size: 20, alpha: [0.7, 0.92], speed: [34, 48], sway: [12, 22], color: '#e0f2fe', chars: ['*', '*', '+'] },
];

export function flakeCount(width) {
  return width < MOBILE_MAX ? 40 : 95;
}

export default function HeroSnow() {
  const reduceMotion = usePrefersReducedMotion();
  const canvasRef = useRef(null);

  useAsciiSnow(canvasRef, {
    count: flakeCount,
    layers: SNOW_LAYERS,
    observe: true,
    reduceMotion,
  });

  return (
    <div className="wt-hero" aria-hidden="true" data-testid="hero-snow">
      <canvas ref={canvasRef} className="wt-hero__snow" data-testid="hero-snow-canvas" />
    </div>
  );
}
