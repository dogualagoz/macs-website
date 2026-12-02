/**
 * ASCII kış sanatının ortak tezgâhı: hücre ızgarası, parça damgalama,
 * çam üreteci, hazır parçalar (hediye, kardan adam, kulübe, ren geyiği,
 * kızak, hilal) ve ızgarayı <pre> içinde basılacak parçalara bölme.
 *
 * Her hücre { ch, tone } taşıyor. Ton CSS sınıfına dönüşüyor
 * (`wt-art__<tone>`); renk ve parıltı CSS'te veriliyor. Yalnız ASCII
 * karakter kullanılıyor; satırlar <pre> içinde birebir hizalı.
 *
 * Her şey sabit tohumlu üreteçle kuruluyor: her yüklemede aynı resim.
 */

// Tek tek parlayan tonlar: her hücre ayrı span alıyor, gecikme sıraya göre.
export const ANIMATED_TONES = new Set([
  'twinkle',
  'star',
  'orn-a',
  'orn-r',
  'orn-g',
  'window',
  'smoke',
]);

export const ORNAMENT_TONES = ['orn-a', 'orn-r', 'orn-g'];

// Parça maskesindeki tek harfli ton kodları.
const TONE_CODES = {
  t: 'tree',
  k: 'trunk',
  w: 'snow',
  d: 'drift',
  y: 'sky',
  '*': 'twinkle',
  s: 'star',
  a: 'orn-a',
  r: 'orn-r',
  g: 'orn-g',
  R: 'gift-r',
  G: 'gift-g',
  A: 'gift-a',
  b: 'ribbon',
  m: 'snowman',
  c: 'carrot',
  h: 'cabin',
  l: 'window',
  f: 'smoke',
  M: 'moon',
  H: 'hill',
  _: 'ground',
  e: 'deer',
  S: 'sled',
};

// Maskede "x": boş ama opak hücre (arkadaki tepeyi örtüyor).
const OPAQUE = 'x';
// Opak boş hücrenin tonu: basılırken düz metin, serpiştirme ise üstüne düşmüyor.
export const VOID = 'void';

export function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

export function createGrid(width, height) {
  return Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({ ch: ' ', tone: '' }))
  );
}

export function setCell(grid, r, c, ch, tone) {
  if (r >= 0 && r < grid.length && c >= 0 && c < grid[r].length) grid[r][c] = { ch, tone };
}

export function writeText(grid, r, c, text, tone) {
  [...text].forEach((ch, i) => setCell(grid, r, c + i, ch, tone));
}

/**
 * Parçayı (r, c) sol üst köşesine basıyor. Maskesiz parçada her dolu
 * karakter `piece.tone` alıyor, boşluklar saydam. Maskede harf varsa o
 * hücrenin tonu koddan geliyor; "x" boş ama opak hücre.
 */
export function stamp(grid, r, c, piece) {
  piece.lines.forEach((line, i) => {
    const mask = piece.mask ? piece.mask[i] : '';
    [...line].forEach((ch, j) => {
      const code = mask[j] || ' ';
      if (code === OPAQUE) {
        setCell(grid, r + i, c + j, ' ', VOID);
        return;
      }
      if (ch === ' ') return;
      setCell(grid, r + i, c + j, ch, TONE_CODES[code] || piece.tone || '');
    });
  });
}

export const pieceWidth = (piece) => piece.lines[0].length;
export const pieceHeight = (piece) => piece.lines.length;

/**
 * Katlı çam. tiers: [[ilk yarı genişlik, satır sayısı], ...]. Her katın
 * son satırı dal ucu ("_"). Tepede yıldız, altta gövde. İç hücreler opak;
 * süsler tohumlu üreteçle, yan yana gelmeyecek şekilde serpiliyor.
 */
