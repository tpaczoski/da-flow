# -*- coding: utf-8 -*-
"""DA Flow – Expected Move / opcje NA ŻYWO z zrzutów Option Edge 0DTE (theta_hist/api_raw_live/day_<D>*.json).

Co robi (tylko odczyt zrzutów + zapis JEDNEGO małego pliku data/em_live.json; nic więcej nie rusza):
  * bierze najnowszy dobry zrzut 0DTE SPX (co 15 min, opóźnienie OE ~15 min), filtr jakości jak w gen_intra_live.py,
  * liczy model Blacka-Scholesa z IV (OE nie daje bid/ask ani GEX): GEX netto, flip, ściany, RR 25Δ, P/C, profil strike'ów,
  * EM „teraz”: 1σ do zamknięcia kasowego z IV ATM (jak kroki opt0 w build_opt_levels) i „straddle” = 0,798·σ,
  * bazę US500 − SPX bierze z minutowych świec live/US500_live.json (mediana ostatnich zrzutów), a gdy ich brak – z wpisu sesji,
  * zwraca też kroki `steps` (format opt0.steps z build_opt_levels) – do linii „Opcje w czasie” na wykresie głównym.
Użycie:  em_live.py --site <katalog witryny> [--date YYYY-MM-DD] [--out data/em_live.json] [--upto HH:MM_PL] [--dry]
Moduł:   from em_live import oe_steps, build_live
Kody wyjścia: 0 ok, 3 brak użytecznych zrzutów (np. przed 16:00 PL), 1 błąd.
Przybliżenie: wartości bezwzględne GEX orientacyjne (jak w oknie przepływu 0DTE); poziomy i znaki zgodne z dostawcą. Opis, nie sygnał."""
import os, sys, re, json, math, glob, argparse, statistics, datetime as dt
from zoneinfo import ZoneInfo
NY, WA, UTC = ZoneInfo('America/New_York'), ZoneInfo('Europe/Warsaw'), ZoneInfo('UTC')
RAW_DIR = os.environ.get('OE_LIVE_RAW', '/workspace/raporty/theta_hist/api_raw_live')
MIN_IV, EDGE = 0.5, 2
Nn = lambda x: 0.5 * math.erfc(-x / math.sqrt(2)); npdf = lambda x: math.exp(-x * x / 2) / math.sqrt(2 * math.pi)
r1 = lambda v: None if v is None else round(v, 1)

def greeks(S, K, iv, T, call):
    if not iv or iv <= 0 or T <= 0: return (1.0 if (S > K) == call else 0.0) * (1 if call else -1), 0.0
    d1 = (math.log(S / K) + 0.5 * iv * iv * T) / (iv * math.sqrt(T)); g = npdf(d1) / (S * iv * math.sqrt(T))
    return (Nn(d1) if call else Nn(d1) - 1), g

def load_raw(D, raw_dir=None):
    """Suma zrzutów ze wszystkich plików day_<D>*.json (pliki są kumulatywne; przy powtórce wygrywa nowszy fetched_at)."""
    best = {}
    for f in sorted(glob.glob(os.path.join(raw_dir or RAW_DIR, 'day_%s*.json' % D))):
        try: J = json.load(open(f))
        except Exception: continue
        if J.get('date') != D: continue
        fa = J.get('fetched_at') or ''
        for s in J.get('snapshots') or []:
            if not s.get('dateTime') or s.get('time_us') == '15:59': continue
            k = s['dateTime']
            if k not in best or fa >= best[k][0]: best[k] = (fa, s)
    return [best[k][1] for k in sorted(best)], len(best)

