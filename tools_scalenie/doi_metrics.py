# -*- coding: utf-8 -*-
"""Metryki ΔOI (zakładka „Zmiany OI”) + historia dzienna data/doi_hist.json. Moduł pomocniczy dla barchart_ingest.py.
Liczone z PEŁNEGO łańcucha z pliku stacked Barchart (wszystkie strike'i w pliku, nie tylko siatka okna kg ani ±200 pkt).
Opis pozycjonowania, nie sygnał."""
import os, re, glob, json, math, datetime as dt

def _prev_td(iso):
    d = dt.date.fromisoformat(iso) - dt.timedelta(days=1)
    while d.weekday() >= 5: d -= dt.timedelta(days=1)
    return d.isoformat()

def _next_td(iso):
    d = dt.date.fromisoformat(iso) + dt.timedelta(days=1)
    while d.weekday() >= 5: d += dt.timedelta(days=1)
    return d.isoformat()

def file_stamp(bi, path):
    """Czas odczytu (PL) z folderu dnia + HHMM w nazwie; fallback mtime."""
    m = re.search(r'/(\d{4}-\d\d-\d\d)/[^/]+/[^/]*_(\d{4})PL\.csv$', path)
    if m: return dt.datetime.fromisoformat(m.group(1) + 'T' + m.group(2)[:2] + ':' + m.group(2)[2:]).replace(tzinfo=bi.WA)
    return dt.datetime.fromtimestamp(os.path.getmtime(path), bi.WA)

def chain_of(bi, path):
    ch = bi.parse_stacked(path)[0]; ch.pop('_oi_chg_rows', None); return ch

def oi_updated(bi, path, exp, arch):
    """Czy OI w pliku jest już PO rozliczeniu sesji dnia odczytu? Porównanie z wcześniejszym odczytem tego samego wygaśnięcia
    (dzień odczytu i kilka dni wstecz). Zwraca (True/False/None, plik odniesienia)."""
    t = file_stamp(bi, path); cur = chain_of(bi, path)
    cands = []
    for f in glob.glob(os.path.join(arch, '*', '*', 'SPX_exp-%s_stacked_*_*PL.csv' % exp)):
        if os.path.abspath(f) == os.path.abspath(path): continue
        tf = file_stamp(bi, f)
        if tf < t: cands.append((tf, f))
    for tf, f in sorted(cands, reverse=True):
        prev = chain_of(bi, f)
        ks = set(prev) & set(cur)
        if len(ks) < 20: continue   # np. wycinek 100 strike'ów – porównanie niemiarodajne tylko gdy mało wspólnych
        diff = sum(1 for k in ks for sd in 'cp' if (prev[k].get(sd) or {}).get('oi', 0) != (cur[k].get(sd) or {}).get('oi', 0))
        if diff == 0: return False, f
        eq = sum(1 for k in ks for sd in 'cp' if (cur[k].get(sd) or {}).get('oi', 0) - (prev[k].get(sd) or {}).get('oi', 0) == int((cur[k].get(sd) or {}).get('oichg') or 0))
        if eq >= 0.9 * 2 * len(ks) or diff >= 0.2 * 2 * len(ks): return True, f
        return None, f
    return None, None

def snapshot_time(bi, path):
    """Rzeczywisty czas odczytu PL: ze stopki ('as of MM-DD-YYYY hh:mm[am|pm] TZ'), inaczej folder + HHMM z nazwy."""
    try:
        rows, foot = bi.read_csv(path)
        t = next((bi.footer_asof(l) for l in reversed(foot) if bi.footer_asof(l)), None)
        if t: return t.astimezone(bi.WA)
    except Exception: pass
    return file_stamp(bi, path)

def _files(arch, exp):
    return glob.glob(os.path.join(arch, '*', '*', 'SPX_exp-%s_stacked_*_*PL.csv' % exp))

