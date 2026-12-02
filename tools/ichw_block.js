  // v2.13 okno „Ichimoku + cykle czasu Hosody (D1)” (28.11.2026). Dzienne OHLC: Barchart (data/ichi.json) do dnia przed pierwszą sesją DA Flow,
  // przeskalowane medianą ilorazów zamknięć wspólnych dni; od pierwszej sesji DA Flow – OHLC z świec M5 (dzień bieżący do świecy w widoku).
  // Ichimoku 9/26/52, chmura przesunięta o 26 sesji, Chikou = zamknięcie przesunięte o 26 wstecz. Stan: BYK = C nad chmurą, Tenkan > Kijun, C > C[t−26]; NIEDŹWIEDŹ odwrotnie.
  // Hosoda: pivoty 5+5 (szczyt/dołek), liczby czasu 9, 17, 26, 33, 42, 65, 76 sesji od 3 ostatnich pivotów; skupisko = ≥ 2 projekcje w ± 1 sesji.
  // Cele ceny z ostatnich trzech pivotów A-B-C: N = C + (B − A), V = B + (B − C), E = B + (B − A), NT = C + (C − A). Test 28.11 (SPX 2007–2026) w notce.
  { const box = $('ichWin'); if (box) { box.hidden = !S.ich;
    if (S.ich) { const B = $('ichWinB'), PX = $('ichWinPx');
      if (window.ICHD === undefined) { window.ICHD = null; B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie danych dziennych…</p>';
        fetch('data/ichi.json').then(r => r.json()).then(j => { window.ICHD = j; render(true); }).catch(() => { window.ICHD = {err: 1}; render(true); }); }
      else if (!window.ICHD) B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie danych dziennych…</p>';
      else if (window.ICHD.err) B.innerHTML = '<p class="note" style="padding:10px">Brak pliku data/ichi.json.</p>';
      else {
        const src = (window.ICHD.d || {})[INST] || [], sym = ((window.ICHD.meta || {}).sym || {})[INST] || '';
        const ds = Object.keys(DATA).sort().filter(k => k <= S.day), lc = cols[cols.length - 1], cut = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx);
        const ohlc = k => { const bx = (DATA[k].boxes || []).map((b, i) => [b, i]).filter(([b, i]) => b && (k !== S.day || i <= cut)).map(x => x[0]); if (!bx.length) return null;
          return [k, bx[0][1], Math.max(...bx.map(b => b[2])), Math.min(...bx.map(b => b[3])), bx[bx.length - 1][4]]; };
        const loc = ds.map(ohlc).filter(Boolean), f0 = loc.length ? loc[0][0] : '9999';
        const sm = new Map(src.map(r => [r[0], r])), rat = loc.filter(r => sm.has(r[0])).map(r => r[4] / sm.get(r[0])[4]).sort((a, b) => a - b);
        const ratio = rat.length ? rat[Math.floor(rat.length / 2)] : null;
        if (ratio == null || src.length < 80) { B.innerHTML = `<p class="note" style="padding:10px">Brak historii dziennej dla ${INST}${src.length ? ' (brak wspólnych dni do skalowania)' : ''} – okno potrzebuje ≥ 80 sesji D1.</p>`; PX.textContent = ''; }
        else {
          const R = src.filter(r => r[0] < f0).map(r => [r[0], r[1] * ratio, r[2] * ratio, r[3] * ratio, r[4] * ratio]).concat(loc), n = R.length;
          const H = R.map(r => r[2]), L = R.map(r => r[3]), C = R.map(r => r[4]);
          const mid = (i, p) => { if (i < p - 1) return null; let h = -Infinity, l = Infinity; for (let j = i - p + 1; j <= i; j++) { h = Math.max(h, H[j]); l = Math.min(l, L[j]); } return (h + l) / 2; };
          const TN = C.map((_, i) => mid(i, 9)), KJ = C.map((_, i) => mid(i, 26)), SA = C.map((_, i) => TN[i] != null && KJ[i] != null ? (TN[i] + KJ[i]) / 2 : null), SBv = C.map((_, i) => mid(i, 52));
          const atr = (() => { const tr = R.slice(-15).map((r, i, a) => i ? Math.max(r[2] - r[3], Math.abs(r[2] - a[i - 1][4]), Math.abs(r[3] - a[i - 1][4])) : null).filter(x => x != null); return tr.reduce((a, b) => a + b, 0) / tr.length; })();
          const i0 = n - 1, cA = SA[i0 - 26], cB = SBv[i0 - 26], top = Math.max(cA, cB), bot = Math.min(cA, cB), c = C[i0];
          const pos = c > top ? 'nad chmurą' : c < bot ? 'pod chmurą' : 'w chmurze', tk = TN[i0] > KJ[i0] ? 'Tenkan > Kijun' : TN[i0] < KJ[i0] ? 'Tenkan < Kijun' : 'Tenkan = Kijun', ch = c > C[i0 - 26] ? 'Chikou nad ceną' : 'Chikou pod ceną';
          const st = c > top && TN[i0] > KJ[i0] && c > C[i0 - 26] ? 1 : c < bot && TN[i0] < KJ[i0] && c < C[i0 - 26] ? -1 : 0;
          const fA = SA[i0], fB = SBv[i0], twist = (() => { for (let q = i0 - 25; q <= i0; q++) if (SA[q] != null && SA[q - 1] != null && Math.sign(SA[q] - SBv[q]) !== Math.sign(SA[q - 1] - SBv[q - 1])) return q; return null; })();
          // pivoty 5+5
          const piv = []; for (let i = 5; i < n - 5; i++) { let hi = true, lo = true; for (let j = i - 5; j <= i + 5; j++) { if (j === i) continue; if (H[j] >= H[i]) hi = false; if (L[j] <= L[i]) lo = false; } if (hi) piv.push([i, 'H', H[i]]); if (lo) piv.push([i, 'L', L[i]]); }
          const alt = []; for (const p of piv) { const l = alt[alt.length - 1]; if (l && l[1] === p[1]) { if ((p[1] === 'H' && p[2] > l[2]) || (p[1] === 'L' && p[2] < l[2])) alt[alt.length - 1] = p; } else alt.push(p); }
          const last3 = alt.slice(-3), HN = [9, 17, 26, 33, 42, 65, 76];
          // przyszłe sesje: dni robocze pon–pt
          const fut = []; { let d = new Date(R[i0][0] + 'T12:00:00Z'); while (fut.length < 90) { d = new Date(d.getTime() + 864e5); const w = d.getUTCDay(); if (w && w < 6) fut.push(d.toISOString().slice(0, 10)); } }
          const dateAt = k => k <= i0 ? R[k][0] : fut[k - i0 - 1];
          const proj = []; for (const p of last3) for (const h of HN) { const k = p[0] + h; if (k > i0 - 10 && k <= i0 + 90) proj.push({k, h, p}); }
          const clus = []; for (const pr of proj) { const near = proj.filter(o => Math.abs(o.k - pr.k) <= 1 && o.p !== pr.p); if (near.length && !clus.some(c => Math.abs(c.k - pr.k) <= 1)) clus.push({k: pr.k, n: near.length + 1}); }
          const tgt = last3.length === 3 ? (() => { const [A, Bp, Cp] = last3.map(p => p[2]); return [['N', Cp + (Bp - A)], ['V', Bp + (Bp - Cp)], ['E', Bp + (Bp - A)], ['NT', Cp + (Cp - A)]]; })() : [];
          // wykres
          const NV = S.ichN || 120, s0 = Math.max(52, n - NV), nF = 26, W = 1000, Hh = 400, L0 = 8, R0 = 64, cnt = n - s0 + nF, cw = (W - L0 - R0) / cnt, x = k => L0 + (k - s0 + .5) * cw;
          const vals = []; for (let k = s0; k < n; k++) vals.push(H[k], L[k], TN[k], KJ[k]); for (let k = s0 - 26; k < n; k++) if (k >= 0) vals.push(SA[k], SBv[k]);
          for (const t of tgt) if (Math.abs(t[1] - c) < 6 * atr) vals.push(t[1]);
          const vv = vals.filter(v => v != null && isFinite(v)), lo = Math.min(...vv), hi = Math.max(...vv), pad = (hi - lo) * .04, vLo = lo - pad, vHi = hi + pad, y = v => 12 + (vHi - v) / (vHi - vLo) * (Hh - 44);
          let g = '';
          // chmura: pozycja k (rysowana) = wartość z k−26
          for (let k = s0; k < n + nF - 1; k++) { const a1 = SA[k - 26], b1 = SBv[k - 26], a2 = SA[k - 25], b2 = SBv[k - 25]; if ([a1, b1, a2, b2].some(v => v == null)) continue;
            const up = (a1 + a2) >= (b1 + b2); g += `<polygon points="${x(k).toFixed(1)},${y(a1).toFixed(1)} ${x(k + 1).toFixed(1)},${y(a2).toFixed(1)} ${x(k + 1).toFixed(1)},${y(b2).toFixed(1)} ${x(k).toFixed(1)},${y(b1).toFixed(1)}" fill="${up ? 'var(--buy)' : 'var(--sell)'}" opacity=".14"/>`; }
          const line = (arr, sh, col, w, dash) => { let p = ''; for (let k = s0; k < n + nF; k++) { const v = arr[k - sh]; if (k - sh < 0 || k - sh >= n || v == null) continue; p += (p ? 'L' : 'M') + x(k).toFixed(1) + ',' + y(v).toFixed(1); } return p ? `<path d="${p}" fill="none" stroke="${col}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>` : ''; };
          g += line(SA, 26, 'var(--buy)', 1, '') + line(SBv, 26, 'var(--sell)', 1, '');
          // Hosoda – projekcje czasu (pionowe kreski u dołu) i skupiska
          for (const pr of proj) { if (pr.k < s0) continue; const X = x(pr.k).toFixed(1); g += `<line x1="${X}" x2="${X}" y1="${Hh - 32}" y2="${Hh - 24}" stroke="var(--mut)" stroke-width="1"/><text x="${X}" y="${Hh - 35}" font-size="8" text-anchor="middle" fill="var(--mut)">${pr.h}</text>`; }
          for (const cl of clus) { if (cl.k < s0) continue; const X = x(cl.k).toFixed(1); g += `<line x1="${X}" x2="${X}" y1="12" y2="${Hh - 24}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="2 4" opacity=".55"/>`; }
          // świece
          for (let k = s0; k < n; k++) { const r = R[k], up = r[4] >= r[1], col = up ? 'var(--buy)' : 'var(--sell)', X = x(k);
            g += `<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${y(r[2]).toFixed(1)}" y2="${y(r[3]).toFixed(1)}" stroke="${col}"/><rect x="${(X - cw * .35).toFixed(1)}" y="${y(Math.max(r[1], r[4])).toFixed(1)}" width="${(cw * .7).toFixed(1)}" height="${Math.max(.8, Math.abs(y(r[1]) - y(r[4]))).toFixed(1)}" fill="${col}" opacity="${r[0] >= f0 ? .95 : .7}"/>`; }
          g += line(TN, 0, '#d9534f', 1.4, '') + line(KJ, 0, '#2b6cb0', 1.6, '') + line(C, -26, '#8a6d3b', 1.2, '3 2');
          // pivoty i cele
          for (const p of alt) { if (p[0] < s0) continue; g += `<text x="${x(p[0]).toFixed(1)}" y="${(p[1] === 'H' ? y(p[2]) - 4 : y(p[2]) + 11).toFixed(1)}" font-size="9" text-anchor="middle" fill="var(--ink)">${p[1] === 'H' ? '▼' : '▲'}</text>`; }
          last3.forEach((p, q) => { if (p[0] >= s0) g += `<text x="${(x(p[0]) + 7).toFixed(1)}" y="${(p[1] === 'H' ? y(p[2]) - 4 : y(p[2]) + 11).toFixed(1)}" font-size="10" font-weight="600" fill="var(--ink)">${'ABC'[q]}</text>`; });
          for (const [nm, v] of tgt) { if (v < vLo || v > vHi) continue; g += `<line x1="${x(i0).toFixed(1)}" x2="${W - R0}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--mut)" stroke-dasharray="5 3"/><text x="${W - R0 + 3}" y="${(y(v) + 3).toFixed(1)}" font-size="9.5" fill="var(--mut)">${nm} ${PXF(v)}</text>`; }
          g += `<line x1="${(x(i0) + cw / 2).toFixed(1)}" x2="${(x(i0) + cw / 2).toFixed(1)}" y1="12" y2="${Hh - 24}" stroke="var(--line)"/>`;
          for (let k = s0; k < n + nF; k += Math.max(1, Math.round(cnt / 10))) { const d = dateAt(k); if (d) g += `<text x="${x(k).toFixed(1)}" y="${Hh - 8}" font-size="9" fill="var(--mut)" text-anchor="middle">${d.slice(8)}.${d.slice(5, 7)}${k > i0 ? '*' : ''}</text>`; }
          const fd = v => { const z = (v - c) / atr; return (z > 0 ? '+' : z < 0 ? '−' : '') + Math.abs(z).toFixed(2).replace('.', ','); };
          const stTxt = st === 1 ? '<b style="color:var(--buy)">BYK</b> (wszystkie 3 warunki)' : st === -1 ? '<b style="color:var(--sell)">NIEDŹWIEDŹ</b> (wszystkie 3 warunki)' : '<b>MIESZANY</b>';
          const upc = clus.filter(cl => cl.k > i0).slice(0, 4).map(cl => `${dateAt(cl.k).slice(8)}.${dateAt(cl.k).slice(5, 7)} (${cl.n}×)`).join(', ') || '—';
          const pl = last3.map((p, q) => `${'ABC'[q]} ${p[1] === 'H' ? 'szczyt' : 'dołek'} ${R[p[0]][0].slice(8)}.${R[p[0]][0].slice(5, 7)} ${PXF(p[2])}`).join(' · ');
          const btn = v => `<button class="cbtn${NV === v ? ' on' : ''}" data-ichn="${v}">${v === 60 ? '3 mies.' : v === 120 ? '6 mies.' : '9 mies.'}</button>`;
          B.innerHTML = `<div style="display:flex;gap:6px;align-items:center;padding:6px 10px">${btn(60)}${btn(120)}${btn(180)}<span class="mut" style="font-size:11px;margin-left:8px"><span style="color:#d9534f">━ Tenkan 9</span> · <span style="color:#2b6cb0">━ Kijun 26</span> · <span style="color:#8a6d3b">┅ Chikou</span> · chmura: <span style="color:var(--buy)">Span A</span> / <span style="color:var(--sell)">Span B</span> · ▲▼ pivoty 5+5 · kreski u dołu = liczby Hosody · pionowa przerywana = skupisko · * sesje przyszłe</span></div>`
            + `<svg viewBox="0 0 ${W} ${Hh}" width="100%" style="display:block" role="img" aria-label="Ichimoku D1 ${INST}">${g}</svg>`
            + `<table class="tb" style="width:calc(100% - 20px);margin:6px 10px;font-size:12px"><tr><th>stan</th><th>cena</th><th>Tenkan</th><th>Kijun</th><th>chmura dziś (A / B)</th><th>chmura za 26 sesji</th><th>ATR14 D1</th></tr>`
            + `<tr><td>${stTxt}<br><span class="mut">${pos} · ${tk} · ${ch}</span></td><td>${PXF(c)}</td><td>${PXF(TN[i0])}<br><span class="mut">${fd(TN[i0])} ATR</span></td><td>${PXF(KJ[i0])}<br><span class="mut">${fd(KJ[i0])} ATR</span></td><td>${PXF(cA)} / ${PXF(cB)}<br><span class="mut">górna krawędź ${fd(top)} ATR</span></td><td>${fA > fB ? '<span style="color:var(--buy)">rosnąca</span>' : '<span style="color:var(--sell)">spadkowa</span>'} ${PXF(fA)} / ${PXF(fB)}${twist ? `<br><span class="mut">skręt chmury w projekcji: ${dateAt(twist + 26).slice(8)}.${dateAt(twist + 26).slice(5, 7)}</span>` : ''}</td><td>${PXF(atr)}</td></tr></table>`
            + `<div style="margin:4px 10px;font-size:12px"><b>Hosoda:</b> ${pl || 'za mało pivotów'}<br>najbliższe skupiska czasu: <b>${upc}</b>${tgt.length ? `<br>cele ceny z A-B-C: ${tgt.map(([nm, v]) => `${nm} ${PXF(v)} (${fd(v)} ATR)`).join(' · ')}` : ''}</div>`
            + `<div style="margin:6px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12px"><b>Test 28.11 (SPX dzienne 2007–2026, zasady ustalone przed liczeniem, bootstrap po epizodach):</b> stan BYK – zwrot 20 sesji −0,21 pkt proc. vs wszystkie dni [−0,70; +0,21], |zwrot 5 sesji| −0,49 [−0,58; −0,38]; NIEDŹWIEDŹ – zwrot 20 sesji +0,71 [−1,06; +2,29], |zwrot 5| +1,33 [+0,73; +1,96]. <b>Kierunku nie przewiduje, opisuje reżim zmienności</b> (niedźwiedź = większe wahania). Hosoda: pivot w liczbie Hosody ±1 sesja 34,5% vs 32,7% w kontroli, +1,7 pkt proc. [0,0; +3,5]; przy kontroli od 8 sesji +1,7 [−0,1; +3,4], bez liczby 9 +1,3 [−0,5; +3,2] – <b>bez stabilnej przewagi</b>.</div>`
            + `<p class="note" style="padding:2px 12px 8px">Dane D1: ${sym || 'Barchart'} (Barchart) przeskalowane ×${ratio.toFixed(4).replace('.', ',')} do ${INST} przed ${f0.slice(8)}.${f0.slice(5, 7)}, dalej sesje DA Flow (23:00–22:00). Sesje przyszłe = dni robocze pon–pt bez świąt. Ichimoku 9/26/52; pivoty 5+5; liczby Hosody 9, 17, 26, 33, 42, 65, 76 od 3 ostatnich pivotów naprzemiennych; cele N/V/E/NT. Opis, nie sygnał.</p>`;
          B.querySelectorAll('[data-ichn]').forEach(b => b.onclick = () => { S.ichN = +b.dataset.ichn; save(); render(true); });
          PX.textContent = `${INST} · D1 · ${R[i0][0].slice(8)}.${R[i0][0].slice(5, 7)} · ${n} sesji`;
        } } } } }

