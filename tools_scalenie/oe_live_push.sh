#!/usr/bin/env bash
# DA Flow – przeplyw 0DTE na zywo. Uzycie: oe_live_push.sh <sciezka/day_YYYY-MM-DD.json>
# 1) kopiuje pobrany plik do theta_hist/api_raw_live/  2) gen_intra_live.py --live (scala intra/dni dnia D do data/flow0dte.json)
# 3) commit TYLKO data/flow0dte.json ("live flow0dte HH:MM") i push.  Cicho przy sukcesie; kod != 0 przy bledzie (komunikat na stderr, bez tokena).
# Kody: 0 ok/brak zmian, 1 blad pliku/generatora/gita/pushu, 3 brak uzytecznych zrzutow, 4 brak tokena.
set -euo pipefail
SITE="$(cd "$(dirname "$0")/.." && pwd)"; SRC="${1:-}"
LIVEDIR=/workspace/raporty/theta_hist/api_raw_live; STAMP=/workspace/raporty/flex_live/oe_live_last_push; LOCK=/workspace/raporty/flex_live/.update_live.lock
[[ -f "$SRC" ]] || { echo "oe_live_push: brak pliku: $SRC" >&2; exit 1; }
python3 -c "import json,sys; j=json.load(open(sys.argv[1])); assert j['date'] and j['snapshots']" "$SRC" 2>/dev/null || { echo "oe_live_push: plik nie jest poprawnym day_*.json" >&2; exit 1; }
mkdir -p "$LIVEDIR"; DST="$LIVEDIR/$(basename "$SRC")"
[[ "$(readlink -f "$SRC")" == "$(readlink -f "$DST")" ]] || cp -f "$SRC" "$DST"
exec 9>"$LOCK"; flock -w 240 9 || { echo "oe_live_push: blokada $LOCK zajeta >240 s" >&2; exit 1; }   # ta sama blokada co update_live.py (git)
cd "$SITE"
rc=0; python3 "$SITE/tools_scalenie/gen_intra_live.py" --raw "$DST" --live >/tmp/oe_live_gen.out 2>&1 || rc=$?
if [[ $rc -ne 0 ]]; then cat /tmp/oe_live_gen.out >&2; echo "oe_live_push: gen_intra_live.py kod $rc" >&2; exit $([[ $rc -eq 3 ]] && echo 3 || echo 1); fi
git add data/flow0dte.json
if git diff --cached --quiet -- data/flow0dte.json; then date +%s >"$STAMP"; exit 0; fi
git config user.name >/dev/null 2>&1 || git config user.name "DA Flow"
git config user.email >/dev/null 2>&1 || git config user.email "tpaczoski@users.noreply.github.com"
git commit -q --only -m "live flow0dte $(TZ=Europe/Warsaw date +%H:%M)" -- data/flow0dte.json >/dev/null
[[ -n "${GITHUB_DAFLOW_TOKEN:-}" ]] || { echo "oe_live_push: brak GITHUB_DAFLOW_TOKEN (commit lokalny)" >&2; exit 4; }
ASK="$(mktemp)"; trap 'rm -f "$ASK" /tmp/oe_live_push_out' EXIT
printf '%s\n' '#!/bin/sh' 'case "$1" in *Username*) echo x-access-token ;; *) printf %s "$GITHUB_DAFLOW_TOKEN" ;; esac' >"$ASK"; chmod 700 "$ASK"
export GIT_ASKPASS="$ASK" GIT_TERMINAL_PROMPT=0 GCM_INTERACTIVE=never
if ! git push "https://x-access-token@github.com/tpaczoski/da-flow.git" HEAD:main >/tmp/oe_live_push_out 2>&1; then
  sed -E 's#https://[^@[:space:]]+@#https://***@#g' /tmp/oe_live_push_out >&2 || true; echo "oe_live_push: git push nie powiodl sie" >&2; exit 1; fi
date +%s >"$STAMP"
