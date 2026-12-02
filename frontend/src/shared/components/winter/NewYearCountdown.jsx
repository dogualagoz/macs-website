/**
 * Hero'daki 2027 geri sayımı, küçük bir terminal penceresi olarak:
 * `$ countdown --until 2027` ve altında "#" ile çizilmiş büyük rakamlar.
 * 1 Ocak 2027 00:00 (İstanbul) gelince istem `$ echo "Mutlu Yıllar!"` oluyor,
 * çıktıda büyük 2027 duruyor; ziyaret başına bir kez ASCII havai fişek
 * patlıyor. Yılbaşı penceresi (7 Ocak 00:00) kapanınca hiçbir şey çizmiyor.
 *
 * Erişilebilirlik: görünen terminal aria-hidden; ekran okuyucu düz metni
 * okuyor. Sayaç saniyede bir değiştiği için aria-live kapalı; tek duyuru,
 * sabit duran canlı bölgeye yazılan "Mutlu Yıllar!".
 */
import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import AsciiFireworks, { FIREWORKS_MS } from './AsciiFireworks';
import { COLON_GLYPH, renderBigDigits } from './glyphs';
import { usePrefersReducedMotion, useClock } from './hooks';
import { countdownParts, hasNewYearArrived, isNewYearSeason } from './season';

export const FIREWORKS_STORAGE_KEY = 'macs-winter-fireworks-2027';

export const GREETING = 'Mutlu Yıllar!';

// sessionStorage gizli modda veya kapalıyken hata atabiliyor; o durumda
// havai fişek yine gösterilsin, "bir kez" garantisi sayfa ömrüyle sınırlı.
function claimFireworks() {
  try {
    if (window.sessionStorage.getItem(FIREWORKS_STORAGE_KEY)) return false;
    window.sessionStorage.setItem(FIREWORKS_STORAGE_KEY, '1');
  } catch (e) {
    // depolama yok: devam
  }
  return true;
}

// Sayarken saniyede bir; yılbaşı geldiyse pencerenin kapanışını yakalamak
// için dakikada bir bakmak yeterli. Pencere kapanınca saat duruyor.
const COUNTDOWN_TICK_MS = 1000;
const ARRIVED_TICK_MS = 60 * 1000;

function clockInterval(now) {
  if (!isNewYearSeason(now)) return null;
  return hasNewYearArrived(now) ? ARRIVED_TICK_MS : COUNTDOWN_TICK_MS;
}

/** "30 gün 8 saat 13 dakika 30 saniye" */
export function spokenCountdown(parts) {
  return parts.map((part) => `${Number(part.value)} ${part.label}`).join(' ');
}

const Big = ({ text, gap, className = '' }) => (
  <pre className={`wt-term__big ${className}`.trim()} data-testid="big-digits">
    {renderBigDigits(text, gap).join('\n')}
  </pre>
);

Big.propTypes = {
  text: PropTypes.string.isRequired,
  gap: PropTypes.number,
  className: PropTypes.string,
};

export default function NewYearCountdown({ clock = Date.now }) {
  const reduceMotion = usePrefersReducedMotion();
  const now = useClock(clock, clockInterval);
  const arrived = hasNewYearArrived(now);
  const open = isNewYearSeason(now);
  const [fireworks, setFireworks] = useState(false);

  useEffect(() => {
    if (arrived && open && !reduceMotion && claimFireworks()) setFireworks(true);
  }, [arrived, open, reduceMotion]);

  // Kaldırma ayrı effect'te: StrictMode effect'i iki kez çalıştırınca
  // ikinci claim false dönüyor, zamanlayıcı ilk turun cleanup'ında
  // silinseydi havai fişek canvas'ı ekranda kalırdı.
  useEffect(() => {
    if (!fireworks) return undefined;
    const timer = setTimeout(() => setFireworks(false), FIREWORKS_MS);
    return () => clearTimeout(timer);
  }, [fireworks]);

  if (!open) return null;

  const parts = countdownParts(now);
  const command = arrived ? `echo "${GREETING}"` : 'countdown --until 2027';

  return (
    <div
      className={`wt-newyear${reduceMotion ? ' wt-newyear--still' : ''}`}
      data-testid="newyear-countdown"
    >
      <p className="wt-sr-only" aria-live="polite">
        {arrived ? GREETING : ''}
      </p>

      <div className="wt-term">
        <div className="wt-term__bar" aria-hidden="true">
          <span className="wt-term__dot" />
          <span className="wt-term__dot" />
          <span className="wt-term__dot" />
          <span className="wt-term__title">macs@esogu: ~</span>
        </div>

        <div className="wt-term__body">
          <p className="wt-term__prompt" aria-hidden="true" data-testid="term-prompt">
            <span className="wt-term__ps1">$</span> {command}
            <span className="wt-term__cursor">█</span>
          </p>

          {arrived ? (
            <div className="wt-term__out" aria-hidden="true">
              <Big text="2027" gap={2} className="wt-term__big--year" />
              <span className="wt-term__compact wt-term__compact--year" data-testid="year-compact">
                2027
              </span>
            </div>
          ) : (
            <div className="wt-term__out" role="timer" aria-live="off" aria-atomic="true">
              <span className="wt-sr-only">{`2027'ye ${spokenCountdown(parts)} kaldı`}</span>
              <div className="wt-term__groups" aria-hidden="true" data-testid="countdown-digits">
                {parts.map((part, index) => (
                  <React.Fragment key={part.unit}>
                    {index > 0 && (
                      <span className="wt-term__big wt-term__colon" data-testid="countdown-colon">
                        {COLON_GLYPH.join('\n')}
                      </span>
                    )}
                    <div className="wt-term__group">
                      <Big text={part.value} />
                      <span className="wt-term__label">{part.label}</span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div className="wt-term__compact" aria-hidden="true" data-testid="countdown-compact">
                {parts.map((part, index) => (
                  <React.Fragment key={part.unit}>
                    {index > 0 && (
                      <span className="wt-term__compact-sep"> : </span>
                    )}
                    <div className="wt-term__compact-group">
                      <span className="wt-term__compact-val">{part.value}</span>
                      <span className="wt-term__label">{part.label}</span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {fireworks && <AsciiFireworks />}
    </div>
  );
}

NewYearCountdown.propTypes = {
  clock: PropTypes.func,
};
