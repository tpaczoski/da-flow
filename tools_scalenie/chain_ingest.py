#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""DA Flow – wczesny wieczorny import łańcucha SPX (zrzut 17:00 ET = 23:00 PL) z Downloads do options_archive/SPX_CHAIN/<D>/.
Wejście: pliki chain_dte<N>_<DDMM>.json pobrane przez fetch_chain_only.js z karty ttechou (tylko przeglądarka, bez ciasteczek na boksie).
Walidacja: timestamp KAŻDEGO niepustego pliku == 17:00 ET dnia D (22:00Z zimą / 21:00Z latem) – inaczej to jeszcze poprzedni zrzut i nic nie kopiujemy.
Idempotentny (ta sama treść = bez zmian). Nie nadpisuje istniejącej, INNEJ treści bez --force.
Kody: 0 skopiowano / już było, 2 brak plików, 3 łańcuch jeszcze nie z sesji D (poczekaj), 1 błąd.
Użycie: chain_ingest.py --date YYYY-MM-DD [--downloads /home/box/Downloads] [--root /workspace/raporty/options_archive/SPX_CHAIN] [--dry-run] [--force]"""
import argparse, glob, json, os, re, shutil, sys, datetime as dt
from zoneinfo import ZoneInfo
ap = argparse.ArgumentParser(); ap.add_argument('--date', required=True); ap.add_argument('--downloads', default='/home/box/Downloads')
ap.add_argument('--root', default='/workspace/raporty/options_archive/SPX_CHAIN'); ap.add_argument('--dry-run', action='store_true'); ap.add_argument('--force', action='store_true'); A = ap.parse_args()
D = A.date; ddmm = D[8:10] + D[5:7]
exp_utc = dt.datetime.fromisoformat(D + 'T17:00:00').replace(tzinfo=ZoneInfo('America/New_York')).astimezone(ZoneInfo('UTC')).strftime('%Y-%m-%dT%H:%M')
cand = {}
for f in glob.glob(os.path.join(A.downloads, 'chain_dte*_%s*.json' % ddmm)):
    m = re.match(r'chain_dte(\d+)_%s(?: \(\d+\))?\.json$' % ddmm, os.path.basename(f))
    if m:
        n = int(m.group(1))
        if n not in cand or os.path.getmtime(f) > os.path.getmtime(cand[n]): cand[n] = f
if not cand: print('chain_ingest: brak plików chain_dte*_%s.json w %s' % (ddmm, A.downloads)); sys.exit(2)
ok, empty, wrong = {}, [], []
for n, f in sorted(cand.items()):
    try: J = json.load(open(f))
    except Exception as e: print('chain_ingest: zły JSON', f, e); sys.exit(1)
    ts = str(J.get('timestamp') or '')
    if not (J.get('optionStrikeLevels') or []): empty.append(n); continue
    if not ts.startswith(exp_utc): wrong.append((n, ts)); continue
    ok[n] = f
if wrong: print('chain_ingest: łańcuch jeszcze nie z sesji %s (oczekiwano %sZ): %s' % (D, exp_utc, wrong)); sys.exit(3)
if not [n for n in ok if n > 0]: print('chain_ingest: brak niepustego wygasania dte>0 (puste: %s)' % empty); sys.exit(3)
dest = os.path.join(A.root, D); new = []; same = []
for n, f in sorted(ok.items()):
    dst = os.path.join(dest, 'chain_dte%d.json' % n)
    if os.path.exists(dst):
        if open(dst, 'rb').read() == open(f, 'rb').read(): same.append(n); continue
        if not A.force: print('chain_ingest: %s istnieje i różni się – pomijam (użyj --force)' % dst); continue
    new.append(n)
    if not A.dry_run:
        os.makedirs(dest, exist_ok=True); tmp = dst + '.tmp'; shutil.copyfile(f, tmp); os.replace(tmp, dst)
print('chain_ingest: %s%s skopiowano dte%s, bez zmian dte%s, puste dte%s -> %s' % ('[DRY] ' if A.dry_run else '', D, new, same, empty, dest)); sys.exit(0)
