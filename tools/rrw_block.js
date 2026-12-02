  // v2.12 okno „Zmiana roli: wsparcie ↔ opór” (28.11.2026). Reguły zamrożone 28.11 przed liczeniem statystyk:
  // poziomy sesji D (znane przed startem D): PDH, PDL, POC/VAH/VAL D-1 (komórki M5), szczyty/dołki H1 (pivot 2+2 świece) z D-1 i D-2; scalanie poziomów bliżej niż 0,05 ATR5.
  // ATR5 = średni zakres 5 poprzednich sesji. Przebicie = pierwsze zamknięcie M5 za poziomem o ≥ 0,05 ATR5 po przeciwnej stronie niż otwarcie sesji.
  // Retest = pierwsza późniejsza świeca, która dotknie poziomu ± 0,05 ATR5. Wynik w 12 świecach M5 od retestu: „utrzymany” – cena odchodzi 0,15 ATR5 w kierunku przebicia,
  // „porażka” – wcześniej zamknięcie M5 z powrotem za poziomem o ≥ 0,05 ATR5; inaczej „bez rozstrzygnięcia”. Kontrola: poziomy z siatki co 10 kroków ceny (TK), > 0,05 ATR od poziomów.
  { const box = $('rrWin'); if (box) { box.hidden = !S.rrw;
    if (S.rrw) {
      const ds = Object.keys(DATA).sort(), lc = cols[cols.length - 1], cut = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx);
      const rng = k => { const b = (DATA[k].boxes || []).filter(Boolean); return b.length ? [Math.min(...b.map(x => x[3])), Math.max(...b.map(x => x[2]))] : null; };
      const vaOf = k => { const m = new Map(); for (const [i, p, bd, ak] of (DATA[k].cells || [])) m.set(p, (m.get(p) || 0) + bd + ak); const ks = [...m.keys()].sort((a, b) => a - b); if (ks.length < 3) return null;
        let pi = 0; ks.forEach((x, j) => { if (m.get(x) > m.get(ks[pi])) pi = j; }); const tot = ks.reduce((a, x) => a + m.get(x), 0); let lo = pi, hi = pi, acc = m.get(ks[pi]);
        while (acc < .7 * tot && (lo > 0 || hi < ks.length - 1)) { const up = hi < ks.length - 1 ? m.get(ks[hi + 1]) : -1, dn = lo > 0 ? m.get(ks[lo - 1]) : -1; if (up >= dn) acc += m.get(ks[++hi]); else acc += m.get(ks[--lo]); }
        return {poc: ks[pi], vah: ks[hi], val: ks[lo]}; };
      const h1 = k => { const g = new Map(); (DATA[k].boxes || []).forEach(b => { if (!b) return; const key = b[0].slice(0, 2); const r = g.get(key); if (!r) g.set(key, {t: key + ':00', h: b[2], l: b[3]}); else { r.h = Math.max(r.h, b[2]); r.l = Math.min(r.l, b[3]); } }); return [...g.values()]; };
      const levelsFor = j => { const D0 = ds[j]; if (j < 5) return null; const prev = ds.slice(j - 5, j).map(rng).filter(Boolean); if (prev.length < 5) return null;
        const atr = prev.reduce((a, r) => a + r[1] - r[0], 0) / prev.length, P = ds[j - 1], pr = rng(P), va = vaOf(P), L = [];
        if (pr) { L.push(['PDH', pr[1]]); L.push(['PDL', pr[0]]); }
        if (va) { L.push(['POC D-1', va.poc]); L.push(['VAH D-1', va.vah]); L.push(['VAL D-1', va.val]); }
        for (const k of [ds[j - 2], P]) { const H = h1(k); for (let q = 2; q < H.length - 2; q++) { const c = H[q];
          if (c.h > Math.max(H[q - 1].h, H[q - 2].h, H[q + 1].h, H[q + 2].h)) L.push([`H1 szczyt ${k.slice(8)}.${k.slice(5, 7)} ${c.t}`, c.h]);
          if (c.l < Math.min(H[q - 1].l, H[q - 2].l, H[q + 1].l, H[q + 2].l)) L.push([`H1 dołek ${k.slice(8)}.${k.slice(5, 7)} ${c.t}`, c.l]); } }
        const tol = .05 * atr, out = []; for (const x of L) if (!out.some(y => Math.abs(y[1] - x[1]) < tol)) out.push(x);
        return {atr, tol, L: out}; };
      const evalLevel = (B, lev, tol, atr, upto) => { // B: [[box, idx]] w kolejności; zwraca zdarzenia dla poziomu
        const ev = {brk: null, dir: 0, rt: null, res: null, resT: null}; const side = B.length ? (B[0][0][1] < lev ? -1 : 1) : 0;
        for (let q = 1; q < B.length && B[q][1] <= upto; q++) { const pc = B[q - 1][0][4], b = B[q][0];
          if (!ev.brk) { if (side < 0 && b[4] >= lev + tol) { ev.brk = q; ev.dir = 1; } else if (side > 0 && b[4] <= lev - tol) { ev.brk = q; ev.dir = -1; } continue; }
          if (!ev.rt) { if (q > ev.brk && b[3] <= lev + tol && b[2] >= lev - tol) ev.rt = q; else continue; }
          if (ev.rt && !ev.res) { for (let r = ev.rt; r < Math.min(B.length, ev.rt + 12) && B[r][1] <= upto; r++) { const c = B[r][0];
              if (ev.dir > 0 ? c[4] <= lev - tol : c[4] >= lev + tol) { ev.res = 'porażka'; ev.resT = r; break; }
              if (ev.dir > 0 ? c[2] >= lev + .15 * atr : c[3] <= lev - .15 * atr) { ev.res = 'utrzymany'; ev.resT = r; break; } }
            if (!ev.res && (B[Math.min(B.length - 1, ev.rt + 11)][1] <= upto) && ev.rt + 11 < B.length) ev.res = 'bez rozstrz.';
            break; } }
        return ev; };
      // statystyki ze wszystkich dni instrumentu (cache na instrument)
      window.RRS = window.RRS || {};
      if (!window.RRS[INST] || window.RRS[INST].n !== ds.length) { const st = {key: {u: 0, p: 0, b: 0}, ctl: {u: 0, p: 0, b: 0}, ses: []};
        for (let j = 5; j < ds.length; j++) { if (DATA[ds[j]].niepelna) continue; const Lv = levelsFor(j); if (!Lv) continue; const B = (DATA[ds[j]].boxes || []).map((b, i) => [b, i]).filter(([b]) => b);
          const r = rng(ds[j]); if (!r) continue; const tally = (o, e) => { if (e.res === 'utrzymany') o.u++; else if (e.res === 'porażka') o.p++; else if (e.rt) o.b++; };
          const k0 = {...st.key}; for (const [, lev] of Lv.L) tally(st.key, evalLevel(B, lev, Lv.tol, Lv.atr, Infinity));
          const c0 = {...st.ctl}; const gs = 10 * TK; for (let lev = Math.ceil(r[0] / gs) * gs; lev <= r[1]; lev = Q(lev + gs)) { if (Lv.L.some(x => Math.abs(x[1] - lev) <= Lv.tol)) continue; tally(st.ctl, evalLevel(B, lev, Lv.tol, Lv.atr, Infinity)); } st.ses.push([st.key.u - k0.u, st.key.p - k0.p, st.ctl.u - c0.u, st.ctl.p - c0.p]); }
        { let s = 7, rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, bs = []; const S5 = st.ses; for (let r = 0; r < 4000 && S5.length; r++) { let a = 0, b = 0, c = 0, d = 0; for (let q = 0; q < S5.length; q++) { const x = S5[Math.floor(rnd() * S5.length)]; a += x[0]; b += x[1]; c += x[2]; d += x[3]; } if (a + b && c + d) bs.push(100 * a / (a + b) - 100 * c / (c + d)); } bs.sort((x, y) => x - y); st.ci = bs.length ? [bs[Math.floor(.025 * bs.length)], bs[Math.floor(.975 * bs.length)]] : null; }
        window.RRS[INST] = {n: ds.length, st}; }
      const ST = window.RRS[INST].st, pct = o => { const t = o.u + o.p; return t ? (100 * o.u / t).toFixed(1).replace('.', ',') + '%' : '—'; };
      const j = ds.indexOf(S.day), Lv = levelsFor(j), B = (D.boxes || []).map((b, i) => [b, i]).filter(([b]) => b), Bc = B.filter(([, i]) => i <= cut);
      if (!Lv || !Bc.length) $('rrWinB').innerHTML = '<p class="note" style="padding:10px">Za mało poprzednich sesji (potrzeba 5) albo brak świec.</p>';
      else {
        const cp = Bc[Bc.length - 1][0][4], rows = Lv.L.map(([nm, lev]) => { const e = evalLevel(B, lev, Lv.tol, Lv.atr, cut), op = B[0][0][1];
          const role0 = lev >= op ? 'opór' : 'wsparcie', roleN = e.brk ? (e.dir > 0 ? (e.res === 'porażka' ? 'opór (zmiana nieudana)' : 'wsparcie (był opór)') : (e.res === 'porażka' ? 'wsparcie (zmiana nieudana)' : 'opór (było wsparcie)')) : (lev >= cp ? 'opór' : 'wsparcie');
          return {nm, lev, e, role0, roleN}; }).sort((a, b) => b.lev - a.lev);
        // wykres M5 do odcięcia
        const cLo = Math.min(...Bc.map(([b]) => b[3])), cHi = Math.max(...Bc.map(([b]) => b[2])), vis = rows.filter(r => r.lev >= cLo - .3 * Lv.atr && r.lev <= cHi + .3 * Lv.atr);
        const W = 1000, H = 380, L0 = 8, R0 = 165, lo = Math.min(cLo, ...vis.map(r => r.lev)), hi = Math.max(cHi, ...vis.map(r => r.lev)), pad = (hi - lo) * .04 || 1;
        const vLo = lo - pad, vHi = hi + pad, y = v => 10 + (vHi - v) / (vHi - vLo) * (H - 30), cw = (W - L0 - R0) / Math.max(1, Bc.length), x = q => L0 + (q + .5) * cw; let g = '';
        for (const r of vis) { const col = r.roleN.startsWith('wsparcie') ? 'var(--buy)' : 'var(--sell)', dash = r.e.brk ? '' : '4 3';
          g += `<line x1="${L0}" x2="${W - R0}" y1="${y(r.lev).toFixed(1)}" y2="${y(r.lev).toFixed(1)}" stroke="${col}" stroke-dasharray="${dash}" stroke-width="${r.e.brk ? 1.6 : 1}" opacity=".85"/><text x="${W - R0 + 4}" y="${(y(r.lev) + 3).toFixed(1)}" font-size="9.5" fill="${col}">${r.nm} ${PXF(r.lev)}</text>`; }
        Bc.forEach(([b], q) => { const up = b[4] >= b[1], col = up ? 'var(--buy)' : 'var(--sell)'; g += `<line x1="${x(q).toFixed(1)}" x2="${x(q).toFixed(1)}" y1="${y(b[2]).toFixed(1)}" y2="${y(b[3]).toFixed(1)}" stroke="${col}"/><rect x="${(x(q) - cw * .35).toFixed(1)}" y="${y(Math.max(b[1], b[4])).toFixed(1)}" width="${(cw * .7).toFixed(1)}" height="${Math.max(.8, Math.abs(y(b[1]) - y(b[4]))).toFixed(1)}" fill="${col}" opacity=".8"/>`; });
        for (const r of vis) { const e = r.e; if (e.brk && e.brk < Bc.length) g += `<text x="${x(e.brk).toFixed(1)}" y="${(y(r.lev) + (e.dir > 0 ? 13 : -5)).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--ink)">${e.dir > 0 ? '▲' : '▼'}</text>`;
          if (e.rt && e.rt < Bc.length) { const c = e.res === 'utrzymany' ? 'var(--buy)' : e.res === 'porażka' ? 'var(--sell)' : 'var(--mut)'; g += `<circle cx="${x(e.rt).toFixed(1)}" cy="${y(r.lev).toFixed(1)}" r="4.5" fill="${c}" stroke="var(--bg,#fff)" stroke-width="1.2"/>`; } }
        Bc.forEach(([b], q) => { if (q % Math.max(1, Math.ceil(Bc.length / 12)) === 0) g += `<text x="${x(q).toFixed(1)}" y="${H - 6}" font-size="9" fill="var(--mut)" text-anchor="middle">${b[0].slice(0, 5)}</text>`; });
        const tm = q => q != null && Bc[q] ? Bc[q][0][0].slice(0, 5) : '—';
        const tb = rows.map(r => { const e = r.e, rc = e.res === 'utrzymany' ? 'var(--buy)' : e.res === 'porażka' ? 'var(--sell)' : 'var(--mut)';
          return `<tr><td>${r.nm}</td><td>${PXF(r.lev)}</td><td>${r.role0}</td><td>${e.brk && e.brk < Bc.length ? (e.dir > 0 ? '▲ ' : '▼ ') + tm(e.brk) : '—'}</td><td>${e.rt && e.rt < Bc.length ? tm(e.rt) : '—'}</td><td style="color:${rc}">${e.res && (e.resT == null || e.resT < Bc.length) ? e.res : (e.rt && e.rt < Bc.length ? 'w toku' : '—')}</td><td>${r.roleN}</td><td>${((r.lev - cp) / Lv.atr).toFixed(2).replace('.', ',')}</td></tr>`; }).join('');
        const dpp = (() => { const a = ST.key.u + ST.key.p, c = ST.ctl.u + ST.ctl.p; return a && c ? ((100 * ST.key.u / a) - (100 * ST.ctl.u / c)).toFixed(1).replace('.', ',') : '—'; })();
        $('rrWinB').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block" role="img" aria-label="Zmiana roli poziomów ${INST}">${g}</svg>`
          + `<div class="mut" style="font-size:11px;padding:0 10px">linia ciągła = poziom przebity dziś, przerywana = nieprzebity · zielona = rola wsparcia, czerwona = oporu · ▲▼ przebicie · ● retest: <span style="color:var(--buy)">utrzymany</span> / <span style="color:var(--sell)">porażka</span> / <span style="color:var(--mut)">bez rozstrzygnięcia</span></div>`
          + `<table class="tb" style="width:calc(100% - 20px);margin:8px 10px;font-size:12px"><tr><th>poziom</th><th>cena</th><th>rola na otwarciu</th><th>przebicie</th><th>retest</th><th>wynik (60 min)</th><th>rola teraz</th><th>odl. (ATR)</th></tr>${tb}</table>`
          + `<div style="margin:4px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12.5px"><b>Statystyka ${INST}, wszystkie sesje w DA Flow (${ds.length - 5}):</b> poziomy sesji – retestów ${ST.key.u + ST.key.p + ST.key.b}, utrzymany ${ST.key.u}, porażka ${ST.key.p}, bez rozstrzygnięcia ${ST.key.b} → <b>utrzymany ${pct(ST.key)}</b> rozstrzygniętych · kontrola (siatka co ${PXF(10 * TK)}) – ${ST.ctl.u + ST.ctl.p + ST.ctl.b} retestów, utrzymany ${pct(ST.ctl)} · różnica ${dpp} pkt proc.${ST.ci ? ` [95% bootstrap po sesjach: ${ST.ci[0].toFixed(1).replace('.', ',')}; ${ST.ci[1].toFixed(1).replace('.', ',')}]` : ''}</div>`
          + `<p class="note" style="padding:4px 12px 8px">Reguła „wsparcie staje się oporem i odwrotnie”: poziom przebity zamknięciem M5 (≥ 0,05 ATR5) przy pierwszym powrocie powinien zatrzymać cenę po nowej stronie. Wynik w 12 świecach M5 od retestu: utrzymany = odejście 0,15 ATR5 w kierunku przebicia, porażka = zamknięcie z powrotem za poziomem. Poziomy: PDH, PDL, POC/VAH/VAL D-1, szczyty i dołki H1 (2+2) z D-1 i D-2, scalone w 0,05 ATR. Kontrola – te same zasady na zwykłych poziomach co ${PXF(10 * TK)}. Na wykresie poziomy w zasięgu 0,3 ATR od ceny dnia; w tabeli wszystkie. Opis, bez kosztów; próba = sesje w DA Flow tego instrumentu; przedział – bootstrap po sesjach. ATR5 ${PXF(Lv.atr)}.</p>`;
        $('rrWinPx').innerHTML = `${INST} · ${S.day.slice(8)}.${S.day.slice(5, 7)} · do ${Bc[Bc.length - 1][0][0].slice(0, 5)} · cena ${PXF(cp)}`;
      } } } }

