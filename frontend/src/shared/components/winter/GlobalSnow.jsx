/**
 * Sitenin tamamını kaplayan sabit ASCII kar katmanı. WinterLayer temalı
 * sayfalarda bir kez mount ediyor; admin ve login'de, reduced motion
 * açıkken hiç mount edilmiyor (kaydırırken yerinde duran taneler kir gibi
 * görünürdü).
 *
 * Sayfa zeminlerinin üstünde, header ve çerez bandının altında. Okunurluk:
 * taneler küçük ve soluk; ince lacivert kontur beyaz bölümlerde de
 * seçilmelerini sağlıyor. Yakın katman görünüm alanının dibinde ince bir
 * kar yığını (. , : ;) bırakıyor. Sekme gizliyken döngü duruyor.
 */
import React, { useRef } from 'react';
import { SNOW_LAYERS, useAsciiSnow } from './snowEngine';

const MOBILE_MAX = 640;
export const GLOBAL_STROKE = 'rgba(11, 29, 56, 0.32)';

export function globalFlakeCount(width) {
  return width < MOBILE_MAX ? 45 : 110;
}

export default function GlobalSnow() {
  const canvasRef = useRef(null);

  useAsciiSnow(canvasRef, {
    count: globalFlakeCount,
    layers: SNOW_LAYERS,
    stroke: GLOBAL_STROKE,
    drift: true,
  });

  return (
    <div className="wt-snowfall" aria-hidden="true" data-testid="global-snow">
      <canvas ref={canvasRef} className="wt-snowfall__canvas" data-testid="global-snow-canvas" />
    </div>
  );
}
