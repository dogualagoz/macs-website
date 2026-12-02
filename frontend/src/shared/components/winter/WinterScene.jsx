/**
 * Footer'ın üstünde geniş ASCII kış manzarası: hilal ay, yıldızlı ve karlı
 * gökyüzü, arkada karlı tepeler; önde altı çam, bacası tüten ve penceresi
 * yanan bir kulübe, hediye yığınları, kardan adam, kızak çeken ren geyiği.
 * Tamamen dekoratif; ekran okuyucuya okunmuyor, tıklamaları engellemiyor.
 *
 * Sahne elle yerleştirilmiş parçalardan bir kez kuruluyor; gökyüzündeki
 * kar sabit tohumlu üreteçle serpiliyor, her yüklemede aynı resim. Ortası
 * (en zengin kısım) dar ekranda görünen kısım; kenarlar CSS'te kırpılıyor.
 */
import React from 'react';
import AsciiArt from './AsciiArt';
import {
  CABIN,
  CABIN_CHIMNEY,
  GIFT_BIG,
  GIFT_SMALL,
  GIFT_TALL,
  MOON,
  REINDEER,
  SLED,
  SMOKE,
  SMOKE_BASE,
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
  writeText,
} from './art';

export const SCENE_WIDTH = 168;
export const SCENE_HEIGHT = 19;
// Nesnelerin son satırı bu satıra oturuyor; zemin çizgisini örtüyorlar.
export const GROUND = 16;

// Tepeler: [satır, sütun, metin]. Sol tepe ~30'da, sağ tepe ~130'da doruk;
// sol tepenin inişi kulübenin arkasında kalıyor.
const HILLS = [
  [8, 26, '_.-~~~~-._'],
  [9, 19, "_.-''"],
  [9, 36, "''-._"],
  [10, 12, "__.-''"],
  [11, 4, "__.--''"],
  [12, 0, "--'"],
  [7, 126, '_.-~~-._'],
  [8, 120, "_.-''"],
  [8, 134, "''-._"],
  [9, 113, "__.-''"],
  [9, 139, "''-.__"],
  [10, 106, "__.-''"],
  [10, 145, "''-.__"],
  [11, 151, "''-.__"],
  [12, 157, "''--.__"],
];

// [boy, orta sütun, tohum]
const PINES = [
  ['small', 8, 5],
  ['medium', 21, 11],
  ['tiny', 52, 2],
  ['grand', 84, 3],
  ['large', 123, 7],
  ['tiny', 163, 13],
];

function placeOnGround(grid, piece, col) {
  stamp(grid, GROUND - pieceHeight(piece) + 1, col, piece);
}

export function buildScene() {
  const rand = seeded(20270101);
  const grid = createGrid(SCENE_WIDTH, SCENE_HEIGHT);

  HILLS.forEach(([r, c, text]) => writeText(grid, r, c, text, 'hill'));
  for (let c = 0; c < SCENE_WIDTH; c += 1) setCell(grid, GROUND, c, '_', 'ground');

  stamp(grid, 1, 14, MOON);

  // Kulübe ve bacasından yükselen duman.
  const cabinCol = 29;
  const cabinTop = GROUND - pieceHeight(CABIN) + 1;
  placeOnGround(grid, CABIN, cabinCol);
  stamp(grid, cabinTop - pieceHeight(SMOKE), cabinCol + CABIN_CHIMNEY - SMOKE_BASE, SMOKE);

  PINES.forEach(([size, cx, seed]) => {
    const tree = pine(size, seed, 0.3);
    placeOnGround(grid, tree, cx - Math.floor(pieceWidth(tree) / 2));
  });

  // Büyük çamın altında hediye yığını.
  placeOnGround(grid, GIFT_BIG, 60);
  placeOnGround(grid, GIFT_SMALL, 69);
  placeOnGround(grid, GIFT_TALL, 93);
  placeOnGround(grid, GIFT_SMALL, 100);

  placeOnGround(grid, SNOWMAN, 106);

  // Ren geyiği kızağı çekiyor; arada ip.
  placeOnGround(grid, REINDEER, 131);
  writeText(grid, GROUND - 2, 145, '-~-', 'deer');
  placeOnGround(grid, SLED, 148);

  // Gökyüzü: yoğun yıldız ve kar; üçte biri parlıyor.
  sprinkle(grid, rand, {
    count: 92,
    rows: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8, 9],
    chars: ['.', '.', '.', "'", '*', '+', '`'],
    tone: (i) => (i % 3 === 0 ? 'twinkle' : 'sky'),
    near: 0,
    spread: 1,
  });
  // Zemin altı: karla kaplı toprak.
  sprinkle(grid, rand, {
    count: 70,
    rows: [GROUND + 1, GROUND + 2],
    chars: ['.', '.', "'", ':', '*', ','],
    tone: (i) => (i % 7 === 0 ? 'twinkle' : 'drift'),
    near: 0,
    spread: 0,
  });

  return grid;
}

export const sceneRuns = gridRuns;

const SCENE_RUNS = gridRuns(buildScene());

export default function WinterScene() {
  return (
    <div className="wt-scene" aria-hidden="true" data-testid="winter-scene">
      <AsciiArt runs={SCENE_RUNS} className="wt-scene__art" testId="winter-scene-art" />
    </div>
  );
}
