#!/usr/bin/env bash
#
# Plesk'te frontend'i POLLING ile (cron) otomatik yayinlar.
#
# GitHub webhook'u Plesk'e (8443) ulasamadigi icin push beklemek yerine Plesk
# "Scheduled Tasks" bu scripti her birkac dakikada bir calistirir:
#   1. `git ls-remote` ile branch'in uzak SHA'sini sorar (ucuz; npm/build yok).
#   2. SHA, en son basarili deploy edilenle ayniysa sessizce cikar.
#   3. Farkliysa kaynagi ceker ve ayni repodaki scripts/plesk-deploy-frontend.sh'i calistirir.
# Ayrintili kurulum: deploy/plesk/FRONTEND.md
#
# Kullanim:
#   bash scripts/plesk-poll-deploy.sh              # degisiklik varsa deploy et
#   bash scripts/plesk-poll-deploy.sh --force      # SHA ayni / "bozuk" isaretli olsa da yeniden dene
#   bash scripts/plesk-poll-deploy.sh --verbose    # degisiklik yokken de tek satir yaz
#
# Ayarlar: ortam degiskeni > MACS_FRONTEND_ENV_FILE icindeki satir > varsayilan.
#   MACS_FRONTEND_ENV_FILE   build env dosyasi (deploy scriptiyle ayni)
#                            varsayilan: /var/www/vhosts/macsclub.com.tr/private/frontend.env
#   MACS_FRONTEND_BRANCH     canli branch (varsayilan: main). Degistirmek = env dosyasinda bu satiri duzenlemek.
#   MACS_FRONTEND_REPO_URL   varsayilan: https://github.com/dogualagoz/macs-website.git
#   MACS_FRONTEND_SRC_DIR    kaynak calisma kopyasi (httpdocs DISINDA!)
#                            varsayilan: /var/www/vhosts/macsclub.com.tr/private/macs-website-auto
#   MACS_FRONTEND_STATE_FILE son basarili deploy edilen SHA
#                            varsayilan: /var/www/vhosts/macsclub.com.tr/private/frontend-deployed-sha
#   MACS_FRONTEND_LOG_FILE   log (append), varsayilan: .../private/frontend-deploy.log
#   MACS_FRONTEND_POLL_LOCK_FILE  varsayilan: ${STATE_FILE}.lock
#   MACS_FRONTEND_POLL_LOCK_MODE  auto (varsayilan) | flock | mkdir
# Ic deploy scriptinin degiskenleri (MACS_FRONTEND_TARGET, _BACKUP_DIR, ...) aynen ona gecer.
#
# Cikis kodlari: 0 deploy edildi / degisiklik yok / bozuk SHA atlandi / baska calisma suruyor,
#                1 hata (fetch, deploy), 2 kullanim hatasi.

set -euo pipefail
umask 022

# Cron PATH'i cok dar; git/node/npm bulunabilsin.
PATH="/usr/local/bin:/usr/bin:/bin:$PATH"
export PATH
# Kimlik sorulursa takilma, hata ver.
export GIT_TERMINAL_PROMPT=0

