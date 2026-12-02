"""Plan dnia → wynik dnia (obrazki na X / Discord) + licznik skuteczności.
Plan na sesję S z danych do sesji S-1 (DA Flow data/<INST>.json, cała doba):
  linia podziału = POC doby S-1; cele w górę / w dół (po 3, najbliższe, odstęp >= 0,08 A): VAH/VAL S-1, high/low S-1,
  POC 5 sesji, naked POC (do 20 sesji wstecz, nietknięte do końca S-1), EM z opcji dla S (jeśli jest zrzut).
Wynik: które cele padły w sesji S i o której (pierwsze dotknięcie). Zapis: out/plan_wynik.csv (+ kontrola: losowy poziom w tej samej odległości od linii).
Użycie: python3 tools/plan_wynik.py US500 2026-11-13"""
import sys, os, json, csv
import numpy as np
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INST, S = sys.argv[1], sys.argv[2]
D = json.load(open(f'{ROOT}/data/{INST}.json')); ds = sorted(D)
ONLY_PLAN = S not in D   # sesja jeszcze się nie odbyła → tylko plan z ostatniej sesji w danych
j = len(ds) if ONLY_PLAN else ds.index(S); P = ds[j - 1]
BG, PAN, INK, MUT, UP, DN, GOLD, OPT, NP_ = '#0f1413', '#161d1b', '#e3e8e5', '#94a09b', '#4cc38a', '#ef6b5b', '#e0b04a', '#3bc9db', '#b892f5'
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 10, 'text.color': INK, 'axes.labelcolor': MUT, 'xtick.color': MUT, 'ytick.color': MUT})

def prof(d):
    m = {}
    for i, p, b, a in D[d]['cells']: m[p] = m.get(p, 0) + b + a
    return m
def va(m):
    ks = sorted(m); vs = [m[k] for k in ks]; pi = int(np.argmax(vs)); a0 = a1 = pi; ac = vs[pi]; tot = sum(vs)
    while ac < .7 * tot and (a0 > 0 or a1 < len(ks) - 1):
        up = vs[a1 + 1] if a1 < len(ks) - 1 else -1; dn = vs[a0 - 1] if a0 > 0 else -1
        if up >= dn: a1 += 1; ac += vs[a1]
        else: a0 -= 1; ac += vs[a0]
    return ks[pi], ks[a0], ks[a1]
def hl(d):
    B = [b for b in D[d]['boxes'] if b]; return max(b[2] for b in B), min(b[3] for b in B)

pm = prof(P); poc, val, vah = va(pm); ph, pl = hl(P)
rngs = [hl(d)[0] - hl(d)[1] for d in ds[max(0, j - 5):j]]; A = float(np.mean(rngs))
m5 = {}
for d in ds[max(0, j - 5):j]:
    for k, v in prof(d).items(): m5[k] = m5.get(k, 0) + v
poc5 = max(m5, key=m5.get)
cand = [(vah, f'VAH {P[8:]}.{P[5:7]}'), (val, f'VAL {P[8:]}.{P[5:7]}'), (ph, f'high {P[8:]}.{P[5:7]}'), (pl, f'low {P[8:]}.{P[5:7]}'), (poc5, 'POC 5 sesji')]
for q in range(max(0, j - 20), j - 1):   # naked POC
    d = ds[q]; pc = max(prof(d), key=prof(d).get)
    if not any(hl(x)[1] <= pc <= hl(x)[0] for x in ds[q + 1:j]): cand.append((pc, f'nPOC {d[8:]}.{d[5:7]}'))
O = None if ONLY_PLAN else D[S].get('opt')
if O: cand += [(O['emH'], 'EM górny (opcje)'), (O['emL'], 'EM dolny (opcje)')]
def pick(side):
    xs = sorted([c for c in cand if (c[0] - poc) * side > .10 * A], key=lambda c: abs(c[0] - poc)); out = []
    for c in xs:
        if all(abs(c[0] - o[0]) >= .08 * A for o in out): out.append(c)
        if len(out) == 3: break
    return out
UPL, DNL = pick(1), pick(-1)

B = [b for b in D[P if ONLY_PLAN else S]['boxes'] if b]; Hs = np.array([b[2] for b in B]); Ls = np.array([b[3] for b in B])
def first_hit(x):
    k = np.where((Hs >= x) & (Ls <= x))[0]; return B[k[0]][0] if len(k) else None
res = [(x, lab, s, None if ONLY_PLAN else first_hit(x)) for s, L_ in ((1, UPL), (-1, DNL)) for x, lab in L_]
rng = np.random.default_rng(int(S.replace('-', '')))
ctl = [first_hit(poc + s * abs(x - poc) * rng.uniform(.85, 1.15)) is not None for x, lab, s, _ in res]
last_t = B[-1][0]; full = last_t >= '22:50'

def m15(day):
    Bx = [b for b in D[day]['boxes'] if b]; out = []
    for i in range(0, len(Bx), 3):
        g = Bx[i:i + 3]; out.append((g[0][0], g[0][1], max(x[2] for x in g), min(x[3] for x in g), g[-1][4]))
    return out