export function makePine({ tiers, seed = 1, density = 0.3, trunk = '|_|' }) {
  const rand = seeded(seed);
  const maxHalf = Math.max(...tiers.map(([h0, n]) => h0 + n - 1));
  const width = maxHalf * 2 + 1;
  const c = maxHalf;
  const lines = [];
  const blank = () => ({ line: Array(width).fill(' '), mask: Array(width).fill(' ') });

  const star = blank();
  star.line[c] = '*';
  star.mask[c] = 's';
  lines.push(star);

  let ornament = 0;
  tiers.forEach(([h0, n]) => {
    for (let j = 0; j < n; j += 1) {
      const row = blank();
      const half = h0 + j;
      const last = j === n - 1;
      row.line[c - half] = '/';
      row.mask[c - half] = 't';
      row.line[c + half] = '\\';
      row.mask[c + half] = 't';
      let prevOrnament = false;
      for (let x = c - half + 1; x < c + half; x += 1) {
        const roll = rand();
        // Dal ucu satırında süs seyrek: çizgi bölünmesin.
        if (!prevOrnament && roll < (last ? density / 2 : density)) {
          row.line[x] = ['o', 'o', '@', '*'][Math.floor(rand() * 4)];
          row.mask[x] = row.line[x] === '*' ? 'a' : ['a', 'r', 'g'][ornament % 3];
          ornament += 1;
          prevOrnament = true;
        } else if (last) {
          row.line[x] = '_';
          row.mask[x] = 't';
          prevOrnament = false;
        } else if (roll > 0.9) {
          // Dallarda kar kırıntısı.
          row.line[x] = rand() < 0.5 ? '.' : "'";
          row.mask[x] = 'w';
          prevOrnament = false;
        } else {
          row.mask[x] = OPAQUE;
          prevOrnament = false;
        }
      }
      lines.push(row);
    }
  });

  const stem = blank();
  const start = c - Math.floor(trunk.length / 2);
  [...trunk].forEach((ch, i) => {
    stem.line[start + i] = ch;
    stem.mask[start + i] = 'k';
  });
  lines.push(stem);

  return {
    lines: lines.map((row) => row.line.join('')),
    mask: lines.map((row) => row.mask.join('')),
    tone: 'tree',
  };
}

// Hazır çam boyları. Yükseklik yıldız ve gövde dahil.
export const PINE_SIZES = {
  tiny: [[1, 2], [2, 2]], // 6 satır
  small: [[1, 2], [2, 3]], // 7 satır
  medium: [[1, 2], [2, 3], [3, 3]], // 10 satır
  large: [[1, 3], [2, 3], [3, 4]], // 12 satır
  grand: [[1, 3], [2, 4], [3, 5]], // 14 satır
};

export const pine = (size, seed, density) =>
  makePine({ tiers: PINE_SIZES[size], seed, density, trunk: size === 'tiny' ? '|' : '|_|' });

export const GIFT_BIG = {
  lines: [' __\\/__ ', '|__||__|', '|  ||  |', '|__||__|'],
  mask: [' RRbbRR ', 'RRRbbRRR', 'RxxbbxxR', 'RRRbbRRR'],
};

export const GIFT_SMALL = {
  lines: [' _\\/_ ', '|_||_|', '|_||_|'],
  mask: [' GbbG ', 'GGbbGG', 'GGbbGG'],
};

export const GIFT_TALL = {
  lines: [' _\\/_ ', '|_||_|', '| || |', '|_||_|'],
  mask: [' AbbA ', 'AAbbAA', 'AxbbxA', 'AAbbAA'],
};

export const SNOWMAN = {
  lines: [
    '    ___    ',
    "  _|___|_  ",
    "   ('>')   ",
    ' \\_( ~ )_/ ',
    '  (  :  )  ',
    ' (   :   ) ',
    "  `-----'  ",
  ],
  mask: [
    '    kkk    ',
    '  kkkkkkk  ',
    '   mmcmm   ',
    ' kkmxRxmkk ',
    '  mxxcxxm  ',
    ' mxxxcxxxm ',
    '  mmmmmmm  ',
  ],
};

