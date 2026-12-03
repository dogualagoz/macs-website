import '@testing-library/jest-dom';
import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import WinterLayer from './WinterLayer';
import HeroSnow, { SNOW_LAYERS, flakeCount, makeFlakes } from './HeroSnow';
import NewYearCountdown, { FIREWORKS_STORAGE_KEY, GREETING } from './NewYearCountdown';
import WrappedPromo, {
  WRAPPED_TITLE,
  WRAPPED_UPLOAD_URL,
  WRAPPED_URL,
  ribbonFilterId,
} from './WrappedPromo';
import AsciiFireworks, { FIREWORKS_MS, sparkChar } from './AsciiFireworks';
import WinterPage404, { NOT_FOUND_MESSAGE, SNOWMAN_404, displayPath } from './WinterPage404';
import WinterScene, { SCENE_HEIGHT, SCENE_WIDTH, buildScene, sceneRuns } from './WinterScene';
import { BINARY_SNOW_TOTAL_MS, wordCells } from './BinarySnow';
import GlobalSnow, { GLOBAL_STROKE, globalFlakeCount } from './GlobalSnow';
import WinterGarland, { FALLBACK_PERIODS, GARLAND_PERIOD, buildGarland, fitGarland } from './WinterGarland';
import AsciiPageDecor, {
  AsciiDivider,
  AsciiSnowCap,
  DECOR_GRIDS,
  DECOR_LAYOUTS,
  buildCapLine,
  buildDivider,
  buildMiniTrees,
} from './AsciiPageDecor';
import {
  CABIN,
  GIFT_BIG,
  GIFT_SMALL,
  GIFT_TALL,
  MOON,
  ORNAMENT_TONES,
  PINE_SIZES,
  REINDEER,
  SLED,
  SMOKE,
  SNOWMAN,
  gridRuns,
  gridText,
  makePine,
  pine,
} from './art';
import {
  DRIFT_MAX,
  SNOW_CHARS,
  SNOW_LAYERS as GLOBAL_LAYERS,
  landFlake,
  makeDrift,
  meltDrift,
} from './snowEngine';
import Header from '../layout/Header';
// Takma ad: testing-library 'render*' dönüşlerini bileşen render'ı sanıyor.
import {
  COLON_GLYPH,
  COLON_ROWS,
  DIGIT_GLYPHS,
  GLYPH_ROWS,
  GLYPH_WIDTH,
  renderBigDigits as bigDigits,
} from './glyphs';
import {
  NEW_YEAR_AT,
  NEW_YEAR_SEASON_END,
  WRAPPED_LAUNCH_AT,
  countdownParts,
  formatCountdown,
  isNewYearSeason,
  isThemedPath,
} from './season';

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

const at = (iso) => () => Date.parse(iso);
const root = () => document.documentElement;

const KONAMI = [
  'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
  'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
  'b', 'a',
];

const typeKonami = () => {
  KONAMI.forEach((key) => fireEvent.keyDown(window, { key }));
};

function mockReducedMotion(reduce) {
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    addListener: jest.fn(),
    removeListener: jest.fn(),
  }));
}

const originalMatchMedia = window.matchMedia;
const originalGetContext = HTMLCanvasElement.prototype.getContext;

beforeEach(() => {
  mockReducedMotion(false);
  // jsdom canvas çizmiyor; varsayılan olarak bağlam yok.
  HTMLCanvasElement.prototype.getContext = jest.fn(() => null);
  window.sessionStorage.clear();
  delete root().dataset.theme;
  delete root().dataset.newyear;
});

afterEach(() => {
  jest.useRealTimers();
});

afterAll(() => {
  window.matchMedia = originalMatchMedia;
  HTMLCanvasElement.prototype.getContext = originalGetContext;
});

function Navigator({ to, label = 'git' }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(to)}>
      {label}
    </button>
  );
}

const renderLayer = (path, clock = at('2026-12-10T12:00:00+03:00')) =>
  render(
    <MemoryRouter future={ROUTER_FUTURE} initialEntries={[path]}>
      <WinterLayer clock={clock} />
    </MemoryRouter>
  );

describe('season helpers', () => {
  test('isNewYearSeason is true until 7 Jan 2027 00:00 Istanbul, false from then on', () => {
    expect(isNewYearSeason(Date.parse('2026-06-01T00:00:00+03:00'))).toBe(true);
    expect(isNewYearSeason(Date.parse('2026-12-01T00:00:00+03:00'))).toBe(true);
    expect(isNewYearSeason(NEW_YEAR_AT)).toBe(true);
    expect(isNewYearSeason(Date.parse('2027-01-06T23:59:59.999+03:00'))).toBe(true);
    expect(isNewYearSeason(Date.parse('2027-01-07T00:00:00+03:00'))).toBe(false);
    // Aynı an UTC ile: 6 Ocak 21:00Z = 7 Ocak 00:00 İstanbul.
    expect(isNewYearSeason(Date.parse('2027-01-06T21:00:00Z'))).toBe(false);
    expect(isNewYearSeason(Date.parse('2027-01-06T20:59:59Z'))).toBe(true);
    expect(isNewYearSeason(new Date('2027-02-01T00:00:00+03:00'))).toBe(false);
    expect(NEW_YEAR_SEASON_END - NEW_YEAR_AT).toBe(6 * 24 * 60 * 60 * 1000);
  });

  test('formatCountdown pads dd:hh:mm:ss and rounds the last partial second up', () => {
    expect(formatCountdown(Date.parse('2026-12-01T00:00:00+03:00'))).toBe('31:00:00:00');
    expect(formatCountdown(NEW_YEAR_AT - ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000)).toBe('02:03:04:05');
    expect(formatCountdown(Date.parse('2026-12-31T23:59:59+03:00'))).toBe('00:00:00:01');
    expect(formatCountdown(Date.parse('2026-12-31T23:59:59.500+03:00'))).toBe('00:00:00:01');
    expect(formatCountdown(NEW_YEAR_AT)).toBe('00:00:00:00');
    expect(formatCountdown(NEW_YEAR_AT + 5000)).toBe('00:00:00:00');
  });

  test('countdownParts carries Turkish labels', () => {
    expect(countdownParts(NEW_YEAR_AT - 61000).map((p) => [p.label, p.value])).toEqual([
      ['gün', '00'],
      ['saat', '00'],
      ['dakika', '01'],
      ['saniye', '01'],
    ]);
  });

  test('isThemedPath excludes admin and login regardless of case', () => {
    expect(isThemedPath('/')).toBe(true);
    expect(isThemedPath('/etkinlikler')).toBe(true);
    expect(isThemedPath('/admin')).toBe(false);
    expect(isThemedPath('/Admin/events')).toBe(false);
    expect(isThemedPath('/LOGIN')).toBe(false);
  });

  test('isThemedPath decodes the path like React Router does', () => {
    expect(isThemedPath('/%61dmin')).toBe(false);
    expect(isThemedPath('/%61dmin/events')).toBe(false);
    expect(isThemedPath('/%6cogin')).toBe(false);
    expect(isThemedPath('/%4C%4F%47%49%4E')).toBe(false);
    expect(isThemedPath('/admin?tab=1')).toBe(false);
    expect(isThemedPath('/login#x')).toBe(false);
    // Bozuk kaçış dizisi patlatmıyor, ham yol değerlendiriliyor.
    expect(isThemedPath('/%E0%A4%A')).toBe(true);
    expect(isThemedPath('')).toBe(true);
  });

  test('isThemedPath matches whole segments: look-alike paths stay themed', () => {
    // Bunlar admin/login değil, public 404'e düşüyor.
    expect(isThemedPath('/administrasyon')).toBe(true);
    expect(isThemedPath('/login-help')).toBe(true);
    expect(isThemedPath('/%61dministrasyon')).toBe(true);
    expect(isThemedPath('/etkinlikler/admin')).toBe(true);
  });

  test('BinarySnow word grid spells MACS with one flake per lit pixel', () => {
    expect(wordCells()).toHaveLength(64);
  });
});

