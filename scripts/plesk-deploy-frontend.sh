#!/usr/bin/env bash
#
# Frontend'i (CRA + craco) sunucuda derleyip Plesk httpdocs'a yayinlar.
#
# Plesk Git eklentisi repoyu PUBLIC OLMAYAN bir dizine (or. private/macs-website-src)
# ceker; "Additional deployment actions" bu scripti calistirir:
#   bash scripts/plesk-deploy-frontend.sh
# Ayrintili kurulum: deploy/plesk/FRONTEND.md
#
# Kullanim:
#   bash scripts/plesk-deploy-frontend.sh             # build + yayinla
#   bash scripts/plesk-deploy-frontend.sh --rollback  # son yedegi geri yukle
#
# Ortam degiskenleri (hepsi opsiyonel, varsayilanlar canli Plesk duzeni icin):
#   MACS_FRONTEND_ENV_FILE   build env dosyasi (REACT_APP_*), repo ve httpdocs disinda
#                            varsayilan: /var/www/vhosts/macsclub.com.tr/private/frontend.env
#   MACS_FRONTEND_TARGET     yayin dizini (bos verilirse script durur)
#                            varsayilan: /var/www/vhosts/macsclub.com.tr/httpdocs
#   MACS_FRONTEND_BACKUP_DIR geri alma icin onceki yayinin kopyasi
#                            varsayilan: /var/www/vhosts/macsclub.com.tr/private/frontend-previous
#   MACS_FRONTEND_LOCK_FILE  eszamanli deploy kilidi
#                            varsayilan: ${TMPDIR:-/tmp}/macs-frontend-deploy.lock
#   MACS_FRONTEND_LOCK_MODE  auto (varsayilan) | flock | mkdir — test icin kilit turunu zorlar
#
# Cikis kodlari: 0 basarili, 1 dogrulama/build/yayin hatasi, 2 kullanim hatasi.

set -euo pipefail
umask 022

log() { printf '[plesk-deploy-frontend] %s\n' "$*"; }
die() { printf '[plesk-deploy-frontend] HATA: %s\n' "$*" >&2; exit 1; }

usage() {
  sed -n '2,25p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

MODE=deploy
for arg in "$@"; do
  case "$arg" in
    --rollback) MODE=rollback ;;
    -h|--help) usage; exit 0 ;;
    *) printf 'Bilinmeyen arguman: %s\n\n' "$arg" >&2; usage >&2; exit 2 ;;
  esac
done

# --- Repo koku: Plesk hangi cwd ile calistirirsa calistirsin scriptin yerinden bul ---
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd -P)"
FRONTEND_DIR="$REPO_ROOT/frontend"
BUILD_DIR="$FRONTEND_DIR/build"
[ -f "$FRONTEND_DIR/package.json" ] || die "frontend/package.json bulunamadi (repo koku: $REPO_ROOT)."

VHOST_ROOT=/var/www/vhosts/macsclub.com.tr
ENV_FILE="${MACS_FRONTEND_ENV_FILE:-$VHOST_ROOT/private/frontend.env}"
TARGET="${MACS_FRONTEND_TARGET-$VHOST_ROOT/httpdocs}"
BACKUP_DIR="${MACS_FRONTEND_BACKUP_DIR-$VHOST_ROOT/private/frontend-previous}"
LOCK_FILE="${MACS_FRONTEND_LOCK_FILE:-${TMPDIR:-/tmp}/macs-frontend-deploy.lock}"
LOCK_MODE="${MACS_FRONTEND_LOCK_MODE:-auto}"

# Plesk'in yonettigi / bizim olmayan dosyalar: rsync --delete bunlara dokunmaz.
# Kok-baglantili ('/' ile baslayan) desenler yalniz hedef kokunu etkiler.
PROTECT_EXCLUDES=(
  --exclude=/.well-known/   # Let's Encrypt / ACME dogrulamasi
  --exclude=/.user.ini      # Plesk PHP ayarlari
  --exclude=/.htpasswd
  --exclude=/.htpasswds/
  --exclude=/plesk-stat/
  --exclude=/webstat/
  --exclude=/webstat-ssl/
  --exclude=/ftp_stat/
  --exclude=/anon_ftp/
  --exclude=/cgi-bin/
  --exclude=/error_docs/
)

# rsync: -rlt (izin/sahip kopyalanmaz) -> httpdocs dizininin Plesk izinleri bozulmaz,
# yeni dosyalar umask 022 ile olusur.
RSYNC_PUBLISH=(rsync -rlt)

