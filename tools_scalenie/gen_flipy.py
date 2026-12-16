#!/usr/bin/env python3
"""DA Flow – karta „Flipy opcji” (PODGLĄD). Generuje JEDEN plik data/flipy_opcji.json z:
  * zrzutów Option Edge 0DTE (theta_hist/api_raw_live/day_<D>*.json, co 15 min, opóźnienie OE ~15 min):
      - flip wolumenu z OE  : profil call_vol − put_vol per strike, przejście − (niżej) → + (wyżej), próg szumu 2% max, interpolacja, najbliższe cenie SPX,
      - punkt 0 gammy netto : Γ·OI call − Γ·OI put (Black-Scholes z IV zrzutu, T kalendarzowe do 16:00 ET – jak em_live.py), ta sama reguła przejścia,
      - flip GEX (DA Flow)  : GEX z OI (Γ·OI·S², put ze znakiem −), suma narastająca od najniższego strike'a, pierwszy strike ze zmianą znaku (= em_live.analyse),
  * footprintu ttechou (/opcje-priv/api/options/footprint/<D>, co 1 min): flip wolumenu co minutę z accumulatedCall/PutVolume;
      strike poza 24-oknem = ostatnia znana wartość (bez zaglądania w przyszłość), reguła przejścia jak wyżej,
  * vol×delta (dodane 15.12.2026): flip z wolumenu footprintu ważonego |deltą| opcji (wolumen call·|Δcall| − wolumen put·|Δput|; delta Blacka-Scholesa z IV zrzutów OE – ffill do ostatniego zrzutu, strike spoza okna = IV najbliższego strike'a; cena SPX z footprintu danej minuty; T do 16:00 ET) – ta sama formuła co badania/backtest_flip_opcji/delta_series.py wariant „a” (przejście − → +, szum 2%, najbliższe cenie),
  * uderzenia wolumenu (dodane 15.12.2026): przyrosty wolumenu strike'ów w oknach 5 min, osobno call/put, liczone przyczynowo (mediana strike'a ×3 i górne 2% przyrostów – tylko z danych do danej chwili), patrz vol_spikes(),
  * narastająca delta wolumenu co minutę (dodane 15.12.2026): Σ po strike'ach dV_call·|Δc| − dV_put·|Δp| (i sam wolumen, koszyki ATM/OTM/ITM), patrz cum_vxd(),
  * minutowych świec US500 (site/live/US500_live.json, zapasowo flex_live/store/US500_<D>.json).
Oś: US500 = strike SPX + baza (mediana: zamknięcie M1 US500 kończącej się o czasie zrzutu − SPX zrzutu).
Tylko odczyt źródeł + zapis pliku --out. Footprint: format surowy z API ({data, strikeSummary}) albo kompaktowy z fetch_footprint_flipy.js ({fmt:'fp1', K, m:[[t,price,[c...],[p...]]]}).
Użycie: gen_flipy.py --date 2026-12-14 --site <katalog strony> [--footprint plik] [--raw-dir dir] [--out plik]
"""
import re, argparse, glob, json, math, os, statistics, sys, datetime as dt
from zoneinfo import ZoneInfo
UTC = dt.timezone.utc; WA = ZoneInfo('Europe/Warsaw'); NY = ZoneInfo('America/New_York')
Nn = lambda x: 0.5 * math.erfc(-x / math.sqrt(2)); npdf = lambda x: math.exp(-x * x / 2) / math.sqrt(2 * math.pi)

def greeks(S, K, iv, T, call):   # identycznie jak tools_scalenie/em_live.py
    if not iv or iv <= 0 or T <= 0: return (1.0 if (S > K) == call else 0.0) * (1 if call else -1), 0.0
    d1 = (math.log(S / K) + 0.5 * iv * iv * T) / (iv * math.sqrt(T)); g = npdf(d1) / (S * iv * math.sqrt(T))
    return (Nn(d1) if call else Nn(d1) - 1), g

def load_raw(D, raw_dir):        # jak em_live.load_raw: pliki kumulatywne, przy powtórce wygrywa nowszy fetched_at
    best = {}
    for f in sorted(glob.glob(os.path.join(raw_dir, 'day_%s*.json' % D))):
        try: J = json.load(open(f))
        except Exception: continue
        if J.get('date') != D: continue
        fa = J.get('fetched_at') or ''
        for s in J.get('snapshots') or []:
            if not s.get('dateTime') or s.get('time_us') == '15:59': continue
            if s.get('price') is None or not s.get('strikes'): continue
            k = s['dateTime']
            if k not in best or fa >= best[k][0]: best[k] = (fa, s)
    return [best[k][1] for k in sorted(best)]

def cross_up(K, vals, thr_pct=0.02):
    """przejścia − (niżej) → + (wyżej) po strike'ach, próg szumu thr_pct·max|v|, interpolacja liniowa"""
    if not vals: return []
    m = max(abs(v) for v in vals)
    if m == 0: return []
    idx = [i for i in range(len(vals)) if abs(vals[i]) > thr_pct * m]
    return [K[a] + (K[b] - K[a]) * (-vals[a]) / (vals[b] - vals[a]) for a, b in zip(idx, idx[1:]) if vals[a] < 0 < vals[b]]