def quality(s):
    k = s.get('strikes') or []; n = len(k)
    if s.get('price') is None or not n: return 'pusty'
    if not any(x.get('call_iv') or x.get('put_iv') for x in k): return 'bez IV'
    ks = sorted(x['strike'] for x in k); p = float(s['price']); st = (ks[1] - ks[0]) if n > 1 else 5
    ci = sum(1 for x in k if x.get('call_iv')); pi = sum(1 for x in k if x.get('put_iv'))
    if ci < MIN_IV * n or pi < MIN_IV * n: return 'IV %d/%d C, %d/%d P' % (ci, n, pi, n)
    if p < ks[0] + EDGE * st or p > ks[-1] - EDGE * st: return 'cena przy krawedzi okna'
    return None

def atm_iv(S, rows):
    L = sorted(rows, key=lambda x: x['strike'])
    def iv_of(x):
        v = [y for y in (x.get('call_iv'), x.get('put_iv')) if y and y > 0]; return sum(v) / len(v) if v else None
    lo = [x for x in L if x['strike'] <= S and iv_of(x)]; hi = [x for x in L if x['strike'] >= S and iv_of(x)]
    if lo and hi:
        a, b = lo[-1], hi[0]
        if a['strike'] == b['strike']: return iv_of(a)
        w = (S - a['strike']) / (b['strike'] - a['strike']); return iv_of(a) * (1 - w) + iv_of(b) * w
    x = (lo or hi or [None])[-1 if lo else 0]; return iv_of(x) if x else None

def analyse(S, rows, Tg, sigma_T):
    """Poziomy i GEX z jednego zrzutu. Tg = czas do zamknięcia w latach (kalendarzowo – jak gen_intra_live), sigma_T – w czasie sesyjnym (jak opt_0dte)."""
    L = sorted(rows, key=lambda x: x['strike']); cum = 0.0; flip = None; prev = None; e = []
    gc = gp = vc = vp = oc = op = 0.0; cd = pd_ = 0.0
    for x in L:
        K = x['strike']; dcl, gcl = greeks(S, K, x.get('call_iv'), Tg, True); dpt, gpt = greeks(S, K, x.get('put_iv'), Tg, False)
        cg = gcl * x['call_oi'] * S * S; pg = -gpt * x['put_oi'] * S * S; cgd = gcl * dcl * x['call_oi']; pgd = gpt * dpt * x['put_oi']
        e.append(dict(k=K, cg=cg, pg=pg, cgd=cgd, pgd=pgd, dc=dcl, dp=dpt, ci=x.get('call_iv') or 0, pi=x.get('put_iv') or 0, cv=x['call_vol'], pv=x['put_vol'], co=x['call_oi'], po=x['put_oi']))
        gc += cg; gp += pg; vc += x['call_vol']; vp += x['put_vol']; oc += x['call_oi']; op += x['put_oi']
        cd += x['call_vol'] * abs(dcl); pd_ += x['put_vol'] * abs(dpt); cum += cg + pg
        if prev is not None and (cum > 0) - (cum < 0) != (prev > 0) - (prev < 0) and flip is None: flip = K
        prev = cum
    top = lambda key, n=3, rev=True: [t['k'] for t in sorted(e, key=lambda t: t[key], reverse=rev)[:n]]
    arg = lambda key, sgn=1: max(e, key=lambda t: sgn * t[key])['k']
    # RR/BF 25Δ
    cs = [t for t in e if t['ci'] > 0]; ps = [t for t in e if t['pi'] > 0]
    kc = min(cs, key=lambda t: abs(t['dc'] - 0.25)) if cs else None; kp = min(ps, key=lambda t: abs(t['dp'] + 0.25)) if ps else None
    iv = atm_iv(S, rows); rr = bf = None; k25 = None
    if kc and kp and iv:
        rr = round((kp['pi'] - kc['ci']) * 100, 2); bf = round((kp['pi'] + kc['ci']) / 2 * 100 - iv * 100, 2); k25 = [kp['k'], kc['k']]
    sig = S * iv * math.sqrt(sigma_T) if iv else None
    return dict(gex=(gc + gp) / 1e9, flip=flip, cw=arg('cg'), pw=arg('pg', -1), cw_oi=arg('co'), pw_oi=arg('po'), dcw=arg('cgd'), dpw=arg('pgd'), vcw=arg('cv'), vpw=arg('pv'),
                walls_put=top('pg', 3, False), walls_gpos=top('cg'), oi_call=top('co'), oi_put=top('po'), vc=vc, vp=vp, oc=oc, op=op, iv=iv, sig=sig, rr=rr, bf=bf, k25=k25,
                prof=[[t['k'], int(t['cv']), int(t['pv']), int(t['co']), int(t['po'])] for t in sorted(e, key=lambda t: t['k'])], kmin=L[0]['strike'], kmax=L[-1]['strike'])

