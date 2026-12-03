# -*- coding: utf-8 -*-
"""DA Flow – przepływ 0DTE NA ŻYWO: dopisuje dzisiejsze intra/dni do KOPII flow0dte.json z częściowego day_<D>.json (zrzuty co 15 min do teraz).
Schemat i matematyka identyczne jak sekcja 2) gen_opt_windows.py (BS z IV). Idempotentny (nadpisuje tylko wpisy dnia D), bezpieczny przy danych częściowych
(pominięte/puste zrzuty, brak IV, brak ceny). NIE rusza data/flow0dte.json w witrynie, chyba że --out wskaże ten plik (tego nie robimy bez akceptacji).
Użycie: gen_intra_live.py --raw <day_D.json> [--src data/flow0dte.json] [--out kopia.json] [--upto HH:MM_PL] [--check]
  --upto  obcina zrzuty (czas PL) – symulacja środka sesji;  --check  zamiast zapisu porównuje wynik z intra/dni zapisanym w --src (test zgodności)"""
import os, sys, json, math, argparse, datetime as dt
from zoneinfo import ZoneInfo
ap = argparse.ArgumentParser(); ap.add_argument('--raw', required=True); ap.add_argument('--src', default='/workspace/raporty/da_flow_site/data/flow0dte.json')
ap.add_argument('--out'); ap.add_argument('--live', action='store_true', help='zapis do zywego data/flow0dte.json (atomowo)'); ap.add_argument('--nofilter', action='store_true'); ap.add_argument('--upto'); ap.add_argument('--check', action='store_true'); A = ap.parse_args()
NY, WA = ZoneInfo('America/New_York'), ZoneInfo('Europe/Warsaw')
r1 = lambda v: None if v is None else round(v, 3)
Nn = lambda x: 0.5 * math.erfc(-x / math.sqrt(2)); npdf = lambda x: math.exp(-x * x / 2) / math.sqrt(2 * math.pi)
def greeks(S, K, iv, T, call):
    if not iv or iv <= 0 or T <= 0: return (1.0 if (S > K) == call else 0.0) * (1 if call else -1), 0.0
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
    arg = lambda i, sgn: next(t[0] for t in e if sgn * t[i] == max(sgn * u[i] for u in e))
    return dict(gc=gc / 1e9, gp=gp / 1e9, flip=flip, cw=arg(1, 1), pw=arg(2, -1), dc=dc, dp=dp, dcw=arg(3, 1), dpw=arg(4, -1), vc=vc, vp=vp, oc=oc, op=op,
                flow=100 * (cd - pd) / ((cd + pd) or 1), kmin=L[0]['strike'], kmax=L[-1]['strike'])
MIN_IV = 0.5; EDGE_STRIKES = 2   # filtr jakosci: IV na >=50% strike'ow (osobno call i put) i cena >=2 strike'i (10 pkt) od krawedzi okna
def bad(s):
    k = s['strikes']; n = len(k); ks = [x['strike'] for x in k]; p = float(s['price']); st = (sorted(ks)[1] - sorted(ks)[0]) if n > 1 else 5
    ci = sum(1 for x in k if x.get('call_iv')); pi = sum(1 for x in k if x.get('put_iv'))
    if ci < MIN_IV * n or pi < MIN_IV * n: return 'IV %d/%d C, %d/%d P' % (ci, n, pi, n)
    if p < min(ks) + EDGE_STRIKES * st or p > max(ks) - EDGE_STRIKES * st: return 'cena przy krawedzi okna'
    return None
