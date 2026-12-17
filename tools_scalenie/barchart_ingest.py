# -*- coding: utf-8 -*-
"""DA Flow – Barchart (SPX) -> format łańcucha DA Flow + plik okna EM `data/bc_opt.json`.

Wejście (archiwum /workspace/raporty/barchart_opcje/<dzień PL>/{csv,screen}/):
  SPX_exp-<EXP>_stacked_<csv|screen>_<HHMM>PL.csv   (Strike,Moneyness,Bid,Mid,Ask,Latest,Change,%Change,Volume,"Open Int","OI Chg",IV,Delta,Type,Time)
  SPX_exp-<EXP>_greeks_<csv|screen>_<HHMM>PL.csv    (opcjonalnie: Strike,Latest,Theor.,IV,Delta,Gamma,Theta,Vega,Rho,Volume,"Open Int","Vol/OI","ITM Prob",Type,"Last Trade")
  ES_<KONTRAKT>_exp-<EXP>_stacked_screen_<HHMM>PL.csv (odczyt z ekranu, opcje na futures ES – zob. es_compare.py)
Stopka (ostatnia linia, jeśli jest) jest ignorowana poza odczytem czasu: 'Downloaded from Barchart.com as of MM-DD-YYYY hh:mmam CST'
albo (odczyt z ekranu) 'Screen read Barchart.com as of MM-DD-YYYY HH:MM CET; data_asof_et=HH:MM'.
Czas danych = czas ze stopki − opóźnienie Barchart (15 min), chyba że jest data_asof_et.

Polecenia:
  barchart_ingest.py build    --day YYYY-MM-DD [--site .] [--arch DIR] [--atr5 N] [--basis N] [--out data/bc_opt.json]
  barchart_ingest.py to-chain --day YYYY-MM-DD --exp YYYY-MM-DD --root options_archive/SPX_CHAIN [--only-if-missing]
  barchart_ingest.py import   --day YYYY-MM-DD [--downloads ~/Downloads] [--max-age-min 30]   (świeże CSV z Barchart -> archiwum z nazwami znormalizowanymi)
  barchart_ingest.py parse    <plik.csv> [<greeks.csv>]
Nie rusza niczego poza wskazanym --out / --root. Brak sekretów. Opis, nie sygnał."""
import os, sys, re, csv, json, math, glob, argparse, datetime as dt
from zoneinfo import ZoneInfo
HERE = os.path.dirname(os.path.abspath(__file__)); SITE0 = os.path.dirname(HERE)
sys.path.insert(0, SITE0)
NY, WA, UTC = ZoneInfo('America/New_York'), ZoneInfo('Europe/Warsaw'), ZoneInfo('UTC')
ARCH = os.environ.get('BARCHART_ARCH', '/workspace/raporty/barchart_opcje')
RAP = os.environ.get('RAPORTY_DATA_ROOT', '/workspace/raporty')
DELAY_MIN = 15
TZ = {'CST': -6, 'CDT': -5, 'EST': -5, 'EDT': -4, 'MST': -7, 'PST': -8, 'CET': 1, 'CEST': 2, 'UTC': 0, 'GMT': 0}
Nn = lambda x: 0.5 * math.erfc(-x / math.sqrt(2)); npdf = lambda x: math.exp(-x * x / 2) / math.sqrt(2 * math.pi)

def num(s):
    """'4,400.60' -> 4400.6; '5.58%' -> 5.58 (procenty jako liczba); 'unch'/'N/A'/'' -> None."""
    if s is None: return None
    s = str(s).strip().replace(',', '').replace('+', '').rstrip('%')
    if s in ('', 'unch', 'N/A', 'NA', '-', '--'): return None
    try:
        v = float(s); return v if math.isfinite(v) else None
    except ValueError: return None

def footer_asof(line):
    """Czas pobrania ze stopki -> datetime UTC (albo None). Obsługuje stopkę CSV Barchart i stopkę odczytu z ekranu."""
    m = re.search(r'as of (\d\d)-(\d\d)-(\d{4}) (\d{1,2}):(\d\d)\s*([ap]m)?\s*([A-Z]{2,4})?', line, re.I)
    if not m: return None
    mo, d, y, h, mi, ap, tz = m.groups(); h = int(h)
    if ap:
        h = h % 12 + (12 if ap.lower() == 'pm' else 0)
    off = TZ.get((tz or 'CET').upper(), 1)
    return dt.datetime(int(y), int(mo), int(d), h, int(mi), tzinfo=dt.timezone(dt.timedelta(hours=off))).astimezone(UTC)

def read_csv(path):
    """-> (rows[dict], footer_lines[str]). Wiersz = krotka z numerycznym Strike; reszta (stopka, puste) trafia do footer_lines."""
    rows, foot, hdr = [], [], None
    with open(path, newline='', encoding='utf-8-sig') as f:
        for r in csv.reader(f):
            if not r or not any(c.strip() for c in r): continue
            if hdr is None:
                if r[0].strip().lower() == 'strike': hdr = [c.strip() for c in r]; continue
                foot.append(','.join(r)); continue
            if len(r) >= 5 and num(r[0]) is not None and len(r) == len(hdr): rows.append(dict(zip(hdr, r)))
            else: foot.append(','.join(r))
    return rows, foot

def parse_stacked(path):
    rows, foot = read_csv(path); out = {}
    for r in rows:
        k = num(r['Strike']); side = 'c' if r.get('Type', '').strip().lower().startswith('c') else 'p'
        o = out.setdefault(k, {'k': k})
        o[side] = dict(bid=num(r.get('Bid')), ask=num(r.get('Ask')), mid=num(r.get('Mid')), last=num(r.get('Latest')),
                       vol=int(num(r.get('Volume')) or 0), oi=int(num(r.get('Open Int')) or 0), oichg=num(r.get('OI Chg')),
                       iv=(num(r.get('IV')) / 100.0 if num(r.get('IV')) is not None else None), delta=num(r.get('Delta')), gamma=None)
    asof = next((footer_asof(l) for l in reversed(foot) if footer_asof(l)), None)
    out['_oi_chg_rows'] = sum(1 for k, v in out.items() if k != '_oi_chg_rows' for sd in ('c', 'p') if (v.get(sd) or {}).get('oichg'))
    return out, asof, foot

def merge_greeks(chain, path):
    rows, foot = read_csv(path); n = 0
    for r in rows:
        k = num(r['Strike']); side = 'c' if r.get('Type', '').strip().lower().startswith('c') else 'p'
        o = (chain.get(k) or {}).get(side)
        if not o: continue
        g = num(r.get('Gamma'))
        if g is not None: o['gamma'] = g; n += 1
        for a, b in (('theta', 'Theta'), ('vega', 'Vega')): o[a] = num(r.get(b))
        if o.get('iv') is None and num(r.get('IV')) is not None: o['iv'] = num(r.get('IV')) / 100.0
        if o.get('delta') is None: o['delta'] = num(r.get('Delta'))
    return n

def bs_gamma(S, K, iv, T):
    if not iv or iv <= 0 or T <= 0: return 0.0
    d1 = (math.log(S / K) + 0.5 * iv * iv * T) / (iv * math.sqrt(T)); return npdf(d1) / (S * iv * math.sqrt(T))

def bs_price(S, K, iv, T, call):
    if iv <= 0 or T <= 0: return max(0.0, (S - K) if call else (K - S))
    d1 = (math.log(S / K) + 0.5 * iv * iv * T) / (iv * math.sqrt(T)); d2 = d1 - iv * math.sqrt(T)
    return S * Nn(d1) - K * Nn(d2) if call else K * Nn(-d2) - S * Nn(-d1)