# --- Hedef dizin dogrulamasi ---
[ -n "$TARGET" ] || die "MACS_FRONTEND_TARGET bos olamaz."
[ "$TARGET" != "/" ] || die "MACS_FRONTEND_TARGET '/' olamaz."
[ -d "$TARGET" ] || die "Hedef dizin yok: $TARGET"
TARGET_REAL="$(cd "$TARGET" && pwd -P)"
[ "$TARGET_REAL" != "/" ] || die "Hedef dizin '/' olarak cozuluyor: $TARGET"
case "$TARGET_REAL/" in
  "$REPO_ROOT"/*) die "Hedef dizin repo icinde olamaz: $TARGET_REAL" ;;
esac
case "$REPO_ROOT/" in
  "$TARGET_REAL"/*) die "Repo yayin dizininin icinde (public!). Plesk Git deployment path'i httpdocs disina alin: $REPO_ROOT" ;;
esac

[ -n "$BACKUP_DIR" ] && [ "$BACKUP_DIR" != "/" ] || die "MACS_FRONTEND_BACKUP_DIR gecersiz."
if [ -d "$BACKUP_DIR" ]; then
  BACKUP_REAL="$(cd "$BACKUP_DIR" && pwd -P)"
  [ "$BACKUP_REAL" != "$TARGET_REAL" ] || die "Yedek dizini hedefle ayni olamaz."
  case "$BACKUP_REAL/" in
    "$TARGET_REAL"/*) die "Yedek dizini yayin dizininin icinde olamaz (public olur)." ;;
  esac
fi

command -v rsync >/dev/null 2>&1 || die "rsync bulunamadi. Sunucuya rsync kurun (or. 'apt-get install rsync')."

# --- Eszamanlilik kilidi: ust uste gelen webhook deploy'lari carpismasin ---
acquire_lock() {
  local mode="$LOCK_MODE"
  if [ "$mode" = auto ]; then
    if command -v flock >/dev/null 2>&1; then mode="flock"; else mode="mkdir"; fi
  fi
  case "$mode" in
    flock)
      command -v flock >/dev/null 2>&1 || die "flock bulunamadi."
      exec 9>"$LOCK_FILE" || die "Kilit dosyasi acilamadi: $LOCK_FILE"
      flock -n 9 || die "Baska bir frontend deploy'u suruyor (kilit: $LOCK_FILE)."
      ;;
    mkdir)
      LOCK_DIR="$LOCK_FILE.d"
      if ! mkdir "$LOCK_DIR" 2>/dev/null; then
        local holder=""
        holder="$(cat "$LOCK_DIR/pid" 2>/dev/null || true)"
        if [ -n "$holder" ] && ! kill -0 "$holder" 2>/dev/null; then
          log "Sahipsiz kilit temizleniyor (pid $holder artik yok)."
          rm -rf "$LOCK_DIR"
          mkdir "$LOCK_DIR" 2>/dev/null || die "Kilit alinamadi: $LOCK_DIR"
        else
          die "Baska bir frontend deploy'u suruyor (kilit: $LOCK_DIR, pid ${holder:-?})."
        fi
      fi
      echo "$$" >"$LOCK_DIR/pid"
      trap 'rm -rf "$LOCK_DIR"' EXIT
      trap 'exit 130' INT
      trap 'exit 143' TERM
      ;;
    *) die "Gecersiz MACS_FRONTEND_LOCK_MODE: $mode (auto|flock|mkdir)" ;;
  esac
  log "Kilit alindi ($mode)."
}
acquire_lock

# --- Geri alma ---
if [ "$MODE" = rollback ]; then
  [ -d "$BACKUP_DIR" ] || die "Yedek dizini yok: $BACKUP_DIR"
  [ -f "$BACKUP_DIR/index.html" ] || die "Yedekte index.html yok, geri alma iptal: $BACKUP_DIR"
  log "Yedekten geri yukleniyor: $BACKUP_DIR -> $TARGET_REAL"
  "${RSYNC_PUBLISH[@]}" --exclude=/index.html "${PROTECT_EXCLUDES[@]}" "$BACKUP_DIR/" "$TARGET_REAL/"
  cp "$BACKUP_DIR/index.html" "$TARGET_REAL/.index.html.tmp"
  mv -f "$TARGET_REAL/.index.html.tmp" "$TARGET_REAL/index.html"
  "${RSYNC_PUBLISH[@]}" --delete "${PROTECT_EXCLUDES[@]}" "$BACKUP_DIR/" "$TARGET_REAL/"
  log "BASARILI: geri alma tamamlandi."
  exit 0
fi

# --- Node 20+ bul ---
node_major() { node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; }
NODE_OK=0
if command -v node >/dev/null 2>&1 && [ "$(node_major)" -ge 20 ]; then
  NODE_OK=1
else
  for v in 24 22 20; do
    if [ -x "/opt/plesk/node/$v/bin/node" ]; then
      PATH="/opt/plesk/node/$v/bin:$PATH"
      export PATH
      NODE_OK=1
      break
    fi
  done
fi
[ "$NODE_OK" = 1 ] || die "Node.js 20+ bulunamadi. Plesk Node.js eklentisini kurun (/opt/plesk/node/{24,22,20}) veya PATH'e node >= 20 ekleyin."
command -v npm >/dev/null 2>&1 || die "npm bulunamadi (node: $(command -v node))."
log "Node $(node -v) ($(command -v node)), npm $(npm -v)"

# --- Build env dosyasi ---
[ -f "$ENV_FILE" ] || die "Build env dosyasi yok: $ENV_FILE (bkz. deploy/plesk/FRONTEND.md)"
[ -r "$ENV_FILE" ] || die "Build env dosyasi okunamiyor: $ENV_FILE"
if [ -n "$(find "$ENV_FILE" -perm -004 2>/dev/null)" ]; then
  log "UYARI: $ENV_FILE herkes tarafindan okunabilir; 'chmod 600' onerilir."
fi
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a
[ -n "${REACT_APP_API_URL:-}" ] || die "REACT_APP_API_URL bos veya tanimsiz ($ENV_FILE)."
case "$REACT_APP_API_URL" in
  */) die "REACT_APP_API_URL sonda '/' olmamali: $REACT_APP_API_URL" ;;
  http://*|https://*) ;;
  *) die "REACT_APP_API_URL http(s):// ile baslamali: $REACT_APP_API_URL" ;;
