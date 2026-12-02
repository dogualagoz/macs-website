# Frontend'i Plesk'te yayınlama (macsclub.com.tr)

Frontend (CRA + craco, `frontend/`) artık Vercel'de değil, VPS'teki Plesk'te yayınlanır. Akış (**cron ile polling**):

1. Plesk **Scheduled Task** (cron) her 5 dakikada `scripts/plesk-poll-deploy.sh`'i domain sistem kullanıcısıyla çalıştırır.
2. Script `git ls-remote` ile canlı branch'in (`MACS_FRONTEND_BRANCH`) uzak SHA'sına bakar. Son başarılı deploy ile aynıysa **sessizce çıkar** (npm/build yok, ~1 sn).
3. SHA değiştiyse repoyu **public olmayan** bir dizine (`private/macs-website-auto`) çeker ve `scripts/plesk-deploy-frontend.sh`'i çalıştırır: sunucuda `npm ci` + `npm run build`, sonra `build/` içeriğini `httpdocs`'a aşamalı yayınlar.

> GitHub webhook yöntemi **çalışmadı**: GitHub, Plesk'in webhook adresine (port 8443) ulaşamıyor ("failed to connect to host"). Bu yüzden Plesk'ten GitHub'ı beklemek yerine Plesk GitHub'ı yoklar (pull). Repo public olduğu için kimlik bilgisi/deploy key gerekmez (HTTPS).

API (`api.macsclub.com.tr`) ayrı bir vhost'tur, bu kurulum ona dokunmaz. VPS'te SSH (22) kapalı olduğu için GitHub Actions'tan rsync ile deploy yapılamaz; `.github/workflows/frontend-build.yml` yalnız build kontrolü yapar.

Bu dosyadaki adımları operatör Plesk panelinden elle uygular.

## 1. Ön koşullar

### Node.js 20+

**Tools & Settings → Updates → Add/Remove Components → Node.js support** altında Node.js 20 veya üstünü (tercihen 22/24) kur. Plesk Node'u `/opt/plesk/node/<sürüm>/bin` altına koyar; script `PATH`'te node ≥20 yoksa sırayla `/opt/plesk/node/24`, `22`, `20`'yi dener.

Sunucuda `git` ve `rsync` kurulu olmalı (`git --version`, `rsync --version`). Yoksa script açık bir hata ile durur.

### Domain sistem kullanıcısının kabuğu

**Websites & Domains → macsclub.com.tr → Hosting & DNS → Hosting** (veya **Web Hosting Access**) altında sistem kullanıcısının SSH erişimini **`/bin/bash`** yap. `/bin/bash (chrooted)` veya "Forbidden" seçiliyse Scheduled Task (veya Plesk Git deployment actions) ya hiç çalışmaz ya da chroot içinde `node`/`npm`/`git` bulunamaz. Aboneliğin "Management of access to the server over SSH" yetkisi açık olmalı. (SSH portu dışarıya kapalı olsa da bu ayar Plesk içinden çalıştırılan komutlar için gerekir.)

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
# Canlıya çıkacak branch (poll-deploy okur). Değiştirmek = bu satırı düzenlemek (bkz. §4).
MACS_FRONTEND_BRANCH=design/winter
# Opsiyonel: büyük build'lerde bellek sınırı
# NODE_OPTIONS=--max-old-space-size=2048
```

`MACS_FRONTEND_BRANCH` verilmezse `main` kullanılır. Script bu dosyayı `source` etmeden yalnız `MACS_FRONTEND_*` satırlarını okur; aynı ad ortam değişkeni olarak verilirse o öncelikli olur.

GA4 ölçüm kimliği (`G-…`) kodda sabittir (`frontend/src/shared/analytics/analytics.js`) ve KVKK çerez onayına bağlıdır; env değişkeni gerekmez.

İzin ve sahiplik (domain sistem kullanıcısı `<domain-kullanicisi>` ile; Plesk'te **Websites & Domains → Hosting** ekranında görünür):

```sh
chown <domain-kullanicisi>:psacln /var/www/vhosts/macsclub.com.tr/private/frontend.env
chmod 600 /var/www/vhosts/macsclub.com.tr/private/frontend.env
```

Script dosya yoksa, `REACT_APP_API_URL` boşsa, sonda `/` varsa veya `http(s)://` ile başlamıyorsa `httpdocs`'a **dokunmadan** durur. Log'a yalnız anahtar adlarını yazar, değerleri (token) yazmaz; dosya herkesçe okunabilirse uyarı verir.

