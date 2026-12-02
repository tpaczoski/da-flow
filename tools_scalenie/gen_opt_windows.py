# -*- coding: utf-8 -*-
"""Generator danych okien opcyjnych DA Flow (Mio) z NASZYCH archiwów SPX – bez logowania, bez sieci.
Wyjście (domyślnie <site>/data/, --out zmienia katalog):
  flow0dte.json  – em1, dte1, gexh, pcrh, intra, dni (schemat jak w tools/oe_calc.js / app.js)
  oi3d.json      – opcje 3D SPX (OI po seriach, okno strike'ów z łańcucha)
ŹRÓDŁA
  options_archive/SPX_CHAIN/<P>/chain_dte<N>.json   łańcuch Option Edge (ttechou), zrzut 17:00 ET, 24 strike'y wokół ceny  → PRAWDZIWE dane dostawcy
  theta_hist/api_raw/day_<D>.json                    zrzuty 0DTE co 15 min (oi, vol, iv, theta; BEZ gamma/delta/gex)   → gamma/delta/GEX z modelu Blacka-Scholesa z IV (PRZYBLIŻENIE)
Użycie: python3 gen_opt_windows.py [--out DIR] [--from 2026-11-03]"""
import os, sys, json, math, glob, argparse, datetime as dt
from zoneinfo import ZoneInfo
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(SITE, 'tools'))
from oe_agg import agg
ap = argparse.ArgumentParser(); ap.add_argument('--out', default=os.path.join(SITE, 'data')); ap.add_argument('--from', dest='frm', default='2026-10-22')
ap.add_argument('--raporty', default='/workspace/raporty'); A = ap.parse_args()
R = A.raporty; CH = f'{R}/options_archive/SPX_CHAIN'; RAW = f'{R}/theta_hist/api_raw'
NY, UTC = ZoneInfo('America/New_York'), dt.timezone.utc
HOL = {'2026-11-26', '2026-12-25'}
def nxt(d):
    x = dt.date.fromisoformat(d)
    while True:
        x += dt.timedelta(days=1)
        if x.weekday() < 5 and x.isoformat() not in HOL: return x.isoformat()
def ld(p):
    try: return json.load(open(p))
    except Exception: return None
r1 = lambda v: None if v is None else round(v, 3)
out = dict(meta=dict(zrodlo='archiwum łańcucha SPX (ttechou/Option Edge) + zrzuty 0DTE co 15 min; generator tools_scalenie/gen_opt_windows.py', gen=dt.datetime.now().isoformat(timespec='minutes')),
           em1={}, dte1={}, gexh={}, pcrh={}, intra={}, dni={})
# ---------- 1) dane z łańcucha (prawdziwe): gexh, pcrh, em1, dte1 ----------
days = sorted(d for d in os.listdir(CH) if len(d) == 10 and d >= A.frm)
for P in days:
    D = nxt(P); n = (dt.date.fromisoformat(D) - dt.date.fromisoformat(P)).days
    j1 = ld(f'{CH}/{P}/chain_dte{n}.json')
    if j1 and j1.get('optionStrikeLevels') and (j1.get('includingDte') or [n]) == [n]:
        a = agg(j1)
        out['gexh'][D] = {k: (r1(a[k]) if isinstance(a[k], float) else a[k]) for k in ('gc', 'gp', 'cw', 'pw', 'flip', 'kmin', 'kmax', 'n', 'dc', 'dp', 'dcw', 'dpw')}
        out['pcrh'].setdefault(D, {})['d1'] = [a['vc'], a['vp'], a['oc'], a['op']]
        if a['em']: out['em1'][D] = dict(em=round(a['em'], 1), od=P)
        out['dte1'][D] = dict(od=P, t='23:00', raw=round(a['flow'], 2))
    j0 = ld(f'{CH}/{D}/chain_dte0.json')
    if j0 and j0.get('optionStrikeLevels'):
        a0 = agg(j0); out['pcrh'].setdefault(D, {})['d0'] = [a0['vc'], a0['vp'], a0['oc'], a0['op']]; out['pcrh'][D]['d0n'] = 'zamknięcie 17:00 ET'
