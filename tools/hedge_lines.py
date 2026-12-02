"""Linie zabezpieczeń animatorów (wg idei „asymmetry / squeeze line”) z łańcucha SPX (Barchart side-by-side).
Konwencja pozycji jak w GEX: animatorzy mają kupione calle i sprzedane puty (call +, put −) – ZAŁOŻENIE, nie wiedza.
Delta książki opcji D(S) = Σ OI_c·Δc(S) − Σ OI_p·Δp(S) (×100); zabezpieczenie H = −D. Ruch m = straddle ATM najbliższej serii (EM 1 DTE).
Przepływ przy spadku z S:  F_dn(S) = −(D(S−m) − D(S)) ·100·S  [$]  (>0 kupują – gaszą spadek, <0 sprzedają – dobijają)
Przepływ przy wzroście z S: F_up(S) = −(D(S+m) − D(S)) ·100·S  (<0 sprzedają – gaszą wzrost, >0 kupują – squeeze)
Linia asymetrii = S, gdzie F_dn zmienia znak (poniżej: spadki dobijane); linia squeeze = S, gdzie F_up zmienia znak (poniżej: wzrosty podbijane).
Użycie: python3 tools/hedge_lines.py <folder z plikami Barchart> <sesja RRRR-MM-DD do opt w DA Flow> [baza US500−SPX]"""
import sys, csv, glob, math, json, os, re
from datetime import datetime
def num(x):
    x = (x or '').replace(',', '').replace('%', '').strip()
    try: return float(x)
    except: return None
def Ncdf(x): return .5 * (1 + math.erf(x / math.sqrt(2)))
def dlt(S, K, T, v, call):
    if T <= 0 or v <= 0: return (1. if S > K else 0.) if call else (-1. if S < K else 0.)
    d1 = (math.log(S / K) + .5 * v * v * T) / (v * math.sqrt(T)); return Ncdf(d1) if call else Ncdf(d1) - 1
folder, sess = sys.argv[1], sys.argv[2]; base = float(sys.argv[3]) if len(sys.argv) > 3 else 0.
rows = []
for f in sorted(glob.glob(os.path.join(folder, '*side-by-side*.csv'))):
    exp = re.search(r'exp-(\d{4}-\d{2}-\d{2})', f).group(1); snap = re.search(r'(\d{2})-(\d{2})-(\d{4})\.csv', f)
    sd = datetime(int(snap.group(3)), int(snap.group(1)), int(snap.group(2)), 17, 0); T = max((datetime.fromisoformat(exp + 'T16:00') - sd).total_seconds() / 86400, .05) / 365
    for r in csv.reader(open(f, encoding='utf-8-sig')):
        if len(r) < 18 or r[0] != 'Call': continue
        K = num(r[9]); oc = num(r[6]) or 0; op = num(r[16]) or 0; ivc = (num(r[7]) or 0) / 100; ivp = (num(r[17]) or 0) / 100
        rows.append((exp, T, K, oc, op, ivc if ivc > .01 else ivp, ivp if ivp > .01 else ivc, num(r[2]), num(r[3]), num(r[12]), num(r[13])))
if not rows: sys.exit('brak plików side-by-side')
# środek (parzystość put-call na strike ATM najbliższej serii) i straddle
e0 = min(r[0] for r in rows); R0 = [r for r in rows if r[0] == e0]
def mid(b, a): return (b + a) / 2 if b and a else None
best = min(R0, key=lambda r: abs((mid(r[7], r[8]) or 1e9) - (mid(r[9], r[10]) or -1e9)))
F = best[2] + mid(best[7], best[8]) - mid(best[9], best[10]); m = mid(best[7], best[8]) + mid(best[9], best[10])
def gam(S, K, T, v):
    if T <= 0 or v <= 0: return 0.
    d1 = (math.log(S / K) + .5 * v * v * T) / (v * math.sqrt(T)); return math.exp(-d1 * d1 / 2) / math.sqrt(2 * math.pi) / (S * v * math.sqrt(T))
def G(S):   # łączny GEX przy cenie S: mld $ na ruch 1% (calle +, puty −), jak w opt_hist
    return sum((oc * gam(S, K, T, vc) - op * gam(S, K, T, vp)) for _, T, K, oc, op, vc, vp, *_ in rows) * 100 * S * S * .01 / 1e9
def D(S): return sum(oc * dlt(S, K, T, vc, True) - op * dlt(S, K, T, vp, False) for _, T, K, oc, op, vc, vp, *_ in rows)
grid = [F * (1 + x / 1000) for x in range(-60, 61)]; Dg = {S: D(S) for S in grid}
def flow(S, mv): return -(D(S + mv) - Dg[S]) * 100 * S / 1e9    # mld $
fdn = [(S, flow(S, -m)) for S in grid]; fup = [(S, flow(S, m)) for S in grid]
def cross(seq):
    out = []
    for (s0, f0), (s1, f1) in zip(seq, seq[1:]):
        if f0 == 0 or (f0 < 0) != (f1 < 0): out.append(s0 + (s1 - s0) * (0 - f0) / (f1 - f0) if f1 != f0 else s0)
    return out
gx = [(S, G(S)) for S in grid]; cG = cross(gx); tr = min(gx, key=lambda q: q[1]); pk = max(gx, key=lambda q: q[1])
cA, cS = cross(fdn), cross(fup)
pick = lambda c: min(c, key=lambda s: abs(s - F)) if c else None
A_, S_ = pick(cA), pick(cS); f_dn0 = flow(min(grid, key=lambda s: abs(s - F)), -m); f_up0 = flow(min(grid, key=lambda s: abs(s - F)), m)
res = dict(snap=sess, F=round(F, 2), m=round(m, 2), asym=round(A_, 1) if A_ else None, sqz=round(S_, 1) if S_ else None, f_dn=round(f_dn0, 2), f_up=round(f_up0, 2),
           exps=sorted({r[0] for r in rows}), curve=[[round(S + base, 1), round(a, 3), round(b, 3), round(g, 3)] for (S, a), (_, b), (_, g) in zip(fdn, fup, gx)][::2], base=base,
           g0=[round(x + base, 1) for x in cG], gtr=[round(tr[0] + base, 1), round(tr[1], 2)], gpk=[round(pk[0] + base, 1), round(pk[1], 2)], gspot=round(G(min(grid, key=lambda s: abs(s - F))), 2))
print(json.dumps({k: v for k, v in res.items() if k != 'curve'}, ensure_ascii=False))
js = '/home/claude/fpweb/data/US500.json'; Dd = json.load(open(js))
if sess in Dd and Dd[sess].get('opt') is not None:
    o = Dd[sess]['opt']; o['asym'] = round(A_ + base, 1) if A_ else None; o['sqz'] = round(S_ + base, 1) if S_ else None; o['hl'] = res
    json.dump(Dd, open(js, 'w'), separators=(',', ':')); print('zapisano do opt sesji', sess)
