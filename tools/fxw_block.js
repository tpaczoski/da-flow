  // v2.18 okno „Siła 8 walut” (29.11.2026). Dane: data/fx8.json (7 par z USD: Barchart D1 + zamknięcia sesji DA Flow + H1 sesji DA Flow; budowane tools/build_fx8.py).
  // Siła waluty z L sesji = log-zwrot waluty vs USD − średnia 8 walut (USD = 0), w pb. Para = różnica sił (baza − kwotowana). Liczone do sesji w widoku (S.day).
  { const box = $('fxWin'); if (box) { box.hidden = !S.fxw;
    if (S.fxw) { const B = $('fxWinB');
      if (window.FX8 === undefined) { window.FX8 = null; B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie kursów…</p>'; fetch('data/fx8.json').then(r => r.json()).then(j => { window.FX8 = j; render(true); }).catch(() => { window.FX8 = {err: 1}; render(true); }); }
      else if (!window.FX8) B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie kursów…</p>';
      else if (window.FX8.err) B.innerHTML = '<p class="note" style="padding:10px">Brak pliku data/fx8.json.</p>';
      else {
        const CUR = ['EUR', 'GBP', 'AUD', 'NZD', 'USD', 'CAD', 'CHF', 'JPY'], PR = {EUR: ['EURUSD', 1], GBP: ['GBPUSD', 1], AUD: ['AUDUSD', 1], NZD: ['NZDUSD', 1], JPY: ['USDJPY', -1], CHF: ['USDCHF', -1], CAD: ['USDCAD', -1]};
        const CC = {EUR: '#3b82f6', GBP: '#a855f7', AUD: '#f59e0b', NZD: '#14b8a6', USD: 'var(--ink)', CAD: '#ef4444', CHF: '#10b981', JPY: '#ec4899'};
        const dm = {}; for (const c in PR) dm[c] = new Map((window.FX8.daily[PR[c][0]] || []).map(r => [r[0], r[1]]));
        const dates = [...dm.EUR.keys()].filter(d => d <= S.day && Object.values(dm).every(m => m.has(d))).sort();
        const lv = (c, d) => c === 'USD' ? 0 : PR[c][1] * Math.log(dm[c].get(d)), Lsel = S.fxL || 5, t = dates.length - 1;
        if (t < 21) B.innerHTML = '<p class="note" style="padding:10px">Za mało sesji.</p>';
        else {
          const strength = (t1, t0) => { const st = {}; for (const c of CUR) st[c] = (lv(c, dates[t1]) - lv(c, dates[t0])) * 1e4; const m = CUR.reduce((a, c) => a + st[c], 0) / 8; for (const c of CUR) st[c] -= m; return st; };
          const st = strength(t, t - Lsel), rk = CUR.slice().sort((a, b) => st[b] - st[a]);
          const pname = (a, b) => CUR.indexOf(a) < CUR.indexOf(b) ? [a + b, 1] : [b + a, -1], DAI = new Set([...document.querySelectorAll('#inst option')].map(o => o.value));
          const btn = v => `<button class="cbtn${Lsel === v ? ' on' : ''}" data-fxl="${v}">${v === 1 ? '1 sesja' : v === 5 ? '5 sesji (tydzień)' : '20 sesji (miesiąc)'}</button>`;
          // ranking
          const W = 1000, rowH = 22, Hr = 8 * rowH + 10, mx = Math.max(10, ...CUR.map(c => Math.abs(st[c]))), x0 = 160, xw = 300, xs = v => x0 + xw / 2 + v / mx * (xw / 2 - 52);
          let g = `<line x1="${x0 + xw / 2}" x2="${x0 + xw / 2}" y1="0" y2="${Hr}" stroke="var(--line)"/>`;
          rk.forEach((c, q) => { const v = st[c], y = 6 + q * rowH; g += `<text x="${x0 - 8}" y="${y + 14}" font-size="12" font-weight="700" text-anchor="end" fill="${CC[c]}">${q + 1}. ${c}</text><rect x="${Math.min(xs(0), xs(v)).toFixed(1)}" y="${y + 3}" width="${Math.abs(xs(v) - xs(0)).toFixed(1)}" height="${rowH - 7}" fill="${v >= 0 ? 'var(--buy)' : 'var(--sell)'}" opacity=".75"/><text x="${(v >= 0 ? xs(v) + 4 : xs(v) - 4).toFixed(1)}" y="${y + 14}" font-size="10.5" text-anchor="${v >= 0 ? 'start' : 'end'}" fill="var(--ink)">${v > 0 ? '+' : ''}${v.toFixed(0)} pb</text>`; });
          // krzywe sił: 20 sesji dziennie albo H1 ostatniej sesji (dla L = 1)
          const x1 = 520, w1 = W - x1 - 60, top = 6, hh = Hr - 12; let pts = {}, labs = [];
          if (Lsel === 1) { const hm = {}; for (const c in PR) hm[c] = new Map((window.FX8.h1[PR[c][0]] || []).filter(r => r[0].slice(0, 10) === dates[t]).map(r => [r[0], r[1]]));
            const ho = k => (+k.slice(11, 13) - 23 + 24) % 24; labs = [...hm.EUR.keys()].filter(k => Object.values(hm).every(m => m.has(k))).sort((p, q) => ho(p) - ho(q)); const base = {}; for (const c of CUR) base[c] = lv(c, dates[t - 1]);
            for (const c of CUR) pts[c] = labs.map(k => c === 'USD' ? 0 : (PR[c][1] * Math.log(hm[c].get(k)) - base[c]) * 1e4);
            for (let q = 0; q < labs.length; q++) { const m = CUR.reduce((a, c) => a + pts[c][q], 0) / 8; for (const c of CUR) pts[c][q] -= m; } labs = labs.map(k => k.slice(11) + 'h'); }
          else { const ix = []; for (let q = t - 20; q <= t; q++) ix.push(q); labs = ix.map(q => dates[q].slice(8) + '.' + dates[q].slice(5, 7)); for (const c of CUR) pts[c] = ix.map(q => 0); ix.forEach((q, k) => { const s2 = strength(q, t - 20); for (const c of CUR) pts[c][k] = s2[c]; }); }
          const all = CUR.flatMap(c => pts[c]), pm = Math.max(10, ...all.map(Math.abs)), px = k => x1 + k / Math.max(1, labs.length - 1) * w1, py = v => top + (pm - v) / (2 * pm) * hh;
          g += `<line x1="${x1}" x2="${x1 + w1}" y1="${py(0).toFixed(1)}" y2="${py(0).toFixed(1)}" stroke="var(--line)"/><text x="${x1}" y="${top + 9}" font-size="9.5" fill="var(--mut)">${Lsel === 1 ? 'sesja ' + dates[t].slice(8) + '.' + dates[t].slice(5, 7) + ' – H1, od zamknięcia poprzedniej' : 'skumulowana siła z 20 sesji'} (pb)</text>`;
          if (labs.length > 1) { for (const c of CUR) g += `<path d="${pts[c].map((v, k) => (k ? 'L' : 'M') + px(k).toFixed(1) + ',' + py(v).toFixed(1)).join('')}" fill="none" stroke="${CC[c]}" stroke-width="${c === 'USD' ? 1.6 : 1.3}"/>`;
            const end = CUR.map(c => [c, pts[c][pts[c].length - 1]]).sort((a, b) => b[1] - a[1]); let last = -1e9; for (const [c, v] of end) { const yy = Math.max(py(v) + 3, last + 10); last = yy; g += `<text x="${x1 + w1 + 4}" y="${yy.toFixed(1)}" font-size="9.5" font-weight="700" fill="${CC[c]}">${c}</text>`; }
            for (const k of [0, Math.floor((labs.length - 1) / 2), labs.length - 1]) g += `<text x="${px(k).toFixed(1)}" y="${Hr + 2}" font-size="9" text-anchor="middle" fill="var(--mut)">${labs[k]}</text>`; }
          else g += `<text x="${x1 + 10}" y="${top + 40}" font-size="11" fill="var(--mut)">brak świec H1 tej sesji dla wszystkich 7 par</text>`;
          // macierz 8×8
          const cell = (a, b) => { if (a === b) return '<td></td>'; const v = st[a] - st[b], [pn] = pname(a, b), al = Math.min(1, Math.abs(v) / Math.max(20, mx * 1.2)); return `<td title="${a} vs ${b} (${pn})" style="text-align:center;background:${v >= 0 ? `rgba(16,163,74,${(al * .55).toFixed(2)})` : `rgba(220,38,38,${(al * .55).toFixed(2)})`}">${v > 0 ? '+' : ''}${v.toFixed(0)}</td>`; };
          const mat = `<table class="tb" style="margin:6px 10px;font-size:11.5px;border-collapse:collapse"><tr><th style="font-size:10px">wiersz − kolumna (pb)</th>${rk.map(c => `<th style="color:${CC[c]};text-align:center">${c}</th>`).join('')}</tr>${rk.map(a => `<tr><th style="color:${CC[a]}">${a}</th>${rk.map(b => cell(a, b)).join('')}</tr>`).join('')}</table>`;
          // największe różnice
          const prs = []; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) { const a = CUR[i], b = CUR[j]; prs.push({p: a + b, v: st[a] - st[b]}); } prs.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
          const top3 = prs.slice(0, 5).map(o => `<b>${o.p}</b> ${o.v > 0 ? '↑' : '↓'} ${o.v > 0 ? '+' : ''}${o.v.toFixed(0)} pb${DAI.has(o.p) ? ' <span class="mut">(w DA Flow)</span>' : ''}`).join(' · ');
          B.innerHTML = `<div style="display:flex;gap:6px;align-items:center;padding:6px 10px">${btn(1)}${btn(5)}${btn(20)}<span class="mut" style="font-size:11px;margin-left:8px">siła = zwrot waluty vs koszyk 8 walut, do sesji ${dates[t].slice(8)}.${dates[t].slice(5, 7)} (zamknięcie)</span></div>`
            + `<svg viewBox="0 0 ${W} ${Hr + 8}" width="100%" style="display:block" role="img" aria-label="Siła 8 walut">${g}</svg>`
            + `<div style="margin:4px 10px;font-size:12px">Największe różnice sił (para = najsilniejsza − najsłabsza): ${top3}</div>` + mat
            + `<div style="margin:6px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12px"><b>Test 29.11 (Barchart, 7 par z USD, 5000 sesji 2007–2026, zasady ustalone przed liczeniem, bez kosztów, bootstrap po okresach):</b> para najsilniejsza − najsłabsza w następnym tygodniu: siła z 5 sesji +1,6 pb [−9,9; +12,7], 51% trafień (998 tygodni); siła z 20 sesji −7,3 pb [−19,3; +5,0]; miesięcznie (20 → 20) −9,1 pb [−47,6; +29,8]; siła z 60 sesji → miesiąc +8,0 pb [−33,4; +52,4]. Koszyk 2 najsilniejsze − 2 najsłabsze podobnie (−1,7 … +11,7 pb, wszystkie przedziały obejmują zero), połowy próby niespójne. <b>Siła walut nie przewiduje dalszego ruchu</b> – to sito do wyboru par do obserwacji, nie sygnał.</div>`
            + `<p class="note" style="padding:2px 12px 8px">Siła z 7 par z USD (EURUSD, GBPUSD, AUDUSD, NZDUSD, USDJPY, USDCHF, USDCAD): log-zwrot waluty wobec USD minus średnia 8 walut; każda z 28 par = różnica sił bazowej i kwotowanej (pb, przybliżenie przez log-zwroty). Zamknięcia: Barchart D1 przed 16.10, dalej sesje DA Flow (22:00). Dane Barchart – do własnego użytku. Opis, nie sygnał.</p>`;
          B.querySelectorAll('[data-fxl]').forEach(b => b.onclick = () => { S.fxL = +b.dataset.fxl; save(); render(true); });
          $('fxWinPx').textContent = `${Lsel === 1 ? '1 sesja' : Lsel + ' sesji'} · do ${dates[t].slice(8)}.${dates[t].slice(5, 7)} · ${rk[0]} najsilniejszy, ${rk[7]} najsłabszy`;
        } } } } }