for D in list(out['pcrh']):
    if 'd0' not in out['pcrh'][D] and 'd1' not in out['pcrh'][D]: del out['pcrh'][D]
# ---------- 2) intraday 0DTE z zrzutów 15 min (model BS z IV) ----------
Nn = lambda x: 0.5 * math.erfc(-x / math.sqrt(2)); npdf = lambda x: math.exp(-x * x / 2) / math.sqrt(2 * math.pi)
def greeks(S, K, iv, T, call):
    if not iv or iv <= 0 or T <= 0: return (1.0 if (S > K) == call else 0.0) * (1 if call else -1), 0.0   # jak dostawca: brak IV → delta ±1 dla ITM, gamma 0
    d1 = (math.log(S / K) + 0.5 * iv * iv * T) / (iv * math.sqrt(T)); g = npdf(d1) / (S * iv * math.sqrt(T))
    return (Nn(d1) if call else Nn(d1) - 1), g
def snap(S, rows, T):
    L = sorted(rows, key=lambda x: x['strike']); cum = 0; flip = None; prev = None; e = []
    gc = gp = dc = dp = vc = vp = oc = op = cd = pd = 0.0
    for x in L:
        K = x['strike']; dcl, gcl = greeks(S, K, x.get('call_iv'), T, True); dpt, gpt = greeks(S, K, x.get('put_iv'), T, False)
        cg = gcl * x['call_oi'] * S * S; pg = -gpt * x['put_oi'] * S * S; cgd = gcl * dcl * x['call_oi']; pgd = gpt * dpt * x['put_oi']
        e.append((K, cg, pg, cgd, pgd)); gc += cg; gp += pg; dc += cgd; dp += pgd
        vc += x['call_vol']; vp += x['put_vol']; oc += x['call_oi']; op += x['put_oi']; cd += x['call_vol'] * abs(dcl); pd += x['put_vol'] * abs(dpt)
        cum += cg + pg
        if prev is not None and (cum > 0) - (cum < 0) != (prev > 0) - (prev < 0) and flip is None: flip = K
        prev = cum
    arg = lambda i, sgn: max(e, key=lambda t: sgn * t[i])[0] if False else (lambda b: b)(next(t[0] for t in e if sgn * t[i] == max(sgn * u[i] for u in e)))
    return dict(gc=gc / 1e9, gp=gp / 1e9, flip=flip, cw=arg(1, 1), pw=arg(2, -1), dc=dc, dp=dp, dcw=arg(3, 1), dpw=arg(4, -1), vc=vc, vp=vp, oc=oc, op=op,
                flow=100 * (cd - pd) / ((cd + pd) or 1), kmin=L[0]['strike'], kmax=L[-1]['strike'])
skip = {}
for f in sorted(glob.glob(f'{RAW}/day_*.json')):
    D = os.path.basename(f)[4:14]
    if D < '2026-11-02' or D < A.frm: continue          # od 02.11: otwarcie 15:30 PL (EST+CET); wcześniej okno 15:30–22:00 PL się nie zgadza
    J = ld(f); S_ = [s for s in (J or {}).get('snapshots', []) if s.get('dateTime') and s['time_us'] != '15:59']
    if not S_: skip[D] = 'brak zrzutów z dateTime'; continue
    if any(not x.get('call_iv') and not x.get('put_iv') for s in S_ for x in s['strikes'][:0]): pass
    if not any(x.get('call_iv') for s in S_ for x in s['strikes']): skip[D] = 'zrzuty bez IV (nie da się policzyć gamma/delta)'; continue
    closeNY = dt.datetime.fromisoformat(D + 'T16:00:00').replace(tzinfo=NY)
    if J['snapshots'][-1]['time_us'] == '12:59': closeNY = dt.datetime.fromisoformat(D + 'T13:00:00').replace(tzinfo=NY)   # skrócona sesja 27.11
    rows = []; flow = []
    for s in S_:
        t = dt.datetime.fromisoformat(s['dateTime'].replace('Z', '+00:00')); T = max(1, (closeNY - t).total_seconds() / 60) / 525600
        a = snap(float(s['price']), s['strikes'], T); hh = int(t.strftime('%H%M'))
        rows.append([hh, r1(a['gc']), r1(a['gp']), a['cw'], a['pw'], a['flip'], round(a['vp'] / a['vc'], 3) if a['vc'] else None, round(a['op'] / a['oc'], 3) if a['oc'] else None,
                     r1(a['dc']), r1(a['dp']), a['dcw'], a['dpw'], a['kmin'], a['kmax']]); flow.append(round(a['flow'], 2))
    out['intra'][D] = rows
    tp = dt.datetime.fromisoformat(S_[0]['dateTime'].replace('Z', '+00:00')).astimezone(ZoneInfo('Europe/Warsaw'))
    out['dni'][D] = dict(t0=tp.hour * 60 + tp.minute, step=15, od1545=True, v=flow)
