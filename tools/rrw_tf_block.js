      // v2.13 wyższe interwały (H1 / H4 / D1), reguły zamrożone 28.11 przed liczeniem: poziomy = pivoty k+k (szczyt / dołek) aktywne od potwierdzenia (p+k+1) przez LB świec;
      // ATR14 interwału na świecy aktywacji; tolerancja 0,1 ATR; strona startowa = zamknięcie przy aktywacji; przebicie = pierwsze zamknięcie po drugiej stronie ≥ tol;
      // retest = pierwsze późniejsze dotknięcie ± tol; wynik w M świecach: utrzymany = odejście 0,5 ATR w kierunku przebicia, porażka = zamknięcie z powrotem ≥ tol.
      // Kontrola: dla każdego pivota 2 poziomy ± 1 ATR od jego ceny (pomijane, gdy bliżej niż tol od aktywnego pivota). Bootstrap po pivotach.
      // H1 / H4 z sesji DA Flow (kubełki od 23:00), D1 jak w oknie Ichimoku (Barchart przeskalowany + sesje DA Flow).
      const P = {H1: {k: 3, LB: 120, M: 6, NV: 120}, H4: {k: 2, LB: 60, M: 3, NV: 90}, D1: {k: 3, LB: 120, M: 5, NV: 120}}[RTF];
      const lc2 = cols[cols.length - 1], cut2 = lc2.parts ? lc2.parts.slice(-1)[0].idx : (lc2.last ?? lc2.idx), dsA = Object.keys(DATA).sort().filter(k => k <= S.day);
      const daily = k => { const bx = (DATA[k].boxes || []).map((b, i) => [b, i]).filter(([b, i]) => b && (k !== S.day || i <= cut2)).map(x => x[0]); return bx.length ? [k, bx[0][1], Math.max(...bx.map(b => b[2])), Math.min(...bx.map(b => b[3])), bx[bx.length - 1][4]] : null; };
      let X = null, msg = '';
      if (RTF === 'D1') {
        if (window.ICHD === undefined) { window.ICHD = null; fetch('data/ichi.json').then(r => r.json()).then(j => { window.ICHD = j; render(true); }).catch(() => { window.ICHD = {err: 1}; render(true); }); }
        if (!window.ICHD) msg = 'Wczytywanie danych dziennych…'; else if (window.ICHD.err) msg = 'Brak pliku data/ichi.json.';
        else { const src = (window.ICHD.d || {})[INST] || [], loc = dsA.map(daily).filter(Boolean), f0 = loc.length ? loc[0][0] : '9999', sm = new Map(src.map(r => [r[0], r]));
          const rat = loc.filter(r => sm.has(r[0])).map(r => r[4] / sm.get(r[0])[4]).sort((a, b) => a - b), ratio = rat.length ? rat[Math.floor(rat.length / 2)] : null;
          X = ratio == null ? loc : src.filter(r => r[0] < f0).map(r => [r[0], r[1] * ratio, r[2] * ratio, r[3] * ratio, r[4] * ratio]).concat(loc);
          X = X.map(r => ({t: r[0], lab: r[0].slice(8) + '.' + r[0].slice(5, 7), o: r[1], h: r[2], l: r[3], c: r[4]})); }
      } else {
        X = []; for (const k of dsA) { let cur = null; (DATA[k].boxes || []).forEach((b, i) => { if (!b || (k === S.day && i > cut2)) return; const hh = +b[0].slice(0, 2), off = (hh - 23 + 24) % 24, key = RTF === 'H1' ? off : Math.floor(off / 4);
            if (!cur || cur.key !== key) { cur = {key, t: k + ' ' + b[0].slice(0, 2), lab: k.slice(8) + '.' + k.slice(5, 7) + ' ' + b[0].slice(0, 2) + 'h', o: b[1], h: b[2], l: b[3], c: b[4]}; X.push(cur); }
            else { cur.h = Math.max(cur.h, b[2]); cur.l = Math.min(cur.l, b[3]); cur.c = b[4]; } }); }
      }
      if (!X || X.length < 60) { $('rrWinB').innerHTML = rrBar + `<p class="note" style="padding:10px">${msg || `Za mało świec ${RTF} (${X ? X.length : 0}) – potrzeba ≥ 60.`}</p>`; $('rrWinPx').textContent = `${INST} · ${RTF}`; }
      else {
        const n = X.length, TR = X.map((b, i) => i ? Math.max(b.h - b.l, Math.abs(b.h - X[i - 1].c), Math.abs(b.l - X[i - 1].c)) : b.h - b.l);
        const ATR = TR.map((_, i) => { const a = TR.slice(Math.max(0, i - 13), i + 1); return a.reduce((s, v) => s + v, 0) / a.length; });
        const piv = []; for (let i = P.k; i < n - P.k; i++) { let hi = true, lo = true; for (let j = i - P.k; j <= i + P.k; j++) { if (j === i) continue; if (X[j].h >= X[i].h) hi = false; if (X[j].l <= X[i].l) lo = false; } if (hi) piv.push({i, typ: 'H', lev: X[i].h}); if (lo) piv.push({i, typ: 'L', lev: X[i].l}); }
        const ev = (lev, a0, end, upto) => { const atr = ATR[a0], tol = .1 * atr, side = X[a0].c < lev ? -1 : 1, e = {brk: null, dir: 0, rt: null, res: null, resI: null};
          for (let q = a0 + 1; q <= Math.min(end, upto); q++) { const b = X[q];
            if (e.brk == null) { if (side < 0 && b.c >= lev + tol) { e.brk = q; e.dir = 1; } else if (side > 0 && b.c <= lev - tol) { e.brk = q; e.dir = -1; } continue; }
            if (e.rt == null) { if (b.l <= lev + tol && b.h >= lev - tol) e.rt = q; else continue; }
            for (let r = e.rt; r <= Math.min(e.rt + P.M - 1, upto, n - 1); r++) { const c = X[r];
              if (e.dir > 0 ? c.c <= lev - tol : c.c >= lev + tol) { e.res = 'porażka'; e.resI = r; break; }
              if (e.dir > 0 ? c.h >= lev + .5 * atr : c.l <= lev - .5 * atr) { e.res = 'utrzymany'; e.resI = r; break; } }
            if (!e.res && e.rt + P.M - 1 <= Math.min(upto, n - 1)) e.res = 'bez rozstrz.';
            break; }
          return e; };
        // statystyka po pivotach
        const per = []; for (const p of piv) { const a0 = p.i + P.k + 1; if (a0 >= n - 1) continue; const end = a0 + P.LB, atr = ATR[a0], tol = .1 * atr, k1 = ev(p.lev, a0, end, n - 1), out = [0, 0, 0, 0];
          if (k1.res === 'utrzymany') out[0]++; else if (k1.res === 'porażka') out[1]++;
          for (const cl of [p.lev + atr, p.lev - atr]) { if (piv.some(o => o !== p && o.i + P.k + 1 <= a0 && a0 <= o.i + P.k + 1 + P.LB && Math.abs(o.lev - cl) < tol)) continue; const c1 = ev(cl, a0, end, n - 1); if (c1.res === 'utrzymany') out[2]++; else if (c1.res === 'porażka') out[3]++; }
          per.push(out); }
        const sum = per.reduce((a, o) => a.map((v, i) => v + o[i]), [0, 0, 0, 0]), pc = (u, f) => u + f ? 100 * u / (u + f) : null;
        let ci = null; if (per.length > 5) { let s = 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, bs = [];
          for (let r = 0; r < 2000; r++) { const t = [0, 0, 0, 0]; for (let q = 0; q < per.length; q++) { const o = per[Math.floor(rnd() * per.length)]; for (let z = 0; z < 4; z++) t[z] += o[z]; } const a = pc(t[0], t[1]), b = pc(t[2], t[3]); if (a != null && b != null) bs.push(a - b); }
          bs.sort((a, b) => a - b); ci = [bs[Math.floor(.025 * bs.length)], bs[Math.floor(.975 * bs.length)]]; }
        // widok: ostatnie NV świec, poziomy aktywne w widoku
        const s0 = Math.max(0, n - P.NV), i0 = n - 1, cp = X[i0].c;
        const act = piv.filter(p => { const a0 = p.i + P.k + 1; return a0 <= i0 && a0 + P.LB >= s0; }).map(p => { const a0 = p.i + P.k + 1, e = ev(p.lev, a0, a0 + P.LB, i0);
          const roleN = e.brk != null ? (e.res === 'porażka' ? (e.dir > 0 ? 'opór (zmiana nieudana)' : 'wsparcie (zmiana nieudana)') : (e.dir > 0 ? 'wsparcie (był opór)' : 'opór (było wsparcie)')) : (p.lev >= cp ? 'opór' : 'wsparcie');
          return {...p, a0, e, roleN, live: a0 + P.LB >= i0}; });
        const merged = []; for (const r of act.sort((a, b) => b.i - a.i)) if (!merged.some(m => Math.abs(m.lev - r.lev) < .1 * ATR[i0])) merged.push(r);
        const lo0 = Math.min(...X.slice(s0).map(b => b.l)), hi0 = Math.max(...X.slice(s0).map(b => b.h)), vis = merged.filter(r => r.lev >= lo0 - .5 * ATR[i0] && r.lev <= hi0 + .5 * ATR[i0]);
        const W = 1000, Hh = 380, L0 = 8, R0 = 150, cnt = n - s0, cw = (W - L0 - R0) / cnt, xx = k => L0 + (k - s0 + .5) * cw, pad = (hi0 - lo0) * .04, vLo = Math.min(lo0, ...vis.map(r => r.lev)) - pad, vHi = Math.max(hi0, ...vis.map(r => r.lev)) + pad, y = v => 10 + (vHi - v) / (vHi - vLo) * (Hh - 30);
        let g = ''; const LY = new Map(); { let last = -1e9; for (const r of vis.filter(r => r.live).sort((a, b) => y(a.lev) - y(b.lev))) { const v = Math.max(y(r.lev) + 3, last + 11); LY.set(r, v); last = v; } }
        for (const r of vis) { const col = r.roleN.startsWith('wsparcie') ? 'var(--buy)' : 'var(--sell)', xs = xx(Math.max(s0, r.a0)) , xe = r.live ? W - R0 : xx(Math.min(i0, r.a0 + P.LB));
          g += `<line x1="${xs.toFixed(1)}" x2="${xe.toFixed(1)}" y1="${y(r.lev).toFixed(1)}" y2="${y(r.lev).toFixed(1)}" stroke="${col}" stroke-width="${r.e.brk != null ? 1.6 : 1}" stroke-dasharray="${r.e.brk != null ? '' : '4 3'}" opacity="${r.live ? .9 : .45}"/>`;
          if (r.live) g += `<text x="${W - R0 + 4}" y="${(LY.get(r) ?? y(r.lev) + 3).toFixed(1)}" font-size="9.5" fill="${col}">${r.typ === 'H' ? 'szczyt' : 'dołek'} ${X[r.i].lab} ${PXF(r.lev)}</text>`; }
        for (let k = s0; k < n; k++) { const b = X[k], up = b.c >= b.o, col = up ? 'var(--buy)' : 'var(--sell)', x0 = xx(k);
          g += `<line x1="${x0.toFixed(1)}" x2="${x0.toFixed(1)}" y1="${y(b.h).toFixed(1)}" y2="${y(b.l).toFixed(1)}" stroke="${col}"/><rect x="${(x0 - cw * .35).toFixed(1)}" y="${y(Math.max(b.o, b.c)).toFixed(1)}" width="${(cw * .7).toFixed(1)}" height="${Math.max(.8, Math.abs(y(b.o) - y(b.c))).toFixed(1)}" fill="${col}" opacity=".8"/>`; }
        for (const r of vis) { const e = r.e; if (e.brk != null && e.brk >= s0) g += `<text x="${xx(e.brk).toFixed(1)}" y="${(y(r.lev) + (e.dir > 0 ? 13 : -5)).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--ink)">${e.dir > 0 ? '▲' : '▼'}</text>`;
          if (e.rt != null && e.rt >= s0) { const c = e.res === 'utrzymany' ? 'var(--buy)' : e.res === 'porażka' ? 'var(--sell)' : 'var(--mut)'; g += `<circle cx="${xx(e.rt).toFixed(1)}" cy="${y(r.lev).toFixed(1)}" r="4.5" fill="${c}" stroke="var(--bg,#fff)" stroke-width="1.2"/>`; } }
        for (let k = s0; k < n; k += Math.max(1, Math.round(cnt / 10))) g += `<text x="${xx(k).toFixed(1)}" y="${Hh - 6}" font-size="9" fill="var(--mut)" text-anchor="middle">${X[k].lab}</text>`;
        const live = merged.filter(r => r.live).sort((a, b) => b.lev - a.lev);
        const tb = live.map(r => { const e = r.e, rc = e.res === 'utrzymany' ? 'var(--buy)' : e.res === 'porażka' ? 'var(--sell)' : 'var(--mut)';
          return `<tr><td>${r.typ === 'H' ? 'szczyt' : 'dołek'} ${X[r.i].lab}</td><td>${PXF(r.lev)}</td><td>${X[r.a0].c < r.lev ? 'opór' : 'wsparcie'}</td><td>${e.brk != null ? (e.dir > 0 ? '▲ ' : '▼ ') + X[e.brk].lab : '—'}</td><td>${e.rt != null ? X[e.rt].lab : '—'}</td><td style="color:${rc}">${e.res || (e.rt != null ? 'w toku' : '—')}</td><td>${r.roleN}</td><td>${((r.lev - cp) / ATR[i0]).toFixed(2).replace('.', ',')}</td></tr>`; }).join('');
        const f1 = v => v == null ? '—' : v.toFixed(1).replace('.', ',');
        $('rrWinB').innerHTML = rrBar + `<svg viewBox="0 0 ${W} ${Hh}" width="100%" style="display:block" role="img" aria-label="Zmiana roli ${RTF} ${INST}">${g}</svg>`
          + `<div class="mut" style="font-size:11px;padding:0 10px">linia ciągła = poziom przebity, przerywana = nieprzebity · jaśniejsza = poziom wygasły (po ${P.LB} świecach) · zielona = rola wsparcia, czerwona = oporu · ▲▼ przebicie · ● retest: <span style="color:var(--buy)">utrzymany</span> / <span style="color:var(--sell)">porażka</span></div>`
          + `<table class="tb" style="width:calc(100% - 20px);margin:8px 10px;font-size:12px"><tr><th>poziom (pivot ${P.k}+${P.k})</th><th>cena</th><th>rola przy aktywacji</th><th>przebicie</th><th>retest</th><th>wynik (${P.M} świec)</th><th>rola teraz</th><th>odl. (ATR ${RTF})</th></tr>${tb || '<tr><td colspan="8" class="mut">brak aktywnych poziomów</td></tr>'}</table>`
          + `<div style="margin:4px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12.5px"><b>Statystyka ${INST} ${RTF}, ${n} świec, ${per.length} pivotów:</b> poziomy – utrzymany ${sum[0]}, porażka ${sum[1]} → <b>${f1(pc(sum[0], sum[1]))}%</b> · kontrola (± 1 ATR od pivota) – utrzymany ${sum[2]}, porażka ${sum[3]} → ${f1(pc(sum[2], sum[3]))}% · różnica ${f1(pc(sum[0], sum[1]) != null && pc(sum[2], sum[3]) != null ? pc(sum[0], sum[1]) - pc(sum[2], sum[3]) : null)} pkt proc.${ci ? ` [95% bootstrap po pivotach: ${f1(ci[0])}; ${f1(ci[1])}]` : ''}${sum[0] + sum[1] < 30 ? ' · <b>mała próba</b>' : ''}</div>`
          + `<p class="note" style="padding:4px 12px 8px">${RTF}: poziomy = pivoty ${P.k}+${P.k}, aktywne przez ${P.LB} świec od potwierdzenia. Przebicie = pierwsze zamknięcie ≥ 0,1 ATR14 po drugiej stronie niż przy aktywacji; retest = pierwsze dotknięcie ± 0,1 ATR; wynik w ${P.M} świecach: utrzymany = 0,5 ATR w kierunku przebicia, porażka = zamknięcie z powrotem. ${RTF === 'D1' ? 'D1: Barchart przeskalowany do ceny instrumentu + sesje DA Flow.' : RTF + ' z sesji DA Flow (kubełki od 23:00).'} Opis, bez kosztów.</p>`;
        $('rrWinPx').innerHTML = `${INST} · ${RTF} · do ${X[i0].lab} · cena ${PXF(cp)}`;
      }
