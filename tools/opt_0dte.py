"""Opcje SPX w DA Flow w czasie (pomysł Tomka 14.11): przed sesją kasową – poziomy z łańcucha 1 DTE z zamknięcia poprzedniej sesji,
od otwarcia sesji kasowej – poziomy 0 DTE ze zrzutów co 15 min (+ linia zera i topy gamma×delta z modelu gd-v1, jeśli są).
Wejście: eksport opcji SPX (intraday_v1/data/opcje_raw/spx_1411); wyjście: DATA[sesja].opt0 w data/US500.json (przeliczone na US500 bazą US500 − SPX).
Użycie: python3 tools/opt_0dte.py 2026-11-13 [katalog eksportu]"""
import sys, os, json, numpy as np, pandas as pd
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = sys.argv[1]
SRC = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/intraday_v1/data/opcje_raw/spx_1411'
f = lambda pat: os.path.join(SRC, next(x for x in os.listdir(SRC) if x.startswith(pat) and x.endswith('.csv')))
D = json.load(open(f'{ROOT}/data/US500.json')); B = [b for b in D[S]['boxes'] if b]
mm = lambda t: (int(t[:2]) * 60 + int(t[3:5]) - 23 * 60 + 1440) % 1440        # minuty od początku doby DA
def us500_at(t):                                                              # zamknięcie świecy 5 min kończącej się najbliżej t (czas PL)
    c = [b for b in B if 0 <= mm(t) - 5 - mm(b[0]) < 5]   # zrzut o t ≈ zamknięcie świecy z etykietą t−5 (najmniejszy rozrzut bazy w teście 14.11)
    return c[-1][4] if c else None
ch = pd.read_csv(f('SPX_chain_koniec_dnia')); th = pd.read_csv(f('SPX_0DTE_15min'))
prevs = [d for d in ch.date.unique() if d < S]; prev = max(prevs) if prevs else None
DTE1 = (pd.Timestamp(S) - pd.Timestamp(prev)).days if prev else None
c1 = ch[(ch.date == prev) & (ch.dte == DTE1)].set_index('strike').sort_index() if prev else pd.DataFrame()
exp_ok = prev is not None and DTE1 <= 4 and len(c1) > 0
pre = None
if exp_ok:
  par = c1.index + (c1.call_bid + c1.call_ask) / 2 - (c1.put_bid + c1.put_ask) / 2; Kn = (par - c1.index).abs().idxmin()
  Fp = float(np.median(par.loc[[k for k in c1.index if abs(k - Kn) <= 15]])); Ka = c1.index[np.argmin(np.abs(c1.index - Fp))]
  strad = float((c1.call_bid[Ka] + c1.call_ask[Ka] + c1.put_bid[Ka] + c1.put_ask[Ka]) / 2)
t0 = th[th.date == S].copy(); bas = []
for tp, g in t0.groupby('time_pl'):
    u = us500_at(tp)
    if u is not None: bas.append(u - g.spx_price.iloc[0])
basis = round(float(np.median(bas)), 2) if bas else -2.5
pre = None if not exp_ok else dict(src=f'{DTE1} DTE z zamknięcia {prev[8:]}.{prev[5:7]} (wygasa {S[8:]}.{S[5:7]})', F=round(Fp + basis, 1), em=round(strad, 1), emH=round(Fp + strad + basis, 1), emL=round(Fp - strad + basis, 1),
           cw=float(c1.call_oi.idxmax() + basis), pw=float(c1.put_oi.idxmax() + basis), gmax=float((c1.call_gex + c1.put_gex).idxmax() + basis))
gd = None
try:
    z = pd.read_csv(f('SPX_linia_zera')); tp_ = pd.read_csv(f('SPX_topy_gamma_delta')); gd = z[z.date == S].merge(tp_[tp_.date == S][['czas_pl', 'tc1', 'tp1']], on='czas_pl', how='left').set_index('czas_pl')
except StopIteration: pass
steps = []
for tp, g in t0.groupby('time_pl'):
    g = g.set_index('strike').sort_index(); Sx = float(g.spx_price.iloc[0]); Ka2 = g.index[np.argmin(np.abs(g.index - Sx))]
    iv = np.nanmean([g.call_iv[Ka2], g.put_iv[Ka2]]); left = max(0, (22 * 60 - (int(tp[:2]) * 60 + int(tp[3:5])))) if S >= '2026-11-02' or S <= '2026-10-23' else max(0, 21 * 60 - (int(tp[:2]) * 60 + int(tp[3:5])))
    sig = Sx * iv * np.sqrt(left / (390 * 252)) if iv > 0 else None
    st = dict(t=tp, S=round(Sx + basis, 1), em=None if sig is None else round(sig, 1), emH=None if sig is None else round(Sx + sig + basis, 1), emL=None if sig is None else round(Sx - sig + basis, 1),
              cw=float(g.call_oi.idxmax() + basis), pw=float(g.put_oi.idxmax() + basis), vc=float(g.call_vol.idxmax() + basis), vp=float(g.put_vol.idxmax() + basis))
    if gd is not None:
        tq = f'{int(tp[:2]):02d}:{int(tp[3:5]) + 1:02d}' if int(tp[3:5]) < 59 else tp; r = gd.loc[tq] if tq in gd.index else (gd.loc[tp] if tp in gd.index else None)
        if r is not None:
            for k, col in (('zero', 'zero_poziom'), ('tc1', 'tc1'), ('tp1', 'tp1')):
                if pd.notna(r[col]): st[k] = round(float(r[col]) + basis, 1)
    steps.append(st)
if not steps and not pre: print(S, 'brak danych opcyjnych'); sys.exit(0)
D[S]['opt0'] = dict(basis=basis, pre=pre, steps=steps, note='SPX → US500 bazą US500 − SPX (mediana ze zrzutów dnia). Przed sesją: EM = straddle ATM 1 DTE (ruch zamknięcie–zamknięcie). Od otwarcia: pasmo ±1σ do zamknięcia z IV ATM 0 DTE, ściany z OI, najaktywniejsze strike’i z wolumenu narastającego, linia zera i topy gamma×delta (model). Opis, nie sygnał.')
json.dump(D, open(f'{ROOT}/data/US500.json', 'w'), separators=(',', ':'))
print(f'{S}: baza {basis} · przed sesją {"tak" if pre else "brak"} · zrzutów 0 DTE {len(steps)}')
