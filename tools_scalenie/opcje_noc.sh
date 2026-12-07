#!/usr/bin/env bash
# DA Flow – WCZESNY nocny krok opcji: opcje na NASTĘPNĄ sesję w oknie Expected Move (opcje_dn.html + data/US500_opt.json + opt_hist.json) przed 24:00 PL.
# Dlaczego osobno od push_opt.sh: push_opt.sh (23:40) nie przebudowuje US500_opt.json, więc sesja D+1 nie trafia do OPTD, a łańcuch D zwykle ląduje na dysku dopiero ~0:15 (rutyna VAP).
# Kroki: (1) import łańcucha 17:00 ET z ~/Downloads (chain_ingest.py; pobrane przez fetch_chain_only.js w karcie ttechou) → options_archive/SPX_CHAIN/D
#        (2) build_opt_levels.py (dopisuje pending sesję D+1; weekend: piątek → poniedziałek)  (3) gen_optd.py (OPTD w opcje_dn.html)
#        (4) kontrola: sesja D+1 jest w US500_opt.json i w OPTD  (5) commit+push TYLKO data/US500_opt.json, data/opt_hist.json, opcje_dn.html (blokada update_live).
# NIE rusza flow0dte.json/oi3d.json (zostają w istniejącym push_opt.sh / oe_live_push.sh), nie zmienia app.js.
# Kody: 0 ok (także „bez zmian”), 2 brak/niegotowy łańcuch D (spróbuj ponownie za 5–10 min), 5 kontrola sesji D+1 nie przeszła, 1 błąd/brak tokena.
# Zmienne (testy): SITE, RAPORTY_DATA_ROOT, DOWNLOADS, NOC_DATE (=D), NOC_DRY=1 (bez blokady i bez git/push).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SITE="${SITE:-$(cd "$HERE/.." && pwd)}"; export RAPORTY_DATA_ROOT="${RAPORTY_DATA_ROOT:-/workspace/raporty}"
CHAIN="$RAPORTY_DATA_ROOT/options_archive/SPX_CHAIN"; DOWNLOADS="${DOWNLOADS:-/home/box/Downloads}"; DRY="${NOC_DRY:-0}"
TOOLS="${TOOLS:-$SITE/tools_scalenie}"; [[ -f "$TOOLS/chain_ingest.py" ]] || TOOLS="$HERE"
HOLIDAYS="2026-11-26 2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-04-02 2027-05-31 2027-07-05 2027-09-06 2027-11-25 2027-12-24 2027-12-25"
D="${NOC_DATE:-$(python3 - "$HOLIDAYS" <<'PY'
import sys, datetime as dt
from zoneinfo import ZoneInfo
hol = set(sys.argv[1].split()); now = dt.datetime.now(ZoneInfo('America/New_York')); d = now.date()
if now.hour < 17: d -= dt.timedelta(days=1)
while d.weekday() >= 5 or d.isoformat() in hol: d -= dt.timedelta(days=1)
print(d.isoformat())
PY
)}"
echo "opcje_noc: D=$D (sesja z łańcuchem 17:00 ET), site=$SITE, dry=$DRY"
cd "$SITE"
# (0) zapasowe pliki z Barcharta (source=barchart) z poprzedniego przebiegu kasujemy – ttechou ma pierwszeństwo, a zapas i tak powstanie od nowa (idempotentnie)
python3 - "$CHAIN/$D" <<'PY'
import glob, json, os, sys
for f in glob.glob(os.path.join(sys.argv[1], 'chain_dte*.json')):
    try:
        if json.load(open(f)).get('source') == 'barchart': os.remove(f); print('opcje_noc: usunięto zapas Barchart', f)
    except Exception: pass
PY
# (1) import z Downloads (jeśli łańcucha D nie ma jeszcze na dysku albo jest niepełny)
rc=0; python3 "$TOOLS/chain_ingest.py" --date "$D" --downloads "$DOWNLOADS" --root "$CHAIN" || rc=$?
if [[ $rc -ne 0 ]] && ! ls "$CHAIN/$D"/chain_dte*.json >/dev/null 2>&1; then
  # ZAPAS (kod 2/3: ttechou jeszcze nie ma zrzutu 17:00 ET): łańcuch następnej sesji z najnowszego CSV/odczytu Barchart (archiwum /workspace/raporty/barchart_opcje) – tylko gdy brak plików ttechou
  NEXT_EXP="$(python3 - "$D" "$HOLIDAYS" <<'PY'
