/**
 * Sayfa başlıklarının kış süsleri. Üç parça:
 *
 * - AsciiPageDecor: hero bandının içinde, mutlak konumlu ASCII çam
 *   kümeleri (yıldızlı, süslü çamlar, hediye yığını, kardan adam) ve altta
 *   kar çizgisi. Sayfa bantlarında çamlar en fazla 12 satır; ana sayfa
 *   hero'sunda 14. Yerleşimler:
 *     right  sola hizalı başlık: küme sağda (Etkinlikler, Ekibimiz,
 *            Sponsorluk, proje detayı)
 *     flank  ortalı başlık: iki yanda birer küme (Hakkımızda, Projeler)
 *     ground sağda kart olan hero: alt kenar boyunca alçak çam sırası
 *            (etkinlik detayı)
 *     hero   ana sayfa: iki kenarda büyük çamlar
 *   Yalnız geniş ekranda (CSS); dar ekranda yer yok, gizli.
 * - AsciiSnowCap: başlığın hemen üstünde kar kapağı. Geniş ekranda tek
 *   satır (.:*~*:.), dar ekranda üç küçük çamlık sıra.
 * - AsciiDivider: bölüm arası ortalı kar/çam çizgisi; açık zeminde
 *   `tone="light"` ile lacivert tonlarda.
 *
 * Hepsi dekoratif (aria-hidden, pointer-events: none) ve temasız yolda
 * (admin, login) hiçbir şey basmıyor.
 */
import React from 'react';
import PropTypes from 'prop-types';
import { useLocation } from 'react-router-dom';
import AsciiArt from './AsciiArt';
import {
  GIFT_BIG,
  GIFT_SMALL,
  GIFT_TALL,
  SNOWMAN,
  createGrid,
  gridRuns,
  pieceHeight,
  pieceWidth,
  pine,
  seeded,
  setCell,
  sprinkle,
  stamp,
} from './art';
import { isThemedPath } from './season';

const SNOW_PATTERN = '.:*~*:._';

/** Kar çizgisi: desen tekrarı; her ikinci '*' parlıyor. */
function snowLine(grid, row, from = 0, to = grid[0].length) {
  let stars = 0;
  for (let c = from; c < to; c += 1) {
    const ch = SNOW_PATTERN[c % SNOW_PATTERN.length];
    let tone = 'drift';
    if (ch === '*') {
      tone = stars % 2 === 0 ? 'twinkle' : 'snow';
      stars += 1;
    }
    setCell(grid, row, c, ch, tone);
  }
}

// Çamların üstünde yıldızlı gökyüzü satırları.
const SKY_ROWS = 4;

/**
 * Parçaları yan yana dizip ortak zemine oturtuyor. items: [parça, boşluk]
 * çiftleri; en yüksek parça + gökyüzü grid yüksekliğini belirliyor, altta
 * kar çizgisi. Gökyüzü ve çamların arası tohumlu üreteçle yıldız/kar.
 */
function compose(items, seed = 7) {
  const height = Math.max(...items.map(([piece]) => pieceHeight(piece))) + 1 + SKY_ROWS;
  const width = items.reduce((sum, [piece, gap = 0]) => sum + pieceWidth(piece) + gap, 0);
  const grid = createGrid(width, height);
  let col = 0;
  items.forEach(([piece, gap = 0]) => {
    stamp(grid, height - 1 - pieceHeight(piece), col, piece);
    col += pieceWidth(piece) + gap;
  });
  snowLine(grid, height - 1);
  sprinkle(grid, seeded(seed), {
    count: Math.round(width / 3),
    rows: Array.from({ length: height - 4 }, (_, r) => r),
    chars: ['.', '.', "'", '*', '+', '`'],
    tone: (i) => (i % 3 === 0 ? 'twinkle' : 'sky'),
    near: 0,
    spread: 1,
  });
  return grid;
}

export const DECOR_GRIDS = {
  right: [
    ['right', compose([[SNOWMAN, 1], [pine('large', 3, 0.32), 1], [GIFT_BIG, 0], [GIFT_SMALL, 1], [pine('medium', 7, 0.3), 1], [pine('small', 5, 0.3)]], 26)],
  ],
  flank: [
    ['left', compose([[pine('small', 21, 0.3), 1], [pine('large', 17, 0.3), 0], [GIFT_TALL, 0]], 39)],
    ['right', compose([[GIFT_SMALL, 0], [pine('large', 29, 0.32), 1], [pine('medium', 23, 0.3)]], 52)],
  ],
  ground: [
    ['right', compose([[pine('tiny', 2, 0.3), 1], [pine('small', 31, 0.3), 1], [GIFT_SMALL, 1], [pine('medium', 37, 0.3), 0], [GIFT_TALL, 1], [pine('small', 41, 0.3), 1], [pine('tiny', 43, 0.3)]], 65)],
  ],
  hero: [
    ['left', compose([[pine('grand', 47, 0.32), 0], [GIFT_BIG, 1], [pine('large', 53, 0.3)]], 78)],
    ['right', compose([[pine('medium', 59, 0.3), 1], [SNOWMAN, 0], [pine('grand', 61, 0.32)]], 91)],
  ],
};

