/**
 * Canvas'ta ASCII kar motoru (* . + ' ` o). Hero'nun yoğun katmanı ve
 * sitenin tamamını kaplayan sabit katman aynı motoru kullanıyor.
 *
 * Üç derinlik katmanı var; uzaktakiler küçük, soluk ve yavaş, yakındakiler
 * büyük, parlak ve hızlı. Her tane hafif bir sinüs salınımıyla süzülüyor.
 * İstenirse (`stroke`) her tanenin altına ince lacivert kontur çiziliyor:
 * beyaz bölümlerin üstünde de kar seçiliyor, koyu zeminde fark edilmiyor.
 *
 * İstenirse (`drift`) yakın katmandaki taneler görünüm alanının altına
 * birikiyor: sütun başına seviye tutuluyor, karakter seviyeyle büyüyor
 * (. , : ;) ve yavaşça eriyor. Seviye tavanlı; karede en fazla
 * genişlik / DRIFT_CELL kadar fazladan fillText.
 *
 * Maliyet: tek canvas, requestAnimationFrame. Sekme gizliyken (ve
 * `observe` açıksa canvas ekran dışındayken) döngü duruyor. DPR 2 ile
 * sınırlı. Reduced motion açıkken tek sabit kare çiziliyor, döngü yok.
 */
import { useEffect } from 'react';

const MAX_DPR = 2;

export const SNOW_FONT =
  'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

export const SNOW_CHARS = ['*', '.', '+', "'", '`', 'o'];

// Uzaktan yakına. share: tanelerin bu katmana düşen payı.
export const SNOW_LAYERS = [
  { share: 0.42, size: 10, alpha: [0.24, 0.4], speed: [10, 16], sway: [4, 9], color: '#bae6fd', chars: ['.', '.', "'", '`', 'o'] },
  { share: 0.36, size: 13, alpha: [0.42, 0.62], speed: [18, 26], sway: [7, 14], color: '#bae6fd', chars: ['+', '.', '*', "'"] },
  { share: 0.22, size: 17, alpha: [0.66, 0.88], speed: [30, 44], sway: [10, 20], color: '#e0f2fe', chars: ['*', '*', '+'] },
];

export const DRIFT_CELL = 8;
export const DRIFT_MAX = 5;
// Seviye -> karakter; 5. seviyede üst satıra da "'" basılıyor.
export const DRIFT_CHARS = ['', '.', ',', ':', ';', ';'];
const DRIFT_MELT_S = 1.6;
const DRIFT_COLOR = '#7dd3fc';

const between = ([min, max]) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function makeFlake(layers, layerIndex, width, height, anywhere) {
  const layer = layers[layerIndex];
  return {
    layer: layerIndex,
    char: pick(layer.chars),
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -layer.size,
    speed: between(layer.speed),
    sway: between(layer.sway),
    swaySpeed: 0.3 + Math.random() * 0.6,
    phase: Math.random() * Math.PI * 2,
    alpha: between(layer.alpha),
  };
}

/** Taneleri katmanlara paylaştırıyor; yakın katman en az bir tane alıyor. */
export function makeFlakes(count, width, height, layers = SNOW_LAYERS) {
  const flakes = [];
  layers.forEach((layer, index) => {
    const n = index === layers.length - 1
      ? Math.max(1, count - flakes.length)
      : Math.round(count * layer.share);
    for (let i = 0; i < n; i += 1) flakes.push(makeFlake(layers, index, width, height, true));
  });
  return flakes;
}

/** Yığın: sütun seviyeleri. Başta seyrek bir ince çizgi, sonra büyüyor. */
export function makeDrift(width) {
  const cols = Math.max(1, Math.ceil(width / DRIFT_CELL));
  const levels = new Uint8Array(cols);
  for (let i = 0; i < cols; i += 1) levels[i] = Math.random() < 0.45 ? 1 : 0;
  return levels;
}

/** Tane yere değdi: sütunu ve komşularını tavanı aşmadan yükseltiyor. */
export function landFlake(levels, x) {
  const col = Math.min(levels.length - 1, Math.max(0, Math.floor(x / DRIFT_CELL)));
  const bump = (i) => {
    if (i >= 0 && i < levels.length && levels[i] < DRIFT_MAX) levels[i] += 1;
  };
  bump(col);
  if (Math.random() < 0.5) bump(col - 1);
  if (Math.random() < 0.5) bump(col + 1);
}

