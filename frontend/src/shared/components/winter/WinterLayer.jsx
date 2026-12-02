/**
 * Kış temasının anahtarı. <html data-theme="winter"> özniteliğini public
 * sayfalarda basıyor, admin ve login'de kaldırıyor; tema CSS'inin tamamı bu
 * özniteliğe bağlı. Yılbaşı penceresinde ayrıca data-newyear basıyor ve
 * pencere kapanınca kendisi kaldırıyor. Temalı sayfalarda site geneli ASCII
 * karı (GlobalSnow) bir kez mount ediyor. Konami kodunu da dinliyor.
 */
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useLocation } from 'react-router-dom';
import BinarySnow from './BinarySnow';
import GlobalSnow from './GlobalSnow';
import { usePrefersReducedMotion, useClock } from './hooks';
import { isNewYearSeason, isThemedPath } from './season';

const KONAMI = [
  'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
  'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
  'b', 'a',
];

// Yılbaşı penceresinin bitişini yakalamak için dakikada bir bakmak yeterli.
// Tek bir setTimeout(bitiş - şimdi) kurulamıyor: 24,8 günden uzun gecikme
// taşıyor ve zamanlayıcı hemen tetikleniyor.
const SEASON_CHECK_MS = 60 * 1000;

const isTypingTarget = (target) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

export default function WinterLayer({ clock = Date.now }) {
  const { pathname } = useLocation();
  const reduceMotion = usePrefersReducedMotion();
  const themed = isThemedPath(pathname);
  // Sezon bitince (ya da temasız sayfada) saat duruyor.
  const now = useClock(clock, (t) => (themed && isNewYearSeason(t) ? SEASON_CHECK_MS : null));
  const newYear = themed && isNewYearSeason(now);
  // Her tetiklemede yeni key: kar yağarken kod tekrar girilirse baştan başlar.
  const [snowKey, setSnowKey] = useState(0);

  // Layout effect: tema boyamadan önce basılsın, ilk karede lacivert
  // görünüp gece mavisine atlamasın.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (themed) {
      root.dataset.theme = 'winter';
    } else {
      delete root.dataset.theme;
    }
  }, [themed]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (newYear) {
      root.dataset.newyear = 'true';
    } else {
      delete root.dataset.newyear;
    }
  }, [newYear]);

  useEffect(
    () => () => {
      const root = document.documentElement;
      delete root.dataset.theme;
      delete root.dataset.newyear;
    },
    []
  );

  useEffect(() => {
    if (!themed || reduceMotion) {
      // /admin'e geçilince ya da hareket azaltılınca yarım kalan kar
      // sıfırlanıyor; geri dönüşte BinarySnow kendiliğinden yeniden başlamasın.
      setSnowKey(0);
      return undefined;
    }

    let progress = 0;
    const onKeyDown = (e) => {
      if (isTypingTarget(e.target)) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === KONAMI[progress]) {
        progress += 1;
        if (progress === KONAMI.length) {
          progress = 0;
          setSnowKey((k) => k + 1);
        }
      } else {
        progress = key === KONAMI[0] ? 1 : 0;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [themed, reduceMotion]);

  const endSnow = useCallback(() => setSnowKey(0), []);

  // Site geneli kar ve Konami karı yalnız temalı sayfada, hareket açıkken.
  if (!themed || reduceMotion) return null;
  return (
    <>
      <GlobalSnow />
      {snowKey !== 0 && <BinarySnow key={snowKey} onDone={endSnow} />}
    </>
  );
}

WinterLayer.propTypes = {
  clock: PropTypes.func,
};
