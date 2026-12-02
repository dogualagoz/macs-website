# Kış sezon teması — tasarım ("ASCII kış")

## Amaç
Halloween teması gibi geçici sezon havası. `design/winter` branch'inde kalır, main'e merge edilmez; Vercel production branch'i sezonda `design/winter`, sonra tekrar `main`.

## Yön
İlk sürüm (Noel şapkası, header ışık zinciri, kart kar kenarları, hediye kurdelesi, SVG şehir silüeti, nokta kar) site sahibine "clip-art" geldi ve tamamen kaldırıldı. Yerine ASCII/terminal estetiği: Matematik ve Bilgisayar topluluğuna uyuyor.

İkinci sürüm (yalnız ana sayfada hero karı, footer manzarası) sahibine fazla seyrek geldi: "Tema sadece ana sayfada görünüyor, TÜM sayfalarda istiyorum; çok daha yoğun olsun, ağaçlar ve aklına ne gelirse ekle." Üçüncü sürüm (bu belge) bol ve şenlikli ama hâlâ elle kurulmuş: her sayfada kar, header süsü, başlık bantlarında çam kümeleri, geniş footer manzarası. Rastgele gürültü değil, ızgaraya oturan kompozisyon; içerik okunur kalır.

- Yazı: `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace` (`--wt-mono`). Web fontu yüklenmez.
- Renk: karakterler buz tonlarında (`#e0f2fe`, `#bae6fd`) değişen opaklıkta; kehribar `#fbbf24` vurgu (yıldız, süs, pencere ışığı, havai fişek); zenginlik için yumuşak kırmızı `#f87171` ve yeşil `#86efac` süs ve hediyelerde. Açık zeminde (`.wt-art--light`) çam ve kar lacivert/koyu buz tonunda.
- Çizim yalnız ASCII; tek istisna imleç `█`. Hizalama `white-space: pre` ve ayarlı `line-height` ile birebir.
- Her dekoratif öğe `aria-hidden`, `pointer-events: none`, `prefers-reduced-motion` açıkken animasyonsuz sabit kare.

## Mimari
Halloween mimarisi aynen (commit a17bf91b, branch design/halloween referans):
- Tüm tema CSS'i `frontend/src/styles/themes/winter.css`; tema kuralları `:root[data-theme="winter"]` önekli, `.wt-*` sınıfları yalnız kış bileşenlerinde.
- Bileşenler `frontend/src/shared/components/winter/`. `WinterLayer` public sayfalarda `<html data-theme="winter">` basar; `/admin*` ve `/login` temasız (`isThemedPath`: `decodeURI`, büyük/küçük harf duyarsız, segment sınırı — `/administrasyon` temalı kalır). Yılbaşı penceresinde ayrıca `data-newyear`.
- `season.js`: `NEW_YEAR_AT` = 2027-01-01T00:00+03:00, pencere sonu 2027-01-07T00:00+03:00; geri sayım matematiği saf fonksiyon, saat enjekte edilebilir.
- `hooks.js`: `usePrefersReducedMotion` (değişikliği dinler), `useClock` (enjekte saat, aralık null dönünce durur).
- Ortak ASCII tezgâhı `art.js`: hücre ızgarası (`{ ch, tone }`), parça damgalama (maske harfleriyle ton; `x` opak boş hücre), tohumlu çam üreteci (`pine(boy, tohum)`: tepede yıldız, katlar, gövde, kehribar/kırmızı/yeşil süsler), hazır parçalar (hediyeler, kardan adam, kulübe, duman, ren geyiği, kızak, hilal), `gridRuns` (parlayan hücreler tek tek span, `--i` sıra numarası). `AsciiArt` ızgarayı `<pre>` içinde basar. Ton → CSS sınıfı `wt-art__<ton>`.
- Kar motoru `snowEngine.js` (`useAsciiSnow`): hero'nun yoğun katmanı ve site geneli katman aynı motoru kullanır.
- Mevcut dosyalarda yalnız kanca satırları: `App.js` (WinterLayer, WinterPage404, iki footer varyantının üstünde WinterScene), `Header.jsx` (WinterGarland), `PageHero.jsx` (Etkinlikler + Ekibimiz bandı: AsciiPageDecor, AsciiSnowCap, `page-hero` sınıfı), `SponsorsPage.jsx` (hero ve öne çıkan sponsor paneli), `AboutPage.jsx` (hero + iki ayraç), `NewProjectsPage.jsx`, `NewProjectDetailPage.jsx`, `EventDetailPage.jsx`, `HeroSection.jsx` (HeroSnow, NewYearCountdown, hero çamları), `HomePage.jsx` + `DashBoard.jsx` (ayraçlar), `EventCard.jsx` + `NewProjectCard.jsx` (`wt-cap` sınıfı), `tailwind.config.js` (CSS değişkenli renkler), `public/index.html` (theme-color), `GradientBackground.jsx` (`macs-shimmer-base` sınıfı).
- Yeni her parça temasız yolda (`/admin*`, `/login`) hiçbir şey basmaz (`isThemedPath` kontrolü) ya da CSS'i `:root[data-theme="winter"]` önekli; admin ve login'de ne kar ne süs var (testli).

