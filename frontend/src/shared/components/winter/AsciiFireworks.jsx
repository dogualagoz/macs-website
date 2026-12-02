/**
 * Yılbaşı anının ASCII havai fişekleri: birkaç patlama, her biri * + . o
 * karakterlerinden halka hâlinde açılıp sönüyor. Bir kez oynuyor;
 * NewYearCountdown FIREWORKS_MS sonra bileşeni kaldırıyor. Reduced motion
 * açıkken hiç mount edilmiyor.
 */
import React, { useEffect, useRef } from 'react';
import { SNOW_FONT } from './HeroSnow';

const MAX_DPR = 2;
const SPARKS = 22;
const BURST_LIFE_S = 1.7;

// x/y: görünür alanın oranı; at: başlama saniyesi.
// Patlamalar hero metninin iki yanında; başlığın üstüne düşmüyor.
export const BURSTS = [
  { x: 0.18, y: 0.3, at: 0.0, color: '#fbbf24' },
  { x: 0.82, y: 0.24, at: 0.45, color: '#e0f2fe' },
  { x: 0.12, y: 0.58, at: 0.95, color: '#bae6fd' },
  { x: 0.86, y: 0.52, at: 1.4, color: '#fbbf24' },
  { x: 0.26, y: 0.16, at: 1.85, color: '#e0f2fe' },
];

export const FIREWORKS_MS =
  Math.ceil((Math.max(...BURSTS.map((b) => b.at)) + BURST_LIFE_S) * 1000) + 200;

/** Kıvılcımın yaşına (0..1) göre karakteri: önce yıldız, sonra küçülüyor. */
export function sparkChar(age) {
  if (age < 0.3) return '*';
  if (age < 0.6) return '+';
  return '.';
}

function makeSparks() {
  return BURSTS.map((burst) =>
    Array.from({ length: SPARKS }, (_, i) => {
      const angle = (i / SPARKS) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const speed = 90 + Math.random() * 60;
      return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
    })
  );
}

export default function AsciiFireworks() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return undefined;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 16px ${SNOW_FONT}`;

    const sparks = makeSparks();
    // Dar ekranda halka küçülüyor.
    const scale = Math.min(1, width / 900);
    let frame = 0;
    let startTs = 0;

    const step = (ts) => {
      if (!startTs) startTs = ts;
      const t = (ts - startTs) / 1000;
      ctx.clearRect(0, 0, width, height);
      let alive = false;

      BURSTS.forEach((burst, b) => {
        const local = t - burst.at;
        if (local < 0) {
          alive = true;
          return;
        }
        const age = local / BURST_LIFE_S;
        if (age >= 1) return;
        alive = true;
        const cx = burst.x * width;
        const cy = burst.y * height;
        ctx.fillStyle = burst.color;

        if (age < 0.12) {
          ctx.globalAlpha = 1 - age / 0.12;
          ctx.fillText('o', cx, cy);
        }
        // Yavaşlayan açılma: 1 - (1 - age)^3, hafif yerçekimi.
        const spread = (1 - (1 - age) ** 3) * scale;
        const fall = 40 * age * age;
        ctx.globalAlpha = (1 - age) ** 1.4;
        const ch = sparkChar(age);
        sparks[b].forEach((s) => {
          ctx.fillText(ch, cx + s.vx * spread, cy + s.vy * spread + fall);
        });
      });

      ctx.globalAlpha = 1;
      frame = alive ? requestAnimationFrame(step) : 0;
    };

    frame = requestAnimationFrame(step);
    return () => {
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="wt-fireworks"
      aria-hidden="true"
      data-testid="ascii-fireworks"
    />
  );
}
