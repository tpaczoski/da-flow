  // v2.16 okno „Skupisko średnich (H1 / H4 / D1)” (28.11.2026; D1 04.12.2026). H1 / H4: świece z sesji DA Flow (kubełki od 23:00, ciągły szereg do świecy w widoku).
  // D1: historia dzienna z data/dhist.json (osadzona, tożsama z data/ichi.json) do dnia przed pierwszą sesją DA Flow, dalej OHLC sesji DA Flow (23:00–22:00); dzień bieżący do świecy w widoku.
  // EMA 9 / 21 / 50 / 100 / 200 z zamknięć; ATR14 = średnia TR z 14 świec; rozpiętość = (max EMA − min EMA) / ATR14. Skupisko = rozpiętość ≤ 1,0 ATR (próg testu 28.11).
  // Pasmo wybicia = max EMA + 0,5 ATR / min EMA − 0,5 ATR. Znacznik ◆ = pierwsza świeca skupiska; ▲▼ = pierwsze zamknięcie poza pasmem w 12 świecach po nim.
  { const box = $('maWin'); if (box) { box.hidden = !S.maw;
    if (S.maw) {
      const TF = S.maTF || 'H1', lc = cols[cols.length - 1], cut = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx), ds = Object.keys(DATA).sort().filter(k => k <= S.day);
      let X = [];
      if (TF === 'D1') {
        if (!window.DHIST) { try { window.DHIST = JSON.parse(document.getElementById('dhist').textContent); } catch (e) { window.DHIST = {}; } }
        const daily = k => { const bx = (DATA[k].boxes || []).map((b, i) => [b, i]).filter(([b, i]) => b && (k !== S.day || i <= cut)).map(x => x[0]); return bx.length ? {day: k, lab: k.slice(8) + '.' + k.slice(5, 7), o: bx[0][1], h: Math.max(...bx.map(b => b[2])), l: Math.min(...bx.map(b => b[3])), c: bx[bx.length - 1][4]} : null; };
        const loc = ds.map(daily).filter(Boolean), f0 = loc.length ? loc[0].day : '9999', daSet = new Set(ds);
        const old = ((window.DHIST || {})[INST] || []).filter(r => r[0] < f0 && !daSet.has(r[0])).map(r => ({day: r[0], lab: r[0].slice(8) + '.' + r[0].slice(5, 7), o: r[1], h: r[2], l: r[3], c: r[4]}));
        X = old.concat(loc);
      } else {
        const mins = TF === 'H1' ? 60 : 240;
        for (const k of ds) { let cur = null; (DATA[k].boxes || []).forEach((b, i) => { if (!b || (k === S.day && i > cut)) return; const off = ((+b[0].slice(0, 2) - 23 + 24) % 24) * 60 + +b[0].slice(3, 5), key = Math.floor(off / mins);
          if (!cur || cur.key !== key) { cur = {key, day: k, lab: k.slice(8) + '.' + k.slice(5, 7) + ' ' + b[0].slice(0, 2) + 'h', o: b[1], h: b[2], l: b[3], c: b[4]}; X.push(cur); } else { cur.h = Math.max(cur.h, b[2]); cur.l = Math.min(cur.l, b[3]); cur.c = b[4]; } }); }
      }
      const n = X.length, EP = [9, 21, 50, 100, 200], EC = {9: '#e0a526', 21: '#ef4444', 50: '#3b82f6', 100: '#a855f7', 200: 'var(--ink)'};
      const btn = (v, cur, attr, lab) => `<button class="cbtn${cur === v ? ' on' : ''}" ${attr}="${v}">${lab}</button>`;
      const bar = `<div style="display:flex;gap:6px;align-items:center;padding:6px 10px">${btn('H1', TF, 'data-matf', 'H1')}${btn('H4', TF, 'data-matf', 'H4')}${btn('D1', TF, 'data-matf', 'D1')}<span style="width:10px"></span><button class="cbtn" data-maz="in" title="przybliż">＋</button><button class="cbtn" data-maz="out" title="oddal">－</button><button class="cbtn" data-maz="left" title="wstecz">◀</button><button class="cbtn" data-maz="right" title="do przodu">▶</button><button class="cbtn" data-maz="reset" title="ostatnie 120 świec">reset</button><span class="mut" style="font-size:11px">kółko = zoom · przeciągnij = przesuń · 2× klik = reset</span><span class="mut" style="font-size:11px;margin-left:8px">${EP.map(p => `<span style="color:${EC[p]}">━ EMA ${p}</span>`).join(' · ')} · pasmo = min–max EMA · ◆ skupisko · ▲▼ wybicie z pasma ± 0,5 ATR</span></div>`;
      if (n < 60) $('maWinB').innerHTML = bar + `<p class="note" style="padding:10px">Za mało świec ${TF} (${n}).</p>`;
      else {
        const E = {}; for (const p of EP) { const a = 2 / (p + 1), v = [X[0].c]; for (let i = 1; i < n; i++) v.push(v[i - 1] + a * (X[i].c - v[i - 1])); E[p] = v; }
        const TR = X.map((b, i) => i ? Math.max(b.h - b.l, Math.abs(b.h - X[i - 1].c), Math.abs(b.l - X[i - 1].c)) : b.h - b.l), ATR = TR.map((_, i) => { const a = TR.slice(Math.max(0, i - 13), i + 1); return a.reduce((s, v) => s + v, 0) / a.length; });
        const HI = X.map((_, i) => Math.max(...EP.map(p => E[p][i]))), LO = X.map((_, i) => Math.min(...EP.map(p => E[p][i]))), SP = X.map((_, i) => (HI[i] - LO[i]) / ATR[i]);
        const W0 = TF === 'H1' ? 100 : TF === 'H4' ? 30 : 200, cl = SP.map((s, i) => i >= W0 && s <= 1), ev = []; for (let i = W0 + 1; i < n; i++) if (cl[i] && !cl[i - 1]) { let bk = null; for (let q = i + 1; q < Math.min(n, i + 13); q++) { if (X[q].c > HI[i] + .5 * ATR[i]) { bk = [q, 1]; break; } if (X[q].c < LO[i] - .5 * ATR[i]) { bk = [q, -1]; break; } } ev.push({i, bk}); }
        const hist = SP.slice(W0).slice().sort((a, b) => a - b), i0 = n - 1, pctl = hist.length ? 100 * hist.filter(v => v <= SP[i0]).length / hist.length : null;
        const NV = Math.max(20, Math.min(n, Math.round(S.maN || 120))), off = Math.max(0, Math.min(n - 20, Math.round(S.maOff || 0))), e1 = n - 1 - off, s0 = Math.max(0, e1 - NV + 1), m = e1 - s0 + 1, W = 1000, L0 = 52, R0 = 112, pw = W - L0 - R0, cw = pw / m, xx = i => L0 + (i - s0 + .5) * cw, H1p = 330, Hs = 110, G = 16, top2 = H1p + G, Ht = top2 + Hs + 24;
        const vals = []; for (let i = s0; i <= e1; i++) vals.push(X[i].h, X[i].l, ...EP.map(p => E[p][i])); const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * .04, y = v => 10 + (hi + pad - v) / (hi - lo + 2 * pad) * (H1p - 20);
        const sMax = Math.max(4, ...SP.slice(s0, e1 + 1)), ys = v => top2 + (sMax - Math.min(v, sMax)) / sMax * Hs;
        let g = '';
        { const stp = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].map(q => q * TK * 10).find(q => (hi - lo) / q <= 7) || (hi - lo) / 6; for (let v = Math.ceil((lo - pad) / stp) * stp; v <= hi + pad; v += stp) g += `<line x1="${L0}" x2="${W - R0}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)" opacity=".5"/><text x="${L0 - 4}" y="${(y(v) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="var(--mut)">${PXF(v)}</text>`; }
        // pasmo min–max EMA (mocniejsze, gdy skupisko)
        for (let i = s0; i <= e1; i++) g += `<rect x="${(xx(i) - cw / 2).toFixed(1)}" y="${y(HI[i]).toFixed(1)}" width="${(cw + .3).toFixed(2)}" height="${Math.max(.6, y(LO[i]) - y(HI[i])).toFixed(1)}" fill="${cl[i] ? '#f59e0b' : 'var(--mut)'}" opacity="${cl[i] ? .28 : .08}"/>`;
        for (let i = s0; i <= e1; i++) { const b = X[i], up = b.c >= b.o, col = up ? 'var(--buy)' : 'var(--sell)', x0 = xx(i); g += `<line x1="${x0.toFixed(1)}" x2="${x0.toFixed(1)}" y1="${y(b.h).toFixed(1)}" y2="${y(b.l).toFixed(1)}" stroke="${col}"/><rect x="${(x0 - cw * .35).toFixed(1)}" y="${y(Math.max(b.o, b.c)).toFixed(1)}" width="${(cw * .7).toFixed(1)}" height="${Math.max(.8, Math.abs(y(b.o) - y(b.c))).toFixed(1)}" fill="${col}" opacity=".8"/>`; }
        for (const p of EP) g += `<path d="${E[p].slice(s0, e1 + 1).map((v, q) => (q ? 'L' : 'M') + xx(s0 + q).toFixed(1) + ',' + y(v).toFixed(1)).join('')}" fill="none" stroke="${EC[p]}" stroke-width="${p >= 100 ? 1.6 : 1.1}" opacity=".9"/>`;
        for (const e of ev) { if (e.i < s0 || e.i > e1) continue; g += `<text x="${xx(e.i).toFixed(1)}" y="${(y(LO[e.i]) + 14).toFixed(1)}" font-size="11" text-anchor="middle" fill="#d97706">◆</text>`;
          if (e.bk && e.bk[0] >= s0 && e.bk[0] <= e1) { const q = e.bk[0]; g += `<text x="${xx(q).toFixed(1)}" y="${(e.bk[1] > 0 ? y(X[q].l) + 12 : y(X[q].h) - 3).toFixed(1)}" font-size="11" text-anchor="middle" fill="${e.bk[1] > 0 ? 'var(--buy)' : 'var(--sell)'}">${e.bk[1] > 0 ? '▲' : '▼'}</text>`; } }
        // etykiety po prawej: EMA + pasmo wybicia
        { const lab = EP.map(p => [`EMA ${p}`, E[p][e1], EC[p]]).concat([['wybicie ↑', HI[e1] + .5 * ATR[e1], 'var(--buy)'], ['wybicie ↓', LO[e1] - .5 * ATR[e1], 'var(--sell)']]).sort((a, b) => b[1] - a[1]); let last = -1e9;
          for (const [t, v, c] of lab) { if (v < lo - pad || v > hi + pad) continue; const yy = Math.max(y(v) + 3, last + 11); last = yy; g += `<text x="${W - R0 + 4}" y="${yy.toFixed(1)}" font-size="9.5" fill="${c}">${t} ${PXF(v)}</text>`; }
          for (const v of [HI[e1] + .5 * ATR[e1], LO[e1] - .5 * ATR[e1]]) g += `<line x1="${(xx(e1) - 6 * cw).toFixed(1)}" x2="${W - R0}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--mut)" stroke-dasharray="4 3"/>`; }
        // panel rozpiętości
        g += `<rect x="${L0}" y="${ys(1).toFixed(1)}" width="${pw}" height="${(ys(0) - ys(1)).toFixed(1)}" fill="#f59e0b" opacity=".12"/>`;
        for (const v of [0, 1, 2, 4].filter(v => v <= sMax)) g += `<line x1="${L0}" x2="${W - R0}" y1="${ys(v).toFixed(1)}" y2="${ys(v).toFixed(1)}" stroke="var(--line)"${v === 1 ? ' stroke-dasharray="4 3"' : ''}/><text x="${L0 - 4}" y="${(ys(v) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="var(--mut)">${v}</text>`;
        g += `<path d="${SP.slice(s0, e1 + 1).map((v, q) => (q ? 'L' : 'M') + xx(s0 + q).toFixed(1) + ',' + ys(v).toFixed(1)).join('')}" fill="none" stroke="#d97706" stroke-width="1.4"/><text x="${L0 + 4}" y="${top2 + 10}" font-size="9.5" fill="var(--mut)">rozpiętość EMA / ATR14 (skupisko ≤ 1)</text><text x="${W - R0 + 4}" y="${(ys(SP[e1]) + 3).toFixed(1)}" font-size="10" font-weight="700" fill="#d97706">${SP[e1].toFixed(2).replace('.', ',')} ATR</text>`;
        for (let i = s0; i <= e1; i += Math.max(1, Math.round(m / 10))) g += `<text x="${xx(i).toFixed(1)}" y="${Ht - 6}" font-size="9" text-anchor="middle" fill="var(--mut)">${X[i].lab}</text>`;
        const cp = X[i0].c, fz = v => { const z = (v - cp) / ATR[i0]; return (z > 0 ? '+' : z < 0 ? '−' : '') + Math.abs(z).toFixed(2).replace('.', ','); };
        const ord = EP.slice().sort((a, b) => E[b][i0] - E[a][i0]), stack = ord.join(' > ') === '9 > 21 > 50 > 100 > 200' ? 'wzrostowy (9 > 21 > 50 > 100 > 200)' : ord.join(' > ') === '200 > 100 > 50 > 21 > 9' ? 'spadkowy (200 > 100 > 50 > 21 > 9)' : 'mieszany';
        const lastEv = ev.slice(-1)[0];
        const srcNote = TF === 'D1'
          ? 'D1: historia dzienna (data/dhist.json, Yahoo Finance, ten sam szereg co drabina interwałów i data/ichi.json) do dnia przed pierwszą sesją DA Flow, dalej sesje DA Flow (23:00–22:00); dzień bieżący do świecy w widoku.'
          : `${TF} z sesji DA Flow (kubełki od 23:00).`;
        const emaHist = TF === 'H1' ? '~700' : TF === 'H4' ? '~180' : 'historii D1 (~500)';
        $('maWinB').innerHTML = bar + `<svg viewBox="0 0 ${W} ${Ht}" width="100%" style="display:block;cursor:grab;touch-action:none" id="maSvg" role="img" aria-label="Skupisko średnich ${TF} ${INST}">${g}</svg>`
          + `<table class="tb" style="width:calc(100% - 20px);margin:6px 10px;font-size:12px"><tr><th>stan</th><th>rozpiętość</th><th>percentyl (historia ${TF})</th>${EP.map(p => `<th style="color:${EC[p]}">EMA ${p}</th>`).join('')}<th>pasmo wybicia</th></tr>`
          + `<tr><td><b style="color:${cl[i0] ? '#d97706' : 'inherit'}">${cl[i0] ? 'SKUPISKO' : 'brak skupiska'}</b><br><span class="mut">układ ${stack}</span></td><td>${SP[i0].toFixed(2).replace('.', ',')} ATR<br><span class="mut">${PXF(HI[i0] - LO[i0])} pkt · ATR14 ${PXF(ATR[i0])}</span></td><td>${pctl == null ? '—' : pctl.toFixed(0) + '%'}</td>${EP.map(p => `<td>${PXF(E[p][i0])}<br><span class="mut">${fz(E[p][i0])} ATR</span></td>`).join('')}<td>↑ ${PXF(HI[i0] + .5 * ATR[i0])}<br>↓ ${PXF(LO[i0] - .5 * ATR[i0])}</td></tr></table>`
          + `<div style="margin:2px 10px;font-size:12px">Skupisk ${TF} w historii DA Flow: <b>${ev.length}</b>${lastEv ? ` · ostatnie ${X[lastEv.i].lab}${lastEv.bk ? ` → wybicie ${lastEv.bk[1] > 0 ? 'w górę' : 'w dół'} ${X[lastEv.bk[0]].lab}` : ' → bez wybicia w 12 świecach'}` : ''}</div>`
          + `<div style="margin:6px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12px"><b>Test 28.11 (H1, 8 rynków, sesje DA Flow, zasady ustalone przed liczeniem, bootstrap po dniach):</b> skupisko (≤ 1 ATR) wystąpiło 32 razy (6% świec). Zakres 12 świec H1 po skupisku 3,89 ATR vs 4,19 dla wszystkich świec, −0,31 [−0,90; +0,43]; ruch zamknięcie–zamknięcie −0,26 [−0,88; +0,48]. Wybicie z pasma w 12 świecach w 97% przypadków, ale kontynuacja 6 świec po wybiciu nie lepsza niż poza skupiskiem: −0,08 ATR [−0,92; +0,89]. Kwintyle rozpiętości (4928 świec): najwęższe 20% → zakres 12 świec 3,90 ATR, najszersze 20% → 4,71. <b>Skupisko nie zapowiada większego ruchu ani lepszego wybicia</b>; próba mała (ok. 26 dni na rynek).</div>`
          + `<p class="note" style="padding:2px 12px 8px">${srcNote} EMA 9/21/50/100/200 (EMA 200 na ${emaHist} świecach – na początku historii jeszcze się stabilizuje; skupiska liczone od świecy ${W0}). Percentyl = miejsce bieżącej rozpiętości wśród wszystkich świec ${TF} instrumentu. Opis, nie sygnał.</p>`;
        $('maWinPx').textContent = `${INST} · ${TF} · widok ${X[s0].lab} – ${X[e1].lab}${off ? ' (przesunięty)' : ''}`;
        { const sv = $('maSvg'), setV = (nv, of) => { S.maN = Math.max(20, Math.min(n, Math.round(nv))); S.maOff = Math.max(0, Math.min(n - 20, Math.round(of))); save(); render(true); };
          const pxBar = () => sv.getBoundingClientRect().width * cw / W;
          sv.addEventListener('wheel', e => { e.preventDefault(); const f = e.deltaY < 0 ? 1 / 1.25 : 1.25, r = sv.getBoundingClientRect(), fx = Math.max(0, Math.min(1, ((e.clientX - r.left) / r.width * W - L0) / pw)), nv = Math.max(20, Math.min(n, Math.round(NV * f))), ctr = s0 + fx * m, ns0 = Math.round(ctr - fx * nv); setV(nv, n - 1 - (ns0 + nv - 1)); }, {passive: false});
          let dr = null; sv.addEventListener('pointerdown', e => { dr = {x: e.clientX}; sv.setPointerCapture(e.pointerId); sv.style.cursor = 'grabbing'; });
          sv.addEventListener('pointermove', e => { if (dr) sv.style.transform = `translateX(${e.clientX - dr.x}px)`; });
          sv.addEventListener('pointerup', e => { if (!dr) return; const dx = e.clientX - dr.x; dr = null; sv.style.transform = ''; sv.style.cursor = 'grab'; if (Math.abs(dx) > 3) setV(NV, off + dx / pxBar()); });
          sv.addEventListener('dblclick', () => setV(120, 0));
          $('maWinB').querySelectorAll('[data-maz]').forEach(b => b.onclick = () => { const z = b.dataset.maz; if (z === 'in') setV(NV / 1.5, off); else if (z === 'out') setV(NV * 1.5, off); else if (z === 'left') setV(NV, off + NV / 3); else if (z === 'right') setV(NV, off - NV / 3); else setV(120, 0); }); }
      }
      $('maWinB').querySelectorAll('[data-matf]').forEach(b => b.onclick = () => { S.maTF = b.dataset.matf; save(); render(true); });
    } } }