def implied_vol(price, S, K, T, call):
    """IV z ceny (r=0, kalendarzowe T) – bisekcja; None gdy cena ≤ wartość wewnętrzna lub poza zakresem."""
    intr = max(0.0, (S - K) if call else (K - S))
    if price is None or price <= intr + 0.01 or T <= 0: return None
    lo, hi = 0.005, 3.0
    if bs_price(S, K, hi, T, call) < price: return None
    for _ in range(50):
        m = (lo + hi) / 2
        if bs_price(S, K, m, T, call) < price: lo = m
        else: hi = m
    return (lo + hi) / 2

def T_years(asof_utc, exp_iso):
    close = dt.datetime.fromisoformat(exp_iso + 'T16:00:00').replace(tzinfo=NY)
    return max((close - asof_utc).total_seconds() / 60.0, 1.0) / 525600.0

# --- zgodność z generatorami: wiersze jak load_strikes() z build_opt_levels (k,c_oi,... cm,pm) ---
def gen_rows(chain, spot, T, implied=False):
    """Dodaje gamma (z IV OTM, gdy brak vendorowej) i zwraca listę wierszy w formacie build_opt_levels.load_strikes."""
    out = []
    for k in sorted(chain):
        c, p = chain[k].get('c') or {}, chain[k].get('p') or {}
        if implied:   # Barchart podaje dla 0DTE IV liczone inaczej niż cena -> bierzemy IV z mid (BS, kalendarzowe T)
            for o, call in ((c, True), (p, False)):
                if o:
                    m = o.get('mid') or (((o.get('bid') or 0) + (o.get('ask') or 0)) / 2 or None)
                    o['iv_vendor'] = o.get('iv'); o['iv'] = implied_vol(m, spot, k, T, call)
        iv_otm = (p.get('iv') if k <= spot else c.get('iv')) or c.get('iv') or p.get('iv')
        if iv_otm and iv_otm > 3.0: iv_otm = None   # >300% = śmieci dla głębokich ITM
        for o in (c, p):
            if o and o.get('gamma') is None: o['_g'] = bs_gamma(spot, k, iv_otm, T)
        g = lambda o: (o.get('gamma') if o.get('gamma') is not None else o.get('_g', 0.0)) if o else 0.0
        def mid(o):
            if not o: return None
            b, a = o.get('bid') or 0.0, o.get('ask') or 0.0
            if a <= 0 and b <= 0: return None
            return a if b < 0 else (b if a <= 0 else (a + b) / 2)
        out.append(dict(k=k, c_oi=c.get('oi', 0), p_oi=p.get('oi', 0), c_vol=c.get('vol', 0), p_vol=p.get('vol', 0),
                        c_gamma=g(c), p_gamma=g(p), c_gex=g(c) * c.get('oi', 0), p_gex=g(p) * p.get('oi', 0),
                        c_oichg=int(c.get('oichg') or 0), p_oichg=int(p.get('oichg') or 0),   # Zmiany OI (kolumna „OI Chg”)
                        c_delta=c.get('delta'), p_delta=p.get('delta'), c_iv=(c.get('iv') if (c.get('iv') or 0) < 3 else None), p_iv=(p.get('iv') if (p.get('iv') or 0) < 3 else None),
                        cm=mid(c), pm=mid(p), iv_otm=iv_otm))
    return out

def spot_parity(rows):
    from build_opt_levels import parity_spot
    near = [r for r in rows if r['cm'] and r['pm'] and abs(r['cm'] - r['pm']) < 0.5 * max(r['cm'], r['pm'], 1) + 400]
    return parity_spot(near)

def straddle_at(rows, spot):
    from build_opt_levels import interp_straddle
    good = [dict(r) for r in rows if r['cm'] is not None and r['pm'] is not None and r['c_iv'] is not None or (r['cm'] and r['pm'])]
    return interp_straddle(good, spot)

def gex_curve(rows, S0, span, T, step=2.0):
    """GEX netto (mld $/1%, konwencja dealer: call +, put −) jako funkcja ceny SPX; IV per strike stałe. -> [[S, v]]."""
    use = [r for r in rows if abs(r['k'] - S0) <= 6 * span and (r['c_oi'] or r['p_oi']) and r['iv_otm']]
    cur, S = [], S0 - span
    while S <= S0 + span + 1e-9:
        v = 0.0
        for r in use:
            g = bs_gamma(S, r['k'], r['iv_otm'], T); v += g * (r['c_oi'] - r['p_oi']) * S * S
        cur.append([round(S, 1), round(v / 1e9, 4)]); S += step
    return cur

def zero_cross(cur, ref):
    best = None
    for (a, va), (b, vb) in zip(cur, cur[1:]):
        if va == 0 or va * vb < 0:
            x = a + (b - a) * abs(va) / (abs(va) + abs(vb)) if va != 0 else a
            if best is None or abs(x - ref) < abs(best - ref): best = x
    return None if best is None else round(best, 1)

def levels(rows, spot, T, atr5, basis):
    """Poziomy w SPX (okno bez sztucznych 24 strike'ów: cały łańcuch, wykres ma ±ATR5)."""
    S2 = spot * spot / 1e9
    near = [r for r in rows if abs(r['k'] - spot) <= atr5 * 1.25]
    above = [r for r in near if r['k'] >= spot]; below = [r for r in near if r['k'] <= spot]   # ściany tylko w pasie ±1,25·ATR5 (dalekie OTM nie są ścianą)
    cw = max(above, key=lambda r: r['c_oi'])['k'] if above else None; pw = max(below, key=lambda r: r['p_oi'])['k'] if below else None
    cgw = max(above, key=lambda r: r['c_gex'])['k'] if above else None; pgw = max(below, key=lambda r: r['p_gex'])['k'] if below else None
    cv = max(near, key=lambda r: r['c_vol']); pv = max(near, key=lambda r: r['p_vol'])
    gcur = gex_curve(rows, spot, atr5 * 1.5, T); flip = zero_cross(gcur, spot)
    top = lambda key, n=3: [r['k'] for r in sorted(near, key=lambda r: r[key], reverse=True)[:n]]
    gnet = sum((r['c_gex'] - r['p_gex']) for r in rows) * S2
    # 25Δ
    cs = [r for r in near if r['c_delta'] is not None and r['c_iv']]; ps = [r for r in near if r['p_delta'] is not None and r['p_iv']]
    rr = bf = k25 = None
    if cs and ps:
        c25 = min(cs, key=lambda r: abs(r['c_delta'] - 0.25)); p25 = min(ps, key=lambda r: abs(r['p_delta'] + 0.25))
        if abs(c25['c_delta'] - 0.25) < 0.08 and abs(p25['p_delta'] + 0.25) < 0.08:
            rr = round((p25['p_iv'] - c25['c_iv']) * 100, 2); k25 = [p25['k'], c25['k']]
    vc, vp = sum(r['c_vol'] for r in rows), sum(r['p_vol'] for r in rows); oc, op = sum(r['c_oi'] for r in rows), sum(r['p_oi'] for r in rows)
    return dict(call_wall=cw, put_wall=pw, call_wall_gamma=cgw, put_wall_gamma=pgw, max_vol_call=cv['k'], max_vol_put=pv['k'], flip=flip, gcurve=gcur,
                gex=round(gnet, 3), walls_put=top('p_gex'), walls_gpos=top('c_gex'), oi_call=top('c_oi'), oi_put=top('p_oi'),
                rr25=rr, k25=k25, vol=[vc, vp], oi=[oc, op], pcr_vol=None if not vc else round(vp / vc, 2), pcr_oi=None if not oc else round(op / oc, 2))