def us500_basis(live_path, snaps):
    """Baza US500 − SPX: mediana (zamknięcie świecy M1 US500 o czasie zrzutu − cena SPX zrzutu) z ostatnich zrzutów."""
    try: bars = json.load(open(live_path)).get('bars') or []
    except Exception: return None, None
    by = {b['t']: b['c'] for b in bars}; d = []
    for s in snaps[-6:]:
        t = dt.datetime.fromisoformat(s['dateTime'].replace('Z', '+00:00')).astimezone(UTC).strftime('%Y-%m-%dT%H:%M:00Z')
        if t in by: d.append(by[t] - float(s['price']))
    return (round(statistics.median(d), 2), len(d)) if d else (None, 0)

def build_live(D, site, raw_dir=None, upto=None, session_basis=None):
    snaps, n_all = load_raw(D, raw_dir); skipped = []; good = []
    for s in snaps:
        t = dt.datetime.fromisoformat(s['dateTime'].replace('Z', '+00:00'))
        if upto and t.astimezone(WA).strftime('%H:%M') > upto: continue
        b = quality(s)
        if b: skipped.append('%s PL pominięty: %s' % (t.astimezone(WA).strftime('%H:%M'), b)); continue
        good.append((t, s))
    if not good: return None
    basis, nb = us500_basis(os.path.join(site, 'live', 'US500_live.json'), [s for _, s in good]); bsrc = 'US500 M1 − SPX (mediana %d zrzutów)' % nb if basis is not None else None
    if basis is None: basis, bsrc = (session_basis or 0.0), 'baza z wpisu sesji (brak świec M1 o czasie zrzutów)'
    closeNY = dt.datetime.fromisoformat(D + 'T16:00:00').replace(tzinfo=NY); steps = []; last = None
    for t, s in good:
        S = float(s['price']); left = max(1.0, (closeNY - t).total_seconds() / 60)
        a = analyse(S, s['strikes'], left / 525600, left / (390 * 252)); tp = t.astimezone(WA)
        st = dict(t=tp.strftime('%H:%M'), S=r1(S + basis), em=r1(a['sig']), emH=r1(S + a['sig'] + basis) if a['sig'] else None, emL=r1(S - a['sig'] + basis) if a['sig'] else None,
                  cw=r1(a['cw_oi'] + basis), pw=r1(a['pw_oi'] + basis), vc=r1(a['vcw'] + basis), vp=r1(a['vpw'] + basis), tc1=r1(a['dcw'] + basis), tp1=r1(a['dpw'] + basis), src='OE 0DTE day_%s' % D)
        steps.append(st); last = (t, s, a, S, left)
    t, s, a, S, left = last; tp = t.astimezone(WA)
    # EM wiersza „teraz”: czas KALENDARZOWY do zamknięcia (IV 0DTE jest kalendarzowa; kontrola: straddle Barchart 17,6 pkt przy 111 min do zamknięcia). Kroki `steps` zostają w czasie sesyjnym jak archiwalne opt0.
    sig_cal = S * a['iv'] * math.sqrt(left / 525600) if a['iv'] else None; fx = sig_cal * 0.7979 if sig_cal else None
    iv = a['iv']; ref = S + basis; dm = '%d.%02d' % (int(D[8:]), int(D[5:7]))
    row = dict(dte=0, lab='teraz %s %s PL · OE 0DTE, model z IV' % (dm, tp.strftime('%H:%M')), exp=dm, asof='%s %s' % (dm, tp.strftime('%H:%M')), hrs=round(left / 60, 2), spx=r1(S), straddle=round(fx, 2) if fx else None,
               iv=round(iv, 4) if iv else None, em=r1(fx), em_iv=r1(sig_cal), pct=round(100 * fx / S, 2) if fx else None, ref=r1(ref), lo=r1(ref - fx) if fx else None, hi=r1(ref + fx) if fx else None, src='theta_hist/api_raw_live/day_%s' % D)
    pcr = round(a['vp'] / a['vc'], 2) if a['vc'] else None
    ctx = dict(gex=round(a['gex'], 3), flip=a['flip'], flips=[a['flip']] if a['flip'] is not None else [], walls_put=a['walls_put'], walls_gpos=a['walls_gpos'], oi_call=a['oi_call'], oi_put=a['oi_put'],
               call_wall=a['cw'], put_wall=a['pw'], rr25=a['rr'], bf25=a['bf'], k25=a['k25'], atm_iv=round(iv * 100, 2) if iv else None, pcr_vol=pcr, pcr_oi=round(a['op'] / a['oc'], 2) if a['oc'] else None,
               vol=[int(a['vc']), int(a['vp'])], exp=dm, window=True)
    return dict(gen=dt.datetime.now(WA).isoformat(timespec='seconds'), day=D, snap_pl=tp.strftime('%H:%M'), snap_utc=t.astimezone(UTC).strftime('%Y-%m-%dT%H:%MZ'), n_snaps=len(good), n_raw=n_all,
                basis=basis, basis_src=bsrc, spx=r1(S), row=row, ctx=ctx, prof=a['prof'], steps=steps, skipped=skipped,
                nota='Odczyt w trakcie sesji z Option Edge (opóźnienie ~15 min), 24 strike\'i wokół ceny. Bez bid/ask i bez GEX dostawcy: straddle, gamma i GEX z modelu Blacka-Scholesa z IV (przybliżenie – poziomy i znaki jak u dostawcy, wartości bezwzględne orientacyjne). '
                     'EM „teraz” = 1σ do zamknięcia kasowego z IV ATM, czas kalendarzowy (straddle ≈ 0,798·σ). Opis, nie sygnał.')

