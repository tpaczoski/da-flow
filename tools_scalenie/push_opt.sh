#!/usr/bin/env bash
# Codzienne odświeżanie okien opcji DA Flow (po 23:30 PL).
# 1) sprawdza, czy archiwum łańcucha SPX z dnia D już jest
# 2) generuje data/flow0dte.json i data/oi3d.json (gen_opt_windows.py)
# 3) odświeża wbudowane OPTD w opcje_dn.html (gen_optd.py) – to samo archiwum, bez zmiany JS
# 4) commit i push tylko przy realnej zmianie danych (pomija sam znacznik czasu „gen”)
# Kody: 0 sukces (w tym brak zmian), 2 brak archiwum łańcucha, 1 brak tokena / błąd gen_optd / błąd pushu.
# Nie wypisuje tokena. Nie przebudowuje frontendu (app.js).
set -euo pipefail
SITE="$(cd "$(dirname "$0")/.." && pwd)"
cd "$SITE"
CHAIN="${SPX_CHAIN:-/workspace/raporty/options_archive/SPX_CHAIN}"
HOLIDAYS="2026-11-26 2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-04-02 2027-05-31 2027-07-05 2027-09-06 2027-11-25 2027-12-24 2027-12-25"

is_hol() { case " $HOLIDAYS " in *" $1 "*) return 0;; *) return 1;; esac; }

# D = ostatni dzień sesji kasowej, której łańcuch 17:00 ET już powinien być na dysku.
D="$(python3 - "$HOLIDAYS" << 'PY'
import sys, datetime as dt
from zoneinfo import ZoneInfo
hol = set(sys.argv[1].split())
now = dt.datetime.now(ZoneInfo('America/New_York'))
d = now.date()
if now.hour < 17:
    d -= dt.timedelta(days=1)
while d.weekday() >= 5 or d.isoformat() in hol:
    d -= dt.timedelta(days=1)
print(d.isoformat())
PY
)"

if ! ls "$CHAIN/$D"/chain_dte*.json >/dev/null 2>&1; then
  echo "push_opt: brak archiwum łańcucha SPX na $D w $CHAIN – poczekaj na zrzut (zwykle ~23:27 PL) i uruchom ponownie." >&2
  exit 2
fi
echo "push_opt: archiwum łańcucha SPX $D jest ( $(ls -1 "$CHAIN/$D"/chain_dte*.json | wc -l) plików )"

python3 "$SITE/tools_scalenie/gen_opt_windows.py" --out "$SITE/data"

if ! python3 "$SITE/tools_scalenie/gen_optd.py"; then
  echo "push_opt: gen_optd.py nie powiódł się" >&2
  exit 1
fi

# porownaj bez pola meta.gen (generator zawsze wpisuje biezacą minutę)
changed=0
for f in flow0dte.json oi3d.json; do
  path="$SITE/data/$f"
  if ! git cat-file -e "HEAD:data/$f" 2>/dev/null; then
    changed=1
    echo "push_opt: nowy plik data/$f"
    continue
  fi
  if ! python3 - "$path" << 'PY'
import json, sys, subprocess
p = sys.argv[1]
new = json.load(open(p))
old = json.loads(subprocess.check_output(['git','show',f'HEAD:data/{p.split("/")[-1]}']))
def strip(o):
    if isinstance(o, dict):
        return {k: strip(v) for k, v in o.items() if not (k == 'gen' and isinstance(o.get('zrodlo') or o.get('src'), str) or False)}
    return o
# w flow0dte gen siedzi w meta.gen; w oi3d go nie ma (asof)
def norm(o):
    if isinstance(o, dict):
        o = dict(o)
        if 'meta' in o and isinstance(o['meta'], dict):
            m = dict(o['meta']); m.pop('gen', None); o['meta'] = m
        o.pop('gen', None)
        return o
    return o
sys.exit(0 if norm(new) == norm(old) else 1)
PY
  then
    changed=1
    echo "push_opt: zmiana w data/$f"
  fi
done

if ! git cat-file -e "HEAD:opcje_dn.html" 2>/dev/null; then
  changed=1
  echo "push_opt: nowy plik opcje_dn.html"
elif ! git diff --quiet HEAD -- opcje_dn.html; then
  changed=1
  echo "push_opt: zmiana w opcje_dn.html"
fi

if [[ "$changed" -eq 0 ]]; then
  # cofnij ewentualny zapis samego znacznika gen, żeby working tree nie został brudny
  git checkout -q -- data/flow0dte.json data/oi3d.json opcje_dn.html 2>/dev/null || true
  echo "push_opt: bez zmian w danych opcji na $D, pomijam commit i push"
  exit 0
fi

if [[ ! -d "$SITE/.git" ]]; then
  echo "push_opt: brak repozytorium git, pomijam push" >&2
  exit 0
fi

git add data/flow0dte.json data/oi3d.json opcje_dn.html
if git diff --cached --quiet -- data/flow0dte.json data/oi3d.json opcje_dn.html; then
  echo "push_opt: bez zmian w indeksie, pomijam push"
  exit 0
fi

git config user.name >/dev/null 2>&1 || git config user.name "DA Flow"
git config user.email >/dev/null 2>&1 || git config user.email "tpaczoski@users.noreply.github.com"
git commit -m "dane opcji DA Flow $D"

if [[ -z "${GITHUB_DAFLOW_TOKEN:-}" ]]; then
  echo "push_opt: brak GITHUB_DAFLOW_TOKEN – commit jest lokalny, nie wypchnięto" >&2
  exit 1
fi

ASK="$(mktemp)"
cleanup() { rm -f "$ASK"; }
trap cleanup EXIT
cat > "$ASK" << 'ASKPASS'
#!/bin/sh
case "$1" in
  *Username*) echo x-access-token ;;
  *) printf %s "$GITHUB_DAFLOW_TOKEN" ;;
esac
ASKPASS
chmod 700 "$ASK"
export GIT_ASKPASS="$ASK" GIT_TERMINAL_PROMPT=0 GCM_INTERACTIVE=never
if ! git push "https://x-access-token@github.com/tpaczoski/da-flow.git" HEAD:main >/tmp/push_opt_out 2>&1; then
  sed -E 's#https://[^@[:space:]]+@#https://***@#g' /tmp/push_opt_out >&2 || true
  rm -f /tmp/push_opt_out
  echo "push_opt: git push nie powiódł się" >&2
  exit 1
fi
rm -f /tmp/push_opt_out
echo "push_opt: wypchnięto dane opcji $D"