## Kapsam
1. **Site geneli ASCII kar** (`GlobalSnow`): WinterLayer temalı her sayfada bir kez mount eder; tek sabit, tam ekran `<canvas>`, sayfa zeminlerinin üstünde, çerez bandı ve header'ın altında. `* . + ' \` o` karakterleri üç derinlik katmanında; masaüstünde ~110, 640px altında ~45 tane. Beyaz bölümlerde de seçilsin diye her tanenin altında ince lacivert kontur (koyu zeminde fark edilmez); taneler küçük ve soluk, metin okunur. Yakın katman görünüm alanının dibinde ince bir kar yığını bırakır: sütun başına seviye, karakter seviyeyle büyür (`. , : ;`, en üstte `'`), tavanlı ve yavaşça erir. Sekme gizliyken durur. Reduced motion'da hiç mount edilmez (kaydırırken sabit duran taneler kir gibi görünürdü).
2. **Hero ön plan karı** (`HeroSnow`): aynı motor, bir boy büyük ve daha parlak taneler; masaüstünde ~95, mobilde ~40. Site geneli karla üst üste hero'yu kar fırtınası gibi gösterir. Hero ekran dışındayken durur. Reduced motion: tek sabit kare.
3. **Header süsü** (`WinterGarland`): header'ın alt kenarından sarkan iki satırlık zincir, `*~-._.-~` deseni; yıldızlar telde kehribar, `o @ *` süsler her dönemin en alçak noktasının altında kehribar/kırmızı/yeşil, kaydırılmış zamanlamayla parlar. Header'ın içinde mutlak konumlu (`top: 100%`, `left/right: 0`): genişliği her iki hâlde (tam genişlik bar ve kaydırınca "pill") header kutusundan gelir; pill'de yuvarlak uçların içinden (22px) başlar. Sığan tam dönem sayısı basılır, kalan pikseller harf aralığına dağıtılır: zincir iki uçta da `*` ile kenara tam oturur. Mobilde 12px, daha kısa. Lacivert hale ile beyaz şeridin üstünde de seçilir.
4. **Sayfa başlığı süsleri** (`AsciiPageDecor`, `AsciiSnowCap`): her public sayfanın üst bandında, ≥1024px'te mutlak konumlu çam kümeleri: 8–12 satırlık yıldızlı ve süslü çamlar, hediye yığınları, kardan adam, aralarında yıldızlı gökyüzü, altta `.:*~*:._` kar çizgisi. Yerleşimler: `right` (sola hizalı başlık: Etkinlikler, Ekibimiz, Sponsorluk, proje detayı), `flank` (ortalı başlık: Hakkımızda, Projeler, öne çıkan sponsor paneli; `top` ile yalnız başlık hizasında), `ground` (sağında kart olan etkinlik detayı: alt kenar boyunca alçak çam sırası). Başlığın üstünde kar kapağı: masaüstünde ortası yıldızlı tek satır, mobilde üç küçük çamlık sıra (dar ekranda büyük kümeler gizli). Bantların hepsi koyu; sanat buz tonlarında. PageHero'nun header boşluğu (eskiden beyaz şerit) temada gece mavisi.
5. **Ana sayfa hero çamları**: hero'nun sol ve sağ alt köşesinde 14 satıra kadar büyük çamlar, hediye ve kardan adam; yalnız ≥1280px'te (metin ve butonlarla çakışmasın), hero arka planı ile içerik arasındaki katmanda.
6. **Bölüm ayraçları** (`AsciiDivider`): ortalı beş küçük süslü çam ve kesintisiz kar çizgisi; ana sayfada Etkinlikler/Projeler arası ve Hakkımızda öncesi, Hakkımızda sayfasında iki bölüm arası. Açık zeminde `tone="light"` (lacivert tonlar). Kenarlar maskeyle kaybolur; mobilde ortası kalır.
7. **Kart kar kapağı**: etkinlik ve proje kartlarının üst ortasında `::after` ile `.:*~*:.` (monospace, lacivert haleli); alternatif metni boş, ekran okuyucu okumaz. SVG, tırtıklı kenar ya da kurdele yok.
8. **Terminal geri sayım** (`NewYearCountdown`): koyu lacivert yarı saydam cam pencere, ince buz kenarı, başlık çubuğunda üç nokta. İstem `$ countdown --until 2027` ve yanıp sönen `█` (reduced motion'da sabit). Gün/saat/dakika/saniye `glyphs.js`'teki 5 satırlık `#` yazı tipiyle `<pre>` içinde büyük rakam, altında küçük etiketler. Ekran okuyucuya düz metin, görünen terminal `aria-hidden`. Dar ekranda rakam boyu viewport'a göre küçülür; yatay kaydırma yok.
9. **Yılbaşı anı**: `NEW_YEAR_AT` sonrasında, pencere açıkken istem `$ echo "Mutlu Yıllar!"`, çıktı büyük ASCII `2027`. `AsciiFireworks` ziyaret başına bir kez (sessionStorage) birkaç patlama oynatır; sonra kendini kaldırır. Reduced motion'da hiç mount edilmez.
10. **Footer ASCII manzara** (`WinterScene`): iki footer varyantının üstünde 168×19 ızgara: hilal ay, yoğun yıldızlı ve karlı gökyüzü (üçte biri parlar), arkada karlı tepeler; önde altı çam (6–14 satır), bacası tüten (duman hücreleri sırayla söner/yanar) ve penceresi sıcak titreyen kulübe, hediye yığınları, kardan adam, kızak çeken ren geyiği, zemin altında kar. Elle yerleştirilmiş, sabit tohumlu; 1280–1920px'te ortalı, mobilde en zengin orta kısım görünür, kenarlar maskeyle kaybolur.
11. **404** (`WinterPage404`): terminal bloğunda ASCII kardan adam, `$ cd <yol>` ve `bash: cd: böyle bir sayfa yok — kar altında kalmış olabilir`. Başlık ve `noindex` korunur. Site geneli kar, header süsü ve footer manzarası burada da var.
12. **Palet**: lacivert yüzeyler gece mavisi, pembe vurgu buz mavisi; butonlarda hover buz parıltısı. Tailwind `macs-*` renkleri CSS değişkeninden.

Takvim: yılbaşı parçaları (`[data-newyear]`, geri sayım, havai fişek) 2027-01-07 00:00'a kadar; kış süslerinin (kar, çamlar, süs zinciri, manzara) kodda bitiş tarihi yok, branch sezon sonunda yayından alınır.

Easter egg:
13. Konami kodu: 0/1 kar taneleri yağar, toplanıp "MACS" yazar, sonra dağılır. `/admin`'e geçilince yarıda kesilir ve dönüşte tekrar oynamaz; sezon bitince saat durur; reduced motion'da kapalı.

## Kısıtlar
- Yeni bağımlılık yok, web fontu yok. Canvas döngüleri requestAnimationFrame; görünmezken durur, DPR sınırlı.
- Erişilebilirlik: süsler `aria-hidden` ve tıklanamaz; geri sayımın düz metni ekran okuyucuda; kontrast korunur.
- Mobilde (320–375px) yatay taşma yok; hero metni okunur kalır. Büyük süsler dar ekranda gizli, yerine küçük çamlık kar kapağı.
- Testler (`winter.test.jsx`): parçaların ve tüm kompozisyonların dikdörtgen ve yalnız ASCII olması, süs renkleri, çam boyları, zincirin header genişliğine oturması, site geneli karın temalı yolda bir kez mount olup `/admin` ve `/login`'de hiç olmaması, söküm ve reduced motion.
- GA / çerez onayı koduna dokunulmaz.