def daflow_flip(K, g):
    cum = 0.0; prev = None
    for k, v in zip(K, g):
        cum += v
        if prev is not None and (cum > 0) - (cum < 0) != (prev > 0) - (prev < 0): return k
        prev = cum
    return None

near = lambda lst, S: min(lst, key=lambda x: abs(x - S)) if lst else None
r1 = lambda v: None if v is None else round(v, 1)
def mpl(t): t = t.astimezone(WA); return t.hour * 60 + t.minute   # minuta doby PL

def load_bars(D, site):
    for p in (os.path.join(site, 'live', 'US500_live.json'), '/workspace/raporty/flex_live/store/US500_%s.json' % D):
        try: j = json.load(open(p))
        except Exception: continue
        b = j.get('bars'); b = list(b.values()) if isinstance(b, dict) else (b or [])
        b = [x for x in b if x.get('t', '').startswith(D)]
        if b: return sorted(b, key=lambda x: x['t']), p
    return [], None

def load_fp(path):
    """→ (strikes, [(t_utc, spx, {K:(call,put)} tylko widoczne)])"""
    J = json.load(open(path))
    if isinstance(J, dict) and J.get('fmt') == 'fp1':
        K = J['K']; out = []
        for t, px, c, p in J['m']:
            out.append((dt.datetime.fromisoformat(t.replace('Z', '+00:00')), px, {k: (cc, pp) for k, cc, pp in zip(K, c, p) if cc or pp}))
        return K, out, J.get('fetched')
    if isinstance(J, dict) and 'body' in J and isinstance(J['body'], dict): J = J['body']   # zapis z odbiornika fetch_footprint_live.js
    Dd = J['data']; K = sorted({float(s) for k in Dd for s in Dd[k]['strikeSnapshots']}); out = []
    for k in sorted(Dd):
        ss = Dd[k]['strikeSnapshots']; vis = {}
        for s, x in ss.items():
            if (x.get('accumulatedVolume') or 0) > 0: vis[float(s)] = (x['accumulatedCallVolume'], x['accumulatedPutVolume'])
        out.append((dt.datetime.fromisoformat(k.replace('Z', '+00:00')), Dd[k].get('price'), vis))
    return K, out, None

def vxd_series(fp_mins, snaps, close_ny, U, both=False, grid=None):
    """flip vol×delta co minutę (jak delta_series.series, wariant a: przejście − → +). fp_mins: [(t_utc, spx, {K:(call,put)} widoczne)]; zwraca [[m_PL, flip_US500|None]]. both=True: przecięcia w obu kierunkach (wariant a2). grid (lista): dopisuje (m_PL, {strike: V}) co 5 min i dla ostatniej minuty – macierz V(K,t) do mapy vol×delta"""
    ivs = []
    for s in snaps:
        m = {float(x['strike']): (x.get('call_iv') or None, x.get('put_iv') or None) for x in s['strikes']}
        if any(a or b for a, b in m.values()): ivs.append((dt.datetime.fromisoformat(s['dateTime'].replace('Z', '+00:00')), m))
    ivs.sort(key=lambda z: z[0]); out = []; lc = {}; lp = {}
    for n_, (t, spx, vis) in enumerate(fp_mins):
        for k, (c, p) in vis.items(): lc[k] = c; lp[k] = p
        if spx is None or not lc or not ivs: out.append([mpl(t), None]); continue
        i = max([j for j, (ts, _) in enumerate(ivs) if ts <= t] or [0]); ivm = ivs[i][1]; ivk = sorted(ivm)
        T = max(1.0, (close_ny - t).total_seconds() / 60) / 525600; spx = float(spx); Ks = sorted(lc); V = []
        for x in Ks:
            j = min(range(len(ivk)), key=lambda q: abs(ivk[q] - x)); civ, piv = ivm[ivk[j]]; civ = civ or piv; piv = piv or civ
            dc, _ = greeks(spx, x, civ, T, True); dp, _ = greeks(spx, x, piv, T, False)
            V.append(lc[x] * abs(dc) - lp[x] * abs(dp))
        if grid is not None and (mpl(t) % 5 == 0 or n_ == len(fp_mins) - 1): grid.append((mpl(t), dict(zip(Ks, V))))
        z = cross_up(Ks, V) + (cross_up(Ks, [-v for v in V]) if both else [])
        out.append([mpl(t), U(near(z, spx))])
    return out

def _quant(v, p):
    v = sorted(v); i = p * (len(v) - 1); lo = int(i); hi = min(lo + 1, len(v) - 1)
    return v[lo] + (v[hi] - v[lo]) * (i - lo)

