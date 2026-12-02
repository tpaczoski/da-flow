"""DA Flow – dołożenie nowych sesji do istniejącego data/<INST>.json bez przebudowy całości.
Używa logiki export.py 1:1 (te same boxes/cells/VA/VIX), ale:
  - przetwarza tylko sesje z data/footprint_5m/<INST>/flex_*.csv, których nie ma w JSON (albo podane --dni),
  - średnie wolumenu 5 sesji (x, h1x) liczy z poprzednich sesji zapisanych już w JSON,
  - dopisuje wynik do JSON (pozostałe dni bez zmian).
Użycie: python3 tools/add_day.py US500 [--dni 2026-11-10,2026-11-11]
Po US500: python3 tools/em_merge.py, potem python3 build.py."""
import sys, os, re, json, glob
import pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
INST = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'US500'
JS = os.path.join(ROOT, 'data', f'{INST}.json')
OLD = json.load(open(JS, encoding='utf-8')) if os.path.exists(JS) else {}
want = None
if '--dni' in sys.argv: want = sys.argv[sys.argv.index('--dni') + 1].split(',')

src = open(os.path.join(ROOT, 'export.py'), encoding='utf-8').read()
src = src.replace("INST = sys.argv[1] if len(sys.argv) > 1 else 'US500'", f"INST = {INST!r}")
# tylko nowe sesje
src = src.replace("for f in glob.glob(D + f'footprint_5m/{INST}/flex_*.csv'))",
                  "for f in glob.glob(D + f'footprint_5m/{INST}/flex_*.csv') if f.split('flex_')[1][:10] in NEW)")
# średnie z poprzednich sesji w JSON
src = src.replace("prev = days[max(0, n_ - 5):n_]", "prev = (PRIOR + days)[max(0, len(PRIOR) + n_ - 5):len(PRIOR) + n_]")
# zapis: scalanie zamiast nadpisania
src = re.sub(r"json\.dump\(OUT, open\(f'/home/claude/fpweb/data/\{INST\}\.json', 'w'\), separators=\(',', ':'\)\)",
             "MERGE(OUT)", src)
assert 'MERGE(OUT)' in src and 'in NEW)' in src and 'PRIOR + days' in src, 'export.py zmienił się – popraw add_day.py'

avail = sorted(f.split('flex_')[1][:10] for f in glob.glob(f'/home/claude/intraday_v1/data/footprint_5m/{INST}/flex_*.csv'))
NEW = set(want) if want else {d for d in avail if d not in OLD}
if not NEW: print('brak nowych sesji'); sys.exit(0)
PRIOR = sorted(d for d in OLD if d < min(NEW))
PL, ET = 'Europe/Warsaw', 'America/New_York'


def _slots(d, boxes, cells):
    vol = [0] * len(boxes)
    for i, p, b, a in cells: vol[i] += b + a
    s5, s60 = {}, {}
    for (t, *_), v in zip(boxes, vol):
        day = pd.Timestamp(d) - pd.Timedelta(days=1) if t >= '20:00' else pd.Timestamp(d)   # sesja od ~23:00 dnia poprzedniego
        et = pd.Timestamp(f"{day:%Y-%m-%d} {t}").tz_localize(PL).tz_convert(ET)
        s5[et.floor('5min').strftime('%H:%M')] = v
        k = et.floor('60min').strftime('%H:%M'); s60[k] = s60.get(k, 0) + v
    return pd.Series(s5), pd.Series(s60)


def MERGE(out):
    OLD.update(out)
    json.dump(dict(sorted(OLD.items())), open(JS, 'w'), separators=(',', ':'))
    print('zapisano', JS, 'dni:', ', '.join(sorted(out)))


g = dict(NEW=NEW, PRIOR=PRIOR, MERGE=MERGE, OLD=OLD, __name__='__add_day__')
# wstrzyknięcie SL5/SL60 poprzednich sesji tuż po ich wyliczeniu w export.py
src = src.replace("def vix_series(d):", "for _d in PRIOR:\n    SL5[_d], SL60[_d] = _SLOTS(_d, OLD[_d]['boxes'], OLD[_d]['cells'])\ndef vix_series(d):", 1)
g['_SLOTS'] = _slots
exec(compile(src, 'export.py', 'exec'), g)