def build_exp(path_stacked, path_greeks, exp, atr5, basis, delay=DELAY_MIN, keep_mult=1.25):
    chain, asof_f, foot = parse_stacked(path_stacked); oi_chg = chain.pop('_oi_chg_rows', 0)
    if not chain: raise SystemExit('pusty plik ' + path_stacked)
    ng = merge_greeks(chain, path_greeks) if path_greeks else 0
    ex = next((re.search(r'data_asof_et=(\d\d:\d\d)', l) for l in foot if 'data_asof_et' in l), None)
    asof = asof_f - dt.timedelta(minutes=delay) if asof_f else dt.datetime.now(UTC) - dt.timedelta(minutes=delay)
    if ex:
        a_et = asof.astimezone(NY).replace(hour=int(ex.group(1)[:2]), minute=int(ex.group(1)[3:]), second=0, microsecond=0)
        while a_et > asof or a_et.weekday() >= 5: a_et -= dt.timedelta(days=1)   # np. odczyt 07:00 PL pokazuje notowanie z poprzedniej sesji (16:15 ET wczoraj / w piątek)
        asof = a_et.astimezone(UTC)
    T = T_years(asof, exp)
    rows = gen_rows(chain, 7000.0, T)           # wstępnie – do parytetu (IV nieistotne dla bid/ask)
    spot = spot_parity([r for r in rows if r['cm'] and r['pm']])
    rows = gen_rows(chain, spot, T, implied=not ng)
    st, iv, br = straddle_at(rows, spot)
    lv = levels(rows, spot, T, atr5, basis)
    lo_k, hi_k = spot - atr5 * keep_mult, spot + atr5 * keep_mult
    win = [r for r in rows if lo_k <= r['k'] <= hi_k]
    g1 = lambda r: round((r['c_gex'] - r['p_gex']) * spot * spot / 1e9, 4)
    dte = (dt.date.fromisoformat(exp) - asof.astimezone(NY).date()).days
    ap, ae = asof.astimezone(WA), asof.astimezone(NY)
    lab = 'Barchart %s ET (%s PL, opóźn. %d min)' % (ae.strftime('%H:%M'), ap.strftime('%H:%M'), delay)
    ref = spot + (basis or 0.0)
    return dict(exp=exp, dte=dte, oi_chg_rows=oi_chg, asof_day=ap.date().isoformat(), asof_pl=ap.strftime('%H:%M'), asof_et=ae.strftime('%H:%M'), asof_utc=asof.strftime('%Y-%m-%dT%H:%MZ'), srcl=lab,
                gamma_src='vendor (greeks CSV)' if ng else 'model BS z IV OTM', T_h=round(T * 8760, 2), spx=round(spot, 2), ref=round(ref, 1),
                straddle=None if st is None else round(st, 2), iv=None if iv is None else round(iv, 4), pct=None if st is None else round(100 * st / spot, 2),
                lo=None if st is None else round(ref - st, 1), hi=None if st is None else round(ref + st, 1), n_all=len(rows), n_win=len(win), range_spx=[win[0]['k'], win[-1]['k']] if win else None,
                step=min([b['k'] - a['k'] for a, b in zip(win, win[1:])] or [5]),
                prof=[[r['k'], r['c_vol'], r['p_vol'], r['c_oi'], r['p_oi']] for r in win],
                gexk=[[r['k'], g1(r), round(r['c_gex'] * spot * spot / 1e9, 4), round(r['p_gex'] * spot * spot / 1e9, 4)] for r in win],
                ctx={k: v for k, v in lv.items() if k != 'gcurve'}, gcurve=lv['gcurve'], rows=rows, chain=chain)

def to_chain_json(e, atr5, includingDte=None, window=True):
    """Łańcuch w schemacie ttechou (build_opt_levels.load_strikes): gex = gamma × OI (jednostki dostawcy)."""
    L = []
    for r in e['rows']:
        if window and e['range_spx'] and not (e['range_spx'][0] <= r['k'] <= e['range_spx'][1]): continue
        c, p = e['chain'][r['k']].get('c') or {}, e['chain'][r['k']].get('p') or {}
        mk = lambda o, g, gx, side: dict(side=side, bidPrice=o.get('bid'), askPrice=o.get('ask'), volume=o.get('vol', 0), oi=o.get('oi', 0), iv=o.get('iv'), delta=o.get('delta'),
                                           gamma=round(g, 6), gex=round(gx, 5))
        L.append(dict(strike=r['k'], putOption=mk(p, r['p_gamma'], r['p_gex'], 0), callOption=mk(c, r['c_gamma'], r['c_gex'], 1)))
    return dict(timestamp=e['asof_utc'].replace('Z', ':00Z') if len(e['asof_utc']) == 16 else e['asof_utc'], optionStrikeLevels=L, iv=e['iv'],
                includingDte=[includingDte] if includingDte is not None else None, source='barchart', source_label=e['srcl'], gamma_src=e['gamma_src'],
                note='Barchart, bid/ask rzeczywiste; zrzut z opóźnieniem ~15 min; gex = gamma×OI')

# --- wybór plików z archiwum ---
def pick_files(day, arch=ARCH, und='SPX'):
    """-> {exp: (stacked, greeks|None, HHMM, src)}; najnowszy odczyt (HHMM PL, potem screen>csv) z folderu dnia i dnia poprzedniego."""
    best = {}
    d0 = dt.date.fromisoformat(day)
    for dd in (d0, d0 - dt.timedelta(days=1), d0 - dt.timedelta(days=2), d0 - dt.timedelta(days=3)):
        for f in glob.glob(os.path.join(arch, dd.isoformat(), '*', '%s_exp-*_stacked_*_*PL.csv' % und)):
            m = re.match(r'%s_exp-(\d{4}-\d\d-\d\d)_stacked_(csv|screen)_(\d{4})PL\.csv$' % und, os.path.basename(f))
            if not m: continue
            exp, src, hm = m.groups()
            if exp < day: continue
            key = (dd.isoformat(), hm, src == 'screen')
            if exp not in best or key > best[exp][0]:
                gr = None
                for g in glob.glob(os.path.join(arch, dd.isoformat(), '*', '%s_exp-%s_greeks_*_*PL.csv' % (und, exp))):
                    mg = re.search(r'_(\d{4})PL\.csv$', g)
                    if mg and abs(int(mg.group(1)[:2]) * 60 + int(mg.group(1)[2:]) - (int(hm[:2]) * 60 + int(hm[2:]))) <= 30: gr = g
                best[exp] = (key, f, gr)
    return {e: (v[1], v[2], v[0][1], 'screen' if v[0][2] else 'csv') for e, v in best.items()}

def find_atr5(default=None):
    fs = sorted(glob.glob(os.path.join(RAP, 'godzinowy', 'out', 'live', 'raport_godzinowy_US500_*.json')))
    for f in reversed(fs):
        try: a = json.load(open(f))['US500']['live']['atr5']
        except Exception: continue
        if a: return float(a), os.path.basename(f)
    return default, None

def find_basis(site):
    try: j = json.load(open(os.path.join(site, 'data', 'em_live.json'))); return float(j['basis']), 'em_live.json (%s PL)' % j['snap_pl']
    except Exception: pass
    try:
        S = json.load(open(os.path.join(site, 'data', 'US500_opt.json')))['sessions']; D = sorted(S)[-1]; return float(S[D]['opt0']['basis']), 'US500_opt.json ' + D
    except Exception: return 0.0, 'brak (0)'

# ---------- OKNA OPCJI NA KOLEJNE DNI TYGODNIA (opt5: profil strike'ów, mapa tygodnia, struktura terminowa, skew, linie Σ) ----------
WDN = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']
def exp_lab(iso):
    d = dt.date.fromisoformat(iso); return '%s %d.%02d' % (WDN[d.weekday()], d.day, d.month)

