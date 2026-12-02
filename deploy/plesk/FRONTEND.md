# Frontend'i Plesk Git ile yayınlama (macsclub.com.tr)

Frontend (CRA + craco, `frontend/`) artık Vercel'de değil, VPS'teki Plesk'te yayınlanır. Akış:

1. GitHub'a push → GitHub webhook Plesk'i tetikler.
2. Plesk Git eklentisi seçili branch'i (ör. `main` veya `design/winter`) **public olmayan** bir dizine çeker.
3. "Additional deployment actions" ile `scripts/plesk-deploy-frontend.sh` çalışır: sunucuda `npm ci` + `npm run build`, sonra `build/` içeriğini `httpdocs`'a aşamalı olarak yayınlar.

API (`api.macsclub.com.tr`) ayrı bir vhost'tur, bu kurulum ona dokunmaz. VPS'te SSH (22) kapalı olduğu için GitHub Actions'tan rsync ile deploy yapılamaz; `.github/workflows/frontend-build.yml` yalnız build kontrolü yapar.

Bu dosyadaki adımları operatör Plesk panelinden elle uygular.

## 1. Ön koşullar

### Node.js 20+

**Tools & Settings → Updates → Add/Remove Components → Node.js support** altında Node.js 20 veya üstünü (tercihen 22/24) kur. Plesk Node'u `/opt/plesk/node/<sürüm>/bin` altına koyar; script `PATH`'te node ≥20 yoksa sırayla `/opt/plesk/node/24`, `22`, `20`'yi dener.

Sunucuda `rsync` kurulu olmalı (`rsync --version`). Yoksa script açık bir hata ile durur.

### Domain sistem kullanıcısının kabuğu

**Websites & Domains → macsclub.com.tr → Hosting & DNS → Hosting** (veya **Web Hosting Access**) altında sistem kullanıcısının SSH erişimini **`/bin/bash`** yap. `/bin/bash (chrooted)` veya "Forbidden" seçiliyse deployment actions ya hiç çalışmaz ya da chroot içinde `node`/`npm` bulunamaz. Aboneliğin "Management of access to the server over SSH" yetkisi açık olmalı. (SSH portu dışarıya kapalı olsa da bu ayar Plesk içinden çalıştırılan komutlar için gerekir.)

### Bellek

CRA build'i ~1–2 GB RAM kullanabilir. Build "JavaScript heap out of memory" ile düşerse `frontend.env` dosyasına `NODE_OPTIONS=--max-old-space-size=2048` ekle (dosya `set -a` ile yüklendiği için build'e geçer).

## 2. Build env dosyası: `private/frontend.env`

CRA `REACT_APP_*` değişkenlerini **build anında** bundle'a gömer; bu yüzden değerler sunucuda, repo ve `httpdocs` dışında durur. Plesk **File Manager** ile (veya Plesk SSH Terminal'den) oluştur:

`/var/www/vhosts/macsclub.com.tr/private/frontend.env`

```sh
# Zorunlu. Sonda '/' olmamalı.
REACT_APP_API_URL=https://api.macsclub.com.tr
# Harita (Mapbox) public token'ı. Boşsa harita bileşeni çalışmaz.
REACT_APP_MAPBOX_TOKEN=
# Şu an kodda okunmuyor (shared/config/env.js'te tanımlı); ileride kullanılmak üzere.
REACT_APP_ENABLE_ANALYTICS=false
REACT_APP_ENABLE_DEBUG=false
# Opsiyonel: büyük build'lerde bellek sınırı
# NODE_OPTIONS=--max-old-space-size=2048
```

GA4 ölçüm kimliği (`G-…`) kodda sabittir (`frontend/src/shared/analytics/analytics.js`) ve KVKK çerez onayına bağlıdır; env değişkeni gerekmez.

