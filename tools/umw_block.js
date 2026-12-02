  // v2.12 okno „Niezmitygowany profil · trzy panele” (28.11.2026, wzór od Tomka). Punkt odcięcia = ostatnia świeca w widoku (suwak czasu).
  // 1) poprzednie N sesji + dziś: po każdej sesji zostaje wolumen niezmitygowany – każda kolejna sesja usuwa zakresem high–low wolumen sesji wcześniejszych, potem dzisiejsze świece M5 do odcięcia, dziś bez ostatniej godziny, ostatnia godzina cienkim paskiem; 2) dziś wcześniej vs mitygacja zakresem ostatniej godziny;
  // 3) ostatnia godzina bez ostatniej M5 vs mitygacja zakresem ostatniej M5. Status: wizualizacja – test 27.11 (US500, 44 sesje) bez przewagi magnesu ani reakcji.
  { const box = $('umWin'); if (box) { box.hidden = !S.umw;
    if (S.umw) {
      const ds = Object.keys(DATA).sort(), jd = ds.indexOf(S.day), N = Math.max(1, Math.min(40, +(S.umN || 22))), prevK = ds.slice(Math.max(0, jd - N), jd);
      const lc = cols[cols.length - 1], cut = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx);
      const TB = (D.boxes || []).map((b, i) => [b, i]).filter(([b, i]) => b && i <= cut);
      if (!TB.length) $('umWinB').innerHTML = '<p class="note" style="padding:10px">Brak świec do punktu odcięcia.</p>';
      else {
        const tm = s => { const h = +s.slice(0, 2), m = +s.slice(3, 5); return ((h - 23 + 24) % 24) * 60 + m; };   // minuty od 23:00
        const lastB = TB[TB.length - 1], tEnd = tm(lastB[0][0]) + 5, hourIdx = new Set(TB.filter(([b]) => tm(b[0]) >= tEnd - 60).map(([, i]) => i));
        const lastIdx = lastB[1];
        // krok przedziału
        let lo0 = Infinity, hi0 = -Infinity; for (const k of prevK.concat([S.day])) for (const b of (DATA[k].boxes || [])) if (b) { lo0 = Math.min(lo0, b[3]); hi0 = Math.max(hi0, b[2]); }
        const stepC = [1, 2, 4, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].map(q => q * TK), step = +(S.umB || 0) || stepC.find(q => (hi0 - lo0) / q <= 460) || stepC[stepC.length - 1];
        const K = p => Q(Math.floor(p / step + 1e-9) * step);
        const binsOf = (l, h) => { const out = []; for (let k = K(l); k <= h + 1e-9; k = Q(k + step)) out.push(k); return out; };
        const cellsBy = k => { const m = new Map(); for (const [i, p, bd, ak] of (DATA[k].cells || [])) { let r = m.get(i); if (!r) m.set(i, r = new Map()); const kk = K(p); r.set(kk, (r.get(kk) || 0) + bd + ak); } return m; };
        // 1) chronologicznie: poprzednie dni, potem dziś do odcięcia
        const PREV = new Map(); let TODAY = new Map();
        for (const k of prevK) { const bx = (DATA[k].boxes || []).filter(Boolean); if (bx.length) { const lo = Math.min(...bx.map(b => b[3])), hi = Math.max(...bx.map(b => b[2])); for (const kk of [...PREV.keys()]) if (kk + step > lo + 1e-9 && kk <= hi + 1e-9) PREV.delete(kk); }   // sesja k mityguje swoim zakresem high–low wolumen sesji wcześniejszych
          const cm = cellsBy(k); for (const r of cm.values()) for (const [kk, v] of r) PREV.set(kk, (PREV.get(kk) || 0) + v); }   // …i zostawia swój pełny profil
        const cmT = cellsBy(S.day), HOUR = new Map(), M5L = new Map();
        for (const [b, i] of TB) { for (const kk of binsOf(b[3], b[2])) PREV.delete(kk);
          const r = cmT.get(i); if (!r) continue;
          for (const [kk, v] of r) { if (hourIdx.has(i)) HOUR.set(kk, (HOUR.get(kk) || 0) + v); else TODAY.set(kk, (TODAY.get(kk) || 0) + v); if (i === lastIdx) M5L.set(kk, (M5L.get(kk) || 0) + v); } }
        // 2) dziś wcześniej (pełny profil sprzed ostatniej godziny) vs zakres ostatniej godziny
        const EARLY = new Map(), HR_NOL = new Map(); let hHi = -Infinity, hLo = Infinity, mHi = -Infinity, mLo = Infinity;
        for (const [b, i] of TB) { const r = cmT.get(i); if (hourIdx.has(i)) { hHi = Math.max(hHi, b[2]); hLo = Math.min(hLo, b[3]); if (i === lastIdx) { mHi = b[2]; mLo = b[3]; } else if (r) for (const [kk, v] of r) HR_NOL.set(kk, (HR_NOL.get(kk) || 0) + v); } else if (r) for (const [kk, v] of r) EARLY.set(kk, (EARLY.get(kk) || 0) + v); }
        const ovl = (kk, l, h) => kk + step > l + 1e-9 && kk <= h + 1e-9;
        // dzienne VA / POC dziś do odcięcia
        const DAYP = new Map(); for (const [b, i] of TB) { const r = cmT.get(i); if (r) for (const [kk, v] of r) DAYP.set(kk, (DAYP.get(kk) || 0) + v); }
        const va = (() => { const ks = [...DAYP.keys()].sort((a, b) => a - b); if (!ks.length) return null; let pi = 0; ks.forEach((k, j) => { if (DAYP.get(k) > DAYP.get(ks[pi])) pi = j; });
          const tot = ks.reduce((a, k) => a + DAYP.get(k), 0); let lo = pi, hi = pi, acc = DAYP.get(ks[pi]);
          while (acc < .7 * tot && (lo > 0 || hi < ks.length - 1)) { const up = hi < ks.length - 1 ? DAYP.get(ks[hi + 1]) : -1, dn = lo > 0 ? DAYP.get(ks[lo - 1]) : -1; if (up >= dn) acc += DAYP.get(ks[++hi]); else acc += DAYP.get(ks[--lo]); }
          return {poc: ks[pi], vah: Q(ks[hi] + step), val: ks[lo]}; })();
        // wspólna oś ceny
        const allK = [...PREV.keys(), ...TODAY.keys(), ...HOUR.keys(), ...EARLY.keys()], aLo = Math.min(...allK), aHi = Math.max(...allK);
        // widok: dzisiejszy zakres (do odcięcia) + 10% marginesu; −/+ zmienia rozpiętość ×1,5; Reset = 1
        const tLo = Math.min(...TB.map(([b]) => b[3])), tHi = Math.max(...TB.map(([b]) => b[2])), Z = Math.max(.15, Math.min(40, +(S.umZ || 1))), mid0 = (tLo + tHi) / 2 + (+(S.umP || 0)), half = Math.max(10 * step, (tHi - tLo) * .6) * Z;
        let kLo = Math.max(K(aLo), K(mid0 - half)), kHi = Math.min(K(aHi), K(mid0 + half)); if (kHi <= kLo) { kLo = K(aLo); kHi = K(aHi); }
        const vLo = kLo, vHi = Q(kHi + step), SCV = S.umSc !== false;
        const span = kHi - kLo, rLo = Math.max(K(aLo), Q(kLo - span)), rHi = Math.min(K(aHi), Q(kHi + span));   // zapas do przeciągania
        const nR = Math.round((kHi - kLo) / step) + 1, PH = 600, rh = PH / nR, W = 1240, PW = 360, GAP = 24, X0 = 16, AX = 3 * PW + 2 * GAP + X0 + 8;
        const yv = k => (kHi - k) / step * rh, inR = k => k >= kLo - 1e-9 && k <= kHi + 1e-9, inRR = k => k >= rLo - 1e-9 && k <= rHi + 1e-9;
        const sum = m => { let s = 0; for (const v of m.values()) s += v; return s; }, cnt = (m, f) => { let c = 0; for (const k of m.keys()) if (f(k)) c++; return c; }, VIS = k => !SCV || inR(k), fmt = v => Math.round(v).toLocaleString('pl-PL');
        let g = '', DEFS = `<defs><clipPath id="umClip"><rect x="0" y="22" width="1240" height="600"/></clipPath><pattern id="umHat" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="var(--bg2,#eef1f5)"/><line x1="0" y1="0" x2="0" y2="5" stroke="var(--mut)" stroke-width="1.4"/></pattern></defs>`;
        let fr = ''; const frame = (x, t) => `<rect x="${x}" y="22" width="${PW}" height="${PH}" fill="none" stroke="var(--line)"/><text x="${x}" y="14" font-size="11.5" font-weight="600" fill="var(--ink)">${t}</text>`;
        const hline = (x, k, col, dash, lab) => inRR(k) ? `<line x1="${x}" x2="${x + PW}" y1="${(22 + yv(k) + rh / 2).toFixed(1)}" y2="${(22 + yv(k) + rh / 2).toFixed(1)}" stroke="${col}" stroke-dasharray="${dash}" stroke-width="1"/>${lab ? `<text x="${x + PW - 3}" y="${(22 + yv(k) + rh / 2 - 2).toFixed(1)}" text-anchor="end" font-size="9" fill="${col}">${lab}</text>` : ''}` : '';
        const band = (x, l, h) => Number.isFinite(l) && h >= rLo && l <= rHi + step ? (() => { const y1 = 22 + yv(Math.min(K(h), rHi)), y2 = 22 + yv(Math.max(K(l), rLo)) + rh; return `<rect x="${x}" y="${y1.toFixed(1)}" width="${PW}" height="${Math.max(1, y2 - y1).toFixed(1)}" fill="#e4621c" opacity=".12"/>`; })() : '';
        const bar = (x, k, w, col, op, hgt) => inRR(k) && w > 0 ? `<rect x="${x.toFixed(1)}" y="${(22 + yv(k) + (hgt ? (rh - hgt) / 2 : 0)).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(.6, (hgt || rh) - .5).toFixed(1)}" fill="${col}" opacity="${op}"/>` : '';
        // panel 1
        { const x = X0, mx = Math.max(1, ...[...PREV.entries()].filter(([k]) => VIS(k)).map(([, v]) => v), ...[...TODAY.keys()].filter(VIS).map(k => (TODAY.get(k) || 0) + (HOUR.get(k) || 0))), sc = (PW - 6) / mx;
          fr += frame(x, 'Poprzednie dni vs dziś');
          let pk = null, pv = -1; for (const [k, v] of PREV) if (inR(k) && v > pv) { pv = v; pk = k; }
          for (const [k, v] of PREV) g += bar(x, k, v * sc, 'var(--ink)', .82);
          for (const [k, v] of TODAY) g += bar(x, k, v * sc, '#2fa7c4', .9);
          for (const [k, v] of HOUR) g += bar(x + (TODAY.get(k) || 0) * sc, k, v * sc, '#e4621c', .95, Math.max(1.2, rh * .55));
          if (pk != null) g += bar(x, pk, pv * sc, '#c9952b', 1, Math.max(1.4, rh * .45));
          if (va) { g += hline(x, va.vah, '#1d7a46', '4 3', 'VAH'); g += hline(x, va.val, '#1d7a46', '4 3', 'VAL'); g += hline(x, va.poc, '#c9952b', '', 'POC dnia'); } }
        // panel 2
        { const x = X0 + PW + GAP, mx = Math.max(1, ...[...EARLY.entries()].filter(([k]) => VIS(k)).map(([, v]) => v)), sc = (PW - 6) / mx; let un = 0, mt = 0, nb = 0;
          fr += frame(x, 'Dziś wcześniej · mitygacja ost. 1 h'); g += band(x, hLo, hHi);
          let nu = 0; for (const [k, v] of EARLY) { const m = Number.isFinite(hLo) && ovl(k, hLo, hHi); if (m) { mt += v; nb++; } else { un += v; nu++; } g += bar(x, k, v * sc, m ? 'url(#umHat)' : '#2fa7c4', m ? 1 : .9); }
          for (const [k, v] of HOUR) g += bar(x, k, v * sc, '#e4621c', .95, Math.max(1.2, rh * .55));
          if (Number.isFinite(hHi)) { g += hline(x, hHi, '#e4621c', '3 3', 'hi ost. 1 h ' + PXF(hHi)); g += hline(x, hLo, '#e4621c', '3 3', 'lo ost. 1 h ' + PXF(hLo)); }
          window.UMS2 = {un, mt, nb, nu, tot: un + mt}; }
        // panel 3
        { const x = X0 + 2 * (PW + GAP), mx = Math.max(1, ...[...HR_NOL.entries()].filter(([k]) => VIS(k)).map(([, v]) => v), ...[...M5L.values()]), sc = (PW - 6) / mx; let un = 0, mt = 0, nb = 0;
          fr += frame(x, 'Ost. 1 h · mitygacja ost. M5'); g += band(x, mLo, mHi);
          let nu = 0; for (const [k, v] of HR_NOL) { const m = Number.isFinite(mLo) && ovl(k, mLo, mHi); if (m) { mt += v; nb++; } else { un += v; nu++; } g += bar(x, k, v * sc, m ? 'url(#umHat)' : '#2fa7c4', m ? 1 : .9); }
          for (const [k, v] of M5L) g += bar(x, k, v * sc, '#e4621c', .95, Math.max(1.2, rh * .55));
          if (Number.isFinite(mHi)) { g += hline(x, mHi, '#e4621c', '3 3', 'hi ost. M5 ' + PXF(mHi)); g += hline(x, mLo, '#e4621c', '3 3', 'lo ost. M5 ' + PXF(mLo)); }
          window.UMS3 = {un, mt, nb, nu, tot: un + mt}; }
        // oś ceny + cena
        const st = Math.max(1, Math.ceil(nR / 14)), nRR = Math.round((rHi - rLo) / step) + 1; for (let r = -Math.floor((rHi - kHi) / step / st) * st; r < nRR; r += st) { const k = Q(kHi - r * step); if (k < rLo - 1e-9) break; g += `<text x="${AX}" y="${(22 + yv(k) + rh / 2 + 3).toFixed(1)}" font-size="9.5" fill="var(--mut)">${PXF(k)}</text>`; }
        const cp = lastB[0][4]; if (inRR(K(cp))) { const y = 22 + yv(K(cp)) + rh / 2; g += `<line x1="${X0}" x2="${AX - 4}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--ink)" stroke-dasharray="2 2"/><rect x="${AX - 2}" y="${(y - 8).toFixed(1)}" width="52" height="15" rx="2" fill="var(--ink)"/><text x="${AX + 24}" y="${(y + 3).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="600" fill="var(--bg,#fff)">${PXF(cp)}</text>`; }
        const s2 = window.UMS2, s3 = window.UMS3, ht = lastB[0][0].slice(0, 5), h0 = TB.find(([, i]) => hourIdx.has(i)), h0t = h0 ? h0[0][0].slice(0, 5) : ht;
        const seg = (key, cur, opts) => '<span class="seg">' + opts.map(([v, l]) => `<button data-${key}="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('') + '</span>';
        const he = (ht => { const m = tm(ht) + 5, h = (Math.floor(m / 60) + 23) % 24; return String(h).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); })(ht);
        $('umWinB').innerHTML = `<div class="o3f"><button class="cbtn" id="umZo" title="Oddal">−</button><button class="cbtn" id="umZi" title="Przybliż">+</button><button class="cbtn" id="umZr">Reset</button><label class="chk" style="margin:0 6px"><input type="checkbox" id="umSc" ${SCV ? 'checked' : ''}> skala do widoku</label><span class="mut" style="font-family:var(--mono,monospace)">${PXF(vLo)} – ${PXF(vHi)}</span>${seg('umn', N, [[5, '5 sesji'], [10, '10'], [22, '22'], [30, '30']])}<span class="mut">krok ${PXF(step)}</span></div>`
          + `<svg id="umSvg" viewBox="0 0 ${W} ${PH + 30}" width="100%" style="display:block;cursor:grab;touch-action:none;user-select:none" role="img" aria-label="Niezmitygowany profil wolumenu ${INST} – przeciągnij, aby przesunąć; kółko – przybliżenie; dwuklik – reset">${DEFS}${fr}<g clip-path="url(#umClip)"><g id="umPanI">${g}</g></g></svg>`
          + `<div class="umlg" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px 24px;padding:4px 12px;font-size:12px;font-family:var(--mono,monospace)">`
          + `<div><span style="color:var(--ink)">■</span> poprzednie dni suma ${fmt(sum(PREV))}<br><span style="color:#2fa7c4">■</span> dziś (bez ost. 1 h) suma ${fmt(sum(TODAY))}<br><span style="color:#e4621c">■</span> ost. 1 h ${h0t}–${he} suma ${fmt(sum(HOUR))}<br><span style="color:#c9952b">■</span> max / POC dnia</div>`
          + `<div><span style="color:#2fa7c4">■</span> dziś wcześniej – niezmitygowane suma ${fmt(s2.un)} (${s2.nu} bin)<br><span style="color:var(--mut)">▨</span> zmitygowane w ost. 1 h suma ${fmt(s2.mt)} (${s2.nb} bin, ${s2.tot ? (100 * s2.mt / s2.tot).toFixed(1).replace('.', ',') : '0'}%)<br><span style="color:#e4621c">■</span> ost. 1 h (cienki pasek) suma ${fmt(sum(HOUR))}</div>`
          + `<div><span style="color:#2fa7c4">■</span> ost. 1 h bez ost. M5 – niezmitygowane suma ${fmt(s3.un)} (${s3.nu} bin)<br><span style="color:var(--mut)">▨</span> zmitygowane ost. M5 ${ht} suma ${fmt(s3.mt)} (${s3.nb} bin, ${s3.tot ? (100 * s3.mt / s3.tot).toFixed(1).replace('.', ',') : '0'}%)<br><span style="color:#e4621c">■</span> ost. M5 (cienki pasek) ${ht} suma ${fmt(sum(M5L))}</div></div>`
          + `<p class="note" style="padding:2px 12px">Zakres ost. 1 h: ${Number.isFinite(hLo) ? PXF(hLo) + ' – ' + PXF(hHi) : '—'} · ost. M5 ${ht}: ${Number.isFinite(mLo) ? PXF(mLo) + ' – ' + PXF(mHi) : '—'}${va ? ' · POC ' + PXF(va.poc) + ' VAH ' + PXF(va.vah) + ' VAL ' + PXF(va.val) : ''}</p>`
          + `<p class="note" style="padding:2px 12px 8px">Krok przedziału ${PXF(step)}. Panel 1: wolumen poprzednich sesji, który przetrwał – każda kolejna sesja mityguje swoim zakresem high–low wolumen sesji wcześniejszych, a dzisiejsze świece M5 (do świecy w widoku) – wszystko, co zostało; dziś – wolumen sprzed ostatniej godziny i ostatnia godzina. Panel 2: pełny profil dzisiejszych godzin sprzed ostatniej godziny; zakreskowane = przedziały, na które nachodzi zakres ostatniej godziny (pas w tle). Widok: dzisiejszy zakres + margines; przeciągnij myszką w górę / w dół, aby przesunąć, kółko lub −/+ zmienia rozpiętość, dwuklik lub Reset – widok domyślny; „skala do widoku” skaluje słupki do widocznych przedziałów. Panel 3: to samo dla ostatniej godziny i ostatniej M5. Wolumen = bid + ask z komórek M5 DA Flow. <b>Wizualizacja, nie sygnał:</b> test 27.11 (US500, 44 sesje, reguły zamrożone) – niezmitygowany HVN nie był dotykany częściej niż poziom w tej samej odległości (+6 pkt proc., przedział [−1; +13]) i nie zatrzymywał ceny częściej (+4 pkt proc., [−15; +29]).</p>`;
        $('umWinPx').innerHTML = `${INST} · ${S.day.slice(8)}.${S.day.slice(5, 7)}.${S.day.slice(0, 4)} · ost. 1 h ${h0t}–${he} · ${hourIdx.size}×M5 · ost. M5 ${ht} · cena ${PXF(cp)} · ${prevK.length} sesji ${prevK.length ? prevK[0].slice(8) + '.' + prevK[0].slice(5, 7) + '–' + prevK[prevK.length - 1].slice(8) + '.' + prevK[prevK.length - 1].slice(5, 7) : ''}`;
        box.querySelectorAll('[data-umn]').forEach(b => b.onclick = () => { S.umN = +b.dataset.umn; save(); render(true); });
        $('umZo').onclick = () => { S.umZ = Math.min(40, (+(S.umZ || 1)) * 1.5); save(); render(true); }; $('umZi').onclick = () => { S.umZ = Math.max(.15, (+(S.umZ || 1)) / 1.5); save(); render(true); };
        $('umZr').onclick = () => { S.umZ = 1; S.umP = 0; save(); render(true); };
        { const sv = $('umSvg'), gi = $('umPanI'); let y0 = null, dy = 0;
          const k = () => (sv.viewBox.baseVal.height || 1) / (sv.getBoundingClientRect().height || 1);
          sv.onpointerdown = e => { y0 = e.clientY; dy = 0; sv.setPointerCapture(e.pointerId); sv.style.cursor = 'grabbing'; };
          sv.onpointermove = e => { if (y0 == null) return; dy = (e.clientY - y0) * k(); gi.setAttribute('transform', `translate(0,${dy.toFixed(1)})`); };
          sv.onpointerup = sv.onpointercancel = () => { if (y0 == null) return; y0 = null; sv.style.cursor = 'grab'; if (Math.abs(dy) > 1) { S.umP = (+(S.umP || 0)) + dy / rh * step; save(); render(true); } };
          sv.ondblclick = () => { S.umP = 0; S.umZ = 1; save(); render(true); };
          sv.onwheel = e => { e.preventDefault(); S.umZ = Math.max(.15, Math.min(40, (+(S.umZ || 1)) * (e.deltaY > 0 ? 1.2 : 1 / 1.2))); save(); render(true); }; } $('umSc').onchange = e => { S.umSc = e.target.checked; save(); render(true); };
      } } } }