def oe_steps(D, site, basis=None, raw_dir=None):
    """Dla build_opt_levels: lista kroków opt0.steps z zrzutów OE (albo [])."""
    try: r = build_live(D, site, raw_dir, session_basis=basis)
    except Exception: return []
    return r['steps'] if r else []

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--site', default=os.path.dirname(os.path.abspath(__file__)) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')) else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    ap.add_argument('--date'); ap.add_argument('--out'); ap.add_argument('--upto'); ap.add_argument('--raw-dir'); ap.add_argument('--dry', action='store_true'); A = ap.parse_args()
    site = os.path.abspath(A.site); D = A.date or dt.datetime.now(NY).strftime('%Y-%m-%d'); out = A.out or os.path.join(site, 'data', 'em_live.json')
    sb = None
    try: sb = json.load(open(os.path.join(site, 'data', 'US500_opt.json')))['sessions'].get(D, {}).get('opt0', {}).get('basis')
    except Exception: pass
    r = build_live(D, site, A.raw_dir, A.upto, sb)
    if not r: print('em_live: brak użytecznych zrzutów dla', D); sys.exit(3)
    if A.dry: print(json.dumps({k: v for k, v in r.items() if k not in ('prof', 'steps')}, ensure_ascii=False, indent=1)); sys.exit(0)
    tmp = out + '.tmp'; json.dump(r, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); os.replace(tmp, out)
    print('em_live: %s zrzutów %d (ost. %s PL), EM ±%s, GEX %s, flip %s, baza %s -> %s' % (D, r['n_snaps'], r['snap_pl'], r['row']['em'], r['ctx']['gex'], r['ctx']['flip'], r['basis'], out))
if __name__ == '__main__': main()