MARGIN_UP = 25.0    # margines GÓRA zakresu okien ponad max(ATR5; EM_tyg × 1,25)
MARGIN_DN = 50.0    # margines DÓŁ zakresu okien (Mio 21:50: dół = zakres + 50, żeby put wall 7000 nie był na krawędzi)
RESERVE_PTS = 50.0  # zapas: dane powinny sięgać zakres okna + 50 pkt; rutyny czytają CAŁY łańcuch (Show All), więc to tylko kontrola
# Święta giełd USA (NYSE/CBOE – brak sesji, brak wygasania SPX w ten dzień). Święto wypadające w weekend jest obchodzone w piątek/poniedziałek.
US_MARKET_HOLIDAYS = {
    '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
    '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24',
    '2028-01-17', '2028-02-21', '2028-04-14', '2028-05-29', '2028-06-19', '2028-07-04', '2028-09-04', '2028-11-23', '2028-12-25',
}
def us_trading_day(x):
    return x.weekday() < 5 and x.isoformat() not in US_MARKET_HOLIDAYS
def next_us_trading_day(x):
    x = x + dt.timedelta(days=1)
    while not us_trading_day(x): x += dt.timedelta(days=1)
    return x
def week_holidays(day):
    """Święta USA pominięte w zakresie tygodnia dla D (te same granice co week_exps)."""
    d = dt.date.fromisoformat(day); wd = d.weekday()
    fri = d + dt.timedelta(days=(4 - wd) % 7)
    if wd in (3, 4): fri += dt.timedelta(days=7)
    out, x = [], d
    while x <= fri:
        if x.weekday() < 5 and not us_trading_day(x): out.append(x.isoformat())
        x += dt.timedelta(days=1)
    return out
def week_exps(day):
    """Wygaśnięcia SPX (pn–pt), które okna mają pokazać: od D do najbliższego piątku włącznie; w czw/pt także do piątku przyszłego tygodnia.
    Święto USA w tym zakresie jest pomijane, a zamiast niego dochodzi kolejny dzień handlowy po końcu zakresu (np. pt 25.12.2026 -> pn 28.12.2026)."""
    d = dt.date.fromisoformat(day); wd = d.weekday()
    fri = d + dt.timedelta(days=(4 - wd) % 7)
    if wd in (3, 4): fri += dt.timedelta(days=7)
    out, hol, x = [], 0, d
    while x <= fri:
        if x.weekday() < 5:
            if us_trading_day(x): out.append(x.isoformat())
            else: hol += 1
        x += dt.timedelta(days=1)
    x = fri
    for _ in range(hol):
        x = next_us_trading_day(x)
        if x.isoformat() not in out: out.append(x.isoformat())
    return out

def opt5_series(e, kg, grid, D):
    """Seria w schemacie gen_optd.series_from (te same pola), ale z łańcucha Barchart; wiersze k tylko dla strike'ów z kg. GEX w mld $ / 1% (jak okno EM)."""
    rows, spot, T = e['rows'], e['spx'], e['T_h'] / 8760.0; S2 = spot * spot / 1e9; by = {r['k']: r for r in rows}
    k = []
    for kk in kg:
        r = by.get(kk)
        k.append([r['c_vol'], r['p_vol'], r['c_oi'], r['p_oi'], round((r['c_gex'] - r['p_gex']) * S2, 4)] if r else [0, 0, 0, 0, 0.0])
    cur = [round(sum(bs_gamma(S, r['k'], r['iv_otm'], T) * (r['c_oi'] - r['p_oi']) * S * S for r in rows if r['iv_otm'] and (r['c_oi'] or r['p_oi']) and abs(r['k'] - spot) <= 400) / 1e9, 4) for S in grid]
    # strike'i spoza siatki co 5 w obrębie wyświetlanego zakresu: doliczane do najbliższego strike'a siatki (nic nie ginie); dalekie (poza oknem) zostają w danych źródłowych
    extra = [r for r in rows if round(r['k'] % 5, 3) != 0 and kg and kg[0] - 2.5 <= r['k'] <= kg[-1] + 2.5]
    for r in extra:
        n = min(range(len(kg)), key=lambda q: abs(kg[q] - r['k'])); t = k[n]
        k[n] = [t[0] + r['c_vol'], t[1] + r['p_vol'], t[2] + r['c_oi'], t[3] + r['p_oi'], round(t[4] + (r['c_gex'] - r['p_gex']) * S2, 4)]
    ctx = e['ctx']; iv = e['iv']
    cs = [r for r in rows if r['c_delta'] is not None and r['c_iv'] and abs(r['k'] - spot) <= 250]; ps = [r for r in rows if r['p_delta'] is not None and r['p_iv'] and abs(r['k'] - spot) <= 250]
    rr = bf = k25 = iv25 = None
    if cs and ps:
        c25 = min(cs, key=lambda r: abs(r['c_delta'] - 0.25)); p25 = min(ps, key=lambda r: abs(r['p_delta'] + 0.25))
        if abs(c25['c_delta'] - 0.25) < 0.08 and abs(p25['p_delta'] + 0.25) < 0.08:
            rr = round((c25['c_iv'] - p25['p_iv']) * 100, 2); k25 = [p25['k'], c25['k']]; iv25 = [round(p25['p_iv'] * 100, 2), round(c25['c_iv'] * 100, 2)]
            if iv: bf = round(((c25['c_iv'] + p25['p_iv']) / 2 - iv) * 100, 2)
    kr = [by[x] for x in kg if x in by]; above = [r for r in kr if r['k'] >= spot]; below = [r for r in kr if r['k'] <= spot]
    cw = max(above, key=lambda r: r['c_oi']) if above else None; pw = max(below, key=lambda r: r['p_oi']) if below else None
    top = lambda key, n=3: [r['k'] for r in sorted(kr, key=lambda r: r[key], reverse=True)[:n]]
    vc, vp = sum(r['c_vol'] for r in rows), sum(r['p_vol'] for r in rows); oc, op = sum(r['c_oi'] for r in rows), sum(r['p_oi'] for r in rows)
    flip = zero_cross([[S, v] for S, v in zip(grid, cur)], spot)
    return {'exp': e['exp'], 'lab': exp_lab(e['exp']), 'days': e['dte'], 'F': round(spot, 2), 'straddle': e['straddle'], 'pct': e['pct'], 'partial': False,
            'atm_iv': None if iv is None else round(iv * 100, 2), 'rr25': rr, 'bf25': bf, 'k25': k25, 'iv25': iv25,
            'smile': [[r['k'], round(r['iv_otm'] * 100, 2)] for r in rows if r['iv_otm'] and r['iv_otm'] < 1.0 and abs(r['k'] - spot) <= max(90, 4.5 * (e['straddle'] or 0))],   # dalekie skrzydła 0DTE to szum inwersji BS
            'vol': [vc, vp], 'oi': [oc, op], 'pcr_vol': None if not vc else round(vp / vc, 2), 'pcr_oi': None if not oc else round(op / oc, 2),
            'cpr_vol': None if not vp else round(vc / vp, 2), 'cpr_oi': None if not oc else round(oc / op, 2) if op else None,
            'gex': round(sum(x[4] for x in k), 3), 'flip': flip, 'flips': [flip] if flip is not None else [],
            'call_wall': cw and cw['k'], 'put_wall': pw and pw['k'], 'call_wall_g': cw and round(cw['c_gex'] * S2, 3), 'put_wall_g': pw and round(pw['p_gex'] * S2, 3),
            'oi_call': top('c_oi'), 'oi_put': top('p_oi'), 'k': k, 'band': [kg[0], kg[-1]], 'curve': cur,
            'src': 'Barchart %s ET (%s PL)' % (e['asof_et'], e['asof_pl']) + ('' if e['asof_day'] == D else ' ' + e['asof_day'][8:] + '.' + e['asof_day'][5:7]), 'doi': doi_on_kg(rows, kg)}