def _cmp(prev, cur):
    ks = set(prev) & set(cur)
    if len(ks) < 20: return None
    diff = sum(1 for k in ks for sd in 'cp' if (prev[k].get(sd) or {}).get('oi', 0) != (cur[k].get(sd) or {}).get('oi', 0))
    if diff == 0: return False
    eq = sum(1 for k in ks for sd in 'cp' if (cur[k].get(sd) or {}).get('oi', 0) - (prev[k].get(sd) or {}).get('oi', 0) == int((cur[k].get(sd) or {}).get('oichg') or 0))
    if eq >= 0.9 * 2 * len(ks) or diff >= 0.2 * 2 * len(ks): return True
    return None

def session_of(bi, path, exp, arch, _depth=0, t_override=None):
    """Sesja, po której rozliczono OI (kolumna „OI Chg”) w danym odczycie.
    1) OI bez zmian względem poprzedniego odczytu -> ta sama sesja co tamten odczyt.
    2) OI zmienione -> rozliczenie ostatniej zakończonej sesji: odczyt od 18:00 PL = sesja tego dnia; wcześniej = poprzedni dzień handlowy.
    3) Brak wcześniejszego odczytu -> sprawdzenie w przód: jeśli następny odczyt następnego dnia handlowego (rano/po południu) ma to samo OI,
       wieczorny odczyt NIE był jeszcze po rozliczeniu -> poprzedni dzień handlowy; jeśli ma inne OI -> był po rozliczeniu.
    Zwraca (sesja, opis)."""
    t = t_override or snapshot_time(bi, path); D = t.date().isoformat(); cur = chain_of(bi, path)
    evening = t.hour >= 18 and t.weekday() < 5
    settle = (lambda: D if evening else _prev_td(D))
    prevs = sorted(((snapshot_time(bi, f), f) for f in _files(arch, exp) if os.path.abspath(f) != os.path.abspath(path)), key=lambda x: x[0])
    for tf, f in reversed([x for x in prevs if x[0] < t]):
        c = _cmp(chain_of(bi, f), cur)
        if c is None: continue
        if c is False and _depth < 12:
            s = session_of(bi, f, exp, arch, _depth + 1)[0]; return s, 'OI bez zmian vs ' + os.path.basename(f)
        return settle(), 'OI zmienione vs ' + os.path.basename(f)
    # brak wcześniejszego odniesienia: w przód
    nd = _next_td(D)
    if exp <= D:   # seria wygasła – brak późniejszych odczytów tej serii: porównaj inne serie z tego samego odczytu (ten sam dzień i HHMM w nazwie)
        tag = os.path.basename(path).rsplit('_', 1)[-1]; ddir = os.path.dirname(path)
        votes = []
        for g in glob.glob(os.path.join(ddir, 'SPX_exp-*_stacked_*_' + tag)):
            mg = re.search(r'exp-(\d{4}-\d\d-\d\d)', g)
            if not mg or mg.group(1) == exp or mg.group(1) <= D: continue
            votes.append(session_of(bi, g, mg.group(1), arch, _depth + 1)[0])
        if votes: return max(set(votes), key=votes.count), 'seria wygasła – sesja wg innych serii z tego samego odczytu'
    for tf, f in [x for x in prevs if x[0] > t]:
        if tf.date().isoformat() < nd: continue
        if tf.date().isoformat() > nd or tf.hour >= 18: break
        c = _cmp(cur, chain_of(bi, f))
        if c is False: return _prev_td(D) if evening or t.weekday() >= 5 else _prev_td(D), 'brak wcześniejszego; następny dzień to samo OI (' + os.path.basename(f) + ') -> przed rozliczeniem'
        if c is True: return settle(), 'brak wcześniejszego; następny dzień inne OI'
    if t.weekday() >= 5: return _prev_td(D), 'weekend'
    return (D if evening else _prev_td(D)), 'brak odniesienia – reguła czasowa'