describe('WinterLayer', () => {
  test('sets data-theme on public pages', () => {
    renderLayer('/etkinlikler');
    expect(root().dataset.theme).toBe('winter');
  });

  test.each(['/admin', '/admin/events', '/Admin', '/ADMIN/members', '/login', '/Login', '/%61dmin', '/%6cogin'])(
    'leaves %s unthemed',
    (path) => {
      root().dataset.theme = 'winter';
      root().dataset.newyear = 'true';
      renderLayer(path);
      expect(root().dataset.theme).toBeUndefined();
      expect(root().dataset.newyear).toBeUndefined();
    }
  );

  test('removes the theme when navigating from a public page to /Admin', () => {
    render(
      <MemoryRouter future={ROUTER_FUTURE} initialEntries={['/']}>
        <WinterLayer clock={at('2026-12-10T12:00:00+03:00')} />
        <Navigator to="/Admin" />
      </MemoryRouter>
    );
    expect(root().dataset.theme).toBe('winter');
    fireEvent.click(screen.getByRole('button', { name: 'git' }));
    expect(root().dataset.theme).toBeUndefined();
  });

  test('themes look-alike public 404 paths', () => {
    renderLayer('/administrasyon');
    expect(root().dataset.theme).toBe('winter');
  });

  test('cleans the attributes up on unmount', () => {
    const { unmount } = renderLayer('/');
    unmount();
    expect(root().dataset.theme).toBeUndefined();
    expect(root().dataset.newyear).toBeUndefined();
  });

  test('marks the New Year window and drops it after 7 January', () => {
    const { unmount } = renderLayer('/', at('2027-01-06T23:59:00+03:00'));
    expect(root().dataset.newyear).toBe('true');
    unmount();

    renderLayer('/', at('2027-01-07T00:00:00+03:00'));
    expect(root().dataset.theme).toBe('winter');
    expect(root().dataset.newyear).toBeUndefined();
  });

  test('drops the New Year marker while the page stays open past the window', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-06T23:59:30+03:00'));
    renderLayer('/', () => Date.now());
    expect(root().dataset.newyear).toBe('true');

    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });
    expect(root().dataset.newyear).toBeUndefined();
    // Sezon bitti: dakikalık saat de durdu.
    expect(jest.getTimerCount()).toBe(0);
  });

  test('keeps no season clock on unthemed pages', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-10T12:00:00+03:00'));
    renderLayer('/admin', () => Date.now());
    expect(jest.getTimerCount()).toBe(0);
  });

  test('Konami code shows the binary snow, which unmounts itself', () => {
    jest.useFakeTimers();
    renderLayer('/');
    expect(screen.queryByTestId('binary-snow')).not.toBeInTheDocument();

    act(() => typeKonami());
    const snow = screen.getByTestId('binary-snow');
    expect(snow).toHaveAttribute('aria-hidden', 'true');
    // Her tane tek karakter: 64 tane.
    expect(snow.textContent).toHaveLength(64);
    expect(snow.textContent).toMatch(/^[01]+$/);

    act(() => {
      jest.advanceTimersByTime(BINARY_SNOW_TOTAL_MS);
    });
    expect(screen.queryByTestId('binary-snow')).not.toBeInTheDocument();
  });

  test('Konami snow cut short by /admin does not replay on the way back', () => {
    jest.useFakeTimers();
    render(
      <MemoryRouter future={ROUTER_FUTURE} initialEntries={['/']}>
        <WinterLayer clock={at('2026-12-10T12:00:00+03:00')} />
        <Navigator to="/admin" label="admin" />
        <Navigator to="/" label="ana" />
      </MemoryRouter>
    );

    act(() => typeKonami());
    expect(screen.getByTestId('binary-snow')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'admin' }));
    expect(screen.queryByTestId('binary-snow')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'ana' }));
    expect(root().dataset.theme).toBe('winter');
    expect(screen.queryByTestId('binary-snow')).not.toBeInTheDocument();

    // Kod yine çalışıyor.
    act(() => typeKonami());
    expect(screen.getByTestId('binary-snow')).toBeInTheDocument();
  });

  test('Konami code is ignored while typing in a field', () => {
    render(
      <MemoryRouter future={ROUTER_FUTURE} initialEntries={['/']}>
        <WinterLayer clock={at('2026-12-10T12:00:00+03:00')} />
        <input aria-label="ara" />
      </MemoryRouter>
    );
    const input = screen.getByLabelText('ara');
    KONAMI.forEach((key) => fireEvent.keyDown(input, { key }));
    expect(screen.queryByTestId('binary-snow')).not.toBeInTheDocument();
  });

  test('Konami code does nothing on admin pages', () => {
    renderLayer('/admin');
    act(() => typeKonami());
    expect(screen.queryByTestId('binary-snow')).not.toBeInTheDocument();
  });

  test('reduced motion disables the Konami egg', () => {
    mockReducedMotion(true);
    renderLayer('/');
    act(() => typeKonami());
    expect(screen.queryByTestId('binary-snow')).not.toBeInTheDocument();
    expect(root().dataset.theme).toBe('winter');
  });
});


// ASCII süslerde yalnızca yazdırılabilir ASCII karakterler var.
const ASCII_ONLY = /^[\x20-\x7e\n]*$/;

const mockContext = () => ({
  setTransform: jest.fn(),
  clearRect: jest.fn(),
  fillText: jest.fn(),
  strokeText: jest.fn(),
  strokeStyle: '',
  lineWidth: 1,
  lineJoin: '',
  font: '',
  fillStyle: '',
  globalAlpha: 1,
  textAlign: '',
  textBaseline: '',
});

