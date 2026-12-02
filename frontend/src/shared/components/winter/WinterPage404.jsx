import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

// Sezon boyunca Page404'ün yerini alıyor: terminalde `cd` hatası ve kara
// gömülmüş bir kardan adam. SEO kısmı Page404 ile aynı (başlık + noindex).

export const NOT_FOUND_MESSAGE = 'bash: cd: böyle bir sayfa yok — kar altında kalmış olabilir';

// Yalnızca ASCII; satırlar <pre> içinde birebir hizalı.
export const SNOWMAN_404 = [
  '      _____      ',
  '     |     |     ',
  '   __|_____|__   ',
  '    (  o o  )    ',
  '    (   >   )    ',
  '    ~=======~\\   ',
  ' \\_(    *    )_/ ',
  '  (     *     )  ',
  "   '---------'   ",
].join('\n');

const MAX_PATH = 48;

/** Adres çubuğundaki yolu okunur hâliyle, aşırı uzunsa kısaltarak veriyor. */
export function displayPath(pathname = '/') {
  let path = String(pathname || '/');
  try {
    path = decodeURI(path);
  } catch {
    // Bozuk kaçış dizisi: ham yol gösteriliyor.
  }
  return path.length > MAX_PATH ? `${path.slice(0, MAX_PATH - 3)}...` : path;
}

const WinterPage404 = () => {
  const { pathname } = useLocation();

  return (
    <section className="wt-404">
      {/* defer={false}: başlık render'da yazılsın; GA page_view doğru başlıkla gitsin. */}
      <Helmet defer={false}>
        <title>Sayfa bulunamadı | MACS</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <h1 className="wt-404__title">
        <span className="wt-404__code">404</span> sayfa bulunamadı
      </h1>

      <div className="wt-term wt-term--404">
        <div className="wt-term__bar" aria-hidden="true">
          <span className="wt-term__dot" />
          <span className="wt-term__dot" />
          <span className="wt-term__dot" />
          <span className="wt-term__title">macs@esogu: ~</span>
        </div>

        <div className="wt-term__body wt-404__body">
          <pre className="wt-404__art" aria-hidden="true" data-testid="snowman-404">
            {SNOWMAN_404}
          </pre>
          <div className="wt-404__text">
            <p className="wt-term__line">
              <span className="wt-term__ps1" aria-hidden="true">$</span> cd {displayPath(pathname)}
            </p>
            <p className="wt-term__line wt-term__line--error">{NOT_FOUND_MESSAGE}</p>
            <p className="wt-term__line" aria-hidden="true">
              <span className="wt-term__ps1">$</span> <span className="wt-term__cursor">█</span>
            </p>
          </div>
        </div>
      </div>

      <Link to="/" className="wt-404__btn">
        Ana sayfaya dön
      </Link>
    </section>
  );
};

export default WinterPage404;