def _bs_delta(bi, S, K, iv, T, call):
    if not iv or iv <= 0 or T <= 0: return (1.0 if S > K else 0.0) if call else (-1.0 if S < K else 0.0)
    d1 = (math.log(S / K) + 0.5 * iv * iv * T) / (iv * math.sqrt(T)); return bi.Nn(d1) if call else bi.Nn(d1) - 1

def series_rows(bi, stacked, greeks, exp, atr5=150.0):
    """Wiersze pełnego łańcucha (build_exp: gamma vendor z greeks albo model BS z IV OTM) + poprawka delty.
    Barchart podaje dla putów ITM deltę 0,0000 i IV 0% -> delta liczona z modelu BS (IV OTM, T kalendarzowe jak w build_exp). Zwraca (rows, spot, info)."""
    e = bi.build_exp(stacked, greeks, exp, atr5, 0.0)
    spot = e['spx']; T = e['T_h'] / 8760.0; fixed = 0; nog = 0
    rows = []
    for r in e['rows']:
        r = dict(r)
        iv = r.get('iv_otm')
        pd = r.get('p_delta')
        if pd is None or (pd == 0 and r['k'] > spot):
            r['p_delta'] = _bs_delta(bi, spot, r['k'], iv, T, False); fixed += 1
        cd = r.get('c_delta')
        if cd is None or (cd == 0 and r['k'] < spot):
            r['c_delta'] = _bs_delta(bi, spot, r['k'], iv, T, True); fixed += 1
        rows.append(r)
    return rows, spot, dict(gamma_src=e['gamma_src'], delta_fixed=fixed, T_h=e['T_h'], asof_day=e['asof_day'], asof_pl=e['asof_pl'])

def _r(v, n=4):
    return None if v is None or (isinstance(v, float) and not math.isfinite(v)) else round(v, n)