İzin ve sahiplik (domain sistem kullanıcısı `<domain-kullanicisi>` ile; Plesk'te **Websites & Domains → Hosting** ekranında görünür):

```sh
chown <domain-kullanicisi>:psacln /var/www/vhosts/macsclub.com.tr/private/frontend.env
chmod 600 /var/www/vhosts/macsclub.com.tr/private/frontend.env
```

Script dosya yoksa, `REACT_APP_API_URL` boşsa, sonda `/` varsa veya `http(s)://` ile başlamıyorsa `httpdocs`'a **dokunmadan** durur. Log'a yalnız anahtar adlarını yazar, değerleri (token) yazmaz; dosya herkesçe okunabilirse uyarı verir.

Varsayılan yollar ortam değişkenleriyle değiştirilebilir: `MACS_FRONTEND_ENV_FILE`, `MACS_FRONTEND_TARGET` (varsayılan `httpdocs`), `MACS_FRONTEND_BACKUP_DIR` (varsayılan `private/frontend-previous`), `MACS_FRONTEND_LOCK_FILE`.

## 3. Plesk Git deposunu ekle

**Websites & Domains → macsclub.com.tr → Git → Add Repository**

1. **Remote Git hosting** seç. Repository URL olarak **SSH** adresini gir: `git@github.com:dogualagoz/macs-website.git`.
2. Plesk bir **SSH public key** gösterir. GitHub'da **repo → Settings → Deploy keys → Add deploy key** ile bu anahtarı ekle; **"Allow write access" işaretsiz** (salt okunur) kalsın.
3. **Deployment mode: Automatic.**
4. **Deployment path / Server path:** `private/macs-website-src` (tam yol `/var/www/vhosts/macsclub.com.tr/private/macs-website-src`).

   > **Deployment path kesinlikle `httpdocs` (veya altı) OLMAMALI.** Plesk varsayılan olarak `httpdocs` önerir. Orada kalırsa repo'nun tamamı — `backend/`, `backend-ts/`, SQL dökümleri, scriptler, git geçmişi — web'den indirilebilir hale gelir. Script de repo `httpdocs` içindeyse çalışmayı reddeder.

5. **Branch:** canlıya çıkacak branch (`main` veya `design/winter`).
6. **Enable additional deployment actions** kutusunu işaretle ve komut olarak gir:

   ```sh
   bash scripts/plesk-deploy-frontend.sh
   ```

   Plesk deployment actions'ı deployment dizininde (`private/macs-website-src`) çalıştırır; script repo kökünü kendi konumundan bulduğu için çalışma dizininden bağımsızdır. Plesk sürümün farklı bir dizinde çalıştırıyorsa mutlak yolu kullan:

   ```sh
   bash /var/www/vhosts/macsclub.com.tr/private/macs-website-src/scripts/plesk-deploy-frontend.sh
   ```

7. Kaydet, ardından **Pull now** / **Deploy now** ile ilk deploy'u çalıştır ve çıktıda `BASARILI: branch …, commit …` satırını gör.

> Script deployment actions'ın çalıştırdığı branch'te bulunmalıdır. `design/winter` canlıya alınacaksa bu commit (script + `.htaccess`) o branch'e de merge edilmiş olmalı; aksi halde komut "No such file" ile düşer.

## 4. GitHub webhook

Plesk Git deposu ayarlarında **Webhook URL** görünür. GitHub'da **repo → Settings → Webhooks → Add webhook**:

- **Payload URL:** Plesk'in verdiği URL
- **Content type:** `application/json`
- **Events:** "Just the push event"

Her push Plesk'i tetikler. Seçili olmayan bir branch'e push da çekme + build'i tetikleyebilir; bu durumda aynı commit yeniden yayınlanır (zararsız, yalnız birkaç dakika CPU). Üst üste gelen deploy'lar kilitle (`flock`, yoksa `mkdir`) engellenir: ikincisi "Baska bir frontend deploy'u suruyor" ile çıkar; son değişiklik bir sonraki push/Pull now ile gelir.

## 5. Canlı branch'i değiştirmek

Vercel'deki "production branch" karşılığı: **Git → depo ayarları → Branch** değerini değiştir (ör. `main` → `design/winter`), kaydet, **Pull now**. Deployment actions otomatik çalışır.

## 6. Yayın nasıl yapılır / geri alma

Script sırasıyla:

1. Build eder. Build hatasında `httpdocs`'a hiç dokunulmaz.
2. `build/index.html` ve `build/static/js` varlığını kontrol eder.
3. Mevcut `httpdocs`'u `private/frontend-previous`'a yedekler.
4. Yeni dosyaları (index.html hariç) kopyalar → `index.html`'i atomik değiştirir → son geçişte eski dosyaları siler. Böylece istemci hiçbir an eksik bundle'a işaret eden bir `index.html` almaz.

Plesk'e ait dosyalar silinmez: `.well-known/` (Let's Encrypt), `.user.ini`, `.htpasswd`, `plesk-stat/`, `webstat*/`, `cgi-bin/`, `error_docs/` vb.

