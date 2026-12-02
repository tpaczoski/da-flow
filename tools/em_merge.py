"""Okno „Opcje: EM, GEX i OI” w DA Flow – dokleja do data/US500.json pole em z danych dnia DN (out/data_<sesja>.json, US500.em):
Expected Move 1–7 DTE, kontekst GEX (ściany, flip, IV, RR/BF, P/C), profil strike'ów (wolumen i OI call/put) i GEX na strike'u.
Uruchamiać po export.py (export nadpisuje plik)."""
import json, glob, os
F = '/home/claude/fpweb/data/US500.json'
D = json.load(open(F)); n = 0
for f in sorted(glob.glob('/home/claude/intraday_v1/out/data_*.json')):
    d = os.path.basename(f)[5:15]
    if d not in D: continue
    e = (json.load(open(f, encoding='utf-8')).get('US500') or {}).get('em')
    if not e or not e.get('rows'): continue
    D[d]['em'] = {k: e.get(k) for k in ('src', 'asof', 'spx', 'ref', 'basis', 'ref_src', 'prices', 'rows', 'ctx', 'prof', 'gexk')}; n += 1
json.dump(D, open(F, 'w'), separators=(',', ':'))
print('sesje z EM/OI:', n, [d for d in sorted(D) if D[d].get('em')])
