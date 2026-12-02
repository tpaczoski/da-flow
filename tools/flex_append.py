"""Dopisanie świec M5 z Scalping Delta Analyzera (flex, ttechou.com/24h/api/volume-profile/flex/latest) do dnia DA Flow.
Wejście: plik tekstowy, wiersz na świecę M5: 'HH:MM(UTC, początek)|minut|O,H,L,C|baza|off:bid:ask,…' (ceny w koszykach 1 pkt = baza+off).
Etykieta świecy w DA Flow = początek świecy w czasie PL (sprawdzone 20.11: '15:30' = minuta 14:30 UTC). Świeca o tej samej etykiecie (np. niepełna) jest zastępowana.
Pola boksu: [t, O, H, L, C, VAH, POC, VAL (profil doby do świecy, 70%), x = wolumen / średnia 12 poprzednich, rth, ap (jak poprzedni), godz. PL, godz. NY, VIX start, VIX koniec (brak → None), vap (jak poprzedni)].
Użycie: python3 tools/flex_append.py US500 2026-11-20 data_flex/plik.txt [--utc-off 1] [--odczyt 17:33]"""
import json, sys, argparse
ap = argparse.ArgumentParser(); ap.add_argument('inst'); ap.add_argument('day'); ap.add_argument('src'); ap.add_argument('--utc-off', type=int, default=1); ap.add_argument('--odczyt', default=''); ap.add_argument('--step', type=float, default=1.0); a = ap.parse_args()
F = f'data/{a.inst}.json'; D = json.load(open(F)); d = D[a.day]; B = d['boxes']; cells = d['cells']
def va(prof):
    if not prof: return None, None, None
    ps = sorted(prof); poc = max(ps, key=lambda p: (prof[p], -abs(p - ps[len(ps) // 2]))); tot = sum(prof.values()); i = j = ps.index(poc); acc = prof[poc]
    while acc < .7 * tot and (i > 0 or j < len(ps) - 1):
        up = prof[ps[j + 1]] if j < len(ps) - 1 else -1; dn = prof[ps[i - 1]] if i > 0 else -1
        if up >= dn: j += 1; acc += up
        else: i -= 1; acc += dn
    return ps[j], poc, ps[i]
new = []
for ln in open(a.src):
    ln = ln.strip()
    if not ln: continue
    t, n, ohlc, base, cs = ln.split('|'); o, h, l, c = map(float, ohlc.split(',')); base = float(base) if a.step != 1 else int(base)
    hh, mm = map(int, t.split(':')); hpl = (hh + a.utc_off) % 24; lab = f'{hpl:02d}:{mm:02d}'
    cc = [(round(base + int(off) * a.step, 4) if a.step != 1 else base + int(off), int(bi), int(ak)) for off, bi, ak in (x.split(':') for x in cs.split(',') if x)]
    new.append((lab, o, h, l, c, cc))
labs = [b[0] if b else None for b in B]
for lab, o, h, l, c, cc in new:
    if lab in labs: k = labs.index(lab); cells[:] = [q for q in cells if q[0] != k]
    else: B.append(None); k = len(B) - 1; labs.append(lab)
    for p, bi, ak in cc: cells.append([k, p, bi, ak])
    prof = {}
    for q in cells:
        if q[0] <= k: prof[q[1]] = prof.get(q[1], 0) + q[2] + q[3]
    vah, poc, val = va(prof)
    vol = sum(bi + ak for _, bi, ak in cc); prevv = []
    for j in range(max(0, k - 12), k): prevv.append(sum(q[2] + q[3] for q in cells if q[0] == j))
    x = round(vol / (sum(prevv) / len(prevv)), 2) if prevv and sum(prevv) else None
    pv = next((B[j] for j in range(k - 1, -1, -1) if B[j]), None); hpl = int(lab[:2]); mn = hpl * 60 + int(lab[3:])
    rth = 1 if 15 * 60 + 30 <= mn < 22 * 60 else 0
    B[k] = [lab, o, h, l, c, float(vah), float(poc), float(val), x, rth, pv[10] if pv else 1, f'{hpl:02d}', f'{(hpl - 6) % 24:02d}', (o if d.get('vix') else None), (c if d.get('vix') else None), pv[15] if pv else 1]
cells.sort(key=lambda q: (q[0], q[1]))
d['src'] = f"flex (rekonstrukcja) · SESJA NIEPEŁNA (odczyt {a.odczyt} PL, ostatnia świeca {new[-1][0]}) · dopisane z Scalping DA (flex)"
d['niepelna'] = True
json.dump(D, open(F, 'w'), ensure_ascii=False, separators=(',', ':'))
print(a.inst, a.day, 'świec', len([b for b in B if b]), 'ostatnia', new[-1][0], B[-1][:9])