// Kulübe: kar kaplı çatı, iki satırlık yanan pencere, kapı. Baca sütun 13.
export const CABIN = {
  lines: [
    '            ___     ',
    '     _______| |__   ',
    "    /.'.'.'.'.'.'\\  ",
    '   /______________\\ ',
    '    | [##]  .--. |  ',
    '    | [##]  |  | |  ',
    '    |_______|__|_|  ',
  ],
  mask: [
    '            hhh     ',
    '     hhhhhhhhhhhh   ',
    '    hwwwwwwwwwwwwh  ',
    '   hhhhhhhhhhhhhhhh ',
    '    hxhllhxxhhhhxh  ',
    '    hxhllhxxhxxhxh  ',
    '    hhhhhhhhhhhhhh  ',
  ],
};
export const CABIN_CHIMNEY = 13;

// Bacadan yükselen duman: dipte ince, yukarıda genişleyip sağa kayıyor.
// Hücreler sırayla sönüp yanıyor. SMOKE_BASE: dip satırın baca sütunu.
export const SMOKE = {
  lines: ['  ( ) ', ' (  ) ', '( )   ', ' ~    '],
  tone: 'smoke',
};
export const SMOKE_BASE = 1;

export const REINDEER = {
  lines: ['   \\_\\ /_/     ', '     (o)_____  ', '      \\     )~ ', '       |\\  |\\  '],
  mask: ['   eeeeeee     ', '     eeeeeeee  ', '      exxxxxee ', '       ee  ee  '],
  tone: 'deer',
};

export const SLED = {
  lines: [' _\\/_ _\\/_  ', '|_||_||_||_|', '\\__________/', " '--------'~"],
  mask: [' GbbG RbbR  ', 'GGbbGGRRbbRR', 'SSSSSSSSSSSS', ' SSSSSSSSSSS'],
};

export const MOON = {
  lines: ["  _.-'", ' /  .-', '|  (  ', " \\  '-", '  `-._'],
  tone: 'moon',
};

/** Satırı ardışık aynı tonlu parçalara bölüyor; animasyonlu hücreler tek tek. */
export function gridRuns(cells) {
  let animatedIndex = 0;
  return cells.map((row) => {
    const runs = [];
    row.forEach(({ ch, tone: raw }) => {
      const tone = raw === VOID ? '' : raw;
      const prev = runs[runs.length - 1];
      if (ANIMATED_TONES.has(tone)) {
        runs.push({ text: ch, tone, index: animatedIndex });
        animatedIndex += 1;
      } else if (prev && prev.tone === tone && !ANIMATED_TONES.has(prev.tone)) {
        prev.text += ch;
      } else {
        runs.push({ text: ch, tone });
      }
    });
    return runs;
  });
}

export const gridText = (cells) => cells.map((row) => row.map((c) => c.ch).join('')).join('\n');

/**
 * Dolu hücrelerin yakınına düşmeden kar/yıldız serpiyor. `rows` aday
 * satırlar; tone fonksiyon olabilir (sıraya göre parlayan yıldız).
 */
export function sprinkle(grid, rand, { count, rows, chars, tone, near = 1, spread = 2 }) {
  const width = grid[0].length;
  const crowded = (r, c) => {
    for (let dr = -near; dr <= near; dr += 1) {
      for (let dc = -spread; dc <= spread; dc += 1) {
        const cell = grid[r + dr] && grid[r + dr][c + dc];
        if (cell && (cell.ch !== ' ' || cell.tone === VOID)) return true;
      }
    }
    return false;
  };
  let placed = 0;
  for (let tries = 0; placed < count && tries < count * 60; tries += 1) {
    const r = rows[Math.floor(rand() * rows.length)];
    const c = Math.floor(rand() * width);
    if (crowded(r, c)) continue;
    const ch = chars[Math.floor(rand() * chars.length)];
    setCell(grid, r, c, ch, typeof tone === 'function' ? tone(placed) : tone);
    placed += 1;
  }
  return placed;
}
