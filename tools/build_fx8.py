"""Buduje data/fx8.json dla okna „Siła 8 walut”: dzienne zamknięcia 7 par z USD (Barchart z data/ichi.json do dnia przed 1. sesją DA Flow,
dalej zamknięcia sesji DA Flow) + zamknięcia H1 sesji DA Flow. Uruchamiać po każdej paczce DA (przed build.py)."""
import json
PAIRS = ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD', 'USDJPY', 'USDCHF', 'USDCAD']
ichi = json.load(open('data/ichi.json'))['d']; out = {'daily': {}, 'h1': {}}
for p in PAIRS:
    D = json.load(open(f'data/{p}.json')); ds = sorted(D); f0 = ds[0]; dl = []; h1 = []
    for k in ds:
        bx = [b for b in D[k]['boxes'] if b]
        if not bx: continue
        dl.append([k, bx[-1][4]]); cur = None
        for b in bx:
            key = (int(b[0][:2]) - 23) % 24
            if cur and cur[2] == key: cur[1] = b[4]
            else: cur = [k + ' ' + b[0][:2], b[4], key]; h1.append(cur)
    out['daily'][p] = [[r[0], r[4]] for r in ichi.get(p, []) if r[0] < f0] + dl
    out['h1'][p] = [[a, c] for a, c, _ in h1]
json.dump(out, open('data/fx8.json', 'w'), separators=(',', ':'))
print({p: len(v) for p, v in out['daily'].items()})
