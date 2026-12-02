"""Ocena poziomów z planów różnych autorów na tej samej mierze co nasz plan_wynik.py.
Wejście: out/plany_zewn.csv (autor, inst, sesja, zrodlo, baza [= instrument − źródło], odniesienie, kier, nazwa, poziom, uwagi) + nasze wiersze z out/plan_wynik.csv.
Dla każdego poziomu: czy cena sesji (cała doba DA) go dotknęła i o której; kontrola = 20 losowych poziomów w tej samej odległości od odniesienia (±15%), po tej samej stronie.
Wynik: out/plany_ocena.csv + podsumowanie per autor (trafienia vs kontrola, średnia odległość w A)."""
import csv, json, os, sys, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); rng = np.random.default_rng(1)
rows = list(csv.DictReader(open(f'{ROOT}/out/plany_zewn.csv', encoding='utf-8')))
if os.path.exists(f'{ROOT}/out/plan_wynik.csv'):
    for r in csv.DictReader(open(f'{ROOT}/out/plan_wynik.csv', encoding='utf-8')): pass
cache = {}
def data(inst):
    if inst not in cache: cache[inst] = json.load(open(f'{ROOT}/data/{inst}.json'))
    return cache[inst]
out = []
# nasze plany: odniesienie = linia podziału (odtwarzane z odległości w A nie jest potrzebne – liczymy wprost z pliku poziomów)
own = list(csv.DictReader(open(f'{ROOT}/out/plan_wynik.csv', encoding='utf-8'))) if os.path.exists(f'{ROOT}/out/plan_wynik.csv') else []
for r in own:
    rows.append(dict(autor='ttechou (DN)', inst=r['inst'], sesja=r['sesja'], zrodlo=r['inst'], baza='0', odniesienie='', kier=r['kier'], nazwa=r['nazwa'], poziom=r['poziom'], uwagi='', _odlA=r['odl_A']))
for r in rows:
    D = data(r['inst'])
    if r['sesja'] not in D: continue
    ds = sorted(D); j = ds.index(r['sesja']); B = [b for b in D[r['sesja']]['boxes'] if b]
    rg = [max(b[2] for b in D[d]['boxes'] if b) - min(b[3] for b in D[d]['boxes'] if b) for d in ds[max(0, j - 5):j]]; A = float(np.mean(rg))
    H = np.array([b[2] for b in B]); L = np.array([b[3] for b in B]); lvl = float(r['poziom']) + float(r['baza'] or 0)
    if r.get('odniesienie'): ref = float(r['odniesienie']) + float(r['baza'] or 0)
    else: ref = lvl - (1 if r['kier'] == 'góra' else -1) * float(r['_odlA']) * A
    hitk = np.where((H >= lvl) & (L <= lvl))[0]; side = 1 if lvl >= ref else -1; dist = abs(lvl - ref)
    ctl = np.mean([((H >= x) & (L <= x)).any() for x in ref + side * dist * rng.uniform(.85, 1.15, 20)])
    out.append(dict(autor=r['autor'], inst=r['inst'], sesja=r['sesja'], nazwa=r['nazwa'], poziom_inst=round(lvl, 2), odl_A=round(dist / A, 3),
                    trafiony=int(len(hitk) > 0), godz=B[hitk[0]][0] if len(hitk) else '', kontrola=round(float(ctl), 3), dane_do=B[-1][0]))
with open(f'{ROOT}/out/plany_ocena.csv', 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=list(out[0])); w.writeheader(); w.writerows(out)
import pandas as pd
df = pd.DataFrame(out)
print(df[['autor', 'sesja', 'nazwa', 'poziom_inst', 'odl_A', 'trafiony', 'godz', 'kontrola']].to_string(index=False))
print('\npodsumowanie:')
for a, g in df.groupby('autor'):
    print(f"  {a:14s} poziomów {len(g):3d} · trafione {g.trafiony.mean()*100:3.0f}% · kontrola {g.kontrola.mean()*100:3.0f}% · różnica {(g.trafiony.mean()-g.kontrola.mean())*100:+.0f} pp · śr. odległość {g.odl_A.mean():.2f} A · sesji {g.sesja.nunique()}")
