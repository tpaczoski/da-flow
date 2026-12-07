# -*- coding: utf-8 -*-
"""DA Flow – porównanie kluczowych poziomów opcji ES (futures) z SPX po przeliczeniu bazą ES−SPX.
Wejście:  ES_<KONTRAKT>_exp-<EXP>_stacked_screen_<HHMM>PL.csv  (odczyt z ekranu Barchart: futures/quotes/<KONTRAKT>/options, Show All)
          kolumny: Strike,Type,Open,High,Low,Last,Change,Bid,Ask,Volume,Open Int,Premium,Time ; stopka:
          'Screen read Barchart.com as of MM-DD-YYYY HH:MM CET; underlying=7225.00; data_asof_ct=13:19'
          oraz SPX z tego samego dnia/czasu (stacked, ta sama data wygaśnięcia) – z archiwum barchart_opcje.
Wyjście:  <arch>/<dzień>/es_cmp.json  (czyta je `barchart_ingest.py build` -> bc_opt.json -> sekcja w oknie EM) + tabela na stdout.
Poziomy:  call wall (max OI call ≥ ceny), put wall (max OI put ≤ ceny), max wolumen call/put, ściana gamma call/put, gamma flip (zero GEX netto),
          EM dół / EM góra (straddle ATM interpolowany do ceny). ES→SPX = strike_ES − baza (baza = cena kontraktu ES − SPX z parytetu SPX, ten sam czas).
Zgodność: |ES→SPX − SPX| ≤ tol_pts (domyślnie 10 pkt = 2 strike'i) dla strike'ów, ≤ 15% EM SPX dla pasma EM. Zgodność ogólna = zgodne/porównywalne (poziomy bez wartości po którejś stronie pomijane).
Uwaga: Barchart podaje dla opcji na futures wolumen i OI z POPRZEDNIEGO dnia – wiersze wolumenowe są orientacyjne (oznaczone 'wol. ES = poprz. dzień').
Użycie: es_compare.py --day YYYY-MM-DD [--exp YYYY-MM-DD] [--tol 10] | --selftest"""
import os, sys, re, json, glob, math, argparse, datetime as dt
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import barchart_ingest as B

def parse_es(path):
    rows, foot = B.read_csv(path); ch = {}
    for r in rows:
        k = B.num(r['Strike']); side = 'c' if r.get('Type', '').strip().lower().startswith('c') else 'p'
        last, bid, ask = B.num(r.get('Last') or r.get('Latest')), B.num(r.get('Bid')), B.num(r.get('Ask'))
        if bid is None and ask is None and last is not None: bid = ask = last           # brak bid/ask na ekranie -> cena ostatnia
        ch.setdefault(k, {'k': k})[side] = dict(bid=bid, ask=ask, mid=(None if bid is None or ask is None else (bid + ask) / 2), last=last,
                                              vol=int(B.num(r.get('Volume')) or 0), oi=int(B.num(r.get('Open Int')) or 0), iv=None, delta=None, gamma=None)
    und = next((float(m.group(1).replace(',', '')) for l in foot for m in [re.search(r'underlying=([\d,\.]+)', l)] if m), None)
    asof = next((B.footer_asof(l) for l in reversed(foot) if B.footer_asof(l)), None)
    return ch, und, asof, foot

def es_levels(ch, und, asof_utc, exp, atr5):
    T = B.T_years(asof_utc, exp)
    rows0 = B.gen_rows(ch, und, T, implied=True); F = B.spot_parity([r for r in rows0 if r['cm'] and r['pm']]) or und
    rows = B.gen_rows(ch, F, T, implied=True); st, iv, _ = B.straddle_at(rows, F); lv = B.levels(rows, F, T, atr5, 0.0)
    return dict(F=F, straddle=st, iv=iv, lv=lv, n=len(rows))