def draw(day, mode, path):
    C = m15(day); fig = plt.figure(figsize=(12, 6.75), dpi=150, facecolor=BG)
    ax = fig.add_axes([.05, .1, .70, .74], facecolor=PAN); axp = fig.add_axes([.755, .1, .08, .74], facecolor=PAN, sharey=ax)
    lv = [poc] + [x for x, *_ in res]; lo = min(min(c[3] for c in C), *lv) - .05 * A; hi = max(max(c[2] for c in C), *lv) + .05 * A
    for i, (t, o, h, l, c) in enumerate(C):
        col = UP if c >= o else DN; ax.plot([i, i], [l, h], color=col, lw=.8); ax.add_patch(Rectangle((i - .32, min(o, c)), .64, max(abs(c - o), .05 * (hi - lo) / 100), color=col))
    n = len(C); ax.set_xlim(-1, n + 6); ax.set_ylim(lo, hi)
    ax.axhline(poc, color=GOLD, lw=2)
    labs = [(poc, f'linia podziału {poc:.0f}', GOLD, 'bold')]
    for x, lab, s, ht in res:
        col = UP if s > 0 else DN; ax.axhline(x, color=col, lw=1.1, ls=(0, (5, 3)), alpha=.9)
        tag = '?' if mode == 'plan' else (f'✓ {ht}' if ht else '✗')
        labs.append((x, f'{lab} {x:.0f}   {tag}', col if (mode == 'plan' or ht) else MUT, 'bold' if ht else 'normal'))
    labs.sort(key=lambda q: q[0]); gap = (hi - lo) * .035; ys = []
    for y, *_ in labs: ys.append(max(y, ys[-1] + gap) if ys else y)
    for (y, t_, c_, w_), yy in zip(labs, ys): ax.text(n + 5.5, yy + gap * .15, t_, ha='right', va='bottom', color=c_, fontsize=9, fontweight=w_, bbox=dict(boxstyle='square,pad=.15', fc=PAN, ec='none', alpha=.85))
    ticks = list(range(0, n, max(1, n // 8))); ax.set_xticks(ticks); ax.set_xticklabels([C[k][0] for k in ticks])
    for sp in ax.spines.values(): sp.set_color('#2b3431')
    ax.grid(axis='y', color='#2b3431', lw=.5)
    m = prof(day if mode == 'wynik' else P); ks = sorted(m); vv = np.array([m[k] for k in ks])
    axp.barh(ks, vv / vv.max(), height=1, color=MUT, alpha=.6); axp.axis('off')
    head = f'{INST} · {"PLAN" if mode == "plan" else "WYNIK"} na sesję {S[8:]}.{S[5:7]}.{S[:4]}'
    sub = (f'nad {poc:.0f} przewaga kupujących, pod – sprzedających · cele z profili (VA, high/low, POC 5 sesji, naked POC{", EM z opcji" if O else ""}) · wykres: sesja {P[8:]}.{P[5:7]}'
           if mode == 'plan' else f'osiągnięte cele: {sum(1 for r in res if r[3])}/{len(res)} · w górę {sum(1 for r in res if r[3] and r[2] > 0)}/{len(UPL)}, w dół {sum(1 for r in res if r[3] and r[2] < 0)}/{len(DNL)}'
           + ('' if full else f' · dane do {last_t} (sesja trwa)'))
    if mode == 'plan' and ONLY_PLAN and [b for b in D[P]['boxes'] if b][-1][0] < '22:50': sub += f' · UWAGA: sesja {P[8:]}.{P[5:7]} niepełna (do {[b for b in D[P]["boxes"] if b][-1][0]})'
    fig.text(.05, .93, head, fontsize=16, fontweight='bold', color=INK); fig.text(.05, .885, sub, fontsize=9.5, color=MUT)
    fig.text(.05, .03, 'ttechou.com · DA Flow / Delta Navigator · analiza rynku, nie rekomendacja', fontsize=8.5, color=MUT)
    fig.savefig(path, facecolor=BG); plt.close(fig)

os.makedirs(f'{ROOT}/out', exist_ok=True)
draw(P, 'plan', f'{ROOT}/out/plan_{INST}_{S}.png')
if ONLY_PLAN:
    pl_last = [b for b in D[P]['boxes'] if b][-1][0]
    print(f'TYLKO PLAN na {S} z sesji {P} (dane do {pl_last}) · linia {poc} · w górę {[(round(x), l) for x, l in UPL]} · w dół {[(round(x), l) for x, l in DNL]}'); sys.exit(0)
draw(S, 'wynik', f'{ROOT}/out/wynik_{INST}_{S}.png')
fn = f'{ROOT}/out/plan_wynik.csv'; old = [r for r in csv.DictReader(open(fn))] if os.path.exists(fn) else []
old = [r for r in old if not (r['inst'] == INST and r['sesja'] == S)]
for (x, lab, s, ht), c in zip(res, ctl):
    old.append(dict(inst=INST, sesja=S, kier='góra' if s > 0 else 'dół', poziom=round(x, 2), nazwa=lab, odl_A=round(abs(x - poc) / A, 3), trafiony=int(ht is not None), godz=ht or '', kontrola=int(c), pelna=int(full)))
with open(fn, 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(old[0])); w.writeheader(); w.writerows(old)
print(f'linia {poc} · A {A:.1f} · w górę {[(round(x), l) for x, l in UPL]} · w dół {[(round(x), l) for x, l in DNL]}')
print('trafienia:', [(round(x), lab, ht) for x, lab, s, ht in res], '| kontrola:', ctl, '| pełna sesja:', full)
