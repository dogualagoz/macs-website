const path = require('path');

// Sezon temasinin ezebildigi renk: rgb(var(--macs-<ad>, <varsayilan>) / alfa).
const themed = (name, fallback) => `rgb(var(--macs-${name}, ${fallback}) / <alpha-value>)`;

// content yolları bilerek mutlak: Tailwind v3 göreli glob'ları çalışma
// dizinine göre çözüyor ve webpack altında bu dizin her zaman frontend/
// olmuyor. Göreli bırakıldığında hiçbir dosya taranmıyor ve utility
// üretilmiyordu.
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    path.join(__dirname, 'src/**/*.{js,jsx,ts,tsx}'),
    path.join(__dirname, 'public/index.html'),
  ],
  theme: {
    extend: {
      // global.css :root token'lariyla ayni degerler.
      maxWidth: {
        container: '1200px',
      },
      colors: {
        // Kis sezonu (design/winter): renkler CSS degiskenine baglandi, varsayilan
        // degerler var() yedeginde ayni kaldi. styles/themes/winter.css yalniz
        // :root[data-theme="winter"] altinda degiskenleri eziyor; admin ve login
        // temasiz oldugu icin onlarin rengi degismiyor. Kanal bicimi ("R G B")
        // macs-accent/40 gibi opaklik eklerinin calismasi icin.
        macs: {
          // Birincil renk. 900 = --brand / --navy-900.
          navy: {
            DEFAULT: themed('navy-900', '7 19 43'),
            700: themed('navy-700', '26 35 51'),
            800: themed('navy-800', '10 26 58'),
            900: themed('navy-900', '7 19 43'),
          },
          // Projeler sayfasinin vurgu rengi (#F2317C merdiveni).
          accent: {
            DEFAULT: themed('accent', '242 49 124'),
             50: themed('accent-50', '253 242 247'),
            100: themed('accent-100', '250 227 238'),
            300: themed('accent-300', '221 132 168'),
            400: themed('accent-400', '242 49 124'),
            500: themed('accent-500', '242 49 124'),
            600: themed('accent-600', '166 58 101'),
            700: themed('accent-700', '142 55 90'),
            900: themed('accent-900', '83 38 56'),
          },
        },
      },
    },
  },
  plugins: [],
};