def vol_spikes(fp_mins, snaps, close_ny, U, mult=3.0, top=0.02, min_nz=5, min_pool=200):
    """uderzenia wolumenu opcji (dodane 15.12.2026) – liczone PRZYCZYNOWO, okno po oknie (okna 5 min jak kolumny mapy vxd_map, (m0, m1]).
    dV = przyrost wolumenu narastającego strike'a w oknie, osobno call i put (suma minutowych przyrostów z footprintu; ujemne → 0; minuta, w której strike
    wraca do okna 24 strike'ów po przerwie, jest pomijana – niesie wolumen z całego okresu niewidoczności; strike widoczny po raz pierwszy – też nie liczy się jako przyrost).
    wd = dV·|Δ BS| (delta z IV zrzutu OE, jak w vxd_series, delta z minuty przyrostu).
    Uderzenie: dV >= mult × mediana niezerowych dV tego strike'a i strony (C/P) ORAZ dV >= górne top (2%) wszystkich dotychczasowych przyrostów (strike widziany × okno × strona, z zerami)
    – wszystko tylko z danych do końca danego okna (okna 1..w), nic z przyszłości; min_nz = minimum niezerowych okien strike'a+strony, min_pool = minimum próbki do progu top.
    Wersja ważona deltą (flaga wf): te same reguły dla wd. Zwraca {'p': parametry, 's': [[min_PL (minuta o największym przyroście), m0, m1, strike_US500, +1 call/−1 put, dV, wd, wf]], 'thr': [próg dV, próg wd]} albo None."""
    rows = [(t, spx, vis, mpl(t)) for t, spx, vis in fp_mins]
    n = len(rows)
    if n < 2: return None
    ivs = []
    for s in snaps:
        m = {float(x['strike']): (x.get('call_iv') or None, x.get('put_iv') or None) for x in s['strikes']}
        if any(a or b for a, b in m.values()): ivs.append((dt.datetime.fromisoformat(s['dateTime'].replace('Z', '+00:00')), m))
    ivs.sort(key=lambda z: z[0])
    bnd = [i for i in range(n) if rows[i][3] % 5 == 0]
    if not bnd or bnd[-1] != n - 1: bnd.append(n - 1)
    bnd = [i for i in bnd if i >= 0]
    if len(bnd) < 2: return None
    dcache = {}
    def delta(i, k):
        key = (i, k)
        if key in dcache: return dcache[key]
        t, spx, _, _ = rows[i]; out = (0.0, 0.0)
        if spx is not None and ivs:
            ii = max([j for j, (ts, _) in enumerate(ivs) if ts <= t] or [0]); ivm = ivs[ii][1]; ivk = sorted(ivm)
            T = max(1.0, (close_ny - t).total_seconds() / 60) / 525600
            j = min(range(len(ivk)), key=lambda q: abs(ivk[q] - k)); civ, piv = ivm[ivk[j]]; civ = civ or piv; piv = piv or civ
            dc, _ = greeks(float(spx), k, civ, T, True); dp, _ = greeks(float(spx), k, piv, T, False); out = (abs(dc), abs(dp))
        dcache[key] = out; return out
    seen = set()
    for i in range(0, bnd[0] + 1): seen |= set(rows[i][2])
    pool = [], []; nz = {}; res = []; thr_last = [None, None]
    for a, b in zip(bnd, bnd[1:]):
        acc = {}
        for i in range(a + 1, b + 1):
            p, c = rows[i - 1][2], rows[i][2]
            for k, cv in c.items():
                if k in p:
                    for sd in (0, 1):
                        d = cv[sd] - p[k][sd]
                        if d > 0:
                            e = acc.setdefault((k, sd), [0.0, 0.0, 0, 0.0])
                            e[0] += d; e[1] += d * delta(i, k)[sd]
                            if d > e[3]: e[2] = rows[i][3]; e[3] = d
            seen |= set(c)
        cand = []
        for k in seen:
            for sd in (0, 1):
                e = acc.get((k, sd)); dv = e[0] if e else 0.0; wd = e[1] if e else 0.0
                pool[0].append(dv); pool[1].append(wd)
                if dv > 0:
                    z = nz.setdefault((k, sd), ([], [])); z[0].append(dv); z[1].append(wd)
                    cand.append((k, sd, dv, wd, e[2]))
        thr = [(_quant(pool[q], 1 - top) if len(pool[q]) >= min_pool else None) for q in (0, 1)]; thr_last = thr
        m0, m1 = rows[a][3], rows[b][3]
        for k, sd, dv, wd, mb in cand:
            z = nz[(k, sd)]
            if len(z[0]) < min_nz or thr[0] is None: continue
            if dv >= mult * statistics.median(z[0]) and dv >= thr[0]:
                wf = int(thr[1] is not None and wd >= mult * statistics.median(z[1]) and wd >= thr[1])
                res.append([mb, m0, m1, U(k), 1 if sd == 0 else -1, int(round(dv)), int(round(wd)), wf])
    res.sort(key=lambda r_: (r_[2], -r_[5]))
    return {'p': {'mult': mult, 'top': top, 'min_nz': min_nz, 'min_pool': min_pool, 'step': 5},
            's': res, 'thr': [None if x is None else int(round(x)) for x in thr_last]}