const DECOR_RUNS = Object.fromEntries(
  Object.entries(DECOR_GRIDS).map(([layout, parts]) => [
    layout,
    parts.map(([side, grid]) => [side, gridRuns(grid)]),
  ])
);

export const DECOR_LAYOUTS = Object.keys(DECOR_GRIDS);

function useThemed() {
  const { pathname } = useLocation();
  return isThemedPath(pathname);
}

export default function AsciiPageDecor({ layout = 'right', top = false }) {
  const themed = useThemed();
  if (!themed) return null;
  const parts = DECOR_RUNS[layout] || DECOR_RUNS.right;
  // top: süs bandın yalnız üst kısmında (başlık hizası), altındaki kartlara inmiyor.
  return (
    <div
      className={`wt-decor wt-decor--${layout}${top ? ' wt-decor--top' : ''}`}
      aria-hidden="true"
      data-testid="ascii-page-decor"
    >
      {parts.map(([side, runs]) => (
        <AsciiArt key={side} runs={runs} className={`wt-decor__art wt-decor__art--${side}`} />
      ))}
    </div>
  );
}

AsciiPageDecor.propTypes = {
  layout: PropTypes.oneOf(['right', 'flank', 'ground', 'hero']),
  top: PropTypes.bool,
};

// Kar kapağı -----------------------------------------------------------------

const MINI_TREES = [
  { lines: ['  *  ', ' /o\\ ', '/_*_\\'], mask: ['  s  ', ' tat ', 'ttatt'] },
  { lines: ['  *  ', ' /@\\ ', '/_o_\\'], mask: ['  s  ', ' trt ', 'ttgtt'] },
  { lines: ['  *  ', ' /o\\ ', '/_*_\\'], mask: ['  s  ', ' tgt ', 'ttatt'] },
];

// Ayraçta beş çam: kenardakiler küçük süslü, ortadaki kırmızı/yeşil.
const DIVIDER_TREES = [
  MINI_TREES[2],
  MINI_TREES[0],
  MINI_TREES[1],
  MINI_TREES[0],
  MINI_TREES[2],
];

export function buildCapLine() {
  // Tek genişlik: ortadaki sütun desende '*' konumuna düşüyor.
  const width = 37;
  const grid = createGrid(width, 1);
  snowLine(grid, 0);
  setCell(grid, 0, Math.floor(width / 2), '*', 'star');
  return grid;
}

/** Üç küçük çam ve altında kar çizgisi; `gap` çamlar arası boşluk. */
export function buildMiniTrees(gap = 1, trees = MINI_TREES) {
  const width = trees.length * 5 + (trees.length - 1) * gap + 2;
  const grid = createGrid(width, 4);
  trees.forEach((tree, i) => stamp(grid, 0, 1 + i * (5 + gap), tree));
  snowLine(grid, 3);
  return grid;
}

const CAP_LINE_RUNS = gridRuns(buildCapLine());
const CAP_TREES_RUNS = gridRuns(buildMiniTrees(1));

export function AsciiSnowCap({ align = 'left' }) {
  const themed = useThemed();
  if (!themed) return null;
  return (
    <div className={`wt-snowcap wt-snowcap--${align}`} aria-hidden="true" data-testid="ascii-snowcap">
      <AsciiArt runs={CAP_LINE_RUNS} className="wt-snowcap__line" />
      <AsciiArt runs={CAP_TREES_RUNS} className="wt-snowcap__trees" />
    </div>
  );
}

AsciiSnowCap.propTypes = {
  align: PropTypes.oneOf(['left', 'center']),
};

// Bölüm ayracı ---------------------------------------------------------------

export function buildDivider(side = 24) {
  const trees = buildMiniTrees(1, DIVIDER_TREES);
  const treeWidth = trees[0].length;
  const width = side * 2 + treeWidth;
  const grid = createGrid(width, trees.length);
  snowLine(grid, trees.length - 1);
  trees.forEach((row, r) =>
    row.forEach((cell, c) => {
      // Son satır (kar çizgisi) ayracın kendi çizgisiyle kesintisiz.
      if (cell.ch !== ' ' && r < trees.length - 1) setCell(grid, r, side + c, cell.ch, cell.tone);
    })
  );
  return grid;
}

const DIVIDER_RUNS = gridRuns(buildDivider());

export function AsciiDivider({ tone = 'dark' }) {
  const themed = useThemed();
  if (!themed) return null;
  return (
    <div className={`wt-divider wt-divider--${tone}`} aria-hidden="true" data-testid="ascii-divider">
      <AsciiArt runs={DIVIDER_RUNS} className={`wt-divider__art${tone === 'light' ? ' wt-art--light' : ''}`} />
    </div>
  );
}

AsciiDivider.propTypes = {
  tone: PropTypes.oneOf(['dark', 'light']),
};