esac
# Deger degil yalniz anahtar isimleri yazilir (token sizmasin).
log "Build env: $(env | sed -n 's/^\(REACT_APP_[A-Z0-9_]*\)=.*/\1/p' | sort | tr '\n' ' ')"
log "API: $REACT_APP_API_URL"

# --- Surum bilgisi ---
if command -v git >/dev/null 2>&1 && git -C "$REPO_ROOT" rev-parse --git-dir >/dev/null 2>&1; then
  GIT_BRANCH="$(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"
  GIT_SHA="$(git -C "$REPO_ROOT" rev-parse --short HEAD 2>/dev/null || echo '?')"
  log "Kaynak: branch $GIT_BRANCH, commit $GIT_SHA"
else
  GIT_BRANCH="?"; GIT_SHA="?"
  log "Kaynak: git bilgisi yok ($REPO_ROOT bir git calisma kopyasi degil)."
fi

# --- Build (hata olursa httpdocs'a hic dokunulmaz) ---
cd "$FRONTEND_DIR"
log "npm ci..."
npm ci --no-audit --no-fund
log "npm run build..."
CI=false npm run build

[ -f "$BUILD_DIR/index.html" ] || die "Build ciktisinda index.html yok: $BUILD_DIR"
[ -d "$BUILD_DIR/static/js" ] && [ -n "$(ls -A "$BUILD_DIR/static/js")" ] \
  || die "Build ciktisinda static/js bos: $BUILD_DIR"
[ -f "$BUILD_DIR/.htaccess" ] || log "UYARI: build/.htaccess yok; Apache SPA yonlendirmesi calismaz."

# --- Onceki yayini yedekle ---
mkdir -p "$BACKUP_DIR"
BACKUP_REAL="$(cd "$BACKUP_DIR" && pwd -P)"
[ "$BACKUP_REAL" != "$TARGET_REAL" ] || die "Yedek dizini hedefle ayni olamaz."
case "$BACKUP_REAL/" in
  "$TARGET_REAL"/*) die "Yedek dizini yayin dizininin icinde olamaz." ;;
esac
if [ -f "$TARGET_REAL/index.html" ]; then
  log "Mevcut yayin yedekleniyor -> $BACKUP_REAL"
  rsync -a --delete "${PROTECT_EXCLUDES[@]}" "$TARGET_REAL/" "$BACKUP_REAL/"
else
  log "Hedefte index.html yok; yedek atlandi (onceki yedek korunuyor)."
fi

# --- Asamali yayin: istemci hicbir an eksik bundle'a isaret eden index.html almasin ---
log "Yayin 1/3: yeni dosyalar (index.html haric)"
"${RSYNC_PUBLISH[@]}" --exclude=/index.html "${PROTECT_EXCLUDES[@]}" "$BUILD_DIR/" "$TARGET_REAL/"
log "Yayin 2/3: index.html (atomik)"
cp "$BUILD_DIR/index.html" "$TARGET_REAL/.index.html.tmp"
mv -f "$TARGET_REAL/.index.html.tmp" "$TARGET_REAL/index.html"
log "Yayin 3/3: eski dosyalar temizleniyor"
"${RSYNC_PUBLISH[@]}" --delete "${PROTECT_EXCLUDES[@]}" "$BUILD_DIR/" "$TARGET_REAL/"

log "BASARILI: branch $GIT_BRANCH, commit $GIT_SHA -> $TARGET_REAL"