def cum_vxd(fp_mins, snaps, close_ny, atm=(0.4, 0.6)):
    """narastająca delta wolumenu co minutę (dodane 15.12.2026): w minucie i suma po strike'ach z dV_call·|Δc| − dV_put·|Δp| (wariant 'w') oraz dV_call − dV_put ('v'),
    narastająco od pierwszej minuty footprintu; dodatkowo koszyki wg |Δ| danej strony: ATM (atm[0]..atm[1]), OTM (< atm[0]), ITM (> atm[1]) – klucze w_atm, w_otm, w_itm, v_atm, v_otm, v_itm.
    dV = przyrost narastającego wolumenu strike'a względem poprzedniej minuty, tylko gdy strike jest widoczny w obu minutach (ujemny → 0); minuta powrotu strike'a do okna 24 strike'ów po przerwie
    i pierwsze pojawienie się strike'a są pomijane (zliczane w 'skip'). Delta BS z IV ostatniego zrzutu OE ≤ minuty (jak vxd_series). Zwraca {'m': [minuty PL], 's': {klucz: [narastająco, int]}, 'skip': {...}, 'p': {...}} albo None."""
    rows = [(t, spx, vis, mpl(t)) for t, spx, vis in fp_mins]
    n = len(rows)
    if n < 2: return None
    ivs = []
    for s in snaps:
        m = {float(x['strike']): (x.get('call_iv') or None, x.get('put_iv') or None) for x in s['strikes']}
        if any(a or b for a, b in m.values()): ivs.append((dt.datetime.fromisoformat(s['dateTime'].replace('Z', '+00:00')), m))
    if not ivs: return None
    ivs.sort(key=lambda z: z[0])
    keys = ('w', 'v', 'w_atm', 'w_otm', 'w_itm', 'v_atm', 'v_otm', 'v_itm')
    cum = {k: [0.0] * n for k in keys}; run = dict.fromkeys(keys, 0.0)
    skip = dict(n=0, vol=0.0, first_n=0, first_vol=0.0)
    last = dict(rows[0][2]); seen = set(rows[0][2])
    for i in range(1, n):
        t, spx, c, _ = rows[i]; p = rows[i - 1][2]
        ivm = ivk = None; T = None
        for k, cv in c.items():
            if k in p:
                dvc = max(0.0, cv[0] - p[k][0]); dvp = max(0.0, cv[1] - p[k][1])
                if dvc == 0 and dvp == 0: continue
                if ivm is None:
                    ii = max([j for j, (ts, _) in enumerate(ivs) if ts <= t] or [0]); ivm = ivs[ii][1]; ivk = sorted(ivm)
                    T = max(1.0, (close_ny - t).total_seconds() / 60) / 525600
                j = min(range(len(ivk)), key=lambda q: abs(ivk[q] - k)); civ, piv = ivm[ivk[j]]; civ = civ or piv; piv = piv or civ
                dc, _ = greeks(float(spx), k, civ, T, True) if spx is not None else (0.0, 0.0); dp, _ = greeks(float(spx), k, piv, T, False) if spx is not None else (0.0, 0.0)
                for dv, dl, sg in ((dvc, abs(dc), 1), (dvp, abs(dp), -1)):
                    if dv == 0: continue
                    b = 'atm' if atm[0] <= dl <= atm[1] else ('otm' if dl < atm[0] else 'itm')
                    run['w'] += sg * dv * dl; run['v'] += sg * dv; run['w_' + b] += sg * dv * dl; run['v_' + b] += sg * dv
            elif k in seen:
                skip['n'] += 1; skip['vol'] += sum(max(0.0, cv[s] - last[k][s]) for s in (0, 1))
            else:
                skip['first_n'] += 1; skip['first_vol'] += cv[0] + cv[1]
        seen |= set(c); last.update(c)
        for k in keys: cum[k][i] = run[k]
    return {'m': [r_[3] for r_ in rows], 's': {k: [int(round(v)) for v in cum[k]] for k in keys},
            'skip': {'n': skip['n'], 'vol': int(round(skip['vol'])), 'first_n': skip['first_n'], 'first_vol': int(round(skip['first_vol']))},
            'p': {'atm': list(atm)}}

