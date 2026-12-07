# -*- coding: utf-8 -*-
"""Odświeża wbudowane OPTD w opcje_dn.html z archiwum łańcucha SPX (ttechou, okno 24 strike'ów).
Zastępuje wyłącznie blok const OPTD = …; reszty pliku (w tym boot() i obsługę S0.prof) nie rusza.
Nie zmienia JS okna. Nie nadpisuje starszych dni z Barcharta (DN), tylko dopisuje brakujące sesje
od 2026-11-09 oraz aktualną sesję z najnowszego łańcucha.
Użycie: python3 tools_scalenie/gen_optd.py
"""
from __future__ import annotations
import json, math, re, sys
from datetime import date, timedelta
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SITE))
from build_opt_levels import (  # noqa: E402
    chain_files, load_strikes, interp_straddle, parity_spot,
    levels_from_rows, parse_ts, rr25, flip_zero,
)

HTML = SITE / "opcje_dn.html"
OPT = SITE / "data" / "US500_opt.json"
WD = ["pn", "wt", "śr", "cz", "pt", "sb", "nd"]
BAR_KEEP_BEFORE = "2026-11-09"  # dni OPTD z Barcharta zostawiamy


def dm(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f"{d.day}.{d.month:02d}"


def lab(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f"{WD[d.weekday()]} {dm(iso)}"


def top_ks(rows, key, n=3):
    return [r["k"] for r in sorted(rows, key=lambda r: r[key], reverse=True)[:n]]


def smile_of(rows, F):
    out = []
    for r in rows:
        if r["k"] <= F:
            iv = r["p_iv"] if r["p_iv"] else r["c_iv"]
        else:
            iv = r["c_iv"] if r["c_iv"] else r["p_iv"]
        if iv:
            out.append([r["k"], round(iv * 100, 2)])
    return out


def k_row(r):
    return [r["c_vol"], r["p_vol"], r["c_oi"], r["p_oi"], round(r["c_gex"] - r["p_gex"], 4)]


def series_from(path: Path, exp: str, days: int, basis: float, F_fallback=None):
    J, rows = load_strikes(path)
    if not rows:
        return None
    inc = J.get("includingDte")
    n = int(path.name[9:-5])
    if inc not in (None, [n]):
        return None
    spot = parity_spot(rows) or F_fallback
    if spot is None:
        return None
    st, iv, _ = interp_straddle(rows, spot)
    if st is None:
        return None
    lv = levels_from_rows(rows, spot, 0.0)  # ściany w SPX; baza dokładana w oknie
    sk = lv.get("skew") or {}
    cw, pw = lv.get("cw_spx"), lv.get("pw_spx")
    cw_r = next((r for r in rows if r["k"] == cw), None)
    pw_r = next((r for r in rows if r["k"] == pw), None)
    vc, vp = lv["vol"]
    oc, op = lv["oi"]
    k25 = [sk["put_k"], sk["call_k"]] if sk.get("put_k") and sk.get("call_k") else None
    iv25 = [sk.get("put_iv"), sk.get("call_iv")] if k25 and sk.get("rr25") is not None else None
    bf = None
    if iv25 and iv is not None and None not in iv25:
        bf = round((iv25[0] + iv25[1]) / 2 - iv * 100, 2)
    flip = lv.get("flip_spx")
    return {
        "exp": exp,
        "lab": lab(exp),
        "days": days,
        "F": round(spot, 2),
        "straddle": round(st, 2),
        "pct": round(100 * st / spot, 2),
        "partial": False,
        "atm_iv": None if iv is None else round(iv * 100, 2),
        "rr25": sk.get("rr25"),
        "bf25": bf,
        "k25": k25,
        "iv25": iv25,
        "smile": smile_of(rows, spot),
        "vol": [vc, vp],
        "oi": [oc, op],
        "pcr_vol": lv.get("pcr_vol"),
        "pcr_oi": lv.get("pcr_oi"),
        "cpr_vol": None if not vp else round(vc / vp, 2),
        "cpr_oi": None if not op else round(oc / op, 2),
        "gex": lv.get("gex_net"),
        "flip": flip,
        "flips": [flip] if flip is not None else [],
        "call_wall": cw,
        "put_wall": pw,
        "call_wall_g": None if not cw_r else round(cw_r["c_gex"], 2),
        "put_wall_g": None if not pw_r else round(pw_r["p_gex"], 2),
        "oi_call": top_ks(rows, "c_oi"),
        "oi_put": top_ks(rows, "p_oi"),
        "k": [k_row(r) for r in rows],
        "band": [rows[0]["k"], rows[-1]["k"]],
        "_rows": rows,
        "_n": n,
        "_ks": [r["k"] for r in rows],
    }


def enrich_ctx(ctx: dict, rows) -> dict:
    x = dict(ctx or {})
    if not rows:
        return x
    x.setdefault("vol", [sum(r["c_vol"] for r in rows), sum(r["p_vol"] for r in rows)])
    x.setdefault("oi_call", top_ks(rows, "c_oi"))
    x.setdefault("oi_put", top_ks(rows, "p_oi"))
    # największa ujemna gamma put / dodatnia call (w oknie)
    puts = sorted(rows, key=lambda r: r["p_gex"], reverse=True)[:3]
    calls = sorted(rows, key=lambda r: r["c_gex"], reverse=True)[:3]
    x.setdefault("walls_put", [r["k"] for r in puts])
    x.setdefault("walls_gpos", [r["k"] for r in calls])
    cw, pw = x.get("call_wall"), x.get("put_wall")
    if x.get("call_wall_g") is None and cw is not None:
        r = next((z for z in rows if z["k"] == cw), None)
        if r:
            x["call_wall_g"] = round(r["c_gex"], 2)
    if x.get("put_wall_g") is None and pw is not None:
        r = next((z for z in rows if z["k"] == pw), None)
        if r:
            x["put_wall_g"] = round(r["p_gex"], 2)
    sk = rr25(rows)
    if x.get("rr25") is None:
        x["rr25"] = sk.get("rr25")
    if x.get("k25") is None and sk.get("put_k") and sk.get("call_k"):
        x["k25"] = [sk["put_k"], sk["call_k"]]
    if x.get("bf25") is None and sk.get("put_iv") is not None and sk.get("call_iv") is not None and x.get("atm_iv") is not None:
        x["bf25"] = round((sk["put_iv"] + sk["call_iv"]) / 2 - x["atm_iv"], 2)
    x["window"] = True
    return x


def extra_em_rows(sess, P, fs, em):
    """Doklej wiersze dalszych wygasań (2 DTE+) do tabeli EM, bez ruszania wiersza 1 DTE."""
    rows = list(em.get("rows") or [])
    have = {r.get("exp") for r in rows}
    basis = em.get("basis") or 0
    ref0 = em.get("ref")
    for n in sorted(k for k in fs if k >= 1):
        exp = (date.fromisoformat(P) + timedelta(days=n)).isoformat()
        if dm(exp) in have or exp[8:10] + "." + exp[5:7] in have:
            # rows use '3.12' / '03.12' — porównaj po dacie
            pass
        exp_lab = date.fromisoformat(exp).strftime("%-d.%m")
        if any(r.get("exp") == exp_lab or r.get("dte") == n for r in rows):
            continue
        J, raw = load_strikes(fs[n])
        if not raw:
            continue
        spot = parity_spot(raw) or em.get("spx")
        if not spot:
            continue
        st, iv, _ = interp_straddle(raw, spot)
        if st is None:
            continue
        ref = ref0 if ref0 is not None else round((spot + basis), 1)
        days_to = (date.fromisoformat(exp) - date.fromisoformat(sess)).days
        rows.append({
            "dte": n,
            "lab": f"z zamknięcia {date.fromisoformat(P).strftime('%-d.%m')}",
            "exp": exp_lab,
            "asof": em["rows"][0].get("asof") if em.get("rows") else dm(P) + " 23:00",
            "hrs": max(days_to, 1) * 24,
            "spx": round(spot, 2),
            "straddle": round(st, 2),
            "iv": None if iv is None else round(iv, 4),
            "em": round(st, 1),
            "em_iv": None if iv is None else round(spot * iv * math.sqrt(max(days_to, 1) / 365.0), 1),
            "pct": round(100 * st / spot, 2),
            "ref": ref,
            "lo": round(ref - st, 1),
            "hi": round(ref + st, 1),
            "src": f"SPX_CHAIN/{P}/chain_dte{n}.json",
            **({"srcl": J.get("source_label")} if J.get("source") == "barchart" else {}),
        })
    rows.sort(key=lambda r: (r.get("dte") or 99, r.get("exp") or ""))
    return rows


def build_sum(series, kg):
    n = len(kg)
    acc = [[0, 0, 0, 0, 0.0] for _ in range(n)]
    gex = 0.0
    vc = vp = oc = op = 0
    for s in series:
        if not s.get("k") or len(s["k"]) != n:
            continue
        gex += s.get("gex") or 0
        vc += (s.get("vol") or [0, 0])[0]
        vp += (s.get("vol") or [0, 0])[1]
        oc += (s.get("oi") or [0, 0])[0]
        op += (s.get("oi") or [0, 0])[1]
        for i, row in enumerate(s["k"]):
            for j in range(5):
                acc[i][j] += row[j]
    # ściany z profilu sumy: max OI call / put w oknie
    cw = kg[max(range(n), key=lambda i: acc[i][2])] if n else None
    pw = kg[max(range(n), key=lambda i: acc[i][3])] if n else None
    # flip po skumulowanym net GEX
    cum = 0.0
    flip = None
    prev = None
    for i, k in enumerate(kg):
        cum += acc[i][4]
        if prev is not None and (cum > 0) - (cum < 0) != (prev > 0) - (prev < 0) and flip is None:
            flip = k
        prev = cum
    cw_g = acc[kg.index(cw)][4] if cw in kg else None
    # call_wall_g w sumie: gex call nie jest osobno — zostaw net? lepiej None niż mylić
    return {
        "lab": f"Σ {len(series)} serii",
        "gex": round(gex, 2),
        "flip": flip,
        "flips": [flip] if flip is not None else [],
        "call_wall": cw,
        "put_wall": pw,
        "call_wall_g": None if cw is None else round(acc[kg.index(cw)][4], 2),
        "put_wall_g": None if pw is None else round(-acc[kg.index(pw)][4], 2) if acc[kg.index(pw)][4] < 0 else round(acc[kg.index(pw)][4], 2),
        "vol": [vc, vp],
        "oi": [oc, op],
        "k": acc,
        "curve": [],
        "partial": False,
        "pcr_vol": None if not vc else round(vp / vc, 2),
        "pcr_oi": None if not oc else round(op / oc, 2),
        "cpr_vol": None if not vp else round(vc / vp, 2),
        "cpr_oi": None if not op else round(oc / op, 2),
    }


def pcr_hist(sessions, opt5_by_day):
    """Jedna migawka na dzień (zrzut 17:00 ET) z serii opt5."""
    daily, intra, skew = [], {}, {}
    for D in sorted(opt5_by_day):
        o = opt5_by_day[D]
        e = {}
        sk = {}
        vc = vp = 0
        n = 0
        for s in o["series"]:
            if not s.get("vol"):
                continue
            n += 1
            c, p = s["vol"]
            vc += c
            vp += p
            e[s["exp"]] = [s.get("pcr_vol"), c, p]
            if s.get("rr25") is not None:
                sk[s["exp"]] = [s["rr25"], (s.get("iv25") or [None, None])[0], (s.get("iv25") or [None, None])[1], s.get("atm_iv"), s.get("bf25")]
        if not n or not vc:
            continue
        ratio = round(vp / vc, 3)
        # d = dzień łańcucha (D-1 / asof)
        asof = o.get("asof") or D
        daily.append({"d": asof, "s": ratio, "n": n, "part": True, "e": e})
        intra.setdefault(asof, []).append({"t": "23:00", "s": ratio, "n": n, "part": True, "e": e})
        if sk:
            skew.setdefault(asof, []).append({"t": "23:00", "e": sk})
    if not daily:
        return None
    return {"ratio": "P/C", "intraday": intra, "daily": daily, "skew": skew}


def build_day(D: str, rec: dict):
    if rec.get("status") != "ok" or not rec.get("em"):
        return None
    P = rec.get("chain_prev")
    if not P:
        return None
    fs = chain_files(P)
    if not fs:
        return None
    em = json.loads(json.dumps(rec["em"]))  # kopia
    # wzbogacenie ctx z łańcucha 1 DTE (albo dte sesji)
    nD = (date.fromisoformat(D) - date.fromisoformat(P)).days
    path1 = fs.get(nD) or fs.get(1)
    rows1 = load_strikes(path1)[1] if path1 else []
    em["ctx"] = enrich_ctx(em.get("ctx") or {}, rows1)
    em["src"] = (em.get("src") or "") + " · GEX w jednostkach dostawcy łańcucha"
    em["rows"] = extra_em_rows(D, P, fs, em)
    # opt5 z serii dte >= dni do sesji D (dziś i dalej; pomijamy wygasłe 0 DTE z dnia P)
    series = []
    for n in sorted(k for k in fs if k >= nD):
        exp = (date.fromisoformat(P) + timedelta(days=n)).isoformat()
        days = (date.fromisoformat(exp) - date.fromisoformat(D)).days
        s = series_from(fs[n], exp, days if days > 0 else n, em.get("basis") or 0, em.get("spx"))
        if s:
            series.append(s)
    if not series:
        return dict(em=em, opt5=None, tfp=[], snaps=[{"cut": "23:00", "price": em.get("ref") or em.get("spx")}], date=dm(D) + ".2026")
    # wspólna siatka strike'ów
    ks_sets = [s["_ks"] for s in series]
    kg = sorted(set.intersection(*map(set, ks_sets))) if ks_sets else []
    if len(kg) < 8:
        from collections import Counter
        cnt = Counter(k for ks in ks_sets for k in ks)
        kg = sorted(k for k, c in cnt.items() if c >= max(1, len(series) // 2))
    # wyrównaj k do kg
    for s in series:
        by = {r["k"]: k_row(r) for r in s.pop("_rows")}
        s["k"] = [by.get(k, [0, 0, 0, 0, 0.0]) for k in kg]
        if s["_ks"] != kg:
            s["partial"] = True
        s.pop("_ks", None)
        s.pop("_n", None)
        s["curve"] = []
    su = build_sum(series, kg)
    opt5 = {
        "asof": P,
        "spx": em.get("spx"),
        "kg": kg,
        "grid": [],
        "series": series,
        "sum": su,
        "src": "SPX · łańcuch ttechou (archiwum SPX_CHAIN, okno 24 strike'ów, zrzut 17:00 ET)",
        "T": "dni kalendarzowe do wygaśnięcia / 365",
        "basis": em.get("basis"),
        "basis_src": "US500 − SPX z okna Expected Move",
        "pcr": None,  # uzupełnione później z historii
    }
    return dict(
        em=em,
        opt5=opt5,
        tfp=[],
        snaps=[{"cut": "23:00", "price": em.get("ref") or em.get("spx")}],
        date=f"{date.fromisoformat(D).day:02d}.{date.fromisoformat(D).month:02d}.{date.fromisoformat(D).year}",
    )


def load_optd(html: str) -> tuple[dict, int, int]:
    a = html.index("const OPTD = ")
    start = a + len("const OPTD = ")
    b = html.index(";\n", start)
    return json.loads(html[start:b]), a, b


def main():
    html = HTML.read_text(encoding="utf-8")
    optd, a, b = load_optd(html)
    old_keys = sorted(optd)
    uo = json.loads(OPT.read_text(encoding="utf-8"))
    sess = uo.get("sessions") or {}
    built = {}
    for D, rec in sorted(sess.items()):
        if D < BAR_KEEP_BEFORE:
            continue
        day = build_day(D, rec)
        if day:
            built[D] = day
    # historia P/C ze wszystkich nowo zbudowanych dni
    opt5s = {D: built[D]["opt5"] for D in built if built[D].get("opt5")}
    hist = pcr_hist(built, opt5s)
    if hist:
        for D, o in opt5s.items():
            o["pcr"] = hist
    added, replaced = [], []
    for D, day in built.items():
        if D in optd and D < BAR_KEEP_BEFORE:
            continue
        if D in optd:
            replaced.append(D)
        else:
            added.append(D)
        optd[D] = day
    new_html = html[:a] + "const OPTD = " + json.dumps(optd, ensure_ascii=False, separators=(",", ":")) + html[b:]
    HTML.write_text(new_html, encoding="utf-8")
    cur = None
    if "2026-12-03" in optd and optd["2026-12-03"].get("em"):
        e = optd["2026-12-03"]["em"]
        r0 = (e.get("rows") or [{}])[0]
        ctx = e.get("ctx") or {}
        cur = dict(em=r0.get("em"), lo=r0.get("lo"), hi=r0.get("hi"), ref=r0.get("ref"),
                   asof=e.get("asof"), cw=ctx.get("call_wall"), pw=ctx.get("put_wall"),
                   flip=ctx.get("flip"), gex=ctx.get("gex"), n_rows=len(e.get("rows") or []),
                   n_series=len((optd["2026-12-03"].get("opt5") or {}).get("series") or []),
                   src=e.get("src"))
    print("optd: było", old_keys, "dopisane", added, "zastąpione(>=11.09)", replaced)
    print("sesja 2026-12-03:", json.dumps(cur, ensure_ascii=False))
    print("plik", HTML, "bajtów", HTML.stat().st_size)


if __name__ == "__main__":
    main()