def metrics(rows, spot, mult=100):
    """Metryki dla jednej serii (lista wierszy pełnego łańcucha) – albo dla Σ (wiersze z polem '_S' = spot serii)."""
    dc = sum(r['c_oichg'] for r in rows); dp = sum(r['p_oichg'] for r in rows)
    oc = sum(r['c_oi'] for r in rows); op = sum(r['p_oi'] for r in rows)
    vc = sum(r['c_vol'] for r in rows); vp = sum(r['p_vol'] for r in rows)
    pos_c = sum(max(0, r['c_oichg']) for r in rows); pos_p = sum(max(0, r['p_oichg']) for r in rows)
    m = dict(dc=dc, dp=dp, oc=oc, op=op, bc=oc - dc, bp=op - dp, vc=vc, vp=vp)
    den = dc + dp
    m['cs_new'] = _r(dc / den) if den > 0 else None                       # udział call w NOWYM OI netto; None gdy netto ΔOI ≤ 0
    m['cs_pos'] = _r(pos_c / (pos_c + pos_p)) if pos_c + pos_p > 0 else None   # udział call w przyrostach (tylko dodatnie ΔOI)
    m['cs_oi'] = _r(oc / (oc + op)) if oc + op > 0 else None               # udział call w całym OI po zmianie
    m['pc0'] = _r(m['bp'] / m['bc']) if m['bc'] > 0 else None
    m['pc1'] = _r(op / oc) if oc > 0 else None
    m['pcr'] = _r(m['pc1'] / m['pc0']) if m['pc0'] and m['pc1'] else None   # zmiana P/C jako iloraz po/przed
    dl = sum(r['c_oichg'] * (r.get('c_delta') or 0) + r['p_oichg'] * (r.get('p_delta') or 0) for r in rows)
    m['dlt'] = round(dl * mult)                                             # SPX-equivalent: kontrakty × delta × 100
    m['dlt_usd_bn'] = _r(dl * mult * spot / 1e9, 3)
    m['dlt_c'] = round(sum(r['c_oichg'] * (r.get('c_delta') or 0) for r in rows) * mult)
    m['dlt_p'] = round(sum(r['p_oichg'] * (r.get('p_delta') or 0) for r in rows) * mult)
    g = 0.0
    for r in rows:
        S = r.get('_S', spot); g += (r['c_oichg'] * (r.get('c_gamma') or 0) - r['p_oichg'] * (r.get('p_gamma') or 0)) * S * S / 1e9
    m['dgex'] = _r(g, 3)                                                    # mld $ / 1% (jak GEX na stronie), znak: call +, put −
    m['dv_c'] = _r(dc / vc) if vc else None; m['dv_p'] = _r(dp / vp) if vp else None; m['dv'] = _r(den / (vc + vp)) if vc + vp else None
    by = {}; agg = {}
    for r in rows:
        a = by.setdefault(r['k'], 0); by[r['k']] = a + abs(r['c_oichg']) + abs(r['p_oichg'])
        q = agg.setdefault(r['k'], [r['k'], 0, 0, 0, 0]); q[1] += r['c_oichg']; q[2] += r['p_oichg']; q[3] += r['c_vol']; q[4] += r['p_vol']
    tot = sum(by.values()); srt = sorted(by.values(), reverse=True)
    m['top3'] = _r(sum(srt[:3]) / tot) if tot else None; m['top5'] = _r(sum(srt[:5]) / tot) if tot else None
    for sd, key, dk in (('c', 'c_oichg', 'c'), ('p', 'p_oichg', 'p')):
        w = sum(abs(r[key]) for r in rows)
        m['dist_' + dk] = _r(sum(abs(r[key]) * abs(r['k'] - r.get('_S', spot)) for r in rows) / w, 1) if w else None
        wa = sum(abs(r[key]) for r in rows if r['k'] > r.get('_S', spot)); wb = sum(abs(r[key]) for r in rows if r['k'] < r.get('_S', spot))
        m['above_' + dk] = _r(wa / w) if w else None; m['below_' + dk] = _r(wb / w) if w else None
    # ΔOI/wolumen wg strike – 5 największych |ΔOI| (do tabelki)
    top = sorted(agg.values(), key=lambda q: -(abs(q[1]) + abs(q[2])))[:5]
    m['top'] = [list(q) for q in top]
    m['n'] = len(rows); m['klo'] = min(r['k'] for r in rows) if rows else None; m['khi'] = max(r['k'] for r in rows) if rows else None
    return m

def sum_metrics(per):
    """Σ: wiersze wszystkich serii razem (każdy z własnym spotem serii _S)."""
    rows = []; 
    for exp, (rr, sp) in per.items():
        for r in rr: q = dict(r); q['_S'] = sp; rows.append(q)
    if not rows: return None
    sp = sum(sp for _, sp in per.values()) / len(per)
    m = metrics(rows, sp); m['nexps'] = len(per); return m

ZKEYS = ['dc', 'dp', 'cs_pos', 'pc1', 'dlt', 'dgex', 'dv', 'top3', 'dist_c', 'dist_p']

def zscores(hist_sessions, sess, key, cur, min_n=10):
    """z = (x − średnia z poprzednich sesji) / odch. std; tylko gdy ≥ min_n poprzednich sesji z wartością. Dla serii: historia tej samej serii
    (ten sam termin wygaśnięcia); dla Σ: historia Σ."""
    out = {'n': 0}
    vals = {k: [] for k in ZKEYS}
    for s, rec in sorted(hist_sessions.items()):
        if s >= sess: continue
        mm = (rec.get('sum') if key == 'sum' else (rec.get('series') or {}).get(key))
        if not mm or mm.get('partial'): continue
        out['n'] += 1
        for k in ZKEYS:
            if mm.get(k) is not None: vals[k].append(mm[k])
    out['z'] = {}
    for k in ZKEYS:
        v = vals[k]
        if len(v) >= min_n and cur.get(k) is not None:
            mu = sum(v) / len(v); sd = math.sqrt(sum((x - mu) ** 2 for x in v) / (len(v) - 1))
            out['z'][k] = _r((cur[k] - mu) / sd, 2) if sd > 0 else None
    out['nz'] = {k: len(v) for k, v in vals.items()}
    return out