export function meltDrift(levels) {
  const start = Math.floor(Math.random() * levels.length);
  for (let k = 0; k < levels.length; k += 1) {
    const i = (start + k) % levels.length;
    if (levels[i] > 1) {
      levels[i] -= 1;
      return;
    }
  }
}

function drawGlyph(ctx, ch, x, y, stroke) {
  if (stroke) ctx.strokeText(ch, x, y);
  ctx.fillText(ch, x, y);
}

function draw(ctx, state, opts) {
  const { flakes, width, height, drift } = state;
  const { layers, stroke } = opts;
  ctx.clearRect(0, 0, width, height);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
  }
  // Katman başına bir kez font/renk: fillText çağrıları arasında durum değişmesin.
  layers.forEach((layer, index) => {
    ctx.font = `${layer.size}px ${SNOW_FONT}`;
    ctx.fillStyle = layer.color;
    for (let i = 0; i < flakes.length; i += 1) {
      const f = flakes[i];
      if (f.layer !== index) continue;
      ctx.globalAlpha = f.alpha;
      drawGlyph(ctx, f.char, f.x + Math.sin(f.phase) * f.sway, f.y, stroke);
    }
  });

  if (drift) {
    // Yığın konturlu değil: orta buz mavisi iki zeminde de seçiliyor,
    // beyazın üstünde gri leke gibi durmuyor.
    ctx.font = `11px ${SNOW_FONT}`;
    ctx.fillStyle = DRIFT_COLOR;
    ctx.globalAlpha = 0.8;
    const base = height - 6;
    for (let i = 0; i < drift.length; i += 1) {
      const level = drift[i];
      if (!level) continue;
      const x = i * DRIFT_CELL + DRIFT_CELL / 2;
      ctx.fillText(DRIFT_CHARS[level], x, base);
      if (level === DRIFT_MAX) ctx.fillText("'", x, base - 9);
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * Motoru canvas'a bağlayan hook.
 * opts: { count(width) -> sayı, layers, stroke (renk ya da null),
 *         drift (bool), observe (IntersectionObserver ile ekran dışında dur),
 *         reduceMotion (tek sabit kare) }
 */
export function useAsciiSnow(canvasRef, opts) {
  const { count, layers = SNOW_LAYERS, stroke = null, drift = false, observe = false, reduceMotion = false } = opts;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return undefined;

    const options = { layers, stroke };
    const state = { width: 0, height: 0, flakes: [], drift: null };
    let frame = 0;
    let last = 0;
    let visible = true;
    let melt = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const resized = rect.width !== state.width;
      state.width = rect.width;
      state.height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.max(1, Math.round(state.width * dpr));
      canvas.height = Math.max(1, Math.round(state.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const target = count(state.width);
      if (state.flakes.length !== target) {
        state.flakes = makeFlakes(target, state.width, state.height, layers);
      }
      if (drift && !reduceMotion && (resized || !state.drift)) state.drift = makeDrift(state.width);
      // Canvas boyutu değişince içerik siliniyor; durağan modda yeniden çiz.
      if (reduceMotion) draw(ctx, state, options);
    };

    resize();

    let resizeObserver = null;
    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener('resize', resize);
    }

    const detachResize = () => {
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener('resize', resize);
    };

    if (reduceMotion) return detachResize;

    const nearest = layers.length - 1;
    const step = (ts) => {
      const dt = last ? Math.min((ts - last) / 1000, 0.05) : 0.016;
      last = ts;
      const { flakes, width, height } = state;
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.phase += f.swaySpeed * dt;
        f.y += f.speed * dt;
        if (f.y > height + layers[f.layer].size) {
          if (state.drift && f.layer >= nearest - 1) landFlake(state.drift, f.x);
          Object.assign(f, makeFlake(layers, f.layer, width, height, false));
        }
      }
      if (state.drift) {
        melt += dt;
        if (melt > DRIFT_MELT_S) {
          melt = 0;
          meltDrift(state.drift);
        }
      }
      draw(ctx, state, options);
      frame = requestAnimationFrame(step);
    };

    const start = () => {
      if (frame || document.hidden || !visible) return;
      last = 0;
      frame = requestAnimationFrame(step);
    };

    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };

    const onVisibility = () => (document.hidden ? stop() : start());

    let intersection = null;
    if (observe && typeof IntersectionObserver === 'function') {
      intersection = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
        else stop();
      });
      intersection.observe(canvas);
    }

    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      detachResize();
      if (intersection) intersection.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [canvasRef, count, layers, stroke, drift, observe, reduceMotion]);
}