usage() {
  sed -n '2,32p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

main() {
  local force=0 verbose=0 arg
  for arg in "$@"; do
    case "$arg" in
      --force) force=1 ;;
      --verbose|-v) verbose=1 ;;
      -h|--help) usage; return 0 ;;
      *) printf 'Bilinmeyen arguman: %s\n\n' "$arg" >&2; usage >&2; return 2 ;;
    esac
  done

  local VHOST_ROOT=/var/www/vhosts/macsclub.com.tr
  local ENV_FILE="${MACS_FRONTEND_ENV_FILE:-$VHOST_ROOT/private/frontend.env}"
  local LOG_FILE=""

  log() {
    local line
    line="$(date '+%Y-%m-%d %H:%M:%S') [plesk-poll-deploy] $*"
    printf '%s\n' "$line"
    if [ -n "$LOG_FILE" ]; then printf '%s\n' "$line" >>"$LOG_FILE" 2>/dev/null || true; fi
  }
  fail() { log "HATA: $*" >&2; return 1; }

  # Ayar oku: ortam degiskeni, yoksa env dosyasindaki NAME=deger satiri (dosya source EDILMEZ), yoksa varsayilan.
  cfg() {
    local name="$1" def="$2" val="${!1-}"
    if [ -z "$val" ] && [ -r "$ENV_FILE" ]; then
      val="$(grep -E "^[[:space:]]*(export[[:space:]]+)?${name}=" "$ENV_FILE" 2>/dev/null | tail -n 1 | sed -E 's/^[^=]*=//; s/[[:space:]]+$//' || true)"
      case "$val" in
        \"*\") val="${val#\"}"; val="${val%\"}" ;;
        \'*\') val="${val#\'}"; val="${val%\'}" ;;
      esac
    fi
    printf '%s' "${val:-$def}"
  }

  local BRANCH REPO_URL SRC_DIR STATE_FILE LOCK_FILE LOCK_MODE
  BRANCH="$(cfg MACS_FRONTEND_BRANCH main)"
  REPO_URL="$(cfg MACS_FRONTEND_REPO_URL https://github.com/dogualagoz/macs-website.git)"
  SRC_DIR="$(cfg MACS_FRONTEND_SRC_DIR "$VHOST_ROOT/private/macs-website-auto")"
  STATE_FILE="$(cfg MACS_FRONTEND_STATE_FILE "$VHOST_ROOT/private/frontend-deployed-sha")"
  LOG_FILE="$(cfg MACS_FRONTEND_LOG_FILE "$VHOST_ROOT/private/frontend-deploy.log")"
  LOCK_FILE="$(cfg MACS_FRONTEND_POLL_LOCK_FILE "$STATE_FILE.lock")"
  LOCK_MODE="$(cfg MACS_FRONTEND_POLL_LOCK_MODE auto)"
  local FAILED_FILE="$STATE_FILE.failed"
  local TARGET="${MACS_FRONTEND_TARGET-$VHOST_ROOT/httpdocs}"

  mkdir -p "$(dirname "$LOG_FILE")" 2>/dev/null || true

  command -v git >/dev/null 2>&1 || { fail "git bulunamadi."; return 1; }

  # --- Dogrulama ---
  [ -n "$SRC_DIR" ] && [ "$SRC_DIR" != "/" ] || { fail "MACS_FRONTEND_SRC_DIR bos veya '/' olamaz."; return 1; }
  case "$SRC_DIR" in /*) ;; *) fail "MACS_FRONTEND_SRC_DIR mutlak yol olmali: $SRC_DIR"; return 1 ;; esac
  case "$BRANCH" in -*|"") fail "Gecersiz branch: '$BRANCH'"; return 1 ;; esac
  git check-ref-format --branch "$BRANCH" >/dev/null 2>&1 || { fail "Gecersiz branch adi: $BRANCH"; return 1; }
  [ -n "$REPO_URL" ] || { fail "MACS_FRONTEND_REPO_URL bos."; return 1; }
  case "$REPO_URL" in -*) fail "Gecersiz repo URL: $REPO_URL"; return 1 ;; esac

  # Var olan dizini cozer; yoksa ust dizinini cozup adi ekler.
  abs_path() {
    local p="${1%/}" parent
    [ -n "$p" ] || p=/
    if [ -d "$p" ]; then (cd "$p" && pwd -P); return; fi
    parent="$(dirname "$p")"
    if [ -d "$parent" ]; then printf '%s/%s\n' "$(cd "$parent" && pwd -P)" "$(basename "$p")"; else printf '%s\n' "$p"; fi
  }
  local SRC_REAL TARGET_REAL=""
  SRC_REAL="$(abs_path "$SRC_DIR")"
  [ "$SRC_REAL" != "/" ] || { fail "Kaynak dizini '/' olarak cozuluyor."; return 1; }
  if [ -n "$TARGET" ]; then
    TARGET_REAL="$(abs_path "$TARGET")"
    case "$SRC_REAL/" in
      "$TARGET_REAL"/*) fail "Kaynak dizini yayin dizininin (httpdocs) icinde olamaz (public olur): $SRC_REAL"; return 1 ;;
    esac
    # Tersi: hedef kaynagin icindeyse 'git clean' yayini silerdi.
    case "$TARGET_REAL/" in
      "$SRC_REAL"/*) fail "Yayin dizini kaynak dizininin icinde olamaz ('git clean' siler): $TARGET_REAL"; return 1 ;;
    esac
  fi
  SRC_DIR="$SRC_REAL"

  # --- Kilit: ust uste binen cron calismalari hemen cikar ---
  local mode="$LOCK_MODE" LOCK_DIR=""
  if [ "$mode" = auto ]; then
    if command -v flock >/dev/null 2>&1; then mode="flock"; else mode="mkdir"; fi
  fi
  mkdir -p "$(dirname "$LOCK_FILE")" 2>/dev/null || true
  case "$mode" in
    flock)
      command -v flock >/dev/null 2>&1 || { fail "flock bulunamadi."; return 1; }
      exec 8>"$LOCK_FILE" || { fail "Kilit dosyasi acilamadi: $LOCK_FILE"; return 1; }
      if ! flock -n 8; then log "Baska bir poll/deploy suruyor; atlandi."; return 0; fi
      ;;
    mkdir)
      LOCK_DIR="$LOCK_FILE.d"
      if ! mkdir "$LOCK_DIR" 2>/dev/null; then
        local holder=""
        holder="$(cat "$LOCK_DIR/pid" 2>/dev/null || true)"
        if [ -n "$holder" ] && ! kill -0 "$holder" 2>/dev/null; then
          log "Sahipsiz kilit temizleniyor (pid $holder artik yok)."
          rm -rf "$LOCK_DIR"
          mkdir "$LOCK_DIR" 2>/dev/null || { log "Kilit alinamadi; atlandi."; return 0; }
        else
          log "Baska bir poll/deploy suruyor (pid ${holder:-?}); atlandi."
          return 0
        fi
      fi
      echo "$$" >"$LOCK_DIR/pid"
      # shellcheck disable=SC2064
      trap "rm -rf '$LOCK_DIR'" EXIT
      trap 'exit 130' INT
      trap 'exit 143' TERM
      ;;
    *) fail "Gecersiz MACS_FRONTEND_POLL_LOCK_MODE: $mode (auto|flock|mkdir)"; return 1 ;;
  esac

  # --- 1. Ucuz kontrol: uzak SHA ---
  local remote_out remote_sha
  if ! remote_out="$(git ls-remote "$REPO_URL" "refs/heads/$BRANCH" 2>&1)"; then
    fail "git ls-remote basarisiz ($REPO_URL): $remote_out"; return 1
  fi
  remote_sha="$(printf '%s\n' "$remote_out" | awk -v ref="refs/heads/$BRANCH" '$2 == ref { print $1; exit }')"
  [ -n "$remote_sha" ] || { fail "Uzak repoda '$BRANCH' branch'i yok ($REPO_URL)."; return 1; }

  local deployed_sha="" failed_sha=""
  [ -f "$STATE_FILE" ] && deployed_sha="$(tr -d '[:space:]' <"$STATE_FILE" 2>/dev/null || true)"
  [ -f "$FAILED_FILE" ] && failed_sha="$(tr -d '[:space:]' <"$FAILED_FILE" 2>/dev/null || true)"

  if [ "$force" = 0 ]; then
    if [ "$remote_sha" = "$deployed_sha" ]; then
      [ "$verbose" = 0 ] || printf '%s [plesk-poll-deploy] degisiklik yok (%s @ %s)\n' "$(date '+%H:%M:%S')" "$BRANCH" "${remote_sha:0:8}"
      return 0
    fi
    if [ "$remote_sha" = "$failed_sha" ]; then
      [ "$verbose" = 0 ] || printf '%s [plesk-poll-deploy] %s @ %s daha once basarisiz oldu; atlandi (--force ile yeniden dene)\n' "$(date '+%H:%M:%S')" "$BRANCH" "${remote_sha:0:8}"
      return 0
    fi
  fi

  log "Deploy basliyor: branch $BRANCH, uzak ${remote_sha:0:8}, yayinli ${deployed_sha:0:8}$([ "$force" = 1 ] && printf ' (--force)' || true)"

  # --- 2. Kaynagi hazirla (basarisizlik = altyapi hatasi, SHA 'bozuk' isaretlenmez) ---
  if [ ! -e "$SRC_DIR/.git" ]; then
    if [ -e "$SRC_DIR" ] && [ -n "$(ls -A "$SRC_DIR" 2>/dev/null)" ]; then
      fail "$SRC_DIR dolu ama git calisma kopyasi degil; dokunulmadi."; return 1
    fi
    log "Ilk kurulum: $SRC_DIR hazirlaniyor."
    mkdir -p "$SRC_DIR" || { fail "Dizin olusturulamadi: $SRC_DIR"; return 1; }
    git -C "$SRC_DIR" init -q || { fail "git init basarisiz."; return 1; }
    git -C "$SRC_DIR" remote add origin "$REPO_URL" || { fail "git remote add basarisiz."; return 1; }
  fi
  # 'git clean' yanlislikla ust dizindeki bir repoyu temizlemesin.
  local top
  top="$(git -C "$SRC_DIR" rev-parse --show-toplevel 2>/dev/null || true)"
  [ -n "$top" ] && [ "$(cd "$top" && pwd -P)" = "$SRC_DIR" ] \
    || { fail "$SRC_DIR kendi git calisma kopyasi degil (toplevel: ${top:-yok}); dokunulmadi."; return 1; }
  if [ "$(git -C "$SRC_DIR" remote get-url origin 2>/dev/null || true)" != "$REPO_URL" ]; then
    git -C "$SRC_DIR" remote set-url origin "$REPO_URL" 2>/dev/null \
      || git -C "$SRC_DIR" remote add origin "$REPO_URL" \
      || { fail "origin URL ayarlanamadi."; return 1; }
  fi

  git -C "$SRC_DIR" fetch -q --depth 50 origin "$BRANCH" || { fail "git fetch basarisiz."; return 1; }
  local sha
  sha="$(git -C "$SRC_DIR" rev-parse FETCH_HEAD)" || { fail "FETCH_HEAD cozulemedi."; return 1; }
  git -C "$SRC_DIR" checkout -q -f -B "$BRANCH" FETCH_HEAD || { fail "git checkout basarisiz."; return 1; }
  git -C "$SRC_DIR" clean -fdxq -e frontend/node_modules || { fail "git clean basarisiz."; return 1; }
  log "Kaynak: $BRANCH @ ${sha:0:8}"

  # Bu SHA'dan farkli bir 'bozuk' isareti artik gecersiz.
  if [ -n "$failed_sha" ] && [ "$failed_sha" != "$sha" ]; then rm -f "$FAILED_FILE"; fi

  # --- 3. Deploy scripti (cekilen branch'ten) ---
  local deploy_script="$SRC_DIR/scripts/plesk-deploy-frontend.sh"
  if [ ! -f "$deploy_script" ]; then
    printf '%s\n' "$sha" >"$FAILED_FILE" 2>/dev/null || true
    fail "Branch '$BRANCH' icinde scripts/plesk-deploy-frontend.sh yok. Deploy scriptini iceren bir branch secin (MACS_FRONTEND_BRANCH)."
    return 1
  fi

  log "plesk-deploy-frontend.sh calisiyor..."
  if bash "$deploy_script" 2>&1 | { tee -a "$LOG_FILE" 2>/dev/null || cat; }; then
    local tmp="$STATE_FILE.tmp.$$"
    if printf '%s\n' "$sha" >"$tmp" && mv -f "$tmp" "$STATE_FILE"; then
      rm -f "$FAILED_FILE"
      log "BASARILI: $BRANCH @ ${sha:0:8} yayinlandi."
      return 0
    fi
    rm -f "$tmp"
    fail "Deploy basarili ama durum dosyasi yazilamadi: $STATE_FILE"; return 1
  fi

  printf '%s\n' "$sha" >"$FAILED_FILE" 2>/dev/null || true
  fail "Deploy basarisiz: $BRANCH @ ${sha:0:8}. Bu SHA atlanacak (yeni commit veya --force ile yeniden denenir)."
  return 1
}

main "$@"
exit $?
