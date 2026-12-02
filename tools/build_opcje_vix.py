"""Okno opcji VIX jak okno SPX (DN 1.9.2): ten sam kod DN (opcje_dn.html) z danymi łańcucha VIX z Barcharta → opcje_vix.html.
Wejście: /home/claude/intraday_v1/data/vix_opcje/<dzień>_lancuch.txt (blok na serię: 'RR-MM-DD#underlying#K,wolC,wolP,OIC,OIP,ivC,ivP,midC,midP,deltaC;...', serie rozdzielone '|')
          + meta w data/flow0dte.json → vixopt[dzień] (odczyt, indeks VIX, Capital, kontrakty VX).
IV liczona od nowa z Black-76 (r = 0) z ceny środkowej opcji OTM (put pod F, call nad F); F z parytetu put-call; T = dni kalendarzowe / 365.
GEX = Σ (OI call − OI put) · Γ · 100 · F² · 0,01, w mln $ na 1% ruchu VX (ta sama konwencja co SPX w DN). Baza = Capital − F najbliższej serii miesięcznej.
Użycie: python3 tools/build_opcje_vix.py"""
import json, math, glob, os, datetime as dt
SRC = '/home/claude/intraday_v1/data/vix_opcje'; FP = '/home/claude/fpweb'
N = lambda x: .5 * (1 + math.erf(x / math.sqrt(2))); n = lambda x: math.exp(-x * x / 2) / math.sqrt(2 * math.pi)
def b76(F, K, T, s, call):
    if s <= 0 or T <= 0: return max(0, (F - K) if call else (K - F))
    d1 = (math.log(F / K) + s * s * T / 2) / (s * math.sqrt(T)); d2 = d1 - s * math.sqrt(T)
    return F * N(d1) - K * N(d2) if call else K * N(-d2) - F * N(-d1)
def iv(F, K, T, p, call):
    if p is None or p <= max(0, (F - K) if call else (K - F)) + 1e-4: return None
    lo, hi = .01, 8.
    for _ in range(80):
        m = (lo + hi) / 2
        if b76(F, K, T, m, call) > p: hi = m
        else: lo = m
    return (lo + hi) / 2