def min_delta(fp_mins, snaps, close_ny):
    """delta co minutę dla okna flip (podgląd 16.12.2026): w każdej minucie suma po strike'ach
    v  = dV_call − dV_put                         (delta tylko z wolumenu; = pole 'delta' minuty w surowym API footprintu ttechou, sprawdzone na 14.12: 338/338 minut),
    vc = dV_call, vp = dV_put,
    w  = dV_call·|Δc| − dV_put·|Δp|              (vol × delta; Δ = Black-Scholes z IV ostatniego zrzutu OE ≤ minuty, jak cum_vxd / vxd_series),
    oraz narastająco cv, cw.
    dV = przyrost narastającego wolumenu strike'a względem poprzedniej minuty, tylko gdy strike jest widoczny w obu minutach (ujemny → 0) – ta sama reguła co cum_vxd.
    Pierwsza minuta footprintu (otwarcie 15:30 PL): wolumen narastający od otwarcia = wolumen tej minuty, więc liczony w całości.
    Strike wracający do okna 24 strike'ów po przerwie i strike widziany pierwszy raz po pierwszej minucie są pomijane (niosą wolumen z okresu niewidoczności), liczone w 'skip'.
    Bez zrzutów OE (brak IV) w/cw = null, v liczone normalnie. Zwraca {'m','vc','vp','v','w','cv','cw','skip','p'} albo None."""
    rows = [(t, spx, vis, mpl(t)) for t, spx, vis in fp_mins]
    n = len(rows)
    if n < 1: return None
    ivs = []
    for s in snaps:
        m = {float(x['strike']): (x.get('call_iv') or None, x.get('put_iv') or None) for x in s['strikes']}
        if any(a or b for a, b in m.values()): ivs.append((dt.datetime.fromisoformat(s['dateTime'].replace('Z', '+00:00')), m))
    ivs.sort(key=lambda z: z[0]); has_iv = bool(ivs)
    VC = [0.0] * n; VP = [0.0] * n; W = [0.0] * n
    skip = dict(n=0, vol=0.0, first_n=0, first_vol=0.0)
    def dl(t, spx, k):
        if not has_iv or spx is None: return (0.0, 0.0)
        ii = max([j for j, (ts, _) in enumerate(ivs) if ts <= t] or [0]); ivm = ivs[ii][1]; ivk = sorted(ivm)
        T = max(1.0, (close_ny - t).total_seconds() / 60) / 525600
        j = min(range(len(ivk)), key=lambda q: abs(ivk[q] - k)); civ, piv = ivm[ivk[j]]; civ = civ or piv; piv = piv or civ
        dc, _ = greeks(float(spx), k, civ, T, True); dp, _ = greeks(float(spx), k, piv, T, False)
        return abs(dc), abs(dp)
    t0, s0, c0, _ = rows[0]
    for k, cv in c0.items():
        dc, dp = dl(t0, s0, k)
        VC[0] += cv[0]; VP[0] += cv[1]; W[0] += cv[0] * dc - cv[1] * dp
    seen = set(c0); last = dict(c0)
    for i in range(1, n):
        t, spx, c, _ = rows[i]; p = rows[i - 1][2]
        for k, cv in c.items():
            if k in p:
                dvc = max(0.0, cv[0] - p[k][0]); dvp = max(0.0, cv[1] - p[k][1])
                if dvc == 0 and dvp == 0: continue
                dc, dp = dl(t, spx, k)
                VC[i] += dvc; VP[i] += dvp; W[i] += dvc * dc - dvp * dp
            elif k in seen:
                skip['n'] += 1; skip['vol'] += sum(max(0.0, cv[s] - last[k][s]) for s in (0, 1))
            else:
                skip['first_n'] += 1; skip['first_vol'] += cv[0] + cv[1]
        seen |= set(c); last.update(c)
    V = [VC[i] - VP[i] for i in range(n)]
    ri = lambda a: [int(round(x)) for x in a]
    def cum(a):
        o = []; r_ = 0.0
        for x in a: r_ += x; o.append(int(round(r_)))
        return o
    return {'m': [r_[3] for r_ in rows], 'vc': ri(VC), 'vp': ri(VP), 'v': ri(V), 'w': ri(W) if has_iv else None,
            'cv': cum(V), 'cw': cum(W) if has_iv else None,
            'skip': {'n': skip['n'], 'vol': int(round(skip['vol'])), 'first_n': skip['first_n'], 'first_vol': int(round(skip['first_vol']))},
            'p': {'delta': 'BS z IV OE' if has_iv else None, 'first_minute': 'wolumen od otwarcia'}}

def crossings(series, price_by_m):
    """series: [(m, flip|None)] (wartość obowiązuje od m do następnego punktu); price_by_m: {m: close}. Przecięcie = zmiana znaku (cena − flip) przy tym samym, znanym flipie."""
    if not series: return []
    ms = sorted(price_by_m); out = []; prev = None; j = 0; cur = None
    for m in ms:
        while j < len(series) and series[j][0] <= m: cur = series[j][1]; j += 1
        if j == 0 or cur is None: prev = None; continue
        d = price_by_m[m] - cur
        if prev is not None and d != 0 and (d > 0) != (prev > 0): out.append([m, round(price_by_m[m], 1), r1(cur), 1 if d > 0 else -1])
        if d != 0: prev = d
    return out


# ---------- 16.12.2026: przedsesyjne kubełki ES (Barchart co 15 min) → blok es_pre w flipy_opcji.json ----------
# Źródło: /workspace/raporty/es_1dte_live/es_premarket_<D>.json (es_1dte_ingest.py). Brak pliku / brak realnych snapshotów = bez zmian.
ES_PRE_DIR = os.environ.get('ES_PRE_DIR', '/workspace/raporty/es_1dte_live')

def _es_prev_trading(d):
    d = d - dt.timedelta(days=1)
    while d.weekday() >= 5:
        d -= dt.timedelta(days=1)
    return d

def _es_price(prevd, D):
    """US500 M1 od 22:00 poprzedniego dnia roboczego do 15:30 dnia D jako [axis_min, close]; axis_min = minuty od 22:00 poprzedniego dnia roboczego. Pickle Capital.com: ts w UTC."""
    import pandas as pd
    df = pd.read_pickle('/workspace/capital_demo/data_capital/incr_US500_MINUTE.pkl')
    ts = pd.to_datetime(df['ts']).dt.tz_localize('UTC').dt.tz_convert(WA)
    out = []
    for i in df.index:
        tt = ts[i]
        if tt.date() == prevd and 22 <= tt.hour < 23:
            ax = tt.hour * 60 + tt.minute - 22 * 60
        elif tt.date() == D and tt.hour < 23 and tt.hour * 60 + tt.minute <= 15 * 60 + 30:
            ax = 120 + tt.hour * 60 + tt.minute
        else:
            continue
        out.append([ax, round(float(df.loc[i, 'C']), 2)])
    out.sort()
    return out