**Geri alma** (SSH portu kapalı olduğu için **Plesk → Websites & Domains → macsclub.com.tr → SSH Terminal** eklentisinden, domain kullanıcısıyla):

```sh
bash /var/www/vhosts/macsclub.com.tr/private/macs-website-src/scripts/plesk-deploy-frontend.sh --rollback
```

Yalnız **bir önceki** yayın saklanır. Geri aldıktan sonra Plesk'te otomatik deploy açık kalırsa bir sonraki push hatalı sürümü tekrar yayınlar: ya hatayı düzelten commit'i push'la ya da geçici olarak Deployment mode'u Manual yap.

## 7. Apache / nginx

- Plesk varsayılanı nginx → Apache'dir. `frontend/public/.htaccess` build'e kopyalanır ve SPA fallback'i (`/etkinlikler` gibi derin linkler → `index.html`), `index.html` için `no-cache`, `/static/` için 1 yıl `immutable`, `/assets/` için 7 gün cache ve güvenlik başlıklarını (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) ayarlar. `/.well-known/` asla yeniden yazılmaz; eksik `/static/` ve `/assets/` dosyaları 404 döner.
- **Serve static files directly by nginx** açıksa statik dosyalar Apache'ye uğramaz ve `.htaccess` başlıkları uygulanmaz. Bu durumda `deploy/nginx/macsclub-frontend.conf` içeriğini **Apache & nginx Settings → Additional nginx directives** alanına yapıştır. `location /` tanımlama: Plesk zaten üretir (duplicate location hatası).

## 8. Doğrulama listesi

- [ ] DNS: `macsclub.com.tr` (ve `www`) A/AAAA kayıtları VPS'i gösteriyor; Vercel'i değil (`dig +short macsclub.com.tr`).
- [ ] TLS: Let's Encrypt sertifikası geçerli; `.well-known` dizini yayın sonrası duruyor (sertifika yenilemesi bozulmamalı).
- [ ] Ana sayfa 200 ve `index.html` no-cache:
  ```sh
  curl -sI https://macsclub.com.tr/ | grep -iE '^HTTP|cache-control|x-frame|x-content|referrer'
  ```
  Beklenen: `200`, `Cache-Control: no-cache, must-revalidate`, üç güvenlik başlığı.
- [ ] Derin link yenileme 200 döner (404 değil):
  ```sh
  curl -sI https://macsclub.com.tr/etkinlikler | head -1
  ```
- [ ] Bundle'lar immutable:
  ```sh
  js=$(curl -s https://macsclub.com.tr/ | grep -o '/static/js/main[^"]*\.js' | head -1)
  curl -sI "https://macsclub.com.tr$js" | grep -iE '^HTTP|cache-control'
  ```
  Beklenen: `200`, `Cache-Control: public, max-age=31536000, immutable`.
- [ ] Bundle doğru API'ye bakıyor: `curl -s "https://macsclub.com.tr$js" | grep -o 'https://api.macsclub.com.tr' | head -1`.
- [ ] API CORS: tarayıcıda siteyi açıp DevTools → Network'te API isteklerinin CORS hatası vermediğini kontrol et (backend'in izinli origin listesinde `https://macsclub.com.tr` olmalı).
- [ ] Repo public değil: `curl -sI https://macsclub.com.tr/backend/` ve `curl -sI https://macsclub.com.tr/scripts/plesk-deploy-frontend.sh` → 200 dönmemeli (SPA fallback'in döndürdüğü `index.html` hariç; içerik HTML olmalı, script/kod olmamalı).

Doğrulama tamamlandıktan sonra eski Vercel projesinin domain bağlantısı ve Git entegrasyonu kaldırılabilir.
