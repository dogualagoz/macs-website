/**
 * Terminal geri sayımının büyük rakamları: 5 satır, 5 sütunluk "#" yazı
 * tipi (figlet "banner" ailesi gibi). Her glif aynı genişlikte; satırlar
 * <pre> içinde birebir hizalanıyor.
 */

export const GLYPH_ROWS = 5;
export const GLYPH_WIDTH = 5;

export const DIGIT_GLYPHS = {
  0: ['#####', '#   #', '#   #', '#   #', '#####'],
  1: ['  #  ', ' ##  ', '  #  ', '  #  ', ' ### '],
  2: ['#####', '    #', '#####', '#    ', '#####'],
  3: ['#####', '    #', ' ####', '    #', '#####'],
  4: ['#   #', '#   #', '#####', '    #', '    #'],
  5: ['#####', '#    ', '#####', '    #', '#####'],
  6: ['#####', '#    ', '#####', '#   #', '#####'],
  7: ['#####', '    #', '   # ', '  #  ', '  #  '],
  8: ['#####', '#   #', '#####', '#   #', '#####'],
  9: ['#####', '#   #', '#####', '    #', '#####'],
};

// İki nokta üst üste ayırıcısı: 5 satır, her iki yanında 2 boşluk.
export const COLON_ROWS = [' ', '#', ' ', '#', ' '];
export const COLON_GLYPH = COLON_ROWS.map((ch) => `  ${ch}  `);

/**
 * Rakam dizisini büyük harfe çeviriyor: GLYPH_ROWS satır, glifler arasında
 * `gap` boşluk. Rakam dışı karakter hata veriyor; sessizce boş glif basmak
 * sayacın yanlış görünmesine yol açardı.
 */
export function renderBigDigits(text, gap = 1) {
  const glyphs = [...String(text)].map((ch) => {
    const glyph = DIGIT_GLYPHS[ch];
    if (!glyph) throw new Error(`No glyph for "${ch}"`);
    return glyph;
  });
  const spacer = ' '.repeat(gap);
  return Array.from({ length: GLYPH_ROWS }, (_, row) =>
    glyphs.map((glyph) => glyph[row]).join(spacer)
  );
}