def es_pre_block(D):
    """Zwraca blok es_pre dla dnia D albo None. Nigdy nie używa danych pokazowych (demo)."""
    p = os.path.join(ES_PRE_DIR, 'es_premarket_%s.json' % D)
    if not os.path.exists(p):
        return None
    E = json.load(open(p))
    if E.get('demo') or E.get('session') != D:
        return None
    buckets = []
    for b in E.get('buckets') or []:
        if b.get('mode') == 'demo':
            continue
        prof = [{k: q.get(k) for k in ('strike_us500', 'call_dvxd', 'put_dvxd', 'net_dvxd', 'net_dvol', 'dvol_call', 'dvol_put')} for q in (b.get('profile') or [])]
        buckets.append(dict(window=b.get('window'), hm=b.get('hm'), minute_of_day=b.get('minute_of_day'), axis_min=b.get('axis_min'),
                            mode=b.get('mode'), basis=b.get('basis'), profile=prof))
    if not buckets:
        return None
    Dd = dt.date.fromisoformat(D); prevd = _es_prev_trading(Dd)
    try:
        price = _es_price(prevd, Dd)
    except Exception as e:
        print('gen_flipy: cena US500 przed sesją pominięta: %s' % e, file=sys.stderr); price = []
    return dict(demo=False, basis=E.get('basis_last'), prev_trading_day=prevd.isoformat(), n_snapshots=len(buckets),
                buckets=buckets, price_us500=price,
                axis=dict(evening=[0, 60], cme_break=[60, 120], day_offset=120, split_1530=1050, end=1440),
                source=E.get('source'))

def _es_next_trading(d):
    d = d + dt.timedelta(days=1)
    while d.weekday() >= 5:
        d += dt.timedelta(days=1)
    return d