describe('glyphs', () => {
  test('every digit is GLYPH_ROWS rows of exactly GLYPH_WIDTH ASCII columns', () => {
    expect(Object.keys(DIGIT_GLYPHS).sort()).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
    Object.values(DIGIT_GLYPHS).forEach((rows) => {
      expect(rows).toHaveLength(GLYPH_ROWS);
      expect(GLYPH_ROWS).toBe(5);
      rows.forEach((row) => {
        expect(row).toHaveLength(GLYPH_WIDTH);
        expect(row).toMatch(/^[# ]+$/);
      });
    });
  });

  test('no two digits share a glyph', () => {
    const shapes = Object.values(DIGIT_GLYPHS).map((rows) => rows.join('|'));
    expect(new Set(shapes).size).toBe(10);
    expect(DIGIT_GLYPHS[0]).toEqual(['#####', '#   #', '#   #', '#   #', '#####']);
    expect(DIGIT_GLYPHS[8]).toEqual(['#####', '#   #', '#####', '#   #', '#####']);
  });

  test('colon glyph is 5 rows with 2 spaces on each side', () => {
    expect(COLON_ROWS).toEqual([' ', '#', ' ', '#', ' ']);
    expect(COLON_GLYPH).toHaveLength(GLYPH_ROWS);
    expect(COLON_GLYPH).toEqual(['     ', '  #  ', '     ', '  #  ', '     ']);
    COLON_GLYPH.forEach((row) => expect(row).toHaveLength(GLYPH_WIDTH));
  });

  test('bigDigits joins glyphs into equal-width rows with the requested gap', () => {
    const rows = bigDigits('0123456789');
    expect(rows).toHaveLength(5);
    rows.forEach((row) => expect(row).toHaveLength(10 * GLYPH_WIDTH + 9));

    const year = bigDigits('2027', 2);
    year.forEach((row) => expect(row).toHaveLength(4 * GLYPH_WIDTH + 3 * 2));
    expect(year[0]).toBe(`${DIGIT_GLYPHS[2][0]}  ${DIGIT_GLYPHS[0][0]}  ${DIGIT_GLYPHS[2][0]}  ${DIGIT_GLYPHS[7][0]}`);
  });

  test('bigDigits refuses non-digits instead of drawing a blank', () => {
    expect(() => bigDigits('1:2')).toThrow('No glyph for ":"');
  });
});

describe('HeroSnow', () => {
  test('keeps a dense foreground: 95 flakes on desktop and 40 below 640px', () => {
    expect(flakeCount(375)).toBe(40);
    expect(flakeCount(639)).toBe(40);
    expect(flakeCount(640)).toBe(95);
    expect(flakeCount(1920)).toBe(95);
  });

  test('spreads flakes over three depth layers using only the ASCII snow set', () => {
    const flakes = makeFlakes(95, 1440, 800, SNOW_LAYERS);
    expect(flakes).toHaveLength(95);
    expect(SNOW_LAYERS).toHaveLength(3);
    expect(new Set(flakes.map((f) => f.layer))).toEqual(new Set([0, 1, 2]));
    flakes.forEach((f) => expect(['*', '.', '+', "'", '`', 'o']).toContain(f.char));
    // Hero katmanı site geneli kardan bir boy büyük.
    SNOW_LAYERS.forEach((layer, i) => expect(layer.size).toBeGreaterThan(GLOBAL_LAYERS[i].size));
    // Uzak katman küçük, soluk, yavaş; yakın katman büyük, parlak, hızlı.
    const [far, , near] = SNOW_LAYERS;
    expect(far.size).toBeLessThan(near.size);
    expect(far.alpha[1]).toBeLessThan(near.alpha[0]);
    expect(far.speed[1]).toBeLessThan(near.speed[0]);
  });

  test('draws ASCII characters on a canvas and pauses while the tab is hidden', () => {
    const ctx = mockContext();
    HTMLCanvasElement.prototype.getContext = jest.fn(() => ctx);
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 7);
    const caf = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    const { unmount } = render(<HeroSnow />);
    expect(screen.getByTestId('hero-snow-canvas').tagName).toBe('CANVAS');
    expect(screen.getByTestId('hero-snow')).toHaveAttribute('aria-hidden', 'true');
    expect(raf).toHaveBeenCalled();
    expect(ctx.setTransform).toHaveBeenCalled();

    // Bir kare çiz: tanelerin hepsi fillText ile, monospace yazıyla.
    const step = raf.mock.calls[0][0];
    act(() => step(16));
    expect(ctx.fillText).toHaveBeenCalled();
    expect(ctx.font).toMatch(/ui-monospace/);

    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(caf).toHaveBeenCalledWith(7);

    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    raf.mockClear();
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(raf).toHaveBeenCalledTimes(1);

    unmount();
    raf.mockRestore();
    caf.mockRestore();
  });

  test('cancels pending animation frame on unmount', () => {
    const ctx = mockContext();
    HTMLCanvasElement.prototype.getContext = jest.fn(() => ctx);
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 7);
    const caf = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    const { unmount } = render(<HeroSnow />);
    expect(raf).toHaveBeenCalledTimes(1);
    expect(caf).not.toHaveBeenCalled();

    unmount();
    expect(caf).toHaveBeenCalledWith(7);

    raf.mockRestore();
    caf.mockRestore();
  });

  describe('with observers', () => {
    const originalIO = window.IntersectionObserver;
    const originalRO = window.ResizeObserver;
    let io;
    let ro;

    beforeEach(() => {
      io = null;
      ro = null;
      window.IntersectionObserver = jest.fn((callback) => {
        io = { callback, observe: jest.fn(), disconnect: jest.fn() };
        return io;
      });
      window.ResizeObserver = jest.fn((callback) => {
        ro = { callback, observe: jest.fn(), disconnect: jest.fn() };
        return ro;
      });
      HTMLCanvasElement.prototype.getContext = jest.fn(() => mockContext());
    });

    afterEach(() => {
      window.IntersectionObserver = originalIO;
      window.ResizeObserver = originalRO;
    });

    test('pauses off screen and resumes when the hero scrolls back in', () => {
      const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 9);
      const caf = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

      const { unmount } = render(<HeroSnow />);
      const canvas = screen.getByTestId('hero-snow-canvas');
      expect(io.observe).toHaveBeenCalledWith(canvas);
      expect(ro.observe).toHaveBeenCalledWith(canvas);
      expect(raf).toHaveBeenCalledTimes(1);

      act(() => io.callback([{ isIntersecting: false }]));
      expect(caf).toHaveBeenCalledWith(9);

      // Ekran dışındayken sekmeye dönmek döngüyü başlatmıyor.
      raf.mockClear();
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      expect(raf).not.toHaveBeenCalled();

      act(() => io.callback([{ isIntersecting: true }]));
      expect(raf).toHaveBeenCalledTimes(1);

      unmount();
      raf.mockRestore();
      caf.mockRestore();
    });

    test('tears every listener and observer down on unmount', () => {
      const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 11);
      const caf = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
      const docRemove = jest.spyOn(document, 'removeEventListener');

      const { unmount } = render(<HeroSnow />);
      unmount();

      expect(caf).toHaveBeenCalledWith(11);
      expect(io.disconnect).toHaveBeenCalled();
      expect(ro.disconnect).toHaveBeenCalled();
      expect(docRemove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));

      // Söküldükten sonra görünürlük değişimi döngüyü yeniden kurmuyor.
      raf.mockClear();
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      expect(raf).not.toHaveBeenCalled();

      [raf, caf, docRemove].forEach((spy) => spy.mockRestore());
    });

    test('redraws the static frame when resized under reduced motion', () => {
      mockReducedMotion(true);
      const ctx = mockContext();
      HTMLCanvasElement.prototype.getContext = jest.fn(() => ctx);
      const raf = jest.spyOn(window, 'requestAnimationFrame');

      render(<HeroSnow />);
      ctx.fillText.mockClear();
      act(() => ro.callback([]));
      expect(ctx.fillText).toHaveBeenCalled();
      expect(raf).not.toHaveBeenCalled();
      // Hareket yok: görünürlük de izlenmiyor.
      expect(window.IntersectionObserver).not.toHaveBeenCalled();
      raf.mockRestore();
    });
  });

  test('reduced motion draws one static frame and starts no animation loop', () => {
    mockReducedMotion(true);
    const ctx = mockContext();
    HTMLCanvasElement.prototype.getContext = jest.fn(() => ctx);
    const raf = jest.spyOn(window, 'requestAnimationFrame');

    render(<HeroSnow />);
    expect(screen.getByTestId('hero-snow-canvas').tagName).toBe('CANVAS');
    expect(screen.getByTestId('hero-snow')).toHaveAttribute('aria-hidden', 'true');
    expect(ctx.fillText).toHaveBeenCalled();
    expect(raf).not.toHaveBeenCalled();
    raf.mockRestore();
  });
});

