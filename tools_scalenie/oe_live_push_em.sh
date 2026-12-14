#!/usr/bin/env bash
# DA Flow – przepływ 0DTE + EXPECTED MOVE NA ŻYWO. Zastępuje oe_live_push.sh (ten sam kontrakt: oe_live_push_em.sh <day_YYYY-MM-DD.json>; cicho przy sukcesie; kody 0/1/3/4).
# Dodatkowo po gen_intra_live.py: (a) em_live.py → data/em_live.json (okno Expected Move: wiersz „teraz”, GEX/flip/ściany, profil strike'ów, EM 1σ z IV),
# (b) build_opt_levels.py → data/US500_opt.json (opt0.steps z zrzutów OE: linie „Opcje w czasie” na wykresie głównym), opt_hist.json.
# Commit „live flow0dte HH:MM” obejmuje: data/flow0dte.json data/em_live.json data/US500_opt.json data/opt_hist.json. Błąd (a)/(b) NIE przerywa części 0DTE (loguje na stderr).
# Test bez pushu: OE_PUSH_DRY=1 (pomija gen_intra_live --live i git; liczy tylko em_live + build_opt_levels).
set -euo pipefail
SITE="$(cd "$(dirname "$0")/.." && pwd)"; SRC="${1:-}"; DRY="${OE_PUSH_DRY:-0}"
LIVEDIR=/workspace/raporty/theta_hist/api_raw_live; STAMP=/workspace/raporty/flex_live/oe_live_last_push; LOCK=/workspace/raporty/flex_live/.update_live.lock
[[ -f "$SRC" ]] || { echo "oe_live_push: brak pliku: $SRC" >&2; exit 1; }
python3 -c "import json,sys; j=json.load(open(sys.argv[1])); assert j['date'] and j['snapshots']" "$SRC" 2>/dev/null || { echo "oe_live_push: plik nie jest poprawnym day_*.json" >&2; exit 1; }
mkdir -p "$LIVEDIR"; DST="$LIVEDIR/$(basename "$SRC")"
[[ "$(readlink -f "$SRC")" == "$(readlink -f "$DST")" ]] || cp -f "$SRC" "$DST"
D="$(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['date'])" "$DST")"
if [[ "$DRY" != "1" ]]; then exec 9>"$LOCK"; flock -w 240 9 || { echo "oe_live_push: blokada $LOCK zajęta >240 s" >&2; exit 1; }; fi
cd "$SITE"
rc=0
if [[ "$DRY" != "1" ]]; then python3 "$SITE/tools_scalenie/gen_intra_live.py" --raw "$DST" --live >/tmp/oe_live_gen.out 2>&1 || rc=$?
  if [[ $rc -ne 0 ]]; then cat /tmp/oe_live_gen.out >&2; echo "oe_live_push: gen_intra_live.py kod $rc" >&2; exit $([[ $rc -eq 3 ]] && echo 3 || echo 1); fi; fi
FILES=(data/flow0dte.json)
if timeout 20 python3 "$SITE/tools_scalenie/em_live.py" --site "$SITE" --date "$D" >/tmp/oe_live_em.out 2>&1; then FILES+=(data/em_live.json); else echo "oe_live_push: em_live.py: $(tail -1 /tmp/oe_live_em.out)" >&2; fi
if timeout 20 python3 "$SITE/tools_scalenie/gen_flipy.py" --site "$SITE" --date "$D" >/tmp/oe_live_flipy.out 2>&1; then FILES+=(data/flipy_opcji.json); else echo "oe_live_push: gen_flipy.py: $(tail -1 /tmp/oe_live_flipy.out)" >&2; fi
if timeout 20 python3 "$SITE/build_opt_levels.py" --site "$SITE" >/tmp/oe_live_opt.out 2>&1; then FILES+=(data/US500_opt.json data/opt_hist.json); else echo "oe_live_push: build_opt_levels.py: $(tail -1 /tmp/oe_live_opt.out)" >&2; fi
if [[ "$DRY" == "1" ]]; then echo "oe_live_push: DRY – pliki do commitu: ${FILES[*]}"; tail -1 /tmp/oe_live_em.out; exit 0; fi
git add "${FILES[@]}"
if git diff --cached --quiet -- "${FILES[@]}"; then date +%s >"$STAMP"; exit 0; fi
git config user.name >/dev/null 2>&1 || git config user.name "DA Flow"
git config user.email >/dev/null 2>&1 || git config user.email "tpaczoski@users.noreply.github.com"
git commit -q --only -m "live flow0dte $(TZ=Europe/Warsaw date +%H:%M)" -- "${FILES[@]}" >/dev/null
[[ -n "${GITHUB_DAFLOW_TOKEN:-}" ]] || { echo "oe_live_push: brak GITHUB_DAFLOW_TOKEN (commit lokalny)" >&2; exit 4; }
ASK="$(mktemp)"; trap 'rm -f "$ASK" /tmp/oe_live_push_out' EXIT
printf '%s\n' '#!/bin/sh' 'case "$1" in *Username*) echo x-access-token ;; *) printf %s "$GITHUB_DAFLOW_TOKEN" ;; esac' >"$ASK"; chmod 700 "$ASK"
export GIT_ASKPASS="$ASK" GIT_TERMINAL_PROMPT=0 GCM_INTERACTIVE=never
if ! git push "https://x-access-token@github.com/tpaczoski/da-flow.git" HEAD:main >/tmp/oe_live_push_out 2>&1; then
  sed -E 's#https://[^@[:space:]]+@#https://***@#g' /tmp/oe_live_push_out >&2 || true; echo "oe_live_push: git push nie powiodl sie" >&2; exit 1; fi
date +%s >"$STAMP"
