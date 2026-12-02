"""ES z NinjaTrader (ticki Last → intraday_v1/data/nt/ES_fp_min.npz) → data/ESNT.json (czas rzeczywisty) i data/ESNTC.json (zegar Capital: −1 min).
Doba DA Flow: 23:00 PL (D−1) – 23:00 PL (D); świeca M5, etykieta = początek w czasie PL (UTC+1). Koszyk ceny 1 pkt (jak US500 w DA).
Boks: [t,O,H,L,C,VAH,POC,VAL,x,rth,ap,godzPL,godzNY,None,None,vap,deltaΣ,wolΣ] – delta i wolumen dokładne z ticków (strona z bid/ask przy transakcji).
Dane CME: licencja do użytku osobistego Tomka – nie udostępniać klientom."""
import json, math, numpy as np, pandas as pd
z = np.load('/home/claude/intraday_v1/data/nt/ES_fp_min.npz')
Mi = pd.DataFrame({k: z[k] for k in ['m', 'o', 'h', 'l', 'c', 'va', 'vb']}); L = pd.DataFrame({'m': z['lm'], 'p': z['lp'], 'b': z['lb'], 'a': z['la']})
for c in 'ohlc': Mi[c] = Mi[c] / 4
L['k'] = np.floor(L.p / 4).astype(int)   # koszyk 1 pkt
def va(prof):
    ps = sorted(prof); poc = max(ps, key=lambda p: (prof[p], -abs(p - ps[len(ps) // 2]))); tot = sum(prof.values()); i = j = ps.index(poc); acc = prof[poc]
    while acc < .7 * tot and (i > 0 or j < len(ps) - 1):
        up = prof[ps[j + 1]] if j < len(ps) - 1 else -1; dn = prof[ps[i - 1]] if i > 0 else -1
        if up >= dn: j += 1; acc += up
        else: i -= 1; acc += dn
    return float(ps[j]), float(poc), float(ps[i])
def build(shift):
    OUT = {}; m = Mi.m - shift; lm = L.m - shift
    plm = m + 60   # minuty od epoki w czasie PL
    day = pd.to_datetime((plm + 60) * 60, unit='s').dt.strftime('%Y-%m-%d')   # 23:00 PL należy do następnego dnia
    lday = pd.to_datetime((lm + 120) * 60, unit='s').dt.strftime('%Y-%m-%d')
    for d in sorted(day.unique()):
        sel = day == d; A = Mi[sel].copy(); A['pm'] = plm[sel]; A['b5'] = (A.pm // 5) * 5
        Ls = L[lday == d].copy(); Ls['b5'] = ((lm[lday == d] + 60) // 5) * 5
        if len(A) < 30: continue
        boxes, cells, prof, vols, h1, hv = [], [], {}, [], {}, {}
        g = A.groupby('b5'); gl = {k: v for k, v in Ls.groupby('b5')}
        for i, (b5, x) in enumerate(g):
            tm = pd.Timestamp(b5 * 60, unit='s'); lab = tm.strftime('%H:%M'); hpl = tm.hour
            lv = gl[b5].groupby('k')[['b', 'a']].sum()
            for k, r in lv.iterrows(): cells.append([i, float(k), int(r.b), int(r.a)]); prof[float(k)] = prof.get(float(k), 0) + int(r.b + r.a)
            vah, poc, val = va(prof); dv = int(x.va.sum() - x.vb.sum()); vv = int(x.va.sum() + x.vb.sum())
            prev = vols[-12:]; xr = round(vv / (sum(prev) / len(prev)), 2) if prev and sum(prev) else None; vols.append(vv)
            mn = hpl * 60 + tm.minute; rth = 1 if 15 * 60 + 30 <= mn < 22 * 60 else 0
            O, H, Lo, C = float(x.o.iloc[0]), float(x.h.max()), float(x.l.min()), float(x.c.iloc[-1])
            boxes.append([lab, O, H, Lo, C, vah, poc, val, xr, rth, 1, f'{hpl:02d}', f'{(hpl - 6) % 24:02d}', None, None, 1, dv, vv])
            hk = f'{hpl:02d}:00'; q = h1.get(hk)
            if q is None: h1[hk] = [dv, vv, O, H, Lo, C]
            else: q[0] += dv; q[1] += vv; q[3] = max(q[3], H); q[4] = min(q[4], Lo); q[5] = C
            ny = f'{(hpl - 6) % 24:02d}:00'; hv[ny] = hv.get(ny, 0) + vv
        med = float(np.median(list(hv.values()))) or 1
        OUT[d] = dict(src=('ES 12-26 · NinjaTrader ticki Last (CME), strona z bid/ask · ' + ('zegar Capital (−1 min)' if shift else 'czas rzeczywisty') + ' · dane tylko do użytku własnego'),
                      boxes=boxes, cells=cells, h1x={k: round(v / med, 2) for k, v in hv.items()}, vix=False, m1=None, h1da=h1, h1da_src='H1 z ticków ES (NT)')
        print(('ESC' if shift else 'ES'), d, 'świec', len(boxes), 'komórek', len(cells), 'pierwsza', boxes[0][0], 'ostatnia', boxes[-1][0])
    return OUT
for name, sh in [('ESNT', 0), ('ESNTC', 1)]:
    json.dump(build(sh), open(f'/home/claude/fpweb/data/{name}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