def attach_es_pre(res):
    """Dokleja es_pre dnia D; jeśli go nie ma, a są już snapshoty następnej sesji (wieczór po 22:00), dokleja je z polem session."""
    try:
        D = res.get('day')
        blk = es_pre_block(D)
        if blk:
            blk['session'] = D
            res['es_pre'] = blk
        elif D and re.fullmatch(r'\d{4}-\d{2}-\d{2}', D):
            S = _es_next_trading(dt.date.fromisoformat(D)).isoformat()
            blk = es_pre_block(S)
            if blk:
                blk['session'] = S; blk['carry_prev_day'] = D
                res['es_pre'] = blk
    except Exception as e:
        print('gen_flipy: es_pre pominięte: %s' % e, file=sys.stderr)
    return res

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--date', required=True); ap.add_argument('--site', default='/workspace/raporty/da_flow_site')
    ap.add_argument('--raw-dir', default=os.environ.get('OE_LIVE_RAW', '/workspace/raporty/theta_hist/api_raw_live'))
    ap.add_argument('--footprint', default=None, help='plik footprintu ttechou (surowy lub fp1); domyślnie <raw-dir>/footprint_<D>.json, jeśli jest')
    ap.add_argument('--out', default=None); a = ap.parse_args(); D = a.date
    out_path = a.out or os.path.join(a.site, 'data', 'flipy_opcji.json')
    snaps = load_raw(D, a.raw_dir); bars, bars_src = load_bars(D, a.site)
    fp_path = a.footprint or os.path.join(a.raw_dir, 'footprint_%s.json' % D)
    # 16.12.2026: bez zrzutów OE (przed ~16:00 PL day_*.json ma 0 snaps) karta liczona z samego footprintu, jeśli jest
    fp_only = not snaps and bool(fp_path) and os.path.exists(fp_path)
    if not snaps and not fp_only: print('gen_flipy: brak zrzutów OE i brak footprintu dla %s' % D, file=sys.stderr); sys.exit(3)
    if fp_only: print('gen_flipy: brak zrzutów OE dla %s – liczę tylko z footprintu %s' % (D, os.path.basename(fp_path)), file=sys.stderr)
    Y, M_, Dd = map(int, D.split('-')); close_ny = dt.datetime(Y, M_, Dd, 16, 0, tzinfo=NY)
    open_pl = mpl(dt.datetime(Y, M_, Dd, 9, 30, tzinfo=NY)); close_pl = mpl(close_ny)
    # świece: m = minuta KOŃCA świecy (etykieta = start + 1 min)
    by_end = {}
    for b in bars:
        te = dt.datetime.fromisoformat(b['t'].replace('Z', '+00:00')) + dt.timedelta(minutes=1); by_end[te] = b['c']
    price = {mpl(t): c for t, c in by_end.items() if open_pl <= mpl(t) <= close_pl}
    # baza US500 − SPX
    bl = []
    for s in snaps:
        t = dt.datetime.fromisoformat(s['dateTime'].replace('Z', '+00:00'))
        if t in by_end: bl.append(by_end[t] - float(s['price']))
    basis = round(statistics.median(bl), 2) if bl else 0.0; basis_n = len(bl); basis_src = 'OE' if bl else None
    if fp_only and not bl:   # baza z footprintu: zamknięcie M1 US500 kończącej się o czasie minuty footprintu − SPX footprintu (ta sama reguła co dla OE)
        try:
            _, _fm, _ = load_fp(fp_path)
            fb = [by_end[t] - float(spx) for t, spx, _v in _fm if spx is not None and t in by_end]
            if fb: basis = round(statistics.median(fb), 2); basis_n = len(fb); basis_src = 'footprint'
        except Exception as e: print('gen_flipy: baza z footprintu pominięta: %s' % e, file=sys.stderr)
    U = lambda v: None if v is None else round(v + basis, 1)
    # --- OE: flip wolumenu, punkt 0 gammy, flip GEX + mapy netto
    oe_vol, gam, gex, win, maps = [], [], [], [], {'oe_t': [], 'K': None, 'vol': [], 'gam': [], 'gex': []}
    Kall = sorted({x['strike'] for s in snaps for x in s['strikes']}); maps['K'] = [U(k) for k in Kall]
    for s in snaps:
        t = dt.datetime.fromisoformat(s['dateTime'].replace('Z', '+00:00')); m = mpl(t)
        L = sorted(s['strikes'], key=lambda x: x['strike']); S = float(s['price']); K = [x['strike'] for x in L]
        T = max(1, (close_ny - t).total_seconds() / 60) / 525600
        net = [x['call_vol'] - x['put_vol'] for x in L]; gn = []; gx = []
        for x in L:
            _, gc = greeks(S, x['strike'], x.get('call_iv'), T, True); _, gp = greeks(S, x['strike'], x.get('put_iv'), T, False)
            gn.append(gc * x['call_oi'] - gp * x['put_oi']); gx.append((gc * x['call_oi'] - gp * x['put_oi']) * S * S)
        oe_vol.append([m, U(near(cross_up(K, net), S))]); gam.append([m, U(near(cross_up(K, gn), S))]); gex.append([m, U(daflow_flip(K, gx))])
        gsum = sum(gx); nsum = sum(gn)
        win.append([m, U(K[0]), U(K[-1]), r1(S + basis), (gsum > 0) - (gsum < 0), (nsum > 0) - (nsum < 0)])   # znak sumy GEX i gammy netto w oknie (gdy flip poza oknem: < 0 → flip powyżej okna)
        idx = {k: i for i, k in enumerate(K)}; row = lambda arr, sc, nd: [None if k not in idx else round(arr[idx[k]] * sc, nd) for k in Kall]
        maps['oe_t'].append(m); maps['vol'].append(row(net, 1, 0)); maps['gam'].append(row(gn, 1e3, 3)); maps['gex'].append(row(gx, 1e-6, 1))
    # --- footprint: flip wolumenu co minutę
    fp_vol = []; fp_meta = None; fp_map = None; vxd = []; vxd_map = None; vxd_spikes = None; cumvxd = None; mindelta = None
    if fp_path and os.path.exists(fp_path):
        try:
            FK, mins, fetched = load_fp(fp_path); last = {}
            fmap_t, fmap_z = [], []
            for t, spx, vis in mins:
                for k, v in vis.items(): last[k] = v
                if spx is None or not last: fp_vol.append([mpl(t), None]); continue
                Ks = sorted(last); vals = [last[k][0] - last[k][1] for k in Ks]
                fp_vol.append([mpl(t), U(near(cross_up(Ks, vals), float(spx)))])
                if mpl(t) % 5 == 0: fmap_t.append(mpl(t)); fmap_z.append({k: last[k][0] - last[k][1] for k in Ks})
            vgrid = []
            try: vxd = vxd_series(mins, snaps, close_ny, U, grid=vgrid)
            except Exception as e: print('gen_flipy: vol×delta pominięty: %s' % e, file=sys.stderr)
            try:   # mapa vol×delta: V(K,t) narastająco od otwarcia, co 5 min, strike'i = te same co w liczeniu flipu (z widocznym wolumenem), oś US500, wartości całkowite
                if vgrid:
                    vk = sorted({k for _, z in vgrid for k in z})
                    vxd_map = {'t': [m for m, _ in vgrid], 'K': [U(k) for k in vk], 'z': [[(int(round(z[k])) if k in z else None) for k in vk] for _, z in vgrid], 'step': 5}
            except Exception as e: print('gen_flipy: mapa vol×delta pominięta: %s' % e, file=sys.stderr)
            try: vxd_spikes = vol_spikes(mins, snaps, close_ny, U)   # uderzenia wolumenu (przyczynowo, okna 5 min) – błąd nie psuje reszty
            except Exception as e: print('gen_flipy: uderzenia wolumenu pominięte: %s' % e, file=sys.stderr)
            try: cumvxd = cum_vxd(mins, snaps, close_ny)   # narastająca delta wolumenu co minutę (panel w oknie Delta wolumenu) – błąd nie psuje reszty
            except Exception as e: print('gen_flipy: narastająca delta wolumenu pominięta: %s' % e, file=sys.stderr)
            try: mindelta = min_delta(mins, snaps, close_ny)   # delta co minutę (wolumen i vol×delta) dla okna flip – błąd nie psuje reszty
            except Exception as e: print('gen_flipy: delta minutowa pominięta: %s' % e, file=sys.stderr)
            fk = sorted({k for z in fmap_z for k in z})
            fp_map = {'t': fmap_t, 'K': [U(k) for k in fk], 'z': [[z.get(k) for k in fk] for z in fmap_z]}
            fp_meta = dict(file=os.path.basename(fp_path), n=len(mins), first_pl=mins[0][0].astimezone(WA).strftime('%H:%M') if mins else None,
                           last_pl=mins[-1][0].astimezone(WA).strftime('%H:%M') if mins else None, fetched=fetched)
        except Exception as e:
            print('gen_flipy: footprint pominięty: %s' % e, file=sys.stderr)
    # --- seria flipu wolumenu do przecięć: footprint (co minutę), a przed pierwszą / po ostatniej minucie footprintu – OE
    if fp_vol:
        f0, f1 = fp_vol[0][0], fp_vol[-1][0]
        vol_mix = [p for p in oe_vol if p[0] < f0] + fp_vol + [p for p in oe_vol if p[0] > f1]
    else: vol_mix = oe_vol
    cr = {'vol': crossings(vol_mix, price), 'gam': crossings(gam, price), 'gex': crossings(gex, price), 'vxd': crossings(vxd, price)}
    pm = sorted(price); lastm = pm[-1] if pm else None; P = price.get(lastm) if lastm else None
    def now(series, src):
        v = next(((m, x) for m, x in reversed(series) if x is not None), None)
        cur = series[-1] if series else None
        if not v: return dict(v=None, src=src)
        return dict(v=v[1], m=v[0], src=src, stale=(cur[1] is None), d=r1(P - v[1]) if P is not None else None)
    if snaps:
        snap_last = snaps[-1]; tl = dt.datetime.fromisoformat(snap_last['dateTime'].replace('Z', '+00:00')); oe_last_pl = tl.astimezone(WA).strftime('%H:%M')
    else: oe_last_pl = 'brak'   # strona pokazuje „OE do brak PL”
    res = dict(v=1, gen=dt.datetime.now(WA).isoformat(timespec='seconds'), day=D, axis='US500', basis=basis, basis_n=basis_n,
               sess=[open_pl, close_pl], price=[[m, round(price[m], 1)] for m in pm],
               vol_fp=fp_vol, vxd=vxd, vol_oe=oe_vol, gam=gam, gex=gex, win=win, cross=cr,
               now=dict(m=lastm, price=P, vol=now(vol_mix, 'footprint' if fp_vol and vol_mix and vol_mix[-1] in fp_vol else 'OE'), gam=now(gam, 'OE'), gex=now(gex, 'OE'), vxd=now(vxd, 'footprint×Δ')),
               maps=maps, fp_map=fp_map, vxd_map=vxd_map, vxd_spikes=vxd_spikes, cumvxd=cumvxd, mindelta=mindelta,
               src=dict(oe=dict(n=len(snaps), last_pl=oe_last_pl, dir=a.raw_dir.replace('/workspace/raporty/', '')), fp=fp_meta,
                        bars=dict(file=(bars_src or '').replace('/workspace/raporty/', ''), last_pl=(max(by_end).astimezone(WA).strftime('%H:%M') if by_end else None))))
    attach_es_pre(res)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    tmp = out_path + '.tmp'; json.dump(res, open(tmp, 'w'), separators=(',', ':'), ensure_ascii=False); os.replace(tmp, out_path)
    try:   # archiwum dzienne mapy vol×delta (lokalnie, poza repozytorium strony) – błąd archiwum nigdy nie przerywa głównego zapisu
        if res.get('vxd_map') is not None and re.fullmatch(r'\d{4}-\d{2}-\d{2}', D):
            arch_dir = os.environ.get('VXD_ARCH_DIR', '/workspace/raporty/badania/vxd_map_archiwum')
            os.makedirs(arch_dir, exist_ok=True)
            arch_path = os.path.join(arch_dir, 'vxd_map_%s.json' % D)
            arch = dict(day=D, gen=res.get('gen'), vxd_map=res['vxd_map'])
            for k in ('vxd', 'cross', 'now', 'price', 'sess', 'axis', 'basis', 'win', 'src', 'vxd_spikes', 'cumvxd'):
                if k in res: arch[k] = res[k]
            atmp = arch_path + '.%d.tmp' % os.getpid()
            with open(atmp, 'w') as f: json.dump(arch, f, separators=(',', ':'), ensure_ascii=False)
            os.replace(atmp, arch_path)
    except Exception as e: print('gen_flipy: archiwum vxd_map pominięte: %s' % e, file=sys.stderr)
    print('gen_flipy: %s · OE %d zrzutów (ost. %s) · footprint %s · baza %+.2f · %d B' % (D, len(snaps), oe_last_pl, (fp_meta or {}).get('n', 0), basis, os.path.getsize(out_path)))

if __name__ == '__main__': main()