import sys, datetime as dt
d = dt.date.fromisoformat(sys.argv[1]); hol = set(sys.argv[2].split())
d += dt.timedelta(days=1)
while d.weekday() >= 5 or d.isoformat() in hol: d += dt.timedelta(days=1)
print(d.isoformat())
PY
)"
  if python3 "$TOOLS/barchart_ingest.py" to-chain --day "$D" --exp "$NEXT_EXP" --root "$CHAIN" --site "$SITE" --only-if-missing; then
    echo "opcje_noc: ZAPAS – ttechou bez zrzutu (ingest kod $rc), użyto Barchart dla $NEXT_EXP; kolejny przebieg zastąpi go łańcuchem ttechou"
  else echo "opcje_noc: brak łańcucha $D (ingest kod $rc) i brak pliku Barchart – poczekaj na zrzut 17:00 ET i powtórz" >&2; exit 2; fi
fi
echo "opcje_noc: archiwum $D: $(ls -1 "$CHAIN/$D"/chain_dte*.json | wc -l) plików"
# (2) US500_opt.json z sesją D+1
python3 "$SITE/build_opt_levels.py" --site "$SITE" 2>&1 | tail -3
# (3) OPTD w opcje_dn.html
python3 "$SITE/tools_scalenie/gen_optd.py" | tail -3
# (4) kontrola: wpis następnej sesji (chain_prev == D) istnieje w US500_opt.json i w OPTD
NEXT="$(python3 - "$D" "$SITE" <<'PY'
import json, re, sys
D, site = sys.argv[1], sys.argv[2]
o = json.load(open(site + '/data/US500_opt.json'))['sessions']
n = sorted(k for k, v in o.items() if v.get('chain_prev') == D and v.get('status') == 'ok')
if not n: print('BRAK'); sys.exit(0)
N = n[0]; h = open(site + '/opcje_dn.html', encoding='utf-8').read(); a = h.index('const OPTD = ') + 13; b = h.index(';\n', a)
od = json.loads(h[a:b]); print(N if N in od and od[N].get('em') else 'BRAK_OPTD')
PY
)"
if [[ "$NEXT" == BRAK* ]]; then echo "opcje_noc: kontrola nie przeszła ($NEXT): brak sesji po łańcuchu $D" >&2; exit 5; fi
echo "opcje_noc: sesja $NEXT gotowa (łańcuch $D, 17:00 ET)"
if [[ "$DRY" == "1" ]]; then echo "opcje_noc: DRY – pomijam commit/push"; exit 0; fi
# (5) commit + push (ta sama blokada co update_live.py)
LOCK=/workspace/raporty/flex_live/.update_live.lock; exec 9>"$LOCK"; flock -w 240 9 || { echo "opcje_noc: blokada zajęta >240 s" >&2; exit 1; }
git add data/US500_opt.json data/opt_hist.json opcje_dn.html
if git diff --cached --quiet -- data/US500_opt.json data/opt_hist.json opcje_dn.html; then echo "opcje_noc: bez zmian w danych, pomijam push"; exit 0; fi
git config user.name >/dev/null 2>&1 || git config user.name "DA Flow"; git config user.email >/dev/null 2>&1 || git config user.email "tpaczoski@users.noreply.github.com"
git commit -q --only -m "dane opcji DA Flow: sesja $NEXT z łańcucha $D ($(TZ=Europe/Warsaw date +%H:%M))" -- data/US500_opt.json data/opt_hist.json opcje_dn.html
[[ -n "${GITHUB_DAFLOW_TOKEN:-}" ]] || { echo "opcje_noc: brak GITHUB_DAFLOW_TOKEN – commit lokalny, nie wypchnięto" >&2; exit 1; }
ASK="$(mktemp)"; trap 'rm -f "$ASK" /tmp/opcje_noc_push' EXIT
printf '%s\n' '#!/bin/sh' 'case "$1" in *Username*) echo x-access-token ;; *) printf %s "$GITHUB_DAFLOW_TOKEN" ;; esac' >"$ASK"; chmod 700 "$ASK"
export GIT_ASKPASS="$ASK" GIT_TERMINAL_PROMPT=0 GCM_INTERACTIVE=never
if ! git push "https://x-access-token@github.com/tpaczoski/da-flow.git" HEAD:main >/tmp/opcje_noc_push 2>&1; then sed -E 's#https://[^@[:space:]]+@#https://***@#g' /tmp/opcje_noc_push >&2 || true; echo "opcje_noc: git push nie powiódł się" >&2; exit 1; fi
echo "opcje_noc: wypchnięto sesję $NEXT ($(TZ=Europe/Warsaw date +%H:%M) PL)"