Varsayılan yollar ortam değişkenleriyle değiştirilebilir: `MACS_FRONTEND_ENV_FILE`, `MACS_FRONTEND_TARGET` (varsayılan `httpdocs`), `MACS_FRONTEND_BACKUP_DIR` (varsayılan `private/frontend-previous`), `MACS_FRONTEND_LOCK_FILE`. Poll scripti için: `MACS_FRONTEND_BRANCH`, `MACS_FRONTEND_REPO_URL` (varsayılan `https://github.com/dogualagoz/macs-website.git`), `MACS_FRONTEND_SRC_DIR` (varsayılan `private/macs-website-auto`), `MACS_FRONTEND_STATE_FILE` (varsayılan `private/frontend-deployed-sha`), `MACS_FRONTEND_LOG_FILE` (varsayılan `private/frontend-deploy.log`).

## 3. Cron ile otomatik deploy (birincil yöntem)

### 3.1 Tek seferlik kurulum (bootstrap)

Cron komutu kaynak klonundaki scripti çalıştıracağı için klon önce elle oluşturulmalıdır (yumurta-tavuk). **Plesk → Websites & Domains → macsclub.com.tr → SSH Terminal**'de (domain kullanıcısıyla):

```sh
git clone --branch design/winter https://github.com/dogualagoz/macs-website.git /var/www/vhosts/macsclub.com.tr/private/macs-website-auto \
  && bash /var/www/vhosts/macsclub.com.tr/private/macs-website-auto/scripts/plesk-poll-deploy.sh --force
```

> `main`'de bu scriptler henüz yoksa (`design/winter` canlıya alınıyorsa) klonu **mutlaka scriptleri içeren branch'ten** (`--branch design/winter`) yap. `main`'e merge edildikten sonra `main` kullanılabilir. Çıktıda `BASARILI: … yayinlandi.` satırını gör.

Klon dizini kesinlikle `httpdocs` (veya altı) olmamalı; script de bu durumda çalışmayı reddeder (ve tersi: `httpdocs` klonun içindeyse `git clean` yayını silerdi, bu da reddedilir).

### 3.2 Scheduled Task

**Websites & Domains → macsclub.com.tr → Scheduled Tasks → Add Task**:

