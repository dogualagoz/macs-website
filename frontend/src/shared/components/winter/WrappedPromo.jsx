/**
 * Hero'da kardeş site ESOGÜ Wrapped 2026 için küçük bir "pencere": kart
 * MACS'in kış görünümünü değil, tanıttığı sitenin kendi kimliğini taşıyor.
 * Sıcak gece siyahı zemin, film greni, köşeden geçen yanardöner şerit,
 * Archivo Expanded başlık ve somon hap düğme. Kartın tamamı tek bağlantı,
 * yeni sekmede açılıyor.
 *
 * Hikâye 12 Aralık 2026 20:00'de (İstanbul) herkese açılıyor. Öncesinde
 * kart yükleme sayfasına, sonrasında hikâyenin kendisine gidiyor. Açılışa
 * kadar saat dakikada bir bakıyor; açılıştan sonra duruyor.
 */
import React, { useId } from 'react';
import PropTypes from 'prop-types';
import { useClock } from './hooks';
import { hasWrappedLaunched } from './season';

export const WRAPPED_URL = 'https://esogunedinliyor.macsclub.com.tr/';
export const WRAPPED_UPLOAD_URL = 'https://esogunedinliyor.macsclub.com.tr/yukle';
export const WRAPPED_TITLE = 'ESOGÜ ne dinliyor? · Wrapped 2026';

export const WRAPPED_COPY = {
  before: {
    text: "Kampüsün müzik yılı 12 Aralık 20:00'de açılıyor",
    cta: "Wrapped'ını yükle",
    href: WRAPPED_UPLOAD_URL,
    play: false,
  },
  after: {
    text: 'Kampüsün müzik yılı tek hikâyede',
    cta: 'Hikâyeyi gör',
    href: WRAPPED_URL,
    play: true,
  },
};

const LAUNCH_CHECK_MS = 60 * 1000;

const clockInterval = (now) => (hasWrappedLaunched(now) ? null : LAUNCH_CHECK_MS);

// Sitenin şeridiyle aynı eğri; katmanlar dıştan içe kırmızıdan beyaza.
const RIBBON_PATH = 'M-80 300 C 20 150, 140 230, 230 140 S 380 30, 460 70 S 600 20, 700 -40';
const RIBBON_STROKES = [
  { color: '#c7303f', opacity: 0.85, width: 170 },
  { color: '#ff7a52', opacity: 0.9, width: 136 },
  { color: '#35ec86', opacity: 0.95, width: 102 },
  { color: '#2fcaf5', opacity: 1, width: 73.1 },
  { color: '#5c6cff', opacity: 1, width: 45.9 },
  { color: '#e4ecff', opacity: 0.95, width: 17 },
];

/** useId ":r0:" gibi değerler veriyor; url(#...) içinde güvenli hale getir. */
export const ribbonFilterId = (reactId) =>
  `wt-wrapped-blur-${String(reactId).replace(/[^A-Za-z0-9_-]/g, '')}`;

function WrappedRibbon() {
  const filterId = ribbonFilterId(useId());
  return (
    <span className="wt-wrapped__ribbon" aria-hidden="true">
      <svg
        className="wt-wrapped__ribbon-svg"
        viewBox="0 0 600 300"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <defs>
          <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
        </defs>
        <g filter={`url(#${filterId})`} fill="none" strokeLinecap="round">
          {RIBBON_STROKES.map((stroke) => (
            <path
              key={stroke.color}
              d={RIBBON_PATH}
              stroke={stroke.color}
              strokeOpacity={stroke.opacity}
              strokeWidth={stroke.width}
            />
          ))}
        </g>
      </svg>
    </span>
  );
}

export default function WrappedPromo({ clock = Date.now }) {
  const now = useClock(clock, clockInterval);
  const copy = hasWrappedLaunched(now) ? WRAPPED_COPY.after : WRAPPED_COPY.before;

  return (
    <div className="wt-wrapped-wrap">
      <a
        className="wt-wrapped"
        href={copy.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${WRAPPED_TITLE}. ${copy.text}. ${copy.cta} (yeni sekmede açılır)`}
        data-testid="wrapped-promo"
      >
        <WrappedRibbon />
        <span className="wt-wrapped__body">
          <span className="wt-wrapped__brand">
            <span className="wt-wrapped__brand-name">esogunedinliyor</span>
            <span className="wt-wrapped__brand-by">by macs</span>
          </span>
          <span className="wt-wrapped__title">
            <span className="wt-wrapped__title-line">ESOGÜ</span>{' '}
            <span className="wt-wrapped__title-line">ne dinliyor?</span>
          </span>
          <span className="wt-wrapped__text">{copy.text}</span>
        </span>
        <span className="wt-wrapped__cta">
          {copy.play && (
            <svg
              className="wt-wrapped__play"
              viewBox="0 0 10 12"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M1 1.2v9.6a.6.6 0 0 0 .92.5l7.4-4.8a.6.6 0 0 0 0-1L1.92.7A.6.6 0 0 0 1 1.2Z" />
            </svg>
          )}
          {copy.cta}
        </span>
      </a>
    </div>
  );
}

WrappedPromo.propTypes = {
  clock: PropTypes.func,
};