# ---------- ZMIANY OI (zakładka „Zmiany OI”): opt5['doi'] z kolumny „OI Chg” Barchart ----------
def doi_on_kg(rows, kg):
    """ΔOI call/put z kolumny „OI Chg” na siatce kg opt5 – to samo przypisanie co OI w opt5_series (strike'i spoza siatki co 5
    w obrębie kg ± 2,5 doliczane do najbliższego strike'a siatki). Zwraca {'dc': [...], 'dp': [...]} albo None, gdy wiersze nie mają OI Chg."""
    if not rows or not kg or 'c_oichg' not in rows[0]: return None
    by = {r['k']: r for r in rows}
    dc = [int((by.get(kk) or {}).get('c_oichg') or 0) for kk in kg]; dp = [int((by.get(kk) or {}).get('p_oichg') or 0) for kk in kg]
    for r in rows:
        if round(r['k'] % 5, 3) != 0 and kg[0] - 2.5 <= r['k'] <= kg[-1] + 2.5:
            n = min(range(len(kg)), key=lambda q: abs(kg[q] - r['k'])); dc[n] += int(r.get('c_oichg') or 0); dp[n] += int(r.get('p_oichg') or 0)
    return {'dc': dc, 'dp': dp}

def _prev_trading_day(iso):
    d = dt.date.fromisoformat(iso) - dt.timedelta(days=1)
    while d.weekday() >= 5: d -= dt.timedelta(days=1)
    return d.isoformat()

def _doi_sess(day, exps_meta):
    """Sesja, po której OI zostało rozliczone: OI w Barchart zmienia się wieczorem po sesji. Odczyt z dnia day przed 18:00 PL -> sesja = poprzedni dzień handlowy;
    odczyt wieczorny z dnia day (>= 18:00 PL) -> sesja = day. Bierze najwcześniejszy odczyt serii z dnia day."""
    ts = sorted(e.get('asof_pl') or '' for e in (exps_meta or []) if e.get('asof_day') == day)
    if ts and ts[0] >= '18:00': return day
    return _prev_trading_day(day)

def _find_src(arch, src_file, upto_day, back=6):
    """Plik źródłowy serii (nazwa z exps[].src_file) w archiwum: folder dnia upto_day i kilka dni wstecz."""
    if not src_file: return None
    name = src_file.split(' + ')[0].strip(); d0 = dt.date.fromisoformat(upto_day)
    for i in range(back + 1):
        dd = (d0 - dt.timedelta(days=i)).isoformat()
        for sub in ('screen', 'csv'):
            f = os.path.join(arch, dd, sub, name)
            if os.path.exists(f): return f
    return None

def _glob_src(arch, exp, upto_day, back=6):
    """Gdy nie znamy nazwy pliku źródłowego: najnowszy SPX_exp-<exp>_stacked_* w folderze dnia i kilku dni wstecz (bez odczytów z dni po upto_day)."""
    d0 = dt.date.fromisoformat(upto_day)
    for i in range(back + 1):
        dd = (d0 - dt.timedelta(days=i)).isoformat()
        fs = glob.glob(os.path.join(arch, dd, '*', 'SPX_exp-%s_stacked_*_*PL.csv' % exp))
        if fs: return sorted(fs, key=lambda f: (os.path.basename(f).rsplit('_', 1)[-1], '_screen_' in f))[-1]
    return None

def _doi_from_file(path, kg):
    chain = parse_stacked(path)[0]; chain.pop('_oi_chg_rows', None)
    rows = [dict(k=k, c_oichg=int((v.get('c') or {}).get('oichg') or 0), p_oichg=int((v.get('p') or {}).get('oichg') or 0)) for k, v in chain.items()]
    return doi_on_kg(rows, kg)

def attach_doi(o5, exps_meta, day, arch=ARCH, prev_o5=None):
    """Uzupełnia s['doi'] serii opt5 (z pliku źródłowego Barchart, gdy seria nie ma go z build_exp – np. seria przeniesiona z poprzedniego bc_opt.json
    przez keep_later_exps albo zapisana wcześniej) i składa opt5['doi'] = {sess, src, ser:{exp:{dc,dp}}, sum:{dc,dp}, before:{exp:{bc,bp}}, ...}.
    OI przed zmianą = OI − ΔOI (liczone w przeglądarce z s['k']; tu zapisywane w 'before' do kontroli). Serie bez odczytu Barchart (ttechou, partial) są pomijane."""
    if not o5 or not o5.get('kg') or not o5.get('series'): return None
    kg = o5['kg']; n = len(kg); meta = {e.get('exp'): e for e in (exps_meta or [])}
    pser = {s['exp']: s for s in ((prev_o5 or {}).get('series') or [])}; pkg = (prev_o5 or {}).get('kg')
    srcs = {}
    for s in o5['series']:
        d = s.get('doi')
        ok = isinstance(d, dict) and len(d.get('dc') or []) == n and len(d.get('dp') or []) == n
        if not ok and s['exp'] in pser and pkg == kg and isinstance(pser[s['exp']].get('doi'), dict) and len(pser[s['exp']]['doi'].get('dc') or []) == n:
            s['doi'] = pser[s['exp']]['doi']; ok = True
        if not ok and not s.get('partial'):
            f = _find_src(arch, (meta.get(s['exp']) or {}).get('src_file') or _glob_src(arch, s['exp'], day), day)
            if f:
                try: s['doi'] = _doi_from_file(f, kg); ok = True; srcs[s['exp']] = os.path.basename(f)
                except Exception as ex: print('bc: doi – nie odczytano', f, repr(ex))
        if not ok: s.pop('doi', None)
        elif s['exp'] not in srcs: srcs[s['exp']] = (meta.get(s['exp']) or {}).get('src_file')
    return compose_doi(o5, day, exps_meta, srcs)

def compose_doi(o5, day, exps_meta=None, srcs=None):
    kg = o5['kg']; n = len(kg); ser = {}; before = {}
    for s in o5['series']:
        d = s.get('doi')
        if not (isinstance(d, dict) and len(d.get('dc') or []) == n and len(d.get('dp') or []) == n): continue
        ser[s['exp']] = {'dc': [int(v) for v in d['dc']], 'dp': [int(v) for v in d['dp']]}
        before[s['exp']] = {'bc': [int(r[2]) - int(d['dc'][i]) for i, r in enumerate(s['k'])], 'bp': [int(r[3]) - int(d['dp'][i]) for i, r in enumerate(s['k'])]}
    if not ser: o5.pop('doi', None); return None
    sm = {'dc': [sum(v['dc'][i] for v in ser.values()) for i in range(n)], 'dp': [sum(v['dp'][i] for v in ser.values()) for i in range(n)]}
    ks = [s for s in o5['series'] if s['exp'] in ser]
    smb = {'bc': [sum(int(s['k'][i][2]) for s in ks) - sm['dc'][i] for i in range(n)], 'bp': [sum(int(s['k'][i][3]) for s in ks) - sm['dp'][i] for i in range(n)]}
    o5['doi'] = {'sess': _doi_sess(day, exps_meta if exps_meta is not None else [{'asof_day': day, 'asof_pl': '07:00'}]), 'day': day,
                 'src': 'Barchart SPX, kolumna „OI Chg” (zmiana OI względem poprzedniego rozliczenia OI)',
                 'ser': ser, 'sum': sm, 'before': dict(before, sum=smb), 'missing': [s['exp'] for s in o5['series'] if s['exp'] not in ser],
                 'files': {k: v for k, v in (srcs or {}).items() if v}}
    return o5['doi']

