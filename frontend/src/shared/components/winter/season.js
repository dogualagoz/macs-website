/**
 * Kış sezonu takvimi ve tema kapsamı. Saf fonksiyonlar: `now` dışarıdan
 * veriliyor (Date ya da epoch ms), testler saati sabitleyebiliyor.
 *
 * Yılbaşı parçaları (terminal geri sayımı, ASCII havai fişek) 7 Ocak 2027
 * 00:00 Europe/Istanbul'da kendiliğinden kalkıyor. Sezonun
 * başlangıcı branch'in yayına alınmasıyla belirleniyor; o tarihten önceki
 * her an yılbaşı sezonu sayılıyor.
 */

// Türkiye 2016'dan beri sabit UTC+3; yaz saati yok.
export const NEW_YEAR_AT = Date.parse('2027-01-01T00:00:00+03:00');
export const NEW_YEAR_SEASON_END = Date.parse('2027-01-07T00:00:00+03:00');

const toMs = (now) => (now instanceof Date ? now.getTime() : Number(now));

export function isNewYearSeason(now = Date.now()) {
  return toMs(now) < NEW_YEAR_SEASON_END;
}

export function hasNewYearArrived(now = Date.now()) {
  return toMs(now) >= NEW_YEAR_AT;
}

// ESOGÜ Wrapped 2026 hikâyesi bu anda herkese açılıyor (hero promosu).
export const WRAPPED_LAUNCH_AT = Date.parse('2026-12-12T20:00:00+03:00');

export function hasWrappedLaunched(now = Date.now()) {
  return toMs(now) >= WRAPPED_LAUNCH_AT;
}

const pad = (value) => String(value).padStart(2, '0');

/**
 * Yılbaşına kalan süre, gün/saat/dakika/saniye parçaları. Saniye yukarı
 * yuvarlanıyor: son yarım saniyede sayaç 00:00:00:00 gösterip beklemiyor.
 */
export function countdownParts(now = Date.now()) {
  const left = Math.max(0, NEW_YEAR_AT - toMs(now));
  const total = Math.ceil(left / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  return [
    { unit: 'days', label: 'gün', value: pad(days) },
    { unit: 'hours', label: 'saat', value: pad(hours) },
    { unit: 'minutes', label: 'dakika', value: pad(minutes) },
    { unit: 'seconds', label: 'saniye', value: pad(seconds) },
  ];
}

/** "dd:hh:mm:ss" */
export function formatCountdown(now = Date.now()) {
  return countdownParts(now)
    .map((part) => part.value)
    .join(':');
}

// Admin ve login temasız. Eşleme analytics.js'teki isUntrackedPath ile aynı:
// React Router yolları çözülmüş (decode) hâliyle ve büyük/küçük harf
// duyarsız eşliyor (/%61dmin ve /Admin de paneli açıyor), kontrol de öyle.
// Segment sınırı aranıyor: /administrasyon ve /login-help panel değil,
// public 404'e düşüyor, temalı kalmalı.
const UNTHEMED_PATH = /^\/(admin|login)(\/|$)/i;

export function isThemedPath(pathname = '/') {
  let path = String(pathname || '').split(/[?#]/)[0];
  try {
    path = decodeURI(path);
  } catch {
    // Bozuk kaçış dizisi: ham yol denenir.
  }
  return !UNTHEMED_PATH.test(path);
}