describe('NewYearCountdown', () => {
  test('shows a terminal prompt, big ASCII digits and a plain-text countdown', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-31T23:58:57+03:00'));
    render(<NewYearCountdown />);

    expect(screen.getByTestId('term-prompt')).toHaveTextContent('$ countdown --until 2027█');
    expect(screen.getByTestId('term-prompt')).toHaveAttribute('aria-hidden', 'true');

    const timer = screen.getByRole('timer');
    expect(timer).toHaveAttribute('aria-live', 'off');
    expect(screen.getByText("2027'ye 0 gün 0 saat 1 dakika 3 saniye kaldı")).toHaveClass('wt-sr-only');

    const digits = screen.getAllByTestId('big-digits');
    expect(digits).toHaveLength(4);
    expect(digits.map((pre) => pre.tagName)).toEqual(['PRE', 'PRE', 'PRE', 'PRE']);
    expect(digits[0].textContent).toBe(bigDigits('00').join('\n'));
    expect(digits[2].textContent).toBe(bigDigits('01').join('\n'));
    expect(digits[3].textContent).toBe(bigDigits('03').join('\n'));
    digits.forEach((pre) => {
      const rows = pre.textContent.split('\n');
      expect(rows).toHaveLength(5);
      expect(new Set(rows.map((row) => row.length)).size).toBe(1);
    });
    // Görünen terminal ekran okuyucudan gizli.
    const asciiGroups = screen.getByTestId('countdown-digits');
    expect(asciiGroups).toHaveAttribute('aria-hidden', 'true');
    expect(
      within(asciiGroups)
        .getAllByText(/^(gün|saat|dakika|saniye)$/)
        .map((label) => label.textContent)
    ).toEqual(['gün', 'saat', 'dakika', 'saniye']);

    const colons = screen.getAllByTestId('countdown-colon');
    expect(colons).toHaveLength(3);
    colons.forEach((colon) => {
      expect(colon.tagName).toBe('SPAN');
      expect(colon).toHaveClass('wt-term__colon');
      expect(colon.textContent).toBe(COLON_GLYPH.join('\n'));
    });

    const compact = screen.getByTestId('countdown-compact');
    expect(compact).toHaveAttribute('aria-hidden', 'true');
    expect(
      within(compact)
        .getAllByText(/^(\d{2}|:)$/)
        .map((node) => node.textContent.trim())
        .join(' ')
    ).toBe('00 : 00 : 01 : 03');
    expect(
      within(compact)
        .getAllByText(/^(gün|saat|dakika|saniye)$/)
        .map((label) => label.textContent)
    ).toEqual(['gün', 'saat', 'dakika', 'saniye']);

    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByText("2027'ye 0 gün 0 saat 1 dakika 2 saniye kaldı")).toBeInTheDocument();
    expect(screen.getAllByTestId('big-digits')[3].textContent).toBe(bigDigits('02').join('\n'));
    expect(
      within(screen.getByTestId('countdown-compact'))
        .getAllByText(/^(\d{2}|:)$/)
        .map((node) => node.textContent.trim())
        .join(' ')
    ).toBe('00 : 00 : 01 : 02');
  });

  test('at midnight echoes the greeting, prints a big 2027 and plays the fireworks once per visit', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-31T23:59:59+03:00'));
    const { unmount } = render(<NewYearCountdown />);
    expect(screen.queryByTestId('ascii-fireworks')).not.toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(screen.getByTestId('term-prompt')).toHaveTextContent(`$ echo "${GREETING}"`);
    expect(GREETING).toBe('Mutlu Yıllar!');
    const year = screen.getAllByTestId('big-digits');
    expect(year).toHaveLength(1);
    expect(year[0].textContent).toBe(bigDigits('2027', 2).join('\n'));
    expect(screen.getByTestId('year-compact')).toHaveTextContent('2027');
    expect(screen.getByText(GREETING, { selector: '[aria-live="polite"]' })).toBeInTheDocument();

    const fireworks = screen.getByTestId('ascii-fireworks');
    expect(fireworks).toHaveAttribute('aria-hidden', 'true');
    expect(window.sessionStorage.getItem(FIREWORKS_STORAGE_KEY)).toBe('1');

    act(() => {
      jest.advanceTimersByTime(FIREWORKS_MS);
    });
    expect(screen.queryByTestId('ascii-fireworks')).not.toBeInTheDocument();
    unmount();

    // Aynı ziyarette tekrar açılınca havai fişek yok, 2027 duruyor.
    render(<NewYearCountdown />);
    expect(screen.getByTestId('term-prompt')).toHaveTextContent(`echo "${GREETING}"`);
    expect(screen.queryByTestId('ascii-fireworks')).not.toBeInTheDocument();
  });

  test('post New Year state renders from a fixed clock (2027-01-01 00:00:05)', () => {
    render(<NewYearCountdown clock={at('2027-01-01T00:00:05+03:00')} />);
    expect(screen.getByTestId('term-prompt')).toHaveTextContent('$ echo "Mutlu Yıllar!"');
    expect(screen.getByTestId('big-digits').textContent).toBe(bigDigits('2027', 2).join('\n'));
    expect(screen.getByTestId('ascii-fireworks')).toBeInTheDocument();
  });

  test('reduced motion skips the fireworks and freezes the cursor', () => {
    mockReducedMotion(true);
    render(<NewYearCountdown clock={at('2027-01-02T10:00:00+03:00')} />);
    expect(screen.getByTestId('term-prompt')).toHaveTextContent(`echo "${GREETING}"`);
    expect(screen.queryByTestId('ascii-fireworks')).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem(FIREWORKS_STORAGE_KEY)).toBeNull();
    expect(screen.getByTestId('newyear-countdown')).toHaveClass('wt-newyear--still');
  });

  test('ticks every second while counting, then once a minute after midnight', () => {
    mockReducedMotion(true);
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-31T23:59:58+03:00'));
    const setIntervalSpy = jest.spyOn(window, 'setInterval');
    render(<NewYearCountdown />);

    expect(setIntervalSpy).toHaveBeenLastCalledWith(expect.any(Function), 1000);
    expect(jest.getTimerCount()).toBe(1);

    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId('term-prompt')).toHaveTextContent(`echo "${GREETING}"`);
    expect(setIntervalSpy).toHaveBeenLastCalledWith(expect.any(Function), 60 * 1000);
    expect(jest.getTimerCount()).toBe(1);

    setIntervalSpy.mockClear();
    act(() => {
      jest.advanceTimersByTime(10 * 60 * 1000);
    });
    expect(setIntervalSpy).not.toHaveBeenCalled();
    setIntervalSpy.mockRestore();
  });

  test('starts no clock outside the New Year window', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-08T12:00:00+03:00'));
    const { container } = render(<NewYearCountdown />);
    expect(container).toBeEmptyDOMElement();
    expect(jest.getTimerCount()).toBe(0);
  });

  test('renders nothing once the New Year window has closed', () => {
    const { container } = render(<NewYearCountdown clock={at('2027-01-07T00:00:00+03:00')} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('disappears while open when the window closes', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-06T23:59:30+03:00'));
    const { container } = render(<NewYearCountdown />);
    expect(container).not.toBeEmptyDOMElement();

    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });
    expect(container).toBeEmptyDOMElement();
    // Pencere kapandı: saat durdu, sekme açık kaldıkça uyanmıyor.
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('WrappedPromo', () => {
  test('launches at 12 December 2026 20:00 Istanbul time', () => {
    expect(WRAPPED_LAUNCH_AT).toBe(Date.parse('2026-12-12T17:00:00Z'));
  });

  test('before launch promotes the upload page in a new tab', () => {
    render(<WrappedPromo clock={at('2026-12-12T19:59:00+03:00')} />);
    const link = screen.getByRole('link', {
      name: `${WRAPPED_TITLE}. Kampüsün müzik yılı 12 Aralık 20:00'de açılıyor. Wrapped'ını yükle (yeni sekmede açılır)`,
    });
    expect(link).toHaveAttribute('href', WRAPPED_UPLOAD_URL);
    expect(WRAPPED_UPLOAD_URL).toBe('https://esogunedinliyor.macsclub.com.tr/yukle');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(link).getByText('esogunedinliyor')).toBeInTheDocument();
    expect(within(link).getByText('by macs')).toBeInTheDocument();
    expect(link.querySelector('.wt-wrapped__title')).toHaveTextContent('ESOGÜ ne dinliyor?');
    expect(within(link).getByText("Kampüsün müzik yılı 12 Aralık 20:00'de açılıyor")).toBeInTheDocument();
    expect(within(link).getByText("Wrapped'ını yükle")).toBeInTheDocument();
    expect(within(link).queryByText('Hikâyeyi gör')).not.toBeInTheDocument();
    // Oynat üçgeni yalnızca açılıştan sonra.
    expect(link.querySelector('.wt-wrapped__play')).toBeNull();
    // Eski terminal istemi gitti.
    expect(link).not.toHaveTextContent('$ open');
  });

  test('ribbon is decorative and every instance gets its own blur filter', () => {
    render(
      <>
        <WrappedPromo clock={at('2026-12-10T12:00:00+03:00')} />
        <WrappedPromo clock={at('2026-12-20T12:00:00+03:00')} />
      </>
    );
    const links = screen.getAllByTestId('wrapped-promo');
    expect(links).toHaveLength(2);

    const ids = links.map((link) => {
      const ribbon = link.querySelector('.wt-wrapped__ribbon');
      expect(ribbon).toHaveAttribute('aria-hidden', 'true');
      const filter = ribbon.querySelector('filter');
      const id = filter.getAttribute('id');
      expect(id).toMatch(/^wt-wrapped-blur-[A-Za-z0-9_-]+$/);
      expect(ribbon.querySelector('g[filter]')).toHaveAttribute('filter', `url(#${id})`);
      expect(ribbon.querySelectorAll('path')).toHaveLength(6);
      return id;
    });
    expect(new Set(ids).size).toBe(2);
  });

  test('ribbonFilterId strips characters that would break url(#...)', () => {
    expect(ribbonFilterId(':r0:')).toBe('wt-wrapped-blur-r0');
    expect(ribbonFilterId(':R1a:')).toBe('wt-wrapped-blur-R1a');
  });

  test('after launch links to the story itself', () => {
    render(<WrappedPromo clock={at('2026-12-12T20:00:00+03:00')} />);
    const link = screen.getByTestId('wrapped-promo');
    expect(link).toHaveAttribute('href', WRAPPED_URL);
    expect(WRAPPED_URL).toBe('https://esogunedinliyor.macsclub.com.tr/');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveAccessibleName(
      `${WRAPPED_TITLE}. Kampüsün müzik yılı tek hikâyede. Hikâyeyi gör (yeni sekmede açılır)`
    );
    expect(within(link).getByText('Kampüsün müzik yılı tek hikâyede')).toBeInTheDocument();
    expect(within(link).getByText('Hikâyeyi gör')).toBeInTheDocument();
    expect(within(link).queryByText("Wrapped'ını yükle")).not.toBeInTheDocument();
    expect(link.querySelector('.wt-wrapped__play')).toHaveAttribute('aria-hidden', 'true');
  });

  test('checks once a minute before launch, switches over and then stops ticking', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-12T19:59:30+03:00'));
    const setIntervalSpy = jest.spyOn(window, 'setInterval');
    render(<WrappedPromo />);

    expect(setIntervalSpy).toHaveBeenLastCalledWith(expect.any(Function), 60 * 1000);
    expect(jest.getTimerCount()).toBe(1);
    expect(screen.getByTestId('wrapped-promo')).toHaveAttribute('href', WRAPPED_UPLOAD_URL);

    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });
    expect(screen.getByTestId('wrapped-promo')).toHaveAttribute('href', WRAPPED_URL);
    expect(jest.getTimerCount()).toBe(0);
    setIntervalSpy.mockRestore();
  });

  test('starts no clock after launch', () => {
    jest.useFakeTimers();
    try {
      // Tam açılış anı: sınır dahil, artık saat kurulmuyor.
      jest.setSystemTime(new Date(WRAPPED_LAUNCH_AT));
      const atLaunch = render(<WrappedPromo />);
      expect(screen.getByText('Hikâyeyi gör')).toBeInTheDocument();
      expect(jest.getTimerCount()).toBe(0);
      atLaunch.unmount();

      jest.setSystemTime(new Date('2026-12-20T12:00:00+03:00'));
      render(<WrappedPromo />);
      expect(screen.getByText('Hikâyeyi gör')).toBeInTheDocument();
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('AsciiFireworks', () => {
  test('sparks shrink from * through + to .', () => {
    expect(sparkChar(0)).toBe('*');
    expect(sparkChar(0.45)).toBe('+');
    expect(sparkChar(0.9)).toBe('.');
  });

  test('plays the bursts once and then stops requesting frames', () => {
    const ctx = mockContext();
    HTMLCanvasElement.prototype.getContext = jest.fn(() => ctx);
    let pending = null;
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      pending = cb;
      return 3;
    });

    render(<AsciiFireworks />);
    expect(screen.getByTestId('ascii-fireworks')).toHaveAttribute('aria-hidden', 'true');

    act(() => pending(1000));
    act(() => pending(1500));
    expect(ctx.fillText).toHaveBeenCalled();
    ctx.fillText.mock.calls.forEach(([ch]) => expect(['*', '+', '.', 'o']).toContain(ch));

    // Son patlama da söndükten sonra yeni kare istenmiyor.
    raf.mockClear();
    act(() => pending(1000 + FIREWORKS_MS));
    expect(raf).not.toHaveBeenCalled();
    raf.mockRestore();
  });
});

describe('WinterScene', () => {
  test('is decorative only', () => {
    render(<WinterScene />);
    expect(screen.getByTestId('winter-scene')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('winter-scene-art').tagName).toBe('PRE');
  });

  test('is a wide, dense ASCII grid: pines, cabin, snowman, reindeer, sled, gifts, moon', () => {
    const cells = buildScene();
    expect(cells).toHaveLength(SCENE_HEIGHT);
    cells.forEach((row) => expect(row).toHaveLength(SCENE_WIDTH));

    const text = gridText(cells);
    expect(text).toMatch(ASCII_ONLY);
    expect(text).toContain("('>')");
    expect(text).toContain('[##]');
    expect(text).toContain('(o)_____');
    expect(text).toContain('\\__________/');
    expect(text).toContain('|_||_|');
    expect(text).toContain("_.-'");

    const tones = cells.flat().map((c) => c.tone);
    // 5-7 çam: her çamın tepesinde bir yıldız.
    const stars = tones.filter((t) => t === 'star').length;
    expect(stars).toBeGreaterThanOrEqual(5);
    expect(stars).toBeLessThanOrEqual(7);
    const ornaments = cells.flat().filter((c) => ORNAMENT_TONES.includes(c.tone));
    expect(ornaments.length).toBeGreaterThanOrEqual(15);
    ornaments.forEach((c) => expect(['o', '@', '*']).toContain(c.ch));
    // Süs renkleri: kehribar, kırmızı ve yeşil.
    expect(new Set(ornaments.map((c) => c.tone))).toEqual(new Set(ORNAMENT_TONES));
    expect(tones).toContain('window');
    expect(tones).toContain('smoke');
    expect(tones).toContain('moon');
    expect(tones.filter((t) => t === 'twinkle').length).toBeGreaterThanOrEqual(25);

    // Deterministik: her yüklemede aynı resim.
    expect(buildScene()).toEqual(cells);
  });

  test('renders every row at full width and staggers the twinkling cells', () => {
    render(<WinterScene />);
    const lines = screen.getByTestId('winter-scene-art').textContent.split('\n');
    expect(lines).toHaveLength(SCENE_HEIGHT);
    lines.forEach((line) => expect(line).toHaveLength(SCENE_WIDTH));

    // Parlayan her hücre ayrı parça ve kendi sıra numarasını (gecikme) alıyor.
    const animated = sceneRuns(buildScene())
      .flat()
      .filter((run) => run.index != null);
    expect(new Set(animated.map((run) => run.tone))).toEqual(
      new Set(['twinkle', 'star', 'orn-a', 'orn-r', 'orn-g', 'window', 'smoke'])
    );
    animated.forEach((run) => expect(run.text).toHaveLength(1));
    expect(new Set(animated.map((run) => run.index)).size).toBe(animated.length);
  });
});

describe('WinterPage404', () => {
  const render404 = (path = '/yok-boyle-bir-sayfa') =>
    render(
      <HelmetProvider>
        <MemoryRouter future={ROUTER_FUTURE} initialEntries={[path]}>
          <WinterPage404 />
        </MemoryRouter>
      </HelmetProvider>
    );

  test('shows the cd error in a terminal with a way home and keeps the 404 SEO', async () => {
    render404();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('404 sayfa bulunamadı');
    expect(screen.getByText('cd /yok-boyle-bir-sayfa', { exact: false })).toHaveTextContent(
      '$ cd /yok-boyle-bir-sayfa'
    );
    expect(screen.getByText(NOT_FOUND_MESSAGE)).toBeInTheDocument();
    expect(NOT_FOUND_MESSAGE).toBe('bash: cd: böyle bir sayfa yok — kar altında kalmış olabilir');
    expect(screen.getByRole('link', { name: 'Ana sayfaya dön' })).toHaveAttribute('href', '/');
    await waitFor(() => expect(document.title).toBe('Sayfa bulunamadı | MACS'));
    await waitFor(() =>
      // Helmet <head>'e yazıyor; RTL sorguları oraya erişmiyor.
      // eslint-disable-next-line testing-library/no-node-access
      expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
    );
  });

  test('draws an aligned ASCII snowman hidden from screen readers', () => {
    render404();
    const art = screen.getByTestId('snowman-404');
    expect(art.tagName).toBe('PRE');
    expect(art).toHaveAttribute('aria-hidden', 'true');
    expect(art.textContent).toBe(SNOWMAN_404);
    expect(SNOWMAN_404).toMatch(ASCII_ONLY);
    const rows = SNOWMAN_404.split('\n');
    expect(rows.length).toBeGreaterThanOrEqual(7);
    expect(rows.length).toBeLessThanOrEqual(9);
    expect(new Set(rows.map((row) => row.length)).size).toBe(1);
  });

  test('shows the decoded path and shortens very long ones', () => {
    expect(displayPath('/%C3%A7%C4%B1kt%C4%B1')).toBe('/çıktı');
    expect(displayPath('/%E0%A4%A')).toBe('/%E0%A4%A');
    const long = displayPath(`/${'a'.repeat(200)}`);
    expect(long).toHaveLength(48);
    expect(long.endsWith('...')).toBe(true);
  });
});

const isRect = (lines) => new Set(lines.map((line) => line.length)).size === 1;
const linesOf = (grid) => grid.map((row) => row.map((c) => c.ch).join(''));
const UNTHEMED = ['/admin', '/admin/events', '/Admin', '/login', '/Login', '/%61dmin'];

const renderAt = (path, ui) =>
  render(
    <MemoryRouter future={ROUTER_FUTURE} initialEntries={[path]}>
      {ui}
    </MemoryRouter>
  );

describe('ASCII art pieces', () => {
  const PIECES = { GIFT_BIG, GIFT_SMALL, GIFT_TALL, SNOWMAN, CABIN, SMOKE, REINDEER, SLED, MOON };

  test.each(Object.keys(PIECES))('%s is a rectangular ASCII grid with a matching mask', (name) => {
    const piece = PIECES[name];
    expect(isRect(piece.lines)).toBe(true);
    expect(piece.lines.join('\n')).toMatch(ASCII_ONLY);
    if (piece.mask) {
      expect(piece.mask).toHaveLength(piece.lines.length);
      piece.mask.forEach((m) => expect(m).toHaveLength(piece.lines[0].length));
    }
  });

  test.each(Object.keys(PINE_SIZES))('%s pine: star on top, trunk at the bottom, coloured ornaments', (size) => {
    const tree = pine(size, 3, 0.3);
    expect(isRect(tree.lines)).toBe(true);
    expect(isRect(tree.mask)).toBe(true);
    expect(tree.lines.join('\n')).toMatch(ASCII_ONLY);
    const center = (tree.lines[0].length - 1) / 2;
    expect(tree.lines[0][center]).toBe('*');
    expect(tree.mask[0][center]).toBe('s');
    expect(tree.lines[tree.lines.length - 1]).toMatch(/\|/);
    // Satır sayısı: yıldız + katlar + gövde.
    const rows = PINE_SIZES[size].reduce((sum, [, n]) => sum + n, 0);
    expect(tree.lines).toHaveLength(rows + 2);
    expect(tree.lines.join('')).toMatch(/[o@]/);
  });

  test('pines are deterministic per seed and differ between seeds', () => {
    const tiers = PINE_SIZES.large;
    expect(makePine({ tiers, seed: 7 })).toEqual(makePine({ tiers, seed: 7 }));
    expect(makePine({ tiers, seed: 7 }).lines).not.toEqual(makePine({ tiers, seed: 8 }).lines);
  });
});

describe('site-wide snow (GlobalSnow)', () => {
  test('falls at about 110 flakes on desktop and 45 on mobile', () => {
    expect(globalFlakeCount(375)).toBe(45);
    expect(globalFlakeCount(639)).toBe(45);
    expect(globalFlakeCount(640)).toBe(110);
    expect(globalFlakeCount(1920)).toBe(110);
    expect(GLOBAL_LAYERS).toHaveLength(3);
    GLOBAL_LAYERS.forEach((layer) => layer.chars.forEach((ch) => expect(SNOW_CHARS).toContain(ch)));
  });

  test('the snowdrift grows per column up to a cap and melts back, never to zero', () => {
    const levels = makeDrift(160);
    expect(levels).toHaveLength(20);
    for (let i = 0; i < 50; i += 1) landFlake(levels, 85);
    expect(levels[10]).toBe(DRIFT_MAX);
    expect(Math.max(...levels)).toBeLessThanOrEqual(DRIFT_MAX);
    // Kenar dışı x taşmıyor.
    landFlake(levels, -40);
    landFlake(levels, 10000);
    expect(levels).toHaveLength(20);

    const before = levels.reduce((a, b) => a + b, 0);
    meltDrift(levels);
    expect(levels.reduce((a, b) => a + b, 0)).toBe(before - 1);
    for (let i = 0; i < 500; i += 1) meltDrift(levels);
    levels.forEach((level) => expect(level).toBeLessThanOrEqual(1));
  });

  test('WinterLayer mounts one decorative snow layer on themed pages', () => {
    renderLayer('/etkinlikler');
    const layer = screen.getByTestId('global-snow');
    expect(layer).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getAllByTestId('global-snow-canvas')).toHaveLength(1);
  });

  test.each(UNTHEMED)('mounts no snow on %s', (path) => {
    renderLayer(path);
    expect(screen.queryByTestId('global-snow')).not.toBeInTheDocument();
  });

  test('removes the snow when navigating to /admin', () => {
    render(
      <MemoryRouter future={ROUTER_FUTURE} initialEntries={['/']}>
        <WinterLayer clock={at('2026-12-10T12:00:00+03:00')} />
        <Navigator to="/admin" />
      </MemoryRouter>
    );
    expect(screen.getByTestId('global-snow')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'git' }));
    expect(screen.queryByTestId('global-snow')).not.toBeInTheDocument();
  });

  test('reduced motion mounts no snow at all', () => {
    mockReducedMotion(true);
    renderLayer('/');
    expect(screen.queryByTestId('global-snow')).not.toBeInTheDocument();
  });

  test('draws outlined ASCII flakes plus a drift, pauses while hidden and cleans up', () => {
    const ctx = mockContext();
    HTMLCanvasElement.prototype.getContext = jest.fn(() => ctx);
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 13);
    const caf = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    const docRemove = jest.spyOn(document, 'removeEventListener');

    const { unmount } = render(<GlobalSnow />);
    expect(raf).toHaveBeenCalledTimes(1);
    act(() => raf.mock.calls[0][0](16));
    expect(ctx.fillText).toHaveBeenCalled();
    expect(ctx.strokeText).toHaveBeenCalled();
    expect(ctx.strokeStyle).toBe(GLOBAL_STROKE);
    expect(ctx.font).toMatch(/ui-monospace/);

    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(caf).toHaveBeenCalledWith(13);
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });

    unmount();
    expect(docRemove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    raf.mockClear();
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(raf).not.toHaveBeenCalled();
    [raf, caf, docRemove].forEach((spy) => spy.mockRestore());
  });

  test('cancels pending animation frame on unmount', () => {
    const ctx = mockContext();
    HTMLCanvasElement.prototype.getContext = jest.fn(() => ctx);
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 13);
    const caf = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    const { unmount } = render(<GlobalSnow />);
    expect(raf).toHaveBeenCalledTimes(1);
    expect(caf).not.toHaveBeenCalled();

    unmount();
    expect(caf).toHaveBeenCalledWith(13);

    raf.mockRestore();
    caf.mockRestore();
  });
});