- **Task type:** Run a command
- **Command:** `bash /var/www/vhosts/macsclub.com.tr/private/macs-website-auto/scripts/plesk-poll-deploy.sh`
- **Run:** Cron style → `*/5 * * * *` (her 5 dakikada)
- **Run as:** domain sistem kullanıcısı (§1'deki shell `/bin/bash` olmalı; `root` seçme)
- Çıktı bildirimi: değişiklik yokken script **hiçbir şey yazmaz**; e-posta yalnız deploy/hata olduğunda gelir ("Send notification" için *Errors only* veya *Non-empty output* uygundur).

Her tick'te script önce `git ls-remote` ile (ucuz) SHA karşılaştırır; üst üste binen çalışmalar kilitle ("Baska bir poll/deploy suruyor; atlandi") hemen çıkar.

> Cron, scripti klondan çalıştırır ve klon her deploy'da güncellenir; yani script de canlı branch'in kendi sürümüdür. Bu kabul edilebilir: script kendini `main()` içinde yükleyip çalıştığı için çalışırken dosyanın değişmesi sorun çıkarmaz. Branch'te `scripts/plesk-deploy-frontend.sh` yoksa deploy net bir hatayla düşer.

### 3.3 Hata durumu

Build/deploy düşerse `httpdocs`'a dokunulmaz, durum dosyası (`private/frontend-deployed-sha`) güncellenmez ve başarısız SHA `private/frontend-deployed-sha.failed`'a yazılır. Sonraki tick'ler aynı SHA'yı **yeniden build etmez** (sessizce atlar). Yeni bir commit gelince atlama otomatik kalkar. Aynı SHA'yı elle yeniden denemek için `--force` (bkz. §5). Fetch/ağ hataları SHA'yı "bozuk" işaretlemez; sonraki tick yeniden dener.

Log: `private/frontend-deploy.log` (append; boyutu büyürse elle temizle).

## 4. Canlı branch'i değiştirmek

Vercel'deki "production branch" karşılığı: `private/frontend.env` içindeki **`MACS_FRONTEND_BRANCH=`** satırını düzenle (ör. `design/winter` → `main`), kaydet. **Bir sonraki cron tick'inde** (en geç 5 dk) yeni branch çekilip yayınlanır; hemen istersen §5. Seçilen branch'te `scripts/plesk-deploy-frontend.sh` bulunmalıdır.

## 5. Elle anında deploy

- **Scheduled Tasks → görevin yanında Run Now**, veya
- SSH Terminal'de (domain kullanıcısı):

  ```sh
  bash /var/www/vhosts/macsclub.com.tr/private/macs-website-auto/scripts/plesk-poll-deploy.sh --force
  ```

  `--force`: SHA aynı olsa da veya "bozuk" işaretli olsa da yeniden build eder. `--verbose`: değişiklik yokken de tek satır yazar.

## 6. Yayın nasıl yapılır / geri alma

Deploy scripti sırasıyla:

1. Build eder. Build hatasında `httpdocs`'a hiç dokunulmaz.
2. `build/index.html` ve `build/static/js` varlığını kontrol eder.
3. Mevcut `httpdocs`'u `private/frontend-previous`'a yedekler.
4. Yeni dosyaları (index.html hariç) kopyalar → `index.html`'i atomik değiştirir → son geçişte eski dosyaları siler. Böylece istemci hiçbir an eksik bundle'a işaret eden bir `index.html` almaz.

Plesk'e ait dosyalar silinmez: `.well-known/` (Let's Encrypt), `.user.ini`, `.htpasswd`, `plesk-stat/`, `webstat*/`, `cgi-bin/`, `error_docs/` vb.

**Geri alma** (SSH Terminal'den, domain kullanıcısıyla):

```sh
bash /var/www/vhosts/macsclub.com.tr/private/macs-website-auto/scripts/plesk-deploy-frontend.sh --rollback
```

Yalnız **bir önceki** yayın saklanır. Geri alma, durum dosyasını (`frontend-deployed-sha`) değiştirmez: uzak SHA hâlâ "yayında" sayıldığı için cron geri alınan sürümün üstüne aynı commit'i **yeniden yayınlamaz**. Ancak bu commit'ten farklı yeni bir SHA (ör. hatayı düzelten commit) gelince normal akış devam eder. Hatalı commit'in tekrar yayınlanmasını önlemek için: ya düzeltme commit'i push'la, ya `MACS_FRONTEND_BRANCH`'i başka bir (sağlam) branch'e çevir, ya da Scheduled Task'ı geçici olarak kapat. (Başarısız deploy'da ise bozuk SHA `.failed` ile otomatik atlanır, bkz. §3.3.)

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

## 9. (Opsiyonel) Plesk Git eklentisi + webhook

Bu yöntem **çalışmadı**: GitHub, Plesk webhook URL'sine (port 8443) ulaşamıyor ("failed to connect to host"). Port açılabilirse veya başka bir tetikleyici bulunursa kullanılabilir; aksi halde gerekmez.

- Plesk Git'te daha önce bir depo eklendiyse **kaldır** (Git → depo → Remove) veya **Deployment mode: Manual** yap. Aksi halde Plesk Git ile cron **çifte build** üretir.
- **İki otomatik yöntemi birlikte çalıştırma.** Plesk Git kalacaksa Scheduled Task'ı kapat; "Additional deployment actions" komutu `bash scripts/plesk-deploy-frontend.sh` olur (deployment path'i yine `httpdocs` dışında, ör. `private/macs-website-src`, olmalı).
- Plesk Git yönteminde canlı branch Git → depo ayarlarından değiştirilir ve geri almada otomatik deploy'u Manual'e almak gerekir.
