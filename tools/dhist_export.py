"""v2.0 drabina interwałów: dzienne OHLC (doba DA) z historii Delta Navigatora → data/dhist.json (kumulatywnie, starsze dni zostają).
Na stronie dni obecne w DA Flow są liczone z świec M5 (mają pierwszeństwo); dhist uzupełnia starszą historię do W1 / M1."""
import json, os
H = json.load(open('/home/claude/intraday_v1/data/dn_historia/historia.json'))
P = 'data/dhist.json'; old = json.load(open(P)) if os.path.exists(P) else {}
for n, v in H['inst'].items():
    m = {r[0]: r for r in old.get(n, [])}
    for d in v['days']:
        if None not in (d['o'], d['h'], d['l'], d['c']): m[d['d']] = [d['d'], d['o'], d['h'], d['l'], d['c']]
    old[n] = [m[k] for k in sorted(m)]
json.dump(old, open(P, 'w'), separators=(',', ':'))
print({n: len(v) for n, v in old.items() if len(v) > 30}, 'pozostałe ≤ 30 dni')
