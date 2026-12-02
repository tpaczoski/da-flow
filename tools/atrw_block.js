  // v2.21 okno „Zmienność i wielkość pozycji (ATR)” (29.11.2026). D1: Barchart (data/ichi.json) przeskalowany + sesje DA Flow (jak okno Ichimoku); dzień bieżący do świecy w widoku.
  // ATR(n) = średnia TR z n sesji. Reżim = ATR20 / ATR(długi, do 220 sesji). Mnożnik pozycji = ATR(długi) / ATR20, obcięty do 0,5–2.
  // Kalkulator: lots = (kapitał × ryzyko %) / (stop w pkt × wartość 1 pkt dla 1 lota); stop = k × ATR5 (dzienny). Opis i narzędzie, nie sygnał.
  { const box = $('atWin'); if (box) { box.hidden = !S.atw;
    if (S.atw) { const B = $('atWinB');
      if (window.ICHD === undefined) { window.ICHD = null; fetch('data/ichi.json').then(r => r.json()).then(j => { window.ICHD = j; render(true); }).catch(() => { window.ICHD = {err: 1}; render(true); }); }
      const lc = cols[cols.length - 1], cut = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx), ds = Object.keys(DATA).sort().filter(k => k <= S.day);
      const daily = k => { const bx = (DATA[k].boxes || []).map((b, i) => [b, i]).filter(([b, i]) => b && (k !== S.day || i <= cut)).map(x => x[0]); return bx.length ? [k, bx[0][1], Math.max(...bx.map(b => b[2])), Math.min(...bx.map(b => b[3])), bx[bx.length - 1][4]] : null; };
      const loc = ds.map(daily).filter(Boolean); let Rr = loc, srcTxt = 'tylko sesje DA Flow', nBC = 0, fTR = 1;
      if (window.ICHD && !window.ICHD.err) { const src = (window.ICHD.d || {})[INST] || [], f0 = loc.length ? loc[0][0] : '9999', sm = new Map(src.map(r => [r[0], r])), rat = loc.filter(r => sm.has(r[0])).map(r => r[4] / sm.get(r[0])[4]).sort((a, b) => a - b);
        if (rat.length) { const q = rat[Math.floor(rat.length / 2)]; const bcp = src.filter(r => r[0] < f0).map(r => [r[0], r[1] * q, r[2] * q, r[3] * q, r[4] * q]); nBC = bcp.length; Rr = bcp.concat(loc);
          // korekta definicji: zakres sesji DA Flow (23:00–22:00) vs dzień Barchart (np. sesja kasowa) – mediana ilorazów TR wspólnych dni, obcięta 0,7–1,5
          const tr = (a, p) => Math.max(a[2] - a[3], Math.abs(a[2] - p[4]), Math.abs(a[3] - p[4])), rr = []; for (let j = 1; j < loc.length; j++) { const b = sm.get(loc[j][0]), bi = src.findIndex(r => r[0] === loc[j][0]); if (b && bi > 0) { const t2 = tr(b, src[bi - 1]); if (t2 > 0) rr.push(tr(loc[j], loc[j - 1]) / t2); } }
          if (rr.length >= 10) { rr.sort((x, y) => x - y); fTR = Math.max(.7, Math.min(1.5, rr[Math.floor(rr.length / 2)])); }
          srcTxt = `Barchart D1 (cena ×${q.toFixed(4).replace('.', ',')}, zakres ×${fTR.toFixed(2).replace('.', ',')} – korekta do sesji 23:00–22:00) + sesje DA Flow`; } }
      const n = Rr.length;
      if (n < 25) B.innerHTML = `<p class="note" style="padding:10px">${window.ICHD === null ? 'Wczytywanie danych dziennych…' : 'Za mało sesji D1.'}</p>`;
      else {
        const TR = Rr.map((r, i) => (i ? Math.max(r[2] - r[3], Math.abs(r[2] - Rr[i - 1][4]), Math.abs(r[3] - Rr[i - 1][4])) : r[2] - r[3]) * (i < nBC ? fTR : 1));
        const atr = (i, p) => { const a = TR.slice(Math.max(1, i - p + 1), i + 1); return a.reduce((s, v) => s + v, 0) / a.length; };
        const i0 = n - 1, LONG = Math.min(220, n - 21), a5 = atr(i0, 5), a20 = atr(i0, 20), aL = atr(i0, LONG), ratio = a20 / aL, mult = Math.max(.5, Math.min(2, aL / a20));
        const hist = []; for (let i = 20; i <= i0; i++) hist.push(atr(i, 20)); const pct = 100 * hist.filter(v => v <= a20).length / hist.length;
        // ATR M5 (14 świec) z bieżącej sesji
        const bx = (D.boxes || []).filter((b, i) => b && i <= cut), trm = bx.map((b, i) => i ? Math.max(b[2] - b[3], Math.abs(b[2] - bx[i - 1][4]), Math.abs(b[3] - bx[i - 1][4])) : b[2] - b[3]).slice(-14), aM5 = trm.length ? trm.reduce((s, v) => s + v, 0) / trm.length : null;
        // wykres ATR20 i ATR długi z ostatnich 120 sesji
        const s0 = Math.max(20, n - 120), W = 1000, H = 190, L0 = 50, R0 = 120, pw = W - L0 - R0, xs = i => L0 + (i - s0) / Math.max(1, i0 - s0) * pw;
        const A20 = [], AL = []; for (let i = s0; i <= i0; i++) { A20.push(atr(i, 20)); AL.push(atr(i, Math.min(LONG, i))); } const mx = Math.max(...A20, ...AL) * 1.08, ys = v => 10 + (1 - v / mx) * (H - 34);
        let g = ''; for (const v of [0, mx / 2, mx]) g += `<line x1="${L0}" x2="${W - R0}" y1="${ys(v).toFixed(1)}" y2="${ys(v).toFixed(1)}" stroke="var(--line)" opacity=".6"/><text x="${L0 - 4}" y="${(ys(v) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="var(--mut)">${PXF(v)}</text>`;
        for (let i = s0; i < i0; i++) if (A20[i - s0] > AL[i - s0]) g += `<rect x="${xs(i).toFixed(1)}" y="10" width="${Math.max(.5, xs(i + 1) - xs(i)).toFixed(1)}" height="${H - 34}" fill="var(--sell)" opacity=".07"/>`;
        g += `<path d="${A20.map((v, k) => (k ? 'L' : 'M') + xs(s0 + k).toFixed(1) + ',' + ys(v).toFixed(1)).join('')}" fill="none" stroke="#e0a526" stroke-width="1.8"/><path d="${AL.map((v, k) => (k ? 'L' : 'M') + xs(s0 + k).toFixed(1) + ',' + ys(v).toFixed(1)).join('')}" fill="none" stroke="#3b82f6" stroke-width="1.6"/>`;
        g += `<text x="${W - R0 + 4}" y="${(ys(a20) + 3).toFixed(1)}" font-size="10" font-weight="700" fill="#e0a526">ATR20 ${PXF(a20)}</text><text x="${W - R0 + 4}" y="${(ys(aL) + 14).toFixed(1)}" font-size="10" font-weight="700" fill="#3b82f6">ATR${LONG} ${PXF(aL)}</text>`;
        for (const k of [s0, Math.round((s0 + i0) / 2), i0]) g += `<text x="${xs(k).toFixed(1)}" y="${H - 8}" font-size="9" text-anchor="middle" fill="var(--mut)">${Rr[k][0].slice(8)}.${Rr[k][0].slice(5, 7)}</text>`;
        // kalkulator
        const cap = S.atCap ?? 100000, rk = S.atRisk ?? .5, pv = (S.atPV || {})[INST] ?? 1, kk = S.atK ?? .1, useM = S.atM !== false;
        const stopPts = kk * a5, riskAmt = cap * rk / 100, lots = stopPts > 0 && pv > 0 ? riskAmt / (stopPts * pv) : 0, lotsM = lots * (useM ? mult : 1);
        const f2 = v => v == null ? '—' : v.toLocaleString('pl-PL', {maximumFractionDigits: 2});
        const inp = (id, v, step, w) => `<input type="number" id="${id}" value="${v}" step="${step}" style="width:${w || 90}px">`;
        B.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:10px;padding:8px 10px;font-size:12.5px">`
          + `<div style="border:1px solid var(--line);border-radius:6px;padding:6px 10px"><div class="mut" style="font-size:11px">reżim zmienności</div><b style="color:${ratio > 1 ? 'var(--sell)' : 'var(--buy)'}">${ratio > 1.15 ? 'ROŚNIE' : ratio < .85 ? 'MALEJE' : 'NORMALNA'}</b> · ATR20 / ATR${LONG} = ${f2(ratio)}<br><span class="mut">ATR20 wyżej niż w ${pct.toFixed(0)}% sesji historii</span></div>`
          + `<div style="border:1px solid var(--line);border-radius:6px;padding:6px 10px"><div class="mut" style="font-size:11px">ATR (pkt)</div>M5 (14 świec) <b>${aM5 == null ? '—' : PXF(aM5)}</b> · D1: ATR5 <b>${PXF(a5)}</b> · ATR20 <b>${PXF(a20)}</b> · ATR${LONG} <b>${PXF(aL)}</b></div>`
          + `<div style="border:1px solid var(--line);border-radius:6px;padding:6px 10px"><div class="mut" style="font-size:11px">mnożnik pozycji (ATR${LONG} / ATR20, 0,5–2)</div><b>× ${f2(mult)}</b> <span class="mut">${mult < 1 ? '– zmienność podwyższona, mniejsza pozycja' : mult > 1 ? '– zmienność niska, większa pozycja' : ''}</span></div></div>`
          + `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block" role="img" aria-label="ATR20 i ATR długi">${g}</svg>`
          + `<table class="tb" style="width:calc(100% - 20px);margin:6px 10px;font-size:12px"><tr><th>odległość</th>${[.05, .1, .15, .25, .5, 1].map(k => `<th>${String(k).replace('.', ',')} × ATR5</th>`).join('')}<th>1 × ATR M5</th><th>2 × ATR M5</th></tr><tr><td>punkty</td>${[.05, .1, .15, .25, .5, 1].map(k => `<td>${PXF(k * a5)}</td>`).join('')}<td>${aM5 == null ? '—' : PXF(aM5)}</td><td>${aM5 == null ? '—' : PXF(2 * aM5)}</td></tr></table>`
          + `<div style="margin:6px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12.5px"><b>Kalkulator wielkości pozycji</b> · kapitał ${inp('atCap', cap, 1000, 110)} · ryzyko na transakcję ${inp('atRisk', rk, .1, 60)} % · stop = ${inp('atK', kk, .05, 60)} × ATR5 · wartość 1 pkt dla 1 lota (${INST}) ${inp('atPV', pv, .01, 70)} <label style="margin-left:8px"><input type="checkbox" id="atM"${useM ? ' checked' : ''}> stosuj mnożnik zmienności</label>`
          + `<div style="margin-top:6px">ryzyko <b>${f2(riskAmt)}</b> · stop <b>${PXF(stopPts)} pkt</b> · wielkość bazowa <b>${f2(lots)} lota</b>${useM ? ` · po mnożniku × ${f2(mult)} = <b>${f2(lotsM)} lota</b> (ryzyko ${f2(lotsM * stopPts * pv)})` : ''}</div><div class="mut" style="font-size:11px;margin-top:3px">Wartość punktu i minimalny lot sprawdź w specyfikacji instrumentu w Capital.com – kalkulator ich nie zna; wartości zapisują się osobno dla każdego instrumentu.</div></div>`
          + `<div style="margin:6px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12px"><b>Test 29.11 (SPX dzienne 2007–2026, zasady ustalone przed liczeniem):</b> zmienność z 20 sesji przewiduje zmienność kolejnych 20 (korelacja 0,62, 248 okresów) – ATR dobrze mierzy, jaki ruch jest „normalny”. Ekspozycja skalowana zmiennością (min(2, σ252 / σ20), ta sama średnia ekspozycja) vs stała: zwrot 9,7% vs 8,9% rocznie, zmienność 16,0% vs 19,9%, maks. obsunięcie 41,8% vs 52,6%, Sharpe 0,61 vs 0,45 – różnica +0,16 [−0,04; +0,36]. <b>Skalowanie zmiennością wyrównuje ryzyko i tnie obsunięcia; samo nie tworzy przewagi kierunkowej.</b> Stop w ATR (zamiast stałych punktów) to ten sam pomysł – wszystkie nasze testy już liczą w ATR5.</div>`
          + `<p class="note" style="padding:2px 12px 8px">D1: ${srcTxt}. ATR(n) = średnia True Range z n sesji (dla D1 sesje DA Flow 23:00–22:00). Tło na wykresie = ATR20 > ATR długi (zmienność rośnie). Opis i narzędzie, nie sygnał.</p>`;
        const num = id => { const v = parseFloat($(id).value); return isFinite(v) ? v : null; };
        $('atCap').onchange = () => { S.atCap = num('atCap'); save(); render(true); }; $('atRisk').onchange = () => { S.atRisk = num('atRisk'); save(); render(true); };
        $('atK').onchange = () => { S.atK = num('atK'); save(); render(true); }; $('atPV').onchange = () => { S.atPV = {...(S.atPV || {}), [INST]: num('atPV')}; save(); render(true); };
        $('atM').onchange = e => { S.atM = e.target.checked; save(); render(true); };
        $('atWinPx').textContent = `${INST} · D1 do ${Rr[i0][0].slice(8)}.${Rr[i0][0].slice(5, 7)} · ATR5 ${PXF(a5)}`;
      } } } }

