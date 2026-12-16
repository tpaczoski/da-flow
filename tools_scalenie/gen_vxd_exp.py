#!/usr/bin/env python3
"""[PODGLĄD] Mapa cieplna wolumen × delta wg strike'ów dla KAŻDEGO wygaśnięcia z okna „Profil strike'ów” (data/bc_opt.json).
Źródło: te same pliki Barchart stacked, z których barchart_ingest zbudował bc_opt (pole exps[].src_file) – mają Volume i Delta (dostawca).
Wynik: data/vxd_exp.json  {gen, day, basis, exps:{EXP:{label, src, rows:[[strike, call_vol, put_vol, call_delta, put_delta, call_vxd, put_vxd, net]], ...}}, sum:{...}}
Użycie: gen_vxd_exp.py [--site KATALOG] [--arch /workspace/raporty/barchart_opcje] [--out PLIK]
Tylko odczyt źródeł; nic nie commituje ani nie wysyła."""
import csv, json, os, sys, glob, re, argparse, collections, datetime as dt
ap = argparse.ArgumentParser(); ap.add_argument('--site', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ap.add_argument('--arch', default='/workspace/raporty/barchart_opcje'); ap.add_argument('--out'); a = ap.parse_args()
site = os.path.abspath(a.site); out = a.out or os.path.join(site, 'data', 'vxd_exp.json')
bc = json.load(open(os.path.join(site, 'data', 'bc_opt.json')))
def n(x):
    x = str(x).replace(',', '').replace('%', '').strip()
    try: return float(x)
    except: return 0.0
def dm(s): return s[8:10] + '.' + s[5:7]
def find(fname, day):
    c = [p for p in glob.glob(os.path.join(a.arch, '*', '*', fname)) if os.path.basename(os.path.dirname(os.path.dirname(p))) == day]
    if not c: c = sorted(glob.glob(os.path.join(a.arch, '*', '*', fname)), key=os.path.getmtime)[-1:]
    return c[0] if c else None
def vol_day(rows, read_day):
    """dzień wolumenu = najczęstsza data ostatniej transakcji (MM/DD/YY); gdy są tylko godziny ET – dzień odczytu"""
    c = collections.Counter()
    for r in rows:
        m = re.match(r'^(\d\d)/(\d\d)/(\d\d)$', r[14].strip())
        if m and n(r[8]) > 0: c[f'20{m[3]}-{m[1]}-{m[2]}'] += n(r[8])   # ważone wolumenem (wiersze bez wolumenu mają stare daty)
    if c: return c.most_common(1)[0][0]
    return read_day
res = {'gen': dt.datetime.now().astimezone().isoformat(timespec='seconds'), 'bc_gen': bc.get('gen'), 'day': bc.get('day'),
       'basis': bc.get('basis'), 'opis': 'wolumen × |delta| wg strike SPX, per wygaśnięcie; call +, put −; delta dostawcy Barchart', 'exps': {}}
sums = collections.defaultdict(lambda: [0.0, 0.0]); sum_src = []
for e in bc.get('exps', []):
    exp = e['exp']; sf = (e.get('src_file') or '').split(' + ')[0].strip()
    ent = {'exp': exp, 'dte': e.get('dte'), 'ok': False, 'rows': []}
    p = find(sf, e.get('asof_day') or bc.get('day')) if sf else None
    if not p:
        ent['note'] = 'brak pliku Barchart ' + (sf or '(brak src_file)'); res['exps'][exp] = ent; continue
    txt = open(p, encoding='utf-8', errors='replace').read().strip().splitlines()
    rows = [r for r in csv.reader(txt) if r and r[0][:1].isdigit()]
    m = re.search(r'as of (\d\d)-(\d\d)-(\d{4}) (\d\d:\d\d)', txt[-1]); read_day = f'{m[3]}-{m[1]}-{m[2]}' if m else None
    read_t = m[4] if m else ''
    D = collections.defaultdict(dict)
    for r in rows:
        if len(r) < 14 or r[13] not in ('Call', 'Put'): continue
        D[n(r[0])][r[13]] = (n(r[8]), abs(n(r[12])))
    if not D or sum(v[0] for d in D.values() for v in d.values()) <= 0:
        ent['note'] = 'brak wolumenu/delty w ' + os.path.basename(p); res['exps'][exp] = ent; continue
    vd = vol_day(rows, read_day)
    R = []
    for k in sorted(D):
        cv, cd = D[k].get('Call', (0.0, 0.0)); pv, pd = D[k].get('Put', (0.0, 0.0))
        cx, px = cv * cd, pv * pd
        R.append([k, cv, pv, round(cd, 4), round(pd, 4), round(cx, 1), round(-px, 1), round(cx - px, 1)])
        sums[k][0] += cx; sums[k][1] += px
    kind = '0DTE' if exp == bc.get('day') else ('1DTE' if e.get('dte') == 1 else f"{e.get('dte')}DTE")
    ent.update(ok=True, kind=kind, rows=R, src=os.path.relpath(p, a.arch), read_day=read_day, read_pl=read_t, vol_day=vd,
               src_label=e.get('srcl'), tot_call=round(sum(r[5] for r in R)), tot_put=round(-sum(r[6] for r in R)),
               tot_net=round(sum(r[7] for r in R)))
    ent['label'] = f"{kind} {dm(exp)} · wolumen z {dm(vd)}" if vd else f"{kind} {dm(exp)}"
    if vd and vd != exp: ent['label_long'] = f"Barchart, odczyt {dm(read_day)} {read_t} PL – wolumen z sesji {dm(vd)}"
    sum_src.append(vd)
    res['exps'][exp] = ent
if sums:
    R = [[k, None, None, None, None, round(v[0], 1), round(-v[1], 1), round(v[0] - v[1], 1)] for k, v in sorted(sums.items())]
    vds = sorted(set(x for x in sum_src if x))
    res['sum'] = {'ok': True, 'rows': R, 'label': 'Σ serii · wolumen z ' + ', '.join(dm(x) for x in vds),
                  'tot_call': round(sum(r[5] for r in R)), 'tot_put': round(-sum(r[6] for r in R)), 'tot_net': round(sum(r[7] for r in R)),
                  'n_exp': len(sum_src)}
tmp = out + '.tmp'; json.dump(res, open(tmp, 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(tmp, out)
for k, v in res['exps'].items(): print(k, v.get('ok'), v.get('label'), v.get('src'), len(v['rows']), v.get('tot_net'), v.get('note', ''))
print('sum', res.get('sum', {}).get('label'), res.get('sum', {}).get('tot_net'), '->', out)