def build(J, upto=None, filt=True):
    D = J['date']; rep = []
    S_ = []; sk = {}
    for s in J.get('snapshots', []):
        if not s.get('dateTime') or s.get('time_us') == '15:59': continue
        if s.get('price') is None or not s.get('strikes'): rep.append(s.get('time_us', '?') + ' pusty'); continue
        if not any(x.get('call_iv') or x.get('put_iv') for x in s['strikes']): rep.append(s['time_us'] + ' bez IV'); continue
        t = dt.datetime.fromisoformat(s['dateTime'].replace('Z', '+00:00'))
        if upto and t.astimezone(WA).strftime('%H:%M') > upto: continue
        b = bad(s) if filt else None
        if b: sk[t] = b; rep.append('%s PL pominiety: %s' % (t.astimezone(WA).strftime('%H:%M'), b))
        S_.append((t, s))
    good = [z for z in S_ if z[0] not in sk]
    if not good: return None, None, rep
    closeNY = dt.datetime.fromisoformat(D + 'T16:00:00').replace(tzinfo=NY)
    rows = []; byt = {}
    for t, s in good:
        T = max(1, (closeNY - t).total_seconds() / 60) / 525600
        a = snap(float(s['price']), s['strikes'], T); hh = int(t.strftime('%H%M'))
        rows.append([hh, r1(a['gc']), r1(a['gp']), a['cw'], a['pw'], a['flip'], round(a['vp'] / a['vc'], 3) if a['vc'] else None, round(a['op'] / a['oc'], 3) if a['oc'] else None,
                     r1(a['dc']), r1(a['dp']), a['dcw'], a['dpw'], a['kmin'], a['kmax']]); byt[t] = round(a['flow'], 2)
    t0 = good[0][0]; last = S_[-1][0]; n = int((last - t0).total_seconds() // 900) + 1; v = []; carried = []   # siatka 15 min od 1. dobrego zrzutu; luki/odrzucone -> ostatnia wartosc (carried)
    for k in range(n):
        tk = t0 + dt.timedelta(minutes=15 * k)
        if tk in byt: v.append(byt[tk])
        else: v.append(v[-1] if v else 0.0); carried.append(k)
    tp = t0.astimezone(WA)
    if carried: rep.append('przeniesione (carried) indeksy: %s' % carried)
    d = dict(t0=tp.hour * 60 + tp.minute, step=15, od1545=True, v=v, live=True, ost=last.astimezone(WA).strftime('%H:%M'))
    if carried: d['carried'] = carried
    return rows, d, rep
J = json.load(open(A.raw)); rows, dni, rep = build(J, A.upto, not A.nofilter); D = J['date']
if rows is None: print('gen_intra_live: brak użytecznych zrzutów dla', D, rep); sys.exit(3)
src = json.load(open(A.src))
if A.check:
    dn = dict(dni); dn.pop('live'); dn.pop('ost'); dn.pop('carried', None)
    ok1 = src['intra'].get(D) == rows; ok2 = src['dni'].get(D) == dn
    print('check', D, 'intra zgodne:', ok1, 'dni zgodne:', ok2, '| zrzutów', len(rows), rep); sys.exit(0 if ok1 and ok2 else 1)
src['intra'][D] = rows; src['dni'][D] = dni
src.setdefault('meta', {})['live'] = dict(dzien=D, ostatni_zrzut_PL=dni['ost'], gen=dt.datetime.now().isoformat(timespec='minutes'), uwagi=rep,
    nota='Odczyt w trakcie sesji z Option Edge (opóźnienie ~15 min); wolumen bez znaku kupno/sprzedaż – przepływ = ważony |delta| wolumenu call − put (jak wieczorem). BS z IV – przybliżenie.')
LIVE = os.path.abspath('/workspace/raporty/da_flow_site/data/flow0dte.json')
out = LIVE if A.live else (A.out or '/workspace/raporty/flow_live_preview/flow0dte.live.json')
if os.path.abspath(out) == LIVE and not A.live: print('odmowa: zapis do zywego data/flow0dte.json tylko z --live'); sys.exit(4)
if A.live: src = json.load(open(LIVE)); src['intra'][D] = rows; src['dni'][D] = dni; src.setdefault('meta', {})['live'] = dict(dzien=D, ostatni_zrzut_PL=dni['ost'], gen=dt.datetime.now().isoformat(timespec='minutes'), uwagi=rep, nota='Odczyt w trakcie sesji z Option Edge (opoznienie ~15 min); wolumen bez znaku kupno/sprzedaz; BS z IV - przyblizenie; zrzuty z IV <50% strike\'ow lub ceną przy krawedzi okna pominiete (carried).')
tmp = out + '.tmp'; json.dump(src, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); os.replace(tmp, out)
print('gen_intra_live: %s zrzutow %d, ostatni %s PL -> %s %s' % (D, len(rows), dni['ost'], out, rep))
