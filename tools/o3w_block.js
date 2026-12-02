  // v2.11 okno „Opcje 3D · OI” (23.11.2026): łańcuchy SPX i VIX z Barcharta (data/oi3d.json), oś X = strike, oś Y = termin (kolejne serie, nie kalendarz), oś Z = OI.
  // Widok 3D (obrót przeciąganiem, kółko = przybliżenie, podgląd po najechaniu) albo mapa cieplna. Miara: call w górę / put w dół, tylko call, tylko put, netto C−P.
  // Skala: liczba kontraktów albo % OI danej serii (porównuje kształt rozkładu między krótkimi i długimi terminami).
  { const box = $('o3wWin'); if (box) { box.hidden = !S.o3w;
    if (S.o3w) { const B = $('o3wWinB'), PX = $('o3wWinPx');
      if (window.O3D === undefined) { window.O3D = null; B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie łańcuchów…</p>'; fetch('data/oi3d.json').then(r => r.json()).then(j => { window.O3D = j; render(true); }).catch(() => { window.O3D = {err: 1}; render(true); }); }
      else if (!window.O3D) B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie łańcuchów…</p>';
      else if (window.O3D.err) B.innerHTML = '<p class="note" style="padding:10px">Brak pliku z łańcuchami opcji.</p>';
      else { const O = window.O3D, ins = S.o3i || 'SPX', ms = S.o3m || 'cp', sc = S.o3s || 'abs', vw = S.o3v || '3d';
        const R = window.O3R = window.O3R || {yaw: -0.65, pitch: 0.55, zoom: 1};
        const dmy = d => d.slice(8) + '.' + d.slice(5, 7) + '.' + d.slice(2, 4), fmt = v => Math.round(v).toLocaleString('pl-PL');
        const seg = (key, cur, opts) => '<span class="seg">' + opts.map(([v, l]) => `<button data-${key}="${v}" aria-pressed="${v === cur}">${l}</button>`).join('') + '</span>';
        PX.textContent = `stan ${O.asof} · SPX ${O.spot.SPX.toFixed(2)} · VIX ${O.spot.VIX.toFixed(2)}`;
        B.innerHTML = `<div class="o3f">${seg('o3i', ins, [['SPX', 'SPX'], ['VIX', 'VIX'], ['B', 'razem']])}${seg('o3v', vw, [['3d', '3D'], ['hm', 'mapa cieplna']])}${seg('o3m', ms, [['cp', 'call ↑ / put ↓'], ['c', 'call'], ['p', 'put'], ['net', 'netto C−P']])}${seg('o3s', sc, [['abs', 'kontrakty'], ['rel', '% serii']])}<button class="cbtn" id="o3Rst" title="Domyślny kąt i przybliżenie">reset widoku</button></div><div id="o3Box" style="position:relative"><canvas id="o3Cv" style="display:block;width:100%;cursor:grab;touch-action:none"></canvas><div id="o3Tip" class="o3tip" hidden></div></div><div id="o3Sum"></div><p class="note" style="padding:2px 12px 8px">OI z Barcharta (otwarte pozycje na koniec poprzedniej sesji, dzisiejsze zmiany pojawią się jutro). SPX zebrany w kubełki po 50 pkt, VIX po strike'ach. Oś terminów to kolejne serie, nie odstępy kalendarzowe. Linia przerywana = bieżąca cena.</p>`;
        B.querySelectorAll('[data-o3i],[data-o3v],[data-o3m],[data-o3s]').forEach(b => b.onclick = () => { for (const k of ['o3i', 'o3v', 'o3m', 's3s', 'o3s']) if (b.dataset[k] !== undefined) S[k] = b.dataset[k]; save(); render(true); });
        $('o3Rst').onclick = () => { Object.assign(R, {yaw: -0.65, pitch: 0.55, zoom: 1}); window.O3_REDRAW && window.O3_REDRAW(); };
        const cs = getComputedStyle(box), col = n => cs.getPropertyValue(n).trim() || '#888', CB = col('--buy'), CS = col('--sell'), INK = col('--ink'), MUT = col('--mut'), LINE = col('--line');
        // dane: dla każdej serii wartości call/put (opcjonalnie % OI serii)
        const prep = s => { const X = O[s], ne = X.exp.length, nk = X.k.length, val = [];
          for (let i = 0; i < ne; i++) { const tc = X.c[i].reduce((a, b) => a + b, 0) || 1, tp = X.p[i].reduce((a, b) => a + b, 0) || 1, tt = tc + tp; val.push(X.k.map((k, j) => { const c = X.c[i][j], p = X.p[i][j], d = sc === 'rel' ? tt / 100 : 1;
            return {c: c / d, p: p / d, rc: c, rp: p}; })); }
          let mx = 0; val.forEach(r => r.forEach(v => { mx = Math.max(mx, ms === 'c' ? v.c : ms === 'p' ? v.p : ms === 'net' ? Math.abs(v.c - v.p) : Math.max(v.c, v.p)); }));
          return {s, X, ne, nk, val, mx: mx || 1, spot: O.spot[s]}; };
        const SETS = ins === 'B' ? [prep('SPX'), prep('VIX')] : [prep(ins)];
        const cv = $('o3Cv'), tip = $('o3Tip'), dpr = (cv.ownerDocument.defaultView || window).devicePixelRatio || 1;
        const kIdx = (D, x) => { const K = D.X.k; let j = 0; while (j < K.length - 1 && K[j + 1] <= x) j++; return j + (K[j + 1] ? (x - K[j]) / (K[j + 1] - K[j]) : 0); };
        let PICK = [];
        const draw = () => { const W = cv.clientWidth || 900, H = Math.round(Math.min(560, Math.max(380, W * 0.55))); cv.style.height = H + 'px'; cv.width = W * dpr; cv.height = H * dpr;
          const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.font = '11px system-ui,sans-serif'; PICK = [];
          const n = SETS.length, pw = W / n;
          SETS.forEach((D, si) => { const ox = pw * si + pw / 2;
            if (vw === 'hm') { // mapa cieplna: wiersze = serie, kolumny = strike
              const L = 74, T = 26, Wd = pw - L - 14, Hd = H - T - 40, cw = Wd / D.nk, rh = Hd / D.ne, x0 = pw * si + L;
              g.fillStyle = INK; g.fillText(D.s, x0, 16);
              for (let i = 0; i < D.ne; i++) { g.fillStyle = MUT; g.textAlign = 'right'; g.fillText(dmy(D.X.exp[i]), x0 - 6, T + rh * (i + .5) + 4); g.textAlign = 'left';
                for (let j = 0; j < D.nk; j++) { const v = D.val[i][j], z = ms === 'c' ? v.c : ms === 'p' ? v.p : ms === 'net' ? v.c - v.p : v.c - v.p, a = Math.min(1, Math.sqrt(Math.abs(z) / D.mx));
                  const cc = ms === 'p' ? CS : ms === 'c' ? CB : z >= 0 ? CB : CS; g.globalAlpha = .06 + .94 * a; g.fillStyle = cc; g.fillRect(x0 + j * cw + .5, T + i * rh + .5, Math.max(1, cw - 1), Math.max(1, rh - 1)); g.globalAlpha = 1;
                  PICK.push({x: x0 + (j + .5) * cw, y: T + (i + .5) * rh, r: Math.max(cw, rh) / 2 + 1, D, i, j}); } }
              const step = Math.ceil(D.nk / Math.max(4, Wd / 46)); g.fillStyle = MUT; g.textAlign = 'center';
              for (let j = 0; j < D.nk; j += step) g.fillText(String(D.X.k[j]), x0 + (j + .5) * cw, T + Hd + 14); g.textAlign = 'left';
              const sx = x0 + (kIdx(D, D.spot) + .5) * cw; g.strokeStyle = INK; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(sx, T - 4); g.lineTo(sx, T + Hd + 2); g.stroke(); g.setLineDash([]);
              g.fillStyle = INK; g.textAlign = 'center'; g.fillText(D.s + ' ' + D.spot, sx, T + Hd + 28); g.textAlign = 'left';
              return; }
            // 3D: współrzędne świata x∈[-1,1] (strike), y∈[-1,1] (termin), z (OI)
            const cy = Math.cos(R.yaw), sy = Math.sin(R.yaw), cp = Math.cos(R.pitch), sp = Math.sin(R.pitch), S0 = Math.min(pw, H) * 0.36 * R.zoom, oy = H * 0.55;
            const P = (x, y, z) => { const X1 = x * cy - y * sy, Y1 = x * sy + y * cy; return [ox + S0 * X1, oy - S0 * (z * cp - Y1 * sp), Y1 * cp + z * sp]; };
            const kx = j => -1 + 2 * j / Math.max(1, D.nk - 1), ey = i => -1 + 2 * i / Math.max(1, D.ne - 1), zs = 0.9 / D.mx;
            // podłoga
            g.strokeStyle = LINE; g.lineWidth = 1; for (let i = 0; i < D.ne; i++) { const a = P(-1, ey(i), 0), b = P(1, ey(i), 0); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
            { const a = P(-1, -1, 0), b = P(-1, 1, 0), c = P(1, -1, 0), d = P(1, 1, 0); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.moveTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.stroke(); }
            // linia ceny bieżącej
            { const sx = kx(kIdx(D, D.spot)), a = P(sx, -1.05, 0), b = P(sx, 1.05, 0); g.strokeStyle = INK; g.setLineDash([5, 4]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); g.lineWidth = 1;
              g.fillStyle = INK; g.fillText(D.s + ' ' + D.spot, b[0] + 4, b[1] - 4); }
            // słupki (malarz: od najdalszych)
            const bars = []; const bw = Math.max(1.5, Math.min(9, S0 * 2 / D.nk * 0.7));
            for (let i = 0; i < D.ne; i++) for (let j = 0; j < D.nk; j++) { const v = D.val[i][j], x = kx(j), y = ey(i);
              const segs = ms === 'c' ? [[v.c, CB]] : ms === 'p' ? [[v.p, CS]] : ms === 'net' ? [[v.c - v.p, v.c >= v.p ? CB : CS]] : [[v.c, CB], [-v.p, CS]];
              for (const [z, cc] of segs) { if (!z) continue; const a = P(x, y, 0), b = P(x, y, z * zs); bars.push({a, b, cc, d: a[2], i, j}); } }
            bars.sort((p, q) => p.d - q.d); g.lineCap = 'butt'; g.lineWidth = bw;
            for (const r of bars) { g.strokeStyle = r.cc; g.globalAlpha = .85; g.beginPath(); g.moveTo(r.a[0], r.a[1]); g.lineTo(r.b[0], r.b[1]); g.stroke(); PICK.push({x: r.b[0], y: r.b[1], r: 9, D, i: r.i, j: r.j}); }
            g.globalAlpha = 1; g.lineWidth = 1;
            // etykiety osi
            g.fillStyle = MUT; const st = Math.ceil(D.nk / 7); for (let j = 0; j < D.nk; j += st) { const p = P(kx(j), 1.12, 0); g.textAlign = 'center'; g.fillText(String(D.X.k[j]), p[0], p[1] + 10); }
            const se = Math.ceil(D.ne / 8); for (let i = 0; i < D.ne; i += se) { const p = P(1.1, ey(i), 0); g.textAlign = 'left'; g.fillText(dmy(D.X.exp[i]), p[0] + 2, p[1] + 3); }
            g.textAlign = 'left'; g.fillStyle = INK; g.font = '600 12px system-ui,sans-serif'; g.fillText(D.s, pw * si + 10, 18); g.font = '11px system-ui,sans-serif';
            g.fillStyle = MUT; g.fillText('najwyższy słupek: ' + (sc === 'rel' ? D.mx.toFixed(1) + '% serii' : fmt(D.mx) + ' kontr.'), pw * si + 10, 34); }); };
        window.O3_REDRAW = draw; draw();
        // podsumowanie: największe skupiska OI (call, put) w całym łańcuchu
        { let h = '<div class="o3s">'; for (const D of SETS) { const agg = D.X.k.map((k, j) => ({k, c: D.X.c.reduce((a, r) => a + r[j], 0), p: D.X.p.reduce((a, r) => a + r[j], 0)}));
            const top = (f) => agg.slice().sort((a, b) => b[f] - a[f]).slice(0, 4).map(a => `${a.k} (${fmt(a[f] / 1000)} tys.)`).join(', ');
            const tc = agg.reduce((a, b) => a + b.c, 0), tp = agg.reduce((a, b) => a + b.p, 0);
            h += `<div><b>${D.s}</b> · OI call ${fmt(tc / 1000)} tys., put ${fmt(tp / 1000)} tys. (put/call ${(tp / tc).toFixed(2)}) · największe call: ${top('c')} · największe put: ${top('p')}</div>`; }
          $('o3Sum').innerHTML = h + '</div>'; }
        // obrót, przybliżenie, podgląd
        const doc = cv.ownerDocument;
        cv.onpointerdown = e => { if (vw !== '3d') return; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; window.O3_DRAG = {x: e.clientX, y: e.clientY, yaw: R.yaw, pitch: R.pitch}; tip.hidden = true; };
        cv.onpointerup = cv.onpointercancel = () => { window.O3_DRAG = null; cv.style.cursor = 'grab'; };
        let raf = 0; cv.onpointermove = e => { const dg = window.O3_DRAG;
          if (dg) { R.yaw = dg.yaw + (e.clientX - dg.x) * 0.008; R.pitch = Math.max(0.05, Math.min(1.45, dg.pitch + (e.clientY - dg.y) * 0.006)); if (!raf) raf = (doc.defaultView || window).requestAnimationFrame(() => { raf = 0; draw(); }); return; }
          const rc = cv.getBoundingClientRect(), mx = e.clientX - rc.left, my = e.clientY - rc.top; let best = null, bd = 1e9;
          for (const p of PICK) { const d = Math.hypot(p.x - mx, p.y - my); if (d < p.r && d < bd) { bd = d; best = p; } }
          if (!best) { tip.hidden = true; return; } const v = best.D.val[best.i][best.j], X = best.D.X;
          tip.hidden = false; tip.textContent = `${best.D.s} · seria ${dmy(X.exp[best.i])} · strike ${X.k[best.j]} · call ${fmt(v.rc)} · put ${fmt(v.rp)} · netto ${fmt(v.rc - v.rp)}${sc === 'rel' ? ` · ${v.c.toFixed(1)}% / ${v.p.toFixed(1)}% serii` : ''}`;
          tip.style.left = Math.min(rc.width - 260, mx + 12) + 'px'; tip.style.top = (my + 14) + 'px'; };
        cv.onpointerleave = () => { tip.hidden = true; };
        cv.onwheel = e => { if (vw !== '3d') return; e.preventDefault(); R.zoom = Math.max(0.5, Math.min(3, R.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); if (!raf) raf = (doc.defaultView || window).requestAnimationFrame(() => { raf = 0; draw(); }); };
      } } } }
