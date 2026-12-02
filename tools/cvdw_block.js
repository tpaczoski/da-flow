  // v2.17 okno „CVD multi-timeframe (M5 / M15 / H1 / H4)” (28.11.2026, wzór od Tomka). Delta świecy M5 = suma (ask − bid) z komórek footprintu; dni z footprintem szacowanym (M1) = brak delty.
  // M15 / H1 / H4 = świece z kubełków od 23:00, tylko zamknięte (schodkowo). CVD TF = suma delt N ostatnich świec (M5 12, M15 8, H1 6, H4 3), z = suma / √(suma kwadratów).
  // Okno ważne, gdy świece ciągłe (odstęp końców ≤ interwał + 60 min). Zgodność = (ile TF z > +1) − (ile z < −1). A4 = pierwsze wejście zgodności ±4;
  // DV2 = nowy 4-godz. szczyt (dołek) przy zgodności ≤ −2 (≥ +2), kontra. Test 28.11 w notce.
  { const box = $('cvdWin'); if (box) { box.hidden = !S.cvw;
    if (S.cvw) {
      const lc = cols[cols.length - 1], cut = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx), ds = Object.keys(DATA).sort().filter(k => k <= S.day), X = [];
      for (const k of ds) { const P = DATA[k], est = String(P.src || '').startsWith('M1 (footprint szacowany');
        if (!P._dlt) { const dl = new Map(); for (const [i, , bd, ak] of P.cells || []) dl.set(i, (dl.get(i) || 0) + ak - bd); P._dlt = dl; }
        const base = Date.parse(k + 'T00:00:00Z') / 6e4 - 60;
        (P.boxes || []).forEach((b, i) => { if (!b || (k === S.day && i > cut)) return; const off = ((+b[0].slice(0, 2) - 23 + 24) % 24) * 60 + +b[0].slice(3, 5);
          X.push({day: k, t: b[0].slice(0, 5), off, abs: base + off, o: b[1], h: b[2], l: b[3], c: b[4], d: est ? null : (P._dlt.get(i) || 0)}); }); }
      const n = X.length;
      if (n < 60) $('cvdWinB').innerHTML = '<p class="note" style="padding:10px">Za mało świec M5.</p>';
      else {
        const BR = S.cvBr !== false, CFG = [['M5', 5, 12], ['M15', 15, 8], ['H1', 60, 6], ['H4', 240, 3]], TFS = CFG.map(c => c[0]), Z = {};
        for (const [tf, mins, N] of CFG) { const C = [];
          for (let i = 0; i < n; i++) { const key = X[i].day + '|' + Math.floor(X[i].off / mins), c = C[C.length - 1];
            if (c && c.key === key) { c.i1 = i; c.end = X[i].abs + 5; c.d = c.d == null || X[i].d == null ? null : c.d + X[i].d; } else C.push({key, i1: i, end: X[i].abs + 5, d: X[i].d}); }
          // ostatnia świeca TF może być niezamknięta – zamknięta, gdy koniec ostatniej M5 domyka kubełek
          const closed = j => j < C.length - 1 || (X[n - 1].off + 5) % mins === 0;
          const zc = C.map((_, j) => { if (j < N - 1) return null; const w = C.slice(j - N + 1, j + 1); if (w.some(c => c.d == null)) return null; if (!BR) for (let q = 0; q < N - 1; q++) if (w[q + 1].end - w[q].end > mins + 60) return null;
            const s = w.reduce((a, c) => a + c.d, 0), q2 = Math.sqrt(w.reduce((a, c) => a + c.d * c.d, 0)); return q2 ? s / q2 : 0; });
          const v = X.map(() => null); let j = -1; for (let i = 0; i < n; i++) { while (j + 1 < C.length && C[j + 1].i1 <= i && closed(j + 1)) j++; v[i] = j >= 0 && (BR || X[i].abs + 5 - C[j].end <= mins + 60) ? zc[j] : null; } Z[tf] = v; }
        const agr = X.map((_, i) => { const v = TFS.map(t => Z[t][i]); return v.some(z => z == null) ? null : v.filter(z => z > 1).length - v.filter(z => z < -1).length; });
        const sig = []; let pDL = false, pDS = false;
        for (let i = 1; i < n; i++) { const a = agr[i], pa = agr[i - 1]; let dl = false, ds_ = false;
          if (a != null) { if (a === 4 && pa !== 4) sig.push([i, 'L']); if (a === -4 && pa !== -4) sig.push([i, 'S']);
            if (i >= 48 && X[i].abs - X[i - 48].abs <= 48 * 5 + 60) { let mh = -Infinity, ml = Infinity; for (let q = i - 48; q < i; q++) { mh = Math.max(mh, X[q].h); ml = Math.min(ml, X[q].l); }
              ds_ = X[i].h > mh && a <= -2; dl = X[i].l < ml && a >= 2; } }
          if (ds_ && !pDS) sig.push([i, 'DS']); if (dl && !pDL) sig.push([i, 'DL']); pDS = ds_; pDL = dl; }
        const NS = S.cvN || 3, days = [...new Set(X.map(b => b.day))].slice(-NS), s0 = X.findIndex(b => b.day === days[0]), m = n - s0;
        const M15 = []; for (let i = s0; i < n; i++) { const k = X[i].day + '|' + Math.floor(X[i].off / 15), last = M15[M15.length - 1]; if (!last || last.k !== k) M15.push({k, i0: i, i1: i, o: X[i].o, h: X[i].h, l: X[i].l, c: X[i].c}); else { last.i1 = i; last.h = Math.max(last.h, X[i].h); last.l = Math.min(last.l, X[i].l); last.c = X[i].c; } }
        const W = 1000, L0 = 50, R0 = 70, pw = W - L0 - R0, xx = i => L0 + (i - s0 + .5) / m * pw, H1p = 300, H2 = 190, H3 = 26, G = 14, top2 = H1p + G, top3 = top2 + H2 + G, Ht = top3 + H3 + 26, cw = pw / m;
        const lo = Math.min(...X.slice(s0).map(b => b.l)), hi = Math.max(...X.slice(s0).map(b => b.h)), pad = (hi - lo) * .05, yP = v => 10 + (hi + pad - v) / (hi - lo + 2 * pad) * (H1p - 20);
        const zMax = 3, yZ = v => top2 + (zMax - Math.max(-zMax, Math.min(zMax, v))) / (2 * zMax) * H2;
        let g = '';
        days.forEach((d, q) => { const a = X.findIndex(b => b.day === d), z = X.map(b => b.day).lastIndexOf(d); if (q) g += `<line x1="${(xx(a) - cw / 2).toFixed(1)}" x2="${(xx(a) - cw / 2).toFixed(1)}" y1="0" y2="${top3 + H3}" stroke="var(--line)"/>`;
          const est = String(DATA[d].src || '').startsWith('M1 (footprint szacowany');
          g += `<text x="${((xx(a) + xx(z)) / 2).toFixed(1)}" y="12" font-size="10" text-anchor="middle" fill="var(--mut)">Sesja ${d.slice(8)}.${d.slice(5, 7)}${DATA[d].niepelna ? ' · niepełna' : ''}${est ? ' · footprint szacowany – bez delty' : ''}</text>`; });
        { const stp = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].map(q => q * TK * 10).find(q => (hi - lo) / q <= 7) || (hi - lo) / 6; for (let v = Math.ceil((lo - pad) / stp) * stp; v <= hi + pad; v += stp) g += `<line x1="${L0}" x2="${W - R0}" y1="${yP(v).toFixed(1)}" y2="${yP(v).toFixed(1)}" stroke="var(--line)" opacity=".5"/><text x="${L0 - 4}" y="${(yP(v) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="var(--mut)">${PXF(v)}</text>`; }
        for (const c of M15) { const up = c.c >= c.o, col = up ? 'var(--buy)' : 'var(--sell)', xa = xx(c.i0) - cw / 2, xb = xx(c.i1) + cw / 2, xm = (xa + xb) / 2, w = Math.max(1, (xb - xa) * .7);
          g += `<line x1="${xm.toFixed(1)}" x2="${xm.toFixed(1)}" y1="${yP(c.h).toFixed(1)}" y2="${yP(c.l).toFixed(1)}" stroke="${col}"/><rect x="${(xm - w / 2).toFixed(1)}" y="${yP(Math.max(c.o, c.c)).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(.8, Math.abs(yP(c.o) - yP(c.c))).toFixed(1)}" fill="${col}" opacity=".85"/>`; }
        g += `<path d="${X.slice(s0).map((b, q) => (q ? 'L' : 'M') + xx(s0 + q).toFixed(1) + ',' + yP(b.c).toFixed(1)).join('')}" fill="none" stroke="var(--mut)" stroke-width=".6" opacity=".6"/>`;
        const cp = X[n - 1].c; g += `<line x1="${L0}" x2="${W - R0}" y1="${yP(cp).toFixed(1)}" y2="${yP(cp).toFixed(1)}" stroke="var(--mut)" stroke-dasharray="1 3"/><text x="${W - R0 + 4}" y="${(yP(cp) + 3).toFixed(1)}" font-size="10" font-weight="700" fill="var(--ink)">${PXF(cp)}</text>`;
        for (const [i, tp] of sig) { if (i < s0) continue; const X0 = xx(i).toFixed(1);
          if (tp === 'L') g += `<text x="${X0}" y="${(yP(X[i].l) + 12).toFixed(1)}" font-size="11" text-anchor="middle" fill="var(--buy)">▲</text>`;
          else if (tp === 'S') g += `<text x="${X0}" y="${(yP(X[i].h) - 3).toFixed(1)}" font-size="11" text-anchor="middle" fill="var(--sell)">▼</text>`;
          else g += `<text x="${X0}" y="${(tp === 'DL' ? yP(X[i].l) + 12 : yP(X[i].h) - 3).toFixed(1)}" font-size="12" text-anchor="middle" fill="${tp === 'DL' ? '#3b82f6' : '#f59e0b'}">◇</text>`; }
        // panel z-score
        g += `<rect x="${L0}" y="${yZ(zMax).toFixed(1)}" width="${pw}" height="${(yZ(1) - yZ(zMax)).toFixed(1)}" fill="var(--buy)" opacity=".06"/><rect x="${L0}" y="${yZ(-1).toFixed(1)}" width="${pw}" height="${(yZ(-zMax) - yZ(-1)).toFixed(1)}" fill="var(--sell)" opacity=".06"/>`;
        for (const v of [2, 1, 0, -1, -2]) g += `<line x1="${L0}" x2="${W - R0}" y1="${yZ(v).toFixed(1)}" y2="${yZ(v).toFixed(1)}" stroke="var(--line)"${Math.abs(v) === 1 ? ' stroke-dasharray="3 3"' : ''}/><text x="${L0 - 4}" y="${(yZ(v) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="var(--mut)">${v > 0 ? '+' + v : v}</text>`;
        const RC = {M5: 'var(--mut)', M15: '#e0a526', H1: '#3b82f6', H4: '#a855f7'}, RW = {M5: .8, M15: 1.2, H1: 1.6, H4: 2};
        for (const tf of TFS) { let p = '', on = false; for (let i = s0; i < n; i++) { const v = Z[tf][i]; if (v == null) { on = false; continue; } p += (on ? 'L' : 'M') + (xx(i) - cw / 2).toFixed(1) + ',' + yZ(v).toFixed(1) + 'H' + (xx(i) + cw / 2).toFixed(1); on = true; } g += `<path d="${p}" fill="none" stroke="${RC[tf]}" stroke-width="${RW[tf]}"/>`; }
        { const lab = TFS.map(tf => [tf, Z[tf][n - 1]]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]); let last = -1e9; for (const [tf, v] of lab) { const yy = Math.max(yZ(v) + 3, last + 11); last = yy; g += `<text x="${W - R0 + 4}" y="${yy.toFixed(1)}" font-size="10" font-weight="700" fill="${RC[tf]}">${tf} ${v > 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')}</text>`; } }
        for (let i = s0; i < n; i++) { const a = agr[i]; if (a == null) continue; const col = a > 0 ? 'var(--buy)' : a < 0 ? 'var(--sell)' : 'var(--mut)', op = a === 0 ? .15 : .2 + Math.abs(a) * .18; g += `<rect x="${(xx(i) - cw / 2).toFixed(1)}" y="${top3}" width="${(cw + .3).toFixed(2)}" height="${H3}" fill="${col}" opacity="${op.toFixed(2)}"/>`; }
        g += `<text x="${L0 - 4}" y="${top3 + H3 / 2 + 3}" font-size="9" text-anchor="end" fill="var(--mut)">zgodn.</text>`;
        for (let i = s0; i < n; i += Math.max(1, Math.round(m / 12))) g += `<text x="${xx(i).toFixed(1)}" y="${Ht - 6}" font-size="9" text-anchor="middle" fill="var(--mut)">${X[i].t}</text>`;
        const cur = agr[n - 1], nv = sig.filter(s => s[0] >= s0), cnt = tp => nv.filter(s => s[1] === tp).length, ls = sig.filter(s => s[1] === 'L' || s[1] === 'S').slice(-1)[0];
        const btn = v => `<button class="cbtn${NS === v ? ' on' : ''}" data-cvn="${v}">${v === 1 ? '1 sesja' : v + ' sesje'}</button>`;
        $('cvdWinB').innerHTML = `<div style="display:flex;gap:6px;align-items:center;padding:6px 10px">${btn(1)}${btn(3)}${btn(5)}<label class="mut" style="font-size:11px;margin-left:8px" title="Włączone: okno CVD łączy świece przez przerwy w handlu (święto, wczesne zamknięcie, przerwa dzienna) – liczy ostatnie N świec z danymi. Wyłączone: luka > 60 min przerywa linię (jak w teście 28.11)."><input type="checkbox" data-cvbr${BR ? ' checked' : ''}> łącz przez przerwy w handlu</label><span class="mut" style="font-size:11px;margin-left:8px">CVD z-score: <span style="color:var(--mut)">━ M5 (12)</span> · <span style="color:#e0a526">━ M15 (8)</span> · <span style="color:#3b82f6">━ H1 (6)</span> · <span style="color:#a855f7">━ H4 (3)</span> · <span style="color:var(--buy)">▲</span> A4 long (${cnt('L')}) · <span style="color:var(--sell)">▼</span> A4 short (${cnt('S')}) · <span style="color:#3b82f6">◇</span> DV2 long (${cnt('DL')}) · <span style="color:#f59e0b">◇</span> DV2 short (${cnt('DS')})</span></div>`
          + `<svg viewBox="0 0 ${W} ${Ht}" width="100%" style="display:block" role="img" aria-label="CVD wielu interwałów ${INST}">${g}</svg>`
          + `<table class="tb" style="width:calc(100% - 20px);margin:6px 10px;font-size:12px"><tr><th>CVD z-score</th>${TFS.map(t => `<th>${t}</th>`).join('')}<th>zgodność</th><th>ostatni A4</th></tr><tr><td>teraz</td>${TFS.map(t => { let k = n - 1; while (k >= 0 && Z[t][k] == null) k--; const v = k >= 0 ? Z[t][k] : null; return `<td style="color:${v > 1 ? 'var(--buy)' : v < -1 ? 'var(--sell)' : 'inherit'}">${v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(2).replace('.', ',')}${k >= 0 && k < n - 1 ? `<br><span class="mut">ostatnia ważna ${X[k].t} (luka)</span>` : ''}</td>`; }).join('')}<td><b style="color:${cur > 0 ? 'var(--buy)' : cur < 0 ? 'var(--sell)' : 'inherit'}">${cur == null ? '—' : (cur > 0 ? '+' : '') + cur}</b> / 4</td><td>${ls ? `${ls[1] === 'L' ? '▲ long' : '▼ short'} ${X[ls[0]].day.slice(8)}.${X[ls[0]].day.slice(5, 7)} ${X[ls[0]].t} @ ${PXF(X[ls[0]].c)}` : '—'}</td></tr></table>`
          + `<div style="margin:4px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12px"><b>Test 28.11 (8 rynków, 26 sesji DA Flow każdy, zasady ustalone przed liczeniem, wynik w ATR5 ponad średnią sesji, bootstrap po sesjach):</b> A4 long – tylko 38 wejść, 60 min +0,02 ATR [−0,03; +0,07] – za mało. A4 short – 824 wejścia, 60 min +0,013 ATR [+0,001; +0,026], 120 min +0,028 [+0,005; +0,051] – istotne, ale bardzo małe (jak TA55 short w oknie RSI; miesiąc spadków, 16 porównań). DV2 short (kontra) – 306, 60 min −0,001 [−0,019; +0,019] – <b>bez przewagi</b>; DV2 long – 20, za mało.</div>`
          + `<p class="note" style="padding:2px 12px 8px">Delta = paczka DA Flow (komórki footprintu), bez dni z footprintem szacowanym. CVD każdego TF = krocząca suma delty N zamkniętych świec TF, z-score = suma / √(suma kwadratów). „Łącz przez przerwy w handlu” (domyślnie włączone) = okno liczy ostatnie N świec z danymi, także przez przerwę świąteczną, wczesne zamknięcie i przerwę dzienną; po wyłączeniu luka > 60 min przerywa linię (np. H4 wymaga 12 h bez luki) – tak liczony był test. Zgodność (pasek) = ile TF ma z > +1 minus ile z < −1, od −4 do +4. A4 = pierwsze wejście zgodności ±4; DV2 = nowy 4-godz. szczyt / dołek bez potwierdzenia CVD (zgodność ≤ −2 / ≥ +2), kontra. Opis, nie sygnał.</p>`;
        $('cvdWinB').querySelectorAll('[data-cvn]').forEach(b => b.onclick = () => { S.cvN = +b.dataset.cvn; save(); render(true); });
        { const cb = $('cvdWinB').querySelector('[data-cvbr]'); if (cb) cb.onchange = () => { S.cvBr = cb.checked; save(); render(true); }; }
        $('cvdWinPx').textContent = `${INST} · ${days[0].slice(8)}.${days[0].slice(5, 7)}–${S.day.slice(8)}.${S.day.slice(5, 7)} · do ${X[n - 1].t}`;
      } } } }

