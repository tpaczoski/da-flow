"""Port OEagg (tools/oe_calc.js) do Pythona: agregaty łańcucha Option Edge (lista optionStrikeLevels)."""
def agg(j):
    L = sorted(j.get('optionStrikeLevels') or [], key=lambda x: x['strike'])
    C = lambda x: x.get('callOption') or {}; P = lambda x: x.get('putOption') or {}
    s = lambda f: sum((f(x) or 0) for x in L)
    def arg(f):
        b = L[0]
        for x in L:
            if f(x) > f(b): b = x
        return b['strike']
    cum = 0; flip = None; prev = None
    for x in L:
        cum += (C(x).get('calcGamma') or 0) + (P(x).get('calcGamma') or 0)
        if prev is not None and (cum > 0) - (cum < 0) != (prev > 0) - (prev < 0) and flip is None: flip = x['strike']
        prev = cum
    cd = s(lambda x: (C(x).get('volume') or 0) * abs(C(x).get('delta') or 0)); pd = s(lambda x: (P(x).get('volume') or 0) * abs(P(x).get('delta') or 0))
    mid = lambda o: (o['bidPrice'] + o['askPrice']) / 2 if (o.get('bidPrice') or 0) > 0 and (o.get('askPrice') or 0) > 0 else None
    best = None
    for x in L:
        c, p = mid(C(x)), mid(P(x))
        if c is not None and p is not None and (best is None or abs(c - p) < best[0]): best = (abs(c - p), x['strike'], c, p)
    F = best[1] + best[2] - best[3] if best else None; em = None
    if F:
        ks = [x for x in L if mid(C(x)) is not None and mid(P(x)) is not None]; lo = hi = None
        for x in ks:
            if x['strike'] <= F: lo = x
            if x['strike'] >= F and hi is None: hi = x
        st = lambda x: mid(C(x)) + mid(P(x))
        if lo and hi: em = st(lo) if lo is hi else st(lo) + (st(hi) - st(lo)) * (F - lo['strike']) / (hi['strike'] - lo['strike'])
    gd = lambda o: (o.get('gamma') or 0) * (o.get('delta') or 0) * (o.get('oi') or 0)
    return dict(ts=j.get('timestamp'), n=len(L), kmin=L[0]['strike'], kmax=L[-1]['strike'], gc=s(lambda x: C(x).get('calcGamma')) / 1e9, gp=s(lambda x: P(x).get('calcGamma')) / 1e9,
                gex=s(lambda x: (C(x).get('gex') or 0) + (P(x).get('gex') or 0)), flip=flip, cw=arg(lambda x: C(x).get('calcGamma') or 0), pw=arg(lambda x: -(P(x).get('calcGamma') or 0)),
                dc=s(lambda x: gd(C(x))), dp=s(lambda x: gd(P(x))), dcw=arg(lambda x: gd(C(x))), dpw=arg(lambda x: -gd(P(x))),
                vc=s(lambda x: C(x).get('volume')), vp=s(lambda x: P(x).get('volume')), oc=s(lambda x: C(x).get('oi')), op=s(lambda x: P(x).get('oi')),
                flow=100 * (cd - pd) / ((cd + pd) or 1), F=F, em=em)