def greeks_for(bi, stacked, exp):
    d = os.path.dirname(stacked); hm = os.path.basename(stacked).rsplit('_', 1)[-1][:4]
    best = None
    for g in glob.glob(os.path.join(d, 'SPX_exp-%s_greeks_*_*PL.csv' % exp)):
        h2 = os.path.basename(g).rsplit('_', 1)[-1][:4]
        dd = abs(int(h2[:2]) * 60 + int(h2[2:]) - (int(hm[:2]) * 60 + int(hm[2:])))
        if dd <= 30 and (best is None or dd < best[0]): best = (dd, g)
    return best[1] if best else None

def find_src(arch, src_file, upto_day, back=6):
    if not src_file: return None
    name = src_file.split(' + ')[0].strip(); d0 = dt.date.fromisoformat(upto_day)
    for i in range(back + 1):
        dd = (d0 - dt.timedelta(days=i)).isoformat()
        for sub in ('screen', 'csv'):
            f = os.path.join(arch, dd, sub, name)
            if os.path.exists(f): return f
    return None

def is_partial(rows, spot):
    ks = [r['k'] for r in rows]
    return not (ks and ks[0] <= 0.75 * spot and ks[-1] >= 1.20 * spot)   # 18.12 ma limit 1000 wierszy (3200–8350 ≈ 0,46–1,21 × SPX)

NOV = [  # starsze eksporty Barchart spoza archiwum rutyn (czas ze stopki); sesja ustalona z daty pobrania
]

def backfill(bi, arch, extra=()):
    """Historia z archiwum: dla każdej (sesja rozliczenia, wygaśnięcie) najpóźniejszy pełny odczyt. Zwraca dict sesji."""
    files = sorted(glob.glob(os.path.join(arch, '*', '*', 'SPX_exp-*_stacked_*_*PL.csv')), key=lambda f: snapshot_time(bi, f))
    pick = {}   # (sess, exp) -> (time, file)
    notes = {}
    for f in files:
        m = re.search(r'exp-(\d{4}-\d\d-\d\d)', f); exp = m.group(1)
        try: s, why = session_of(bi, f, exp, arch)
        except Exception as ex: continue
        if exp < s: continue   # seria wygasła przed sesją
        t = snapshot_time(bi, f)
        k = (s, exp)
        if k not in pick or t >= pick[k][0]: pick[k] = (t, f); notes[k] = why
    for (s, exp, f) in extra:
        pick[(s, exp)] = (snapshot_time(bi, f), f); notes[(s, exp)] = 'eksport spoza archiwum rutyn'
    out = {}
    cache = {}
    for (s, exp), (t, f) in sorted(pick.items()):
        try:
            rows, spot, info = series_rows(bi, f, greeks_for(bi, f, exp), exp)
        except Exception as ex:
            print('doi_hist: pominięto', f, repr(ex)); continue
        m = metrics(rows, spot); m['src'] = os.path.basename(f); m['read'] = t.strftime('%Y-%m-%d %H:%M'); m['spot'] = spot
        m['partial'] = is_partial(rows, spot); m['gamma'] = info['gamma_src']; m['delta_fix'] = info['delta_fixed']
        cache[(s, exp)] = (rows, spot)
        out.setdefault(s, {'series': {}, 'files': {}})['series'][exp] = m
        out[s]['files'][exp] = os.path.relpath(f, arch) if f.startswith(arch) else f
    for s, rec in out.items():
        per = {e: cache[(s, e)] for e in rec['series'] if not rec['series'][e]['partial']}
        rec['sum'] = sum_metrics(per) if per else None
        if rec['sum']: rec['sum']['exps'] = sorted(per)
        sps = [v['spot'] for v in rec['series'].values()]; rec['spot'] = round(sum(sps) / len(sps), 2) if sps else None
    return out

