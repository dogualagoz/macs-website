# Kış sezon teması — tasarım

## Amaç
Halloween teması gibi geçici sezon havası. `design/winter` branch'inde kalır, main'e merge edilmez; Vercel production branch'i sezonda `design/winter`, sonra tekrar `main`.

## Yaklaşım
Halloween mimarisi aynen (commit a17bf91b, branch design/halloween referans):
- Tüm tema CSS'i `frontend/src/styles/themes/winter.css`, her kural `:root[data-theme="winter"]` önekli.
- Bileşenler `frontend/src/shared/components/winter/`. `WinterLayer` public sayfalarda `<html data-theme="winter">` basar; `/admin*`, `/login` temasız.
- Mevcut dosyalarda yalnız kanca satırları (main'den rebase çakışması az).
- `prefers-reduced-motion`: kar sabit/gizli, animasyonlar durur.
Seçilmeyen: tüm sayfada yağan kar (harita/okuma bozulur), ses/müzik.

## Kapsam
Temel (sezon boyu, Şubat sonuna dek):
1. Hero'da canvas kar: mobilde az tane, sekme gizliyken durur, fareye hafif kaçış.
2. Kar birikintisi: header alt kenarı ve kart üst kenarlarında ince kar şeridi.
3. Palet: lacivert yüzeyler gece mavisi, pembe vurgu buz mavisi; butonlarda hover buz parıltısı.
4. Footer üstünde karlı Eskişehir silüeti (tramvay, Porsuk köprüsü).
5. 404: eriyen kardan adam, "Bu sayfa eridi".

Yılbaşı (7 Ocak 2027 00:00 Europe/Istanbul'da otomatik kalkar):
6. Header logosunda Noel şapkası, nav altında yanıp sönen ışık zinciri.
7. Hero'da 2027 geri sayımı; 1 Ocak'ta kısa konfeti, sonra "Mutlu yıllar!".
8. Öne çıkan etkinlik kartında hediye kurdelesi.

Easter egg:
9. Konami kodu: 0/1 kar taneleri yağar, toplanıp "MACS" yazar, sonra dağılır.

## Kısıtlar
- Yeni bağımlılık yok. Kar canvas'ı requestAnimationFrame, visibilitychange'de durur, DPR sınırlı.
- Erişilebilirlik: süsler `aria-hidden`, kontrast korunur.
- Mobilde yatay taşma yok; hero metni okunur kalır.