describe('WinterGarland', () => {
  test('is a two-row ASCII chain: stars on the wire, ornaments hanging in the dips', () => {
    const grid = buildGarland(4);
    const [wire, bulbs] = linesOf(grid);
    expect(wire).toBe(`${GARLAND_PERIOD.repeat(4)}*`);
    expect(bulbs).toHaveLength(wire.length);
    expect(`${wire}\n${bulbs}`).toMatch(ASCII_ONLY);
    // Süs her dönemin en alçak noktasının ('_') altında.
    [...bulbs].forEach((ch, i) => {
      if (ch !== ' ') expect(wire[i]).toBe('_');
    });
    const ornaments = grid[1].filter((c) => c.ch !== ' ');
    expect(ornaments).toHaveLength(4);
    ornaments.forEach((c) => {
      expect(['o', '@', '*']).toContain(c.ch);
      expect(ORNAMENT_TONES).toContain(c.tone);
    });
    expect(grid[0].filter((c) => c.ch === '*').every((c) => c.tone === 'star')).toBe(true);
  });

  test('fits whole periods to the header width and spreads the rest as letter spacing', () => {
    expect(fitGarland(0, 8)).toBeNull();
    expect(fitGarland(1000, 0)).toBeNull();
    [[1440, 9], [1080, 9], [375, 7.2], [320, 7.2]].forEach(([width, charWidth]) => {
      const { periods, spacing } = fitGarland(width, charWidth);
      const chars = periods * GARLAND_PERIOD.length + 1;
      expect(spacing).toBeGreaterThanOrEqual(0);
      // Zincir header genişliğini tam dolduruyor (piksel altı hassasiyet).
      expect(chars * (charWidth + spacing)).toBeCloseTo(width, 6);
      // Bir dönem daha sığmıyor.
      expect((chars + GARLAND_PERIOD.length) * charWidth).toBeGreaterThan(width);
    });
  });

  test('renders decorative, staggered, inside the header on themed pages', () => {
    renderAt('/etkinlikler', <Header />);
    const garland = screen.getByTestId('winter-garland');
    expect(garland).toHaveAttribute('aria-hidden', 'true');
    expect(garland.closest('header')).not.toBeNull();
    const lines = screen.getByTestId('winter-garland-art').textContent.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toHaveLength(FALLBACK_PERIODS * GARLAND_PERIOD.length + 1);
    const animated = gridRuns(buildGarland(FALLBACK_PERIODS)).flat().filter((r) => r.index != null);
    expect(new Set(animated.map((r) => r.index)).size).toBe(animated.length);
  });

  test.each(UNTHEMED)('renders nothing on %s', (path) => {
    renderAt(path, <WinterGarland />);
    expect(screen.queryByTestId('winter-garland')).not.toBeInTheDocument();
  });

  test('re-fits on resize and disconnects its observer on unmount', () => {
    const originalRO = window.ResizeObserver;
    let ro;
    window.ResizeObserver = jest.fn((callback) => {
      ro = { callback, observe: jest.fn(), disconnect: jest.fn() };
      return ro;
    });
    const width = jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
    const rect = jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ width: 80, height: 10, top: 0, left: 0, right: 80, bottom: 10, x: 0, y: 0 });

    const { unmount } = renderAt('/', <WinterGarland />);
    // 400px, 8px/karakter: (400 - 8) / 64 = 6 dönem.
    expect(screen.getByTestId('winter-garland-art').textContent.split('\n')[0]).toHaveLength(49);
    width.mockReturnValue(800);
    act(() => ro.callback([]));
    expect(screen.getByTestId('winter-garland-art').textContent.split('\n')[0]).toHaveLength(97);
    unmount();
    expect(ro.disconnect).toHaveBeenCalled();

    width.mockRestore();
    rect.mockRestore();
    window.ResizeObserver = originalRO;
  });
});