def compare(spx_exp, es, es_price, spx_spot, tol=10.0, tol_em=15.0, atr5=96.0):
    """spx_exp: słownik z bc_opt.json (ctx, lo/hi…); es: wynik es_levels. -> dict do es_cmp.json"""
    base = es_price - spx_spot; cs, le = spx_exp['ctx'], es['lv']; rows = []
    def add(typ, spx, esk, strike=True, note=''):
        conv = None if esk is None else round(esk - base, 1); d = None if (conv is None or spx is None) else round(conv - spx, 1)
        tl = tol if strike else tol_em / 100.0 * (spx_exp['straddle'] or 1)
        rows.append(dict(type=typ + note, spx=spx, es=None if esk is None else round(esk, 1), es_conv=conv, diff=d, agree=None if d is None else abs(d) <= tl))
    add('Call wall (max OI call)', cs['call_wall'], le['call_wall']); add('Put wall (max OI put)', cs['put_wall'], le['put_wall'])
    add('Max wolumen call', cs['max_vol_call'], le['max_vol_call'], note=' · wol. ES = poprz. dzień'); add('Max wolumen put', cs['max_vol_put'], le['max_vol_put'], note=' · wol. ES = poprz. dzień')
    add('Ściana gamma call', cs['call_wall_gamma'], le['call_wall_gamma']); add('Ściana gamma put', cs['put_wall_gamma'], le['put_wall_gamma'])
    add('Gamma flip (zero GEX)', cs['flip'], le['flip'])
    sp = spx_exp['spx']; st = spx_exp['straddle']
    add('EM dół (cena − straddle)', None if st is None else round(sp - st, 1), None if es['straddle'] is None else es['F'] - es['straddle'], strike=False)
    add('EM góra (cena + straddle)', None if st is None else round(sp + st, 1), None if es['straddle'] is None else es['F'] + es['straddle'], strike=False)
    ok = [r for r in rows if r['agree'] is not None]; n = sum(1 for r in ok if r['agree'])
    return dict(rows=rows, agree_n=n, total=len(ok), agree_pct=round(100.0 * n / len(ok), 0) if ok else None, basis_es_spx=round(base, 2), es_price=es_price,
                spx_spot=round(spx_spot, 2), tol_pts=tol, tol_em_pct=tol_em, es_straddle=None if es['straddle'] is None else round(es['straddle'], 2),
                spx_straddle=st, es_iv=None if es['iv'] is None else round(es['iv'], 4))

def pick_es(day, exp=None, arch=B.ARCH):
    best = None
    for dd in (dt.date.fromisoformat(day), dt.date.fromisoformat(day) - dt.timedelta(days=1)):
        for f in glob.glob(os.path.join(arch, dd.isoformat(), '*', 'ES_*_exp-*_stacked_screen_*PL.csv')):
            m = re.match(r'ES_([A-Z0-9]+)_exp-(\d{4}-\d\d-\d\d)_stacked_screen_(\d{4})PL\.csv$', os.path.basename(f))
            if not m: continue
            c, e, hm = m.groups()
            if (exp and e != exp) or e < day: continue
            k = (dd.isoformat(), hm)
            if best is None or k > best[0]: best = (k, f, c, e)
    return best

