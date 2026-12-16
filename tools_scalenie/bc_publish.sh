#!/usr/bin/env bash
# DA Flow – publikacja odczytu Barchart do okna Expected Move: (es_compare →) barchart_ingest build → commit+push data/bc_opt.json.
# Użycie: bc_publish.sh [DZIEŃ_SESJI]   (domyślnie dziś PL; wieczorem po CSV podaj DATĘ NASTĘPNEJ SESJI, np. bc_publish.sh 2026-12-08)
# Cicho przy sukcesie. Czeka do :35, gdy trafi w okno :15–:35. Blokada update_live (flock 240 s). Nie ruszą nic poza data/bc_opt.json.
# Kody: 0 ok/bez zmian, 3 brak plików Barchart w archiwum dla tej sesji, 4 walidacja nie przeszła, 1 błąd (git/token/blokada).
set -euo pipefail
SITE="$(cd "$(dirname "$0")/.." && pwd)"; D="${1:-$(TZ=Europe/Warsaw date +%F)}"; OUT="/tmp/bc_opt_$D.json"
cd "$SITE"
# porównanie ES (kod 3 = brak odczytu ES – to nie błąd)
python3 tools_scalenie/es_compare.py --day "$D" >/tmp/bc_es_$D.out 2>&1 || { rc=$?; [[ $rc -eq 3 ]] || { echo "bc_publish: es_compare kod $rc: $(tail -1 /tmp/bc_es_$D.out)" >&2; }; }
rc=0; python3 tools_scalenie/barchart_ingest.py build --day "$D" --site "$SITE" --out "$OUT" >/tmp/bc_build_$D.out 2>&1 || rc=$?
[[ $rc -eq 3 ]] && { echo "bc_publish: brak plików Barchart dla $D" >&2; exit 3; }
[[ $rc -eq 0 ]] || { echo "bc_publish: build kod $rc: $(tail -1 /tmp/bc_build_$D.out)" >&2; exit 1; }
python3 - "$OUT" "$D" <<'PY' || { echo "bc_publish: walidacja nie przeszła" >&2; exit 4; }
import json, sys
j = json.load(open(sys.argv[1])); e = j['exps'][0]
assert e['exp'] >= sys.argv[2] and e['straddle'] and e['straddle'] > 0 and e['spx'] > 1000 and len(e['prof']) >= 20 and j['atr5'] > 10, 'zle dane'
PY
M=$((10#$(TZ=Europe/Warsaw date +%M))); if [[ $M -ge 15 && $M -lt 35 ]]; then sleep $(( (35 - M) * 60 + 5 )); fi
LOCK=/workspace/raporty/flex_live/.update_live.lock; exec 9>"$LOCK"; flock -w 240 9 || { echo "bc_publish: blokada zajęta >240 s" >&2; exit 1; }
cp -f "$OUT" data/bc_opt.json; git add data/bc_opt.json
# [16.12] mapa vol×Δ wg strike'ów per wygaśnięcie (kolumna w „Profil strike'ów”) – przelicz z tych samych plików Barchart; błąd nie blokuje publikacji
FILES=(data/bc_opt.json)
if python3 tools_scalenie/gen_vxd_exp.py >/tmp/vxd_gen.out 2>&1 && [[ -s data/vxd_exp.json ]]; then FILES+=(data/vxd_exp.json); else echo "bc_publish: gen_vxd_exp nie powiódł się: $(tail -1 /tmp/vxd_gen.out 2>/dev/null)" >&2; fi
git add -- "${FILES[@]}"
if git diff --cached --quiet -- "${FILES[@]}"; then exit 0; fi
git config user.name >/dev/null 2>&1 || git config user.name "DA Flow"; git config user.email >/dev/null 2>&1 || git config user.email "tpaczoski@users.noreply.github.com"
git commit -q --only -m "Barchart SPX $D $(TZ=Europe/Warsaw date +%H:%M) → okno EM" -- "${FILES[@]}"
[[ -n "${GITHUB_DAFLOW_TOKEN:-}" ]] || { echo "bc_publish: brak GITHUB_DAFLOW_TOKEN (commit lokalny)" >&2; exit 1; }
ASK="$(mktemp)"; trap 'rm -f "$ASK" /tmp/bc_push_out' EXIT
printf '%s\n' '#!/bin/sh' 'case "$1" in *Username*) echo x-access-token ;; *) printf %s "$GITHUB_DAFLOW_TOKEN" ;; esac' >"$ASK"; chmod 700 "$ASK"
export GIT_ASKPASS="$ASK" GIT_TERMINAL_PROMPT=0 GCM_INTERACTIVE=never
if ! git push "https://x-access-token@github.com/tpaczoski/da-flow.git" HEAD:main >/tmp/bc_push_out 2>&1; then sed -E 's#https://[^@[:space:]]+@#https://***@#g' /tmp/bc_push_out >&2 || true; echo "bc_publish: git push nie powiódł się" >&2; exit 1; fi