describe('AsciiPageDecor', () => {
  test.each(DECOR_LAYOUTS)('%s layout: rectangular ASCII grids of starred, ornamented pines on a snow line', (layout) => {
    DECOR_GRIDS[layout].forEach(([side, grid]) => {
      expect(['left', 'right']).toContain(side);
      const lines = linesOf(grid);
      expect(isRect(lines)).toBe(true);
      expect(lines.join('\n')).toMatch(ASCII_ONLY);
      expect(lines[lines.length - 1]).toMatch(/^[.:*~_]+$/);
      const tones = grid.flat().map((c) => c.tone);
      expect(tones.filter((t) => t === 'star').length).toBeGreaterThanOrEqual(1);
      expect(tones.filter((t) => ORNAMENT_TONES.includes(t)).length).toBeGreaterThanOrEqual(3);
    });
  });

  test('ships big trees: 8-12 line pines on page bands, up to 14 on the home hero', () => {
    const treeHeights = (grid) => {
      const heights = [];
      grid.forEach((row, r) =>
        row.forEach((cell, c) => {
          if (cell.tone !== 'star') return;
          const trunk = grid.findIndex((line, r2) => r2 > r && line[c].tone === 'trunk');
          if (trunk > r) heights.push(trunk - r + 1);
        })
      );
      return heights;
    };
    DECOR_LAYOUTS.forEach((layout) => {
      const heights = DECOR_GRIDS[layout].flatMap(([, grid]) => treeHeights(grid));
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(6);
      expect(Math.max(...heights)).toBeGreaterThanOrEqual(layout === 'ground' ? 10 : 12);
      expect(Math.max(...heights)).toBeLessThanOrEqual(layout === 'hero' ? 14 : 12);
    });
  });

  test('renders decorative art per side and centres flanking layouts', () => {
    renderAt('/hakkimizda', <AsciiPageDecor layout="flank" />);
    const decor = screen.getByTestId('ascii-page-decor');
    expect(decor).toHaveAttribute('aria-hidden', 'true');
    expect(decor).toHaveClass('wt-decor', 'wt-decor--flank');
    expect(decor.querySelectorAll('pre')).toHaveLength(2);
    expect(decor.querySelector('.wt-decor__art--left')).not.toBeNull();
    expect(decor.querySelector('.wt-decor__art--right')).not.toBeNull();
  });

  test('top variant keeps the decor in the title band', () => {
    renderAt('/projeler', <AsciiPageDecor layout="flank" top />);
    expect(screen.getByTestId('ascii-page-decor')).toHaveClass('wt-decor--top');
  });

  test('snow cap: one centred-star line for desktop, a mini tree row for mobile', () => {
    const line = linesOf(buildCapLine())[0];
    expect(line).toMatch(/^[.:*~_]+$/);
    const center = buildCapLine()[0][(line.length - 1) / 2];
    expect(center).toEqual({ ch: '*', tone: 'star' });
    const trees = linesOf(buildMiniTrees());
    expect(isRect(trees)).toBe(true);
    expect(trees.join('\n')).toMatch(ASCII_ONLY);

    renderAt('/etkinlikler', <AsciiSnowCap align="center" />);
    const cap = screen.getByTestId('ascii-snowcap');
    expect(cap).toHaveAttribute('aria-hidden', 'true');
    expect(cap).toHaveClass('wt-snowcap--center');
    expect(cap.querySelector('.wt-snowcap__line')).not.toBeNull();
    expect(cap.querySelector('.wt-snowcap__trees')).not.toBeNull();
  });

  test('divider: rectangular ASCII with five mini pines over an unbroken snow line', () => {
    const lines = linesOf(buildDivider());
    expect(isRect(lines)).toBe(true);
    expect(lines.join('\n')).toMatch(ASCII_ONLY);
    expect(lines[lines.length - 1]).toMatch(/^[.:*~_/\\]+$/);
    expect(lines[0].match(/\*/g)).toHaveLength(5);

    renderAt('/', <AsciiDivider tone="light" />);
    const divider = screen.getByTestId('ascii-divider');
    expect(divider).toHaveAttribute('aria-hidden', 'true');
    expect(divider.querySelector('pre')).toHaveClass('wt-art--light');
  });

  test.each(UNTHEMED)('renders no decor, snow cap or divider on %s', (path) => {
    renderAt(
      path,
      <>
        <AsciiPageDecor layout="right" />
        <AsciiPageDecor layout="hero" />
        <AsciiSnowCap />
        <AsciiDivider />
      </>
    );
    expect(screen.queryByTestId('ascii-page-decor')).not.toBeInTheDocument();
    expect(screen.queryByTestId('ascii-snowcap')).not.toBeInTheDocument();
    expect(screen.queryByTestId('ascii-divider')).not.toBeInTheDocument();
  });
});