out['meta'].update(
    nota_intra='Przybliżenie: zrzuty 0DTE co 15 min z naszego archiwum nie mają gamma/delta/GEX – liczone modelem Blacka-Scholesa z IV (T do zamknięcia kasowego); poziomy i znaki zgodne z dostawcą, wartości bezwzględne orientacyjne.',
    nota_chain='Źródło: łańcuch Option Edge (ttechou) – zrzut 17:00 ET (23:00 PL) wieczoru D-1 (1 DTE) i zamknięcia sesji D (0 DTE), 24 strike\'y; w oryginale odczyt 21:00Z.',
    dni_bez_intra=skip, uwaga='vixopt (opcje VIX) – brak źródła na boksie; oi3d.json: tylko SPX.')
# ---------- 3) oi3d.json (SPX) ----------
def oi3d():
    P = days[-1]; exps = []; K = None; ch = {}
    for f in glob.glob(f'{CH}/{P}/chain_dte*.json'):
        j = ld(f); n = int(os.path.basename(f)[9:-5]); L = (j or {}).get('optionStrikeLevels') or []
        if (j or {}).get('includingDte') not in (None, [n]) or not L: continue
        ch[n] = {x['strike']: x for x in L}
    ns = sorted(ch)
    if not ns: return None
    ks = set.intersection(*[set(ch[n]) for n in ns]); K = sorted(ks)
    # zbyt wąskie wspólne okno? weź strike'i obecne w ≥ połowie serii, brak = brak danych (pomijamy serie, które ich nie mają)
    if len(K) < 10:
        from collections import Counter
        cnt = Counter(k for n in ns for k in ch[n]); K = sorted(k for k, c in cnt.items() if c >= max(2, len(ns) // 2)); ns = [n for n in ns if all(k in ch[n] for k in K)]
    n1 = next((n for n in ns if n >= 1), None); j1 = ld(f'{CH}/{P}/chain_dte{n1}.json') if n1 else None   # dte0 w zrzucie 17:00 ET już wygasło – parytet z najbliższej serii ≥1 DTE
    a = agg(j1) if j1 else {}; spot = round(a.get('F') or K[len(K) // 2], 1)
    return dict(asof=f'{P} 17:00 ET (23:00 PL)', spot=dict(SPX=spot, VIX=None), nota='SPX: OI z łańcucha Option Edge (24 strike\'y wokół ceny, serie po DTE); VIX: brak danych na boksie. Spot SPX z parytetu put-call (forward ≈ spot).',
        SPX=dict(exp=[(dt.date.fromisoformat(P) + dt.timedelta(days=n)).isoformat() for n in ns], k=K, c=[[ch[n][k]['callOption']['oi'] for k in K] for n in ns], p=[[ch[n][k]['putOption']['oi'] for k in K] for n in ns]))
o3 = oi3d()
os.makedirs(A.out, exist_ok=True)
json.dump(out, open(f'{A.out}/flow0dte.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
if o3: json.dump(o3, open(f'{A.out}/oi3d.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('flow0dte: gexh %d pcrh %d em1 %d dte1 %d intra %d dni %d; oi3d %s; pominięte intra: %s' % (len(out['gexh']), len(out['pcrh']), len(out['em1']), len(out['dte1']), len(out['intra']), len(out['dni']), 'OK %d serii x %d strike' % (len(o3['SPX']['exp']), len(o3['SPX']['k'])) if o3 else 'brak', skip))