def current_record(bi, out, arch, day):
    """Bieżąca publikacja: serie z exps (src_file) -> metryki pełnego łańcucha; sesja = doi.sess."""
    o5 = out.get('opt5') or {}; doi = o5.get('doi')
    if not doi: return None, None
    sess = doi['sess']; per = {}; series = {}; files = {}
    meta = {e['exp']: e for e in out.get('exps') or []}
    for s in o5.get('series') or []:
        exp = s['exp']
        if exp not in doi.get('ser', {}): continue
        f = find_src(arch, (meta.get(exp) or {}).get('src_file') or (doi.get('files') or {}).get(exp), day)   # po opcje_6dni_ingest exps nie mają już src_file -> doi.files
        if not f and hasattr(bi, '_glob_src'): f = bi._glob_src(arch, exp, day)   # po opcje_6dni_ingest doi.files bywa puste
        if not f: continue
        rows, spot, info = series_rows(bi, f, greeks_for(bi, f, exp), exp)
        m = metrics(rows, spot); m['src'] = os.path.basename(f); m['read'] = snapshot_time(bi, f).strftime('%Y-%m-%d %H:%M'); m['spot'] = spot
        m['partial'] = is_partial(rows, spot); m['gamma'] = info['gamma_src']; m['delta_fix'] = info['delta_fixed']
        series[exp] = m; files[exp] = os.path.relpath(f, arch) if f.startswith(arch) else f
        if not m['partial']: per[exp] = (rows, spot)
    sm = sum_metrics(per) if per else None
    if sm: sm['exps'] = sorted(per)
    return sess, dict(series=series, sum=sm, files=files, day=day)

def update_hist(bi, out, site, arch, day, hist_path=None, extra=()):
    """Zapis data/doi_hist.json (idempotentnie): backfill z archiwum + bieżąca sesja; bieżąca publikacja nadpisuje swój wpis.
    Dokleja do opt5['doi'] metryki ('met') i historię do wykresu ('hist'), oraz z-score albo liczbę sesji historii."""
    hp = hist_path or os.path.join(site, 'data', 'doi_hist.json')
    old = {}
    if os.path.exists(hp):
        try: old = json.load(open(hp, encoding='utf-8')).get('sessions') or {}
        except Exception: old = {}
    sess_all = backfill(bi, arch, extra)
    for k, v in old.items():   # zachowaj wpisy, których archiwum już nie ma
        sess_all.setdefault(k, v)
    cs, rec = current_record(bi, out, arch, day)
    if cs and rec: sess_all[cs] = rec
    H = dict(gen=dt.datetime.now(bi.WA).isoformat(timespec='seconds'),
             opis='Historia metryk ΔOI wg sesji rozliczenia OI (kolumna OI Chg Barchart); pełny łańcuch z pliku stacked.',
             sessions={k: sess_all[k] for k in sorted(sess_all)})
    tmp = hp + '.tmp'; json.dump(H, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); os.replace(tmp, hp)
    o5 = out.get('opt5') or {}
    if cs and o5.get('doi'):
        doi = o5['doi']; doi['met'] = dict(rec['series'], sum=rec['sum'])
        doi['z'] = {k: zscores(sess_all, cs, k, v) for k, v in doi['met'].items() if v}
        keys = ['dc', 'dp', 'cs_pos', 'cs_oi', 'pc1', 'dlt', 'dgex', 'dv', 'top3']
        hist = []
        for s in sorted(sess_all):
            r = sess_all[s]; row = {'s': s}
            for k in list(r.get('series') or {}) + ['sum']:
                mm = r['sum'] if k == 'sum' else r['series'][k]
                if mm and not mm.get('partial'): row[k] = {q: mm.get(q) for q in keys}
            hist.append(row)
        doi['hist'] = hist
        doi['hist_n'] = len([s for s in sess_all if s < cs])
    return H
