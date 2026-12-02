"""Zamknięcia dzienne (sesja DA, ostatnia minuta doby) z eksportu M1 – historia do MA10/MA20 w oknie 10 dni.
Użycie: python3 tools/daily_closes.py  → data/dclose.json {"US500": {"2026-08-24": 7650.1, ...}}
Dni z DA Flow (data/<INST>.json) mają pierwszeństwo w stronie – ten plik tylko uzupełnia starszą historię."""
import json, pandas as pd
SRC = {'US500': '/home/claude/intraday_v1/data/m1_raw/zip_1411/US500_M1_poziomy_2026-08-24_2026-11-13.csv'}
out = {}
for inst, p in SRC.items():
    m = pd.read_csv(p, usecols=['sday', 'timestamp', 'C']).sort_values('timestamp')
    out[inst] = {d: round(float(g.C.iloc[-1]), 2) for d, g in m.groupby('sday')}
json.dump(out, open('/home/claude/fpweb/data/dclose.json', 'w'))
print({k: (len(v), min(v), max(v)) for k, v in out.items()})