def opt5_from_old(s, kg, kg_old, D, src):
    """Seria z archiwum ttechou (wąskie okno 24 strike'ów) przepisana na szeroką siatkę kg – poza oknem zera, partial=True."""
    i = {k: n for n, k in enumerate(kg_old)}; z = [0, 0, 0, 0, 0.0]
    o = dict(s); o['k'] = [list(s['k'][i[x]]) if x in i else list(z) for x in kg]; o['partial'] = True; o['band'] = [kg_old[0], kg_old[-1]]
    o['curve'] = []; o['src'] = src
    if not o.get('iv25'): o['k25'] = None; o['iv25'] = None   # brak skosu 25Δ w starym zrzucie – okna tego nie rysują
    return o

def build_opt5(exps, day, atr5, basis, site, em_mult=1.25):
    """exps: lista wyników build_exp (z 'rows'). Zwraca (opt5|None, meta). Zakres strike'ów = max(ATR5, EM tygodnia × em_mult); EM tygodnia = straddle ATM piątku z Barcharta (brak -> ttechou, oznaczone)."""
    import importlib; sys.path.insert(0, HERE); sys.path.insert(0, SITE0)
    gen_optd = importlib.import_module('gen_optd')
    html = open(os.path.join(site, 'opcje_dn.html'), encoding='utf-8').read(); optd, _, _ = gen_optd.load_optd(html)
    old = (optd.get(day) or {}).get('opt5')
    want = week_exps(day); have = {e['exp']: e for e in exps}; fri = want[-1]
    wk, wsrc = None, None
    if fri in have and have[fri]['straddle']: wk, wsrc = have[fri]['straddle'], 'Barchart %s ET, straddle ATM %s' % (have[fri]['asof_et'], exp_lab(fri))
    else:
        o = next((s for s in (old or {}).get('series', []) if s['exp'] == fri), None)
        if o: wk, wsrc = o['straddle'], 'BRAK odczytu Barchart %s – tymczasowo ttechou %s (straddle z zamknięcia pt, zawyżony)' % (exp_lab(fri), old['asof'])
    if wsrc is None: wsrc = 'brak odczytu Barchart %s – zakres okien liczony z ATR5' % exp_lab(fri)
    base = max(atr5, em_mult * wk) if wk else atr5
    rng_up = 5.0 * math.ceil((base + MARGIN_UP) / 5.0 - 1e-9); rng_dn = 5.0 * math.ceil((base + MARGIN_DN) / 5.0 - 1e-9)   # margines kilku strike'ów; dół większy
    rng = rng_up
    ref = (have[min(have)] if have else None)
    if not ref: return None, {}
    spot = ref['spx']; kg = sorted({r['k'] for e in exps for r in e['rows'] if spot - rng_dn <= r['k'] <= spot + rng_up and r['k'] % 5 == 0})
    c0 = round(spot / 5) * 5; grid = [float(x) for x in range(int(c0 - rng_dn - 10), int(c0 + rng_up + 11), 5)]
    series = [opt5_series(e, kg, grid, day) for e in exps if e['exp'] in want]
    miss = []
    for exp in want:
        if exp not in have:
            o = next((s for s in (old or {}).get('series', []) if s['exp'] == exp), None)
            if o: series.append(opt5_from_old(o, kg, old['kg'], day, 'ttechou %s (okno %d strike\'ów, bez odczytu Barchart)' % (old['asof'], len(old['kg']))))
            miss.append(exp)
    if old:   # wygaśnięcia poza tygodniem (np. kolejny pn) zostają z ttechou jak dotąd
        for s in old['series']:
            if s['exp'] > fri and s['exp'] not in have:
                series.append(opt5_from_old(s, kg, old['kg'], day, 'ttechou %s' % old['asof']))
    series.sort(key=lambda s: s['exp'])
    sm = gen_optd.build_sum(series, kg)
    sm['curve'] = [round(sum((s['curve'][i] if s['curve'] else 0) for s in series), 4) for i in range(len(grid))]
    sm['flip'] = zero_cross([[S, v] for S, v in zip(grid, sm['curve'])], spot) if any(s['curve'] for s in series) else sm['flip']
    ab = [i for i, k in enumerate(kg) if k >= spot]; be = [i for i, k in enumerate(kg) if k <= spot]   # ściany Σ: call nad ceną, put pod ceną
    if ab and be:
        ic = max(ab, key=lambda i: sm['k'][i][2]); ip = max(be, key=lambda i: sm['k'][i][3]); sm['call_wall'] = kg[ic]; sm['put_wall'] = kg[ip]
        sm['call_wall_g'] = round(sm['k'][ic][4], 2); sm['put_wall_g'] = round(abs(sm['k'][ip][4]), 2)
    sm['flips'] = [sm['flip']] if sm['flip'] is not None else []
    o5 = {'asof': day, 'spx': spot, 'kg': kg, 'grid': grid, 'series': series, 'sum': sm, 'basis': basis, 'basis_src': 'US500 − SPX z okna Expected Move',
          'src': 'SPX · Barchart (%s) + brakujące dni: ttechou' % ', '.join(e['exp'][8:] + '.' + e['exp'][5:7] for e in exps if e['exp'] in want),
          'T': 'dni kalendarzowe do wygaśnięcia', 'rng': round(rng, 1), 'atr5': round(atr5, 1), 'week_em': wk, 'week_em_exp': fri, 'week_em_src': wsrc, 'week_holidays': week_holidays(day), 'em_mult': em_mult,
          'missing': miss, 'srcs': [{'exp': s['exp'], 'lab': s['lab'], 'src': s['src'], 'partial': s['partial']} for s in series]}
    cov = {}
    for e in exps:
        ks = sorted(r['k'] for r in e['rows'])
        full = (ks[0] < 0.75 * spot and ks[-1] > 1.25 * spot)   # „cały łańcuch SPX”: od < 75% do > 125% ceny (Show All)
        cov[e['exp']] = {'lo': ks[0], 'hi': ks[-1], 'n': len(ks), 'full_chain': full, 'covers_window': bool(ks[0] <= spot - rng_dn and ks[-1] >= spot + rng_up),
                         'covers_reserve': bool(ks[0] <= spot - rng_dn - RESERVE_PTS and ks[-1] >= spot + rng_up + RESERVE_PTS),
                         'off_grid5': [k for k in ks if round(k % 5, 3) not in (0.0,)]} if ks else None
    o5['rng_base'] = round(base, 1); o5['margin'] = MARGIN_UP; o5['rng_up'] = rng_up; o5['rng_dn'] = rng_dn; o5['margin_dn'] = MARGIN_DN; o5['reserve'] = RESERVE_PTS
    o5['need_fetch'] = [round(spot - rng_dn - RESERVE_PTS, 0), round(spot + rng_up + RESERVE_PTS, 0)]
    o5['coverage'] = cov
    if old and old.get('pcr'): o5['pcr'] = old['pcr']
    return o5, dict(missing=miss, week_em=wk, rng=rng, src=wsrc)

