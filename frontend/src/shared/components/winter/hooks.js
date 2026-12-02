/**
 * Kış katmanının küçük hook'ları. framer-motion'ın useReducedMotion'ı
 * tercihi modül düzeyinde bir kez okuyup önbelleğe alıyor; burada her mount
 * matchMedia'yı yeniden okuyor ve değişikliği dinliyor.
 */
import { useEffect, useState } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const reducedMotionQuery = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(REDUCED_MOTION_QUERY)
    : null;

export function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(() => {
    const query = reducedMotionQuery();
    return query ? query.matches : false;
  });

  useEffect(() => {
    const query = reducedMotionQuery();
    if (!query) return undefined;

    const update = () => setReduce(query.matches);
    update();

    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', update);
      return () => query.removeEventListener('change', update);
    }
    // Safari < 14
    query.addListener(update);
    return () => query.removeListener(update);
  }, []);

  return reduce;
}

/**
 * `clock()` değerini aralıkla yeniler. `interval` sabit ms ya da o anki
 * zamandan aralığı hesaplayan fonksiyon olabilir; null dönerse (ya da
 * `active` false ise) zamanlayıcı kurulmuyor, varsa durduruluyor. Böylece
 * çağıran taraf, örneğin sezon bitince saati kendi zamanına göre
 * kapatabiliyor. clock enjekte edilebilir: testler sabit saat verir.
 */
export function useClock(clock, interval, active = true) {
  const [now, setNow] = useState(() => clock());
  const ms = typeof interval === 'function' ? interval(now) : interval;
  const delay = active && ms != null ? ms : null;

  useEffect(() => {
    if (delay === null) return undefined;
    setNow(clock());
    const timer = setInterval(() => setNow(clock()), delay);
    return () => clearInterval(timer);
  }, [clock, delay]);

  return now;
}
