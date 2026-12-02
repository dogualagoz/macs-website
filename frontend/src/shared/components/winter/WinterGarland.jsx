/**
 * Header'ın alt kenarından sarkan ASCII süs zinciri:
 *
 *   *~-._.-~*~-._.-~*
 *       o       @
 *
 * Header'ın içinde, mutlak konumlu (top: 100%, left/right: 0): her iki
 * header hâlinde (tam genişlik bar ve kaydırınca "pill") genişliği header
 * kutusundan alıyor, kendisi hesaplamıyor. Desen ekrana sığan tam dönem
 * sayısı kadar basılıyor, kalan birkaç piksel harf aralığına dağıtılıyor:
 * zincir iki uçta da '*' ile header kenarına tam oturuyor.
 *
 * Yıldızlar kehribar, süsler kehribar/kırmızı/yeşil; sırayla parlıyor.
 * Temasız yolda (admin, login) hiçbir şey basmıyor.
 */
import React, { useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import AsciiArt from './AsciiArt';
import { ORNAMENT_TONES, createGrid, gridRuns, setCell } from './art';
import { isThemedPath } from './season';

export const GARLAND_PERIOD = '*~-._.-~';
// Dönemin en alçak noktası: süs bunun altına asılıyor.
const DIP = GARLAND_PERIOD.indexOf('_');
const BULBS = ['o', '@', 'o', '*'];
const PROBE = '~~~~~~~~~~';
// Ölçüm yapılamazsa (jsdom, ilk kare) makul bir uzunluk.
export const FALLBACK_PERIODS = 16;

/** n dönemlik zincir: 2 satır, n * dönem + 1 sütun, iki uç '*'. */
export function buildGarland(periods) {
  const width = periods * GARLAND_PERIOD.length + 1;
  const grid = createGrid(width, 2);
  for (let c = 0; c < width; c += 1) {
    const ch = GARLAND_PERIOD[c % GARLAND_PERIOD.length];
    setCell(grid, 0, c, ch, ch === '*' ? 'star' : 'wire');
  }
  for (let k = 0; k < periods; k += 1) {
    setCell(grid, 1, k * GARLAND_PERIOD.length + DIP, BULBS[k % BULBS.length], ORNAMENT_TONES[k % ORNAMENT_TONES.length]);
  }
  return grid;
}

/** Genişliğe sığan dönem sayısı ve tam oturtmak için harf aralığı. */
export function fitGarland(width, charWidth) {
  if (!(width > 0) || !(charWidth > 0)) return null;
  const periods = Math.max(1, Math.floor((width - charWidth) / (GARLAND_PERIOD.length * charWidth)));
  const chars = periods * GARLAND_PERIOD.length + 1;
  return { periods, spacing: Math.max(0, (width - chars * charWidth) / chars) };
}

export default function WinterGarland() {
  const { pathname } = useLocation();
  const themed = isThemedPath(pathname);
  const boxRef = useRef(null);
  const probeRef = useRef(null);
  const [fit, setFit] = useState({ periods: FALLBACK_PERIODS, spacing: 0 });

  useLayoutEffect(() => {
    const box = boxRef.current;
    const probe = probeRef.current;
    if (!box || !probe) return undefined;

    const measure = () => {
      const next = fitGarland(box.clientWidth, probe.getBoundingClientRect().width / PROBE.length);
      if (!next) return;
      setFit((prev) =>
        prev.periods === next.periods && Math.abs(prev.spacing - next.spacing) < 0.05 ? prev : next
      );
    };

    measure();
    if (typeof ResizeObserver !== 'function') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [themed]);

  if (!themed) return null;

  return (
    <div ref={boxRef} className="wt-garland" aria-hidden="true" data-testid="winter-garland">
      <span ref={probeRef} className="wt-garland__probe">
        {PROBE}
      </span>
      <AsciiArt
        runs={gridRuns(buildGarland(fit.periods))}
        className="wt-garland__art"
        testId="winter-garland-art"
        style={{ letterSpacing: `${fit.spacing.toFixed(3)}px` }}
      />
    </div>
  );
}