def recompute_opt5_sum(o5):
    """Suma opt5['sum'] liczona od nowa po wszystkich seriach w o5['series'] (tak samo jak w build_opt5)."""
    import importlib; sys.path.insert(0, HERE); sys.path.insert(0, SITE0)
    gen_optd = importlib.import_module('gen_optd')
    series, kg, grid = o5['series'], o5['kg'], o5.get('grid') or []
    spot = o5['spx']
    sm = gen_optd.build_sum(series, kg)
    sm['curve'] = [round(sum((s['curve'][i] if s.get('curve') and len(s['curve']) == len(grid) else 0) for s in series), 4) for i in range(len(grid))]
    sm['flip'] = zero_cross([[S, v] for S, v in zip(grid, sm['curve'])], spot) if any(s.get('curve') for s in series) else sm['flip']
    ab = [i for i, k in enumerate(kg) if k >= spot]; be = [i for i, k in enumerate(kg) if k <= spot]
    if ab and be:
        ic = max(ab, key=lambda i: sm['k'][i][2]); ip = max(be, key=lambda i: sm['k'][i][3]); sm['call_wall'] = kg[ic]; sm['put_wall'] = kg[ip]
        sm['call_wall_g'] = round(sm['k'][ic][4], 2); sm['put_wall_g'] = round(abs(sm['k'][ip][4]), 2)
    sm['flips'] = [sm['flip']] if sm['flip'] is not None else []
    o5['sum'] = sm
    try:   # Zmiany OI: serie dodane po build (opcje_6dni_ingest) mają s['doi'] z opt5_series; przeniesione – z poprzedniego pliku / archiwum
        if any(isinstance(x.get('doi'), dict) for x in series) or o5.get('doi'):
            attach_doi(o5, None, o5.get('asof') or '', ARCH, None)
    except Exception as ex: print('bc: doi nie przeliczone:', repr(ex))
    try:   # Metryki ΔOI: opcje_6dni_ingest woła recompute_opt5_sum PO build i attach_doi składa opt5.doi od nowa -> metryki + historia dopisane ponownie
        if (o5.get('doi') or {}).get('ser'):
            import doi_metrics as dm
            site = SITE0; day = o5['doi'].get('day') or o5.get('asof')
            exps = [{'exp': e, 'src_file': f} for e, f in (o5['doi'].get('files') or {}).items()]
            dm.update_hist(sys.modules[__name__], {'opt5': o5, 'exps': exps}, site, ARCH, day,
                          os.environ.get('DOI_HIST_OUT') or os.path.join(site, 'data', 'doi_hist.json'), dm.NOV)
    except Exception as ex: print('bc: metryki ΔOI nie przeliczone:', repr(ex))
    return sm

def keep_later_exps(out, site, day):
    """6 dni (Mio 15.12): publikacja Barchart przebudowuje bc_opt.json tylko do piątku (week_exps). Wygaśnięcia dalsze niż piątek,
    które już są w data/bc_opt.json i jeszcze nie wygasły (exp >= day), zostają przeniesione z poprzedniego pliku (bez pobierania)."""
    try:
        prevp = os.path.join(site, 'data', 'bc_opt.json')
        if not os.path.exists(prevp): return
        pj = json.load(open(prevp, encoding='utf-8')); fri = week_exps(day)[-1]
        have = {e['exp'] for e in out['exps']}
        add = [e for e in (pj.get('exps') or []) if e.get('exp', '') > fri and e['exp'] >= day and e['exp'] not in have]
        if not add: return
        out['exps'] = sorted(out['exps'] + add, key=lambda e: e['exp'])
        keep = {e['exp'] for e in add}; o5 = out.get('opt5'); po = pj.get('opt5') or {}
        if o5 and o5.get('kg') and po.get('kg'):
            s_have = {s['exp'] for s in o5.get('series') or []}
            for s in po.get('series') or []:
                if s['exp'] in keep and s['exp'] not in s_have:
                    t = opt5_from_old(s, o5['kg'], po['kg'], day, s.get('src')) if po['kg'] != o5['kg'] else dict(s)
                    t['partial'] = s.get('partial', False); t['src'] = s.get('src'); t['band'] = s.get('band')
                    if po.get('grid') == o5.get('grid'): t['curve'] = s.get('curve')
                    o5.setdefault('series', []).append(t); s_have.add(s['exp'])
                    if o5.get('srcs') is not None:
                        o5['srcs'] = [x for x in o5['srcs'] if x.get('exp') != s['exp']] + [{'exp': s['exp'], 'lab': s['lab'], 'src': s.get('src'), 'partial': t['partial']}]
            o5['series'].sort(key=lambda s: s['exp'])
            if o5.get('srcs') is not None: o5['srcs'].sort(key=lambda s: s['exp'])
            for exp in keep:
                c = (po.get('coverage') or {}).get(exp)
                if c and o5.get('coverage') is not None: o5['coverage'][exp] = c
                if c and (out.get('week') or {}).get('coverage') is not None: out['week']['coverage'][exp] = c
            if po.get('oe6') and not o5.get('oe6'): o5['oe6'] = po['oe6']
            if any(x['exp'] in keep for x in o5.get('series') or []): recompute_opt5_sum(o5)   # suma po wszystkich seriach, także przeniesionych
        if pj.get('days6'): out['days6'] = pj['days6']
        print('bc: zachowane dalsze wygaśnięcia z poprzedniego bc_opt.json:', sorted(keep))
    except Exception as ex:
        print('bc: dalsze wygaśnięcia nie zachowane:', repr(ex))