def gam(F, K, T, s): d1 = (math.log(F / K) + s * s * T / 2) / (s * math.sqrt(T)); return n(d1) / (F * s * math.sqrt(T))
def dlt(F, K, T, s, call): d1 = (math.log(F / K) + s * s * T / 2) / (s * math.sqrt(T)); return N(d1) if call else N(d1) - 1
DNI = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']
meta = json.load(open(f'{FP}/data/flow0dte.json')).get('vixopt', {})
OPTD = {}
for fn in sorted(glob.glob(f'{SRC}/*_lancuch.txt')):
    day = os.path.basename(fn)[:10]; M = meta.get(day)
    if not M: continue
    d0 = dt.date.fromisoformat(day); S = []
    for blk in open(fn).read().strip().split('|'):
        e, u, rows = blk.split('#'); e = '20' + e; ed = dt.date.fromisoformat(e)
        R = [[float(v) if v != '' else None for v in r.split(',')] for r in rows.split(';')]
        best = min(R, key=lambda r: abs(r[7] - r[8])); F = best[0] + best[7] - best[8]
        days = (ed - d0).days; T = max(days, .5) / 365
        lo_ = max([r for r in R if r[0] <= F], key=lambda r: r[0]); hi_ = min([r for r in R if r[0] >= F], key=lambda r: r[0])
        sl, sh = lo_[7] + lo_[8], hi_[7] + hi_[8]; strad = sl if hi_[0] == lo_[0] else sl + (sh - sl) * (F - lo_[0]) / (hi_[0] - lo_[0])
        K = []
        for r in R:
            k = r[0]; s = iv(F, k, T, r[8], False) if k < F else iv(F, k, T, r[7], True)
            K.append(dict(k=k, cv=int(r[1]), pv=int(r[2]), co=int(r[3]), po=int(r[4]), iv=s))
        ok = [q for q in K if q['iv']]
        sm = lambda k: min(ok, key=lambda q: abs(q['k'] - k))['iv']
        for q in K:
            s = q['iv'] or sm(q['k']); q['s'] = s; g = gam(F, q['k'], T, s); q['gc'] = q['co'] * g * 100 * F * F * .01 / 1e6; q['gp'] = -q['po'] * g * 100 * F * F * .01 / 1e6; q['g'] = q['gc'] + q['gp']
            q['dc'] = dlt(F, q['k'], T, s, True)
        atm = sm(F); c25 = min(K, key=lambda q: abs(q['dc'] - .25)); p25 = min(K, key=lambda q: abs(q['dc'] - 1 - (-.25)))
        S.append(dict(exp=e, F=F, T=T, days=days, strad=strad, K=K, atm=atm, c25=c25, p25=p25, lab=f"{DNI[ed.weekday()]} {e[8:]}.{e[5:7]}"))
    E = sorted(S, key=lambda s: s['exp']); ref = next((s for s in E if 15 <= int(s['exp'][8:]) <= 22), E[0]); off = (M['capital'] - ref['F']) if M.get('capital') is not None else 0
    kg = sorted({q['k'] for s in E for q in s['K']}); grid = [round(10 + i * .25, 2) for i in range(int((60 - 10) / .25) + 1)]
    def curve(s): return [round(sum((q['co'] - q['po']) * gam(x, q['k'], s['T'], q['s']) * 100 * x * x * .01 / 1e6 for q in s['K']), 4) for x in grid]
    def flips(c): return [round(grid[i] + (grid[i + 1] - grid[i]) * (-c[i]) / (c[i + 1] - c[i]), 2) for i in range(len(c) - 1) if c[i] == 0 or (c[i] < 0) != (c[i + 1] < 0)]
    ser = []
    for s in E:
        km = {q['k']: q for q in s['K']}; cv = sum(q['cv'] for q in s['K']); pv = sum(q['pv'] for q in s['K']); co = sum(q['co'] for q in s['K']); po = sum(q['po'] for q in s['K'])
        c = curve(s); fl = flips(c); cw = max(s['K'], key=lambda q: q['gc']); pw = min(s['K'], key=lambda q: q['gp'])
        ser.append(dict(exp=s['exp'], lab=s['lab'], days=s['days'], F=round(s['F'], 2), straddle=round(s['strad'], 2), pct=round(100 * s['strad'] / s['F'], 1), partial=False,
            atm_iv=round(100 * s['atm'], 1), rr25=round(100 * (s['c25']['s'] - s['p25']['s']), 1), bf25=round(100 * ((s['c25']['s'] + s['p25']['s']) / 2 - s['atm']), 1),
            k25=[s['p25']['k'], s['c25']['k']], iv25=[round(100 * s['p25']['s'], 1), round(100 * s['c25']['s'], 1)], smile=[[q['k'], round(100 * q['s'], 1)] for q in s['K'] if q['iv']],
            vol=[cv, pv], oi=[co, po], pcr_vol=round(pv / max(cv, 1), 2), pcr_oi=round(po / max(co, 1), 2), cpr_vol=round(cv / max(pv, 1), 2), cpr_oi=round(co / max(po, 1), 2),
            gex=round(sum(q['g'] for q in s['K']), 3), flip=fl[0] if fl else None, flips=fl, call_wall=cw['k'], put_wall=pw['k'], call_wall_g=round(cw['gc'], 3), put_wall_g=round(-pw['gp'], 3),
            oi_call=[q['k'] for q in sorted(s['K'], key=lambda q: -q['co'])[:3]], oi_put=[q['k'] for q in sorted(s['K'], key=lambda q: -q['po'])[:3]], curve=c,
            k=[[km[k]['cv'], km[k]['pv'], km[k]['co'], km[k]['po'], round(km[k]['g'], 4)] if k in km else [0, 0, 0, 0, 0] for k in kg]))
    sk = [[sum(x['k'][i][j] for x in ser) for j in range(5)] for i in range(len(kg))]; scv = [round(sum(x['curve'][i] for x in ser), 4) for i in range(len(grid))]; sfl = flips(scv)
    gcs = [(kg[i], sum(x['k'][i][4] for x in ser if True)) for i in range(len(kg))]
    sum_ = dict(lab=f'Σ {len(ser)} serii', gex=round(sum(x['gex'] for x in ser), 3), flip=sfl[0] if sfl else None, flips=sfl, call_wall=max(gcs, key=lambda t: t[1])[0], put_wall=min(gcs, key=lambda t: t[1])[0],
        call_wall_g=round(max(t[1] for t in gcs), 3), put_wall_g=round(-min(t[1] for t in gcs), 3), vol=[sum(x['vol'][0] for x in ser), sum(x['vol'][1] for x in ser)], oi=[sum(x['oi'][0] for x in ser), sum(x['oi'][1] for x in ser)], curve=scv, k=sk)
    dm = lambda k: k[8:] + '.' + k[5:7]; od = M.get('odczyt', ''); rr = []
    for s in [ref] + [x for x in E if x is not ref]:
        F = s['F']; emv = s['strad']; emi = F * s['atm'] * math.sqrt(s['T'])
        rr.append(dict(dte=s['days'], lab=('seria Capital ' if s is ref else 'do ') + dm(s['exp']), exp=dm(s['exp']), asof=dm(day) + ' ' + od.replace(' PL', ''), hrs=24 * s['days'], spx=round(F, 2),
            straddle=round(emv, 2), iv=round(s['atm'], 4), em=round(emv, 2), em_iv=round(emi, 2), pct=round(100 * emv / F, 1), ref=round(F + off, 2), lo=round(F + off - emv, 2), hi=round(F + off + emv, 2), src='Barchart'))
    em = dict(src='Opcje VIX: Barchart (core-api, ' + dm(day) + ' ' + od + ') · IV z Black-76', asof=dm(day) + '.' + day[:4] + ' ' + od.replace(' PL', ''), spx=M.get('vix'), ref=round(ref['F'] + off, 2), basis=round(off, 2),
        ref_src=f"F serii {dm(ref['exp'])} (parytet put-call) + baza Capital − F", prices='bid/ask Barcharta (opóźnione ~15 min)', rows=rr,
        prof=[[q['k'], q['cv'], q['pv'], q['co'], q['po']] for q in ref['K']], gexk=[[q['k'], round(q['g'], 4)] for q in ref['K']], gcurve=[[grid[i], c] for i, c in enumerate(curve(ref))])
    OPTD[day] = dict(em=em, opt5=dict(asof=day, spx=M.get('vix'), kg=kg, grid=grid, series=ser, sum=sum_, src='VIX · Barchart (core-api, wycena bieżąca)', T='dni kalendarzowe do wygaśnięcia / 365', basis=round(off, 2), basis_src='Capital − F serii ' + dm(ref['exp'])), tfp=[], snaps=[{'cut': od[:5], 'price': M.get('capital')}])
    print(day, 'serie', [s['lab'] for s in E], 'baza', round(off, 2), 'GEX Σ', sum_['gex'], 'flip', sum_['flip'])
