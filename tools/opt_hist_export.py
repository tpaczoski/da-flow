"""Okno „Migracja opcji 1–5 DTE” w DA Flow → data/opt_hist.json z archiwum DN (intraday_v1/data/opcje_hist/<sesja>.json, zbieranie: engine/mid/opt_hist.py).
Dla każdej sesji zrzutu: SPX, baza US500 − SPX i serie do 7 dni: straddle ATM (EM), IV ATM, OI call/put, P/C OI, GEX, flip, call wall, put wall, RR 25Δ."""
import json, glob, os
# 17.11: historia – sesje już zapisane w data/opt_hist.json zostają, nowe zrzuty z archiwum je uzupełniają / nadpisują
P = '/home/claude/fpweb/data/opt_hist.json'
old = {x['sess']: x for x in json.load(open(P, encoding='utf-8')).get('s', [])} if os.path.exists(P) else {}
out = []
for f in sorted(glob.glob('/home/claude/intraday_v1/data/opcje_hist/*.json')):
    v = json.load(open(f, encoding='utf-8'))
    out.append(dict(sess=v['sess'], asof=v.get('asof'), src=v.get('src'), spx=v.get('spx'), basis=v.get('basis'),
                    exps=[{k: (round(e[k], 2) if isinstance(e.get(k), float) else e.get(k)) for k in ('exp', 'days', 'straddle', 'atm_iv', 'oi', 'pcr_oi', 'gex', 'flip', 'call_wall', 'put_wall', 'rr25', 'partial')} for e in v.get('exps', [])]))
old.update({x['sess']: x for x in out}); out = [old[k] for k in sorted(old)]
json.dump(dict(gen=out[-1]['sess'] if out else None, units='GEX: mld $ / 1%; poziomy w punktach SPX (US500 = SPX + basis)', s=out), open('/home/claude/fpweb/data/opt_hist.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'sesji', os.path.getsize('/home/claude/fpweb/data/opt_hist.json'), 'B')