def cmd_build(A):
    site = os.path.abspath(A.site); atr5, asrc = (A.atr5, 'parametr') if A.atr5 else find_atr5(96.0)
    basis, bsrc = (A.basis, 'parametr') if A.basis is not None else find_basis(site)
    files = pick_files(A.day, A.arch); exps = []
    wk = set(week_exps(A.day)) if A.max_exp == 0 else None
    for exp in sorted(files)[:(A.max_exp or 99)]:
        if wk is not None and exp not in wk: continue
        st, gr, hm, src = files[exp]
        e = build_exp(st, gr, exp, atr5, basis)
        if e['asof_day'] != A.day: e['srcl'] = '%d.%02d %s' % (int(e['asof_day'][8:]), int(e['asof_day'][5:7]), e['srcl'])
        e['src_file'] = os.path.basename(st) + (' + ' + os.path.basename(gr) if gr else ''); e['src_kind'] = src
        exps.append(e)
    if not exps: print('bc: brak plików Barchart dla', A.day); sys.exit(3)
    out = dict(gen=dt.datetime.now(WA).isoformat(timespec='seconds'), day=A.day, atr5=round(atr5, 2), atr5_src=asrc, basis=basis, basis_src=bsrc,
               exps=[{k: v for k, v in e.items() if k not in ('rows', 'chain')} for e in exps])
    try:
        o5, m5 = build_opt5(exps, A.day, atr5, basis, site)
    except Exception as ex:
        o5, m5 = None, {}; print('bc: opt5 NIE zbudowane:', repr(ex))
    # zachowaj publikacje poprzednich sesji (np. 7.12), gdy publikujemy dane następnej sesji (8.12) – okno EM dla bieżącej sesji bierze je z out['sessions'][ke]
    try:
        prevp = os.path.join(site, 'data', 'bc_opt.json')
        if os.path.exists(prevp):
            pj = json.load(open(prevp, encoding='utf-8')); sess = dict(pj.get('sessions') or {})
            if pj.get('day') and pj['day'] < A.day:
                sess[pj['day']] = {k: pj[k] for k in ('gen', 'day', 'atr5', 'exps', 'opt5', 'week') if k in pj}
            sess = {k: v for k, v in sess.items() if k < A.day}
            keep = sorted(sess)[-3:]
            if keep: out['sessions'] = {k: sess[k] for k in keep}
    except Exception as ex:
        print('bc: sessions nie zachowane:', repr(ex))
    if o5: out['opt5'] = o5; out['week'] = dict(exps=week_exps(A.day), holidays=week_holidays(A.day), missing=m5['missing'], week_em=m5['week_em'], rng=round(m5['rng'], 1), src=m5['src'], coverage=o5.get('coverage'), need_fetch=o5.get('need_fetch'))
    es = os.path.join(A.arch, A.day, 'es_cmp.json')
    if os.path.exists(es): out['es'] = json.load(open(es))
    keep_later_exps(out, site, A.day)
    try:   # Zmiany OI (kolumna „OI Chg”) -> opt5['doi'] oraz sessions[ke]['opt5']['doi']
        pj0 = None
        prevp0 = os.path.join(site, 'data', 'bc_opt.json')
        if os.path.exists(prevp0): pj0 = json.load(open(prevp0, encoding='utf-8'))
        if out.get('opt5'): attach_doi(out['opt5'], out.get('exps'), A.day, A.arch, (pj0 or {}).get('opt5'))
        for ke, ss in (out.get('sessions') or {}).items():
            if ss.get('opt5'): attach_doi(ss['opt5'], ss.get('exps'), ke, A.arch, ((pj0 or {}).get('sessions') or {}).get(ke, {}).get('opt5'))
    except Exception as ex:
        print('bc: doi nie dodane:', repr(ex))
    try:   # Metryki ΔOI + historia dzienna data/doi_hist.json (podgląd)
        import doi_metrics as dm
        E = '/workspace/raporty/eksport_opcje_tydzien/'
        extra = [('2026-11-13', e, E + 'barchart/$spx-options-exp-%s-%s-show-all-stacked-11-14-2026.csv' % (e, k)) for e, k in (('2026-11-16', 'weekly'), ('2026-11-17', 'weekly'), ('2026-11-18', 'weekly'), ('2026-11-19', 'weekly'), ('2026-11-20', 'weekly'))] + \
                [('2026-11-16', e, E + 'barchart_1711/oryginalne/$spx-options-exp-%s-weekly-show-all-stacked-11-17-2026.csv' % e) for e in ('2026-11-17', '2026-11-18')] + \
                [('2026-11-19', '2026-11-20', E + 'barchart_1911/oryginalne/$spx-options-exp-2026-11-20-weekly-show-all-stacked-11-19-2026.csv')]
        extra = [x for x in extra if os.path.exists(x[2])]
        hp = os.environ.get('DOI_HIST_OUT') or os.path.join(site, 'data', 'doi_hist.json')   # zawsze w data/ strony (bc_publish/6dni piszą --out do /tmp lub staging)
        dm.update_hist(sys.modules[__name__], out, site, A.arch, A.day, hp, extra)
    except Exception as ex:
        print('bc: metryki ΔOI nie dodane:', repr(ex))
    p = A.out or os.path.join(site, 'data', 'bc_opt.json'); tmp = p + '.tmp'
    json.dump(out, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); os.replace(tmp, p)
    for e in out['exps']:
        print('bc: %s dte%d %s | SPX %.2f straddle %s (±%s) IV %s | strike\'i w oknie %d (%s–%s, krok %s) z %d | cw/pw OI %s/%s flip %s GEX %s mld$ | gamma: %s' % (
            e['exp'], e['dte'], e['srcl'], e['spx'], e['straddle'], e['straddle'], e['iv'], e['n_win'], *(e['range_spx'] or ['-', '-']), e['step'], e['n_all'],
            e['ctx']['call_wall'], e['ctx']['put_wall'], e['ctx']['flip'], e['ctx']['gex'], e['gamma_src']))
    if o5: print('bc: opt5 serie %s | brak odczytu: %s | EM tygodnia %s (%s) -> zakres ±%.0f pkt, %d strike\'ów' % ([x['lab'] for x in o5['series']], m5['missing'] or '-', m5['week_em'], m5['src'], m5['rng'], len(o5['kg'])))
    if o5: print('bc: coverage ' + '; '.join('%s %s–%s %s' % (e, c['lo'], c['hi'], 'cały łańcuch' if c['full_chain'] else 'WYCINEK') for e, c in sorted((o5.get('coverage') or {}).items()) if c))
    print('bc: ATR5 %.1f (%s), baza %+.2f (%s) -> %s' % (atr5, asrc, basis, bsrc, p))

def cmd_to_chain(A):
    atr5, _ = find_atr5(96.0); basis, _ = find_basis(os.path.abspath(A.site))
    files = pick_files(A.day, A.arch)
    if A.exp not in files: print('brak pliku Barchart dla exp', A.exp); sys.exit(3)
    st, gr, hm, src = files[A.exp]; e = build_exp(st, gr, A.exp, atr5, basis)
    n = (dt.date.fromisoformat(A.exp) - dt.date.fromisoformat(A.day)).days
    dst = os.path.join(A.root, A.day, 'chain_dte%d.json' % n)
    if A.only_if_missing and os.path.exists(dst): print('istnieje (ttechou?) – nie nadpisuję', dst); return
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    J = to_chain_json(e, atr5, includingDte=n); json.dump(J, open(dst + '.tmp', 'w'), ensure_ascii=False); os.replace(dst + '.tmp', dst)
    print('chain:', dst, 'strike\'i', len(J['optionStrikeLevels']), e['srcl'])

def cmd_import(A):
    """Kopiuje świeże CSV z Barchart z Downloads do archiwum z nazwami znormalizowanymi (SPX_exp-<EXP>_<stacked|greeks>_csv_<HHMM>PL.csv)."""
    import shutil
    now = dt.datetime.now(WA); n = 0
    os.makedirs(os.path.join(A.arch, A.day, 'csv'), exist_ok=True)
    for f in sorted(glob.glob(os.path.join(A.downloads, '$spx-*.csv'))):
        m = re.match(r'\$spx-(options|volatility-greeks)-exp-(\d{4}-\d\d-\d\d)-(?:weekly|monthly)-show-all(?:-stacked)?-(\d\d)-(\d\d)-(\d{4})(?: \(\d+\))?\.csv$', os.path.basename(f))
        if not m: continue
        kind = 'greeks' if m.group(1) == 'volatility-greeks' else 'stacked'; exp = m.group(2)
        mt = dt.datetime.fromtimestamp(os.path.getmtime(f), WA)
        if (now - mt).total_seconds() > A.max_age_min * 60: continue
        dst = os.path.join(A.arch, A.day, 'csv', 'SPX_exp-%s_%s_csv_%sPL.csv' % (exp, kind, mt.strftime('%H%M')))
        if os.path.exists(dst): continue
        shutil.copyfile(f, dst); n += 1; print('import:', os.path.basename(f), '->', dst)
    print('import: skopiowano', n); sys.exit(0 if n else 3)

def cmd_parse(A):
    ch, asof, foot = parse_stacked(A.file); ch.pop('_oi_chg_rows', None); ng = merge_greeks(ch, A.greeks) if A.greeks else 0
    print('strike\'i', len(ch), 'zakres', min(ch), max(ch), 'gamma vendor', ng, 'stopka', foot[-1:] , 'asof UTC', asof)

def main():
    ap = argparse.ArgumentParser(); sp = ap.add_subparsers(dest='cmd', required=True)
    b = sp.add_parser('build'); b.add_argument('--day', required=True); b.add_argument('--site', default=SITE0); b.add_argument('--arch', default=ARCH); b.add_argument('--atr5', type=float); b.add_argument('--basis', type=float); b.add_argument('--out'); b.add_argument('--max-exp', type=int, default=0)
    c = sp.add_parser('to-chain'); c.add_argument('--day', required=True); c.add_argument('--exp', required=True); c.add_argument('--root', required=True); c.add_argument('--site', default=SITE0); c.add_argument('--arch', default=ARCH); c.add_argument('--only-if-missing', action='store_true')
    i = sp.add_parser('import'); i.add_argument('--day', required=True); i.add_argument('--downloads', default='/home/box/Downloads'); i.add_argument('--arch', default=ARCH); i.add_argument('--max-age-min', type=int, default=30)
    p = sp.add_parser('parse'); p.add_argument('file'); p.add_argument('greeks', nargs='?')
    A = ap.parse_args(); {'build': cmd_build, 'to-chain': cmd_to_chain, 'parse': cmd_parse, 'import': cmd_import}[A.cmd](A)
if __name__ == '__main__': main()