h = open(f'{FP}/opcje_dn.html', encoding='utf-8').read()
a = h.index('const OPTD = '); b = h.index(';\n', a)
h = h[:a] + 'const OPTD = ' + json.dumps(OPTD, ensure_ascii=False, separators=(',', ':')) + h[b:]
h = h.replace('function dec() { return 1; }', 'function dec() { return 2; }', 1)
# skala VIX (punkty VIX zamiast punktów SPX) i opisy właściwe dla VIX
for x, y in [('let half=Math.max(em*1.5,70);', 'let half=Math.max(em*1.5,3);'), ('<=250)half=Math.max(half,Math.abs(k+B-P)+15)});half=Math.min(half,260);', '<=25)half=Math.max(half,Math.abs(k+B-P)+1.5)});half=Math.min(half,22);'),
             ('(wycena na zamknięcie piątku)', '(wycena bieżąca, opóźniona ~15 min)'), ('const yp=top+(ROWS[0].p-P)/5*rh+rh/2;', 'let yp=-1;for(let j=0;j<ROWS.length-1;j++){const a=ROWS[j].p,b=ROWS[j+1].p;if(P<=a&&P>=b){yp=top+(j+(a-P)/(a-b||1))*rh+rh/2;break}}'), ('ROWS.forEach(r=>{if(r.k%25===0)', 'ROWS.forEach(r=>{if(r.k%5===0)'), ('(wycena na zamknięcie)', '(wycena bieżąca)'),
             ('Najbardziej stromy skew po stronie putów:', 'Najmniejszy RR 25Δ (najsłabszy popyt na calle):'), ('najpłaski:', 'największy:'),
             ('Im bardziej ujemny RR 25Δ, tym drożej rynek wycenia ochronę przed spadkiem względem calli;', 'W opcjach VIX RR 25Δ jest zwykle dodatni: im wyższy, tym drożej rynek wycenia calle, czyli ochronę przed skokiem zmienności (spadkiem SPX);'),
             ('· SPX ${f(e.spx,2)} ·', '· indeks VIX ${f(e.spx,2)} ·'), ('· SPX ${fmt(o.spx,2)} ·', '· indeks VIX ${fmt(o.spx,2)} ·'), ('(wycena na zamknięcie piątku) · SPX ${fmt(o.spx,2)}', '(wycena bieżąca) · indeks VIX ${fmt(o.spx,2)}')]:
    h = h.replace(x, y)
for x, y in [('<title>Opcje SPX (DN)</title>', '<title>Opcje VIX</title>'), ('Opcje SPX', 'Opcje VIX'), ('łańcucha SPX z DN', 'łańcucha VIX z Barcharta'), ('dane DN z', 'dane z'), ('Dane DN mamy od', 'Odczyty opcji VIX mamy od'), ('SPX', 'VX'), ('US500', 'VIX Capital'), (' mld', ' mln'), ('mld $', 'mln $')]:
    h = h.replace(x, y)
open(f'{FP}/opcje_vix.html', 'w', encoding='utf-8').write(h); print('opcje_vix.html', len(h) // 1024, 'kB')
