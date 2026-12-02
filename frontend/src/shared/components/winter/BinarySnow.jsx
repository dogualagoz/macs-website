/**
 * Konami kodunun ödülü: 0/1 kar taneleri yağıyor, ekranın ortasında toplanıp
 * "MACS" yazıyor, sonra dağılıp kayboluyor. Son tane çıkınca onDone
 * çağrılıyor ve bileşen kaldırılıyor. Reduced motion açıkken WinterLayer
 * bunu hiç mount etmiyor.
 */
import React, { useEffect, useMemo } from 'react';
import PropTypes from 'prop-types';

// 5x7 piksel harfler; her "1" bir kar tanesinin hedefi.
const GLYPHS = {
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
};
const WORD = 'MACS';
const GLYPH_W = 5;
const GLYPH_H = 7;
const GAP = 1;
const WORD_COLS = WORD.length * GLYPH_W + (WORD.length - 1) * GAP;

const MAX_DELAY_S = 0.6;
const DURATION_S = 5.6;

const between = (min, max) => min + Math.random() * (max - min);

export const BINARY_SNOW_TOTAL_MS = (MAX_DELAY_S + DURATION_S) * 1000 + 200;

export function wordCells(word = WORD) {
  const cells = [];
  [...word].forEach((letter, index) => {
    const rows = GLYPHS[letter];
    const offset = index * (GLYPH_W + GAP);
    rows.forEach((row, r) => {
      [...row].forEach((bit, c) => {
        if (bit === '1') cells.push({ col: offset + c, row: r });
      });
    });
  });
  return cells;
}

export default function BinarySnow({ onDone }) {
  const flakes = useMemo(
    () =>
      wordCells().map((cell, i) => {
        // Hedef: ekranın ortasında, --cell birimli ızgara.
        const dx = (cell.col - (WORD_COLS - 1) / 2).toFixed(2);
        const dy = (cell.row - (GLYPH_H - 1) / 2).toFixed(2);
        const tx = `calc(50vw + ${dx} * var(--cell))`;
        const ty = `calc(42vh + ${dy} * var(--cell) * 1.2)`;
        const x0 = between(4, 96);
        return {
          id: i,
          char: Math.random() < 0.5 ? '0' : '1',
          x0: `${x0.toFixed(1)}vw`,
          x1: `${(x0 + between(-8, 8)).toFixed(1)}vw`,
          y1: `${between(8, 30).toFixed(1)}vh`,
          tx,
          ty,
          x3: `calc(${tx} + ${between(-45, 45).toFixed(1)}vw)`,
          y3: `calc(${ty} + ${between(-50, 60).toFixed(1)}vh)`,
          delay: `${between(0, MAX_DELAY_S).toFixed(2)}s`,
        };
      }),
    []
  );

  useEffect(() => {
    const timer = setTimeout(onDone, BINARY_SNOW_TOTAL_MS);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <div className="wt-binary" aria-hidden="true" data-testid="binary-snow">
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className="wt-binary__flake"
          style={{
            '--x0': flake.x0,
            '--x1': flake.x1,
            '--y1': flake.y1,
            '--tx': flake.tx,
            '--ty': flake.ty,
            '--x3': flake.x3,
            '--y3': flake.y3,
            '--delay': flake.delay,
            '--dur': `${DURATION_S}s`,
          }}
        >
          {flake.char}
        </span>
      ))}
    </div>
  );
}

BinarySnow.propTypes = {
  onDone: PropTypes.func.isRequired,
};