def run(day, exp=None, tol=10.0, arch=B.ARCH, site=None, es_file=None, es_meta=None, spx_dir_arch=None):
    arch = spx_dir_arch or arch; site = site or os.path.dirname(HERE)
    pk = pick_es(day, exp, arch) if not es_file else es_file
    if not pk: print('es_compare: brak odczytu ES (to wymaga pierwszego odczytu z ekranu)'); sys.exit(3)
    _, f, contract, eexp = pk if not es_file else es_meta
    atr5, _ = B.find_atr5(96.0); basis, _ = B.find_basis(site)
    ch, und, asof_es, foot = parse_es(f)
    spx_files = B.pick_files(day, arch)
    if eexp not in spx_files: print('es_compare: brak SPX dla exp', eexp); sys.exit(3)
    st, gr, hm, src = spx_files[eexp]; X = B.build_exp(st, gr, eexp, atr5, basis)
    if und is None: print('es_compare: stopka bez underlying=…'); sys.exit(1)
    asof_es = (asof_es or X and dt.datetime.now(B.UTC)) - dt.timedelta(minutes=B.DELAY_MIN)
    es = es_levels(ch, und, asof_es, eexp, atr5)
    out = compare(X, es, und, X['spx'], tol=tol, atr5=atr5)
    out.update(contract=contract, exp=eexp, asof_pl=asof_es.astimezone(B.WA).strftime('%H:%M'), src='ekran Barchart, ES ' + contract, file=os.path.basename(f))
    p = os.path.join(arch, day, 'es_cmp.json'); json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('ES %s %s | baza ES−SPX %+.2f | zgodność %s/%s = %s%%' % (contract, eexp, out['basis_es_spx'], out['agree_n'], out['total'], out['agree_pct']))
    print('%-34s %9s %9s %9s %8s %s' % ('poziom', 'SPX', 'ES', 'ES→SPX', 'różn.', 'zgodny'))
    for r in out['rows']: print('%-34s %9s %9s %9s %8s %s' % (r['type'][:34], r['spx'], r['es'], r['es_conv'], r['diff'], {True: 'tak', False: 'nie', None: '–'}[r['agree']]))
    print('->', p); return out

def selftest():
    """Test hydrauliki NA DANYCH SYNTETYCZNYCH: ES = SPX 0DTE przesunięty o +6,4 pkt + szum – NIE jest to wynik rynkowy."""
    import tempfile, random, shutil, csv
    random.seed(7); tmp = tempfile.mkdtemp(); day = '2026-12-07'; base = 6.4
    os.makedirs(os.path.join(tmp, day, 'csv')); os.makedirs(os.path.join(tmp, day, 'screen'))
    src = os.path.join(B.ARCH, day, 'csv', 'SPX_exp-2026-12-07_stacked_csv_2024PL.csv'); shutil.copy(src, os.path.join(tmp, day, 'csv'))
    rows, foot = B.read_csv(src)
    with open(os.path.join(tmp, day, 'screen', 'ES_ESZ26_exp-2026-12-07_stacked_screen_2030PL.csv'), 'w', newline='') as f:
        w = csv.writer(f); w.writerow('Strike,Type,Open,High,Low,Last,Change,Bid,Ask,Volume,Open Int,Premium,Time'.split(','))
        for r in rows:
            k = B.num(r['Strike']) + base
            if abs(k - 7214) > 400: continue
            ks = round(k / 5) * 5; sh = random.choice([0, 0, 0, 5, -5])
            bid, ask = B.num(r['Bid']), B.num(r['Ask']); n = lambda v: v * (1 + random.uniform(-.03, .03)) if v else v
            w.writerow(['%.2f' % (ks + sh), r['Type'][0] + ('' if True else ''), '', '', '', B.num(r['Latest']) or '', '', bid or '', ask or '', int((B.num(r['Volume']) or 0) * 0.4), int((B.num(r['Open Int']) or 0) * 2.2 + random.randint(0, 40)), '', ''])
        w.writerow(['Screen read Barchart.com as of 12-07-2026 20:30 CET; underlying=%.2f; data_asof_ct=13:15' % (7213.8 + base)])
    B.ARCH = tmp
    pk = pick_es(day, None, tmp); print('SELFTEST (dane syntetyczne, plumbing):', pk[1])
    run(day, arch=tmp, spx_dir_arch=tmp)
    print('selftest wynik w', tmp)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--day'); ap.add_argument('--exp'); ap.add_argument('--tol', type=float, default=10.0); ap.add_argument('--selftest', action='store_true'); A = ap.parse_args()
    if A.selftest: selftest()
    else: run(A.day, A.exp, A.tol)
if __name__ == '__main__': main()
