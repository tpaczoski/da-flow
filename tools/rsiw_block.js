  // v2.15 okno „RSI multi-timeframe (M5 / M15 / H1 / H4)” (28.11.2026, wzór od Tomka). RSI(14) Wilder na ciągłym szeregu M5 ze wszystkich sesji DA Flow do świecy w widoku;
  // M15 / H1 / H4 = świece z kubełków od 23:00, wartość = RSI ostatniej ZAMKNIĘTEJ świecy interwału (schodkowo, bez look-ahead). Zgodność = (ile TF > 55) − (ile TF < 45).
  // TA55: pierwsze wejście wszystkich 4 TF powyżej 55 (▲) albo poniżej 45 (▼). F4_30: pierwsze wejście wszystkich 4 poniżej 30 albo powyżej 70 (◇, kontra). Test 28.11 w notce.
  { const box = $('rsiWin'); if (box) { box.hidden = !S.rsw;
    if (S.rsw) {
      const lc = cols[cols.length - 1], cut = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx), ds = Object.keys(DATA).sort().filter(k => k <= S.day);
      const X = []; for (const k of ds) (DATA[k].boxes || []).forEach((b, i) => { if (!b || (k === S.day && i > cut)) return; const hh = +b[0].slice(0, 2), mm = +b[0].slice(3, 5); X.push({day: k, t: b[0].slice(0, 5), off: ((hh - 23 + 24) % 24) * 60 + mm, o: b[1], h: b[2], l: b[3], c: b[4]}); });
      const n = X.length;
      if (n < 60) $('rsiWinB').innerHTML = '<p class="note" style="padding:10px">Za mało świec M5.</p>';
      else {
        const rsi = cl => { const out = cl.map(() => null); let g = 0, l = 0; for (let i = 1; i < cl.length; i++) { const d = cl[i] - cl[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
            if (i <= 14) { g += up / 14; l += dn / 14; } else { g = (g * 13 + up) / 14; l = (l * 13 + dn) / 14; } if (i >= 14) out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } return out; };
        const R = {M5: rsi(X.map(b => b.c))};
        for (const [tf, mins] of [['M15', 15], ['H1', 60], ['H4', 240]]) { const key = X.map(b => b.day + '|' + Math.floor(b.off / mins)), cl = [], ci = [];
          for (let i = 0; i < n; i++) if (i === n - 1 || key[i + 1] !== key[i]) { cl.push(X[i].c); ci.push(i); }
          // ostatnia świeca TF w dniu bieżącym może być niezamknięta – zamknięta tylko, gdy kolejna świeca M5 ma inny kubełek
          const rr = rsi(cl), v = X.map(() => null); let j = -1; for (let i = 0; i < n; i++) { while (j + 1 < ci.length && ci[j + 1] <= i && (ci[j + 1] < n - 1 || (X[n - 1].off + 5) % mins === 0)) j++; v[i] = j >= 0 ? rr[j] : null; } R[tf] = v; }
        const TFS = ['M5', 'M15', 'H1', 'H4'], st = X.map((_, i) => { const v = TFS.map(t => R[t][i]); if (v.some(z => z == null)) return null; return {L55: v.every(z => z > 55), S45: v.every(z => z < 45), L30: v.every(z => z < 30), S70: v.every(z => z > 70), agr: v.filter(z => z > 55).length - v.filter(z => z < 45).length}; });
        const sig = []; for (let i = 1; i < n; i++) { const a = st[i], b = st[i - 1]; if (!a || !b) continue; if (a.L55 && !b.L55) sig.push([i, 'L']); if (a.S45 && !b.S45) sig.push([i, 'S']); if (a.L30 && !b.L30) sig.push([i, 'F+']); if (a.S70 && !b.S70) sig.push([i, 'F-']); }
        const NS = S.rsN || 3, days = [...new Set(X.map(b => b.day))].slice(-NS), s0 = X.findIndex(b => b.day === days[0]), m = n - s0;
        // świece M15 w widoku
        const M15 = []; for (let i = s0; i < n; i++) { const k = X[i].day + '|' + Math.floor(X[i].off / 15), last = M15[M15.length - 1]; if (!last || last.k !== k) M15.push({k, i0: i, i1: i, o: X[i].o, h: X[i].h, l: X[i].l, c: X[i].c}); else { last.i1 = i; last.h = Math.max(last.h, X[i].h); last.l = Math.min(last.l, X[i].l); last.c = X[i].c; } }
        const W = 1000, L0 = 50, R0 = 70, pw = W - L0 - R0, xx = i => L0 + (i - s0 + .5) / m * pw, H1p = 300, H2 = 190, H3 = 26, G = 14, top2 = H1p + G, top3 = top2 + H2 + G, Ht = top3 + H3 + 26;
        const lo = Math.min(...X.slice(s0).map(b => b.l)), hi = Math.max(...X.slice(s0).map(b => b.h)), pad = (hi - lo) * .05, yP = v => 10 + (hi + pad - v) / (hi - lo + 2 * pad) * (H1p - 20), yR = v => top2 + (100 - v) / 100 * H2;
        let g = '';
        // tła sesji
        days.forEach((d, q) => { const a = X.findIndex(b => b.day === d), z = X.map(b => b.day).lastIndexOf(d); if (q) g += `<line x1="${(xx(a) - pw / m / 2).toFixed(1)}" x2="${(xx(a) - pw / m / 2).toFixed(1)}" y1="0" y2="${top3 + H3}" stroke="var(--line)"/>`;
          g += `<text x="${((xx(a) + xx(z)) / 2).toFixed(1)}" y="12" font-size="10" text-anchor="middle" fill="var(--mut)">Sesja ${d.slice(8)}.${d.slice(5, 7)}${DATA[d].niepelna ? ' · niepełna' : ''}</text>`; });
        // siatka ceny
        { const stp = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].map(q => q * TK * 10).find(q => (hi - lo) / q <= 7) || (hi - lo) / 6; for (let v = Math.ceil((lo - pad) / stp) * stp; v <= hi + pad; v += stp) g += `<line x1="${L0}" x2="${W - R0}" y1="${yP(v).toFixed(1)}" y2="${yP(v).toFixed(1)}" stroke="var(--line)" opacity=".5"/><text x="${L0 - 4}" y="${(yP(v) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="var(--mut)">${PXF(v)}</text>`; }
        const cw = pw / m;
        for (const c of M15) { const up = c.c >= c.o, col = up ? 'var(--buy)' : 'var(--sell)', xa = xx(c.i0) - cw / 2, xb = xx(c.i1) + cw / 2, xm = (xa + xb) / 2, w = Math.max(1, (xb - xa) * .7);
          g += `<line x1="${xm.toFixed(1)}" x2="${xm.toFixed(1)}" y1="${yP(c.h).toFixed(1)}" y2="${yP(c.l).toFixed(1)}" stroke="${col}"/><rect x="${(xm - w / 2).toFixed(1)}" y="${yP(Math.max(c.o, c.c)).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(.8, Math.abs(yP(c.o) - yP(c.c))).toFixed(1)}" fill="${col}" opacity=".85"/>`; }
        g += `<path d="${X.slice(s0).map((b, q) => (q ? 'L' : 'M') + xx(s0 + q).toFixed(1) + ',' + yP(b.c).toFixed(1)).join('')}" fill="none" stroke="var(--mut)" stroke-width=".6" opacity=".6"/>`;
        const cp = X[n - 1].c; g += `<line x1="${L0}" x2="${W - R0}" y1="${yP(cp).toFixed(1)}" y2="${yP(cp).toFixed(1)}" stroke="var(--mut)" stroke-dasharray="1 3"/><text x="${W - R0 + 4}" y="${(yP(cp) + 3).toFixed(1)}" font-size="10" font-weight="700" fill="var(--ink)">${PXF(cp)}</text>`;
        for (const [i, tp] of sig) { if (i < s0) continue; const X0 = xx(i).toFixed(1);
          if (tp === 'L') g += `<text x="${X0}" y="${(yP(X[i].l) + 12).toFixed(1)}" font-size="11" text-anchor="middle" fill="var(--buy)">▲</text>`;
          else if (tp === 'S') g += `<text x="${X0}" y="${(yP(X[i].h) - 3).toFixed(1)}" font-size="11" text-anchor="middle" fill="var(--sell)">▼</text>`;
          else g += `<text x="${X0}" y="${(tp === 'F+' ? yP(X[i].l) + 12 : yP(X[i].h) - 3).toFixed(1)}" font-size="11" text-anchor="middle" fill="var(--ink)">◇</text>`; }
        // panel RSI
        g += `<rect x="${L0}" y="${yR(100)}" width="${pw}" height="${(yR(70) - yR(100)).toFixed(1)}" fill="var(--sell)" opacity=".06"/><rect x="${L0}" y="${yR(30).toFixed(1)}" width="${pw}" height="${(yR(0) - yR(30)).toFixed(1)}" fill="var(--buy)" opacity=".06"/>`;
        for (const [v, dsh] of [[70, ''], [55, '3 3'], [50, ''], [45, '3 3'], [30, '']]) g += `<line x1="${L0}" x2="${W - R0}" y1="${yR(v).toFixed(1)}" y2="${yR(v).toFixed(1)}" stroke="var(--line)"${dsh ? ` stroke-dasharray="${dsh}"` : ''}/><text x="${L0 - 4}" y="${(yR(v) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="var(--mut)">${v}</text>`;
        const RC = {M5: 'var(--mut)', M15: '#e0a526', H1: '#3b82f6', H4: '#a855f7'}, RW = {M5: .8, M15: 1.2, H1: 1.6, H4: 2};
        for (const tf of TFS) { let p = ''; for (let i = s0; i < n; i++) { const v = R[tf][i]; if (v == null) continue; p += (p ? 'L' : 'M') + (xx(i) - cw / 2).toFixed(1) + ',' + yR(v).toFixed(1) + 'H' + (xx(i) + cw / 2).toFixed(1); } g += `<path d="${p}" fill="none" stroke="${RC[tf]}" stroke-width="${RW[tf]}"/>`; }
        { const lab = TFS.map(tf => [tf, R[tf][n - 1]]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]); let last = -1e9; for (const [tf, v] of lab) { const yy = Math.max(yR(v) + 3, last + 11); last = yy; g += `<text x="${W - R0 + 4}" y="${yy.toFixed(1)}" font-size="10" font-weight="700" fill="${RC[tf]}">${tf} ${v.toFixed(0)}</text>`; } }
        // pasek zgodności
        for (let i = s0; i < n; i++) { const a = st[i] ? st[i].agr : null; if (a == null) continue; const col = a > 0 ? 'var(--buy)' : a < 0 ? 'var(--sell)' : 'var(--mut)', op = a === 0 ? .15 : .2 + Math.abs(a) * .18; g += `<rect x="${(xx(i) - cw / 2).toFixed(1)}" y="${top3}" width="${(cw + .3).toFixed(2)}" height="${H3}" fill="${col}" opacity="${op.toFixed(2)}"/>`; }
        g += `<text x="${L0 - 4}" y="${top3 + H3 / 2 + 3}" font-size="9" text-anchor="end" fill="var(--mut)">zgodn.</text>`;
        for (let i = s0; i < n; i += Math.max(1, Math.round(m / 12))) g += `<text x="${xx(i).toFixed(1)}" y="${Ht - 6}" font-size="9" text-anchor="middle" fill="var(--mut)">${X[i].t}${X[i].off < 5 ? ' ' + X[i].day.slice(8) + '.' + X[i].day.slice(5, 7) : ''}</text>`;
        const cur = st[n - 1], ls = sig.filter(s => s[1] === 'L' || s[1] === 'S').slice(-1)[0], nv = sig.filter(s => s[0] >= s0), cnt = tp => nv.filter(s => s[1] === tp).length;
        const btn = v => `<button class="cbtn${NS === v ? ' on' : ''}" data-rsn="${v}">${v === 1 ? '1 sesja' : v + ' sesje'}</button>`;
        $('rsiWinB').innerHTML = `<div style="display:flex;gap:6px;align-items:center;padding:6px 10px">${btn(1)}${btn(3)}${btn(5)}<span class="mut" style="font-size:11px;margin-left:8px">RSI(14): <span style="color:var(--mut)">━ M5</span> · <span style="color:#e0a526">━ M15</span> · <span style="color:#3b82f6">━ H1</span> · <span style="color:#a855f7">━ H4</span> · świece M15, linia = zamknięcie M5 · <span style="color:var(--buy)">▲</span> TA55 long (${cnt('L')}) · <span style="color:var(--sell)">▼</span> TA55 short (${cnt('S')}) · ◇ F4_30 (${cnt('F+') + cnt('F-')})</span></div>`
          + `<svg viewBox="0 0 ${W} ${Ht}" width="100%" style="display:block" role="img" aria-label="RSI wielu interwałów ${INST}">${g}</svg>`
          + `<table class="tb" style="width:calc(100% - 20px);margin:6px 10px;font-size:12px"><tr><th>RSI(14)</th>${TFS.map(t => `<th>${t}</th>`).join('')}<th>zgodność</th><th>ostatni TA55</th></tr><tr><td>teraz</td>${TFS.map(t => { const v = R[t][n - 1]; return `<td style="color:${v > 55 ? 'var(--buy)' : v < 45 ? 'var(--sell)' : 'inherit'}">${v == null ? '—' : v.toFixed(1).replace('.', ',')}</td>`; }).join('')}<td><b style="color:${cur && cur.agr > 0 ? 'var(--buy)' : cur && cur.agr < 0 ? 'var(--sell)' : 'inherit'}">${cur ? (cur.agr > 0 ? '+' : '') + cur.agr : '—'}</b> / 4</td><td>${ls ? `${ls[1] === 'L' ? '▲ long' : '▼ short'} ${X[ls[0]].day.slice(8)}.${X[ls[0]].day.slice(5, 7)} ${X[ls[0]].t} @ ${PXF(X[ls[0]].c)}` : '—'}</td></tr></table>`
          + `<div style="margin:4px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12px"><b>Test 28.11 (8 rynków, 26 sesji DA Flow każdy, zasady ustalone przed liczeniem, wynik w ATR5 ponad średnią sesji, bootstrap po sesjach):</b> TA55 long – 553 wejścia, 60 min −0,001 ATR [−0,014; +0,012], 120 min −0,002 [−0,022; +0,017] – <b>bez przewagi</b>. TA55 short – 1097 wejść, 60 min +0,013 ATR [+0,002; +0,023], 120 min +0,023 [+0,004; +0,041] – istotne, ale bardzo małe (US500 ≈ 3–5 pkt przy ATR5 ~220, przed kosztami), próba z miesiąca spadków i 16 porównań. F4_30 (kontra) – 59 przypadków long, +0,04 ATR [−0,03; +0,11], short 8 – za mało.</div>`
          + `<p class="note" style="padding:2px 12px 8px">RSI(14) Wilder na ciągłym szeregu M5 z sesji DA Flow; M15 / H1 / H4 z kubełków od 23:00, tylko zamknięte świece (schodkowo). Zgodność (pasek) = ile TF ma RSI > 55 minus ile < 45, od −4 (czerwony) do +4 (zielony). TA55 i F4_30 = pierwsze wejście wszystkich 4 TF w strefę. Opis, nie sygnał.</p>`;
        $('rsiWinB').querySelectorAll('[data-rsn]').forEach(b => b.onclick = () => { S.rsN = +b.dataset.rsn; save(); render(true); });
        $('rsiWinPx').textContent = `${INST} · ${days[0].slice(8)}.${days[0].slice(5, 7)}–${S.day.slice(8)}.${S.day.slice(5, 7)} · do ${X[n - 1].t}`;
      } } } }

