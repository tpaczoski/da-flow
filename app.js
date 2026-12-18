// DA Flow v1 (08.11.2026) – logika strony; budowa: python3 build.py → footprint_us500.html
// v1.19 (28.11.2026, wdrożone 30.11.2026): okno RSI multi-TF
// v1.20 (28.11.2026, wdrożone 30.11.2026): okno CVD multi-TF
let DATA = JSON.parse(document.getElementById('data').textContent);
// instrumenty DA Flow: krok bazowy (dokładnie reprezentowalny w liczbach binarnych) i miejsca po przecinku
const INSTS = {US500: [1, 1], US100: [2.5, 1], US30: [2.5, 0], RTY: [0.5, 1], SPY: [0.25, 2], GOLD: [0.5, 1], DE40: [2.5, 1], FR40: [1, 1], EU50: [1, 0], UK100: [2.5, 1], J225: [10, 0], HK50: [5, 0], CN50: [10, 0], VIX: [0.25, 2], EURUSD: [0.0001, 5], DXY: [0.01, 3], GBPUSD: [0.0001, 5], USDJPY: [0.01, 3], USDCHF: [0.0001, 5], USDCAD: [0.0001, 5], AUDUSD: [0.0001, 5], NZDUSD: [0.0001, 5], EURGBP: [0.0001, 5], EURCHF: [0.0001, 5], GBPJPY: [0.01, 3], AUDJPY: [0.01, 3], AUDCAD: [0.0001, 5], GBPCAD: [0.0001, 5], NZDJPY: [0.01, 3], EURPLN: [0.0005, 4], USDPLN: [0.0005, 4], USDHKD: [0.0001, 4], OIL_CRUDE: [0.05, 3], SILVER: [0.05, 3], NATURALGAS: [0.001, 4], COPPER: [0.001, 4], BTCUSD: [25, 2], ETHUSD: [1.25, 2], QQQ: [0.25, 2], ES: [0.5, 2], ESNT: [1, 2], ESNTC: [1, 2]};
/* FX (paczka 13.11) */ const Q = v => Math.round(v * 1e9) / 1e9, PXF = v => (+v).toFixed(Math.max(1, DEC)), XHP = v => PXF(v).replace('.', ',');
let INST = 'US500', TK = 1, DEC = 1;
const CACHE = {US500: DATA};
let MAKRO = null, MAKRO_ST = 0;   // kalendarz makro (data/makro.json), wczytywany przy pierwszym użyciu
const mkLoad = () => { if (MAKRO_ST) return; MAKRO_ST = 1; fetch('data/makro.json').then(r => r.json()).then(j => { MAKRO = j; render(true); }).catch(() => { MAKRO = {ev: [], err: 1}; render(true); }); };
let OPH = null, OPH_ST = 0; const ohLoad = () => { if (OPH_ST) return; OPH_ST = 1; dafFetchJson('data/opt_hist.json').then(j => { OPH = j; render(true); }).catch(() => { OPH = {s: []}; render(true); }); };
let OPT = null, OPT_ST = 0;   // podgląd: data/US500_opt.json (poziomy, GEX, Signals, VIX1D)
const optLoad = () => {
  if (OPT_ST) return;
  OPT_ST = 1;
  dafFetchJson('data/US500_opt.json').then(j => { OPT = j; applyOptOverlay(); render(true); }).catch(() => { OPT = {sessions: {}, err: 1}; render(true); });
};
function applyOptOverlay() {
  if (!OPT || !OPT.sessions) return;
  const apply = (data) => {
    if (!data) return;
    for (const [d, rec] of Object.entries(OPT.sessions)) {
      if (!data[d]) continue;
      if (rec && rec.status === 'ok') {
        if (rec.opt) data[d].opt = rec.opt;
        if (rec.em) data[d].em = rec.em;
        if (rec.opt0) data[d].opt0 = rec.opt0;
      }
    }
  };
  apply(typeof DATA !== 'undefined' ? DATA : null);
  if (typeof CACHE !== 'undefined') apply(CACHE.US500);
}
const LOADING = {};   // inne rynki do okna zgodności
const needInst = n => { if (CACHE[n] || LOADING[n]) return; LOADING[n] = 1; fetch(`data/${n}.json`).then(r => r.json()).then(j => { CACHE[n] = j; render(true); }).catch(() => { CACHE[n] = {}; render(true); }); };
const mmS = t => { const [h, m] = t.split(':').map(Number); return (h * 60 + m - 23 * 60 + 1440) % 1440; };   // minuty od początku sesji DA (ok. 23:00)
// motyw: System / Jasny / Ciemny (atrybut data-theme na <html>)
(function () {
  let th = 'system'; try { th = localStorage.getItem('fp-us500-theme') || 'system'; } catch (e) {}
  if (/(?:^|[?&])theme=dark(?:&|$)/.test(location.search)) th = 'dark';
  if (/(?:^|[?&])theme=light(?:&|$)/.test(location.search)) th = 'light';
  const apply = v => { if (v === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', v);
    document.querySelectorAll('#theme button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v))); };
  apply(th);
  document.querySelectorAll('#theme button').forEach(b => b.onclick = () => { try { localStorage.setItem('fp-us500-theme', b.dataset.v); } catch (e) {} apply(b.dataset.v); });
})();
const POPD = new Set();   // v2.8 dokumenty okien wyniesionych poza stronę (inne monitory)
const $ = id => { let e = document.getElementById(id); if (e) return e; for (const d of POPD) { e = d.getElementById(id); if (e) return e; } return null; };
const S = {day: null, tf: 'M5', rng: 'rth', bin: 1, va: true, z: true, nodes: true, div: true, cz: true, dp: false, ua: true, tv: false, vw: 'rth', vwA: null, ref: true, naked: true, opt: true, atr: true, st: false, ea: true, rp: false, rpN: 12, sel: null, cell: {ba: true, v: true, d: true}, pf: {pre: false, rth: false, day: true}};
let FIRST_VISIT = true;
try { const raw = localStorage.getItem('fp-us500'); if (raw) FIRST_VISIT = false; const s = JSON.parse(raw || '{}'); Object.assign(S, s); } catch (e) {}
if (/(?:^|[?&])hvn=1(?:&|$)/.test(location.search)) S.hvw = true;
if (/(?:^|[?&])cta=1(?:&|$)/.test(location.search)) S.cta = true;
if (/(?:^|[?&])p2=1(?:&|$)/.test(location.search)) S.p2w = true;
if (/(?:^|[?&])dp=1(?:&|$)/.test(location.search)) S.dp = true;
if (/(?:^|[?&])vamig=1(?:&|$)/.test(location.search) && window.DAF_LOCK !== 'nauka') S.vmw = true;
if (/(?:^|[?&])opcje=1(?:&|$)/.test(location.search)) { S.gxh = true; S.sig = true; }
if (/(?:^|[?&])compact=1(?:&|$)/.test(location.search)) S.ctrlOpen = false;
{ const md = location.search.match(/(?:^|[?&])day=(\d{4}-\d{2}-\d{2})/); if (md) S.day = md[1]; }
if (S.gxh === undefined) S.gxh = true;
if (S.sig === undefined) S.sig = true;
optLoad();
var HVN = null, HVN_ST = 0;
var CTA = null, CTA_ST = 0;
var P2Z = { scaleView: true, day: null, inst: null, zLo: null, zHi: null, drag: null, ptrs: null };
var P2DATA = null, P2Z_raf = 0;
if (!S.pf || typeof S.pf !== 'object') S.pf = {pre: false, rth: false, day: true};
if (!S.cell || typeof S.cell !== 'object') S.cell = {ba: true, v: true, d: true};
for (const k of ['ba', 'v', 'd']) $('cell_' + k).onchange = e => { S.cell[k] = e.target.checked; save(); render(true); };
const _tfv = S.tf;
seg('vwm', 'vw');
$('showREF').onchange = e => { S.ref = e.target.checked; save(); render(true); };
$('showNK').onchange = e => { S.naked = e.target.checked; save(); render(true); };
$('showOPT').onchange = e => { S.opt = e.target.checked; save(); render(true); };
$('showPLAN').onchange = e => { S.plan = e.target.checked; save(); render(true); };
$('showPLW').onchange = e => { S.plw = e.target.checked; save(); render(true); };
$('plWinX').onclick = () => { S.plw = false; save(); render(true); };
$('showATR').onchange = e => { S.atr = e.target.checked; save(); render(true); };
if ($('showGXH')) $('showGXH').onchange = e => { S.gxh = e.target.checked; save(); render(true); };
if ($('showSIG')) $('showSIG').onchange = e => { S.sig = e.target.checked; save(); render(true); };
$('showST').onchange = e => { S.st = e.target.checked; save(); render(true); };
$('showSUM').onchange = e => { S.sumOn = e.target.checked; save(); $('sum').hidden = !S.sumOn; };
$('showLEG').onchange = e => { S.legOn = e.target.checked; save(); $('legBox').hidden = !S.legOn; };
$('ctrlBox').addEventListener('toggle', () => { S.ctrlOpen = $('ctrlBox').open; save(); });
if (S.ctrlOpen === false) $('ctrlBox').open = false;
$('showEA').onchange = e => { S.ea = e.target.checked; save(); render(true); };
$('showUT').onchange = e => { S.trap = e.target.checked; save(); render(true); };
$('showZF').onchange = e => { S.zf = e.target.checked; save(); render(true); };
$('showOB').onchange = e => { S.ob = e.target.checked; save(); render(true); };
document.querySelectorAll('#mode button').forEach(b => b.onclick = () => { if (window.DAF_LOCK) return; const v = b.dataset.v; if (v === S.mode) return;
  if (v === 'nauka') { S.labSave = Object.fromEntries(LABK.map(k => [k, S[k]])); } else if (S.labSave) { Object.assign(S, S.labSave); }
  S.mode = v; save(); render(true); });
$('showVP').onchange = e => { S.vp = e.target.checked; save(); render(true); };
$('showHR').onchange = e => { S.hr = e.target.checked; save(); render(true); };
$('showFVG').onchange = e => { S.fvg = e.target.checked; save(); render(true); };
$('showEW').onchange = e => { S.ew = e.target.checked; save(); render(true); };
$('pfTree').onchange = e => { S.tree = e.target.checked; save(); render(true); };
$('showVAW').onchange = e => { S.vaw = e.target.checked; save(); render(true); };
$('vaWinX').onclick = () => { S.vaw = false; save(); render(true); };
$('showDLW').onchange = e => { S.dlw = e.target.checked; save(); render(true); };
$('showPSW').onchange = e => { S.psw = e.target.checked; save(); render(true); };
$('psWinX').onclick = () => { S.psw = false; save(); render(true); };
$('showP2W').onchange = e => { S.p2w = e.target.checked; save(); render(true); };
$('p2WinX').onclick = () => { S.p2w = false; save(); render(true); };
$('dlWinX').onclick = () => { S.dlw = false; save(); render(true); };
$('showKRW').onchange = e => { S.krw = e.target.checked; save(); render(true); };
$('showLDW').onchange = e => { S.ldw = e.target.checked; save(); render(true); };
$('showSCW').onchange = e => { S.scw = e.target.checked; save(); render(true); };
$('scWinX').onclick = () => { S.scw = false; save(); render(true); };
$('showHMW').onchange = e => { S.hmw = e.target.checked; save(); render(true); };
$('showOFW').onchange = e => { S.ofw = e.target.checked; save(); render(true); };
$('showFLW').onchange = e => { S.flw = e.target.checked; save(); render(true); };
$('flWinX').onclick = () => { S.flw = false; save(); render(true); };
$('hmWinX').onclick = () => { S.hmw = false; save(); render(true); };
$('ofWinX').onclick = () => { S.ofw = false; save(); render(true); };
$('ldWinX').onclick = () => { S.ldw = false; save(); render(true); };
$('krWinX').onclick = () => { S.krw = false; save(); render(true); };
// v2.5 siatka R, pasek trendu M1/M5/M15, statusy setupów, powrót nad VAL dnia (20.11)
$('showRGW').onchange = e => { S.rgw = e.target.checked; save(); render(true); };
$('rgWinX').onclick = () => { S.rgw = false; save(); render(true); };
$('showTRB').onchange = e => { S.trb = e.target.checked; save(); render(true); };
$('showSTW').onchange = e => { S.stw = e.target.checked; save(); render(true); };
$('stWinX').onclick = () => { S.stw = false; save(); render(true); };
$('showVLR').onchange = e => { S.vlr = e.target.checked; save(); render(true); };
$('showTLN').onchange = e => { S.tln = e.target.checked; save(); render(true); };
$('showEMG').onchange = e => { S.emg = e.target.checked; save(); render(true); };
$('emgWinX').onclick = () => { S.emg = false; save(); render(true); };
$('showGXM').onchange = e => { S.gxm = e.target.checked; save(); render(true); };
$('gxmWinX').onclick = () => { S.gxm = false; save(); render(true); };
$('showPCR').onchange = e => { S.pcr = e.target.checked; save(); render(true); };
$('pcrWinX').onclick = () => { S.pcr = false; save(); render(true); };
$('showGXI').onchange = e => { S.gxi = e.target.checked; save(); render(true); };
$('gxiWinX').onclick = () => { S.gxi = false; save(); render(true); };
$('showPCI').onchange = e => { S.pci = e.target.checked; save(); render(true); };
$('pciWinX').onclick = () => { S.pci = false; save(); render(true); };
$('showGDI').onchange = e => { S.gdi = e.target.checked; save(); render(true); };
$('gdiWinX').onclick = () => { S.gdi = false; save(); render(true); };
$('showVXO').onchange = e => { S.vxo = e.target.checked; save(); render(true); };
$('vxoWinX').onclick = () => { S.vxo = false; save(); render(true); };
$('showSZW').onchange = e => { S.szw = e.target.checked; save(); render(true); };
$('szwWinX').onclick = () => { S.szw = false; save(); render(true); };
$('showBGW').onchange = e => { S.bgw = e.target.checked; save(); render(true); };
$('bgwWinX').onclick = () => { S.bgw = false; save(); render(true); };
$('showFGW').onchange = e => { S.fgw = e.target.checked; save(); render(true); };
$('fgwWinX').onclick = () => { S.fgw = false; save(); render(true); };
$('showO3W').onchange = e => { S.o3w = e.target.checked; save(); render(true); };
$('umWinX').onclick = () => { S.umw = false; save(); render(true); };
$('ctWinX').onclick = () => { S.ctw = false; save(); render(true); };
$('showRRW').onchange = e => { S.rrw = e.target.checked; save(); render(true); };
$('rrWinX').onclick = () => { S.rrw = false; save(); render(true); };
$('rrWin').addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-rrtf]'); if (b) { S.rrTF = b.dataset.rrtf; save(); render(true); } });
$('rrWin').addEventListener('change', e => { if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-rrsb')) { S.rrShowB = e.target.checked; save(); render(true); } if (e.target && e.target.dataset && e.target.dataset.rrva) { S.rrVA = {...(S.rrVA || {}), [e.target.dataset.rrva]: e.target.checked}; save(); render(true); } });
$('showICH').onchange = e => { S.ich = e.target.checked; save(); render(true); };
$('ichWinX').onclick = () => { S.ich = false; save(); render(true); };
$('showRSW').onchange = e => { S.rsw = e.target.checked; save(); render(true); };
$('rsiWinX').onclick = () => { S.rsw = false; save(); render(true); };
$('showMAW').onchange = e => { S.maw = e.target.checked; save(); render(true); };
$('maWinX').onclick = () => { S.maw = false; save(); render(true); };
$('showCVW').onchange = e => { S.cvw = e.target.checked; save(); render(true); };
$('cvdWinX').onclick = () => { S.cvw = false; save(); render(true); };
$('showFXW').onchange = e => { S.fxw = e.target.checked; save(); render(true); };
$('fxWinX').onclick = () => { S.fxw = false; save(); render(true); };
$('showATW').onchange = e => { S.atw = e.target.checked; save(); render(true); };
$('atWinX').onclick = () => { S.atw = false; save(); render(true); };
$('o3wWinX').onclick = () => { S.o3w = false; save(); render(true); };
$('showGDM').onchange = e => { S.gdm = e.target.checked; save(); render(true); };
$('gdmWinX').onclick = () => { S.gdm = false; save(); render(true); };
const rgS = () => S.rg || (S.rg = {dir: 1, e: null, sl: null, c: null});
let RGPICK = null;
const rgNum = v => { const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) ? x : null; };
$('rgE').onchange = e => { rgS().e = rgNum(e.target.value); save(); render(true); };
$('rgS').onchange = e => { rgS().sl = rgNum(e.target.value); save(); render(true); };
$('rgC').onchange = e => { rgS().c = rgNum(e.target.value); save(); render(true); };
$('rgDir').querySelectorAll('button').forEach(b => b.onclick = () => { rgS().dir = Number(b.dataset.v); save(); render(true); });
$('rgPE').onclick = () => { RGPICK = RGPICK === 'e' ? null : 'e'; render(true); };
$('rgPS').onclick = () => { RGPICK = RGPICK === 'sl' ? null : 'sl'; render(true); };
$('rgL').onclick = () => { const c = LAST.cols[LAST.cols.length - 1]; if (c) { rgS().e = c.C; save(); render(true); } };
$('rgClr').onclick = () => { S.rg = {dir: rgS().dir, e: null, sl: null, c: S.rg.c}; RGPICK = null; save(); render(true); };
$('fp').addEventListener('click', e => { if (!RGPICK || !S.rgw) return; e.stopImmediatePropagation(); e.preventDefault(); const [, yy] = xy(e), p = Math.round(pAt(yy) / TK) * TK;
  rgS()[RGPICK] = +p.toFixed(DEC); if (RGPICK === 'sl' && S.rg.e != null) S.rg.dir = S.rg.sl < S.rg.e ? 1 : -1; RGPICK = null; save(); render(true); }, true);
$('showHVW').onchange = e => { S.hvw = e.target.checked; save(); render(true); };
$('hvWinX').onclick = () => { S.hvw = false; save(); render(true); };
$('showCTA').onchange = e => { S.cta = e.target.checked; save(); render(true); };
$('ctaWinX').onclick = () => { S.cta = false; save(); render(true); };
$('showLNW').onchange = e => { S.lnw = e.target.checked; save(); render(true); };
$('lnWinX').onclick = () => { S.lnw = false; save(); render(true); };
if ($('showVMW')) $('showVMW').onchange = e => { S.vmw = e.target.checked; save(); render(true); };
 if ($('vmWinX')) $('vmWinX').onclick = () => { S.vmw = false; save(); render(true); };
if ($('showALW')) $('showALW').onchange = e => { S.alw = e.target.checked; save(); render(true); };
if ($('alWinX')) $('alWinX').onclick = () => { S.alw = false; save(); render(true); };
if ($('alWinMin')) $('alWinMin').onclick = () => { S.alMin = !S.alMin; save(); render(true); };
$('showMKW').onchange = e => { S.mkw = e.target.checked; save(); render(true); };
$('mkWinX').onclick = () => { S.mkw = false; save(); render(true); };
$('showZGW').onchange = e => { S.zgw = e.target.checked; save(); render(true); };
$('zgWinX').onclick = () => { S.zgw = false; save(); render(true); };
$('showOPW').onchange = e => { S.opw = e.target.checked; save(); render(true); };
$('opWinX').onclick = () => { S.opw = false; save(); render(true); };
{ const fs = on => { $('opWin').classList.toggle('full', on); $('opWinF').textContent = on ? '🗗' : '⛶'; $('opWinF').title = on ? 'Zmniejsz do okna (Esc)' : 'Na całą stronę (Esc – powrót)'; };
  $('opWinF').onclick = e => { e.stopPropagation(); S.opfull = !S.opfull; save(); fs(S.opfull); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.opfull) { S.opfull = false; save(); fs(false); } });
  if (S.opfull) fs(true); }
$('showOMW').onchange = e => { S.omw = e.target.checked; save(); render(true); };
$('omWinX').onclick = () => { S.omw = false; save(); render(true); };
$('showEVW').onchange = e => { S.evw = e.target.checked; save(); render(true); };
$('evWinX').onclick = () => { S.evw = false; save(); render(true); };
$('showINW').onchange = e => { S.inw = e.target.checked; save(); render(true); };
$('inWinX').onclick = () => { S.inw = false; save(); render(true); };
$('showMTW').onchange = e => { S.mtw = e.target.checked; save(); render(true); };
$('mtWinX').onclick = () => { S.mtw = false; save(); render(true); };
$('showDJW').onchange = e => { S.djw = e.target.checked; save(); render(true); };
$('djWinX').onclick = () => { S.djw = false; save(); render(true); };
const dragWin = (wid, hid, xid, key) => { // przeciąganie pływających okien (status VA, delta 10 dni)
  const w = $(wid), h = $(hid); let d = null;
  const place = () => { if (S[key]) { const x = Math.min(Math.max(0, S[key].x), innerWidth - 120), y_ = Math.min(Math.max(0, S[key].y), innerHeight - 40); w.style.left = x + 'px'; w.style.top = y_ + 'px'; w.style.right = 'auto'; } };
  place(); addEventListener('resize', place);
  w.addEventListener('pointerdown', () => { w.style.zIndex = ++dragWin.z; }, true);   // kliknięte okno na wierzch
  h.addEventListener('pointerdown', e => { if (e.target.id === xid || e.target.closest('button')) return; const r = w.getBoundingClientRect(); d = {dx: e.clientX - r.left, dy: e.clientY - r.top}; h.setPointerCapture(e.pointerId); });
  h.addEventListener('pointermove', e => { if (!d) return; S[key] = {x: e.clientX - d.dx, y: e.clientY - d.dy}; place(); });
  h.addEventListener('pointerup', () => { if (d) { d = null; save(); } });
};

// v2.24 (podgląd) okno „Alerty cenowe” – break & retest wybitego swing low / swing high (MIO-108, definicja z retest_swing_20261206/core.py).
// Rdzeń liczy wyłącznie z M5 (boxes) już obecnych w danych strony; M15 = sklejone 3 świece M5. Tylko opis, nie sygnał: historycznie setup bez przewagi po kosztach.
// AL_CFG: tf 15 min · fractal N (5/10) po obu stronach, potwierdzony po N świecach · wybicie = pierwsze zamknięcie poniżej poziomu o ≥ k·ATR(14) w ≤ 48 h od potwierdzenia
// · oddalenie ≥ 1 ATR (ATR z chwili wybicia) bez zamknięcia powyżej poziomu + 0,5 ATR · retest = high ≥ poziom − 0,1 ATR w ≤ 24 h od wybicia · rejection: zamknięcie pod poziomem w ≤ 6 świecach od dotknięcia.
const AL_CFG = {tf: 15, k: 0.5, disp: 1, tol: 0.1, inv: 0.5, win: 1440, maxAge: 2880, maxGap: 90, brw: 6, recent: 1440};
function alAtr(H, L, C, n) {   // Wilder ATR(14) – jak wilder_atr w core.py
  const N = C.length, out = new Array(N).fill(NaN); if (N <= n) return out;
  const tr = new Array(N); tr[0] = H[0] - L[0];
  for (let i = 1; i < N; i++) tr[i] = Math.max(H[i] - L[i], Math.abs(H[i] - C[i - 1]), Math.abs(L[i] - C[i - 1]));
  let a = 0; for (let i = 1; i <= n; i++) a += tr[i]; a /= n; out[n] = a;
  for (let i = n + 1; i < N; i++) { a = (a * (n - 1) + tr[i]) / n; out[i] = a; }
  return out;
}
function alBars(J, mmS, tf, asof) {   // M5 boxes (kolejne sesje) → świece M15; czas = minuty „naiwne” (czas PL jak w danych), start sesji = D−1 23:00
  const ds = Object.keys(J).sort(), T = [], O = [], H = [], L = [], C = [];
  let lastT = -1e12, cur = null;
  for (const d of ds) {
    const bx = (J[d].boxes || []).filter(b => b && b.length > 4 && Number.isFinite(b[2])); if (!bx.length) continue;
    const base = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 60000 - 1440 + 1380;
    const rows = bx.map(b => ({t: base + mmS(b[0]), b})).sort((x, y) => x.t - y.t);
    const cnt = [0, 0, 0, 0, 0]; for (const r of rows) cnt[((r.t % 5) + 5) % 5]++; const off = cnt.indexOf(Math.max(...cnt));   // kotwica M5 danego dnia (:00 lub :01)
    for (const r of rows) {
      if (r.t <= lastT) continue; if (asof != null && r.t > asof) continue; lastT = r.t;
      const g = Math.floor((r.t - off) / tf), t0 = g * tf + off, b = r.b;
      if (cur && cur.g === g) { cur.h = Math.max(cur.h, b[2]); cur.l = Math.min(cur.l, b[3]); cur.c = b[4]; cur.tl = r.t; }
      else { if (cur) { T.push(cur.t0); O.push(cur.o); H.push(cur.h); L.push(cur.l); C.push(cur.c); } cur = {g, t0, o: b[1], h: b[2], l: b[3], c: b[4], tl: r.t}; }
    }
  }
  if (cur) { T.push(cur.t0); O.push(cur.o); H.push(cur.h); L.push(cur.l); C.push(cur.c); }
  return {t0: T, end: T.map(x => x + tf), O, H, L, C, atr: alAtr(H, L, C, 14), tf, tLast: lastT};
}
// Wykrywanie w przestrzeni „short” (swing low → wybicie w dół → retest od dołu). Long = ta sama logika na cenach z minusem.
function alScan(B, N, cfg, dir) {
  const sg = dir === 'long' ? -1 : 1, n = B.C.length, tf = B.tf, out = [];
  const O = B.O.map(v => sg * v), C = B.C.map(v => sg * v), H = dir === 'long' ? B.L.map(v => -v) : B.H, L = dir === 'long' ? B.H.map(v => -v) : B.L;
  const t0 = B.t0, end = B.end, atr = B.atr;
  for (let i = N; i < n - N; i++) {
    if (t0[i + N] - t0[i - N] > 2 * N * tf + cfg.maxGap) continue;
    const lv = L[i]; let ok = true;
    for (let q = i - N; q < i; q++) if (L[q] <= lv) { ok = false; break; }
    if (!ok) continue;
    for (let q = i + 1; q <= i + N; q++) if (L[q] < lv) { ok = false; break; }
    if (!ok) continue;
    const c = i + N; let j = c + 1, brk = -1;
    while (j < n && end[j] - end[c] <= cfg.maxAge) { if (C[j] < lv) { if (!Number.isNaN(atr[j]) && C[j] < lv - cfg.k * atr[j]) brk = j; break; } j++; }
    if (brk < 0) continue;
    const ab = atr[brk]; let d = brk, disp = -1, inval = null;
    while (d < n && end[d] - end[brk] <= cfg.win) { if (d > brk && C[d] > lv + cfg.inv * ab) { inval = d; break; } if (L[d] <= lv - cfg.disp * ab) { disp = d; break; } d++; }
    if (disp < 0) continue;                                     // jeszcze bez oddalenia ≥ 1 ATR (albo unieważnione przed nim) – to nie jest strefa
    let r = disp + 1, touch = -1; inval = null; let expired = false;
    while (r < n && end[r] - end[brk] <= cfg.win) { if (C[r] > lv + cfg.inv * ab) { inval = r; break; } if (H[r] >= lv - cfg.tol * ab) { touch = r; break; } r++; }
    if (touch < 0 && inval == null && r < n) expired = true;    // minęło 24 h od wybicia bez retestu
    let sb = -1;
    if (touch >= 0) { let s = touch; while (s < n && s <= touch + cfg.brw) { if (C[s] > lv + cfg.inv * ab) { inval = s; break; } if (C[s] < lv) { sb = s; break; } s++; } }
    let ext = L[brk]; const eEnd = touch >= 0 ? touch : n - 1; for (let q = brk; q <= eEnd; q++) ext = Math.min(ext, L[q]);   // krawędź ruchu = ekstremum od wybicia do retestu (lub do teraz)
    out.push({dir, sw: i, brk, disp, touch, sb, inval, expired, lv, ab, ext, c});
  }
  return out;
}
function alFmtT(m) { const d = new Date(m * 60000), p = x => String(x).padStart(2, '0'); return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`; }
function alZonesFor(J, name, mmS, o) {   // o: {N, near, asof}
  const cfg = AL_CFG, B = alBars(J, mmS, cfg.tf, o.asof), n = B.C.length; if (n < 60) return {name, zones: [], n, B: null};
  let aN = n - 1; while (aN > 0 && Number.isNaN(B.atr[aN])) aN--;
  const atrNow = B.atr[aN], px = B.C[n - 1], tLast = B.tLast, all = [];
  for (const dir of ['short', 'long']) for (const z of alScan(B, o.N, cfg, dir)) {
    const sg = dir === 'long' ? -1 : 1, lv = sg * z.lv, ab = z.ab, tb = B.t0[z.brk];
    const recent = tLast - B.end[z.brk] <= cfg.recent || (z.touch < 0 && !z.inval && !z.expired);
    let st, note = '';
    if (z.touch >= 0 && !z.inval) {
      const dNow = dir === 'short' ? lv - px : px - lv;
      if (n - 1 - z.touch <= cfg.brw) { if (z.sb >= 0 && dNow > o.near * atrNow) { st = 'used'; note = 'retest ✓ + odrz. (cena odeszła)'; } else { st = 'zone'; note = z.sb >= 0 ? 'odrzucenie ✓ (zamknięcie za poziomem)' : 'dotknięta – czeka na odrzucenie'; } }
      else { st = 'used'; note = z.sb >= 0 ? 'retest ✓, było odrzucenie' : 'retest ✓, bez odrzucenia'; }
    } else if (z.inval != null) { st = 'inval'; note = 'zamknięcie ' + (dir === 'short' ? 'nad' : 'pod') + ' poziomem ' + (dir === 'short' ? '+' : '−') + '0,5 ATR'; }
    else if (z.expired) { st = 'used'; note = 'wygasła (24 h bez retestu)'; }
    else st = 'wait';
    const dist = sg === 1 ? lv - px : px - lv;                 // >0: cena jeszcze przed strefą (short: pod poziomem, long: nad poziomem)
    if (st === 'wait' && dist <= o.near * atrNow) st = 'near';
    const tgt = sg * z.ext, sl = dir === 'short' ? lv + cfg.inv * ab : lv - cfg.inv * ab, risk = Math.max(Math.abs(sl - lv), 0.3 * ab), rew = Math.abs(lv - tgt);
    all.push({inst: name, dir, lv, tb, tbS: alFmtT(tb), st, note, dist, distA: dist / atrNow, atr: atrNow, ab, tgt, sl, rr: rew / risk, rew, recent, swT: B.t0[z.sw], tTouch: z.touch >= 0 ? B.t0[z.touch] : null});
  }
  // duplikaty (kilka fraktali o prawie tym samym poziomie, ta sama strona; aktywne razem, zużyte razem) → zostaje najświeższe wybicie, reszta jako „×n”
  const ord = {zone: 0, near: 0, wait: 0, used: 1, inval: 1}; all.sort((a, b) => b.tb - a.tb || ord[a.st] - ord[b.st]); const zs = [];
  for (const z of all) { if (!z.recent) continue; const m = zs.find(q => q.dir === z.dir && ord[q.st] === ord[z.st] && Math.abs(q.lv - z.lv) < 0.5 * atrNow); if (m) { m.merged = (m.merged || 1) + 1; continue; } zs.push(z); }
  return {name, zones: zs, n, px, atr: atrNow, tLast, tLastS: alFmtT(tLast)};
}

// ---- v2.24 (podgląd) „Alerty cenowe”: stan, obliczenia na żywo, powiadomienia, rysowanie stref na wykresie ----
const AL = {cache: {}, seen: null, known: new Set()};
window.AL_ASOF = (() => { const m = location.search.match(/(?:^|[?&])alasof=(\d{4})-(\d{2})-(\d{2})[T_ ](\d{2}):?(\d{2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60000 : null; })();   // tylko do testów: „odtwórz stan na dany moment” (czas PL jak w danych)
const alNames = () => Object.keys(INSTS).filter(n => n !== 'VIX');
const alJ = n => n === INST ? DATA : CACHE[n];
function alGet(n) {
  const J = alJ(n); if (!J) return null; const ds = Object.keys(J).sort(); if (!ds.length) return null;
  const dl = ds[ds.length - 1], bx = J[dl].boxes || [], lb = bx.length ? bx[bx.length - 1] : null;
  const N = +S.alN === 5 ? 5 : 10, nr = [0.25, 0.5, 0.75, 1].includes(+S.alNear) ? +S.alNear : 0.5;
  const sig = [N, nr, ds.length, dl, bx.length, lb ? lb[0] + ':' + lb[4] : '', window.AL_ASOF].join('|');
  const c = AL.cache[n]; if (c && c.sig === sig) return c.r;
  let r; try { r = alZonesFor(J, n, mmS, {N, near: nr, asof: window.AL_ASOF}); } catch (e) { r = {name: n, zones: [], err: String(e)}; }
  AL.cache[n] = {sig, r}; return r;
}
const alLive = z => z.st === 'wait' || z.st === 'near' || z.st === 'zone';
function alAll() { const out = []; for (const n of alNames()) { const r = alJ(n) ? alGet(n) : null; if (r) for (const z of r.zones) out.push(Object.assign({dec: (INSTS[n] || [1, 1])[1], pxLast: r.px, tLastS: r.tLastS}, z)); } return out; }
const alStatTxt = {wait: 'czeka', near: 'blisko', zone: 'w strefie', used: 'zużyta', inval: 'unieważniona'};
function alBeep() { try { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const ac = new A(); [0, .22].forEach(t => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = .12; o.connect(g); g.connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + .14); }); setTimeout(() => ac.close && ac.close(), 800); } catch (e) {} }
function alNotifyCheck(zs) {   // powiadomienie raz na zmianę: czeka → blisko / w strefie (klucz: instrument|strona|poziom|wybicie|status); pierwszy raz tylko zapamiętuje stan
  if ((!S.aln && !S.als) || window.DAF_LOCK === 'nauka') return;
  if (AL.seen == null) { try { AL.seen = JSON.parse(localStorage.getItem('fp-alerts-seen') || 'null'); } catch (e) { AL.seen = null; } if (AL.seen == null) AL.seen = {}; }
  const fresh = [];   // pierwsze zobaczenie rynku w tej karcie = tylko zapamiętanie stanu (bez powiadomienia)
  for (const z of zs) if (z.st === 'near' || z.st === 'zone') { const k = `${z.inst}|${z.dir}|${z.lv}|${z.tb}|${z.st}`; if (!AL.seen[k]) { AL.seen[k] = Date.now(); if (AL.known.has(z.inst)) fresh.push(z); } }
  for (const n of alNames()) if (alJ(n)) AL.known.add(n);
  const ks = Object.keys(AL.seen); if (ks.length > 400) for (const k of ks.sort((a, b) => AL.seen[a] - AL.seen[b]).slice(0, ks.length - 300)) delete AL.seen[k];
  try { localStorage.setItem('fp-alerts-seen', JSON.stringify(AL.seen)); } catch (e) {}
  if (!fresh.length) return;
  for (const z of fresh) {
    const px = v => (+v).toFixed(z.dec).replace('.', ','), txt = z.st === 'zone' ? `cena w strefie ${z.dir === 'short' ? 'short' : 'long'} ${px(z.lv)}` : `cena zbliża się do strefy ${z.dir === 'short' ? 'short' : 'long'} ${px(z.lv)} (${z.distA.toFixed(2).replace('.', ',')} ATR)`;
    if (S.aln && 'Notification' in window && Notification.permission === 'granted') { try { new Notification(`${z.inst}: ${txt}`, {body: `Cel ${px(z.tgt)} · SL ${px(z.sl)} · opis, nie sygnał (setup historycznie bez przewagi po kosztach)`, tag: `daf-al-${z.inst}-${z.lv}`}); } catch (e) {} }
    window.AL_LAST_ALERTS = (window.AL_LAST_ALERTS || []).concat([`${z.inst}: ${txt}`]).slice(-20);
  }
  if (S.als) alBeep();
}
function alChartOverlay(y, lo, hi, W, C) {   // aktywne strefy bieżącego rynku na wykresie głównym (przełącznik „strefy na wykresie”); tylko dla najnowszej sesji
  const ov = [], lab = []; if (!S.alz || window.DAF_LOCK === 'nauka') return {ov, lab};
  const ds = Object.keys(DATA).sort(); if (S.day !== ds[ds.length - 1]) return {ov, lab};
  const r = alJ(INST) ? alGet(INST) : null; if (!r) return {ov, lab};
  const px = v => (+v).toFixed(DEC);
  for (const z of r.zones) {
    if (!alLive(z)) continue; const sh = z.dir === 'short', col = sh ? C.sell : C.buy, hot = z.st !== 'wait';
    const a = sh ? z.lv - AL_CFG.tol * z.ab : z.lv + AL_CFG.tol * z.ab, b = sh ? z.lv + AL_CFG.inv * z.ab : z.lv - AL_CFG.inv * z.ab, top = Math.min(hi, Math.max(a, b)), bot = Math.max(lo, Math.min(a, b));
    const tt = `Alert: ${sh ? 'short po retescie wybitego swing low' : 'long po retescie wybitego swing high'} ${px(z.lv)} · wybicie ${z.tbS} · ${alStatTxt[z.st]} · cel (krawędź ruchu) ${px(z.tgt)} · SL ${px(z.sl)} · R:R ${z.rr.toFixed(1)}. Opis, nie sygnał – historycznie bez przewagi po kosztach.`;
    if (top > bot) ov.push(`<g><title>${tt}</title><rect x="0" y="${y(top)}" width="${W}" height="${Math.max(2, y(bot) - y(top))}" fill="${col}" opacity="${hot ? .22 : .11}"/></g>`);
    if (z.lv >= lo && z.lv <= hi) { ov.push(`<g><title>${tt}</title><line x1="0" x2="${W}" y1="${y(z.lv)}" y2="${y(z.lv)}" stroke="${col}" stroke-width="${hot ? 2.4 : 1.6}" stroke-dasharray="7 3"/></g>`);
      lab.push(`<text x="4" y="${y(z.lv) - 3}" font-size="10" font-weight="800" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">⚑ ALERT ${sh ? 'short ↓' : 'long ↑'} ${px(z.lv)} · ${alStatTxt[z.st]}${z.st === 'wait' || z.st === 'near' ? ' ' + z.distA.toFixed(1).replace('.', ',') + ' ATR' : ''}</text>`); }
    if (z.tgt >= lo && z.tgt <= hi) { ov.push(`<g><title>Cel = krawędź ruchu (ekstremum od wybicia): ${px(z.tgt)}</title><line x1="0" x2="${W}" y1="${y(z.tgt)}" y2="${y(z.tgt)}" stroke="${col}" stroke-width="1.2" stroke-dasharray="2 4" opacity=".8"/></g>`);
      lab.push(`<text x="4" y="${y(z.tgt) - 3}" font-size="9.5" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">⚑ cel alertu ${px(z.tgt)}</text>`); }
  }
  return {ov, lab};
}

// v2.6 kopiowanie okien i wykresu jako obraz (html2canvas z cdnjs, ładowany przy pierwszym użyciu); CSS-zmienne w SVG zamieniane na wartości przed zrzutem
// v2.10 kopiowanie okien jako obraz: html-to-image (SVG przez foreignObject – wierne kolory, czcionki i wykresy), html2canvas jako zapas.
// Schowek dostaje obietnicę obrazu od razu w kliknięciu (inaczej Chrome po kilku sekundach liczenia odbiera uprawnienie „gestu”), przewijana treść okna jest na czas zrzutu rozwijana w całości.
const CP = {libs: {},
  loadIn(win, key, url, glob) { win.__cpL = win.__cpL || {}; return win.__cpL[key] || (win.__cpL[key] = new Promise((ok, no) => { if (win[glob]) return ok(win[glob]); const d = win.document, sc = d.createElement('script'); sc.src = url; sc.onload = () => win[glob] ? ok(win[glob]) : no(new Error('lib')); sc.onerror = () => { win.__cpL[key] = null; no(new Error('lib')); }; d.head.appendChild(sc); })); },
  hti(win) { return this.loadIn(win, 'hti', 'https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js', 'htmlToImage'); },
  h2c(win) { return this.loadIn(win, 'h2c', 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', 'html2canvas'); },
  toast(t) { const e = $('cpToast'); if (!e) return; e.textContent = t; e.hidden = false; clearTimeout(this._t); this._t = setTimeout(() => { e.hidden = true; }, 2600); },
  fixSvg(orig, clone) { const A = orig.querySelectorAll('svg, svg *'), B = clone.querySelectorAll('svg, svg *');
    for (let i = 0; i < A.length && i < B.length; i++) { const a = A[i], b = B[i]; let cs = null;
      for (const at of ['fill', 'stroke', 'stop-color', 'color']) { const v = b.getAttribute(at); if (v && v.includes('var(')) { cs = cs || getComputedStyle(a); b.setAttribute(at, cs.getPropertyValue(at === 'stop-color' ? 'stop-color' : at) || cs[at]); } }
      const st = b.getAttribute('style'); if (st && st.includes('var(')) { cs = cs || getComputedStyle(a); b.style.fill = cs.fill; b.style.stroke = cs.stroke; b.style.color = cs.color; } } },
  async blob(el0) { const doc = el0.ownerDocument, win = doc.defaultView, bg = getComputedStyle(doc.body).backgroundColor || getComputedStyle(document.body).backgroundColor;
    const isWin = el0.classList && el0.classList.contains('vawin'); let host = null, el = el0;
    if (isWin) { // kopia okna poza układem strony: bez pozycji, przesunięcia i przycięcia przewijaniem
      host = doc.createElement('div'); host.style.cssText = 'position:fixed;left:0;top:0;z-index:-1;pointer-events:none;';
      el = el0.cloneNode(true); el.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); el.removeAttribute('id'); el.classList.remove('wfull', 'daf-pop'); el.classList.add('cpx');
      for (const [k, v] of [['position', 'static'], ['left', 'auto'], ['top', 'auto'], ['right', 'auto'], ['bottom', 'auto'], ['inset', 'auto'], ['transform', 'none'], ['margin', '0'], ['width', el0.offsetWidth + 'px'], ['max-width', 'none'], ['height', 'auto'], ['max-height', 'none'], ['box-shadow', 'none'], ['resize', 'none']]) el.style.setProperty(k, v, 'important');
      host.appendChild(el); doc.body.appendChild(host); }
    try { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const isBody = el === doc.body, w = Math.ceil(isBody ? win.innerWidth : isWin ? el.offsetWidth : el.scrollWidth), h = Math.ceil(isBody ? win.innerHeight : isWin ? el.scrollHeight : Math.min(el.scrollHeight, 6000));
      const skip = n => !(n.classList && (n.classList.contains('cpw') || n.id === 'cpToast' || n.classList.contains('cpbar')));
      try { const H = await this.hti(win); const b = await H.toBlob(el, {pixelRatio: 2, backgroundColor: bg, width: w, height: h, filter: skip, skipFonts: true, cacheBust: false});
        if (b && b.size > 2000) return b; } catch (e) { console.log('CP html-to-image', e); }
      const h2c = await this.h2c(win); const cv = await h2c(el, {scale: 2, backgroundColor: bg, logging: false, useCORS: true, height: h, windowWidth: doc.documentElement.scrollWidth, ignoreElements: n => !skip(n), onclone: (cd, ce) => this.fixSvg(el, ce)});
      return await new Promise(r => cv.toBlob(r, 'image/png'));
    } finally { if (host) host.remove(); } },
  snap(el, name) { this.toast('Robię zrzut…'); const prom = this.blob(el); let done = false;
    const show = b => { if (done) return; done = true; const url = URL.createObjectURL(b); $('cpImg').src = url; $('cpDl').href = url; $('cpDl').download = 'DA_Flow_' + name.replace(/[^\wąćęłńóśźżĄĆĘŁŃÓŚŹŻ-]+/g, '_') + '.png'; $('cpOv').hidden = false; $('cpToast').hidden = true; };
    let cw = null; try { if (navigator.clipboard && window.ClipboardItem) cw = navigator.clipboard.write([new ClipboardItem({'image/png': prom})]); } catch (e) { cw = null; }
    (cw ? cw.then(() => { done = true; this.toast('Skopiowano do schowka: ' + name + ' (Ctrl+V, aby wkleić)'); }) : Promise.reject()).catch(() => prom.then(show)).catch(e => { if (!done) this.toast(e && e.message === 'lib' ? 'Nie udało się wczytać modułu zrzutu.' : 'Zrzut nie powiódł się.'); }); } };
$('cpOvX').onclick = () => { $('cpOv').hidden = true; }; $('cpOv').onclick = e => { if (e.target.id === 'cpOv') $('cpOv').hidden = true; };
$('cpMain').onclick = () => CP.snap($('wrap'), 'wykres ' + (S.inst || '') + ' ' + (S.day || ''));
// v2.20 pełny ekran wykresu (29.11.2026): ukrywa wszystko poza wykresem, paskiem kopiowania i pływającymi oknami; wykres wypełnia ekran.
// Najpierw Fullscreen API (cały dokument, żeby okna zostały widoczne); gdy niedostępne (np. ramka bez zgody na pełny ekran) – tryb „pełne okno” w obrębie strony.
const FS = { on: false, hid: [],
  keep: n => n.classList && (n.classList.contains('vawin') || n.classList.contains('cpbar') || n.classList.contains('wrap') || n.classList.contains('rpbar')) || ['cpToast', 'cpOv'].includes(n.id) || n.tagName === 'SCRIPT' || n.tagName === 'STYLE',
  enter() { if (this.on) return; this.on = true; const w = $('wrap'), bar = document.querySelector('.cpbar'), path = new Set(); for (let n = w; n && n !== document.body; n = n.parentElement) path.add(n); for (let n = bar; n && n !== document.body; n = n.parentElement) path.add(n);
    for (const n of path) for (const s of n.parentElement ? n.parentElement.children : []) if (!path.has(s) && !this.keep(s) && s.style.display !== 'none') { this.hid.push([s, s.style.display]); s.style.display = 'none'; }
    document.body.classList.add('fsMain'); this.mh = w.style.maxHeight; w.style.maxHeight = 'calc(100vh - 52px)'; w.style.height = 'calc(100vh - 52px)'; $('fsMain').textContent = '✕ zamknij pełny ekran'; window.scrollTo(0, 0);
    const el = document.documentElement; try { const p = el.requestFullscreen ? el.requestFullscreen() : (el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null); if (p && p.catch) p.catch(() => CP.toast('Przeglądarka nie pozwala na pełny ekran w tej ramce – wykres wypełnia okno strony (F11 = pełny ekran przeglądarki).')); } catch (e) {}
    render(true); },
  exit() { if (!this.on) return; this.on = false; for (const [s, d] of this.hid) s.style.display = d; this.hid = []; document.body.classList.remove('fsMain'); const w = $('wrap'); w.style.maxHeight = this.mh || ''; w.style.height = ''; $('fsMain').textContent = '⛶ pełny ekran';
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {} render(true); } };
$('fsMain').onclick = () => FS.on ? FS.exit() : FS.enter();
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && FS.on) FS.exit(); else if (FS.on) render(true); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && FS.on && !document.fullscreenElement) FS.exit(); });
$('cpScr').onclick = () => CP.snap(document.body, 'ekran ' + (S.inst || '') + ' ' + (S.day || ''));
// v2.8 wyniesienie okna do osobnego okna przeglądarki (można przesunąć na inny monitor). Najpierw window.open (wiele okien), gdy zablokowane – Document Picture-in-Picture (jedno okno, zawsze na wierzchu).
// Węzeł okna jest przenoszony (zachowuje zdarzenia), $() szuka też w wyniesionych dokumentach; zamknięcie zewnętrznego okna albo ✕ okna przywraca je na stronę.
const POP = { list: new Set(),
  async open(w) { if (w._pop) { try { w._pop.focus(); } catch (e) {} return; }
    const r = w.getBoundingClientRect(), W_ = Math.max(520, Math.round(r.width) + 24), H_ = Math.max(360, Math.min(screen.availHeight - 80, Math.round(r.height) + 40));
    let win = null, pip = false;
    try { win = window.open('', 'daf_' + w.id + '_' + Date.now(), `popup=yes,width=${W_},height=${H_}`); } catch (e) { win = null; }
    if (!win && window.documentPictureInPicture) { try { win = await documentPictureInPicture.requestWindow({width: W_, height: H_}); pip = true; } catch (e) { win = null; } }
    if (!win) { CP.toast('Przeglądarka zablokowała nowe okno – zezwól na wyskakujące okna dla tej strony.'); return; }
    const d = win.document; if (!pip) { d.open(); d.write('<!doctype html><html><head><meta charset="utf-8"><title></title></head><body></body></html>'); d.close(); }
    d.title = 'DA Flow · ' + ((w.querySelector('.vawh b') || {}).textContent || 'okno');
    for (const at of ['data-theme', 'class', 'style']) { const v = document.documentElement.getAttribute(at); if (v != null) d.documentElement.setAttribute(at, v); }
    document.querySelectorAll('style, link[rel="stylesheet"]').forEach(s => d.head.appendChild(d.importNode(s, true)));
    const st = d.createElement('style'); st.textContent = 'html,body{margin:0;background:var(--bg,#fff)}body{padding:8px}.daf-pop{position:static!important;width:auto!important;max-width:none!important;left:auto!important;top:auto!important;right:auto!important;bottom:auto!important;transform:none!important;box-shadow:none!important;margin:0!important;max-height:none!important}.daf-pop>div:not(.vawh){max-height:calc(100vh - 70px)!important;overflow:auto}';
    d.head.appendChild(st); d.body.style.background = getComputedStyle(document.body).backgroundColor;
    const ph = document.createComment('pop:' + w.id); w.parentNode.insertBefore(ph, w); w._ph = ph; w._pop = win; w.classList.add('daf-pop'); POPD.add(d); POP.list.add(w); d.body.appendChild(w);
    const back = () => { if (!w._pop) return; w._pop = null; POPD.delete(d); POP.list.delete(w); w.classList.remove('daf-pop'); if (w._ph && w._ph.parentNode) { w._ph.parentNode.insertBefore(w, w._ph); w._ph.remove(); } w._ph = null; if (w._mo) { w._mo.disconnect(); w._mo = null; } try { render(true); } catch (e) {} };
    win.addEventListener('pagehide', back); win.addEventListener('unload', back);
    w._mo = new MutationObserver(() => { if (w.hidden) { const ww = w._pop; back(); try { ww && ww.close(); } catch (e) {} } }); w._mo.observe(w, {attributes: true, attributeFilter: ['hidden']});
    const iv = setInterval(() => { if (!w._pop) return clearInterval(iv); if (win.closed) { clearInterval(iv); back(); } }, 1000);
    try { render(true); } catch (e) {} },
};
addEventListener('pagehide', () => { [...POP.list].forEach(w => { try { w._pop && w._pop.close(); } catch (e) {} }); });
// v2.8 etykieta instrumentu w nagłówku każdego okna (aktualizowana przy każdym renderze, także w oknach wyniesionych)
document.querySelectorAll('.vawh').forEach(h => { const t = h.querySelector('b'); if (!t || h.querySelector('.instb')) return; const s = document.createElement('span'); s.className = 'instb'; t.insertAdjacentElement('afterend', s); });
function instBadges() { const opt = $('inst') && $('inst').selectedOptions[0], nm = opt ? opt.textContent : INST, day = S.day ? S.day.slice(8) + '.' + S.day.slice(5, 7) : '';
  for (const d of [document, ...POPD]) d.querySelectorAll('.instb').forEach(s => { const fx = s.closest('[data-inst]'); if (fx) { s.textContent = fx.dataset.inst; s.title = 'Instrument, którego dotyczy to okno'; return; } s.textContent = nm + (day ? ' · ' + day : ''); s.title = 'Instrument i sesja, których dotyczy to okno'; });
  for (const w of POP.list) { try { const t = (w.querySelector('.vawh b') || {}).textContent || 'okno'; w.ownerDocument.title = INST + ' · ' + t; } catch (e) {} } }
// v2.9 pełny ekran dla każdego okna (⛶ / Esc) – wykresy SVG skalują się do szerokości, więc widać więcej szczegółów
document.querySelectorAll('.vawh').forEach(h => { const w = h.parentElement, x = h.querySelector('button:last-of-type'); if (!w || !w.id || w.id === 'opWin') return; const b = document.createElement('button'); b.className = 'cpw'; b.type = 'button'; b.textContent = '⛶'; b.title = 'Na całą stronę (Esc – powrót)';
  b.onclick = e => { e.stopPropagation(); const on = !w.classList.contains('wfull'); w.classList.toggle('wfull', on); b.textContent = on ? '🗗' : '⛶'; b.title = on ? 'Zmniejsz do okna (Esc)' : 'Na całą stronę (Esc – powrót)'; try { render(true); } catch (er) {} }; if (x) h.insertBefore(b, x); else h.appendChild(b); });
addEventListener('keydown', e => { if (e.key !== 'Escape') return; document.querySelectorAll('.vawin.wfull').forEach(w => { w.classList.remove('wfull'); const b = [...w.querySelectorAll('.vawh .cpw')].find(z => z.textContent === '🗗'); if (b) { b.textContent = '⛶'; b.title = 'Na całą stronę (Esc – powrót)'; } }); });
document.querySelectorAll('.vawh').forEach(h => { const w = h.parentElement, x = h.querySelector('button:last-of-type'); if (!w || !w.id) return; const b = document.createElement('button'); b.className = 'cpw'; b.type = 'button'; b.textContent = '⧉'; b.title = 'Otwórz w osobnym oknie (można przesunąć na inny monitor)';
  b.onclick = e => { e.stopPropagation(); POP.open(w); }; if (x) h.insertBefore(b, h.id === 'opWinH' && $('opWinF') ? $('opWinF') : x); else h.appendChild(b); });
document.querySelectorAll('.vawh').forEach(h => { const w = h.parentElement, x = h.querySelector('button:last-of-type'), b = document.createElement('button'); b.className = 'cpw'; b.type = 'button'; b.textContent = '📋'; b.title = 'Kopiuj okno jako obraz';
  b.onclick = e => { e.stopPropagation(); const nm = (h.querySelector('b') || {}).textContent || 'okno', fr = w.querySelector('iframe');
    if (fr && fr.contentDocument && fr.contentDocument.body) CP.snap(fr.contentDocument.body, nm); else CP.snap(w, nm); };
  if (x) h.insertBefore(b, h.id === 'opWinH' ? $('opWinF') : x); else h.appendChild(b); });
dragWin.z = 30; dragWin('rgWin', 'rgWinH', 'rgWinX', 'rgwPos'); dragWin('emgWin', 'emgWinH', 'emgWinX', 'emgPos'); dragWin('gxmWin', 'gxmWinH', 'gxmWinX', 'gxmPos'); dragWin('szwWin', 'szwWinH', 'szwWinX', 'szwPos'); dragWin('bgwWin', 'bgwWinH', 'bgwWinX', 'bgwPos'); dragWin('fgwWin', 'fgwWinH', 'fgwWinX', 'fgwPos'); dragWin('o3wWin', 'o3wWinH', 'o3wWinX', 'o3wPos'); dragWin('umWin', 'umWinH', 'umWinX', 'umwPos'); dragWin('ctWin', 'ctWinH', 'ctWinX', 'ctwPos'); dragWin('rrWin', 'rrWinH', 'rrWinX', 'rrwPos'); dragWin('ichWin', 'ichWinH', 'ichWinX', 'ichPos'); dragWin('rsiWin', 'rsiWinH', 'rsiWinX', 'rsiPos'); dragWin('maWin', 'maWinH', 'maWinX', 'maPos'); dragWin('cvdWin', 'cvdWinH', 'cvdWinX', 'cvdPos'); dragWin('fxWin', 'fxWinH', 'fxWinX', 'fxPos'); dragWin('atWin', 'atWinH', 'atWinX', 'atPos'); dragWin('gdmWin', 'gdmWinH', 'gdmWinX', 'gdmPos'); dragWin('pcrWin', 'pcrWinH', 'pcrWinX', 'pcrPos'); dragWin('vxoWin', 'vxoWinH', 'vxoWinX', 'vxoPos'); dragWin('gdiWin', 'gdiWinH', 'gdiWinX', 'gdiPos'); dragWin('pciWin', 'pciWinH', 'pciWinX', 'pciPos'); dragWin('gxiWin', 'gxiWinH', 'gxiWinX', 'gxiPos'); dragWin('stWin', 'stWinH', 'stWinX', 'stwPos'); dragWin('vaWin', 'vaWinH', 'vaWinX', 'vawPos'); dragWin('dlWin', 'dlWinH', 'dlWinX', 'dlwPos'); dragWin('psWin', 'psWinH', 'psWinX', 'pswPos'); dragWin('cdWin', 'cdWinH', 'cdWinX', 'cdwPos'); dragWin('inWin', 'inWinH', 'inWinX', 'inwPos'); dragWin('evWin', 'evWinH', 'evWinX', 'evwPos'); dragWin('mkWin', 'mkWinH', 'mkWinX', 'mkwPos'); dragWin('opWin', 'opWinH', 'opWinX', 'opwPos'); dragWin('omWin', 'omWinH', 'omWinX', 'omwPos'); dragWin('zgWin', 'zgWinH', 'zgWinX', 'zgwPos'); dragWin('mtWin', 'mtWinH', 'mtWinX', 'mtwPos'); dragWin('djWin', 'djWinH', 'djWinX', 'djwPos'); dragWin('lnWin', 'lnWinH', 'lnWinX', 'lnwPos'); if ($('vmWin')) dragWin('vmWin', 'vmWinH', 'vmWinX', 'vmwPos'); dragWin('krWin', 'krWinH', 'krWinX', 'krwPos'); dragWin('plWin', 'plWinH', 'plWinX', 'plwPos'); dragWin('ldWin', 'ldWinH', 'ldWinX', 'ldwPos'); dragWin('scWin', 'scWinH', 'scWinX', 'scwPos'); dragWin('hmWin', 'hmWinH', 'hmWinX', 'hmwPos'); dragWin('flWin', 'flWinH', 'flWinX', 'flwPos'); dragWin('ofWin', 'ofWinH', 'ofWinX', 'ofwPos'); if ($('alWin')) dragWin('alWin', 'alWinH', 'alWinX', 'alwPos');
dragWin('hvWin', 'hvWinH', 'hvWinX', 'hvwPos'); dragWin('p2Win', 'p2WinH', 'p2WinX', 'p2wPos'); dragWin('ctaWin', 'ctaWinH', 'ctaWinX', 'ctaPos');
$('pfTreeV').onchange = e => { S.treeV = e.target.checked; save(); render(true); };
// odtwarzanie (replay)
let RPN_MAX = 0, RP_T = null;
const rpSet = n => { S.rpN = Math.max(1, Math.min(n, RPN_MAX || n)); save(); render(true); const w = $('wrap'); w.scrollLeft = Math.max(0, S.rpN * LAST.CW - w.clientWidth + 400); };
$('rpOn').onclick = () => { S.rp = !S.rp; if (S.rp) S.rpN = 6; clearInterval(RP_T); RP_T = null; save(); render(); };
$('rpFirst').onclick = () => rpSet(1); $('rpPrev').onclick = () => rpSet(S.rpN - 1); $('rpNext').onclick = () => rpSet(S.rpN + 1); $('rpLast').onclick = () => rpSet(RPN_MAX);
$('rpPlay').onclick = () => { if (RP_T) { clearInterval(RP_T); RP_T = null; $('rpPlay').textContent = '▶ odtwarzaj'; return; }
  $('rpPlay').textContent = '⏸ pauza'; RP_T = setInterval(() => { if (S.rpN >= RPN_MAX) { clearInterval(RP_T); RP_T = null; $('rpPlay').textContent = '▶ odtwarzaj'; return; } rpSet(S.rpN + 1); }, Number($('rpSpeed').value)); };
addEventListener('keydown', e => { if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if (S.rp && e.key === 'ArrowRight') { rpSet(S.rpN + 1); e.preventDefault(); } if (S.rp && e.key === 'ArrowLeft') { rpSet(S.rpN - 1); e.preventDefault(); }
  if (e.key === 'Escape' && S.sel) { S.sel = null; save(); render(true); } });
let LAST = {cols: [], CW: 1}, LASTP = [], XHN = 0;   // LASTP: profile po prawej (offset, dane poziomów) – dla celownika na profilach
// krzyż kursora, pomiar i zaznaczenie (Shift + przeciągnij)
let DRAG = null;
const xy = e => { const r = $('fp').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const pAt = yy => LAST.hi - (yy - LAST.HEAD) / LAST.RH * LAST.bin;
function cross(e) {
  const [x, yy] = xy(e), L = LAST, i = Math.max(0, Math.min(Math.floor(x / L.CW), L.cols.length - 1)), c = L.cols[i], p = pAt(yy), ink = css('--ink'), pan = css('--panel'), va = css('--vwap');
  if (!c || yy < L.HEAD || yy > L.HEAD + L.H) { clearCross(); return; }
  let g = `<rect x="${i * L.CW}" y="${L.HEAD}" width="${L.CW}" height="${L.H}" fill="${ink}" opacity=".05"/><line x1="0" x2="${L.W}" y1="${yy}" y2="${yy}" stroke="${ink}" stroke-width=".8" stroke-dasharray="3 3"/><line x1="${x}" x2="${x}" y1="${L.HEAD}" y2="${L.HEAD + L.H}" stroke="${ink}" stroke-width=".6" stroke-dasharray="3 3"/>`;
  if (DRAG) { const x0 = Math.min(DRAG.x, x), y0 = Math.min(DRAG.y, yy), i0 = Math.min(DRAG.i, i), i1 = Math.max(DRAG.i, i), dp = p - DRAG.p, cs = L.cols.slice(i0, i1 + 1);
    const sd = cs.reduce((a, q) => a + q.d, 0), sv = cs.reduce((a, q) => a + q.v, 0);
    g += `<rect x="${i0 * L.CW}" y="${y0}" width="${(i1 - i0 + 1) * L.CW}" height="${Math.abs(yy - DRAG.y)}" fill="${va}" opacity=".10" stroke="${va}" stroke-width="1.2"/>`;
    g += `<g><rect x="${x + 10}" y="${yy + 8}" width="200" height="46" rx="4" fill="${pan}" stroke="${va}"/><text x="${x + 18}" y="${yy + 24}" font-size="10.5" font-weight="700" fill="${dp >= 0 ? css('--buy') : css('--sell')}">${dp >= 0 ? '+' : ''}${PXF(dp)} pkt · ${i1 - i0 + 1} świec</text><text x="${x + 18}" y="${yy + 40}" font-size="10" fill="${ink}">Δ ${sd > 0 ? '+' : ''}${sd} · wol ${sv} · puść, by dodać profil</text></g>`; }
  $('xh').innerHTML = g;
  $('xha').innerHTML = `<rect x="2" y="${yy - 8}" width="60" height="16" rx="3" fill="${va}"/><text x="32" y="${yy + 3.5}" text-anchor="middle" font-size="10" font-weight="700" fill="${pan}">${XHP(p)}</text>`;
  $('xhf').innerHTML = `<rect x="${i * L.CW + 2}" y="1" width="${Math.max(L.CW - 4, String(xhTimeLab(c)).length * 6.4 + 10)}" height="18" rx="3" fill="${va}" opacity=".9"/><text x="${i * L.CW + L.CW / 2}" y="14" text-anchor="middle" font-size="10.5" font-weight="700" fill="${pan}">${xhTimeLab(c)}</text>`;
  xhTimeSync(x, i);
}
function clearCross() { for (const id of ['xh', 'xha', 'xhf', 'xhp', 'xhd', 'xhda', 'xhv', 'xhva']) { const g = document.getElementById(id); if (g) g.innerHTML = ''; } }
$('fp').addEventListener('pointermove', cross);
$('fp').addEventListener('mousemove', cross);
// v1.3 celownik na profilach po prawej (sesja kasowa, cała doba, D-1, ostatnie N min…): poziom ceny pod kursorem, linia także na wykresie i oś,
// a w profilu pod kursorem – wolumen, delta, bid × ask poziomu i położenie względem VA / POC tego profilu
function crossP(e) {
  const r = $('prof').getBoundingClientRect(), x = e.clientX - r.left, yy = e.clientY - r.top, L = LAST, ink = css('--ink'), pan = css('--panel'), va = css('--vwap');
  if (!L.cols.length || yy < L.HEAD || yy > L.HEAD + L.H) { clearCross(); return; }
  const p = pAt(yy), tw = Number($('prof').getAttribute('width') || 0), seg = LASTP.find(q => x >= q.off && x < q.off + 300);
  $('xh').innerHTML = `<line x1="0" x2="${L.W}" y1="${yy}" y2="${yy}" stroke="${ink}" stroke-width=".8" stroke-dasharray="3 3"/>`;
  $('xha').innerHTML = `<rect x="2" y="${yy - 8}" width="60" height="16" rx="3" fill="${va}"/><text x="32" y="${yy + 3.5}" text-anchor="middle" font-size="10" font-weight="700" fill="${pan}">${XHP(p)}</text>`;
  xhClearRows();
  let g = `<line x1="0" x2="${tw}" y1="${yy}" y2="${yy}" stroke="${ink}" stroke-width=".8" stroke-dasharray="3 3"/>`;
  if (seg) { const b = L.bin, k = Q(Math.floor(p / b + 1e-9) * b), z = seg.prof.get(k) || {v: 0, d: 0, bid: 0, ask: 0}, f1 = v => (+v).toFixed(DEC).replace('.', ',');
    const pos = k >= seg.vah ? 'nad VA' : k < seg.val ? 'pod VA' : k === seg.poc ? 'POC' : 'w VA', dP = p - (seg.poc + b / 2);
    const l1 = `${f1(p)} · poziom ${f1(k)}${b > TK ? '–' + f1(k + b) : ''}`, l2 = `wol ${fmt(z.v)} (${seg.pmax ? Math.round(z.v / seg.pmax * 100) : 0}% POC) · Δ ${fmt(z.d, 1)}`, l3 = `bid × ask ${fmt(z.bid)} × ${fmt(z.ask)}`, l4 = `${pos} · od POC ${dP >= 0 ? '+' : ''}${PXF(dP).replace('.', ',')} pkt`;
    const bw = 210, bx = Math.min(seg.off + 6, tw - bw - 4), by = yy + 72 > L.HEAD + L.H ? yy - 70 : yy + 8;
    g += `<rect x="${seg.off}" y="${yy - L.RH / 2}" width="300" height="${L.RH}" fill="${va}" opacity=".10"/>`
      + `<rect x="${bx}" y="${by}" width="${bw}" height="62" rx="4" fill="${pan}" stroke="${va}"/>`
      + `<text x="${bx + 8}" y="${by + 14}" font-size="10" fill="${css('--mut')}">${seg.title}</text>`
      + `<text x="${bx + 8}" y="${by + 28}" font-size="11" font-weight="700" fill="${ink}">${l1}</text>`
      + `<text x="${bx + 8}" y="${by + 42}" font-size="10" fill="${z.d > 0 ? css('--buy') : z.d < 0 ? css('--sell') : ink}">${l2}</text>`
      + `<text x="${bx + 8}" y="${by + 56}" font-size="10" fill="${ink}">${l3} · ${l4}</text>`; }
  $('xhp').innerHTML = g;
}
$('prof').addEventListener('pointermove', crossP);
$('prof').addEventListener('mousemove', crossP);
$('prof').addEventListener('pointerleave', clearCross);
$('prof').addEventListener('mouseleave', clearCross);
$('fp').addEventListener('pointermove', () => { const g = document.getElementById('xhp'); if (g) g.innerHTML = ''; });
$('fp').addEventListener('mousemove', () => { const g = document.getElementById('xhp'); if (g) g.innerHTML = ''; });
$('fp').addEventListener('pointerleave', () => { if (!DRAG) clearCross(); });
$('fp').addEventListener('mouseleave', () => { if (!DRAG) clearCross(); });
xhBindMainRows();
$('fp').addEventListener('mousedown', e => { if (!e.shiftKey || S.tf === 'M1') return; const [x, yy] = xy(e); DRAG = {x, y: yy, i: Math.floor(x / LAST.CW), p: pAt(yy)}; e.preventDefault(); });
addEventListener('mouseup', e => { if (!DRAG) return; const [x] = xy(e), L = LAST, i = Math.max(0, Math.min(Math.floor(x / L.CW), L.cols.length - 1)), i0 = Math.min(DRAG.i, i), i1 = Math.max(DRAG.i, i); DRAG = null;
  const c0 = L.cols[i0], c1 = L.cols[i1]; if (!c0 || !c1) return; S.sel = {day: S.day, a: c0.parts ? c0.parts[0].idx : (c0.idx ?? c0.last), b: c1.last}; save(); render(true); });
document.addEventListener('click', e => { if (e.target && e.target.id === 'selClr') { S.sel = null; save(); render(true); } });
$('fp').addEventListener('click', e => { if (S.vw === 'anchor' || e.shiftKey || S.tf === 'M1') return; const r = $('fp').getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / LAST.CW), c = LAST.cols[i]; if (!c) return;
  S.cd = (S.cd && S.cd.day === S.day && S.cd.tf === S.tf && S.cd.t === c.t) ? null : {day: S.day, tf: S.tf, t: c.t}; save(); render(true); });
$('cdWinX').onclick = () => { S.cd = null; save(); render(true); };
$('fp').addEventListener('click', e => { if (S.vw !== 'anchor' || e.shiftKey) return; const r = $('fp').getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / LAST.CW), c = LAST.cols[i]; if (!c) return;
  S.vwA = {day: S.day, idx: c.parts ? c.parts[0].idx : (c.idx ?? c.last)}; save(); render(true); });
const PFK = ['c5', 'd1', 'd1r', 'pre', 'rth', 'day', 'p60', 'p90', 'p120', 'p180', 'p240', 'l60', 'l90', 'l120', 'l180', 'l240'];   // l* = kroczące VA z ostatnich N min (linie na wykresie)
const days = Object.keys(DATA).sort();
if (!S.day || !DATA[S.day]) S.day = days[days.length - 1];
function fillDays() { const ds = Object.keys(DATA).sort(); if (!DATA[S.day]) S.day = ds[ds.length - 1]; $('day').innerHTML = ds.map(d => `<option value="${d}">${d.slice(8)}.${d.slice(5, 7)}.${d.slice(0, 4)}</option>`).join(''); $('day').value = S.day; }
function binLabels() { $('bin').querySelectorAll('button').forEach(b => { if (b.dataset.v !== 'auto') { const v = Number(b.dataset.v) * TK; b.textContent = (+v.toFixed(DEC + 1)) + (b.dataset.v === '1' ? ' pkt' : ''); } }); }
async function setInst(name) {
  INST = name; [TK, DEC] = INSTS[name] || [1, 1]; $('inst').value = name;
  if (!CACHE[name]) { $('sum').textContent = `Wczytywanie ${name}…`; try { const r = await fetch(`data/${name}.json`); CACHE[name] = await r.json(); } catch (e) { $('sum').textContent = `Nie udało się wczytać danych ${name}.`; return; } }
  DATA = CACHE[name]; fillDays(); binLabels(); save(); render();
}
$('inst').onchange = e => { S.inst = e.target.value; S.sel = null; S.vwA = null; setInst(S.inst); };
$('day').innerHTML = days.map(d => `<option value="${d}">${d.slice(8)}.${d.slice(5, 7)}.${d.slice(0, 4)}</option>`).join('');
// gotowe zestawy ustawień; każda ręczna zmiana przełącznika = „Własne”
const PRESETS = {
  clean: {label: 'świece, imbalanse, VA, profil doby', set: {z: true, cz: false, ua: false, ea: false, trap: false, zf: false, ew: false, div: false, nodes: false, tv: false, va: true, vw: 'off', ref: false, naked: false, opt: false, atr: false, dp: false, st: false, tree: false, sumOn: false, legOn: false, cell: {ba: true, v: true, d: true}, pf: {day: true}}},
  intra: {label: '+ VWAP, poziomy, opcje, ATR, HVN/LVN, DVMZ, aukcje, panel delty', set: {z: true, cz: true, ua: true, ea: false, trap: true, zf: false, ew: true, div: false, nodes: true, tv: false, va: true, vw: 'rth', ref: true, naked: true, opt: true, atr: true, dp: true, st: false, tree: false, sumOn: true, legOn: true, cell: {ba: true, v: true, d: true}, pf: {day: true, rth: true}}},
  full: {label: 'wszystko: także dywergencje, W/A, TPO, statystyki świec, profile D-1 i 5 sesji, VA kroczące 60', set: {z: true, cz: true, ua: true, ea: true, trap: true, zf: true, ew: true, div: true, nodes: true, tv: true, va: true, vw: 'rth', ref: true, naked: true, opt: true, atr: true, dp: true, st: true, tree: false, sumOn: true, legOn: true, cell: {ba: true, v: true, d: true}, pf: {day: true, rth: true, pre: true, d1: true, c5: true, l60: true}}}};
// v2.5 zestawy sytuacyjne (włączają też okna; reszta okien wyłączona)
const WINK = ['vaw', 'dlw', 'lnw', 'vmw', 'alw', 'plw', 'krw', 'ldw', 'scw', 'hmw', 'ofw', 'flw', 'psw', 'inw', 'mtw', 'opw', 'omw', 'rgw', 'stw', 'emg', 'gxm', 'gdm', 'pcr', 'gxi', 'pci', 'gdi', 'vxo', 'szw', 'bgw', 'fgw', 'o3w'];
const winSet = on => Object.fromEntries(WINK.map(k => [k, on.includes(k)]));
PRESETS.eu = {label: 'Europa rano: cała doba, VA, PDH/PDL i noc, naked, ATR5 i plan, HVN/LVN, pasek trendu, siatka R, powrót nad VAL dnia', set: Object.assign({}, PRESETS.clean.set, {rng: 'all', ref: true, naked: true, atr: true, plan: true, nodes: true, vw: 'day', trb: true, vlr: true, sumOn: true, legOn: true, pf: {day: true, d1: true}}, winSet(['rgw']))};
PRESETS.us = {label: 'Otwarcie USA: sesja kasowa, IB, VWAP sesji, opcje, panel delty, przepływ 0DTE, pasek trendu, siatka R', set: Object.assign({}, PRESETS.intra.set, {rng: 'rth', trb: true, vlr: false, pf: {day: true, rth: true}}, winSet(['ofw', 'rgw']))};
PRESETS.post = {label: 'Po sesji: cała doba, profil przed sesją i sesji kasowej, przepływ 0DTE, statusy setupów', set: Object.assign({}, PRESETS.clean.set, {rng: 'all', ref: true, naked: true, atr: true, nodes: true, vw: 'rth', trb: false, vlr: true, sumOn: true, legOn: true, pf: {day: true, rth: true, pre: true}}, winSet(['ofw', 'stw']))};
let APPLYING = false;
if (FIRST_VISIT) { const st = JSON.parse(JSON.stringify(PRESETS.clean.set)); const pf = {}; for (const k of PFK) pf[k] = !!st.pf[k]; delete st.pf; Object.assign(S, st, {pf, preset: 'clean'}); }   // v2.2: start od czystego footprintu
function markPreset() { const p = S.preset || 'custom', up = String(p).startsWith('u:'); document.querySelectorAll('#preset button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === p))); const el = document.getElementById('presetInfo'); if (el) el.textContent = PRESETS[p] ? PRESETS[p].label : up ? 'mój zestaw: ' + p.slice(2) : 'ustawienia zmienione ręcznie'; if (typeof upRender === 'function' && !up) { const sl = document.getElementById('upSel'); if (sl) sl.value = ''; } }
function applyPreset(p) { const P = PRESETS[p]; if (!P) return; APPLYING = true; const st = JSON.parse(JSON.stringify(P.set)); const pf = {}; for (const k of PFK) pf[k] = !!(st.pf && st.pf[k]); delete st.pf; Object.assign(S, st, {pf, preset: p}); save(); render(true); markPreset(); if (typeof enforceTested === 'function') enforceTested(); APPLYING = false; }
document.querySelectorAll('#preset button[data-p]').forEach(b => b.onclick = () => { if (b.dataset.p !== 'custom') applyPreset(b.dataset.p); });
document.getElementById('ctrlBox').addEventListener('change', e => { if (!APPLYING && e.target.type === 'checkbox') { S.preset = 'custom'; markPreset(); } }, true);
document.getElementById('ctrlBox').addEventListener('click', e => { if (!APPLYING && e.target.closest('#vwm button')) { S.preset = 'custom'; markPreset(); } }, true);
function save() { try { localStorage.setItem('fp-us500', JSON.stringify(S)); } catch (e) {} }
// v2.2 panel ustawień: (1) własne zestawy z nazwą, (2) eksport / import ustawień (plik JSON albo tekst), (3) reset do domyślnych, (4) „ukryj warstwy bez przewagi” + znaczniki statusu przy warstwach,
// (5) zakładki i wyszukiwarka opcji, (6) pierwsze uruchomienie: czysty footprint i podpowiedź. Zestawy własne i ustawienia – w przeglądarce (localStorage); eksport zabezpiecza je przy zmianie urządzenia.
const UPK = 'fp-us500-user-presets', VOLATILE = ['day', 'sel', 'rp', 'rpN', 'rpT', 'cd', 'vwA', 'preset', 'inst', 'krP', 'ctab', 'hintOff'];
const upLoad = () => { try { return JSON.parse(localStorage.getItem(UPK) || '{}'); } catch (e) { return {}; } };
const upStore = o => { try { localStorage.setItem(UPK, JSON.stringify(o)); } catch (e) {} };
const snapS = () => { const o = JSON.parse(JSON.stringify(S)); for (const k of VOLATILE) delete o[k]; return o; };
// statusy warstw (z testów; to samo co legenda i pakiet dla agenta)
const LAYER_ST = {showZ: ['sto', 'obserwacja'], showVP: ['sto', 'obserwacja (W1 z klatką)'], showREF: ['stp', 'przewaga (PDH/PDL)'], showTV: ['sto', 'obserwacja'],
  showEA: ['stb', 'bez przewagi'], showUT: ['stb', 'bez przewagi'], showZF: ['stb', 'bez przewagi'], showOB: ['stb', 'bez przewagi (M5)'], showFVG: ['stb', 'bez przewagi'],
  showD: ['stb', 'bez przewagi'], showNK: ['stb', 'bez przewagi'], showOPT: ['stz', 'zbieranie danych'], showPLAN: ['stz', 'zbieranie danych'],
  showCZ: ['stk', 'opis'], showUA: ['stk', 'opis'], showTRB: ['sto', 'obserwacja'], showVLR: ['sto', 'obserwacja'], showRGW: ['stk', 'narzędzie'], showTLN: ['stb', 'bez przewagi (jako opór/wsparcie)'], showN: ['stk', 'opis'], showHR: ['stk', 'opis'], showVA: ['stk', 'opis'], showATR: ['stk', 'opis']};
const NOEDGE = Object.keys(LAYER_ST).filter(k => LAYER_ST[k][0] === 'stb');
for (const [id, [c, t]] of Object.entries(LAYER_ST)) { const el = $(id), lb = el && el.closest('label'); if (lb && !lb.querySelector('.st')) lb.insertAdjacentHTML('beforeend', ` <span class="st ${c} stmini" title="Status z testów">${t}</span>`); }
function enforceTested() { const on = !!S.onlyTested; if ($('onlyTested')) $('onlyTested').checked = on;
  for (const id of NOEDGE) { const el = $(id); if (!el) continue; const lb = el.closest('label'); if (lb) lb.style.display = on ? 'none' : '';
    if (on && el.checked) { el.checked = false; el.dispatchEvent(new Event('change', {bubbles: true})); } } }
function upRender() { const P = upLoad(), sel = $('upSel'); if (!sel) return; const cur = String(S.preset || '').startsWith('u:') ? S.preset.slice(2) : '';
  sel.innerHTML = '<option value="">— moje zestawy —</option>' + Object.keys(P).sort().map(n => `<option value="${n.replace(/"/g, '&quot;')}"${n === cur ? ' selected' : ''}>${n.replace(/</g, '&lt;')}</option>`).join(''); $('upDel').disabled = !cur; }
function upApply(n) { const P = upLoad(); if (!P[n]) return; APPLYING = true; const keep = {}; for (const k of VOLATILE) keep[k] = S[k];
  Object.assign(S, JSON.parse(JSON.stringify(P[n])), keep, {preset: 'u:' + n}); save(); render(true); markPreset(); enforceTested(); APPLYING = false; upRender(); }
$('upSel').onchange = e => { if (e.target.value) upApply(e.target.value); };
$('upSave').onclick = () => { const n = ($('upName').value || '').trim().slice(0, 40); if (!n) { $('upName').focus(); $('upName').placeholder = 'wpisz nazwę zestawu'; return; }
  const P = upLoad(); P[n] = snapS(); upStore(P); S.preset = 'u:' + n; save(); markPreset(); upRender(); $('upName').value = ''; cfgMsg(`Zapisano zestaw „${n}”.`); };
$('upDel').onclick = () => { const n = String(S.preset || '').startsWith('u:') ? S.preset.slice(2) : ''; if (!n) return; const P = upLoad(); delete P[n]; upStore(P); S.preset = 'custom'; save(); markPreset(); upRender(); cfgMsg(`Usunięto zestaw „${n}”.`); };
const cfgMsg = t => { const el = $('cfgMsg'); if (!el) return; el.textContent = t; clearTimeout(cfgMsg.t); cfgMsg.t = setTimeout(() => { el.textContent = ''; }, 4000); };
// eksport / import – okno z tekstem (działa też tam, gdzie pobieranie plików jest zablokowane)
function cfgModal(mode) { const box = $('cfgWin'); box.hidden = false; const ta = $('cfgTxt');
  if (mode === 'exp') { ta.value = JSON.stringify({app: 'DA Flow', ver: '2.2', zapisano: new Date().toISOString(), ustawienia: snapS(), zestawy: upLoad()}, null, 1); ta.readOnly = true; $('cfgWinT').textContent = 'Eksport ustawień i zestawów';
    $('cfgGo').textContent = 'Pobierz plik'; $('cfgFile').hidden = true; $('cfgCopy').hidden = false; ta.select(); }
  else { ta.value = ''; ta.readOnly = false; $('cfgWinT').textContent = 'Import ustawień – wklej tekst albo wybierz plik'; $('cfgGo').textContent = 'Wczytaj'; $('cfgFile').hidden = false; $('cfgCopy').hidden = true; ta.focus(); }
  box.dataset.mode = mode; }
$('cfgExp').onclick = () => cfgModal('exp'); $('cfgImp').onclick = () => cfgModal('imp'); $('cfgWinX').onclick = () => { $('cfgWin').hidden = true; };
$('cfgCopy').onclick = () => { const ta = $('cfgTxt'); ta.select(); try { navigator.clipboard.writeText(ta.value).then(() => cfgMsg('Skopiowano do schowka.'), () => document.execCommand('copy')); } catch (e) { try { document.execCommand('copy'); } catch (e2) {} } };
$('cfgFile').onchange = e => { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { $('cfgTxt').value = r.result; }; r.readAsText(f); };
$('cfgGo').onclick = () => { const box = $('cfgWin');
  if (box.dataset.mode === 'exp') { const txt = $('cfgTxt').value, fn = 'DA_Flow_ustawienia.json';
    (async () => { const dl = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null;   // w artefakcie claude.ai – zapis przez capability downloads
      if (dl) { try { await dl.save({filename: fn, data: txt}); cfgMsg('Zapisano plik.'); } catch (e) { cfgMsg(e && e.code === 'declined' ? 'Zapis anulowany.' : 'Zapis niedostępny – skopiuj tekst.'); } return; }
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], {type: 'application/json'})); a.download = fn; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { cfgMsg('Pobieranie zablokowane – skopiuj tekst.'); } })(); return; }
  let j; try { j = JSON.parse($('cfgTxt').value); } catch (e) { cfgMsg('To nie jest poprawny plik ustawień DA Flow.'); return; }
  if (!j || (!j.ustawienia && !j.zestawy)) { cfgMsg('Brak ustawień w pliku.'); return; }
  if (j.zestawy && typeof j.zestawy === 'object') upStore(Object.assign(upLoad(), j.zestawy));
  if (j.ustawienia && typeof j.ustawienia === 'object') { APPLYING = true; const keep = {}; for (const k of VOLATILE) keep[k] = S[k]; Object.assign(S, j.ustawienia, keep, {preset: 'custom'}); save(); render(true); markPreset(); enforceTested(); APPLYING = false; }
  upRender(); box.hidden = true; cfgMsg(`Wczytano${j.ustawienia ? ' ustawienia' : ''}${j.zestawy ? ` i zestawy (${Object.keys(j.zestawy).length})` : ''}.`); };
$('cfgReset').onclick = () => { const b = $('cfgReset'); if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = 'na pewno? kliknij jeszcze raz'; setTimeout(() => { b.dataset.arm = ''; b.textContent = 'reset do domyślnych'; }, 3500); return; }
  try { localStorage.removeItem('fp-us500'); } catch (e) {} location.reload(); };
$('onlyTested').onchange = e => { S.onlyTested = e.target.checked; save(); enforceTested(); cfgMsg(S.onlyTested ? 'Warstwy ze statusem „bez przewagi” ukryte i wyłączone.' : 'Warstwy „bez przewagi” znów dostępne (włącz je ręcznie).'); };
// zakładki i wyszukiwarka
(function () { const box = $('ctrlBox'), rows = [...box.querySelectorAll(':scope > .crow')].filter(r => r.id !== 'cfgRow'), bar = $('ctabs');
  const tabs = rows.map(r => r.querySelector('.clab').textContent.trim());
  bar.innerHTML = ['Wszystko', ...tabs.slice(1)].map(t => `<button data-t="${t}">${t}</button>`).join('') + '<input id="cfgQ" type="search" placeholder="szukaj opcji…" aria-label="Szukaj opcji">';
  const show = () => { const q = ($('cfgQ').value || '').trim().toLowerCase(), t = S.ctab || 'Wszystko';
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(!q && b.dataset.t === t)));
    rows.forEach((r, i) => { const items = [...r.querySelectorAll(':scope > .chk, :scope > .grp, :scope > .seg, :scope > select, :scope > button, :scope > .cinfo')];
      if (!q) { items.forEach(el => el.style.display = el.dataset.hid ? 'none' : ''); r.style.display = (i === 0 || t === 'Wszystko' || tabs[i] === t) ? '' : 'none'; return; }
      let any = false; items.forEach(el => { const m = el.textContent.toLowerCase().includes(q) && !(el.querySelector('input') && el.querySelector('input').closest('label') && el.querySelector('input').closest('label').style.display === 'none' && !el.matches('.grp'));
        el.style.display = m ? '' : 'none'; if (m) any = true; }); r.style.display = any || i === 0 ? '' : 'none'; if (i === 0) items.forEach(el => el.style.display = ''); }); };
  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.ctab = b.dataset.t; $('cfgQ').value = ''; save(); show(); });
  $('cfgQ').addEventListener('input', show); show(); })();
// pierwsze uruchomienie: podpowiedź
if (FIRST_VISIT && !S.hintOff) $('hint').hidden = false;
$('hintX').onclick = () => { S.hintOff = true; save(); $('hint').hidden = true; };
upRender(); enforceTested();
function seg(id, key, conv) {
  const el = $(id);
  el.querySelectorAll('button').forEach(b => b.onclick = () => { S[key] = conv ? conv(b.dataset.v) : b.dataset.v; save(); render(); });
}
if (!['num', 'prof', 'cand'].includes(S.fpm)) S.fpm = 'num';
seg('fpm', 'fpm'); seg('tf', 'tf'); seg('rng', 'rng'); seg('bin', 'bin', v => v === 'auto' ? 'auto' : Number(v));
let BIN = 1;
// v2.5 WSPÓLNA WARSTWA DANYCH (DS): każda liczba używana w kilku oknach liczona w jednym miejscu – okna tylko ją pokazują.
//  rth(dzień)   – sesja kasowa: H, L, C (C = ostatnia minuta M1 sesji kasowej, gdy jest; inaczej ostatnia świeca M5)
//  pdc(dzień)   – zamknięcie sesji kasowej dnia poprzedniego w danych
//  atr5(dzień)  – średni true range 5 poprzednich sesji kasowych (≥ 3 sesje)
//  em(dzień)    – EM 1 DTE na sesję: 1) łańcuch Option Edge z paczki DA (DATA[dzień].em, środek = SPX z parytetu + baza), 2) historia OE (flow0dte.em1, środek = PDC); src mówi skąd
//  ohlc(dzień, idx) – doba od 23:00 i sesja kasowa do świecy idx (włącznie)
//  trend(tf, idx)   – struktura LR/HR (ostatnia formacja) na świecach tf min z doby poprzedniej + bieżącej do idx
//  oflow()      – dane przepływu Option Edge (0 DTE, 1 DTE z D-1, EM 1 DTE) – jeden odczyt na stronę
//  cut          – indeks ostatniej świecy M5 w widoku (ustawiany na początku render(); uwzględnia odtwarzanie)
const DS = {cut: 1e9, _m: {},
  _k(n, f) { return this._m[n] !== undefined ? this._m[n] : (this._m[n] = f()); },
  clear() { this._m = {}; },
  days() { return this._k('days', () => Object.keys(DATA).sort()); },
  rth(dk) { return this._k('rth|' + dk, () => { const P = DATA[dk]; if (!P) return null; const b = P.boxes.filter(x => x && x[9]); if (!b.length) return null; const m1 = (P.m1 || []).filter(r => r[9]);
    return {H: Math.max(...b.map(x => x[2])), L: Math.min(...b.map(x => x[3])), C: m1.length ? m1[m1.length - 1][4] : b[b.length - 1][4]}; }); },
  prev(dk) { const d = this.days(), j = d.indexOf(dk); return j > 0 ? d[j - 1] : null; },
  pdc(dk) { const p = this.prev(dk), r = p && this.rth(p); return r ? r.C : null; },
  atr5(dk) { return this._k('atr|' + dk, () => { const d = this.days(), j = d.indexOf(dk); if (j < 0) return null; const trs = [];
    for (let q = Math.max(1, j - 5); q < j; q++) { const a = this.rth(d[q]), p = this.rth(d[q - 1]); if (a) trs.push(p ? Math.max(a.H - a.L, Math.abs(a.H - p.C), Math.abs(a.L - p.C)) : a.H - a.L); }
    return trs.length >= 3 ? {atr: trs.reduce((a, b) => a + b, 0) / trs.length, n: trs.length} : null; }); },
  vixopt(dk) { const V = this.oflow().vixopt || {}; if (V[dk]) return Object.assign({dk}, V[dk]); const ks = Object.keys(V).filter(k => k <= dk).sort(); return ks.length ? Object.assign({dk: ks[ks.length - 1]}, V[ks[ks.length - 1]]) : null; },   // v2.6 opcje VIX (Barchart), ostatni odczyt ≤ dnia
  intra(dk) { return (this.oflow().intra || {})[dk] || null; },   // v2.6 odczyty 0DTE w trakcie sesji (GEX, PCR, Γ·Δ)
  pcrh(dk) { return (this.oflow().pcrh || {})[dk] || null; },   // v2.6 PCR wolumenu i OI: 0DTE sesji D, 1 DTE z wieczora D-1 (Option Edge)
  gexh(dk) { return (this.oflow().gexh || {})[dk] || null; },   // v2.6 GEX / gamma×delta 1 DTE z D-1 21:00Z (Option Edge)
  oflow() { return this._k('oflow', () => { try { return JSON.parse(document.getElementById('flow0dte').textContent); } catch (e) { return {}; } }); },
  em(dk) { return this._k('em|' + dk, () => { const P = DATA[dk], E = P && P.em;
    if (E && /ttechou|Option Edge/i.test(E.src || '') && (E.rows || []).some(r => r.em)) { const yr = dk.slice(0, 4), rows = E.rows.filter(r => r.em).map(r => ({exp: `${yr}-${r.exp.slice(3, 5)}-${r.exp.slice(0, 2)}`, straddle: r.em, days: r.dte})).sort((a, b) => a.days - b.days);
      const e1 = rows.find(r => r.exp >= dk) || rows[0]; return {em: e1.straddle, ctr: E.ref, e1, rows, asof: E.asof, src: 'Option Edge · łańcuch z paczki DA (' + (E.asof || '') + ')', srcShort: 'OptionEdge'}; }
    const H = (this.oflow().em1 || {})[dk], pc = this.pdc(dk);
    if (H && pc != null) { const e1 = {exp: dk, straddle: H.em, days: 1}; return {em: H.em, ctr: pc, e1, rows: [e1], asof: H.od + ' 22:00', src: 'Option Edge · historia (zrzut 22:00 ' + H.od + ', środek = PDC)', srcShort: 'OptionEdge'}; }
    return null; }); },
  ohlc(dk, idx) { const P = DATA[dk]; if (!P) return null; const bx = P.boxes.slice(0, (idx ?? 1e9) + 1).filter(Boolean); if (!bx.length) return null;
    const mk = (nm, B) => B.length ? {nm, o: B[0][1], h: Math.max(...B.map(b => b[2])), l: Math.min(...B.map(b => b[3])), c: B[B.length - 1][4], t0: B[0][0], t1: B[B.length - 1][0]} : null;
    return {doba: mk('doba (od 23:00)', bx), rth: mk('sesja kasowa', bx.filter(b => b[9]))}; },
  trend(tf, dk, idx) { return this._k(`tr|${tf}|${dk}|${idx}`, () => { const p = this.prev(dk), B = [].concat(p ? DATA[p].boxes.filter(Boolean).map(b => ['p', b]) : [], DATA[dk].boxes.slice(0, (idx ?? 1e9) + 1).filter(Boolean).map(b => ['c', b]));
    let bars = B.map(([, b]) => [b[1], b[2], b[3], b[4], b[0]]);
    if (tf > 5) { const out = []; let key = null; for (const [dd, b] of B) { const k = dd + Math.floor(mmS(b[0]) / tf);   // etykieta boksu ≈ początek świecy (flex: początek; M1 DA: pierwsza minuta)
        if (k !== key) { out.push([b[1], b[2], b[3], b[4], b[0]]); key = k; } else { const q = out[out.length - 1]; q[1] = Math.max(q[1], b[2]); q[2] = Math.min(q[2], b[3]); q[3] = b[4]; q[4] = b[0]; } } bars = out; }
    let cur = 0, at = null, rc = 0, rl = 0, used = false;
    for (let i = 0; i < bars.length; i++) { const [o, , , c] = bars[i], cc = Math.sign(c - o); if (cc !== 0 && cc === rc) rl++; else { rc = cc; rl = cc !== 0 ? 1 : 0; used = false; }
      const q = i - rl; if (rl >= 2 && !used && q >= 0 && Math.sign(bars[q][3] - bars[q][0]) === -cc && (cc === 1 ? c > bars[q][0] : c < bars[q][0])) { cur = cc; at = i; used = true; } }
    return {dir: cur, ago: at == null ? null : bars.length - 1 - at, n: bars.length}; }); }
};
function atr5(day) { return DS.atr5(day); }     // zgodność wstecz
function extraLevels(rthOnly) {        // EM i ATR bieżącego dnia – żeby zmieściły się na wykresie i profilu
  const D = DATA[S.day], out = [];
  if (S.opt && D.opt) for (const v of [D.opt.emH, D.opt.emL, D.opt.cw, D.opt.pw, D.opt.flip, D.opt.gmin, D.opt.gmax, D.opt.mp]) if (v != null) out.push(v);
  if (S.atr) { const a = atr5(S.day), b = D.boxes.filter(x => x[9]); if (a && b.length) { const hh = Math.max(...b.map(x => x[2])), ll = Math.min(...b.map(x => x[3])); out.push(ll + a.atr, hh - a.atr); } }
  return out;
}
function autoBin() {                  // najmniejszy „okrągły” krok, przy którym cały zakres dnia (i D-1, gdy włączony) mieści się w oknie wykresu
  const D = DATA[S.day]; let lo = Math.min(...D.boxes.map(b => b[3]), ...extraLevels()), hi = Math.max(...D.boxes.map(b => b[2]), ...extraLevels());
  if (S.pf.d1 || S.pf.d1r) { const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day); if (j > 0) for (const b of DATA[ds[j - 1]].boxes) if (S.pf.d1 || b[9]) { lo = Math.min(lo, b[3]); hi = Math.max(hi, b[2]); } }
  const avail = Math.max(200, $('wrap').clientHeight - 50 - 8 - 62 - 34);
  for (const m of [1, 2, 3, 4, 5, 10, 15, 20, 25, 50, 100]) { const b = m * TK; if ((hi - lo) / b * 15 + 2 * 15 <= avail) return b; }
  return 100 * TK;
}
$('day').onchange = e => { S.day = e.target.value; save(); render(); };
$('showVA').onchange = e => { S.va = e.target.checked; save(); render(true); };
$('showZ').onchange = e => { S.z = e.target.checked; save(); render(true); };
$('zDim').onchange = e => { S.zDim = e.target.checked; save(); render(true); };
$('showN').onchange = e => { S.nodes = e.target.checked; save(); render(true); };
$('showD').onchange = e => { S.div = e.target.checked; save(); render(true); };
$('showCZ').onchange = e => { S.cz = e.target.checked; save(); render(true); };
$('showDP').onchange = e => { S.dp = e.target.checked; save(); render(true); };
$('showVX').onchange = e => { S.vx = e.target.checked; save(); render(true); };
$('vxInv').onchange = e => { S.vxInv = e.target.checked; save(); render(true); };
$('showUA').onchange = e => { S.ua = e.target.checked; save(); render(true); };
$('showTV').onchange = e => { S.tv = e.target.checked; save(); render(true); };
for (const k of PFK) $('pf_' + k).onchange = e => { S.pf[k] = e.target.checked; save(); render(true); };
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const fmt = (v, sgn) => (sgn && v > 0 ? '+' : '') + Math.round(v).toLocaleString('pl-PL').replace(/ /g, ' ');

function columns(day = S.day, tf = S.tf, rng = S.rng) {
  const D = DATA[day], B = D.boxes, bin = BIN;
  if (tf === 'M1') {
    if (!D.m1 || !D.m1.length) return [];
    let pv = null;
    const cs = D.m1.map(r => { const c = {t: r[0], O: r[1], H: r[2], L: r[3], C: r[4], acc: r[5], d: 0, v: 0, vmax: 0, pocK: null, vah: r[6], poc: r[7], val: r[8], rth: r[9], last: r[10] ?? 0, vs: pv, ve: r[11], vap: 0, ap: 0, x: null, lv: new Map(), steps: [[r[6], r[7], r[8]]], m1: true}; if (r[11] != null) pv = r[11]; return c; });
    return rng === 'rth' ? cs.filter(c => c.rth) : cs;
  }
  const lv = B.map(() => new Map());
  for (const [i, p, bid, ask] of D.cells) {
    const k = Q(Math.floor(p / bin + 1e-9) * bin), m = lv[i], c = m.get(k) || {bid: 0, ask: 0};
    c.bid += bid; c.ask += ask; m.set(k, c);
  }
  const box = B.map((b, i) => ({t: b[0], O: b[1], H: b[2], L: b[3], C: b[4], vah: b[5], poc: b[6], val: b[7], x: b[8], rth: b[9], ap: b[10], hpl: b[11], het: b[12], vs: b[13], ve: b[14], vap: b[15], lv: lv[i], steps: [[b[5], b[6], b[7]]], idx: i, last: i}));
  if (tf[0] === 'V') {                 // świece wolumenowe: kolejne boksy M5 sklejane, aż suma wolumenu ≥ N (zamknięcie na końcu boksu M5)
    const N = Number(tf.slice(1)), src = rng === 'rth' ? box.filter(b => b.rth) : box, out = []; let cur = null, cv = 0;
    for (const b of src) {
      let bv = 0; for (const z of b.lv.values()) bv += z.bid + z.ask;
      if (!cur) { cur = {t: b.t, t2: b.t, O: b.O, H: b.H, L: b.L, C: b.C, hpl: b.hpl, het: b.het, vs: b.vs, ve: b.ve, vap: 0, rth: b.rth, ap: 0, lv: new Map(), steps: [], parts: [], x: null, last: b.idx}; cv = 0; out.push(cur); }
      cur.H = Math.max(cur.H, b.H); cur.L = Math.min(cur.L, b.L); cur.C = b.C; cur.t2 = b.t; cur.rth |= b.rth; cur.ap |= b.ap; cur.vah = b.vah; cur.poc = b.poc; cur.val = b.val; cur.last = b.idx;
      if (cur.vs == null) cur.vs = b.vs; if (b.ve != null) { cur.ve = b.ve; cur.vap = b.vap; }
      cur.steps.push([b.vah, b.poc, b.val]); cur.parts.push(b);
      for (const [k, c] of b.lv) { const z = cur.lv.get(k) || {bid: 0, ask: 0}; z.bid += c.bid; z.ask += c.ask; cur.lv.set(k, z); }
      cv += bv; if (cv >= N) cur = null;
    }
    for (const c of out) { let v = 0, a = 0, ok = true; for (const b of c.parts) { let bv = 0; for (const z of b.lv.values()) bv += z.bid + z.ask; if (!b.x) { ok = false; break; } v += bv; a += bv / b.x; } c.x = ok && a > 0 ? v / a : null; }
    let acc = 0;
    for (const c of out) { c.d = 0; c.v = 0; c.vmax = 0; c.pocK = null; for (const [k, z] of c.lv) { z.d = z.ask - z.bid; z.v = z.ask + z.bid; c.d += z.d; c.v += z.v; if (z.v > c.vmax) { c.vmax = z.v; c.pocK = k; } } acc += c.d; c.acc = acc; }
    if (rng === 'rth') { let a0 = 0; for (const b of box) { if (b.rth) break; for (const z of b.lv.values()) a0 += z.ask - z.bid; } for (const c of out) c.acc += a0; }
    return out;
  }
  let cols;
  if (tf === 'M5') cols = box;
  else {
    const N = {M15: 15, M30: 30, H1: 60}[tf];
    const key = b => { const m = Math.floor(Number(b.t.slice(3)) / N) * N; return b.t.slice(0, 2) + ':' + String(N === 60 ? 0 : m).padStart(2, '0'); };
    cols = []; let cur = null;
    for (const b of box) {
      const kk = key(b);
      if (!cur || cur.t !== kk) { cur = {t: kk, O: b.O, H: b.H, L: b.L, C: b.C, hpl: b.hpl, het: b.het, vs: b.vs, ve: b.ve, vap: 0, rth: 0, ap: 0, lv: new Map(), steps: [], parts: [], x: N === 60 ? (D.h1x[b.het + ':00'] ?? null) : null}; cols.push(cur); }
      cur.H = Math.max(cur.H, b.H); cur.L = Math.min(cur.L, b.L); cur.C = b.C; if (cur.vs == null) cur.vs = b.vs; if (b.ve != null) { cur.ve = b.ve; cur.vap = b.vap; } cur.rth |= b.rth; cur.ap |= b.ap; cur.vah = b.vah; cur.poc = b.poc; cur.val = b.val;
      cur.steps.push([b.vah, b.poc, b.val]); cur.parts.push(b); cur.last = b.idx;
      for (const [k, c] of b.lv) { const z = cur.lv.get(k) || {bid: 0, ask: 0}; z.bid += c.bid; z.ask += c.ask; cur.lv.set(k, z); }
    }
    if (N < 60) for (const c of cols) {           // krotność średniej: suma wolumenu / suma średnich świec M5 tej grupy
      let v = 0, a = 0, ok = true;
      for (const b of c.parts) { let bv = 0; for (const z of b.lv.values()) bv += z.bid + z.ask; if (b.x == null || !b.x) { ok = false; break; } v += bv; a += bv / b.x; }
      c.x = ok && a > 0 ? v / a : null;
    }
  }
  let acc = 0;
  for (const c of cols) {
    c.d = 0; c.v = 0; c.vmax = 0; c.pocK = null;
    for (const [k, z] of c.lv) { z.d = z.ask - z.bid; z.v = z.ask + z.bid; c.d += z.d; c.v += z.v; if (z.v > c.vmax) { c.vmax = z.v; c.pocK = k; } }
    // v2.6: delta i wolumen świecy jak w DA – sumy minutowe DA (pola 16/17 boksu), a dla pełnej godziny H1 – summary H1 z DA; footprint (poziomy) bez zmian
    const pts = c.parts || [c], raw = pts.map(p => B[p.idx]);
    if (raw.length && raw.every(r => r && r[16] != null && r[17] != null)) { c.d = raw.reduce((a, r) => a + r[16], 0); c.v = raw.reduce((a, r) => a + r[17], 0); c.src = 'DA'; }
    if (tf === 'H1' && D.h1da && D.h1da[c.t] && (pts.length >= 12 || !D.niepelna || c !== cols[cols.length - 1])) { c.d = D.h1da[c.t][0]; c.v = D.h1da[c.t][1]; c.src = 'DA H1'; }
    acc += c.d; c.acc = acc;
  }
  return rng === 'rth' ? cols.filter(c => c.rth) : cols;
}

function candleShape(c, bin) {   // v2.1 kształt profilu świecy: r = położenie środka poziomu POC w zakresie H–L; P ≥ 0,67, b ≤ 0,33, inaczej D (opis; test: research/va_poc/ksztalt_pb_test.md)
  if (c.pocK == null || !(c.H > c.L)) return null; const r = (c.pocK + bin / 2 - c.L) / (c.H - c.L); return {r, s: r >= 2 / 3 ? 'P' : r <= 1 / 3 ? 'b' : 'D'}; }
function nodes(prof, bin) {            // HVN = istotne szczyty wygładzonego profilu (≥ 20% najwyższego, wystają ≥ 10% ponad sąsiednie dołki), LVN = najniższy punkt między dwoma sąsiednimi HVN
  const ks = [...prof.keys()]; if (ks.length < 5) return {hvn: [], lvn: []};
  const k0 = Math.min(...ks), k1 = Math.max(...ks), n = Math.round((k1 - k0) / bin) + 1, v = new Array(n).fill(0);
  for (const [k, x] of prof) v[Math.round((k - k0) / bin)] = x;
  const R = bin <= TK ? 1 : 0, sm = v.map((_, i) => { let a = 0, w = 0; for (let j = -R; j <= R; j++) { const q = i + j; if (q < 0 || q >= n) continue; const ww = R + 1 - Math.abs(j); a += v[q] * ww; w += ww; } return a / w; });
  const mx = Math.max(...sm), W = bin <= TK ? 2 : 1, cand = [];
  for (let i = 0; i < n; i++) { if (sm[i] < .2 * mx) continue; let top = true; for (let j = Math.max(0, i - W); j <= Math.min(n - 1, i + W); j++) if (sm[j] > sm[i] || (sm[j] === sm[i] && j < i)) { top = false; break; } if (top) cand.push(i); }
  // istotność szczytu: o ile wystaje ponad najgłębszy dołek na drodze do wyższego szczytu (≥ 10% najwyższego poziomu)
  const pk = cand.filter(i => { let L = sm[i], R = sm[i], l = i, r = i;
    while (l > 0 && sm[l - 1] <= sm[i]) { l--; L = Math.min(L, sm[l]); } while (r < n - 1 && sm[r + 1] <= sm[i]) { r++; R = Math.min(R, sm[r]); }
    const base = Math.max(l > 0 ? L : 0, r < n - 1 ? R : 0); return sm[i] - base >= .08 * mx; });
  const lv = [];
  for (let a = 0; a + 1 < pk.length; a++) { let m = pk[a]; for (let i = pk[a]; i <= pk[a + 1]; i++) if (sm[i] < sm[m]) m = i; lv.push(m); }
  // strefy: HVN = poziomy wokół szczytu z wolumenem ≥ 80% szczytu (nie dalej niż do LVN); LVN = poziomy wokół dołka z wolumenem ≤ dołek + 25% różnicy do niższego sąsiedniego szczytu
  const edge = (i0, ok, lim0, lim1) => { let l = i0, r = i0; while (l - 1 >= lim0 && ok(l - 1)) l--; while (r + 1 <= lim1 && ok(r + 1)) r++; return [Q(k0 + l * bin), Q(k0 + (r + 1) * bin)]; };   // Q: bez ogonów float (FX)
  const hz = pk.map((p, j) => edge(p, i => sm[i] >= .8 * sm[p], j > 0 ? lv[j - 1] + 1 : 0, j < lv.length ? lv[j] - 1 : n - 1));
  const lz = lv.map((m, j) => { const t = sm[m] + .25 * (Math.min(sm[pk[j]], sm[pk[j + 1]]) - sm[m]); return edge(m, i => sm[i] <= t, pk[j] + 1, pk[j + 1] - 1); });
  return {hvn: hz, lvn: lz};
}
function devNodes(bin) {               // węzły profilu narastającego od początku pliku dnia – stan po każdej świecy M5
  const D = DATA[S.day], per = D.boxes.map(() => []), prof = new Map(), out = [];
  for (const [i, p, bid, ask] of D.cells) per[i].push([Q(Math.floor(p / bin + 1e-9) * bin), bid + ask]);
  for (const cells of per) { for (const [k, v] of cells) prof.set(k, (prof.get(k) || 0) + v); out.push(nodes(prof, bin)); }
  return out;
}
function vixState(c) {               // ✓ = US500 i VIX w przeciwne strony, ✗ = w tę samą, · = brak wyraźnego ruchu
  if (c.vs == null || c.ve == null) return null;
  const dv = c.ve - c.vs, du = c.C - c.O;
  return {dv, s: Math.abs(dv) < .03 || Math.abs(du) < .5 ? 0 : (Math.sign(dv) !== Math.sign(du) ? 1 : -1)};
}
function boxLv(i) { const D = DATA[S.day]; if (!D._lv) { D._lv = D.boxes.map(() => ({})); for (const [bi, p, bid, ask] of D.cells) { const z = D._lv[bi][p] || (D._lv[bi][p] = [0, 0]); z[0] += bid; z[1] += ask; } } return D._lv[i]; }
function rollVA(cols, n, bin) {       // VA 70% i POC z ostatnich n minut (świece M5) na końcu każdej kolumny
  const D = DATA[S.day], per = D.boxes.map(() => []);
  for (const [i, p, bid, ask] of D.cells) per[i].push([Q(Math.floor(p / bin + 1e-9) * bin), bid + ask]);
  const w = Math.round(n / 5), memo = new Map();
  return cols.map(c => {
    const L = c.last; if (memo.has(L)) return memo.get(L);
    const m = new Map(); for (let i = Math.max(0, L - w + 1); i <= L; i++) for (const [k, v] of per[i]) m.set(k, (m.get(k) || 0) + v);
    const ks = [...m.keys()].sort((a, b) => a - b); if (!ks.length) { memo.set(L, null); return null; }
    const vs = ks.map(k => m.get(k)), tot = vs.reduce((a, b) => a + b, 0); let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, acc = vs[pi];
    while (acc < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) acc += vs[++a1]; else acc += vs[--a0]; }
    const r = {vah: ks[a1] + bin, poc: ks[pi] + bin / 2, val: ks[a0]}; memo.set(L, r); return r;
  });
}
function carriedZones(bin, nback = 5) {   // strefy imbalansów z poprzednich sesji, których cena później nie dotknęła (do początku bieżącej sesji)
  const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day), out = [], tf = S.tf === 'M1' ? 'M5' : S.tf;
  for (let q = Math.max(0, j - nback); q < j; q++) {
    const day = ds[q], cs = columns(day, tf, 'all');
    cs.forEach((c, i) => imbalances(c, bin).zones.forEach(z => {
      let hit = false;
      for (let k = i + 1; k < cs.length && !hit; k++) if (cs[k].L <= z.hi && cs[k].H >= z.lo) hit = true;
      for (let r = q + 1; r < j && !hit; r++) for (const b of DATA[ds[r]].boxes) if (b[3] <= z.hi && b[2] >= z.lo) { hit = true; break; }
      if (!hit) out.push({...z, day, t: c.t, back: j - q});
    }));
  }
  return out;
}
function divergences(cols) {          // dywergencje ceny z deltą, CVD i wolumenem
  const out = cols.map(() => []);
  cols.forEach((c, i) => {
    const p3 = cols.slice(Math.max(0, i - 3), i), p12 = cols.slice(Math.max(0, i - 12), i);
    if (p3.length < 3) return;
    const hi3 = Math.max(...p3.map(x => x.H)), lo3 = Math.min(...p3.map(x => x.L));
    if (c.H > hi3 && c.d < 0) out[i].push({side: -1, t: 'Δ'});
    if (c.L < lo3 && c.d > 0) out[i].push({side: 1, t: 'Δ'});
    if (p12.length >= 6) {
      const jh = p12.reduce((a, x, j) => x.H > p12[a].H ? j : a, 0), jl = p12.reduce((a, x, j) => x.L < p12[a].L ? j : a, 0), ph = p12[jh], pl = p12[jl];
      if (c.H > ph.H && jh < p12.length - 1) { if (c.acc < ph.acc) out[i].push({side: -1, t: 'CVD'}); if (c.v < .7 * ph.v) out[i].push({side: -1, t: 'wol'}); }
      if (c.L < pl.L && jl < p12.length - 1) { if (c.acc > pl.acc) out[i].push({side: 1, t: 'CVD'}); if (c.v < .7 * pl.v) out[i].push({side: 1, t: 'wol'}); }
    }
  });
  return out;
}
function imbalances(c, bin) {
  const buy = new Set(), sell = new Set();
  for (const [k, z] of c.lv) {
    const below = c.lv.get(Q(k - bin)), above = c.lv.get(Q(k + bin));
    if (below && z.ask >= 3 * Math.max(below.bid, 1) && z.ask >= 20) buy.add(k);
    if (above && z.bid >= 3 * Math.max(above.ask, 1) && z.bid >= 20) sell.add(k);
  }
  const zones = [];
  for (const [set, side] of [[buy, 1], [sell, -1]]) {
    const ks = [...set].sort((a, b) => a - b); let run = [];
    for (const k of ks.concat([null])) {
      if (k !== null && (!run.length || k - run[run.length - 1] === bin)) { run.push(k); continue; }
      if (run.length >= 3) zones.push({lo: run[0], hi: run[run.length - 1] + bin, side, n: run.length});
      run = k !== null ? [k] : [];
    }
  }
  return {buy, sell, zones};
}

const LABK = ['ea', 'trap', 'zf', 'ob', 'fvg', 'vp', 'div', 'djw', 'evw', 'zgw', 'sig'];   // v1.9 warstwy tylko w trybie Laboratorium
// scalenie 03.12: okna-duplikaty Mio (CTA proxy ctWin, profil niezmitygowany umWin) ukryte – zostają nasze ctaWin i p2Win; ES/ESNT/ESNTC bez danych
S.ctw = false; S.umw = false; if (['ES', 'ESNT', 'ESNTC'].includes(S.inst)) S.inst = 'US500';
function applyMode() { const L = window.DAF_LOCK; if (L) S.mode = L; if (!S.mode) S.mode = 'lab';
  document.body.classList.toggle('nauka', S.mode === 'nauka'); const m = document.getElementById('mode');
  if (m) { m.hidden = !!L; m.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === S.mode))); }
  if (S.mode === 'nauka') for (const k of LABK) S[k] = false;
  if (window.DAF_LOCK === 'nauka') S.vmw = false; }   // v2.23 Migracja VA tylko w wersji wewnętrznej, nie w publicznej Nauce
// v1.9 celownik w oknach: każdy wykres okna z atrybutem data-xh dostaje pionową i poziomą linię pod kursorem, wartość na osi Y (data-v0 przy dolnej
// krawędzi y1, data-v1 przy górnej y0) i etykietę X (data-xl: lista etykiet kolumn 'c' / punktów 'p'; data-xa…xb: oś X jako wartość). Pion przechodzi przez
// wszystkie wykresy okna z tym samym data-xg (np. OHLC, delta, CVD, wolumen) – jeden moment widać na wszystkich panelach naraz.
const xhA = o => Object.entries(o).filter(([, v]) => v != null && v === v).map(([k, v]) => ` data-${k}="${String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('') + ' data-xh="1"';
const xhF = (v, f) => { if (f === 'n') { const a = Math.abs(v), sg = v > 0 ? '+' : v < 0 ? '−' : ''; return sg + (a >= 1e6 ? (a / 1e6).toFixed(2).replace('.', ',') + ' mln' : a >= 1e4 ? (a / 1e3).toFixed(1).replace('.', ',') + ' tys.' : Math.round(a)); }
  if (f === 'v') return String(Math.round(v)); if (f === 'n2') return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2).replace('.', ',') + '%'; return (+v).toFixed(DEC).replace('.', ','); };
let XH_ON = [];
const xhOff = () => { for (const g of XH_ON) g.remove(); XH_ON = []; };
const xhWinMove = e => {
  const sv = e.target.closest && e.target.closest('svg[data-xh]'); xhOff(); if (!sv) return;
  const D = sv.dataset, ctm = sv.getScreenCTM(); if (!ctm) return;
  const pt = sv.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const P = pt.matrixTransform(ctm.inverse());
  const x0 = +D.x0, x1 = +D.x1, y0 = +D.y0, y1 = +D.y1; if (P.x < x0 - 2 || P.x > x1 + 2 || P.y < y0 - 2 || P.y > y1 + 2) return;
  let X = Math.max(x0, Math.min(x1, P.x)), lab = null; const Y = Math.max(y0, Math.min(y1, P.y));
  const L = D.xl ? D.xl.split('|') : null;
  if (L && L.length) { const n = L.length;
    if (D.xm === 'p') { const st = n > 1 ? (x1 - x0) / (n - 1) : 0, i = st ? Math.round((X - x0) / st) : 0; X = x0 + i * st; lab = L[i]; }
    else { const cw = (x1 - x0) / n, i = Math.max(0, Math.min(n - 1, Math.floor((X - x0) / cw))); X = x0 + cw * (i + .5); lab = L[i]; } }
  else if (D.xa != null) lab = xhF(+D.xa + (X - x0) / (x1 - x0) * (+D.xb - +D.xa), D.xf || 'p');
  const NS = 'http://www.w3.org/2000/svg', win = sv.closest('.vawin') || document, grp = D.xg ? [...win.querySelectorAll(`svg[data-xh][data-xg="${D.xg}"]`)] : [sv];
  const mk = (par, html) => { const g = document.createElementNS(NS, 'g'); g.setAttribute('pointer-events', 'none'); g.innerHTML = html; par.appendChild(g); XH_ON.push(g); };
  const lw = sv.viewBox.baseVal.width || x1;
  for (const s2 of grp) { const d2 = s2.dataset; mk(s2, `<line x1="${X}" x2="${X}" y1="${+d2.y0 - 4}" y2="${+d2.y1 + 2}" stroke="var(--ewr)" stroke-width="1" stroke-dasharray="3 2"/>`); }
  let h = `<line x1="${x0}" x2="${x1}" y1="${Y}" y2="${Y}" stroke="var(--ewr)" stroke-width="1" stroke-dasharray="3 2" opacity=".8"/>`;
  if (D.v0 != null && D.v1 != null) { const v = +D.v0 + (y1 - Y) / ((y1 - y0) || 1) * (+D.v1 - +D.v0), t = xhF(v, D.f || 'p'), w = t.length * 6.6 + 10, side = D.ys === 'l' ? 'l' : 'r';
    const bx = side === 'l' ? Math.max(0, x0 - w - 2) : Math.min(lw - w, x1 + 2);
    h += `<rect x="${bx}" y="${Y - 8}" width="${w}" height="16" rx="3" fill="var(--ewr)"/><text x="${bx + w / 2}" y="${Y + 4}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff" font-family="var(--mono, monospace)">${t}</text>`; }
  mk(sv, h);
  if (lab != null) { const tg = grp[grp.length - 1], d2 = tg.dataset, w = String(lab).length * 6.4 + 10, bx = Math.max(+d2.x0 - 20, Math.min((tg.viewBox.baseVal.width || +d2.x1) - w, X - w / 2)), yb = +d2.y1 + 2;
    mk(tg, `<rect x="${bx}" y="${yb}" width="${w}" height="15" rx="3" fill="var(--ewr)"/><text x="${bx + w / 2}" y="${yb + 11}" text-anchor="middle" font-size="10" font-weight="700" fill="#fff" font-family="var(--mono, monospace)">${lab}</text>`); }
};
document.addEventListener('pointermove', xhWinMove);
document.addEventListener('mousemove', xhWinMove);
document.addEventListener('pointerup', e => { if (e.pointerType && e.pointerType !== 'mouse') xhOff(); });
document.addEventListener('pointercancel', xhOff);

// v1.13 celownik: etykieta czasu (HH:MM, data gdy zakres obejmuje więcej niż jedną dobę) i synchronizacja pionu na panelach delty / VIX
function xhTimeLab(c) {
  if (!c) return '';
  const t = c.t + (c.t2 && c.t2 !== c.t ? '–' + c.t2 : '');
  return t;
}
function xhG(id, html) { const g = document.getElementById(id); if (g) g.innerHTML = html || ''; }
function xhClearRows() { xhG('xhd'); xhG('xhda'); xhG('xhv'); xhG('xhva'); }
function xhVline(x, y0, y1, ink) {
  return `<line x1="${x}" x2="${x}" y1="${y0}" y2="${y1}" stroke="${ink}" stroke-width=".8" stroke-dasharray="3 3"/>`;
}
function xhTimeSync(x, i) {
  const L = LAST, ink = css('--ink');
  if (!L || !L.cols || !L.cols.length) return;
  if (L.dp && L.dp.on) xhG('xhd', xhVline(x, 0, L.dp.DH, ink));
  else xhG('xhd');
  xhG('xhda');
  if (L.vx && L.vx.on) xhG('xhv', xhVline(x, 0, L.vx.VH, ink));
  else xhG('xhv');
  xhG('xhva');
}
function xhTag(x, y, t, fill, pan, anchor) {
  const w = Math.max(36, String(t).length * 6.6 + 10), bx = anchor === 'l' ? x : x - w / 2;
  return `<rect x="${bx}" y="${y - 8}" width="${w}" height="16" rx="3" fill="${fill}"/><text x="${bx + w / 2}" y="${y + 3.5}" text-anchor="middle" font-size="10" font-weight="700" fill="${pan}">${t}</text>`;
}
function xhDpVal(Y) {
  const D = LAST && LAST.dp; if (!D) return null;
  const {H1_, HV_, H2_, G, mx, a0, a1, vmx, yv0, DH} = D;
  if (Y <= 6 + H1_ + G / 2) {
    const v = (6 + H1_ / 2 - Y) / Math.max(H1_ / 2 - 2, 1) * mx;
    return {lab: 'Δ ' + fmt(v, 1), y: Math.max(6, Math.min(6 + H1_, Y))};
  }
  if (Y <= yv0 + G / 2) {
    const v = Math.max(0, (yv0 - Y) / Math.max(HV_ - 4, 1) * vmx);
    return {lab: 'wol ' + fmt(v), y: Math.max(6 + H1_ + G, Math.min(yv0, Y))};
  }
  if (a0 == null || a1 == null) return null;
  const top = 6 + H1_ + G + HV_ + G;
  const v = a1 - (Y - top - 2) / Math.max(H2_ - 4, 1) * Math.max(a1 - a0, 1);
  return {lab: 'acc Δ ' + fmt(v, 1), y: Math.max(top, Math.min(DH - 2, Y))};
}
function xhVxVal(Y) {
  const V = LAST && LAST.vx; if (!V || !V.on || V.ok < 2) return null;
  const rg = V.hi - V.lo || 1, inv = V.inv;
  const v = inv ? V.lo + (Y - 8) / Math.max(V.VH - 20, 1) * rg : V.lo + (V.VH - 12 - Y) / Math.max(V.VH - 20, 1) * rg;
  return {lab: 'VIX ' + v.toFixed(2).replace('.', ','), y: Math.max(8, Math.min(V.VH - 12, Y))};
}
function crossRow(e, kind) {
  const id = kind === 'dp' ? 'dlt' : 'vln', el = $(id); if (!el) return;
  const r = el.getBoundingClientRect(), x = e.clientX - r.left, yy = e.clientY - r.top;
  const L = LAST, ink = css('--ink'), pan = css('--panel'), va = css('--vwap');
  const row = kind === 'dp' ? L.dp : L.vx;
  if (!row || !row.on || !L.cols || !L.cols.length) { clearCross(); return; }
  const Hgt = kind === 'dp' ? row.DH : row.VH;
  if (yy < 0 || yy > Hgt || x < 0 || x > (L.W || r.width)) { clearCross(); return; }
  const i = Math.max(0, Math.min(Math.floor(x / L.CW), L.cols.length - 1)), c = L.cols[i]; if (!c) { clearCross(); return; }
  const val = kind === 'dp' ? xhDpVal(yy) : xhVxVal(yy);
  $('xh').innerHTML = `<rect x="${i * L.CW}" y="${L.HEAD}" width="${L.CW}" height="${L.H}" fill="${ink}" opacity=".05"/>` + xhVline(x, L.HEAD, L.HEAD + L.H, ink);
  $('xha').innerHTML = '';
  const tw = Math.max(L.CW - 4, String(xhTimeLab(c)).length * 6.4 + 10);
  $('xhf').innerHTML = `<rect x="${i * L.CW + 2}" y="1" width="${tw}" height="18" rx="3" fill="${va}" opacity=".9"/><text x="${i * L.CW + L.CW / 2}" y="14" text-anchor="middle" font-size="10.5" font-weight="700" fill="${pan}">${xhTimeLab(c)}</text>`;
  $('xhp').innerHTML = '';
  if (kind === 'dp') {
    let h = xhVline(x, 0, row.DH, ink);
    if (val) h += `<line x1="0" x2="${L.W}" y1="${val.y}" y2="${val.y}" stroke="${ink}" stroke-width=".8" stroke-dasharray="3 3"/>`;
    xhG('xhd', h);
    xhG('xhda', val ? xhTag(2, val.y, val.lab, va, pan, 'l') : '');
    if (L.vx && L.vx.on) xhG('xhv', xhVline(x, 0, L.vx.VH, ink)); else xhG('xhv');
    xhG('xhva');
  } else {
    let h = xhVline(x, 0, row.VH, ink);
    if (val) h += `<line x1="0" x2="${L.W}" y1="${val.y}" y2="${val.y}" stroke="${ink}" stroke-width=".8" stroke-dasharray="3 3"/>`;
    xhG('xhv', h);
    xhG('xhva', val ? xhTag(2, val.y, val.lab, va, pan, 'l') : '');
    if (L.dp && L.dp.on) xhG('xhd', xhVline(x, 0, L.dp.DH, ink)); else xhG('xhd');
    xhG('xhda');
  }
}
function xhBindMainRows() {
  if (xhBindMainRows.ok) return; xhBindMainRows.ok = 1;
  const bind = (id, kind) => {
    const el = $(id); if (!el) return;
    const go = e => crossRow(e, kind), off = () => { if (!DRAG) clearCross(); };
    el.addEventListener('pointermove', go); el.addEventListener('mousemove', go);
    el.addEventListener('pointerleave', off); el.addEventListener('mouseleave', off);
  };
  bind('dlt', 'dp'); bind('vln', 'vx');
}
function xhMountMain() {
  const add = (id, gid) => { const el = $(id); if (!el) return; if (!document.getElementById(gid)) el.insertAdjacentHTML('beforeend', `<g id="${gid}" pointer-events="none"></g>`); else { /* re-insert after innerHTML wipe */ if (!el.querySelector('#' + gid)) el.insertAdjacentHTML('beforeend', `<g id="${gid}" pointer-events="none"></g>`); } };
  add('fp', 'xh'); add('axis', 'xha'); add('ftr', 'xhf'); add('prof', 'xhp');
  add('dlt', 'xhd'); add('dax', 'xhda'); add('vln', 'xhv'); add('vax', 'xhva');
}

// overlay canvas helpers (HVN, CTA) – rysunek na osobnej warstwie, bez przemalowywania wykresu
function xhOvEnsure(box, id, w, h, dpr) {
  if (!box) return null;
  let c = document.getElementById(id);
  if (!c) { c = document.createElement('canvas'); c.id = id; c.className = 'xh-ov'; box.appendChild(c); }
  c.style.width = w + 'px'; c.style.height = h + 'px';
  const W = Math.round(w * dpr), H = Math.round(h * dpr);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  return {c, ctx, w, h};
}
function xhOvDash(ctx, x1, y1, x2, y2, col) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
}
function xhOvTag(ctx, x, y, text, align, bg) {
  ctx.save(); ctx.font = '700 10.5px ui-monospace,monospace';
  const tw = ctx.measureText(text).width + 10, bh = 16, r = 3;
  let bx = align === 'r' ? x - tw : align === 'c' ? x - tw / 2 : x;
  const by = y - 8;
  ctx.fillStyle = bg || '#6741d9';
  ctx.beginPath(); ctx.moveTo(bx + r, by); ctx.arcTo(bx + tw, by, bx + tw, by + bh, r); ctx.arcTo(bx + tw, by + bh, bx, by + bh, r); ctx.arcTo(bx, by + bh, bx, by, r); ctx.arcTo(bx, by, bx + tw, by, r); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + tw / 2, y);
  ctx.restore();
}

// v1.9 sesje rynków: noc = od zamknięcia poprzedniej sesji kasowej do otwarcia bieżącej, także przez granicę doby DA (23:00).
// US500 22:00 D-1 → 15:30, DAX 17:30 D-1 → 09:00, J225 07:30 D-1 → 01:00 (wcześniej noc = tylko świece doby DA przed sesją, dla J225 2 godziny).
// Godziny sesji kasowej z pola rth w danych (plan sesji: docs/sesje_rynkow.md). Zwraca {boxes, cells, from, n0} – świece D-1 po sesji + świece doby przed sesją.
// v2.19 Initial Balance (29.11.2026): pierwsze 60 min sesji kasowej liczone po CZASIE (od 5-min slotu pierwszej świecy RTH), a nie 12 kolejnych świec –
// na rynkach z lukami (USDHKD, VIX) 12 świec sięgało do 4,75 h. IB uznany za gotowy, gdy do świecy `upto` jest świeca RTH ze slotu ≥ 55 min (bez zaglądania w przyszłość w odtwarzaniu).
function ibIdx(B, upto) { const r = []; let t0 = null, done = false;
  for (let i = 0; i < B.length; i++) { const b = B[i]; if (!b || !b[9]) continue; const m = +b[0].slice(0, 2) * 60 + +b[0].slice(3, 5), f = m - m % 5; if (t0 == null) t0 = f; const d = (f - t0 + 1440) % 1440;
    if (i <= upto && d >= 55) done = true; if (d < 60) r.push(i); else break; }
  return r.length && done ? r : null; }
function nightOf(DT, day) {
  const ds = Object.keys(DT).sort(), j = ds.indexOf(day), D0 = DT[day]; if (!D0) return null;
  const fr = D0.boxes.findIndex(b => b && b[9]); if (fr < 0) return null;
  const boxes = [], cells = []; let from = null, n0 = 0;
  const P = j > 0 ? DT[ds[j - 1]] : null;
  if (P) { const B = P.boxes, lr = B.length - 1 - [...B].reverse().findIndex(b => b && b[9]);
    if (lr < B.length && B.some(b => b && b[9])) { const map = new Map();
      for (let i = lr + 1; i < B.length; i++) if (B[i]) { map.set(i, boxes.length); boxes.push(B[i]); }
      for (const c of P.cells) if (map.has(c[0])) cells.push([map.get(c[0]), c[1], c[2], c[3]]);
      if (boxes.length) from = B[lr + 1] ? B[lr + 1][0] : null; } }
  n0 = boxes.length; const map = new Map();
  for (let i = 0; i < fr; i++) if (D0.boxes[i]) { map.set(i, boxes.length); boxes.push(D0.boxes[i]); }
  for (const c of D0.cells) if (map.has(c[0])) cells.push([map.get(c[0]), c[1], c[2], c[3]]);
  if (from == null && boxes.length) from = boxes[0][0];
  return boxes.length ? {boxes, cells, from, n0, prev: n0 > 0} : null;
}

function optRec(day) {
  return (OPT && OPT.sessions && OPT.sessions[day || (typeof S !== 'undefined' ? S.day : null)]) || null;
}
function drawOptSig() {
  const el = $('optSig');
  if (!el) return;
  const on = S.sig !== false && INST === 'US500';
  el.hidden = !on;
  if (!on) return;
  if (!OPT) { el.innerHTML = '<div class="osmiss">Wczytywanie poziomów opcji…</div>'; return; }
  const rec = optRec(S.day);
  if (!rec || rec.status !== 'ok') {
    const why = (rec && rec.reason) ? rec.reason : (OPT.err ? 'nie udało się wczytać data/US500_opt.json' : 'brak wpisu opcji dla tej sesji');
    el.innerHTML = `<div class="osmiss"><b>Brak łańcucha SPX</b> — ${why}${/[.!?]$/.test(String(why).trim()) ? '' : '.'} Nie pokazuję starych liczb z poprzedniej sesji. Heatmapa i poziomy opcji są wyłączone.</div>`;
    return;
  }
  const s = rec.signals || {}, vt = s.vix_term || rec.vix_term || {}, sk = s.skew || rec.skew || {};
  const edge = (v, e) => v == null ? 'brak w oknie' : (e ? `${v} · krawędź okna` : `${v}`);
  const escTip = (s) => String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  const chip = (lab, val, sub, cls, tip) => `<div class="oschip${cls ? ' ' + cls : ''}"${tip ? ` title="${escTip(tip)}"` : ''}><span>${lab}</span><b>${val}</b>${sub ? `<i>${sub}</i>` : ''}</div>`;
  const flipCls = s.flip_missing ? 'miss' : '';
  const skTxt = sk.status === 'ok' && sk.rr25 != null ? (sk.rr25 > 0 ? '+' : '') + sk.rr25 : 'poza oknem';
  const skCls = sk.status === 'ok' ? (sk.rr25 >= 0 ? 'neg' : 'pos') : 'miss';
  const ratio = vt.ratio != null ? vt.ratio.toFixed(2) : '–';
  const struct = vt.structure || 'brak';
  const vixLine = (vt.vix1d != null || vt.vix != null) ? `VIX1D ${vt.vix1d ?? '–'} / VIX ${vt.vix ?? '–'} · ${struct}` : 'brak VIX1D';
  el.innerHTML = [
    chip('SPOT', s.spot ?? '–', s.spot_src || '', ''),
    chip('EM ±', s.em != null ? s.em : '–', s.emL != null ? `${s.emL} – ${s.emH}` : '', ''),
    chip('PAIN', s.max_pain ?? '–', s.max_pain_edge ? 'krawędź okna' : 'max pain (w oknie)', s.max_pain_edge ? 'warn' : ''),
    chip('FLIP', s.flip_missing ? 'brak w oknie' : (s.flip ?? '–'), 'zero net GEX', s.flip_missing ? 'miss' : flipCls),
    chip('CALL', edge(s.call_wall, s.call_wall_edge), s.call_wall_note || 'ściana OI, K≥spot', s.call_wall_edge ? 'warn' : '', s.call_wall_tip || s.call_wall_note),
    chip('PUT', edge(s.put_wall, s.put_wall_edge), s.put_wall_note || 'ściana OI, K≤spot', s.put_wall_edge ? 'warn' : '', s.put_wall_tip || s.put_wall_note),
    chip('P/C', s.pcr_oi != null ? s.pcr_oi : '–', s.pcr_vol != null ? `OI · wol. ${s.pcr_vol}` : 'OI w oknie', ''),
    chip('CZAS', s.tte || '–', s.asof ? `zrzut ${s.asof}` : '', ''),
    chip('SKEW', skTxt, 'RR 25Δ (okno)', skCls),
    chip('VIX1D', ratio, vixLine + (vt.regime && vt.regime !== 'brak' ? ' · ' + vt.regime : ''), struct === 'backwardation' ? 'neg' : (struct === 'contango' ? 'pos' : '')),
    `<div class="osnote">${s.window_note || OPT.window_note || ''} Podgląd, nie sygnał.</div>`
  ].join('');
}
function gexHeatSVG(y, lo, hi, W) {
  const rec = optRec(S.day);
  if (S.gxh === false || INST !== 'US500' || !rec || rec.status !== 'ok' || !rec.gex_curve) return {heat: [], curve: []};
  const g = rec.gex_curve.gexk_us || [];
  if (g.length < 2) return {heat: [], curve: []};
  const mx = Math.max(1e-9, ...g.map(q => Math.abs(q[1])));
  const heat = [], curve = [];
  const note = rec.gex_curve.note || rec.gex_curve.lab || 'net GEX, okno ~115 pkt';
  for (let i = 0; i < g.length; i++) {
    const k = g[i][0], v = g[i][1];
    const k0 = i === 0 ? k - 2.5 : (g[i - 1][0] + k) / 2;
    const k1 = i === g.length - 1 ? k + 2.5 : (k + g[i + 1][0]) / 2;
    if (k1 < lo || k0 > hi) continue;
    const yy0 = y(Math.min(hi, Math.max(lo, k1))), yy1 = y(Math.max(lo, Math.min(hi, k0)));
    const hgt = Math.max(0, yy1 - yy0);
    if (hgt <= 0) continue;
    const col = v >= 0 ? '47,160,80' : '200,70,60';
    const op = (0.07 + 0.32 * Math.min(1, Math.abs(v) / mx)).toFixed(3);
    heat.push(`<rect x="0" y="${yy0}" width="${W}" height="${hgt}" fill="rgb(${col})" opacity="${op}"><title>GEX net ${k}: ${v >= 0 ? '+' : ''}${v.toFixed(2)} · ${note}</title></rect>`);
  }
  // krzywa po prawej: 0 na x = W-86, dodatni w prawo, ujemny w lewo, w pasie 72 px
  const x0 = W - 86, amp = 32;
  const pts = g.filter(q => q[0] >= lo && q[0] <= hi).map(q => `${x0 + (q[1] / mx) * amp},${y(q[0])}`);
  if (pts.length >= 2) {
    curve.push(`<line x1="${x0}" x2="${x0}" y1="${y(hi)}" y2="${y(lo)}" stroke="currentColor" stroke-width="0.6" opacity=".35"/>`);
    curve.push(`<path d="M${pts.join('L')}" fill="none" stroke="${css('--opt')}" stroke-width="1.8" opacity=".9"/>`);
    curve.push(`<text x="${x0 + 4}" y="${y(hi) + 11}" font-size="9" font-weight="700" fill="${css('--opt')}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">γ krzywa · okno ~115 pkt</text>`);
  }
  return {heat, curve};
}

function drawFgwWin() {
  // v2.10 okno „Strach i chciwość” (indeks ttechou v1, 21.11.2026; wzorowany na CNN Fear & Greed, liczony z danych Barchart od 2011):
  // 8 składników = percentyl w oknie 504 sesji: momentum (SPX/MA125), zmienność (VIX/MA50, odwr.), put/call CBOE (MA5, odwr.), % S&P nad MA50, TRIN (MA10, odwr.),
  // popyt na obligacje śmieciowe (HYG − IEF, 20 dni), bezpieczna przystań (SPY − TLT, 20 dni), struktura VIX/VIX3M (odwr.). Indeks = średnia. Test historyczny w oknie.
  { const box = $('fgwWin'); if (box) { box.hidden = !S.fgw;
    if (S.fgw) { const B = $('fgwWinB'), PX = $('fgwWinPx');
      if (window.FGD === undefined) {
        window.FGD = null; window.FGD_ERR = null;
        B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie indeksu…</p>';
        fetch('data/fg.json')
          .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(j => { window.FGD = (j && Array.isArray(j.rows)) ? j : {rows: []}; window.FGD_ERR = window.FGD.rows.length ? null : 'pusty plik'; render(true); })
          .catch(e => { window.FGD = {rows: []}; window.FGD_ERR = (e && e.message) ? e.message : 'błąd'; render(true); });
      }
      else if (!window.FGD) B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie indeksu…</p>';
      else if (!window.FGD.rows.length) {
        const why = window.FGD_ERR === 'HTTP 404' ? 'brak pliku data/fg.json na stronie' : (window.FGD_ERR || 'pusty plik');
        B.innerHTML = '<p class="note" style="padding:10px">Nie udało się wczytać indeksu strachu i chciwości (' + why + '). Okno korzysta z gotowego pliku, nie z API na żywo. Żeby je uzupełnić, trzeba wyliczyć data/fg.json ze zrzutu EOD Barchart (skrypt w podglądzie) i wgrać tylko ten plik.</p>';
        PX.textContent = 'brak danych';
      }
      else { const F = window.FGD, RW = F.rows, K = F.K, KN = {mom: 'Momentum (MA125)', vol: 'VIX od MA50', pc: 'Put/call 5 dni', str: '% S&P nad MA50', brd: 'TRIN 10 dni', junk: 'Junk vs skarbowe', safe: 'Akcje vs obligacje', term: 'VIX / VIX3M'};
        let ix = RW.length - 1; while (ix > 0 && RW[ix][0] > S.day) ix--; const cur = RW[ix];
        const zone = v => v < 25 ? ['skrajny strach', 'var(--sell)'] : v < 45 ? ['strach', '#e8862a'] : v <= 55 ? ['neutralnie', 'var(--mut)'] : v <= 75 ? ['chciwość', '#7cb342'] : ['skrajna chciwość', 'var(--buy)'];
        const ago = n => { const t = RW[Math.max(0, ix - n)]; return t ? t[1] : null; }, dmy = d => d.slice(8) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4);
        // tarcza
        const W = 1000, cx = 170, cy = 168, r0 = 92, r1 = 140, ang = v => Math.PI * (1 - v / 100), pt = (v, r) => [cx + r * Math.cos(ang(v)), cy - r * Math.sin(ang(v))];
        let g = ''; for (const [a, b, col] of [[0, 25, 'var(--sell)'], [25, 45, '#e8862a'], [45, 55, 'var(--line)'], [55, 75, '#7cb342'], [75, 100, 'var(--buy)']]) { const [x0, y0] = pt(a, r1), [x1, y1] = pt(b, r1), [x2, y2] = pt(b, r0), [x3, y3] = pt(a, r0);
          g += `<path d="M${x0} ${y0} A${r1} ${r1} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 0 0 ${x3} ${y3}Z" fill="${col}" opacity="${a <= cur[1] && cur[1] < b ? .95 : .3}"/>`; }
        for (const v of [0, 25, 50, 75, 100]) { const [x, y] = pt(v, r1 + 12); g += `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" fill="var(--mut)">${v}</text>`; }
        { const [x, y] = pt(cur[1], r1 - 8); g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="9" fill="var(--ink)"/>`; }
        const [zl, zc] = zone(cur[1]); g += `<text x="${cx}" y="${cy + 46}" text-anchor="middle" font-size="40" font-weight="800" fill="var(--ink)">${cur[1]}</text><text x="${cx}" y="${cy + 68}" text-anchor="middle" font-size="14" font-weight="700" fill="${zc}">${zl}</text>`;
        // historia przy tarczy
        const hrow = (lab, v, y) => { if (v == null) return ''; const [z, c] = zone(v); return `<text x="345" y="${y}" font-size="12" fill="var(--mut)">${lab}</text><text x="470" y="${y}" font-size="12" font-weight="700" fill="${c}">${v} · ${z}</text>`; };
        g += `<text x="345" y="44" font-size="13" font-weight="700" fill="var(--ink)">Stan na ${dmy(cur[0])} (zamknięcie)</text>` + hrow('poprzednia sesja', ago(1), 70) + hrow('tydzień temu', ago(5), 92) + hrow('miesiąc temu', ago(21), 114) + hrow('rok temu', ago(252), 136);
        // składniki
        if (cur.length > 3) K.forEach((k, j) => { const v = cur[3 + j], y = 34 + j * 22, [z, c] = zone(v); g += `<text x="${W - 196}" y="${y + 9}" text-anchor="end" font-size="11" fill="var(--mut)">${KN[k].replace('&', '&amp;')}</text><rect x="${W - 188}" y="${y}" width="150" height="12" rx="3" fill="var(--line)" opacity=".5"/><rect x="${W - 188}" y="${y}" width="${1.5 * v}" height="12" rx="3" fill="${c}"/><text x="${W - 32}" y="${y + 10}" font-size="11" font-weight="700" fill="${c}">${v}</text>`; });
        // wykresy: indeks + S&P 500 (dwa panele, jedna oś każdy)
        const rng = S.fgR || '1y', nb = {'6m': 126, '1y': 252, '3y': 756, 'all': 1e9}[rng] || 252; let V = RW.slice(0, ix + 1); { const d0 = new Date(cur[0]); d0.setDate(d0.getDate() - (nb > 1e8 ? 99999 : nb * 1.45)); const s0 = d0.toISOString().slice(0, 10); V = V.filter(r => r[0] >= s0); }
        const L = 50, Rm = 70, xs = i => L + i / Math.max(1, V.length - 1) * (W - L - Rm), y1 = 290, h1 = 150, yi = v => y1 + (100 - v) / 100 * h1;
        for (const [a, b, col] of [[0, 25, 'var(--sell)'], [75, 100, 'var(--buy)']]) g += `<rect x="${L}" y="${yi(b)}" width="${W - L - Rm}" height="${yi(a) - yi(b)}" fill="${col}" opacity=".08"/>`;
        for (const v of [25, 50, 75]) g += `<line x1="${L}" x2="${W - Rm}" y1="${yi(v)}" y2="${yi(v)}" stroke="var(--line)" stroke-dasharray="4 4"/><text x="${L - 6}" y="${yi(v) + 4}" text-anchor="end" font-size="10" fill="var(--mut)">${v}</text>`;
        { let d = ''; V.forEach((r, i) => d += (i ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + yi(r[1]).toFixed(1)); g += `<path d="${d}" fill="none" stroke="#2f8fcf" stroke-width="1.6"/>`; }
        V.forEach((r, i) => { if (r[1] <= 10) g += `<circle cx="${xs(i)}" cy="${yi(r[1])}" r="2.6" fill="var(--sell)"/>`; });
        g += `<text x="${L}" y="${y1 - 8}" font-size="11.5" font-weight="700" fill="#2f8fcf">Indeks strachu i chciwości (czerwone kropki: ≤ 10)</text>`;
        const y2 = y1 + h1 + 30, h2 = 130, lo = Math.min(...V.map(r => r[2])), hi = Math.max(...V.map(r => r[2])), yp = v => y2 + (hi - v) / ((hi - lo) || 1) * h2;
        { let d = ''; V.forEach((r, i) => d += (i ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + yp(r[2]).toFixed(1)); g += `<path d="${d}" fill="none" stroke="var(--vwap)" stroke-width="1.6"/>`; }
        V.forEach((r, i) => { if (r[1] <= 10) g += `<line x1="${xs(i)}" x2="${xs(i)}" y1="${y2}" y2="${y2 + h2}" stroke="var(--sell)" opacity=".18"/>`; });
        for (const v of [hi, lo]) g += `<text x="${L - 6}" y="${yp(v) + 4}" text-anchor="end" font-size="10" fill="var(--mut)">${Math.round(v)}</text>`;
        g += `<text x="${L}" y="${y2 - 8}" font-size="11.5" font-weight="700" fill="var(--vwap)">S&amp;P 500 (zamknięcie)</text>`;
        const nl = Math.min(10, V.length); for (let q = 0; q < nl; q++) { const i = Math.round(q / (nl - 1 || 1) * (V.length - 1)); g += `<text x="${xs(i)}" y="${y2 + h2 + 16}" text-anchor="middle" font-size="10" fill="var(--mut)">${V[i][0].slice(5, 7)}.${V[i][0].slice(2, 4)}</text>`; }
        g += `<rect id="fgHit" x="${L}" y="${y1}" width="${W - L - Rm}" height="${y2 + h2 - y1}" fill="transparent"/><line id="fgX" pointer-events="none" x1="0" x2="0" y1="${y1}" y2="${y2 + h2}" stroke="var(--ink)" opacity="0"/>`;
        const T = F.test || {wyniki: [], epizody10: []}, f2 = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2).replace('.', ',');
        const tb = T.wyniki.map(w => `<tr><td style="text-align:left">${w[0]}</td><td>${w[1]}</td><td>${w[2]} / ${w[3]}</td><td>${f2(w[4])}%</td><td>${f2(w[5])}%</td><td style="font-weight:700;color:${w[7] > 0 ? 'var(--buy)' : w[8] < 0 ? 'var(--sell)' : 'inherit'}">${f2(w[6])}</td><td>[${f2(w[7])}; ${f2(w[8])}]</td><td>${w[9]}% / ${w[10]}%</td></tr>`).join('');
        const ep = T.epizody10.map(e => `<tr><td style="text-align:left">${dmy(e[0])}</td><td>${e[1]}</td><td>${e[2] == null ? '–' : f2(e[2]) + '%'}</td><td>${e[3] == null ? '–' : f2(e[3]) + '%'}</td><td>${e[4] == null ? '–' : f2(e[4]) + '%'}</td></tr>`).join('');
        const seg = `<span class="seg">${['6m', '1y', '3y', 'all'].map(v => `<button data-fgr="${v}" aria-pressed="${v === rng}">${{'6m': '6 mies.', '1y': '1 rok', '3y': '3 lata', all: 'od 2012'}[v]}</button>`).join('')}</span>`;
        B.innerHTML = `<div class="note" style="padding:6px 10px">zakres wykresu ${seg}</div><svg viewBox="0 0 ${W} ${y2 + h2 + 24}" width="100%" style="display:block">${g}</svg><div id="fgTip" class="note" style="min-height:1.4em;padding:0 10px"></div>`
          + `<details style="padding:4px 10px" open><summary class="note"><b>Test historyczny (SPX 2012–2026): zwrot po sygnale vs wszystkie dni</b></summary><table class="zgt" style="width:100%;margin-top:4px"><tr><th style="text-align:left">indeks</th><th>sesji</th><th>dni / epizody</th><th>śr. zwrot</th><th>wszystkie dni</th><th>różnica</th><th>95% (bootstrap)</th><th>dodatnie</th></tr>${tb}</table>`
          + `<p class="note">Wniosek: po skrajnym strachu (≤ 10) średni zwrot za 60 sesji był wyższy od przeciętnego o ok. 3,6 pkt % (przedział bez zera), ale za 5 i 20 sesji różnica mieści się w szumie. Mediana dalszego spadku w 20 sesjach po pierwszym dniu ≤ 10: −3,1%, najgorszy −28% (luty 2020). Po skrajnej chciwości (≥ 80) zwroty były niższe od przeciętnych.</p></details>`
          + `<details style="padding:4px 10px"><summary class="note"><b>Epizody ≤ 10 (pierwszy dzień, ≥ 20 sesji przerwy)</b></summary><table class="zgt" style="width:100%;margin-top:4px"><tr><th style="text-align:left">data</th><th>indeks</th><th>najniżej w 20 sesji</th><th>po 20 sesjach</th><th>po 60 sesjach</th></tr>${ep}</table></details>`
          + '';
        PX.textContent = `${dmy(cur[0])} · ${cur[1]} · ${zl}`;
        B.querySelectorAll('[data-fgr]').forEach(b => b.onclick = () => { S.fgR = b.dataset.fgr; save(); render(true); });
        const hit = $('fgHit'), xl = $('fgX'), tip = $('fgTip'), svg = hit && hit.ownerSVGElement;
        if (hit) { hit.onmousemove = ev => { const rc = svg.getBoundingClientRect(), x = (ev.clientX - rc.left) / rc.width * W, i = Math.max(0, Math.min(V.length - 1, Math.round((x - L) / (W - L - Rm) * (V.length - 1)))), r = V[i]; xl.setAttribute('x1', xs(i)); xl.setAttribute('x2', xs(i)); xl.setAttribute('opacity', .45);
            tip.textContent = `${dmy(r[0])} · indeks ${r[1]} (${zone(r[1])[0]}) · S&P 500 ${r[2]}${r.length > 3 ? ' · ' + K.map((k, j) => k + ' ' + r[3 + j]).join(', ') : ''}`; }; hit.onmouseleave = () => xl.setAttribute('opacity', 0); }
      } } } }
}
function render(keep) {
  try { instBadges(); } catch (e) {}
  applyMode();
  document.querySelectorAll('.seg:not(#theme)').forEach(s => s.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v == S[{tf: 'tf', rng: 'rng', bin: 'bin', vwm: 'vw', fpm: 'fpm'}[s.id]]))));
  $('showREF').checked = S.ref !== false; $('showNK').checked = S.naked !== false; $('showOPT').checked = S.opt !== false; $('showATR').checked = S.atr !== false; $('showPLAN').checked = S.plan !== false; $('showPLW').checked = !!S.plw; $('showST').checked = !!S.st; $('showSUM').checked = S.sumOn !== false; $('sum').hidden = S.sumOn === false; $('showLEG').checked = S.legOn !== false; $('legBox').hidden = S.legOn === false; $('showEA').checked = S.ea !== false; $('showUT').checked = S.trap !== false; $('showZF').checked = !!S.zf; $('showOB').checked = S.ob !== false; $('showVP').checked = S.vp !== false; $('showHR').checked = S.hr !== false; $('showFVG').checked = !!S.fvg; $('showEW').checked = S.ew !== false; $('pfTree').checked = !!S.tree; $('showVAW').checked = !!S.vaw; $('showDLW').checked = !!S.dlw; $('showLNW').checked = !!S.lnw; if ($('showVMW')) $('showVMW').checked = !!S.vmw; if ($('showALW')) $('showALW').checked = !!S.alw; $('showKRW').checked = !!S.krw; $('showLDW').checked = !!S.ldw; $('showSCW').checked = !!S.scw; $('showHMW').checked = !!S.hmw; $('showOFW').checked = !!S.ofw; $('showFLW').checked = !!S.flw; $('showPSW').checked = !!S.psw; $('showINW').checked = !!S.inw; $('showMTW').checked = !!S.mtw; $('showDJW').checked = !!S.djw; $('showEVW').checked = !!S.evw; $('showMKW').checked = !!S.mkw; $('showOPW').checked = !!S.opw; $('showOMW').checked = !!S.omw; $('showZGW').checked = !!S.zgw; $('pfTreeV').checked = !!S.treeV; $('pfTreeV').disabled = !S.tree; $('pfTreeV').parentNode.style.opacity = S.tree ? 1 : .45;
  markPreset(); DS.clear();
  $('showRGW').checked = !!S.rgw; $('showTRB').checked = !!S.trb; $('showSTW').checked = !!S.stw; $('showVLR').checked = !!S.vlr; $('showTLN').checked = !!S.tln; $('showEMG').checked = !!S.emg; $('showGXM').checked = !!S.gxm; $('showSZW').checked = !!S.szw; $('showBGW').checked = !!S.bgw; $('showFGW').checked = !!S.fgw; $('showO3W').checked = !!S.o3w;   $('showRRW').checked = !!S.rrw; $('showICH').checked = !!S.ich; $('showRSW').checked = !!S.rsw; $('showMAW').checked = !!S.maw; $('showCVW').checked = !!S.cvw; $('showFXW').checked = !!S.fxw; $('showATW').checked = !!S.atw; $('showGDM').checked = !!S.gdm; $('showPCR').checked = !!S.pcr; $('showVXO').checked = !!S.vxo; $('showGDI').checked = !!S.gdi; $('showPCI').checked = !!S.pci; $('showGXI').checked = !!S.gxi;
  { const R = rgS(); if (R.c == null && INST === 'US500') R.c = .6; for (const [id, k] of [['rgE', 'e'], ['rgS', 'sl'], ['rgC', 'c']]) { const el = $(id); if (document.activeElement !== el) el.value = R[k] ?? ''; }
    if (R.e != null && R.sl != null && R.e !== R.sl) R.dir = R.sl < R.e ? 1 : -1; $('rgDir').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === R.dir))); $('rgPE').classList.toggle('pick', RGPICK === 'e'); $('rgPS').classList.toggle('pick', RGPICK === 'sl'); }
  if ($('showGXH')) $('showGXH').checked = S.gxh !== false; if ($('showSIG')) $('showSIG').checked = S.sig !== false; if ($('showVX')) $('showVX').checked = S.vx !== false; $('showHVW').checked = !!S.hvw; $('showCTA').checked = !!S.cta; if ($('showP2W')) $('showP2W').checked = !!S.p2w;
  drawHvnWin(); drawCtaWin(); try { drawP2Win(Infinity); } catch (e) { console.warn('p2', e); }
  $('rpBar').hidden = !S.rp; $('rpOn').setAttribute('aria-pressed', String(!!S.rp)); $('rpOn').textContent = S.rp ? '■ zakończ odtwarzanie' : '▶ Odtwarzanie';
  $('day').value = S.day; $('showVA').checked = S.va; $('showZ').checked = S.z; $('zDim').checked = S.zDim !== false; $('showN').checked = S.nodes !== false; $('showD').checked = S.div !== false; $('showCZ').checked = S.cz !== false; $('showDP').checked = !!S.dp; $('showVX').checked = S.vx !== false; $('vxInv').checked = S.vxInv !== false; $('showUA').checked = S.ua !== false; $('showTV').checked = !!S.tv; for (const k of ['ba', 'v', 'd']) $('cell_' + k).checked = S.cell[k] !== false; for (const k of PFK) $('pf_' + k).checked = !!S.pf[k];
  BIN = S.bin === 'auto' ? autoBin() : S.bin * TK;
  $('ctrlInfo').innerHTML = `<b>${INST}</b> · ${S.day.slice(8)}.${S.day.slice(5, 7)}.${S.day.slice(0, 4)} <span id="clk"></span> <span id="liveSt"></span> <span id="lastPx"></span> <b>${S.tf}</b> <b>${S.rng === 'rth' ? 'sesja kasowa' : 'cała doba'}</b> <b>krok ${S.bin === 'auto' ? 'auto (' + BIN + ' pkt)' : BIN + ' pkt'}</b>${S.rp ? ' <b>odtwarzanie</b>' : ''} <span id="atrBarBox"></span>`;
  const D_ = DATA[S.day];
  const D = DATA[S.day], bin = BIN; let cols = columns();
  const ACCB = []; { let a = 0; for (let i = 0; i < D.boxes.length; i++) { for (const z of Object.values(boxLv(i))) a += z[1] - z[0]; ACCB.push(a); } }
  RPN_MAX = cols.length;
  if (S.rp && S.rpT) { const ix = cols.findIndex(c => String(c.t || '').slice(0, 5) === S.rpT), k = ix >= 0 ? ix + 1 : cols.filter(c => c.t && mmS(String(c.t).slice(0, 5)) <= mmS(S.rpT)).length; S.rpN = Math.max(1, k); delete S.rpT; }
  if (S.rp) { S.rpN = Math.max(1, Math.min(S.rpN || 1, cols.length)); cols = cols.slice(0, S.rpN); $('rpInfo').textContent = `świeca ${S.rpN} / ${RPN_MAX} · ${cols[cols.length - 1]?.t || ''}`; }
  const RL = S.rp && cols.length ? cols[cols.length - 1].last : Infinity;
  { const lc0 = cols[cols.length - 1]; DS.cut = lc0 ? (lc0.parts ? lc0.parts[lc0.parts.length - 1].idx : (lc0.last ?? lc0.idx ?? 1e9)) : 1e9; }   // v2.5: jeden „koniec widoku” dla wszystkich okien
  { // v2.5 pasek trendu M1 / M5 / M15 (struktura LR/HR jak w research/lr_hr: ≥ 2 świece w jednym kolorze po świecy przeciwnej, zamknięcie za jej open; zamknięte świece do świecy w widoku)
    // oraz czas danych PL / UTC (świece DA w czasie polskim, nagłówki raportów DA i wykres Capital w UTC)
    const lcB = cols.length ? cols[cols.length - 1] : null, lastIdx = Math.min(DS.cut, D_.boxes.length - 1), bT = D_.boxes[Math.max(0, Math.min(lastIdx, D_.boxes.length - 1))];
    const off = (() => { try { const d = new Date(S.day + 'T12:00:00Z'), p = new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Warsaw', hour: '2-digit', hourCycle: 'h23'}).format(d); return Number(p) - 12; } catch (e) { return 1; } })();
    const utc = t => { const [h, m] = t.split(':').map(Number); return String((h - off + 24) % 24).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
    let html = bT ? `<span class="tmi" title="Świece DA Flow są w czasie polskim (UTC+${off}). Nagłówki raportów DA i wykres Capital.com pokazują UTC.">dane do <b>${bT[0]}</b> PL · ${utc(bT[0])} UTC</span>` : '';
    if (S.trb) {
      const st = bars => { let cur = 0, rc = 0, rl = 0, used = false; for (let i = 0; i < bars.length; i++) { const [o, , , c] = bars[i], cc = Math.sign(c - o);
          if (cc !== 0 && cc === rc) rl++; else { rc = cc; rl = cc !== 0 ? 1 : 0; used = false; }
          const b = i - rl; if (rl >= 2 && !used && b >= 0 && Math.sign(bars[b][3] - bars[b][0]) === -cc) { if (cc === 1 && c > bars[b][0]) { cur = 1; used = true; } if (cc === -1 && c < bars[b][0]) { cur = -1; used = true; } } } return cur; };
      const grp = (rows, tf, lab) => { const out = []; let key = null; for (const r of rows) { const k = Math.floor((mmS(r[0]) - lab + 1440) % 1440 / tf); if (k !== key) { out.push([r[1], r[2], r[3], r[4]]); key = k; } else { const q = out[out.length - 1]; q[1] = Math.max(q[1], r[2]); q[2] = Math.min(q[2], r[3]); q[3] = r[4]; } } return out; };
      const bx = D_.boxes.slice(0, lastIdx + 1).filter(Boolean), cutM = bT ? mmS(bT[0]) : 1e9, m1 = (D_.m1 || []).filter(r => mmS(r[0]) <= cutM);
      const t1 = m1.length > 3 ? st(m1.map(r => [r[1], r[2], r[3], r[4]])) : null, t5 = DS.trend(5, S.day, lastIdx).dir, t15 = DS.trend(15, S.day, lastIdx).dir;   // v2.5: M5/M15 z DS – te same co w drabinie interwałów
      const chip = (n, t) => `<i style="background:${t == null ? 'var(--mut)' : t > 0 ? 'var(--buy)' : t < 0 ? 'var(--sell)' : 'var(--mut)'}" title="${n}: ${t == null ? 'brak danych M1 dla tej sesji' : t > 0 ? 'ostatnia formacja LR (w górę)' : t < 0 ? 'ostatnia formacja HR (w dół)' : 'brak formacji'}">${n} ${t == null ? '–' : t > 0 ? '▲' : t < 0 ? '▼' : '·'}</i>`;
      const agree = t5 && t15 && t5 === t15 ? (t5 > 0 ? 'M5 i M15 w górę' : 'M5 i M15 w dół') : 'M5 i M15 niezgodne';
      html += `<span class="trb" title="Struktura LR/HR do świecy w widoku. Test 20.11 (US500 24 sesje, US30/DE40 11): wejścia M1 zgodne z M5 i M15 o 0,25–0,36R lepsze niż przeciw, ale po spreadzie ok. 0R – obserwacja.">${chip('M1', t1)}${chip('M5', t5)}${chip('M15', t15)}<span class="tmi">${agree}</span></span>`;
    }
    $('ctrlInfo').insertAdjacentHTML('beforeend', html); }
  $('src').textContent = `źródło cen i VA: ${D.src}`;
  if (!cols.length) { $('fp').innerHTML = ''; $('axis').innerHTML = ''; $('sum').textContent = S.tf === 'M1' ? 'M1: brak eksportu M1 z DA dla tej sesji (są dla 26–30.10). Wybierz inną sesję albo interwał.' : 'Brak świec w wybranym zakresie.'; ['hdr', 'ftr', 'prof', 'corner', 'bcorner', 'pcorner', 'pbcorner'].forEach(id => $(id).innerHTML = ''); drawFgwWin(); return; }
  const C = {buy: css('--buy'), sell: css('--sell'), va: css('--va'), poc: css('--poc'), hot: css('--hot'), hotbg: css('--hotbg'), hvn: css('--hvn'), ua: css('--ua'), ex: css('--ex'), ab: css('--ab'), tvt: css('--tvt'), tvv: css('--tvv'), lvn: css('--lvn'), vix: css('--vix'), vwap: css('--vwap'), atr: css('--atr'), opt: css('--opt'), ref: css('--ref'), ib: css('--ib'), r60: css('--r60'), r90: css('--r90'), r120: css('--r120'), r180: css('--r180'), r240: css('--r240'), ink: css('--ink'), mut: css('--mut'), line: css('--line'), bar: css('--bar')};
  // szerokość kolumny wg tego, co pokazują komórki (cyfry ~6,1 px w czcionce 10 px)
  const CH = 6.1; let nd = 1, nb = 1, na = 1, nv = 1;
  for (const c of cols) for (const z of c.lv.values()) { nd = Math.max(nd, String(z.ask - z.bid).length + (z.ask - z.bid > 0 ? 1 : 0)); nb = Math.max(nb, String(z.bid).length); na = Math.max(na, String(z.ask).length); nv = Math.max(nv, String(z.bid + z.ask).length); }
  const LD = S.cell.d ? Math.ceil(nd * CH + 8) : 0, LBA = S.cell.ba ? Math.ceil((nb + na) * CH + 22) : 0, LV = S.cell.v ? Math.ceil(nv * CH + 12) : 0;
  const XD = 13, XBA = XD + LD, XV = XBA + LBA, FPM = S.fpm || 'num', CWc = FPM === 'prof' ? 96 : FPM === 'cand' ? 34 : Math.max(64, XV + LV + 6);
  const M1 = S.tf === 'M1', CW = M1 ? 14 : CWc, NARROW = CW < 120, RH = 15, HEAD = 10, HH = S.st && !M1 ? 106 : 50, FOOT = 8, FH = 62;
  let lo = Infinity, hi = -Infinity;
  for (const c of cols) for (const k of c.lv.keys()) { lo = Math.min(lo, k); hi = Math.max(hi, k + bin); }
  if (S.tf === 'M1') for (const c of cols) { lo = Math.min(lo, Q(Math.floor(c.L / bin + 1e-9) * bin)); hi = Math.max(hi, Q(Math.ceil(c.H / bin - 1e-9) * bin)); }
  if (!S.rp) for (const v of extraLevels()) { lo = Math.min(lo, Q(Math.floor(v / bin + 1e-9) * bin)); hi = Math.max(hi, Q(Math.ceil(v / bin - 1e-9) * bin)); }
  if (S.bin === 'auto' && !S.rp) for (const b of D.boxes) { lo = Math.min(lo, Q(Math.floor(b[3] / bin + 1e-9) * bin)); hi = Math.max(hi, Q(Math.ceil(b[2] / bin - 1e-9) * bin)); }
  if (S.pf.d1 || S.pf.d1r) { const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day);      // zakres cen D-1, żeby profil D-1 był cały widoczny
    if (j > 0) for (const b of DATA[ds[j - 1]].boxes) if (S.pf.d1 || b[9]) { lo = Math.min(lo, Q(Math.floor(b[3] / bin + 1e-9) * bin)); hi = Math.max(hi, Q(Math.ceil(b[2] / bin - 1e-9) * bin)); } }
  if (S.hr !== false && !M1) { const q = hrCalc(D, cols); if (q) for (const v of [q.pmx, q.pmn, q.nx, q.nn]) if (Number.isFinite(v)) { lo = Math.min(lo, Q(Math.floor(v / bin + 1e-9) * bin)); hi = Math.max(hi, Q(Math.ceil(v / bin - 1e-9) * bin)); } }
  lo -= bin; hi += bin;
  const H = Math.round((hi - lo) / bin * RH), W = cols.length * CW + 20 + ([60, 90, 120, 180, 240].some(n => S.pf['l' + n]) || S.vw !== 'off' ? 90 : 0) + (S.hr !== false && !M1 ? 150 : 0);
  const y = p => HEAD + (hi - p) / bin * RH;
  let dmax = 1; const ds = [];
  for (const c of cols) for (const z of c.lv.values()) ds.push(Math.abs(z.d));
  ds.push(1); ds.sort((a, b) => a - b); dmax = Math.max(1, ds[Math.floor(ds.length * .98)] || 1);
  const o = [], oh = [], on = [], ou = [], ov = [], of = [];
  // grid
  const step = bin * (S.tf === 'M5' ? 2 : 2);
  for (let p = Math.ceil(lo / step) * step; p <= hi; p += step) o.push(`<line x1="0" x2="${W}" y1="${y(p)}" y2="${y(p)}" stroke="${C.line}" stroke-width=".6"/>`);
  const imb = cols.map(c => imbalances(c, bin));
  // VA band under cells
  if (S.va) {
    cols.forEach((c, i) => {
      const n = c.steps.length, w = (M1 ? CW : CW - 8) / n;
      c.steps.forEach(([vah, poc, val], j) => {
        if (vah == null || val == null) return;
        const x0 = i * CW + (M1 ? 0 : 4) + j * w;
        ou.push(`<rect x="${x0}" y="${y(vah + TK)}" width="${w + .5}" height="${y(val) - y(vah + TK)}" fill="${C.va}" opacity=".12"/>`);
      });
    });
  }
  const accPts = [];
  cols.forEach((c, i) => {
    const x0 = i * CW, hot = c.x != null && c.x >= 1.5;
    if (M1) {
      const col = c.C >= c.O ? C.buy : C.sell, q15 = Number(c.t.slice(3)) % 15 === 0;
      if (q15) { o.push(`<line x1="${x0}" x2="${x0}" y1="0" y2="${HEAD + H + FOOT}" stroke="${C.line}"/>`); of.push(`<line x1="${x0}" x2="${x0}" y1="0" y2="${FH}" stroke="${C.line}"/><text x="${x0 + 3}" y="15" font-size="11" fill="${C.ink}">${c.t}</text>`); oh.push(`<line x1="${x0}" x2="${x0}" y1="0" y2="${HH + 8}" stroke="${C.line}"/>`); }
      o.push(`<g><title>${c.t}  O ${c.O} H ${c.H} L ${c.L} C ${c.C}${c.acc != null ? '  acc Δ ' + c.acc : ''}</title><line x1="${x0 + CW / 2}" x2="${x0 + CW / 2}" y1="${y(c.H)}" y2="${y(c.L)}" stroke="${col}" stroke-width="1.6"/><rect x="${x0 + 2}" y="${y(Math.max(c.O, c.C))}" width="${CW - 4}" height="${Math.max(Math.abs(y(c.O) - y(c.C)), 2)}" fill="${col}" rx="1"/></g>`);
      if (c.acc != null) accPts.push([x0 + CW / 2, c.acc, c.t]);
      const vs_ = vixState(c);
      if (vs_) { const VO = DATA[S.day].vix_open ?? (cols.find(q => q.vs != null) || {}).vs;
        of.push(`<g><title>${c.t} VIX ${c.vs.toFixed(2)} → ${c.ve.toFixed(2)}; ${vs_.s > 0 ? 'potwierdzenie' : vs_.s < 0 ? 'rozbieżność' : 'brak wyraźnego ruchu'}</title><rect x="${x0 + 1}" y="24" width="${CW - 2}" height="10" fill="${c.ve > VO ? C.sell : C.buy}" opacity=".15"/><rect x="${x0 + 2}" y="40" width="${CW - 4}" height="10" rx="2" fill="${vs_.s > 0 ? C.buy : vs_.s < 0 ? C.sell : C.bar}" opacity="${vs_.s ? .9 : .4}"/></g>`);
        if (q15) of.push(`<text x="${x0 + 3}" y="33" font-size="9.5" fill="${C.vix}">${c.ve.toFixed(2)}</text>`); }
      return;
    }
    if (hot) { oh.push(`<rect x="${x0 + 2}" y="4" width="${CW - 4}" height="${HH}" fill="${C.hotbg}" stroke="${C.hot}" stroke-width="1.5"/>`); }
    // nagłówek
    oh.push(`<text x="${x0 + CW / 2}" y="16" text-anchor="middle" font-size="10.5" fill="${hot ? C.hot : C.mut}" font-weight="${hot ? 600 : 400}">${NARROW ? '' : 'wol '}${fmt(c.v)}${c.x != null ? ` ${NARROW ? '' : '· '}×${c.x.toFixed(1).replace('.', ',')}` : ''}</text>`);
    oh.push(`<text x="${x0 + CW / 2}" y="31" text-anchor="middle" font-size="11.5" font-weight="600" fill="${c.d >= 0 ? C.buy : C.sell}">${NARROW ? '' : 'Δ '}${fmt(c.d, 1)}</text>`);
    oh.push(`<text x="${x0 + CW / 2}" y="45" text-anchor="middle" font-size="10" fill="${c.acc >= 0 ? C.buy : C.sell}" font-weight="600">${NARROW ? '' : 'acc '}${fmt(c.acc, 1)}</text>`);
    if (S.st) {
      let bs = 0, as = 0; for (const z of c.lv.values()) { bs += z.bid; as += z.ask; }
      const dp = c.v ? c.d / c.v * 100 : 0; let run = 0, mn = 0, mx = 0;
      if (c.parts && c.parts.length > 1) for (const b of c.parts) { for (const z of b.lv.values()) run += z.ask - z.bid; mn = Math.min(mn, run); mx = Math.max(mx, run); }
      const dur = c.parts ? (() => { const t0 = c.parts[0].t, t1 = c.parts[c.parts.length - 1].t, m = (Number(t1.slice(0, 2)) * 60 + Number(t1.slice(3)) - Number(t0.slice(0, 2)) * 60 - Number(t0.slice(3)) + 1440) % 1440 + 5; return m; })() : 5;
      oh.push(`<text x="${x0 + CW / 2}" y="60" text-anchor="middle" font-size="9.5" font-weight="600" fill="${dp >= 0 ? C.buy : C.sell}">${NARROW ? '' : 'Δ% '}${dp > 0 ? '+' : ''}${dp.toFixed(0)}%</text>`);
      oh.push(`<text x="${x0 + CW / 2}" y="73" text-anchor="middle" font-size="9.5" fill="${C.ink}"><tspan fill="${C.sell}">${fmt(bs)}</tspan> × <tspan fill="${C.buy}">${fmt(as)}</tspan></text>`);
      oh.push(`<text x="${x0 + CW / 2}" y="86" text-anchor="middle" font-size="9" fill="${C.mut}">${c.parts && c.parts.length > 1 ? `${NARROW ? '' : 'Δ min/max '}<tspan fill="${C.sell}">${fmt(mn, 1)}</tspan>/<tspan fill="${C.buy}">${fmt(mx, 1)}</tspan>` : 'Δ min/max –'}</text>`);
      oh.push(`<text x="${x0 + CW / 2}" y="99" text-anchor="middle" font-size="9" fill="${C.mut}">${NARROW ? '' : 'czas '}${dur} min</text>`);
    }
    const {buy, sell} = imb[i];
    // v2.1 tryb „profil świecy” (jak Footprint Profile): każdy poziom = poziomy słupek wolumenu (bid czerwony | ask zielony), VA 70% świecy jaśniej, ramka = POC; litera nad świecą = kształt (P / b / D)
    if (FPM === 'prof') { const PW = CW - 22, lvs = [...c.lv].sort((a, b) => b[0] - a[0]), tot = lvs.reduce((s_, [, z]) => s_ + z.v, 0);
      const vaS = new Set(); if (c.pocK != null && tot > 0) { const ks = lvs.map(([k]) => k).sort((a, b) => a - b), V = new Map(lvs.map(([k, z]) => [k, z.v])); let lo_ = ks.indexOf(c.pocK), hi_ = lo_, acc = V.get(c.pocK); vaS.add(c.pocK);
        while (acc < .7 * tot && (lo_ > 0 || hi_ < ks.length - 1)) { const dn = lo_ > 0 ? V.get(ks[lo_ - 1]) : -1, up = hi_ < ks.length - 1 ? V.get(ks[hi_ + 1]) : -1; if (up >= dn) { hi_++; acc += up; vaS.add(ks[hi_]); } else { lo_--; acc += dn; vaS.add(ks[lo_]); } } }
      for (const [k, z] of lvs) { const yy = y(k + bin), bwB = PW * z.bid / c.vmax, bwA = PW * z.ask / c.vmax, op = vaS.has(k) ? .85 : .4;
        o.push(`<g><title>${k}${bin > 1 ? '–' + (k + bin) : ''}: bid ${z.bid}, ask ${z.ask}, Δ ${z.d > 0 ? '+' : ''}${z.d}, wol ${z.v}${k === c.pocK ? ' · POC świecy' : vaS.has(k) ? ' · VA świecy' : ''}</title>`
          + `<rect x="${x0 + 14}" y="${yy + 1.5}" width="${Math.max(bwB, z.bid ? .8 : 0)}" height="${RH - 3}" fill="${C.sell}" opacity="${op}"/><rect x="${x0 + 14 + bwB}" y="${yy + 1.5}" width="${Math.max(bwA, z.ask ? .8 : 0)}" height="${RH - 3}" fill="${C.buy}" opacity="${op}"/>`
          + ((buy.has(k) || sell.has(k)) ? `<rect x="${x0 + 13}" y="${yy + 1}" width="2" height="${RH - 2}" fill="${buy.has(k) ? C.buy : C.sell}"/>` : '') + '</g>'); }
      const shp = candleShape(c, bin); if (shp) o.push(`<text x="${x0 + CW / 2 + 4}" y="${y(c.H) - 3}" text-anchor="middle" font-size="10" font-weight="700" fill="${shp.s === 'P' ? C.buy : shp.s === 'b' ? C.sell : C.mut}"><title>Kształt profilu świecy: POC na ${Math.round(shp.r * 100)}% zakresu (P ≥ 67%, b ≤ 33%) – opis</title>${shp.s}</text>`); }
    if (FPM === 'num') for (const [k, z] of [...c.lv].sort((a, b) => b[0] - a[0])) {
      const yy = y(k + bin), a = Math.min(Math.abs(z.d) / dmax, 1) * .5, ym = yy + RH / 2 + 3.5;
      o.push(`<g><title>${k}${bin > 1 ? '–' + (k + bin) : ''}: bid ${z.bid}, ask ${z.ask}, Δ ${z.d > 0 ? '+' : ''}${z.d}, wol ${z.v}</title>`);
      o.push(`<rect x="${x0 + 10}" y="${yy + .5}" width="${CW - 16}" height="${RH - 1}" fill="${z.d >= 0 ? C.buy : C.sell}" opacity="${a.toFixed(3)}"/>`);
      const bw = (LV - 2) * z.v / c.vmax;
      if (S.cell.v) o.push(`<rect x="${x0 + XV + LV - bw}" y="${yy + 2}" width="${bw}" height="${RH - 4}" fill="${C.bar}" opacity=".35"/>`);
      if (S.cell.d) o.push(`<text x="${x0 + XD}" y="${ym}" font-size="10" font-weight="600" fill="${z.d > 0 ? C.buy : z.d < 0 ? C.sell : C.mut}">${z.d > 0 ? '+' : ''}${z.d}</text>`);
      if (S.cell.ba) o.push(`<text x="${x0 + XBA + nb * CH + 4}" y="${ym}" font-size="10" text-anchor="end" fill="${sell.has(k) ? C.sell : C.ink}" font-weight="${sell.has(k) ? 700 : 400}">${z.bid}</text>`);
      if (S.cell.ba) o.push(`<text x="${x0 + XBA + nb * CH + 10}" y="${ym}" font-size="9" text-anchor="middle" fill="${C.mut}">×</text>`);
      if (S.cell.ba) o.push(`<text x="${x0 + XBA + nb * CH + 16}" y="${ym}" font-size="10" fill="${buy.has(k) ? C.buy : C.ink}" font-weight="${buy.has(k) ? 700 : 400}">${z.ask}</text>`);
      if (S.cell.v) o.push(`<text x="${x0 + XV + LV - 2}" y="${ym}" font-size="10" text-anchor="end" fill="${C.ink}">${z.v}</text>`);
      o.push('</g>');
    }
    if (c.pocK != null && FPM !== 'cand') o.push(`<rect x="${x0 + 8}" y="${y(c.pocK + bin)}" width="${CW - 12}" height="${RH}" fill="none" stroke="${C.ink}" stroke-width="1.3"/>`);
    const col = c.C >= c.O ? C.buy : C.sell;
    if (FPM === 'cand') o.push(`<g><title>${c.t}  O ${PXF(c.O)} H ${PXF(c.H)} L ${PXF(c.L)} C ${PXF(c.C)} · Δ ${fmt(c.d, 1)} · wol ${fmt(c.v)}</title><line x1="${x0 + CW / 2}" x2="${x0 + CW / 2}" y1="${y(c.H)}" y2="${y(c.L)}" stroke="${col}" stroke-width="2"/><rect x="${x0 + 6}" y="${y(Math.max(c.O, c.C))}" width="${CW - 12}" height="${Math.max(Math.abs(y(c.O) - y(c.C)), 2)}" fill="${col}" rx="2"/></g>`);
    else o.push(`<line x1="${x0 + 5}" x2="${x0 + 5}" y1="${y(c.H)}" y2="${y(c.L)}" stroke="${col}" stroke-width="2"/><rect x="${x0 + 1}" y="${y(Math.max(c.O, c.C))}" width="8" height="${Math.max(Math.abs(y(c.O) - y(c.C)), 2)}" fill="${col}" rx="1"/>`);
    of.push(`<line x1="${x0}" x2="${x0}" y1="0" y2="${FH}" stroke="${C.line}"/><text x="${x0 + CW / 2}" y="15" text-anchor="middle" font-size="${c.t2 && c.t2 !== c.t ? 10 : 11}" fill="${C.ink}">${c.t}${c.t2 && c.t2 !== c.t ? '–' + c.t2 : ''}${c.ap ? '*' : ''}</text>`);
    const vs_ = vixState(c), VO = DATA[S.day].vix_open ?? (cols.find(q => q.vs != null) || {}).vs;
    if (vs_) {
      const yb = 23, reg = c.ve > VO;
      of.push(`<g><title>VIX ${c.vs.toFixed(2)} → ${c.ve.toFixed(2)} (${vs_.dv > 0 ? '+' : ''}${vs_.dv.toFixed(2)})${c.vap ? ', zamknięcie przybliżone' : ''}; ${reg ? 'nad' : 'pod'} otwarciem ${VO.toFixed(2)} – ${reg ? 'risk-off' : 'risk-on'}; ${vs_.s > 0 ? 'potwierdzenie' : vs_.s < 0 ? 'rozbieżność' : 'brak wyraźnego ruchu'}</title>`);
      of.push(`<rect x="${x0 + 6}" y="${yb}" width="${CW - 12}" height="32" rx="3" fill="${reg ? C.sell : C.buy}" opacity=".12"/>`);
      of.push(`<text x="${x0 + CW / 2}" y="${yb + 12}" text-anchor="middle" font-size="10" fill="${C.vix}">${NARROW ? '' : 'VIX ' + c.ve.toFixed(2) + ' ('}${vs_.dv > 0 ? '+' : ''}${vs_.dv.toFixed(2)}${NARROW ? '' : ')'}${c.vap ? '*' : ''}</text>`);
      of.push(`<rect x="${x0 + CW / 2 - (NARROW ? 14 : 22)}" y="${yb + 16}" width="${NARROW ? 28 : 44}" height="13" rx="3" fill="${vs_.s > 0 ? C.buy : vs_.s < 0 ? C.sell : C.bar}" opacity="${vs_.s ? .9 : .5}"/><text x="${x0 + CW / 2}" y="${yb + 26}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${css('--panel')}">${vs_.s > 0 ? (NARROW ? '✓' : '✓ potw.') : vs_.s < 0 ? (NARROW ? '✗' : '✗ rozb.') : '·'}</text></g>`);
    }
    o.push(`<line x1="${x0}" x2="${x0}" y1="0" y2="${HEAD + H + FOOT}" stroke="${C.line}" stroke-width="${S.tf !== 'M5' || c.t.slice(3) < '05' ? 1 : .4}"/>`);
  });
  if (M1 && accPts.length) {
    const a0 = Math.min(...accPts.map(p => p[1])), a1 = Math.max(...accPts.map(p => p[1])), ya = v => 8 + (a1 - v) / Math.max(a1 - a0, 1) * (HH - 12);
    oh.push(`<path d="${accPts.map((p, j) => (j ? 'L' : 'M') + p[0] + ',' + ya(p[1])).join('')}" fill="none" stroke="${C.poc}" stroke-width="1.6"/>`);
    accPts.forEach(p => { if (Number(p[2].slice(3)) % 15 === 0) oh.push(`<text x="${p[0] + 2}" y="${HH + 4}" font-size="9" fill="${p[1] >= 0 ? C.buy : C.sell}" font-weight="600">${fmt(p[1], 1)}</text>`); });
    oh.push(`<text x="4" y="12" font-size="9.5" fill="${C.mut}">acc Δ (DA): ${fmt(a0, 1)} … ${fmt(a1, 1)}</text>`);
  }
  // VA / POC lines
  if (S.va) {
    for (const [idx, color, w, off] of [[0, C.va, 1.6, TK], [2, C.va, 1.6, 0], [1, C.poc, 2.6, TK / 2]]) {
      let d = '';
      cols.forEach((c, i) => {
        const n = c.steps.length, sw = CW / n;
        c.steps.forEach((s, j) => { if (s[idx] == null) return; const yy = y(s[idx] + off); const xa = i * CW + j * sw; d += `${d ? 'L' : 'M'}${xa},${yy}H${xa + sw}`; });
      });
      ov.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`);
    }
  }
  // kroczące VA z ostatnich N minut
  const RV = [60, 90, 120, 180, 240].filter(n => S.pf['l' + n]);
  for (const n of RV) {
    const R = rollVA(cols, n, bin), col = C['r' + n];
    // ciągłe linie schodkowe (łączone pionowo między świecami) + wypełniony kanał VAH–VAL
    const seg = []; let cur = [];
    R.forEach((r, i) => { if (r) cur.push([i, r]); else if (cur.length) { seg.push(cur); cur = []; } }); if (cur.length) seg.push(cur);
    for (const sg of seg) {
      const st = k => sg.map(([i, r], j) => `${j ? 'L' : 'M'}${i * CW},${y(r[k])}H${(i + 1) * CW}`).join('');
      const bk = sg.slice().reverse().map(([i, r]) => `L${(i + 1) * CW},${y(r.val)}H${i * CW}`).join('');
      ou.push(`<path d="${st('vah')}${bk}Z" fill="${col}" opacity=".09"/>`);
      ov.push(`<path d="${st('vah')}" fill="none" stroke="${col}" stroke-width="1.6"/><path d="${st('val')}" fill="none" stroke="${col}" stroke-width="1.6"/><path d="${st('poc')}" fill="none" stroke="${col}" stroke-width="3" opacity=".9"/>`);
    }
    const last = R[R.length - 1];
    if (last) for (const [v, lab] of [[last.vah, 'VAH'], [last.poc, 'POC'], [last.val, 'VAL']]) ov.push(`<text x="${cols.length * CW + 2}" y="${y(v) + 3.5}" font-size="9.5" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${n}' ${lab} ${v}</text>`);
  }
  // HVN / LVN profilu narastającego – stan na końcu każdej kolumny
  let DNN = null;
  if (S.nodes) {
    const DN = devNodes(bin); DNN = DN;
    cols.forEach((c, i) => { const nd = DN[c.last], x0 = i * CW;
      for (const [a, b] of nd.hvn) on.push(`<rect x="${x0}" y="${y(b)}" width="${CW}" height="${y(a) - y(b)}" fill="${C.hvn}" opacity=".16"/><line x1="${x0}" x2="${x0 + CW}" y1="${y(b)}" y2="${y(b)}" stroke="${C.hvn}" stroke-width="1.2"/><line x1="${x0}" x2="${x0 + CW}" y1="${y(a)}" y2="${y(a)}" stroke="${C.hvn}" stroke-width="1.2"/>`);
      for (const [a, b] of nd.lvn) on.push(`<rect x="${x0}" y="${y(b)}" width="${CW}" height="${y(a) - y(b)}" fill="url(#lvnh)" opacity=".9"/><line x1="${x0}" x2="${x0 + CW}" y1="${y(b)}" y2="${y(b)}" stroke="${C.lvn}" stroke-width="1" stroke-dasharray="4 3"/><line x1="${x0}" x2="${x0 + CW}" y1="${y(a)}" y2="${y(a)}" stroke="${C.lvn}" stroke-width="1" stroke-dasharray="4 3"/>`);
    });
  }
  // historia zdarzeń: zbierana z warstw rysowanych na wykresie (okno „Historia zdarzeń”)
  const EV = [], ev = (i, typ, side, txt, lvl) => { if (i != null && cols[i]) EV.push({i, t: cols[i].t, typ, side, txt, lvl}); };
  // dywergencje
  let ndiv = 0;
  if (S.div && !M1) divergences(cols).forEach((ds, i) => {
    for (const side of [-1, 1]) {
      const g = ds.filter(d => d.side === side); if (!g.length) continue; ndiv++;
      const c = cols[i], x = i * CW + 5, col = side < 0 ? C.sell : C.buy, yy = side < 0 ? y(c.H) - 6 : y(c.L) + 6, vx = c.vs != null && c.ve != null ? c.ve - c.vs : null, vok = vx != null && (side < 0 ? vx >= .03 : vx <= -.03), lab = g.map(d => d.t).join(' · ') + (vok ? ' · VIX ✓' : '');
      const tri = side < 0 ? `${x - 6},${yy - 9} ${x + 6},${yy - 9} ${x},${yy}` : `${x - 6},${yy + 9} ${x + 6},${yy + 9} ${x},${yy}`;
      ev(i, 'Dywergencja', -side, `${side < 0 ? 'niedźwiedzia' : 'byka'} (${g.map(d => d.t).join(', ')})${vok ? ', VIX potwierdza' : ''} przy ${side < 0 ? 'szczycie ' + c.H : 'dołku ' + c.L}`);
      o.push(`<g><title>${side < 0 ? 'Dywergencja niedźwiedzia' : 'Dywergencja byka'}: ${g.map(d => ({'Δ': 'nowy ' + (side < 0 ? 'szczyt' : 'dołek') + ' 3 świec przy delcie ' + (side < 0 ? 'ujemnej' : 'dodatniej'), 'CVD': 'nowy ' + (side < 0 ? 'szczyt' : 'dołek') + ' 12 świec, acc Δ ' + (side < 0 ? 'niżej' : 'wyżej') + ' niż przy poprzednim', 'wol': 'nowy ' + (side < 0 ? 'szczyt' : 'dołek') + ' 12 świec przy wolumenie < 70% świecy poprzedniego'}[d.t])).join('; ')}${vok ? '; VIX potwierdza: ' + (side < 0 ? 'rośnie' : 'spada') + ' (' + (vx > 0 ? '+' : '') + vx.toFixed(2) + ')' : (vx != null ? '; VIX nie potwierdza (' + (vx > 0 ? '+' : '') + vx.toFixed(2) + ')' : '; brak VIX')}</title>`);
      o.push(`<polygon points="${tri}" fill="${col}"/><text x="${x + 9}" y="${side < 0 ? yy - 2 : yy + 9}" font-size="10" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${lab}</text></g>`);
    }
  });
  // strefy z poprzednich sesji, nieruszone do dziś – od lewej krawędzi do pierwszego testu
  let ncz = 0, ncz_out = 0;
  const fIdx = cols[0].parts ? cols[0].parts[0].idx : (cols[0].idx ?? cols[0].last);
  if (S.cz) for (const z of carriedZones(bin)) {
    if (D.boxes.slice(0, fIdx).some(b => b[3] <= z.hi && b[2] >= z.lo)) continue;   // ruszona dziś przed pierwszą świecą widoku (np. w nocy)
    if (z.hi < lo || z.lo > hi) { ncz_out++; continue; } ncz++;
    let hit = null, brk = null;
    for (let j = 0; j < cols.length; j++) { if (hit == null && cols[j].L <= z.hi && cols[j].H >= z.lo) hit = j; if (z.side > 0 ? cols[j].L < z.lo : cols[j].H > z.hi) { brk = j; break; } }
    { const nm = `${z.side > 0 ? 'kupna' : 'sprzedaży'} D-${z.back} ${z.day.slice(8)}.${z.day.slice(5, 7)} ${z.t} ×${z.n} ${z.lo}–${z.hi}`;
      if (hit != null) ev(hit, 'Strefa z poprzednich sesji', z.side, `pierwszy test strefy ${nm}`, [z.lo, z.hi]);
      if (brk != null) ev(brk, 'Strefa z poprzednich sesji', -z.side, `przebita strefa ${nm}`, [z.lo, z.hi]); }
    const col = z.side > 0 ? C.buy : C.sell, end = brk != null ? brk * CW + CW / 2 : W, gr = C.mut;
    o.push(`<g><title>Strefa z ${z.day} ${z.t}: ${z.side > 0 ? 'kupno' : 'sprzedaż'} ×${z.n} ${z.lo}–${z.hi}; nieruszona do początku wykresu${hit != null ? ', pierwszy test ' + cols[hit].t : ', dziś nietestowana'}${brk != null ? ', przebita ' + cols[brk].t + ' – po sesji znika' : ''}</title><rect x="0" y="${y(z.hi)}" width="${end}" height="${y(z.lo) - y(z.hi)}" fill="${col}" opacity=".10" stroke="${col}" stroke-width="1.4" stroke-dasharray="7 4"/>`);
    o.push(`<text x="4" y="${z.side > 0 ? y(z.lo) + 11 : y(z.hi) - 3}" font-size="10" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">D-${z.back} ${z.day.slice(8)}.${z.day.slice(5, 7)} ${z.t} ${z.side > 0 ? 'kupno' : 'sprzedaż'} ×${z.n} ${z.lo}–${z.hi}${hit != null ? ' → test ' + cols[hit].t : ''}</text></g>`);
  }
  LAST = {cols, CW, lo, hi, bin, RH, HEAD, H, W};
  const LEV = [], olab = [], WLAB = new Set();                          // poziomy poziome: [cena, kolor, styl, etykieta, strona etykiety]
  const firstR_ = D.boxes.findIndex(b => b[9]), rthB = D.boxes.filter(b => b[9]);
  const ds_ = Object.keys(DATA).sort(), jd = ds_.indexOf(S.day), PDk = jd > 0 ? ds_[jd - 1] : null, PDd = PDk ? DATA[PDk] : null;
  const fIdx0 = cols[0].parts ? cols[0].parts[0].idx : (cols[0].idx ?? cols[0].last), lastVis_ = (() => { const lc = cols[cols.length - 1]; return lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx); })();
  let gapTxt = '';
  if (S.ref) {
    { const NO = nightOf(DATA, S.day), on = NO ? NO.boxes : []; if (on.length) LEV.push([Math.max(...on.map(b => b[2])), C.ref, '6 3', 'ONH (noc)', 'L'], [Math.min(...on.map(b => b[3])), C.ref, '6 3', 'ONL (noc)', 'L']); }
    const IBi_ = ibIdx(D.boxes, lastVis_); if (IBi_) { const ib = IBi_.map(i => D.boxes[i]), ibh = Math.max(...ib.map(b => b[2])), ibl = Math.min(...ib.map(b => b[3])), r = ibh - ibl;
      LEV.push([ibh, C.ib, '', 'IBH', 'L'], [ibl, C.ib, '', 'IBL', 'L'], [ibh + r, C.ib, '2 4', 'IBH +1×IB', 'L'], [ibl - r, C.ib, '2 4', 'IBL −1×IB', 'L']); }
    if (PDd) { const pr = PDd.boxes.filter(b => b[9]); if (pr.length) { const m1r = (PDd.m1 || []).filter(r => r[9]), pdc = m1r.length ? m1r[m1r.length - 1][4] : pr[pr.length - 1][4], pdcA = !m1r.length; const lab = `${PDk.slice(8)}.${PDk.slice(5, 7)}`;
      LEV.push([Math.max(...pr.map(b => b[2])), C.ref, '', `PDH ${lab}`, 'L'], [Math.min(...pr.map(b => b[3])), C.ref, '', `PDL ${lab}`, 'L'], [pdc, C.ref, '1 3', `PDC ${lab}${pdcA ? ' ≈' : ''}`, 'L']);
      if (rthB.length) { const g = rthB[0][1] - pdc; gapTxt = `<span>Luka otwarcia: <b style="color:${g >= 0 ? C.buy : C.sell}">${g > 0 ? '+' : ''}${PXF(g)} pkt</b> (otwarcie ${rthB[0][1]} vs PDC ${pdc})</span>`; } } }
  }
  if (S.naked) for (let q = Math.max(0, jd - 5); q < jd; q++) {          // naked POC / VAH / VAL sesji kasowych poprzednich dni
    const P = DATA[ds_[q]], idx = P.boxes.map((b, i) => b[9] ? i : -1).filter(i => i >= 0); if (!idx.length) continue;
    const m = new Map(), S_ = new Set(idx); for (const [i, p, bid, ask] of P.cells) if (S_.has(i)) { const k = Q(Math.floor(p / TK + 1e-9) * TK); m.set(k, (m.get(k) || 0) + bid + ask); }
    const ks = [...m.keys()].sort((a, b) => a - b), vs = ks.map(k => m.get(k)), tot = vs.reduce((a, b) => a + b, 0); let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, ac = vs[pi];
    while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; }
    const lastR = idx[idx.length - 1], lab = `${ds_[q].slice(8)}.${ds_[q].slice(5, 7)}`;
    for (const [lvl, nm] of [[ks[pi] + TK / 2, 'nPOC'], [ks[a1] + TK, 'nVAH'], [ks[a0], 'nVAL']]) {
      const tch = b => b[3] <= lvl && b[2] >= lvl;
      if (P.boxes.slice(lastR + 1).some(tch)) continue;
      let hit = false; for (let r = q + 1; r < jd && !hit; r++) hit = DATA[ds_[r]].boxes.some(tch); if (hit) continue;
      if (D.boxes.slice(0, fIdx0).some(tch)) continue;
      let end = null; for (let j = 0; j < cols.length; j++) if (cols[j].L <= lvl && cols[j].H >= lvl) { end = j; break; }
      LEV.push([lvl, nm === 'nPOC' ? C.poc : C.va, nm === 'nPOC' ? '8 3' : '3 3', `${nm} ${lab}${end != null ? ' → test ' + cols[end].t : ''}`, 'L', end != null ? end * CW + CW / 2 : null]);
    }
  }
  // ATR 5 dni: średni true range sesji kasowej z 5 poprzednich sesji w danych (H−L z uwzględnieniem zamknięcia dnia wcześniej)
  let atrTxt = '', ATRV = null, ATRB = null;
  {   // ATR 5 dni liczony zawsze (pasek w ustawieniach); linie i tekst w podsumowaniu – gdy włączone „ATR 5 dni”
    const A5 = DS.atr5(S.day), trs = A5 ? new Array(A5.n).fill(0) : [];   // v2.5: ATR5 z DS (jedno źródło)
    // (true range liczony w DS.atr5)
    if (trs.length >= 3) {
      const atr = A5.atr, vis = cols.filter(c => c.rth), hh = vis.length ? Math.max(...vis.map(c => c.H)) : null, ll = vis.length ? Math.min(...vis.map(c => c.L)) : null;
      if (hh != null) { const used = (hh - ll) / atr * 100; ATRB = {atr, used, rng: hh - ll, n: trs.length, hh, ll};
        if (S.atr) {
          LEV.push([ll + atr, C.atr, '', `ATR5 od dołka (${PXF(ll)} + ${PXF(atr)})`, 'R'], [hh - atr, C.atr, '', `ATR5 od szczytu (${PXF(hh)} − ${PXF(atr)})`, 'R']);
          ATRV = {up: ll + atr, dn: hh - atr, atr};
          atrTxt = `<span>ATR 5 dni (sesja kasowa, ${trs.length} sesji): <b>${PXF(atr)} pkt</b> · zakres dziś <b>${PXF(hh - ll)}</b> = <b style="color:${used >= 100 ? C.hot : C.ink}">${used.toFixed(0)}% ATR</b></span>`; }
      } else ATRB = {atr, used: null, n: trs.length};
    } else if (S.atr) atrTxt = '<span>ATR 5 dni: za mało poprzednich sesji w danych</span>';
    // v1.3 typ otwarcia sesji kasowej (Dalton) – reguły jak w research/typ_otwarcia (13.11.2026); A = średni zakres sesji kasowej z ≤ 5 poprzednich sesji
    { const rngs = []; for (let q = Math.max(0, jd - 5); q < jd; q++) { const a = DS.rth(ds_[q]); if (a) rngs.push(a.H - a.L); }
      const RB = D.boxes.map((b, i) => [b, i]).filter(([b]) => b && b[9] === 1), lim = Number.isFinite(RL) ? RL : D.boxes.length - 1;
      if (rngs.length >= 3 && RB.length >= 6 && RB[5][1] <= lim) {
        const A = rngs.reduce((a, b) => a + b, 0) / rngs.length, O = RB[0][0][1], f6 = RB.slice(0, 6).map(x => x[0]), f3 = f6.slice(0, 3), C30 = f6[5][4];
        const h30 = Math.max(...f6.map(b => b[2])), l30 = Math.min(...f6.map(b => b[3])), hT = Math.max(...f3.map(b => b[2])), lT = Math.min(...f3.map(b => b[3]));
        const m = C30 - O, sg = m > 0 ? 1 : -1; let t = 'OA';
        if (Math.abs(m) >= .25 * A && (sg > 0 ? l30 >= O - .10 * A : h30 <= O + .10 * A)) t = 'OD';
        else if (Math.abs(m) >= .25 * A && (sg > 0 ? lT <= O - .10 * A : hT >= O + .10 * A)) t = 'OTD';
        else if ((hT >= O + .15 * A && C30 <= O - .05 * A) || (lT <= O - .15 * A && C30 >= O + .05 * A)) t = 'ORR';
        const NM = {OD: 'open drive', OTD: 'open test drive', ORR: 'open rejection-reverse', OA: 'open auction'}, ar = t === 'OA' ? '' : sg > 0 ? ' ▲' : ' ▼';
        const ST = {OD: 'test 13.11 (14 rynków, 111 dni): po OD reszta dnia +0,03 A w stronę otwarcia – tyle co przy każdym mocnym ruchu w 30 min (−0,08 A wobec kontroli); n 25',
                    OTD: 'test 13.11: +0,17 A wobec kontroli, ale n 11 i cały wynik z jednej połowy danych – w szumie',
                    ORR: 'test 13.11: reszta dnia 0,00 A; n 15', OA: 'test 13.11: dzień rotacyjny 65% wobec 57% przy pozostałych otwarciach, zakres 0,88 wobec 1,18 A – opis'}[t];
        atrTxt += `<span title="Typ otwarcia (Dalton) z pierwszych 30 min sesji kasowej; A = ${PXF(A)} pkt (śr. zakres sesji kasowej z ${rngs.length} sesji). ${ST}">Otwarcie: <b style="color:${t === 'OA' ? C.ink : sg > 0 ? C.buy : C.sell}">${t}${ar}</b> (${NM[t]}; 30 min: ${m >= 0 ? '+' : ''}${PXF(m)} pkt = ${(m / A * 100).toFixed(0)}% A) <span class="st ${t === 'OA' ? 'stk' : 'stb'}">${t === 'OA' ? 'opis' : 'bez przewagi'}</span></span>`; } }
  }
  { // v1.9 oczekiwany zakres godziny (research/pory_dnia/atr_godzina.py, test 15.11): prognoza = średnia z (średni zakres tej godziny z 5 poprzednich dni,
    // zakres poprzedniej godziny); US500 M1 41 dób: korelacja z faktycznym +0,67, błąd mediana 28%, faktyczny/prognoza 10./90. percentyl 0,56 / 1,66 – opis, nie sygnał
    const HQ = S.hr !== false ? hrCalc(D, cols) : null;
    if (HQ) {
      const {h, hn, done, eCur, eNext, now} = HQ, f1 = v => v == null ? '–' : PXF(v).replace('.', ',');
      const band = e => e == null ? '' : ` <span class="mutd">(80%: ${f1(.56 * e)}–${f1(1.66 * e)})</span>`;
      if (!M1) { const xR = cols.length * CW + 4, xE = W - 4, cH = css('--vpk') || C.ib, lab = (yy, txt, up) => `<text x="${xE - 2}" y="${yy + (up ? -4 : 12)}" text-anchor="end" font-size="9.5" font-weight="700" fill="${cH}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${txt}</text>`, fp = v => (+v).toFixed(DEC);
        const hc = cols.map((c, k) => String(c.t || '').slice(0, 2) === h ? k : -1).filter(k => k >= 0), x0h = hc.length ? hc[0] * CW : xR;
        if (HQ.pmx != null) { const pmx = HQ.pmx, pmn = HQ.pmn, tp = `Godzina ${h}:00 – oczekiwany zakres ${f1(eCur)} pkt (pasmo 80%: ${f1(.56 * eCur)}–${f1(1.66 * eCur)}). Max ≈ dotychczasowy dołek godziny + oczekiwany zakres, min ≈ dotychczasowy szczyt − oczekiwany zakres; wykorzystano ${now != null ? Math.round(now / eCur * 100) : '–'}%. Mówi o wielkości ruchu, nie o kierunku. Opis, nie sygnał.`;
          o.push(`<g><title>${tp}</title><line x1="${x0h}" x2="${xE}" y1="${y(pmx)}" y2="${y(pmx)}" stroke="${cH}" stroke-width="1.4" stroke-dasharray="7 4"/><line x1="${x0h}" x2="${xE}" y1="${y(pmn)}" y2="${y(pmn)}" stroke="${cH}" stroke-width="1.4" stroke-dasharray="7 4"/>${lab(y(pmx), `${h}:00 max ≈ ${fp(pmx)}`, true)}${lab(y(pmn), `${h}:00 min ≈ ${fp(pmn)}`, false)}</g>`); }
        const cl = HQ.cl; if (HQ.nx != null) { const nx = HQ.nx, nn = HQ.nn, tp = `Następna godzina ${hn}:00 – oczekiwany zakres ${f1(eNext)} pkt (pasmo 80%: ${f1(.56 * eNext)}–${f1(1.66 * eNext)}), rozłożony symetrycznie wokół ostatniego zamknięcia ${fp(cl)}: kierunku nie prognozujemy. Opis, nie sygnał.`;
          o.push(`<g><title>${tp}</title><rect x="${xR}" y="${y(nx)}" width="${Math.max(xE - xR, 0)}" height="${Math.max(2, y(nn) - y(nx))}" fill="${cH}" fill-opacity=".07" stroke="${cH}" stroke-width="1.2" stroke-dasharray="3 3"/>${lab(y(nx), `${hn}:00 max ≈ ${fp(nx)}`, true)}${lab(y(nn), `${hn}:00 min ≈ ${fp(nn)}`, false)}</g>`); } }
      atrTxt += `<span title="Prognoza zakresu godziny = średnia z: średni zakres tej samej godziny z 5 poprzednich dni oraz zakres poprzedniej godziny. Test 15.11 (US500 M1, 41 dób): korelacja z faktycznym zakresem +0,67, mediana błędu 28%; w 80% godzin faktyczny zakres między 0,56× a 1,66× prognozy. Mówi, jak duży będzie ruch, nie czy będzie trend. Opis, nie sygnał.">Zakres godziny: <b>${h}:00</b> do teraz <b>${f1(now)}</b> z oczekiwanych <b>${f1(eCur)} pkt</b>${band(eCur)}${eCur && now != null ? ` = <b style="color:${now >= 1.66 * eCur ? C.hot : C.ink}">${Math.round(now / eCur * 100)}%</b>` : ''} · następna <b>${hn}:00</b>: <b>${f1(eNext)} pkt</b>${band(eNext)} <span class="st stk">opis</span></span>`; } }
  { const el = document.getElementById('atrBarBox');   // pasek wykorzystania ATR 5 dni w linii ustawień (widoczny także po zwinięciu panelu)
    if (el) { if (!ATRB) el.innerHTML = '<span class="atrb mutd">ATR5 –</span>';
      else { const u = ATRB.used, col = u == null ? 'var(--mut)' : u >= 100 ? 'var(--sell)' : u >= 70 ? 'var(--va)' : 'var(--buy)', f1 = v => PXF(v).replace('.', ',');
        el.innerHTML = `<span class="atrb" title="ATR 5 dni z sesji kasowych (${ATRB.n} sesji): ${f1(ATRB.atr)} pkt${u != null ? ` · zakres sesji kasowej w widoku ${f1(ATRB.rng)} pkt (${f1(ATRB.ll)}–${f1(ATRB.hh)}) = ${u.toFixed(0)}% ATR${u >= 100 ? ' – dzienny zakres już przekroczony' : ` · zostało ok. ${f1(ATRB.atr - ATRB.rng)} pkt do pełnego ATR`}` : ' · brak świec sesji kasowej w widoku'}">ATR5 <strong>${f1(ATRB.atr)}</strong> <span class="atrbar"><i style="width:${Math.min(u || 0, 100)}%;background:${col}"></i>${u > 100 ? `<i class="over" style="background:${col}"></i>` : ''}</span> <strong style="color:${col}">${u == null ? '–' : u.toFixed(0) + '%'}</strong></span>`; } } }
  // v1.9 plan dnia: poziomy na sesję z ATR 5 dni (zamknięcie sesji kasowej D-1 ± ATR5) i z Expected Move opcji SPX (zrzut po zamknięciu D-1, archiwum opt_hist):
  // EM 1 DTE (seria wygasająca w dniu sesji) i EM ~5 DTE (seria najbliższa 5 dniom; przy dwóch seriach tego dnia – tygodniowa PM). Środek EM = SPX z parytetu + baza US500 − SPX.
  // Na ostatniej sesji w danych dodatkowo „następna sesja” – z jej zamknięcia i z najnowszego zrzutu. Opis zakresów, nie sygnał.
  let planTxt = ''; const PLANW = [];
  if (S.plan !== false || S.plw) { const PL_ON = S.plan !== false;
    const rthC = dk => DS.rth(dk);   // v2.5: z DS
    const atrAt = j => { const a = ds_[j] ? DS.atr5(ds_[j]) : null; if (a) return a.atr; /* sesja spoza danych (następna): ATR z 5 ostatnich */ const t = []; for (let q = Math.max(1, j - 5); q < j; q++) { const a_ = DS.rth(ds_[q]), p = DS.rth(ds_[q - 1]); if (a_) t.push(p ? Math.max(a_.H - a_.L, Math.abs(a_.H - p.C), Math.abs(a_.L - p.C)) : a_.H - a_.L); } return t.length >= 3 ? t.reduce((x, y) => x + y, 0) / t.length : null; };
    const emOf = (snap, target) => { if (!snap || !snap.exps || !snap.exps.length) return null; const ctr = snap.spx + (snap.basis || 0), ex = [...snap.exps].filter(e => e.straddle).sort((a, b) => a.exp < b.exp ? -1 : 1);
      const e1 = ex.find(e => e.exp >= target), pick = (arr) => arr.sort((a, b) => Math.abs(a.days - 5) - Math.abs(b.days - 5) || (b.straddle - a.straddle))[0], e5 = pick(ex.filter(e => e.days >= 3));
      return {ctr, e1, e5, snap}; };
    const lay = (pdk, target, j, tag, dash) => {
      const out = [], pc = rthC(pdk), atr = atrAt(j), lab = target ? `${target.slice(8)}.${target.slice(5, 7)}` : 'następna', st = {target, pdk, pc: pc ? pc.C : null, atr};
      PLANW.push(st);
      if (pc && atr && PL_ON) LEV.push([pc.C + atr, C.atr, dash, `${tag}ATR5 ${lab}: PDC + ${PXF(atr)}`, 'R'], [pc.C - atr, C.atr, dash, `${tag}ATR5 ${lab}: PDC − ${PXF(atr)}`, 'R']);
      if (pc && atr) { const fc = v => PXF(v).replace('.', ','); out.push(`ATR5 ${fc(atr)}: <b>${fc(pc.C - atr)}–${fc(pc.C + atr)}</b> (od PDC ${fc(pc.C)})`); }
      if (INST === 'US500' && !OPH) ohLoad();
      if (INST === 'US500' && OPH && OPH.s) { let E = emOf(OPH.s.find(x => x.sess === pdk), target || '9999');
        { // v2.5: EM z DS (Option Edge: łańcuch z paczki DA, potem historia OE) – ten sam w planie, migracji EM/ATR i oknie opcji; Barchart tylko gdy brak OE
          const X = target && DS.em(target);
          if (X) { const e5 = [...X.rows].sort((a, b) => Math.abs(a.days - 5) - Math.abs(b.days - 5))[0]; E = {ctr: X.ctr, e1: X.e1, e5, snap: {sess: pdk, src: X.srcShort}}; } }
        if (E) { const f0 = v => v.toFixed(0); Object.assign(st, {ctr: E.ctr, e1: E.e1, e5: E.e5 && (!E.e1 || E.e5.exp !== E.e1.exp) ? E.e5 : null, snap: E.snap.sess, src: E.snap.src.split(' ')[0]}); const LP0 = LEV.length;
          if (E.e1) { LEV.push([E.ctr + E.e1.straddle, C.opt, dash || '', `${tag}EM 1 DTE ${E.e1.exp.slice(8)}.${E.e1.exp.slice(5, 7)} +${f0(E.e1.straddle)}`, 'R'], [E.ctr - E.e1.straddle, C.opt, dash || '', `${tag}EM 1 DTE −${f0(E.e1.straddle)}`, 'R']);
            out.push(`EM 1 DTE (${E.e1.exp.slice(8)}.${E.e1.exp.slice(5, 7)}) ±${f0(E.e1.straddle)}: <b>${f0(E.ctr - E.e1.straddle)}–${f0(E.ctr + E.e1.straddle)}</b>`); }
          if (E.e5 && (!E.e1 || E.e5.exp !== E.e1.exp)) { LEV.push([E.ctr + E.e5.straddle, C.opt, '8 4', `${tag}EM ${E.e5.days} DTE ${E.e5.exp.slice(8)}.${E.e5.exp.slice(5, 7)} +${f0(E.e5.straddle)}`, 'R'], [E.ctr - E.e5.straddle, C.opt, '8 4', `${tag}EM ${E.e5.days} DTE −${f0(E.e5.straddle)}`, 'R']);
            out.push(`EM ${E.e5.days} DTE (${E.e5.exp.slice(8)}.${E.e5.exp.slice(5, 7)}) ±${f0(E.e5.straddle)}: <b>${f0(E.ctr - E.e5.straddle)}–${f0(E.ctr + E.e5.straddle)}</b>`); }
          if (!PL_ON) LEV.length = LP0;
          if (out.length) out.push(`środek EM ${f0(E.ctr)} (zrzut ${E.snap.sess.slice(8)}.${E.snap.sess.slice(5, 7)}, ${E.snap.src.split(' ')[0]})`); } }
      return out; };
    if (PDk) { const o = lay(PDk, S.day, jd, '', '4 3'); if (o.length && PL_ON) planTxt += `<span title="Poziomy na sesję ${S.day}: zamknięcie sesji kasowej poprzedniej sesji ± ATR 5 dni oraz Expected Move opcji SPX ze zrzutu po zamknięciu poprzedniej sesji (straddle ATM serii 1 DTE i serii ~5 DTE).">Plan sesji: ${o.join(' · ')}</span>`; }
    if (jd === ds_.length - 1 && !Number.isFinite(RL)) { const nx = (() => { const d = new Date(S.day + 'T12:00:00Z'); do d.setUTCDate(d.getUTCDate() + 1); while ([0, 6].includes(d.getUTCDay())); return d.toISOString().slice(0, 10); })();
      const o = lay(S.day, nx, jd + 1, '→ ', '1 3'); if (o.length && PL_ON) planTxt += `<span title="Ostatnia sesja w danych: poziomy na następną sesję (${nx}) z dzisiejszego zamknięcia sesji kasowej i najnowszego zrzutu opcji. Linie kropkowane z „→”.">Następna sesja ${nx.slice(8)}.${nx.slice(5, 7)}: ${o.join(' · ')}</span>`; }
  }
  // v1.9 okno „Plan sesji”: te same poziomy co warstwa „plan sesji” – tabela i drabinka cen dla bieżącej i następnej sesji
  { const box = $('plWin'); if (box) { box.hidden = !S.plw;
    if (S.plw) { const vis = cols.filter(c => c.rth), hh = vis.length ? Math.max(...vis.map(c => c.H)) : null, ll = vis.length ? Math.min(...vis.map(c => c.L)) : null, lp = cols.length ? cols[cols.length - 1].C : null;
      const fx = v => v == null ? '–' : PXF(v).replace('.', ','), f0 = v => v == null ? '–' : Math.round(v).toLocaleString('pl-PL').replace(/ /g, ' '), dd = k => k ? `${k.slice(8)}.${k.slice(5, 7)}` : '';
      let h = '';
      if (!PLANW.length) h = '<p class="note">Brak danych do planu (potrzebne co najmniej 3 sesje przed wybraną).</p>';
      PLANW.forEach((p, i) => { const cur = i === 0 && p.target === S.day, rows = [];
        if (p.atr && p.pc != null) rows.push(['ATR 5 dni', `±${fx(p.atr)}`, p.pc - p.atr, p.pc + p.atr, `od PDC ${fx(p.pc)} (zamknięcie sesji kasowej ${dd(p.pdk)})`, 'var(--atr, #c2410c)']);
        if (p.e1) rows.push([`EM 1 DTE (${dd(p.e1.exp)})`, `±${f0(p.e1.straddle)}`, p.ctr - p.e1.straddle, p.ctr + p.e1.straddle, `środek ${f0(p.ctr)} · zrzut ${dd(p.snap)} (${p.src})`, 'var(--opt, #0e7490)']);
        if (p.e5) rows.push([`EM ${p.e5.days} DTE (${dd(p.e5.exp)})`, `±${f0(p.e5.straddle)}`, p.ctr - p.e5.straddle, p.ctr + p.e5.straddle, `środek ${f0(p.ctr)}`, 'var(--opt, #0e7490)']);
        const LB = (() => { const B = (DATA[S.day].boxes || []).filter(b => b); return B.length ? B[B.length - 1] : null; })(), lpN = !cur && LB ? LB[4] : null;   // ostatnia znana cena w danych (świeca 5 min)
        h += `<div class="plb"><div class="dlt">${cur ? 'Sesja' : 'Następna sesja'} <b>${dd(p.target)}</b>${cur && hh != null ? ` · zakres sesji kasowej ${fx(ll)}–${fx(hh)} · cena ${fx(lp)}` : ''}${lpN != null ? ` · ostatnia znana cena <b>${fx(lpN)}</b> (${dd(S.day)} ${LB[0]}, koniec danych)` : ''}</div>`;
        if (!rows.length) { h += '<p class="note">Brak ATR / zrzutu opcji dla tej sesji.</p></div>'; return; }
        h += `<table class="zgt plt"><tr><th>źródło</th><th>±</th><th>dół</th><th>środek</th><th>góra</th><th></th></tr>` + rows.map(r => `<tr><td><b style="color:${r[5]}">${r[0]}</b></td><td>${r[1]}</td><td>${f0(r[2])}</td><td><b>${fx((r[2] + r[3]) / 2)}</b></td><td>${f0(r[3])}</td><td class="mut">${r[4]}</td></tr>`).join('') + `</table>`;
        // v2.5 ruch ceny w formie OHLC (doba od 23:00 i sesja kasowa) do świecy w widoku – względem PDC i ATR5
        const OH = []; if (cur) { const X = DS.ohlc(S.day, DS.cut); if (X) for (const q of [X.doba, X.rth]) if (q) OH.push(q); }   // v2.5: OHLC z DS
        if (OH.length) { const pc_ = p.pc, at_ = p.atr, pct = v => at_ ? Math.round(v / at_ * 100) + '% ATR' : '';
          h += `<table class="zgt plt"><tr><th>ruch ceny</th><th>O</th><th>H</th><th>L</th><th>C</th><th>zmiana od PDC</th><th>H od PDC</th><th>L od PDC</th><th>zakres</th></tr>` + OH.map(q => { const ch = pc_ != null ? q.c - pc_ : null, col = q.c >= q.o ? 'var(--buy)' : 'var(--sell)';
            return `<tr><td><b style="color:${col}">${q.nm}</b><br><span class="mut">${q.t0}–${q.t1} PL</span></td><td>${fx(q.o)}</td><td>${fx(q.h)}</td><td>${fx(q.l)}</td><td><b style="color:${col}">${fx(q.c)}</b></td>`
              + `<td>${ch == null ? '–' : `<b style="color:${ch >= 0 ? 'var(--buy)' : 'var(--sell)'}">${ch > 0 ? '+' : ''}${fx(ch)}</b><br><span class="mut">${pct(Math.abs(ch))}</span>`}</td>`
              + `<td>${pc_ == null ? '–' : `${q.h - pc_ > 0 ? '+' : ''}${fx(q.h - pc_)}<br><span class="mut">${pct(Math.max(0, q.h - pc_))}</span>`}</td><td>${pc_ == null ? '–' : `${fx(q.l - pc_)}<br><span class="mut">${pct(Math.max(0, pc_ - q.l))}</span>`}</td>`
              + `<td>${fx(q.h - q.l)}<br><span class="mut">${pct(q.h - q.l)}</span></td></tr>`; }).join('') + `</table>`; }
        // drabinka: pasy zakresów + rzeczywisty zakres sesji kasowej i cena (bieżąca sesja)
        const vals = rows.flatMap(r => [r[2], r[3]]).concat(cur && hh != null ? [hh, ll] : []).concat(lpN != null ? [lpN] : []).concat(OH.flatMap(q => [q.h, q.l])), lo = Math.min(...vals), hi = Math.max(...vals), pd = (hi - lo) * .06, W = 760, H = 64 + rows.length * 26 + OH.length * 22, x0 = 20, x1 = W - 20;
        const xs = v => x0 + (v - lo + pd) / (hi - lo + 2 * pd) * (x1 - x0); let g = '';
        for (let t = 0; t <= 6; t++) { const v = lo - pd + (hi - lo + 2 * pd) * t / 6; g += `<line x1="${xs(v)}" x2="${xs(v)}" y1="14" y2="${H - 18}" stroke="var(--line)"/><text x="${xs(v)}" y="${H - 4}" text-anchor="middle" font-size="10" fill="var(--mut)">${f0(v)}</text>`; }
        rows.forEach((r, q) => { const y = 22 + q * 26; g += `<rect x="${xs(r[2])}" y="${y}" width="${xs(r[3]) - xs(r[2])}" height="16" rx="3" fill="${r[5]}" opacity=".22"/><rect x="${xs(r[2])}" y="${y}" width="${xs(r[3]) - xs(r[2])}" height="16" rx="3" fill="none" stroke="${r[5]}"/><text x="${xs(r[2]) + 4}" y="${y + 12}" font-size="10.5" fill="var(--ink)">${r[0]}</text>` + (() => { const m = (r[2] + r[3]) / 2; return `<g><title>${r[0]} – środek ${fx(m)}${q === 0 && p.pc != null && /^ATR/.test(r[0]) ? ' (PDC)' : ''}</title><line x1="${xs(m)}" x2="${xs(m)}" y1="${y - 3}" y2="${y + 19}" stroke="${r[5]}" stroke-width="2.4"/><text x="${xs(m) + 4}" y="${y - 2}" font-size="9.5" font-weight="700" fill="${r[5]}">środek ${f0(m)}</text></g>`; })(); });
        OH.forEach((q, k) => { const y = 22 + rows.length * 26 + k * 22, col = q.c >= q.o ? 'var(--buy)' : 'var(--sell)', bl = Math.min(q.o, q.c), bh = Math.max(q.o, q.c);
          g += `<g><title>${q.nm}: O ${fx(q.o)} H ${fx(q.h)} L ${fx(q.l)} C ${fx(q.c)}</title><line x1="${xs(q.l)}" x2="${xs(q.h)}" y1="${y + 7}" y2="${y + 7}" stroke="${col}" stroke-width="1.6"/><line x1="${xs(q.l)}" x2="${xs(q.l)}" y1="${y + 3}" y2="${y + 11}" stroke="${col}" stroke-width="1.6"/><line x1="${xs(q.h)}" x2="${xs(q.h)}" y1="${y + 3}" y2="${y + 11}" stroke="${col}" stroke-width="1.6"/><rect x="${xs(bl)}" y="${y + 1}" width="${Math.max(2, xs(bh) - xs(bl))}" height="12" rx="2" fill="${col}" opacity=".85"/><text x="${xs(q.o)}" y="${y + 23}" text-anchor="middle" font-size="9" fill="var(--mut)">O</text><text x="${xs(q.c)}" y="${y + 23}" text-anchor="middle" font-size="9" font-weight="700" fill="${col}">C</text>${xs(q.h) > W - 170 ? `<text x="${xs(q.l) - 6}" y="${y + 11}" text-anchor="end" font-size="10.5" fill="var(--ink)">${q.nm} (OHLC)</text>` : `<text x="${xs(q.h) + 5}" y="${y + 11}" font-size="10.5" fill="var(--ink)">${q.nm} (OHLC)</text>`}</g>`; });
        if (cur && hh != null) { const y = 22 + rows.length * 26 + OH.length * 22; if (!OH.length) g += `<rect x="${xs(ll)}" y="${y}" width="${Math.max(1, xs(hh) - xs(ll))}" height="12" rx="2" fill="var(--ink)" opacity=".75"/><text x="${xs(hh) + 4}" y="${y + 10}" font-size="10.5" fill="var(--ink)">zakres sesji kasowej</text>`;
          if (lp != null) g += `<line x1="${xs(lp)}" x2="${xs(lp)}" y1="14" y2="${H - 18}" stroke="var(--hot, #d97706)" stroke-width="1.5"/><text x="${xs(lp)}" y="11" text-anchor="middle" font-size="10" font-weight="700" fill="var(--hot, #d97706)">${fx(lp)}</text>`; }
        if (lpN != null) g += `<line x1="${xs(lpN)}" x2="${xs(lpN)}" y1="14" y2="${H - 18}" stroke="var(--hot, #d97706)" stroke-width="1.5" stroke-dasharray="4 2"/><text x="${xs(lpN)}" y="11" text-anchor="middle" font-size="10" font-weight="700" fill="var(--hot, #d97706)">${fx(lpN)} (${LB[0]})</text>`;
        h += `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;margin:4px 0 10px;cursor:crosshair"${xhA({x0, x1, y0: 14, y1: H - 18, xa: lo - pd, xb: hi + pd, xf: 'p'})}>${g}</svg></div>`; });
      h += `<p class="note">ATR 5 dni = średni zakres sesji kasowej z 5 sesji (z luką od zamknięcia). EM = straddle ATM opcji SPX ze zrzutu po zamknięciu poprzedniej sesji, przeliczony na US500 (środek = SPX z parytetu + baza); EM tylko dla US500. Opis oczekiwanego zakresu, nie sygnał.</p>`;
      $('plWinPx').innerHTML = `${INST} · ${dd(S.day)}`; $('plWinB').innerHTML = h; } } }
  const O_ = DATA[S.day].opt; let optTxt = '';
  const _orec = optRec(S.day);
  if (_orec && _orec.status && _orec.status !== 'ok') { if (INST === 'US500') optTxt = `<span>Opcje DN: brak łańcucha SPX — ${_orec.reason || 'brak danych'}</span>`; }
  else if (S.opt) {
    if (O_) { 
      for (const [v, st, lab] of [[O_.emH, '', `EM +${O_.em}`], [O_.emL, '', `EM −${O_.em}`], [O_.F, '1 3', 'środek EM'], [O_.cw, '7 3', 'ściana calli'], [O_.pw, '7 3', 'ściana putów'], [O_.flip, '2 2', 'flip GEX'], [O_.gmin, '4 2 1 2', 'najgłębszy GEX'], [O_.gmax, '4 2 1 2', 'max GEX'], [O_.mp, '1 3', 'max pain']]) if (v != null) LEV.push([v, C.opt, st, `${lab} ${v.toFixed(0)}`, 'R']);
      // v1.3 linie zabezpieczeń animatorów (tools/hedge_lines.py): ruch o ± EM 1 DTE z każdej ceny startowej; konwencja pozycji jak w GEX (założenie)
      if (O_.asym != null) LEV.push([O_.asym, C.sell, '6 2 1 2', `linia asymetrii ${O_.asym.toFixed(0)} – pod nią spadek o EM dobijany sprzedażą animatorów`, 'R']);
      if (O_.sqz != null) LEV.push([O_.sqz, C.buy, '6 2 1 2', `linia squeeze ${O_.sqz.toFixed(0)} – pod nią wzrost o EM podbijany kupnem animatorów`, 'R']);
      const off = [O_.emH, O_.emL, O_.cw, O_.pw, O_.flip].filter(v => v != null && (v > hi || v < lo)).length;
      optTxt = `<span>Opcje DN (zrzut ${O_.snap}${O_.window ? `, okno ~115 pkt` : ''}${O_.gex != null ? `, net GEX ${O_.gex > 0 ? '+' : ''}${O_.gex} (jednostki łańcucha, tylko okno)` : (O_.window ? '' : ' – EM z łańcucha, bez GEX i ścian')})${off ? `: ${off} poziomów poza zakresem wykresu` : ''}${O_.window_note ? ` · ${O_.window_note}` : ''}</span>`;
      if (O_.hl) { const h = O_.hl, f2 = v => (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ','), zone = LP_ => O_.asym == null ? '' : LP_ < (O_.sqz ?? -1e9) ? 'pod linią squeeze: spadki dobijane, wzrosty podbijane – ruchy się wydłużają' : LP_ < O_.asym ? 'między liniami: spadki dobijane, wzrosty gaszone' : 'nad linią asymetrii: spadki i wzrosty gaszone (dodatnia gamma)';
        optTxt += `<span title="Ile SPX musieliby kupić (+) / sprzedać (−) animatorzy, gdyby cena przeszła ± EM 1 DTE (${h.m} pkt) od środka ${(h.F + h.base).toFixed(0)}: spadek ${f2(h.f_dn)} mld $, wzrost ${f2(h.f_up)} mld $. Linia asymetrii = cena startowa, pod którą przy spadku animatorzy sprzedają (dobijają); linia squeeze = pod którą przy wzroście kupują (podbijają). Konwencja pozycji jak w GEX (kupione calle, sprzedane puty) – założenie. Status: opis, test na historii Option Edge.">Zabezpieczenia animatorów: asymetria <b style="color:${C.sell}">${O_.asym != null ? O_.asym.toFixed(0) : '–'}</b> · squeeze <b style="color:${C.buy}">${O_.sqz != null ? O_.sqz.toFixed(0) : '–'}</b> · cena ${zone(cols[cols.length - 1].C)} <span class="st stk">opis</span></span>`; } }
    else optTxt = DATA[S.day].opt0 ? '' : INST === 'US500' ? '<span>Opcje DN: brak zrzutu łańcucha SPX dla tej sesji</span>' : '<span>Opcje DN: tylko dla US500</span>';
    // v1.6 opcje w czasie (tools/opt_0dte.py): przed sesją kasową poziomy z łańcucha 1 DTE z zamknięcia poprzedniej sesji, od otwarcia – zrzuty 0 DTE co 15 min
    const O0 = DATA[S.day].opt0;
    if (O0 && cols.length) {
      const xOf = t => { const m = mmS(t), i = cols.findIndex(c => mmS(String(c.t).slice(0, 5)) >= m); return i < 0 ? null : i * CW; };
      const r0b = D.boxes.find(b => b && b[9] === 1), tR = O0.steps.length ? O0.steps[0].t : (r0b ? r0b[0] : null), xR = tR ? (xOf(tR) ?? cols.length * CW) : cols.length * CW;
      const ST0 = {emH: [C.opt, '', 'EM'], emL: [C.opt, '', 'EM'], F: [C.opt, '1 3', 'środek EM'], cw: [C.opt, '7 3', 'ściana calli (OI)'], pw: [C.opt, '7 3', 'ściana putów (OI)'], gmax: [C.opt, '4 2 1 2', 'max GEX'],
        vc: [C.buy, '2 2', 'najaktywniejszy call (wol.)'], vp: [C.sell, '2 2', 'najaktywniejszy put (wol.)'], zero: [C.ink, '6 2', 'linia zera γ×δ'], tc1: [C.buy, '1 2', 'top call γ×δ'], tp1: [C.sell, '1 2', 'top put γ×δ']};
      const seg = (v, x1, x2, key, lab, tip) => { if (v == null || v < lo || v > hi || x2 <= x1) return; const [col, dash] = ST0[key];
        ov.push(`<g><title>${tip}</title><line x1="${x1}" x2="${x2}" y1="${y(v)}" y2="${y(v)}" stroke="${col}" stroke-width="${key === 'zero' ? 1.8 : 1.5}" ${dash ? `stroke-dasharray="${dash}"` : ''} opacity=".9"/></g>`);
        if (lab) ov.push(`<text x="${x1 + 3}" y="${y(v) - 3}" font-size="9" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${lab}</text>`); };
      const P0 = O0.pre;
      if (P0) for (const k of ['emH', 'emL', 'F', 'cw', 'pw', 'gmax']) seg(P0[k], 0, xR, k, `${ST0[k][2]}${k === 'emH' ? ' +' + P0.em : k === 'emL' ? ' −' + P0.em : ''} ${P0[k] != null ? P0[k].toFixed(0) : ''} · 1 DTE`, `${ST0[k][2]} ${P0[k]} – ${P0.src}`);
      O0.steps.forEach((q, i) => { const x1 = xOf(q.t); if (x1 == null) return; const nx = O0.steps[i + 1], x2 = nx ? (xOf(nx.t) ?? cols.length * CW) : cols.length * CW, pq = O0.steps[i - 1] || {};
        for (const k of ['emH', 'emL', 'cw', 'pw', 'vc', 'vp', 'zero', 'tc1', 'tp1']) { if (q[k] == null) continue;
          const lab = (k === 'emH' || k === 'emL') ? (i === 0 ? `${k === 'emH' ? '+' : '−'}1σ 0 DTE do zamkn.` : '') : (pq[k] !== q[k] ? `${ST0[k][2]} ${q[k].toFixed(0)}` : '');
          seg(q[k], x1, x2, k, lab, `${q.t} PL · 0 DTE: ${ST0[k][2]} ${q[k]}${k === 'emH' || k === 'emL' ? ` (cena SPX→US500 ${q.S} ± ${q.em} – 1σ do zamknięcia z IV ATM)` : ''}`); } });
      if (xR > 0 && xR < cols.length * CW) ov.push(`<line x1="${xR}" x2="${xR}" y1="0" y2="${H}" stroke="${C.opt}" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/><text x="${xR + 3}" y="12" font-size="9.5" font-weight="700" fill="${C.opt}">0 DTE od ${tR}</text>`);
      optTxt += `<span title="${O0.note}">Opcje w czasie: przed sesją 1 DTE (${P0 ? P0.src : '–'}; EM ±${P0 ? P0.em : '–'}), od ${tR} zrzuty 0 DTE co 15 min (${O0.steps.length}) · baza US500 − SPX ${O0.basis}</span>`;
    }
  }
  // waga poziomu = ile poziomów z różnych grup leży blisko (± max(2 kroki, 4% ATR5)): poziomy dnia, naked, opcje, VA dzienna z końca widoku; ATR5 nie liczy się
  const lcN = cols[cols.length - 1], TOLW = Math.max(2 * TK, ATRB && ATRB.atr ? .04 * ATRB.atr : 0);
  const grp = lab => /^n(POC|VAH|VAL)/.test(lab) ? 'naked' : /^(EM|środek|ściana|flip|najgł)/.test(lab) ? 'opcje' : /^IB/.test(lab) ? 'IB' : /^(ON)/.test(lab) ? 'noc' : /^PD/.test(lab) ? 'D-1' : /^VA dz/.test(lab) ? 'VA' : 'inne';
  const POOL = LEV.filter(L => !/^ATR5/.test(L[3])).map(L => ({v: +L[0], lab: L[3].replace(/ → test.*$/, ''), g: grp(L[3])}));
  if (S.va && lcN.vah != null) POOL.push({v: lcN.vah, lab: 'VAH dzienna', g: 'VA'}, {v: lcN.poc, lab: 'POC dzienny', g: 'VA'}, {v: lcN.val, lab: 'VAL dzienna', g: 'VA'});
  const WGT = v => { const nb = POOL.filter(q => Math.abs(q.v - v) <= TOLW); const gs = new Set(nb.map(q => q.g)); return {w: gs.size, nb}; };
  // v2.5 siatka R: wejście, SL, 1R / 1,6R / 2R / 3R; przy każdej linii najbliższy poziom z puli (poziomy dnia, naked, opcje, VA dzienna) i koszt spreadu w R
  { const box = $('rgWin'); box.hidden = !S.rgw;
    if (S.rgw) { const R = rgS(), e = R.e, sl = R.sl, out = $('rgOut');
      if (e == null || sl == null || e === sl) { out.innerHTML = `<p class="note">Wpisz wejście i SL albo użyj „klik” i kliknij cenę na wykresie${RGPICK ? ` – <b>teraz kliknij ${RGPICK === 'e' ? 'wejście' : 'SL'}</b>` : ''}. Kierunek ustawia się sam z położenia SL.</p>`; $('rgWinPx').textContent = ''; }
      else { const dir = sl < e ? 1 : -1, r1 = Math.abs(e - sl), cst = R.c || 0, lcp = cols[cols.length - 1].C, now = (lcp - e) * dir / r1;
        if (R.dir !== dir) R.dir = dir;
        const lv = [['SL', sl, -1], ['wejście', e, 0], ['1R', e + dir * r1, 1], ['1,6R', e + dir * 1.6 * r1, 1.6], ['2R', e + dir * 2 * r1, 2], ['3R', e + dir * 3 * r1, 3]];
        const pool = POOL.concat(S.va ? [] : (lcN.vah != null ? [{v: lcN.vah, lab: 'VAH dzienna'}, {v: lcN.poc, lab: 'POC dzienny'}, {v: lcN.val, lab: 'VAL dzienna'}] : []));
        const near = v => { let b = null; for (const q of pool) if (Number.isFinite(q.v) && (!b || Math.abs(q.v - v) < Math.abs(b.v - v))) b = q; return b; };
        const rows = lv.map(([n, v, k]) => { const q = near(v), d = q ? q.v - v : null, inR = d != null ? Math.abs(d) / r1 : null;
          if (v >= lo && v <= hi) { const col = k < 0 ? C.sell : k === 0 ? C.ink : C.buy;
            ov.push(`<g><title>${n}: ${PXF(v)}${q ? ` · najbliższy poziom: ${q.lab} ${PXF(q.v)} (${d > 0 ? '+' : ''}${PXF(d)} pkt)` : ''}</title><line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="${col}" stroke-width="${k === 0 ? 2 : 1.6}" stroke-dasharray="${k > 0 ? '6 3' : k < 0 ? '2 2' : ''}" opacity=".95"/></g>`);
            olab.push(`<text x="${W - 6}" y="${y(v) - 3}" text-anchor="end" font-size="10.5" font-weight="800" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${n} ${PXF(v)}${q && inR <= .35 ? ` ≈ ${q.lab}` : ''}</text>`); }
          return `<tr><td>${n}</td><td>${PXF(v)}</td><td style="font-family:inherit;text-align:left">${q ? q.lab : '–'}</td><td>${q ? PXF(q.v) : ''}</td><td>${d != null ? (d > 0 ? '+' : '') + PXF(d) : ''}</td><td>${inR != null ? (inR <= .35 ? '<b>' : '') + inR.toFixed(2).replace('.', ',') + 'R' + (inR <= .35 ? '</b>' : '') : ''}</td></tr>`; }).join('');
        $('rgWinPx').textContent = `${dir > 0 ? 'long' : 'short'} · 1R = ${PXF(r1)} pkt · teraz ${now >= 0 ? '+' : ''}${now.toFixed(2).replace('.', ',')}R`;
        out.innerHTML = `<table><tr><th>linia</th><th>cena</th><th>najbliższy poziom</th><th>poziom</th><th>różnica</th><th>w R</th></tr>${rows}</table>` +
          `<p class="note">Koszt spreadu ${cst ? PXF(cst) + ' pkt = <b>' + (cst / r1).toFixed(3).replace('.', ',') + 'R</b> na transakcji' : '– wpisz spread'}; próg opłacalności (bez innych kosztów): TP 2R ≥ ${((1 + cst / r1) / 3 * 100).toFixed(0)}% trafień, 3R ≥ ${((1 + cst / r1) / 4 * 100).toFixed(0)}%. Pogrubione: poziom w ±0,35R od linii. Teraz = zamknięcie ostatniej świecy w widoku (${PXF(lcp)}). Pomiar, nie rekomendacja.</p>`; } } }
  // v2.5 linie trendu (research/trendy/linie.py): punkty zwrotne = fraktal n/n (M1 5, M5 3, wyżej 2); linia przez dwa szczyty (drugi niższy) albo dwa dołki (drugi wyższy),
  // ważna do pierwszego ZAMKNIĘCIA za linią; dotknięcie = punkt zwrotny w ±0,15 × mediana zakresu świecy; główna = aktywna z największą liczbą dotknięć, lokalna = z punktów ostatnich ~3 h.
  // Test 20.11 (11 indeksów, M1–H1): po dotknięciu trzymają o 2–8 pp rzadziej niż pozioma linia na tej cenie; przebicie z wolumenem ≥ 1,5× średniej kontynuuje rzadziej (43% vs 51% kontrola, M5) – obserwacja.
  if (S.tln && cols.length > 12) {
    const n = {M1: 5, M5: 3}[S.tf] || 2, rec = {M1: 150, M5: 36, M15: 12, M30: 6}[S.tf] || null, N = cols.length;
    const Hh = cols.map(c => c.H), Ll = cols.map(c => c.L), Cc = cols.map(c => c.C), rs = cols.map(c => c.H - c.L).sort((a, b) => a - b), tolT = .15 * rs[Math.floor(rs.length / 2)];
    const piv = hi => { const v = hi ? Hh : Ll, P = []; for (let i = n; i < N - n; i++) { let ok = true; for (let k = i - n; k <= i + n && ok; k++) { if (k === i) continue; if (hi ? (k < i ? v[k] >= v[i] : v[k] > v[i]) : (k < i ? v[k] <= v[i] : v[k] < v[i])) ok = false; } if (ok) P.push(i); } return P; };
    const find = (hi, recent) => { const P = piv(hi), v = hi ? Hh : Ll; let best = null, last = null;
      for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) { const i = P[a], j = P[b]; if (recent && i < N - recent) continue; if (hi ? !(v[j] < v[i]) : !(v[j] > v[i])) continue;
        const sl = (v[j] - v[i]) / (j - i); let brk = null; for (let k = i; k < N; k++) { const L = v[i] + sl * (k - i); if (hi ? Cc[k] > L + 1e-9 : Cc[k] < L - 1e-9) { brk = k; break; } }
        if (brk != null && brk <= j) continue; const end = brk ?? N - 1; let t = 0; for (const p of P) if (p >= i && p <= end && Math.abs(v[p] - (v[i] + sl * (p - i))) <= tolT) t++;
        const r = {i, j, sl, v0: v[i], brk, t, span: end - i};
        if (brk == null) { if (!best || t > best.t || (t === best.t && r.span > best.span)) best = r; } else if (t >= 3 && (!last || brk > last.brk || (brk === last.brk && t > last.t))) last = r; }
      return {best, last}; };
    const xc = i => i * CW + CW / 2, vavg = k => { const a = cols.slice(Math.max(0, k - 12), k).map(c => c.v || 0); return a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0; };
    for (const hi of [true, false]) { const col = hi ? C.buy : C.sell, nm = hi ? 'spadkowa' : 'wzrostowa', {best, last} = find(hi, null), loc = rec ? find(hi, rec).best : null;
      const ln = (r, kind) => { const e = kind === 'brk' ? r.brk : N - 1, y0 = r.v0, y1 = r.v0 + r.sl * (e - r.i), dash = kind === 'main' ? '' : kind === 'loc' ? '6 3' : '3 3';
        let extra = '', tip = `${kind === 'main' ? 'Główna' : kind === 'loc' ? 'Lokalna' : 'Ostatnia przebita'} linia ${nm}: ${r.t} dotkn., od ${cols[r.i].t} (${PXF(r.v0)}), teraz ${PXF(y1)}`;
        if (kind === 'brk') { const c = cols[r.brk], vr = vavg(r.brk) ? (c.v || 0) / vavg(r.brk) : null, dp = c.v ? c.d / c.v * 100 * (hi ? 1 : -1) : null;
          const fade = vr != null && vr >= 1.5; extra = `<path d="M${xc(e) - 5} ${y(y1) - 5}l10 10m0 -10l-10 10" stroke="${col}" stroke-width="2"/><text x="${xc(e) + 7}" y="${y(y1) + (hi ? -6 : 14)}" font-size="9.5" font-weight="700" fill="${fade ? C.hot : col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">✕ ${c.t}${vr != null ? ` · wol ×${vr.toFixed(1).replace('.', ',')}` : ''}${dp != null ? ` · Δ ${dp > 0 ? '+' : ''}${dp.toFixed(0)}% w stronę` : ''}${fade ? ' · wysoki wol.: częściej cofa' : ''}</text>`;
          tip += ` · przebita ${c.t}: wolumen ×${vr != null ? vr.toFixed(2) : '–'} średniej 12 świec, delta ${dp != null ? dp.toFixed(0) + '%' : '–'} w kierunku przebicia. Test 20.11: przebicie z wolumenem ≥ 1,5× kontynuuje rzadziej (M5 43% vs 51% losowo, M15 44% vs 53%); delta zgodna nic nie dodaje – obserwacja.`; }
        ov.push(`<g opacity="${kind === 'brk' ? .8 : 1}"><title>${tip}. Status: bez przewagi jako opór/wsparcie (trzyma o 2–8 pp rzadziej niż poziom poziomy).</title><line x1="${xc(r.i)}" x2="${xc(e)}" y1="${y(y0)}" y2="${y(y1)}" stroke="${col}" stroke-width="${kind === 'main' ? 2.4 : 1.6}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>${extra}${kind !== 'brk' ? `<text x="${xc(e) - 4}" y="${y(y1) + (hi ? -5 : 13)}" text-anchor="end" font-size="9.5" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${kind === 'loc' ? 'lokalna ' : ''}${nm} · ${r.t} dotkn.</text>` : ''}</g>`); };
      if (best) ln(best, 'main'); if (loc && !(best && loc.i === best.i && loc.j === best.j)) ln(loc, 'loc'); if (last) ln(last, 'brk'); } }
  // v2.5 powrót nad VAL dnia (Europa 08:00–15:30 PL, M5): zamknięcie pod rozwijającym się VAL, potem zamknięcie nad VAL z poprzedniej świecy – pierwszy sygnał w sesji (research/partia1/setup_tomek_2011b.py)
  if (S.vlr) { const B = D.boxes; let below = false, sig = null;
    for (let k = 1; k < B.length && k <= (cols[cols.length - 1].last ?? 1e9); k++) { const b = B[k], vp = B[k - 1] && B[k - 1][7]; if (!b || vp == null) continue;
      if (b[4] < vp) { below = true; continue; } const st = mmS(b[0]); if (below && b[4] > vp && st >= 540 && st < 990) { sig = {k, val: vp, t: b[0], c: b[4]}; break; } }
    if (sig) { const ci = cols.findIndex(c => c.idx === sig.k || (c.parts && c.parts.some(p => p.idx === sig.k)) || (c.last >= sig.k && (c.idx ?? c.last) <= sig.k));
      if (ci >= 0) { const x = ci * CW + CW / 2, yy = y(cols[ci].L) + 14;
        ov.push(`<g><title>Powrót nad VAL dnia ${sig.t} PL: zamknięcie ${PXF(sig.c)} nad VAL ${PXF(sig.val)} po wcześniejszym zamknięciu pod VAL. Test 20.11 (limit long na VAL, SL 0,06 × zakres 5 sesji, okno Europa): indeksy +0,16…+0,42R zależnie od TP (n 97, 20 sesji), kontrola −0,04…−0,36; US500 n 8. Status: obserwacja. Opis, nie sygnał.</title><path d="M${x} ${yy - 9}l6 9h-12z" fill="${C.buy}"/><line x1="${Math.max(0, x - 3 * CW)}" x2="${Math.min(W, x + 8 * CW)}" y1="${y(sig.val)}" y2="${y(sig.val)}" stroke="${C.buy}" stroke-width="1.4" stroke-dasharray="3 2"/><text x="${x + 8}" y="${yy}" font-size="9.5" font-weight="700" fill="${C.buy}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">VAL ↑ ${PXF(sig.val)} · obserwacja</text></g>`); } } }
  { const A_ = alChartOverlay(y, lo, hi, W, C); ov.push(...A_.ov); olab.push(...A_.lab); }   // v2.24 strefy alertów (przełącznik)
  for (const [v, col, dash, lab, side, endX] of LEV) {
    if (v < lo || v > hi) continue; const xe = endX ?? W;
    const wg = /^ATR5/.test(lab) ? {w: 1, nb: []} : WGT(+v), sw = wg.w >= 3 ? 3.4 : wg.w === 2 ? 2.4 : 1.5;
    const wt = wg.w >= 2 ? ` · waga ${wg.w} – zbieżne w ±${TOLW.toFixed(DEC)}: ${wg.nb.map(q => q.lab + ' ' + q.v.toFixed(DEC)).join(', ')}` : '';
    ov.push(`<g><title>${lab}: ${(+v).toFixed(2)}${wt}</title><line x1="0" x2="${xe}" y1="${y(v)}" y2="${y(v)}" stroke="${col}" stroke-width="${sw}" ${dash ? `stroke-dasharray="${dash}"` : ''}/></g>`);
    if (wg.w >= 2) WLAB.add(lab);
    if (endX != null && endX < W) ov.push(`<g><title>${lab}: przebity – po zakończeniu sesji znika</title><line x1="${endX}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="${C.mut}" stroke-width="1" stroke-dasharray="1 4"/><text x="${endX + 4}" y="${y(v) - 3}" font-size="9" font-weight="700" fill="${C.mut}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">✕ przebity</text></g>`);
    olab.push(`<text x="${side === 'R' ? 150 : 4}" y="${y(v) - 3}" font-size="${wg.w >= 3 ? 11 : 9.5}" font-weight="${wg.w >= 2 ? 900 : 700}" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${wg.w >= 2 ? '★'.repeat(Math.min(wg.w, 5)) + ' ' : ''}${lab}${wg.w >= 2 ? ` · waga ${wg.w}` : ''}</text>`);
  }
  // VWAP z pasmami ±1σ, ±2σ (z footprintu: cena × wolumen na poziomach)
  let vwTxt = '', VWP = null;
  if (S.vw !== 'off') {
    const n = D.boxes.length, pv = new Float64Array(n), vv = new Float64Array(n), p2 = new Float64Array(n);
    for (const [i, p, bid, ask] of D.cells) { const v = bid + ask; pv[i] += p * v; vv[i] += v; p2[i] += p * p * v; }
    const a = S.vw === 'rth' ? firstR_ : S.vw === 'day' ? 0 : (S.vwA && S.vwA.day === S.day ? S.vwA.idx : null);
    if (a == null || a < 0) vwTxt = S.vw === 'anchor' ? '<span>VWAP: kliknij świecę na wykresie, od której ma się liczyć</span>' : '';
    else {
      let cp = 0, cv = 0, c2 = 0, j = a; const pts = [];
      cols.forEach((c, i) => { while (j <= c.last && j < n) { cp += pv[j]; cv += vv[j]; c2 += p2[j]; j++; } if (c.last < a || cv <= 0) { pts.push(null); return; } const m = cp / cv, sd = Math.sqrt(Math.max(c2 / cv - m * m, 0)); pts.push([m, sd]); });
      const path = f => { let d = '', open = false; pts.forEach((q, i) => { if (!q) { open = false; return; } const yy = y(f(q)); d += `${open ? 'L' : 'M'}${i * CW},${yy}H${(i + 1) * CW}`; open = true; }); return d; };
      for (const [k, w, dash, op] of [[2, 1, '2 3', .6], [1, 1.2, '5 3', .8], [-1, 1.2, '5 3', .8], [-2, 1, '2 3', .6]]) ov.push(`<path d="${path(q => q[0] + k * q[1])}" fill="none" stroke="${C.vwap}" stroke-width="${w}" stroke-dasharray="${dash}" opacity="${op}"/>`);
      ov.push(`<path d="${path(q => q[0])}" fill="none" stroke="${C.vwap}" stroke-width="2.6"/>`);
      VWP = pts; const lq = pts.filter(Boolean).pop();
      if (lq) { for (const [k, lab] of [[0, 'VWAP'], [1, '+1σ'], [-1, '−1σ'], [2, '+2σ'], [-2, '−2σ']]) ov.push(`<text x="${cols.length * CW + 2}" y="${y(lq[0] + k * lq[1]) + 3.5}" font-size="9.5" font-weight="700" fill="${C.vwap}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${lab} ${(lq[0] + k * lq[1]).toFixed(1)}</text>`);
        vwTxt = `<span>VWAP ${S.vw === 'rth' ? 'sesji kasowej' : S.vw === 'day' ? 'doby' : 'od ' + D.boxes[a][0]}: <b>${PXF(lq[0])}</b> (σ ${PXF(lq[1])} pkt)</span>`; }
      if (S.vw === 'anchor') ov.push(`<line x1="${cols.findIndex(c => c.last >= a) * CW}" x2="${cols.findIndex(c => c.last >= a) * CW}" y1="${HEAD}" y2="${HEAD + H}" stroke="${C.vwap}" stroke-width="1.5" stroke-dasharray="3 3"/>`);
    }
  }
  // wyczerpanie i absorpcja na skrajach świecy
  let nW = 0, nA = 0;
  if (S.ea && !M1) cols.forEach((c, i) => {
    const ks = [...c.lv.keys()].sort((a, b) => a - b); if (ks.length < 4 || !c.v) return;
    const top = ks[ks.length - 1], bot = ks[0], rng_ = c.H - c.L || 1, cpos = (c.C - c.L) / rng_, x0 = i * CW;
    const mark = (k, side, typ, txt) => { ev(i, typ === 'W' ? 'Wyczerpanie' : 'Absorpcja', -side, txt.replace(/^(Wyczerpanie|Absorpcja) /, '').replace(` ${c.t}`, '')); const yy = side > 0 ? y(k + bin) - 2 : y(k) + 2, col = side > 0 ? C.sell : C.buy;   // na szczycie (kupujący wyczerpani / wchłonięci) czerwony, na dołku zielony
      o.push(`<g><title>${txt}</title><rect x="${x0 + CW - 20}" y="${side > 0 ? yy - 12 : yy}" width="16" height="12" rx="2" fill="${col}"/><text x="${x0 + CW - 12}" y="${side > 0 ? yy - 3 : yy + 9}" text-anchor="middle" font-size="9" font-weight="700" fill="${css('--panel')}">${typ}</text></g>`); };
    // wyczerpanie: skrajny poziom ma ≤ 5% wolumenu POC świecy, strona agresywna na nim ≤ max(2, 2% POC), a poziom obok ma ≥ 3× więcej wolumenu (urwany handel)
    const zt = c.lv.get(top), zb = c.lv.get(bot);
    const n2t = c.lv.get(ks[ks.length - 2]).v, n2b = c.lv.get(ks[1]).v, lim = Math.max(2, .02 * c.vmax);
    if (zt.v <= .05 * c.vmax && zt.ask <= lim && n2t >= 3 * Math.max(zt.v, 1)) { nW++; mark(top, 1, 'W', `Wyczerpanie kupna na szczycie ${c.t}: poziom ${top}, bid ${zt.bid} × ask ${zt.ask} (POC świecy ${c.vmax})`); }
    if (zb.v <= .05 * c.vmax && zb.bid <= lim && n2b >= 3 * Math.max(zb.v, 1)) { nW++; mark(bot, -1, 'W', `Wyczerpanie sprzedaży na dołku ${c.t}: poziom ${bot}, bid ${zb.bid} × ask ${zb.ask} (POC świecy ${c.vmax})`); }
    // absorpcja: dwa skrajne poziomy mają ≥ 25% wolumenu świecy, delta na nich w stronę skraju (≥ 15% ich wolumenu), a zamknięcie w przeciwnej połowie świecy
    // absorpcja: w górnych (dolnych) 30% zakresu świecy jest ≥ 30% jej wolumenu, delta tam w stronę skraju (≥ 15% wolumenu pasma), a świeca zamyka się w przeciwnej połowie
    const band = up => { let v = 0, d = 0; for (const [k, z] of c.lv) if (up ? k + bin / 2 >= c.L + .7 * rng_ : k + bin / 2 <= c.L + .3 * rng_) { v += z.v; d += z.d; } return {v, d}; };
    const T = band(true), Bm = band(false);
    if (T.v >= .3 * c.v && T.d >= .15 * T.v && cpos < .5) { nA++; mark(top, 1, 'A', `Absorpcja kupna przy szczycie ${c.t}: górne 30% świecy ${fmt(T.v)} kontr. (${Math.round(T.v / c.v * 100)}% wolumenu), Δ ${T.d > 0 ? '+' : ''}${T.d}, zamknięcie w dolnej połowie`); }
    if (Bm.v >= .3 * c.v && Bm.d <= -.15 * Bm.v && cpos > .5) { nA++; mark(bot, -1, 'A', `Absorpcja sprzedaży przy dołku ${c.t}: dolne 30% świecy ${fmt(Bm.v)} kontr. (${Math.round(Bm.v / c.v * 100)}% wolumenu), Δ ${Bm.d}, zamknięcie w górnej połowie`); }
  });
  // uwięzieni traderzy (UT): w świecy i silne kupno przy szczycie – ≥ 2 poziomy w górnych 40% zakresu z ask ≥ 2 × bid i ask ≥ 10,
  // razem ≥ 15% wolumenu świecy – a w ciągu 3 kolejnych świec zamknięcie poniżej całej tej strefy (lustrzanie: sprzedaż przy dołku, zamknięcie nad strefą)
  let nUT = 0;
  if (S.trap !== false && !M1) cols.forEach((c, i) => {
    const ks = [...c.lv.keys()].sort((a, b) => a - b); if (ks.length < 3 || !c.v) return; const rng_ = c.H - c.L || 1;
    for (const side of [1, -1]) {
      const Z = ks.filter(k => { const z = c.lv.get(k), mid = k + bin / 2, inBand = side > 0 ? mid >= c.L + .6 * rng_ : mid <= c.L + .4 * rng_, agg = side > 0 ? z.ask : z.bid, opp = side > 0 ? z.bid : z.ask;
        return inBand && agg >= 10 && agg >= 2 * Math.max(opp, 1); });
      if (Z.length < 2) continue;
      const zlo = Math.min(...Z), zhi = Math.max(...Z) + bin, aggV = Z.reduce((a, k) => a + (side > 0 ? c.lv.get(k).ask : c.lv.get(k).bid), 0);
      if (Z.reduce((a, k) => a + c.lv.get(k).v, 0) < .15 * c.v) continue;
      let j = null; for (let q = i + 1; q <= Math.min(cols.length - 1, i + 3); q++) if (side > 0 ? cols[q].C < zlo : cols[q].C > zhi) { j = q; break; }
      if (j == null) continue;
      nUT++; const who = side > 0 ? 'kupujący' : 'sprzedający', col = side > 0 ? C.sell : C.buy;
      ev(j, 'Uwięzieni traderzy', -side, `uwięzieni ${who}: ${side > 0 ? 'kupno przy szczycie' : 'sprzedaż przy dołku'} świecy ${c.t} (${zlo}–${zhi}, ${side > 0 ? 'ask' : 'bid'} ${fmt(aggV)}), zamknięcie ${cols[j].t} ${side > 0 ? 'poniżej' : 'powyżej'} strefy (${cols[j].C})`, [zlo, zhi]);
      const x0 = i * CW + 2, x1 = j * CW + CW - 2;
      o.push(`<g><title>Uwięzieni ${who} – ${side > 0 ? 'silne kupno przy szczycie' : 'silna sprzedaż przy dołku'} świecy ${c.t}: poziomy ${zlo}–${zhi}, ${side > 0 ? 'ask' : 'bid'} ${fmt(aggV)} (${Math.round(Z.reduce((a, k) => a + c.lv.get(k).v, 0) / c.v * 100)}% wolumenu świecy); świeca ${cols[j].t} zamknęła się ${side > 0 ? 'poniżej' : 'powyżej'} całej strefy (${cols[j].C}). Test na 14 rynkach (2317 przypadków): bez przewagi – opis, nie sygnał.</title><rect x="${x0}" y="${y(zhi)}" width="${x1 - x0}" height="${Math.max(3, y(zlo) - y(zhi))}" fill="${col}" fill-opacity=".1" stroke="${col}" stroke-width="1.5" stroke-dasharray="3 2" rx="2"/><rect x="${x1 - 22}" y="${side > 0 ? y(zhi) - 14 : y(zlo) + 2}" width="22" height="12" rx="2" fill="${col}"/><text x="${x1 - 11}" y="${side > 0 ? y(zhi) - 5 : y(zlo) + 11}" text-anchor="middle" font-size="9" font-weight="700" fill="${css('--panel')}">UT</text></g>`);
    }
  });
  // nieefektywna agresja przy ★★ (v1.2, obserwacja z research/efektywnosc): okno 30 min (6 świec 5 min), delta ≥ 10% wolumenu w jedną stronę, cena w oknie w miejscu lub przeciwnie,
  // a przy cenie zamknięcia (± 0,25 ATR M5) leżą poziomy z ≥ 2 grup: D-1 (PDH/PDL/PDC), noc, IB, D-1 VA, VA dzienna, VWAP sesji kasowej. Definicja jak w teście – liczona zawsze na świecach 5 min.
  let nIA = 0;
  if (!M1 && INST !== 'VIX') { const B = D.boxes, n = B.length, last = Math.min(n - 1, Number.isFinite(RL) ? RL : n - 1), W = 6, dl = new Float64Array(n), vo = new Float64Array(n), pv = new Float64Array(n);
    for (const [i, p, bid, ask] of D.cells) { dl[i] += ask - bid; vo[i] += bid + ask; pv[i] += p * (bid + ask); }
    const rg = B.map(b => b ? b[2] - b[3] : NaN), atrM = B.map((_, i) => { const s = rg.slice(Math.max(0, i - 20), i).filter(Number.isFinite); return s.length >= 6 ? s.reduce((a, x) => a + x, 0) / s.length : NaN; });
    const rth = B.map((b, i) => b && b[9] ? i : -1).filter(i => i >= 0), fr = rth.length ? rth[0] : null, LV = [];
    { const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day), P = j > 0 ? DATA[ds[j - 1]] : null;
      if (P) { const pr = P.boxes.filter(b => b && b[9]); if (pr.length) LV.push(['D-1', Math.max(...pr.map(b => b[2])), 0], ['D-1', Math.min(...pr.map(b => b[3])), 0], ['D-1', pr[pr.length - 1][4], 0]);
        const S_ = new Set(P.boxes.map((b, i) => b && b[9] ? i : -1).filter(i => i >= 0)), m = new Map();
        for (const [i, p, bd, ak] of P.cells) if (S_.has(i)) { const k = Q(Math.floor(p / TK + 1e-9) * TK); m.set(k, (m.get(k) || 0) + bd + ak); }
        if (m.size) { const ks = [...m.keys()].sort((a, b) => a - b), vs = ks.map(k => m.get(k)), tot = vs.reduce((a, b) => a + b, 0); let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, ac = vs[pi];
          while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; }
          LV.push(['D-1 VA', ks[a1] + TK, 0], ['D-1 VA', ks[pi] + TK / 2, 0], ['D-1 VA', ks[a0], 0]); } } }
    if (fr) { LV.push(['noc', Math.max(...B.slice(0, fr).map(b => b[2])), fr], ['noc', Math.min(...B.slice(0, fr).map(b => b[3])), fr]); }
    { const ib = ibIdx(B, Infinity); if (ib) LV.push(['IB', Math.max(...ib.map(i => B[i][2])), ib[ib.length - 1] + 1], ['IB', Math.min(...ib.map(i => B[i][3])), ib[ib.length - 1] + 1]); }
    const vw = new Float64Array(n).fill(NaN); if (fr != null) { let a = 0, b = 0; for (let i = fr; i < n; i++) { a += pv[i]; b += vo[i]; vw[i] = b > 0 ? a / b : NaN; } }
    const grpAt = i => { const tol = .25 * atrM[i], x0 = B[i][4], g = new Map(); for (const [nm, x, st] of LV) if (i >= st && Math.abs(x - x0) <= tol) g.set(nm, x);
      for (const x of [B[i][5], B[i][6], B[i][7]]) if (x != null && Math.abs(x - x0) <= tol) g.set('VA dzienna', x);
      if (Number.isFinite(vw[i]) && Math.abs(vw[i] - x0) <= tol) g.set('VWAP', vw[i]); return g; };
    const nxt = {k: -1, s: -1};
    for (let i = W; i <= last; i++) { if (!B[i] || !B[i - W] || !(atrM[i] > 0)) continue; let V = 0, Dl = 0; for (let q = i - W + 1; q <= i; q++) { V += vo[q]; Dl += dl[q]; } if (V <= 0) continue;
      const r = Dl / V, mv = (B[i][4] - B[i - W][4]) / atrM[i], key = r >= .10 && mv <= 0 ? 'k' : r <= -.10 && mv >= 0 ? 's' : null;
      if (!key || i < nxt[key]) continue; nxt[key] = i + W;   // bez nakładania, jak w teście (licznik okien niezależny od wagi)
      const g = grpAt(i); if (g.size < 2) continue;
      const ci = cols.findIndex(c => c.last >= i); if (ci < 0) continue; { const c0 = cols[ci], st = c0.parts && c0.parts.length ? c0.parts[0].idx : c0.idx; if (st != null && st > i) continue; } nIA++;
      ev(ci, 'Nieefektywna agresja', key === 'k' ? -1 : 1, `${key === 'k' ? 'kupno' : 'sprzedaż'} bez ruchu ceny (30 min do ${B[i][0]}): Δ ${fmt(Dl, 1)} = ${(r * 100).toFixed(0)}% wolumenu, cena ${mv >= 0 ? '+' : '−'}${Math.abs(mv).toFixed(2)} ATR M5 · przy ${[...g].map(([k, x]) => k + ' ' + x.toFixed(DEC)).join(', ')} · obserwacja z testu (13 rynków bez VIX, 14 sesji): przy ★★ cena w ciągu 30 min szła średnio +0,57 ATR M5 w stronę przeciwną do delty, 67% trafnych (n = 84); poza poziomami odwrotnie – cena szła za deltą`, B[i][4]); EV[EV.length - 1].fw = g.size; } }
  // niedokończone aukcje: na skrajnym poziomie świecy (high / low) jest wolumen po obu stronach (bid > 0 i ask > 0)
  let nua = 0, nuaOpen = 0;
  if (S.ua && !M1) cols.forEach((c, i) => {
    const ks = [...c.lv.keys()]; if (!ks.length) return;
    const kH = Math.max(...ks), kL = Math.min(...ks);
    for (const [k, side] of [[kH, 1], [kL, -1]]) {
      const z = c.lv.get(k); if (!(z.bid > 0 && z.ask > 0)) continue; nua++;
      let end = cols.length * CW, rep = null;
      for (let j = i + 1; j < cols.length; j++) { const cc = cols[j]; if (side > 0 ? cc.H >= k + bin : cc.L <= k) { const ks2 = [...cc.lv.keys()]; if (side > 0 ? Math.max(...ks2) > k : Math.min(...ks2) < k) { end = j * CW + CW / 2; rep = j; break; } } }
      if (rep == null) nuaOpen++;
      ev(i, 'Niedokończona aukcja', 0, `na ${side > 0 ? 'szczycie' : 'dołku'} ${side > 0 ? k + bin : k}${rep != null ? ` (dokończona ${cols[rep].t})` : ' – otwarta'}`);
      if (rep != null) ev(rep, 'Niedokończona aukcja', 0, `dokończona: cena przeszła ${side > 0 ? k + bin : k} (z ${c.t})`);
      const yy = side > 0 ? y(k + bin) : y(k), col = C.ua, x0 = i * CW;
      o.push(`<g><title>Niedokończona aukcja na ${side > 0 ? 'szczycie' : 'dołku'} świecy ${c.t}: poziom ${k}${bin > 1 ? '–' + (k + bin) : ''}, bid ${z.bid} × ask ${z.ask}${rep != null ? '; dokończona (cena przeszła poziom) ' + cols[rep].t : '; wciąż otwarta'}</title>`);
      o.push(`<rect x="${x0 + 9}" y="${y(k + bin)}" width="${CW - 14}" height="${RH}" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="2 2"/>`);
      o.push(`<line x1="${x0 + CW - 5}" x2="${end}" y1="${yy}" y2="${yy}" stroke="${col}" stroke-width="${rep == null ? 1.8 : 1.1}" stroke-dasharray="${rep == null ? '6 3' : '2 3'}" opacity="${rep == null ? 1 : .6}"/>`);
      o.push(`<text x="${x0 + CW - 4}" y="${side > 0 ? yy - 3 : yy + 11}" font-size="9.5" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">UA ${side > 0 ? '▲' : '▼'} ${side > 0 ? k + bin : k}${rep == null ? ' (otwarta)' : ''}</text></g>`);
    }
  });
  // duży wolumen przy małym zakresie („wysiłek bez wyniku”): wolumen ≥ 1,8 × średnia tej pory dnia, zakres H–L ≤ 0,6 × ATR z 20 poprzednich świec
  const EW_X = 1.8, EW_R = 0.6; let nE = 0;
  if (S.ew !== false && !M1) cols.forEach((c, i) => {
    if (c.x == null || c.x < EW_X) return;
    const prev = cols.slice(Math.max(0, i - 20), i); if (prev.length < 5) return;
    const atr = prev.reduce((a, q) => a + (q.H - q.L), 0) / prev.length, rg = c.H - c.L;
    if (!(atr > 0) || rg > EW_R * atr) return; nE++;
    let brk = null, dir = 0;
    for (let j = i + 1; j < cols.length; j++) { if (cols[j].C > c.H) { brk = j; dir = 1; break; } if (cols[j].C < c.L) { brk = j; dir = -1; break; } }
    { const dn_ = c.C < c.O || (c.C === c.O && c.d < 0); ev(i, 'DVMZ', dn_ ? -1 : 1, `wolumen ×${c.x.toFixed(1).replace('.', ',')} średniej, zakres ${+(rg).toFixed(2)} pkt (${(rg / atr).toFixed(2).replace('.', ',')} ATR), ${c.L}–${c.H}`);
      if (brk != null) ev(brk, 'DVMZ', dir, `wybicie zakresu DVMZ z ${c.t} ${dir > 0 ? 'w górę (nad ' + c.H + ')' : 'w dół (pod ' + c.L + ')'}`); }
    const x0 = i * CW, end = brk != null ? brk * CW + CW / 2 : W, col = C.ewr || css('--ewr'), f2 = v => v.toFixed(2).replace('.', ',');
    const txt = `DVMZ – duży wolumen, mały zakres ${c.t} (świeca ${c.C < c.O || (c.C === c.O && c.d < 0) ? 'spadkowa' : 'wzrostowa'}): wolumen ×${f2(c.x)} średniej tej pory, zakres ${+(rg).toFixed(2)} pkt = ${f2(rg / atr)} ATR, delta ${c.d > 0 ? '+' : ''}${c.d}` + (brk != null ? ` · pierwsze zamknięcie poza zakresem: ${dir > 0 ? 'w górę' : 'w dół'} ${cols[brk].t}` : ' · zakres jeszcze nie wybity');
    o.push(`<g><title>${txt}</title><rect x="${x0 + CW - 6}" y="${y(c.H)}" width="${Math.max(end - x0 - CW + 6, 0)}" height="${Math.max(2, y(c.L) - y(c.H))}" fill="${col}" opacity=".10"/>`
      + `<line x1="${x0 + CW - 6}" x2="${end}" y1="${y(c.H)}" y2="${y(c.H)}" stroke="${col}" stroke-width="1.2" stroke-dasharray="5 3"/><line x1="${x0 + CW - 6}" x2="${end}" y1="${y(c.L)}" y2="${y(c.L)}" stroke="${col}" stroke-width="1.2" stroke-dasharray="5 3"/>`
      + `<rect x="${x0 + 4}" y="${y(c.H) - 3}" width="${CW - 8}" height="${Math.max(2, y(c.L) - y(c.H)) + 6}" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="3 2" rx="3"/>`
      + (() => { const dn = c.C < c.O || (c.C === c.O && c.d < 0), cc = dn ? C.sell : C.buy, cx = x0 + CW / 2, cy = dn ? y(c.H) - 16 : y(c.L) + 16;   // spadek: nad świecą na czerwono, wzrost: pod świecą na zielono
          return `<ellipse cx="${cx}" cy="${cy}" rx="21" ry="10" fill="${css('--panel')}" stroke="${cc}" stroke-width="2"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${cc}">DVMZ</text>`; })()
      + (brk != null ? `<text x="${end + 3}" y="${dir > 0 ? y(c.H) - 3 : y(c.L) + 11}" font-size="9.5" font-weight="600" fill="${col}">${dir > 0 ? '▲' : '▼'} ${cols[brk].t}</text>` : '') + `</g>`);
  });
  // zones
  let nz = 0;
  // strefy z kolejnych świec, które nakładają się cenowo (ta sama strona, przerwa ≤ 2 świece), łączymy w jedną – licznik świec to informacja, nie „siła” (test 08.11.2026: bez przewagi nad losową strefą tej samej szerokości)
  const ZG = [];
  if (S.z || S.zf) cols.forEach((c, i) => imb[i].zones.forEach(zn => {
    const g = ZG.find(q => q.side === zn.side && q.last >= i - 2 && q.last < i && zn.lo < q.hi && zn.hi > q.lo) || ZG.find(q => q.side === zn.side && q.last === i && zn.lo < q.hi && zn.hi > q.lo);
    if (g) { g.lo = Math.min(g.lo, zn.lo); g.hi = Math.max(g.hi, zn.hi); if (g.last !== i) { g.boxes.push(i); g.last = i; } g.parts.push({i, lo: zn.lo, hi: zn.hi}); g.n = Math.max(g.n, zn.n); }
    else ZG.push({side: zn.side, lo: zn.lo, hi: zn.hi, n: zn.n, first: i, last: i, boxes: [i], parts: [{i, lo: zn.lo, hi: zn.hi}]});
  }));
  if (S.z) ZG.forEach(zn => {
    nz++;
    let hit = null, brk = null;
    for (let j = zn.last + 1; j < cols.length; j++) { if (hit == null && cols[j].L <= zn.hi && cols[j].H >= zn.lo) hit = j; if (zn.side > 0 ? cols[j].L < zn.lo : cols[j].H > zn.hi) { brk = j; break; } }
    { const nm = zn.side > 0 ? 'kupna' : 'sprzedaży', rg_ = `${zn.lo}–${zn.hi}`;
      ev(zn.first, 'Strefa imbalansów', zn.side, `nowa strefa ${nm} ×${zn.n} ${rg_}${zn.boxes.length > 1 ? ` (połączona z ${zn.boxes.length} świec)` : ''}`, [zn.lo, zn.hi]);
      if (hit != null) ev(hit, 'Strefa imbalansów', zn.side, `pierwszy test strefy ${nm} ${rg_} (z ${cols[zn.first].t})`, [zn.lo, zn.hi]);
      if (brk != null) ev(brk, 'Strefa imbalansów', -zn.side, `przebita strefa ${nm} ${rg_} (z ${cols[zn.first].t})`, [zn.lo, zn.hi]); }
    const col = zn.side > 0 ? C.buy : C.sell, x0 = zn.first * CW, xl = zn.last * CW, end = brk != null ? brk * CW + CW / 2 : W, nb = zn.boxes.length;
    const zg = new Set(POOL.filter(q => q.v >= zn.lo - TOLW && q.v <= zn.hi + TOLW).map(q => q.g)), zw = zg.size, dim = S.zDim !== false && zw < 2;   // waga strefy = różne grupy poziomów przy niej; test 11.11: bez ★★ brak przewagi nad losową strefą
    o.push(`<g opacity="${dim ? .38 : 1}"><rect x="${x0 + CW - 6}" y="${y(zn.hi)}" width="${Math.max(end - x0 - CW + 6, 0)}" height="${y(zn.lo) - y(zn.hi)}" fill="${col}" opacity="${dim ? .08 : .14}" stroke="${col}" stroke-dasharray="4 3" stroke-width="${dim ? .6 : 1}"/>`);
    for (const pt of zn.parts) o.push(`<rect x="${pt.i * CW + 7}" y="${y(pt.hi)}" width="${CW - 12}" height="${y(pt.lo) - y(pt.hi)}" fill="none" stroke="${col}" stroke-width="${dim ? 1.4 : 2.4}" rx="2"/>`);
    const tip = `${zn.side > 0 ? 'Strefa kupna' : 'Strefa sprzedaży'} ${zn.lo}–${zn.hi}${nb > 1 ? ` · połączona z ${nb} świec (${zn.boxes.map(b => cols[b].t).join(', ')})` : ''}${hit != null ? ` · pierwszy test ${cols[hit].t}` : ''} · ${zw >= 2 ? `przy poziomach ${[...zg].join(', ')} (★★): w teście 11.11 utrzymanie ok. 3 pp lepsze niż losowa strefa` : `bez poziomu ★★ w pobliżu${zw ? ' (tylko ' + [...zg].join(', ') + ')' : ''}: w teście 11.11 bez przewagi nad losową strefą tej samej szerokości`}`;
    o.push(`<text x="${xl + CW - 4}" y="${zn.side > 0 ? y(zn.lo) + 11 : y(zn.hi) - 3}" font-size="10" font-weight="600" fill="${col}"><title>${tip}</title>${zw >= 2 ? '★'.repeat(Math.min(zw, 5)) + ' ' : ''}${zn.side > 0 ? 'kupno' : 'sprzedaż'} ×${zn.n}${nb > 1 ? ` · ${nb} ${nb % 10 >= 2 && nb % 10 <= 4 && (nb % 100 < 12 || nb % 100 > 14) ? 'świece' : 'świec'}` : ''} ${zn.lo}–${zn.hi}${hit != null ? ' → test ' + cols[hit].t : ''}</text></g>`);
  });

  // v1.3 odwrócone strefy (research/imb_flip, test 11.11): strefa kupna – pierwsza późniejsza świeca zamyka się PONIŻEJ strefy (złamanie),
  // potem pierwszy powrót ceny do dołu strefy od spodu (retest) – w ujęciu „klasycznym” strefa ma być teraz oporem; lustrzanie strefa sprzedaży.
  // Test (12 rynków, 15.10–11.11, n 8649, kontrola: losowy przedział tej samej szerokości): odwrócenie trzyma 65,6% wobec 66,8% – bez przewagi;
  // z deltą świecy retestu w stronę odwrócenia 71,9% wobec 71,0% (+0,9 pp, w szumie) – obserwacja na nowych sesjach.
  let nZF = 0;
  if (S.zf && !M1) ZG.forEach(zn => {
    const s = zn.side; let j = null, k = null;
    for (let q = zn.last + 1; q < cols.length; q++) if (s > 0 ? cols[q].C < zn.lo : cols[q].C > zn.hi) { j = q; break; }
    if (j == null) return;
    for (let q = j + 1; q < cols.length; q++) if (s > 0 ? cols[q].H >= zn.lo : cols[q].L <= zn.hi) { k = q; break; }
    nZF++; const nm = s > 0 ? 'kupna' : 'sprzedaży', rg_ = `${zn.lo}–${zn.hi}`, col = s > 0 ? C.sell : C.buy, role = s > 0 ? 'opór' : 'wsparcie';
    const dk = k != null ? cols[k].d : null, dOk = dk != null && dk * -s > 0;
    ev(j, 'Odwrócona strefa', -s, `złamana strefa ${nm} ${rg_} (z ${cols[zn.first].t}): zamknięcie ${cols[j].t} ${s > 0 ? 'poniżej' : 'powyżej'} (${cols[j].C}) – w ujęciu klasycznym teraz ${role}`, [zn.lo, zn.hi]);
    if (k != null) ev(k, 'Odwrócona strefa', -s, `retest odwróconej strefy ${nm} ${rg_} od ${s > 0 ? 'dołu' : 'góry'}, Δ świecy ${dk > 0 ? '+' : ''}${dk}${dOk ? ' (w stronę odwrócenia)' : ' (przeciw odwróceniu)'} · test 11.11: bez przewagi; z deltą w stronę odwrócenia +0,9 pp nad kontrolą (w szumie)`, [zn.lo, zn.hi]);
    const x0 = j * CW + 2, x1 = k != null ? k * CW + CW - 2 : W, top = y(zn.hi), h = Math.max(3, y(zn.lo) - y(zn.hi));
    const tip = `Odwrócona strefa ${nm} ${rg_} (powstała ${cols[zn.first].t}): złamana zamknięciem ${cols[j].t} ${s > 0 ? 'poniżej' : 'powyżej'} strefy; ${k != null ? `retest ${cols[k].t} od ${s > 0 ? 'dołu' : 'góry'}, delta świecy retestu ${dk > 0 ? '+' : ''}${dk}` : 'bez retestu (jeszcze)'}. Test 11.11 (12 rynków, 8649 przypadków, kontrola: losowy przedział tej samej szerokości): odwrócenie trzyma 65,6% wobec 66,8% – bez przewagi; z deltą retestu w stronę odwrócenia 71,9% wobec 71,0% – w szumie, obserwacja.`;
    o.push(`<g><title>${tip}</title><rect x="${x0}" y="${top}" width="${Math.max(x1 - x0, 0)}" height="${h}" fill="${col}" fill-opacity=".06" stroke="${col}" stroke-width="1.3" stroke-dasharray="1.5 3"/>`
      + `<text x="${x0 + 2}" y="${s > 0 ? y(zn.lo) + 11 : top - 3}" font-size="9.5" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">ODW ${s > 0 ? '▼' : '▲'} ${rg_}</text>`
      + (k != null ? `<text x="${k * CW + CW / 2}" y="${s > 0 ? top - 4 : y(zn.lo) + 12}" text-anchor="middle" font-size="11" font-weight="800" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${dOk ? '✕Δ' : '✕'}</text>` : '') + `</g>`);
  });
  // v1.8 Order Block i FVG (research/szczyty/ob_fvg_test.py, test 15.11, 13 rynków, 18 dni; reguły zamrożone przed liczeniem) – na świecach interwału wykresu.
  // FVG byczy: świece a, b, c, L[c] > H[a], szerokość ≥ 0,03·A (A = mediana zakresu doby z 5 poprzednich dób); strefa [H[a], L[c]] od zamknięcia c.
  // OB byczy: ostatnia świeca spadkowa j przed impulsem (w ≤ 3 świecach zamknięcie ≥ H[j] + 0,25·A, bez innej spadkowej po drodze); strefa [L[j], O[j]].
  // Lustrzanie niedźwiedzie. Strefa żyje do pierwszego powrotu (dotknięcie bliższej krawędzi); „przebita” = zamknięcie za dalszą krawędzią przed odejściem 0,1·A.
  // Footprint: FVG – ≥ 3 kolejne nierównowagi diagonalne w stronę strefy w świecy b; OB – w świecy j delta przeciw jej kolorowi (absorpcja) lub takie nierównowagi.
  if ((S.ob !== false || S.fvg) && !M1) {
    const dsA = Object.keys(DATA).sort(), jA = dsA.indexOf(S.day), rgA = dsA.slice(Math.max(0, jA - 5), jA).map(k => { const bx = DATA[k].boxes.filter(Boolean); return bx.length ? Math.max(...bx.map(b => b[2])) - Math.min(...bx.map(b => b[3])) : null; }).filter(v => v).sort((a, b) => a - b);
    const A_ = rgA.length >= 3 ? rgA[Math.floor(rgA.length / 2)] : null, est = String(D.src || '').startsWith('M1 (footprint szacowany');
    if (D._stp == null) { const ps = [...new Set(D.cells.map(c => c[1]))].sort((a, b) => a - b), df = []; for (let k = 1; k < ps.length; k++) df.push(+(ps[k] - ps[k - 1]).toFixed(8)); df.sort((a, b) => a - b); D._stp = df.length ? df[Math.floor(df.length / 2)] : TK; }
    const bxs = c => c.parts ? c.parts.map(q => q.idx) : [c.last ?? c.idx].filter(v => v != null);
    const stk = (c, sd) => { if (est) return false; const st = D._stp; for (const e of bxs(c)) { const lv = boxLv(e), ks = Object.keys(lv).map(Number).sort((a, b) => a - b), at = k => { for (const q of ks) if (Math.abs(q - k) < st / 2) return lv[q]; return null; };
        let run = 0; for (const k of ks) { const z = lv[k], nb = at(k - sd * st), ok = !!nb && (sd > 0 ? z[1] >= 2 && z[1] >= 3 * nb[0] : z[0] >= 2 && z[0] >= 3 * nb[1]); run = ok ? run + 1 : 0; if (run >= 3) return true; } } return false; };
    const TFn = S.tf, ZN = [];
    if (A_) {
      if (S.fvg) for (let j = 0; j + 2 < cols.length; j++) for (const sd of [1, -1]) { const a = cols[j], b = cols[j + 1], c = cols[j + 2], lo = sd > 0 ? a.H : c.H, hi = sd > 0 ? c.L : a.L;
        if (hi - lo >= .03 * A_) ZN.push({typ: 'FVG', sd, lo, hi, act: j + 2, src: j + 1, fp: stk(b, sd)}); }
      if (S.ob !== false) for (let j = 0; j + 1 < cols.length; j++) for (const sd of [1, -1]) { const c = cols[j]; if (!(sd > 0 ? c.C < c.O : c.C > c.O)) continue;
        for (let k = j + 1; k <= Math.min(cols.length - 1, j + 3); k++) { const q = cols[k];
          if (sd > 0 ? q.C < q.O : q.C > q.O) break;
          if (sd > 0 ? q.C >= c.H + .25 * A_ : q.C <= c.L - .25 * A_) { const lo = sd > 0 ? c.L : c.O, hi = sd > 0 ? c.O : c.H;
            if (hi - lo >= .03 * A_) ZN.push({typ: 'OB', sd, lo, hi, act: k, src: j, fp: !est && ((sd * (c.d || 0) > 0) || stk(c, sd))}); break; } } }
    }
    const stat = z => z.typ === 'OB' ? (TFn === 'M15' ? 'zbieranie danych – test 15.11 na M15: +0,04R po kosztach vs −0,30R dla losowej strefy w nodze impulsu (n 51, połowy +0,08/−0,11); z footprintem +0,12R (n 32)' : `bez przewagi – test 15.11 na M5: −0,26R vs kontrola −0,31R (n 48)${TFn !== 'M5' ? '; na tym interwale nie testowane' : ''}`)
      : `bez przewagi – test 15.11: M5 −0,20R vs kontrola −0,21R (n 2514), M15 −0,19R vs −0,24R (n 1123), 45–55% przebitych przy pierwszym powrocie; z footprintem M15 +0,10R lepiej, nadal −0,15R${['M5', 'M15'].includes(TFn) ? '' : '; na tym interwale nie testowane'}`;
    for (const z of ZN) { const near = z.sd > 0 ? z.hi : z.lo, far = z.sd > 0 ? z.lo : z.hi; let hit = null, brk = null;
      for (let q = z.act + 1; q < cols.length; q++) if (z.sd > 0 ? cols[q].L <= near : cols[q].H >= near) { hit = q; break; }
      if (hit != null) for (let q = hit; q < Math.min(cols.length, hit + 13); q++) { if (z.sd > 0 ? cols[q].C < far : cols[q].C > far) { brk = q; break; } if (z.sd > 0 ? cols[q].H >= near + .1 * A_ : cols[q].L <= near - .1 * A_) break; }
      const col = z.sd > 0 ? C.buy : C.sell, nm = `${z.typ} ${z.sd > 0 ? '▲ popyt' : '▼ podaż'}`, rg_ = `${(+z.lo).toFixed(DEC)}–${(+z.hi).toFixed(DEC)}`, fpT = z.fp ? ' · footprint ✚' : '';
      ev(z.act, z.typ === 'OB' ? 'Order Block' : 'FVG', z.sd, `nowy ${nm} ${rg_} (świeca ${cols[z.src].t})${fpT}`, [z.lo, z.hi]);
      if (hit != null) ev(hit, z.typ === 'OB' ? 'Order Block' : 'FVG', brk != null ? -z.sd : z.sd, `pierwszy powrót do ${nm} ${rg_} (z ${cols[z.src].t})${fpT} · ${brk != null ? `przebita ${cols[brk].t}` : hit + 12 < cols.length ? 'utrzymana' : 'w toku'}`, [z.lo, z.hi]);
      const x0 = z.act * CW + CW - 4, x1 = hit != null ? hit * CW + CW / 2 : W, top = y(z.hi), h = Math.max(3, y(z.lo) - y(z.hi)), ob = z.typ === 'OB';
      const tip = `${z.typ === 'OB' ? 'Order Block' : 'FVG (luka wartości)'} ${z.sd > 0 ? 'popytu' : 'podaży'} ${rg_} z ${cols[z.src].t}${z.fp ? ' · footprint ✚ (' + (ob ? 'absorpcja lub ułożone nierównowagi w świecy OB' : 'ułożone nierównowagi w świecy impulsu') + ')' : ''}${est ? ' · footprint szacowany – bez oceny' : ''}. ${hit != null ? `Pierwszy powrót ${cols[hit].t}${brk != null ? `, przebita ${cols[brk].t}` : ''}.` : 'Bez powrotu (jeszcze).'} Status: ${stat(z)}. Opis, nie sygnał.`;
      o.push(`<g><title>${tip}</title><rect x="${x0}" y="${top}" width="${Math.max(x1 - x0, 0)}" height="${h}" fill="${col}" fill-opacity="${ob ? .12 : .07}" stroke="${col}" stroke-width="${ob ? 1.6 : 1.1}" stroke-dasharray="${ob ? '' : '4 3'}"/>`
        + `<text x="${x0 + 3}" y="${z.sd > 0 ? y(z.lo) + 11 : top - 3}" font-size="9.5" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${z.typ}${z.fp ? '✚' : ''} ${z.sd > 0 ? '▲' : '▼'}</text>`
        + (hit != null ? `<text x="${hit * CW + CW / 2}" y="${z.sd > 0 ? y(z.lo) + 12 : top - 4}" text-anchor="middle" font-size="11" font-weight="800" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${brk != null ? '✕' : '◆'}</text>` : '') + `</g>`); }
  }
  // v1.9 sygnały VA → POC (W1 / W2, flaga klatki LVN) i P1 (z agresją) – na świecach 5 min doby, rysowane w kolumnie interwału wykresu
  if (S.vp !== false && !M1) { const A_ = vpA(DATA, S.day), SG = vpDay(D, A_), colOf = bi => cols.findIndex(c => c.parts ? c.parts.some(q => q.idx === bi) : c.idx === bi);
    for (const g of SG) { const ci = colOf(g.j0 === g.i ? g.i : Math.min(g.j0, D.boxes.length - 1)), cx = g.jx != null ? colOf(g.jx) : -1; if (ci < 0) continue;
      if (g.typ === 'P1' && !g.agr) continue;   // P1 bez agresji – bez przewagi, nie pokazujemy
      const nm = g.typ === 'P1' ? `P1 ${g.s > 0 ? 'long' : 'short'} od POC → ${g.s > 0 ? 'VAH' : 'VAL'}` : `${g.typ} ${g.s > 0 ? 'long od VAL' : 'short od VAH'} → POC`, f_ = v => (+v).toFixed(DEC);
      const sp = vpSpread(INST, g.t, g.rth), pk = sp != null ? ` (${(g.res - sp) >= 0 ? '+' : ''}${(g.res - sp).toFixed(1).replace('.', ',')} pkt po spreadzie)` : '';
      const wyn = g.jx != null ? `cel ${cx >= 0 ? cols[cx].t : ''} +${(g.res).toFixed(DEC)}${pk}` : (g.jx == null && D.boxes.length && cols.length && cols.at(-1).last >= D.boxes.length - 2 ? `nietrafiony – koniec doby ${g.res >= 0 ? '+' : ''}${g.res.toFixed(DEC)}${pk}` : 'w toku');
      const flag = (g.typ === 'P1' ? 'agresja ✚' : g.kl ? 'klatka LVN ✔' : 'bez klatki') + (g.o90 ? ' · pierwsze 90 min sesji (W1: duże obsunięcia 2× częstsze)' : '');
      ev(ci, 'VA → POC', g.s, `${nm} · wejście ${f_(g.e)}, cel ${f_(g.tg)} · ${flag} · ${wyn} · MAE ${(g.mae).toFixed(2).replace('.', ',')}·A`, g.e);
      const col = g.kl || g.agr ? css('--vpk') || C.ib : C.mut, x0 = ci * CW + CW / 2, x1 = cx >= 0 ? cx * CW + CW / 2 : W - 4, strong = !!(g.kl || g.agr);
      const tip = `${nm}: wejście ${f_(g.e)} (${g.t}), cel ${f_(g.tg)}; ${flag}; ${wyn}; MAE ${g.mae.toFixed(2)}·A. Test 15.11 (13 rynków, 18 dni): W1 z klatką LVN +0,052·A na transakcję, US500 +8,3 pkt (n 45), najgorsza −18,5 pkt – obserwacja; W1 bez klatki ok. zera; P1 z agresją – zbieranie danych. Bez stopu: nietrafiona = pozycja do hedgu. Opis, nie sygnał.`;
      o.push(`<g opacity="${strong ? 1 : .45}"><title>${tip}</title><line x1="${x0}" x2="${x1}" y1="${y(g.e)}" y2="${y(g.tg)}" stroke="${col}" stroke-width="${strong ? 1.8 : 1.1}" stroke-dasharray="5 3"/>`
        + `<path d="M${x0 - 6},${y(g.e) + (g.s > 0 ? 9 : -9)} L${x0 + 6},${y(g.e) + (g.s > 0 ? 9 : -9)} L${x0},${y(g.e)} Z" fill="${col}" stroke="${css('--panel')}" stroke-width="1"/>`
        + `<text x="${x0 + 8}" y="${y(g.e) + (g.s > 0 ? 16 : -10)}" font-size="9.5" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${g.typ}${g.kl ? ' ⊡' : g.agr ? ' ✚' : ''}</text>`
        + (cx >= 0 ? `<circle cx="${x1}" cy="${y(g.tg)}" r="3.5" fill="${col}"/>` : '') + `</g>`); } }
  // potwierdzenie wybicia w interwałach 5 / 15 / 30 / 60 min kończących się na świecy wybicia (ze świec M5 i footprintu):
  // delta w stronę wybicia ≥ 10% wolumenu interwału i wolumen ≥ 1,2 × średnia tej pory dnia z 5 sesji (suma średnich świec M5 interwału)
  const BV = new Array(D.boxes.length).fill(0), BD = new Array(D.boxes.length).fill(0);
  for (const c of D.cells) { BV[c[0]] += c[2] + c[3]; BD[c[0]] += c[3] - c[2]; }
  D.boxes.forEach((b, i) => { if (b && b[16] != null && b[17] != null) { BD[i] = b[16]; BV[i] = b[17]; } });   // v2.6 sumy z DA, gdy są
  const IVS = [5, 15, 30, 60];
  const confirm = (i, dir) => { const c = cols[i], e = c.parts ? c.parts[c.parts.length - 1].idx : (c.last ?? c.idx);
    if (e == null || c.m1) return '✖ brak danych M5 do oceny';
    const rs = IVS.map(w => { const a = Math.max(0, e - w / 5 + 1); let v = 0, d = 0, av = 0, ok = true;
      for (let k = a; k <= e; k++) { v += BV[k]; d += BD[k]; const x = D.boxes[k] && D.boxes[k][8]; if (x > 0) av += BV[k] / x; else ok = false; }
      const dOk = v > 0 && dir * d >= .1 * v, xr = ok && av > 0 ? v / av : null, vOk = xr != null && xr >= 1.2;
      return {w, d, v, xr, dOk, vOk, k: dOk && vOk ? '✔' : dOk || vOk ? '◐' : '✖'}; });
    const nOk = rs.filter(r => r.k === '✔').length, nAny = rs.filter(r => r.k !== '✖').length;
    const head = nOk >= 3 ? '✔ potwierdzone' : nAny >= 2 ? '◐ częściowo' : '✖ bez potwierdzenia';
    return `${head} – ` + rs.map(r => `${r.w}′ ${r.k} Δ ${r.d > 0 ? '+' : ''}${fmt(r.d)} (${r.v ? Math.round(r.d / r.v * 100) : 0}%) wol ${r.xr != null ? '×' + r.xr.toFixed(1).replace('.', ',') : '–'}`).join(' | '); };
  // agresja przy wybiciu (test 15.11, 13 rynków, 2550 wybić: range nocny w sesji kasowej, knot H1, LVN 60′) – na świecy 5 min, w której pada zamknięcie
  // (ostatnia świeca M5 kolumny), na poziomach flexu w natywnym kroku ceny: M1 = nierównowag diagonalnych ≥ 3:1 (min. 2) w stronę wybicia za poziomem
  // więcej niż przeciwnych; M2 = ≥ 3 kolejne poziomy z nierównowagą diagonalną w stronę wybicia w tej świecy
  if (D._stp == null) { const ps = [...new Set(D.cells.map(c => c[1]))].sort((a, b) => a - b), df = []; for (let k = 1; k < ps.length; k++) df.push(+(ps[k] - ps[k - 1]).toFixed(8)); df.sort((a, b) => a - b); D._stp = df.length ? df[Math.floor(df.length / 2)] : TK; }
  const aggr = (i, lvl, dir) => { const c = cols[i], e = c.parts ? c.parts[c.parts.length - 1].idx : (c.last ?? c.idx);
    if (e == null || c.m1 || String(D.src || '').startsWith('M1 (footprint szacowany')) return null;
    const lv = boxLv(e), st = D._stp, ks = Object.keys(lv).map(Number).sort((a, b) => a - b), at = k => { for (const q of ks) if (Math.abs(q - k) < st / 2) return lv[q]; return null; };
    const im = (k, sd) => { const z = lv[k]; if (sd > 0) { const b = at(k - st); return !!b && z[1] >= 2 && z[1] >= 3 * b[0]; } const a = at(k + st); return !!a && z[0] >= 2 && z[0] >= 3 * a[1]; };
    const bey = ks.filter(k => dir > 0 ? k > lvl : k < lvl), m1 = bey.filter(k => im(k, dir)).length > bey.filter(k => im(k, -dir)).length;
    let run = 0, mx = 0; for (const k of ks) { run = im(k, dir) ? run + 1 : 0; mx = Math.max(mx, run); }
    return {m1, m2: mx >= 3}; };
  const agTxt = a => a == null ? '' : ` · agresja ${a.m1 || a.m2 ? '✚' : '–'} M1 ${a.m1 ? 'tak' : 'nie'} / M2 ${a.m2 ? 'tak' : 'nie'}`;
  const follow = (i, lvl, dir) => { for (let j = i + 1; j <= Math.min(cols.length - 1, i + 6); j++) if (dir > 0 ? cols[j].C < lvl : cols[j].C > lvl) return ` · powrót ${cols[j].t} (fałszywe)`; return cols.length - 1 >= i + 6 ? ' · utrzymane 6 świec' : ' · w toku'; };
  // wybicia poziomów odniesienia (zamknięcie świecy za poziomem): PDH/PDL, ONH/ONL, IBH/IBL, VAH/VAL/POC sesji kasowej D-1
  { const ci = c => c.parts ? c.parts[c.parts.length - 1].idx : (c.last ?? c.idx), L_ = [];
    const NO_ = nightOf(DATA, S.day), on = NO_ ? NO_.boxes : [], sR = cols.findIndex(c => ci(c) >= firstR_ && firstR_ >= 0);
    if (on.length && sR >= 0) L_.push([Math.max(...on.map(b => b[2])), 'ONH', sR], [Math.min(...on.map(b => b[3])), 'ONL', sR]);
    const IBj_ = ibIdx(D.boxes, Infinity); if (IBj_) { const ib = IBj_.map(i => D.boxes[i]), sI = cols.findIndex(c => ci(c) > IBj_[IBj_.length - 1]); if (sI >= 0) L_.push([Math.max(...ib.map(b => b[2])), 'IBH', sI], [Math.min(...ib.map(b => b[3])), 'IBL', sI]); }
    if (PDd) { const pr = PDd.boxes.filter(b => b[9]), lab = `${PDk.slice(8)}.${PDk.slice(5, 7)}`;
      if (pr.length) { L_.push([Math.max(...pr.map(b => b[2])), `PDH ${lab}`, 0], [Math.min(...pr.map(b => b[3])), `PDL ${lab}`, 0]);
        const S_ = new Set(PDd.boxes.map((b, i) => b[9] ? i : -1).filter(i => i >= 0)), m = new Map(); for (const [i, p, bd, ak] of PDd.cells) if (S_.has(i)) { const k = Q(Math.floor(p / TK + 1e-9) * TK); m.set(k, (m.get(k) || 0) + bd + ak); }
        const ks = [...m.keys()].sort((a, b) => a - b), vs = ks.map(k => m.get(k)), tot = vs.reduce((a, b) => a + b, 0);
        if (ks.length) { let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, ac = vs[pi]; while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; }
          L_.push([ks[a1] + TK, `VAH D-1 kas. ${lab}`, 0], [ks[pi] + TK / 2, `POC D-1 kas. ${lab}`, 0], [ks[a0], `VAL D-1 kas. ${lab}`, 0]); } } }
    for (const [lvl, nm, st] of L_) for (let i = Math.max(1, st); i < cols.length; i++) { const pc = cols[i - 1].C, cc = cols[i].C, fl = v => (+v).toFixed(DEC);
      for (const dir of [1, -1]) if (dir > 0 ? (pc <= lvl && cc > lvl) : (pc >= lvl && cc < lvl)) { const a = aggr(i, lvl, dir);
        // v2.3 delta przebicia (test poza próbą 19.11, 36 rynków: zgodna → kontynuacja ≥ 0,25 ATR w 2 h 26% vs przeciwna 15%, +10,6 pp; obserwacja): delta świecy wybicia, w M5 + następnej świecy, w stronę wybicia
        const dz = (cols[i].d || 0) * dir + (S.tf === 'M5' && cols[i + 1] ? (cols[i + 1].d || 0) * dir : 0), dzT = ` · Δ przebicia ${fmt(dz, 1)} ${dz > 0 ? 'zgodna ✚' : dz < 0 ? 'przeciwna ✖' : 'zero'}${S.tf === 'M5' && !cols[i + 1] ? ' (bez następnej świecy)' : ''}`;
        ev(i, 'Wybicie poziomu', dir, `wybicie w ${dir > 0 ? 'górę' : 'dół'} ${nm} ${fl(lvl)} (zamkn. ${cc}) · ${confirm(i, dir)}${agTxt(a)}${dzT}${follow(i, lvl, dir)}`, lvl);
        if (EV.length && EV[EV.length - 1].i === i) { EV[EV.length - 1].ag = a ? (a.m1 || a.m2) : null; EV[EV.length - 1].dz = dz; } } } }
  // VWAP i pasma: zamknięcie po drugiej stronie linii (wartość VWAP z końca każdej świecy)
  if (VWP) for (const [k, nm] of [[0, 'VWAP'], [1, '+1σ'], [-1, '−1σ'], [2, '+2σ'], [-2, '−2σ']]) for (let i = 1; i < cols.length; i++) { const a = VWP[i - 1], b = VWP[i]; if (!a || !b) continue;
    const la = a[0] + k * a[1], lb = b[0] + k * b[1], pc = cols[i - 1].C, cc = cols[i].C, lab = k ? `pasmo VWAP ${nm}` : 'VWAP';
    if (pc <= la && cc > lb) ev(i, 'VWAP', 1, `zamknięcie nad ${lab} ${lb.toFixed(DEC)} (${cc}) · ${confirm(i, 1)}${follow(i, lb, 1)}`, lb);
    if (pc >= la && cc < lb) ev(i, 'VWAP', -1, `zamknięcie pod ${lab} ${lb.toFixed(DEC)} (${cc}) · ${confirm(i, -1)}${follow(i, lb, -1)}`, lb); }
  // naked POC / VAH / VAL (pierwszy test) i poziomy z opcji DN (wybicie zamknięciem) – z poziomów na wykresie
  for (const L of LEV) { const [lvl, col_, , lab] = L, fl = (+lvl).toFixed(DEC);
    if (/^n(POC|VAH|VAL)/.test(lab)) { const nm = lab.replace(/ → test.*$/, ''); for (let j = 0; j < cols.length; j++) if (cols[j].L <= lvl && cols[j].H >= lvl) { ev(j, 'Naked POC / VA', cols[j].O > lvl ? 1 : -1, `pierwszy test ${nm} ${fl} (cena przyszła z ${cols[j].O > lvl ? 'góry – możliwe wsparcie' : 'dołu – możliwy opór'})`, lvl); break; } }
    else if (col_ === C.opt) for (let i = 1; i < cols.length; i++) { const pc = cols[i - 1].C, cc = cols[i].C;
      if (pc <= lvl && cc > lvl) ev(i, 'Opcje', 1, `zamknięcie nad ${lab} (${cc}) · ${confirm(i, 1)}${follow(i, lvl, 1)}`, lvl);
      if (pc >= lvl && cc < lvl) ev(i, 'Opcje', -1, `zamknięcie pod ${lab} (${cc}) · ${confirm(i, -1)}${follow(i, lvl, -1)}`, lvl); } }
  // HVN / LVN profilu narastającego: nowy HVN (nie zachodzi na żaden z poprzedniej świecy) i zamknięcie w strefie LVN
  if (DNN) { const inR = (v, R) => R.find(([a, b]) => v >= a && v <= b);
    cols.forEach((c, i) => { if (!i) return; const nd = DNN[c.last], pd = DNN[cols[i - 1].last]; if (!nd || !pd) return;
      for (const [a, b] of nd.hvn) if (!pd.hvn.some(([x, y_]) => a <= y_ && b >= x)) ev(i, 'HVN / LVN', 0, `nowy HVN w profilu dnia ${a}–${b} (cena ${c.C} ${c.C > b ? 'nad' : c.C < a ? 'pod' : 'w'} nim)`);
      const z = inR(c.C, nd.lvn); if (z && !inR(cols[i - 1].C, pd.lvn)) ev(i, 'HVN / LVN', c.C > cols[i - 1].C ? 1 : -1, `zamknięcie w LVN ${z[0]}–${z[1]} (${c.C}) – obszar małego wolumenu między HVN`); }); }
  // delta skumulowana (acc Δ, jak w nagłówku wykresu): zmiana znaku z + na − i z − na +
  cols.forEach((c, i) => { if (!i || c.acc == null || cols[i - 1].acc == null) return; const pa = cols[i - 1].acc, ca = c.acc, dp = c.C - cols[i - 1].C;
    if ((pa >= 0 && ca < 0) || (pa <= 0 && ca > 0 && pa !== ca)) ev(i, 'Delta acc', ca > 0 ? 1 : -1, `acc Δ z ${pa > 0 ? '+' : pa < 0 ? '−' : '0'} na ${ca > 0 ? '+' : '−'}: ${fmt(pa, 1)} → ${fmt(ca, 1)} (Δ świecy ${fmt(c.d, 1)}, cena ${c.C})`); });
  // przejścia zamknięcia przez VA dzienną (wartości VA z końca świecy) i otwarcie sesji kasowej
  { const fr = D.boxes.findIndex(b => b && b[9] === 1), c0 = cols[0]; if (c0 && c0.rth && fr >= 0 && (c0.parts ? c0.parts[0].idx : (c0.idx ?? c0.last)) <= fr) ev(0, 'Sesja', 0, `otwarcie sesji kasowej ${D.boxes[fr][1]}`); }
  cols.forEach((c, i) => { if (!i || c.vah == null) return; const p = cols[i - 1], pc = p.C, cc = c.C;
    if (pc <= c.vah && cc > c.vah) ev(i, 'VA dzienna', 1, `zamknięcie nad VAH ${c.vah} (${cc}) · ${confirm(i, 1)}${follow(i, c.vah, 1)}`, c.vah);
    if (pc >= c.val && cc < c.val) ev(i, 'VA dzienna', -1, `zamknięcie pod VAL ${c.val} (${cc}) · ${confirm(i, -1)}${follow(i, c.val, -1)}`, c.val);
    if (pc > c.vah && cc <= c.vah && cc >= c.val) ev(i, 'VA dzienna', -1, `powrót do VA z góry (${cc}, VAH ${c.vah})`, c.vah);
    if (pc < c.val && cc >= c.val && cc <= c.vah) ev(i, 'VA dzienna', 1, `powrót do VA z dołu (${cc}, VAL ${c.val})`, c.val);
    if (c.poc != null && p.poc != null && Math.sign(pc - p.poc) !== Math.sign(cc - c.poc) && Math.sign(cc - c.poc) !== 0) ev(i, 'VA dzienna', cc > c.poc ? 1 : -1, `zamknięcie ${cc > c.poc ? 'nad' : 'pod'} POC ${c.poc} (${cc}) · ${confirm(i, cc > c.poc ? 1 : -1)}${follow(i, c.poc, cc > c.poc ? 1 : -1)}`, c.poc);
    if (c.rth && !p.rth) ev(i, 'Sesja', 0, `otwarcie sesji kasowej ${c.O}`);
    if (!c.rth && p.rth) ev(i, 'Sesja', 0, `koniec sesji kasowej, ostatnie zamknięcie ${pc}`); });
  // kalendarz makro: zdarzenia sesji (czas polski) → linie na wykresie, wpisy w historii, reakcja ceny
  const MK = [], MKX = [];
  if (S.mkw || S.evw) { mkLoad();
    if (MAKRO) for (const e of MAKRO.ev.filter(e => e.sess === S.day)) { const em = mmS(e.t), B = D.boxes;
      let bi = -1; for (let k = 0; k < B.length; k++) if (B[k] && mmS(B[k][0]) <= em) bi = k;
      const lastIdx = cols[cols.length - 1].parts ? cols[cols.length - 1].parts.slice(-1)[0].idx : (cols[cols.length - 1].last ?? cols[cols.length - 1].idx);
      const fIx = cols[0].parts ? cols[0].parts[0].idx : (cols[0].idx ?? cols[0].last), ci = bi >= fIx ? cols.findIndex(c => (c.parts ? c.parts.slice(-1)[0].idx : (c.last ?? c.idx)) >= bi) : -1, seen = bi >= 0 && bi <= lastIdx;
      let re = null;
      if (bi >= 1 && seen) { const p0 = B[bi - 1][4], at = B.slice(Math.max(0, bi - 20), bi).reduce((a, b) => a + (b[2] - b[3]), 0) / Math.min(20, bi), mv = k => bi + k <= lastIdx && B[bi + k] ? B[bi + k][4] - p0 : null;
        re = {p0, at, m5: mv(0), m30: mv(5), m60: mv(11), x: B[bi][8], rg: B[bi][2] - B[bi][3]}; }
      MK.push({...e, bi, ci, seen, re});
      if (seen && ci >= 0) { const fm1 = v => v == null ? '–' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(DEC);
        ev(ci, 'Makro', 0, `${e.cc} ${e.nm} (${e.t})${re ? ` · ruch 5′ ${fm1(re.m5)}, 30′ ${fm1(re.m30)}, 60′ ${fm1(re.m60)} pkt · wol ×${re.x != null ? (+re.x).toFixed(1).replace('.', ',') : '–'}` : ''}`);
        if (S.mkL !== false && S.mkw) { const x = ci * CW + (cols[ci].parts ? 0 : CW * ((em - mmS(B[bi][0])) / 5)), col = e.imp >= 3 ? css('--sell') : css('--mut'), ky = MKX.filter(q => Math.abs(q - x) < 175).length; MKX.push(x);
          o.push(`<g><title>${e.t} ${e.cc} ${e.nm} (${e.loc}, źródło ${e.src})</title><line x1="${x}" x2="${x}" y1="${HEAD}" y2="${HEAD + H}" stroke="${col}" stroke-width="${e.imp >= 3 ? 2 : 1.2}" stroke-dasharray="6 3" opacity=".85"/><rect x="${x - 2}" y="${HEAD + 2 + ky * 18}" width="${12 + (e.t.length + e.cc.length + Math.min(e.nm.length, 26) + 2) * 6.1}" height="15" rx="3" fill="${css('--panel')}" stroke="${col}"/><text x="${x + 3}" y="${HEAD + 13 + ky * 18}" font-size="9.5" font-weight="700" fill="${col}">${e.t} ${e.cc} ${e.nm.length > 26 ? e.nm.slice(0, 25) + '…' : e.nm}</text></g>`); } } } }
  { const box = $('mkWin'); box.hidden = !S.mkw;
    if (S.mkw) {
      if (!MAKRO) { $('mkWinB').innerHTML = '<p class="note">Wczytywanie kalendarza…</p>'; }
      else { const ds = S.day, fl = v => v == null ? '–' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(DEC)}`, fa = (v, a) => v == null || !a ? '' : ` <i>(${(v / a).toFixed(1).replace('.', ',')} ATR)</i>`;
        const nxt = MAKRO.ev.filter(e => e.sess > ds).slice(0, 12), prv = MAKRO.ev.filter(e => e.sess < ds).slice(-6).reverse();
        const row = (e, wr) => `<div class="mkr imp${e.imp}"><span class="mkd">${e.d.slice(8)}.${e.d.slice(5, 7)}</span><span class="mkt">${e.t}</span><span class="mkc">${e.cc}</span><span class="mkn">${e.nm}<small>${e.loc} · ${e.src}</small>${wr || ''}</span></div>`;
        const today = MK.map(e => row(e, e.re ? `<span class="mkre">5′ ${fl(e.re.m5)}${fa(e.re.m5, e.re.at)} · 30′ ${fl(e.re.m30)}${fa(e.re.m30, e.re.at)} · 60′ ${fl(e.re.m60)}${fa(e.re.m60, e.re.at)} · świeca: zakres ${(+e.re.rg).toFixed(DEC)}, wol ×${e.re.x != null ? (+e.re.x).toFixed(1).replace('.', ',') : '–'}</span>` : `<span class="mkre">${e.seen ? '' : 'jeszcze nie nastąpiło (w widoku / odtwarzaniu)'}</span>`)).join('');
        $('mkWinPx').innerHTML = `${ds.slice(8)}.${ds.slice(5, 7)} · ${MK.length} ${MK.length === 1 ? 'zdarzenie' : 'zdarzeń'}`;
        $('mkWinB').innerHTML = `<div class="dls"><label class="chk"><input type="checkbox" id="mkL" ${S.mkL !== false ? 'checked' : ''}> linie na wykresie</label><span><i class="mkdot h"></i>wysoki wpływ</span><span><i class="mkdot"></i>średni</span></div>`
          + `<div class="dlt">Ta sesja</div>${MK.some(e => e.seen && e.ci < 0) ? '<p class="note" style="margin:2px 0">Część zdarzeń jest przed początkiem zakresu wykresu (np. przy „Sesja kasowa”) – linii nie widać, reakcja liczona z danych doby.</p>' : ''}${today || '<p class="note">Brak zdarzeń z kalendarza w tej sesji.</p>'}`
          + `<div class="dlt">Następne</div>${nxt.map(e => row(e)).join('') || '<p class="note">Brak w kalendarzu.</p>'}`
          + `<details class="evn"><summary>Poprzednie</summary>${prv.map(e => row(e)).join('')}</details>`
          + `<p class="note">Czas polski. Kalendarz: harmonogramy BLS, BEA, Fed, EBC, BoE, BoJ i ISM (stan ${MAKRO.gen}); godzina BoJ orientacyjna. Reakcja = zmiana ceny od zamknięcia świecy M5 przed publikacją do zamknięcia świecy publikacji (5′), +30′ i +60′, w punktach i w ATR M5 (20 świec). Docelowo plik kalendarza dostarcza zespół danych. Opis, nie sygnał.</p>`;
        $('mkL').onchange = e => { S.mkL = e.target.checked; save(); render(true); }; } } }
  // okno zgodności rynków: ta sama sesja, stan na ostatnią świecę widoku – zmiana od otwarcia sesji kasowej, 30′ i 60′, delta doby, położenie względem VA dziennej
  { const box = $('zgWin'); box.hidden = !S.zgw;
    if (S.zgw) {
      const GR = {US: ['US500', 'US100', 'US30', 'RTY'], EU: ['DE40', 'FR40', 'EU50', 'UK100'], AS: ['J225', 'HK50', 'CN50']}, gk = Object.keys(GR).find(k => GR[k].includes(S.inst));
      const LEAD = ['US500', 'DE40', 'J225'], list = [...new Set([S.inst, ...(gk ? GR[gk] : []), ...LEAD.filter(x => !(gk && GR[gk].includes(x))), 'VIX', 'GOLD'])];
      const lc = cols[cols.length - 1], tEnd = (lc.t2 || lc.t), tm = mmS(D.boxes[lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx)][0]);
      const st = n => { const J = CACHE[n]; if (!J) { needInst(n); return {n, load: 1}; } const P = J[S.day]; if (!P || !P.boxes || !P.boxes.length) return {n, none: 1};
        const B = P.boxes; let e = -1; for (let k = 0; k < B.length; k++) if (B[k] && mmS(B[k][0]) <= tm) e = k; if (e < 0) return {n, none: 1};
        const C0 = B[e][4], fr = B.findIndex(b => b && b[9] === 1), pct = (a, b) => (b - a) / a * 100;
        let acc = 0, vol = 0; for (const c of P.cells) if (c[0] <= e) { acc += c[3] - c[2]; vol += c[2] + c[3]; }
        return {n, t: B[e][0], C: C0, rth: fr >= 0 && fr <= e ? pct(B[fr][1], C0) : null, day: pct(B[0][1], C0), m30: e >= 6 ? pct(B[e - 6][4], C0) : null, m60: e >= 12 ? pct(B[e - 12][4], C0) : null, acc, dv: vol ? acc / vol * 100 : 0,
          va: B[e][5] == null ? null : C0 > B[e][5] ? 1 : C0 < B[e][7] ? -1 : 0, dec: (INSTS[n] || [1, 1])[1]}; };
      const R = list.map(st).map(r => (r.t && tm - mmS(r.t) > 15 ? {...r, old: 1} : r)), me = R[0], sg = v => v == null ? 0 : Math.abs(v) < .02 ? 0 : Math.sign(v);
      const agree = (r, k) => { if (r.old || r.n === me.n || me[k] == null || r[k] == null || !sg(me[k])) return null; const inv = r.n === 'VIX' && me.n !== 'VIX'; if (r.n === 'GOLD' || me.n === 'GOLD') return null; return inv ? sg(r[k]) === -sg(me[k]) : sg(r[k]) === sg(me[k]); };
      const cnt = k => { const a = R.map(r => agree(r, k)).filter(v => v != null); return [a.filter(Boolean).length, a.length]; };
      const fp = v => v == null ? '–' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2).replace('.', ',')}%`, cl = v => v == null || !sg(v) ? '' : v > 0 ? 'buy' : 'sell';
      const cell = (r, k) => { const a = agree(r, k); return `<td class="${cl(r[k])}">${fp(r[k])}${a == null ? '' : a ? ' <b class="zok">✓</b>' : ' <b class="zno">✗</b>'}</td>`; };
      const [a60, n60] = cnt('m60'), [ar, nr] = cnt('rth'), [a30, n30] = cnt('m30');
      $('zgWinPx').innerHTML = `${INST} · ${S.day.slice(8)}.${S.day.slice(5, 7)} · stan na ${tEnd}`;
      $('zgWinB').innerHTML = `<div class="dls"><span>zgodne 30′ <b>${a30}/${n30}</b></span><span>60′ <b>${a60}/${n60}</b></span><span>od otwarcia sesji kas. <b>${ar}/${nr}</b></span></div>`
        + `<table class="zgt"><tr><th>Rynek</th><th>Cena</th><th>od otw. sesji kas.</th><th>od początku doby</th><th>30′</th><th>60′</th><th>Δ doby</th><th>VA dzienna</th></tr>`
        + R.map(r => r.load ? `<tr><td>${r.n}</td><td colspan="7" class="mut">wczytywanie…</td></tr>` : r.none ? `<tr><td>${r.n}</td><td colspan="7" class="mut">brak danych dla tej sesji</td></tr>`
          : `<tr class="${r.n === me.n ? 'me' : ''}"><td>${r.n}${r.n === 'VIX' && me.n !== 'VIX' ? ' <small>(odwrotnie)</small>' : r.n === 'GOLD' ? ' <small>(bez oceny)</small>' : ''}</td><td>${(+r.C).toFixed(r.dec)}<small> ${r.t}${r.old ? ' – nieaktualne' : ''}</small></td>${cell(r, 'rth')}${cell(r, 'day')}${cell(r, 'm30')}${cell(r, 'm60')}<td class="${cl(r.acc)}">${fmt(r.acc, 1)} <small>(${r.dv.toFixed(0)}%)</small></td><td>${r.va == null ? '–' : r.va > 0 ? '<span class="vas up">nad VAH</span>' : r.va < 0 ? '<span class="vas dn">pod VAL</span>' : '<span class="vas in">w VA</span>'}</td></tr>`).join('') + '</table>'
        + `<p class="note">Stan każdego rynku na ostatnią świecę M5 z godziną ≤ ${tEnd} (czas polski) tej samej sesji. ✓ = ruch w tę samą stronę co ${me.n} (VIX: w przeciwną – odwrotna relacja z indeksami), ✗ = w przeciwną; ruch &lt; 0,02% = bez oceny; GOLD bez oceny; rynek, którego ostatnia świeca jest starsza niż 15 min (np. VIX po końcu eksportu, rynek zamknięty), jest „nieaktualny” i nie wchodzi do oceny. Δ doby = delta skumulowana od początku doby (w nawiasie % wolumenu). Grupy: USA (US500, US100, US30, RTY), Europa (DE40, FR40, EU50, UK100), Azja (J225, HK50, CN50) + liderzy innych regionów, VIX i GOLD. Opis, nie testowane jako sygnał.</p>`; } }
  // okno opcji SPX jak w DN v1.9.2 – strona opcje_dn.html (kod okna z DN bez zmian) w ramce; przekazujemy dzień, cenę i godzinę ostatniej świecy widoku oraz motyw
  { const box = $('opWin'); box.hidden = !S.opw;
    if (S.opw) { const lc_ = cols[cols.length - 1], th = document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      const OPG = S.inst === 'VIX' ? 'opcje_vix.html' : 'opcje_dn.html'; $('opWinH').querySelector('b').textContent = S.inst === 'VIX' ? 'Opcje VIX · Barchart (układ DN 1.9.2)' : 'Opcje SPX · jak w DN 1.9.2';   // v2.6: VIX z Capital ↔ opcje VIX
      if (S.inst !== 'US500' && S.inst !== 'VIX') { $('opWinB').innerHTML = '<p class="note" style="padding:8px 4px">Opcje są dla US500 (SPX) i VIX.</p>'; $('opWinPx').innerHTML = ''; }
      else { // strona okna DN wczytywana jako tekst i osadzana przez srcdoc (ramka z adresem bywa blokowana w podglądzie artefaktu); stan przekazujemy wprost do jej boot()
        // v2.5: profil wolumenu DA dnia do ostatniej świecy widoku (cena, wolumen, delta) – do panelu „Wolumen DA · dziś” w Expected Move (zamiast footprintu H1 z DN)
        const liP = DS.cut, pv = {};   // v2.5: koniec widoku i OHLC z DS
        for (const c of (D.cells || [])) { if (c[0] > liP) continue; const q = pv[c[1]] || (pv[c[1]] = [c[1], 0, 0]); q[1] += c[2] + c[3]; q[2] += c[3] - c[2]; }
        const ohlc = (DS.ohlc(S.day, liP) || {}).doba || null;
        const emX = S.inst === 'US500' ? DS.em(S.day) : null, st = {day: S.day, p: lc_.C, t: lc_.t2 || lc_.t, theme: th, ohlc, em1: emX ? {em: emX.em, ctr: emX.ctr, src: emX.src, exp: emX.e1.exp, od: DS.prev(S.day)} : null, prof: Object.values(pv).sort((a, b) => b[0] - a[0])}, key = JSON.stringify([S.day, lc_.C, st.t, th, liP]); let fr = $('opFrame'); if (fr && fr.dataset.page !== OPG) { fr = null; }
        const push = () => { try { const w = fr.contentWindow, st_ = fr._dafSt || st; if (w && w.boot) { w.DAF = st_; w.boot(); fr.dataset.k = fr._dafKey || key; } } catch (e) { console.warn('okno opcji', e); } };   // v2.25: po wczytaniu ramki bierzemy najnowszy stan (dzień mógł się zmienić, gdy dochodziły dane live)
        if (!fr) { $('opWinB').innerHTML = '<iframe id="opFrame" title="Opcje"></iframe>'; fr = $('opFrame'); fr.dataset.k = ''; fr.dataset.page = OPG; fr._dafSt = st; fr._dafKey = key;
          $('opWinB').insertAdjacentHTML('afterbegin', '<p class="note" id="opLoad" style="padding:8px 12px">Wczytywanie okna opcji…</p>');
          fetch(OPG).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(txt => {
            fr.addEventListener('load', () => { const l = $('opLoad'); if (l) l.remove(); fr.dataset.ready = '1'; push(); }, {once: true});
            fr.srcdoc = txt.replace('<head>', '<head><script>window.DAF=' + JSON.stringify(fr._dafSt || st) + '<\/script>'); })
          .catch(e => { const l = $('opLoad'); if (l) l.textContent = 'Nie udało się wczytać okna opcji (' + e.message + ').'; }); }
        else { fr._dafSt = st; fr._dafKey = key; if (fr.dataset.ready && fr.dataset.k !== key) push(); }
        $('opWinPx').innerHTML = `${S.day.slice(8)}.${S.day.slice(5, 7)} · cena ${lc_.C} (${lc_.t2 || lc_.t})`; } } }
  // zakres na najbliższy tydzień z opcji SPX (1–5 DTE): stożek EM z ostatniego zrzutu ≤ wybranej sesji i jego migracja względem wcześniejszego zrzutu
  { const box = $('omWin'); box.hidden = !S.omw;
    if (S.omw) { ohLoad();
      if (!OPH) $('omWinB').innerHTML = '<p class="note">Wczytywanie archiwum opcji…</p>';
      else if (S.inst !== 'US500') { $('omWinB').innerHTML = '<p class="note">Zakres z opcji SPX jest tylko dla US500.</p>'; $('omWinPx').innerHTML = ''; }
      else {
        const SS = OPH.s.filter(q => q.sess <= S.day && q.exps.some(e => e.days <= 7 && e.straddle != null)), fd = d => `${d.slice(8)}.${d.slice(5, 7)}`;
        const close = d => { const P = DATA[d]; if (!P || !P.boxes || !P.boxes.length) return null; const r = P.boxes.filter(b => b[9]); return (r.length ? r[r.length - 1] : P.boxes[P.boxes.length - 1])[4]; };
        const cone = q => { const B = q.basis || 0, c = q.spx + B; return {q, c, pts: q.exps.filter(e => e.days <= 7 && e.straddle != null).sort((a, b) => a.exp < b.exp ? -1 : 1).slice(0, 5).map(e => ({d: e.exp, dte: e.days, em: e.straddle, lo: c - e.straddle, hi: c + e.straddle, ex: close(e.exp), fl: e.flip != null ? e.flip + B : null, gex: e.gex, iv: e.atm_iv}))}; };
        if (!SS.length) { $('omWinB').innerHTML = `<p class="note">Brak zrzutu łańcucha do ${fd(S.day)}.</p>`; }
        else {
          const cur = cone(SS[SS.length - 1]), prevs = SS.slice(0, -1), cmpS = prevs.find(q => q.sess === S.omCmp) || prevs[prevs.length - 1], prv = cmpS ? cone(cmpS) : null;
          const px = close(S.day) ?? cols[cols.length - 1].C, ages = Math.round((new Date(S.day) - new Date(cur.q.sess)) / 864e5);
          $('omWinPx').innerHTML = `zrzut ${fd(cur.q.sess)}${ages ? ` (${ages} dni przed wybraną sesją)` : ''} · środek US500 ${cur.c.toFixed(DEC)}`;
          // wykres stożka: oś X = dni kalendarzowe od zrzutu porównawczego do ostatniego wygaśnięcia
          const allD = [...new Set([cur.q.sess, ...cur.pts.map(p => p.d), ...(prv ? [prv.q.sess, ...prv.pts.map(p => p.d)] : [])])].sort(), d0 = new Date(allD[0]), dn = new Date(allD[allD.length - 1]), span = Math.max(1, (dn - d0) / 864e5);
          const vals = [cur.c, px, ...cur.pts.flatMap(p => [p.lo, p.hi, p.ex, p.fl != null && Math.abs(p.fl - cur.c) < 3 * p.em ? p.fl : null]), ...(prv ? [prv.c, ...prv.pts.flatMap(p => [p.lo, p.hi])] : [])].filter(v => v != null), lo = Math.min(...vals), hi = Math.max(...vals), pd = (hi - lo) * .08 || 10;
          const Wm = 880, Hm = 320, L = 60, R = 130, T = 14, Bm = 36, xs = d => L + ((new Date(d) - d0) / 864e5) / span * (Wm - L - R), ys = v => T + (hi + pd - v) / (hi - lo + 2 * pd) * (Hm - T - Bm);
          let g = ''; const st = (hi - lo) > 400 ? 100 : (hi - lo) > 200 ? 50 : (hi - lo) > 100 ? 25 : 10;
          for (let v = Math.ceil((lo - pd) / st) * st; v <= hi + pd; v += st) g += `<line x1="${L}" x2="${Wm - R + 10}" y1="${ys(v)}" y2="${ys(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${ys(v) + 3.5}" text-anchor="end" font-size="10" fill="var(--mut)">${v}</text>`;
          for (let k = 0; k <= span; k++) { const dd_ = new Date(d0.getTime() + k * 864e5), ds = dd_.toISOString().slice(0, 10), wk = dd_.getUTCDay(); if (wk === 0 || wk === 6) { g += `<rect x="${xs(ds) - (Wm - L - R) / span / 2}" y="${T}" width="${(Wm - L - R) / span}" height="${Hm - T - Bm}" fill="var(--line)" opacity=".35"/>`; continue; }
            g += `<text x="${xs(ds)}" y="${Hm - 18}" text-anchor="middle" font-size="10" fill="${ds === S.day ? 'var(--ink)' : 'var(--mut)'}" font-weight="${ds === S.day ? 700 : 400}">${fd(ds)}</text><text x="${xs(ds)}" y="${Hm - 6}" text-anchor="middle" font-size="9" fill="var(--mut)">${['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'][wk]}</text>`; }
          const poly = (C, fill, stroke, dash, op) => { const P = C.pts; if (!P.length) return ''; const up = [[xs(C.q.sess), ys(C.c)], ...P.map(p => [xs(p.d), ys(p.hi)])], dnL = P.slice().reverse().map(p => [xs(p.d), ys(p.lo)]);
            return `<polygon points="${[...up, ...dnL].map(q => q.join(',')).join(' ')}" fill="${fill}" opacity="${op}" stroke="none"/><polyline points="${up.map(q => q.join(',')).join(' ')}" fill="none" stroke="${stroke}" stroke-width="2" ${dash ? `stroke-dasharray="${dash}"` : ''}/><polyline points="${[[xs(C.q.sess), ys(C.c)], ...P.map(p => [xs(p.d), ys(p.lo)])].map(q => q.join(',')).join(' ')}" fill="none" stroke="${stroke}" stroke-width="2" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`; };
          if (prv) g += poly(prv, 'var(--mut)', 'var(--mut)', '5 4', .08);
          g += poly(cur, 'var(--opt)', 'var(--opt)', '', .16);
          g += `<line x1="${xs(cur.q.sess)}" x2="${xs(cur.pts.length ? cur.pts[cur.pts.length - 1].d : cur.q.sess)}" y1="${ys(cur.c)}" y2="${ys(cur.c)}" stroke="var(--opt)" stroke-dasharray="1 3"/>`;
          cur.pts.forEach(p => { g += `<g><title>${fd(p.d)} (${p.dte} DTE od ${fd(cur.q.sess)}): ± ${p.em.toFixed(1)} → ${p.lo.toFixed(DEC)} – ${p.hi.toFixed(DEC)}</title><line x1="${xs(p.d)}" x2="${xs(p.d)}" y1="${ys(p.hi)}" y2="${ys(p.lo)}" stroke="var(--opt)" stroke-width="1.2"/><circle cx="${xs(p.d)}" cy="${ys(p.hi)}" r="3.5" fill="var(--opt)"/><circle cx="${xs(p.d)}" cy="${ys(p.lo)}" r="3.5" fill="var(--opt)"/></g>`; });
          // GEX = 0 (gamma flip) każdej serii: poziom, przy którym łączna gamma dealerów zmienia znak
          for (const [C, col, dash, op] of [[prv, 'var(--mut)', '3 3', .8], [cur, 'var(--ewr)', '4 2', 1]]) { if (!C) continue; const F = C.pts.filter(p => p.fl != null && p.fl >= lo - pd && p.fl <= hi + pd); if (!F.length) continue;
            if (F.length > 1) g += `<polyline points="${F.map(p => xs(p.d) + ',' + ys(p.fl)).join(' ')}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="${dash}" opacity="${op}"/>`;
            g += F.map(p => `<g><title>GEX = 0 (gamma flip) serii ${fd(p.d)} ze zrzutu ${fd(C.q.sess)}: US500 ≈ ${p.fl.toFixed(DEC)}${p.gex != null ? ` · GEX serii ${p.gex > 0 ? '+' : ''}${p.gex.toFixed(2)} mld $/1%` : ''} – ${px > p.fl ? 'cena nad (dodatnia gamma – ruchy gaszone)' : 'cena pod (ujemna gamma – ruchy mogą się wydłużać)'}</title><path d="M${xs(p.d) - 6},${ys(p.fl)} h12 M${xs(p.d)},${ys(p.fl) - 6} v12" stroke="${col}" stroke-width="2.4" opacity="${op}"/></g>`).join('');
            if (C === cur) { const lf = F[F.length - 1]; g += `<text x="${xs(lf.d) + 8}" y="${ys(lf.fl) + 4}" font-size="10" font-weight="700" fill="var(--ewr)">GEX 0 ${lf.fl.toFixed(0)}</text>`; } }
          const lp = cur.pts[cur.pts.length - 1]; if (lp) g += `<text x="${xs(lp.d) + 8}" y="${ys(lp.hi) + 4}" font-size="10.5" font-weight="700" fill="var(--opt)">${lp.hi.toFixed(0)}</text><text x="${xs(lp.d) + 8}" y="${ys(lp.lo) + 4}" font-size="10.5" font-weight="700" fill="var(--opt)">${lp.lo.toFixed(0)}</text><text x="${xs(lp.d) + 8}" y="${ys(cur.c) + 4}" font-size="10" fill="var(--opt)">środek ${cur.c.toFixed(0)}</text>`;
          if (prv && prv.pts.length) { const pp = prv.pts[prv.pts.length - 1]; g += `<text x="${xs(pp.d) + 8}" y="${ys(pp.hi) - 4}" font-size="9.5" fill="var(--mut)">${fd(prv.q.sess)}</text>`; }
          // zamknięcia US500 w znanych sesjach (od zrzutu porównawczego)
          const cl = Object.keys(DATA).filter(d => d >= allD[0] && d <= S.day).sort().map(d => [d, close(d)]).filter(q => q[1] != null);
          if (cl.length) g += `<polyline points="${cl.map(q => xs(q[0]) + ',' + ys(q[1])).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="2"/>` + cl.map(q => `<circle cx="${xs(q[0])}" cy="${ys(q[1])}" r="3" fill="var(--ink)"><title>${fd(q[0])}: zamknięcie US500 ${q[1].toFixed(DEC)}</title></circle>`).join('');
          for (const C of [cur, prv].filter(Boolean)) C.pts.forEach(p => { if (p.ex == null) return; const ok = p.ex >= p.lo && p.ex <= p.hi; g += `<g><title>${fd(p.d)}: zamknięcie ${p.ex.toFixed(DEC)} – ${ok ? 'w' : 'poza'} zakresem ze zrzutu ${fd(C.q.sess)} (${p.lo.toFixed(0)}–${p.hi.toFixed(0)})</title><rect x="${xs(p.d) - 5}" y="${ys(p.ex) - 5}" width="10" height="10" transform="rotate(45 ${xs(p.d)} ${ys(p.ex)})" fill="${ok ? 'var(--buy)' : 'var(--sell)'}" stroke="var(--panel)"/></g>`; });
          // podsumowanie: zakres tygodnia teraz vs wcześniej
          const wk = cur.pts[cur.pts.length - 1], pk = prv && prv.pts.length ? prv.pts[prv.pts.length - 1] : null, sg = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(0);
          let t = `<div class="omh"><div><span>Zakres do ${wk ? fd(wk.d) : '–'} (${wk ? wk.dte + ' DTE' : ''})</span><b>${wk ? wk.lo.toFixed(0) + ' – ' + wk.hi.toFixed(0) : '–'}</b><i>± ${wk ? wk.em.toFixed(0) : '–'} pkt od środka ${cur.c.toFixed(0)} · cena ${px.toFixed(DEC)} = ${wk ? Math.round((px - cur.c) / wk.em * 100) : 0}% zakresu ${px >= cur.c ? 'w górę' : 'w dół'}</i></div>`;
          const dw = C => { const p = C.pts[C.pts.length - 1]; return p ? p.em / Math.sqrt(Math.max(1, p.dte)) : null; }, w1 = dw(cur), w0 = prv ? dw(prv) : null;
          if (pk) t += `<div><span>Migracja vs zrzut ${fd(prv.q.sess)}</span><b>środek ${sg(cur.c - prv.c)} · zakres dzienny ${w0 ? sg((w1 / w0 - 1) * 100) + '%' : '–'}</b><i>wtedy do ${fd(pk.d)}: ${pk.lo.toFixed(0)} – ${pk.hi.toFixed(0)} (± ${pk.em.toFixed(0)})${cur.c - prv.c > 0 ? ' · zakres przesunął się w górę' : cur.c - prv.c < 0 ? ' · zakres przesunął się w dół' : ''}${w0 ? `; ruch wyceniany na 1 dzień (EM/√DTE) ± ${w1.toFixed(0)} vs ± ${w0.toFixed(0)}` : ''}</i></div>`;
          { const fls = cur.pts.filter(p => p.fl != null); const nf = fls[0]; t += `<div class="omg"><span>GEX = 0 (gamma flip)</span><b>${nf ? nf.fl.toFixed(0) : '–'}</b><i>${nf ? `seria ${fd(nf.d)} · cena ${px > nf.fl ? 'nad – dodatnia gamma, ruchy gaszone' : 'pod – ujemna gamma, ruchy mogą się wydłużać'} (${sg(px - nf.fl)} pkt)` : 'brak przejścia GEX przez zero w zakresie strike\'ów tych serii'}${fls.length > 1 ? ' · dalsze serie: ' + fls.slice(1).map(p => fd(p.d) + ' ' + p.fl.toFixed(0)).join(', ') : ''}</i></div>`; }
          { // v1.3 krzywa zmienności (term structure): IV ATM najbliższej vs najdalszej serii ≤ 7 DTE w zrzucie
            const ivc = C => { const P = C ? C.pts.filter(p => p.iv != null) : []; if (P.length < 2) return P.length ? {one: P[0]} : null; const a = P[0], b = P[P.length - 1];
              return {a, b, sl: b.iv - a.iv, P}; };
            const k1 = ivc(cur), k0 = prv ? ivc(prv) : null, lab = sl => sl > .5 ? ['normalna ↗', 'buy', 'dalsze terminy droższe – spokój, rynek nie płaci za ochronę na najbliższe dni'] : sl < -.5 ? ['odwrócona ↘', 'sell', 'najbliższe dni droższe niż dalsze – stres, rynek wycenia ruch teraz'] : ['płaska →', '', 'bez wyraźnego nachylenia'];
            if (k1 && !k1.one) { const [L_, cl_, ds_] = lab(k1.sl), spark = (() => { const W = 150, H = 34, ivs = k1.P.map(p => p.iv), mn = Math.min(...ivs), mx = Math.max(...ivs), rg = mx - mn || 1;
                return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block;margin-top:3px"><polyline points="${k1.P.map((p, i) => `${6 + i / (k1.P.length - 1) * (W - 12)},${H - 5 - (p.iv - mn) / rg * (H - 10)}`).join(' ')}" fill="none" stroke="var(--opt)" stroke-width="2"/>${k1.P.map((p, i) => `<circle cx="${6 + i / (k1.P.length - 1) * (W - 12)}" cy="${H - 5 - (p.iv - mn) / rg * (H - 10)}" r="2.5" fill="var(--opt)"><title>${fd(p.d)} (${p.dte} DTE): IV ATM ${p.iv.toFixed(1)}%</title></circle>`).join('')}</svg>`; })();
              t += `<div title="IV ATM po wygaśnięciach ze zrzutu ${fd(cur.q.sess)}: ${k1.P.map(p => `${p.dte} DTE ${p.iv.toFixed(1)}%`).join(' · ')}. Status: opis – wpływu krzywej na dzień nie testowaliśmy (test reżimu po eksporcie historii Option Edge)."><span>Krzywa zmienności (IV ATM)</span><b class="${cl_}">${L_} ${k1.sl > 0 ? '+' : ''}${k1.sl.toFixed(1)} pp</b><i>${k1.a.dte} DTE ${k1.a.iv.toFixed(1)}% → ${k1.b.dte} DTE ${k1.b.iv.toFixed(1)}% · ${ds_}${k0 && !k0.one ? ` · zrzut ${fd(prv.q.sess)}: ${k0.sl > 0 ? '+' : ''}${k0.sl.toFixed(1)} pp (${lab(k0.sl)[0]})` : ''}</i>${spark}</div>`; }
            else if (k1 && k1.one) t += `<div title="W zrzucie jest tylko jedna seria ≤ 7 DTE – do krzywej potrzeba co najmniej dwóch wygaśnięć (pobierz łańcuch z kilkoma seriami, np. 1–5 DTE)."><span>Krzywa zmienności (IV ATM)</span><b>–</b><i>tylko 1 seria (${fd(k1.one.d)}, ${k1.one.dte} DTE): IV ATM ${k1.one.iv.toFixed(1)}%${k0 && !k0.one ? ` · zrzut ${fd(prv.q.sess)}: ${k0.a.dte} DTE ${k0.a.iv.toFixed(1)}%, krzywa ${lab(k0.sl)[0]} ${k0.sl > 0 ? '+' : ''}${k0.sl.toFixed(1)} pp` : ''}</i></div>`; }
          t += `</div>`;
          t += `<svg viewBox="0 0 ${Wm} ${Hm}" width="100%" style="display:block;margin:4px 0;cursor:crosshair"${xhA({x0: L, x1: Wm - R, y0: T, y1: Hm - Bm, v0: lo - pd, v1: hi + pd, f: 'p', ys: 'l', xm: 'p', xl: Array.from({length: span + 1}, (_, k) => fd(new Date(d0.getTime() + k * 864e5).toISOString().slice(0, 10))).join('|')})}>${g}</svg>`;
          t += `<div class="omk"><span><i style="background:var(--opt);opacity:.5"></i>zakres EM z ostatniego zrzutu</span>${prv ? `<span><i class="d"></i>zakres ze zrzutu ${fd(prv.q.sess)}</span>` : ''}<span><i style="background:var(--ink);height:2px"></i>zamknięcia US500</span><span><b style="color:var(--buy)">◆</b>/<b style="color:var(--sell)">◆</b> zamknięcie w dniu wygaśnięcia w / poza zakresem</span><span><b style="color:var(--ewr)">✚</b> GEX = 0 (gamma flip) serii</span></div>`;
          if (prevs.length) t += `<div class="dls" style="border:0"><span>porównaj ze zrzutem:</span><span class="seg">${prevs.slice(-6).map(q => `<button data-omc="${q.sess}" class="${prv && q.sess === prv.q.sess ? 'on' : ''}">${fd(q.sess)}</button>`).join('')}</span></div>`;
          t += `<div class="optab"><table><tr><th>Dzień (wygaśnięcie)</th><th>DTE</th><th>± EM</th><th>zakres US500</th><th>IV ATM</th><th>GEX 0</th><th>GEX serii</th>${prv ? `<th>wcześniej (${fd(prv.q.sess)})</th><th>zmiana</th>` : ''}<th>zamknięcie</th></tr>` + cur.pts.map(p => { const o = prv && prv.pts.find(z => z.d === p.d), ok = p.ex != null ? p.ex >= p.lo && p.ex <= p.hi : null;
            return `<tr><td>${fd(p.d)} <small>${['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'][new Date(p.d).getUTCDay()]}</small></td><td>${p.dte}</td><td>± ${p.em.toFixed(1)}</td><td><b>${p.lo.toFixed(0)} – ${p.hi.toFixed(0)}</b></td><td>${p.iv != null ? p.iv.toFixed(1) + '%' : '–'}</td><td>${p.fl != null ? p.fl.toFixed(0) : '<small>–</small>'}</td><td class="${p.gex < 0 ? 'sell' : p.gex > 0 ? 'buy' : ''}">${p.gex != null ? (p.gex > 0 ? '+' : '') + p.gex.toFixed(2) : '–'}</td>${prv ? `<td>${o ? o.lo.toFixed(0) + ' – ' + o.hi.toFixed(0) : '<small>–</small>'}</td><td>${o ? `<small class="${p.lo + p.hi > o.lo + o.hi ? 'buy' : 'sell'}">środek ${sg((p.lo + p.hi - o.lo - o.hi) / 2)}</small> · <small>szer. ${sg(p.em - o.em)}</small>` : ''}</td>` : ''}<td>${p.ex != null ? `${p.ex.toFixed(DEC)} <b class="${ok ? 'zok' : 'zno'}">${ok ? '✓' : '✗'}</b>` : '<small>–</small>'}</td></tr>`; }).join('') + `</table></div>`;
          t += `<p class="note">Zakres = środek (SPX z dnia zrzutu + baza US500 − SPX) ± straddle ATM serii wygasającej w danym dniu – rynek opcji wycenia ruch do tego dnia; zamknięcie w zakresie ma przy rozkładzie normalnym ok. 58% szans. Zrzut: ostatni z archiwum DN do wybranej sesji (wycena na zamknięcie; ${OPH.s.length} zrzutów od ${fd(OPH.s[0].sess)}). Migracja = jak przesunął się środek i zmieniła szerokość zakresu na ten sam lub najdalszy dzień względem wcześniejszego zrzutu. Szare pasy = weekend. GEX = 0 (gamma flip): poziom US500, przy którym łączna gamma dealerów w danej serii zmienia znak (konwencja: call +, put −) – nad nim ruchy są zwykle gaszone, pod nim mogą się wydłużać; brak, gdy GEX nie przechodzi przez zero w zakresie strike'ów. Migracja szerokości porównuje ruch wyceniany na 1 dzień (EM/√DTE), bo zrzuty mają różne horyzonty. Opis wyceny rynku, nie prognoza.</p>`;
          { // v1.3 profil gamma i zabezpieczenia animatorów dla wybranej sesji (tools/hedge_lines.py): łączny GEX w funkcji ceny + przepływ przy ruchu o ± EM
            const O3 = DATA[S.day] && DATA[S.day].opt, h = O3 && O3.hl;
            if (h && h.curve && h.curve[0].length > 3) { const cv = h.curve, xs_ = cv.map(q => q[0]), gx = cv.map(q => q[3]), fd_ = cv.map(q => q[1]), fu_ = cv.map(q => q[2]);
              const W2 = 880, H1 = 150, H2 = 110, L2 = 60, R2 = 20, x0 = Math.min(...xs_), x1 = Math.max(...xs_), X = v => L2 + (v - x0) / (x1 - x0) * (W2 - L2 - R2);
              const gm = Math.max(...gx.map(Math.abs), .1), Yg = v => 10 + (gm - v) / (2 * gm) * (H1 - 20), fm = Math.max(...fd_.map(Math.abs), ...fu_.map(Math.abs), .1), Yf = v => H1 + 10 + (fm - v) / (2 * fm) * (H2 - 20);
              const pl = (ys, Y) => xs_.map((x, i) => `${X(x).toFixed(1)},${Y(ys[i]).toFixed(1)}`).join(' ');
              let g2 = `<line x1="${L2}" x2="${W2 - R2}" y1="${Yg(0)}" y2="${Yg(0)}" stroke="var(--mut)"/><line x1="${L2}" x2="${W2 - R2}" y1="${Yf(0)}" y2="${Yf(0)}" stroke="var(--mut)"/>`
                + `<polygon points="${X(x0)},${Yg(0)} ${pl(gx, Yg)} ${X(x1)},${Yg(0)}" fill="var(--opt)" opacity=".15"/><polyline points="${pl(gx, Yg)}" fill="none" stroke="var(--opt)" stroke-width="2"/>`
                + `<polyline points="${pl(fd_, Yf)}" fill="none" stroke="var(--sell)" stroke-width="1.8"/><polyline points="${pl(fu_, Yf)}" fill="none" stroke="var(--buy)" stroke-width="1.8"/>`
                + `<text x="${L2 - 6}" y="${Yg(gm) + 8}" text-anchor="end" font-size="10" fill="var(--mut)">+${gm.toFixed(1)}</text><text x="${L2 - 6}" y="${Yg(-gm)}" text-anchor="end" font-size="10" fill="var(--mut)">−${gm.toFixed(1)}</text><text x="${L2 + 4}" y="${Yg(gm) + 9}" font-size="10" fill="var(--opt)" font-weight="700">GEX (mld $ / 1%) w funkcji ceny</text>`
                + `<text x="${L2 + 4}" y="${H1 + 20}" font-size="10" fill="var(--mut)"><tspan fill="var(--sell)" font-weight="700">przepływ przy spadku o EM</tspan> · <tspan fill="var(--buy)" font-weight="700">przy wzroście o EM</tspan> (mld $; + kupują, − sprzedają)</text>`;
              for (let v = Math.ceil(x0 / 50) * 50; v <= x1; v += 50) g2 += `<line x1="${X(v)}" x2="${X(v)}" y1="8" y2="${H1 + H2}" stroke="var(--line)" opacity=".6"/><text x="${X(v)}" y="${H1 + H2 + 12}" text-anchor="middle" font-size="10" fill="var(--mut)">${v}</text>`;
              const mk = (v, col, lab, dash) => v == null || v < x0 || v > x1 ? '' : `<line x1="${X(v)}" x2="${X(v)}" y1="8" y2="${H1 + H2}" stroke="${col}" stroke-width="1.6" stroke-dasharray="${dash}"/><text x="${X(v) + 3}" y="${H1 - 4}" font-size="9.5" font-weight="700" fill="${col}">${lab}</text>`;
              (h.g0 || []).forEach(v => g2 += mk(v, 'var(--ewr)', 'GEX 0 ' + v.toFixed(0), '4 2'));
              g2 += mk(O3.asym, 'var(--sell)', 'asym. ' + (O3.asym || 0).toFixed(0), '6 2 1 2') + mk(O3.sqz, 'var(--buy)', 'squeeze ' + (O3.sqz || 0).toFixed(0), '6 2 1 2');
              const lp = close(S.day); if (lp != null) g2 += mk(lp, 'var(--ink)', 'cena ' + lp.toFixed(0), '');
              t += `<div class="dlt" style="margin-top:10px">Profil gamma i zabezpieczenia animatorów · zrzut dla sesji ${fd(S.day)} (serie ${h.exps.map(fd).join(', ')})</div><svg viewBox="0 0 ${W2} ${H1 + H2 + 16}" width="100%" style="display:block;cursor:crosshair"${xhA({x0: L2, x1: W2 - R2, y0: 8, y1: H1 + H2, xa: x0, xb: x1, xf: 'v'})}>${g2}</svg>`
                + `<p class="note">Górny wykres: łączny GEX, gdyby SPX był na danej cenie (przeliczone na US500). Nad zerem dodatnia gamma, ruchy są gaszone; pod zerem ujemna, ruchy mogą się wydłużać. Szczyt ${h.gpk[1] > 0 ? '+' : ''}${h.gpk[1]} przy ${h.gpk[0].toFixed(0)}, dołek ${h.gtr[1]} przy ${h.gtr[0].toFixed(0)}; przy środku ${h.gspot > 0 ? '+' : ''}${h.gspot} mld $. Dolny: ile SPX animatorzy kupiliby (+) albo sprzedali (−) przy ruchu o ± ${h.m} pkt z danej ceny. Linia asymetrii: czerwona przechodzi przez zero, pod nią spadki są dobijane. Linia squeeze: zielona przechodzi przez zero, pod nią wzrosty są podbijane. Założenie pozycji: calle kupione, puty sprzedane – inni dostawcy (model z przepływów) potrafią dać przeciwny znak. Status: opis.</p>`; }
            else if (O3 && !h) t += `<p class="note">Profil gamma: brak przeliczenia dla tej sesji (uruchom tools/hedge_lines.py dla zrzutu łańcucha).</p>`; }
          $('omWinB').innerHTML = t;
          box.querySelectorAll('[data-omc]').forEach(b => b.onclick = () => { S.omCmp = b.dataset.omc; save(); render(true); }); } } } }
  // v1.3 pakiet dla agenta: stan sesji świeca po świecy + zdarzenia + poziomy, każdy element ze statusem z testów (tools/agent_export.js zapisuje go do JSON)
  try { const ST = {'Absorpcja': 'bez przewagi (sama); przy poziomie ★★ obserwacja: +0,40 ATR/30 min, n 113; permutacja p 0,11', 'Wyczerpanie': 'bez przewagi', 'Uwięzieni traderzy': 'bez przewagi',
      'Odwrócona strefa': 'bez przewagi', 'Order Block': 'M15: zbieranie danych; M5: bez przewagi', 'VA → POC': 'W1 z klatką LVN: obserwacja; bez klatki: opis; P1 z agresją: zbieranie danych', 'FVG': 'bez przewagi', 'Strefa imbalansów': 'obserwacja', 'Strefa z poprzednich sesji': 'opis', 'Dywergencja': 'bez przewagi (po dywergencji ruch częściej idzie dalej)',
      'Wybicie poziomu': 'PDH/PDL ze stopem za poziomem: przewaga +0,23 R (n 117; w teście poza próbą 19.11 same poziomy bez przewagi); delta przebicia zgodna: obserwacja (+10,6 pp kontynuacji); IB i inne: bez przewagi', 'Naked POC / VA': 'bez przewagi (magnes)', 'Opcje': 'zbieranie danych',
      'VA dzienna': 'opis (powrót do POC tylko w równowadze)', 'VWAP': 'opis', 'DVMZ': 'opis', 'Niedokończona aukcja': 'opis (powrót do słabych high/low: brak dowodu, test 14.11)', 'HVN / LVN': 'opis', 'Delta acc': 'opis', 'Sesja': 'opis'};
    const r2 = v => v == null ? null : Math.round(v * 100) / 100, LPa = cols.length ? cols[cols.length - 1].C : null;
    window.__AGENT = {inst: INST, day: S.day, tf: S.tf, range: S.rng, gen: new Date().toISOString(),
      uwaga: 'Analiza rynku, nie rekomendacja. Statusy z testów z grupą kontrolną (DA Flow / research). Elementy „bez przewagi” i „opis” to kontekst, nie sygnał.',
      kontekst: {atr5: ATRB ? r2(ATRB.atr) : null, atr_zuzyte_pct: ATRB && ATRB.used != null ? Math.round(ATRB.used) : null, cena: LPa,
        opcje: DATA[S.day].opt ? Object.fromEntries(Object.entries(DATA[S.day].opt).filter(([k]) => k !== 'hl')) : null},
      swiece: cols.map(c => ({t: c.t, o: c.O, h: c.H, l: c.L, c: c.C, wol: c.v, delta: c.d, delta_pct: c.v ? Math.round(c.d / c.v * 100) : 0, cvd: c.acc, wol_x_sr: c.x != null ? r2(c.x) : null,
        poc_swiecy: c.pocK, va_dnia: [c.val ?? null, c.poc ?? null, c.vah ?? null], sesja_kasowa: !!c.rth})),
      zdarzenia: EV.map(e => { const ce = cols[e.i], px = ce ? (e.side > 0 ? ce.L : ce.H) : null, ws = px == null ? 1 : Math.max(1, new Set(POOL.filter(q => Math.abs(q.v - px) <= TOLW).map(q => q.g)).size); return {t: e.t, typ: e.typ, strona: e.side, opis: e.txt, poziomy: e.lvl || null, waga: ws, poziomy_w_poblizu: px == null ? [] : POOL.filter(q => Math.abs(q.v - px) <= TOLW).map(q => q.lab),
        status: e.typ === 'Absorpcja' ? (ws >= 2 ? 'obserwacja: absorpcja przy poziomie ★★ (+0,40 ATR/30 min, n 113; test permutacyjny 14.11: p 0,11 – niepotwierdzone) – najlepszy element intraday, ale bez pewności' : 'bez przewagi') : (ST[e.typ] || 'opis')}; }),
      poziomy: LEV.map(q => ({cena: r2(q[0]), nazwa: q[3]})).filter(q => q.cena != null && Number.isFinite(q.cena))}; } catch (err) { window.__AGENT = {blad: String(err)}; }
  // v1.4 znacznik stanu w nagłówku (jak etap Filtr w specyfikacji bota): sygnał tylko z reguł v0 – R1 wybicie PDH/PDL, R2 absorpcja przy poziomie ★★ –
  // na ostatniej świecy w widoku (lub poprzedniej); blokady: makro wysokiej wagi ± 15 min, ATR zużyty > 100%, ostatnie 30 min sesji DA; obok flagi braków danych
  try { mkLoad(); const el = $('stat'), n = cols.length, lc = n ? cols[n - 1] : null, A = window.__AGENT || {}, ZD = A.zdarzenia || [];
    const sig = [], blk = [], dat = [];
    const r1 = e => e.typ === 'Wybicie poziomu' && ((/PDH/.test(e.txt) && e.side > 0) || (/PDL/.test(e.txt) && e.side < 0)) && cols[e.i] && cols[e.i].rth;   // R1: zamknięcie nad PDH / pod PDL w sesji kasowej, pierwsze na poziom
    const r1first = new Set(); { const seen = new Set(); EV.forEach((e, k) => { if (!r1(e)) return; const key = /PDH/.test(e.txt) ? 'H' : 'L'; if (!seen.has(key)) { seen.add(key); r1first.add(k); } }); }
    EV.forEach((e, k) => { if (e.i < n - 2) return; const z = ZD[k] || {};
      if (r1first.has(k)) sig.push(`R1 wybicie ${e.side > 0 ? 'PDH ↑ long' : 'PDL ↓ short'} ${e.t} (niepotwierdzone)`);
      if (e.typ === 'Absorpcja' && (z.waga || 1) >= 2) sig.push(`R2 absorpcja ★★ ${e.side > 0 ? '↑' : '↓'} ${e.t}`); });
    if (lc) { const tm = mmS(lc.t);
      if (MAKRO && MAKRO.ev) MAKRO.ev.filter(m => m.sess === S.day && m.imp >= 3 && Math.abs(mmS(m.t) - tm) <= 15).forEach(m => blk.push(`makro ${m.t} ${m.nm}`));
      if (ATRB && ATRB.used != null && ATRB.n >= 3 && ATRB.used > 100) blk.push(`ATR zużyty ${Math.round(ATRB.used)}%`);
      if (tm >= mmS('22:30')) blk.push('ostatnie 30 min sesji – tylko zamykanie');
      try { if (window.DAF_RISK) DAF_RISK.blocks().forEach(x => blk.push(x)); } catch (e) {} }   // v2.27 NO-TRADE MAKRO (teraz) i przeterminowany feed
    // v1.5 stan dwóch profili (research/dwa_profile, 14.11): profil przed sesją vs sesja kasowa do świecy i−1 (min. 12 świec 5 min);
    // RÓWNOWAGA = POC sesji w VA sprzed sesji, NAD / POD = POC sesji nad VAH / pod VAL sprzed sesji. R3 = odbicie od krawędzi VA sesji tylko w RÓWNOWADZE.
    let DP = null;
    { const DD = DATA[S.day], BX = DD.boxes, last = Number.isFinite(RL) ? RL : BX.length - 1, R0x = BX.findIndex(b => b && b[9] === 1);
      const vaR = sel => { const pm = new Map(); for (const [bi, p, bd, ak] of DD.cells) if (sel(bi)) pm.set(p, (pm.get(p) || 0) + bd + ak);
        const ks = [...pm.keys()].sort((a, b) => a - b); if (!ks.length) return null; const vs = ks.map(k => pm.get(k)), tot = vs.reduce((a, b) => a + b, 0);
        let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, ac = vs[pi];
        while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; }
        return {vah: ks[a1], poc: ks[pi], val: ks[a0]}; };
      if (R0x >= 12 && last >= R0x) {
        const pre = vaR(bi => bi < R0x), nR = BX.slice(R0x, last + 1).filter(b => b && b[9] === 1).length;
        const stOf = ses => !pre || !ses ? null : ses.poc > pre.vah ? 'NAD' : ses.poc < pre.val ? 'POD' : 'RÓWNOWAGA';
        if (nR > 12) for (const i of [last - 1, last]) { const b = BX[i]; if (!b || b[9] !== 1) continue;
          const ses = vaR(bi => bi >= R0x && bi < i && BX[bi] && BX[bi][9] === 1), st_ = stOf(ses); if (i === last) DP = {st: st_, pre, ses};
          if (st_ === 'RÓWNOWAGA' && ATRB && ATRB.atr && ses.vah - ses.val >= .10 * ATRB.atr) {
            if (b[2] >= ses.vah && b[4] < ses.vah && b[4] > ses.poc) sig.push(`R3 odbicie od VAH sesji ↓ short ${b[0]} (cel POC ${ses.poc})`);
            if (b[3] <= ses.val && b[4] > ses.val && b[4] < ses.poc) sig.push(`R3 odbicie od VAL sesji ↑ long ${b[0]} (cel POC ${ses.poc})`); } }
        else DP = {st: null, pre}; } }
    const Bd = (DATA[S.day].boxes || []).filter(b => b), lastB = Bd.length ? Bd[Bd.length - 1][0] : null;
    if (Number.isFinite(RL)) dat.push(`odtwarzanie do ${lc ? lc.t : '–'}`);
    if (lastB && lastB < '22:50') dat.push(`dane sesji do ${lastB}`);
    if (INST === 'US500' && !DATA[S.day].opt && !DATA[S.day].opt0) dat.push('brak zrzutu opcji');
    if (MAKRO === null) dat.push('kalendarz makro: wczytywanie');
    const st = !lc ? 'brak' : sig.length && !blk.length ? 'sig' : sig.length ? 'blk' : 'wait';
    el.className = 'stat ' + st;
    el.innerHTML = (st === 'sig' ? `<b>SYGNAŁ – OBSERWACJA</b> ${sig.join(' · ')}` : st === 'blk' ? `<b>ZABLOKOWANY</b> ${sig.join(' · ')} — ${blk.join(' · ')}` : st === 'wait' ? `<b>CZEKAJ</b> brak sygnału z reguł R1–R3${blk.length ? ' — blokada: ' + blk.join(' · ') : ''}` : '<b>BRAK DANYCH</b>')
      + (DP && DP.st ? `<span class="statd">dzień: <b>${DP.st}</b> (POC sesji ${DP.ses.poc} vs VA przed sesją ${DP.pre.val}–${DP.pre.vah})</span>` : DP && DP.pre ? '<span class="statd">dzień: stan od 2. godziny sesji</span>' : '')
      + (dat.length ? `<span class="statd">${dat.join(' · ')}</span>` : '');
    el.title = 'Stan jak etap Filtr bota (v1.5, 14.11): żadna reguła nie ma przewagi potwierdzonej poza próbą – wszystkie to obserwacje do zbierania na papierze. R1 wybicie PDH/PDL: niepotwierdzone poza próbą (M1 US500 24.08–13.11, n 21/35, ok. −0,2 R). R2 absorpcja przy poziomie ★★: obserwacja (permutacja p 0,11). R3 odbicie od krawędzi VA sesji przy RÓWNOWADZE dwóch profili (POC sesji w VA sprzed sesji), cel POC sesji, stop za krawędzią o pół odległości krawędź–POC: obserwacja (DA Flow +0,30 R vs losowe, n 68; M1 US500 +0,25, n 33, przedział obejmuje zero; działało w X–XI). Stan dnia: RÓWNOWAGA / NAD / POD = POC sesji kasowej względem VA sprzed sesji (od 2. godziny sesji). Liczone na ostatniej świecy i poprzedniej. Blokady: makro wysokiej wagi ± 15 min, ATR zużyty > 100%, ostatnie 30 min sesji DA. Analiza rynku, nie rekomendacja.'; } catch (err) { const el = $('stat'); if (el) el.textContent = ''; }
  { const box = $('evWin'); box.hidden = !S.evw;
    if (S.evw) {
      const TYP = ['Wybicie poziomu', 'VA dzienna', 'VWAP', 'Naked POC / VA', 'Opcje', 'Strefa imbalansów', 'Odwrócona strefa', 'Order Block', 'FVG', 'VA → POC', 'Strefa z poprzednich sesji', 'Dywergencja', 'Wyczerpanie', 'Absorpcja', 'Nieefektywna agresja', 'Uwięzieni traderzy', 'DVMZ', 'Delta acc', 'HVN / LVN', 'Niedokończona aukcja', 'Sesja', 'Makro'], F = S.evF || {}, on_ = t => F[t] ?? !['Niedokończona aukcja', 'HVN / LVN', 'FVG'].includes(t);   // UA domyślnie wyłączone – jest ich dużo
      EV.forEach(e => { if (e.lvl == null) { e.w = 0; return; } const [a, b] = Array.isArray(e.lvl) ? e.lvl : [e.lvl, e.lvl], nb = POOL.filter(q => q.v >= a - TOLW && q.v <= b + TOLW), gs = new Set(nb.map(q => q.g));
        const own = e.typ === 'VWAP' ? 'VWAP' : e.typ === 'VA dzienna' ? 'VA' : e.typ.startsWith('Strefa') ? 'strefa' : e.typ === 'Opcje' ? 'opcje' : e.typ.startsWith('Naked') ? 'naked' : /ONH|ONL/.test(e.txt) ? 'noc' : /IBH|IBL/.test(e.txt) ? 'IB' : /D-1 kas/.test(e.txt) ? 'D-1 VA' : /PDH|PDL/.test(e.txt) ? 'D-1' : 'inne';
        if (e.typ.startsWith('Strefa')) e.zw = new Set(nb.map(q => q.g)).size;   // waga samej strefy: różne grupy poziomów przy niej (bez własnej)
        gs.add(own); e.w = Math.max(gs.size, e.fw || 0); e.nb = nb; });
      const zHide = e => S.evZAll !== true && e.typ.startsWith('Strefa') && !(e.zw >= 2);   // test 11.11: strefy bez ★★ bez przewagi nad losową – domyślnie ukryte   // własna grupa zdarzenia + różne grupy poziomów w pobliżu
      const cnt = t => EV.filter(e => e.typ === t).length, L = EV.filter(e => on_(e.typ) && !zHide(e) && (!S.evImp || e.w >= 2) && (!S.evAg || e.typ !== 'Wybicie poziomu' || e.ag === true)).sort((a, b) => S.evAsc ? a.i - b.i : b.i - a.i);
      $('evWinPx').innerHTML = `${INST} · ${S.day.slice(8)}.${S.day.slice(5, 7)} · ${L.length} z ${EV.length}${Number.isFinite(RL) ? ' · do ' + cols[cols.length - 1].t : ''}`;
      $('evWinB').innerHTML = `<div class="evf">${TYP.filter(cnt).map(t => `<button data-evt="${t}" class="${on_(t) ? 'on' : ''}">${t} <b>${cnt(t)}</b></button>`).join('')}<button data-evi="1" class="${S.evImp ? 'on' : ''}" title="Tylko zdarzenia na poziomach o wadze ≥ 2 (zbieżność poziomów z różnych grup)">tylko ważne ★★+ <b>${EV.filter(e => on_(e.typ) && e.w >= 2).length}</b></button><button data-evz="1" class="${S.evZAll ? 'on' : ''}" title="Domyślnie strefy imbalansów (także z poprzednich sesji) pokazujemy tylko przy poziomach z ≥ 2 grup (★★) – w teście 11.11 strefy bez takich poziomów nie trzymały lepiej niż losowy przedział tej samej szerokości">strefy: ${S.evZAll ? 'wszystkie' : 'tylko przy ★★'} <b>${EV.filter(e => e.typ.startsWith('Strefa') && (S.evZAll || e.zw >= 2)).length}/${EV.filter(e => e.typ.startsWith('Strefa')).length}</b></button><button data-eva="1" class="${S.evAg ? 'on' : ''}" title="Wybicia poziomów tylko z agresją w świecy wybicia (M1 nierównowaga diagonalna za poziomem lub M2 ułożone nierównowagi ≥ 3). Test 15.11: prawdziwe wybicie 29% vs 13% (M1), R +0,12 nad resztą; samodzielnie po kosztach nadal ok. zera – opis, nie sygnał.">wybicia z agresją <b>${EV.filter(e => e.typ === 'Wybicie poziomu' && e.ag === true).length}/${EV.filter(e => e.typ === 'Wybicie poziomu').length}</b></button><button data-evo="1" class="ord">${S.evAsc ? 'od najstarszych ↓' : 'od najnowszych ↑'}</button></div>`
        + `<div class="evl">${L.length ? L.map(e => `<div class="evr${e.w >= 3 ? ' imp3' : e.w >= 2 ? ' imp2' : ''}" data-i="${e.i}" title="${e.w >= 2 ? `Waga ${e.w} – w pobliżu: ${e.nb.map(q => q.lab + ' ' + q.v.toFixed(DEC)).join(', ')}. ` : ''}Kliknij – przewiń wykres do świecy ${e.t}"><span class="evt">${e.t}</span><i class="evd ${e.side > 0 ? 'up' : e.side < 0 ? 'dn' : 'nt'}"></i><span class="evk">${e.typ}${e.w >= 2 ? `<span class="evs">${'★'.repeat(Math.min(e.w, 5))}</span>` : ''}</span><span class="evx">${e.txt.replace(/ · (✔|◐|✖)([^·]*?)(?= · |$)/, (m, k, r) => { const [hd, rest] = r.split(' – '); return `<span class="evc ${k === '✔' ? 'ok' : k === '◐' ? 'half' : 'no'}">${k}${hd}</span>` + (rest ? `<span class="evi">${rest.split(' | ').map(q => { const kk = q.match(/[✔◐✖]/); return `<span class="${kk ? (kk[0] === '✔' ? 'ok' : kk[0] === '◐' ? 'half' : 'no') : ''}">${q}</span>`; }).join('')}</span>` : ''); }).replace(/ · agresja (✚|–) ([^·]*?)(?= · |$)/, (m, k, r) => `<span class="evc ${k === '✚' ? 'ok' : 'no'}" title="M1 = nierównowaga diagonalna ≥ 3:1 za poziomem w stronę wybicia; M2 = ≥ 3 kolejne poziomy z nierównowagą w stronę wybicia (świeca 5 min wybicia, natywny krok ceny). Test 15.11: opis, nie sygnał.">agresja ${k === '✚' ? 'tak' : 'nie'} · ${r}</span>`).replace(/ · (powrót [^·]*|utrzymane 6 świec|w toku)$/, (m, r) => `<span class="evf2 ${r.startsWith('powrót') ? 'no' : r.startsWith('utrz') ? 'ok' : ''}">${r}</span>`)}</span></div>`).join('') : '<p class="note">Brak zdarzeń dla wybranych typów.</p>'}</div>`
        + `<details class="evn"><summary>Jak liczymy i wyniki testów</summary><p class="note">Zdarzenia z warstw włączonych na wykresie (wyłączona warstwa = brak jej zdarzeń), w interwale wykresu, ${Number.isFinite(RL) ? 'do bieżącej świecy odtwarzania' : 'do ostatniej świecy'}. Kropka: zielona = wydźwięk wzrostowy (np. strefa kupna, wyczerpanie na dołku, zamknięcie nad VAH), czerwona = spadkowy, szara = neutralne (sesja, niedokończone aukcje). Strefy imbalansów (v1.2): domyślnie pokazujemy zdarzenia stref tylko przy poziomach z ≥ 2 grup (★★), a na wykresie strefy bez takich poziomów są wygaszone – test 11.11 (14 rynków, pary z losowym przedziałem tej samej szerokości w tej samej świecy): strefy bez poziomu trzymały tak samo jak losowe (+0,5 pp), przy ★★ o ok. 3 pp lepiej (76% vs 72%); ok. 70% „utrzymania” to sama geometria. Przycisk „strefy” przełącza na wszystkie. Nieefektywna agresja (v1.2) = w oknie 30 min (6 świec 5 min) delta ≥ 10% wolumenu w jedną stronę, a cena stoi lub idzie przeciwnie, i przy cenie (± 0,25 ATR M5) są poziomy z ≥ 2 grup (D-1, noc, IB, D-1 VA, VA dzienna, VWAP) – liczona na świecach 5 min niezależnie od interwału wykresu; w teście przy ★★ cena szła potem przeciwnie do delty (13 rynków: +0,57 ATR M5 w 30 min, 67%, n = 84), poza poziomami – za deltą; na VIX efektu nie było (n = 42, +0,02), więc dla VIX zdarzenie jest wyłączone; obserwacja, zbieramy przypadki poza próbą. Gwiazdki ★ = waga poziomu, na którym zaszło zdarzenie: liczba różnych grup poziomów (dzień poprzedni, noc, IB, naked, opcje, VA dzienna; strefa imbalansów liczy się jako własna) w ± max(2 kroki, 4% ATR5) – ★★ = 2 grupy, ★★★ = 3+; takie wiersze są pogrubione, a przycisk „tylko ważne” zostawia tylko je. Waga = zbieżność, nie testowana siła. Typy włączasz i wyłączasz przyciskami u góry; niedokończone aukcje i HVN / LVN są domyślnie wyłączone, bo jest ich dużo. VWAP: zamknięcie po drugiej stronie VWAP lub pasma ±1σ/±2σ (wybrany tryb VWAP). Naked POC/VA: pierwsze dotknięcie. Opcje (DN, tylko US500): zamknięcie za EM, ścianą calli/putów, flipem GEX. HVN/LVN z profilu narastającego (stan w danej chwili). Delta acc: zmiana znaku delty skumulowanej (acc Δ z nagłówka wykresu) z + na − lub z − na +. Nie testowane. Uwięzieni traderzy: silne kupno przy szczycie (sprzedaż przy dołku) świecy i w ciągu 3 świec zamknięcie poza całą strefą; test 11.11 – bez przewagi, także przy poziomie ★★ (−0,14 ATR). Absorpcja przy poziomie ★★: +0,40 ATR w 30 min ponad kontrolę (n 113, obie połowy dodatnie; test permutacyjny 14.11: p 0,11 – niepotwierdzone) – obserwacja. TPO max/min nie trafia do historii – liczone z gotowego profilu, więc znałoby przyszłość. Wybicie poziomu (PDH/PDL, ONH/ONL, IBH/IBL, VAH/POC/VAL sesji kasowej D-1) i wyjście z VA dziennej = zamknięcie świecy za poziomem; potwierdzenie w interwałach 5′, 15′, 30′ i 60′ kończących się na świecy wybicia (ze świec M5): w każdym ✔ = delta w stronę wybicia ≥ 10% wolumenu interwału i wolumen ≥ 1,2 × średnia tej pory dnia z 5 sesji, ◐ = jedno z dwóch, ✖ = żadne; ocena ogólna: ✔ potwierdzone = ✔ w co najmniej 3 interwałach, ◐ częściowo = coś w co najmniej 2, inaczej ✖. Dalej: „powrót” = zamknięcie z powrotem za poziomem w ciągu 6 świec (fałszywe wybicie), „utrzymane 6 świec” lub „w toku”. Test 08.11 (14 rynków, 15.10–06.11, 7967 wybić): ok. 60% wybić wraca za poziom w ciągu 6 świec; „✔ potwierdzone” utrzymuje się w 47% vs 39% „bez” – po uwzględnieniu sesji +5 pp (90%: 0…+10 pp), na rynkach niejednolicie (GOLD odwrotnie). Najwyraźniej przy wyjściu z VA dziennej (nad VAH / pod VAL): potwierdzone 51% vs 37%, ruch po 6 świecach +0,46 vs −0,12 ATR (n 178 / 984); przy przejściu przez POC dzienny potwierdzenie nic nie zmienia (42% vs 40%). Status: obserwacja, nie filtr. VWAP i pasma (5316 przejść): utrzymanie ok. 39–40% niezależnie od potwierdzenia – bez przewagi. Opcje DN: tylko 4 dni z łańcuchem (111 przejść) – za mało, zbieramy dane. Naked POC/VAH/VAL, pierwszy test: utrzymany (1 ATR odbicia przed 1 ATR przebicia) 75% vs 70% dla losowych nietkniętych poziomów z tych samych sesji (n 152 / 566, p 0,23; w parach sesja-rynek +11 pp, 90%: +4…+17) – obserwacja, najwyraźniej dla poziomów z D-1. Agresja przy wybiciu (v1.8, test 15.11: 13 rynków, 2550 wybić – range nocny w sesji kasowej, knot H1, wyjście za LVN 60′): liczona na świecy 5 min, w której pada zamknięcie, na poziomach flexu w natywnym kroku ceny. M1 = za poziomem więcej nierównowag diagonalnych ≥ 3:1 (min. 2) w stronę wybicia niż przeciw; M2 = ≥ 3 kolejne poziomy z nierównowagą w stronę wybicia. „Agresja tak” = M1 lub M2. W teście prawdziwe wybicie (0,2·A za poziomem przed zamknięciem z powrotem) M1 29% vs 13%, M2 22% vs 13%; transakcja w stronę wybicia (stop 0,1·A, cel 1,5R) o +0,12R lepsza niż bez agresji, z celem 3R o +0,2R – ale samodzielnie po kosztach ok. zera (M1 −0,08R, 3R −0,03R); wyjątek: range nocny w sesji kasowej z M1 i celem 3R +0,23R (n 39) – obserwacja. Tempo, zamknięcie przy ekstremum i podtrzymana delta – bez przewagi. Na dniach z szacowanym footprintem (z M1) agresji nie liczymy. Przycisk „wybicia z agresją” zostawia tylko takie wybicia. Order Block i FVG (v1.8, test 15.11, 13 rynków, 18 dni, kontrola: strefa tej samej szerokości w losowym miejscu nogi impulsu, pierwszy powrót, limit na krawędzi, stop 0,1·A, cel 1,5R, koszt 0,1R): FVG bez przewagi (M5 −0,20R vs −0,21R, M15 −0,19R vs −0,24R); OB M15 +0,04R vs −0,30R (n 51, połowy niespójne) – zbieranie danych; OB M5 bez przewagi. ✚ = footprint w świecy strefy (FVG: ułożone nierównowagi w świecy impulsu; OB: absorpcja lub ułożone nierównowagi). FVG domyślnie wyłączone w historii – jest ich dużo. Kliknij wiersz, żeby przewinąć wykres do świecy. Opis zdarzeń, nie sygnały.</p></details>`;
      box.querySelectorAll('[data-evt]').forEach(b => b.onclick = () => { S.evF = {...(S.evF || {}), [b.dataset.evt]: !on_(b.dataset.evt)}; save(); render(true); });
      box.querySelector('[data-evi]').onclick = () => { S.evImp = !S.evImp; save(); render(true); };
      box.querySelector('[data-eva]').onclick = () => { S.evAg = !S.evAg; save(); render(true); };
      box.querySelector('[data-evz]').onclick = () => { S.evZAll = !S.evZAll; save(); render(true); };
      box.querySelector('[data-evo]').onclick = () => { S.evAsc = !S.evAsc; save(); render(true); };
      box.querySelectorAll('.evr').forEach(r => r.onclick = () => { const i = +r.dataset.i, fpEl = $('fp'); let sc = fpEl.parentElement; while (sc && sc.scrollWidth <= sc.clientWidth + 1) sc = sc.parentElement;
        if (sc) sc.scrollTo({left: Math.max(0, i * CW - sc.clientWidth / 2 + CW / 2), behavior: 'smooth'});
        const hl = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); hl.setAttribute('x', i * CW); hl.setAttribute('y', HEAD); hl.setAttribute('width', CW); hl.setAttribute('height', H); hl.setAttribute('fill', 'none'); hl.setAttribute('stroke', css('--ewr')); hl.setAttribute('stroke-width', 3); hl.setAttribute('rx', 4); fpEl.appendChild(hl); setTimeout(() => hl.remove(), 1800);
        box.querySelectorAll('.evr.sel').forEach(q => q.classList.remove('sel')); r.classList.add('sel'); }); } }
  const defs = `<defs><pattern id="lvnh" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${C.lvn}" opacity=".08"/><line x1="0" y1="0" x2="0" y2="6" stroke="${C.lvn}" stroke-width="1.6" opacity=".45"/></pattern></defs>`;
  const LP = cols[cols.length - 1].C, LT = cols[cols.length - 1].t;
  { const lpe = document.getElementById('lastPx'); if (lpe) lpe.innerHTML = `· cena <span class="px">${PXF(LP)}</span> <span class="mutd">(${LT}${cols[cols.length - 1].ap ? '*' : ''})</span>`; }
  { const st = document.getElementById('liveSt'); if (st) { const net = navigator.onLine; st.innerHTML = `<i class="dot ${net ? 'off' : 'down'}"></i>${net ? 'offline – dane z eksportu DA' : 'brak sieci'}`; st.title = 'Strona nie ma bieżącego zasilania danymi: pokazuje wbudowane eksporty flex/M1 z Delta Analyzera. Ostatnia świeca: ' + LT; } }
  o.push(`<line x1="0" x2="${W}" y1="${y(LP)}" y2="${y(LP)}" stroke="${C.ink}" stroke-width="1" stroke-dasharray="2 3" opacity=".8"/>`);
  const clip = `<clipPath id="plotclip"><rect x="0" y="${HEAD}" width="${W}" height="${H}"/></clipPath>`;
  const GX = (S.gxh !== false && INST === 'US500' && optRec(S.day) && optRec(S.day).status === 'ok') ? gexHeatSVG(y, lo, hi, W) : {heat: [], curve: []};
  o.unshift(defs, clip, '<g clip-path="url(#plotclip)" shape-rendering="crispEdges">', ...GX.heat, ...ou, ...on, '</g>'); o.push('<g clip-path="url(#plotclip)">', ...ov, ...GX.curve, '</g>');
  try { drawOptSig(); } catch (e) { const el = $('optSig'); if (el) { el.hidden = false; el.innerHTML = '<div class="osmiss">Pasek Signals nie narysował się.</div>'; } }
  o.push(`<g id="lvlab">${olab.join('')}</g>`);
  const fp = $('fp'); fp.setAttribute('width', W); fp.setAttribute('height', HEAD + H + FOOT); fp.setAttribute('viewBox', `0 0 ${W} ${HEAD + H + FOOT}`); fp.innerHTML = o.join('');
  const ax = [], AW = 64;
  const hd = $('hdr'); hd.setAttribute('width', W); hd.setAttribute('height', HH + 8); hd.innerHTML = oh.join('');
  const cn = $('corner'); cn.setAttribute('width', AW); cn.setAttribute('height', HH + 8);
  cn.innerHTML = `<text x="${AW - 6}" y="16" text-anchor="end" font-size="9.5" fill="${C.mut}">wolumen</text><text x="${AW - 6}" y="31" text-anchor="end" font-size="9.5" fill="${C.mut}">Δ świecy</text><text x="${AW - 6}" y="45" text-anchor="end" font-size="9.5" fill="${C.poc}">acc Δ</text>` + (S.st && !M1 ? `<text x="${AW - 6}" y="60" text-anchor="end" font-size="9" fill="${C.mut}">Δ %</text><text x="${AW - 6}" y="73" text-anchor="end" font-size="9" fill="${C.mut}">bid × ask</text><text x="${AW - 6}" y="86" text-anchor="end" font-size="9" fill="${C.mut}">Δ min/max</text><text x="${AW - 6}" y="99" text-anchor="end" font-size="9" fill="${C.mut}">czas</text>` : '');
  for (let p = Q(Math.ceil(lo / step - 1e-9) * step); p <= hi + 1e-9; p = Q(p + step)) ax.push(`<text x="${AW - 6}" y="${y(p) + 3.5}" text-anchor="end" font-size="10" fill="${C.mut}">${DEC >= 2 ? p.toFixed(DEC) : p}</text>`);
  // panel delty: słupki delty świecy (góra) i delta skumulowana (dół) – osobne skale
  { const on = !!S.dp, row = $('dprow'); row.hidden = !on;
    if (on) {
      const DH = 240, H1_ = 70, HV_ = 70, H2_ = 70, G = 10, out = [], ax2 = [];
      const ds_ = cols.map(c => c.d), mx = Math.max(1, ...ds_.map(Math.abs)), accs = cols.map(c => c.acc).filter(v => v != null);
      const a0 = Math.min(...accs), a1 = Math.max(...accs), yd = v => 6 + H1_ / 2 - v / mx * (H1_ / 2 - 2), yc = v => 6 + H1_ + G + HV_ + G + (a1 - v) / Math.max(a1 - a0, 1) * (H2_ - 4) + 2;
      const vmx = Math.max(1, ...cols.map(c => c.v)), yv0 = 6 + H1_ + G + HV_, yv = v => yv0 - v / vmx * (HV_ - 4);
      out.push(`<line x1="0" x2="${W}" y1="${yd(0)}" y2="${yd(0)}" stroke="${C.mut}" stroke-width=".8"/><line x1="0" x2="${W}" y1="${6 + H1_ + G / 2}" y2="${6 + H1_ + G / 2}" stroke="${C.line}"/><line x1="0" x2="${W}" y1="${yv0 + G / 2}" y2="${yv0 + G / 2}" stroke="${C.line}"/><line x1="0" x2="${W}" y1="${yv0}" y2="${yv0}" stroke="${C.mut}" stroke-width=".8"/>`);
      if (!M1) {
        const vmx2 = Math.max(vmx, ...cols.filter(c => c.x).map(c => c.v / c.x));
        cols.forEach((c, i) => { const hot = c.x != null && c.x >= 1.5, x = i * CW + CW * .2, w = CW * .6, yy = yv(Math.min(c.v, vmx));
          out.push(`<rect x="${x}" y="${yy}" width="${w}" height="${yv0 - yy}" fill="${hot ? C.hot : C.bar}" opacity="${hot ? .9 : .6}"><title>${c.t}: wolumen ${c.v}${c.x != null ? `, średnia 5 sesji ${Math.round(c.v / c.x)} (×${c.x.toFixed(2).replace('.', ',')})` : ''}</title></rect>`);
          if (c.x != null && c.x > 0) { const ya = yv(Math.min(c.v / c.x, vmx)); out.push(`<line x1="${x - 3}" x2="${x + w + 3}" y1="${ya}" y2="${ya}" stroke="${C.ink}" stroke-width="1.6" stroke-dasharray="3 2"/>`);
            const pct = Math.round((c.x - 1) * 100); out.push(`<text x="${x + w / 2}" y="${Math.max(Math.min(yy, ya) - 4, 6 + H1_ + G + 9)}" text-anchor="middle" font-size="${NARROW ? 8.5 : 9.5}" font-weight="${hot ? 700 : 500}" fill="${hot ? C.hot : pct >= 0 ? C.ink : C.mut}">×${c.x.toFixed(1).replace('.', ',')}${NARROW ? '' : ` (${pct > 0 ? '+' : ''}${pct}%)`}</text>`); } });
      }
      else out.push(`<text x="8" y="${yv0 - 30}" font-size="10" fill="${C.mut}">M1: eksport DA nie ma wolumenu</text>`);
      if (!M1) cols.forEach((c, i) => { const x = i * CW + CW * .2, w = CW * .6; out.push(`<rect x="${x}" y="${Math.min(yd(c.d), yd(0))}" width="${w}" height="${Math.max(Math.abs(yd(c.d) - yd(0)), 1)}" fill="${c.d >= 0 ? C.buy : C.sell}" opacity=".8"><title>${c.t}: Δ ${c.d > 0 ? '+' : ''}${c.d}</title></rect>`); });
      else out.push(`<text x="8" y="${yd(0) - 6}" font-size="10" fill="${C.mut}">M1: eksport DA nie ma delty minutowej – tylko delta skumulowana poniżej</text>`);
      if (accs.length) {
        if (a0 < 0 && a1 > 0) out.push(`<line x1="0" x2="${W}" y1="${yc(0)}" y2="${yc(0)}" stroke="${C.ink}" stroke-width="1" stroke-dasharray="4 3"/>`);
        let d = ''; cols.forEach((c, i) => { if (c.acc == null) return; d += `${d ? 'L' : 'M'}${i * CW + CW / 2},${yc(c.acc)}`; });
        const top = 6 + H1_ + G + HV_ + G, bot = DH, z0 = Math.min(Math.max(yc(0), top), bot);
        const fx0 = cols.findIndex(c => c.acc != null), fx1 = cols.length - 1 - [...cols].reverse().findIndex(c => c.acc != null);
        const area = d + `L${fx1 * CW + CW / 2},${z0}L${fx0 * CW + CW / 2},${z0}Z`;
        out.push(`<defs><clipPath id="accpos"><rect x="0" y="${top}" width="${W}" height="${Math.max(z0 - top, 0)}"/></clipPath><clipPath id="accneg"><rect x="0" y="${z0}" width="${W}" height="${Math.max(bot - z0, 0)}"/></clipPath></defs>`);
        out.push(`<path d="${area}" fill="${C.buy}" opacity=".15" clip-path="url(#accpos)"/><path d="${area}" fill="${C.sell}" opacity=".15" clip-path="url(#accneg)"/>`);
        out.push(`<path d="${d}" fill="none" stroke="${C.buy}" stroke-width="2.2" clip-path="url(#accpos)"/><path d="${d}" fill="none" stroke="${C.sell}" stroke-width="2.2" clip-path="url(#accneg)"/>`);
        cols.forEach((c, i) => { if (c.acc == null || M1) return; out.push(`<circle cx="${i * CW + CW / 2}" cy="${yc(c.acc)}" r="2.6" fill="${c.acc >= 0 ? C.buy : C.sell}"><title>${c.t}: acc Δ ${c.acc > 0 ? '+' : ''}${c.acc}</title></circle>`); });
      }
      const dl = $('dlt'); dl.setAttribute('width', W); dl.setAttribute('height', DH); dl.innerHTML = out.join('');
      ax2.push(`<text x="${AW - 6}" y="13" text-anchor="end" font-size="9.5" fill="${C.ink}" font-weight="600">Δ świecy</text><text x="${AW - 6}" y="25" text-anchor="end" font-size="8.5" fill="${C.mut}">±${fmt(mx)}</text><text x="${AW - 6}" y="${yd(0) + 3}" text-anchor="end" font-size="9" fill="${C.mut}">0</text>`);
      ax2.push(`<text x="${AW - 6}" y="${6 + H1_ + G + 11}" text-anchor="end" font-size="9.5" fill="${C.ink}" font-weight="600">wolumen</text><text x="${AW - 6}" y="${6 + H1_ + G + 23}" text-anchor="end" font-size="8.5" fill="${C.mut}">${fmt(vmx)}</text><text x="${AW - 6}" y="${yv0}" text-anchor="end" font-size="8.5" fill="${C.mut}">0</text>`);
      if (accs.length) ax2.push(`<text x="${AW - 6}" y="${6 + H1_ + G + HV_ + G + 11}" text-anchor="end" font-size="9.5" fill="${C.poc}" font-weight="600">acc Δ</text><text x="${AW - 6}" y="${6 + H1_ + G + HV_ + G + 23}" text-anchor="end" font-size="8.5" fill="${a1 >= 0 ? C.buy : C.sell}">${fmt(a1, 1)}</text><text x="${AW - 6}" y="${DH - 4}" text-anchor="end" font-size="8.5" fill="${a0 >= 0 ? C.buy : C.sell}">${fmt(a0, 1)}</text>`);
      const da = $('dax'); da.setAttribute('width', AW); da.setAttribute('height', DH); da.innerHTML = ax2.join('');
      const dp = $('dpr'), tw = Math.max(Number($('prof').getAttribute('width') || 0), 300); dp.setAttribute('width', tw); dp.setAttribute('height', DH);
      // zmiany w ostatnich 5 / 15 / 30 / 60 min (świece M5 do ostatniej świecy widoku)
      const LB = cols[cols.length - 1].last, bv = i => { let v = 0, d = 0; for (const z of Object.values(boxLv(i))) { v += z[0] + z[1]; d += z[1] - z[0]; } return [v, d]; };
      const rowsW = [5, 15, 30, 60].map(n => { const k = n / 5, i0 = Math.max(0, LB - k + 1); let v = 0, d = 0, avg = 0, ok = true;
        for (let i = i0; i <= LB; i++) { const [vv, dd] = bv(i); v += vv; d += dd; const x = D.boxes[i][8]; if (x) avg += vv / x; else ok = false; }
        const accEnd = ACCB[LB], accStart = i0 > 0 ? ACCB[i0 - 1] : 0; return {n, d, v, x: ok && avg > 0 ? v / avg : null, a0: accStart, a1: accEnd}; });
      const cx = [8, 58, 128, 222];
      let tb = `<text x="${cx[0]}" y="16" font-size="9.5" font-weight="700" fill="${C.ink}">okno</text><text x="${cx[1]}" y="16" font-size="9.5" font-weight="700" fill="${C.ink}">Δ</text><text x="${cx[2]}" y="16" font-size="9.5" font-weight="700" fill="${C.ink}">acc Δ (od → do)</text><text x="${cx[3]}" y="16" font-size="9.5" font-weight="700" fill="${C.ink}">wolumen</text>`;
      rowsW.forEach((r, j) => { const yy = 36 + j * 22, col = r.d >= 0 ? C.buy : C.sell;
        tb += `<line x1="4" x2="${tw - 4}" y1="${yy - 14}" y2="${yy - 14}" stroke="${C.line}"/><text x="${cx[0]}" y="${yy}" font-size="10" fill="${C.mut}">${r.n} min</text><text x="${cx[1]}" y="${yy}" font-size="10.5" font-weight="700" fill="${col}">${fmt(r.d, 1)}</text>`;
        tb += `<text x="${cx[2]}" y="${yy}" font-size="10" fill="${C.ink}"><tspan fill="${r.a0 >= 0 ? C.buy : C.sell}">${fmt(r.a0, 1)}</tspan> → <tspan fill="${r.a1 >= 0 ? C.buy : C.sell}" font-weight="700">${fmt(r.a1, 1)}</tspan></text>`;
        tb += `<text x="${cx[3]}" y="${yy}" font-size="10" fill="${C.ink}">${fmt(r.v)}${r.x != null ? ` <tspan fill="${r.x >= 1.5 ? C.hot : C.mut}" font-weight="${r.x >= 1.5 ? 700 : 400}">×${r.x.toFixed(1).replace('.', ',')}</tspan>` : ''}</text>`; });
      tb += `<text x="8" y="${36 + 4 * 22}" font-size="9" fill="${C.mut}">do świecy ${cols[cols.length - 1].t}${M1 ? ' · M1: z footprintu M5' : ''} · ×N = wolumen / średnia 5 sesji</text>`;
      tb += `<text x="8" y="${DH - 30}" font-size="10" fill="${C.mut}">Δ w widoku: <tspan fill="${cols.reduce((a, c) => a + c.d, 0) >= 0 ? C.buy : C.sell}" font-weight="600">${fmt(cols.reduce((a, c) => a + c.d, 0), 1)}</tspan> · wol: <tspan fill="${C.ink}" font-weight="600">${fmt(cols.reduce((a, c) => a + c.v, 0))}</tspan></text><text x="8" y="${DH - 12}" font-size="10" fill="${C.mut}">acc Δ na końcu: <tspan fill="${(accs[accs.length - 1] ?? 0) >= 0 ? C.buy : C.sell}" font-weight="600">${accs.length ? fmt(accs[accs.length - 1], 1) : '–'}</tspan></text>`;
      dp.innerHTML = tb;
      LAST.dp = {on: true, DH, H1_, HV_, H2_, G, mx, a0: accs.length ? a0 : null, a1: accs.length ? a1 : null, vmx, yv0, W, CW};
    } else LAST.dp = {on: false}; }
  { const want = S.vx !== false, row = $('vxrow'), has = cols.some(c => c.ve != null || c.vs != null);
    const on = want && INST !== 'VIX';
    row.hidden = !on; $('wrap').classList.toggle('vx-on', on);
    if (on) {
      const VH = 128, inv = S.vxInv !== false, pts = cols.map((c, i) => ({i, t: c.t, c: c.C, v: c.ve != null ? c.ve : c.vs, vs: c.vs, ve: c.ve}));
      const ok = pts.filter(p => p.v != null);
      const out = [], ax = [];
      if (ok.length < 2) {
        out.push(`<text x="12" y="64" font-size="11" fill="${C.mut}">Brak danych VIX w tym zakresie – panel pojawi się, gdy będzie przynajmniej kilka świec z VIX.</text>`);
      } else {
        const lo0 = Math.min(...ok.map(p => p.v)), hi0 = Math.max(...ok.map(p => p.v)), pd = Math.max((hi0 - lo0) * .08, 0.05);
        const lo = lo0 - pd, hi = hi0 + pd, rg = hi - lo || 1;
        const yv = v => inv ? (8 + (v - lo) / rg * (VH - 20)) : (VH - 12 - (v - lo) / rg * (VH - 20));
        const vo = DATA[S.day] && DATA[S.day].vix_open;
        if (vo != null && vo >= lo && vo <= hi) out.push(`<line x1="0" x2="${W}" y1="${yv(vo)}" y2="${yv(vo)}" stroke="${C.mut}" stroke-width=".8" stroke-dasharray="4 3"/>`);
        let d = '';
        pts.forEach(p => { if (p.v == null) return; d += `${d ? 'L' : 'M'}${p.i * CW + CW / 2},${yv(p.v)}`; });
        out.push(`<path d="${d}" fill="none" stroke="${C.vix}" stroke-width="2"/>`);
        pts.forEach(p => { if (p.v == null) return; out.push(`<circle cx="${p.i * CW + CW / 2}" cy="${yv(p.v)}" r="2.2" fill="${C.vix}"><title>${p.t}: VIX ${p.v.toFixed(2)}${p.c != null ? ` · ${INST} ${p.c}` : ''}</title></circle>`); });
        const last = ok[ok.length - 1];
        out.push(`<text x="${last.i * CW + CW / 2 + 6}" y="${Math.max(12, Math.min(VH - 6, yv(last.v) - 6))}" font-size="10" font-weight="700" fill="${C.vix}">${last.v.toFixed(2)}</text>`);
      }
      const pearson = (xs, ys) => { const n = xs.length; if (n < 5) return null; const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n; let num = 0, dx = 0, dy = 0; for (let i = 0; i < n; i++) { const a = xs[i] - mx, b = ys[i] - my; num += a * b; dx += a * a; dy += b * b; } const den = Math.sqrt(dx * dy); return den < 1e-12 ? null : num / den; };
      const rets = [];
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (a.v == null || b.v == null || !a.c || !b.c) continue; rets.push({rc: (b.c - a.c) / a.c, rv: (b.v - a.v) / a.v}); }
      const rSes = pearson(rets.map(q => q.rc), rets.map(q => q.rv));
      const last60 = rets.slice(-12), r60 = pearson(last60.map(q => q.rc), last60.map(q => q.rv));
      const fr = v => v == null ? '–' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2).replace('.', ',');
      const colr = v => v == null ? C.mut : v < -0.3 ? C.buy : v > 0.3 ? C.sell : C.ink;
      const vl = $('vln'); vl.setAttribute('width', W); vl.setAttribute('height', VH); vl.innerHTML = out.join('');
      if (ok.length >= 2) {
        const lo0 = Math.min(...ok.map(p => p.v)), hi0 = Math.max(...ok.map(p => p.v)), pd = Math.max((hi0 - lo0) * .08, 0.05), lo = lo0 - pd, hi = hi0 + pd;
        const topL = inv ? hi : lo, botL = inv ? lo : hi;
        ax.push(`<text x="${AW - 6}" y="14" text-anchor="end" font-size="9.5" fill="${C.vix}" font-weight="700">VIX${inv ? ' odwr.' : ''}</text>`);
        ax.push(`<text x="${AW - 6}" y="28" text-anchor="end" font-size="8.5" fill="${C.mut}">${topL.toFixed(2)}</text>`);
        ax.push(`<text x="${AW - 6}" y="${VH - 6}" text-anchor="end" font-size="8.5" fill="${C.mut}">${botL.toFixed(2)}</text>`);
      } else ax.push(`<text x="${AW - 6}" y="14" text-anchor="end" font-size="9.5" fill="${C.vix}" font-weight="700">VIX</text>`);
      const va = $('vax'); va.setAttribute('width', AW); va.setAttribute('height', VH); va.innerHTML = ax.join('');
      const tw = Math.max(Number($('prof').getAttribute('width') || 0), 300), vp = $('vpr');
      vp.setAttribute('width', tw); vp.setAttribute('height', VH);
      let tb = `<text x="10" y="18" font-size="10" font-weight="700" fill="${C.vix}">korelacja ${INST} × VIX</text>`;
      tb += `<text x="10" y="40" font-size="12" font-weight="700" fill="${colr(rSes)}">sesja  r = ${fr(rSes)}</text><text x="10" y="54" font-size="9.5" fill="${C.mut}">zwroty M5, n = ${rets.length}</text>`;
      tb += `<text x="10" y="76" font-size="12" font-weight="700" fill="${colr(r60)}">60 min  r = ${fr(r60)}</text><text x="10" y="90" font-size="9.5" fill="${C.mut}">ostatnie ${last60.length} zwrotów (rolling)</text>`;
      tb += `<text x="10" y="${VH - 10}" font-size="9" fill="${C.mut}">${inv ? 'oś VIX odwrócona · ' : ''}typowa relacja: r < 0 · opis, nie sygnał</text>`;
      vp.innerHTML = tb;
      if (ok.length >= 2) {
        const lo0 = Math.min(...ok.map(p => p.v)), hi0 = Math.max(...ok.map(p => p.v)), pd = Math.max((hi0 - lo0) * .08, 0.05);
        LAST.vx = {on: true, VH, lo: lo0 - pd, hi: hi0 + pd, inv, W, CW, ok: ok.length};
      } else LAST.vx = {on: true, VH, ok: ok.length, W, CW, inv};
    } else LAST.vx = {on: false}; }
  const ft = $('ftr'); ft.setAttribute('width', W); ft.setAttribute('height', FH); ft.innerHTML = of.join('');
  const bc = $('bcorner'); bc.setAttribute('width', AW); bc.setAttribute('height', FH);
  bc.innerHTML = `<text x="${AW - 6}" y="15" text-anchor="end" font-size="9.5" fill="${C.mut}">czas PL</text><text x="${AW - 6}" y="35" text-anchor="end" font-size="9.5" fill="${C.vix}">VIX (Δ)</text><text x="${AW - 6}" y="50" text-anchor="end" font-size="9.5" fill="${C.mut}">potw. VIX</text>`;
  // profile przyklejone do prawej: przed sesją kasową / sesja kasowa / cała doba – obok siebie
  const PV = 270, PW = 300, pB = HEAD + H + FOOT;
  const firstR = D.boxes.findIndex(b => b[9]), lastR = D.boxes.length - 1 - [...D.boxes].reverse().findIndex(b => b[9]);
  const LI = cols[cols.length - 1].last;
  const SEG = [
    ...(() => { const NO = nightOf(DATA, S.day); if (!NO) return [['pre', 'Noc (przed sesją)', () => false]]; const cut = NO.n0 + Math.min(firstR, RL + 1);   // świece D-1 po sesji + doby do otwarcia, w odtwarzaniu do świecy w widoku
      return [['pre', `Noc ${NO.from}${NO.prev ? ' D-1' : ''} – ${D.boxes[firstR][0]}`, i => i < cut, NO]]; })(), ['rth', 'Sesja kasowa', i => D.boxes[i][9] === 1 && i <= RL], ['day', 'Cała doba', i => i <= RL],
    ...(S.sel && S.sel.day === S.day ? [['sel', `Zaznaczenie ${D.boxes[S.sel.a][0]}–${D.boxes[S.sel.b][0]}`, i => i >= S.sel.a && i <= S.sel.b && i <= RL]] : []),
    ...[60, 90, 120, 180, 240].map(n => ['p' + n, `Ostatnie ${n} min`, i => i <= LI && i > LI - n / 5]),
    ...(() => { const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day), pd = j > 0 ? ds[j - 1] : null; if (!pd) return []; const P = DATA[pd], lab = `${pd.slice(8)}.${pd.slice(5, 7)}`;
      return [['d1', `D-1 ${lab} cała doba`, () => true, P], ['d1r', `D-1 ${lab} sesja kasowa`, i => P.boxes[i][9] === 1, P]]; })(),
    ...(() => { if (!S.pf.c5) return []; const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day), use = ds.slice(Math.max(0, j - 4), j + 1), boxes = [], cells = [];   // profil złożony z 5 ostatnich sesji
      for (const dk of use) { const P = DATA[dk], o_ = boxes.length; P.boxes.forEach((b, i) => boxes.push(dk === S.day && i > RL ? null : b)); for (const c of P.cells) cells.push([c[0] + o_, c[1], c[2], c[3]]); }
      const B2 = boxes.map(b => b || [null, 0, -1e9, 1e9, 0, null, null, null, null, 0]);
      return [['c5', `5 sesji ${use[0].slice(8)}.${use[0].slice(5, 7)}–${use[use.length - 1].slice(8)}.${use[use.length - 1].slice(5, 7)}`, i => boxes[i] != null, {boxes: B2, cells}]]; })()].filter(q => q[0] === 'sel' || S.pf[q[0]]);
  const PB = [], PH = [], PF = [], TVCHART = []; LASTP = [];
  SEG.forEach(([key, title, sel, DD_], si) => {
    const DD = DD_ || D, off = si * PW, prof = new Map(), idx = DD.boxes.map((_, i) => i).filter(sel);
    if (!idx.length) { PH.push(`<g transform="translate(${off},0)"><text x="${PW / 2}" y="18" text-anchor="middle" font-size="10.5" font-weight="600" fill="${C.ink}">${title}</text><text x="${PW / 2}" y="34" text-anchor="middle" font-size="9.5" fill="${C.mut}">brak świec</text></g>`); return; }
    const inSel = new Set(idx);
    for (const [bi, p, bid, ask] of DD.cells) { if (!inSel.has(bi)) continue; const k = Q(Math.floor(p / bin + 1e-9) * bin), z = prof.get(k) || {v: 0, d: 0, bid: 0, ask: 0}; z.v += bid + ask; z.d += ask - bid; z.bid += bid; z.ask += ask; prof.set(k, z); }
    const ks = [...prof.keys()].sort((a, b) => a - b), vs = ks.map(k => prof.get(k).v), tot_ = vs.reduce((a, b) => a + b, 0);
    let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, accv = vs[pi];
    while (accv < .7 * tot_ && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) accv += vs[++a1]; else accv += vs[--a0]; }
    const pvmax = vs[pi], pr = [], pid = 'lvnp' + si;
    LASTP.push({off, title, prof, poc: ks[pi], val: ks[a0], vah: ks[a1] + bin, tot: tot_, pmax: pvmax});
    // TPO odcinka (okresy 30 min) i strefy rozbieżności czas / wolumen
    const tpo = new Map(), per = new Map();
    for (const i of idx) { const b = DD.boxes[i], key = b[11] + (Number(b[0].slice(3)) < 30 ? 'a' : 'b'), q = per.get(key) || [1e9, -1e9]; per.set(key, [Math.min(q[0], b[3]), Math.max(q[1], b[2])]); }
    for (const [L, H_] of per.values()) for (let k = Q(Math.floor(L / bin + 1e-9) * bin); k <= Q(Math.floor(H_ / bin + 1e-9) * bin); k = Q(k + bin)) tpo.set(k, (tpo.get(k) || 0) + 1);
    const tmax = Math.max(1, ...tpo.values()), TV = [];
    if (S.tv) {                           // najwyższe TPO (≥ 80% maksimum, ciągły obszar wokół maksimum) i najniższe TPO (poziomy odwiedzone tylko w 1 okresie 30 min, ciągi ≥ 2)
      const all = [...tpo.keys()].sort((a, b) => a - b), tk = all.reduce((m, k) => tpo.get(k) > tpo.get(m) ? k : m, all[0]);
      let l0 = tk, l1 = tk; while (tpo.get(Q(l0 - bin)) >= .8 * tmax) l0 = Q(l0 - bin); while (tpo.get(Q(l1 + bin)) >= .8 * tmax) l1 = Q(l1 + bin);
      TV.push({lo: l0, hi: l1 + bin, typ: 1});
      let run = [];
      for (const k of all.concat([null])) { if (k != null && tpo.get(k) === 1 && (!run.length || k - run[run.length - 1] === bin)) { run.push(k); continue; }
        if (run.length >= 2) TV.push({lo: run[0], hi: run[run.length - 1] + bin, typ: -1}); run = k != null && tpo.get(k) === 1 ? [k] : []; }
      if (si === 0) TVCHART.push(...TV.map(z => ({...z, title})));
    }
    pr.push(`<defs><pattern id="${pid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${C.lvn}" opacity=".08"/><line x1="0" y1="0" x2="0" y2="6" stroke="${C.lvn}" stroke-width="1.6" opacity=".45"/></pattern></defs>`);
    pr.push(`<rect x="0" y="${y(ks[a1] + bin)}" width="${PV}" height="${y(ks[a0]) - y(ks[a1] + bin)}" fill="${C.va}" opacity=".12"/>`);
    const nd = S.nodes ? nodes(new Map(ks.map(k => [k, prof.get(k).v])), bin) : {hvn: [], lvn: []};
    for (const [arr, col, lab] of [[nd.hvn, C.hvn, 'HVN'], [nd.lvn, C.lvn, 'LVN']]) for (const [p0, p1] of arr) if (p1 >= lo && p0 <= hi) pr.push(`<rect x="146" y="${y(p1)}" width="${PV - 186}" height="${y(p0) - y(p1)}" fill="${lab === 'HVN' ? col : `url(#${pid})`}" opacity="${lab === 'HVN' ? .16 : .9}" stroke="${col}" stroke-width="1" ${lab === 'LVN' ? 'stroke-dasharray="4 3"' : ''}/>`);
    const pdm = Math.max(1, ...ks.map(k => Math.abs(prof.get(k).d))), PI = imbalances({lv: prof}, bin);
    const psmax = Math.max(1, ...ks.map(k => Math.max(prof.get(k).bid, prof.get(k).ask)));
    if (S.tree) pr.push(`<line x1="${150 + (PV - 190) * (S.treeV ? .3 : .5)}" x2="${150 + (PV - 190) * (S.treeV ? .3 : .5)}" y1="${HEAD}" y2="${HEAD + H}" stroke="${C.mut}" stroke-width=".8" opacity=".6"/>`);
    ks.forEach((k, j) => {
      if (k < lo || k + bin > hi) return;
      const z = prof.get(k), yy = y(k + bin), ym = yy + RH / 2 + 3.5, inVA = j >= a0 && j <= a1, BX = 150, BW = PV - BX - 40, w = BW * z.v / pvmax, ib = PI.buy.has(k), is_ = PI.sell.has(k);
      pr.push(`<g><title>${title} ${k}${bin > 1 ? '–' + (k + bin) : ''}: bid ${z.bid}, ask ${z.ask}, Δ ${z.d > 0 ? '+' : ''}${z.d}, wol ${z.v}</title>`);
      pr.push(`<rect x="4" y="${yy + .5}" width="${BX - 8}" height="${RH - 1}" fill="${z.d >= 0 ? C.buy : C.sell}" opacity="${(Math.min(Math.abs(z.d) / pdm, 1) * .45).toFixed(3)}"/>`);
      pr.push(`<text x="8" y="${ym}" font-size="10" font-weight="600" fill="${z.d > 0 ? C.buy : z.d < 0 ? C.sell : C.mut}">${z.d > 0 ? '+' : ''}${z.d}</text>`);
      pr.push(`<text x="${BX / 2 + 16}" y="${ym}" font-size="10" text-anchor="end" fill="${is_ ? C.sell : C.ink}" font-weight="${is_ ? 700 : 400}">${z.bid}</text><text x="${BX / 2 + 22}" y="${ym}" font-size="9" text-anchor="middle" fill="${C.mut}">×</text><text x="${BX / 2 + 28}" y="${ym}" font-size="10" fill="${ib ? C.buy : C.ink}" font-weight="${ib ? 700 : 400}">${z.ask}</text>`);
      if (S.tree) {   // drzewo bid × ask: od osi środkowej bid w lewo, ask w prawo, wspólna skala dla obu stron
        const TWd = S.treeV ? BW * .6 : BW, cx2 = BX + TWd / 2, half = TWd / 2 - 2, wb = half * z.bid / psmax, wa = half * z.ask / psmax, op = inVA ? .75 : .45;
        if (S.treeV) { const vx = BX + BW * .63, vw = BW * .37 * z.v / pvmax; pr.push(`<rect x="${vx}" y="${yy + 1}" width="${vw}" height="${RH - 2}" fill="${j === pi ? C.poc : inVA ? C.va : C.bar}" opacity="${j === pi ? .85 : inVA ? .55 : .4}"/>`); }
        pr.push(`<rect x="${cx2 - wb}" y="${yy + 1}" width="${wb}" height="${RH - 2}" fill="${C.sell}" opacity="${op}"/><rect x="${cx2}" y="${yy + 1}" width="${wa}" height="${RH - 2}" fill="${C.buy}" opacity="${op}"/>`);
        if (j === pi) pr.push(`<rect x="${cx2 - wb - 1}" y="${yy + .5}" width="${wb + wa + 2}" height="${RH - 1}" fill="none" stroke="${C.poc}" stroke-width="1.6"/>`);
      } else
      pr.push(`<rect x="${BX}" y="${yy + 1}" width="${w}" height="${RH - 2}" fill="${j === pi ? C.poc : inVA ? C.va : C.bar}" opacity="${j === pi ? .85 : inVA ? .55 : .4}"/>`);
      pr.push(`<text x="${PV - 4}" y="${ym}" text-anchor="end" font-size="9.5" fill="${j === pi ? C.poc : C.mut}" font-weight="${j === pi ? 600 : 400}">${z.v}</text></g>`);
    });
    if (S.z) for (const zn of PI.zones) if (zn.hi > lo && zn.lo < hi) { const col = zn.side > 0 ? C.buy : C.sell;
      pr.push(`<rect x="3" y="${y(zn.hi)}" width="143" height="${y(zn.lo) - y(zn.hi)}" fill="none" stroke="${col}" stroke-width="2.2" rx="2"/><text x="6" y="${zn.side > 0 ? y(zn.lo) + 11 : y(zn.hi) - 3}" font-size="9.5" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${zn.side > 0 ? 'kupno' : 'sprzedaż'} ×${zn.n} ${zn.lo}–${zn.hi}</text>`); }
    if (S.ua) for (const [k, side] of [[ks[ks.length - 1], 1], [ks[0], -1]]) { const z = prof.get(k); if (z && z.bid > 0 && z.ask > 0 && k >= lo && k + bin <= hi) pr.push(`<rect x="3" y="${y(k + bin)}" width="${PV - 6}" height="${RH}" fill="none" stroke="${C.ua}" stroke-width="2" stroke-dasharray="2 2"/><text x="${PV - 44}" y="${side > 0 ? y(k + bin) - 3 : y(k) + 11}" text-anchor="end" font-size="9.5" font-weight="700" fill="${C.ua}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">UA ${side > 0 ? '▲ ' + (k + bin) : '▼ ' + k}</text>`); }
    for (const z of TV) if (z.hi > lo && z.lo < hi) { const col = z.typ > 0 ? C.tvt : C.tvv;
      pr.push(`<rect x="1" y="${y(z.hi)}" width="${PV - 2}" height="${y(z.lo) - y(z.hi)}" fill="${col}" opacity=".16" stroke="${col}" stroke-width="1.6"/><text x="${PV - 4}" y="${y(z.lo) - 3}" text-anchor="end" font-size="9.5" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${z.typ > 0 ? 'TPO max' : 'TPO min'} ${z.lo}–${z.hi}</text>`); }
    for (const [k, lab, col] of [[ks[a1] + bin, 'VAH', C.va], [ks[pi] + bin / 2, 'POC', C.poc], [ks[a0], 'VAL', C.va]]) if (k >= lo && k <= hi) pr.push(`<line x1="0" x2="${PV}" y1="${y(k)}" y2="${y(k)}" stroke="${col}" stroke-width="1.2" stroke-dasharray="${lab === 'POC' ? '' : '4 3'}"/><text x="${PV - 44}" y="${y(k) - 3}" text-anchor="end" font-size="9.5" font-weight="600" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${lab} ${lab === 'POC' ? ks[pi] : k}</text>`);
    for (const [arr, col, lab] of [[nd.hvn, C.hvn, 'HVN'], [nd.lvn, C.lvn, 'LVN']]) for (const [p0, p1] of arr) if (p1 >= lo && p0 <= hi) pr.push(`<text x="${PV - 42}" y="${y(p1) + 10}" text-anchor="end" font-size="9.5" font-weight="600" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${lab} ${p0}–${p1}</text>`);
    // EM i ATR na profilach bieżącego dnia (linie przez cały profil i świecę dnia)
    if (!DD_ || DD_ === D) {
      const PL_ = [];
      if (S.opt && DATA[S.day].opt) { const O2 = DATA[S.day].opt; for (const [v, lab, st] of [[O2.emH, `EM +${O2.em}`, ''], [O2.emL, `EM −${O2.em}`, ''], [O2.F, 'środek EM', '1 3']]) if (v != null) PL_.push([v, C.opt, st, lab]); }
      if (S.atr && ATRV) PL_.push([ATRV.up, C.atr, '', `ATR5 ↑ ${ATRV.up.toFixed(0)}`], [ATRV.dn, C.atr, '', `ATR5 ↓ ${ATRV.dn.toFixed(0)}`]);
      const PG_ = [];   // GEX i ściany z opcji DN – na profilu całej doby (etykiety z lewej, żeby nie nachodziły na EM)
      if (key === 'day' && S.opt && DATA[S.day].opt) { const O2 = DATA[S.day].opt; for (const [v, lab, st] of [[O2.cw, 'ściana calli', '7 3'], [O2.pw, 'ściana putów', '7 3'], [O2.flip, 'flip GEX', '2 2'], [O2.gmin, 'najgłębszy GEX', '4 2 1 2']]) if (v != null) PG_.push([v, lab, st]); }
      const seenY = [];
      for (const [v, lab, st] of PG_) if (v >= lo && v <= hi) { const yy = y(v), dup = seenY.filter(q => Math.abs(q - yy) < 11).length; seenY.push(yy); const wg = typeof WGT === 'function' ? WGT(v) : {w: 1};
        pr.push(`<g><title>${lab} ${v.toFixed(DEC)} (opcje DN, zrzut ${DATA[S.day].opt.snap}, GEX ${DATA[S.day].opt.gex} mld $)${wg.w >= 2 ? ' · waga ' + wg.w : ''}</title><line x1="0" x2="${PV}" y1="${yy}" y2="${yy}" stroke="${C.opt}" stroke-width="${wg.w >= 3 ? 3 : wg.w === 2 ? 2.2 : 1.6}" stroke-dasharray="${st}"/><text x="4" y="${yy - 3 + dup * 11}" font-size="9.5" font-weight="${wg.w >= 2 ? 900 : 700}" fill="${C.opt}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${wg.w >= 2 ? '★'.repeat(Math.min(wg.w, 5)) + ' ' : ''}${lab} ${v.toFixed(0)}</text></g>`); }
      for (const [v, col, st, lab] of PL_) if (v >= lo && v <= hi) pr.push(`<line x1="0" x2="${PW}" y1="${y(v)}" y2="${y(v)}" stroke="${col}" stroke-width="1.6" ${st ? `stroke-dasharray="${st}"` : ''}/><text x="146" y="${y(v) - 3}" text-anchor="end" font-size="9.5" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${lab}</text>`);
    }
    // świeca segmentu (OHLC)
    const B = idx.map(i => DD.boxes[i]), dO = B[0][1], dC = B[B.length - 1][4], dH = Math.max(...B.map(b => b[2])), dL = Math.min(...B.map(b => b[3])), col = dC >= dO ? C.buy : C.sell, cx = PV + 15;
    pr.push(`<line x1="${PV}" x2="${PV}" y1="0" y2="${pB}" stroke="${C.line}"/><line x1="${PW}" x2="${PW}" y1="0" y2="${pB}" stroke="${C.line}"/><g><title>${title}: O ${dO} · H ${dH} · L ${dL} · C ${dC}</title><line x1="${cx}" x2="${cx}" y1="${y(Math.min(dH, hi))}" y2="${y(Math.max(dL, lo))}" stroke="${col}" stroke-width="1.6"/>`);
    pr.push(`<rect x="${cx - 7}" y="${y(Math.min(Math.max(dO, dC), hi))}" width="14" height="${Math.max(y(Math.max(Math.min(dO, dC), lo)) - y(Math.min(Math.max(dO, dC), hi)), 1.5)}" fill="${col}" opacity=".9"/></g>`);
    pr.push(`<line x1="0" x2="${PV}" y1="${y(LP)}" y2="${y(LP)}" stroke="${C.ink}" stroke-width="1" stroke-dasharray="2 3"/>`);
    if (si === SEG.length - 1) pr.push(`<rect x="${PV - 58}" y="${y(LP) - 8}" width="56" height="16" rx="3" fill="${C.ink}"/><text x="${PV - 30}" y="${y(LP) + 3.5}" text-anchor="middle" font-size="10" font-weight="600" fill="${css('--panel')}">${PXF(LP)}</text>`);
    PB.push(`<g transform="translate(${off},0)">${pr.join('')}</g>`);
    const dlt = ks.reduce((a, k) => a + prof.get(k).d, 0);
    PH.push(`<g transform="translate(${off},0)"><line x1="${PW}" x2="${PW}" y1="0" y2="${HH + 8}" stroke="${C.line}"/><text x="${PW / 2}" y="16" text-anchor="middle" font-size="10.5" font-weight="600" fill="${C.ink}">${title} · <tspan fill="${dlt >= 0 ? C.buy : C.sell}">Δ ${fmt(dlt, 1)}</tspan></text><text x="${PW / 2}" y="31" text-anchor="middle" font-size="9.5" fill="${C.mut}">wol ${fmt(tot_)} · imbalanse ${PI.buy.size}↑ ${PI.sell.size}↓ · stref ${PI.zones.length}</text><text x="${PW / 2}" y="45" text-anchor="middle" font-size="9.5" fill="${C.mut}">VA ${ks[a0]}–${ks[a1] + bin} · POC ${ks[pi]} · ${B[0][0]}–${B[B.length - 1][0]}</text></g>`);
    // zgodność z VIX (przed sesją, sesja kasowa, cała doba): zmiana ceny vs zmiana VIX w tym zakresie + korelacja zmian 5 min
    let vxT = '';
    if ((['pre', 'rth', 'day', 'sel'].includes(key) || /^p\d+$/.test(key)) && S.inst === 'US500') {   // także Last 60–240 min i zaznaczenie   // tylko US500 (VIX = zmienność S&P 500)
      const vb = B.filter(q => q[13] != null && q[14] != null);
      if (vb.length < 3) vxT = `<text x="${PV / 2}" y="34" text-anchor="middle" font-size="9.5" fill="${C.mut}">VIX: brak danych dla tego zakresu</text>`;
      else {
        const v0 = vb[0][13], v1 = vb[vb.length - 1][14], dV = v1 - v0, dP = B[B.length - 1][4] - B[0][1], tP = (B.reduce((a, q) => a + (q[2] - q[3]), 0) / B.length) * .5;
        const xs = vb.map(q => q[4] - q[1]), ys = vb.map(q => q[14] - q[13]), mx_ = xs.reduce((a, v) => a + v, 0) / xs.length, my_ = ys.reduce((a, v) => a + v, 0) / ys.length;
        const cv = xs.reduce((a, v, i) => a + (v - mx_) * (ys[i] - my_), 0), sx = Math.sqrt(xs.reduce((a, v) => a + (v - mx_) ** 2, 0)), sy = Math.sqrt(ys.reduce((a, v) => a + (v - my_) ** 2, 0)), r = sx && sy ? cv / sx / sy : 0;
        const pF = Math.abs(dP) < tP ? 0 : Math.sign(dP), vF = Math.abs(dV) < .1 ? 0 : Math.sign(dV);
        let lab, col;
        const EQ = !['GOLD', 'VIX'].includes(S.inst);   // relacja odwrotna cena–VIX dotyczy indeksów akcji
        if (!EQ) { lab = `kierunek: cena ${pF > 0 ? '↑' : pF < 0 ? '↓' : '→'}, VIX ${vF > 0 ? '↑' : vF < 0 ? '↓' : '→'} `; col = C.mut; }
        else if (!pF || !vF) { lab = !pF && !vF ? 'cena i VIX bez wyraźnej zmiany' : !pF ? `cena bez zmian, VIX ${vF > 0 ? '↑' : '↓'}` : `cena ${pF > 0 ? '↑' : '↓'}, VIX bez zmian`; col = C.mut; }
        else if (pF !== vF) { lab = `zgodne: cena ${pF > 0 ? '↑' : '↓'} VIX ${vF > 0 ? '↑' : '↓'}`; col = C.buy; }
        else { lab = `rozbieżne: cena ${pF > 0 ? '↑' : '↓'} i VIX ${vF > 0 ? '↑' : '↓'}`; col = C.sell; }
        const tt = `VIX ${v0.toFixed(2)} → ${v1.toFixed(2)} (${dV >= 0 ? '+' : '−'}${Math.abs(dV).toFixed(2)}), cena ${dP >= 0 ? '+' : '−'}${Math.abs(dP).toFixed(DEC)} pkt. Zgodne = ruch w przeciwnych kierunkach (typowa relacja indeksu i VIX). Rozbieżne = w tym samym kierunku. Próg: VIX ±0,10, cena ±0,5 średniego zakresu świecy 5 min. r = korelacja zmian 5 min ceny i VIX w zakresie (typowo ujemna). ${EQ ? '' : 'Dla tego instrumentu bez oceny zgodne/rozbieżne – relacja odwrotna z VIX dotyczy indeksów akcji. '}Opis, nie testowane jako sygnał.`;
        vxT = `<g><title>${tt}</title><text x="${PV / 2}" y="34" text-anchor="middle" font-size="9.5" font-weight="700" fill="${col}">VIX · ${lab}</text><text x="${PV / 2}" y="49" text-anchor="middle" font-size="9.5" fill="${C.mut}">VIX ${v0.toFixed(2)}→${v1.toFixed(2)} (${dV >= 0 ? '+' : '−'}${Math.abs(dV).toFixed(2)}) · r 5 min ${r >= 0 ? '+' : '−'}${Math.abs(r).toFixed(2).replace('.', ',')}</text></g>`; } }
    PF.push(`<g transform="translate(${off},0)"><line x1="${PV}" x2="${PV}" y1="0" y2="${FH}" stroke="${C.line}"/><line x1="${PW}" x2="${PW}" y1="0" y2="${FH}" stroke="${C.line}"/><text x="${cx}" y="15" text-anchor="middle" font-size="9.5" fill="${C.mut}">${key === 'day' ? 'D1' : key === 'rth' ? 'RTH' : key === 'pre' ? 'ETH' : key === 'c5' ? '5 D' : key === 'sel' ? 'zazn.' : key === 'd1' ? 'D-1' : key === 'd1r' ? 'D-1 RTH' : key.slice(1) + "'"}</text><text x="${PV / 2}" y="15" text-anchor="middle" font-size="9.5" fill="${C.mut}">O ${dO} · H ${dH} · L ${dL} · C ${dC}</text>${vxT}</g>`);
  });
  if (S.tv && TVCHART.length) { const g = TVCHART.map(z => { const col = z.typ > 0 ? C.tvt : C.tvv; return `<g><title>${z.title}: ${z.typ > 0 ? 'TPO max – tu cena spędziła najwięcej czasu' : 'TPO min – cena była tu tylko w jednym okresie 30 min'} ${z.lo}–${z.hi}</title><rect x="0" y="${y(z.hi)}" width="${W}" height="${y(z.lo) - y(z.hi)}" fill="${col}" opacity=".07"/><line x1="0" x2="${W}" y1="${y(z.hi)}" y2="${y(z.hi)}" stroke="${col}" stroke-width="1" stroke-dasharray="1 3"/><line x1="0" x2="${W}" y1="${y(z.lo)}" y2="${y(z.lo)}" stroke="${col}" stroke-width="1" stroke-dasharray="1 3"/></g>`; }).join('');
    $('fp').insertAdjacentHTML('afterbegin', `<g clip-path="url(#plotclip)">${g}</g>`); }
  // okna przepływu (10 dni i intraday): OHLC, delta, delta skumulowana, wolumen na wspólnej osi kolumn
  const fmN = v => { const a = Math.abs(v), sg = v > 0 ? '+' : v < 0 ? '−' : ''; return sg + (a >= 1e6 ? (a / 1e6).toFixed(2) + ' mln' : a >= 1e4 ? (a / 1e3).toFixed(1) + ' tys.' : Math.round(a)); };
  const flowPanels = (dd, o) => {   // dd: [{lab, o,h,l,c, dl, vol, cum, cur, rv}], o: {unit, ohlcT, dT, cT, vT, every}
    const fm = fmN, Wd = 520, pl = 8, pr = 80, n = dd.length, cw = (Wd - pl - pr) / Math.max(n, 1), cx = i => pl + cw * (i + .5), fp = v => (+v).toFixed(DEC);
    const tip = x => `${x.lab}${x.cur ? (Number.isFinite(RL) ? ' (do ' + LT + ')' : ' (w toku)') : ''}: O ${fp(x.o)} · H ${fp(x.h)} · L ${fp(x.l)} · C ${fp(x.c)} · delta ${fm(x.dl)} · wolumen ${fm(x.vol).replace('+', '')} (${x.rv ? (x.rv * 100).toFixed(0) + '% średniej' : '–'}) · delta/wolumen ${(x.vol ? x.dl / x.vol * 100 : 0).toFixed(1)}% · skumulowana ${fm(x.cum)}`;
    const hit = (x, i, H) => `<title>${tip(x)}</title><rect x="${cx(i) - cw / 2}" y="0" width="${cw}" height="${H}" fill="transparent"/>`;
    const XG = 'fp' + (++XHN), XL = dd.map(x => x.lab).join('|');
    const svg = (H, g, a) => `<svg viewBox="0 0 ${Wd} ${H}" width="100%" height="${H}" style="display:block;overflow:visible;cursor:crosshair"${xhA({x0: pl, x1: Wd - pr, y0: 14, y1: H - 6, xg: XG, xl: XL, xm: 'c', ...a, last: null})}>${g}</svg>`;
    const panel = (H, vals, kind) => { const top = 14, bot = H - 6;
      if (kind === 'ohlc') { const ok = dd.filter(x => x.h != null), mv = dd.flatMap(x => [x.ma10, x.ma20]).filter(v => v != null), L0 = Math.min(...ok.map(x => x.l), ...mv), H0 = Math.max(...ok.map(x => x.h), ...mv), pp = v => bot - (v - L0) / (H0 - L0 || 1) * (bot - top); let g = '';
        dd.forEach((x, i) => { if (x.h == null) return; const col = x.c >= x.o ? 'buy' : 'sell', bw = Math.max(1.5, Math.min(20, cw * .55)), op = x.cur ? .55 : 1;
          g += `<g>${hit(x, i, H)}<line x1="${cx(i)}" x2="${cx(i)}" y1="${pp(x.h)}" y2="${pp(x.l)}" stroke="var(--${col})" stroke-width="${cw < 6 ? 1 : 1.5}" opacity="${op}"/><rect x="${cx(i) - bw / 2}" y="${pp(Math.max(x.o, x.c))}" width="${bw}" height="${Math.max(1.5, Math.abs(pp(x.o) - pp(x.c)))}" rx="${cw < 8 ? 0.5 : 2}" fill="var(--${col})" opacity="${op}"/></g>`; });
        for (const [key, col, lab] of [['ma10', '--pxl', 'MA10'], ['ma20', '--hot', 'MA20']]) { const pts = dd.map((x, i) => x[key] != null ? [cx(i), pp(x[key]), x[key]] : null).filter(Boolean);   // v1.7 średnie zamknięć dziennych
          if (pts.length > 1) g += `<polyline points="${pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ')}" fill="none" stroke="var(${col})" stroke-width="1.8" stroke-linejoin="round"><title>${lab} – średnia z ${lab.slice(2)} zamknięć dziennych</title></polyline>`;
          if (pts.length) { const q = pts[pts.length - 1]; g += `<circle cx="${q[0]}" cy="${q[1]}" r="2.5" fill="var(${col})"/>`; } }
        const lc = ok[ok.length - 1];
        { // etykiety z prawej: zamknięcie, MA10, MA20 – rozsunięte co najmniej o 12 px
          const lab = [{y: pp(lc.c), t: fp(lc.c), c: '--ink', fs: 11.5}, ...[['ma10', '--pxl', 'MA10'], ['ma20', '--hot', 'MA20']].filter(([k]) => lc[k] != null).map(([k, c, l]) => ({y: pp(lc[k]), t: `${l} ${fp(lc[k])}`, c, fs: 10}))].sort((a, b) => a.y - b.y);
          for (let q = 1; q < lab.length; q++) if (lab[q].y - lab[q - 1].y < 12) lab[q].y = lab[q - 1].y + 12;
          const over = lab.length ? lab[lab.length - 1].y - (bot + 2) : 0; if (over > 0) lab.forEach(q => { q.y -= over; });
          for (const q of lab) g += `<text x="${Wd - pr + 8}" y="${q.y + 4}" font-size="${q.fs}" font-weight="700" fill="var(${q.c})">${q.t}</text>`; }
        g += `<text x="${Wd - pr + 8}" y="${top}" font-size="10" fill="var(--mut)">${fp(H0)}</text><text x="${Wd - pr + 8}" y="${bot + 4}" font-size="10" fill="var(--mut)">${fp(L0)}</text>`;
        return svg(H, g, {v0: L0, v1: H0, f: 'p'}); }
      const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals, 1), sc = v => bot - (v - lo) / (hi - lo || 1) * (bot - top), z = sc(0);
      let g = `<line x1="${pl}" x2="${Wd - pr + 4}" y1="${z}" y2="${z}" stroke="var(--mut)" stroke-width="1" opacity=".6"/>`;
      if (kind !== 'line') dd.forEach((x, i) => { const v = vals[i], y1 = sc(v), bw = Math.max(1.5, Math.min(28, cw * .62)), col = kind === 'vol' ? 'bar' : v >= 0 ? 'buy' : 'sell';
        g += `<g>${hit(x, i, H)}<rect x="${cx(i) - bw / 2}" y="${Math.min(z, y1)}" width="${bw}" height="${Math.max(1, Math.abs(y1 - z))}" rx="${cw < 8 ? 0.5 : 3}" fill="var(--${col})" opacity="${x.cur ? .55 : 1}"/></g>`; });
      if (kind === 'vol') { const done = dd.filter(x => !x.cur), av = (done.length ? done : dd).reduce((a, x) => a + x.vol, 0) / Math.max(1, (done.length ? done : dd).length);
        g += `<line x1="${pl}" x2="${Wd - pr + 4}" y1="${sc(av)}" y2="${sc(av)}" stroke="var(--va)" stroke-width="1.5" stroke-dasharray="4 3"><title>średni wolumen ${o.unit}: ${fm(av).replace('+', '')}</title></line><text x="${Wd - pr + 8}" y="${sc(av) + 4}" font-size="10.5" fill="var(--va)">śr. ${fm(av).replace('+', '')}</text>`; }
      if (kind === 'line') { g += `<polyline points="${dd.map((x, i) => cx(i) + ',' + sc(x.cum)).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"/>`;
        const r = Math.min(4, Math.max(0, cw / 3 - .5));
        dd.forEach((x, i) => { g += `<g>${hit(x, i, H)}${r >= 1.5 ? `<circle cx="${cx(i)}" cy="${sc(x.cum)}" r="${r}" fill="var(--${x.cum >= 0 ? 'buy' : 'sell'})" stroke="var(--panel)" stroke-width="${r > 2.5 ? 2 : 1}"/>` : ''}</g>`; }); }
      if (kind !== 'vol') { const last = vals[vals.length - 1]; g += `<text x="${Wd - pr + 8}" y="${sc(last) + 4}" font-size="11.5" font-weight="700" fill="var(--ink)">${fm(last)}</text>`; }
      return svg(H, g, {v0: lo, v1: hi, f: 'n', last: kind === 'vol'}); };
    const ev = o.every || 1;
    return `<div class="dlt">${o.ohlcT}</div>${panel(110, [], 'ohlc')}<div class="dlt">${o.dT}</div>${panel(96, dd.map(x => x.dl), 'bar')}<div class="dlt">${o.cT}</div>${panel(96, dd.map(x => x.cum), 'line')}<div class="dlt">${o.vT}</div>${panel(80, dd.map(x => x.vol), 'vol')}`
      + `<div class="dlx" style="padding-right:${pr}px">${dd.map((x, i) => `<span${x.cur ? ' class="cur"' : ''}>${i % ev === 0 || i === n - 1 && ev === 1 ? x.lab : ''}</span>`).join('')}</div>`; };
  const relVol = dd => { const done = dd.filter(x => !x.cur), av = done.length ? done.reduce((a, x) => a + x.vol, 0) / done.length : 0; dd.forEach(x => { x.rv = av ? x.vol / av : 0; }); };
  const RLd = Number.isFinite(RL) ? RL : Infinity;
  // okno 10 dni: dzienne OHLC, delta, delta skumulowana z 10 sesji, wolumen; bieżąca sesja do ostatniej świecy w widoku
  { const box = $('dlWin'); box.hidden = !S.dlw;
    if (S.dlw) {
      const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day), use = ds.slice(Math.max(0, j - 9), j + 1);
      const dd = use.map(k => { let a = 0, b = 0; const cur = k === S.day, BX = DATA[k].boxes, sm = new Set(); BX.forEach((q, i) => { if (q && q[16] != null && q[17] != null && !(cur && i > RLd)) { sm.add(i); a += (q[17] + q[16]) / 2; b += (q[17] - q[16]) / 2; } }); for (const c of DATA[k].cells) { if (cur && c[0] > RLd || sm.has(c[0])) continue; b += c[2]; a += c[3]; } const bx = DATA[k].boxes.filter((q, i) => q && !(cur && i > RLd)); return {k, lab: `${k.slice(8)}.${k.slice(5, 7)}`, dl: a - b, vol: a + b, cur, o: bx.length ? bx[0][1] : null, h: bx.length ? Math.max(...bx.map(q => q[2])) : null, l: bx.length ? Math.min(...bx.map(q => q[3])) : null, c: bx.length ? bx[bx.length - 1][4] : null}; });
      let cum = 0; dd.forEach(x => { cum += x.dl; x.cum = cum; }); relVol(dd);
      { // v1.7 MA10 / MA20 zamknięć dziennych: dni z DA Flow (zamknięcie ostatniej świecy doby), starsza historia z eksportu M1 (data/dclose.json); bieżąca sesja – cena do świecy w widoku
        let DCL = {}; try { DCL = JSON.parse(document.getElementById('dclose').textContent)[INST] || {}; } catch (e) { DCL = {}; }
        const cl = {...DCL}; for (const k of ds) { const bx = DATA[k].boxes.filter(Boolean); if (bx.length) cl[k] = bx[bx.length - 1][4]; }
        dd.forEach(x => { if (x.c != null) cl[x.k] = x.c; });
        const ks = Object.keys(cl).sort();
        dd.forEach(x => { const prev = ks.filter(k => k <= x.k).slice(-20).map(k => cl[k]); const ma = N => prev.length >= N ? prev.slice(-N).reduce((a, b) => a + b, 0) / N : null; x.ma10 = ma(10); x.ma20 = ma(20); });
        dd.maN = ks.filter(k => k <= S.day).length; }
      const n = dd.length, pos = dd.filter(x => x.dl > 0).length, vt = dd.reduce((a, x) => a + x.vol, 0);
      $('dlWinPx').innerHTML = `${INST} · ${n} ${n === 1 ? 'sesja' : n < 5 ? 'sesje' : 'sesji'}${Number.isFinite(RL) ? ' · do ' + LT : ''}`;
      $('dlWinB').innerHTML = `<div class="dls"><span>Σ ${n} ${n < 5 ? 'sesje' : 'sesji'} <b class="${cum >= 0 ? 'buy' : 'sell'}">${fmN(cum)}</b></span><span>delta/wolumen <b>${(vt ? cum / vt * 100 : 0).toFixed(1)}%</b></span><span>sesje z dodatnią deltą <b>${pos}/${n}</b></span><span>wolumen wybranej sesji <b>${dd[n - 1].rv ? (dd[n - 1].rv * 100).toFixed(0) + '% średniej' : '–'}</b></span></div>`
        + flowPanels(dd, {unit: `z ${n} sesji`, ohlcT: 'Cena – OHLC dzienny · <span style="color:var(--pxl)">MA10</span> · <span style="color:var(--hot)">MA20</span> (zamknięcia dzienne)', dT: 'Delta dzienna', cT: `Delta skumulowana (od ${dd[0].lab})`, vT: 'Wolumen dzienny'})
        + `<p class="note">OHLC = pierwsze otwarcie, maks., min. i ostatnie zamknięcie świec 5 min doby. MA10 / MA20 = średnia z 10 / 20 ostatnich zamknięć dziennych (doba DA, do dnia włącznie; bieżąca sesja – cena do świecy w widoku). Starsza historia zamknięć z eksportu M1 DA (US500 od 24.08) – dla innych rynków tylko dni z DA Flow, więc średnia pojawia się dopiero, gdy jest 10 / 20 zamknięć${dd.maN != null ? ` (dostępnych: ${dd.maN})` : ''}. Delta = ask − bid, wolumen = bid + ask z footprintu, cała doba (sesja wg danych DA). Średnia wolumenu (linia przerywana) liczona z sesji poprzedzających wybraną; „wolumen wybranej sesji” porównuje z tą średnią. ${n < 10 ? `W danych jest ${n} ${n < 5 ? 'sesje' : 'sesji'} do wybranego dnia, nie 10. ` : ''}Bieżąca sesja (jaśniejszy słupek) liczona do ostatniej świecy w widoku. Najedź na słupek lub punkt po szczegóły. Opis przepływu, nie sygnał.</p>`; } }

  // v1.9 okno korelacji: korelacja Pearsona stóp zwrotu (log) wybranego instrumentu z pozostałymi rynkami DA Flow (indeksy: indeksy, złoto, VIX + DXY, EURUSD, USDJPY; waluty: wszystkie pary + US500 i złoto). Interwał M5 / M15 / H1 (stopy w obrębie doby,
  // świece wyrównane po czasie DA od 23:00, bez luki nocnej) albo D1 (zamknięcia dób); okres 1 / 5 / 10 / 20 sesji do wybranej sesji (w odtwarzaniu ucięte do świecy w widoku).
  // Pasek sesji = korelacja intraday w każdej z ostatnich 10 sesji (M15, a dla M5 / H1 – ten interwał). Wykres pary = zmiana % od początku okresu. Tylko ceny, footprint nie wchodzi. Opis, nie sygnał.
  { const box = $('krWin'); if (box) { box.hidden = !S.krw;
    if (S.krw) {
      const FXS = Object.keys(INSTS).filter(n => n === 'DXY' || /^[A-Z]{6}$/.test(n) && INSTS[n][0] < .05), base = INSTS[S.krB] ? S.krB : S.inst, isFX = FXS.includes(base),
        NM = isFX ? [...FXS, 'US500', 'GOLD'] : [...Object.keys(INSTS).filter(n => !FXS.includes(n)), 'DXY', 'EURUSD', 'USDJPY'], TFm = {M5: 1, M15: 3, H1: 12, D1: 0}, tf = S.krTf in TFm ? S.krTf : 'M15', NN = [1, 5, 10, 20].includes(S.krN) ? S.krN : 10;
      const Jn = n => n === INST ? DATA : CACHE[n]; let wait = NM.filter(n => !Jn(n)); wait.forEach(needInst);
      const lc = cols[cols.length - 1], tCut = Number.isFinite(RL) ? mmS(D.boxes[lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx)][0]) : Infinity;
      const BJ = Jn(base) || DATA, bd = Object.keys(BJ).filter(k => k <= S.day).sort(), N = tf === 'D1' ? Math.max(NN, 5) : NN, win = bd.slice(-N), win10 = bd.slice(-10), dSet = new Set(win), allD = [...new Set([...win, ...win10])].sort();
      const IK = tf === 'D1' || tf === 'M5' || tf === 'H1' ? (tf === 'D1' ? 3 : TFm[tf]) : 3;   // interwał paska sesji
      const SER = {};   // n → {K: Map(day → Map(kubełek → zamknięcie))}
      const ser = (n, K) => { const key = n + ':' + K; if (SER[key]) return SER[key]; const J = Jn(n), out = new Map(); if (!J || !J[allD[0]] && !Object.keys(J).length) return (SER[key] = out);
        for (const k of allD) { const P = J[k]; if (!P || !P.boxes) continue; const m = new Map();
          P.boxes.forEach(b => { if (!b) return; const t = mmS(b[0]); if (k === S.day && t > tCut) return; m.set(Math.floor(t / (5 * K)), b[4]); });
          if (m.size) out.set(k, m); } return (SER[key] = out); };
      const rets = (n, K, days) => { const S_ = ser(n, K), r = new Map();
        for (const k of days) { const m = S_.get(k); if (!m) continue; for (const [q, c] of m) { const pv = m.get(q - 1); if (pv > 0 && c > 0) r.set(k + '|' + q, Math.log(c / pv)); } } return r; };
      const retsD = (n, days) => { const S_ = ser(n, 1), cl = days.map(k => { const m = S_.get(k); if (!m || !m.size) return null; return m.get(Math.max(...m.keys())); }), r = new Map();
        for (let i = 1; i < days.length; i++) if (cl[i] > 0 && cl[i - 1] > 0) r.set(days[i], Math.log(cl[i] / cl[i - 1])); return r; };
      const corr = (A, B) => { let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0; for (const [k, a] of A) { const b = B.get(k); if (b == null) continue; n++; sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; }
        if (n < 8) return {n, r: null}; const va = saa - sa * sa / n, vb = sbb - sb * sb / n; return {n, r: va > 0 && vb > 0 ? (sab - sa * sb / n) / Math.sqrt(va * vb) : null}; };
      const dDays = bd.slice(-(N + 1));
      const RB = tf === 'D1' ? retsD(base, dDays) : rets(base, TFm[tf], win), RBs = {}; for (const k of win10) RBs[k] = rets(base, IK, [k]);
      const ROWS = NM.filter(n => n !== base).map(n => { if (!Jn(n)) return {n, load: 1};
        const R = tf === 'D1' ? retsD(n, dDays) : rets(n, TFm[tf], win), c = corr(RB, R), sp = win10.map(k => ({k, ...corr(RBs[k], rets(n, IK, [k]))}));
        return {n, r: c.r, cnt: c.n, sp}; });
      ROWS.sort((a, b) => (b.r == null ? -2 : Math.abs(b.r)) - (a.r == null ? -2 : Math.abs(a.r)));
      const f2 = v => v == null ? '–' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2).replace('.', ','), lab = r => r == null ? '' : Math.abs(r) >= .7 ? 'silna' : Math.abs(r) >= .4 ? 'umiarkowana' : Math.abs(r) >= .2 ? 'słaba' : 'brak';
      const pair = ROWS.find(r => r.n === S.krP && r.r != null) ? S.krP : (ROWS.find(r => r.r != null) || {}).n;
      const bar = r => { if (r == null) return '<span class="krb"></span>'; const w = Math.abs(r) * 50; return `<span class="krb"><i style="${r >= 0 ? 'left:50%' : `left:${50 - w}%`};width:${w}%;background:var(--${r >= 0 ? 'buy' : 'sell'})"></i></span>`; };
      const spark = sp => { const W = 120, H = 24, n = sp.length, xs = i => 4 + (n > 1 ? i * (W - 8) / (n - 1) : 0), ys = v => H / 2 - v * (H / 2 - 3); let g = `<line x1="2" x2="${W - 2}" y1="${H / 2}" y2="${H / 2}" stroke="var(--line)"/>`;
        sp.forEach((q, i) => { if (q.r == null) return; g += `<g><title>${q.k.slice(8)}.${q.k.slice(5, 7)}: ${f2(q.r)} (n ${q.n})</title><rect x="${xs(i) - 4}" y="${Math.min(ys(q.r), H / 2)}" width="8" height="${Math.max(1, Math.abs(ys(q.r) - H / 2))}" rx="1.5" fill="var(--${q.r >= 0 ? 'buy' : 'sell'})" opacity="${q.k === S.day ? 1 : .7}"/></g>`; });
        return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block">${g}</svg>`; };
      let h = `<div class="dls krc"><label>instrument <select id="krB">${Object.keys(INSTS).map(n => `<option value="${n}"${n === base ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`
        + `<span class="seg" id="krTf">${Object.keys(TFm).map(q => `<button data-v="${q}" aria-pressed="${q === tf}">${q}</button>`).join('')}</span>`
        + `<span class="seg" id="krN">${[1, 5, 10, 20].map(q => `<button data-v="${q}" aria-pressed="${q === NN}"${tf === 'D1' && q < 5 ? ' disabled' : ''}>${q} ${q === 1 ? 'sesja' : q < 5 ? 'sesje' : 'sesji'}</button>`).join('')}</span>`
        + (wait.length ? `<span class="mut">wczytywanie: ${wait.join(', ')}…</span>` : '') + `</div>`;
      h += `<table class="zgt krt"><tr><th>rynek</th><th>korelacja ${tf} · ${win.length} ${win.length === 1 ? 'sesja' : win.length < 5 ? 'sesje' : 'sesji'}</th><th></th><th>siła</th><th>n</th><th>ostatnie 10 sesji (${IK === 12 ? 'H1' : 'M' + IK * 5}, każda osobno)</th></tr>`
        + ROWS.map(r => r.load ? `<tr><td>${r.n}</td><td colspan="5" class="mut">wczytywanie…</td></tr>` : `<tr data-krp="${r.n}" class="${r.n === pair ? 'on' : ''}" title="Kliknij – wykres ${base} i ${r.n}"><td><b>${r.n}</b></td><td>${bar(r.r)}</td><td class="${r.r == null ? '' : r.r >= 0 ? 'buy' : 'sell'}"><b>${f2(r.r)}</b></td><td>${lab(r.r)}</td><td class="mut">${r.cnt}${r.r == null ? ' (za mało)' : ''}</td><td>${spark(r.sp)}</td></tr>`).join('') + `</table>`;
      // wykres pary: zmiana % od początku okresu, wspólna oś czasu po kubełkach bazy
      if (pair) { const K = tf === 'D1' ? 12 : TFm[tf], A = ser(base, K), B = ser(pair, K), PTS = [];
        for (const k of win) { const ma = A.get(k), mb = B.get(k); if (!ma) continue; for (const q of [...ma.keys()].sort((x, y) => x - y)) PTS.push({k, q, a: ma.get(q), b: mb ? mb.get(q) : null}); }
        let lb = null; PTS.forEach(p => { if (p.b == null) p.b = lb; else lb = p.b; });
        const a0 = PTS.length ? PTS[0].a : null, b0 = (PTS.find(p => p.b != null) || {}).b;
        if (PTS.length > 1 && a0 && b0) { PTS.forEach(p => { p.pa = (p.a / a0 - 1) * 100; p.pb = p.b != null ? (p.b / b0 - 1) * 100 : null; });
          const vs = PTS.flatMap(p => [p.pa, p.pb]).filter(v => v != null), lo = Math.min(...vs), hi = Math.max(...vs), pd = (hi - lo) * .06 || .1;
          const Wd = 780, Hd = 260, x0 = 52, x1 = Wd - 110, y0 = 12, y1 = Hd - 26, n = PTS.length, xs = i => x0 + i * (x1 - x0) / (n - 1), ys = v => y1 - (v - lo + pd) / (hi - lo + 2 * pd) * (y1 - y0);
          const hh = (q, K) => { const m = q * 5 * K + 23 * 60; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
          let g = ''; for (let t = 0; t <= 4; t++) { const v = lo - pd + (hi - lo + 2 * pd) * t / 4; g += `<line x1="${x0}" x2="${x1}" y1="${ys(v)}" y2="${ys(v)}" stroke="var(--line)" stroke-width=".6"/><text x="${x0 - 6}" y="${ys(v) + 4}" text-anchor="end" font-size="10" fill="var(--mut)">${v.toFixed(2).replace('.', ',')}%</text>`; }
          g += `<line x1="${x0}" x2="${x1}" y1="${ys(0)}" y2="${ys(0)}" stroke="var(--mut)" stroke-dasharray="3 3"/>`;
          PTS.forEach((p, i) => { if (!i || PTS[i - 1].k !== p.k) g += `<line x1="${xs(i)}" x2="${xs(i)}" y1="${y0}" y2="${y1}" stroke="var(--line)"/><text x="${xs(i) + 3}" y="${Hd - 10}" font-size="10" fill="var(--mut)">${p.k.slice(8)}.${p.k.slice(5, 7)}</text>`; });
          const pl = (key, col, w) => `<polyline points="${PTS.map((p, i) => p[key] == null ? null : `${xs(i).toFixed(1)},${ys(p[key]).toFixed(1)}`).filter(Boolean).join(' ')}" fill="none" stroke="var(${col})" stroke-width="${w}" stroke-linejoin="round"/>`;
          g += pl('pb', '--hot', 1.6) + pl('pa', '--ink', 1.8);
          const L = PTS[n - 1], lab2 = [{y: ys(L.pa), t: `${base} ${f2(L.pa)}%`, c: '--ink'}, {y: ys(L.pb ?? 0), t: `${pair} ${f2(L.pb)}%`, c: '--hot'}].sort((a, b) => a.y - b.y);
          if (lab2[1].y - lab2[0].y < 13) lab2[1].y = lab2[0].y + 13; for (const q of lab2) g += `<text x="${x1 + 6}" y="${q.y + 4}" font-size="10.5" font-weight="700" fill="var(${q.c})">${q.t}</text>`;
          const XL = PTS.map(p => `${p.k.slice(8)}.${p.k.slice(5, 7)} ${hh(p.q, K)}`).join('|');
          h += `<div class="dlt" style="margin-top:8px"><span style="color:var(--ink)">${base}</span> i <span style="color:var(--hot)">${pair}</span> – zmiana % od początku okresu (${tf === 'D1' ? 'H1' : tf})</div>`
            + `<svg viewBox="0 0 ${Wd} ${Hd}" width="100%" style="display:block;cursor:crosshair" role="img" aria-label="${base} i ${pair}: zmiana procentowa"${xhA({x0, x1, y0, y1, v0: lo - pd, v1: hi + pd, f: 'n2', ys: 'l', xm: 'p', xl: XL})}>${g}</svg>`; } }
      h += `<p class="note">Korelacja Pearsona logarytmicznych stóp zwrotu ze świec ${tf === 'D1' ? 'dziennych (zamknięcie doby DA)' : tf + ' w obrębie doby DA (bez luki między dobami), świece wyrównane po czasie od 23:00'}; n = liczba wspólnych świec (minimum 8). Siła: |r| ≥ 0,7 silna, 0,4–0,7 umiarkowana, 0,2–0,4 słaba. VIX z indeksami zwykle ujemnie. Rynki o innych godzinach handlu (Azja, Europa) mają mniej wspólnych świec. Liczone tylko z cen – szacowany footprint części dni nie ma znaczenia. Danych jest ok. 21 sesji, więc D1 to najwyżej 20 stóp zwrotu – wynik orientacyjny. Kliknij wiersz, żeby zobaczyć parę na wykresie. Opis zależności, nie sygnał.</p>`;
      $('krWinPx').innerHTML = `${base} · ${tf} · ${win.length} ${win.length === 1 ? 'sesja' : win.length < 5 ? 'sesje' : 'sesji'}${Number.isFinite(RL) ? ' · do ' + LT : ''}`;
      $('krWinB').innerHTML = h;
      $('krB').onchange = e => { S.krB = e.target.value; save(); render(true); };
      box.querySelectorAll('#krTf button').forEach(b => b.onclick = () => { S.krTf = b.dataset.v; save(); render(true); });
      box.querySelectorAll('#krN button').forEach(b => b.onclick = () => { S.krN = +b.dataset.v; save(); render(true); });
      box.querySelectorAll('tr[data-krp]').forEach(tr => tr.onclick = () => { S.krP = tr.dataset.krp; save(); render(true); }); } } }

  // v2.0 okno „Drabina interwałów”: M1 / W1 / D1 / H4 / H1 / M30 / M15 (v2.5: + M5 i struktura LR/HR) dla wybranego instrumentu. Doba DA (23:00–23:00 PL) = świeca D1; W1 = tydzień od poniedziałku, M1 = miesiąc kalendarzowy;
  // H4 / H1 / M30 / M15 z świec M5 w obrębie doby (kubełki od 23:00). Dni w DA Flow z M5, starsze z historii DN (data/dhist.json). Bieżąca świeca ucięta do świecy w widoku (odtwarzanie).
  // Stan świecy wobec poprzedniej: wewnętrzna / zewnętrzna / wybicie górą / wybicie dołem. OTF: ostatnia zamknięta świeca ma wyższy szczyt i wyższy dołek (↑) albo niższy i niższy (↓) niż poprzednia, inaczej rotacja (·);
  // liczba = ile kolejnych zamkniętych świec trzyma ten układ. Pozycja = zamknięcie bieżące w zakresie poprzedniej świecy (0% = dołek, 100% = szczyt; zielona powyżej połowy, czerwona poniżej). ATR = średni true range 5 zamkniętych świec interwału. Opis, nie sygnał.
  { const box = $('ldWin'); if (box) { box.hidden = !S.ldw;
    if (S.ldw) {
      if (!window.DHIST) { try { window.DHIST = JSON.parse(document.getElementById('dhist').textContent); } catch (e) { window.DHIST = {}; } }
      const lc = cols[cols.length - 1], tCut = Number.isFinite(RL) ? mmS(D.boxes[lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx)][0]) : Infinity;
      const daDays = Object.keys(DATA).filter(k => k <= S.day).sort(), daSet = new Set(daDays);
      const m5 = []; for (const k of daDays) { const P = DATA[k]; if (!P || !P.boxes) continue; for (const b of P.boxes) { if (!b) continue; const t = mmS(b[0]); if (k === S.day && t > tCut) continue; m5.push({k, t, o: b[1], h: b[2], l: b[3], c: b[4]}); } }
      const agg = (items, key) => { const out = []; for (const x of items) { const q = key(x), L = out[out.length - 1];
        if (L && L.key === q) { L.h = Math.max(L.h, x.h); L.l = Math.min(L.l, x.l); L.c = x.c; } else out.push({key: q, lab: x.lab ?? q, o: x.o, h: x.h, l: x.l, c: x.c}); } return out; };
      const dd = agg(m5, x => x.k).map(b => ({...b, k: b.key}));
      const old = (DHIST[INST] || []).filter(r => r[0] < (daDays[0] || '9') && !daSet.has(r[0])).map(r => ({key: r[0], k: r[0], o: r[1], h: r[2], l: r[3], c: r[4]}));
      const D1 = [...old, ...dd];
      const wk = k => { const d = new Date(k + 'T12:00:00Z'), w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10); };
      const hh = m => { const v = (m + 23 * 60) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
      const fd = k => k.slice(8) + '.' + k.slice(5, 7);
      const intr = K => agg(m5.map(x => ({...x, lab: `${fd(x.k)} ${hh(Math.floor(x.t / K) * K)}`})), x => x.k + '|' + Math.floor(x.t / K));   // etykieta boksu ≈ początek świecy (sprawdzone 20.11 z flex)
      const TFS = [['M1', agg(D1.map(x => ({...x, lab: x.k.slice(5, 7) + '.' + x.k.slice(0, 4)})), x => x.k.slice(0, 7))],
        ['W1', agg(D1.map(x => ({...x, lab: 'od ' + fd(wk(x.k))})), x => wk(x.k))], ['D1', D1.map(x => ({...x, lab: fd(x.k)}))],
        ['H4', intr(240)], ['H1', intr(60)], ['M30', intr(30)], ['M15', intr(15)], ['M5', intr(5)]];   // v2.5: M5 (filtr dla wejść M1 – test research/lr_hr)
      const ana = bars => { const n = bars.length; if (n < 2) return {n};
        const c = bars[n - 1], p = bars[n - 2], st = c.h > p.h && c.l < p.l ? 'zewnętrzna' : c.h > p.h ? 'wybicie górą' : c.l < p.l ? 'wybicie dołem' : 'wewnętrzna';
        const rel = i => bars[i].h > bars[i - 1].h && bars[i].l > bars[i - 1].l ? 1 : bars[i].h < bars[i - 1].h && bars[i].l < bars[i - 1].l ? -1 : 0;
        let otf = n >= 3 ? rel(n - 2) : null, run = 0; if (otf) for (let i = n - 2; i >= 1 && rel(i) === otf; i--) run++;
        const tr = []; for (let i = Math.max(1, n - 6); i <= n - 2; i++) tr.push(Math.max(bars[i].h - bars[i].l, Math.abs(bars[i].h - bars[i - 1].c), Math.abs(bars[i].l - bars[i - 1].c)));
        const atr = tr.length >= 5 ? tr.reduce((a, b) => a + b, 0) / tr.length : null, rg = p.h - p.l;
        return {n, c, p, st, otf, run, pos: rg > 0 ? (c.c - p.l) / rg * 100 : null, atr, du: atr ? (p.h - c.c) / atr : null, dl: atr ? (c.c - p.l) / atr : null}; };
      // v2.5 struktura LR/HR (jak pasek trendu): ostatnia formacja – ≥ 2 świece w jednym kolorze po świecy przeciwnej, zamknięcie za jej open; zwraca kierunek i ile świec temu
      const strk = bars => { let cur = 0, at = null, rc = 0, rl = 0, used = false; for (let i = 0; i < bars.length; i++) { const b = bars[i], cc = Math.sign(b.c - b.o);
          if (cc !== 0 && cc === rc) rl++; else { rc = cc; rl = cc !== 0 ? 1 : 0; used = false; }
          const q = i - rl; if (rl >= 2 && !used && q >= 0 && Math.sign(bars[q].c - bars[q].o) === -cc && (cc === 1 ? b.c > bars[q].o : b.c < bars[q].o)) { cur = cc; at = i; used = true; } }
        return {dir: cur, ago: at == null ? null : bars.length - 1 - at}; };
      const TFM = {M1: null, W1: null, D1: null, H4: 240, H1: 60, M30: 30, M15: 15, M5: 5};
      const R = TFS.map(([tf, bars]) => ({tf, bars, ...ana(bars), sk: tf === 'M5' ? DS.trend(5, S.day, DS.cut) : tf === 'M15' ? DS.trend(15, S.day, DS.cut) : strk(bars)}));   // v2.5: M5/M15 z DS (jak pasek trendu)
      const f2 = v => v == null ? '–' : v.toFixed(2).replace('.', ',');
      const mini = (bars, A) => { const B = bars.slice(-10), W = 190, H = 46, x0 = 6, x1 = W - 6, y0 = 3, y1 = H - 3; if (B.length < 1) return '';
        const lo = Math.min(...B.map(b => b.l)), hi = Math.max(...B.map(b => b.h)), pd = (hi - lo) * .04 || 1, v0 = lo - pd, v1 = hi + pd, ys = v => y1 - (v - v0) / (v1 - v0) * (y1 - y0), n = B.length, cw = Math.min(12, (x1 - x0) / n * .62), xs = i => x0 + (n > 1 ? i * (x1 - x0) / (n - 1) : (x1 - x0) / 2);
        let g = ''; if (A.p) g += `<line x1="${x0}" x2="${x1}" y1="${ys(A.p.h)}" y2="${ys(A.p.h)}" stroke="var(--mut)" stroke-dasharray="2 2" stroke-width=".8"/><line x1="${x0}" x2="${x1}" y1="${ys(A.p.l)}" y2="${ys(A.p.l)}" stroke="var(--mut)" stroke-dasharray="2 2" stroke-width=".8"/>`;
        B.forEach((b, i) => { const col = b.c >= b.o ? 'var(--buy)' : 'var(--sell)', last = i === n - 1;
          g += `<line x1="${xs(i)}" x2="${xs(i)}" y1="${ys(b.h)}" y2="${ys(b.l)}" stroke="${col}" stroke-width="1.2"/><rect x="${xs(i) - cw / 2}" y="${Math.min(ys(b.o), ys(b.c))}" width="${cw}" height="${Math.max(1, Math.abs(ys(b.o) - ys(b.c)))}" rx="1.5" fill="${col}" opacity="${last ? 1 : .75}"${last ? ' stroke="var(--ink)" stroke-width=".8"' : ''}/>`; });
        return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block;cursor:crosshair"${xhA({x0, x1, y0, y1, v0, v1, xm: 'p', xl: B.map(b => b.lab).join('|')})}>${g}</svg>`; };
      const arrow = A => A.otf == null ? '<span class="mut">–</span>' : A.otf > 0 ? `<b class="buy">↑ ${A.run}</b>` : A.otf < 0 ? `<b class="sell">↓ ${A.run}</b>` : '<span class="mut">· rotacja</span>';
      const stc = s => s === 'wybicie górą' ? 'buy' : s === 'wybicie dołem' ? 'sell' : '';
      const R7 = R.filter(a => a.tf !== 'M5'), up = R7.filter(a => a.otf > 0).length, dn = R7.filter(a => a.otf < 0).length, ok = R7.filter(a => a.otf != null).length;
      let h = `<div class="dls"><b>${INST}</b> · OTF w górę <b class="buy">${up}</b> · w dół <b class="sell">${dn}</b> · rotacja ${ok - up - dn} · z ${ok} interwałów`
        + ` · ${up >= 5 ? '<b class="buy">przewaga układu wzrostowego</b>' : dn >= 5 ? '<b class="sell">przewaga układu spadkowego</b>' : 'brak zgodności (≥ 5 / 7)'} <span class="mut">(bez M5)</span></div>`;
      { const a5 = R.find(a => a.tf === 'M5'), a15 = R.find(a => a.tf === 'M15'), d5 = a5 && a5.sk.dir, d15 = a15 && a15.sk.dir, ag = d5 && d15 && d5 === d15;
        h += `<div class="dls" title="Test 20.11 (research/lr_hr/lr_hr_trend2.py, US500 24 sesje M1, US30/DE40 11): wejścia LR/HR na M1 zgodne ze strukturą M5 i M15: US500 +0,01R, US30+DE40 +0,16R; oba przeciw −0,20…−0,24R; przewagi po kosztach jeszcze brak – obserwacja.">Struktura LR/HR <b>M5</b> ${d5 > 0 ? '<b class="buy">▲</b>' : d5 < 0 ? '<b class="sell">▼</b>' : '·'} · <b>M15</b> ${d15 > 0 ? '<b class="buy">▲</b>' : d15 < 0 ? '<b class="sell">▼</b>' : '·'} → ${ag ? `<b class="${d5 > 0 ? 'buy' : 'sell'}">zgodne ${d5 > 0 ? 'w górę' : 'w dół'}</b>` : '<b>niezgodne</b>'} <span class="st sto stmini">obserwacja</span> <span class="mut">(filtr dla wejść M1)</span></div>`; }
      h += `<table class="zgt ldt"><tr><th>interwał</th><th>ostatnie 10 świec<br><span class="mut">przerywane: H / L poprz.</span></th><th>bieżąca świeca</th><th>OTF</th><th>struktura LR/HR</th><th>pozycja w poprz.</th><th>do H poprz.</th><th>do L poprz.</th><th>świec</th></tr>`
        + R.map(a => a.n < 2 ? `<tr><td><b>${a.tf}</b></td><td colspan="8" class="mut">za mało danych (${a.n || 0})</td></tr>` :
          `<tr><td><b>${a.tf}</b></td><td>${mini(a.bars, a)}</td><td><span class="${stc(a.st)}">${a.st}</span><br><span class="mut">${a.c.lab} · ${a.c.c >= a.c.o ? '<span class="buy">wzrostowa</span>' : '<span class="sell">spadkowa</span>'} ${PXF(a.c.c - a.c.o)}</span></td>`
          + `<td>${arrow(a)}</td><td>${a.sk.dir ? `<b class="${a.sk.dir > 0 ? 'buy' : 'sell'}">${a.sk.dir > 0 ? '▲ LR' : '▼ HR'}</b><br><span class="mut">${a.sk.ago === 0 ? 'w bieżącej świecy' : a.sk.ago + ' św. temu'}${TFM[a.tf] && a.sk.ago ? ' (' + (a.sk.ago * TFM[a.tf] >= 60 ? (a.sk.ago * TFM[a.tf] / 60).toFixed(1).replace('.', ',') + ' h' : a.sk.ago * TFM[a.tf] + ' min') + ')' : ''}</span>` : '<span class="mut">–</span>'}</td><td>${a.pos == null ? '–' : (() => { const pc = Math.max(0, Math.min(100, a.pos)), cl = a.pos > 50 ? 'buy' : a.pos < 50 ? 'sell' : 'mut', L = Math.min(pc, 50), W = Math.abs(pc - 50);
            return `<span class="krb" style="width:80px" title="${a.pos > 50 ? 'powyżej' : a.pos < 50 ? 'poniżej' : 'w'} połowy zakresu poprzedniej świecy"><i style="left:${L}%;width:${Math.max(W, 1)}%;background:var(--${cl});opacity:.55"></i><i style="left:${pc}%;width:3px;background:var(--${cl})"></i></span><b class="${cl}">${Math.round(a.pos)}%</b>`; })()}</td>`
          + `<td>${a.atr ? f2(a.du) + ' ATR' : '<span class="mut">–</span>'}<br><span class="mut">${PXF(a.p.h)}</span></td><td>${a.atr ? f2(a.dl) + ' ATR' : '<span class="mut">–</span>'}<br><span class="mut">${PXF(a.p.l)}</span></td>`
          + `<td class="${a.n < 6 ? 'sell' : 'mut'}">${a.n}${a.n < 6 ? ' – mało' : ''}</td></tr>`).join('') + '</table>';
      h += `<p class="note">Doba DA 23:00–23:00 PL = D1; W1 od poniedziałku; M1 = miesiąc kalendarzowy; H4–M15 z świec M5 od 23:00 (etykieta świecy = jej początek); M5 = świece M5 (ostatnia może być w trakcie). Struktura LR/HR: ostatnia formacja (≥ 2 świece w jednym kolorze po świecy przeciwnej, zamknięcie za jej open) i ile świec temu – ta sama co w pasku trendu. Historia: ${D1.length} dób (${old.length} z archiwum DN, reszta z DA Flow), więc M1 i W1 mają mało świec. `
        + `OTF ↑ / ↓: ostatnia zamknięta świeca ma wyższy (niższy) szczyt i dołek niż poprzednia; liczba = ile kolejnych świec trzyma układ. Pozycja: zielona = zamknięcie powyżej połowy zakresu poprzedniej świecy, czerwona = poniżej (pasek od połowy). ATR = średni true range 5 zamkniętych świec interwału. Status: <b>opis</b> – test „drabina jako filtr W1 / W2” w research/va_poc/drabina_test.md. Analiza rynku, nie rekomendacja.</p>`;
      $('ldWinPx').innerHTML = `${INST} · ${fd(S.day)}${Number.isFinite(RL) ? ' · do ' + LT : ''}`;
      $('ldWinB').innerHTML = h; } } }

  // v2.3 okno „Skaner instrumentów” (wzór: raport godzinowy silnika): wszystkie rynki na jednej liście, sortowanie kliknięciem nagłówka, klik w wiersz = przejście na rynek.
  // Dla każdego rynku sesja = wybrana albo ostatnia wcześniejsza w jego danych; w odtwarzaniu dane ucięte do godziny świecy w widoku. Opis, nie sygnał.
  // v2.24 (podgląd) okno „Alerty cenowe” – tabela stref break & retest dla wszystkich rynków DA Flow (M15 z M5 na stronie), sortowanie wg odległości ceny od strefy.
  // Short = wybity swing low (retest od dołu), long = wybity swing high (retest od góry). Status: czeka / blisko (≤ próg ATR) / w strefie (retest do 6 świec M15) / zużyta / unieważniona.
  // Cena = ostatnia świeca M5 w danych: na żywo tylko US500 (odświeżanie live co 60 s), pozostałe rynki z paczki dziennej (BTC/ETH – weekendowe aktualizacje). Tylko wersja wewnętrzna (nie Nauka). Opis, nie sygnał.
  { const box = $('alWin'); if (box) { if (window.DAF_LOCK === 'nauka') S.alw = false; box.hidden = !S.alw; box.classList.toggle('almin', !!S.alMin); { const mb = $('alWinMin'); if (mb) { mb.textContent = S.alMin ? '▢' : '▁'; mb.title = S.alMin ? 'Rozwiń okno' : 'Zwiń okno do paska'; } }
    if (S.alw) {
      const NM = alNames(), wait = NM.filter(n => !alJ(n)); wait.forEach(needInst);
      if (S.alN == null) S.alN = 10; if (S.alNear == null) S.alNear = 0.5; if (S.alUsed == null) S.alUsed = true;
      const all = alAll(), rank = z => z.st === 'zone' ? 0 : z.st === 'near' ? 1 : z.st === 'wait' ? 2 : 3;
      let zs = all.filter(z => S.alUsed || alLive(z));
      zs.sort((a, b) => rank(a) - rank(b) || (rank(a) < 3 ? (a.st === 'zone' ? b.tb - a.tb : a.distA - b.distA) : b.tb - a.tb));
      const f = (v, dc) => (+v).toFixed(dc).replace('.', ','), fa = v => (v >= 0 ? '' : '−') + f(Math.abs(v), 2);
      const nLive = all.filter(alLive).length, nNear = all.filter(z => z.st === 'near' || z.st === 'zone').length;
      const sel = (id, opts, cur) => `<select id="${id}">${opts.map(([v, t]) => `<option value="${v}"${+v === +cur ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
      const ctl = `<div class="vmc"><span class="vmg">fractal N ${sel('alN', [[5, '5 (więcej stref)'], [10, '10 (większe swingi)']], S.alN)}</span><span class="vmg">„blisko” ≤ ${sel('alNear', [[0.25, '0,25 ATR'], [0.5, '0,5 ATR'], [0.75, '0,75 ATR'], [1, '1 ATR']], S.alNear)}</span>`
        + `<label class="chk"><input type="checkbox" id="alUsed"${S.alUsed ? ' checked' : ''}> pokaż zużyte / unieważnione (≤ 24 h)</label><label class="chk" title="Poziom strefy (od −0,1 ATR do +0,5 ATR), cel i etykieta na wykresie bieżącego rynku – dla najnowszej sesji"><input type="checkbox" id="alZ"${S.alz ? ' checked' : ''}> strefy na wykresie</label>`
        + `<label class="chk" title="Powiadomienie przeglądarki, gdy strefa przechodzi w „blisko” albo „w strefie”. Działa tylko przy otwartej karcie DA Flow."><input type="checkbox" id="alNt"${S.aln ? ' checked' : ''}> 🔔 powiadomienie</label><label class="chk"><input type="checkbox" id="alSd"${S.als ? ' checked' : ''}> 🔊 dźwięk</label></div>`;
      const th = (t, tip) => `<th title="${tip || ''}">${t}</th>`;
      const rows = zs.map(z => {
        const sh = z.dir === 'short', dc = z.dec, cls = z.st === 'zone' ? 'alr-in' : z.st === 'near' ? 'alr-near' : alLive(z) ? '' : 'alr-dead';
        const dist = z.st === 'zone' ? '<b>w strefie</b>' : alLive(z) ? `${f(z.dist, dc)} pkt · <b>${f(z.distA, 2)} ATR</b>` : '<span class="mut">–</span>';
        const stc = z.st === 'zone' ? 'sell' : z.st === 'near' ? 'hot' : '';
        return `<tr data-aln="${z.inst}" class="${cls}${z.inst === INST ? ' on' : ''}" style="cursor:pointer" title="${z.note ? z.note.replace(/"/g, '') : ''}"><td><b>${z.inst}</b></td>`
          + `<td class="${sh ? 'sell' : 'buy'}" style="text-align:left"><b>${sh ? 'SHORT ↓' : 'LONG ↑'}</b> <small>${sh ? 'swing low' : 'swing high'}</small></td>`
          + `<td><b>${f(z.lv, dc)}</b>${z.merged ? ` <small title="${z.merged} fraktali o prawie tym samym poziomie">×${z.merged}</small>` : ''}</td><td>${z.tbS}</td><td>${dist}</td>`
          + `<td style="text-align:left"><span class="als als-${z.st}">${alStatTxt[z.st]}</span>${z.st === 'zone' && z.note ? ` <small>${z.note.indexOf('✓') >= 0 ? '✓ odrzucenie' : 'czeka na odrzucenie'}</small>` : ''}${!alLive(z) ? ` <small>${z.note.replace(/, było odrzucenie/, ' + odrz.').replace(/, bez odrzucenia/, '').replace(/^wygasła.*/, 'bez retestu 24 h').replace(/^zamknięcie (nad|pod) poziomem /, 'close ')}</small>` : ''}</td>`
          + `<td>${f(z.tgt, dc)} <small>${(z.tgt >= z.lv ? '+' : '−') + f(Math.abs(z.tgt - z.lv), dc)}</small></td><td>${f(z.sl, dc)} <small>${(z.sl >= z.lv ? '+' : '−') + f(Math.abs(z.sl - z.lv), dc)}</small></td><td>${f(z.rr, 1)}</td>`
          + `<td class="mut">${f(z.pxLast, dc)} <small>${z.tLastS.slice(0, 5)} ${z.tLastS.slice(6)}</small></td></tr>`; }).join('');
      let h = ctl + `<div class="dls">aktywne strefy: <b>${nLive}</b> · blisko / w strefie: <b${nNear ? ' class="sell"' : ''}>${nNear}</b>${wait.length ? ` · wczytywanie rynków: ${wait.length}…` : ''}${window.AL_ASOF != null ? ' · <b class="sell">TRYB TESTOWY: stan odtworzony na ' + alFmtT(window.AL_ASOF) + '</b>' : ''} · klik w wiersz = przejście na rynek</div>`
        + `<div id="alTb" style="max-height:calc(100vh - 330px);overflow:auto"><table class="zgt alt"><tr>${th('rynek')}${th('kierunek', 'short przy wybitym swing low, long przy wybitym swing high')}${th('poziom strefy', 'poziom wybitego swingu; strefa wejścia od −0,1 ATR do +0,5 ATR (poziom unieważnienia)')}${th('wybicie', 'początek świecy M15 z pierwszym zamknięciem za poziomem o ≥ 0,5 ATR (czas PL)')}${th('dystans ceny', 'ostatnia cena M5 do poziomu: pkt i w ATR(14) M15 z ostatniej świecy')}${th('status')}${th('cel (krawędź ruchu)', 'ekstremum ruchu między wybiciem a retestem (do teraz, jeśli retestu jeszcze nie było)')}${th('SL (propozycja)', 'poziom ± 0,5 ATR z chwili wybicia, jak w backteście')}${th('R:R', 'odległość do celu / ryzyko do SL')}${th('cena · z', 'ostatnia świeca M5 w danych strony; na żywo tylko US500')}</tr>`
        + (rows || `<tr><td colspan="9" class="mut" style="text-align:center;padding:14px">Brak stref spełniających definicję w ostatnich 24 h${wait.length ? ' (jeszcze wczytuję rynki)' : ''}.</td></tr>`) + '</table></div>';
      h += `<p class="note"><b>Uwaga: historycznie ten setup nie ma przewagi po kosztach</b> (backtest 6.12.2026, 768 wariantów US500/US100 od 2011: najlepszy OOS −0,03R; przed kosztami ≈ 0). To narzędzie wizualne – pokazuje, gdzie cena wraca do wybitego swingu, nie jest sygnałem. `
        + `Definicja: świece M15 (3 × M5), fractal N=${S.alN} po obu stronach, wybicie = zamknięcie za poziomem o ≥ 0,5 ATR(14) w ≤ 48 h od potwierdzenia swingu, oddalenie ≥ 1 ATR bez zamknięcia za poziomem + 0,5 ATR, retest = dotknięcie poziomu −0,1 ATR w ≤ 24 h od wybicia; „w strefie” = do 6 świec M15 po dotknięciu. `
        + `Cena i status liczone na ostatniej świecy danych strony – na żywo tylko US500; inne rynki odświeżają się z paczką dzienną (BTC/ETH w weekend dwa razy dziennie). Wiersze „blisko” (pomarańczowe) i „w strefie” (czerwone) są podświetlone.</p>`;
      $('alWinPx').innerHTML = `${nLive} aktywnych${nNear ? ` · <span style="color:var(--sell)">${nNear} blisko / w strefie</span>` : ''}`;
      const keep = $('alTb') ? $('alTb').scrollTop : 0; $('alWinB').innerHTML = h; if ($('alTb')) $('alTb').scrollTop = keep;
      $('alN').onchange = e => { S.alN = +e.target.value; save(); render(true); }; $('alNear').onchange = e => { S.alNear = +e.target.value; save(); render(true); };
      $('alUsed').onchange = e => { S.alUsed = e.target.checked; save(); render(true); }; $('alZ').onchange = e => { S.alz = e.target.checked; save(); render(true); };
      $('alNt').onchange = e => { S.aln = e.target.checked; if (S.aln && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission(); save(); render(true); };
      $('alSd').onchange = e => { S.als = e.target.checked; if (S.als) alBeep(); save(); render(true); };
      box.querySelectorAll('tr[data-aln]').forEach(tr => tr.onclick = () => { const n = tr.dataset.aln; if (n === INST) return; $('inst').value = n; $('inst').dispatchEvent(new Event('change')); });
    } } }
  if (S.aln || S.als) { try { alNotifyCheck(alAll()); } catch (e) {} }
  { const box = $('scWin'); if (box) { box.hidden = !S.scw;
    if (S.scw) {
      const NM = Object.keys(INSTS).filter(n => n !== 'VIX'), Jn = n => n === INST ? DATA : CACHE[n], wait = NM.filter(n => !Jn(n)); wait.forEach(needInst);
      const lc = cols[cols.length - 1], tCut = Number.isFinite(RL) ? mmS(D.boxes[lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx)][0]) : Infinity;
      const va70 = (P, rthOnly) => { const m = new Map(); for (const [i, p, bd, ak] of P.cells || []) { const b = P.boxes[i]; if (!b || (rthOnly && !b[9])) continue; m.set(p, (m.get(p) || 0) + bd + ak); }
        const ks = [...m.keys()].sort((a, b) => a - b), vs = ks.map(k => m.get(k)), tot = vs.reduce((a, b) => a + b, 0); if (!ks.length) return null;
        let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, ac = vs[pi]; while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; }
        return {vah: ks[a1], poc: ks[pi], val: ks[a0]}; };
      const rows = NM.map(n => { const J = Jn(n); if (!J) return {n, load: 1}; const ds = Object.keys(J).filter(k => k <= S.day).sort(); if (ds.length < 7) return {n, none: 1};
        const d = ds[ds.length - 1], P = J[d], pd = J[ds[ds.length - 2]], cut = d === S.day ? tCut : Infinity, B = (P.boxes || []).map((b, i) => [b, i]).filter(([b]) => b && mmS(b[0]) <= cut);
        if (!B.length) return {n, none: 1};
        const R_ = B.filter(([b]) => b[9]), use = R_.length ? R_ : B, last = B[B.length - 1][0], px = last[4];
        const rth = k => { const b = (J[k].boxes || []).filter(x => x && x[9]); return b.length ? {H: Math.max(...b.map(x => x[2])), L: Math.min(...b.map(x => x[3])), C: b[b.length - 1][4]} : null; };
        const rr = ds.slice(-7, -1).map(rth).filter(Boolean); let atr = null; if (rr.length >= 6) { const tr = []; for (let q = 1; q < rr.length; q++) tr.push(Math.max(rr[q].H - rr[q].L, Math.abs(rr[q].H - rr[q - 1].C), Math.abs(rr[q].L - rr[q - 1].C))); atr = tr.reduce((a, b) => a + b, 0) / tr.length; }
        const PD = rth(ds[ds.length - 2]), H = Math.max(...use.map(([b]) => b[2])), L = Math.min(...use.map(([b]) => b[3]));
        const va = va70(pd, true), pos = !va ? '–' : px > va.vah ? 'nad VA' : px < va.val ? 'pod VA' : 'w VA';
        const bset = new Set(B.map(([, i]) => i)); let dl = 0, vl = 0; for (const [i, , bd, ak] of P.cells || []) if (bset.has(i)) { dl += ak - bd; vl += ak + bd; }
        let brk = null; if (PD && R_.length) for (let q = 1; q < R_.length && !brk; q++) { const [b, i] = R_[q], pc = R_[q - 1][0][4];
          for (const [lv, nm, dir] of [[PD.H, 'PDH', 1], [PD.L, 'PDL', -1]]) if (dir > 0 ? (pc <= lv && b[4] > lv) : (pc >= lv && b[4] < lv)) { let dz = 0; for (const [ii, , bd, ak] of P.cells || []) if (ii === i || (R_[q + 1] && ii === R_[q + 1][1])) dz += (ak - bd) * dir; brk = {nm, t: b[0].slice(0, 5), dir, dz}; break; } }
        return {n, d, px, chg: PD ? (px - PD.C) / PD.C * 100 : null, chgA: PD && atr ? (px - PD.C) / atr : null, atrU: atr ? (H - L) / atr * 100 : null, rth: !!R_.length, pos, dl, dp: vl ? dl / vl * 100 : null, brk, dec: (INSTS[n] || [1, 1])[1]}; });
      const SK = {n: r => r.n, chg: r => r.chg, chgA: r => r.chgA, atrU: r => r.atrU, pos: r => r.pos, dp: r => r.dp, brk: r => r.brk ? r.brk.dir * (r.brk.dz > 0 ? 2 : 1) : 0}, key = SK[S.scK] ? S.scK : 'atrU', dirS = S.scD === 1 ? 1 : -1;
      const ok = rows.filter(r => !r.load && !r.none).sort((a, b) => { const x = SK[key](a), y = SK[key](b); if (x == null) return 1; if (y == null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * dirS; });
      const f1 = (v, dg = 1) => v == null ? '–' : (v > 0 ? '+' : '') + v.toFixed(dg).replace('.', ','), cl = v => v == null ? '' : v > 0 ? 'buy' : v < 0 ? 'sell' : '';
      const th = (k, t, tip) => `<th data-sck="${k}" title="${tip || ''}" style="cursor:pointer">${t}${key === k ? (dirS > 0 ? ' ▲' : ' ▼') : ''}</th>`;
      let h = `<div class="dls">${ok.length} rynków${wait.length ? ` · wczytywanie: ${wait.length}…` : ''} · klik w nagłówek = sortowanie, w wiersz = przejście na rynek</div><table class="zgt sct"><tr>${th('n', 'rynek')}<th>cena</th>${th('chg', 'zmiana % od PDC', 'zamknięcie sesji kasowej D-1')}${th('chgA', 'w ATR')}${th('atrU', 'zużyty ATR5', 'zakres sesji kasowej (przed nią: doby) / ATR5 sesji kasowych')}${th('pos', 'wobec VA D-1')}${th('dp', 'delta % wolumenu', 'delta doby do teraz / wolumen')}${th('brk', 'pierwsze wybicie PDH/PDL', 'zamknięcie M5 za poziomem w sesji kasowej; Δ = delta świecy wybicia i następnej w stronę wybicia (zgodna: obserwacja)')}</tr>`
        + ok.map(r => `<tr data-scn="${r.n}" class="${r.n === INST ? 'on' : ''}" style="cursor:pointer"><td><b>${r.n}</b>${r.d !== S.day ? ` <span class="mut">${r.d.slice(8)}.${r.d.slice(5, 7)}</span>` : ''}</td><td>${(+r.px).toFixed(r.dec)}</td><td class="${cl(r.chg)}">${f1(r.chg, 2)}%</td><td class="${cl(r.chgA)}">${f1(r.chgA, 2)}</td>`
          + `<td>${r.atrU == null ? '–' : `<span class="krb" style="width:70px"><i style="left:0;width:${Math.min(100, r.atrU)}%;background:var(--${r.atrU >= 100 ? 'sell' : r.atrU >= 75 ? 'hot' : 'va'})"></i></span> ${Math.round(r.atrU)}%${r.rth ? '' : ' <span class="mut">(doba)</span>'}`}</td>`
          + `<td class="${r.pos === 'nad VA' ? 'buy' : r.pos === 'pod VA' ? 'sell' : ''}">${r.pos}</td><td class="${cl(r.dp)}">${f1(r.dp, 1)}%</td>`
          + `<td>${r.brk ? `<span class="${r.brk.dir > 0 ? 'buy' : 'sell'}">${r.brk.dir > 0 ? '↑' : '↓'} ${r.brk.nm} ${r.brk.t}</span> · Δ ${r.brk.dz > 0 ? '<b class="buy">zgodna</b>' : '<span class="sell">przeciwna</span>'}` : '<span class="mut">–</span>'}</td></tr>`).join('') + '</table>';
      h += `<p class="note">Zmiana i ATR liczone z sesji kasowych instrumentu (ATR5 = średni true range 5 poprzednich sesji kasowych). Pasek ATR: niebieski < 75%, pomarańczowy 75–100%, czerwony ≥ 100%. VA D-1 = 70% wolumenu sesji kasowej poprzedniego dnia. Delta z flex (rekonstrukcja). Status: <b>opis</b>; Δ przebicia zgodna – obserwacja (test poza próbą 19.11). Analiza rynku, nie rekomendacja.</p>`;
      $('scWinPx').innerHTML = `${S.day.slice(8)}.${S.day.slice(5, 7)}${Number.isFinite(RL) ? ' · do ' + LT : ''}`; $('scWinB').innerHTML = h;
      box.querySelectorAll('th[data-sck]').forEach(t => t.onclick = () => { const k = t.dataset.sck; if (S.scK === k) S.scD = S.scD === 1 ? -1 : 1; else { S.scK = k; S.scD = k === 'n' || k === 'pos' ? 1 : -1; } save(); render(true); });
      box.querySelectorAll('tr[data-scn]').forEach(tr => tr.onclick = () => { const n = tr.dataset.scn; if (n === INST) return; $('inst').value = n; $('inst').dispatchEvent(new Event('change')); }); } } }

  // v2.5 okno „Migracja EM / ATR”: dla każdej sesji – świeca doby (O = pierwsza świeca od 23:00, H/L doby, C = zamknięcie sesji kasowej; bieżąca do świecy widoku),
  // pas ATR5 od PDC (średni true range 5 sesji kasowych) i pas EM 1 DTE z Option Edge (straddle ATM ze zrzutu 22:00 D-1; środek = zamknięcie kasowe US500 D-1);
  // pod spodem EM / ATR; statystyka: zamknięcie w pasie, dotknięcie krawędzi, ½ pasa, zakres doby / szerokość pasa (US500)
  { const box = $('emgWin'); if (box) { box.hidden = !S.emg;
    if (S.emg) { if (INST !== 'US500') { $('emgWinB').innerHTML = '<p class="note" style="padding:8px 10px">EM z opcji SPX jest tylko dla US500 – przełącz instrument.</p>'; $('emgWinPx').textContent = ''; }
      else { 
        const rth = k => DS.rth(k);   // v2.5: PDC, ATR5, EM i OHLC z DS – te same liczby co w planie sesji i oknie opcji
        const iS = ds_.indexOf(S.day), liB = DS.cut, R = [];
        for (let j = Math.max(6, iS - 29); j <= iS; j++) { const k = ds_[j], P = DATA[k]; if (!P) continue; const pc = rth(ds_[j - 1]); if (!pc) continue;
          const A5 = DS.atr5(k), atr = A5 ? A5.atr : null; const bx = P.boxes.slice(0, k === S.day ? liB + 1 : 1e9).filter(Boolean); if (!bx.length || !atr) continue;
          const rb = bx.filter(x => x[9]), cur = k === S.day && (P.niepelna || liB < P.boxes.length - 1), E = DS.em(k);
          R.push({k, o: bx[0][1], h: Math.max(...bx.map(x => x[2])), l: Math.min(...bx.map(x => x[3])), c: (rb.length ? rb : bx)[(rb.length ? rb : bx).length - 1][4], pc: pc.C, atr, em: E ? E.em : null, ec: E ? E.ctr : null, esrc: E ? E.src : '', cur}); }
        if (!R.length) { $('emgWinB').innerHTML = '<p class="note" style="padding:8px 10px">Za mało sesji.</p>'; }
        else { const W = 1060, Hc = 330, Hr = 70, pl = 54, pr = 10, n = R.length, cw = (W - pl - pr) / n, lo = Math.min(...R.map(r => Math.min(r.l, r.pc - r.atr, r.em ? r.ec - r.em : 1e9))), hi = Math.max(...R.map(r => Math.max(r.h, r.pc + r.atr, r.em ? r.ec + r.em : -1e9)));
          const pd = (hi - lo) * .04, yv = v => 10 + (hi + pd - v) / (hi - lo + 2 * pd) * (Hc - 20), x = i => pl + i * cw;
          let g = ''; const step = (hi - lo) > 600 ? 100 : 50; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line x1="${pl}" x2="${W - pr}" y1="${yv(v)}" y2="${yv(v)}" stroke="var(--line)" stroke-width=".6"/><text x="${pl - 5}" y="${yv(v) + 3.5}" text-anchor="end" font-size="10" fill="var(--mut)">${v}</text>`;
          R.forEach((r, i) => { const x0 = x(i), xm = x0 + cw / 2, up = r.c >= r.o, cc = up ? 'var(--buy)' : 'var(--sell)';
            g += `<rect x="${x0 + 1}" y="${yv(r.pc + r.atr)}" width="${cw - 2}" height="${yv(r.pc - r.atr) - yv(r.pc + r.atr)}" fill="var(--atr, #1e9e4a)" fill-opacity=".10" stroke="var(--atr, #1e9e4a)" stroke-opacity=".45" stroke-width=".8"><title>${r.k.slice(8)}.${r.k.slice(5, 7)} ATR5 ${PXF(r.atr)}: ${PXF(r.pc - r.atr)}–${PXF(r.pc + r.atr)} (od PDC ${PXF(r.pc)})</title></rect>`;
            if (r.em) g += `<rect x="${x0 + cw * .18}" y="${yv(r.ec + r.em)}" width="${cw * .64}" height="${yv(r.ec - r.em) - yv(r.ec + r.em)}" fill="#0e7490" fill-opacity=".16" stroke="#0e7490" stroke-width="1.1"><title>${r.k.slice(8)}.${r.k.slice(5, 7)} EM 1 DTE ±${PXF(r.em)}: ${PXF(r.ec - r.em)}–${PXF(r.ec + r.em)} · środek ${PXF(r.ec)} · ${r.esrc}</title></rect>`;
            g += `<line x1="${x0 + 2}" x2="${x0 + cw - 2}" y1="${yv(r.pc)}" y2="${yv(r.pc)}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="2 2" opacity=".6"/>`;
            g += `<g><title>${r.k.slice(8)}.${r.k.slice(5, 7)}${r.cur ? ' (w trakcie)' : ''}: O ${PXF(r.o)} H ${PXF(r.h)} L ${PXF(r.l)} C ${PXF(r.c)} · zakres ${PXF(r.h - r.l)} = ${(100 * (r.h - r.l) / r.atr).toFixed(0)}% ATR${r.em ? ' = ' + ((r.h - r.l) / r.em).toFixed(2).replace('.', ',') + '× EM' : ''}</title><line x1="${xm}" x2="${xm}" y1="${yv(r.h)}" y2="${yv(r.l)}" stroke="${cc}" stroke-width="1.6"/><rect x="${xm - cw * .14}" y="${yv(Math.max(r.o, r.c))}" width="${cw * .28}" height="${Math.max(1.5, yv(Math.min(r.o, r.c)) - yv(Math.max(r.o, r.c)))}" fill="${cc}" ${r.cur ? 'fill-opacity=".45" stroke-dasharray="2 1" stroke="' + cc + '"' : ''}/></g>`;
            if (i % Math.ceil(n / 15) === 0 || i === n - 1) g += `<text x="${xm}" y="${Hc + 12}" text-anchor="middle" font-size="9.5" fill="var(--mut)">${r.k.slice(8)}.${r.k.slice(5, 7)}</text>`;
            // v2.5 rozszerzanie / zwężanie pasów d/d: ▲ szerszy, ▼ węższy (EM niebieski, ATR zielony)
            const pv_ = R[i - 1], ar = (a, b) => a == null || b == null ? '' : a > b * 1.03 ? '▲' : a < b * .97 ? '▼' : '•', arc = (a, b) => a == null || b == null ? 'var(--mut)' : a > b * 1.03 ? 'var(--buy)' : a < b * .97 ? 'var(--sell)' : 'var(--mut)';
            if (pv_) g += `<g><title>${r.k.slice(8)}.${r.k.slice(5, 7)}: EM ${r.em != null && pv_.em != null ? (r.em - pv_.em >= 0 ? '+' : '') + PXF(r.em - pv_.em) + ' pkt d/d' : '–'} · ATR5 ${(r.atr - pv_.atr >= 0 ? '+' : '') + PXF(r.atr - pv_.atr)} pkt d/d (▲ szerszy o &gt; 3%, ▼ węższy, • bez zmian)</title><text x="${xm - Math.min(9, cw * .22)}" y="${Hc + 29}" text-anchor="middle" font-size="14" font-weight="700" fill="${arc(r.em, pv_.em)}">${ar(r.em, pv_.em)}</text><text x="${xm + Math.min(9, cw * .22)}" y="${Hc + 29}" text-anchor="middle" font-size="14" font-weight="700" fill="${arc(r.atr, pv_.atr)}">${ar(r.atr, pv_.atr)}</text></g>`; });
          // EM / ATR
          const y2 = Hc + 38; g += `<text x="${pl - 5}" y="${y2 + 10}" text-anchor="end" font-size="9.5" fill="var(--mut)">EM/ATR</text><line x1="${pl}" x2="${W - pr}" y1="${y2 + Hr}" y2="${y2 + Hr}" stroke="var(--line)"/>`;
          const rmax = Math.max(1.2, ...R.filter(r => r.em).map(r => r.em / r.atr)); g += `<line x1="${pl}" x2="${W - pr}" y1="${y2 + Hr - Hr / rmax}" y2="${y2 + Hr - Hr / rmax}" stroke="var(--mut)" stroke-dasharray="3 3"/><text x="${W - pr}" y="${y2 + Hr - Hr / rmax - 3}" text-anchor="end" font-size="9" fill="var(--mut)">1,0</text>`;
          R.forEach((r, i) => { if (!r.em) return; const q = r.em / r.atr, hh = q / rmax * Hr; g += `<rect x="${x(i) + cw * .25}" y="${y2 + Hr - hh}" width="${cw * .5}" height="${hh}" fill="#0e7490" fill-opacity=".7"><title>${r.k.slice(8)}.${r.k.slice(5, 7)}: EM ${PXF(r.em)} / ATR5 ${PXF(r.atr)} = ${q.toFixed(2).replace('.', ',')}</title></rect>`; });
          // statystyka (sesje zamknięte)
          const Z = R.filter(r => !r.cur), st = (w, nm, cf) => { const A = Z.filter(r => w(r)); if (!A.length) return `<tr><td>${nm}</td><td colspan="6" class="mut">brak</td></tr>`;
              const pc = f => Math.round(A.filter(f).length / A.length * 100) + '%', med = v => { const s_ = [...v].sort((a, b) => a - b); return s_[Math.floor(s_.length / 2)]; };
              return `<tr><td style="text-align:left"><b>${nm}</b></td><td>${A.length}</td><td>${pc(r => Math.abs(r.c - cf(r)) <= w(r))}</td><td>${pc(r => r.h >= cf(r) + w(r) || r.l <= cf(r) - w(r))} <span class="mut">(↑ ${pc(r => r.h >= cf(r) + w(r))} · ↓ ${pc(r => r.l <= cf(r) - w(r))})</span></td><td>${pc(r => r.h >= cf(r) + w(r) / 2 || r.l <= cf(r) - w(r) / 2)}</td><td>${med(A.map(r => (r.h - r.l) / w(r))).toFixed(2).replace('.', ',')}</td></tr>`; };
          const last = R[R.length - 1];
          $('emgWinB').innerHTML = `<svg viewBox="0 0 ${W} ${Hc + 38 + Hr + 6}" style="width:100%;height:auto;display:block">${g}</svg>`
            + `<div class="note" style="display:flex;flex-wrap:wrap;gap:4px 16px;padding:2px 10px"><span><i style="display:inline-block;width:12px;height:9px;border-radius:2px;margin-right:4px;background:#1e9e4a;opacity:.35"></i>ATR5 od PDC</span><span><i style="display:inline-block;width:12px;height:9px;border-radius:2px;margin-right:4px;background:#0e7490;opacity:.55"></i>EM 1 DTE (Option Edge, zrzut 22:00 D-1)</span><span>– – PDC = środek obu pasów</span><span>świeca: O doby, H/L doby, C sesji kasowej; bieżąca blada</span><span>pod datą: lewa strzałka EM, prawa ATR5 – <b style="color:var(--buy)">▲</b> pas szerszy, <b style="color:var(--sell)">▼</b> węższy niż dzień wcześniej (o &gt; 3%), • bez zmian</span></div>`
            + `<table class="zgt" style="margin:6px 10px;width:calc(100% - 20px)"><tr><th style="text-align:left">pas</th><th>sesji</th><th>zamknięcie w pasie</th><th>dotknięta krawędź</th><th>½ pasa</th><th>zakres doby / szer. ± (mediana)</th></tr>${st(r => r.atr, 'ATR5 od PDC', r => r.pc)}${st(r => r.em, 'EM 1 DTE', r => r.ec)}</table>`
            + `<p class="note" style="padding:0 10px 8px">EM to oczekiwany ruch zamknięcie→zamknięcie (straddle ≈ 0,8 odchylenia), nie zakres doby – krawędzie EM cena w ciągu dnia osiąga często. EM/ATR &lt; 1: opcje wyceniają spokojniej niż ostatnie 5 sesji. Sesje zamknięte; bieżąca bez statystyki. Pomiar, nie sygnał.</p>`;
          const tr_ = (key, m) => { const v = R.slice(-(m + 1)).map(r => r[key]).filter(x => x != null); if (v.length < 2) return null; const d1 = v[v.length - 1] - v[v.length - 2], dm = v[v.length - 1] - v[0], rel = dm / v[0];
              return {d1, dm, lab: rel > .05 ? 'rozszerza się' : rel < -.05 ? 'zwęża się' : 'bez wyraźnej zmiany', col: rel > .05 ? 'var(--buy)' : rel < -.05 ? 'var(--sell)' : 'var(--mut)'}; };
          const tE = tr_('em', 3), tA = tr_('atr', 3), fmtT = (nm, t) => t ? `<b>${nm}</b> <b style="color:${t.col}">${t.lab}</b> <span class="mut">(d/d ${t.d1 >= 0 ? '+' : ''}${PXF(t.d1)} pkt · 3 sesje ${t.dm >= 0 ? '+' : ''}${PXF(t.dm)} pkt)</span>` : `<b>${nm}</b> –`;
          $('emgWinB').insertAdjacentHTML('afterbegin', `<div class="note" style="font-size:12.5px;padding:6px 10px;border-bottom:1px solid var(--line)" title="Zmiana szerokości pasa w ostatnich 3 sesjach: > +5% rozszerza się, < −5% zwęża się. Test 20.11 (19 sesji): wzrost EM% d/d szedł w parze z szerszymi kolejnymi 3 sesjami (rho +0,48) – obserwacja; o kierunku nic nie mówi.">${fmtT('EM 1 DTE', tE)} · ${fmtT('ATR5', tA)}${tE && tA && tE.lab !== tA.lab ? ' · <span class="mut">pasy idą w różne strony</span>' : ''}</div>`);
          $('emgWinPx').textContent = `${n} sesji · ${last.k.slice(8)}.${last.k.slice(5, 7)}: ATR5 ±${PXF(last.atr)}${last.em ? ` · EM ±${PXF(last.em)} · EM/ATR ${(last.em / last.atr).toFixed(2).replace('.', ',')}` : ''}${tE ? ' · EM ' + tE.lab : ''}`; } } } } }

  // v2.6 okna migracji GEX i gamma×delta: OE 1 DTE, odczyt D-1 21:00Z (24 strike wokół ceny), dzienne świece US500 z DS; strzałki d/d; korelacje rangowe na sesjach zamkniętych
  for (const W_ of [{id: 'gxm', on: S.gxm, nm: 'GEX', a: 'gc', b: 'gp', ka: 'cw', kb: 'pw', la: 'GEX call', lb: 'GEX put', u: ' mld', wa: 'ściana call', wb: 'ściana put'},
                    {id: 'gdm', on: S.gdm, nm: 'gamma×delta', a: 'dc', b: 'dp', ka: 'dcw', kb: 'dpw', la: 'Γ·Δ call', lb: 'Γ·Δ put', u: '', wa: 'szczyt Γ·Δ call', wb: 'szczyt Γ·Δ put'}]) {
    const box = $(W_.id + 'Win'); if (!box) continue; box.hidden = !W_.on; if (!W_.on) continue;
    const B = $(W_.id + 'WinB'), PX = $(W_.id + 'WinPx');
    if (INST !== 'US500') { B.innerHTML = '<p class="note" style="padding:8px 10px">Dane opcji SPX są tylko dla US500 – przełącz instrument.</p>'; PX.textContent = ''; continue; }
    const iS = ds_.indexOf(S.day), liB = DS.cut, R = [];
    for (let j = Math.max(1, iS - 29); j <= iS; j++) { const k = ds_[j], P = DATA[k], G = DS.gexh(k); if (!P || !G) continue; const pc = DS.rth(ds_[j - 1]);
      const bx = P.boxes.slice(0, k === S.day ? liB + 1 : 1e9).filter(Boolean); if (!bx.length) continue; const rb = bx.filter(x => x[9]), A5 = DS.atr5(k);
      R.push({k, G, o: bx[0][1], h: Math.max(...bx.map(x => x[2])), l: Math.min(...bx.map(x => x[3])), c: (rb.length ? rb : bx)[(rb.length ? rb : bx).length - 1][4], pc: pc ? pc.C : null, atr: A5 ? A5.atr : null,
        net: G[W_.a] + G[W_.b], cur: k === S.day && (P.niepelna || liB < P.boxes.length - 1)}); }
    if (R.length < 2) { B.innerHTML = '<p class="note" style="padding:8px 10px">Brak danych ' + W_.nm + ' dla tych sesji (OE 1 DTE od 14.10).</p>'; PX.textContent = ''; continue; }
    const W = 1060, Hc = 300, Hr = 110, pl = 54, pr = 10, n = R.length, cw = (W - pl - pr) / n, dd = k => k.slice(8) + '.' + k.slice(5, 7), f2 = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
    const lo = Math.min(...R.map(r => Math.min(r.l, r.G.kmin))), hi = Math.max(...R.map(r => Math.max(r.h, r.G.kmax))), pd = (hi - lo) * .04, yv = v => 10 + (hi + pd - v) / (hi - lo + 2 * pd) * (Hc - 20), x = i => pl + i * cw;
    let g = ''; const step = (hi - lo) > 600 ? 100 : 50; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line x1="${pl}" x2="${W - pr}" y1="${yv(v)}" y2="${yv(v)}" stroke="var(--line)" stroke-width=".6"/><text x="${pl - 5}" y="${yv(v) + 3.5}" text-anchor="end" font-size="10" fill="var(--mut)">${v}</text>`;
    R.forEach((r, i) => { const x0 = x(i), xm = x0 + cw / 2, up = r.c >= r.o, cc = up ? 'var(--buy)' : 'var(--sell)', G = r.G;
      g += `<rect x="${x0 + 1}" y="${yv(G.kmax)}" width="${cw - 2}" height="${yv(G.kmin) - yv(G.kmax)}" fill="var(--mut)" fill-opacity=".07"><title>${dd(r.k)}: siatka OE ${G.kmin}–${G.kmax} (${G.n} strike)</title></rect>`;
      const wl = (k_, col, t) => `<line x1="${x0 + 2}" x2="${x0 + cw - 2}" y1="${yv(k_)}" y2="${yv(k_)}" stroke="${col}" stroke-width="2.6"><title>${dd(r.k)} ${t} ${k_}</title></line>`;
      if (G[W_.ka] != null) g += wl(G[W_.ka], 'var(--buy)', W_.wa); if (G[W_.kb] != null) g += wl(G[W_.kb], 'var(--sell)', W_.wb);
      if (W_.id === 'gxm' && G.flip != null) g += `<circle cx="${xm}" cy="${yv(G.flip)}" r="3.5" fill="#d4a017"><title>${dd(r.k)} zmiana znaku skumulowanego GEX: ${G.flip}</title></circle>`;
      g += `<g><title>${dd(r.k)}${r.cur ? ' (w trakcie)' : ''}: O ${PXF(r.o)} H ${PXF(r.h)} L ${PXF(r.l)} C ${PXF(r.c)}</title><line x1="${xm}" x2="${xm}" y1="${yv(r.h)}" y2="${yv(r.l)}" stroke="${cc}" stroke-width="1.6"/><rect x="${xm - cw * .14}" y="${yv(Math.max(r.o, r.c))}" width="${cw * .28}" height="${Math.max(1.5, yv(Math.min(r.o, r.c)) - yv(Math.max(r.o, r.c)))}" fill="${cc}" ${r.cur ? 'fill-opacity=".45"' : ''}/></g>`;
      if (i % Math.ceil(n / 15) === 0 || i === n - 1) g += `<text x="${xm}" y="${Hc + 12}" text-anchor="middle" font-size="9.5" fill="var(--mut)">${dd(r.k)}</text>`;
      const pv = R[i - 1]; if (pv) { const d = r.net - pv.net, th = Math.max(.03 * Math.abs(pv.net), W_.id === 'gxm' ? .2 : 2), a = d > th ? '▲' : d < -th ? '▼' : '•', col = d > th ? 'var(--buy)' : d < -th ? 'var(--sell)' : 'var(--mut)';
        g += `<text x="${xm}" y="${Hc + 29}" text-anchor="middle" font-size="14" font-weight="700" fill="${col}"><title>${dd(r.k)}: netto ${W_.nm} ${f2(r.net)}${W_.u} (d/d ${d >= 0 ? '+' : ''}${f2(d)}) – ▲ rośnie, ▼ maleje</title>${a}</text>`; } });
    // słupki call (w górę) / put (w dół) + linia netto
    const y2 = Hc + 38, mx = Math.max(...R.map(r => Math.max(Math.abs(r.G[W_.a]), Math.abs(r.G[W_.b])))) || 1, y0 = y2 + Hr / 2, sc = v => v / mx * (Hr / 2 - 4);
    g += `<line x1="${pl}" x2="${W - pr}" y1="${y0}" y2="${y0}" stroke="var(--line)"/><text x="${pl - 5}" y="${y2 + 10}" text-anchor="end" font-size="9.5" fill="var(--mut)">${W_.la}</text><text x="${pl - 5}" y="${y2 + Hr - 2}" text-anchor="end" font-size="9.5" fill="var(--mut)">${W_.lb}</text>`;
    let pth = ''; R.forEach((r, i) => { const G = r.G, xa = x(i) + cw * .2, ww = cw * .6;
      g += `<rect x="${xa}" y="${y0 - sc(G[W_.a])}" width="${ww}" height="${Math.max(.5, sc(G[W_.a]))}" fill="var(--buy)" fill-opacity=".7"><title>${dd(r.k)} ${W_.la}: ${f2(G[W_.a])}${W_.u}</title></rect><rect x="${xa}" y="${y0}" width="${ww}" height="${Math.max(.5, sc(-G[W_.b]))}" fill="var(--sell)" fill-opacity=".7"><title>${dd(r.k)} ${W_.lb}: ${f2(G[W_.b])}${W_.u}</title></rect>`;
      pth += (i ? 'L' : 'M') + (x(i) + cw / 2) + ' ' + (y0 - sc(r.net)); });
    g += `<path d="${pth}" fill="none" stroke="var(--ink)" stroke-width="1.4"/>` + R.map((r, i) => `<circle cx="${x(i) + cw / 2}" cy="${y0 - sc(r.net)}" r="2.4" fill="var(--ink)"><title>${dd(r.k)} netto ${f2(r.net)}${W_.u}</title></circle>`).join('');
    // pomiar: rho (Spearman) na sesjach zamkniętych
    const Z = R.filter(r => !r.cur && r.atr && r.pc != null), rk = v => { const o = v.map((x_, i) => [x_, i]).sort((a, b) => a[0] - b[0]), q = Array(v.length); o.forEach((e, j) => q[e[1]] = j); return q; },
      rho = (a, b) => { const n_ = a.length; if (n_ < 8) return null; const ra = rk(a), rb = rk(b), m = (n_ - 1) / 2; let s1 = 0, s2 = 0, s3 = 0; for (let i = 0; i < n_; i++) { s1 += (ra[i] - m) * (rb[i] - m); s2 += (ra[i] - m) ** 2; s3 += (rb[i] - m) ** 2; } return s1 / Math.sqrt(s2 * s3); },
      fr = v => v == null ? '–' : (v >= 0 ? '+' : '') + v.toFixed(2).replace('.', ',');
    const rr = rho(Z.map(r => r.net), Z.map(r => (r.h - r.l) / r.atr)), rc = rho(Z.map(r => r.net), Z.map(r => (r.c - r.pc) / r.atr)), rb_ = rho(Z.map(r => r.G[W_.b]), Z.map(r => (r.h - r.l) / r.atr));
    const inW = Z.filter(r => r.G[W_.kb] != null), tP = inW.filter(r => r.l <= r.G[W_.kb]).length, tC = Z.filter(r => r.G[W_.ka] != null && r.h >= r.G[W_.ka]).length;
    const last = R[R.length - 1], t3 = R.length > 3 ? last.net - R[R.length - 4].net : null, lab = t3 == null ? '' : t3 > 0 ? '<b style="color:var(--buy)">rośnie</b>' : '<b style="color:var(--sell)">maleje</b>';
    B.innerHTML = `<div class="note" style="font-size:12.5px;padding:6px 10px;border-bottom:1px solid var(--line)"><b>Netto ${W_.nm}</b> ${f2(last.net)}${W_.u} · 3 sesje: ${lab} <span class="mut">(${t3 == null ? '–' : (t3 >= 0 ? '+' : '') + f2(t3)})</span> · ${W_.wa} ${last.G[W_.ka] ?? '–'} · ${W_.wb} ${last.G[W_.kb] ?? '–'}${W_.id === 'gxm' ? ' · zmiana znaku ' + (last.G.flip ?? 'brak (cała siatka ujemna)') : ''}</div>`
      + `<svg viewBox="0 0 ${W} ${y2 + Hr + 6}" style="width:100%;height:auto;display:block">${g}</svg>`
      + `<div class="note" style="display:flex;flex-wrap:wrap;gap:4px 16px;padding:2px 10px"><span><b style="color:var(--buy)">━</b> ${W_.wa}</span><span><b style="color:var(--sell)">━</b> ${W_.wb}</span>${W_.id === 'gxm' ? '<span><b style="color:#d4a017">●</b> zmiana znaku skumulowanego GEX</span>' : ''}<span>szare tło – zakres siatki OE (24 strike)</span><span>pod datą: <b style="color:var(--buy)">▲</b> netto rośnie, <b style="color:var(--sell)">▼</b> maleje d/d</span><span>słupki: call w górę, put w dół; linia – netto</span></div>`
      + `<table class="zgt" style="margin:6px 10px;width:calc(100% - 20px)"><tr><th style="text-align:left">pomiar (sesje zamknięte, n ${Z.length})</th><th>rho</th></tr><tr><td style="text-align:left">netto ${W_.nm} z wieczora D-1 → zakres doby / ATR5</td><td>${fr(rr)}</td></tr><tr><td style="text-align:left">${W_.lb} → zakres doby / ATR5</td><td>${fr(rb_)}</td></tr><tr><td style="text-align:left">netto ${W_.nm} → (C − PDC) / ATR5</td><td>${fr(rc)}</td></tr><tr><td style="text-align:left">cena doszła do: ${W_.wb} / ${W_.wa}</td><td>${inW.length ? Math.round(100 * tP / inW.length) + '% / ' + Math.round(100 * tC / Z.length) + '%' : '–'}</td></tr></table>`
      + `<p class="note" style="padding:0 10px 8px">Źródło: Option Edge, opcje SPX 1 DTE, odczyt o 21:00 UTC dnia poprzedniego; siatka ma tylko 24 strike (~115 pkt), więc ściany dalej od ceny nie są widoczne. ${W_.id === 'gxm' ? 'GEX = suma calcGamma OE (call +, put −) w mld.' : 'Γ·Δ = Σ gamma × delta × OI (call +, put −).'} n &lt; 30 – rho to obserwacja, nie sygnał.</p>`;
    PX.textContent = `${n} sesji · ${dd(last.k)}: netto ${f2(last.net)}${W_.u}`; }

  // v2.6 okno PCR / PCR OI z kolejnych sesji: 0DTE na zamknięciu sesji D i 1 DTE z wieczora D-1 (OE, 24 strike); skala log; strzałki d/d; korelacje rangowe na sesjach zamkniętych
  { const box = $('pcrWin'); if (box) { box.hidden = !S.pcr; if (S.pcr) { const B = $('pcrWinB'), PX = $('pcrWinPx');
    if (INST !== 'US500') { B.innerHTML = '<p class="note" style="padding:8px 10px">Dane opcji SPX są tylko dla US500 – przełącz instrument.</p>'; PX.textContent = ''; }
    else { const iS = ds_.indexOf(S.day), liB = DS.cut, R = [], q = (a, i, j) => a && a[j] > 0 ? a[i] / a[j] : null;
      for (let j = Math.max(1, iS - 29); j <= iS; j++) { const k = ds_[j], P = DATA[k], G = DS.pcrh(k); if (!P || !G) continue; const pc = DS.rth(ds_[j - 1]), bx = P.boxes.slice(0, k === S.day ? liB + 1 : 1e9).filter(Boolean); if (!bx.length) continue;
        const rb = bx.filter(x => x[9]), A5 = DS.atr5(k), nx = ds_[j + 1] && DATA[ds_[j + 1]] ? DS.rth(ds_[j + 1]) : null, rc = DS.rth(k);
        R.push({k, o: bx[0][1], h: Math.max(...bx.map(x => x[2])), l: Math.min(...bx.map(x => x[3])), c: (rb.length ? rb : bx)[(rb.length ? rb : bx).length - 1][4], pc: pc ? pc.C : null, atr: A5 ? A5.atr : null,
          v0: q(G.d0, 1, 0), o0: q(G.d0, 3, 2), v1: q(G.d1, 1, 0), o1: q(G.d1, 3, 2), n0: G.d0n || '', cn: rc && nx ? nx.C - rc.C : null, cur: k === S.day && (P.niepelna || liB < P.boxes.length - 1)}); }
      if (R.length < 2) { B.innerHTML = '<p class="note" style="padding:8px 10px">Brak danych PCR dla tych sesji (od 14.10).</p>'; PX.textContent = ''; }
      else { const W = 1060, Hc = 250, Hp = 120, gap = 34, pl = 54, pr = 10, n = R.length, cw = (W - pl - pr) / n, dd = k => k.slice(8) + '.' + k.slice(5, 7), f2 = v => v == null ? '–' : v.toFixed(2).replace('.', ','), x = i => pl + i * cw;
        const lo = Math.min(...R.map(r => r.l)), hi = Math.max(...R.map(r => r.h)), pd = (hi - lo) * .05, yv = v => 8 + (hi + pd - v) / (hi - lo + 2 * pd) * (Hc - 16);
        let g = ''; const step = (hi - lo) > 600 ? 100 : 50; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line x1="${pl}" x2="${W - pr}" y1="${yv(v)}" y2="${yv(v)}" stroke="var(--line)" stroke-width=".6"/><text x="${pl - 5}" y="${yv(v) + 3.5}" text-anchor="end" font-size="10" fill="var(--mut)">${v}</text>`;
        const ar = (a, b) => a == null || b == null ? ['•', 'var(--mut)'] : a > b * 1.1 ? ['▲', 'var(--buy)'] : a < b / 1.1 ? ['▼', 'var(--sell)'] : ['•', 'var(--mut)'];
        R.forEach((r, i) => { const xm = x(i) + cw / 2, cc = r.c >= r.o ? 'var(--buy)' : 'var(--sell)';
          g += `<g><title>${dd(r.k)}${r.cur ? ' (w trakcie)' : ''}: O ${PXF(r.o)} H ${PXF(r.h)} L ${PXF(r.l)} C ${PXF(r.c)} · PCR 0DTE ${f2(r.v0)} / OI ${f2(r.o0)}${r.n0 ? ' (odczyt ' + r.n0 + ')' : ''} · PCR 1 DTE z wieczora ${f2(r.v1)} / OI ${f2(r.o1)}</title><line x1="${xm}" x2="${xm}" y1="${yv(r.h)}" y2="${yv(r.l)}" stroke="${cc}" stroke-width="1.6"/><rect x="${xm - cw * .14}" y="${yv(Math.max(r.o, r.c))}" width="${cw * .28}" height="${Math.max(1.5, yv(Math.min(r.o, r.c)) - yv(Math.max(r.o, r.c)))}" fill="${cc}" ${r.cur ? 'fill-opacity=".45"' : ''}/></g>`;
          if (i % Math.ceil(n / 15) === 0 || i === n - 1) g += `<text x="${xm}" y="${Hc + 12}" text-anchor="middle" font-size="9.5" fill="var(--mut)">${dd(r.k)}</text>`;
          const pv = R[i - 1]; if (pv) { const [a1, c1] = ar(r.v1, pv.v1), [a0, c0] = ar(r.v0, pv.v0);
            g += `<g><title>${dd(r.k)}: PCR 1 DTE ${f2(pv.v1)} → ${f2(r.v1)} · PCR 0DTE ${f2(pv.v0)} → ${f2(r.v0)} (▲ rośnie o &gt; 10%, ▼ maleje, • bez zmian)</title><text x="${xm - Math.min(9, cw * .22)}" y="${Hc + 29}" text-anchor="middle" font-size="14" font-weight="700" fill="${c1}">${a1}</text><text x="${xm + Math.min(9, cw * .22)}" y="${Hc + 29}" text-anchor="middle" font-size="14" font-weight="700" fill="${c0}">${a0}</text></g>`; } });
        // dwa panele: PCR wolumenu i PCR OI, skala logarytmiczna, linia 1,0
        const panel = (y0, nm, k1, k0) => { const vals = R.flatMap(r => [r[k1], r[k0]]).filter(v => v > 0), lmin = Math.log(Math.min(.4, ...vals)), lmax = Math.log(Math.max(2.5, ...vals)), yy = v => y0 + 6 + (lmax - Math.log(v)) / (lmax - lmin) * (Hp - 12);
          let s_ = `<text x="${pl - 5}" y="${y0 + 10}" text-anchor="end" font-size="9.5" fill="var(--mut)">${nm}</text>`;
          for (const t of (lmax - lmin > 4 ? [.5, 1, 5, 20, 100] : [.5, 1, 2, 5, 10, 20])) if (Math.log(t) > lmin && Math.log(t) < lmax) s_ += `<line x1="${pl}" x2="${W - pr}" y1="${yy(t)}" y2="${yy(t)}" stroke="${t === 1 ? 'var(--ink)' : 'var(--line)'}" stroke-width="${t === 1 ? 2 : .6}" ${t === 1 ? 'stroke-dasharray="7 4" opacity=".75"' : ''}/><text x="${pl - 5}" y="${yy(t) + 3.5}" text-anchor="end" font-size="9.5" fill="var(--mut)">${String(t).replace('.', ',')}</text>`;
          const ln = (key, col, dash, lab) => { let d = ''; R.forEach((r, i) => { if (r[key] > 0) d += (d ? 'L' : 'M') + (x(i) + cw / 2) + ' ' + yy(r[key]); });
            return `<path d="${d}" fill="none" stroke="${col}" stroke-width="1.8" ${dash ? 'stroke-dasharray="5 3"' : ''}/>` + R.map((r, i) => r[key] > 0 ? `<circle cx="${x(i) + cw / 2}" cy="${yy(r[key])}" r="2.8" fill="${col}"><title>${dd(r.k)} ${lab}: ${f2(r[key])}</title></circle>` : '').join(''); };
          return s_ + ln(k1, '#0e7490', true, nm + ' 1 DTE (wieczór D-1)') + ln(k0, '#b45309', false, nm + ' 0DTE (sesja D)'); };
        const yA = Hc + 38, yB = yA + Hp + gap; g += panel(yA, 'PCR wol.', 'v1', 'v0') + panel(yB, 'PCR OI', 'o1', 'o0');
        // pomiar
        const rk = v => { const o = v.map((x_, i) => [x_, i]).sort((a, b) => a[0] - b[0]), qq = Array(v.length); o.forEach((e, j) => qq[e[1]] = j); return qq; },
          rho = (a, b) => { const n_ = a.length; if (n_ < 8) return null; const ra = rk(a), rb = rk(b), m = (n_ - 1) / 2; let s1 = 0, s2 = 0, s3 = 0; for (let i = 0; i < n_; i++) { s1 += (ra[i] - m) * (rb[i] - m); s2 += (ra[i] - m) ** 2; s3 += (rb[i] - m) ** 2; } return s1 / Math.sqrt(s2 * s3); },
          fr = v => v == null ? '–' : (v >= 0 ? '+' : '') + v.toFixed(2).replace('.', ','), Z = R.filter(r => !r.cur && r.atr && r.pc != null), Zn = R.filter(r => !r.cur && r.atr && r.cn != null),
          row = (t, a, b, m) => `<tr><td style="text-align:left">${t}</td><td>${fr(rho(a, b))}</td><td>${m}</td></tr>`;
        const tb = `<table class="zgt" style="margin:6px 10px;width:calc(100% - 20px)"><tr><th style="text-align:left">pomiar (sesje zamknięte)</th><th>rho</th><th>n</th></tr>`
          + row('PCR wol. 1 DTE z wieczora D-1 → (C − PDC) / ATR5 sesji D', Z.map(r => Math.log(r.v1)), Z.map(r => (r.c - r.pc) / r.atr), Z.length)
          + row('PCR OI 1 DTE z wieczora D-1 → (C − PDC) / ATR5 sesji D', Z.map(r => Math.log(r.o1)), Z.map(r => (r.c - r.pc) / r.atr), Z.length)
          + row('PCR wol. 1 DTE z wieczora D-1 → zakres doby / ATR5', Z.map(r => Math.log(r.v1)), Z.map(r => (r.h - r.l) / r.atr), Z.length)
          + row('PCR wol. 0DTE sesji D → ten sam dzień (C − PDC) / ATR5', Z.map(r => Math.log(r.v0)), Z.map(r => (r.c - r.pc) / r.atr), Z.length)
          + row('PCR wol. 0DTE sesji D → następna sesja (C − C) / ATR5', Zn.map(r => Math.log(r.v0)), Zn.map(r => r.cn / r.atr), Zn.length) + '</table>';
        const last = R[R.length - 1], med = a => { const s_ = a.filter(v => v > 0).sort((p, q_) => p - q_); return s_.length ? s_[Math.floor(s_.length / 2)] : null; };
        B.innerHTML = `<div class="note" style="font-size:12.5px;padding:6px 10px;border-bottom:1px solid var(--line)"><b>${dd(last.k)}</b> · PCR 1 DTE z wieczora <b>${f2(last.v1)}</b> / OI ${f2(last.o1)} <span class="mut">(mediana ${f2(med(R.map(r => r.v1)))} / ${f2(med(R.map(r => r.o1)))})</span> · PCR 0DTE <b>${f2(last.v0)}</b> / OI ${f2(last.o0)}${last.n0 ? ' <span class="mut">(odczyt ' + last.n0 + ', sesja w toku)</span>' : ''} <span class="mut">(mediana ${f2(med(R.map(r => r.v0)))} / ${f2(med(R.map(r => r.o0)))})</span></div>`
          + `<svg viewBox="0 0 ${W} ${yB + Hp + 6}" style="width:100%;height:auto;display:block">${g}</svg>`
          + `<div class="note" style="display:flex;flex-wrap:wrap;gap:4px 16px;padding:2px 10px"><span><b style="color:#0e7490">- - -</b> 1 DTE z wieczora D-1 (stan przed sesją)</span><span><b style="color:#b45309">━</b> 0DTE na zamknięciu sesji D</span><span>skala logarytmiczna; przerywana 1,0 = tyle samo putów co calli</span><span>pod datą: lewa strzałka 1 DTE, prawa 0DTE – <b style="color:var(--buy)">▲</b> PCR rośnie (więcej putów), <b style="color:var(--sell)">▼</b> maleje, o &gt; 10% d/d</span></div>`
          + tb + `<p class="note" style="padding:0 10px 8px">Źródło: Option Edge, opcje SPX, 24 strike wokół ceny – PCR liczony z tej siatki, nie z całego łańcucha. PCR OI 0DTE bywa skrajny (np. 22,8), bo OI calli wygasającego dnia jest małe. n &lt; 30 – rho to obserwacja, nie sygnał.</p>`;
        PX.textContent = `${n} sesji · ${dd(last.k)}: PCR 1 DTE ${f2(last.v1)} · 0DTE ${f2(last.v0)}`; } } } } }

  // v2.6 okna migracji intraday (0DTE, Option Edge): GEX, PCR, gamma×delta; świece M5 z DA tego dnia; ściany jako linie schodkowe w czasie; strzałki co 30 min; pomiar wyprzedzania 10 min (wszystkie dni z odczytami)
  for (const W_ of [{id: 'gxi', on: S.gxi, nm: 'GEX', a: 1, b: 2, wa: 3, wb: 4, la: 'GEX call', lb: 'GEX put', u: ' mld', ta: 'ściana call', tb: 'ściana put'},
                    {id: 'gdi', on: S.gdi, nm: 'gamma×delta', a: 8, b: 9, wa: 10, wb: 11, la: 'Γ·Δ call', lb: 'Γ·Δ put', u: '', ta: 'szczyt Γ·Δ call', tb: 'szczyt Γ·Δ put'},
                    {id: 'pci', on: S.pci, nm: 'PCR', pcr: true}]) {
    const box = $(W_.id + 'Win'); if (!box) continue; box.hidden = !W_.on; if (!W_.on) continue; const B = $(W_.id + 'WinB'), PX = $(W_.id + 'WinPx');
    if (INST !== 'US500') { B.innerHTML = '<p class="note" style="padding:8px 10px">Dane opcji SPX są tylko dla US500 – przełącz instrument.</p>'; PX.textContent = ''; continue; }
    const I = DS.intra(S.day), dd = k => k.slice(8) + '.' + k.slice(5, 7), dni = Object.keys(DS.oflow().intra || {}).sort();
    if (!I || !I.length) { B.innerHTML = `<p class="note" style="padding:8px 10px">Brak odczytów 0DTE w trakcie sesji ${dd(S.day)}. Dni z danymi: ${dni.map(dd).join(', ') || '–'}.</p>`; PX.textContent = ''; continue; }
    const P = DATA[S.day], pl_ = h => { const m = Math.floor(h / 100) * 60 + h % 100 + 60; return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };   // UTC → PL (zima)
    const mm = t => +t.slice(0, 2) * 60 + +t.slice(3, 5), bx = P.boxes.slice(0, DS.cut + 1).filter(b => b && mm(b[0]) >= 15 * 60 + 30 && mm(b[0]) < 22 * 60);
    const t0 = 15 * 60 + 30, t1 = 22 * 60, W = 1060, Hc = 300, Hp = 120, pl = 54, pr = 10, xt = m => pl + (m - t0) / (t1 - t0) * (W - pl - pr), f2 = v => v == null ? '–' : (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
    const R = I.map(r => ({t: pl_(r[0]), m: mm(pl_(r[0])), r})).filter(o => o.m >= t0 - 15 && o.m <= t1);
    const kv = W_.pcr ? [] : R.flatMap(o => [o.r[W_.wa], o.r[W_.wb]]).filter(v => v != null), lo = Math.min(...bx.map(b => b[3]), ...kv), hi = Math.max(...bx.map(b => b[2]), ...kv), pd = (hi - lo) * .05, yv = v => 8 + (hi + pd - v) / (hi - lo + 2 * pd) * (Hc - 16);
    let g = ''; const step = (hi - lo) > 300 ? 50 : (hi - lo) > 120 ? 25 : 10; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line x1="${pl}" x2="${W - pr}" y1="${yv(v)}" y2="${yv(v)}" stroke="var(--line)" stroke-width=".6"/><text x="${pl - 5}" y="${yv(v) + 3.5}" text-anchor="end" font-size="10" fill="var(--mut)">${v}</text>`;
    for (let m = 16 * 60; m < t1; m += 60) g += `<line x1="${xt(m)}" x2="${xt(m)}" y1="4" y2="${Hc}" stroke="var(--line)" stroke-width=".5"/><text x="${xt(m)}" y="${Hc + 12}" text-anchor="middle" font-size="9.5" fill="var(--mut)">${m / 60}:00</text>`;
    const cw = (W - pl - pr) / ((t1 - t0) / 5);
    bx.forEach(b => { const xm = xt(mm(b[0]) + 2.5), cc = b[4] >= b[1] ? 'var(--buy)' : 'var(--sell)'; g += `<g><title>${b[0]}: O ${PXF(b[1])} H ${PXF(b[2])} L ${PXF(b[3])} C ${PXF(b[4])}</title><line x1="${xm}" x2="${xm}" y1="${yv(b[2])}" y2="${yv(b[3])}" stroke="${cc}" stroke-width="1"/><rect x="${xm - cw * .32}" y="${yv(Math.max(b[1], b[4]))}" width="${cw * .64}" height="${Math.max(1, yv(Math.min(b[1], b[4])) - yv(Math.max(b[1], b[4])))}" fill="${cc}"/></g>`; });
    if (!W_.pcr) { const stp = (j, col, lab) => { let d = '', pv = null; R.forEach((o, i) => { const v = o.r[j]; if (v == null) { pv = null; return; } const xa = xt(Math.max(t0, o.m)), xb = xt(Math.min(t1, R[i + 1] ? R[i + 1].m : o.m + 5));
          d += (pv == null ? `M${xa} ${yv(v)}` : `L${xa} ${yv(pv)}L${xa} ${yv(v)}`) + `L${xb} ${yv(v)}`; pv = v; }); return `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.4" opacity=".85"><title>${lab}</title></path>`; };
      g += stp(W_.wa, 'var(--buy)', W_.ta) + stp(W_.wb, 'var(--sell)', W_.tb);
      if (W_.id === 'gxi') R.forEach(o => { if (o.r[5] != null) g += `<circle cx="${xt(o.m)}" cy="${yv(o.r[5])}" r="3.2" fill="#d4a017"><title>${o.t} zmiana znaku GEX ${o.r[5]}</title></circle>`; }); }
    // strzałki co 30 min (netto lub PCR wol.)
    const val = o => W_.pcr ? o.r[6] : o.r[W_.a] + o.r[W_.b]; let prevA = null;
    for (let m = t0 + 30; m <= t1; m += 30) { const o = [...R].reverse().find(q => q.m <= m && q.m > m - 30); if (!o) continue; const v = val(o);
      if (prevA != null) { const th = W_.pcr ? .1 * prevA : Math.max(.05 * Math.abs(prevA), W_.id === 'gxi' ? .2 : 2), up = v - prevA > th, dn = v - prevA < -th;
        g += `<text x="${xt(m)}" y="${Hc + 29}" text-anchor="middle" font-size="14" font-weight="700" fill="${up ? 'var(--buy)' : dn ? 'var(--sell)' : 'var(--mut)'}"><title>${o.t}: ${W_.pcr ? 'PCR wol.' : 'netto ' + W_.nm} ${f2(prevA)} → ${f2(v)} w 30 min</title>${up ? '▲' : dn ? '▼' : '•'}</text>`; }
      prevA = v; }
    const y2 = Hc + 38; let pth = '';
    if (W_.pcr) { const vals = R.flatMap(o => [o.r[6], o.r[7]]).filter(v => v > 0), lmin = Math.log(Math.min(.4, ...vals)), lmax = Math.log(Math.max(2.5, ...vals)), yy = v => y2 + 6 + (lmax - Math.log(v)) / (lmax - lmin) * (Hp - 12);
      for (const t of (lmax - lmin > 4 ? [.5, 1, 5, 20, 100] : [.5, 1, 2, 5, 10, 20])) if (Math.log(t) > lmin && Math.log(t) < lmax) g += `<line x1="${pl}" x2="${W - pr}" y1="${yy(t)}" y2="${yy(t)}" stroke="${t === 1 ? 'var(--ink)' : 'var(--line)'}" stroke-width="${t === 1 ? 2 : .6}" ${t === 1 ? 'stroke-dasharray="7 4" opacity=".75"' : ''}/><text x="${pl - 5}" y="${yy(t) + 3.5}" text-anchor="end" font-size="9.5" fill="var(--mut)">${String(t).replace('.', ',')}</text>` + (t === 1 ? `<text x="${W - pr - 4}" y="${yy(1) - 4}" text-anchor="end" font-size="10.5" font-weight="700" fill="var(--ink)">1,0 · put = call</text>` : '');
      for (const [j, col, lab] of [[6, '#b45309', 'PCR wolumenu'], [7, '#7c3aed', 'PCR OI']]) { let d = ''; R.forEach(o => { if (o.r[j] > 0) d += (d ? 'L' : 'M') + xt(o.m) + ' ' + yy(o.r[j]); }); g += `<path d="${d}" fill="none" stroke="${col}" stroke-width="1.8"/>` + R.map(o => o.r[j] > 0 ? `<circle cx="${xt(o.m)}" cy="${yy(o.r[j])}" r="2" fill="${col}"><title>${o.t} ${lab} ${f2(o.r[j])}</title></circle>` : '').join(''); } }
    else { const mx = Math.max(...R.map(o => Math.max(Math.abs(o.r[W_.a]), Math.abs(o.r[W_.b])))) || 1, y0 = y2 + Hp / 2, sc = v => v / mx * (Hp / 2 - 4), bw = Math.max(2, (W - pl - pr) / ((t1 - t0) / 5) * .7);
      g += `<line x1="${pl}" x2="${W - pr}" y1="${y0}" y2="${y0}" stroke="var(--line)"/><text x="${pl - 5}" y="${y2 + 10}" text-anchor="end" font-size="9.5" fill="var(--mut)">${W_.la}</text><text x="${pl - 5}" y="${y2 + Hp - 2}" text-anchor="end" font-size="9.5" fill="var(--mut)">${W_.lb}</text>`;
      R.forEach((o, i) => { const xm = xt(o.m); g += `<rect x="${xm - bw / 2}" y="${y0 - sc(o.r[W_.a])}" width="${bw}" height="${Math.max(.5, sc(o.r[W_.a]))}" fill="var(--buy)" fill-opacity=".65"><title>${o.t} ${W_.la} ${f2(o.r[W_.a])}${W_.u}</title></rect><rect x="${xm - bw / 2}" y="${y0}" width="${bw}" height="${Math.max(.5, sc(-o.r[W_.b]))}" fill="var(--sell)" fill-opacity=".65"><title>${o.t} ${W_.lb} ${f2(o.r[W_.b])}${W_.u}</title></rect>`; pth += (i ? 'L' : 'M') + xm + ' ' + (y0 - sc(o.r[W_.a] + o.r[W_.b])); });
      g += `<path d="${pth}" fill="none" stroke="var(--ink)" stroke-width="1.3"/>`; }
    // pomiar: zmiana metryki w 10 min vs zmiana ceny w tych samych / następnych 10 min (wszystkie dni z odczytami, siatka 10 min)
    const rk = v => { const o = v.map((x_, i) => [x_, i]).sort((a, b) => a[0] - b[0]), q = Array(v.length); o.forEach((e, j) => q[e[1]] = j); return q; },
      rho = (a, b) => { const n_ = a.length; if (n_ < 15) return null; const ra = rk(a), rb = rk(b), m = (n_ - 1) / 2; let s1 = 0, s2 = 0, s3 = 0; for (let i = 0; i < n_; i++) { s1 += (ra[i] - m) * (rb[i] - m); s2 += (ra[i] - m) ** 2; s3 += (rb[i] - m) ** 2; } return s1 / Math.sqrt(s2 * s3); },
      fr = v => v == null ? '–' : (v >= 0 ? '+' : '') + v.toFixed(2).replace('.', ',');
    const A = [], Bs = [], Cn = [];
    for (const dk of dni) { const Pd = DATA[dk]; if (!Pd) continue; const cl = Pd.boxes.filter(Boolean).map(b => { let m_ = mm(b[0]); if (m_ >= 22 * 60) m_ -= 1440; return [m_, b[4]]; }).sort((a, b) => a[0] - b[0]); const px = t => { const m_ = mm(t); let c_ = null; for (const q of cl) { if (q[0] < m_) c_ = q[1]; else break; } return cl.length && cl[cl.length - 1][0] >= m_ - 5 ? c_ : null; }, rows = DS.intra(dk).filter(r => r[0] % 10 === 5).map(r => ({t: pl_(r[0]), v: W_.pcr ? Math.log(r[6]) : r[W_.a] + r[W_.b]}));
      for (let i = 1; i < rows.length - 1; i++) { const p0 = px(rows[i - 1].t), p1 = px(rows[i].t), p2 = px(rows[i + 1].t); if (p0 == null || p1 == null || p2 == null) continue; A.push(rows[i].v - rows[i - 1].v); Bs.push(p1 - p0); Cn.push(p2 - p1); } }
    const last = R[R.length - 1], first = R.find(o => o.m >= t0) || R[0];
    const head = W_.pcr ? `PCR wol. <b>${f2(last.r[6])}</b> (od ${first.t}: ${f2(first.r[6])}) · PCR OI <b>${f2(last.r[7])}</b> (${f2(first.r[7])})`
      : `netto ${W_.nm} <b>${f2(last.r[W_.a] + last.r[W_.b])}${W_.u}</b> (od ${first.t}: ${f2(first.r[W_.a] + first.r[W_.b])}) · ${W_.ta} <b>${last.r[W_.wa] ?? '–'}</b> (${first.r[W_.wa] ?? '–'}) · ${W_.tb} <b>${last.r[W_.wb] ?? '–'}</b> (${first.r[W_.wb] ?? '–'})`;
    B.innerHTML = `<div class="note" style="font-size:12.5px;padding:6px 10px;border-bottom:1px solid var(--line)"><b>${dd(S.day)} · ${last.t} PL</b> · ${head}</div><svg viewBox="0 0 ${W} ${y2 + Hp + 6}" style="width:100%;height:auto;display:block">${g}</svg>`
      + `<div class="note" style="display:flex;flex-wrap:wrap;gap:4px 16px;padding:2px 10px">${W_.pcr ? '<span><b style="color:#b45309">━</b> PCR wolumenu</span><span><b style="color:#7c3aed">━</b> PCR OI</span><span>skala log; przerywana 1,0</span>' : `<span><b style="color:var(--buy)">━</b> ${W_.ta}</span><span><b style="color:var(--sell)">━</b> ${W_.tb}</span>${W_.id === 'gxi' ? '<span><b style="color:#d4a017">●</b> zmiana znaku GEX</span>' : ''}<span>słupki: call w górę, put w dół; linia – netto</span>`}<span>strzałki co 30 min: <b style="color:var(--buy)">▲</b> ${W_.pcr ? 'PCR rośnie' : 'netto rośnie'}, <b style="color:var(--sell)">▼</b> maleje</span><span>dni z odczytami: ${dni.map(dd).join(', ')}</span></div>`
      + `<table class="zgt" style="margin:6px 10px;width:calc(100% - 20px)"><tr><th style="text-align:left">pomiar co 10 min, wszystkie dni z odczytami (n ${A.length})</th><th>rho</th></tr><tr><td style="text-align:left">zmiana ${W_.pcr ? 'log PCR wol.' : 'netto ' + W_.nm} ↔ zmiana ceny w tych samych 10 min</td><td>${fr(rho(A, Bs))}</td></tr><tr><td style="text-align:left">zmiana ${W_.pcr ? 'log PCR wol.' : 'netto ' + W_.nm} → zmiana ceny w następnych 10 min</td><td>${fr(rho(A, Cn))}</td></tr></table>`
      + `<p class="note" style="padding:0 10px 8px">Źródło: Option Edge, SPX 0DTE, 24 strike wokół ceny; odczyty od 15:45 PL (wcześniejsze to stan poprzedniej sesji). Czas PL = UTC + 1. ${dni.length} dni – pomiar to obserwacja, nie sygnał.<br><b>${(DS.oflow().meta || {}).nota_intra || ''}</b></p>`;
    PX.textContent = `${dd(S.day)} · ${R.length} odczytów do ${last.t}`; }

  // v2.6 okno opcji VIX (Barchart) przy instrumencie VIX z Capital: profil OI / wolumenu po strike'ach przesunięty o bazę (Capital − forward serii grudniowej), pas EM wybranej serii, struktura terminowa
  { const box = $('vxoWin'); if (box) { box.hidden = !S.vxo; if (S.vxo) { const B = $('vxoWinB'), PX = $('vxoWinPx'), V = DS.vixopt(S.day);
    if (INST !== 'VIX') { B.innerHTML = '<p class="note" style="padding:8px 10px">Opcje na VIX są przypięte do instrumentu VIX – przełącz instrument na VIX.</p>'; PX.textContent = ''; }
    else if (!V) { B.innerHTML = '<p class="note" style="padding:8px 10px">Brak odczytu opcji VIX dla tego dnia (zbierane od 20.11).</p>'; PX.textContent = ''; }
    else { const E = Object.keys(V.exp).sort(); if (!S.vxoE || !V.exp[S.vxoE]) S.vxoE = E.find(e => V.exp[e].rows.length > 40 && /-16$|-20$|-17$|-21$/.test(e)) || E[0];
      const X = V.exp[S.vxoE], refE = E.find(e => +e.slice(8) >= 15 && +e.slice(8) <= 22) || E[0], off = V.capital != null ? V.capital - V.exp[refE].F : 0, mode = S.vxoM || 'oi', ki = mode === 'oi' ? [3, 4] : [1, 2];
      const P = DATA[S.day], bx = P ? P.boxes.slice(0, DS.cut + 1).filter(Boolean) : [], dd = k => k.slice(8) + '.' + k.slice(5, 7), f2 = v => v == null ? '–' : (+v).toFixed(2).replace('.', ',');
      const ctr = X.F + off, lo0 = Math.min(ctr - 2.2 * X.em, ...bx.map(b => b[3])), hi0 = Math.max(ctr + 2.2 * X.em, ...bx.map(b => b[2])), rows = X.rows.filter(r => r[0] + off >= lo0 - 1 && r[0] + off <= hi0 + 1);
      const lo = Math.min(lo0, ...rows.map(r => r[0] + off)) - .5, hi = Math.max(hi0, ...rows.map(r => r[0] + off)) + .5, W = 1060, H = 470, pl = 46, xc0 = 60, xc1 = 520, xm = 790, xr = W - 10, yv = v => 10 + (hi - v) / (hi - lo) * (H - 20);
      let g = ''; for (let v = Math.ceil(lo); v <= hi; v += (hi - lo) > 30 ? 5 : (hi - lo) > 12 ? 2 : 1) g += `<line x1="${xc0}" x2="${xr}" y1="${yv(v)}" y2="${yv(v)}" stroke="var(--line)" stroke-width=".6"/><text x="${xc0 - 5}" y="${yv(v) + 3.5}" text-anchor="end" font-size="10" fill="var(--mut)">${v}</text>`;
      // pas EM serii (na całą szerokość) + środek
      g += `<rect x="${xc0}" y="${yv(ctr + X.em)}" width="${xr - xc0}" height="${yv(ctr - X.em) - yv(ctr + X.em)}" fill="#0e7490" fill-opacity=".08" stroke="#0e7490" stroke-opacity=".5"><title>EM ${dd(S.vxoE)} ±${f2(X.em)}: ${f2(ctr - X.em)}–${f2(ctr + X.em)} (w cenie Capital)</title></rect><line x1="${xc0}" x2="${xr}" y1="${yv(ctr)}" y2="${yv(ctr)}" stroke="#0e7490" stroke-dasharray="5 3"/><text x="${xr - 2}" y="${yv(ctr + X.em) - 3}" text-anchor="end" font-size="10" fill="#0e7490">EM ±${f2(X.em)} · F ${f2(X.F)} → ${f2(ctr)} w Capital</text>`;
      // świece M5 VIX (Capital) z dnia
      if (bx.length) { const n = bx.length, cw = (xc1 - xc0) / n; bx.forEach((b, i) => { const x_ = xc0 + i * cw + cw / 2, cc = b[4] >= b[1] ? 'var(--buy)' : 'var(--sell)'; g += `<g><title>${b[0]} O ${b[1]} H ${b[2]} L ${b[3]} C ${b[4]}</title><line x1="${x_}" x2="${x_}" y1="${yv(b[2])}" y2="${yv(b[3])}" stroke="${cc}" stroke-width=".8"/><rect x="${x_ - cw * .35}" y="${yv(Math.max(b[1], b[4]))}" width="${cw * .7}" height="${Math.max(.8, yv(Math.min(b[1], b[4])) - yv(Math.max(b[1], b[4])))}" fill="${cc}"/></g>`; });
        const lc = bx[bx.length - 1]; g += `<line x1="${xc0}" x2="${xr}" y1="${yv(lc[4])}" y2="${yv(lc[4])}" stroke="var(--hot, #d4a017)" stroke-width="1.2"/><text x="${xc1 + 4}" y="${yv(lc[4]) - 3}" font-size="10.5" font-weight="700" fill="var(--ink)">${lc[4]} (${lc[0]})</text>`;
        g += `<text x="${xc0}" y="${H + 4}" font-size="9.5" fill="var(--mut)">${bx[0][0]}</text><text x="${xc1}" y="${H + 4}" text-anchor="end" font-size="9.5" fill="var(--mut)">${lc[0]}</text>`; }
      // profil: puty w lewo od osi xm, calle w prawo
      const mx = Math.max(1, ...rows.map(r => Math.max(r[ki[0]], r[ki[1]]))), bh = Math.max(2, Math.min(9, (yv(lo) - yv(lo + .5)) * .8)), sc = v => v / mx * (xm - xc1 - 30);
      g += `<line x1="${xm}" x2="${xm}" y1="8" y2="${H - 8}" stroke="var(--mut)"/><text x="${xm - 6}" y="20" text-anchor="end" font-size="10" fill="var(--sell)">puty ${mode === 'oi' ? 'OI' : 'wolumen'}</text><text x="${xm + 6}" y="20" font-size="10" fill="var(--buy)">calle ${mode === 'oi' ? 'OI' : 'wolumen'}</text>`;
      const topC = [...rows].sort((a, b) => b[ki[0]] - a[ki[0]]).slice(0, 3).map(r => r[0]), topP = [...rows].sort((a, b) => b[ki[1]] - a[ki[1]]).slice(0, 3).map(r => r[0]);
      rows.forEach(r => { const y = yv(r[0] + off), c = r[ki[0]], p = r[ki[1]];
        g += `<g><title>strike ${r[0]} (w Capital ${f2(r[0] + off)}): call OI ${r[3].toLocaleString('pl')} wol. ${r[1].toLocaleString('pl')} · put OI ${r[4].toLocaleString('pl')} wol. ${r[2].toLocaleString('pl')}</title><rect x="${xm - sc(p)}" y="${y - bh / 2}" width="${sc(p)}" height="${bh}" fill="var(--sell)" fill-opacity="${topP.includes(r[0]) ? .9 : .5}"/><rect x="${xm}" y="${y - bh / 2}" width="${sc(c)}" height="${bh}" fill="var(--buy)" fill-opacity="${topC.includes(r[0]) ? .9 : .5}"/></g>`;
        if (topC.includes(r[0]) || topP.includes(r[0])) g += `<text x="${xr - 2}" y="${y + 3.5}" text-anchor="end" font-size="9.5" fill="var(--mut)">${r[0]}</text>`; });
      const btn = (v, t, on) => `<button type="button" class="cbtn" data-${v}" style="${on ? 'background:var(--ink);color:var(--panel)' : ''}">${t}</button>`;
      const ts = E.map(e => { const q = V.exp[e], dte = Math.max(1, Math.round((Date.parse(e) - Date.parse(V.dk)) / 864e5)); return `<tr${e === S.vxoE ? ' style="font-weight:700"' : ''}><td style="text-align:left">${dd(e)}${e.slice(2, 4) !== V.dk.slice(2, 4) ? '.' + e.slice(2, 4) : ''}</td><td>${dte}</td><td>${f2(q.F)}</td><td>±${f2(q.em)} <span class="mut">(${Math.round(100 * q.em / q.F)}%)</span></td><td>${f2(q.pcrV)}</td><td>${f2(q.pcrOI)}</td><td>${q.c25 ? q.c25[0] + ' · ' + q.c25[1] + '%' : '–'}</td></tr>`; }).join('');
      B.innerHTML = `<div class="note" style="font-size:12.5px;padding:6px 10px;border-bottom:1px solid var(--line);display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center"><span><b>odczyt ${dd(V.dk)} ${V.odczyt}</b>${V.dk !== S.day ? ' <span class="mut">(ostatni dostępny)</span>' : ''}</span><span>indeks VIX <b>${f2(V.vix)}</b> · Capital <b>${f2(V.capital)}</b> · baza Capital − F ${dd(refE)} = ${off >= 0 ? '+' : ''}${f2(off)}</span><span>seria: ${E.map(e => btn('e="' + e, dd(e), e === S.vxoE)).join(' ')}</span><span>${btn('m="oi', 'OI', mode === 'oi')} ${btn('m="vol', 'wolumen dnia', mode === 'vol')}</span></div>`
        + `<svg viewBox="0 0 ${W} ${H + 10}" style="width:100%;height:auto;display:block">${g}</svg>`
        + `<table class="zgt" style="margin:6px 10px;width:calc(100% - 20px)"><tr><th style="text-align:left">seria</th><th>dni</th><th>F (forward)</th><th>EM (straddle)</th><th>PCR wol.</th><th>PCR OI</th><th>call Δ0,25: strike · IV</th></tr>${ts}</table>`
        + `<p class="note" style="padding:0 10px 8px">Kontrakty VX: ${Object.entries(V.fut || {}).map(([k, v]) => k.slice(5) + '.' + k.slice(2, 4) + ' ' + f2(v)).join(' · ')}${V.vix > (V.fut ? Object.values(V.fut)[0] : 1e9) ? ' – <b>krzywa odwrócona</b> (indeks powyżej kontraktów)' : ''}. Opcje na VIX rozliczają się do kontraktu VX danej serii, nie do indeksu ani do Capital – strike'i przesunięte o bazę do ceny Capital. Źródło: Barchart, odczyt raz dziennie. Brak historii – pomiar po ~30 sesjach.</p>`;
      B.querySelectorAll('button[data-e]').forEach(b_ => b_.onclick = () => { S.vxoE = b_.dataset.e; save(); render(true); });
      B.querySelectorAll('button[data-m]').forEach(b_ => b_.onclick = () => { S.vxoM = b_.dataset.m; save(); render(true); });
      PX.textContent = `seria ${dd(S.vxoE)} · F ${f2(X.F)} · EM ±${f2(X.em)}`; } } } }
  // v2.5 okno „Setupy – wyniki z testów”: ten sam stan co baza (arkusz „Baza stref i setupów”) – R po kosztach, przedział 90% (bootstrap po sesjach), kontrola = losowe wejście z tym samym SL/TP
  { const box = $('stWin'); if (box) { box.hidden = !S.stw;
    if (S.stw) { const T = [
        ['Powrót nad VAL dnia, Europa 08–15:30', 'M5; zamknięcie pod rozwijającym się VAL, potem nad; limit long na VAL, SL 0,06 × zakres 5 sesji', 'indeksy: 2R +0,26 (+0,03…+0,52), POC dnia +0,40, 3R +0,42; kontrola −0,04…−0,36; US500 n 8', '97', 'obserwacja', '20.11'],
        ['Powrót nad VAL 60 min z wolumenem i deltą', 'M5; dołek pod VAL 60 min, zamknięcie nad; wolumen > 1,5 × średnia i delta > 0; SL 0,06 × zakres', 'indeksy Europa 1,6R +0,07 (n 15); bez filtra −0,16 (n 725)', '15 / 725', 'bez przewagi', '20.11'],
        ['Jak wyżej, SL pod dołkiem, TP POC dnia / 5,8R', 'SL pod dołkiem świecy sygnału', 'US500 z filtrem 5,8R +1,51 (+0,12…+2,77, n 13); indeksy ≈ 0', '13', 'obserwacja (mała próba)', '20.11'],
        ['Wybicie poprzedniego szczytu / dołka', 'fraktal 2/2, stop na szczycie, SL na dołku, TP 2R / 3R; M5–H4, SPX D1 / W1', 'long −0,1…−0,5 na wszystkich interwałach; short dodatni tylko w spadkowym listopadzie (kontrola tyle samo)', '≈ 15 tys.', 'bez przewagi', '20.11'],
        ['LR / HR na M1 (ZO, SL 1 pkt za zakresem, TP 2R)', 'seria ≥ 2 świec po świecy przeciwnej, zamknięcie za jej korpusem; OCO', 'US500 −0,10 (n 470), US30+DE40 −0,11; przed kosztami ≈ 0; interwały 2–90 min bez przewagi', '917', 'bez przewagi', '20.11'],
        ['LR / HR M1 + struktura M5 i M15 zgodne', 'jak wyżej, tylko gdy ostatnia formacja M5 i M15 w kierunku wejścia', 'US500 +0,01 (n 139); US30+DE40 +0,16 (−0,01…+0,33, n 148); przeciw −0,20…−0,24', '287', 'obserwacja', '20.11'],
        ['Przepływ 0DTE (Option Edge) ≤ −30', 'poziom przepływu instytucjonalnego, odczyty co 5 min', 'opis dnia: korelacja z ruchem od otwarcia 0,71, znak końca = kierunek dnia 18 / 25; nie wyprzedza ceny (w dniu +3,9 pkt lepiej niż średnia dnia)', '25 sesji', 'opis, nie timing', '20.11'],
        ['Limit z VAL wczoraj (Azja), TP 3,2R', 'limit long na VAL D-1, SL 0,22 ATR', 'indeksy −0,20R; TP 12%, SL 71%', '76', 'bez przewagi', '20.11'],
        ['Setup S, H1, okno USA 15:30–17:30', 'dopasowanie sygnału do sesji (partia 1)', '+0,60R poza próbą', '40', 'obserwacja', '20.11'],
        ['Wybicie PDH / PDL ze stopem za poziomem', 'zamknięcie za poziomem w sesji kasowej', '+0,23R (n 117) w próbie; poza próbą 19.11 bez przewagi', '117', 'przewaga w próbie, poza próbą brak', '19.11']];
      const cl = t => /^bez/.test(t) ? 'stb' : /^przewaga/.test(t) ? 'stp' : /^opis/.test(t) ? 'stk' : 'sto';
      $('stWinB').innerHTML = `<table><tr><th>setup</th><th>reguły (zamrożone przed testem)</th><th>wynik (R po kosztach)</th><th>n</th><th>status</th><th>test</th></tr>${T.map(r => `<tr><td style="text-align:left">${r[0]}</td><td style="text-align:left;font-family:inherit;font-size:11.5px">${r[1]}</td><td style="text-align:left;font-family:inherit;font-size:11.5px">${r[2]}</td><td>${r[3]}</td><td style="text-align:left"><span class="st ${cl(r[4])}">${r[4]}</span></td><td>${r[5]}</td></tr>`).join('')}</table><p class="note">Dane: DA Flow 16.10–19.11.2026 (20–25 sesji), M1 US500 24 sesje, US30/DE40 11; SPX dziennie. Przewaga = przedział 90% powyżej zera i powyżej kontroli w obu połówkach. Skrypty: research/partia1, research/lr_hr, research/przeplyw. Pomiar, nie rekomendacja.</p>`;
      $('stWinPx').textContent = `${T.length} setupów`; } } }
  // v2.4 okno „Przepływ instytucjonalny · opcje SPX 0DTE” (Option Edge, 24 strike'y wokół ceny): 100·(Σ wolumen calli·|delta| − Σ wolumen putów·|delta|)/suma, dzienny wolumen narastający,
  // odczyt co 5 min w sesji kasowej. Pokazany w skali terminala Ignaca (0,47·nasz − 7,5; kalibracja 127 dni, korelacja 0,75–0,89 zależnie od godziny), progi ±30. Opis, nie sygnał.
  { const box = $('ofWin'); if (box) { box.hidden = !S.ofw;
    if (S.ofw) {
      window.OFLOW = DS.oflow();   // v2.5: z DS
      const F = (OFLOW.dni || {})[S.day], sc = (OFLOW.meta && OFLOW.meta.skala_ignaca) || [0.47, -7.5], SG = INST === 'VIX' ? -1 : 1;   // v2.7 VIX: przepływ SPX odwrócony (kupno calli SPX = presja w dół na VIX)
      // v2.5 przed 15:30: jeden odczyt 1 DTE z sesji kasowej D-1 (ta sama seria, która od 15:30 jest 0 DTE) – stan z końca D-1, trzymany do otwarcia; dane: OFLOW.dte1[dzień] = {od, t, raw}
      const P1 = (OFLOW.dte1 || {})[S.day], s1 = P1 ? Math.round(SG * (sc[0] * P1.raw + sc[1]) * 10) / 10 : null, z1 = v => v > 20 ? ['var(--buy)', 'przewaga kupujących'] : v < -20 ? ['var(--sell)', 'przewaga sprzedających'] : ['var(--mut)', 'strefa ±20'];
      const pre1 = `<div class="note" style="font-size:12px;padding:6px 10px;border-bottom:1px solid var(--line)" title="Przed otwarciem sesji kasowej Option Edge nie ma odczytów. Pokazujemy jeden odczyt przepływu opcji 1 DTE z końca sesji kasowej poprzedniego dnia – to seria wygasająca dziś, która od 15:30 staje się 0 DTE. Stan z wczoraj, nie z bieżącego poranka; trzymany do 15:30.">Do 15:30: <b>1 DTE z ${P1 ? P1.od.slice(8) + '.' + P1.od.slice(5, 7) + ' ' + P1.t : 'D-1'}</b> (seria wygasająca ${S.day.slice(8)}.${S.day.slice(5, 7)}) → ${P1 ? `<b style="color:${z1(s1)[0]}">${s1}</b> · ${z1(s1)[1]} · surowy ${P1.raw}` : '<span class="mut">brak odczytu 1 DTE dla tej sesji – pobiorę z Option Edge przy podłączonej przeglądarce</span>'} <span class="mut">· stan z wczoraj, nie z rana</span></div>`;
      if (!F) { $('ofWinB').innerHTML = pre1 + '<p class="note" style="padding:8px 4px">Brak odczytów 0 DTE dla tej sesji (Option Edge zapisuje tylko sesję kasową od 15:30; mamy 16.10–19.11). Przepływ dotyczy opcji SPX – najlepiej czytać go przy US500.</p>'; $('ofWinPx').innerHTML = P1 ? `${S.day.slice(8)}.${S.day.slice(5, 7)} · do 15:30: 1 DTE z D-1 = ${s1}` : ''; }
      else {
        const hm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
        const pts = F.v.map((v, i) => ({t: hm(F.t0 + i * F.step), raw: SG * v, s: Math.round(SG * (sc[0] * v + sc[1]) * 10) / 10}));
        const mm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; }, bxs = (D.boxes || []).map(b => [mm(b[0]), b[4]]), px = pts.map(p => { const t = mm(p.t); let best = null, bd = 4; for (const [m, c] of bxs) { const dd = Math.abs(m - t); if (dd < bd) { bd = dd; best = c; } } return best; }), okPx = px.filter(Number.isFinite);
        const W = 940, L = 52, R = 14, Hp = 150, Hf = 190, gap = 26, n = pts.length, xs = i => L + i * (W - L - R) / (n - 1);
        let g = '';
        // panel ceny (instrument z wykresu, zamknięcia M5)
        if (okPx.length > 1) { const lo = Math.min(...okPx), hi = Math.max(...okPx), yp = v => 8 + (hi - v) / ((hi - lo) || 1) * (Hp - 16);
          g += `<text x="${L}" y="12" font-size="10.5" fill="var(--ink)">Cena ${INST} (zamknięcia M5)</text><text x="4" y="${yp(hi) + 4}" font-size="10" fill="var(--mut)">${PXF(hi)}</text><text x="4" y="${yp(lo) + 4}" font-size="10" fill="var(--mut)">${PXF(lo)}</text>`;
          let d = ''; px.forEach((v, i) => { if (Number.isFinite(v)) d += (d ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + yp(v).toFixed(1); }); g += `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="1.5"/>`; }
        else g += `<text x="${L}" y="40" font-size="10" fill="var(--mut)">Brak świec ${INST} w godzinach sesji kasowej</text>`;
        // panel przepływu
        const y0 = Hp + gap + 18, yf = v => y0 + (100 - v) / 200 * Hf;
        g += `<rect x="${L}" y="${yf(20)}" width="${W - L - R}" height="${yf(-20) - yf(20)}" fill="var(--mut)" opacity=".08"/>`;
        for (const lv of [100, 60, 30, 20, 0, -20, -30, -60, -100]) g += `<line x1="${L}" x2="${W - R}" y1="${yf(lv)}" y2="${yf(lv)}" stroke="var(--line)" ${Math.abs(lv) === 30 ? 'stroke-dasharray="4 3" stroke="var(--poc)"' : ''} stroke-width="1"/><text x="4" y="${yf(lv) + 4}" font-size="10" fill="var(--mut)">${lv}</text>`;
        let dS = '', dR = ''; pts.forEach((p, i) => { dS += (i ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + yf(Math.max(-100, Math.min(100, p.s))).toFixed(1); dR += (i ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + yf(Math.max(-100, Math.min(100, p.raw))).toFixed(1); });
        // kolor wg strefy: zielony powyżej +20, czerwony poniżej −20, szary w strefie ±20 (odcinki dzielone w punktach przejścia przez ±20)
        const signPath = (key, w, dash, op) => { const P = {up: '', dn: '', mid: ''}, zone = v => v > 20 ? 'up' : v < -20 ? 'dn' : 'mid';
          for (let i = 1; i < n; i++) { const a0 = Math.max(-100, Math.min(100, pts[i - 1][key])), a1 = Math.max(-100, Math.min(100, pts[i][key])), x0 = xs(i - 1), x1 = xs(i);
            const cuts = [0, 1]; for (const T of [-20, 20]) if ((a0 - T) * (a1 - T) < 0) cuts.push((T - a0) / (a1 - a0)); cuts.sort((p, q) => p - q);
            for (let k = 1; k < cuts.length; k++) { const fa = cuts[k - 1], fb = cuts[k], va = a0 + (a1 - a0) * fa, vb = a0 + (a1 - a0) * fb, xa = x0 + (x1 - x0) * fa, xb = x0 + (x1 - x0) * fb;
              P[zone((va + vb) / 2)] += `M${xa.toFixed(1)} ${yf(va).toFixed(1)}L${xb.toFixed(1)} ${yf(vb).toFixed(1)}`; } }
          const st = `fill="none" stroke-width="${w}" opacity="${op}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}`;
          return `<path d="${P.mid}" stroke="var(--mut)" ${st}/><path d="${P.up}" stroke="var(--buy)" ${st}/><path d="${P.dn}" stroke="var(--sell)" ${st}/>`; };
        g += signPath('raw', 1.3, '5 3', .85) + signPath('s', 2.6, '', 1);
        // legenda i podpisy linii
        { const lx = L + 6, ly = y0 - 20; g += `<rect x="${lx - 4}" y="${ly - 2}" width="640" height="18" rx="3" fill="var(--panel)" opacity=".9"/>` +
            `<line x1="${lx}" x2="${lx + 11}" y1="${ly + 7}" y2="${ly + 7}" stroke="var(--buy)" stroke-width="2.6"/><line x1="${lx + 11}" x2="${lx + 22}" y1="${ly + 7}" y2="${ly + 7}" stroke="var(--sell)" stroke-width="2.6"/><text x="${lx + 27}" y="${ly + 11}" font-size="10.5" fill="var(--ink)">Przepływ instytucjonalny (gruba)</text>` +
            `<line x1="${lx + 360}" x2="${lx + 371}" y1="${ly + 7}" y2="${ly + 7}" stroke="var(--buy)" stroke-width="1.3" stroke-dasharray="5 3"/><line x1="${lx + 371}" x2="${lx + 382}" y1="${ly + 7}" y2="${ly + 7}" stroke="var(--sell)" stroke-width="1.3" stroke-dasharray="5 3"/><text x="${lx + 387}" y="${ly + 11}" font-size="10.5" fill="var(--ink)">Surowy wynik Option Edge (przerywana)</text>`;
          const lp = pts[pts.length - 1], yl = v => yf(Math.max(-100, Math.min(100, v)));
          g += `<text x="${W - R - 2}" y="${yl(lp.s) - 5}" text-anchor="end" font-size="10" font-weight="700" fill="${lp.s > 20 ? 'var(--buy)' : lp.s < -20 ? 'var(--sell)' : 'var(--mut)'}">instytucjonalny ${lp.s}</text><text x="${W - R - 2}" y="${yl(lp.raw) + 13}" text-anchor="end" font-size="10" fill="${lp.raw > 20 ? 'var(--buy)' : lp.raw < -20 ? 'var(--sell)' : 'var(--mut)'}">surowy ${lp.raw}</text>` +
            `<text x="${L + 4}" y="${yf(30) - 3}" font-size="9.5" fill="var(--poc)">próg +30</text><text x="${L + 4}" y="${yf(-30) - 3}" font-size="9.5" fill="var(--poc)">próg −30</text>`; }
        pts.forEach((p, i) => { if (i % 12 === 0) g += `<text x="${xs(i) - 14}" y="${y0 + Hf + 14}" font-size="10" fill="var(--mut)">${p.t}</text>`; });
        g += `<rect x="${L}" y="0" width="${W - L - R}" height="${y0 + Hf}" fill="transparent" id="ofHit"/>` + `<line id="ofX" pointer-events="none" x1="0" x2="0" y1="0" y2="${y0 + Hf}" stroke="var(--ink)" stroke-width="1" opacity="0"/>`;
        const last = pts[pts.length - 1], below = pts.filter(p => p.s <= -30).length, above = pts.filter(p => p.s >= 30).length;
        // v2.5 reżim dnia: udział odczytów w strefach (od 15:50), średnia i miejsce wśród wszystkich sesji z danymi
        const P20 = pts.slice(1), shr = f => P20.length ? Math.round(P20.filter(f).length / P20.length * 100) : 0, mean = P20.length ? P20.reduce((a, p) => a + p.s, 0) / P20.length : 0;
        const allM = Object.entries(OFLOW.dni || {}).map(([d, f]) => { const v = f.v.slice(f.od1545 ? 1 : 4).map(x => SG * (sc[0] * x + sc[1])); return [d, v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0]; }).sort((a, b) => a[1] - b[1]);
        const rank = allM.findIndex(q => q[0] === S.day) + 1, regime = mean <= -20 ? ['dzień przewagi sprzedających', 'var(--sell)'] : mean >= 20 ? ['dzień przewagi kupujących', 'var(--buy)'] : ['dzień mieszany', 'var(--mut)'];
        const regHtml = `<div class="note" style="font-size:12px;padding:6px 10px;border-bottom:1px solid var(--line)"><b style="color:${regime[1]}">${regime[0]}</b> · średni przepływ ${mean.toFixed(1).replace('.', ',')} (${rank}. od dołu z ${allM.length} sesji) · czas pod −30: <b>${shr(p => p.s <= -30)}%</b>, nad +30: <b>${shr(p => p.s >= 30)}%</b>, w ±20: ${shr(p => Math.abs(p.s) <= 20)}% <span title="Test 20.11 na 25 sesjach (research/przeplyw): poziom przepływu vs ruch od otwarcia – korelacja 0,71 (dodatnia w 24/25 dniach), znak na koniec = kierunek dnia w 18/25; zmiany przepływu nie wyprzedzają ceny (korelacja zmian 5 min ≈ 0), a po odczycie ≤ −30 cena w kolejnych 60 min wypada lepiej niż średnia tego dnia (+3,9 pkt)."> · <u>opis dnia, nie timing</u></span></div>`;
        $('ofWinB').innerHTML = pre1 + (SG < 0 ? '<div class="note" style="font-size:12px;padding:6px 10px;border-bottom:1px solid var(--line)"><b>Widok VIX: przepływ opcji SPX odwrócony (× −1)</b> – przewaga kupujących SPX pokazana jako presja w dół na VIX (czerwony), przewaga sprzedających SPX jako presja w górę (zielony). Progi ±30 i ±20 bez zmian.</div>' : '') + regHtml + `<svg viewBox="0 0 ${W} ${y0 + Hf + 20}" width="100%" style="display:block">${g}</svg><div id="ofTip" class="note" style="min-height:1.4em"></div>` +
          `<p class="note">Kolory: zielony powyżej +20, czerwony poniżej −20, szary w strefie ±20. Odczyty co 5 min, ${pts[0].t}–${last.t} PL. Pod −30: ${below} odczytów, nad +30: ${above}. Option Edge odświeża dane od 15:45 PL – wcześniejsze odczyty to jeszcze stan z poprzedniej sesji, więc ich nie pokazujemy; pierwsze odczyty po 15:45 mało wiarygodne (dzienny wolumen dopiero się zbiera). Źródło: Option Edge (ttechou.com). Opis, nie sygnał.</p>`;
        $('ofWinPx').innerHTML = `${S.day.slice(8)}.${S.day.slice(5, 7)} · koniec ${last.s} · <span style="color:${regime[1]}">${regime[0]}</span>`;
        const hit = $('ofHit'), xl = $('ofX'), tip = $('ofTip'), svg = hit && hit.ownerSVGElement;
        if (hit) { hit.onmousemove = ev => { const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, i = Math.max(0, Math.min(n - 1, Math.round((x - L) / ((W - L - R) / (n - 1))))), p = pts[i]; xl.setAttribute('x1', xs(i)); xl.setAttribute('x2', xs(i)); xl.setAttribute('opacity', .5); tip.textContent = `${p.t} PL · przepływ ${p.s} (surowy ${p.raw})` + (Number.isFinite(px[i]) ? ` · ${INST} ${PXF(px[i])}` : ''); }; hit.onmouseleave = () => { xl.setAttribute('opacity', 0); tip.textContent = ''; }; }
      }
    } } }
  // v2.9 okno „Duzi gracze” (ES z NinjaTradera, ticki CME; definicje v1 zamrożone 21.11.2026 – hipoteza, bez testu przewagi):
  // zlecenie agresywne = transakcje tej samej strony w tej samej milisekundzie; duże = ≥ N kontraktów (50 / 100 / 200).
  // BTD = (kupno dużych − sprzedaż dużych) w oknie W min / cały wolumen okna · 100; z = względem tych samych minut z innych sesji w danych.
  // Absorpcja: w minucie duzi sprzedali ≥ 2N netto, a cena (zamknięcie następnej minuty − otwarcie minuty) spadła o ≤ 2 ticki → ▲ (ktoś kupował pasywnie); lustrzanie ▼.
  // Rozjazd: delta skumulowana dużych zleceń vs reszty transakcji (kontrakty, od 23:00).
  const bgwDraw = () => { const box = $('bgwWin'); if (box) { box.hidden = !S.bgw;
    if (S.bgw) { const B = $('bgwWinB'), PX = $('bgwWinPx');
      if (!/^ESNT/.test(INST)) { B.innerHTML = '<p class="note" style="padding:10px">Okno działa na danych z ticków CME – wybierz instrument <b>ES · NinjaTrader ticki</b> (lub wersję z zegarem Capital). Dla US500 i ES z DA nie ma prawdziwych transakcji.</p>'; PX.textContent = ''; }
      else if (window.BIGD === undefined) { window.BIGD = null; B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie zleceń…</p>'; fetch('data/ESNT_big.json').then(r => r.json()).then(j => { window.BIGD = j; render(true); }).catch(() => { window.BIGD = {}; render(true); }); }
      else if (!window.BIGD) B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie zleceń…</p>';
      else if (!window.BIGD[S.day]) { B.innerHTML = `<p class="note" style="padding:10px">Brak ticków ES dla sesji ${S.day} (mamy: ${Object.keys(window.BIGD).join(', ')}).</p>`; PX.textContent = ''; }
      else { const BD = window.BIGD[S.day], N = +(S.bgN || 100), Wm = +(S.bgW || 30), ki = {50: 7, 100: 9, 200: 11}[N] || 9, SH = INST === 'ESNTC' ? -1 : 0;
        const mm = s => { const [h, m] = s.split(':').map(Number); return ((h - 23 + 24) % 24) * 60 + m; };
        const lc = cols[cols.length - 1], lastIdx = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx), lb = D.boxes[lastIdx], tCut = lb ? mm(lb[0]) + 4 - SH : 1e9;
        let R = BD.m.map(r => ({t: r[0], k: mm(r[0]) + SH, O: r[1], H: r[2], L: r[3], C: r[4], ba: r[5], sa: r[6], bb: r[ki], sb: r[ki + 1]})).filter(r => r.k - SH <= tCut && (S.rng !== 'rth' || (r.k >= 990 && r.k < 1380)));
        let O = BD.o.filter(o => o[2] >= N).map(o => ({t: o[0], k: mm(o[0].slice(0, 5)) + SH + (+o[0].slice(6)) / 60, p: o[1], v: o[2], s: o[3]})).filter(o => o.k - SH <= tCut + 1 && (S.rng !== 'rth' || (o.k >= 990 && o.k < 1380)));
        if (R.length < 5) { B.innerHTML = '<p class="note" style="padding:10px">Za mało minut w widoku.</p>'; PX.textContent = ''; }
        else { // normy BTD z innych sesji (te same minuty)
          const btdOf = (rows, i) => { let bb = 0, sb = 0, vv = 0; for (let j = Math.max(0, i - Wm + 1); j <= i; j++) { bb += rows[j].bb; sb += rows[j].sb; vv += rows[j].ba + rows[j].sa; } return vv ? 100 * (bb - sb) / vv : 0; };
          const norm = {}; for (const [dk, X] of Object.entries(window.BIGD)) { if (dk === S.day) continue; const rr = X.m.map(r => ({k: mm(r[0]), ba: r[5], sa: r[6], bb: r[ki], sb: r[ki + 1]})); rr.forEach((r, i) => { (norm[r.k] = norm[r.k] || []).push(btdOf(rr, i)); }); }
          let cb = 0, cs = 0;
          R.forEach((r, i) => { r.btd = btdOf(R, i); const nv = norm[r.k - SH] || []; if (nv.length >= 3) { const mu = nv.reduce((a, x) => a + x, 0) / nv.length, sd = Math.sqrt(nv.reduce((a, x) => a + (x - mu) ** 2, 0) / nv.length) || 1; r.z = (r.btd - mu) / sd; }
            cb += r.bb - r.sb; cs += (r.ba - r.bb) - (r.sa - r.sb); r.cb = cb; r.cs = cs;
            const nx = R[i + 1], dp = ((nx ? nx.C : r.C) - r.O) / 0.25, net = r.bb - r.sb; r.abs = net <= -2 * N && dp >= -2 ? 1 : net >= 2 * N && dp <= 2 ? -1 : 0; });
          // v2.9 przybliżenie: kółko myszy (wokół kursora), przeciąganie = przesuwanie, dwuklik / „całość” = cały zakres
          const zkey = S.day + INST + S.rng + N + Wm, RA = R, kA0 = R[0].k, kA1 = R[R.length - 1].k + 1; let Z = window.BGZ && window.BGZ.key === zkey ? window.BGZ : null;
          if (Z) { const Rz = R.filter(r => r.k + 1 > Z.k0 && r.k < Z.k1); if (Rz.length >= 3) { R = Rz; O = O.filter(o => o.k >= Z.k0 && o.k <= Z.k1); } else Z = null; }
          const W = 1000, L = 56, Rm = 96, n = R.length, x0 = Z ? Z.k0 : R[0].k, x1 = Z ? Z.k1 : R[n - 1].k + 1, xs = k => L + (k - x0) / ((x1 - x0) || 1) * (W - L - Rm), top = 16, Hp = 280;
          const lo = Math.min(...R.map(r => r.L)), hi = Math.max(...R.map(r => r.H)), pad = (hi - lo) * .04 + .5, yp = v => top + (hi + pad - v) / ((hi - lo + 2 * pad) || 1) * Hp;
          const vmax = Math.max(N * 4, ...O.map(o => o.v)), rad = v => 2 + 13 * Math.sqrt(v / vmax);
          let g = '';
          if (S.rng !== 'rth') { const a = xs(Math.max(990, x0)), b = xs(Math.min(1380, x1)); if (b > a) g += `<rect x="${a}" y="${top}" width="${b - a}" height="${Hp}" fill="var(--line)" opacity=".25"/>`; }
          { let d = ''; R.forEach((r, i) => d += (i ? 'L' : 'M') + xs(r.k + .5).toFixed(1) + ' ' + yp(r.C).toFixed(1)); g += `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="1" opacity=".8"/>`; }
          O.slice().sort((a, b) => b.v - a.v).forEach(o => g += `<circle cx="${xs(o.k).toFixed(1)}" cy="${yp(o.p).toFixed(1)}" r="${rad(o.v).toFixed(1)}" fill="${o.s > 0 ? 'var(--buy)' : 'var(--sell)'}" fill-opacity=".45" stroke="var(--bg)" stroke-width=".6"><title>${o.t} · ${o.s > 0 ? 'kupno po ask' : 'sprzedaż po bid'} ${o.v} kontr. · ${PXF(o.p)}</title></circle>`);
          O.slice().sort((a, b) => b.v - a.v).slice(0, 6).forEach(o => g += `<text x="${xs(o.k) + rad(o.v) + 2}" y="${yp(o.p) + 3}" font-size="9.5" font-weight="700" fill="${o.s > 0 ? 'var(--buy)' : 'var(--sell)'}">${o.v}</text>`);
          R.forEach(r => { if (r.abs > 0) g += `<text x="${xs(r.k + .5)}" y="${yp(r.L) + 13}" text-anchor="middle" font-size="11" fill="var(--buy)">▲</text>`; if (r.abs < 0) g += `<text x="${xs(r.k + .5)}" y="${yp(r.H) - 4}" text-anchor="middle" font-size="11" fill="var(--sell)">▼</text>`; });
          const lb5 = D.boxes.filter(Boolean).slice(-1)[0]; if (lb5) for (const [v, lab, ds] of [[lb5[5], 'VAH', '6 4'], [lb5[6], 'POC', ''], [lb5[7], 'VAL', '6 4']]) if (v > lo - pad && v < hi + pad) g += `<line x1="${L}" x2="${W - Rm}" y1="${yp(v)}" y2="${yp(v)}" stroke="var(--poc)" stroke-width="1" stroke-dasharray="${ds}"/><text x="${W - Rm + 3}" y="${yp(v) + 3.5}" font-size="10" fill="var(--poc)">${lab} ${PXF(v)}</text>`;
          for (const v of [hi, (hi + lo) / 2, lo]) g += `<text x="4" y="${yp(v) + 4}" font-size="10" fill="var(--mut)">${PXF(v)}</text>`;
          // BTD
          const y1 = top + Hp + 14, h1 = 84, bm = Math.max(3, ...R.map(r => Math.abs(r.btd))), yb = v => y1 + h1 / 2 - v / bm * h1 / 2;
          g += `<line x1="${L}" x2="${W - Rm}" y1="${yb(0)}" y2="${yb(0)}" stroke="var(--line)"/>`;
          { let dp_ = `M${xs(R[0].k + .5)} ${yb(0)}`; R.forEach(r => dp_ += `L${xs(r.k + .5).toFixed(1)} ${yb(r.btd).toFixed(1)}`); dp_ += `L${xs(R[n - 1].k + .5)} ${yb(0)}Z`;
            g += `<clipPath id="bgcU"><rect x="0" y="0" width="${W}" height="${yb(0)}"/></clipPath><clipPath id="bgcD"><rect x="0" y="${yb(0)}" width="${W}" height="${h1}"/></clipPath><path d="${dp_}" fill="var(--buy)" opacity=".45" clip-path="url(#bgcU)"/><path d="${dp_}" fill="var(--sell)" opacity=".45" clip-path="url(#bgcD)"/>`; }
          R.forEach(r => { if (r.z != null && Math.abs(r.z) >= 2) g += `<circle cx="${xs(r.k + .5)}" cy="${yb(r.btd)}" r="1.6" fill="var(--ink)"/>`; });
          g += `<text x="${L - 4}" y="${y1 + 9}" text-anchor="end" font-size="9.5" fill="var(--mut)">BTD</text><text x="${W - Rm + 3}" y="${yb(bm) + 9}" font-size="9.5" fill="var(--mut)">+${bm.toFixed(0)}%</text><text x="${W - Rm + 3}" y="${yb(-bm)}" font-size="9.5" fill="var(--mut)">−${bm.toFixed(0)}%</text>`;
          // rozjazd
          const y2 = y1 + h1 + 14, h2 = 84, cmx = Math.max(10, ...R.flatMap(r => [Math.abs(r.cb), Math.abs(r.cs)])), yc = v => y2 + h2 / 2 - v / cmx * h2 / 2;
          g += `<line x1="${L}" x2="${W - Rm}" y1="${yc(0)}" y2="${yc(0)}" stroke="var(--line)"/>`;
          for (const [f, col, lab] of [[r => r.cb, 'var(--poc)', 'duzi'], [r => r.cs, 'var(--mut)', 'reszta']]) { let d = ''; R.forEach((r, i) => d += (i ? 'L' : 'M') + xs(r.k + .5).toFixed(1) + ' ' + yc(f(r)).toFixed(1)); g += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${lab === 'duzi' ? 2 : 1.4}"/><text x="${W - Rm + 3}" y="${yc(f(R[n - 1])) + 3.5}" font-size="10" fill="${col}" font-weight="700">${lab} ${f(R[n - 1]) >= 0 ? '+' : ''}${f(R[n - 1]).toLocaleString('pl-PL')}</text>`; }
          g += `<text x="${L - 4}" y="${y2 + 9}" text-anchor="end" font-size="9.5" fill="var(--mut)">CVD</text>`;
          for (let h = Math.ceil(x0 / 60); h * 60 <= x1; h++) { const k = h * 60; if (k >= x0) { const lab = String((h + 23) % 24).padStart(2, '0') + ':00'; if ((x1 - x0) < 600 || h % 2 === 0) g += `<text x="${xs(k) - 12}" y="${y2 + h2 + 13}" font-size="10" fill="var(--mut)">${lab}</text>`; } }
          g += `<rect id="bgHit" x="${L}" y="0" width="${W - L - Rm}" height="${y2 + h2}" fill="transparent"/><line id="bgX" pointer-events="none" x1="0" x2="0" y1="${top}" y2="${y2 + h2}" stroke="var(--ink)" opacity="0"/>`;
          const last = R[n - 1], nb = O.filter(o => o.s > 0), ns = O.filter(o => o.s < 0), sum = a => a.reduce((x, o) => x + o.v, 0), nA = R.filter(r => r.abs).length;
          const seg = (key, vals, cur) => `<span class="seg">${vals.map(v => `<button data-bg="${key}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${v}</button>`).join('')}</span>`;
          const hm = k => { const m = Math.round(k - SH); return String((Math.floor(m / 60) + 23) % 24).padStart(2, '0') + ':' + String(((m % 60) + 60) % 60).padStart(2, '0'); };
          B.innerHTML = `<div class="note" style="display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:6px 10px">próg ${seg('bgN', [50, 100, 200], N)} kontr. · okno BTD ${seg('bgW', [15, 30, 60], Wm)} min · przybliżenie <span class="seg"><button data-bz="in" title="Przybliż (lub kółko myszy na wykresie)">+</button><button data-bz="out" title="Oddal">−</button><button data-bz="all" aria-pressed="${!Z}" title="Cały zakres (lub dwuklik na wykresie)">całość</button></span>${Z ? ` <b>${hm(x0)}–${hm(x1)}</b> <span class="mut">(przeciągnij, aby przesunąć)</span>` : ' <span class="mut">kółko myszy = przybliż, przeciągnij = przesuń</span>'}</div>`
            + `<div class="note" style="font-size:12.5px;padding:2px 10px 6px;border-bottom:1px solid var(--line)"><b>${last.t}${SH ? ' (zegar Capital)' : ''}:</b> BTD ${last.btd >= 0 ? '+' : '−'}${Math.abs(last.btd).toFixed(1).replace('.', ',')}%${last.z != null ? ` (z ${last.z >= 0 ? '+' : '−'}${Math.abs(last.z).toFixed(1).replace('.', ',')})` : ''} · duże zlecenia w widoku: kupno <b style="color:var(--buy)">${nb.length} / ${sum(nb).toLocaleString('pl-PL')}</b>, sprzedaż <b style="color:var(--sell)">${ns.length} / ${sum(ns).toLocaleString('pl-PL')}</b> kontr. · delta skum. duzi ${last.cb >= 0 ? '+' : ''}${last.cb.toLocaleString('pl-PL')} / reszta ${last.cs >= 0 ? '+' : ''}${last.cs.toLocaleString('pl-PL')} · absorpcje ${nA}</div>`
            + `<svg viewBox="0 0 ${W} ${y2 + h2 + 18}" width="100%" style="display:block">${g}</svg><div id="bgTip" class="note" style="min-height:1.4em;padding:0 10px"></div>`
            + `<div class="note" style="display:flex;flex-wrap:wrap;gap:4px 14px;padding:2px 10px"><span><b style="color:var(--buy)">●</b> kupno po ask ≥ ${N}</span><span><b style="color:var(--sell)">●</b> sprzedaż po bid ≥ ${N}</span><span>▲▼ absorpcja (duzi naciskają, cena stoi)</span><span>BTD: saldo dużych w oknie ${Wm} min, % wolumenu; • |z| ≥ 2 vs te same minuty innych sesji</span><span>CVD: <b style="color:var(--poc)">duzi</b> vs <b>reszta</b></span></div>`
            + `<p class="note" style="padding:4px 10px 8px"><b>Hipoteza, bez testu przewagi.</b> Definicje v1 (21.11.2026): zlecenie agresywne = transakcje tej samej strony w tej samej milisekundzie (strona z bid/ask przy transakcji); absorpcja = netto ≥ 2·${N} kontr. dużych w minucie przy ruchu ceny w ich stronę ≤ 2 ticki do końca następnej minuty. Zlecenia z limitem (pasywne) są niewidoczne – absorpcja to ślad po nich. Ticki ES 12-26 z NinjaTradera (dane CME tylko do użytku własnego), sesje ${Object.keys(window.BIGD).map(k => k.slice(8) + '.' + k.slice(5, 7)).join(', ')}. Normy z ${Object.keys(window.BIGD).length - 1} innych sesji – mało, z-score orientacyjny.</p>`;
          PX.textContent = `próg ${N} · ${last.t} · BTD ${last.btd >= 0 ? '+' : '−'}${Math.abs(last.btd).toFixed(0)}%`;
          B.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => { S[b.dataset.bg] = +b.dataset.v; save(); render(true); });
          // przerysowanie tylko tego okna, najwyżej raz na klatkę (kółko myszy wysyła wiele zdarzeń)
          const sched = () => { if (window.BGW_RAF) return; window.BGW_RAF = requestAnimationFrame(() => { window.BGW_RAF = 0; (window.BGW_REDRAW || (() => render(true)))(); }); };
          const curZ = () => window.BGZ && window.BGZ.key === zkey ? [window.BGZ.k0, window.BGZ.k1] : [kA0, kA1];
          const setZ = (a0, a1) => { const w = Math.max(10, Math.min(kA1 - kA0, a1 - a0)); let s0 = Math.max(kA0, Math.min(a0, kA1 - w)); window.BGZ = (w >= kA1 - kA0 - .01) ? null : {key: zkey, k0: s0, k1: s0 + w}; sched(); };
          B.querySelectorAll('[data-bz]').forEach(b => b.onclick = () => { const c = (x0 + x1) / 2, w = x1 - x0; if (b.dataset.bz === 'all') { window.BGZ = null; sched(); } else setZ(c - w * (b.dataset.bz === 'in' ? .3 : .8), c + w * (b.dataset.bz === 'in' ? .3 : .8)); });
          const hit = $('bgHit'), xl = $('bgX'), tip = $('bgTip'), svg = hit && hit.ownerSVGElement;
          if (hit) { hit.onmousemove = ev => { const rc = svg.getBoundingClientRect(), x = (ev.clientX - rc.left) / rc.width * W, k = x0 + (x - L) / (W - L - Rm) * (x1 - x0); let r = R[0]; for (const q of R) if (Math.abs(q.k + .5 - k) < Math.abs(r.k + .5 - k)) r = q;
              xl.setAttribute('x1', xs(r.k + .5)); xl.setAttribute('x2', xs(r.k + .5)); xl.setAttribute('opacity', .45);
              const near = O.filter(o => Math.abs(o.k - (r.k + .5)) <= .5); tip.textContent = `${r.t} · C ${PXF(r.C)} · wolumen ${(r.ba + r.sa).toLocaleString('pl-PL')} (delta ${(r.ba - r.sa).toLocaleString('pl-PL')}) · duzi: kupno ${r.bb}, sprzedaż ${r.sb} · BTD ${r.btd.toFixed(1)}%${r.z != null ? ' (z ' + r.z.toFixed(1) + ')' : ''}${r.abs ? ' · absorpcja ' + (r.abs > 0 ? 'sprzedaży ▲' : 'kupna ▼') : ''}${near.length ? ' · ' + near.map(o => (o.s > 0 ? 'K' : 'S') + o.v + '@' + PXF(o.p)).join(' ') : ''}`; };
            hit.onmouseleave = () => xl.setAttribute('opacity', 0);
            const kAt = ev => { const rc = svg.getBoundingClientRect(); return x0 + ((ev.clientX - rc.left) / rc.width * W - L) / (W - L - Rm) * (x1 - x0); };
            hit.addEventListener('wheel', ev => { ev.preventDefault(); ev.stopPropagation(); const [c0, c1] = curZ(), rc = svg.getBoundingClientRect(), fx = Math.max(0, Math.min(1, ((ev.clientX - rc.left) / rc.width * W - L) / (W - L - Rm))), k = c0 + fx * (c1 - c0);
              const dy = ev.deltaY * (ev.deltaMode === 1 ? 33 : ev.deltaMode === 2 ? 400 : 1), f = Math.exp(Math.max(-1.2, Math.min(1.2, dy * .003))); setZ(k - (k - c0) * f, k + (c1 - k) * f); }, {passive: false});
            hit.ondblclick = () => { window.BGZ = null; sched(); };
            // przeciąganie: przesuwanie na żywo (przerysowanie co klatkę), bez czekania na puszczenie przycisku
            // stan przeciągania poza elementem (okno jest przerysowywane w trakcie), nasłuch na całym dokumencie
            hit.style.cursor = window.BGZ ? 'grab' : 'crosshair';
            hit.onpointerdown = ev => { ev.stopPropagation(); ev.preventDefault(); const [c0, c1] = curZ(); window.BGW_DRAG = {x: ev.clientX, a: c0, b: c1, w: svg.getBoundingClientRect().width}; };
            window.BGW_DMOVE = ev => { const d = window.BGW_DRAG; if (!d || !window.BGZ) return; const dx = ev.clientX - d.x, dk = -dx / d.w * W / (W - L - Rm) * (d.b - d.a); setZ(d.a + dk, d.b + dk); };
            if (!window.BGW_DL) { window.BGW_DL = 1; const doc = box.ownerDocument; const mv = ev => { if (window.BGW_DRAG) window.BGW_DMOVE(ev); }, up = ev => { if (window.BGW_DRAG) { window.BGW_DMOVE(ev); window.BGW_DRAG = null; } };
              for (const t of [window, ...[...POPD].map(d => d.defaultView)]) { t.addEventListener('pointermove', mv); t.addEventListener('pointerup', up); } window.BGW_MV = mv; window.BGW_UP = up; }
            if (box.ownerDocument !== document && !box.ownerDocument.BGW_L) { box.ownerDocument.BGW_L = 1; box.ownerDocument.defaultView.addEventListener('pointermove', window.BGW_MV); box.ownerDocument.defaultView.addEventListener('pointerup', window.BGW_UP); } }
        } } } } }; bgwDraw(); window.BGW_REDRAW = bgwDraw;
  // v2.11 okno „Opcje 3D · OI” (23.11.2026): łańcuchy SPX i VIX z Barcharta (data/oi3d.json), oś X = strike, oś Y = termin (kolejne serie, nie kalendarz), oś Z = OI.
  // Widok 3D (obrót przeciąganiem, kółko = przybliżenie, podgląd po najechaniu) albo mapa cieplna. Miara: call w górę / put w dół, tylko call, tylko put, netto C−P.
  // Skala: liczba kontraktów albo % OI danej serii (porównuje kształt rozkładu między krótkimi i długimi terminami).
  { const box = $('o3wWin'); if (box) { box.hidden = !S.o3w;
    if (S.o3w) { const B = $('o3wWinB'), PX = $('o3wWinPx');
      if (window.O3D === undefined) { window.O3D = null; B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie łańcuchów…</p>'; fetch('data/oi3d.json').then(r => r.json()).then(j => { window.O3D = j; render(true); }).catch(() => { window.O3D = {err: 1}; render(true); }); }
      else if (!window.O3D) B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie łańcuchów…</p>';
      else if (window.O3D.err) B.innerHTML = '<p class="note" style="padding:10px">Brak pliku z łańcuchami opcji.</p>';
      else { const O = window.O3D, ins = O.VIX ? (S.o3i || 'SPX') : 'SPX', ms = S.o3m || 'cp', sc = S.o3s || 'abs', vw = S.o3v || '3d';
        const R = window.O3R = window.O3R || {yaw: -0.65, pitch: 0.55, zoom: 1};
        const dmy = d => d.slice(8) + '.' + d.slice(5, 7) + '.' + d.slice(2, 4), fmt = v => Math.round(v).toLocaleString('pl-PL');
        const seg = (key, cur, opts) => '<span class="seg">' + opts.map(([v, l]) => `<button data-${key}="${v}" aria-pressed="${v === cur}">${l}</button>`).join('') + '</span>';
        PX.textContent = `stan ${O.asof} · SPX ${O.spot.SPX.toFixed(2)} · VIX ${O.spot.VIX == null ? 'brak danych' : O.spot.VIX.toFixed(2)}`;
        B.innerHTML = `<div class="o3f">${seg('o3i', ins, O.VIX ? [['SPX', 'SPX'], ['VIX', 'VIX'], ['B', 'razem']] : [['SPX', 'SPX']])}${seg('o3v', vw, [['3d', '3D'], ['hm', 'mapa cieplna']])}${seg('o3m', ms, [['cp', 'call ↑ / put ↓'], ['c', 'call'], ['p', 'put'], ['net', 'netto C−P']])}${seg('o3s', sc, [['abs', 'kontrakty'], ['rel', '% serii']])}<button class="cbtn" id="o3Rst" title="Domyślny kąt i przybliżenie">reset widoku</button></div><div id="o3Box" style="position:relative"><canvas id="o3Cv" style="display:block;width:100%;cursor:grab;touch-action:none"></canvas><div id="o3Tip" class="o3tip" hidden></div></div><div id="o3Sum"></div><p class="note" style="padding:2px 12px 8px">${O.nota ? O.nota : 'OI z Barcharta (otwarte pozycje na koniec poprzedniej sesji, dzisiejsze zmiany pojawią się jutro). SPX zebrany w kubełki po 50 pkt, VIX po strike\'ach.'} Oś terminów to kolejne serie, nie odstępy kalendarzowe. Linia przerywana = bieżąca cena.</p>`;
        B.querySelectorAll('[data-o3i],[data-o3v],[data-o3m],[data-o3s]').forEach(b => b.onclick = () => { for (const k of ['o3i', 'o3v', 'o3m', 'o3s']) if (b.dataset[k] !== undefined) S[k] = b.dataset[k]; save(); render(true); });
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
  drawFgwWin();
  // v2.8 okno stref – zakładki „Intraday M5 / Dzienny” i widok dzienny (definicje dzienne v1, 21.11.2026; hipoteza – bez testu przewagi):
  // A (C − MA20)/ATR14 ≤ −1,5 / ≥ +1,5; B RSI14 (Wilder) ≤ 30 / ≥ 70; C średni przepływ 0DTE dnia (Option Edge, skala Ignaca, od 15:45) ≤ −20 / ≥ +20;
  // D PCR wolumenu 0DTE w górnych / dolnych 20% historii do tego dnia (min. 10 sesji). C i D tylko indeksy USA, dla VIX odwrotnie. Dni: historia DN (dhist) + doby DA Flow (bieżąca do świecy w widoku).
  const szwTabs = B => { const t = S.szwT === 'd' ? 'd' : 'i'; B.insertAdjacentHTML('afterbegin', `<div style="padding:6px 10px 0"><div class="seg"><button data-szt="i" aria-pressed="${t === 'i'}">Intraday M5</button><button data-szt="d" aria-pressed="${t === 'd'}">Dzienny</button></div></div>`);
    B.querySelectorAll('[data-szt]').forEach(b => b.onclick = () => { S.szwT = b.dataset.szt; save(); render(true); }); };
  const szwDaily = (B, PX) => {
    if (!window.DHIST) { try { window.DHIST = JSON.parse(document.getElementById('dhist').textContent); } catch (e) { window.DHIST = {}; } }
    const lc = cols[cols.length - 1], lastIdx = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx);
    const daDays = Object.keys(DATA).filter(k => k <= S.day).sort(), daSet = new Set(daDays), dd = [];
    for (const k of daDays) { const P = DATA[k]; if (!P || !P.boxes) continue; const bx = P.boxes.filter((b, i) => b && (k !== S.day || i <= lastIdx)); if (!bx.length) continue; dd.push({k, o: bx[0][1], h: Math.max(...bx.map(b => b[2])), l: Math.min(...bx.map(b => b[3])), c: bx[bx.length - 1][4]}); }
    const old = (DHIST[INST] || []).filter(r => r[0] < (daDays[0] || '9') && !daSet.has(r[0])).map(r => ({k: r[0], o: r[1], h: r[2], l: r[3], c: r[4]}));
    const R = [...old, ...dd]; const n0 = R.length;
    if (n0 < 16) { B.innerHTML = '<p class="note" style="padding:8px 10px">Za krótka historia dzienna dla tego instrumentu (potrzeba co najmniej 16 sesji).</p>'; PX.textContent = ''; return; }
    const EQ = ['US500', 'ES', 'ESNT', 'ESNTC', 'SPY', 'US100', 'US30', 'VIX'].includes(INST), INV = INST === 'VIX' ? -1 : 1, OF = DS.oflow(), sc = (OF.meta && OF.meta.skala_ignaca) || [0.47, -7.5];
    let au = null, ad = null, hist = [];
    R.forEach((r, i) => { const p = R[i - 1]; r.tr = p ? Math.max(r.h - r.l, Math.abs(r.h - p.c), Math.abs(r.l - p.c)) : r.h - r.l;
      if (i >= 13) r.atr = R.slice(i - 13, i + 1).reduce((a, x) => a + x.tr, 0) / 14; if (i >= 19) r.ma = R.slice(i - 19, i + 1).reduce((a, x) => a + x.c, 0) / 20;
      if (p) { const ch = r.c - p.c, u = Math.max(ch, 0), dn = Math.max(-ch, 0); if (i <= 14) { au = (au || 0) + u / 14; ad = (ad || 0) + dn / 14; } else { au = (au * 13 + u) / 14; ad = (ad * 13 + dn) / 14; } if (i >= 14) r.rsi = ad === 0 ? 100 : 100 - 100 / (1 + au / ad); }
      r.ext = r.atr && r.ma ? (r.c - r.ma) / r.atr : null;
      const f = EQ ? (OF.dni || {})[r.k] : null; if (f) { const v = f.v.slice(f.od1545 ? 1 : 4); r.flow = v.length ? INV * v.reduce((a, x) => a + sc[0] * x + sc[1], 0) / v.length : null; }
      const pc = EQ ? (OF.pcrh || {})[r.k] : null; if (pc && pc.d0 && pc.d0[0]) { r.pcr = pc.d0[1] / pc.d0[0]; hist.push(r.pcr); if (hist.length >= 10) r.pk = hist.filter(x => x <= r.pcr).length / hist.length; }
      const cA = r.ext == null ? 0 : r.ext <= -1.5 ? 1 : r.ext >= 1.5 ? -1 : 0, cB = r.rsi == null ? 0 : r.rsi <= 30 ? 1 : r.rsi >= 70 ? -1 : 0, cC = r.flow == null ? 0 : r.flow <= -20 ? 1 : r.flow >= 20 ? -1 : 0, cD = r.pk == null ? 0 : INV * (r.pk >= .8 ? 1 : r.pk <= .2 ? -1 : 0);
      r.c4 = [cA, cB, cC, cD]; r.os = r.c4.filter(x => x > 0).length; r.ob = r.c4.filter(x => x < 0).length; });
    const V = R.slice(-60), n = V.length, W = 1000, L = 56, Rm = 100, cw = (W - L - Rm) / n, xs = k => L + (k + .5) * cw, top = 18, Hp = 260;
    const vals = V.flatMap(r => [r.h, r.l].concat(r.ma && r.atr ? [r.ma + 1.6 * r.atr, r.ma - 1.6 * r.atr] : [])), lo = Math.min(...vals), hi = Math.max(...vals), yp = v => top + (hi - v) / ((hi - lo) || 1) * Hp;
    let g = '';
    V.forEach((r, k) => { if (r.os >= 2) g += `<rect x="${(xs(k) - cw / 2).toFixed(1)}" y="${top}" width="${cw.toFixed(1)}" height="${Hp}" fill="var(--buy)" opacity="${(.07 + .07 * (r.os - 2)).toFixed(2)}"/>`; if (r.ob >= 2) g += `<rect x="${(xs(k) - cw / 2).toFixed(1)}" y="${top}" width="${cw.toFixed(1)}" height="${Hp}" fill="var(--sell)" opacity="${(.07 + .07 * (r.ob - 2)).toFixed(2)}"/>`; });
    const pth = f => { let d = '', on = false; V.forEach((r, k) => { const v = f(r); if (v == null || !isFinite(v)) { on = false; return; } d += (on ? 'L' : 'M') + xs(k).toFixed(1) + ' ' + yp(Math.max(lo, Math.min(hi, v))).toFixed(1); on = true; }); return d; };
    for (const [kk, st] of [[1.5, '5 3'], [-1.5, '5 3'], [2.5, '2 3'], [-2.5, '2 3']]) g += `<path d="${pth(r => r.ma && r.atr ? r.ma + kk * r.atr : null)}" fill="none" stroke="${kk > 0 ? 'var(--sell)' : 'var(--buy)'}" stroke-width="1.1" stroke-dasharray="${st}" opacity=".85"/>`;
    g += `<path d="${pth(r => r.ma)}" fill="none" stroke="var(--vwap)" stroke-width="2"/>`;
    V.forEach((r, k) => { const x = xs(k); g += `<line x1="${x}" x2="${x}" y1="${yp(r.h)}" y2="${yp(r.l)}" stroke="var(--ink)" stroke-width=".9" opacity=".6"/><rect x="${(x - cw * .32).toFixed(1)}" y="${Math.min(yp(r.o), yp(r.c)).toFixed(1)}" width="${(cw * .64).toFixed(1)}" height="${Math.max(Math.abs(yp(r.o) - yp(r.c)), .8).toFixed(1)}" fill="${r.c >= r.o ? 'var(--buy)' : 'var(--sell)'}" opacity=".88"/>`; });
    for (const v of [hi, (hi + lo) / 2, lo]) g += `<text x="4" y="${yp(v) + 4}" font-size="10" fill="var(--mut)">${PXF(v)}</text>`;
    const lr = V[n - 1]; if (lr.ma) g += `<text x="${W - Rm + 3}" y="${yp(lr.ma) + 3.5}" font-size="10" fill="var(--vwap)" font-weight="700">MA20</text>`; if (lr.atr && lr.ma) for (const kk of [1.5, -1.5]) g += `<text x="${W - Rm + 3}" y="${yp(lr.ma + kk * lr.atr) + 3.5}" font-size="10" fill="${kk > 0 ? 'var(--sell)' : 'var(--buy)'}">${kk > 0 ? '+' : '−'}1,5 ATR</text>`;
    // RSI
    const yr0 = top + Hp + 14, hr = 70, yr = v => yr0 + (90 - Math.max(10, Math.min(90, v))) / 80 * hr;
    g += `<rect x="${L}" y="${yr(70)}" width="${W - L - Rm}" height="${yr(30) - yr(70)}" fill="var(--line)" opacity=".25"/>`;
    for (const lv of [70, 30]) g += `<line x1="${L}" x2="${W - Rm}" y1="${yr(lv)}" y2="${yr(lv)}" stroke="${lv > 50 ? 'var(--sell)' : 'var(--buy)'}" stroke-dasharray="4 3"/><text x="${L - 4}" y="${yr(lv) + 3.5}" text-anchor="end" font-size="9.5" fill="var(--mut)">${lv}</text>`;
    { let d = '', on = false; V.forEach((r, k) => { if (r.rsi == null) { on = false; return; } d += (on ? 'L' : 'M') + xs(k).toFixed(1) + ' ' + yr(r.rsi).toFixed(1); on = true; }); g += `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="1.5"/><text x="${W - Rm + 3}" y="${yr0 + 10}" font-size="10" fill="var(--mut)">RSI 14${lr.rsi != null ? ' ' + lr.rsi.toFixed(0) : ''}</text>`; }
    // składniki + suma
    const y0 = yr0 + hr + 12, rh = 13; ['A', 'B', 'C', 'D'].forEach((lb, j) => { g += `<text x="${L - 4}" y="${y0 + j * rh + 10}" text-anchor="end" font-size="9.5" fill="var(--mut)">${lb}</text>`;
      V.forEach((r, k) => { const c = r.c4[j], na = (j === 0 && r.ext == null) || (j === 1 && r.rsi == null) || (j === 2 && r.flow == null) || (j === 3 && r.pk == null);
        g += `<rect x="${(xs(k) - cw / 2 + .4).toFixed(1)}" y="${y0 + j * rh}" width="${(cw - .8).toFixed(1)}" height="${rh - 2}" fill="${c > 0 ? 'var(--buy)' : c < 0 ? 'var(--sell)' : 'var(--line)'}" opacity="${c ? .85 : na ? .12 : .4}"/>`; }); });
    const ys2 = y0 + 4 * rh + 8, hs = 46, mid = ys2 + hs / 2;
    g += `<line x1="${L}" x2="${W - Rm}" y1="${mid}" y2="${mid}" stroke="var(--line)"/><text x="${L - 4}" y="${ys2 + 10}" text-anchor="end" font-size="9.5" fill="var(--buy)">wyprz.</text><text x="${L - 4}" y="${ys2 + hs - 2}" text-anchor="end" font-size="9.5" fill="var(--sell)">wykup.</text>`;
    V.forEach((r, k) => { const x = xs(k) - cw / 2 + .4, w_ = cw - .8; if (r.os) g += `<rect x="${x.toFixed(1)}" y="${(mid - r.os * hs / 8).toFixed(1)}" width="${w_.toFixed(1)}" height="${(r.os * hs / 8).toFixed(1)}" fill="var(--buy)" opacity="${.35 + .15 * r.os}"/>`; if (r.ob) g += `<rect x="${x.toFixed(1)}" y="${mid}" width="${w_.toFixed(1)}" height="${(r.ob * hs / 8).toFixed(1)}" fill="var(--sell)" opacity="${.35 + .15 * r.ob}"/>`; });
    V.forEach((r, k) => { if (k % Math.max(1, Math.round(n / 15)) === 0 || k === n - 1) g += `<text x="${xs(k)}" y="${ys2 + hs + 13}" text-anchor="middle" font-size="9.5" fill="var(--mut)">${r.k.slice(8)}.${r.k.slice(5, 7)}</text>`; });
    g += `<rect id="szdHit" x="${L}" y="0" width="${W - L - Rm}" height="${ys2 + hs}" fill="transparent"/><line id="szdX" pointer-events="none" x1="0" x2="0" y1="${top}" y2="${ys2 + hs}" stroke="var(--ink)" opacity="0"/>`;
    const f2 = (v, d = 2) => v == null ? '–' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d).replace('.', ','), why = (r, s) => ['od MA20 ' + f2(r.ext) + ' ATR', 'RSI ' + (r.rsi == null ? '–' : r.rsi.toFixed(0)), 'przepływ ' + f2(r.flow, 0), 'PCR 0DTE ' + (r.pcr == null ? '–' : r.pcr.toFixed(2).replace('.', ','))].filter((_, j) => r.c4[j] === s);
    let streak = 0; for (let k = R.length - 1; k >= 0 && (lr.os ? R[k].os >= 2 : lr.ob ? R[k].ob >= 2 : false); k--) streak++;
    const tbl = R.slice(-8).reverse().map(r => `<tr><td style="text-align:left">${r.k.slice(8)}.${r.k.slice(5, 7)}</td><td>${PXF(r.c)}</td><td>${f2(r.ext)}</td><td>${r.rsi == null ? '–' : r.rsi.toFixed(0)}</td><td>${f2(r.flow, 0)}</td><td>${r.pcr == null ? '–' : r.pcr.toFixed(2).replace('.', ',')}${r.pk == null ? '' : ' <span class="mut">(' + Math.round(r.pk * 100) + '%)</span>'}</td><td style="color:${r.os ? 'var(--buy)' : r.ob ? 'var(--sell)' : 'inherit'};font-weight:${r.os >= 3 || r.ob >= 3 ? 700 : 400}">${r.os ? 'wyprzedanie ' + r.os + '/4' : r.ob ? 'wykupienie ' + r.ob + '/4' : '–'}</td></tr>`).join('');
    B.innerHTML = `<div class="note" style="font-size:12.5px;padding:6px 10px;border-bottom:1px solid var(--line)"><b>${lr.k.slice(8)}.${lr.k.slice(5, 7)}${lr.k === S.day && Number.isFinite(RL) ? ' (do świecy w widoku)' : ''}:</b> `
      + (lr.os ? `<b style="color:var(--buy)">strefa wyprzedania ${lr.os}/4</b> (${why(lr, 1).join(', ')})` : lr.ob ? `<b style="color:var(--sell)">strefa wykupienia ${lr.ob}/4</b> (${why(lr, -1).join(', ')})` : '<b>poza strefami</b>')
      + `${streak > 1 ? ` · ${streak}. sesja z rzędu z ≥ 2/4` : ''} · zamknięcie ${PXF(lr.c)} · MA20 ${lr.ma ? PXF(lr.ma) : '–'} · ATR14 ${lr.atr ? PXF(lr.atr) : '–'}</div>`
      + `<svg viewBox="0 0 ${W} ${ys2 + hs + 18}" width="100%" style="display:block">${g}</svg><div id="szdTip" class="note" style="min-height:1.4em;padding:0 10px"></div>`
      + `<table class="zgt" style="margin:4px 10px;width:calc(100% - 20px)"><tr><th style="text-align:left">sesja</th><th>zamknięcie</th><th>od MA20 (ATR)</th><th>RSI</th><th>przepływ 0DTE</th><th>PCR 0DTE (ranga)</th><th>strefa</th></tr>${tbl}</table>`
      + `<p class="note" style="padding:4px 10px 8px"><b>Hipoteza, bez testu przewagi.</b> Definicje dzienne v1 (21.11.2026): A (C − MA20)/ATR14 ≤ −1,5 / ≥ +1,5; B RSI 14 ≤ 30 / ≥ 70; C średni przepływ instytucjonalny 0DTE dnia ≤ −20 / ≥ +20; D PCR wolumenu 0DTE w górnych / dolnych 20% historii do tego dnia${EQ ? (INV < 0 ? ' (C i D odwrócone dla VIX)' : '') : ' (C i D nie dotyczą tego instrumentu)'}. Doby od 23:00 PL: historia DN + DA Flow, ${n0} sesji (w historii DN są luki). Przepływ i PCR od połowy października. Wyprzedanie może trwać wiele sesji – w ujemnej gammie skrajne odczyty często się pogłębiają. Opis stanu, nie sygnał.</p>`;
    PX.textContent = `dziennie · ${lr.k.slice(8)}.${lr.k.slice(5, 7)} · ${lr.os ? 'wyprzedanie ' + lr.os + '/4' : lr.ob ? 'wykupienie ' + lr.ob + '/4' : 'poza strefami'}`;
    const hit = $('szdHit'), xl = $('szdX'), tip = $('szdTip'), svg = hit && hit.ownerSVGElement;
    if (hit) { hit.onmousemove = ev => { const rc = svg.getBoundingClientRect(), x = (ev.clientX - rc.left) / rc.width * W, k = Math.max(0, Math.min(n - 1, Math.floor((x - L) / cw))), r = V[k]; xl.setAttribute('x1', xs(k)); xl.setAttribute('x2', xs(k)); xl.setAttribute('opacity', .45);
        tip.textContent = `${r.k} · O ${PXF(r.o)} H ${PXF(r.h)} L ${PXF(r.l)} C ${PXF(r.c)} · od MA20 ${f2(r.ext)} ATR · RSI ${r.rsi == null ? '–' : r.rsi.toFixed(0)} · przepływ ${f2(r.flow, 0)} · PCR ${r.pcr == null ? '–' : r.pcr.toFixed(2)} · wyprzedanie ${r.os}/4 · wykupienie ${r.ob}/4`; };
      hit.onmouseleave = () => xl.setAttribute('opacity', 0); } };
  // v2.8 okno „Strefy wykupienia / wyprzedania” (definicje v1 zamrożone 21.11.2026; hipoteza – bez testu przewagi):
  // 4 składniki na świecę M5, każdy po stronie wyprzedania (+) albo wykupienia (−):
  // A rozciągnięcie: (C − VWAP)/ATR5 ≤ −1 / ≥ +1 (VWAP doby albo sesji kasowej, wagi = wolumen świecy);
  // B poza EM: C < środek − EM / > środek + EM (EM 1 DTE z DS.em; środek = PDC lub ref);
  // C przepływ 0DTE (Option Edge, skala Ignaca) ≤ −30 / ≥ +30 – tylko indeksy USA (US500, ES, SPY, US100, US30); VIX odwrotnie;
  // D dywergencja delty: nowe minimum (maksimum) sesji przy delcie skumulowanej wyższej (niższej) niż przy poprzednim minimum (maksimum), aktywna 3 świece.
  { const box = $('szwWin'); if (box) { box.hidden = !S.szw;
    if (S.szw) { const B = $('szwWinB'), PX = $('szwWinPx'); if (S.szwT === 'd') szwDaily(B, PX); else {
      const lc = cols[cols.length - 1], lastIdx = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx);
      const cd = {}; for (const [i, , bb, aa] of D.cells) { const z = cd[i] || (cd[i] = [0, 0]); z[0] += aa - bb; z[1] += aa + bb; }
      const rows = D.boxes.map((b, i) => [b, i]).filter(([b, i]) => b && i <= lastIdx && (S.rng !== 'rth' || b[9])).map(([b, i]) => ({i, t: b[0], O: b[1], H: b[2], L: b[3], C: b[4], d: (b.length > 17 && b[16] != null) ? b[16] : (cd[i] || [0, 0])[0], v: (b.length > 17 && b[17] != null) ? b[17] : (cd[i] || [0, 0])[1]}));
      const A5 = DS.atr5(S.day), E = DS.em(S.day);
      if (rows.length < 3 || !A5) { B.innerHTML = '<p class="note" style="padding:8px 10px">Za mało świec albo brak ATR5 dla tej sesji.</p>'; PX.textContent = ''; }
      else { const atr = A5.atr, EQ = ['US500', 'ES', 'ESNT', 'ESNTC', 'SPY', 'US100', 'US30', 'VIX'].includes(INST), INV = INST === 'VIX' ? -1 : 1;
        const OF = DS.oflow(), Fd = (OF.dni || {})[S.day], sc = (OF.meta && OF.meta.skala_ignaca) || [0.47, -7.5];
        const mm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
        const flowAt = t => { if (!Fd || !EQ) return null; const m = mm(t) + 5; let best = null, bd = 6; Fd.v.forEach((v, k) => { const tm = (Fd.t0 + k * Fd.step) % 1440, dd = Math.abs(tm - m); if (dd < bd && k >= (Fd.od1545 ? 1 : 4)) { bd = dd; best = sc[0] * v + sc[1]; } }); return best == null ? null : INV * best; };
        let pv = 0, vv = 0, cvd = 0, lo = Infinity, hi = -Infinity, loC = null, hiC = null, divB = -9, divS = -9;
        rows.forEach((r, k) => { const tp = (r.H + r.L + r.C) / 3, w = Math.max(r.v, 1); pv += tp * w; vv += w; r.vw = pv / vv; cvd += r.d; r.cvd = cvd;
          if (r.L < lo) { if (loC != null && cvd > loC && k > 0) divB = k; lo = r.L; loC = cvd; } else if (r.L === lo) loC = Math.min(loC, cvd);
          if (r.H > hi) { if (hiC != null && cvd < hiC && k > 0) divS = k; hi = r.H; hiC = cvd; } else if (r.H === hi) hiC = Math.max(hiC, cvd);
          r.ext = (r.C - r.vw) / atr; const f = flowAt(r.t); r.f = f;
          const cA = r.ext <= -1 ? 1 : r.ext >= 1 ? -1 : 0, cB = E ? (r.C < E.ctr - E.em ? 1 : r.C > E.ctr + E.em ? -1 : 0) : 0, cC = f == null ? 0 : f <= -30 ? 1 : f >= 30 ? -1 : 0, cD = (k - divB <= 2 && k >= divB) ? 1 : (k - divS <= 2 && k >= divS) ? -1 : 0;
          r.c = [cA, cB, cC, cD]; r.os = r.c.filter(x => x > 0).length; r.ob = r.c.filter(x => x < 0).length; r.divB = divB === k; r.divS = divS === k; });
        const W = 1000, L = 56, R = 100, n = rows.length, cw = (W - L - R) / n, xs = k => L + (k + .5) * cw, Hp = 300, top = 22;
        const ys = [...rows.flatMap(r => [r.H, r.L, r.vw + 1.6 * atr, r.vw - 1.6 * atr])].concat(E ? [E.ctr + E.em, E.ctr - E.em] : []);
        const pmin = Math.min(...rows.map(r => r.L)) - .15 * atr, pmax = Math.max(...rows.map(r => r.H)) + .15 * atr;
        const lo2 = Math.max(Math.min(...ys), pmin - .45 * atr), hi2 = Math.min(Math.max(...ys), pmax + .45 * atr), yp = v => top + (hi2 - Math.max(lo2, Math.min(hi2, v))) / ((hi2 - lo2) || 1) * Hp;
        let g = '';
        // tło: natężenie strefy (≥ 2 składniki)
        rows.forEach((r, k) => { if (r.os >= 2) g += `<rect x="${(xs(k) - cw / 2).toFixed(1)}" y="${top}" width="${cw.toFixed(1)}" height="${Hp}" fill="var(--buy)" opacity="${(.06 + .07 * (r.os - 2)).toFixed(2)}"/>`; if (r.ob >= 2) g += `<rect x="${(xs(k) - cw / 2).toFixed(1)}" y="${top}" width="${cw.toFixed(1)}" height="${Hp}" fill="var(--sell)" opacity="${(.06 + .07 * (r.ob - 2)).toFixed(2)}"/>`; });
        // pasy VWAP ± 1 i ± 1,5 ATR
        const band = (k1, k2, col, op) => { let d = ''; rows.forEach((r, k) => d += (k ? 'L' : 'M') + xs(k).toFixed(1) + ' ' + yp(r.vw + k1 * atr).toFixed(1)); for (let k = n - 1; k >= 0; k--) d += 'L' + xs(k).toFixed(1) + ' ' + yp(rows[k].vw + k2 * atr).toFixed(1); return `<path d="${d}Z" fill="${col}" opacity="${op}"/>`; };
        g += band(1, 1.5, 'var(--sell)', .10) + band(-1, -1.5, 'var(--buy)', .10) + band(1.5, 2.5, 'var(--sell)', .05) + band(-1.5, -2.5, 'var(--buy)', .05);
        const line = (f, st) => { let d = ''; rows.forEach((r, k) => d += (k ? 'L' : 'M') + xs(k).toFixed(1) + ' ' + yp(f(r)).toFixed(1)); return `<path d="${d}" fill="none" ${st}/>`; };
        for (const kk of [1, -1, 1.5, -1.5]) g += line(r => r.vw + kk * atr, `stroke="${kk > 0 ? 'var(--sell)' : 'var(--buy)'}" stroke-width="${Math.abs(kk) === 1 ? 1.2 : .8}" stroke-dasharray="${Math.abs(kk) === 1 ? '5 3' : '2 3'}" opacity=".8"`);
        g += line(r => r.vw, 'stroke="var(--vwap)" stroke-width="2"');
        if (E) for (const [v, lab] of [[E.ctr + E.em, 'EM +'], [E.ctr - E.em, 'EM −'], [E.ctr, 'EM środek']]) { const y = yp(v); if (v >= lo2 && v <= hi2) g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="var(--poc)" stroke-width="${lab === 'EM środek' ? .8 : 1.3}" stroke-dasharray="${lab === 'EM środek' ? '1 3' : '7 4'}"/><text x="${W - R + 3}" y="${y + 3.5}" font-size="10" fill="var(--poc)">${lab} ${PXF(v)}</text>`; }
        // świece (knot + korpus)
        rows.forEach((r, k) => { const x = xs(k), up = r.C >= r.O, col = up ? 'var(--buy)' : 'var(--sell)'; g += `<line x1="${x}" x2="${x}" y1="${yp(r.H)}" y2="${yp(r.L)}" stroke="var(--ink)" stroke-width=".8" opacity=".55"/><rect x="${(x - Math.max(cw * .32, .6)).toFixed(1)}" y="${Math.min(yp(r.O), yp(r.C)).toFixed(1)}" width="${Math.max(cw * .64, 1.2).toFixed(1)}" height="${Math.max(Math.abs(yp(r.O) - yp(r.C)), .8).toFixed(1)}" fill="${col}" opacity=".85"/>`;
          if (r.divB) g += `<text x="${x}" y="${yp(r.L) + 13}" text-anchor="middle" font-size="11" fill="var(--buy)">▲</text>`; if (r.divS) g += `<text x="${x}" y="${yp(r.H) - 4}" text-anchor="middle" font-size="11" fill="var(--sell)">▼</text>`; });
        for (const v of [hi2, (hi2 + lo2) / 2, lo2]) g += `<text x="4" y="${yp(v) + 4}" font-size="10" fill="var(--mut)">${PXF(v)}</text>`;
        g += `<text x="${W - R + 3}" y="${yp(rows[n - 1].vw) + 3.5}" font-size="10" fill="var(--vwap)" font-weight="700">VWAP</text>`;
        // macierz składników + suma
        const y0 = top + Hp + 16, rh = 13, labs = ['A rozciągnięcie ≥ 1 ATR', 'B poza EM', 'C przepływ 0DTE ±30', 'D dywergencja delty'];
        labs.forEach((lb, j) => { g += `<text x="${L - 4}" y="${y0 + j * rh + 10}" text-anchor="end" font-size="9.5" fill="var(--mut)">${lb.split(' ')[0]}</text>`;
          rows.forEach((r, k) => { const c = r.c[j]; g += `<rect x="${(xs(k) - cw / 2 + .3).toFixed(1)}" y="${y0 + j * rh}" width="${Math.max(cw - .6, .6).toFixed(1)}" height="${rh - 2}" fill="${c > 0 ? 'var(--buy)' : c < 0 ? 'var(--sell)' : 'var(--line)'}" opacity="${c ? .85 : .35}"/>`; }); });
        const ys2 = y0 + 4 * rh + 8, hs = 46, mid = ys2 + hs / 2;
        g += `<line x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}" stroke="var(--line)"/><text x="${L - 4}" y="${ys2 + 10}" text-anchor="end" font-size="9.5" fill="var(--buy)">wyprz.</text><text x="${L - 4}" y="${ys2 + hs - 2}" text-anchor="end" font-size="9.5" fill="var(--sell)">wykup.</text>`;
        rows.forEach((r, k) => { const x = xs(k) - cw / 2 + .3, w_ = Math.max(cw - .6, .6); if (r.os) g += `<rect x="${x.toFixed(1)}" y="${(mid - r.os * hs / 8).toFixed(1)}" width="${w_.toFixed(1)}" height="${(r.os * hs / 8).toFixed(1)}" fill="var(--buy)" opacity="${.35 + .15 * r.os}"/>`; if (r.ob) g += `<rect x="${x.toFixed(1)}" y="${mid}" width="${w_.toFixed(1)}" height="${(r.ob * hs / 8).toFixed(1)}" fill="var(--sell)" opacity="${.35 + .15 * r.ob}"/>`; });
        const step = Math.max(1, Math.round(12 / Math.max(cw / 6, 1))); rows.forEach((r, k) => { if (r.t.endsWith(':00') && (mm(r.t) / 60) % (n > 120 ? 2 : 1) === 0) g += `<text x="${xs(k) - 12}" y="${ys2 + hs + 13}" font-size="10" fill="var(--mut)">${r.t}</text>`; });
        g += `<rect id="szwHit" x="${L}" y="0" width="${W - L - R}" height="${ys2 + hs}" fill="transparent"/><line id="szwX" pointer-events="none" x1="0" x2="0" y1="${top}" y2="${ys2 + hs}" stroke="var(--ink)" opacity="0"/>`;
        const last = rows[n - 1], why = (r, s) => ['rozciągnięcie ' + (r.ext >= 0 ? '+' : '−') + Math.abs(r.ext).toFixed(2).replace('.', ',') + ' ATR', 'poza EM', 'przepływ ' + (r.f == null ? '–' : r.f.toFixed(0)), 'dywergencja delty'].filter((_, j) => r.c[j] === s);
        const ep = (f) => { let c = 0, on = false; rows.forEach(r => { const z = f(r) >= 3; if (z && !on) c++; on = z; }); return c; };
        const head = `<div class="note" style="font-size:12.5px;padding:6px 10px;border-bottom:1px solid var(--line)"><b>Teraz (${last.t}):</b> `
          + (last.os ? `<b style="color:var(--buy)">strefa wyprzedania ${last.os}/4</b> (${why(last, 1).join(', ')})` : last.ob ? `<b style="color:var(--sell)">strefa wykupienia ${last.ob}/4</b> (${why(last, -1).join(', ')})` : '<b>poza strefami</b>')
          + ` · cena ${PXF(last.C)} · VWAP ${PXF(last.vw)} (${last.ext >= 0 ? '+' : '−'}${Math.abs(last.ext).toFixed(2).replace('.', ',')} ATR) · epizody ≥ 3/4 w widoku: wyprzedanie ${ep(r => r.os)}, wykupienie ${ep(r => r.ob)}</div>`;
        B.innerHTML = head + `<svg viewBox="0 0 ${W} ${ys2 + hs + 18}" width="100%" style="display:block">${g}</svg><div id="szwTip" class="note" style="min-height:1.4em;padding:0 10px"></div>`
          + `<div class="note" style="display:flex;flex-wrap:wrap;gap:4px 16px;padding:2px 10px"><span><b style="color:var(--vwap)">━</b> VWAP ${S.rng === 'rth' ? 'sesji kasowej' : 'doby'}</span><span><b style="color:var(--buy)">┅</b> −1 / −1,5 ATR</span><span><b style="color:var(--sell)">┅</b> +1 / +1,5 ATR</span><span><b style="color:var(--poc)">╍</b> EM 1 DTE${E ? ' ±' + PXF(E.em) : ' (brak)'}</span><span>▲▼ dywergencja delty</span><span>tło: ≥ 2 składniki (im ciemniej, tym więcej)</span></div>`
          + `<p class="note" style="padding:4px 10px 8px"><b>Hipoteza, bez testu przewagi.</b> Definicje v1 zamrożone 21.11.2026: A (C − VWAP)/ATR5 ≥ 1; B zamknięcie poza EM 1 DTE; C przepływ instytucjonalny 0DTE (Option Edge, skala Ignaca) ≤ −30 / ≥ +30${EQ ? (INV < 0 ? ' – dla VIX odwrócony' : '') : ' – nie dotyczy tego instrumentu'}; D nowe minimum (maksimum) sesji przy wyższej (niższej) delcie skumulowanej niż przy poprzednim, aktywna 3 świece. Test (odwrócenie o x ATR w 30–120 min vs losowe momenty o tej samej porze, bootstrap) w przygotowaniu – do tego czasu to opis stanu rynku, nie sygnał. ${/ESNT/.test(INST) ? 'Wolumen i delta z ticków ES (realny obrót).' : 'Wolumen i delta Capitala ≈ liczba zmian ceny – VWAP i dywergencja to miary Capitala, nie obrotu ES.'} ATR5 ${PXF(atr)}.</p>`;
        PX.textContent = `${S.day.slice(8)}.${S.day.slice(5, 7)} · ${last.t} · ${last.os ? 'wyprzedanie ' + last.os + '/4' : last.ob ? 'wykupienie ' + last.ob + '/4' : 'poza strefami'}`;
        const hit = $('szwHit'), xl = $('szwX'), tip = $('szwTip'), svg = hit && hit.ownerSVGElement;
        if (hit) { hit.onmousemove = ev => { const rc = svg.getBoundingClientRect(), x = (ev.clientX - rc.left) / rc.width * W, k = Math.max(0, Math.min(n - 1, Math.floor((x - L) / cw))), r = rows[k]; xl.setAttribute('x1', xs(k)); xl.setAttribute('x2', xs(k)); xl.setAttribute('opacity', .45);
            tip.textContent = `${r.t} · C ${PXF(r.C)} · VWAP ${PXF(r.vw)} · ${r.ext >= 0 ? '+' : '−'}${Math.abs(r.ext).toFixed(2).replace('.', ',')} ATR · delta ${r.d} · CVD ${r.cvd}${r.f != null ? ' · przepływ ' + r.f.toFixed(0) : ''} · wyprzedanie ${r.os}/4${r.os ? ' (' + why(r, 1).join(', ') + ')' : ''} · wykupienie ${r.ob}/4${r.ob ? ' (' + why(r, -1).join(', ') + ')' : ''}`; };
          hit.onmouseleave = () => xl.setAttribute('opacity', 0); }
      } } szwTabs(B); } } }
  // v2.3 okno „Mapa cieplna wolumenu i delty” (wzór: raport godzinowy): kolumny = świece M5 wybranego zakresu, wiersze = poziomy ceny (krok wykresu), kolor = wolumen albo delta (ask − bid) na poziomie;
  // linia = zamknięcie, złota linia = migracja POC narastającego, z prawej profil całego okna. Dane flex do świecy w widoku. Opis, bez testu przewagi.
  { const box = $('hmWin'); if (box) { box.hidden = !S.hmw;
    if (S.hmw) {
      const lc = cols[cols.length - 1], lastIdx = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx), useB = D.boxes.map((b, i) => [b, i]).filter(([b, i]) => b && i <= lastIdx && (S.rng !== 'rth' || b[9]));
      const bn = bin, K = p => Q(Math.floor(p / bn + 1e-9) * bn), mode = S.hmM === 'd' ? 'd' : 'v', idxPos = new Map(useB.map(([, i], j) => [i, j])), grid = new Map();
      for (const [i, p, bd, ak] of D.cells) { const j = idxPos.get(i); if (j == null) continue; const k = K(p), key = j + '|' + k, z = grid.get(key) || {v: 0, d: 0}; z.v += bd + ak; z.d += ak - bd; grid.set(key, z); }
      if (useB.length) {
        const lo = K(Math.min(...useB.map(([b]) => b[3]))), hi = K(Math.max(...useB.map(([b]) => b[2]))), nR = Math.round((hi - lo) / bn) + 1, nC = useB.length;
        const W = 1000, PW = 110, H = Math.min(560, Math.max(240, nR * 5)), cw = (W - PW - 60) / nC, rh = H / nR, x0 = 56, yv = k => (hi - k) / bn * rh;
        let vmax = 1, dmax = 1; for (const z of grid.values()) { vmax = Math.max(vmax, z.v); dmax = Math.max(dmax, Math.abs(z.d)); }
        const vals = [...grid.values()].map(z => mode === 'v' ? z.v : Math.abs(z.d)).sort((a, b) => a - b), cap = vals[Math.floor(vals.length * .98)] || 1;
        let g = ''; const prof = new Map();
        for (const [key, z] of grid) { const [j, k] = key.split('|'), kk = +k, a = Math.min(1, (mode === 'v' ? z.v : Math.abs(z.d)) / cap); prof.set(kk, (prof.get(kk) || 0) + (mode === 'v' ? z.v : z.d));
          const col = mode === 'v' ? 'var(--poc)' : z.d >= 0 ? 'var(--buy)' : 'var(--sell)'; g += `<rect x="${(x0 + j * cw).toFixed(1)}" y="${yv(kk).toFixed(1)}" width="${(cw + .3).toFixed(1)}" height="${(rh + .3).toFixed(1)}" fill="${col}" opacity="${(.08 + .85 * a).toFixed(2)}"/>`; }
        // POC narastający i cena
        const acc = new Map(); let pocPts = '', clPts = '';
        useB.forEach(([b], j) => { for (const [key, z] of grid) { if (+key.split('|')[0] !== j) continue; const k = +key.split('|')[1]; acc.set(k, (acc.get(k) || 0) + z.v); }
          let pk = null, pv = -1; for (const [k, v] of acc) if (v > pv) { pv = v; pk = k; } const xm = x0 + (j + .5) * cw; if (pk != null) pocPts += `${xm.toFixed(1)},${(yv(pk) + rh / 2).toFixed(1)} `; clPts += `${xm.toFixed(1)},${(yv(K(b[4])) + rh / 2).toFixed(1)} `; });
        g += `<polyline points="${pocPts}" fill="none" stroke="var(--hot)" stroke-width="1.6"/><polyline points="${clPts}" fill="none" stroke="var(--ink)" stroke-width="1.2"/>`;
        // oś ceny i czasu
        const st = Math.max(1, Math.ceil(nR / 12)); for (let r = 0; r < nR; r += st) { const k = Q(hi - r * bn); g += `<text x="${x0 - 4}" y="${(yv(k) + rh / 2 + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="var(--mut)">${PXF(k)}</text>`; }
        useB.forEach(([b], j) => { if (j % Math.max(1, Math.ceil(nC / 10)) === 0) g += `<text x="${(x0 + j * cw).toFixed(1)}" y="${H + 12}" font-size="9.5" fill="var(--mut)">${b[0].slice(0, 5)}</text>`; });
        // profil z prawej
        const pm = Math.max(...[...prof.values()].map(Math.abs), 1), px0 = W - PW + 8; for (const [k, v] of prof) g += `<rect x="${mode === 'v' ? px0 : px0 + PW / 2 - (v < 0 ? Math.abs(v) / pm * (PW / 2 - 10) : 0)}" y="${yv(k).toFixed(1)}" width="${(Math.abs(v) / pm * (mode === 'v' ? PW - 14 : PW / 2 - 10)).toFixed(1)}" height="${Math.max(rh - .4, .6).toFixed(1)}" fill="${mode === 'v' ? 'var(--bar)' : v >= 0 ? 'var(--buy)' : 'var(--sell)'}" opacity=".7"/>`;
        const XL = useB.map(([b]) => b[0].slice(0, 5)).join('|');
        const hh = `<div class="dls krc"><span class="seg" id="hmM"><button data-v="v" aria-pressed="${mode === 'v'}">wolumen</button><button data-v="d" aria-pressed="${mode === 'd'}">delta</button></span><span class="mut">${S.rng === 'rth' ? 'sesja kasowa' : 'cała doba'} · ${nC} świec M5 · krok ${PXF(bn)} · skala do 98. percentyla</span></div>`
          + `<svg viewBox="0 0 ${W} ${H + 18}" width="100%" style="display:block;cursor:crosshair" role="img" aria-label="Mapa cieplna ${mode === 'v' ? 'wolumenu' : 'delty'} ${INST}"${xhA({x0, x1: x0 + nC * cw, y0: 0, y1: H, v0: lo - bn / 2, v1: hi + bn / 2, xm: 'p', xl: XL})}>${g}</svg>`
          + `<p class="note">Kolumny = świece M5 (${S.rng === 'rth' ? 'sesja kasowa' : 'cała doba'}), wiersze = poziomy ceny w kroku wykresu. Kolor: ${mode === 'v' ? 'wolumen poziomu (bid + ask)' : 'delta poziomu (ask − bid): zielony kupno, czerwony sprzedaż'}, nasycenie do 98. percentyla. Czarna linia = zamknięcie świecy, pomarańczowa = POC narastający od początku zakresu. Z prawej profil całego okna. Dane flex (rekonstrukcja). Status: <b>opis</b>.</p>`;
        $('hmWinB').innerHTML = hh; } else $('hmWinB').innerHTML = '<p class="note">Brak świec w zakresie.</p>';
      $('hmWinPx').innerHTML = `${INST} · ${S.day.slice(8)}.${S.day.slice(5, 7)}${Number.isFinite(RL) ? ' · do ' + LT : ''}`;
      box.querySelectorAll('#hmM button').forEach(b => b.onclick = () => { S.hmM = b.dataset.v; save(); render(true); }); } } }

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

  // v2.12 okno „Presja CTA / vol-control (proxy)” (28.11.2026, wzór od Tomka). Tylko US500. Zamknięcia: SPX dzienne (data/cta.json) przeskalowane do US500
  // na pierwszym wspólnym dniu, od tego dnia zamknięcia US500 z DA Flow (do świecy w widoku dla dnia bieżącego). Trend = średnia znaków (cena − SMA 20/50/100/200);
  // ekspozycja vol-control = min(1,5; max(0; 10% / RV20)), RV annualizowana √252; noga vol = clamp(10 × zmiana ekspozycji 5D; −1…1); łącznie = (trend + noga vol) / 2.
  // Delta z footprintu – osobno (potwierdzenie), nie wchodzi do sumy. Proxy z cen – nie są to dane o pozycjach funduszy.
  { const box = $('ctWin'); if (box) { box.hidden = !S.ctw;
    if (S.ctw) { const B = $('ctWinB'), PX = $('ctWinPx');
      if (INST !== 'US500') { B.innerHTML = '<p class="note" style="padding:10px">Okno liczone tylko dla US500.</p>'; PX.textContent = ''; }
      else if (window.CTD === undefined) { window.CTD = null; B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie zamknięć…</p>';
        Promise.all([fetch('data/cta.json').then(r => r.json()), fetch('data/VIX.json').then(r => r.json()).catch(() => null)]).then(([c, v]) => { window.CTD = c; window.CTV = v; render(true); }).catch(() => { window.CTD = {err: 1}; render(true); }); }
      else if (!window.CTD) B.innerHTML = '<p class="note" style="padding:10px">Wczytywanie zamknięć…</p>';
      else if (window.CTD.err) B.innerHTML = '<p class="note" style="padding:10px">Brak pliku z zamknięciami.</p>';
      else {
        const ds = Object.keys(DATA).sort().filter(k => k <= S.day), lc = cols[cols.length - 1], cut = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx);
        const closeOf = k => { const bx = (DATA[k].boxes || []).map((b, i) => [b, i]).filter(([b, i]) => b && (k !== S.day || i <= cut)); return bx.length ? bx[bx.length - 1][0][4] : null; };
        const loc = ds.map(k => [k, closeOf(k)]).filter(x => x[1] != null), first = loc[0];
        const spx = window.CTD.spx.filter(([d]) => d < first[0]), ov = window.CTD.spx.find(([d]) => d === first[0]) || window.CTD.spx.filter(([d]) => d < first[0]).slice(-1)[0];
        const ratio = ov ? first[1] / ov[1] : 1, ser = spx.map(([d, c]) => [d, c * ratio]).concat(loc), n = ser.length, C = ser.map(x => x[1]);
        const sma = (L, i) => i + 1 < L ? null : C.slice(i + 1 - L, i + 1).reduce((a, b) => a + b, 0) / L;
        const r = C.map((c, i) => i ? Math.log(c / C[i - 1]) : null);
        const rv = (L, i) => { if (i < L) return null; const a = r.slice(i + 1 - L, i + 1), m = a.reduce((x, y) => x + y, 0) / L; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (L - 1)) * Math.sqrt(252) * 100; };
        const LS = [20, 50, 100, 200], trendAt = i => { const s = LS.map(L => sma(L, i)); if (s.some(v => v == null)) return null; return s.reduce((a, v) => a + (C[i] > v ? 1 : C[i] < v ? -1 : 0), 0) / 4; };
        const expAt = i => { const v = rv(20, i); return v == null ? null : Math.min(1.5, Math.max(0, 10 / v)); };
        const volAt = i => { const a = expAt(i), b = expAt(i - 5); return a == null || b == null ? null : Math.max(-1, Math.min(1, 10 * (a - b))); };
        const combAt = i => { const t = trendAt(i), v = volAt(i); return t == null || v == null ? null : (t + v) / 2; };
        const I = n - 1, t = trendAt(I), vl = volAt(I), cb = combAt(I), f2 = v => v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2).replace('.', ','), dmy = d => d.slice(8) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4);
        const verdict = cb == null ? ['brak danych', 'var(--mut)', 'transparent'] : cb <= -.3 ? ['Bliżej sprzedawania', 'var(--sell)', 'rgba(200,60,60,.10)'] : cb >= .3 ? ['Bliżej kupowania', 'var(--buy)', 'rgba(40,150,80,.10)'] : ['Neutralnie', 'var(--ink)', 'rgba(120,120,120,.08)'];
        const prev = combAt(I - 1), avg5 = [1, 2, 3, 4, 5].map(k => combAt(I - k)).filter(v => v != null), a5 = avg5.length ? avg5.reduce((a, b) => a + b, 0) / avg5.length : null;
        const card = (lab, d, sub) => { const pos = d != null && d >= 0; return `<div style="flex:1;border:1px solid ${pos ? 'var(--buy)' : 'var(--sell)'};border-radius:6px;padding:8px 10px;background:${pos ? 'rgba(40,150,80,.07)' : 'rgba(200,60,60,.07)'}"><div class="mut" style="font-size:11px">${lab}</div><div style="font-size:20px;font-weight:700;color:${pos ? 'var(--buy)' : 'var(--sell)'}">${d == null ? '—' : (pos ? '▲ ' : '▼ ') + f2(d)}</div><div class="mut" style="font-size:11px">${sub}</div></div>`; };
        // słupki 10 sesji
        const W = 1060; let bars = ''; const last10 = []; for (let k = 9; k >= 0; k--) { const i = I - k; if (i >= 0) last10.push([ser[i][0], combAt(i)]); }
        last10.forEach(([d, v], j) => { const x = 20 + j * (W - 40) / last10.length, w = (W - 40) / last10.length * .3, y0 = 50, h = v == null ? 0 : Math.abs(v) * 40;
          bars += `<line x1="${x}" x2="${x + (W - 40) / last10.length * .8}" y1="${y0}" y2="${y0}" stroke="var(--line)"/><rect x="${x + (W - 40) / last10.length * .25}" y="${v >= 0 ? y0 - h : y0}" width="${w}" height="${h}" fill="${v >= 0 ? 'var(--buy)' : 'var(--sell)'}" ${j === last10.length - 1 ? 'stroke="var(--ink)" stroke-width="2"' : ''}/><text x="${x + (W - 40) / last10.length * .4}" y="${y0 + 52}" text-anchor="middle" font-size="10" fill="var(--mut)" ${j === last10.length - 1 ? 'font-weight="700"' : ''}>${d.slice(8)}.${d.slice(5, 7)}${j === last10.length - 1 && d === S.day ? '·dziś' : ''}</text>`; });
        // wykres linii
        const line = (title, series, lo, hi, H = 190) => { const Wc = 660, L = 40, T = 8, N2 = series[0].pts.length; let g = '';
          const y = v => T + (hi - v) / (hi - lo || 1) * (H - 30); for (let q = 0; q <= 4; q++) { const v = lo + (hi - lo) * q / 4; g += `<line x1="${L}" x2="${Wc}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)" stroke-width=".6"/><text x="${L - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="var(--mut)">${v.toFixed(1)}</text>`; }
          for (const s of series) { let p = ''; s.pts.forEach((v, j) => { if (v != null) p += `${(L + j * (Wc - L) / (N2 - 1)).toFixed(1)},${y(v).toFixed(1)} `; }); g += `<polyline points="${p}" fill="none" stroke="${s.col}" stroke-width="${s.w || 1.4}"/>`; }
          g += `<text x="${L}" y="${H - 6}" font-size="9" fill="var(--mut)">${ser[n - N2][0]}</text><text x="${Wc}" y="${H - 6}" text-anchor="end" font-size="9" fill="var(--mut)">${ser[n - 1][0]}</text>`;
          return `<svg viewBox="0 0 ${Wc + 6} ${H}" width="100%" style="display:block" role="img" aria-label="${title}">${g}</svg><div class="mut" style="font-size:11px">${series.map(s => `<span style="color:${s.col}">━</span> ${s.n}`).join(' &nbsp; ')}</div>`; };
        const NW = Math.min(n, 260), from = n - NW, sl = f => Array.from({length: NW}, (_, j) => f(from + j));
        const pC = sl(i => C[i]), pS = LS.map(L => sl(i => sma(L, i))), allv = pC.concat(...pS).filter(v => v != null);
        const col4 = ['#2f6fdb', '#e08a2c', '#7a3fb3', '#b28a12'];
        const ch1 = line('Trend – proxy SMA', [{n: 'zamknięcie US500', col: 'var(--ink)', pts: pC, w: 1.6}].concat(LS.map((L, q) => ({n: 'SMA ' + L, col: col4[q], pts: pS[q]}))), Math.min(...allv), Math.max(...allv));
        const tab1 = LS.map(L => { const s = sma(L, I), d = C[I] - s; return `<tr><td><b>SMA ${L}</b></td><td>${PXF(s)}</td><td style="color:${d >= 0 ? 'var(--buy)' : 'var(--sell)'}">${(d >= 0 ? '+' : '−') + PXF(Math.abs(d))}</td><td style="color:${d >= 0 ? 'var(--buy)' : 'var(--sell)'}">${(100 * d / s).toFixed(2).replace('.', ',')}%</td><td>${d >= 0 ? '+' : '−'}</td></tr>`; }).join('');
        const near = LS.map(L => [L, sma(L, I)]).sort((a, b) => Math.abs(C[I] - a[1]) - Math.abs(C[I] - b[1]))[0];
        // VIX z naszych danych
        const VX = window.CTV ? Object.keys(window.CTV).sort().map(k => { const bx = (window.CTV[k].boxes || []).filter(Boolean); return [k, bx.length ? bx[bx.length - 1][4] : null]; }) : [];
        const vmap = new Map(VX), pR20 = sl(i => rv(20, i)), pR60 = sl(i => rv(60, i)), pV = sl(i => vmap.get(ser[i][0]) ?? null), allr = pR20.concat(pR60, pV).filter(v => v != null);
        const ch2 = line('Vol-control – RV / VIX', [{n: 'RV 20D %', col: '#2f6fdb', pts: pR20}, {n: 'RV 60D %', col: '#e08a2c', pts: pR60}, {n: 'VIX (nasze dane)', col: '#7a3fb3', pts: pV}], Math.min(...allr), Math.max(...allr));
        const e0 = expAt(I), e5 = expAt(I - 5), lastV = VX.filter(([k, v]) => v != null && k <= S.day).slice(-1)[0];
        // delta 15 sesji
        const dd = ds.slice(-15).map(k => { let s = 0; const cut2 = k === S.day ? cut : Infinity; for (const [i, p, bd, ak] of (DATA[k].cells || [])) if (i <= cut2) s += ak - bd; return [k, s, closeOf(k)]; });
        let cum = 0; const cumA = dd.map(x => (cum += x[1])); let up = 0, upS = 0, dn = 0, dnS = 0;
        dd.forEach(([k, s, c], j) => { const pc = j ? dd[j - 1][2] : (closeOf(ds[ds.length - 16]) ?? c); if (c >= pc) { up++; upS += s; } else { dn++; dnS += s; } });
        const mx = Math.max(1, ...dd.map(x => Math.abs(x[1]))), cm = Math.max(1, ...cumA.map(Math.abs)); let g3 = '';
        dd.forEach(([k, s], j) => { const x = 30 + j * 620 / dd.length, h = Math.abs(s) / mx * 70; g3 += `<rect x="${x.toFixed(1)}" y="${s >= 0 ? 90 - h : 90}" width="${(620 / dd.length * .6).toFixed(1)}" height="${h.toFixed(1)}" fill="${s >= 0 ? 'var(--buy)' : 'var(--sell)'}" opacity=".85"/>` + (j % 2 === 0 ? `<text x="${(x + 6).toFixed(1)}" y="182" font-size="9" fill="var(--mut)">${k.slice(8)}.${k.slice(5, 7)}</text>` : ''); });
        g3 += `<line x1="30" x2="655" y1="90" y2="90" stroke="var(--line)" stroke-dasharray="3 3"/><polyline points="${cumA.map((v, j) => `${(30 + (j + .3) * 620 / dd.length).toFixed(1)},${(90 - v / cm * 80).toFixed(1)}`).join(' ')}" fill="none" stroke="#b28a12" stroke-width="1.6"/>`;
        const fmt0 = v => (v >= 0 ? '+' : '−') + Math.round(Math.abs(v)).toLocaleString('pl-PL');
        PX.innerHTML = `${dmy(ser[0][0])}–${dmy(S.day)} · cena ${PXF(C[I])}${S.day === Object.keys(DATA).sort().slice(-1)[0] && DATA[S.day].niepelna ? ' · sesja niepełna' : ''}`;
        B.innerHTML = `<div style="margin:8px 10px;padding:10px 12px;border:1px solid ${verdict[1]};border-radius:6px;background:${verdict[2]}"><b style="font-size:16px">${verdict[0]}</b> &nbsp; trend ${f2(t)} · noga vol-control ${f2(vl)} · łącznie ${f2(cb)} (skala −1…+1)</div>`
          + `<div style="margin:0 10px;padding:8px;border:1px solid var(--line);border-radius:6px"><div class="mut" style="font-weight:600;font-size:11.5px;margin-bottom:6px">ZMIANA PRESJI WZGLĘDEM POPRZEDNICH SESJI</div><div style="display:flex;gap:10px">`
          + card(`vs D−1 (${ser[I - 1] ? dmy(ser[I - 1][0]) : '—'})`, prev == null || cb == null ? null : cb - prev, `wczoraj ${f2(prev)} → dziś ${f2(cb)} · ${cb - prev >= 0 ? 'bliżej kupowania' : 'bliżej sprzedawania'} niż odniesienie`)
          + card('vs śr. 5 sesji', a5 == null || cb == null ? null : cb - a5, `śr. ${f2(a5)} (bez dziś) · ${cb - a5 >= 0 ? 'bliżej kupowania' : 'bliżej sprzedawania'} niż odniesienie`)
          + `</div><svg viewBox="0 0 ${W} 110" width="100%" style="display:block;margin-top:6px">${bars}</svg><p class="note" style="margin:0">Słupki: presja łączna z 10 ostatnich sesji (skala −1…+1, linia = 0). Dodatnia zmiana = presja bliżej kupowania niż odniesienie.</p></div>`
          + `<p class="note" style="padding:6px 12px">Proxy liczone z zamknięć US500, zrealizowanej zmienności, naszego VIX i delty footprintu. <b>To nie są dane o pozycjach funduszy CTA ani vol-control</b> i nie pochodzą z raportów banków. Trend = średnia znaków (cena − SMA 20/50/100/200), skala −1…+1. Ekspozycja vol-control = min(1,5; max(0; 10% / RV20)). Noga vol = 10 × zmiana ekspozycji z 5 sesji, obcięta do −1…+1. Łącznie = (trend + noga vol) / 2; próg ±0,3 dla „bliżej kupowania / sprzedawania”. <b>Test 28.11 (SPX 2007–2026, 4781 dni, reguły zamrożone):</b> kierunku nie przewiduje – po „bliżej sprzedawania” zwrot 20 sesji +0,43 pkt proc. wobec wszystkich dni (przedział [−1,2; +1,8]); przewiduje zmienność – |zwrot 5 sesji| +1,07 pkt proc. [+0,65; +1,51], obsunięcie 20 sesji −1,3 pkt proc. [−2,8; −0,1]. Czytać jako miarę ryzyka, nie kierunku.</p>`
          + `<h4 style="margin:6px 12px">1. Trend CTA – proxy SMA</h4><div style="display:grid;grid-template-columns:1.6fr 1fr;gap:12px;padding:0 12px"><div>${ch1}</div><div><p>Sygnał trendu: <b>${f2(t)}</b> – średnia znaków ceny względem 4 SMA. Cena ${PXF(C[I])}.</p><table class="tb" style="width:100%;font-size:12px"><tr><th>średnia</th><th>poziom</th><th>odległość</th><th>%</th><th>znak</th></tr>${tab1}</table><p class="mut" style="font-size:11.5px">Najbliższy próg zmiany składowej: SMA ${near[0]} przy ${PXF(near[1])} (${(C[I] - near[1] >= 0 ? '+' : '−') + PXF(Math.abs(C[I] - near[1]))} pkt). Przecięcie jednej SMA zmienia sygnał trendu o 0,50.</p></div></div>`
          + `<h4 style="margin:10px 12px 6px">2. Vol-control – proxy RV / VIX</h4><div style="display:grid;grid-template-columns:1.6fr 1fr;gap:12px;padding:0 12px"><div>${ch2}</div><div><p>Zrealizowana zmienność: <b>RV20 ${rv(20, I)?.toFixed(2).replace('.', ',')}%</b>, RV60 ${rv(60, I)?.toFixed(2).replace('.', ',')}% (annualizowana, √252).${lastV ? ` VIX (nasze dane): ${lastV[1].toFixed(2).replace('.', ',')} · ${dmy(lastV[0])}.` : ''}</p><p>Ekspozycja docelowa ≈ 10% / RV20, ograniczona do 0…1,5: <b>${e0?.toFixed(3).replace('.', ',')}</b>. 5 sesji wcześniej: ${e5?.toFixed(3).replace('.', ',')}. Zmiana 5D: <b>${e0 != null && e5 != null ? ((e0 - e5 >= 0 ? '+' : '−') + Math.abs(e0 - e5).toFixed(3).replace('.', ',')) : '—'}</b> ${e0 != null && e5 != null ? (e0 < e5 ? '(spada – presja na redukcję ekspozycji)' : '(rośnie – miejsce na zwiększenie ekspozycji)') : ''}.</p><p class="mut" style="font-size:11.5px">Spadająca zrealizowana zmienność zwiększa ekspozycję docelową, rosnąca ją obniża. To wzór proxy, nie alokacja konkretnego funduszu.</p></div></div>`
          + `<h4 style="margin:10px 12px 6px">3. Potwierdzenie przepływu – delta z footprintu</h4><div style="display:grid;grid-template-columns:1.6fr 1fr;gap:12px;padding:0 12px"><div><svg viewBox="0 0 666 190" width="100%" style="display:block">${g3}</svg><div class="mut" style="font-size:11px"><span style="color:var(--buy)">■</span> delta dnia > 0 &nbsp; <span style="color:var(--sell)">■</span> delta dnia &lt; 0 &nbsp; <span style="color:#b28a12">━</span> delta skumulowana</div></div><div><p>Ostatnie ${dd.length} sesji z delty (ask − bid). Skumulowana: <b>${fmt0(cum)}</b>.</p><p>Sesje wzrostowe: ${up}, suma delty ${fmt0(upS)}. Sesje spadkowe: ${dn}, suma delty ${fmt0(dnS)}.</p><p class="mut" style="font-size:11.5px">Potwierdzenie przepływu w footprintcie – nie wchodzi do wyniku łącznego (ten liczy tylko 1 i 2).</p></div></div>`
          + `<p class="note" style="padding:8px 12px">Zamknięcia: SPX dzienne (Barchart) do ${dmy(first[0])} przeskalowane do US500 (×${ratio.toFixed(4).replace('.', ',')}), od ${dmy(first[0])} zamknięcia US500 z DA Flow (${loc.length} sesji; dzień bieżący – do świecy w widoku). VIX: tylko nasze dane (${VX.length} sesji). Opis, nie sygnał transakcyjny.</p>`;
      } } } }

  // v2.12 okno „Zmiana roli: wsparcie ↔ opór” (28.11.2026). Reguły zamrożone 28.11 przed liczeniem statystyk:
  // poziomy sesji D (znane przed startem D): PDH, PDL, POC/VAH/VAL D-1 (komórki M5), szczyty/dołki H1 (pivot 2+2 świece) z D-1 i D-2; scalanie poziomów bliżej niż 0,05 ATR5.
  // ATR5 = średni zakres 5 poprzednich sesji. Przebicie = pierwsze zamknięcie M5 za poziomem o ≥ 0,05 ATR5 po przeciwnej stronie niż otwarcie sesji.
  // Retest = pierwsza późniejsza świeca, która dotknie poziomu ± 0,05 ATR5. Wynik w 12 świecach M5 od retestu: „utrzymany” – cena odchodzi 0,15 ATR5 w kierunku przebicia,
  // „porażka” – wcześniej zamknięcie M5 z powrotem za poziomem o ≥ 0,05 ATR5; inaczej „bez rozstrzygnięcia”. Kontrola: poziomy z siatki co 10 kroków ceny (TK), > 0,05 ATR od poziomów.
  { const box = $('rrWin'); if (box) { box.hidden = !S.rrw;
    if (S.rrw) {
    const RTF = S.rrTF || 'M5', rrBar = `<div style="display:flex;gap:6px;align-items:center;padding:6px 10px"><span class="mut" style="font-size:11px">interwał:</span>${['M5', 'H1', 'H4', 'D1'].map(v => `<button class="cbtn${RTF === v ? ' on' : ''}" data-rrtf="${v}">${v === 'M5' ? 'M5 (sesja)' : v}</button>`).join('')}<label class="mut" style="font-size:11px;margin-left:10px"><input type="checkbox" data-rrsb${S.rrShowB ? ' checked' : ''}> pokaż przebite poziomy</label>${RTF === 'M5' ? `<span class="mut" style="font-size:11px;margin-left:12px">developing VA:</span>${[60, 90, 120, 180, 240, 1440].map(nn => `<label class="mut" style="font-size:11px"><input type="checkbox" data-rrva="${nn}"${(S.rrVA || {})[nn] ? ' checked' : ''}> ${nn === 1440 ? '24h' : nn}</label>`).join('')}` : ''}</div>`;
    if (RTF !== 'M5') {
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
        const lo0 = Math.min(...X.slice(s0).map(b => b.l)), hi0 = Math.max(...X.slice(s0).map(b => b.h)), vis = merged.filter(r => S.rrShowB || r.e.brk == null).filter(r => r.lev >= lo0 - .5 * ATR[i0] && r.lev <= hi0 + .5 * ATR[i0]);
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
        const live = merged.filter(r => r.live && (S.rrShowB || r.e.brk == null)).sort((a, b) => b.lev - a.lev);
        const tb = live.map(r => { const e = r.e, rc = e.res === 'utrzymany' ? 'var(--buy)' : e.res === 'porażka' ? 'var(--sell)' : 'var(--mut)';
          return `<tr><td>${r.typ === 'H' ? 'szczyt' : 'dołek'} ${X[r.i].lab}</td><td>${PXF(r.lev)}</td><td>${X[r.a0].c < r.lev ? 'opór' : 'wsparcie'}</td><td>${e.brk != null ? (e.dir > 0 ? '▲ ' : '▼ ') + X[e.brk].lab : '—'}</td><td>${e.rt != null ? X[e.rt].lab : '—'}</td><td style="color:${rc}">${e.res || (e.rt != null ? 'w toku' : '—')}</td><td>${r.roleN}</td><td>${((r.lev - cp) / ATR[i0]).toFixed(2).replace('.', ',')}</td></tr>`; }).join('');
        const f1 = v => v == null ? '—' : v.toFixed(1).replace('.', ',');
        $('rrWinB').innerHTML = rrBar + `<svg viewBox="0 0 ${W} ${Hh}" width="100%" style="display:block" role="img" aria-label="Zmiana roli ${RTF} ${INST}">${g}</svg>`
          + `<div class="mut" style="font-size:11px;padding:0 10px">linia ciągła = poziom przebity, przerywana = nieprzebity · jaśniejsza = poziom wygasły (po ${P.LB} świecach) · zielona = rola wsparcia, czerwona = oporu · ▲▼ przebicie · ● retest: <span style="color:var(--buy)">utrzymany</span> / <span style="color:var(--sell)">porażka</span></div>`
          + `<table class="tb" style="width:calc(100% - 20px);margin:8px 10px;font-size:12px"><tr><th>poziom (pivot ${P.k}+${P.k})</th><th>cena</th><th>rola przy aktywacji</th><th>przebicie</th><th>retest</th><th>wynik (${P.M} świec)</th><th>rola teraz</th><th>odl. (ATR ${RTF})</th></tr>${tb || '<tr><td colspan="8" class="mut">brak aktywnych nieprzebitych poziomów</td></tr>'}</table>`
          + `<div style="margin:4px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12.5px"><b>Statystyka ${INST} ${RTF}, ${n} świec, ${per.length} pivotów:</b> poziomy – utrzymany ${sum[0]}, porażka ${sum[1]} → <b>${f1(pc(sum[0], sum[1]))}%</b> · kontrola (± 1 ATR od pivota) – utrzymany ${sum[2]}, porażka ${sum[3]} → ${f1(pc(sum[2], sum[3]))}% · różnica ${f1(pc(sum[0], sum[1]) != null && pc(sum[2], sum[3]) != null ? pc(sum[0], sum[1]) - pc(sum[2], sum[3]) : null)} pkt proc.${ci ? ` [95% bootstrap po pivotach: ${f1(ci[0])}; ${f1(ci[1])}]` : ''}${sum[0] + sum[1] < 30 ? ' · <b>mała próba</b>' : ''}</div>`
          + `<p class="note" style="padding:4px 12px 8px">${RTF}: poziomy = pivoty ${P.k}+${P.k}, aktywne przez ${P.LB} świec od potwierdzenia. Przebicie = pierwsze zamknięcie ≥ 0,1 ATR14 po drugiej stronie niż przy aktywacji; retest = pierwsze dotknięcie ± 0,1 ATR; wynik w ${P.M} świecach: utrzymany = 0,5 ATR w kierunku przebicia, porażka = zamknięcie z powrotem. ${RTF === 'D1' ? 'D1: Barchart przeskalowany do ceny instrumentu + sesje DA Flow.' : RTF + ' z sesji DA Flow (kubełki od 23:00).'} Opis, bez kosztów.</p>`;
        $('rrWinPx').innerHTML = `${INST} · ${RTF} · do ${X[i0].lab} · cena ${PXF(cp)}`;
      }
    } else {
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
      if (!Lv || !Bc.length) $('rrWinB').innerHTML = rrBar + '<p class="note" style="padding:10px">Za mało poprzednich sesji (potrzeba 5) albo brak świec.</p>';
      else {
        const cp = Bc[Bc.length - 1][0][4], rows = Lv.L.map(([nm, lev]) => { const e = evalLevel(B, lev, Lv.tol, Lv.atr, cut), op = B[0][0][1];
          const role0 = lev >= op ? 'opór' : 'wsparcie', roleN = e.brk ? (e.dir > 0 ? (e.res === 'porażka' ? 'opór (zmiana nieudana)' : 'wsparcie (był opór)') : (e.res === 'porażka' ? 'wsparcie (zmiana nieudana)' : 'opór (było wsparcie)')) : (lev >= cp ? 'opór' : 'wsparcie');
          return {nm, lev, e, role0, roleN}; }).sort((a, b) => b.lev - a.lev).filter(r => S.rrShowB || !(r.e.brk && r.e.brk < Bc.length));
        // wykres M5 do odcięcia
        const cLo = Math.min(...Bc.map(([b]) => b[3])), cHi = Math.max(...Bc.map(([b]) => b[2])), vis = rows.filter(r => r.lev >= cLo - .3 * Lv.atr && r.lev <= cHi + .3 * Lv.atr);
        const W = 1000, H = 380, L0 = 8, R0 = 165, lo = Math.min(cLo, ...vis.map(r => r.lev)), hi = Math.max(cHi, ...vis.map(r => r.lev)), pad = (hi - lo) * .04 || 1;
        const vLo = lo - pad, vHi = hi + pad, y = v => 10 + (vHi - v) / (vHi - vLo) * (H - 30), cw = (W - L0 - R0) / Math.max(1, Bc.length), x = q => L0 + (q + .5) * cw; let g = '';
        for (const r of vis) { const col = r.roleN.startsWith('wsparcie') ? 'var(--buy)' : 'var(--sell)', dash = r.e.brk ? '' : '4 3';
          g += `<line x1="${L0}" x2="${W - R0}" y1="${y(r.lev).toFixed(1)}" y2="${y(r.lev).toFixed(1)}" stroke="${col}" stroke-dasharray="${dash}" stroke-width="${r.e.brk ? 1.6 : 1}" opacity=".85"/><text x="${W - R0 + 4}" y="${(y(r.lev) + 3).toFixed(1)}" font-size="9.5" fill="${col}">${r.nm} ${PXF(r.lev)}</text>`; }
        // v2.14 developing VA (kroczące okna 60 / 90 / 120 / 180 / 240 min i 24 h) na M5: wolumen z komórek footprintu, kubełki = bin wykresu, VA 70% jak w profilach wykresu;
        // okna sięgają w poprzednią sesję (24 h = 288 świec M5). Linie schodkowe na koniec każdej świecy: VAH / VAL cienkie, POC grubsza.
        const VAN = [60, 90, 120, 180, 240, 1440].filter(nn => (S.rrVA || {})[nn]), VAR = [];
        if (VAN.length) { const pk = ds[ds.indexOf(S.day) - 1], cellsBy = P => { const per = (P.boxes || []).map(() => []); for (const [i, p, bd, ak] of P.cells || []) if (per[i]) per[i].push([Q(Math.floor(p / bin + 1e-9) * bin), bd + ak]); return per; };
          const seq = []; if (pk) { const P = DATA[pk], per = cellsBy(P); (P.boxes || []).forEach((b, i) => { if (b) seq.push(per[i]); }); } const off = seq.length, perC = cellsBy(D); B.forEach(([, i]) => seq.push(perC[i]));
          const vaM = m => { const ks = [...m.keys()].sort((p1, p2) => p1 - p2); if (!ks.length) return null; const vs = ks.map(k => m.get(k)), tot = vs.reduce((s, v) => s + v, 0); let pi = 0; vs.forEach((v, k) => { if (v > vs[pi]) pi = k; }); let a0 = pi, a1 = pi, acc = vs[pi];
            while (acc < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) acc += vs[++a1]; else acc += vs[--a0]; } return {vah: ks[a1] + bin, poc: ks[pi] + bin / 2, val: ks[a0]}; };
          const vaCol = {60: C.r60, 90: C.r90, 120: C.r120, 180: C.r180, 240: C.r240, 1440: '#7a5af8'};
          for (const nn of VAN) { const w = Math.round(nn / 5), m = new Map(), R = [];
            for (let s = Math.max(0, off - w); s < off; s++) for (const [k, v] of seq[s]) m.set(k, (m.get(k) || 0) + v);
            for (let q = 0; q < Bc.length; q++) { const ad = off + q, rm = ad - w; for (const [k, v] of seq[ad] || []) m.set(k, (m.get(k) || 0) + v); if (rm >= 0) for (const [k, v] of seq[rm] || []) { const z = (m.get(k) || 0) - v; if (z <= 1e-9) m.delete(k); else m.set(k, z); } R.push(vaM(m)); }
            const col = vaCol[nn], st = key => { let p = ''; R.forEach((r, q) => { if (!r) return; p += `${p ? 'L' : 'M'}${(x(q) - cw / 2).toFixed(1)},${y(r[key]).toFixed(1)}H${(x(q) + cw / 2).toFixed(1)}`; }); return p; };
            g += `<path d="${st('vah')}" fill="none" stroke="${col}" stroke-width="1.1" opacity=".85"/><path d="${st('val')}" fill="none" stroke="${col}" stroke-width="1.1" opacity=".85"/><path d="${st('poc')}" fill="none" stroke="${col}" stroke-width="2.2" opacity=".75"/>`;
            VAR.push({nn, col, r: R[R.length - 1], r0: R.find(Boolean)}); } }
        Bc.forEach(([b], q) => { const up = b[4] >= b[1], col = up ? 'var(--buy)' : 'var(--sell)'; g += `<line x1="${x(q).toFixed(1)}" x2="${x(q).toFixed(1)}" y1="${y(b[2]).toFixed(1)}" y2="${y(b[3]).toFixed(1)}" stroke="${col}"/><rect x="${(x(q) - cw * .35).toFixed(1)}" y="${y(Math.max(b[1], b[4])).toFixed(1)}" width="${(cw * .7).toFixed(1)}" height="${Math.max(.8, Math.abs(y(b[1]) - y(b[4]))).toFixed(1)}" fill="${col}" opacity=".8"/>`; });
        for (const r of vis) { const e = r.e; if (e.brk && e.brk < Bc.length) g += `<text x="${x(e.brk).toFixed(1)}" y="${(y(r.lev) + (e.dir > 0 ? 13 : -5)).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--ink)">${e.dir > 0 ? '▲' : '▼'}</text>`;
          if (e.rt && e.rt < Bc.length) { const c = e.res === 'utrzymany' ? 'var(--buy)' : e.res === 'porażka' ? 'var(--sell)' : 'var(--mut)'; g += `<circle cx="${x(e.rt).toFixed(1)}" cy="${y(r.lev).toFixed(1)}" r="4.5" fill="${c}" stroke="var(--bg,#fff)" stroke-width="1.2"/>`; } }
        Bc.forEach(([b], q) => { if (q % Math.max(1, Math.ceil(Bc.length / 12)) === 0) g += `<text x="${x(q).toFixed(1)}" y="${H - 6}" font-size="9" fill="var(--mut)" text-anchor="middle">${b[0].slice(0, 5)}</text>`; });
        const tm = q => q != null && Bc[q] ? Bc[q][0][0].slice(0, 5) : '—';
        const tb = rows.map(r => { const e = r.e, rc = e.res === 'utrzymany' ? 'var(--buy)' : e.res === 'porażka' ? 'var(--sell)' : 'var(--mut)';
          return `<tr><td>${r.nm}</td><td>${PXF(r.lev)}</td><td>${r.role0}</td><td>${e.brk && e.brk < Bc.length ? (e.dir > 0 ? '▲ ' : '▼ ') + tm(e.brk) : '—'}</td><td>${e.rt && e.rt < Bc.length ? tm(e.rt) : '—'}</td><td style="color:${rc}">${e.res && (e.resT == null || e.resT < Bc.length) ? e.res : (e.rt && e.rt < Bc.length ? 'w toku' : '—')}</td><td>${r.roleN}</td><td>${((r.lev - cp) / Lv.atr).toFixed(2).replace('.', ',')}</td></tr>`; }).join('');
        const dpp = (() => { const a = ST.key.u + ST.key.p, c = ST.ctl.u + ST.ctl.p; return a && c ? ((100 * ST.key.u / a) - (100 * ST.ctl.u / c)).toFixed(1).replace('.', ',') : '—'; })();
        $('rrWinB').innerHTML = rrBar + `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block" role="img" aria-label="Zmiana roli poziomów ${INST}">${g}</svg>`
          + `<div class="mut" style="font-size:11px;padding:0 10px">linia ciągła = poziom przebity dziś, przerywana = nieprzebity · zielona = rola wsparcia, czerwona = oporu · ▲▼ przebicie · ● retest: <span style="color:var(--buy)">utrzymany</span> / <span style="color:var(--sell)">porażka</span> / <span style="color:var(--mut)">bez rozstrzygnięcia</span></div>`
          + `<table class="tb" style="width:calc(100% - 20px);margin:8px 10px;font-size:12px"><tr><th>poziom</th><th>cena</th><th>rola na otwarciu</th><th>przebicie</th><th>retest</th><th>wynik (60 min)</th><th>rola teraz</th><th>odl. (ATR)</th></tr>${tb}</table>`
          + (VAR.length ? `<table class="tb" style="width:calc(100% - 20px);margin:4px 10px 8px;font-size:12px"><tr><th>developing VA</th><th>VAH</th><th>POC</th><th>VAL</th><th>szerokość</th><th>cena wobec VA</th><th>odl. od POC (ATR5)</th></tr>${VAR.map(v => { const r = v.r; if (!r) return ''; const pos = cp > r.vah ? 'nad VAH' : cp < r.val ? 'pod VAL' : 'w VA'; return `<tr><td><span style="color:${v.col}">━</span> ${v.nn === 1440 ? 'ostatnie 24 h' : 'ostatnie ' + v.nn + ' min'}</td><td>${PXF(r.vah)}</td><td>${PXF(r.poc)}</td><td>${PXF(r.val)}</td><td>${PXF(r.vah - r.val)}</td><td>${pos}</td><td>${((cp - r.poc) / Lv.atr).toFixed(2).replace('.', ',')}</td></tr>`; }).join('')}</table>` : '')
          + `<div style="margin:4px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12.5px"><b>Statystyka ${INST}, wszystkie sesje w DA Flow (${ds.length - 5}):</b> poziomy sesji – retestów ${ST.key.u + ST.key.p + ST.key.b}, utrzymany ${ST.key.u}, porażka ${ST.key.p}, bez rozstrzygnięcia ${ST.key.b} → <b>utrzymany ${pct(ST.key)}</b> rozstrzygniętych · kontrola (siatka co ${PXF(10 * TK)}) – ${ST.ctl.u + ST.ctl.p + ST.ctl.b} retestów, utrzymany ${pct(ST.ctl)} · różnica ${dpp} pkt proc.${ST.ci ? ` [95% bootstrap po sesjach: ${ST.ci[0].toFixed(1).replace('.', ',')}; ${ST.ci[1].toFixed(1).replace('.', ',')}]` : ''}</div>`
          + `<p class="note" style="padding:4px 12px 8px">Reguła „wsparcie staje się oporem i odwrotnie”: poziom przebity zamknięciem M5 (≥ 0,05 ATR5) przy pierwszym powrocie powinien zatrzymać cenę po nowej stronie. Wynik w 12 świecach M5 od retestu: utrzymany = odejście 0,15 ATR5 w kierunku przebicia, porażka = zamknięcie z powrotem za poziomem. Poziomy: PDH, PDL, POC/VAH/VAL D-1, szczyty i dołki H1 (2+2) z D-1 i D-2, scalone w 0,05 ATR. Kontrola – te same zasady na zwykłych poziomach co ${PXF(10 * TK)}. Na wykresie poziomy w zasięgu 0,3 ATR od ceny dnia; w tabeli wszystkie. Developing VA: kroczące okna 60–240 min i 24 h (z poprzednią sesją), VA 70% z komórek footprintu – VAH / VAL cienkie, POC gruba. Test 28.11 (zmiana roli na krawędziach developing VA, 26 sesji, kontrola = siatka co ATR5/20): US500 67,5% vs 68,7% kontrola, −1,2 pkt proc. [−10,9; +9,8]; 8 rynków zbiorczo 60,2% vs 61,7%, −1,6 [−5,9; +2,8], 5457 rozstrzygniętych – bez przewagi w żadnym oknie (60–240 min, 24 h) ani na VAH / POC / VAL. Opis, bez kosztów; próba = sesje w DA Flow tego instrumentu; przedział – bootstrap po sesjach. ATR5 ${PXF(Lv.atr)}.</p>`;
        $('rrWinPx').innerHTML = `${INST} · ${S.day.slice(8)}.${S.day.slice(5, 7)} · do ${Bc[Bc.length - 1][0][0].slice(0, 5)} · cena ${PXF(cp)}`;
      } } } } }

  // v2.28 celownik w oknie Ichimoku (18.12.2026): standardowy data-xh – pion na kolumnie sesji z datą, poziom z ceną na osi.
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
            + `<svg viewBox="0 0 ${W} ${Hh}" width="100%" style="display:block;cursor:crosshair" role="img" aria-label="Ichimoku D1 ${INST}"${xhA({x0: L0, x1: W - R0, y0: 12, y1: Hh - 32, v0: vLo, v1: vHi, f: 'p', xm: 'c', xl: Array.from({length: cnt}, (_, j) => { const d = dateAt(s0 + j); return d ? `${d.slice(8)}.${d.slice(5, 7)}.${d.slice(2, 4)}${s0 + j > i0 ? '*' : ''}` : ''; }).join('|')})}>${g}</svg>`
            + `<table class="tb" style="width:calc(100% - 20px);margin:6px 10px;font-size:12px"><tr><th>stan</th><th>cena</th><th>Tenkan</th><th>Kijun</th><th>chmura dziś (A / B)</th><th>chmura za 26 sesji</th><th>ATR14 D1</th></tr>`
            + `<tr><td>${stTxt}<br><span class="mut">${pos} · ${tk} · ${ch}</span></td><td>${PXF(c)}</td><td>${PXF(TN[i0])}<br><span class="mut">${fd(TN[i0])} ATR</span></td><td>${PXF(KJ[i0])}<br><span class="mut">${fd(KJ[i0])} ATR</span></td><td>${PXF(cA)} / ${PXF(cB)}<br><span class="mut">górna krawędź ${fd(top)} ATR</span></td><td>${fA > fB ? '<span style="color:var(--buy)">rosnąca</span>' : '<span style="color:var(--sell)">spadkowa</span>'} ${PXF(fA)} / ${PXF(fB)}${twist ? `<br><span class="mut">skręt chmury w projekcji: ${dateAt(twist + 26).slice(8)}.${dateAt(twist + 26).slice(5, 7)}</span>` : ''}</td><td>${PXF(atr)}</td></tr></table>`
            + `<div style="margin:4px 10px;font-size:12px"><b>Hosoda:</b> ${pl || 'za mało pivotów'}<br>najbliższe skupiska czasu: <b>${upc}</b>${tgt.length ? `<br>cele ceny z A-B-C: ${tgt.map(([nm, v]) => `${nm} ${PXF(v)} (${fd(v)} ATR)`).join(' · ')}` : ''}</div>`
            + `<div style="margin:6px 10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:12px"><b>Test 28.11 (SPX dzienne 2007–2026, zasady ustalone przed liczeniem, bootstrap po epizodach):</b> stan BYK – zwrot 20 sesji −0,21 pkt proc. vs wszystkie dni [−0,70; +0,21], |zwrot 5 sesji| −0,49 [−0,58; −0,38]; NIEDŹWIEDŹ – zwrot 20 sesji +0,71 [−1,06; +2,29], |zwrot 5| +1,33 [+0,73; +1,96]. <b>Kierunku nie przewiduje, opisuje reżim zmienności</b> (niedźwiedź = większe wahania). Hosoda: pivot w liczbie Hosody ±1 sesja 34,5% vs 32,7% w kontroli, +1,7 pkt proc. [0,0; +3,5]; przy kontroli od 8 sesji +1,7 [−0,1; +3,4], bez liczby 9 +1,3 [−0,5; +3,2] – <b>bez stabilnej przewagi</b>.</div>`
            + `<p class="note" style="padding:2px 12px 8px">Dane D1: ${sym || 'Barchart'} (Barchart) przeskalowane ×${ratio.toFixed(4).replace('.', ',')} do ${INST} przed ${f0.slice(8)}.${f0.slice(5, 7)}, dalej sesje DA Flow (23:00–22:00). Sesje przyszłe = dni robocze pon–pt bez świąt. Ichimoku 9/26/52; pivoty 5+5; liczby Hosody 9, 17, 26, 33, 42, 65, 76 od 3 ostatnich pivotów naprzemiennych; cele N/V/E/NT. Opis, nie sygnał.</p>`;
          B.querySelectorAll('[data-ichn]').forEach(b => b.onclick = () => { S.ichN = +b.dataset.ichn; save(); render(true); });
          PX.textContent = `${INST} · D1 · ${R[i0][0].slice(8)}.${R[i0][0].slice(5, 7)} · ${n} sesji`;
        } } } } }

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

  // v2.3 okno „Footprint na poziomie: świeca teraz vs świeca źródłowa” (wzór: raport godzinowy silnika). Pas ± 0,3 ATR wokół poziomu, footprint H1 (kubełki od 23:00):
  // „teraz” = godzina ostatniego dotknięcia poziomu dziś (do świecy w widoku), „źródło” = godzina, w której poziom powstał (PDH/PDL, ONH/ONL, IBH/IBL – świeca ekstremum; VA D-1 – ostatnie dotknięcie w sesji D-1).
  // Delta na poziomie – do czytania jako weto, nie sygnał wejścia (status: opis).
  { const box = $('flWin'); if (box) { box.hidden = !S.flw;
    if (S.flw) {
      const ds = Object.keys(DATA).sort(), jd = ds.indexOf(S.day), Pk = jd > 0 ? ds[jd - 1] : null, P = Pk ? DATA[Pk] : null, lc = cols[cols.length - 1], lastI = lc.parts ? lc.parts.slice(-1)[0].idx : (lc.last ?? lc.idx);
      const rthOf = k => { const b = (DATA[k].boxes || []).filter(x => x && x[9]); return b.length ? {H: Math.max(...b.map(x => x[2])), L: Math.min(...b.map(x => x[3])), C: b[b.length - 1][4]} : null; };
      const rr = ds.slice(Math.max(0, jd - 6), jd).map(rthOf).filter(Boolean); let atr = null; if (rr.length >= 2) { const tr = []; for (let q = 1; q < rr.length; q++) tr.push(Math.max(rr[q].H - rr[q].L, Math.abs(rr[q].H - rr[q - 1].C), Math.abs(rr[q].L - rr[q - 1].C))); atr = tr.reduce((a, b) => a + b, 0) / tr.length; }
      const LV = [];   // [nazwa, cena, dzień źródła, indeks świecy źródła]
      const ext = (Dd, idxs, hi) => { let best = null; for (const i of idxs) { const b = Dd.boxes[i]; if (!b) continue; const v = hi ? b[2] : b[3]; if (best == null || (hi ? v > Dd.boxes[best][2] : v < Dd.boxes[best][3])) best = i; } return best; };
      if (P) { const ri = P.boxes.map((b, i) => b && b[9] ? i : -1).filter(i => i >= 0);
        if (ri.length) { const h = ext(P, ri, true), l = ext(P, ri, false); LV.push(['PDH', P.boxes[h][2], Pk, h], ['PDL', P.boxes[l][3], Pk, l]);
          const m = new Map(); for (const [i, p, bd, ak] of P.cells) if (P.boxes[i] && P.boxes[i][9]) { const k = Q(Math.floor(p / TK + 1e-9) * TK); m.set(k, (m.get(k) || 0) + bd + ak); }
          const ks = [...m.keys()].sort((a, b) => a - b), vs = ks.map(k => m.get(k)), tot = vs.reduce((a, b) => a + b, 0);
          if (ks.length) { let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, ac = vs[pi]; while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; }
            const lastTouch = v => { for (let q = ri.length - 1; q >= 0; q--) { const b = P.boxes[ri[q]]; if (b[3] <= v && b[2] >= v) return ri[q]; } return ri[ri.length - 1]; };
            for (const [nm, v] of [['VAH D-1', ks[a1] + TK], ['POC D-1', ks[pi] + TK / 2], ['VAL D-1', ks[a0]]]) LV.push([nm, v, Pk, lastTouch(v)]); }
          const post = P.boxes.map((b, i) => b && i > ri[ri.length - 1] ? i : -1).filter(i => i >= 0), pre = D.boxes.map((b, i) => b && !b[9] && i < D.boxes.findIndex(x => x && x[9]) ? i : -1).filter(i => i >= 0);
          const cand = [...post.map(i => [Pk, i, P.boxes[i]]), ...pre.map(i => [S.day, i, D.boxes[i]])];
          if (cand.length) { const h = cand.reduce((a, c) => c[2][2] > a[2][2] ? c : a), l = cand.reduce((a, c) => c[2][3] < a[2][3] ? c : a); LV.push(['ONH', h[2][2], h[0], h[1]], ['ONL', l[2][3], l[0], l[1]]); } } }
      const ib = ibIdx(D.boxes, lastI); if (ib) { const h = ext(D, ib, true), l = ext(D, ib, false); LV.push(['IBH', D.boxes[h][2], S.day, h], ['IBL', D.boxes[l][3], S.day, l]); }
      if (!LV.length || !atr) { $('flWinB').innerHTML = '<p class="note">Brak poziomów albo za mało sesji do ATR dla tej sesji.</p>'; }
      else {
        const sel = LV.find(l => l[0] === S.flL) || LV[0], [nm, lv, sk, si] = sel, band = .3 * atr, zone = .05 * atr, bn = Math.max(TK, S.flB || bin);
        const hourCells = (Dd, idx, upto) => { const hb = Math.floor(mmS(Dd.boxes[idx][0]) / 60), ids = new Set(); Dd.boxes.forEach((b, i) => { if (b && Math.floor(mmS(b[0]) / 60) === hb && (upto == null || i <= upto)) ids.add(i); });
          const m = new Map(); let H = -Infinity, L = Infinity, t0 = null, t1 = null; for (const i of [...ids].sort((a, b) => a - b)) { const b = Dd.boxes[i]; H = Math.max(H, b[2]); L = Math.min(L, b[3]); t0 = t0 || b[0]; t1 = b[0]; }
          for (const [i, p, bd, ak] of Dd.cells) if (ids.has(i) && Math.abs(p - lv) <= band) { const k = Q(Math.floor(p / bn + 1e-9) * bn), z = m.get(k) || {b: 0, a: 0}; z.b += bd; z.a += ak; m.set(k, z); }
          return {m, H, L, t: `${(t0 || '').slice(0, 5)}–${(t1 || '').slice(0, 5)}`, day: Dd === D ? S.day : sk}; };
        let ti = null; for (let i = lastI; i >= 0; i--) { const b = D.boxes[i]; if (b && b[3] <= lv && b[2] >= lv) { ti = i; break; } }
        const A = ti != null ? hourCells(D, ti, lastI) : null, Bs = hourCells(DATA[sk], si, null);
        const ladder = (X, lab) => { if (!X) return `<div class="flc"><b>${lab}</b><p class="mut">Dziś cena nie dotknęła poziomu (do świecy w widoku).</p></div>`;
          const ks = [...X.m.keys()].sort((a, b) => b - a), vm = Math.max(1, ...[...X.m.values()].map(z => z.a + z.b)); let sb = 0, sa = 0; for (const z of X.m.values()) { sb += z.b; sa += z.a; }
          return `<div class="flc"><b>${lab}</b> <span class="mut">${X.day.slice(8)}.${X.day.slice(5, 7)} ${X.t} · H1 H ${PXF(X.H)} L ${PXF(X.L)}</span><table class="zgt flt"><tr><th>cena</th><th>bid × ask</th><th>wolumen</th><th>Δ</th></tr>`
            + ks.map(k => { const z = X.m.get(k), d = z.a - z.b, inZ = Math.abs(k + bn / 2 - lv) <= Math.max(zone, bn / 2); return `<tr class="${inZ ? 'flz' : ''}"><td>${PXF(k)}</td><td><span class="sell">${z.b}</span> × <span class="buy">${z.a}</span></td><td><span class="krb" style="width:90px"><i style="left:0;width:${(z.a + z.b) / vm * 100}%;background:var(--bar)"></i></span> ${z.a + z.b}</td><td class="${d > 0 ? 'buy' : d < 0 ? 'sell' : ''}">${d > 0 ? '+' : ''}${d}</td></tr>`; }).join('')
            + `</table><div class="dls">w pasie: bid ${fmt(sb)} × ask ${fmt(sa)} · Δ <b class="${sa - sb >= 0 ? 'buy' : 'sell'}">${fmt(sa - sb, 1)}</b> (${sb + sa ? Math.round((sa - sb) / (sb + sa) * 100) : 0}% wolumenu)</div></div>`; };
        const h = `<div class="dls krc"><label>poziom <select id="flL">${LV.map(l => `<option value="${l[0]}"${l[0] === nm ? ' selected' : ''}>${l[0]} ${PXF(l[1])}</option>`).join('')}</select></label><span class="seg" id="flB">${[TK, TK * 2, TK * 5].map(v => `<button data-v="${v}" aria-pressed="${Math.abs(v - bn) < 1e-9}">krok ${PXF(v)}</button>`).join('')}</span><span class="mut">pas ± 0,3 ATR (${PXF(band)}) · ramka = strefa poziomu ± 0,05 ATR</span></div>`
          + `<div class="flg">${ladder(A, 'Teraz – godzina ostatniego dotknięcia')}${ladder(Bs, 'Źródło – godzina powstania poziomu')}</div>`
          + `<p class="note">Footprint H1 (godziny od 23:00) w pasie ± 0,3 ATR5 sesji kasowej wokół poziomu. „Teraz” – ostatnia godzina dziś, w której świeca M5 dotknęła poziomu, do świecy w widoku. „Źródło” – godzina świecy, w której powstało ekstremum (PDH/PDL, ONH/ONL, IBH/IBL); dla VAH/POC/VAL D-1 – ostatnie dotknięcie w sesji kasowej D-1. Delta na poziomie: weto, nie sygnał wejścia. Dane flex (rekonstrukcja). Status: <b>opis</b>.</p>`;
        $('flWinB').innerHTML = h; $('flWinPx').innerHTML = `${INST} · ${nm} ${PXF(lv)}`;
        $('flL').onchange = e => { S.flL = e.target.value; save(); render(true); };
        box.querySelectorAll('#flB button').forEach(b => b.onclick = () => { S.flB = +b.dataset.v; save(); render(true); }); } } } }

  // v1.9 okno „Cena 10 sesji z profilami”: wykres liniowy M15 / M30 / H1 (zamknięcia) z ostatnich 10 sesji; nakładki VA 70% i POC liczone z flexu DA:
  // 24 h = kroczące 288 świec 5 min, 1 / 2 / 3 / 5 dni = profil złożony z N poprzednich pełnych dób DA (stały w ciągu doby), doba = profil bieżącej doby narastająco.
  // Każda wartość z danych do końca poprzedniej świecy wykresu (bez zaglądania w przyszłość); w odtwarzaniu bieżąca sesja ucięta do świecy w widoku. Opis, nie sygnał.
  { const box = $('lnWin'); if (box) { box.hidden = !S.lnw;
    if (S.lnw) {
      const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day), show = ds.slice(Math.max(0, j - 9), j + 1), all = ds.slice(Math.max(0, j - 15), j + 1);
      const TFm = {M15: 3, M30: 6, H1: 12}, tf = TFm[S.lnTf] ? S.lnTf : 'M30', K = TFm[tf];
      const O_ = S.lnO || (S.lnO = {h24: true, d1: false, d2: false, d3: false, d5: true, dz: false}), Qn = v => Q(Math.floor(v / TK + 1e-9) * TK);
      const SER = [];   // świece 5 min: {d, t, C, m: Map(cena → wolumen)}
      for (const k of all) { const V = DATA[k], cur = k === S.day, mm = V.boxes.map(() => null);
        for (const [i, pz, bd, ak] of V.cells) { if (cur && i > RLd) continue; const m = mm[i] || (mm[i] = new Map()), q = Qn(pz); m.set(q, (m.get(q) || 0) + bd + ak); }
        V.boxes.forEach((b, i) => { if (b && !(cur && i > RLd)) SER.push({d: k, t: b[0], C: b[4], H: b[2], L: b[3], m: mm[i] || new Map()}); }); }
      const vaOf = m => { if (!m.size) return null; const ks = [...m.keys()].sort((a, b) => a - b), vs = ks.map(q => m.get(q)), tot = vs.reduce((a, b) => a + b, 0); let pi = 0; for (let q = 1; q < vs.length; q++) if (vs[q] > vs[pi]) pi = q; let a0 = pi, a1 = pi, ac = vs[pi];
        while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; } return {h: ks[a1] + TK, p: ks[pi] + TK / 2, l: ks[a0]}; };
      const addM = (A, B, sg) => { for (const [q, v] of B) { const r = (A.get(q) || 0) + sg * v; if (r <= 1e-9) A.delete(q); else A.set(q, r); } };
      const DAYP = {}; for (const k of all) { const m = new Map(); for (const x of SER) if (x.d === k) addM(m, x.m, 1); DAYP[k] = m; }
      const comp = (k, N) => { const pk = all.slice(0, all.indexOf(k)).slice(-N); if (pk.length < N) return null; const m = new Map(); for (const q of pk) addM(m, DAYP[q], 1); return vaOf(m); };
      const CMP = {}; for (const k of show) CMP[k] = {d1: comp(k, 1), d2: comp(k, 2), d3: comp(k, 3), d5: comp(k, 5)};
      // świece wykresu: paczki K świec 5 min od początku każdej doby; nakładki = stan na koniec poprzedniej świecy wykresu
      const PTS = [], roll = new Map(); let rs = 0, dayM = new Map(), dcur = null, kk = 0, grp = null;
      SER.forEach((x, i) => {
        if (x.d !== dcur) { dcur = x.d; dayM = new Map(); kk = 0; }
        if (show.includes(x.d) && kk % K === 0) { grp = {d: x.d, t: x.t, H: -Infinity, L: Infinity, h24: i >= 288 ? vaOf(roll) : null, dz: dayM.size ? vaOf(dayM) : null, ...CMP[x.d]}; PTS.push(grp); }
        if (show.includes(x.d) && grp) { grp.C = x.C; grp.H = Math.max(grp.H, x.H); grp.L = Math.min(grp.L, x.L); grp.t2 = x.t; }
        addM(roll, x.m, 1); if (i - 288 >= 0) addM(roll, SER[i - 288].m, -1); addM(dayM, x.m, 1); kk++; });
      const LAY = [['h24', '24 h', '--r60'], ['d1', '1 dzień', '--r90'], ['d2', '2 dni', '--r120'], ['d3', '3 dni', '--r180'], ['d5', '5 dni', '--r240'], ['dz', 'doba (narastająco)', '--vpk']];
      let hi = -Infinity, lo = Infinity; for (const p of PTS) { hi = Math.max(hi, p.H); lo = Math.min(lo, p.L); for (const [key] of LAY) if (O_[key] && p[key]) { hi = Math.max(hi, p[key].h); lo = Math.min(lo, p[key].l); } }
      const Wd = 1080, Hd = 430, x0 = 56, x1 = Wd - 12, y0 = 14, y1 = Hd - 34, n = PTS.length, xs = q => x0 + (n > 1 ? q * (x1 - x0) / (n - 1) : 0), ys = v => y1 - (v - lo) / ((hi - lo) || 1) * (y1 - y0), f_ = v => (+v).toFixed(DEC);
      const st = (key, f) => { let d = ''; PTS.forEach((p, q) => { const v = p[key] ? p[key][f] : null; if (v == null) return; const X = xs(q), Xn = q < n - 1 ? xs(q + 1) : X, Y = ys(v); d += (q && PTS[q - 1][key] ? `L${X},${Y}` : `M${X},${Y}`) + `L${Xn},${Y}`; }); return d; };
      let svg = `<svg viewBox="0 0 ${Wd} ${Hd}" width="100%" role="img" aria-label="Cena ${tf} z 10 sesji z VA i POC" style="font:11px var(--mono, monospace);cursor:crosshair"${xhA({x0, x1, y0, y1, v0: lo, v1: hi, f: 'p', ys: 'l', xm: 'p', xl: PTS.map(p => `${p.d.slice(8)}.${p.d.slice(5, 7)} ${p.t}`).join('|')})}>`;
      for (let g = 0; g <= 5; g++) { const v = lo + (hi - lo) * g / 5; svg += `<line x1="${x0}" x2="${x1}" y1="${ys(v)}" y2="${ys(v)}" stroke="${css('--line')}" stroke-width=".6"/><text x="${x0 - 6}" y="${ys(v) + 4}" text-anchor="end" fill="${css('--mut')}">${f_(v)}</text>`; }
      PTS.forEach((p, q) => { if (!q || PTS[q - 1].d !== p.d) svg += `<line x1="${xs(q)}" x2="${xs(q)}" y1="${y0}" y2="${y1}" stroke="${css('--line')}"/><text x="${xs(q) + 3}" y="${Hd - 18}" fill="${css('--mut')}">${p.d.slice(8)}.${p.d.slice(5, 7)}</text>`; });
      const band = key => { let out = '', seg = []; const flush = () => { if (seg.length) { const top = seg.map(([X, Xn, h]) => `L${X},${ys(h)}L${Xn},${ys(h)}`).join('').replace(/^L/, 'M'), bot = seg.slice().reverse().map(([X, Xn, , l]) => `L${Xn},${ys(l)}L${X},${ys(l)}`).join(''); out += top + bot + 'Z'; } seg = []; };
        PTS.forEach((p, q) => { const v = p[key]; if (!v) { flush(); return; } seg.push([xs(q), q < n - 1 ? xs(q + 1) : xs(q), v.h, v.l]); }); flush(); return out; };
      for (const [key, , tok] of LAY) if (O_[key]) svg += `<path d="${band(key)}" fill="${css(tok)}" fill-opacity="${key === 'd5' ? .07 : .10}" stroke="none"/>`;
      for (const [key, nm, tok] of LAY) if (O_[key]) { const c = css(tok); svg += `<g><title>${nm}: VAH / VAL (cienkie) i POC (przerywana)</title><path d="${st(key, 'h')}" fill="none" stroke="${c}" stroke-width="1.1" opacity=".75"/><path d="${st(key, 'l')}" fill="none" stroke="${c}" stroke-width="1.1" opacity=".75"/><path d="${st(key, 'p')}" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="6 3"/></g>`; }
      svg += `<polyline points="${PTS.map((p, q) => `${xs(q)},${ys(p.C)}`).join(' ')}" fill="none" stroke="${css('--ink')}" stroke-width="1.5"/>`;
      const bw = n > 1 ? (x1 - x0) / (n - 1) : 10;
      PTS.forEach((p, q) => { const tt = `${p.d.slice(8)}.${p.d.slice(5, 7)} ${p.t}–${p.t2} · zamkn. ${f_(p.C)}` + LAY.filter(([key]) => O_[key] && p[key]).map(([key, nm]) => ` · ${nm}: VAH ${f_(p[key].h)} POC ${f_(p[key].p)} VAL ${f_(p[key].l)}`).join('');
        svg += `<rect x="${xs(q) - bw / 2}" y="${y0}" width="${bw}" height="${y1 - y0}" fill="transparent"><title>${tt}</title></rect>`; });
      svg += `</svg>`;
      const last = PTS[n - 1], inn = key => { const z = PTS.filter(p => p[key]); return z.length ? Math.round(z.filter(p => p.C >= p[key].l && p.C <= p[key].h).length / z.length * 100) : null; };
      $('lnWinPx').innerHTML = `${INST} · ${show.length} sesji · ${tf}${Number.isFinite(RL) ? ' · do ' + LT : ''}`;
      $('lnWinB').innerHTML = `<div class="dls lnc"><span class="seg" id="lnTf">${Object.keys(TFm).map(q => `<button data-v="${q}" aria-pressed="${q === tf}">${q}</button>`).join('')}</span>`
        + LAY.map(([key, nm, tok]) => `<label class="chk"><input type="checkbox" data-lno="${key}" ${O_[key] ? 'checked' : ''}> <i style="display:inline-block;width:14px;height:3px;background:${css(tok)};vertical-align:middle"></i> ${nm}${O_[key] && inn(key) != null ? ` <span class="mutd">(cena w VA ${inn(key)}%)</span>` : ''}</label>`).join('') + `</div>` + svg
        + (last ? `<div class="dls">${LAY.filter(([key]) => O_[key] && last[key]).map(([key, nm]) => `<span>${nm}: VAH <b>${f_(last[key].h)}</b> · POC <b>${f_(last[key].p)}</b> · VAL <b>${f_(last[key].l)}</b></span>`).join('')}</div>` : '')
        + `<p class="note">Linia = zamknięcia świec ${tf} (paczki świec 5 min od początku doby DA 23:00). VA 70% (wypełnione pasmo w kolorze nakładki) i POC z wolumenu flex DA (krok ceny instrumentu): 24 h = kroczące ostatnie 288 świec 5 min; 1 / 2 / 3 / 5 dni = profil złożony z 1 / 2 / 3 / 5 poprzednich pełnych dób (stały w ciągu doby); doba = profil bieżącej doby narastająco. Wartości z danych do końca poprzedniej świecy wykresu. Test 15.11: powrót do POC z VA 24 h – bez przewagi (trafność 60% vs 76% dla VA doby); reguły na VA 24 h i 5 dni (akceptacja, powrót, krawędź, zbieżne POC) – bez przewagi. Najedź na wykres – wartości w danej świecy. Opis, nie sygnał.</p>`;
      box.querySelectorAll('#lnTf button').forEach(b => b.onclick = () => { S.lnTf = b.dataset.v; save(); render(true); });
      box.querySelectorAll('[data-lno]').forEach(b => b.onchange = () => { S.lnO[b.dataset.lno] = b.checked; save(); render(true); });
    } } }
  // v2.23+v6b okno „Migracja VA” (PODGLĄD v6b, 05.12.2026): osobne ukrywanie górnego/dolnego paska, zoom i przesuwanie wykresu.
  // v6: interwał M5/M15/M30/M60, zakres 1/3/5 sesji, ukrywanie pasków.
  // v5c: min/max ATR dla każdej godziny (schodki co 60 min, migracja zakresu).
  // HVN wokół POC = ciągły odcinek profilu zawierający bieg POC, w obie strony dopóki wolumen biegu ≥ 80% wolumenu POC
  // (ten sam próg co strefy HVN w funkcji nodes() footprintu DA Flow; tu na surowym profilu okna, bez wygładzania i bez ucinania na LVN).
  // Pasmo HVN: kreskowanie ukośne w kolorze zakresu, inne niż wypełnienie VA. Osobny checkbox HVN (domyślnie wył.) i przycisk „wszystkie HVN”.
  // Powiększenie: ⛶ na całą stronę (już w nagłówku, stan zapamiętywany) oraz uchwyt zmiany rozmiaru; wykres rysuje się w nowym rozmiarze, rozmiar w localStorage.
  // ATR godzinowy: pasek 24 h w stopce (nie nachodzi na wykres/tabelę), przełącznik, stan S.vmAtr w localStorage.
  // Linie ATR: dla każdej godziny w widoku max ≈ dołek + ATR_h, min ≈ szczyt − ATR_h (ATR_h = ost. 10 dni tej godziny). Odcinki od początku do końca godziny; bieżąca do prawej krawędzi. Schodki co 60 min z cienkimi pionowymi łącznikami. Pasmo (wypełnienie) szerokości 2·ATR − zakres; ≤ 0 = zanik. Etykiety tylko bieżąca (z szerokością pasma). Skala Y obejmuje tylko linie bieżącej godziny; starsze przycinane (clip). S.vmAtrL, S.vmAtrAll (domyślnie wszystkie).
  // Tylko wersja wewnętrzna (nie Nauka). Opis, nie sygnał.
  { const box = $('vmWin'); if (box) { if (window.DAF_LOCK === 'nauka') S.vmw = false; box.hidden = !S.vmw;
    if (S.vmw) {
      const WINS = [[60, '60 min', '--r60'], [90, '90 min', '--r90'], [120, '120 min', '--r120'], [150, '150 min', '--vm150'], [180, '180 min', '--r180'], [240, '240 min', '--r240'], [1440, '24 h', '--vm24']];
      const O_ = S.vmO || (S.vmO = {}); for (const [m] of WINS) { if (!O_['w' + m]) O_['w' + m] = {p: true, v: false, m: false, n: false}; if (O_['w' + m].m == null) O_['w' + m].m = false; if (O_['w' + m].n == null) O_['w' + m].n = false; }
      if (S.vmD == null) S.vmD = true; if (S.vmM == null) S.vmM = !!S.vmD; if (S.vmN == null) S.vmN = false; if (S.vmAtr == null) S.vmAtr = true; if (S.vmAtrL == null) S.vmAtrL = true; if (S.vmAtrAll == null) S.vmAtrAll = true; if (S.vmAtrH2 == null) S.vmAtrH2 = false;
      if (![5, 15, 30, 60].includes(+S.vmTf)) S.vmTf = 5; if (![1, 3, 5].includes(+S.vmSpan)) S.vmSpan = 1;
      if (S.vmHideTop == null && S.vmHideBot == null) { S.vmHideTop = !!S.vmBare; S.vmHideBot = !!S.vmBare; }
      if (S.vmHideTop == null) S.vmHideTop = false; if (S.vmHideBot == null) S.vmHideBot = false;
      S.vmBare = !!(S.vmHideTop && S.vmHideBot);
      const vmTf = +S.vmTf, vmSpan = +S.vmSpan, tfLab = {5: 'M5', 15: 'M15', 30: 'M30', 60: 'M60'};
      const hideTop = !!S.vmHideTop, hideBot = !!S.vmHideBot, anyHide = hideTop || hideBot;
      const setVmHide = (top, bot) => { S.vmHideTop = !!top; S.vmHideBot = !!bot; S.vmBare = !!(S.vmHideTop && S.vmHideBot); save(); render(true); };
      if (anyHide && !S.vmFull && !S.vmSz && !S.vmBareSz) {
        const r0 = box.getBoundingClientRect();
        if (r0.height >= 400) S.vmBareSz = {w: Math.round(r0.width), h: Math.round(r0.height)};
      }
      if (!anyHide) S.vmBareSz = null;
      box.classList.toggle('vmbare', !!S.vmBare);
      box.classList.toggle('vmhidetop', hideTop);
      box.classList.toggle('vmhidebot', hideBot);
      const ensureHdr = (id, onClick) => {
        if (box[id]) return box[id];
        const hd = $('vmWinH'), x = $('vmWinX'); if (!hd || !x) return null;
        const b = document.createElement('button'); b.id = id; b.className = 'cpw'; b.type = 'button';
        hd.insertBefore(b, hd.querySelector('.cpw') || x);
        b.addEventListener('click', e => { e.stopPropagation(); onClick(e); });
        box[id] = b; return b;
      };
      const bTop = ensureHdr('vmTopBtn', () => setVmHide(!S.vmHideTop, S.vmHideBot));
      const bBot = ensureHdr('vmBotBtn', () => setVmHide(S.vmHideTop, !S.vmHideBot));
      const bBoth = ensureHdr('vmBareBtn', () => { const on = !(S.vmHideTop && S.vmHideBot); setVmHide(on, on); });
      if (bTop) { bTop.textContent = 'T'; bTop.title = hideTop ? 'Pokaż górny pasek (tytuł i przyciski, skrót T)' : 'Ukryj górny pasek (tytuł i przyciski, skrót T)'; bTop.setAttribute('aria-pressed', hideTop ? 'true' : 'false'); }
      if (bBot) { bBot.textContent = 'D'; bBot.title = hideBot ? 'Pokaż dolny pasek (ATR, tabela i opis, skrót D)' : 'Ukryj dolny pasek (ATR, tabela i opis, skrót D)'; bBot.setAttribute('aria-pressed', hideBot ? 'true' : 'false'); }
      if (bBoth) { bBoth.textContent = S.vmBare ? '▾' : '▴'; bBoth.title = S.vmBare ? 'Pokaż oba paski (B)' : 'Ukryj oba paski (B)'; bBoth.setAttribute('aria-pressed', S.vmBare ? 'true' : 'false'); }
      const Qn = v => Q(Math.floor(v / TK + 1e-9) * TK), f_ = v => v == null ? '–' : (+v).toFixed(DEC).replace('.', ','), midOf = v => v ? (v.h + v.l) / 2 : null;
      const capVmSz = sz => {
        if (!sz || !Number.isFinite(+sz.w) || !Number.isFinite(+sz.h)) return null;
        const maxW = Math.max(640, (window.innerWidth || 1200) - 16), maxH = Math.max(360, (window.innerHeight || 800) - 16);
        const w = Math.round(Math.min(Math.max(+sz.w, Math.min(720, maxW)), maxW));
        const h = Math.round(Math.min(Math.max(+sz.h, Math.min(440, maxH)), maxH));
        if (w < 600 || h < 320) return null;
        return {w, h};
      };
      // przywróć rozmiar / pełny ekran (przed pomiarem wykresu); stale / zbyt duże S.vmSz obcinamy do viewportu
      if (S.vmFull) { box.classList.add('wfull'); const fb = [...box.querySelectorAll('.vawh .cpw')].find(z => z.textContent === '⛶' || z.textContent === '🗗'); if (fb) { fb.textContent = '🗗'; fb.title = 'Zmniejsz do okna (Esc)'; } }
      else { box.classList.remove('wfull'); const fb = [...box.querySelectorAll('.vawh .cpw')].find(z => z.textContent === '⛶' || z.textContent === '🗗'); if (fb) { fb.textContent = '⛶'; fb.title = 'Na całą stronę (Esc – powrót)'; } }
      if (!S.vmFull) {
        const sz = capVmSz(S.vmSz) || (anyHide ? capVmSz(S.vmBareSz) : null);
        if (sz) {
          if (S.vmSz && (sz.w !== S.vmSz.w || sz.h !== S.vmSz.h)) { S.vmSz = sz; save(); }
          box.style.width = sz.w + 'px'; box.style.height = sz.h + 'px'; box.classList.add('vmsz');
          const topNow = parseFloat(box.style.top);
          const top0 = Number.isFinite(topNow) ? topNow : (box.getBoundingClientRect().top || 130);
          if (top0 + sz.h > (window.innerHeight || 0) - 8) box.style.top = Math.max(8, (window.innerHeight || sz.h) - 8 - sz.h) + 'px';
          const leftNow = parseFloat(box.style.left);
          const left0 = Number.isFinite(leftNow) ? leftNow : (box.getBoundingClientRect().left || 0);
          if (left0 + sz.w > (window.innerWidth || 0) - 8) box.style.left = Math.max(8, (window.innerWidth || sz.w) - 8 - sz.w) + 'px';
        } else { box.style.width = ''; box.style.height = ''; box.classList.remove('vmsz'); }
      }
      if (!S.vmFull) {
        const pad = 8, vh = window.innerHeight || 800, vw = window.innerWidth || 1200;
        const r = box.getBoundingClientRect();
        let top = r.top, left = r.left, h = r.height, w = r.width;
        if (h > vh - 2 * pad) { /* height capped by CSS; just pin to the top padding */ top = pad; }
        else if (top + h > vh - pad) top = Math.max(pad, vh - pad - h);
        if (top < pad && h <= vh - 2 * pad) top = pad;
        if (left + w > vw - pad) left = Math.max(pad, vw - pad - w);
        if (left < pad) left = pad;
        if (Math.abs(top - r.top) > 1) box.style.top = top + 'px';
        if (Math.abs(left - r.left) > 1) box.style.left = left + 'px';
      }
      const hasH = box.classList.contains('wfull') || box.classList.contains('vmsz'), bodyW = ($('vmWinB') && $('vmWinB').clientWidth) || 1088, bodyH = ($('vmWinB') && $('vmWinB').clientHeight) || 0;
      const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day), CV = DATA[S.day];
      const vis0 = Math.max(0, j - vmSpan + 1), visDays = ds.slice(vis0, j + 1), visSet = new Set(visDays);
      const all0 = Math.max(0, vis0 - 2), all = ds.slice(all0, j + 1);
      const ckey = [INST, S.day, TK, DEC, all.join(','), CV && CV.boxes ? CV.boxes.length : 0, (CV && CV.cells || []).length, CV && CV.boxes && CV.boxes.length ? CV.boxes[CV.boxes.length - 1][0] : '', Number.isFinite(RLd) ? RLd : 'x', 'hvn80-v6'].join('|');
      let C = (window._vmC && window._vmC.key === ckey) ? window._vmC.v : null;
      if (!C) {
        const vaOf = m => { if (!m.size) return null; const ks = [...m.keys()].sort((a, b) => a - b), vs = ks.map(q => m.get(q)), tot = vs.reduce((a, b) => a + b, 0); let pi = 0; for (let q = 1; q < vs.length; q++) if (vs[q] > vs[pi]) pi = q; let a0 = pi, a1 = pi, ac = vs[pi];
          while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; }
          const thr = .8 * vs[pi]; let n0 = pi, n1 = pi; while (n0 > 0 && vs[n0 - 1] >= thr) n0--; while (n1 < ks.length - 1 && vs[n1 + 1] >= thr) n1++;
          return {h: ks[a1] + TK, p: ks[pi] + TK / 2, l: ks[a0], nh: ks[n1] + TK, nl: ks[n0]}; };
        const addM = (A, B, sg) => { for (const [q, v] of B) { const r = (A.get(q) || 0) + sg * v; if (r <= 1e-9) A.delete(q); else A.set(q, r); } };
        const SER = [];
        for (const k of all) { const V = DATA[k], cur = k === S.day, mm = V.boxes.map(() => null);
          for (const [i, pz, bd, ak] of (V.cells || [])) { if (cur && i > RLd) continue; const m = mm[i] || (mm[i] = new Map()), q = Qn(pz); m.set(q, (m.get(q) || 0) + bd + ak); }
          V.boxes.forEach((b, i) => { if (b && !(cur && i > RLd)) SER.push({d: k, t: b[0], o: b[1], h: b[2], l: b[3], c: b[4], m: mm[i] || new Map(), cur}); }); }
        const maps = WINS.map(() => new Map()), PT5 = []; let dayM = new Map(), dcur = null, kk = 0;
        SER.forEach((x, i) => {
          if (x.d !== dcur) { dcur = x.d; dayM = new Map(); kk = 0; }
          WINS.forEach(([m], w) => { const n = m / 5; addM(maps[w], x.m, 1); if (i - n >= 0) addM(maps[w], SER[i - n].m, -1); });
          addM(dayM, x.m, 1); kk++;
          if (visSet.has(x.d)) PT5.push({d: x.d, t: x.t, o: x.o, h: x.h, l: x.l, c: x.c, w: WINS.map(([m], w) => i >= m / 5 - 1 ? vaOf(maps[w]) : null), dz: kk >= 6 ? vaOf(dayM) : null}); });
        C = {PT5}; window._vmC = {key: ckey, v: C};
      }
      const aggTf = (src, tf) => {
        const vis = src.filter(p => visSet.has(p.d));
        if (tf === 5) return vis;
        const out = []; let cur = null;
        const buck = t => Math.floor(mmS(t) / tf);
        const lab = q => { const mm_ = (23 * 60 + q * tf) % 1440; return String(Math.floor(mm_ / 60)).padStart(2, '0') + ':' + String(mm_ % 60).padStart(2, '0'); };
        for (const p of vis) {
          const b = p.d + '#' + buck(p.t);
          if (!cur || cur._b !== b) { cur = {d: p.d, t: lab(buck(p.t)), o: p.o, h: p.h, l: p.l, c: p.c, w: p.w, dz: p.dz, _b: b}; out.push(cur); }
          else { cur.h = Math.max(cur.h, p.h); cur.l = Math.min(cur.l, p.l); cur.c = p.c; cur.w = p.w; cur.dz = p.dz; }
        }
        return out;
      };
      const PT = aggTf(C.PT5, vmTf), n = PT.length;
      { const zKey = [INST, S.day, vmTf, vmSpan].join('|');
        let Z = window._vmZ;
        if (!Z || Z.key !== zKey || !Number.isFinite(Z.i0)) window._vmZ = { key: zKey, n, i0: 0, i1: Math.max(0, n - 1), yLo: null, yHi: null };
        else {
          const prevN = Z.n || n, atRight = Z.i1 >= prevN - 1.05, w = Math.max(1, Z.i1 - Z.i0);
          if (atRight && n !== prevN) { Z.i1 = n - 1; Z.i0 = Math.max(0, Z.i1 - w); }
          else { if (Z.i1 > n - 1) Z.i1 = n - 1; if (Z.i0 < 0) Z.i0 = 0; if (Z.i0 >= Z.i1) { Z.i0 = 0; Z.i1 = Math.max(0, n - 1); } }
          Z.n = n; Z.key = zKey;
        }
      }
      if (n < 3) { $('vmWinPx').textContent = INST + ' · ' + S.day; $('vmWinB').innerHTML = '<p class="note" style="padding:10px">Za mało świec M5 w tej sesji.</p>'; }
      else {
        const on = (m, k) => !!O_['w' + m][k];
        const Z = window._vmZ, visQ = q => q >= Z.i0 - 0.6 && q <= Z.i1 + 0.6, yMan = Z.yLo != null && Z.yHi != null && Z.yHi > Z.yLo;
        let hi = -Infinity, lo = Infinity;
        if (yMan) { lo = Z.yLo; hi = Z.yHi; }
        else {
          PT.forEach((p, q) => { if (!visQ(q)) return; hi = Math.max(hi, p.h); lo = Math.min(lo, p.l); if ((S.vmD || S.vmM || S.vmN) && p.dz) { if (S.vmD) { hi = Math.max(hi, p.dz.h); lo = Math.min(lo, p.dz.l); } else { if (S.vmM) { const md = midOf(p.dz); hi = Math.max(hi, md); lo = Math.min(lo, md); } if (S.vmN && p.dz.nh != null) { hi = Math.max(hi, p.dz.nh); lo = Math.min(lo, p.dz.nl); } } }
          WINS.forEach(([m], w) => { const v = p.w[w]; if (!v) return; if (on(m, 'p')) { hi = Math.max(hi, v.p); lo = Math.min(lo, v.p); } if (on(m, 'v')) { hi = Math.max(hi, v.h); lo = Math.min(lo, v.l); } else if (on(m, 'm')) { const md = midOf(v); hi = Math.max(hi, md); lo = Math.min(lo, md); } if (on(m, 'n') && v.nh != null) { hi = Math.max(hi, v.nh); lo = Math.min(lo, v.nl); } }); });
          if (!Number.isFinite(hi) || !Number.isFinite(lo) || hi <= lo) { hi = -Infinity; lo = Infinity; PT.forEach(p => { hi = Math.max(hi, p.h); lo = Math.min(lo, p.l); }); }
        }
        const arr = d => d == null ? '–' : d > 1e-9 ? `<span class="vmu">↑ +${f_(d)}</span>` : d < -1e-9 ? `<span class="vmd">↓ −${f_(-d)}</span>` : '<span class="mut">→ 0</span>';
        const place = (poc, dz) => !dz ? '<span class="mut">–</span>' : poc > dz.h + 1e-9 ? '<span class="vmu">▲ nad VAH</span>' : poc < dz.l - 1e-9 ? '<span class="vmd">▼ pod VAL</span>' : '● w VA';
        const row = (name, tok, a, b, vsDz) => { const md = midOf(a), dif = (x, y, k) => x && y ? (k === 'm' ? midOf(x) - midOf(y) : x[k] - y[k]) : null, hvn = a && a.nh != null ? `${f_(a.nh)} / ${f_(a.nl)}` : '–';
          return `<tr${name.indexOf('dziś') === 0 ? ' class="vmt"' : ''}><td><i class="vmsw" style="background:${css(tok)}"></i>${name}</td><td>${a ? f_(a.p) : '–'}</td><td>${a ? f_(md) : '–'}</td><td>${a ? f_(a.h) : '–'}</td><td>${a ? f_(a.l) : '–'}</td><td>${hvn}</td><td>${vsDz && a ? place(a.p, vsDz) : '—'}</td><td>${arr(dif(a, b, 'p'))}</td><td>${arr(dif(a, b, 'm'))}</td><td>${arr(dif(a, b, 'h'))}</td><td>${arr(dif(a, b, 'l'))}</td></tr>`; };
        const pAbs = p => ds.indexOf(p.d) * 1440 + mmS(p.t);
        const q15 = q => { const t0 = pAbs(PT[q]); for (let i = q - 1; i >= 0; i--) if (t0 - pAbs(PT[i]) >= 15 - 1e-9) return i; return Math.max(0, q - 1); };
        const rowsAt = q => { const p = PT[q], pr = PT[q15(q)];
          const dobaNm = p.d === S.day ? 'dziś (doba)' : ('sesja ' + p.d.slice(8) + '.' + p.d.slice(5, 7));
          let h = row(dobaNm, '--poc', p.dz, pr.dz, null);
          WINS.forEach(([m, nm, tok], w) => { if (!p.w[w]) h += `<tr><td><i class="vmsw" style="background:${css(tok)}"></i>${nm}</td><td colspan="10" class="mut" style="text-align:left">za mało świec w oknie</td></tr>`; else h += row(nm, tok, p.w[w], pr.w[w], p.dz); });
          return h; };
        const allN = S.vmN && WINS.every(([m]) => on(m, 'n'));
        const ctl0 = `<div class="vmc vmc0"><span class="seg" title="Interwał świec. Agregacja z M5 (OHLC). Okna VA, POC, mid i HVN liczone nadal w minutach; schodki migracji co zamknięcie świecy interwału.">${[5, 15, 30, 60].map(v => `<button type="button" data-vmtf="${v}" aria-pressed="${vmTf === v}">${tfLab[v]}</button>`).join('')}</span><span class="seg" title="Zakres widoku: bieżąca sesja albo 3 / 5 poprzednich sesji (wraz z bieżącą).">${[[1, 'Intraday'], [3, '3 sesje'], [5, '5 sesji']].map(([v, lab]) => `<button type="button" data-vmsp="${v}" aria-pressed="${vmSpan === v}">${lab}</button>`).join('')}</span><button type="button" id="vmHideTop" class="vmhide" aria-pressed="${hideTop ? 'true' : 'false'}" title="Ukryj nagłówek i wiersz przycisków (skrót T)">${hideTop ? 'Pokaż górny' : 'Ukryj górny'}</button><button type="button" id="vmHideBot" class="vmhide" aria-pressed="${hideBot ? 'true' : 'false'}" title="Ukryj pasek ATR, tabelę i opis (skrót D)">${hideBot ? 'Pokaż dolny' : 'Ukryj dolny'}</button><button type="button" id="vmBare" class="vmhide" aria-pressed="${S.vmBare ? 'true' : 'false'}" title="Ukryj oba paski naraz (skrót B)">${S.vmBare ? 'Pokaż paski' : 'Ukryj paski'}</button></div>`;
        const ctl = ctl0 + `<div class="vmc"><span class="seg"><button id="vmAll1">wszystko wł.</button><button id="vmAll0">wszystko wył.</button><button id="vmPoc">same POC</button><button id="vmVa">same VAH/VAL</button><button id="vmHvnAll" aria-pressed="${allN}">wszystkie HVN</button></span><label class="chk"><input type="checkbox" id="vmDz" ${S.vmD ? 'checked' : ''}> <i class="vmsw" style="background:${css('--va')}"></i> dzisiejsze VA (pasmo + POC)</label><label class="chk"><input type="checkbox" id="vmMid" ${S.vmM ? 'checked' : ''}> <i class="vmsw vmmid" style="border-color:${css('--va')}"></i> mid dziś</label><label class="chk"><input type="checkbox" id="vmHvn" ${S.vmN ? 'checked' : ''}> <i class="vmsw vmhvn" style="color:${css('--poc')}"></i> HVN dziś</label><label class="chk" title="ATR każdej godziny zegarowej (czas PL): średni zakres high−low świecy H1 z ostatnich 10 dni handlowych, w których ta godzina jest w danych M5. Bieżąca godzina: dotychczasowy zakres / ATR."><input type="checkbox" id="vmAtrOn" ${S.vmAtr ? 'checked' : ''}> ATR godzinowy (10 dni)</label><label class="chk" title="Min/max ATR każdej godziny na wykresie (schodki co 60 min): max ≈ dołek godziny + ATR z 10 dni, min ≈ szczyt − ATR. Bieżąca godzina na żywo, do prawej krawędzi. Gdy zakres ≥ ATR, odcinek jest czerwony (wyczerpany). Pasmo między liniami pokazuje, gdzie zakres potencjalnego ruchu się zawęża. Opis wielkości ruchu, nie kierunku."><input type="checkbox" id="vmAtrL" ${S.vmAtrL ? 'checked' : ''}> Linie ATR na wykresie</label><span class="seg" title="Wszystkie godziny (schodki co 60 min) albo tylko bieżąca."><button type="button" id="vmAtrAll" aria-pressed="${S.vmAtrAll !== false}">wszystkie</button><button type="button" id="vmAtrCur" aria-pressed="${S.vmAtrAll === false}">tylko bieżąca</button></span><label class="chk" title="Cienkie linie od otwarcia bieżącej godziny ± ATR/2. Domyślnie wyłączone."><input type="checkbox" id="vmAtrH2" ${S.vmAtrH2 ? 'checked' : ''}> Otwarcie ± ATR/2</label></div>`
          + `<div class="vmc">${WINS.map(([m, nm, tok]) => `<span class="vmg"><i class="vmsw" style="background:${css(tok)}"></i><b>${nm}</b> <label class="chk"><input type="checkbox" data-vmp="${m}" ${on(m, 'p') ? 'checked' : ''}> POC</label><label class="chk"><input type="checkbox" data-vmv="${m}" ${on(m, 'v') ? 'checked' : ''}> VAH/VAL</label><label class="chk"><input type="checkbox" data-vmm="${m}" ${on(m, 'm') ? 'checked' : ''}> mid</label><label class="chk"><input type="checkbox" data-vmn="${m}" ${on(m, 'n') ? 'checked' : ''}> HVN</label></span>`).join('')}</div>`;
        if (!yMan) { const pad = (hi - lo) * .04 || TK; hi += pad; lo -= pad; }
        let Wd = Math.max(800, Math.round(bodyW - 8)), Hd = 460;
        const padH = h => String(h).padStart(2, '0');
        const spanH = h => padH(h) + ':00–' + padH((h + 1) % 24) + ':00';
        const fdA = k => k ? k.slice(8) + '.' + k.slice(5, 7) : '';
        const fA = v => { if (v == null || !Number.isFinite(+v)) return '–'; return (+v).toFixed(Math.abs(+v) >= 100 ? 0 : 1).replace('.', ','); };
        const hhA = t => +String(t).slice(0, 2);
        const h1of = (boxes, h, iLast) => { let hi = -Infinity, lo = Infinity, nB = 0, lim = iLast == null ? boxes.length - 1 : iLast;
          for (let i = 0; i < boxes.length; i++) { const b = boxes[i]; if (!b || i > lim) continue; if (hhA(b[0]) !== h) continue; hi = Math.max(hi, b[2]); lo = Math.min(lo, b[3]); nB++; }
          return nB ? {r: hi - lo, n: nB} : null; };
        const dsA = Object.keys(DATA).sort(), ATRN = 10;
        const atrMemo = (window._vmAtrC && window._vmAtrC.inst === INST) ? window._vmAtrC.m : ((window._vmAtrC = {inst: INST, m: new Map()}), window._vmAtrC.m);
        const atrRowsOf = day => {
          if (atrMemo.has(day)) return atrMemo.get(day);
          const prevA = dsA.slice(0, Math.max(0, dsA.indexOf(day))), rows = [];
          for (let h = 0; h < 24; h++) {
            const sm = [];
            for (let k = prevA.length - 1; k >= 0 && sm.length < ATRN; k--) { const V = DATA[prevA[k]]; if (!V || !V.boxes) continue; const z = h1of(V.boxes, h, null); if (z) sm.push({k: prevA[k], r: z.r, n: z.n}); }
            sm.reverse();
            if (sm.length) rows.push({h, atr: sm.reduce((a, s) => a + s.r, 0) / sm.length, n: sm.length, from: sm[0].k, to: sm[sm.length - 1].k, sm});
          }
          atrMemo.set(day, rows); return rows;
        };
        const atrAt = (day, h) => { const z = atrRowsOf(day).find(r => r.h === h); return z && Number.isFinite(z.atr) ? z.atr : null; };
        const atrRows = atrRowsOf(S.day), prevA = dsA.slice(0, Math.max(0, dsA.indexOf(S.day)));
        const atrByH = new Map(atrRows.map(z => [z.h, z]));
        const hOrd = [23, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22].filter(h => atrByH.has(h) || PT.some(p => p.d === S.day && hhA(p.t) === h));
        const lastCur = [...PT].reverse().find(p => p.d === S.day) || PT[n - 1];
        const hNow = hhA(lastCur.t);
        let curHi = -Infinity, curLo = Infinity, curN = 0;
        for (const p of PT) if (p.d === S.day && hhA(p.t) === hNow) { curHi = Math.max(curHi, p.h); curLo = Math.min(curLo, p.l); curN++; }
        const curRg = curN ? curHi - curLo : null, atrNow = atrByH.get(hNow), curPct = atrNow && curRg != null && atrNow.atr > 0 ? 100 * curRg / atrNow.atr : null;
        let q0 = -1, curOp = null, atrPmx = null, atrPmn = null, atrH2u = null, atrH2d = null, atrExh = !!(curPct != null && curPct >= 100);
        const atrHrs = [];
        { let rec = null; const flush = () => { if (rec && rec.n) atrHrs.push(rec); rec = null; };
          PT.forEach((p, q) => { const h = hhA(p.t), d = p.d; if (rec && (rec.h !== h || rec.d !== d)) flush(); if (!rec) rec = {d, h, q0: q, q1: q, hi: p.h, lo: p.l, op: p.o, n: 0}; rec.q1 = q; rec.hi = Math.max(rec.hi, p.h); rec.lo = Math.min(rec.lo, p.l); rec.n++; });
          flush();
          for (const r of atrHrs) {
            r.atr = atrAt(r.d, r.h); r.rng = r.hi - r.lo;
            r.pmx = r.atr != null ? r.lo + r.atr : null; r.pmn = r.atr != null ? r.hi - r.atr : null;
            r.band = r.atr != null ? 2 * r.atr - r.rng : null; r.exh = r.atr != null && r.rng >= r.atr - 1e-12; r.cur = r.d === S.day && r.h === hNow;
          }
        }
        const rCur = atrHrs.find(z => z.cur);
        if (rCur) { q0 = rCur.q0; curOp = rCur.op; atrPmx = rCur.pmx; atrPmn = rCur.pmn; atrExh = !!rCur.exh; }
        if (atrNow && curOp != null && Number.isFinite(atrNow.atr)) { atrH2u = curOp + atrNow.atr / 2; atrH2d = curOp - atrNow.atr / 2; }
        let atrNar = null;
        for (const r of atrHrs) if (r.band != null && r.band > 0 && (atrNar == null || r.band < atrNar.band - 1e-12 || (Math.abs(r.band - atrNar.band) < 1e-12 && r.cur))) atrNar = r;
        if (S.vmAtrL && !yMan) {
          const curVis = !!(rCur && !(rCur.q1 < Z.i0 - 0.6 || rCur.q0 > Z.i1 + 0.6));
          const ext = []; if (curVis && atrPmx != null) ext.push(atrPmx, atrPmn); if (curVis && S.vmAtrH2 && atrH2u != null) ext.push(atrH2u, atrH2d);
          if (ext.length) { const hi0 = hi, lo0 = lo; for (const v of ext) if (Number.isFinite(v)) { hi = Math.max(hi, v); lo = Math.min(lo, v); } if (hi > hi0 + 1e-9 || lo < lo0 - 1e-9) { const p2 = (hi - lo) * .03 || TK; hi += p2; lo -= p2; } }
        }
        const nMin = atrRows.length ? Math.min(...atrRows.map(z => z.n)) : 0, nMax = atrRows.length ? Math.max(...atrRows.map(z => z.n)) : 0;
        const nLab = !atrRows.length ? 'brak dni' : nMin === nMax ? nMax + ' dni' : nMin + '–' + nMax + ' dni';
        const atrMx = Math.max(1e-9, ...atrRows.map(z => z.atr));
        let atrBox = '';
        if (S.vmAtr) {
          const nowTxt = spanH(hNow) + ': ' + fA(curRg) + ' / ' + (atrNow ? fA(atrNow.atr) : '–') + ' pkt, ' + (curPct == null ? '–' : Math.round(curPct) + '%');
          const cells = hOrd.map(h => {
            const z = atrByH.get(h), cur = h === hNow, pct = cur && z && curRg != null && z.atr > 0 ? Math.max(0, Math.min(100, 100 * curRg / z.atr)) : 0;
            const bh = z ? Math.max(2, Math.round(28 * z.atr / atrMx)) : 2;
            const col = cur && curPct != null ? (curPct >= 100 ? 'var(--sell)' : curPct >= 75 ? 'var(--hot)' : 'var(--va)') : 'var(--va)';
            const ttl = 'godz. ' + spanH(h) + ' PL · ATR ' + (z ? fA(z.atr) : '–') + ' pkt' + (z ? ' · średnia z ' + z.n + ' dni (' + fdA(z.from) + '–' + fdA(z.to) + ')' : ' · brak historii') + (cur && curRg != null ? ' · teraz ' + fA(curRg) + ' pkt (' + (curPct == null ? '–' : Math.round(curPct) + '%') + ')' : '');
            return '<span class="vmatr-h' + (cur ? ' cur' : '') + '" data-h="' + h + '" data-atr="' + (z ? z.atr : '') + '" data-n="' + (z ? z.n : 0) + '" title="' + ttl + '"><span class="vmatr-bar" style="height:' + bh + 'px;background:' + (cur ? col : 'color-mix(in srgb, var(--va) 70%, var(--line))') + '">' + (cur && z ? '<i style="height:' + pct + '%"></i>' : '') + '</span><span class="av">' + (z ? fA(z.atr) : '–') + '</span><span class="hh">' + padH(h) + '</span></span>';
          }).join('');
          atrBox = '<div id="vmAtr" data-hnow="' + hNow + '" data-currg="' + (curRg == null ? '' : curRg) + '" data-curpct="' + (curPct == null ? '' : curPct) + '" data-nlab="' + nLab + '"><div class="vmatr-hd"><span>ATR godzinowy · ost. ' + nLab + ' (czas PL)</span><span class="now">teraz ' + nowTxt + '</span></div><div class="vmatr-row">' + cells + '</div></div>';
        }
        window._vmAtr = {rows: atrRows, hNow, curRg, curPct, nLab, day: S.day, inst: INST, nPrev: prevA.length, curHi, curLo, curOp, atr: atrNow ? atrNow.atr : null, pmx: atrPmx, pmn: atrPmn, band: rCur && rCur.band, h2u: atrH2u, h2d: atrH2d, exh: atrExh, q0, vmAtrL: !!S.vmAtrL, vmAtrAll: S.vmAtrAll !== false, vmAtrH2: !!S.vmAtrH2, vmTf, vmSpan, vis: visDays, hideTop, hideBot, nar: atrNar ? {d: atrNar.d, h: atrNar.h} : null, hours: atrHrs.map(r => ({d: r.d, h: r.h, pmx: r.pmx, pmn: r.pmn, band: r.band, rng: r.rng, atr: r.atr, exh: !!r.exh, cur: !!r.cur, lo: r.lo, hi: r.hi, q0: r.q0, q1: r.q1, nar: !!(atrNar && atrNar.d === r.d && atrNar.h === r.h)}))};
        window._vmZ = Object.assign(window._vmZ || {}, { n, i0: Z.i0, i1: Z.i1, yLo: Z.yLo, yHi: Z.yHi, yMan, lo, hi });
        const footTmp = `<div id="vmFoot">${atrBox}<div class="dls" style="border-bottom:0;padding-bottom:0"><span>Stan: <b id="vmAt">${PT[n - 1].t}</b> <span class="mutd">(najedź na wykres – tabela pokaże wybraną świecę)</span></span></div>`
          + `<table class="vmtab"><thead><tr><th>Okno</th><th>POC</th><th>Mid</th><th>VAH</th><th>VAL</th><th>HVN góra / dół</th><th>POC vs dzisiejsze VA</th><th>Δ POC / 15 min</th><th>Δ mid / 15 min</th><th>Δ VAH / 15 min</th><th>Δ VAL / 15 min</th></tr></thead><tbody id="vmTb">${rowsAt(n - 1)}</tbody></table>`
          + `<p class="note">VA 70% i POC z wolumenu flex DA (krok ceny instrumentu). HVN wokół POC = ciągły odcinek profilu z biegiem POC, w obie strony dopóki wolumen biegu wynosi co najmniej 80% wolumenu POC (próg jak strefy HVN w footprintcie DA Flow; tu na surowym profilu danego okna). Pasmo HVN jest kreskowane, VA – jednolite i półprzezroczyste. Mid = (VAH+VAL)/2. Interwał świec (M5 / M15 / M30 / M60) to agregacja z M5; okna VA liczone są nadal w minutach, a schodek migracji przypada na zamknięcie świecy wybranego interwału. Zakres widoku: Intraday albo 3 / 5 sesji. „Ukryj górny” (T) chowa nagłówek i wiersz przycisków — zostaje cienki uchwyt z ikonami (przesuwanie okna, ⛶, zamknięcie, przywrócenie). „Ukryj dolny” (D) chowa pasek ATR, tabelę i opis. „Ukryj paski” (B) chowa oba naraz. Wykres wypełnia zwolnione miejsce. Kółko myszy przybliża oś czasu wokół kursora; Shift albo Ctrl + kółko – oś cen (domyślnie auto-fit do widocznych świec). Przeciągnięcie przesuwa wykres w poziomie, a w pionie tylko gdy oś Y jest ręcznie przybliżona (kursor grab/grabbing; nie rusza okna). Podwójne kliknięcie albo ⟲ resetuje zoom. Przyciski + / − / ⟲ są w rogu wykresu także przy ukrytych paskach. Okno można też powiększyć przyciskiem ⛶ (cała strona, Esc przywraca) albo uchwytem w prawym dolnym rogu; wykres rysuje się w nowym rozmiarze, rozmiar jest zapamiętywany. ATR godzinowy = średni zakres (high−low) świecy H1 danej godziny zegarowej (czas PL) z ostatnich 10 dni handlowych przed dniem tej godziny; przy mniejszej liczbie dni pokazywane jest n dni. Bieżąca godzina (wyróżniona): dotychczasowy zakres / ATR. Linie na wykresie (jak oczekiwany zakres godziny na Flow): dla każdej godziny max ≈ dołek + ATR, min ≈ szczyt − ATR, odcinki tworzą schodki co 60 min (migracja zakresu) na całym widoku. Pasmo między liniami ma szerokość 2·ATR − zakres i pokazuje zawężanie; przy zakresie ≥ ATR odcinek jest czerwony (wyczerpany). Skala Y obejmuje linie bieżącej godziny; dalsze linie są przycinane. Opis stanu profilu, nie sygnał.</p></div>`;
        // zawsze mierz slot wykresu (domyślnie 460 px; w ciasnym oknie / viewportcie kurczy się, tabela zostaje pod spodem)
        $('vmWinB').innerHTML = ctl + '<div id="vmMtmp" style="flex:1 1 ' + (anyHide ? 'auto' : '460px') + ';height:' + (anyHide ? 'auto' : '460px') + ';min-height:240px"></div>' + footTmp;
        { const m = $('vmMtmp'), f = $('vmFoot'), ctlEl = document.querySelector('#vmWinB .vmc');
          if (f && hideTop && !hideBot) { f.style.flex = '0 1 auto'; f.style.minHeight = '0'; f.style.overflow = 'auto'; f.style.maxHeight = '48%'; }
          if (m) {
            Wd = Math.max(640, Math.round(m.clientWidth || bodyW - 8));
            Hd = Math.max(240, Math.round(m.clientHeight || 460));
            if (anyHide) {
              const bh = ($('vmWinB') && $('vmWinB').clientHeight) || 0;
              const cH = hideTop ? 0 : ((ctlEl && ctlEl.offsetHeight) || 0);
              const fh = (hideBot || !f) ? 0 : Math.min(f.scrollHeight || f.offsetHeight || 0, Math.max(0, Math.round(bh * 0.48)));
              if (bh) Hd = Math.max(240, Math.round(bh - cH - fh));
            }
          }
        }
        const x0 = 56, x1 = Wd - 72, y0 = 14, y1 = Hd - 30, st = (x1 - x0) / Math.max(Z.i1 - Z.i0, 1e-6), xs = q => x0 + (q - Z.i0) * st, ys = v => y1 - (v - lo) / ((hi - lo) || 1) * (y1 - y0);
        Object.assign(window._vmZ, { Wd, Hd, x0, x1, y0, y1, st, lo, hi, yMan, i0: Z.i0, i1: Z.i1 });
        const stair = get => { let d = '', prev = false; PT.forEach((p, q) => { const v = get(p); if (v == null) { prev = false; return; } const a = Math.max(x0, xs(q) - st / 2), b = Math.min(x1, xs(q) + st / 2), y = ys(v).toFixed(1); d += prev ? `L${a.toFixed(1)},${y}L${b.toFixed(1)},${y}` : `M${a.toFixed(1)},${y}L${b.toFixed(1)},${y}`; prev = true; }); return d; };
        const band = get => { let out = '', seg = []; const flush = () => { if (seg.length) { out += seg.map(([a, b, h], i) => `${i ? 'L' : 'M'}${a.toFixed(1)},${ys(h).toFixed(1)}L${b.toFixed(1)},${ys(h).toFixed(1)}`).join('') + seg.slice().reverse().map(([a, b, , l]) => `L${b.toFixed(1)},${ys(l).toFixed(1)}L${a.toFixed(1)},${ys(l).toFixed(1)}`).join('') + 'Z'; } seg = []; };
          PT.forEach((p, q) => { const v = get(p); if (!v) { flush(); return; } seg.push([Math.max(x0, xs(q) - st / 2), Math.min(x1, xs(q) + st / 2), v.h, v.l]); }); flush(); return out; };
        const hvnB = get => { let out = '', seg = []; const flush = () => { if (seg.length) { out += seg.map(([a, b, h], i) => `${i ? 'L' : 'M'}${a.toFixed(1)},${ys(h).toFixed(1)}L${b.toFixed(1)},${ys(h).toFixed(1)}`).join('') + seg.slice().reverse().map(([a, b, , l]) => `L${b.toFixed(1)},${ys(l).toFixed(1)}L${a.toFixed(1)},${ys(l).toFixed(1)}`).join('') + 'Z'; } seg = []; };
          PT.forEach((p, q) => { const v = get(p); if (!v || v.nh == null) { flush(); return; } seg.push([Math.max(x0, xs(q) - st / 2), Math.min(x1, xs(q) + st / 2), v.nh, v.nl]); }); flush(); return out; };
        const defs = WINS.map(([m, , tok]) => `<pattern id="vmhvn${m}" patternUnits="userSpaceOnUse" width="6" height="6"><path d="M0 6L6 0" stroke="${css(tok)}" stroke-width="1.15"/></pattern>`).join('') + `<pattern id="vmhvndz" patternUnits="userSpaceOnUse" width="6" height="6"><path d="M0 6L6 0" stroke="${css('--poc')}" stroke-width="1.15"/></pattern>`;
        let svg = `<svg viewBox="0 0 ${Wd} ${Hd}" width="100%" height="100%" preserveAspectRatio="none" role="img" aria-label="Migracja VA, POC i HVN" style="display:block;width:100%;height:100%;overflow:hidden;font:11px var(--mono, monospace);cursor:grab;touch-action:none" id="vmSvg"${xhA({x0, x1, y0, y1, v0: lo, v1: hi, f: 'p', ys: 'l', xm: 'p', xl: PT.map(p => p.t).join('|')})}><defs>${defs}<clipPath id="vmAtrClip"><rect x="${x0}" y="${y0}" width="${Math.max(0, x1 - x0)}" height="${Math.max(0, y1 - y0)}"/></clipPath><clipPath id="vmPlotClip"><rect x="${x0}" y="${y0}" width="${Math.max(0, x1 - x0)}" height="${Math.max(0, y1 - y0)}"/></clipPath></defs>`;
        for (let g = 0; g <= 6; g++) { const v = lo + (hi - lo) * g / 6; svg += `<line x1="${x0}" x2="${x1}" y1="${ys(v).toFixed(1)}" y2="${ys(v).toFixed(1)}" stroke="${css('--line')}" stroke-width=".6"/><text x="${x0 - 6}" y="${(ys(v) + 4).toFixed(1)}" text-anchor="end" fill="${css('--mut')}">${f_(v)}</text>`; }
        let lastLabX = -1e9;
        PT.forEach((p, q) => {
          const day0 = !q || PT[q - 1].d !== p.d, X = xs(q);
          if (day0 && vmSpan > 1) {
            svg += `<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${y0}" y2="${y1}" stroke="${css('--ink')}" stroke-width="1" opacity=".28"/><text x="${(X + 3).toFixed(1)}" y="${Hd - 6}" text-anchor="start" fill="${css('--ink')}" font-size="9" font-weight="700">${p.d.slice(8)}.${p.d.slice(5, 7)}</text>`;
            lastLabX = X;
          } else if (p.t.slice(3) === '00' && (X - lastLabX) >= 44) {
            svg += `<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${y0}" y2="${y1}" stroke="${css('--line')}" stroke-width=".5"/><text x="${X.toFixed(1)}" y="${Hd - 16}" text-anchor="middle" fill="${css('--mut')}">${p.t.slice(0, 5)}</text>`;
            lastLabX = X;
          } else if (p.t.slice(3) === '00') {
            svg += `<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${y0}" y2="${y1}" stroke="${css('--line')}" stroke-width=".4" opacity=".45"/>`;
          }
        });
        svg += '<g id="vmPlot" clip-path="url(#vmPlotClip)">';
        if (S.vmAtrL) {
          const showAll = S.vmAtrAll !== false, cV = css('--vpk') || css('--ib'), cS = css('--sell');
          svg += '<g id="vmAtrFills" clip-path="url(#vmAtrClip)" pointer-events="none">';
          for (const r of atrHrs) {
            if ((!showAll && !r.cur) || r.pmx == null || r.band == null || r.band <= 0) continue;
            const xA = Math.max(x0, xs(r.q0) - st / 2), xB = r.cur ? x1 : Math.min(x1, xs(r.q1) + st / 2), yT = ys(r.pmx), yB = ys(r.pmn), nar = !!(atrNar && atrNar.d === r.d && atrNar.h === r.h);
            const op = r.cur ? (nar ? .15 : .11) : (nar ? .11 : .07);
            svg += `<rect data-h="${r.h}" data-band="${r.band}" data-nar="${nar ? 1 : 0}" x="${xA.toFixed(1)}" y="${Math.min(yT, yB).toFixed(1)}" width="${Math.max(0, xB - xA).toFixed(1)}" height="${Math.abs(yB - yT).toFixed(1)}" fill="${r.exh ? cS : cV}" fill-opacity="${op}"/>`;
          }
          svg += '</g>';
        }
        for (let w = WINS.length - 1; w >= 0; w--) { const [m, , tok] = WINS[w], c = css(tok); if (on(m, 'v')) svg += `<path d="${band(p => p.w[w])}" fill="${c}" fill-opacity=".12" stroke="none"/>`; }
        if (S.vmD) svg += `<path d="${band(p => p.dz)}" fill="${css('--va')}" fill-opacity=".14" stroke="none"/>`;
        // HVN: kreskowanie (odróżnialne od wypełnienia VA), dłuższe okna spod spodu
        for (let w = WINS.length - 1; w >= 0; w--) { const [m, , tok] = WINS[w], c = css(tok); if (on(m, 'n')) svg += `<path d="${hvnB(p => p.w[w])}" fill="${c}" fill-opacity=".28" stroke="none"/><path d="${hvnB(p => p.w[w])}" fill="url(#vmhvn${m})" fill-opacity=".95" stroke="none"/>`; }
        if (S.vmN) svg += `<path d="${hvnB(p => p.dz)}" fill="${css('--poc')}" fill-opacity=".22" stroke="none"/><path d="${hvnB(p => p.dz)}" fill="url(#vmhvndz)" fill-opacity=".95" stroke="none"/>`;
        PT.forEach((p, q) => { const col = p.c >= p.o ? css('--buy') : css('--sell'), w = Math.max(1, st * .55), X = xs(q).toFixed(1);
          svg += `<line x1="${X}" x2="${X}" y1="${ys(p.h).toFixed(1)}" y2="${ys(p.l).toFixed(1)}" stroke="${col}" stroke-width=".8" opacity=".75"/><rect x="${(xs(q) - w / 2).toFixed(1)}" y="${ys(Math.max(p.o, p.c)).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(.8, Math.abs(ys(p.o) - ys(p.c))).toFixed(1)}" fill="${col}" opacity=".75"/>`; });
        if (S.vmD) svg += `<path d="${stair(p => p.dz && p.dz.h)}" fill="none" stroke="${css('--va')}" stroke-width="1" opacity=".8"/><path d="${stair(p => p.dz && p.dz.l)}" fill="none" stroke="${css('--va')}" stroke-width="1" opacity=".8"/>`;
        if (S.vmM) svg += `<g><title>dziś: mid (środek VA)</title><path d="${stair(p => midOf(p.dz))}" fill="none" stroke="${css('--va')}" stroke-width="1.25" stroke-dasharray="2 3"/></g>`;
        if (S.vmD) svg += `<path d="${stair(p => p.dz && p.dz.p)}" fill="none" stroke="${css('--poc')}" stroke-width="1.6" stroke-dasharray="2 3"/>`;
        if (S.vmN) svg += `<g><title>dziś: HVN wokół POC (≥ 80% wolumenu POC)</title><path d="${stair(p => p.dz && p.dz.nh)}" fill="none" stroke="${css('--poc')}" stroke-width="1.15" stroke-dasharray="1 2.5"/><path d="${stair(p => p.dz && p.dz.nl)}" fill="none" stroke="${css('--poc')}" stroke-width="1.15" stroke-dasharray="1 2.5"/></g>`;
        WINS.forEach(([m, nm, tok]) => { const w = WINS.findIndex(z => z[0] === m), c = css(tok), wd = m === 1440 ? 2.6 : 2.1;
          if (on(m, 'v')) svg += `<g><title>${nm}: VAH / VAL</title><path d="${stair(p => p.w[w] && p.w[w].h)}" fill="none" stroke="${c}" stroke-width="1" stroke-dasharray="5 3" opacity=".85"/><path d="${stair(p => p.w[w] && p.w[w].l)}" fill="none" stroke="${c}" stroke-width="1" stroke-dasharray="5 3" opacity=".85"/></g>`;
          if (on(m, 'm')) svg += `<g><title>${nm}: mid (VAH+VAL)/2</title><path d="${stair(p => midOf(p.w[w]))}" fill="none" stroke="${c}" stroke-width="1.25" stroke-dasharray="2 3"/></g>`;
          if (on(m, 'p')) svg += `<g><title>${nm}: POC</title><path d="${stair(p => p.w[w] && p.w[w].p)}" fill="none" stroke="${c}" stroke-width="${wd}" stroke-linejoin="round"/></g>`;
          if (on(m, 'n')) svg += `<g><title>${nm}: HVN wokół POC (≥ 80% wolumenu POC)</title><path d="${stair(p => p.w[w] && p.w[w].nh)}" fill="none" stroke="${c}" stroke-width="1.15" stroke-dasharray="1 2.5"/><path d="${stair(p => p.w[w] && p.w[w].nl)}" fill="none" stroke="${c}" stroke-width="1.15" stroke-dasharray="1 2.5"/></g>`; });
        if (S.vmAtrL && atrHrs.some(r => r.pmx != null)) {
          const showAll = S.vmAtrAll !== false, cV = css('--vpk') || css('--ib'), cS = css('--sell');
          const labY = (yy, up) => Math.max(y0 + 8, Math.min(Hd - 8, yy + (up ? -4 : 12)));
          const lab = (yy, txt, up, col) => `<text class="vmatr-lab" x="${(x1 - 2).toFixed(1)}" y="${labY(yy, up).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="${col}" paint-order="stroke" stroke="${css('--panel')}" stroke-width="3">${txt}</text>`;
          if (showAll) {
            svg += '<g id="vmAtrJoin" clip-path="url(#vmAtrClip)" fill="none">';
            for (let i = 1; i < atrHrs.length; i++) {
              const a = atrHrs[i - 1], b = atrHrs[i]; if (a.pmx == null || b.pmx == null) continue;
              const xJ = Math.min(x1, Math.max(x0, xs(b.q0) - st / 2)), col = (a.exh && b.exh) ? cS : cV;
              svg += `<line x1="${xJ.toFixed(1)}" x2="${xJ.toFixed(1)}" y1="${ys(a.pmx).toFixed(1)}" y2="${ys(b.pmx).toFixed(1)}" stroke="${col}" stroke-width="1" opacity=".35"/><line x1="${xJ.toFixed(1)}" x2="${xJ.toFixed(1)}" y1="${ys(a.pmn).toFixed(1)}" y2="${ys(b.pmn).toFixed(1)}" stroke="${col}" stroke-width="1" opacity=".35"/>`;
            }
            svg += '</g>';
          }
          svg += '<g id="vmAtrLns">';
          for (const r of atrHrs) {
            if ((!showAll && !r.cur) || r.pmx == null) continue;
            const col = r.exh ? cS : cV, xA = Math.max(x0, xs(r.q0) - st / 2), xB = r.cur ? x1 : Math.min(x1, xs(r.q1) + st / 2), op = r.cur ? 1 : .5;
            const clip = r.cur ? '' : ' clip-path="url(#vmAtrClip)"';
            const tp = 'Godzina ' + padH(r.h) + ':00 – ATR z 10 dni ' + fA(r.atr) + ' pkt · zakres ' + fA(r.rng) + ' · pasmo ' + (r.band == null ? '–' : fA(Math.max(0, r.band))) + ' pkt (2·ATR − zakres). Max ≈ dołek + ATR (' + f_(r.lo) + ' + ' + fA(r.atr) + '), min ≈ szczyt − ATR (' + f_(r.hi) + ' − ' + fA(r.atr) + ').' + (r.exh ? ' ATR wyczerpany (zakres ≥ ATR).' : '') + (atrNar && atrNar.h === r.h ? ' Najwęższe pasmo w widoku.' : '') + ' Wielkość ruchu, nie kierunek. Opis, nie sygnał.';
            svg += '<g data-d="' + r.d + '" data-h="' + r.h + '" data-pmx="' + r.pmx + '" data-pmn="' + r.pmn + '" data-band="' + r.band + '" data-exh="' + (r.exh ? 1 : 0) + '" data-cur="' + (r.cur ? 1 : 0) + '" opacity="' + op + '"' + clip + '><title>' + tp + '</title><line x1="' + xA.toFixed(1) + '" x2="' + xB.toFixed(1) + '" y1="' + ys(r.pmx).toFixed(1) + '" y2="' + ys(r.pmx).toFixed(1) + '" stroke="' + col + '" stroke-width="' + (r.cur ? 1.4 : 1.15) + '" stroke-dasharray="7 4"/><line x1="' + xA.toFixed(1) + '" x2="' + xB.toFixed(1) + '" y1="' + ys(r.pmn).toFixed(1) + '" y2="' + ys(r.pmn).toFixed(1) + '" stroke="' + col + '" stroke-width="' + (r.cur ? 1.4 : 1.15) + '" stroke-dasharray="7 4"/></g>';
          }
          if (rCur && rCur.pmx != null) {
            const col = rCur.exh ? cS : cV, hLab = padH(hNow);
            const bandN = rCur.band == null ? '–' : fA(Math.max(0, rCur.band));
            const exN = rCur.exh ? ' · wyczerpany' : '';
            svg += lab(ys(rCur.pmx), hLab + ':00 max ≈ ' + f_(rCur.pmx) + ' · pasmo ' + bandN + ' pkt' + exN, true, col) + lab(ys(rCur.pmn), hLab + ':00 min ≈ ' + f_(rCur.pmn) + exN, false, col);
          }
          svg += '</g>';
          if (S.vmAtrH2 && atrH2u != null && q0 >= 0) {
            const cH = atrExh ? cS : cV, x0h = Math.max(x0, xs(q0) - st / 2);
            svg += `<g id="vmAtrH2l" data-up="${atrH2u}" data-dn="${atrH2d}" opacity=".85"><title>Otwarcie godziny ${f_(curOp)} ± ATR/2 (${fA(atrNow.atr / 2)} pkt).</title><line x1="${x0h.toFixed(1)}" x2="${x1}" y1="${ys(atrH2u).toFixed(1)}" y2="${ys(atrH2u).toFixed(1)}" stroke="${cH}" stroke-width=".9" stroke-dasharray="2 4"/><line x1="${x0h.toFixed(1)}" x2="${x1}" y1="${ys(atrH2d).toFixed(1)}" y2="${ys(atrH2d).toFixed(1)}" stroke="${cH}" stroke-width=".9" stroke-dasharray="2 4"/></g>`;
          }
        }
        svg += '</g>';
        { const lq = Math.max(0, Math.min(n - 1, Math.round(Z.i1))), pq = Math.max(0, lq - 3), arrT = (a, b) => b == null || a == null ? '' : (a > b + 1e-9 ? ' ↑' : a < b - 1e-9 ? ' ↓' : ' →'), L = [];
          WINS.forEach(([m, nm, tok], w) => { const a = PT[lq].w[w], b = PT[pq].w[w], c = css(tok), lab = nm.replace(' min', ''); if (!a) return;
            if (on(m, 'p')) L.push({y: ys(a.p), tx: lab + ' POC' + arrT(a.p, b && b.p), c});
            if (on(m, 'm')) L.push({y: ys(midOf(a)), tx: lab + ' mid' + arrT(midOf(a), midOf(b)), c});
            if (on(m, 'n') && a.nh != null) { L.push({y: ys(a.nh), tx: lab + ' HVN↑', c}); L.push({y: ys(a.nl), tx: lab + ' HVN↓', c}); } });
          if (S.vmD && PT[lq].dz) { const a = PT[lq].dz, b = PT[pq].dz; L.push({y: ys(a.p), tx: 'dziś POC' + arrT(a.p, b && b.p), c: css('--poc')}); }
          if (S.vmM && PT[lq].dz) { const a = PT[lq].dz, b = PT[pq].dz; L.push({y: ys(midOf(a)), tx: 'dziś mid' + arrT(midOf(a), midOf(b)), c: css('--va')}); }
          const yMin = y0 + 8, yMax = y1 - 8, gap = 11;
          L.sort((a, b) => a.y - b.y || a.tx.localeCompare(b.tx));
          if (L.length) {
            for (const z of L) z.y = Math.min(yMax, Math.max(yMin, z.y));
            const span = (L.length - 1) * gap;
            if (span <= yMax - yMin) {
              for (let i = 1; i < L.length; i++) if (L[i].y < L[i - 1].y + gap) L[i].y = L[i - 1].y + gap;
              if (L[L.length - 1].y > yMax) { const sh = L[L.length - 1].y - yMax; for (const z of L) z.y -= sh; }
              if (L[0].y < yMin) { const sh = yMin - L[0].y; for (const z of L) z.y += sh; }
              if (L[L.length - 1].y > yMax) {
                for (let i = 0; i < L.length; i++) L[i].y = yMin + i * (yMax - yMin) / Math.max(1, L.length - 1);
              }
            } else {
              for (let i = 0; i < L.length; i++) L[i].y = yMin + i * (yMax - yMin) / Math.max(1, L.length - 1);
            }
          }
          for (const z of L) svg += `<text x="${x1 + 4}" y="${z.y.toFixed(1)}" font-size="10" font-weight="700" fill="${z.c}">${z.tx}</text>`; }
        PT.forEach((p, q) => { const fmt = (nm, v, showV, showM, showP, showN) => { if (!v || !(showV || showM || showP || showN)) return ''; let s = ` · ${nm}:`; if (showV) s += ` VAH ${f_(v.h)}`; if (showM) s += ` mid ${f_(midOf(v))}`; if (showP) s += ` POC ${f_(v.p)}`; if (showV) s += ` VAL ${f_(v.l)}`; if (showN && v.nh != null) s += ` HVN ${f_(v.nh)}–${f_(v.nl)}`; return s; };
          const tt = `${p.d.slice(8)}.${p.d.slice(5, 7)} ${p.t}` + fmt(p.d === S.day ? 'dziś' : ('sesja ' + p.d.slice(8) + '.' + p.d.slice(5, 7)), p.dz, S.vmD, S.vmM, S.vmD, S.vmN) + WINS.map(([m, nm], w) => fmt(nm, p.w[w], on(m, 'v'), on(m, 'm'), on(m, 'p'), on(m, 'n'))).join('');
          svg += `<rect x="${(xs(q) - st / 2).toFixed(1)}" y="${y0}" width="${st.toFixed(2)}" height="${y1 - y0}" fill="transparent" data-vmq="${q}"><title>${tt}</title></rect>`; });
        svg += `</svg>`;
        const spanLab = vmSpan === 1 ? ('sesja ' + S.day.slice(8) + '.' + S.day.slice(5, 7)) : (visDays[0].slice(8) + '.' + visDays[0].slice(5, 7) + '–' + visDays[visDays.length - 1].slice(8) + '.' + visDays[visDays.length - 1].slice(5, 7) + ' · ' + visDays.length + ' sesji');
        const hideLab = hideTop && hideBot ? ' · paski ukryte' : hideTop ? ' · górny pasek ukryty' : hideBot ? ' · dolny pasek ukryty' : '';
        $('vmWinPx').innerHTML = `${INST} · ${spanLab} · ${tfLab[vmTf]}${Number.isFinite(RL) ? ' · do ' + LT : ''}${hasH ? ' · powiększone' : ''}${hideLab}`;
        $('vmWinB').innerHTML = ctl + `<div id="vmChart" style="height:${Hd}px;touch-action:none">${svg}</div>` + footTmp;
        if ($('vmChart')) {
          const ch = $('vmChart');
          const zb = document.createElement('div'); zb.id = 'vmZoomBtns';
          zb.innerHTML = '<button type="button" data-z="in" title="Przybliż oś czasu">+</button><button type="button" data-z="out" title="Oddal oś czasu">−</button><button type="button" data-z="rst" title="Resetuj zoom (podwójne kliknięcie)">⟲</button>';
          ch.appendChild(zb);
          if (hideBot) {
            const fab = document.createElement('button'); fab.id = 'vmBotFab'; fab.type = 'button'; fab.title = 'Pokaż dolny pasek (D)'; fab.textContent = '▁';
            fab.onclick = e => { e.stopPropagation(); setVmHide(S.vmHideTop, false); };
            ch.appendChild(fab);
          }
        }
        const tb = $('vmTb'), at = $('vmAt'), sv = $('vmSvg');
        const labAt = q => { const p = PT[q]; return (vmSpan > 1 ? (p.d.slice(8) + '.' + p.d.slice(5, 7) + ' ') : '') + p.t; };
        if (sv && tb && at) {
          sv.addEventListener('mousemove', e => { const r = e.target.closest && e.target.closest('rect[data-vmq]'); if (!r) return; const q = +r.dataset.vmq; if (!hideBot) { tb.innerHTML = rowsAt(q); at.textContent = labAt(q); } });
          sv.addEventListener('mouseleave', () => { if (!hideBot) { tb.innerHTML = rowsAt(n - 1); at.textContent = labAt(n - 1); } });
        }
        (function bindVmZoom() {
          const ch = $('vmChart'), sv = $('vmSvg'); if (!ch || !sv) return;
          ch.style.cursor = 'grab'; sv.style.cursor = 'grab';
          const svgEl = () => $('vmSvg') || sv, chEl = () => $('vmChart') || ch;
          const toLocal = e => { const r = svgEl().getBoundingClientRect(); return { x: (e.clientX - r.left) / (r.width || 1) * Wd, y: (e.clientY - r.top) / (r.height || 1) * Hd, r }; };
          const clampZ = () => {
            const V = window._vmZ; let w = V.i1 - V.i0, minW = Math.min(2.5, Math.max(1, n - 1));
            if (w < minW) { const mid = (V.i0 + V.i1) / 2; V.i0 = mid - minW / 2; V.i1 = mid + minW / 2; w = minW; }
            if (V.i0 < 0) { V.i1 -= V.i0; V.i0 = 0; }
            if (V.i1 > n - 1) { V.i0 -= (V.i1 - (n - 1)); V.i1 = n - 1; }
            if (V.i0 < 0) V.i0 = 0;
            if (V.i1 - V.i0 < minW && n > 1) V.i1 = Math.min(n - 1, V.i0 + minW);
          };
          const zoomTime = (q, fac) => {
            const V = window._vmZ, w0 = Math.max(1e-6, V.i1 - V.i0);
            const w = Math.min(n - 1, Math.max(Math.min(2.5, n - 1), w0 * fac));
            const t = (q - V.i0) / w0; V.i0 = q - t * w; V.i1 = V.i0 + w; clampZ();
          };
          const zoomPrice = (p, fac) => {
            const V = window._vmZ;
            let loV = V.yLo != null ? V.yLo : lo, hiV = V.yHi != null ? V.yHi : hi;
            const sp = (hiV - loV) || 1, t = (p - loV) / sp, nsp = Math.max(sp * fac, TK * 2);
            V.yLo = p - t * nsp; V.yHi = V.yLo + nsp;
          };
          const resetZ = () => { window._vmZ.i0 = 0; window._vmZ.i1 = Math.max(0, n - 1); window._vmZ.yLo = window._vmZ.yHi = null; };
          window._vmZoomApi = { zoomTime, zoomPrice, resetZ, clampZ };
          ch.addEventListener('wheel', e => {
            e.preventDefault(); e.stopPropagation();
            const L = toLocal(e);
            if (e.shiftKey || e.ctrlKey || e.metaKey) {
              const p = lo + (y1 - L.y) / ((y1 - y0) || 1) * ((hi - lo) || 1);
              zoomPrice(p, e.deltaY > 0 ? 1.15 : 1 / 1.15);
            } else {
              zoomTime(Z.i0 + (L.x - x0) / (st || 1), e.deltaY > 0 ? 1.15 : 1 / 1.15);
            }
            render(true);
          }, { passive: false });
          let pan = null, ptrs = new Map(), pin = null;
          ch.addEventListener('pointerdown', e => {
            if (e.button && e.button !== 0) return;
            if (e.target.closest && e.target.closest('button, #vmZoomBtns, #vmBotFab, #vmBareFab')) return;
            e.preventDefault(); e.stopPropagation();
            try { ch.setPointerCapture(e.pointerId); } catch (err) {}
            ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (ptrs.size === 1) {
              pan = { x: e.clientX, y: e.clientY, i0: window._vmZ.i0, i1: window._vmZ.i1, yLo: window._vmZ.yLo, yHi: window._vmZ.yHi, man: !!(window._vmZ.yLo != null && window._vmZ.yHi != null) };
              ch.style.cursor = sv.style.cursor = 'grabbing';
            } else if (ptrs.size === 2) {
              const a = [...ptrs.values()]; pin = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, i0: window._vmZ.i0, i1: window._vmZ.i1, mid: (a[0].x + a[1].x) / 2 }; pan = null;
            }
          });
          ch.addEventListener('pointermove', e => {
            if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
            const g = $('vmPlot');
            if (pin && ptrs.size >= 2) {
              const a = [...ptrs.values()], d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
              const fac = pin.d / d, w0 = pin.i1 - pin.i0, w = Math.min(n - 1, Math.max(Math.min(2.5, n - 1), w0 * fac));
              const mid = (pin.i0 + pin.i1) / 2; window._vmZ.i0 = mid - w / 2; window._vmZ.i1 = mid + w / 2; clampZ();
              if (g) { const sc = d / pin.d, r = sv.getBoundingClientRect(), cx = (pin.mid - r.left) / (r.width || 1) * Wd; g.setAttribute('transform', `translate(${cx},${(y0+y1)/2}) scale(${sc},1) translate(${-cx},${-(y0+y1)/2})`); }
              return;
            }
            if (!pan) return;
            const r = svgEl().getBoundingClientRect(), px = r.width / Wd, py = r.height / Hd;
            const tx = (e.clientX - pan.x) / (px || 1), ty = pan.man ? (e.clientY - pan.y) / (py || 1) : 0;
            if (g) g.setAttribute('transform', `translate(${tx},${ty})`);
            pan.lx = e.clientX; pan.ly = e.clientY;
          });
          const endPan = e => {
            if (ptrs.has(e.pointerId)) ptrs.delete(e.pointerId);
            if (pin && ptrs.size < 2) { pin = null; ch.style.cursor = sv.style.cursor = 'grab'; render(true); return; }
            if (!pan) return;
            const r = svgEl().getBoundingClientRect(), px = r.width / Wd, py = r.height / Hd;
            const x1e = pan.lx != null ? pan.lx : e.clientX, y1e = pan.ly != null ? pan.ly : e.clientY;
            const di = -(x1e - pan.x) / ((px || 1) * (st || 1));
            window._vmZ.i0 = pan.i0 + di; window._vmZ.i1 = pan.i1 + di; clampZ();
            if (pan.man && pan.yLo != null) {
              const dp = (y1e - pan.y) / ((py || 1) * ((y1 - y0) / ((hi - lo) || 1)));
              window._vmZ.yLo = pan.yLo + dp; window._vmZ.yHi = pan.yHi + dp;
            }
            pan = null; ch.style.cursor = sv.style.cursor = 'grab'; render(true);
          };
          ch.addEventListener('pointerup', endPan);
          ch.addEventListener('pointercancel', endPan);
          ch.addEventListener('dblclick', e => {
            if (e.target.closest && e.target.closest('button, #vmZoomBtns')) return;
            e.preventDefault(); resetZ(); render(true);
          });
          const zb = $('vmZoomBtns');
          if (zb) {
            zb.addEventListener('pointerdown', e => e.stopPropagation());
            zb.addEventListener('click', e => {
              const k = e.target && e.target.getAttribute('data-z'); if (!k) return;
              if (k === 'rst') resetZ();
              else zoomTime((window._vmZ.i0 + window._vmZ.i1) / 2, k === 'in' ? 1 / 1.25 : 1.25);
              render(true);
            });
          }
        })();
        const setAll = (p, v, d, m, nH) => { for (const [mm] of WINS) { O_['w' + mm].p = p; O_['w' + mm].v = v; O_['w' + mm].m = m; if (nH != null) O_['w' + mm].n = nH; } if (d != null) S.vmD = d; if (m != null) S.vmM = m; if (nH != null) S.vmN = nH; save(); render(true); };
        $('vmAll1').onclick = () => setAll(true, true, true, true, true); $('vmAll0').onclick = () => setAll(false, false, false, false, false); $('vmPoc').onclick = () => setAll(true, false, null, false, false); $('vmVa').onclick = () => setAll(false, true, null, true, null);
        $('vmHvnAll').onclick = () => { const onN = !(S.vmN && WINS.every(([m]) => O_['w' + m].n)); for (const [m] of WINS) O_['w' + m].n = onN; S.vmN = onN; save(); render(true); };
        $('vmDz').onchange = e => { S.vmD = e.target.checked; if (S.vmD) S.vmM = true; save(); render(true); };
        $('vmMid').onchange = e => { S.vmM = e.target.checked; save(); render(true); };
        $('vmHvn').onchange = e => { S.vmN = e.target.checked; save(); render(true); };
        if ($('vmAtrOn')) $('vmAtrOn').onchange = e => { S.vmAtr = e.target.checked; save(); render(true); };
        if ($('vmAtrL')) $('vmAtrL').onchange = e => { S.vmAtrL = e.target.checked; save(); render(true); };
        if ($('vmAtrAll')) $('vmAtrAll').onclick = () => { S.vmAtrAll = true; S.vmAtrL = true; save(); render(true); };
        if ($('vmAtrCur')) $('vmAtrCur').onclick = () => { S.vmAtrAll = false; S.vmAtrL = true; save(); render(true); };
        if ($('vmAtrH2')) $('vmAtrH2').onchange = e => { S.vmAtrH2 = e.target.checked; save(); render(true); };
        box.querySelectorAll('[data-vmtf]').forEach(b => b.onclick = () => { S.vmTf = +b.dataset.vmtf; save(); render(true); });
        box.querySelectorAll('[data-vmsp]').forEach(b => b.onclick = () => { S.vmSpan = +b.dataset.vmsp; save(); render(true); });
        if ($('vmHideTop')) $('vmHideTop').onclick = () => setVmHide(!S.vmHideTop, S.vmHideBot);
        if ($('vmHideBot')) $('vmHideBot').onclick = () => setVmHide(S.vmHideTop, !S.vmHideBot);
        if ($('vmBare')) $('vmBare').onclick = () => { const on = !(S.vmHideTop && S.vmHideBot); setVmHide(on, on); };
        box.querySelectorAll('[data-vmp]').forEach(b => b.onchange = () => { O_['w' + b.dataset.vmp].p = b.checked; save(); render(true); });
        box.querySelectorAll('[data-vmv]').forEach(b => b.onchange = () => { O_['w' + b.dataset.vmv].v = b.checked; if (b.checked) O_['w' + b.dataset.vmv].m = true; save(); render(true); });
        box.querySelectorAll('[data-vmm]').forEach(b => b.onchange = () => { O_['w' + b.dataset.vmm].m = b.checked; save(); render(true); });
        box.querySelectorAll('[data-vmn]').forEach(b => b.onchange = () => { O_['w' + b.dataset.vmn].n = b.checked; save(); render(true); });
        // rozmiar: zapamiętaj po zmianie uchwytu; pełny ekran ⛶ – zapamiętaj stan
        if (!box._vmSzHook) {
          box._vmSzHook = true;
          const fb = [...box.querySelectorAll('.vawh .cpw')].find(z => z.title && (z.title.indexOf('całą stronę') >= 0 || z.title.indexOf('Zmniejsz') >= 0));
          if (fb) fb.addEventListener('click', () => { S.vmFull = !box.classList.contains('wfull'); save(); }, true);
          let tm = 0;
          box._vmRo = new ResizeObserver(() => {
            if (box.hidden || box._vmRoSkip) return;
            clearTimeout(tm);
            tm = setTimeout(() => {
              const user = box.classList.contains('wfull') || !!(box.style.width && box.style.height);
              if (!box.classList.contains('wfull') && box.style.width && box.style.height) {
                const r = box.getBoundingClientRect();
                const cap = capVmSz({w: Math.round(r.width), h: Math.round(r.height)});
                if (cap) { S.vmSz = cap; save(); }
              }
              const nw = Math.round((($('vmWinB') && $('vmWinB').clientWidth) || 0)), nh = Math.round((($('vmWinB') && $('vmWinB').clientHeight) || 0));
              if (Math.abs(nw - (box._vmLw || 0)) < 8 && Math.abs(nh - (box._vmLh || 0)) < 8) return;
              box._vmLw = nw; box._vmLh = nh; render(true);
            }, 90);
          });
          box._vmRo.observe(box);
        }
        box._vmLw = Math.round(bodyW); box._vmLh = Math.round(bodyH);
        if (!window._vmEsc) {
          window._vmEsc = true;
          addEventListener('keydown', e => {
            const w = $('vmWin'); if (!w || w.hidden) return;
            if (e.key === 'Escape') { setTimeout(() => { const on = w.classList.contains('wfull'); if (S.vmFull !== on) { S.vmFull = on; save(); render(true); } }, 0); return; }
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
            const k = e.key;
            if (k === 'b' || k === 'B') { e.preventDefault(); const on = !(S.vmHideTop && S.vmHideBot); setVmHide(on, on); }
            else if (k === 't' || k === 'T') { e.preventDefault(); setVmHide(!S.vmHideTop, S.vmHideBot); }
            else if (k === 'd' || k === 'D') { e.preventDefault(); setVmHide(S.vmHideTop, !S.vmHideBot); }
          });
        }
      }
    } } }
  // v1.3 okno „Profile sesji”: profile wolumenu 5 poprzednich sesji i bieżącej (do świecy w widoku), noc (do startu sesji kasowej) jaśniej, sesja kasowa ciemniej;
  // tło = VA 70%, złoty = POC, delta sesji u góry; nPOC = POC sesji (do 20 wstecz), do którego cena nie wróciła w kolejnych sesjach; ✓ = zmitygowany w bieżącej sesji
  { const box = $('psWin'); box.hidden = !S.psw;
    if (S.psw) {
      const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day), show = ds.slice(Math.max(0, j - 5), j + 1), hist = ds.slice(Math.max(0, j - 20), j);
      const prof = (k, cur) => { const V = DATA[k], B = V.boxes, fr = B.findIndex(b => b && b[9]), m = new Map(); let dl = 0, hi = -Infinity, lo = Infinity;
        for (const [i, p, bd, ak] of V.cells) { if (cur && i > RLd) continue; const q = Q(Math.floor(p / TK + 1e-9) * TK), z = m.get(q) || [0, 0]; if (fr >= 0 && i >= fr) z[1] += bd + ak; else z[0] += bd + ak; m.set(q, z); dl += ak - bd; }
        B.forEach((b, i) => { if (b && !(cur && i > RLd)) { hi = Math.max(hi, b[2]); lo = Math.min(lo, b[3]); } });
        const ks = [...m.keys()].sort((a, b) => a - b), vs = ks.map(q => m.get(q)[0] + m.get(q)[1]), tot = vs.reduce((a, b) => a + b, 0);
        if (!ks.length) return null; let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, ac = vs[pi];
        while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; }
        const last = B.filter((b, i) => b && !(cur && i > RLd)).pop();
        return {k, m, poc: ks[pi], vah: ks[a1] + TK, val: ks[a0], dl, hi, lo, c: last ? last[4] : null, rth: fr >= 0 && !(cur && fr > RLd)}; };
      const P = new Map(); for (const k of new Set([...hist, ...show])) { const r = prof(k, k === S.day); if (r) P.set(k, r); }
      const cur = P.get(S.day), LPx = cur ? cur.c : null;
      // nPOC: POC sesji h, którego nie dotknęła żadna późniejsza sesja przed bieżącą; ✓ = dotknięty w bieżącej
      const touched = (k, x) => { const r = P.get(k); return r && r.lo <= x + TK / 2 && r.hi >= x; };
      const NP = []; for (const h of hist) { const r = P.get(h); if (!r) continue; const x = r.poc + TK / 2, later = ds.slice(ds.indexOf(h) + 1, j);
        if (later.some(k => touched(k, x))) continue; NP.push({k: h, x, done: touched(S.day, x)}); }
      const sh = show.filter(k => P.has(k));
      { const m = new Map(); let dl = 0, hi_ = -Infinity, lo_ = Infinity;   // Σ wyświetlonych sesji – profil zbiorczy (VA 70% i POC liczone na nowo)
        for (const k of sh) { const r = P.get(k); dl += r.dl; hi_ = Math.max(hi_, r.hi); lo_ = Math.min(lo_, r.lo); for (const [q, z] of r.m) { const a = m.get(q) || [0, 0]; a[0] += z[0]; a[1] += z[1]; m.set(q, a); } }
        const ks = [...m.keys()].sort((a, b) => a - b), vs = ks.map(q => m.get(q)[0] + m.get(q)[1]), tot = vs.reduce((a, b) => a + b, 0);
        if (ks.length) { let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, ac = vs[pi];
          while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; }
          P.set('SUM', {k: 'SUM', m, poc: ks[pi], vah: ks[a1] + TK, val: ks[a0], dl, hi: hi_, lo: lo_, c: null, n: sh.length}); sh.push('SUM'); } }
      const n = sh.length;
      let hi = Math.max(...sh.map(k => P.get(k).hi), ...NP.map(q => q.x)), lo = Math.min(...sh.map(k => P.get(k).lo), ...NP.map(q => q.x));
      const span = hi - lo || 1, steps = [1, 2, 4, 5, 10, 20, 25, 50, 100, 200, 250, 500].map(q => q * TK), bin = steps.find(q => span / q <= 140) || steps[steps.length - 1];
      const Wd = 1040, Hd = 570, L0 = 70, R0 = 190, T0 = 40, B0 = 14, cw = (Wd - L0 - R0) / Math.max(n - 1 + 1.6, 1), cx = ci => L0 + ci * cw, yy = v => T0 + (hi - v) / span * (Hd - T0 - B0), rh = Math.max(1.5, bin / span * (Hd - T0 - B0) - .6);
      const G = [], f = v => (+v).toFixed(DEC).replace('.', ','), ink = css('--ink'), mut = css('--mut'), line = css('--line'), gold = css('--va'), np = css('--hvn') || '#7b3fbf';
      for (let t = Math.ceil(lo / (bin * 10)) * bin * 10; t <= hi; t += bin * 10) G.push(`<line x1="${L0}" x2="${Wd - R0 + 6}" y1="${yy(t)}" y2="${yy(t)}" stroke="${line}" stroke-width=".6"/><text x="${L0 - 6}" y="${yy(t) + 4}" text-anchor="end" font-size="11" fill="${mut}">${f(t)}</text>`);
      sh.forEach((k, ci) => { const r = P.get(k), isS = k === 'SUM', x0 = cx(ci) + 4 + (isS ? 6 : 0), w = (isS ? 1.6 * cw - 6 : cw) - 10, agg = new Map();
        if (isS) G.push(`<rect x="${cx(ci) + 4}" y="${T0 - 34}" width="${1.6 * cw - 4}" height="${Hd - B0 - T0 + 34}" fill="${gold}" opacity=".05"/>`);
        for (const [q, z] of r.m) { const b = Q(Math.floor(q / bin + 1e-9) * bin), a = agg.get(b) || [0, 0]; a[0] += z[0]; a[1] += z[1]; agg.set(b, a); }
        const mx = Math.max(...[...agg.values()].map(a => a[0] + a[1]), 1), pocB = Q(Math.floor(r.poc / bin + 1e-9) * bin);
        G.push(`<rect x="${x0}" y="${yy(r.vah)}" width="${w * .9}" height="${Math.max(2, yy(r.val) - yy(r.vah))}" fill="${mut}" opacity=".10"/>`);
        if (ci) G.push(`<line x1="${x0 - 5}" x2="${x0 - 5}" y1="${T0 - 34}" y2="${Hd - B0}" stroke="${line}"/>`);
        for (const [b, a] of agg) { const ytop = yy(b + bin), wN = a[0] / mx * w * .9, wR = a[1] / mx * w * .9, isP = b === pocB;
          if (wN > .3) G.push(`<rect x="${x0}" y="${ytop}" width="${wN}" height="${rh}" fill="${isP ? gold : mut}" opacity="${isP ? .55 : .32}"/>`);
          if (wR > .3) G.push(`<rect x="${x0 + wN}" y="${ytop}" width="${wR}" height="${rh}" fill="${isP ? gold : mut}" opacity="${isP ? 1 : .8}"/>`); }
        G.push(`<line x1="${x0}" x2="${x0 + w * .9}" y1="${yy(r.poc + TK / 2)}" y2="${yy(r.poc + TK / 2)}" stroke="${gold}" stroke-width="2"/><text x="${x0 + w * .9}" y="${yy(r.poc + TK / 2) - 3}" text-anchor="end" font-size="11" font-weight="700" fill="${gold}">${f(r.poc)}</text>`);
        if (!isS) { // v1.7 ruch ceny sesji (zamknięcia świec 5 min) jako linia na tle profilu: oś X = czas sesji DA w szerokości kolumny; noc cieńsza, sesja kasowa grubsza
          const Bk = DATA[k].boxes, pts = [];
          Bk.forEach((b, i) => { if (b && !(k === S.day && i > RLd)) pts.push([i, b[4], !!b[9]]); });
          if (pts.length > 1) { const nB = Math.max(Bk.length - 1, 1), px = i => x0 + i / nB * w * .9, seg = (a, rth) => a.length > 1 ? `<polyline points="${a.map(p => `${px(p[0]).toFixed(1)},${yy(p[1]).toFixed(1)}`).join(' ')}" fill="none" stroke="${css('--pxl') || '#1c6fd1'}" stroke-width="${rth ? 1.7 : 1.1}" stroke-opacity="${rth ? 1 : .55}" stroke-linejoin="round"/>` : '';
            const night = pts.filter(p => !p[2]), r0 = pts.findIndex(p => p[2]), rth = r0 >= 0 ? pts.slice(Math.max(r0 - 1, 0)).filter((p, q) => q === 0 || p[2]) : [], post = r0 >= 0 ? pts.slice(r0).filter(p => !p[2]) : [];
            const pre = r0 >= 0 ? pts.slice(0, r0 + 1) : night;
            G.push(seg(pre, false) + seg(rth, true) + (post.length ? seg([rth[rth.length - 1], ...post].filter(Boolean), false) : ''));
            const lp = pts[pts.length - 1]; G.push(`<circle cx="${px(lp[0]).toFixed(1)}" cy="${yy(lp[1]).toFixed(1)}" r="2.8" fill="${css('--pxl') || '#1c6fd1'}"/>`); } }
        G.push(`<text x="${x0 + 2}" y="${T0 - 8}" font-size="11.5" font-weight="700" fill="${r.dl >= 0 ? css('--buy') : css('--sell')}">Δ ${fmt(r.dl, 1)}</text><text x="${x0 + 2}" y="${T0 - 24}" font-size="10.5" fill="${k === S.day || isS ? ink : mut}" font-weight="${k === S.day || isS ? 700 : 400}">${isS ? `Σ ${r.n} sesji · VA ${f(r.val)}–${f(r.vah)}` : `${k.slice(8)}.${k.slice(5, 7)}${k === S.day ? (Number.isFinite(RL) ? ' do ' + LT : ' dziś') : ''}`}</text>`);
        G.push(`<title>${isS ? `Profil zbiorczy ${r.n} sesji (${sh[0].slice(8)}.${sh[0].slice(5, 7)}–${S.day.slice(8)}.${S.day.slice(5, 7)}${Number.isFinite(RL) ? ' do ' + LT : ''})` : k}: POC ${f(r.poc)}, VA ${f(r.val)}–${f(r.vah)}, Δ ${fmt(r.dl, 1)}, zakres ${f(r.lo)}–${f(r.hi)}</title>`); });
      for (const q of NP) { const ci = sh.indexOf(q.k), xs = ci >= 0 ? cx(ci) + 4 : L0, c_ = q.done ? mut : np, yv = yy(q.x);
        G.push(`<g opacity="${q.done ? .7 : 1}"><title>nPOC ${q.k}: ${f(q.x - TK / 2)} – cena nie wróciła do niego w kolejnych sesjach${q.done ? '; dotknięty w bieżącej sesji (✓)' : ''}. Naked POC jako magnes: test 21.10 bez przewagi; pierwszy test naked 75% wobec 70% dla losowych – obserwacja.</title><line x1="${xs}" x2="${Wd - R0 + 4}" y1="${yv}" y2="${yv}" stroke="${c_}" stroke-width="1.6" stroke-dasharray="6 4"/>`
          + `<rect x="${Wd - R0 + 6}" y="${yv - 9}" width="${R0 - 10}" height="18" rx="4" fill="${c_}"/><text x="${Wd - 8}" y="${yv + 4}" text-anchor="end" font-size="11" font-weight="700" fill="${css('--panel')}">nPOC ${q.k.slice(8)}.${q.k.slice(5, 7)} · ${f(q.x - TK / 2)}${q.done ? ' ✓' : ''}</text></g>`); }
      if (LPx != null) G.push(`<line x1="${L0}" x2="${Wd - R0 + 4}" y1="${yy(LPx)}" y2="${yy(LPx)}" stroke="${ink}" stroke-width="1.3"/><rect x="2" y="${yy(LPx) - 10}" width="${L0 - 6}" height="20" rx="4" fill="${ink}"/><text x="${L0 / 2 - 1}" y="${yy(LPx) + 4}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${css('--panel')}">${f(LPx)}</text>`);
      const open = NP.filter(q => !q.done);
      $('psWinPx').innerHTML = `${INST} · ${Number.isFinite(RL) ? 'stan na ' + LT : 'do ostatniej świecy'}${LPx != null ? ' · cena ' + f(LPx) : ''}`;
      $('psWinB').innerHTML = `<svg viewBox="0 0 ${Wd} ${Hd}" width="100%" style="display:block;max-height:min(600px,62vh);cursor:crosshair" role="img" aria-label="Profile sesji"${xhA({x0: L0, x1: Wd - R0, y0: T0, y1: Hd - B0, v0: lo, v1: hi, f: 'p', ys: 'l'})}>${G.join('')}</svg>`
        + `<p class="note">Profile wolumenu z footprintu 5 min (cała doba sesji DA; krok ${f(bin)} pkt): jaśniej = noc (do startu sesji kasowej), ciemniej = sesja kasowa. Niebieska linia = ruch ceny w sesji (zamknięcia świec 5 min, czas od lewej do prawej w szerokości kolumny; cienka = noc i po sesji, gruba = sesja kasowa, kropka = ostatnia cena). Tło = VA 70%, złoty = POC, nad kolumną delta sesji. Ostatnia kolumna (Σ, złote tło) = profil zbiorczy wszystkich pokazanych sesji z własnym VA 70% i POC; przedostatnia = wybrana sesja do ${Number.isFinite(RL) ? 'bieżącej świecy odtwarzania' : 'ostatniej świecy w danych'}. Fioletowe przerywane = nPOC – POC sesji (do 20 wstecz w danych: ${hist.length}), do którego cena nie wróciła w kolejnych sesjach; ✓ = dotknięty w wybranej sesji. Otwartych nPOC: ${open.length}${open.length ? ' (' + open.map(q => f(q.x - TK / 2)).join(', ') + ')' : ''}. Dni bez eksportu w danych są pomijane – nPOC może być „dotknięty” w dniu, którego nie ma. Status: <span class="st stb" title="Naked POC jako magnes – bez przewagi (21.10.2026); pierwszy test naked 75% wobec 70% dla losowych nietkniętych poziomów – obserwacja">opis</span></p>`; } }
  try { drawP2Win(Number.isFinite(RLd) ? RLd : Infinity); } catch (e) { console.warn('p2', e); }
  // okno intraday: wybrana sesja w świecach 15 / 30 / 60 min (z 5 min) – OHLC, delta, CVD od początku doby, wolumen
  { const box = $('inWin'); box.hidden = !S.inw;
    if (S.inw) {
      const iv = [15, 30, 60].includes(S.inIv) ? S.inIv : 30, k = iv / 5, B = D.boxes, last = Math.min(B.length - 1, RLd), dl = new Array(B.length).fill(0), vo = new Array(B.length).fill(0);
      for (const c of D.cells) { if (c[0] > last) continue; dl[c[0]] += c[3] - c[2]; vo[c[0]] += c[2] + c[3]; }
      // v2.6: tam, gdzie mamy sumy świecy z DA (summary minut → pola 16/17 boksu), bierzemy je zamiast sumy z footprintu (flex zaniża wolumen o ~9–15%)
      let nSum = 0; for (let i = 0; i <= last; i++) if (B[i] && B[i][16] != null && B[i][17] != null) { dl[i] = B[i][16]; vo[i] = B[i][17]; nSum++; }
      const dd = []; let cum = 0;
      // v2.6 poprawka: świece 15/30/60 min wg zegara (pełne godziny, :00/:30), a nie co k kolejnych świec 5 min – doba DA zaczyna się np. o 23:05/23:06 i ma luki, więc stare kubełki były przesunięte
      const tod = t => mmS(t), GB = new Map();   // minuty od 23:00 PL
      for (let i = 0; i <= last; i++) { if (!B[i]) continue; const q = Math.floor(tod(B[i][0]) / iv); if (!GB.has(q)) GB.set(q, []); GB.get(q).push(i); }
      const lastQ = B[last] ? Math.floor(tod(B[last][0]) / iv) : null, lastEnd = B[last] ? tod(B[last][0]) + 5 : null;
      for (const [q, idx] of [...GB].sort((a, b) => a[0] - b[0])) { const m0 = q * iv, mm_ = (23 * 60 + m0) % 1440;
        const x = {lab: String(Math.floor(mm_ / 60)).padStart(2, '0') + ':' + String(mm_ % 60).padStart(2, '0'), o: B[idx[0]][1], h: Math.max(...idx.map(i => B[i][2])), l: Math.min(...idx.map(i => B[i][3])), c: B[idx[idx.length - 1]][4], dl: idx.reduce((a, i) => a + dl[i], 0), vol: idx.reduce((a, i) => a + vo[i], 0), cur: q === lastQ && lastEnd < m0 + iv, rth: idx.some(i => B[i][9] === 1)};
        cum += x.dl; x.cum = cum; dd.push(x); }
      // v2.6: H1 jak w DA – godziny z Scalping DA (summary H1: delta, wolumen, OHLC), gdy są zapisane dla dnia; w odtwarzaniu tylko godziny do bieżącej świecy
      const H1 = D.h1da; let useH1 = false, fpH = null;
      if (iv === 60 && H1 && Object.keys(H1).length) { const cutT = B[last] ? mmS(B[last][0]) : 1e9, ks = Object.keys(H1).sort((a, b) => mmS(a) - mmS(b)).filter(h => !Number.isFinite(RL) || mmS(h) <= cutT);
        fpH = new Map(dd.map(x => [x.lab, x])); dd.length = 0; cum = 0; useH1 = true;
        ks.forEach((h, j) => { const v = H1[h], f = fpH.get(h); const x = {lab: h, o: v[2], h: v[3], l: v[4], c: v[5], dl: v[0], vol: v[1], cur: j === ks.length - 1 && D.niepelna, rth: mmS(h) >= mmS('15:30') - 30 && mmS(h) < mmS('22:00'), fdl: f ? f.dl : null, fvol: f ? f.vol : null}; cum += x.dl; x.cum = cum; dd.push(x); }); }
      relVol(dd);
      const n = dd.length, pos = dd.filter(x => x.dl > 0).length, vt = dd.reduce((a, x) => a + x.vol, 0), lx = dd[n - 1];
      $('inWinPx').innerHTML = `${INST} · ${S.day.slice(8)}.${S.day.slice(5, 7)} · ${n} świec ${iv} min${Number.isFinite(RL) ? ' · do ' + LT : ''}`;
      $('inWinB').innerHTML = `<div class="dls"><span class="seg">${[15, 30, 60].map(v => `<button data-iv="${v}" class="${v === iv ? 'on' : ''}">${v} min</button>`).join('')}</span><span>CVD doby <b class="${cum >= 0 ? 'buy' : 'sell'}">${fmN(cum)}</b></span><span>delta/wolumen <b>${(vt ? cum / vt * 100 : 0).toFixed(1)}%</b></span><span>świece z dodatnią deltą <b>${pos}/${n}</b></span><span>wolumen ostatniej świecy${lx && lx.cur ? ' (niepełna)' : ''} <b>${lx && lx.rv ? (lx.rv * 100).toFixed(0) + '% średniej' : '–'}</b></span></div>`
        + flowPanels(dd, {unit: `świecy ${iv} min w tej sesji`, ohlcT: `Cena – OHLC ${iv} min`, dT: `Delta ${iv} min`, cT: 'Delta skumulowana (CVD od początku doby)', vT: `Wolumen ${iv} min`, every: Math.max(1, Math.ceil(n / 8))})
        + `<p class="note">${useH1 ? `<b>Źródło: H1 ze Scalping DA</b> (delta, wolumen i OHLC godziny dokładnie jak w DA; ${D.h1da_src || ''}). Dla porównania suma z footprintu DA Flow: ${(() => { const q = dd.filter(x => x.fvol); const a = q.reduce((s_, x) => s_ + x.fvol, 0), b = q.reduce((s_, x) => s_ + x.vol, 0); return q.length ? 'wolumen ' + (100 * (a / b - 1)).toFixed(1).replace('.', ',') + '% względem DA w ' + q.length + ' godzinach' : '–'; })()} – footprint (eksport i flex) gubi część wolumenu, więc do delty i wolumenu godzinowego bierzemy DA. ` : ''}Świece ${iv} min wg zegara (od pełnej godziny / półgodziny, etykieta = początek świecy, czas PL)${useH1 ? '' : `, złożone ze świec 5 min wybranej sesji (doba wg danych DA, od ${dd.length ? dd[0].lab : '–'})`}. Delta = ask − bid, wolumen = bid + ask${useH1 ? ' (DA H1)' : nSum ? ` – dla ${nSum} świec 5 min z sum minutowych DA, dla reszty z footprintu (zaniża wolumen o ok. 4–15%; 60 min z DA H1, gdy zapisane)` : ' z footprintu (zaniża wolumen o ok. 4–15% względem DA; 60 min z DA H1, gdy zapisane)'}, CVD = suma delty od początku doby. Średnia wolumenu = średnia świec ${iv} min tej sesji bez ostatniej niepełnej (jaśniejszej) świecy. W odtwarzaniu liczone do bieżącej świecy. Najedź na świecę po szczegóły. Opis przepływu, nie sygnał.</p>`;
      box.querySelectorAll('[data-iv]').forEach(b => b.onclick = () => { S.inIv = +b.dataset.iv; save(); render(true); }); } }
  $('djWin').hidden = !S.djw; if (S.djw) djRender();
  // okno footprintu wielu interwałów (v1.2): ostatnie N świec 5 / 15 / 30 / 60 min obok siebie, wspólna oś ceny i celownik, poziomy z wagą ≥ 2 przez wszystkie kolumny
  { const box = $('mtWin'); box.hidden = !S.mtw;
    if (S.mtw) {
      const TFS = {M5: 5, M15: 15, M30: 30, H1: 60}, sel = (Array.isArray(S.mtTf) && S.mtTf.length ? S.mtTf : ['M5', 'M15', 'H1']).filter(t => TFS[t]).sort((a, b) => TFS[a] - TFS[b]);
      const TFL = {M5: '5', M15: '15', M30: '30', H1: '60'}, NC = [4, 6, 8, 12].includes(S.mtN) ? S.mtN : 6, MODE = ['auto', 'num', 'col'].includes(S.mtMode) ? S.mtMode : 'auto';
      const m5 = columns(S.day, 'M5', S.rng).filter(c => c.idx <= RLd);
      const agg = N => { const out = []; let cur = null;
        const key = b => { const m = Math.floor(Number(b.t.slice(3)) / N) * N; return b.t.slice(0, 2) + ':' + String(N === 60 ? 0 : m).padStart(2, '0'); };
        for (const b of m5) { const kk = N === 5 ? b.t : key(b);
          if (!cur || cur.t !== kk) { cur = {t: kk, O: b.O, H: b.H, L: b.L, C: b.C, a: b.idx, b: b.idx, n: 0, lv: new Map()}; out.push(cur); }
          cur.H = Math.max(cur.H, b.H); cur.L = Math.min(cur.L, b.L); cur.C = b.C; cur.b = b.idx; cur.n++;
          for (const [k, z] of b.lv) { const q = cur.lv.get(k) || {bid: 0, ask: 0}; q.bid += z.bid; q.ask += z.ask; cur.lv.set(k, q); } }
        for (const c of out) { c.d = 0; c.v = 0; c.vmax = 0; c.pocK = null; c.cur = c.n < N / 5 && c === out[out.length - 1] && Number.isFinite(RL);
          for (const [k, z] of c.lv) { z.d = z.ask - z.bid; z.v = z.ask + z.bid; c.d += z.d; c.v += z.v; if (z.v > c.vmax) { c.vmax = z.v; c.pocK = k; } } }
        const done = out.filter(c => !c.cur), av = done.length ? done.reduce((a, c) => a + c.v, 0) / done.length : 0; out.forEach(c => { c.rv = av ? c.v / av : null; });
        return out; };
      const pats = cs => { const P = [];   // te same definicje co na wykresie głównym (W, A, UT), liczone na danym interwale
        cs.forEach((c, i) => { const ks = [...c.lv.keys()].sort((a, b) => a - b); if (!c.v) return; const rng_ = c.H - c.L || 1;
          if (ks.length >= 4) { const top = ks[ks.length - 1], bot = ks[0], zt = c.lv.get(top), zb = c.lv.get(bot), lim = Math.max(2, .02 * c.vmax);
            if (zt.v <= .05 * c.vmax && zt.ask <= lim && c.lv.get(ks[ks.length - 2]).v >= 3 * Math.max(zt.v, 1)) P.push({i, k: top, s: 1, t: 'W', x: `wyczerpanie kupna na szczycie (bid ${zt.bid} × ask ${zt.ask})`});
            if (zb.v <= .05 * c.vmax && zb.bid <= lim && c.lv.get(ks[1]).v >= 3 * Math.max(zb.v, 1)) P.push({i, k: bot, s: -1, t: 'W', x: `wyczerpanie sprzedaży na dołku (bid ${zb.bid} × ask ${zb.ask})`});
            const cpos = (c.C - c.L) / rng_, band = up => { let v = 0, d = 0; for (const [k, z] of c.lv) if (up ? k + bin / 2 >= c.L + .7 * rng_ : k + bin / 2 <= c.L + .3 * rng_) { v += z.v; d += z.d; } return {v, d}; }, T = band(true), Bm = band(false);
            if (T.v >= .3 * c.v && T.d >= .15 * T.v && cpos < .5) P.push({i, k: top, s: 1, t: 'A', x: `absorpcja kupna przy szczycie (${Math.round(T.v / c.v * 100)}% wolumenu, Δ ${fmt(T.d, 1)})`});
            if (Bm.v >= .3 * c.v && Bm.d <= -.15 * Bm.v && cpos > .5) P.push({i, k: bot, s: -1, t: 'A', x: `absorpcja sprzedaży przy dołku (${Math.round(Bm.v / c.v * 100)}% wolumenu, Δ ${fmt(Bm.d, 1)})`}); }
          if (ks.length >= 3) for (const side of [1, -1]) {
            const Z = ks.filter(k => { const z = c.lv.get(k), mid = k + bin / 2, inB = side > 0 ? mid >= c.L + .6 * rng_ : mid <= c.L + .4 * rng_, ag = side > 0 ? z.ask : z.bid, op = side > 0 ? z.bid : z.ask; return inB && ag >= 10 && ag >= 2 * Math.max(op, 1); });
            if (Z.length < 2 || Z.reduce((a, k) => a + c.lv.get(k).v, 0) < .15 * c.v) continue;
            const zlo = Math.min(...Z), zhi = Math.max(...Z) + bin; let j = null; for (let q = i + 1; q <= Math.min(cs.length - 1, i + 3); q++) if (side > 0 ? cs[q].C < zlo : cs[q].C > zhi) { j = q; break; }
            if (j != null) P.push({i, k: side > 0 ? Math.max(...Z) : Math.min(...Z), s: side, t: 'UT', x: `uwięzieni ${side > 0 ? 'kupujący' : 'sprzedający'} w strefie ${zlo}–${zhi}, zamknięcie ${cs[j].t} ${side > 0 ? 'poniżej' : 'powyżej'}`}); } });
        return P; };
      const PAN = sel.map(tf => { const all = agg(TFS[tf]), cs = all.slice(-NC), off = all.length - cs.length; return {tf, cs, P: pats(all).filter(p => p.i >= off).map(p => ({...p, i: p.i - off}))}; });
      const shown = PAN.flatMap(p => p.cs);
      if (!shown.length) { $('mtWinPx').textContent = ''; $('mtWinB').innerHTML = '<p class="note">Brak świec do pokazania w tym widoku.</p>'; }
      else {
        const lo = Q(Math.floor(Math.min(...shown.map(c => c.L)) / bin + 1e-9) * bin), hi = Q(Math.floor(Math.max(...shown.map(c => c.H)) / bin + 1e-9) * bin), nb = Math.round((hi - lo) / bin) + 1;
        const full = MODE === 'num' || (MODE === 'auto' && nb <= 70), RH = full ? 13 : Math.max(4, Math.min(12, Math.floor(560 / nb))), CWm = full ? 60 : 24, ST = 7, GAP = 14, AX = 54, RM = 10, T0 = 6, FT = 8;
        const Y = k => T0 + (hi - k) / bin * RH, Hs = T0 + nb * RH + FT, kf = n => Math.abs(n) >= 1e4 ? Math.round(n / 1e3) + 'k' : Math.abs(n) >= 1e3 ? (n / 1e3).toFixed(1).replace('.', ',') + 'k' : String(Math.round(n));
        let x = AX, g = '', ov = '', gh = '', gf = '';
        const px = []; PAN.forEach(p => { p.x0 = x; p.w = p.cs.length * (CWm + ST); x += p.w + GAP; px.push(p); });
        const Ws = x - GAP + RM;
        // oś ceny (lewa)
        const every = Math.max(1, Math.ceil(16 / RH));
        for (let r = 0; r < nb; r++) { const k = hi - r * bin; if (r % every) continue; g += `<text x="${AX - 6}" y="${Y(k) + RH / 2 + 3.5}" text-anchor="end" font-size="9.5" fill="var(--mut)" font-variant-numeric="tabular-nums">${(k + bin / 2).toFixed(DEC)}</text>`; }
        for (const p of PAN) {
          gh += `<text x="${p.x0}" y="15" font-size="11.5" font-weight="700" fill="var(--ink)">${TFL[p.tf]} min</text><text x="${p.x0 + 50}" y="15" font-size="10" fill="var(--mut)">ostatnie ${p.cs.length}</text>`;
          p.cs.forEach((c, ci) => { const x0 = p.x0 + ci * (CWm + ST), cx = x0 + ST / 2, up = c.C >= c.O;
            g += `<rect class="mtc" data-a="${c.a}" data-b="${c.b}" x="${x0 - 1}" y="${T0 - 4}" width="${CWm + ST}" height="${nb * RH + 8}" rx="3" fill="transparent"><title>${TFL[p.tf]} min ${c.t}${c.cur ? ' (niepełna)' : ''}: O ${c.O.toFixed(DEC)} H ${c.H.toFixed(DEC)} L ${c.L.toFixed(DEC)} C ${c.C.toFixed(DEC)} · Δ ${fmt(c.d, 1)} · wolumen ${fmt(c.v)}${c.rv ? ` (×${c.rv.toFixed(2)} średniej świec ${p.tf} tej sesji)` : ''} · POC świecy ${c.pocK != null ? (c.pocK + bin / 2).toFixed(DEC) : '–'}</title></rect>`;
            g += `<line x1="${cx}" x2="${cx}" y1="${Y(Q(Math.floor(c.H / bin + 1e-9) * bin))}" y2="${Y(Q(Math.floor(c.L / bin + 1e-9) * bin)) + RH}" stroke="var(--mut)" stroke-width="1"/>`;
            const bo = Q(Math.floor(Math.max(c.O, c.C) / bin + 1e-9) * bin), bc = Q(Math.floor(Math.min(c.O, c.C) / bin + 1e-9) * bin);
            g += `<rect x="${cx - 2.5}" y="${Y(bo)}" width="5" height="${Y(bc) - Y(bo) + RH}" fill="${up ? 'var(--buy)' : 'var(--sell)'}"/>`;
            for (const [k, z] of c.lv) { const yy = Y(k), xc = x0 + ST, r = c.vmax ? z.v / c.vmax : 0, poc = k === c.pocK;
              if (full) { const ib = z.ask >= 3 * Math.max(z.bid, 1) && z.ask >= 5, is = z.bid >= 3 * Math.max(z.ask, 1) && z.bid >= 5;
                g += `<rect x="${xc}" y="${yy + .5}" width="${(CWm - 2) * r}" height="${RH - 1}" fill="var(--bar)" opacity=".22"/>`
                  + (poc ? `<rect x="${xc}" y="${yy + .5}" width="${CWm - 2}" height="${RH - 1}" fill="none" stroke="var(--poc)" stroke-width="1.2"/>` : '')
                  + `<text x="${xc + CWm / 2 - 4}" y="${yy + RH - 3}" text-anchor="end" font-size="9.5" font-variant-numeric="tabular-nums" fill="${is ? 'var(--sell)' : 'var(--ink)'}" font-weight="${is ? 800 : 400}">${kf(z.bid)}</text><text x="${xc + CWm / 2 - 1}" y="${yy + RH - 3}" text-anchor="middle" font-size="9" fill="var(--mut)">×</text><text x="${xc + CWm / 2 + 2}" y="${yy + RH - 3}" font-size="9.5" font-variant-numeric="tabular-nums" fill="${ib ? 'var(--buy)' : 'var(--ink)'}" font-weight="${ib ? 800 : 400}">${kf(z.ask)}</text>`; }
              else g += `<rect x="${xc}" y="${yy + .5}" width="${CWm - 2}" height="${Math.max(1, RH - 1)}" fill="${z.d >= 0 ? 'var(--buy)' : 'var(--sell)'}" opacity="${(.12 + .78 * r).toFixed(2)}"${poc ? ' stroke="var(--poc)" stroke-width="1.4"' : ''}/>`; }
            const yb = 0;
            gf += `<text x="${x0 + (CWm + ST) / 2}" y="${yb + 10}" text-anchor="middle" font-size="9.5" fill="var(--mut)">${c.t}${c.cur ? '*' : ''}</text>`
              + `<text x="${x0 + (CWm + ST) / 2}" y="${yb + 23}" text-anchor="middle" font-size="9.5" font-weight="700" font-variant-numeric="tabular-nums" fill="${c.d >= 0 ? 'var(--buy)' : 'var(--sell)'}">${c.d >= 0 ? '+' : '−'}${kf(Math.abs(c.d))}</text>`
              + `<text x="${x0 + (CWm + ST) / 2}" y="${yb + 36}" text-anchor="middle" font-size="9.5" font-variant-numeric="tabular-nums" fill="${c.rv >= 1.5 ? 'var(--hot)' : 'var(--mut)'}" font-weight="${c.rv >= 1.5 ? 700 : 400}">${c.rv ? '×' + c.rv.toFixed(1).replace('.', ',') : '–'}</text>`
; });
          for (const q of p.P) { const x0 = p.x0 + q.i * (CWm + ST), yy = q.s > 0 ? Y(q.k) - 1 : Y(q.k) + RH + 1, w_ = q.t === 'UT' ? 20 : 14, col = q.s > 0 ? 'var(--sell)' : 'var(--buy)';
            ov += `<g><title>${TFL[p.tf]} min ${p.cs[q.i].t}: ${q.x}</title><rect x="${x0 + ST + CWm - w_ - 2}" y="${q.s > 0 ? yy - 11 : yy}" width="${w_}" height="11" rx="2" fill="${col}"/><text x="${x0 + ST + CWm - w_ / 2 - 2}" y="${q.s > 0 ? yy - 2.5 : yy + 8.5}" text-anchor="middle" font-size="8.5" font-weight="700" fill="var(--panel)">${q.t}</text></g>`; } }
        // poziomy z wagą ≥ 2 (★★) przez wszystkie kolumny
        const WL = []; for (const L of LEV) { const v = +L[0]; if (/^ATR5/.test(L[3]) || v < lo || v > hi + bin) continue; const w = WGT(v).w; if (w < 2) continue; if (WL.some(q => Math.abs(q.v - v) < bin)) continue; WL.push({v, w, lab: L[3].replace(/ → test.*$/, '').replace(/\s[−+]?[\d.,]+$/, ''), col: L[1]}); }
        for (const q of WL) { const yy = T0 + (hi + bin - q.v) / bin * RH;
          ov += `<g><title>${q.lab}: ${q.v.toFixed(DEC)} · waga ${q.w}</title><line x1="${AX}" x2="${Ws - RM + 4}" y1="${yy}" y2="${yy}" stroke="${q.col}" stroke-width="${q.w >= 3 ? 2.6 : 1.8}" stroke-dasharray="6 3" opacity=".85"/><text x="${AX + 2}" y="${yy - 2}" font-size="9" font-weight="800" fill="${q.col}" paint-order="stroke" stroke="var(--panel)" stroke-width="3">${'★'.repeat(Math.min(q.w, 5))}</text></g>`; }
        // cena ostatniego zamknięcia
        { const yy = T0 + (hi + bin - LP) / bin * RH; ov += `<line x1="${AX}" x2="${Ws - RM + 4}" y1="${yy}" y2="${yy}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="2 3"/><rect x="2" y="${yy - 8}" width="${AX - 6}" height="16" rx="3" fill="var(--ink)"/><text x="${AX / 2 - 1}" y="${yy + 3.5}" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--panel)">${LP.toFixed(DEC)}</text>`; }
        const xh = `<g class="mtx" style="display:none;pointer-events:none"><line class="h" x1="${AX}" x2="${Ws - RM + 4}" stroke="var(--ewr)" stroke-width="1"/><rect class="b" x="2" width="${AX - 6}" height="15" rx="3" fill="var(--ewr)"/><text class="t" x="${AX / 2 - 1}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#fff"></text></g>`;
        $('mtWinPx').innerHTML = `${INST} · ${S.day.slice(8)}.${S.day.slice(5, 7)}${Number.isFinite(RL) ? ' · do ' + LT : ''} · krok ${bin}`;
        const segB = (attr, list, cur) => `<span class="seg">${list.map(([v, l]) => `<button data-${attr}="${v}" class="${cur(v) ? 'on' : ''}">${l}</button>`).join('')}</span>`;
        // podsumowanie: ostatnia świeca każdego interwału
        const sumR = PAN.map(p => { const c = p.cs[p.cs.length - 1]; if (!c) return ''; const pl = p.P.filter(q => q.i === p.cs.length - 1).map(q => q.t).join(' ');
          return `<span>${TFL[p.tf]} min ${c.t}${c.cur ? '*' : ''}: Δ <b class="${c.d >= 0 ? 'buy' : 'sell'}">${fmt(c.d, 1)}</b> · wol. <b>${c.rv ? '×' + c.rv.toFixed(1).replace('.', ',') : '–'}</b>${pl ? ` · <b>${pl}</b>` : ''}</span>`; }).join('');
        $('mtWinB').innerHTML = `<div class="dls">${segB('mtf', [['M5', '5'], ['M15', '15'], ['M30', '30'], ['H1', '60 min']], v => sel.includes(v))}${segB('mtn', [[4, '4'], [6, '6'], [8, '8'], [12, '12 świec']], v => v === NC)}${segB('mtm', [['auto', 'auto'], ['num', 'liczby'], ['col', 'kolory']], v => v === MODE)}</div>`
          + `<div class="dls" style="border:0;padding-top:0">${sumR}</div>`
          + (WL.length ? `<div class="dls" style="border:0;padding-top:0">${WL.sort((a, b) => b.v - a.v).map(q => `<span style="color:${q.col}"><b style="color:inherit">${'★'.repeat(Math.min(q.w, 5))}</b> ${q.lab} ${q.v.toFixed(DEC)}</span>`).join('')}</div>` : '<div class="dls" style="border:0;padding-top:0"><span>poziomów z wagą ≥ 2 w tym zakresie cen: brak</span></div>')
          + `<div class="mtsc"><svg class="mth" viewBox="0 0 ${Ws} 22" width="${Ws}" height="22">${gh}</svg><svg class="mtsvg" data-t="${T0}" data-hi="${hi}" data-nb="${nb}" data-rh="${RH}" data-w="${Ws}" data-h="${Hs}" viewBox="0 0 ${Ws} ${Hs}" width="${Ws}" height="${Hs}" style="display:block;cursor:crosshair">${g}${ov}${xh}</svg><svg class="mtf" viewBox="0 0 ${Ws} 42" width="${Ws}" height="42">${gf}</svg></div>`
          + `<p class="note">Świece 15 / 30 / 60 min złożone ze świec 5 min wybranej sesji (${S.rng === 'rth' ? 'sesja kasowa' : 'cała doba'}), krok ceny jak na wykresie. W trybie liczb: bid × ask na poziomie, pogrubione = przewaga ≥ 3× (zielony ask, czerwony bid), szary pasek = wolumen poziomu względem POC świecy, ramka = POC świecy. W trybie kolorów: kolor = znak delty poziomu, nasycenie = wolumen. Pod świecą: godzina, delta, wolumen × średnia świec tego interwału w sesji (* = świeca niepełna). W / A / UT – te same definicje co na wykresie, liczone osobno na każdym interwale (czerwony przy szczycie, zielony przy dołku). Linie przerywane z gwiazdkami = poziomy z wagą ≥ 2. Najechanie na świecę podświetla świece innych interwałów z tego samego czasu. Zgodność interwałów w naszych testach nie dawała kontynuacji – okno pomaga czytać, nie daje sygnału.</p>`;
        { const sc = $('mtWinB').querySelector('.mtsc'), yp = T0 + (hi + bin - LP) / bin * RH; sc.scrollTop = Math.max(0, yp + 22 - sc.clientHeight / 2); sc.scrollLeft = sc.scrollWidth; }
        const sv = $('mtWinB').querySelector('.mtsvg'), xg = sv.querySelector('.mtx'), hl = xg.querySelector('.h'), bx_ = xg.querySelector('.b'), tx = xg.querySelector('.t'), cs_ = [...sv.querySelectorAll('.mtc')];
        sv.addEventListener('pointermove', e => { const r = sv.getBoundingClientRect(), yy = (e.clientY - r.top) / r.height * Hs; if (yy < T0 || yy > T0 + nb * RH) { xg.style.display = 'none'; } else {
            const k = hi - Math.floor((yy - T0) / RH) * bin, yc = Y(k) + RH / 2; hl.setAttribute('y1', yc); hl.setAttribute('y2', yc); bx_.setAttribute('y', yc - 7.5); tx.setAttribute('y', yc + 3.5);
            const dd_ = k + bin / 2 - LP; tx.textContent = (k + bin / 2).toFixed(DEC); bx_.parentNode.querySelector('title')?.remove(); xg.style.display = ''; xg.setAttribute('data-d', dd_); }
          const t_ = e.target.closest('.mtc') || (() => { const xx = (e.clientX - r.left) / r.width * Ws; return cs_.find(q => xx >= +q.getAttribute('x') && xx <= +q.getAttribute('x') + +q.getAttribute('width')); })();
          if (!t_) { cs_.forEach(q => q.classList.remove('hl')); return; } const a = +t_.dataset.a, b = +t_.dataset.b; cs_.forEach(q => q.classList.toggle('hl', +q.dataset.a <= b && +q.dataset.b >= a)); });
        sv.addEventListener('pointerleave', () => { xg.style.display = 'none'; cs_.forEach(q => q.classList.remove('hl')); });
        $('mtWinB').querySelectorAll('[data-mtf]').forEach(b_ => b_.onclick = () => { const v = b_.dataset.mtf; let s = sel.slice(); if (s.includes(v)) { if (s.length > 1) s = s.filter(q => q !== v); } else { s.push(v); if (s.length > 3) s.shift(); } S.mtTf = s; save(); render(true); });
        $('mtWinB').querySelectorAll('[data-mtn]').forEach(b_ => b_.onclick = () => { S.mtN = +b_.dataset.mtn; save(); render(true); });
        $('mtWinB').querySelectorAll('[data-mtm]').forEach(b_ => b_.onclick = () => { S.mtMode = b_.dataset.mtm; save(); render(true); }); } } }

  // v1.3 karta świecy (klik w świecę): OHLC, wolumen, delta i delta %, max/min delta narastająca w świecy (z jej świec M5), POC i VA 70% świecy,
  // imbalanse kupna / sprzedaży, niedokończona aukcja góra / dół, tabela poziomów (bid, ask, delta, wolumen); wszystko z tych samych danych co wykres
  { const box = $('cdWin'), ci = S.cd && S.cd.day === S.day && S.cd.tf === S.tf ? cols.findIndex(c => c.t === S.cd.t) : -1; box.hidden = ci < 0;
    if (ci >= 0) { const c = cols[ci], ks = [...c.lv.keys()].sort((a, b) => b - a), f1 = v => (+v).toFixed(DEC), sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v)), dp = c.v ? c.d / c.v * 100 : 0;
      let mx = null, mn = null; if (c.parts && c.parts.length > 1) { let a = 0; mx = -Infinity; mn = Infinity; for (const b of c.parts) { for (const z of b.lv.values()) a += z.ask - z.bid; mx = Math.max(mx, a); mn = Math.min(mn, a); } }
      const vs = ks.map(k => c.lv.get(k).v), tot = vs.reduce((a, b) => a + b, 0); let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, ac = vs[pi] || 0;
      while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const nx = a0 > 0 ? vs[a0 - 1] : -1, pv = a1 < ks.length - 1 ? vs[a1 + 1] : -1; if (nx >= pv) ac += vs[--a0]; else ac += vs[++a1]; }
      const vah = ks[a0] + bin, val = ks[a1], IM = imbalances(c, bin), top = ks[0], bot = ks[ks.length - 1], zt = c.lv.get(top), zb = c.lv.get(bot), uaT = zt && zt.bid > 0 && zt.ask > 0, uaB = zb && zb.bid > 0 && zb.ask > 0;
      const dmx = Math.max(1, ...ks.map(k => Math.abs(c.lv.get(k).d))), vmx = Math.max(1, ...vs);
      $('cdWinPx').innerHTML = `${S.tf} · ${c.t}${c.t2 && c.t2 !== c.t ? '–' + c.t2 : ''} · ${S.day.slice(8)}.${S.day.slice(5, 7)}`;
      const kv = (k, v, cl = '') => `<div><span>${k}</span><b class="${cl}">${v}</b></div>`;
      let h = `<div class="cdg">${kv('Open / High', `${f1(c.O)} / ${f1(c.H)}`)}${kv('Low / Close', `${f1(c.L)} / ${f1(c.C)}`)}${kv('Wolumen', fmt(c.v) + (c.x ? ` <small>(×${c.x.toFixed(2)} śr.)</small>` : ''))}${kv('Delta', `${sg(c.d)} <small>(${dp > 0 ? '+' : ''}${dp.toFixed(0)}%)</small>`, c.d > 0 ? 'buy' : c.d < 0 ? 'sell' : '')}`
        + `${kv('Max / min delta w świecy', mx == null ? '<small>– (świeca M5)</small>' : `${sg(mx)} / ${sg(mn)}`)}${kv('Delta narastająca dnia', sg(c.acc), c.acc > 0 ? 'buy' : c.acc < 0 ? 'sell' : '')}${kv('POC · VA 70% świecy', `${f1(ks[pi])} · ${f1(val)}–${f1(vah)}`)}`
        + `${kv('Imbalanse kupna · sprzedaży', `<span class="buy">${IM.buy.size}</span> · <span class="sell">${IM.sell.size}</span>${IM.zones.length ? ` <small>(${IM.zones.length} stref)</small>` : ''}`)}${kv('Niedokończona aukcja', [uaT ? 'góra ▲' : '', uaB ? 'dół ▼' : ''].filter(Boolean).join(' · ') || '<small>brak</small>')}</div>`;
      h += `<div class="cdt"><table><tr><th>Cena</th><th>Bid</th><th>Ask</th><th>Delta</th><th>Wolumen</th></tr>` + ks.map(k => { const z = c.lv.get(k), ib = IM.buy.has(k), is = IM.sell.has(k);
        return `<tr class="${k === ks[pi] ? 'poc' : k >= val && k < vah ? 'va' : ''}"><td>${f1(k)}${bin > TK ? '–' + f1(k + bin) : ''}${k === ks[pi] ? ' <small>POC</small>' : ''}</td><td class="${is ? 'sell b' : ''}">${fmt(z.bid)}</td><td class="${ib ? 'buy b' : ''}">${fmt(z.ask)}</td>`
          + `<td><i class="cdb ${z.d >= 0 ? 'p' : 'n'}" style="width:${Math.abs(z.d) / dmx * 46}px"></i><span class="${z.d > 0 ? 'buy' : z.d < 0 ? 'sell' : ''}">${sg(z.d)}</span></td><td><i class="cdb v" style="width:${z.v / vmx * 46}px"></i>${fmt(z.v)}</td></tr>`; }).join('') + `</table></div>`;
      h += `<p class="note">Pogrubione bid / ask = imbalans ukośny ≥ 3:1 (min. 20). Tło: POC i VA 70% świecy. Klik w tę samą świecę lub × zamyka kartę; klik w inną – przełącza.</p>`;
      $('cdWinB').innerHTML = h;
      const fp = $('fp'), x0 = ci * CW; fp.insertAdjacentHTML('beforeend', `<rect x="${x0 + 1}" y="${HEAD}" width="${CW - 2}" height="${H}" fill="none" stroke="${css('--vwap')}" stroke-width="1.5" pointer-events="none"/>`); } }
  // okno statusu VA: ostatnie 60–240 min, doba, 5 sesji – cena (ostatnie zamknięcie w widoku) względem VA 70%
  { const box = $('vaWin'); box.hidden = !S.vaw;
    if (S.vaw) {
      const vaOf = (DD, sel) => { const ids = new Set(); DD.boxes.forEach((b, i) => { if (b && sel(i)) ids.add(i); }); if (!ids.size) return null; const pm = new Map(); let dl = 0;
        for (const [bi, p, bid, ask] of DD.cells) if (ids.has(bi)) { const k = Q(Math.floor(p / bin + 1e-9) * bin); pm.set(k, (pm.get(k) || 0) + bid + ask); dl += ask - bid; }
        const ks = [...pm.keys()].sort((a, b) => a - b); if (!ks.length) return null; const vs = ks.map(k => pm.get(k)), tot = vs.reduce((a, b) => a + b, 0);
        let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, ac = vs[pi];
        while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; }
        return {val: ks[a0], vah: ks[a1] + bin, poc: ks[pi] + bin / 2, n: ids.size, dl, vol: tot}; };
      const mk = (LIx, RLx) => {   // wiersze okna dla stanu „do świecy LIx”; D-1 jest stałe (brak migracji)
        const rows = [60, 90, 120, 180, 240].map(n => [`Last ${n} min`, vaOf(D, i => i <= LIx && i > LIx - n / 5)]);
        { const R0 = D.boxes.findIndex(b => b && b[9] === 1);   // pierwsza świeca sesji kasowej dnia
          rows.push([R0 < 0 ? 'Przed sesją (cała doba)' : 'Przed sesją', vaOf(D, i => i <= RLx && (R0 < 0 || i < R0)), 'extra'],
                    ['Sesja kasowa', R0 < 0 || RLx < R0 ? null : vaOf(D, i => i <= RLx && D.boxes[i][9] === 1), R0 < 0 ? 'nocash' : RLx < R0 ? 'notyet' : 'extra']); }
        rows.push(['Daily (doba)', vaOf(D, i => i <= RLx)]);
        { const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day), pd = j > 0 ? ds[j - 1] : null;   // wczorajsze VA (poprzednia sesja w danych)
          if (pd) { const P = DATA[pd], lab = `${pd.slice(8)}.${pd.slice(5, 7)}`; rows.push([`D-1 doba (${lab})`, vaOf(P, () => true), 'static'], [`D-1 sesja kas. (${lab})`, vaOf(P, i => P.boxes[i][9] === 1), 'static']); }
          else rows.push(['D-1', null, 'static']); }
        { const ds = Object.keys(DATA).sort(), j = ds.indexOf(S.day), use = ds.slice(Math.max(0, j - 4), j + 1), bx = [], cl = [];
          for (const dk of use) { const P = DATA[dk], o_ = bx.length; P.boxes.forEach((b, i) => bx.push(dk === S.day && i > RLx ? null : b)); for (const c of P.cells) cl.push([c[0] + o_, c[1], c[2], c[3]]); }
          rows.push([`5 Daily${use.length < 5 ? ` (${use.length})` : ''}`, vaOf({boxes: bx, cells: cl}, i => bx[i] != null)]); }
        return rows; };
      const RLc = Number.isFinite(RL) ? RL : D.boxes.length - 1, rows = mk(LI, RLc);
      const PC = cols.length > 1 ? cols[cols.length - 2] : null, prev = PC ? mk(PC.last, PC.last) : null;
      const f = v => (+v).toFixed(DEC), dist = (v, r) => v > r.vah ? '+' + f(v - r.vah) : v < r.val ? '−' + f(r.val - v) : (v - r.val <= r.vah - v ? f(v - r.val) + ' od VAL' : f(r.vah - v) + ' do VAH');
      const mig = (r, q, kind) => {   // migracja VA względem poprzedniego odczytu (poprzednia świeca)
        if (kind === 'static') return '<span class="vam" title="poprzednia sesja – VA się nie zmienia">–</span>';
        if (!q) return '<span class="vam">–</span>';
        const dv = r.val - q.val, dp = r.poc - q.poc, dh = r.vah - q.vah, e = bin / 2, sg_ = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + f(Math.abs(v));
        let lab, cl;
        if (Math.abs(dv) < e && Math.abs(dp) < e && Math.abs(dh) < e) { lab = '= bez zmian'; cl = ''; }
        else if (dp >= e && dv >= -e && dh >= -e) { lab = '▲ wyżej'; cl = 'buy'; }
        else if (dp <= -e && dv <= e && dh <= e) { lab = '▼ niżej'; cl = 'sell'; }
        else if (dh >= e && dv <= -e) { lab = '↕ rozszerza'; cl = ''; }
        else if (dh <= -e && dv >= e) { lab = '↔ zawęża'; cl = ''; }
        else { lab = dp > 0 ? 'POC ▲' : dp < 0 ? 'POC ▼' : (dh > 0 || dv > 0 ? 'VA ▲' : 'VA ▼'); cl = (dp > 0 || (dp === 0 && (dh > 0 || dv > 0))) ? 'buy' : 'sell'; }
        const st = v => LP < v.val ? 'pod VAL' : LP > v.vah ? 'nad VAH' : 'w VA';
        return `<span class="vam ${cl}" title="poprzedni odczyt (${PC.t}): VAL ${f(q.val)} · POC ${f(q.poc)} · VAH ${f(q.vah)}; zmiana: VAL ${sg_(dv)}, POC ${sg_(dp)}, VAH ${sg_(dh)}">${lab}</span>${Math.abs(dp) >= e ? ` <span class="vamd">POC ${sg_(dp)}</span>` : ''}`; };
      // zgodność horyzontów: +1 nad VAH / −1 pod VAL, ±0,5 migracja ▲ wyżej / ▼ niżej; 9 okien × 1,5 = 13,5 → −100…+100 (jak w research/zgodnosc_test.py)
      let zs = 0, zn = 0;
      rows.forEach(([lab, r, kind], ri) => { if (!r || kind === 'static') return; zn++; zs += LP > r.vah ? 1 : LP < r.val ? -1 : 0;
        const q = prev && prev[ri] && prev[ri][1]; if (!q) return; const e = bin / 2, dv = r.val - q.val, dp = r.poc - q.poc, dh = r.vah - q.vah;
        if (dp >= e && dv >= -e && dh >= -e) zs += .5; else if (dp <= -e && dv <= e && dh <= e) zs -= .5; });
      const Zc = Math.round(zs / 13.5 * 100), Zl = Zc >= 50 ? 'silna zgodność ↑' : Zc >= 20 ? 'przewaga wzrostów' : Zc > -20 ? 'równowaga' : Zc > -50 ? 'przewaga spadków' : 'silna zgodność ↓',
        Zk = Zc >= 20 ? 'buy' : Zc <= -20 ? 'sell' : 'in', Zw = Math.min(50, Math.abs(Zc) / 2);
      const zHTML = `<div class="vaz"><div class="vazh"><b>Zgodność horyzontów</b><span class="vazv ${Zk}">${Zc > 0 ? '+' : Zc < 0 ? '−' : ''}${Math.abs(Zc)}</span><span class="vazl">${Zl}</span><span class="st stk" title="Test na 14 rynkach (dane 5 min, sesje 22.10–06.11.2026): przy zgodności ≥ 20 w jedną stronę cena w ciągu 60 min średnio COFAŁA się o ok. 0,3 ATR (90%: 0,2–0,45; 70% sesji), zamiast iść dalej. Jako filtr nie poprawił QM (n za małe) ani utrzymania stref imbalansów (73% vs 70%, p 0,09). Krótka historia – liczymy dalej.">test: brak kontynuacji</span></div>`
        + `<div class="vazt" title="−100 = cena pod VAL we wszystkich oknach i VA migruje w dół; +100 = nad VAH wszędzie i VA migruje w górę"><i class="c"></i><i class="f ${Zk}" style="${Zc >= 0 ? 'left:50%' : `left:${50 - Zw}%`};width:${Zw}%"></i><i class="m" style="left:${50 + Zc / 2}%"></i></div>`
        + `<div class="vazs"><span>−100</span><span>pod VAL · ▼</span><span>0</span><span>▲ · nad VAH</span><span>+100</span></div></div>`;
      $('vaWinPx').innerHTML = `cena ${f(LP)} · ${LT}`;
      $('vaWinB').innerHTML = zHTML + '<table><tr><th>Okno</th><th>VAL</th><th>POC</th><th>VAH</th><th>Status</th><th>Odl.</th><th title="Delta okna (ask − bid) i jej udział w wolumenie okna; strzałka = zmiana delty od poprzedniego odczytu">Δ okna</th><th>Migracja' + (PC ? ` vs ${PC.t}` : '') + '</th></tr>' + rows.map(([lab, r, kind], ri) => !r ? `<tr><td>${lab}</td><td colspan="7" style="text-align:center;color:var(--mut)">${kind === 'notyet' ? 'sesja kasowa jeszcze się nie zaczęła' : kind === 'nocash' ? 'brak sesji kasowej w danych tego dnia' : 'brak danych'}</td></tr>`
        : `<tr><td>${lab}</td><td>${f(r.val)}</td><td>${f(r.poc)}</td><td>${f(r.vah)}</td><td>${LP < r.val ? '<span class="vas dn">pod VAL</span>' : LP > r.vah ? '<span class="vas up">nad VAH</span>' : `<span class="vas in">w VA</span> ${LP < r.poc ? '<span class="vat sell" title="cena w VA pod POC – strona sprzedających">sell</span>' : LP > r.poc ? '<span class="vat buy" title="cena w VA nad POC – strona kupujących">buy</span>' : '<span class="vat">= POC</span>'}`}</td><td style="font-size:11px">${dist(LP, r)}</td><td>${(() => { const q = kind === 'static' || !prev ? null : prev[ri][1], pc_ = r.vol ? Math.round(r.dl / r.vol * 100) : 0, ch = q ? r.dl - q.dl : null;
          return `<span class="vam ${r.dl > 0 ? 'buy' : r.dl < 0 ? 'sell' : ''}" title="delta ${fmt(r.dl, 1)} przy wolumenie ${fmt(r.vol)} (${pc_ > 0 ? '+' : ''}${pc_}% wolumenu)${q ? `; poprzedni odczyt (${PC.t}): ${fmt(q.dl, 1)}` : ''}">${fmt(r.dl, 1)}</span> <span class="vamd">${pc_ > 0 ? '+' : ''}${pc_}%${ch != null && ch !== 0 ? ` ${ch > 0 ? '▲' : '▼'}` : ''}</span>`; })()}</td><td>${mig(r, kind === 'static' || !prev ? null : prev[ri][1], kind)}</td></tr>`).join('') + '</table>'
        + (() => {   // mapa poziomów: VA (VAL–VAH) i POC okien Last 60–240 i Daily na wspólnej osi ceny, pionowa linia = cena
          const mr = rows.filter(([lab, r]) => r && (S.vamAll !== false || !(lab.startsWith('D-1') || lab.startsWith('5 Daily'))));   // wszystkie wiersze tabeli: Last 60–240, przed sesją, sesja kasowa, Daily, D-1, 5 Daily
          if (!mr.length) return '';
          const lo0 = Math.min(LP, ...mr.map(([, r]) => r.val)), hi0 = Math.max(LP, ...mr.map(([, r]) => r.vah)), pad = (hi0 - lo0) * .06 || bin * 4, lo = lo0 - pad, hi = hi0 + pad;
          const Wm = 680, L0 = 100, R0 = 96, RH_ = 22, T0 = 22, X = v => L0 + (v - lo) / (hi - lo) * (Wm - L0 - R0), Hm = T0 + mr.length * RH_ + 18;
          let g = '';
          const step = (() => { const raw = (hi - lo) / 5, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; })();
          for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line x1="${X(v)}" x2="${X(v)}" y1="${T0 - 4}" y2="${Hm - 16}" stroke="var(--line)"/><text x="${X(v)}" y="${Hm - 4}" text-anchor="middle" font-size="9.5" fill="var(--mut)">${(+v).toFixed(step < 1 ? 2 : 0)}</text>`;
          mr.forEach(([lab, r], i) => { const y0 = T0 + i * RH_, st = LP < r.val ? 'dn' : LP > r.vah ? 'up' : 'in', col = st === 'dn' ? 'var(--sell)' : st === 'up' ? 'var(--buy)' : 'var(--poc)', dp = LP - r.poc;
            g += `<g><title>${lab}: VAL ${f(r.val)} · POC ${f(r.poc)} · VAH ${f(r.vah)} · cena ${f(LP)} (${dp >= 0 ? '+' : '−'}${f(Math.abs(dp))} od POC; ${st === 'dn' ? 'pod VAL o ' + f(r.val - LP) : st === 'up' ? 'nad VAH o ' + f(LP - r.vah) : 'w VA'})</title>`
              + `<rect x="0" y="${y0}" width="${Wm}" height="${RH_}" fill="transparent"/><text x="${L0 - 8}" y="${y0 + 15}" text-anchor="end" font-size="11" fill="var(--ink)">${lab.replace(' min', '').replace(' (doba)', '').replace(' (cała doba)', '').replace(/D-1 doba \((.+)\)/, 'D-1 $1').replace(/D-1 sesja kas\. \((.+)\)/, 'D-1 kas. $1')}</text>`
              + `<rect x="${X(r.val)}" y="${y0 + 5}" width="${Math.max(2, X(r.vah) - X(r.val))}" height="${RH_ - 10}" rx="3" fill="${col}" opacity=".28" stroke="${col}" stroke-width="1"/>`
              + `<line x1="${X(r.poc)}" x2="${X(r.poc)}" y1="${y0 + 3}" y2="${y0 + RH_ - 3}" stroke="var(--ink)" stroke-width="2.5"/>`
              + `<text x="${Wm - R0 + 10}" y="${y0 + 15}" font-size="10.5" font-variant-numeric="tabular-nums" fill="${dp >= 0 ? 'var(--buy)' : 'var(--sell)'}">${dp >= 0 ? '+' : '−'}${f(Math.abs(dp))} od POC</text></g>`; });
          g += `<line x1="${X(LP)}" x2="${X(LP)}" y1="${T0 - 8}" y2="${Hm - 16}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="3 2"/><text x="${X(LP)}" y="${T0 - 11}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--ink)">cena ${f(LP)}</text>`;
          return `<div class="vamap"><div class="dlt" style="margin:8px 0 0;display:flex;align-items:center;gap:10px">Poziomy vs cena<span class="dls" style="border:0;padding:0"><span class="seg"><button data-vam="0" class="${S.vamAll === false ? 'on' : ''}">dziś</button><button data-vam="1" class="${S.vamAll !== false ? 'on' : ''}">+ D-1 i 5 Daily</button></span></span></div><svg class="vamsvg" data-lo="${lo}" data-hi="${hi}" data-l0="${L0}" data-r0="${R0}" data-w="${Wm}" data-h="${Hm}" data-t="${T0}" data-lp="${LP}" viewBox="0 0 ${Wm} ${Hm}" width="100%" style="display:block;overflow:visible;cursor:crosshair">${g}<g class="vamx" style="display:none;pointer-events:none"><line y1="${T0 - 8}" y2="${Hm - 16}" stroke="var(--ewr)" stroke-width="1"/><line class="h" x1="0" x2="${Wm}" stroke="var(--ewr)" stroke-width="1" stroke-dasharray="2 2" opacity=".6"/><rect class="b" y="${Hm - 15}" height="15" rx="3" fill="var(--ewr)"/><text class="t" y="${Hm - 4}" text-anchor="middle" font-size="10" font-weight="700" fill="#fff"></text></g></svg><div class="vamk"><span><i style="background:var(--poc)"></i>VA (cena w VA)</span><span><i style="background:var(--sell)"></i>VA (cena pod VAL)</span><span><i style="background:var(--buy)"></i>VA (cena nad VAH)</span><span><i style="background:var(--ink);width:3px;opacity:1"></i>POC</span><span><i class="d"></i>cena</span></div></div>`; })()
        + `<p class="note">VA 70% z footprintu (krok ${bin} pkt), cena = ostatnie zamknięcie w widoku${S.rp ? ' (odtwarzanie)' : ''}. W VA: sell = cena pod POC, buy = nad POC. D-1 = poprzednia sesja w danych. Migracja = zmiana VA względem poprzedniej świecy (▲ wyżej / ▼ niżej / ↕ rozszerza / ↔ zawęża; szczegóły po najechaniu). Odl. = punkty od przekroczonej granicy VA (w VA: do bliższej granicy). Zgodność = położenie ceny (±1) i migracja (±0,5) w oknach Last 60–240, przed sesją, sesja kasowa, Daily i 5 Daily, skala −100…+100; D-1 nie wchodzi. Przed sesją = świece dnia przed otwarciem sesji kasowej. W teście nie wskazywała dalszego ruchu – to opis stanu, nie trend do grania. Na mapie poziomów celownik pokazuje cenę pod kursorem i odległość od bieżącej ceny. Okno przesuwasz za nagłówek. Opis położenia, nie sygnał.</p>`;
      { const sv = $('vaWinB').querySelector('.vamsvg');   // celownik na mapie poziomów: cena pod kursorem i odległość od bieżącej ceny
        if (sv) { const q = k => +sv.dataset[k], xg = sv.querySelector('.vamx'), vl = xg.children[0], hl = xg.children[1], bx_ = xg.children[2], tx = xg.children[3];
          sv.addEventListener('pointermove', e => { const r = sv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * q('w'), y = (e.clientY - r.top) / r.height * q('h');
            if (x < q('l0') || x > q('w') - q('r0')) { xg.style.display = 'none'; return; }
            const p = Math.round((q('lo') + (x - q('l0')) / (q('w') - q('l0') - q('r0')) * (q('hi') - q('lo'))) / bin) * bin, dd_ = p - q('lp'), xs = q('l0') + (p - q('lo')) / (q('hi') - q('lo')) * (q('w') - q('l0') - q('r0'));
            vl.setAttribute('x1', xs); vl.setAttribute('x2', xs); hl.setAttribute('y1', y); hl.setAttribute('y2', y);
            tx.textContent = `${p.toFixed(DEC)}  (${dd_ >= 0 ? '+' : '−'}${Math.abs(dd_).toFixed(DEC)})`; tx.setAttribute('x', xs); const tw = tx.textContent.length * 6 + 10; bx_.setAttribute('x', xs - tw / 2); bx_.setAttribute('width', tw);
            xg.style.display = ''; });
          sv.addEventListener('pointerleave', () => { xg.style.display = 'none'; }); } }
      $('vaWinB').querySelectorAll('[data-vam]').forEach(b => b.onclick = () => { S.vamAll = b.dataset.vam === '1'; save(); render(true); }); } }
  const TW = PW * SEG.length;
  const pf = $('prof'); pf.setAttribute('width', TW); pf.setAttribute('height', pB); pf.innerHTML = PB.join('') + '<g id="xhp" pointer-events="none"></g>';
  const pc = $('pcorner'); pc.setAttribute('width', TW); pc.setAttribute('height', HH + 8); pc.innerHTML = PH.join('');
  const pb = $('pbcorner'); pb.setAttribute('width', TW); pb.setAttribute('height', FH); pb.innerHTML = PF.join('');
  ax.push(`<rect x="2" y="${y(LP) - 8}" width="${AW - 4}" height="16" rx="3" fill="${C.ink}"/><text x="${AW / 2}" y="${y(LP) + 3.5}" text-anchor="middle" font-size="10" font-weight="600" fill="${css('--panel')}">${PXF(LP)}</text>`);
  const axs = $('axis'); axs.setAttribute('width', AW); axs.setAttribute('height', HEAD + H + FOOT); axs.innerHTML = ax.join('');
  if (keep !== true) { const w = $('wrap'); const ys = cols.slice(0, 12).map(c => y(c.C)); w.scrollTop = Math.max(0, (Math.min(...ys) + Math.max(...ys)) / 2 - (w.clientHeight - HH) / 2); w.scrollLeft = 0; }
  { const g = document.getElementById('lvlab'); if (g) g.setAttribute('transform', `translate(${$('wrap').scrollLeft},0)`); }
  xhMountMain();
  if (typeof tick === 'function') tick();
  const tot = cols.reduce((a, c) => a + c.d, 0), vol = cols.reduce((a, c) => a + c.v, 0), last = cols[cols.length - 1];
  $('sum').innerHTML = (S.bin === 'auto' ? `<span>Krok auto: <b>${bin} pkt</b></span>` : '') + `<span>Ostatnia cena: <b>${PXF(LP)}</b> (${LT}${last.ap ? '*' : ''})</span><span>Świec: <b>${cols.length}</b></span><span>Zakres: <b>${PXF(Math.min(...cols.map(c => c.L)))}–${PXF(Math.max(...cols.map(c => c.H)))}</b></span>${M1 ? '<span>M1: świece i acc Δ z eksportu DA (bez bid × ask)</span>' : `<span>Wolumen: <b>${fmt(vol)}</b></span><span>Delta: <b style="color:${tot >= 0 ? C.buy : C.sell}">${fmt(tot, 1)}</b></span>`}` +
    (last.vah != null ? `<span>VA dzienna na końcu: <b>${last.val}–${last.vah}</b>, POC <b>${last.poc}</b></span>` : '') + `<span>Stref imbalansów: <b>${nz}</b>${S.cz ? ` + z poprzednich sesji: <b>${ncz}</b>${ncz_out ? ` (i ${ncz_out} poza zakresem cen wykresu)` : ''}` : ''}</span><span>Dywergencji: <b>${ndiv}</b></span>${S.ua && !M1 ? `<span>Niedokończonych aukcji: <b>${nua}</b> (otwartych: <b>${nuaOpen}</b>)</span>` : ''}` + (() => { const st = cols.map(vixState).filter(Boolean); return st.length ? `<span>VIX: <b>${st.filter(q => q.s > 0).length}</b> ✓ / <b>${st.filter(q => q.s < 0).length}</b> ✗ z ${st.length} świec</span>` : `<span>VIX: brak danych w tym zakresie</span>`; })() + `` + (cols.some(c => c.ap) ? `<span>* zamknięcie przybliżone (flex)</span>` : '') + (S.ea && !M1 ? `<span>Wyczerpanie: <b>${nW}</b> · absorpcja: <b>${nA}</b></span>` : '') + (S.ew !== false && !M1 ? `<span>DVMZ (duży wolumen, mały zakres): <b>${nE}</b></span>` : '') + vwTxt + gapTxt + atrTxt + planTxt + optTxt + (S.sel && S.sel.day === S.day ? `<span>Zaznaczenie: <b>${D.boxes[S.sel.a][0]}–${D.boxes[S.sel.b][0]}</b> <button id="selClr" style="font:inherit;font-size:12px;padding:1px 6px;border:1px solid var(--line);border-radius:4px;background:var(--panel);color:var(--ink);cursor:pointer">wyczyść (Esc)</button></span>` : '');
}
// link z Delta Navigatora: #inst=US500&day=2026-11-06&t=14:00 – instrument, dzień i odtwarzanie do tej godziny (PL)
try { const H = new URLSearchParams((location.hash || '').slice(1)); if (H.get('inst') && INSTS[H.get('inst')]) S.inst = H.get('inst'); if (/^\d{4}-\d\d-\d\d$/.test(H.get('day') || '')) S.day = H.get('day'); if (/^\d\d:\d\d$/.test(H.get('t') || '')) { S.rp = true; S.rpT = H.get('t'); } } catch (e) {}
// ===== Dziennik zdarzeń poza próbą (v1.2) =====
// Zdarzenia z zamrożonymi definicjami (jak w testach research/efektywnosc i research/wzorce_poziom_test.py), liczone na świecach 5 min każdej sesji z danych.
// Wynik: ruch od zamknięcia świecy zdarzenia po 6 i 12 świecach (30 / 60 min) w ATR M5 (średni zakres 20 poprzednich świec), w stronę oczekiwaną,
// minus średni ruch w tę stronę po wszystkich świecach tej sesji (dryf). „Poza próbą” = sesje po dacie zamrożenia definicji.
// ===== v1.9 Powrót VAH/VAL → POC i P1 (research/va_poc, reguły zamrożone 15.11.2026) =====
// Profil doby narastająco do świecy i−1 (surowe ceny flexu), VA 70%; sygnały od 25. świecy doby. W1: C[i−1] w VA, świeca i dotyka VAH (short) / VAL (long),
// wejście limit na krawędzi (otwarcie za krawędzią → po otwarciu). W2: C[i−1] poza VA, C[i] w VA → wejście na otwarciu i+1. Cel = POC z chwili sygnału,
// |POC − wejście| ≥ 0,05·A (A = mediana zakresu 5 poprzednich dób), przerwa 12 świec na typ i stronę, wyjście na POC albo koniec doby, bez stopu.
// KLATKA = w profilu ostatnich 12 świec (paczki 0,01·A, wygładzenie 3) LVN nad i pod POC (min. lokalne ≤ 35% POC, ≥ 0,05·A od POC).
// P1: zamknięcie świecy i przecina POC → wejście na otwarciu i+1 w stronę przecięcia, cel VAH / VAL z chwili sygnału; AGR = w świecy i za POC więcej
// nierównowag diagonalnych ≥ 3:1 (min. 2, natywny krok ceny) w stronę transakcji niż przeciw, lub ≥ 3 kolejne takie poziomy.
function hrCalc(D, cols) {   // v1.9 oczekiwany zakres godziny – wspólne dla podsumowania, rysunku i zakresu osi
  const hrR = (D_, upto) => { const m = {}; D_.boxes.forEach((b, i) => { if (!b || (upto != null && i > upto)) return; const h = b[0].slice(0, 2), z = m[h] || (m[h] = {H: -Infinity, L: Infinity, n: 0}); z.H = Math.max(z.H, b[2]); z.L = Math.min(z.L, b[3]); z.n++; }); return m; };
  const ds_h = Object.keys(DATA).sort(), jh = ds_h.indexOf(S.day), PR = ds_h.slice(Math.max(0, jh - 5), jh).map(k => hrR(DATA[k])), li = cols.length ? cols.at(-1).last : null;
  if (li == null || !D.boxes[li] || PR.length < 3) return null;
  const TD = hrR(D, li), h = D.boxes[li][0].slice(0, 2), hn = String((+h + 1) % 24).padStart(2, '0'), hp = String((+h + 23) % 24).padStart(2, '0');
  const f5 = hh => { const v = PR.map(m => m[hh] && m[hh].n >= 6 ? m[hh].H - m[hh].L : null).filter(x => x != null); return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const rg = hh => TD[hh] ? TD[hh].H - TD[hh].L : null, mix = (a, b) => a != null && b != null ? (a + b) / 2 : a ?? b;
  const done = !!(TD[h] && TD[h].n >= 12), eCur = mix(f5(h), rg(hp)), eNext = mix(f5(hn), done ? rg(h) : null), now = rg(h), cl = cols.at(-1).C;
  const r = {h, hn, done, eCur, eNext, now, TDh: TD[h], cl};
  if (!done && eCur && TD[h]) { r.pmx = TD[h].L + eCur; r.pmn = TD[h].H - eCur; }
  if (eNext && Number.isFinite(cl) && (done || !eCur)) { r.nx = cl + eNext / 2; r.nn = cl - eNext / 2; }
  return r; }
function vpA(DATA_, d) { const ds = Object.keys(DATA_).sort(), j = ds.indexOf(d), r = ds.slice(Math.max(0, j - 5), j).map(k => { const bx = DATA_[k].boxes.filter(Boolean); return bx.length ? Math.max(...bx.map(b => b[2])) - Math.min(...bx.map(b => b[3])) : null; }).filter(v => v).sort((a, b) => a - b); return r.length >= 3 ? r[Math.floor(r.length / 2)] : null; }
function vpDay(D_, A) {
  const B = D_.boxes, n = B.length, out = []; if (!A || n < 40 || String(D_.src || '').startsWith('M1 (footprint szacowany')) return out;
  const O = B.map(b => b ? b[1] : NaN), H = B.map(b => b ? b[2] : NaN), L = B.map(b => b ? b[3] : NaN), C = B.map(b => b ? b[4] : NaN), lv = B.map(() => new Map());
  for (const [i, p, bd, ak] of D_.cells) { const z = lv[i].get(p) || [0, 0]; z[0] += bd; z[1] += ak; lv[i].set(p, z); }
  const ps = [...new Set(D_.cells.map(c => c[1]))].sort((a, b) => a - b), df = []; for (let k = 1; k < ps.length; k++) df.push(+(ps[k] - ps[k - 1]).toFixed(8)); df.sort((a, b) => a - b); const stp = df.length ? df[Math.floor(df.length / 2)] : 1;
  const va = m => { const ks = [...m.keys()].sort((a, b) => a - b), vs = ks.map(k => m.get(k)), tot = vs.reduce((a, b) => a + b, 0); let pi = 0; for (let k = 1; k < vs.length; k++) if (vs[k] > vs[pi]) pi = k; let a0 = pi, a1 = pi, ac = vs[pi];
    while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; } return [ks[a1], ks[pi], ks[a0]]; };
  const cage = i => { const m = new Map(); for (let q = Math.max(0, i - 11); q <= i; q++) for (const [p, [b_, a_]] of lv[q]) m.set(p, (m.get(p) || 0) + b_ + a_); if (!m.size) return false;
    const bw = .01 * A, ks = [...m.keys()], lo = Math.floor(Math.min(...ks) / bw), V = []; for (const k of ks) { const ix = Math.floor(k / bw) - lo; V[ix] = (V[ix] || 0) + m.get(k); } for (let k = 0; k < V.length; k++) V[k] = V[k] || 0;
    const S_ = V.map((_, k) => ((V[k - 1] || 0) + V[k] + (V[k + 1] || 0)) / 3); let pi = 0; for (let k = 1; k < S_.length; k++) if (S_[k] > S_[pi]) pi = k; const f = [false, false];
    for (let k = pi + 1; k < S_.length - 1; k++) if (S_[k] <= .35 * S_[pi] && S_[k] <= S_[k - 1] && S_[k] <= S_[k + 1] && (k - pi) * bw >= .05 * A) { f[0] = true; break; }
    for (let k = pi - 1; k > 0; k--) if (S_[k] <= .35 * S_[pi] && S_[k] <= S_[k - 1] && S_[k] <= S_[k + 1] && (pi - k) * bw >= .05 * A) { f[1] = true; break; } return f[0] && f[1]; };
  const agr = (i, lvl, sd) => { const q = lv[i], ks = [...q.keys()].sort((a, b) => a - b), at = k => { for (const x of ks) if (Math.abs(x - k) < stp / 2) return q.get(x); return null; };
    const im = (k, dd) => { const z = q.get(k), nb = at(k - dd * stp); return !!nb && (dd > 0 ? z[1] >= 2 && z[1] >= 3 * nb[0] : z[0] >= 2 && z[0] >= 3 * nb[1]); };
    const bey = ks.filter(k => sd > 0 ? k > lvl : k < lvl); if (bey.filter(k => im(k, sd)).length > bey.filter(k => im(k, -sd)).length) return true;
    let run = 0; for (const k of ks) { run = im(k, sd) ? run + 1 : 0; if (run >= 3) return true; } return false; };
  const prof = new Map(), last = {}, fr = B.findIndex(b => b && b[9]);
  for (let i = 0; i < n - 1; i++) {
    if (i >= 24 && prof.size && B[i] && B[i - 1]) { const [vah, poc, val] = va(prof), cand = [];
      for (const [s, edge] of [[-1, vah], [1, val]]) {
        if ((s < 0 ? H[i] >= edge : L[i] <= edge) && val <= C[i - 1] && C[i - 1] <= vah) cand.push(['W1', s, edge, i, (s < 0 ? O[i] <= edge : O[i] >= edge) ? edge : O[i], poc]);
        if ((s < 0 ? C[i - 1] > vah : C[i - 1] < val) && val <= C[i] && C[i] <= vah) cand.push(['W2', s, edge, i + 1, O[i + 1], poc]); }
      for (const s of [1, -1]) if (s > 0 ? C[i - 1] < poc && poc < C[i] : C[i - 1] > poc && poc > C[i]) cand.push(['P1', s, poc, i + 1, O[i + 1], s > 0 ? vah : val]);
      for (const [typ, s, lvl, j0, e, tg] of cand) { const key = typ + s; if ((last[key] ?? -99) > i - 12 || (tg - e) * s < .05 * A || !Number.isFinite(e)) continue; last[key] = i;
        let mae = 0, jx = null; for (let j = j0; j < n; j++) { if (!B[j]) continue; mae = Math.max(mae, (s > 0 ? e - L[j] : H[j] - e) / A); if (s > 0 ? H[j] >= tg : L[j] <= tg) { jx = j; break; } }
        const lastC = C.filter(Number.isFinite).at(-1), res = jx != null ? Math.abs(tg - e) : (lastC - e) * s;
        out.push({typ, s, i, j0, e, tg, edge: lvl, jx, res, resA: res / A, mae, kl: typ !== 'P1' ? cage(i) : null, agr: typ === 'P1' ? agr(i, lvl, s) : null, t: B[Math.min(j0, n - 1)][0], rth: !!B[Math.min(j0, n - 1)][9], o90: fr >= 0 && j0 - fr >= 0 && j0 - fr < 18, A}); } }
    if (lv[i]) for (const [p, [b_, a_]] of lv[i]) prof.set(p, (prof.get(p) || 0) + b_ + a_); }
  return out; }
const VP_FREEZE = '2026-11-15';   // filtr „bez pierwszych 90 min sesji kasowej” (o90) dodany 15.11 21:10 – ta sama data zamrożenia
function vpSpread(inst, t, rth) { return inst === 'US500' ? (t.slice(0, 2) === '23' ? .6 : rth ? .4 : .5) : null; }
const DJ_EV = {
  'Nieefektywna agresja ★★': {freeze: '2026-11-11', test: 'test 11.11 (13 rynków bez VIX, 14 sesji): +0,57 ATR w 30 min, 67% trafnych, n = 84', noVIX: true},
  'Absorpcja ★★': {freeze: '2026-11-11', test: 'test 10.11 (14 rynków, 14 sesji): +0,40 ATR w 30 min, n = 113', noVIX: false}
};
const DJ_CACHE = {};
function djVA(P, TK_) { const S_ = new Set(P.boxes.map((b, i) => b && b[9] ? i : -1).filter(i => i >= 0)), m = new Map();
  for (const [i, p, bd, ak] of P.cells) if (S_.has(i)) { const k = Q(Math.floor(p / TK_ + 1e-9) * TK_); m.set(k, (m.get(k) || 0) + bd + ak); }
  if (!m.size) return null; const ks = [...m.keys()].sort((a, b) => a - b), vs = ks.map(k => m.get(k)), tot = vs.reduce((a, b) => a + b, 0); let pi = vs.indexOf(Math.max(...vs)), a0 = pi, a1 = pi, ac = vs[pi];
  while (ac < .7 * tot && (a0 > 0 || a1 < ks.length - 1)) { const up = a1 < ks.length - 1 ? vs[a1 + 1] : -1, dn = a0 > 0 ? vs[a0 - 1] : -1; if (up >= dn) ac += vs[++a1]; else ac += vs[--a0]; }
  return [ks[a1] + TK_, ks[pi] + TK_ / 2, ks[a0]]; }
function djCompute(inst, DATA_) {
  if (DJ_CACHE[inst]) return DJ_CACHE[inst];
  const TK_ = (INSTS[inst] || [1])[0], days = Object.keys(DATA_).sort(), out = [];
  days.forEach((d, di) => { const D_ = DATA_[d], B = D_.boxes, n = B.length; if (n < 40) return;
    const H = B.map(b => b[2]), L = B.map(b => b[3]), C = B.map(b => b[4]), rg = B.map(b => b[2] - b[3]);
    const atr = B.map((_, i) => { const s = rg.slice(Math.max(0, i - 20), i); return s.length >= 6 ? s.reduce((a, x) => a + x, 0) / s.length : NaN; });
    const dl = new Float64Array(n), vo = new Float64Array(n), pv = new Float64Array(n), lv = B.map(() => new Map());
    for (const [i, p, bid, ask] of D_.cells) { dl[i] += ask - bid; vo[i] += bid + ask; pv[i] += p * (bid + ask); const k = Q(Math.floor(p / TK_ + 1e-9) * TK_), z = lv[i].get(k) || [0, 0]; z[0] += bid; z[1] += ask; lv[i].set(k, z); }
    const rth = B.map((b, i) => b[9] ? i : -1).filter(i => i >= 0), fr = rth.length ? rth[0] : null, LV = [];
    if (di > 0) { const P = DATA_[days[di - 1]], pr = P.boxes.filter(b => b[9]);
      if (pr.length) LV.push(['D-1', Math.max(...pr.map(b => b[2])), 0], ['D-1', Math.min(...pr.map(b => b[3])), 0], ['D-1', pr[pr.length - 1][4], 0]);
      const v = djVA(P, TK_); if (v) v.forEach(x => LV.push(['D-1 VA', x, 0])); }
    if (fr) LV.push(['noc', Math.max(...H.slice(0, fr)), fr], ['noc', Math.min(...L.slice(0, fr)), fr]);
    { const ib = ibIdx(B, Infinity); if (ib) LV.push(['IB', Math.max(...ib.map(i => H[i])), ib[ib.length - 1] + 1], ['IB', Math.min(...ib.map(i => L[i])), ib[ib.length - 1] + 1]); }
    const vw = new Float64Array(n).fill(NaN); if (fr != null) { let a = 0, b = 0; for (let i = fr; i < n; i++) { a += pv[i]; b += vo[i]; vw[i] = b > 0 ? a / b : NaN; } }
    const ng = (i, lo, hi) => { const tol = .25 * atr[i], g = new Set(); for (const [nm, x, st] of LV) if (i >= st && lo - tol <= x && x <= hi + tol) g.add(nm);
      for (const x of [B[i][5], B[i][6], B[i][7]]) if (x != null && lo - tol <= x && x <= hi + tol) g.add('VA dzienna');
      if (Number.isFinite(vw[i]) && lo - tol <= vw[i] && vw[i] <= hi + tol) g.add('VWAP'); return g; };
    const base = h => { let s = 0, c = 0; for (let i = 0; i + h < n; i++) if (atr[i] > 0) { s += (C[i + h] - C[i]) / atr[i]; c++; } return c ? s / c : 0; }, b6 = base(6), b12 = base(12);
    const sess = i => B[i][9] ? 'kasowa' : (Number(B[i][0].slice(0, 2)) >= 8 && (fr == null || i < fr) ? 'przed otwarciem (od 8:00)' : 'noc');
    const add = (typ, i, dir, g, txt) => { const r6 = i + 6 < n ? dir * ((C[i + 6] - C[i]) / atr[i] - b6) : null, r12 = i + 12 < n ? dir * ((C[i + 12] - C[i]) / atr[i] - b12) : null;
      out.push({inst, d, t: B[i][0], typ, dir, g: [...g].join(', '), r6, r12, s: sess(i), txt}); };
    // nieefektywna agresja (okno 30 min, delta ≥ 10% wolumenu, cena w miejscu lub przeciwnie; ★★ przy cenie zamknięcia)
    if (inst !== 'VIX') { const nxt = {k: -1, s: -1};
      for (let i = 6; i < n; i++) { if (!(atr[i] > 0)) continue; let V = 0, Dl = 0; for (let q = i - 5; q <= i; q++) { V += vo[q]; Dl += dl[q]; } if (V <= 0) continue;
        const r = Dl / V, mv = (C[i] - C[i - 6]) / atr[i], key = r >= .10 && mv <= 0 ? 'k' : r <= -.10 && mv >= 0 ? 's' : null; if (!key || i < nxt[key]) continue; nxt[key] = i + 6;
        const g = ng(i, C[i], C[i]); if (g.size >= 2) add('Nieefektywna agresja ★★', i, key === 'k' ? -1 : 1, g, `${key === 'k' ? 'kupno' : 'sprzedaż'} bez ruchu ceny, Δ ${(r * 100).toFixed(0)}% wol.`); } }
    // absorpcja (pasmo 30% przy krańcu świecy z ≥ 30% wolumenu i deltą ≥ 15% w stronę krańca, zamknięcie w przeciwnej połowie; ★★ przy strefie)
    for (let i = 0; i < n; i++) { if (!(atr[i] > 0)) continue; const Lz = lv[i], ks = [...Lz.keys()].sort((a, b) => a - b); if (ks.length < 4) continue;
      let v = 0; for (const [b_, a_] of Lz.values()) v += a_ + b_; if (!v) continue; const rng = (H[i] - L[i]) || TK_, cpos = (C[i] - L[i]) / rng;
      const band = up => { let vv = 0, dd = 0; for (const [k, [b_, a_]] of Lz) if (up ? k + TK_ / 2 >= L[i] + .7 * rng : k + TK_ / 2 <= L[i] + .3 * rng) { vv += a_ + b_; dd += a_ - b_; } return [vv, dd]; };
      const [tv, td] = band(true), [bv, bd] = band(false);
      if (tv >= .3 * v && td >= .15 * tv && cpos < .5) { const g = ng(i, L[i] + .7 * rng, H[i]); if (g.size >= 2) add('Absorpcja ★★', i, -1, g, 'kupno wchłonięte przy szczycie świecy'); }
      if (bv >= .3 * v && bd <= -.15 * bv && cpos > .5) { const g = ng(i, L[i], L[i] + .3 * rng); if (g.size >= 2) add('Absorpcja ★★', i, 1, g, 'sprzedaż wchłonięta przy dołku świecy'); } } });
  return DJ_CACHE[inst] = out; }
let DJ_BUSY = false;
async function djRender() {
  const box = $('djWinB'); if (!box) return; const ALL = S.djAll === true;
  let rows = [];
  if (ALL) { if (DJ_BUSY) return; const need = Object.keys(INSTS).filter(k => !DJ_CACHE[k]);
    if (need.length) { DJ_BUSY = true; box.innerHTML = '<p class="note">Liczę zdarzenia na 14 rynkach…</p>';
      for (const k of need) { try { if (!CACHE[k]) { const r = await fetch(`data/${k}.json`); CACHE[k] = await r.json(); } djCompute(k, CACHE[k]); } catch (e) { DJ_CACHE[k] = []; } }
      DJ_BUSY = false; }
    rows = Object.keys(INSTS).flatMap(k => DJ_CACHE[k] || []); }
  else rows = djCompute(INST, DATA);
  const pct = a => a.length ? Math.round(a.filter(x => x > 0).length / a.length * 100) + '%' : '–', avg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length) : null;
  const f2 = v => v == null ? '–' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2).replace('.', ','), cls = v => v == null ? '' : v > 0 ? 'buy' : 'sell';
  const SES = ['noc', 'przed otwarciem (od 8:00)', 'kasowa'];
  let html = `<div class="dls"><span class="seg"><button data-dja="0" class="${ALL ? '' : 'on'}">bieżący rynek (${INST})</button><button data-dja="1" class="${ALL ? 'on' : ''}">wszystkie rynki</button></span></div>`;
  const lastDay = rows.reduce((m, r) => r.d > m ? r.d : m, '');
  for (const [typ, cfg] of Object.entries(DJ_EV)) {
    const R = rows.filter(r => r.typ === typ && r.r6 != null), ins = R.filter(r => r.d <= cfg.freeze), oos = R.filter(r => r.d > cfg.freeze);
    const line = (lab, a, extra) => { const x6 = a.map(r => r.r6), x12 = a.filter(r => r.r12 != null).map(r => r.r12), m6 = avg(x6), m12 = avg(x12);
      return `<tr${extra || ''}><td>${lab}</td><td class="n">${a.length}</td><td class="n ${cls(m6)}"><b>${f2(m6)}</b></td><td class="n">${pct(x6)}</td><td class="n ${cls(m12)}">${f2(m12)}</td>${SES.map(s => { const q = a.filter(r => r.s === s).map(r => r.r6); return `<td class="n">${q.length ? `${f2(avg(q))} <span class="mut">(${q.length})</span>` : '–'}</td>`; }).join('')}</tr>`; };
    html += `<h4 class="djh">${typ}${cfg.noVIX ? ' <span class="mut">(bez VIX)</span>' : ''}</h4><p class="note" style="margin:0 0 4px">Definicja zamrożona ${cfg.freeze.split('-').reverse().join('.')} · ${cfg.test}</p>
      <table class="djt"><thead><tr><th></th><th>n</th><th>30 min, ATR</th><th>trafne</th><th>60 min, ATR</th><th>noc</th><th>przed otwarciem</th><th>sesja kasowa</th></tr></thead><tbody>
      ${line(`w próbie (do ${cfg.freeze.slice(8)}.${cfg.freeze.slice(5, 7)})`, ins)}${line('<b>poza próbą</b> (od następnej sesji)', oos, ' class="djo"')}</tbody></table>`;
    const L_ = oos.slice().sort((a, b) => (b.d + b.t).localeCompare(a.d + a.t)).slice(0, 12);
    html += L_.length ? `<table class="djt djl"><tbody>${L_.map(r => `<tr><td>${r.d.slice(8)}.${r.d.slice(5, 7)} ${r.t}</td><td>${r.inst}</td><td class="${r.dir > 0 ? 'buy' : 'sell'}">${r.dir > 0 ? '▲ wzrost' : '▼ spadek'}</td><td>${r.txt} · ${r.g}</td><td class="n ${cls(r.r6)}"><b>${f2(r.r6)}</b></td><td class="n ${cls(r.r12)}">${f2(r.r12)}</td></tr>`).join('')}</tbody></table>`
      : `<p class="note djn">Poza próbą: jeszcze brak przypadków – dane kończą się ${lastDay ? lastDay.split('-').reverse().join('.') : '–'}, a definicja jest zamrożona od ${cfg.freeze.split('-').reverse().join('.')}. Każda nowa sesja z eksportu dopisze się tutaj automatycznie.</p>`; }
  { // v1.9 powrót VAH/VAL → POC i P1 – wynik w A (po koszcie 0,01·A) i dla US500 w pkt po spreadzie 0,4 / 0,5 / 0,6
    const insts = ALL ? Object.keys(INSTS).filter(k => k !== 'VIX' && CACHE[k]) : [INST], VR = [];
    for (const k of insts) { const DD = k === INST ? DATA : CACHE[k]; if (!DD) continue; DJ_CACHE['vp_' + k] = DJ_CACHE['vp_' + k] || Object.keys(DD).sort().flatMap(d => vpDay(DD[d], vpA(DD, d)).map(g => ({...g, inst: k, d})));
      VR.push(...DJ_CACHE['vp_' + k]); }
    const vLast = VR.reduce((m, g) => g.d > m ? g.d : m, ''), done = VR.slice() /* 18.11: sesje z eksportów są zamknięte – liczymy też nietrafione z ostatniej sesji (wcześniej pomijane → zawyżona trafność) */, grp = [['W1 z klatką LVN (obserwacja)', g => g.typ === 'W1' && g.kl], ['W1 z klatką, bez 90 min od otwarcia', g => g.typ === 'W1' && g.kl && !g.o90], ['W1 bez klatki (opis)', g => g.typ === 'W1' && !g.kl], ['W2 z klatką LVN', g => g.typ === 'W2' && g.kl], ['P1 z agresją (zbieranie danych)', g => g.typ === 'P1' && g.agr]];
    const pk = g => { const sp = vpSpread(g.inst, g.t, g.rth); return sp == null ? null : g.res - sp; };
    const row = (lab, a, extra) => { const w = a.filter(g => g.jx != null), nl = a.filter(g => g.jx == null), m = avg(a.map(g => g.resA - .01)), u = a.map(pk).filter(v => v != null);
      return `<tr${extra || ''}><td>${lab}</td><td class="n">${a.length}</td><td class="n">${a.length ? Math.round(w.length / a.length * 100) + '%' : '–'}</td><td class="n ${cls(m)}"><b>${f2(m)}</b></td><td class="n">${nl.length ? f2(avg(nl.map(g => g.resA))) : '–'}</td><td class="n">${a.length ? Math.round(a.filter(g => g.mae >= .5).length / a.length * 100) + '%' : '–'}</td><td class="n ${cls(avg(u))}">${u.length ? `${f2(avg(u))} <span class="mut">(${u.length})</span>` : '–'}</td><td class="n">${u.length ? (u.reduce((x, y) => x + y, 0) >= 0 ? '+' : '−') + Math.abs(u.reduce((x, y) => x + y, 0)).toFixed(0) : '–'}</td></tr>`; };
    html += `<h4 class="djh">Powrót VAH/VAL → POC i P1 od POC <span class="mut">(v1.9)</span></h4><p class="note" style="margin:0 0 4px">Definicje zamrożone 15.11.2026 (research/va_poc) · test 13 rynków, 18 dni: W1 z klatką LVN +0,052·A na transakcję, US500 +8,3 pkt (n 45), najgorsza strata −18,5 pkt; bez stopu, wyjście na celu albo koniec doby (nietrafiona = pozycja do hedgu).</p>
      <table class="djt"><thead><tr><th></th><th>n</th><th>trafne</th><th>wynik, A</th><th>śr. nietrafiona, A</th><th>MAE ≥ 0,5·A</th><th>US500 pkt / trans.</th><th>US500 suma pkt</th></tr></thead><tbody>
      ${grp.map(([lab, f]) => { const a = done.filter(f); return row(`${lab} – w próbie`, a.filter(g => g.d <= VP_FREEZE)) + row(`<b>${lab} – poza próbą</b>`, a.filter(g => g.d > VP_FREEZE), ' class="djo"'); }).join('')}</tbody></table>`;
    const L_ = done.filter(g => g.d > VP_FREEZE && (g.kl || g.agr)).sort((a, b) => (b.d + b.t).localeCompare(a.d + a.t)).slice(0, 12);
    html += L_.length ? `<table class="djt djl"><tbody>${L_.map(g => { const v = pk(g); return `<tr><td>${g.d.slice(8)}.${g.d.slice(5, 7)} ${g.t}</td><td>${g.inst}</td><td class="${g.s > 0 ? 'buy' : 'sell'}">${g.typ} ${g.s > 0 ? '▲' : '▼'}</td><td>${g.jx != null ? 'cel' : 'nietrafiony'} · MAE ${g.mae.toFixed(2).replace('.', ',')}·A</td><td class="n ${cls(g.resA)}"><b>${f2(g.resA - .01)}</b></td><td class="n ${cls(v)}">${v == null ? '' : f2(v) + ' pkt'}</td></tr>`; }).join('')}</tbody></table>`
      : `<p class="note djn">Poza próbą: jeszcze brak przypadków – definicje zamrożone 15.11.2026; każda nowa sesja z eksportu dopisze się tutaj automatycznie.</p>`; }
  html += `<p class="note">Wynik = ruch ceny od zamknięcia świecy zdarzenia po 6 (30 min) i 12 (60 min) świecach 5 min, w ATR M5 (średni zakres 20 poprzednich świec), w stronę oczekiwaną (przeciwnie do delty / od strefy absorpcji), minus średni ruch w tę stronę po wszystkich świecach tej sesji (zdejmuje dryf dnia). Bez kosztów i poślizgu, bez wyboru przypadków – liczone są wszystkie zdarzenia spełniające definicję. „W próbie” = sesje, na których definicję znaleziono i sprawdzono; tylko wiersz „poza próbą” jest uczciwą oceną. Pora: noc / przed otwarciem kasowym od 8:00 / sesja kasowa danego rynku. Opis zachowania rynku po zdarzeniach, nie rekomendacja.</p>`;
  box.innerHTML = html;
  box.querySelectorAll('[data-dja]').forEach(b => b.onclick = () => { S.djAll = b.dataset.dja === '1'; save(); djRender(); });
}
if (!S.inst || !INSTS[S.inst]) S.inst = 'US500';   // domyślny rynek – bez tego okna z warunkiem „tylko US500” traktowały świeżą stronę jak inny rynek
if (S.inst && S.inst !== 'US500' && INSTS[S.inst]) setInst(S.inst); else { binLabels(); render(); }
// US500: dociągnij nowsze sesje z data/US500.json i dzień w toku z live/US500_day.json
function mergeUS500Days(j) {
  if (!j || typeof j !== 'object') return;
  const B = CACHE.US500, wasLast = Object.keys(B).sort().pop();
  let changed = false;
  for (const k of Object.keys(j)) {
    const inc = j[k];
    if (!inc || !Array.isArray(inc.boxes) || !inc.boxes.length) continue;
    const cur = B[k], cN = cur && cur.boxes ? cur.boxes.length : 0, nN = inc.boxes.length;
    const cLast = cN ? String(cur.boxes[cN - 1][0]) : '', nLast = String(inc.boxes[nN - 1][0]);
    if (cur && !cur.niepelna && inc.niepelna) continue;   // sfinalizowany dzień z paczki nie jest nadpisywany sesją w toku
    const newer = !cur || nN > cN || (nN === cN && nLast !== cLast) || (!!cur.niepelna && !inc.niepelna);
    if (!newer) continue;
    B[k] = inc; changed = true;
  }
  if (!changed || INST !== 'US500') return;
  const ds = Object.keys(B).sort();
  if (!S.day || S.day === wasLast) S.day = ds[ds.length - 1];
  DATA = B; fillDays(); save(); render(true);
}
function loadUS500Updates() {
  const t = Date.now();
  const main = fetch('data/US500.json?t=' + t, {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null);
  const live = fetch('live/US500_day.json?t=' + t, {cache: 'no-store'}).then(r => { try { if (window.DAF_RISK) DAF_RISK.noteSkew(r.headers.get('date')); } catch (e) {} return r.ok ? r.json() : null; }).catch(() => null);
  Promise.all([main, live]).then(([j, d]) => {
    try { if (d && d.updated_at && window.DAF_RISK) { const bx = (d.boxes || []).filter(b => b); DAF_RISK.note('day', Date.parse(d.updated_at), {last: bx.length ? bx[bx.length - 1][0] : ''}); DAF_RISK.paint(); } } catch (e) {}   // v2.27 świeżość feedu
    if (j) mergeUS500Days(j);
    if (d && d.session && Array.isArray(d.boxes) && d.boxes.length) mergeUS500Days({[d.session]: d});
  });
}
loadUS500Updates();
// v2.25 (08.12.2026): startowe fetch data/US500.json i live/US500_day.json bywają anulowane przed zdarzeniem load (net::ERR_ABORTED),
// więc po odświeżeniu strona zostawała na ostatniej sesji osadzonej (04.12) aż do odpytania po 60 s. Ponawiamy krótko po load.
(function () { const retry = () => { [200, 1200, 3000].forEach(ms => setTimeout(() => { try { loadUS500Updates(); } catch (e) {} }, ms)); };
  if (document.readyState === 'complete') retry(); else addEventListener('load', retry, {once: true}); })();
let FLOW_SIG = '';   // v2.22 przepływ 0DTE na żywo: odświeżanie data/flow0dte.json co ~5 min bez przeładowania strony (render tylko przy zmianie danych)
function loadFlow() { return fetch('data/flow0dte.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.text() : null).then(t => { if (!t) return; const j = JSON.parse(t); if (!j || !j.meta) return; try { const lv = j.meta.live || {}, g = lv.gen || j.meta.gen; if (g && window.DAF_RISK) { const mm = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(g); if (mm) { DAF_RISK.note('flow', DAF_RISK.plEpoch(mm[1], mm[2]), {snap: lv.ostatni_zrzut_PL || ''}); DAF_RISK.paint(); } } } catch (e) {}; const sig = t.length + ':' + ((j.meta.live && j.meta.live.gen) || '') + ':' + ((j.meta.live && j.meta.live.ostatni_zrzut_PL) || '') + ':' + (j.meta.gen || ''); if (sig === FLOW_SIG) return; FLOW_SIG = sig; try { document.getElementById('flow0dte').textContent = t; } catch (e) {} DS._m = {oflow: j}; render(true); }).catch(() => {}); }   // dane opcji SPX z naszego archiwum (gen_opt_windows.py) + zrzuty na żywo (gen_intra_live.py)
loadFlow(); setInterval(() => { if (!document.hidden) loadFlow(); }, 300000);
if (!window._dafTodayPoll) window._dafTodayPoll = setInterval(loadUS500Updates, 60000);

// v2.26 (09.12.2026): okna odświeżają się same, bez przeładowania strony. Pliki okien (HVN/LVN, CTA, opcje) rutyna live przebudowuje co 15 min,
// więc strona sprawdza je co ~2–3 min (tylko widoczna karta i tylko otwarte okno), a pliki dzienne (makro, F&G, opcje 3D, paczka instrumentów) co 15 min.
// Odświeżenie następuje tylko przy zmianie treści pliku (sygnatura), więc bez zmiany nie ma ponownego rysowania.
var DAF_SIG = DAF_SIG || {}, DAF_T = DAF_T || {};   // sygnatury i czasy ostatniego pobrania
function dafHash(t) { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return t.length + ':' + h; }
function dafFetchJson(url) {   // pierwsze wczytanie: bez cache przeglądarki, z zapamiętaniem sygnatury
  return fetch(url + '?t=' + Date.now(), {cache: 'no-store'}).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(t => { DAF_SIG[url] = dafHash(t); DAF_T[url] = Date.now(); return JSON.parse(t); });
}
const DAF_POLLS = {
  hvn: {url: 'data/US500_hvn_lvn.json', every: 120000, open: () => HVN_ST && S.hvw, apply: j => { HVN = j; drawHvnWin(); }},
  cta: {url: 'data/US500_cta.json', every: 120000, open: () => CTA_ST && S.cta, apply: j => { CTA = j; drawCtaWin(); }},
  opt: {url: 'data/US500_opt.json', every: 180000, open: () => OPT_ST, apply: j => { OPT = j; applyOptOverlay(); render(true); }},
  oph: {url: 'data/opt_hist.json', every: 180000, open: () => OPH_ST && OPH && S.omw, apply: j => { OPH = j; render(true); }},
  mkw: {url: 'data/makro.json', every: 900000, open: () => MAKRO_ST && (S.mkw || S.evw), apply: j => { MAKRO = j; render(true); }},
  fg: {url: 'data/fg.json', every: 900000, open: () => window.FGD && S.fgw, apply: j => { window.FGD = (j && Array.isArray(j.rows)) ? j : {rows: []}; window.FGD_ERR = window.FGD.rows.length ? null : 'pusty plik'; render(true); }},
  o3d: {url: 'data/oi3d.json', every: 900000, open: () => window.O3D && S.o3w, apply: j => { window.O3D = j; render(true); }},
};
function dafPoll(key, force) {
  const p = DAF_POLLS[key]; if (!p || p.busy) return;
  const now = Date.now(), last = Math.max(p.last || 0, DAF_T[p.url] || 0); if (!force && last && now - last < p.every) return;
  let on = false; try { on = !!p.open(); } catch (e) {} if (!on) return;
  p.busy = 1; p.last = now;
  fetch(p.url + '?t=' + now, {cache: 'no-store'}).then(r => r.ok ? r.text() : null).then(t => {
    if (!t) return; const sig = dafHash(t), old = DAF_SIG[p.url]; DAF_SIG[p.url] = sig;
    if (old === undefined || old === sig) return;   // brak punktu odniesienia (pierwszy odczyt) lub bez zmian
    p.apply(JSON.parse(t));
  }).catch(() => {}).then(() => { p.busy = 0; });
}
// pliki z paczki dziennej (inne rynki, Ichimoku, kursy walut, CTA dzienne): lekkie HEAD co 15 min, pobranie dopiero przy zmianie
const DAF_HEAD = {};
function dafPackPoll() {
  const jobs = Object.keys(CACHE).filter(n => n !== 'US500' && CACHE[n] && !CACHE[n].err).map(n => ({url: `data/${n}.json`, apply: j => { CACHE[n] = j; delete DJ_CACHE[n]; }}));
  if (window.ICHD && !window.ICHD.err) jobs.push({url: 'data/ichi.json', apply: j => { window.ICHD = j; }});
  if (window.FX8 && !window.FX8.err) jobs.push({url: 'data/fx8.json', apply: j => { window.FX8 = j; }});
  if (window.CTD && !window.CTD.err) jobs.push({url: 'data/cta.json', apply: j => { window.CTD = j; }});
  jobs.forEach(jb => fetch(jb.url + '?t=' + Date.now(), {method: 'HEAD', cache: 'no-store'}).then(r => r.ok ? ['etag', 'last-modified', 'content-length'].map(h => r.headers.get(h) || '').join('|') : null).then(sig => {
    if (!sig) return; const old = DAF_HEAD[jb.url]; DAF_HEAD[jb.url] = sig; if (old === undefined || old === sig) return;
    return fetch(jb.url + '?t=' + Date.now(), {cache: 'no-store'}).then(r => r.json()).then(j => { jb.apply(j); render(true); });
  }).catch(() => {}));
}
function dafPollAll() { if (document.hidden) return; Object.keys(DAF_POLLS).forEach(k => dafPoll(k)); }
setInterval(dafPollAll, 30000);
setInterval(() => { if (!document.hidden) dafPackPoll(); }, 900000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) dafPollAll(); });
function tick() { const e = document.getElementById('clk'); if (e) { const n = new Date(), f = tz => n.toLocaleTimeString('pl-PL', {hour: '2-digit', minute: '2-digit', timeZone: tz}); e.textContent = `${f('Europe/Warsaw')} PL · ${f('UTC')} UTC`; } }
tick(); setInterval(tick, 15000); addEventListener('online', () => render(true)); addEventListener('offline', () => render(true));
$('wrap').addEventListener('scroll', () => { const g = document.getElementById('lvlab'); if (g) g.setAttribute('transform', `translate(${$('wrap').scrollLeft},0)`); }, {passive: true});
let _rt; addEventListener('resize', () => { if (S.bin !== 'auto') return; clearTimeout(_rt); _rt = setTimeout(() => render(), 200); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => render(true));
new MutationObserver(() => render(true)).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});

/* US500 HVN/LVN H1 – okno niezmitygowanego wolumenu (ostatnie 3 tygodnie) */
const HVN_CMAP = [[0,"#D6EDEF"],[0.04,"#A8D4D8"],[0.12,"#4AADB4"],[0.28,"#1A8A92"],[0.45,"#1B9A5C"],[0.62,"#C6C22A"],[0.78,"#F0A202"],[0.90,"#F2580A"],[1,"#C41A0A"]];
function hvnHex(h){ return [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]; }
function hvnLerpC(t){
  const s = HVN_CMAP; t = Math.max(0, Math.min(1, t));
  let i = 0; while (i < s.length - 2 && t > s[i+1][0]) i++;
  const a = s[i], b = s[i+1], u = (t - a[0]) / Math.max(1e-9, b[0] - a[0]);
  const A = hvnHex(a[1]), B = hvnHex(b[1]);
  return `rgb(${A[0]+(B[0]-A[0])*u|0},${A[1]+(B[1]-A[1])*u|0},${A[2]+(B[2]-A[2])*u|0})`;
}
function hvnLoad(){
  if (HVN_ST) return;
  HVN_ST = 1;
  dafFetchJson('data/US500_hvn_lvn.json')
    .then(j => { HVN = j; if (S.hvw) drawHvnWin(); })
    .catch(() => { HVN = {err: 1}; if (S.hvw) drawHvnWin(); });
}
function drawHvnWin(){
  const box = $('hvWin'); if (!box) return;
  box.hidden = !S.hvw;
  if (!S.hvw) return;
  if (!HVN) { hvnLoad(); $('hvWinPx').textContent = 'wczytywanie…'; $('hvWinB').innerHTML = '<p class="hvnote">Wczytywanie data/US500_hvn_lvn.json…</p>'; return; }
  dafPoll('hvn');   // v2.26: nowsza wersja pliku bez przeładowania strony (limit: co 2 min)
  if (HVN.err) { $('hvWinPx').textContent = 'brak danych'; $('hvWinB').innerHTML = '<p class="hvnote">Nie udało się wczytać data/US500_hvn_lvn.json.</p>'; return; }
  const D = HVN, C = D.counts || {}, open = D.open || [], last = D.last_price;
  const fd = (d) => d ? `${String(d).slice(8,10)}.${String(d).slice(5,7)}.${String(d).slice(0,4)}` : '';
  const asof = D.asof ? D.asof.slice(0,16).replace('T',' ') : '';
  const lastTs = D.last_ts ? D.last_ts.slice(8,16).replace('T',' ') : '';
  $('hvWinPx').innerHTML = `${fd(D.from)}–${fd(D.to)} · cena ${last != null ? last.toLocaleString('pl-PL', {minimumFractionDigits:1, maximumFractionDigits:1}) : '–'} · ${lastTs} PL · niezmitygowane ${C.niezmitygowane_hvn || 0} HVN / ${C.niezmitygowane_lvn || 0} LVN`;
  const rows = open.slice().sort((a,b) => a.cena - b.cena).reverse().map(lv => {
    const dist = lv.dist, sign = dist > 0 ? '+' : (dist < 0 ? '−' : '');
    const sta = lv.status === 'w_grze' ? 'w grze' : 'otwarte';
    const poc = lv.poc ? ' <span class="hvnote" style="padding:0">POC</span>' : '';
    return `<tr><td class="${lv.typ==='HVN'?'hv-hvn':'hv-lvn'}">${lv.typ}${poc}</td><td>${lv.cena}</td><td>${lv.form_pl || lv.sesja || ''}</td><td>${sign}${Math.abs(dist).toFixed(1)}</td><td class="${lv.status==='w_grze'?'hv-play':'hv-open'}">${sta}</td><td>${lv.vol != null ? lv.vol.toLocaleString('pl-PL', {maximumFractionDigits:1}) : ''}</td></tr>`;
  }).join('');
  $('hvWinB').innerHTML = `<div class="hvwrap">
    <div class="hvheat" id="hvHeat"><canvas id="hvHeatC"></canvas><div class="hvtip" id="hvTip"></div></div>
    <div class="hvprof" id="hvProf"><canvas id="hvProfC"></canvas></div>
    <div class="hvlist"><table><thead><tr><th>typ</th><th>cena</th><th>powstanie</th><th>od ceny</th><th>status</th><th>wolumen</th></tr></thead><tbody>${rows || '<tr><td colspan="6">Brak niezmitygowanych poziomów w oknie.</td></tr>'}</tbody></table></div>
  </div>
  <div class="hvleg">
    <span><i style="background:#FFC14A"></i>HVN niezmitygowany</span>
    <span><i style="background:#7EC8F8"></i>LVN niezmitygowany</span>
    <span><i style="background:#FF9F43;opacity:.7"></i>HVN zmitygowany</span>
    <span><i style="background:#5DA9E9;opacity:.7"></i>LVN zmitygowany</span>
    <span><i style="background:#1c2321;height:0;border-top:1.5px dotted #1c2321;width:14px"></i>cena bieżąca</span>
    <span><i style="background:#3DDC97"></i>H1 wzrost / <i style="background:#F07178"></i>spadek</span>
  </div>
  <div class="hvnote">Profil dzienny wygładzony Gaussem (σ=2 pkt). Mitygacja = pierwszy powrót po oddaleniu ≥15 pkt (±1,5 pkt). „W grze” = od powstania cena jeszcze nie odeszła o 15 pkt. Prawy profil: wolumen 3 tyg. na cenach jeszcze niezmitygowanych (jasne słupki; w tle cały profil). Czasy: Europe/Warsaw. Dane do sesji ${fd(D.to)} włącznie${asof ? ' (stan '+asof+' PL)' : ''}.</div>`;
  requestAnimationFrame(paintHvnWin);
}
function paintHvnWin(){
  const D = HVN; if (!D || D.err) return;
  const heatBox = $('hvHeat'), profBox = $('hvProf'), cH = $('hvHeatC'), cP = $('hvProfC');
  if (!heatBox || !cH || !cP) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const hours = D.hours || [], cols = D.cols || [], h1 = D.h1 || [], levels = D.levels || [];
  const n = hours.length; if (!n) return;
  const pmin = (D.pmin || 0) - 8, pmax = (D.pmax || 0) + 8, pr = Math.max(1, pmax - pmin);
  const last = D.last_price, vmax = Math.max(1e-6, D.vmax || 1);
  const layout = (canvas, box, minH) => {
    const w = Math.max(120, box.clientWidth || box.getBoundingClientRect().width || 200);
    const h = Math.max(minH, box.clientHeight || 420);
    box.style.height = h + 'px';
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return {ctx, w, h};
  };
  const heatH = Math.max(440, Math.min(620, Math.floor((window.innerHeight || 800) * 0.62)));
  const Hm = layout(cH, heatBox, heatH), Pm = layout(cP, profBox, heatH);
  const L = 44, R = 8, T = 10, B = 28;
  const x0 = L, x1 = Hm.w - R, y0 = T, y1 = Hm.h - B;
  const xOf = (j) => x0 + (j + 0.5) * (x1 - x0) / n;
  const xCol = (j) => x0 + j * (x1 - x0) / n;
  const yOf = (p) => y1 - (p - pmin) * (y1 - y0) / pr;
  const ctx = Hm.ctx;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, Hm.w, Hm.h);
  const cw = Math.max(1, (x1 - x0) / n), ch = Math.max(0.6, (y1 - y0) / pr);
  const gamma = 0.55;
  for (let j = 0; j < n; j++) {
    const pairs = cols[j] || [];
    const x = xCol(j);
    for (let k = 0; k < pairs.length; k++) {
      const p = pairs[k][0], v = pairs[k][1];
      const t = Math.pow(Math.min(1, v / vmax), gamma);
      ctx.fillStyle = hvnLerpC(t);
      const y = yOf(p + 0.5);
      ctx.fillRect(x, y, cw + 0.3, ch + 0.3);
    }
  }
  // separatory sesji + 15:00 PL
  ctx.lineWidth = 1;
  for (let j = 1; j < n; j++) {
    if (hours[j].s !== hours[j-1].s) {
      ctx.strokeStyle = 'rgba(90,100,115,0.4)';
      ctx.beginPath(); ctx.moveTo(xCol(j), y0); ctx.lineTo(xCol(j), y1); ctx.stroke();
    }
    if (hours[j].hh === 15) {
      ctx.strokeStyle = 'rgba(90,100,115,0.28)'; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(xOf(j), y0); ctx.lineTo(xOf(j), y1); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // świece H1
  for (let j = 0; j < n; j++) {
    const bar = h1[j]; if (!bar) continue;
    const [O,H,L,C] = bar, up = C >= O, col = up ? '#3DDC97' : '#F07178';
    const x = xOf(j);
    ctx.strokeStyle = col; ctx.lineWidth = 0.8; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.moveTo(x, yOf(H)); ctx.lineTo(x, yOf(L)); ctx.stroke();
    const yb = yOf(Math.max(O, C)), yt = yOf(Math.min(O, C));
    ctx.fillStyle = col; ctx.globalAlpha = 0.85;
    ctx.fillRect(x - Math.max(0.6, cw * 0.28), yt, Math.max(1.2, cw * 0.56), Math.max(1, yb - yt));
    ctx.globalAlpha = 1;
  }
  // poziomy HVN/LVN
  const formIdx = (iso) => {
    if (!iso) return 0;
    let best = 0;
    for (let j = 0; j < n; j++) { if (hours[j].t && hours[j].t >= iso) return j; best = j; }
    return best;
  };
  const mitIdx = (iso) => {
    if (!iso) return n - 1;
    for (let j = 0; j < n; j++) if (hours[j].t && hours[j].t >= iso) return j;
    return n - 1;
  };
  for (const lv of levels) {
    const open = lv.status === 'otwarte' || lv.status === 'w_grze';
    const col = lv.typ === 'HVN' ? (open ? '#FFC14A' : '#FF9F43') : (open ? '#7EC8F8' : '#5DA9E9');
    const j0 = formIdx(lv.form_ts), j1 = open ? n - 1 : mitIdx(lv.mit_ts);
    const y = yOf(lv.cena);
    ctx.strokeStyle = col; ctx.lineWidth = open ? 1.4 : 1.1; ctx.globalAlpha = open ? 0.95 : 0.55;
    if (open) ctx.setLineDash([5, 3]); else ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(xOf(j0), y); ctx.lineTo(xOf(j1), y); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (!open) {
      ctx.strokeStyle = '#1c2321'; ctx.lineWidth = 1.2;
      const xm = xOf(j1), ym = y;
      if (lv.reakcja === 'odbicie') {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(xm, ym - 3.5); ctx.lineTo(xm + 3.5, ym); ctx.lineTo(xm, ym + 3.5); ctx.lineTo(xm - 3.5, ym);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath(); ctx.moveTo(xm - 3, ym - 3); ctx.lineTo(xm + 3, ym + 3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(xm + 3, ym - 3); ctx.lineTo(xm - 3, ym + 3); ctx.stroke();
      }
    }
  }
  if (last != null) {
    ctx.strokeStyle = '#1c2321'; ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.moveTo(x0, yOf(last)); ctx.lineTo(x1, yOf(last)); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.fillStyle = '#1c2321'; ctx.font = '10px ui-monospace,monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText(String(last), x0 + 2, yOf(last) - 2);
  }
  // osie
  ctx.fillStyle = '#5c6570'; ctx.font = '10px ui-monospace,monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  const step = pr > 400 ? 100 : (pr > 200 ? 50 : 25);
  const p0 = Math.ceil(pmin / step) * step;
  for (let p = p0; p <= pmax; p += step) {
    const y = yOf(p);
    ctx.fillText(String(p), L - 4, y);
    ctx.strokeStyle = 'rgba(28,35,33,0.12)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  let lastLabX = -999;
  for (let j = 0; j < n; j++) {
    const sessStart = j === 0 || hours[j].s !== hours[j-1].s;
    if (!sessStart) continue;
    const x = xCol(j) + 2;
    if (x - lastLabX < 42) continue;
    lastLabX = x;
    const s = hours[j].s || '';
    const lab = s.length >= 10 ? s.slice(8, 10) + '.' + s.slice(5, 7) : (hours[j].lab || '').slice(0, 5);
    ctx.fillStyle = '#5c6570';
    ctx.fillText(lab, Math.min(x + 16, x1 - 10), y1 + 4);
  }
  ctx.textAlign = 'left'; ctx.fillText('H1', x0, y1 + 4);

  // prawy profil: cały 3 tyg. w tle + niezmitygowane wyróżnione
  const pctx = Pm.ctx, pw = Pm.w, ph = Pm.h;
  pctx.fillStyle = '#ffffff'; pctx.fillRect(0, 0, pw, ph);
  const pL = 4, pR = 8, pT = T, pB = B;
  const px0 = pL, px1 = pw - pR, py0 = pT, py1 = ph - pB;
  const pyOf = (p) => py1 - (p - pmin) * (py1 - py0) / pr;
  const prof = D.profile || [], popen = D.profile_open || [];
  let pmaxV = 1;
  for (const q of prof) if (q[1] > pmaxV) pmaxV = q[1];
  const barMax = (px1 - px0) * 0.92;
  pctx.fillStyle = '#c5cdd6';
  for (const q of prof) {
    const w = (q[1] / pmaxV) * barMax;
    pctx.fillRect(px0, pyOf(q[0] + 0.5), w, Math.max(0.7, (py1 - py0) / pr));
  }
  pctx.fillStyle = '#FFC14A';
  const openSet = new Set((D.open || []).filter(x => x.typ === 'HVN').map(x => x.cena));
  const lvnSet = new Set((D.open || []).filter(x => x.typ === 'LVN').map(x => x.cena));
  for (const q of popen) {
    pctx.fillStyle = lvnSet.has(q[0]) && !openSet.has(q[0]) ? '#7EC8F8' : '#FFC14A';
    const w = (q[1] / pmaxV) * barMax;
    pctx.fillRect(px0, pyOf(q[0] + 0.5), w, Math.max(1.1, (py1 - py0) / pr));
  }
  for (const lv of (D.open || [])) {
    pctx.strokeStyle = lv.typ === 'HVN' ? '#FFC14A' : '#7EC8F8';
    pctx.lineWidth = 1; pctx.globalAlpha = 0.7;
    pctx.beginPath(); pctx.moveTo(px0, pyOf(lv.cena)); pctx.lineTo(px1, pyOf(lv.cena)); pctx.stroke();
    pctx.globalAlpha = 1;
  }
  if (last != null) {
    pctx.strokeStyle = '#1c2321'; pctx.lineWidth = 1; pctx.setLineDash([2, 3]);
    pctx.beginPath(); pctx.moveTo(px0, pyOf(last)); pctx.lineTo(px1, pyOf(last)); pctx.stroke();
    pctx.setLineDash([]);
  }
  pctx.fillStyle = '#5c6570'; pctx.font = '9px "IBM Plex Sans Condensed",sans-serif';
  pctx.textAlign = 'center'; pctx.textBaseline = 'top';
  pctx.fillText('niezmitygowane', pw / 2, py1 + 4);

  // tooltip + celownik (osobna warstwa canvas, bez przemalowywania heatmapy)
  const tip = $('hvTip');
  const colX = '#9775fa';
  const pLab = p => Number(p).toLocaleString('pl-PL', {minimumFractionDigits: 1, maximumFractionDigits: 1});
  const vLab = v => Number(v).toLocaleString('pl-PL', {maximumFractionDigits: 1});
  const profAt = price => { let vol = 0; for (const q of (D.profile || [])) if (q[0] === price) vol = q[1]; return vol; };
  const paintHvnXh = (src, x, y) => {
    const Ho = xhOvEnsure(heatBox, 'hvHeatX', Hm.w, Hm.h, dpr);
    const Po = xhOvEnsure(profBox, 'hvProfX', Pm.w, Pm.h, dpr);
    if (!Ho || !Po) return;
    const inH = src === 'h' && x >= x0 && x <= x1 && y >= y0 && y <= y1;
    const inP = src === 'p' && x >= px0 && x <= px1 && y >= py0 && y <= py1;
    if (!inH && !inP) { tip.style.display = 'none'; return; }
    const yy = inH ? y : y; // same pixel space (same T/B)
    const price = Math.round(pmin + (y1 - yy) / (y1 - y0) * pr);
    const yP = yOf(price);
    const yPr = pyOf(price);
    xhOvDash(Ho.ctx, x0, yP, x1, yP, colX);
    xhOvDash(Po.ctx, px0, yPr, px1, yPr, colX);
    xhOvTag(Ho.ctx, x0 - 2, yP, pLab(price), 'r', colX);
    const pvol = profAt(price);
    xhOvTag(Po.ctx, px0 + 2, yPr, pLab(price) + (pvol ? ' · wol ' + vLab(pvol) : ''), 'l', colX);
    if (inH) {
      const j = Math.max(0, Math.min(n - 1, Math.floor((x - x0) / (x1 - x0) * n)));
      const xv = xOf(j);
      xhOvDash(Ho.ctx, xv, y0, xv, y1, colX);
      const lab = hours[j].lab || '';
      xhOvTag(Ho.ctx, Math.max(x0, Math.min(x1, xv)), y1 + 10, lab, 'c', colX);
      const pairs = cols[j] || [];
      let vol = 0; for (const q of pairs) if (q[0] === price) vol = q[1];
      const near = (D.open || []).filter(lv => Math.abs(lv.cena - price) <= 1).map(lv => `${lv.typ} ${lv.cena}`).join(', ');
      tip.style.display = 'block';
      tip.style.left = Math.min(x + 12, Hm.w - 160) + 'px';
      tip.style.top = Math.max(0, y - 28) + 'px';
      tip.textContent = `${lab}  ·  ${pLab(price)}  ·  wol ${vLab(vol)}${near ? '  ·  ' + near : ''}`;
    } else tip.style.display = 'none';
  };
  const leaveHvnXh = () => {
    tip.style.display = 'none';
    xhOvEnsure(heatBox, 'hvHeatX', Hm.w, Hm.h, dpr);
    xhOvEnsure(profBox, 'hvProfX', Pm.w, Pm.h, dpr);
  };
  const onH = ev => { const r = cH.getBoundingClientRect(); paintHvnXh('h', ev.clientX - r.left, ev.clientY - r.top); };
  const onP = ev => { const r = cP.getBoundingClientRect(); paintHvnXh('p', ev.clientX - r.left, ev.clientY - r.top); };
  cH.onmousemove = onH; cH.onpointermove = onH; cH.onmouseleave = leaveHvnXh; cH.onpointerleave = leaveHvnXh;
  cP.onmousemove = onP; cP.onpointermove = onP; cP.onmouseleave = leaveHvnXh; cP.onpointerleave = leaveHvnXh;
}
addEventListener('resize', () => { if (S.hvw && HVN && !HVN.err) paintHvnWin(); if (S.cta && CTA && !CTA.err) paintCtaWin(); });

function ctaLoad(){
  if (CTA_ST) return;
  CTA_ST = 1;
  const apply = j => { CTA = j; if (S.cta) drawCtaWin(); };
  const fromEmbed = () => {
    try {
      const el = document.getElementById('cta');
      if (el && el.textContent && el.textContent.trim() && el.textContent.trim() !== '{}') return JSON.parse(el.textContent);
    } catch (e) {}
    return null;
  };
  dafFetchJson('data/US500_cta.json')
    .then(apply)
    .catch(() => {
      const j = fromEmbed();
      if (j) apply(j);
      else { CTA = {err: 1}; if (S.cta) drawCtaWin(); }
    });
}
function ctaNum(v, d){
  if (v == null || !isFinite(v)) return '–';
  return Number(v).toLocaleString('pl-PL', {minimumFractionDigits: d, maximumFractionDigits: d});
}
function ctaSigned(v, d){
  if (v == null || !isFinite(v)) return '–';
  const s = v > 0 ? '+' : (v < 0 ? '−' : '');
  return s + Math.abs(v).toLocaleString('pl-PL', {minimumFractionDigits: d, maximumFractionDigits: d});
}
function ctaCls(v){ return v > 0 ? 'ctpos' : (v < 0 ? 'ctneg' : ''); }

function ctaHistFromSeries(D){
  const series = (D && D.series) || [];
  const hist = series.map((r, i) => {
    const signs = [];
    const c = r.c;
    [20,50,100,200].forEach(n => {
      const v = r['sma' + n];
      if (c == null || v == null || !isFinite(c) || !isFinite(v)) return;
      signs.push(c > v ? 1 : (c < v ? -1 : 0));
    });
    const T = signs.length ? signs.reduce((a,b)=>a+b,0) / signs.length : null;
    const expo = r.exposure, expo5 = i >= 5 ? series[i-5].exposure : null;
    const chg5 = (expo == null || expo5 == null || !isFinite(expo) || !isFinite(expo5)) ? null : expo - expo5;
    const vol = chg5 == null ? null : Math.max(-1, Math.min(1, chg5 / 0.10));
    const parts = [T, vol].filter(x => x != null && isFinite(x));
    const combined = parts.length ? parts.reduce((a,b)=>a+b,0) / parts.length : null;
    let label = 'Brak wystarczających danych';
    if (combined != null) {
      if (combined >= 0.15) label = 'Bliżej kupowania';
      else if (combined <= -0.15) label = 'Bliżej sprzedawania';
      else label = 'Bez wyraźnej przewagi (blisko neutralnego)';
    }
    return {d: r.d, combined, from_trend: T, from_vol: vol, label};
  });
  const today = hist.length ? hist[hist.length-1] : null;
  const d1 = hist.length >= 2 ? hist[hist.length-2] : null;
  const prev5 = hist.slice(0, -1).filter(h => h.combined != null).slice(-5);
  const avg5 = prev5.length ? prev5.reduce((a,h)=>a+h.combined,0) / prev5.length : null;
  const todayC = today && today.combined;
  const delta = ref => (todayC == null || ref == null || !isFinite(todayC) || !isFinite(ref)) ? null : todayC - ref;
  const fd = d => d ? `${String(d).slice(8,10)}.${String(d).slice(5,7)}.${String(d).slice(0,4)}` : '';
  const vs = {
    today_incomplete: !!D.sesja_niepelna,
    d1: (d1 && d1.combined != null) ? {d: d1.d, d_pl: fd(d1.d), combined: d1.combined, delta: delta(d1.combined)} : null,
    avg5: avg5 == null ? null : {n: prev5.length, from: prev5[0].d, to: prev5[prev5.length-1].d, from_pl: fd(prev5[0].d), to_pl: fd(prev5[prev5.length-1].d), avg: avg5, delta: delta(avg5)},
    sessions: hist.slice(-10)
  };
  if (vs.sessions.length && D.sesja_niepelna) vs.sessions[vs.sessions.length-1].niepelna = true;
  return vs;
}
function ctaVsTone(delta){
  if (delta == null || !isFinite(delta)) return 'flat';
  if (Math.abs(delta) < 0.02) return 'flat';
  return delta > 0 ? 'up' : 'down';
}
function ctaVsWord(delta){
  if (delta == null || !isFinite(delta)) return 'brak porównania';
  if (Math.abs(delta) < 0.02) return 'bez istotnej zmiany';
  if (delta > 0) return 'bliżej kupowania niż odniesienie';
  return 'bliżej sprzedawania niż odniesienie';
}
function ctaVsHtml(D){
  const sm = (D && D.summary) || {};
  let vs = sm.vs;
  if (!vs || (!vs.d1 && !vs.avg5 && !(vs.sessions && vs.sessions.length))) vs = ctaHistFromSeries(D);
  if (!vs) return '';
  const chip = (key, val, sub, delta) => {
    const tone = ctaVsTone(delta);
    const arrow = tone === 'up' ? '▲' : (tone === 'down' ? '▼' : '●');
    return `<div class="ctvchip ${tone}"><span class="k">${key}</span><span class="v">${arrow} ${ctaSigned(delta, 2)}</span><span class="s">${sub}</span></div>`;
  };
  let chips = '';
  if (vs.d1) {
    const d1 = vs.d1;
    chips += chip('vs D−1 (' + (d1.d_pl || '') + ')', d1.delta,
      `wczoraj ${ctaSigned(d1.combined, 2)} → dziś ${ctaSigned(sm.combined, 2)} · ${ctaVsWord(d1.delta)}`, d1.delta);
  }
  if (vs.avg5) {
    const a = vs.avg5;
    chips += chip('vs śr. ' + (a.n || 5) + ' sesji', a.delta,
      `śr. ${ctaSigned(a.avg, 2)} z ${a.from_pl || ''}–${a.to_pl || ''} (bez dziś) · ${ctaVsWord(a.delta)}`, a.delta);
  }
  const sess = vs.sessions || [];
  const bars = sess.map((h, i) => {
    const v = h.combined;
    const last = i === sess.length - 1;
    if (v == null || !isFinite(v)) return `<div class="ctbar"><div class="tr"></div><span>—</span></div>`;
    const cls = (v > 0 ? 'pos' : (v < 0 ? 'neg' : '')) + (last ? ' today' : '');
    const pct = Math.max(4, Math.min(50, Math.abs(v) * 50));
    const day = (h.d_pl || h.d || '').slice(0, 5);
    const tag = last && (h.niepelna || vs.today_incomplete) ? '·dziś*' : (last ? '·dziś' : '');
    const style = v >= 0 ? `height:${pct}%` : `height:${pct}%`;
    return `<div class="ctbar ${cls}" title="${h.d_pl || h.d || ''}: ${ctaSigned(v, 2)} ${h.label || ''}"><div class="tr"><i style="${style}"></i></div><span>${day}${tag}</span></div>`;
  }).join('');
  const note = vs.today_incomplete
    ? 'Dziś sesja niepełna — porównanie z zamknięciami poprzednich dni. Słupki: presja combined z 10 ostatnich sesji (skala −1…+1, linia = 0). Dodatnia Δ = presja bliżej kupowania niż odniesienie.'
    : 'Słupki: presja combined z 10 ostatnich sesji (skala −1…+1, linia = 0). Średnia 5 sesji liczy tylko dni przed dniem bieżącym. Dodatnia Δ = presja bliżej kupowania niż odniesienie.';
  if (!chips && !bars) return '';
  return `<div class="ctvs"><h4>Zmiana presji względem poprzednich sesji</h4><div class="ctvrow">${chips}</div><div class="ctbars" aria-label="Presja z 10 ostatnich sesji">${bars}</div><p class="ctnote">${note}</p></div>`;
}
function drawCtaWin(){

  const box = $('ctaWin'); if (!box) return;
  box.hidden = !S.cta;
  if (!S.cta) return;
  if (!CTA) { ctaLoad(); $('ctaWinPx').textContent = 'wczytywanie…'; $('ctaWinB').innerHTML = '<p class="ctnote">Wczytywanie data/US500_cta.json…</p>'; return; }
  dafPoll('cta');   // v2.26: nowsza wersja pliku bez przeładowania strony (limit: co 2 min)
  if (CTA.err) { $('ctaWinPx').textContent = 'brak danych'; $('ctaWinB').innerHTML = '<p class="ctnote">Nie udało się wczytać data/US500_cta.json.</p>'; return; }
  const D = CTA, tr = D.trend || {}, vo = D.vol || {}, fl = D.flow || {}, sm = D.summary || {}, src = D.sources || {};
  const fd = d => d ? `${String(d).slice(8,10)}.${String(d).slice(5,7)}.${String(d).slice(0,4)}` : '';
  const badge = D.sesja_niepelna ? '<span class="ctbadge">sesja niepełna</span>' : '';
  $('ctaWinPx').innerHTML = `${fd(src.us500_local && src.us500_local.from)}–${fd(D.session)} · cena ${ctaNum(D.price, 2)} · ${D.price_ts_pl || D.asof_pl || ''} PL${badge}`;
  const lab = sm.label || '—';
  const kind = /kupowania/.test(lab) ? 'ctbuy' : (/sprzedawania/.test(lab) ? 'ctsell' : 'ctneu');
  const smaRows = [20, 50, 100, 200].map(n => {
    const r = (tr.sma || {})[n] || (tr.sma || {})[String(n)] || {};
    if (!r.ok) return `<tr><td>SMA ${n}</td><td colspan="4" class="ctmut">za mało sesji</td></tr>`;
    return `<tr><td>SMA ${n}</td><td>${ctaNum(r.value, 2)}</td><td class="${ctaCls(r.dist_pts)}">${ctaSigned(r.dist_pts, 1)}</td><td class="${ctaCls(r.dist_pct)}">${ctaSigned(r.dist_pct, 2)}%</td><td class="${ctaCls(r.sign)}">${r.sign > 0 ? '+' : (r.sign < 0 ? '−' : '0')}</td></tr>`;
  }).join('');
  const flips = (tr.flips || []).map(f => {
    return `<tr><td>SMA ${f.n}</td><td>${ctaNum(f.price, 2)}</td><td>${f.side}</td><td class="${ctaCls(f.dist_pts)}">${ctaSigned(f.dist_pts, 1)}</td><td>${ctaSigned(f.d_signal, 2)} → ${ctaSigned(f.signal_after, 2)}</td></tr>`;
  }).join('');
  const nf = tr.nearest_flip;
  const loc = src.us500_local || {}, gspc = src.gspc_public || {}, vx = src.vix || {}, del = src.delta || {};
  const chg5 = vo.exposure_chg_5d, chgLab = chg5 == null ? '–' : `${ctaSigned(chg5, 3)} (${chg5 < 0 ? 'spada — presja na redukcję ekspozycji' : (chg5 > 0 ? 'rośnie — presja na zwiększenie ekspozycji' : 'bez zmiany')})`;
  $('ctaWinB').innerHTML = `
    <div class="ctsum ${kind}"><b>${lab}</b><span>trend ${ctaSigned(sm.from_trend, 2)} · noga vol-control ${ctaSigned(sm.from_vol, 2)} · łącznie ${ctaSigned(sm.combined, 2)} (skala −1…+1)</span></div>
    ${ctaVsHtml(D)}
    <p class="ctdisc">${sm.disclaimer || ''}</p>
    <div class="ctsec"><h3>1. Trend CTA — proxy SMA</h3>
      <div class="ctgrid">
        <div class="ctchart tall"><canvas id="ctTrendC"></canvas></div>
        <div class="ctmeta">
          <p>Sygnał trendu: <b>${ctaSigned(tr.signal, 2)}</b> — równa średnia znaków ceny względem ${tr.signal_n || 0} SMA. Cena ${ctaNum(D.price, 2)} jest ${[20,50,100,200].every(n => ((tr.sma||{})[n]||(tr.sma||{})[String(n)]||{}).sign < 0) ? 'poniżej wszystkich czterech średnich' : 'w mieszanym układzie względem średnich'}.</p>
          <table><thead><tr><th>średnia</th><th>poziom</th><th>odległość</th><th>%</th><th>znak</th></tr></thead><tbody>${smaRows}</tbody></table>
          <p style="margin-top:8px">Progi flip (przecięcie SMA zmienia składową sygnału). Najbliższy: ${nf ? `SMA ${nf.n} przy ${ctaNum(nf.price, 2)} (${ctaSigned(nf.dist_pts, 1)} pkt)` : '–'}.</p>
          <table><thead><tr><th>próg</th><th>cena flip</th><th>teraz</th><th>odległość</th><th>Δ sygnału</th></tr></thead><tbody>${flips}</tbody></table>
        </div>
      </div>
      <div class="ctleg"><span><i style="background:var(--ink)"></i>zamknięcie US500</span><span><i style="background:var(--pxl)"></i>SMA 20</span><span><i style="background:var(--hot)"></i>SMA 50</span><span><i style="background:var(--hvn)"></i>SMA 100</span><span><i style="background:var(--va)"></i>SMA 200</span></div>
    </div>
    <div class="ctsec"><h3>2. Vol-control — proxy RV / VIX</h3>
      <div class="ctgrid">
        <div class="ctchart tall"><canvas id="ctVolC"></canvas></div>
        <div class="ctmeta">
          <p>Zrealizowana zmienność: <b>RV20 ${ctaNum(vo.rv20_pct, 2)}%</b>, <b>RV60 ${ctaNum(vo.rv60_pct, 2)}%</b> (annualizowana, √252). VIX (nasze dane): <b>${ctaNum(vo.vix, 2)}</b>${vo.vix_asof ? ` · stan ${vo.vix_asof}` : ''}${vo.vix_session ? ` (${fd(vo.vix_session)})` : ''}.</p>
          <p>Ekspozycja docelowa ≈ 10% / RV20, ograniczona do 0…1,5: <b>${ctaNum(vo.exposure, 3)}</b>. 5 sesji wcześniej: ${ctaNum(vo.exposure_5d, 3)}. Zmiana 5D: <b class="${ctaCls(chg5)}">${chgLab}</b>.</p>
          <p class="ctmut">Spadająca zrealizowana zmienność zwiększa ekspozycję docelową (skalowanie w górę). Rosnąca RV ją obniża. To wzór proxy, nie alokacja konkretnego funduszu.</p>
        </div>
      </div>
      <div class="ctleg"><span><i style="background:var(--pxl)"></i>RV 20D %</span><span><i style="background:var(--hot)"></i>RV 60D %</span><span><i style="background:var(--vix)"></i>VIX (nasze dane)</span></div>
    </div>
    <div class="ctsec"><h3>3. Potwierdzenie przepływu — delta z footprintu</h3>
      <div class="ctgrid">
        <div class="ctchart tall"><canvas id="ctFlowC"></canvas></div>
        <div class="ctmeta">
          <p>Ostatnie ${fl.n || 0} sesji z delty (ask − bid). Skumulowana delta: <b class="${ctaCls(fl.cum_delta)}">${ctaSigned(fl.cum_delta, 0)}</b>.</p>
          <p>Sesje wzrostowe: ${fl.n_up || 0}, suma delty <b class="${ctaCls(fl.delta_up)}">${ctaSigned(fl.delta_up, 0)}</b>. Sesje spadkowe: ${fl.n_down || 0}, suma delty <b class="${ctaCls(fl.delta_down)}">${ctaSigned(fl.delta_down, 0)}</b>.</p>
          <p>Stosunek delty na spadkach do delty na wzrostach: <b>${fl.ratio_down_vs_up == null ? '–' : ctaNum(fl.ratio_down_vs_up, 2)}</b>. ${fl.ratio_note || ''}. To potwierdzenie przepływu w footprintcie, nie wchodzi do linii podsumowania (ta liczy tylko 1 i 2).</p>
        </div>
      </div>
      <div class="ctleg"><span><i style="background:var(--buy);height:8px"></i>delta dnia &gt; 0</span><span><i style="background:var(--sell);height:8px"></i>delta dnia &lt; 0</span><span><i style="background:var(--va)"></i>delta skumulowana</span></div>
    </div>
    <p class="ctnote">Zamknięcia US500: lokalnie ${loc.n || '–'} sesji ${fd(loc.from)}–${fd(loc.to)} (M1 / DA Flow / flex). Publiczne ^GSPC: ${gspc.n || '–'} sesji ${fd(gspc.from)}–${fd(gspc.to)} (${(gspc.stooq || gspc.opis || '')}). Historia przed ${fd(gspc.splice_day)} i ${((src.gaps_filled_from_gspc)||[]).length} luk uzupełnione splice’em stóp zwrotu ^GSPC do skali US500. VIX: tylko nasze dane, ${vx.n || 0} sesji ${fd(vx.from)}–${fd(vx.to)}. Delta: ${del.n || 0} sesji ${fd(del.from)}–${fd(del.to)}. Czasy: Europe/Warsaw. Stan ${D.asof_pl || ''} PL. Opis, nie sygnał transakcyjny.</p>`;
  requestAnimationFrame(paintCtaWin);
}
function ctaFit(c, h){
  if (!c) return null;
  const box = c.parentElement;
  const W = Math.max(220, box.getBoundingClientRect().width || 220);
  const H = h || 200;
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  c.width = Math.round(W * dpr);
  c.height = Math.round(H * dpr);
  c.style.width = W + 'px';
  c.style.height = H + 'px';
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return {ctx, W, H};
}
function ctaCss(name, fallback){
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}
function paintCtaWin(){
  const D = CTA; if (!D || D.err) return;
  const ink = ctaCss('--ink', '#e3e8e5'), mut = ctaCss('--mut', '#94a09b'), line = ctaCss('--line', '#2b3431');
  const buy = ctaCss('--buy', '#4cc38a'), sell = ctaCss('--sell', '#ef6b5b');
  const pxl = ctaCss('--pxl', '#5aa2f0'), hot = ctaCss('--hot', '#f0a04b');
  const hvn = ctaCss('--hvn', '#b892f5'), va = ctaCss('--va', '#e0b04a'), vixC = ctaCss('--vix', '#c4a2f0');
  const series = D.series || [];
  const padL = 44, padR = 12, padT = 14, padB = 22;
  const axis = (ctx, W, H, ymin, ymax, xlabel) => {
    const n = 4;
    ctx.strokeStyle = line; ctx.lineWidth = 1;
    ctx.font = '10px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = mut;
    for (let i = 0; i <= n; i++){
      const t = i / n, y = padT + (H - padT - padB) * (1 - t);
      const v = ymin + (ymax - ymin) * t;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1), padL - 4, y);
    }
  };
  const xOf = (W, i, n) => padL + (W - padL - padR) * (n <= 1 ? 0.5 : i / (n - 1));
  const yOf = (H, v, ymin, ymax) => padT + (H - padT - padB) * (1 - (v - ymin) / (ymax - ymin || 1));
  const poly = (ctx, W, H, pts, ymin, ymax, color, width) => {
    ctx.beginPath();
    let started = 0;
    pts.forEach((v, i) => {
      if (v == null || !isFinite(v)) { started = 0; return; }
      const x = xOf(W, i, pts.length), y = yOf(H, v, ymin, ymax);
      if (!started) { ctx.moveTo(x, y); started = 1; } else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color; ctx.lineWidth = width || 1.4; ctx.stroke();
  };
  // trend
  const tFit = ctaFit($('ctTrendC'), 200);
  if (tFit && series.length){
    const {ctx, W, H} = tFit;
    ctx.clearRect(0, 0, W, H);
    const keys = ['c', 'sma20', 'sma50', 'sma100', 'sma200'];
    let ymin = Infinity, ymax = -Infinity;
    series.forEach(r => keys.forEach(k => { const v = r[k]; if (v != null) { ymin = Math.min(ymin, v); ymax = Math.max(ymax, v); } }));
    const m = (ymax - ymin) * 0.06 || 10;
    ymin -= m; ymax += m;
    axis(ctx, W, H, ymin, ymax);
    poly(ctx, W, H, series.map(r => r.c), ymin, ymax, ink, 1.6);
    poly(ctx, W, H, series.map(r => r.sma20), ymin, ymax, pxl, 1.2);
    poly(ctx, W, H, series.map(r => r.sma50), ymin, ymax, hot, 1.2);
    poly(ctx, W, H, series.map(r => r.sma100), ymin, ymax, hvn, 1.2);
    poly(ctx, W, H, series.map(r => r.sma200), ymin, ymax, va, 1.6);
    ctx.fillStyle = mut; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '10px "IBM Plex Sans Condensed", system-ui, sans-serif';
    const a = series[0], b = series[series.length - 1];
    ctx.fillText((a.d || '').slice(0, 10), padL, H - 16);
    ctx.textAlign = 'right';
    ctx.fillText((b.d || '').slice(0, 10), W - padR, H - 16);
    window.CTAXH = window.CTAXH || {};
    window.CTAXH.trend = {id: 'ctTrendC', W, H, padL, padR, padT, padB, ymin, ymax, series, n: series.length, typ: 'trend'};
  }
  // vol
  const vFit = ctaFit($('ctVolC'), 200);
  if (vFit && series.length){
    const {ctx, W, H} = vFit;
    ctx.clearRect(0, 0, W, H);
    const rv20 = series.map(r => r.rv20 == null ? null : r.rv20 * 100);
    const rv60 = series.map(r => r.rv60 == null ? null : r.rv60 * 100);
    const vix = series.map(r => r.vix);
    let ymin = Infinity, ymax = -Infinity;
    [...rv20, ...rv60, ...vix].forEach(v => { if (v != null && isFinite(v)) { ymin = Math.min(ymin, v); ymax = Math.max(ymax, v); } });
    if (!isFinite(ymin)) { ymin = 0; ymax = 40; }
    const m = (ymax - ymin) * 0.1 || 2;
    ymin = Math.max(0, ymin - m); ymax += m;
    axis(ctx, W, H, ymin, ymax);
    poly(ctx, W, H, rv20, ymin, ymax, pxl, 1.5);
    poly(ctx, W, H, rv60, ymin, ymax, hot, 1.5);
    poly(ctx, W, H, vix, ymin, ymax, vixC, 1.6);
    ctx.fillStyle = mut; ctx.font = '10px "IBM Plex Sans Condensed", system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText((series[0].d || '').slice(0, 10), padL, H - 16);
    ctx.textAlign = 'right';
    ctx.fillText((series[series.length - 1].d || '').slice(0, 10), W - padR, H - 16);
    window.CTAXH = window.CTAXH || {};
    window.CTAXH.vol = {id: 'ctVolC', W, H, padL, padR, padT, padB, ymin, ymax, series, n: series.length, typ: 'vol'};
  }
  // flow
  const fFit = ctaFit($('ctFlowC'), 200);
  const days = (D.flow && D.flow.days) || [];
  if (fFit && days.length){
    const {ctx, W, H} = fFit;
    ctx.clearRect(0, 0, W, H);
    const ds = days.map(x => x.delta);
    const cs = days.map(x => x.cum);
    const maxAbs = Math.max(...ds.map(v => Math.abs(v || 0)), 1);
    const cmin = Math.min(...cs, 0), cmax = Math.max(...cs, 0);
    const cm = (cmax - cmin) * 0.12 || 1;
    const yminB = -maxAbs * 1.15, ymaxB = maxAbs * 1.15;
    const n = days.length;
    const bw = Math.max(4, (W - padL - padR) / n * 0.62);
    // right axis for cum — scale independently, draw zero
    const y0 = yOf(H, 0, yminB, ymaxB);
    ctx.strokeStyle = line; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(padL, y0); ctx.lineTo(W - padR, y0); ctx.stroke();
    ctx.setLineDash([]);
    days.forEach((d, i) => {
      const cx = xOf(W, i, n);
      const h = (H - padT - padB) * (Math.abs(d.delta) / (ymaxB - yminB));
      const y = d.delta >= 0 ? y0 - h : y0;
      ctx.fillStyle = d.delta >= 0 ? buy : sell;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(cx - bw / 2, y, bw, Math.max(1, h));
      ctx.globalAlpha = 1;
    });
    // cum on same normalized? better secondary scale
    const yC = v => padT + (H - padT - padB) * (1 - (v - (cmin - cm)) / ((cmax + cm) - (cmin - cm) || 1));
    ctx.beginPath();
    days.forEach((d, i) => {
      const x = xOf(W, i, n), y = yC(d.cum);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = va; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = mut; ctx.font = '9.5px "IBM Plex Sans Condensed", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    days.forEach((d, i) => {
      if (i === 0 || i === n - 1 || n <= 8 || i % 2 === 0) ctx.fillText((d.d_pl || d.d || '').slice(0, 5), xOf(W, i, n), H - 16);
    });
    window.CTAXH = window.CTAXH || {};
    window.CTAXH.flow = {id: 'ctFlowC', W, H, padL, padR, padT, padB, n, days, yminB, ymaxB, cmin: cmin - cm, cmax: cmax + cm, typ: 'flow'};
  } else if (window.CTAXH) delete window.CTAXH.flow;
  xhBindCta();
}

function xhCtaDate(iso) {
  if (!iso) return '';
  const s = String(iso);
  if (s.length >= 10 && s[4] === '-') return s.slice(8, 10) + '.' + s.slice(5, 7);
  return s.slice(0, 8);
}
function xhBindCta() {
  const dpr = Math.max(1, window.devicePixelRatio || 1), col = css('--ewr') || '#9775fa';
  const charts = [];
  const tFit = {c: $('ctTrendC')}, vFit = {c: $('ctVolC')}, fFit = {c: $('ctFlowC')};
  const X = window.CTAXH || {};
  const paintOne = (meta, mx, my, peers) => {
    if (!meta) return;
    const c = $(meta.id); if (!c) return;
    const box = c.parentElement, W = meta.W, H = meta.H;
    const ov = xhOvEnsure(box, meta.id + 'X', W, H, dpr); if (!ov) return;
    const {padL, padR, padT, padB} = meta;
    if (mx < padL || mx > W - padR || my < padT || my > H - padB) return;
    const n = meta.n || (meta.series && meta.series.length) || 0; if (!n) return;
    const i = n <= 1 ? 0 : Math.round((mx - padL) / (W - padL - padR) * (n - 1));
    const ii = Math.max(0, Math.min(n - 1, i));
    const x = padL + (W - padL - padR) * (n <= 1 ? 0.5 : ii / (n - 1));
    xhOvDash(ov.ctx, x, padT, x, H - padB, col);
    xhOvDash(ov.ctx, padL, my, W - padR, my, col);
    let yLab, tLab;
    if (meta.typ === 'flow') {
      const d = meta.days[ii] || {};
      const yminB = meta.yminB, ymaxB = meta.ymaxB;
      const v = yminB + (1 - (my - padT) / (H - padT - padB)) * (ymaxB - yminB);
      yLab = 'Δ ' + (v >= 0 ? '+' : '−') + Math.abs(v).toLocaleString('pl-PL', {maximumFractionDigits: 0});
      tLab = d.d_pl || xhCtaDate(d.d);
    } else {
      const ymin = meta.ymin, ymax = meta.ymax;
      const v = ymin + (1 - (my - padT) / (H - padT - padB)) * (ymax - ymin);
      const dec = Math.abs(v) >= 100 ? 0 : 2;
      yLab = v.toLocaleString('pl-PL', {minimumFractionDigits: dec, maximumFractionDigits: dec});
      const row = meta.series[ii] || {};
      tLab = xhCtaDate(row.d);
    }
    xhOvTag(ov.ctx, padL - 2, my, yLab, 'r', col);
    xhOvTag(ov.ctx, Math.max(padL, Math.min(W - padR, x)), H - padB + 10, tLab, 'c', col);
    return {ii, typ: meta.typ};
  };
  const paintAll = (srcId, mx, my) => {
    const ids = ['ctTrendC', 'ctVolC', 'ctFlowC'];
    ids.forEach(id => { const m = id === 'ctTrendC' ? X.trend : id === 'ctVolC' ? X.vol : X.flow; if (!m) return; const c = $(id); if (!c) return; xhOvEnsure(c.parentElement, id + 'X', m.W, m.H, dpr); });
    const src = srcId === 'ctTrendC' ? X.trend : srcId === 'ctVolC' ? X.vol : X.flow;
    const hit = paintOne(src, mx, my);
    if (!hit) return;
    // pion (ta sama sesja) na wykresach trendu i vol, które dzielą szereg
    if (srcId === 'ctTrendC' || srcId === 'ctVolC') {
      const other = srcId === 'ctTrendC' ? X.vol : X.trend;
      if (other && other.series && src.series && other.series.length === src.series.length) {
        const c = $(other.id); if (!c) return;
        const ov = xhOvEnsure(c.parentElement, other.id + 'X', other.W, other.H, dpr);
        const n = other.series.length, x = other.padL + (other.W - other.padL - other.padR) * (n <= 1 ? 0.5 : hit.ii / (n - 1));
        xhOvDash(ov.ctx, x, other.padT, x, other.H - other.padB, col);
        xhOvTag(ov.ctx, Math.max(other.padL, Math.min(other.W - other.padR, x)), other.H - other.padB + 10, xhCtaDate(other.series[hit.ii] && other.series[hit.ii].d), 'c', col);
      }
    }
  };
  const bind = (id, meta) => {
    const c = $(id); if (!c || !meta || c.dataset.xhBound) return;
    c.dataset.xhBound = '1';
    const go = ev => { const r = c.getBoundingClientRect(); paintAll(id, ev.clientX - r.left, ev.clientY - r.top); };
    const off = () => { ['ctTrendC', 'ctVolC', 'ctFlowC'].forEach(k => { const m = k === 'ctTrendC' ? (window.CTAXH || {}).trend : k === 'ctVolC' ? (window.CTAXH || {}).vol : (window.CTAXH || {}).flow; const el = $(k); if (m && el) xhOvEnsure(el.parentElement, k + 'X', m.W, m.H, dpr); }); };
    c.addEventListener('pointermove', go); c.addEventListener('mousemove', go);
    c.addEventListener('pointerleave', off); c.addEventListener('mouseleave', off);
  };
  // store trend/vol metas written below during paint; bind every paint (dataset guard)
  bind('ctTrendC', X.trend); bind('ctVolC', X.vol); bind('ctFlowC', X.flow);
}

// v1.12 okno dwóch paneli profilu niezmitygowanego (US500)
// v1.14 zoom wspólnej osi ceny w oknie dwóch paneli profilu niezmitygowanego
// v1.18 trzeci panel: profil ost. 1 h zmitygowany każdą późniejszą świecą M5 w ost. 1 h (nie tylko ost. M5)
// P2Z / P2DATA zainicjowane na górze pliku, żeby przetrwać pierwsze render() i odświeżenie 5 min

function p2IsZoomed() { return P2Z.zLo != null && P2Z.zHi != null && P2Z.zHi > P2Z.zLo; }
function p2FullSpan() { return P2DATA ? P2DATA.fullHi - P2DATA.fullLo : 0; }
function p2MinSpan() { return P2DATA ? Math.max(P2DATA.st * 8, 8) : 8; }
function p2Vis() {
  const D = P2DATA; if (!D) return {lo: 0, hi: 1};
  let lo = D.fullLo, hi = D.fullHi;
  if (p2IsZoomed()) { lo = P2Z.zLo; hi = P2Z.zHi; }
  const min = p2MinSpan();
  if (hi - lo < min) { const m = (lo + hi) / 2; lo = m - min / 2; hi = m + min / 2; }
  return {lo, hi};
}
function p2SetView(lo, hi, snapFull) {
  if (!P2DATA) return;
  const fLo = P2DATA.fullLo, fHi = P2DATA.fullHi, min = p2MinSpan();
  let nLo = lo, nHi = hi;
  if (!(nHi > nLo)) return;
  if (nHi - nLo < min) { const m = (nLo + nHi) / 2; nLo = m - min / 2; nHi = m + min / 2; }
  if (nLo < fLo) { nHi += fLo - nLo; nLo = fLo; }
  if (nHi > fHi) { nLo -= nHi - fHi; nHi = fHi; }
  nLo = Math.max(fLo, nLo); nHi = Math.min(fHi, nHi);
  if (nHi - nLo < min) return;
  if (snapFull !== false && nHi - nLo >= (fHi - fLo) * 0.98) { P2Z.zLo = P2Z.zHi = null; }
  else { P2Z.zLo = nLo; P2Z.zHi = nHi; }
}
function p2ZoomAt(price, factor) {
  if (!P2DATA) return;
  const v = p2Vis(), span = Math.max(p2MinSpan(), Math.min(p2FullSpan(), (v.hi - v.lo) * factor));
  const t = (v.hi === v.lo) ? 0.5 : (price - v.lo) / (v.hi - v.lo);
  const tt = Math.max(0, Math.min(1, t));
  p2SetView(price - tt * span, price - tt * span + span);
  paintP2Win();
}
function p2ZoomCenter(factor) {
  if (!P2DATA) return;
  const v = p2Vis(), mid = (v.lo + v.hi) / 2;
  const px = P2DATA.price != null && P2DATA.price >= v.lo && P2DATA.price <= v.hi ? P2DATA.price : mid;
  p2ZoomAt(px, factor);
}
function p2ResetZoom() { P2Z.zLo = P2Z.zHi = null; paintP2Win(); }
function p2Pan(dp) {
  if (!P2DATA || !p2IsZoomed()) return;
  const v = p2Vis();
  p2SetView(v.lo + dp, v.hi + dp, false);
  paintP2WinSoon();
}
function paintP2WinSoon() {
  if (P2Z_raf) return;
  P2Z_raf = requestAnimationFrame(() => { P2Z_raf = 0; paintP2Win(); });
}
function p2SvgPoint(sv, e) {
  if (!sv || !sv.getScreenCTM) return null;
  const ctm = sv.getScreenCTM(); if (!ctm) return null;
  const pt = sv.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  return pt.matrixTransform(ctm.inverse());
}
function p2PriceFromY(Y) {
  const X = window.P2XH; if (!X || !X.ph) return null;
  return X.hi - (Y - X.y0) / X.ph * (X.hi - X.lo);
}

function drawP2Win(lastIdx){
  const box = $('p2Win'); if (!box) return;
  box.hidden = !S.p2w;
  if ($('showP2W')) $('showP2W').checked = !!S.p2w;
  if ($('p2Zoom')) $('p2Zoom').hidden = !S.p2w;
  if (!S.p2w) return;
  const pack = (CACHE && CACHE.US500) || (INST === 'US500' ? DATA : null);
  if (!pack || typeof pack !== 'object') {
    $('p2WinPx').textContent = 'brak danych US500';
    $('p2WinB').innerHTML = '<p class="note">Brak CACHE.US500 – okno jest dostępne tylko dla US500.</p>';
    P2DATA = null;
    return;
  }
  const days = Object.keys(pack).sort();
  const day = pack[S.day] ? S.day : days[days.length - 1];
  const cur = pack[day];
  if (!cur || !cur.boxes || !cur.boxes.length) {
    $('p2WinPx').textContent = 'brak sesji';
    $('p2WinB').innerHTML = '<p class="note">Brak świec US500 dla wybranej sesji.</p>';
    P2DATA = null;
    return;
  }
  const cap = (Number.isFinite(lastIdx) ? lastIdx : Infinity);
  const B = cur.boxes;
  let lastI = -1;
  for (let i = 0; i < B.length; i++) if (B[i] && i <= cap) lastI = i;
  if (lastI < 0) { $('p2WinPx').textContent = 'brak świec'; $('p2WinB').innerHTML = '<p class="note">Brak widocznych świec w oknie.</p>'; P2DATA = null; return; }

  const tHm = t => { t = String(t || '00:00'); return (+t.slice(0, 2)) * 60 + (+t.slice(3, 5)); };
  const hmLab = m => { m = ((m % 1440) + 1440) % 1440; return String((m / 60 | 0) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const niceStep = x => {
    if (!(x > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(x))), e = x / p;
    return (e <= 1 ? 1 : e <= 2 ? 2 : e <= 5 ? 5 : 10) * p;
  };
  const binp = (p, st) => Math.floor(p / st + 1e-9) * st;
  const addBin = (map, p, v, st) => { if (!(v > 0)) return; const k = binp(p, st); map[k] = (map[k] || 0) + v; };
  const fmtN = (v, d) => Number(v).toLocaleString('pl-PL', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  const fmtP = v => fmtN(v, Math.max(1, DEC || 1));

  const lastT = tHm(B[lastI][0]);
  const tf = lastI > 0 && B[lastI - 1] ? Math.max(1, tHm(B[lastI][0]) - tHm(B[lastI - 1][0])) : 5;
  const tEnd = lastT + tf, tStart = tEnd - 60;
  const t0 = hmLab(tStart), t1 = hmLab(tEnd);

  const inWin = i => { const tm = tHm(B[i][0]); return tm >= tStart && tm < tEnd; };
  const before = i => tHm(B[i][0]) < tStart;

  let lhLo = Infinity, lhHi = -Infinity, nHour = 0, nApproxH = 0;
  for (let i = 0; i <= lastI; i++) if (B[i] && inWin(i)) {
    const b = B[i];
    lhLo = Math.min(lhLo, b[3]); lhHi = Math.max(lhHi, b[2]);
    nHour++;
    if (b[10]) nApproxH++;
  }
  if (!Number.isFinite(lhLo)) { lhLo = null; lhHi = null; }
  const lastB = B[lastI];
  const tM5 = lastB[0], m5Lo = lastB[3], m5Hi = lastB[2], m5Approx = !!lastB[10];

  const histAll = days.filter(k => k < day);
  const hist = histAll.slice(-22);
  const todayLo = Math.min.apply(null, B.filter((b, i) => b && i <= lastI).map(b => b[3]));
  const todayHi = Math.max.apply(null, B.filter((b, i) => b && i <= lastI).map(b => b[2]));
  const price = lastB[4];

  // zakres osi: dzień bieżący + ost. 1 h + ost. M5 + margines 25% (kontekst poprzednich dni)
  let fullLo = todayLo, fullHi = todayHi;
  if (lhLo != null) fullLo = Math.min(fullLo, lhLo);
  if (lhHi != null) fullHi = Math.max(fullHi, lhHi);
  if (m5Lo != null) fullLo = Math.min(fullLo, m5Lo);
  if (m5Hi != null) fullHi = Math.max(fullHi, m5Hi);
  if (price != null) { fullLo = Math.min(fullLo, price); fullHi = Math.max(fullHi, price); }
  const near = Math.max((fullHi - fullLo) * 0.25, 40);
  fullLo -= near; fullHi += near;
  const pad = (fullHi - fullLo) * 0.06; fullLo -= pad; fullHi += pad;
  const st = Math.max(1, niceStep((fullHi - fullLo) / 160) || 1);

  const laterRange = (fromIdx) => {
    const rr = [{ lo: todayLo, hi: todayHi }];
    for (let j = fromIdx + 1; j < hist.length; j++) {
      const V = pack[hist[j]], bx = V.boxes || [];
      if (!bx.length) continue;
      rr.push({ lo: Math.min.apply(null, bx.map(b => b[3])), hi: Math.max.apply(null, bx.map(b => b[2])) });
    }
    return rr;
  };
  const isHit = (p, rr) => rr.some(r => r.lo != null && r.hi != null && r.lo <= p && p <= r.hi);

  const G = {}, T = {}, E = {}, H = {}, U = {}, M = {};
  hist.forEach((k, i) => {
    const V = pack[k], rr = laterRange(i);
    (V.cells || []).forEach(c => {
      const p = c[1], v = (c[2] || 0) + (c[3] || 0);
      if (!(v > 0) || isHit(p, rr)) return;
      addBin(G, p, v, st);
    });
  });
  (cur.cells || []).forEach(c => {
    const i = c[0], p = c[1], v = (c[2] || 0) + (c[3] || 0);
    if (i > lastI || !(v > 0) || !B[i]) return;
    addBin(T, p, v, st);
    if (before(i)) addBin(E, p, v, st);
    else if (inWin(i)) {
      addBin(H, p, v, st);
      if (i === lastI) addBin(M, p, v, st);
      else addBin(U, p, v, st);
    }
  });

  const keys = new Set([...Object.keys(G), ...Object.keys(T), ...Object.keys(E), ...Object.keys(H), ...Object.keys(U), ...Object.keys(M)].map(Number));
  let sumG = 0, sumT = 0, sumH = 0, sumE = 0, sumEmit = 0, sumEunm = 0, nMit = 0, nUnm = 0;
  let sumU = 0, sumM = 0, sumUmit = 0, sumUunm = 0, nMit3 = 0, nUnm3 = 0;
  let mxLfull = 1, mxRfull = 1, mx3full = 1;
  const overlaps = (k, a, b) => a != null && b != null && k <= b && k + st > a;
  // v1.18: wolumen z danej M5 w ost. 1 h (bez ost. świecy) jest zmitygowany, gdy [k, k+krok)
  // nachodzi na high/low którejkolwiek późniejszej M5 w ost. 1 h (w tym ost. M5).
  // Dzięki temu poziom raz zmitygowany nie wraca, gdy ost. M5 odejdzie od tego zakresu.
  const UmitMap = {}, UunmMap = {}, UhitT = {};
  (cur.cells || []).forEach(c => {
    const i = c[0], p = c[1], v = (c[2] || 0) + (c[3] || 0);
    if (i >= lastI || !(v > 0) || !B[i] || !inWin(i)) return;
    const k = binp(p, st);
    let hitT = null;
    for (let j = i + 1; j <= lastI; j++) {
      if (!B[j] || !inWin(j)) continue;
      if (overlaps(k, B[j][3], B[j][2])) { hitT = B[j][0]; break; }
    }
    if (hitT) {
      UmitMap[k] = (UmitMap[k] || 0) + v;
      if (!UhitT[k]) UhitT[k] = hitT;
    } else {
      UunmMap[k] = (UunmMap[k] || 0) + v;
    }
  });
  keys.forEach(k => {
    const gv = G[k] || 0, tv = T[k] || 0, ev = E[k] || 0, hv = H[k] || 0, uv = U[k] || 0, mv = M[k] || 0;
    sumG += gv; sumT += tv; sumH += hv; sumE += ev; sumU += uv; sumM += mv;
    mxLfull = Math.max(mxLfull, gv + tv);
    mxRfull = Math.max(mxRfull, ev, hv);
    mx3full = Math.max(mx3full, uv, mv);
    if (ev > 0) { if (overlaps(k, lhLo, lhHi)) { sumEmit += ev; nMit++; } else { sumEunm += ev; nUnm++; } }
    if (uv > 0) {
      const um = UmitMap[k] || 0, uu = UunmMap[k] || 0;
      sumUmit += um; sumUunm += uu;
      if (um > 0) nMit3++;
      if (uu > 0) nUnm3++;
    }
  });

  const vaFrom = (map) => {
    const tks = Object.keys(map).map(Number).sort((a, b) => a - b);
    const tvs = tks.map(k => map[k]);
    const tot = tvs.reduce((a, b) => a + b, 0);
    let poc = null, vah = null, val = null;
    if (tks.length) {
      let pi = tvs.indexOf(Math.max.apply(null, tvs)), a0 = pi, a1 = pi, ac = tvs[pi];
      while (ac < .7 * tot && (a0 > 0 || a1 < tks.length - 1)) {
        const up = a1 < tks.length - 1 ? tvs[a1 + 1] : -1, dn = a0 > 0 ? tvs[a0 - 1] : -1;
        if (up >= dn) ac += tvs[++a1]; else ac += tvs[--a0];
      }
      poc = tks[pi] + st / 2; vah = tks[a1] + st; val = tks[a0];
    }
    return {poc, vah, val};
  };
  const dayVA = vaFrom(T);
  const poc = dayVA.poc, vah = dayVA.vah, val = dayVA.val;

  const d0 = hist[0] ? hist[0].slice(8, 10) + '.' + hist[0].slice(5, 7) : '';
  const d1 = hist.length ? hist[hist.length - 1].slice(8, 10) + '.' + hist[hist.length - 1].slice(5, 7) : '';
  const dayLab = day.slice(8, 10) + '.' + day.slice(5, 7) + '.' + day.slice(0, 4);
  const src = cur.src || pack[day].src || '';
  const caveat = 'Środkowy panel: baza to profil z godzin wcześniejszych niż ost. 1 h; bin jest zmitygowany, gdy [k, k+krok) nachodzi na zakres ost. 1 h (high/low świec M5), a nie przez dodanie wolumenu ost. godziny. Cienki pomarańcz to wolumen ost. 1 h (kontekst). '
    + 'Trzeci panel: baza to profil ost. 1 h bez ost. świecy M5. Wolumen z danej świecy M5 jest zmitygowany, gdy [k, k+krok) nachodzi na zakres high/low którejkolwiek późniejszej świecy M5 w ost. 1 h (w tym ost. M5), a nie przez dodanie jej wolumenu. Poziom raz zmitygowany nie wraca jako niezmitygowany, gdy ost. M5 odejdzie od tego zakresu. Cienki pomarańcz to wolumen ost. świecy M5 (kontekst). '
    + 'Źródło: komórki footprintu M5 DA Flow (bid+ask).'
    + (src ? ' ' + src + '.' : '')
    + (m5Approx ? ` Ost. świeca M5 ${tM5} ma znacznik przybliżenia (pole approx).` : '')
    + ' Flaga fp5_demo z raportu godzinowego tu nie występuje – podział wolumenu na świece M5 pochodzi z tych samych komórek co pozostałe panele.';

  const key = (typeof INST !== 'undefined' ? INST : 'US500') + '|' + day;
  if (P2Z.key !== key) { P2Z.key = key; P2Z.day = day; P2Z.inst = INST; P2Z.zLo = P2Z.zHi = null; }

  P2DATA = { G, T, E, H, U, M, UmitMap, UunmMap, UhitT, st, fullLo, fullHi, keys, overlaps, lhLo, lhHi, m5Lo, m5Hi, tM5, m5Approx, nHour, nApproxH, sumG, sumT, sumH, sumE, sumEmit, sumEunm, nMit, nUnm, sumU, sumM, sumUmit, sumUunm, nMit3, nUnm3, mxLfull, mxRfull, mx3full, poc, vah, val, todayLo, todayHi, price, t0, t1, tf, fmtN, fmtP, dayLab, d0, d1, hist, day, caveat, niceStep };
  $('p2WinPx').innerHTML = `US500 · ${dayLab} · ost. 1 h ${t0}–${t1}${nHour ? ' · ' + nHour + '×M5' : ''} · ost. M5 ${tM5}${price != null ? ' · cena ' + fmtP(price) : ''} · ${hist.length} sesji ${d0}–${d1}`;
  paintP2Win();
  p2Bind();
}

function paintP2Win(){
  if (!P2DATA || !S.p2w || !$('p2WinB')) return;
  const D = P2DATA, {G, T, E, H, U, M, st, keys, overlaps, lhLo, lhHi, m5Lo, m5Hi, fmtN, fmtP, niceStep} = D;
  const v = p2Vis(), lo = v.lo, hi = v.hi;
  const scaleView = P2Z.scaleView !== false;
  let mxL = 1, mxR = 1, mx3 = 1;
  if (scaleView) {
    keys.forEach(k => {
      if (k + st <= lo || k >= hi) return;
      mxL = Math.max(mxL, (G[k] || 0) + (T[k] || 0));
      mxR = Math.max(mxR, E[k] || 0, H[k] || 0);
      mx3 = Math.max(mx3, U[k] || 0, M[k] || 0);
    });
  } else { mxL = D.mxLfull; mxR = D.mxRfull; mx3 = D.mx3full; }

  const dark = document.documentElement.getAttribute('data-theme') === 'dark' ||
    (!document.documentElement.getAttribute('data-theme') && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  const COL = { prior: dark ? '#9BB6D4' : '#0B1F3A', today: '#2BA8C4', hour: '#E35A12', mit: '#D5DAE0', mith: '#8B949E', price: dark ? '#F3F4F6' : '#111827', band: 'rgba(227,90,18,.14)', gold: '#C9A227' };
  const ink = (typeof css === 'function' ? css('--ink') : null) || (dark ? '#eee' : '#111');
  const mut = (typeof css === 'function' ? css('--mut') : null) || (dark ? '#aaa' : '#6B7280');
  const grid = (typeof css === 'function' ? css('--line') : null) || (dark ? '#333' : '#E5E7EB');

  const W = 1500, Hgt = 660, pl = 14, pr = 70, pt = 36, pb = 128, gap = 22;
  const axisW = 54, mid = W - pr - axisW;
  const paneW = (mid - pl - gap * 2) / 3;
  const xL0 = pl, xR0 = pl + paneW + gap, xH0 = xR0 + paneW + gap;
  const y0 = pt, ph = Hgt - pt - pb;
  const y = p => y0 + (hi - p) / (hi - lo) * ph;
  const xLenL = vv => (vv / mxL) * (paneW - 8);
  const xLenR = vv => (vv / mxR) * (paneW - 8);
  const xLen3 = vv => (vv / mx3) * (paneW - 8);
  const bh = Math.max(1.2, (st / (hi - lo)) * ph - 0.4);
  const showLabs = bh >= 8;

  let g = '';
  g += `<defs><pattern id="dafP2hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${COL.mith}" stroke-width="1.6"/></pattern>`;
  g += `<clipPath id="dafP2clipL"><rect x="${xL0}" y="${y0}" width="${paneW}" height="${ph}"/></clipPath>`;
  g += `<clipPath id="dafP2clipR"><rect x="${xR0}" y="${y0}" width="${paneW}" height="${ph}"/></clipPath>`;
  g += `<clipPath id="dafP2clip3"><rect x="${xH0}" y="${y0}" width="${paneW}" height="${ph}"/></clipPath>`;
  g += `<clipPath id="dafP2clipU"><rect x="${xL0}" y="${y0}" width="${paneW}" height="${ph}"/><rect x="${xR0}" y="${y0}" width="${paneW}" height="${ph}"/></clipPath></defs>`;
  const gridStep = niceStep((hi - lo) / 8);
  for (let p = Math.ceil(lo / gridStep) * gridStep; p <= hi + 1e-9; p += gridStep) {
    const yy = y(p);
    if (yy < y0 - 2 || yy > y0 + ph + 2) continue;
    g += `<line x1="${xL0}" x2="${xL0 + paneW}" y1="${yy}" y2="${yy}" stroke="${grid}"/>`;
    g += `<line x1="${xR0}" x2="${xR0 + paneW}" y1="${yy}" y2="${yy}" stroke="${grid}"/>`;
    g += `<line x1="${xH0}" x2="${xH0 + paneW}" y1="${yy}" y2="${yy}" stroke="${grid}"/>`;
    g += `<text x="${W - pr + 6}" y="${yy + 4}" font-size="11" fill="${mut}" font-family="IBM Plex Mono,monospace">${fmtN(p, gridStep < 1 ? 2 : 0)}</text>`;
  }
  g += `<text x="${xL0}" y="${pt - 14}" font-size="12.5" font-weight="700" fill="${ink}" font-family="IBM Plex Sans,sans-serif">Poprzednie dni vs dziś</text>`;
  g += `<text x="${xR0}" y="${pt - 14}" font-size="12.5" font-weight="700" fill="${ink}" font-family="IBM Plex Sans,sans-serif">Dziś wcześniej · mitygacja ost. 1 h</text>`;
  g += `<text x="${xH0}" y="${pt - 14}" font-size="12.5" font-weight="700" fill="${ink}" font-family="IBM Plex Sans,sans-serif">Ost. 1 h · mitygacja późn. M5</text>`;

  const ks = [...keys].sort((a, b) => a - b);
  let maxK = null, maxV = -1, bars = '', bars3 = '', cands = [];
  ks.forEach(k => {
    if (k + st <= lo || k >= hi) return;
    const yy = y(k + st);
    const gv = G[k] || 0, tv = T[k] || 0, ev = E[k] || 0, hv = H[k] || 0, uv = U[k] || 0, mv = M[k] || 0;
    if (gv > 0) bars += `<rect x="${xL0}" y="${yy}" width="${xLenL(gv).toFixed(2)}" height="${bh}" fill="${COL.prior}"/>`;
    if (tv > 0) bars += `<rect x="${xL0 + xLenL(gv)}" y="${yy}" width="${xLenL(tv).toFixed(2)}" height="${bh}" fill="${COL.today}"/>`;
    if (hv > 0) {
      const hw = Math.min(xLenL(hv), xLenL(tv) || xLenL(hv));
      bars += `<rect x="${(xL0 + xLenL(gv + Math.max(0, tv - hv))).toFixed(2)}" y="${yy}" width="${hw.toFixed(2)}" height="${bh}" fill="${COL.hour}"/>`;
    }
    const mit = overlaps(k, lhLo, lhHi);
    if (ev > 0) {
      if (mit) { bars += `<rect x="${xR0}" y="${yy}" width="${xLenR(ev).toFixed(2)}" height="${bh}" fill="#D5DAE0"/><rect x="${xR0}" y="${yy}" width="${xLenR(ev).toFixed(2)}" height="${bh}" fill="url(#dafP2hatch)"/>`; }
      else { bars += `<rect x="${xR0}" y="${yy}" width="${xLenR(ev).toFixed(2)}" height="${bh}" fill="${COL.today}"/>`; }
    }
    if (hv > 0) {
      const ow = Math.max(1.5, xLenR(hv) * 0.55);
      bars += `<rect x="${xR0}" y="${yy}" width="${ow.toFixed(2)}" height="${Math.max(1, bh * 0.7)}" fill="${COL.hour}" fill-opacity="0.92"/>`;
    }
    const um = (D.UmitMap && D.UmitMap[k]) || 0, uu = (D.UunmMap && D.UunmMap[k]) || 0;
    const mit3 = um > 0;
    if (uu > 0) { bars3 += `<rect x="${xH0}" y="${yy}" width="${xLen3(uu).toFixed(2)}" height="${bh}" fill="${COL.today}"/>`; }
    if (um > 0) {
      const xmit = xH0 + xLen3(uu);
      bars3 += `<rect x="${xmit.toFixed(2)}" y="${yy}" width="${xLen3(um).toFixed(2)}" height="${bh}" fill="#D5DAE0"/><rect x="${xmit.toFixed(2)}" y="${yy}" width="${xLen3(um).toFixed(2)}" height="${bh}" fill="url(#dafP2hatch)"/>`;
    }
    if (mv > 0) {
      const ow = Math.max(1.5, xLen3(mv) * 0.55);
      bars3 += `<rect x="${xH0}" y="${yy}" width="${ow.toFixed(2)}" height="${Math.max(1, bh * 0.7)}" fill="${COL.hour}" fill-opacity="0.92"/>`;
    }
    const tot = gv + tv;
    if (tot > maxV) { maxV = tot; maxK = k; }
    if (showLabs && (tot > 0 || ev > 0 || hv > 0 || uv > 0 || mv > 0)) cands.push({k, yy, tot, ev, hv, uv, uu, um, mv, mit, mit3, gv, tv});
  });
  cands.sort((a, b) => (b.tot + b.ev + b.uv) - (a.tot + a.ev + a.uv));
  const labGap = Math.max(11, bh + 1);
  const placed = [];
  const free = ty => placed.every(q => Math.abs(q - ty) >= labGap);
  cands.forEach(c => {
    const ty = c.yy + Math.max(9, bh * 0.72);
    if (!free(ty)) return;
    placed.push(ty);
    if (c.tot > 0) {
      const lab = `${fmtP(c.k)} · ${fmtN(c.tot, 0)}`;
      const end = xL0 + xLenL(c.tot);
      const inside = end - xL0 > 86;
      const tx = inside ? end - 4 : Math.min(end + 4, xL0 + paneW - 4);
      bars += `<text x="${tx}" y="${ty}" text-anchor="${inside ? 'end' : 'start'}" font-size="9.5" font-weight="600" fill="${inside ? '#fff' : ink}" font-family="IBM Plex Mono,monospace">${lab}</text>`;
    }
    if (c.ev > 0 || c.hv > 0) {
      const labR = `${fmtP(c.k)} · ${fmtN(c.ev || c.hv, 0)}${c.mit && c.ev ? ' zm' : ''}`;
      const endR = xR0 + xLenR(Math.max(c.ev, c.hv));
      const insideR = endR - xR0 > 86;
      const txR = insideR ? endR - 4 : Math.min(endR + 4, xR0 + paneW - 4);
      bars += `<text x="${txR}" y="${ty}" text-anchor="${insideR ? 'end' : 'start'}" font-size="9.5" font-weight="600" fill="${insideR ? '#fff' : ink}" font-family="IBM Plex Mono,monospace">${labR}</text>`;
    }
    if (c.uv > 0 || c.mv > 0) {
      const lab3 = `${fmtP(c.k)} · ${fmtN((c.uu != null ? c.uu : c.uv) || c.mv, 0)}${c.mit3 && c.um ? ' zm' : ''}`;
      const end3 = xH0 + xLen3(Math.max(c.uv, c.mv));
      const inside3 = end3 - xH0 > 86;
      const tx3 = inside3 ? end3 - 4 : Math.min(end3 + 4, xH0 + paneW - 4);
      bars3 += `<text x="${tx3}" y="${ty}" text-anchor="${inside3 ? 'end' : 'start'}" font-size="9.5" font-weight="600" fill="${inside3 ? '#fff' : ink}" font-family="IBM Plex Mono,monospace">${lab3}</text>`;
    }
  });
  if (maxK != null) {
    const yy = y(maxK + st);
    bars += `<rect x="${xL0}" y="${yy}" width="${xLenL(maxV).toFixed(2)}" height="${bh}" fill="none" stroke="${COL.gold}" stroke-width="1.2"/>`;
  }
  g += `<g clip-path="url(#dafP2clipU)">${bars}</g>`;
  g += `<g clip-path="url(#dafP2clip3)">${bars3}</g>`;

  const rangeBand = (x0, clip, loP, hiP, labHi, labLo) => {
    if (loP == null || hiP == null) return '';
    const yTop = y(hiP), yBot = y(loP);
    let o = `<g clip-path="url(#${clip})"><rect x="${x0}" y="${yTop}" width="${paneW}" height="${Math.max(1, yBot - yTop)}" fill="${COL.band}"/>`;
    o += `<line x1="${x0}" x2="${x0 + paneW}" y1="${yTop}" y2="${yTop}" stroke="${COL.hour}" stroke-width="1" stroke-dasharray="3 3"/>`;
    o += `<line x1="${x0}" x2="${x0 + paneW}" y1="${yBot}" y2="${yBot}" stroke="${COL.hour}" stroke-width="1" stroke-dasharray="3 3"/>`;
    if (yTop >= y0 && yTop <= y0 + ph) o += `<text x="${x0 + paneW - 4}" y="${yTop - 3}" text-anchor="end" font-size="9.5" fill="${COL.hour}" font-family="IBM Plex Sans,sans-serif">${labHi} ${fmtP(hiP)}</text>`;
    if (yBot >= y0 && yBot <= y0 + ph) o += `<text x="${x0 + paneW - 4}" y="${yBot + 11}" text-anchor="end" font-size="9.5" fill="${COL.hour}" font-family="IBM Plex Sans,sans-serif">${labLo} ${fmtP(loP)}</text></g>`;
    else o += `</g>`;
    return o;
  };
  g += rangeBand(xR0, 'dafP2clipR', lhLo, lhHi, 'hi ost. 1 h', 'lo ost. 1 h');
  g += rangeBand(xH0, 'dafP2clip3', m5Lo, m5Hi, 'hi ost. M5', 'lo ost. M5');

  const lvls = [
    [D.todayHi, 'High', mut], [D.vah, 'VAH', mut], [D.poc, 'POC', COL.gold], [D.val, 'VAL', mut], [D.todayLo, 'Low', mut], [D.price, 'cena', COL.price]
  ];
  lvls.forEach(([p, lab, col]) => {
    if (p == null || p < lo || p > hi) return;
    const yy = y(p), dash = lab === 'cena' ? '5 4' : '3 4', sw = (lab === 'cena' || lab === 'POC') ? 1.3 : 0.9;
    g += `<line x1="${xL0}" x2="${xL0 + paneW}" y1="${yy}" y2="${yy}" stroke="${col}" stroke-width="${sw}" stroke-dasharray="${dash}"/>`;
    g += `<line x1="${xR0}" x2="${xR0 + paneW}" y1="${yy}" y2="${yy}" stroke="${col}" stroke-width="${sw}" stroke-dasharray="${dash}"/>`;
    g += `<line x1="${xH0}" x2="${xH0 + paneW}" y1="${yy}" y2="${yy}" stroke="${col}" stroke-width="${sw}" stroke-dasharray="${dash}"/>`;
  });
  if (D.price != null && D.price >= lo && D.price <= hi) {
    const yy = y(D.price);
    g += `<rect x="${W - pr - axisW}" y="${yy - 8}" width="${axisW - 4}" height="16" rx="2" fill="${COL.price}"/>`;
    g += `<text x="${W - pr - axisW + axisW / 2 - 2}" y="${yy + 4}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${dark ? '#111' : '#fff'}" font-family="IBM Plex Mono,monospace">${fmtP(D.price)}</text>`;
  }
  g += `<rect x="${xL0}" y="${y0}" width="${paneW}" height="${ph}" fill="none" stroke="${grid}" stroke-width="1"/>`;
  g += `<rect x="${xR0}" y="${y0}" width="${paneW}" height="${ph}" fill="none" stroke="${grid}" stroke-width="1"/>`;
  g += `<rect x="${xH0}" y="${y0}" width="${paneW}" height="${ph}" fill="none" stroke="${grid}" stroke-width="1"/>`;
  g += `<rect id="p2axis" x="${W - pr - axisW}" y="${y0}" width="${axisW + pr}" height="${ph}" fill="transparent"/>`;

  const fy = Hgt - pb + 20, pct = D.sumE > 0 ? (100 * D.sumEmit / D.sumE) : 0, pct3 = D.sumU > 0 ? (100 * D.sumUmit / D.sumU) : 0;
  const swatch = (x, yy, col, hatch) => {
    let o = `<rect x="${x}" y="${yy - 8}" width="10" height="10" fill="${col}" ${hatch ? 'stroke="#8B949E"' : ''}/>`;
    if (hatch) o += `<rect x="${x}" y="${yy - 8}" width="10" height="10" fill="url(#dafP2hatch)"/>`;
    return o;
  };
  const line = (x, yy, col, lab, hatch) => swatch(x, yy, col, hatch) + `<text x="${x + 14}" y="${yy}" font-size="11" fill="${ink}" font-family="IBM Plex Sans,sans-serif">${lab}</text>`;
  g += line(xL0, fy, COL.prior, `poprzednie dni  suma ${fmtN(D.sumG, 0)}`);
  g += line(xL0, fy + 16, COL.today, `dziś (bez ost. 1 h)  suma ${fmtN(D.sumT - D.sumH, 0)}`);
  g += line(xL0, fy + 32, COL.hour, `ost. 1 h  ${D.t0}–${D.t1}  suma ${fmtN(D.sumH, 0)}`);
  g += line(xL0, fy + 48, COL.gold, `max / POC dnia`);
  g += line(xR0, fy, COL.today, `dziś wcześniej – niezmitygowane  suma ${fmtN(D.sumEunm, 0)}  (${D.nUnm} bin)`);
  g += line(xR0, fy + 16, '#D5DAE0', `zmitygowane w ost. 1 h  suma ${fmtN(D.sumEmit, 0)}  (${D.nMit} bin, ${fmtN(pct, 1)}%)`, true);
  g += line(xR0, fy + 32, COL.hour, `ost. 1 h (cienki pasek)  suma ${fmtN(D.sumH, 0)}`);
  g += line(xH0, fy, COL.today, `ost. 1 h bez ost. M5 – niezmitygowane  suma ${fmtN(D.sumUunm, 0)}  (${D.nUnm3} bin)`);
  g += line(xH0, fy + 16, '#D5DAE0', `zmitygowane późn. M5 w ost. 1 h  suma ${fmtN(D.sumUmit, 0)}  (${D.nMit3} bin, ${fmtN(pct3, 1)}%)`, true);
  g += line(xH0, fy + 32, COL.hour, `ost. M5 (cienki pasek)  ${D.tM5}  suma ${fmtN(D.sumM, 0)}`);
  g += `<text x="${xL0}" y="${fy + 70}" font-size="10.5" fill="${mut}" font-family="IBM Plex Sans,sans-serif">Zakres ost. 1 h (M5 high/low): ${lhLo != null ? fmtP(lhLo) : '–'} – ${lhHi != null ? fmtP(lhHi) : '–'} · zakres ost. M5 ${D.tM5}: ${m5Lo != null ? fmtP(m5Lo) : '–'} – ${m5Hi != null ? fmtP(m5Hi) : '–'} · mitygacja: każda późniejsza M5 w ost. 1 h · krok bin ${fmtN(st, st < 1 ? 2 : 0)} · POC ${D.poc != null ? fmtP(D.poc) : '–'}  VAH ${D.vah != null ? fmtP(D.vah) : '–'}  VAL ${D.val != null ? fmtP(D.val) : '–'}</text>`;

  $('p2WinB').innerHTML = `<svg id="p2svg" viewBox="0 0 ${W} ${Hgt}" width="100%" style="display:block;max-height:min(680px,70vh);cursor:crosshair" role="img" aria-label="Trzy panele profilu niezmitygowanego, ost. 1 h zmitygowana późniejszymi M5">${g}<g id="p2sel" pointer-events="none"></g><g id="p2xh" pointer-events="none"></g></svg><p class="note">${D.caveat}</p>`;
  window._P2_DAF = { t0: D.t0, t1: D.t1, tM5: D.tM5, lhLo, lhHi, m5Lo, m5Hi, st, sumE: D.sumE, sumEmit: D.sumEmit, sumEunm: D.sumEunm, sumH: D.sumH, sumG: D.sumG, sumT: D.sumT, sumU: D.sumU, sumM: D.sumM, sumUmit: D.sumUmit, sumUunm: D.sumUunm, nMit: D.nMit, nUnm: D.nUnm, nMit3: D.nMit3, nUnm3: D.nUnm3, nHour: D.nHour, price: D.price, poc: D.poc, day: D.day, lo, hi, fullLo: D.fullLo, fullHi: D.fullHi };
  window.P2XH = { W, Hgt, xL0, xR0, xH0, paneW, pane3W: paneW, y0, ph, lo, hi, st, G, T, E, Hmap: H, U, M, UmitMap: D.UmitMap, UunmMap: D.UunmMap, UhitT: D.UhitT, fmtP, fmtN, pr, axisW, lhLo, lhHi, m5Lo, m5Hi, tM5: D.tM5 };

  if ($('p2Zr')) $('p2Zr').disabled = !p2IsZoomed();
  if ($('p2Zs')) $('p2Zs').checked = P2Z.scaleView !== false;
  if ($('p2Zrng')) $('p2Zrng').textContent = p2IsZoomed() ? `${fmtP(lo)} – ${fmtP(hi)}` : 'pełny zakres';
}

function p2Bind() {
  const box = $('p2WinB'); if (!box || box.dataset.xhBound) return; box.dataset.xhBound = '1';
  const offXh = () => { const g = $('p2xh'); if (g && !P2Z.drag) g.innerHTML = ''; };
  const hit = (P, X) => {
    if (!P || !X) return {};
    const {xL0, xR0, xH0, paneW, y0, ph, W, pr, axisW} = X;
    const inY = P.y >= y0 - 2 && P.y <= y0 + ph + 2;
    return {
      inY,
      inL: inY && P.x >= xL0 && P.x <= xL0 + paneW,
      inR: inY && P.x >= xR0 && P.x <= xR0 + paneW,
      in3: inY && P.x >= xH0 && P.x <= xH0 + paneW,
      inAx: inY && P.x >= W - pr - axisW && P.x <= W - pr + 8
    };
  };
  const moveXh = e => {
    if (P2Z.drag) return;
    const X = window.P2XH, sv = e.target.closest && e.target.closest('#p2svg'); if (!X || !sv) { offXh(); return; }
    const P = p2SvgPoint(sv, e); if (!P) return;
    const Ht = hit(P, X);
    if (!(Ht.inL || Ht.inR || Ht.in3 || Ht.inAx)) { offXh(); return; }
    const {xL0, xR0, xH0, paneW, y0, ph, lo, hi, st, W, pr, axisW} = X;
    const p = hi - (P.y - y0) / ph * (hi - lo), Y = Math.max(y0, Math.min(y0 + ph, P.y));
    const k = Math.floor(p / st + 1e-9) * st, gv = X.G[k] || 0, tv = X.T[k] || 0, ev = X.E[k] || 0, hv = X.Hmap[k] || 0, uv = (X.U && X.U[k]) || 0, mv = (X.M && X.M[k]) || 0;
    const mit = X.lhLo != null && X.lhHi != null && k <= X.lhHi && k + st > X.lhLo;
    const um = (X.UmitMap && X.UmitMap[k]) || 0, uu = (X.UunmMap && X.UunmMap[k]) || 0;
    const hitT = X.UhitT && X.UhitT[k];
    const mit3 = um > 0;
    const lab = X.fmtP(p), ink = 'var(--ewr)', pan = '#fff';
    let vol = `lewy poprz. ${X.fmtN(gv, 0)} + dziś ${X.fmtN(tv, 0)}`;
    if (hv) vol += ` · 1 h ${X.fmtN(hv, 0)}`;
    vol += ` · śr. ${X.fmtN(ev, 0)}${mit ? ' (zmityg.)' : ' (niezmityg.)'}`;
    vol += ` · 1h ${X.fmtN(uv, 0)}`;
    if (uv) vol += (uu && um) ? ` (${X.fmtN(uu, 0)} niezmityg. / ${X.fmtN(um, 0)} zmityg. późn. M5)` : (um ? ' (zmityg. późn. M5)' : ' (niezmityg.)');
    if (hitT) vol += ` · 1. mityg. ${hitT}`;
    if (mv) vol += ` · ost. M5 ${X.fmtN(mv, 0)}`;
    const wl = Math.max(axisW - 4, lab.length * 6.6 + 10), bx = W - pr - axisW + (axisW - wl) / 2;
    const vw = Math.min(560, vol.length * 6.2 + 12);
    const vx = Math.max(xL0, Math.min(xH0 + paneW - vw, (Ht.in3 ? xH0 : (Ht.inR ? xR0 : xL0)) + 8));
    const vy = Y + 20 > y0 + ph - 4 ? Y - 22 : Y + 10;
    if ($('p2xh')) $('p2xh').innerHTML = `<line x1="${xL0}" x2="${xL0 + paneW}" y1="${Y}" y2="${Y}" stroke="${ink}" stroke-width="1" stroke-dasharray="3 2"/>`
      + `<line x1="${xR0}" x2="${xR0 + paneW}" y1="${Y}" y2="${Y}" stroke="${ink}" stroke-width="1" stroke-dasharray="3 2"/>`
      + `<line x1="${xH0}" x2="${xH0 + paneW}" y1="${Y}" y2="${Y}" stroke="${ink}" stroke-width="1" stroke-dasharray="3 2"/>`
      + `<rect x="${bx}" y="${Y - 8}" width="${wl}" height="16" rx="3" fill="${ink}"/><text x="${bx + wl / 2}" y="${Y + 4}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${pan}" font-family="var(--mono, monospace)">${lab}</text>`
      + `<rect x="${vx}" y="${vy}" width="${vw}" height="16" rx="3" fill="${ink}"/><text x="${vx + vw / 2}" y="${vy + 12}" text-anchor="middle" font-size="10" font-weight="700" fill="${pan}" font-family="var(--mono, monospace)">${vol}</text>`;
  };
  const inPlot = (P, X) => {
    const Ht = hit(P, X);
    return !!(Ht.inL || Ht.inR || Ht.in3 || Ht.inAx);
  };
  const onWheel = e => {
    const sv = e.target.closest && e.target.closest('#p2svg'); if (!sv || !P2DATA) return;
    const P = p2SvgPoint(sv, e), X = window.P2XH; if (!inPlot(P, X)) return;
    e.preventDefault();
    const price = p2PriceFromY(P.y); if (price == null) return;
    p2ZoomAt(price, e.deltaY > 0 ? 1.18 : 1 / 1.18);
  };
  const onDown = e => {
    if (e.button != null && e.button !== 0) return;
    const sv = e.target.closest && e.target.closest('#p2svg'); if (!sv || !P2DATA) return;
    const P = p2SvgPoint(sv, e), X = window.P2XH; if (!inPlot(P, X)) return;
    const price = p2PriceFromY(Math.max(X.y0, Math.min(X.y0 + X.ph, P.y)));
    const onAx = P.x >= X.W - X.pr - X.axisW;
    if (!P2Z.ptrs) P2Z.ptrs = new Map();
    P2Z.ptrs.set(e.pointerId, {y: P.y, p: price});
    if (P2Z.ptrs.size === 2) {
      const arr = [...P2Z.ptrs.values()];
      P2Z.drag = { typ: 'pinch', y0: Math.abs(arr[0].y - arr[1].y), span: p2Vis().hi - p2Vis().lo, mid: (arr[0].p + arr[1].p) / 2 };
      try { box.setPointerCapture(e.pointerId); } catch (err) {}
      return;
    }
    P2Z.drag = { typ: (e.shiftKey || onAx) && p2IsZoomed() ? 'pan' : 'sel', y0: P.y, p0: price, lo0: p2Vis().lo, hi0: p2Vis().hi, moved: false };
    try { box.setPointerCapture(e.pointerId); } catch (err) {}
  };
  const onMove = e => {
    if (!P2Z.drag) { moveXh(e); return; }
    const sv = $('p2svg'); if (!sv) return;
    const P = p2SvgPoint(sv, e), X = window.P2XH; if (!P || !X) return;
    const Y = Math.max(X.y0, Math.min(X.y0 + X.ph, P.y));
    const price = p2PriceFromY(Y);
    if (P2Z.drag.typ === 'pinch') {
      if (P2Z.ptrs && P2Z.ptrs.has(e.pointerId)) P2Z.ptrs.set(e.pointerId, {y: P.y, p: price});
      if (P2Z.ptrs && P2Z.ptrs.size >= 2 && P2Z.drag.y0 > 4) {
        const arr = [...P2Z.ptrs.values()];
        const dy = Math.abs(arr[0].y - arr[1].y);
        const factor = P2Z.drag.y0 / Math.max(4, dy);
        const span = Math.max(p2MinSpan(), Math.min(p2FullSpan(), P2Z.drag.span * factor));
        p2SetView(P2Z.drag.mid - span / 2, P2Z.drag.mid + span / 2);
        paintP2WinSoon();
      }
      return;
    }
    if (Math.abs(Y - P2Z.drag.y0) > 5) P2Z.drag.moved = true;
    if (P2Z.drag.typ === 'pan') {
      const d = P2Z.drag;
      const priceNow = d.hi0 - (Y - X.y0) / X.ph * (d.hi0 - d.lo0);
      p2SetView(d.lo0 + (d.p0 - priceNow), d.hi0 + (d.p0 - priceNow), false);
      paintP2WinSoon();
      return;
    }
    const yA = Math.min(P2Z.drag.y0, Y), yB = Math.max(P2Z.drag.y0, Y);
    if ($('p2sel')) $('p2sel').innerHTML = `<rect x="${X.xL0}" y="${yA}" width="${X.paneW}" height="${Math.max(1, yB - yA)}" fill="var(--ewr)" opacity=".16" stroke="var(--ewr)" stroke-width="1" stroke-dasharray="3 2"/>`
      + `<rect x="${X.xR0}" y="${yA}" width="${X.paneW}" height="${Math.max(1, yB - yA)}" fill="var(--ewr)" opacity=".16" stroke="var(--ewr)" stroke-width="1" stroke-dasharray="3 2"/>`
      + `<rect x="${X.xH0}" y="${yA}" width="${X.pane3W || X.paneW}" height="${Math.max(1, yB - yA)}" fill="var(--ewr)" opacity=".16" stroke="var(--ewr)" stroke-width="1" stroke-dasharray="3 2"/>`;
    if ($('p2xh')) $('p2xh').innerHTML = '';
  };
  const onUp = e => {
    const drag = P2Z.drag;
    if (P2Z.ptrs) P2Z.ptrs.delete(e.pointerId);
    if (!drag) return;
    if (drag.typ === 'pinch') {
      if (!P2Z.ptrs || P2Z.ptrs.size < 2) { P2Z.drag = null; }
      return;
    }
    P2Z.drag = null;
    try { box.releasePointerCapture(e.pointerId); } catch (err) {}
    if (drag.typ === 'sel' && drag.moved) {
      const p0 = drag.p0, sv = $('p2svg'), P = p2SvgPoint(sv, e), p1 = p2PriceFromY(P && window.P2XH ? Math.max(window.P2XH.y0, Math.min(window.P2XH.y0 + window.P2XH.ph, P.y)) : p0);
      const lo = Math.min(p0, p1), hi = Math.max(p0, p1);
      if (hi - lo >= p2MinSpan() * 0.35) { p2SetView(lo, hi); paintP2Win(); }
      else if ($('p2sel')) $('p2sel').innerHTML = '';
    } else if ($('p2sel')) $('p2sel').innerHTML = '';
  };
  const onDbl = e => {
    const sv = e.target.closest && e.target.closest('#p2svg'); if (!sv) return;
    e.preventDefault();
    p2ResetZoom();
  };
  box.addEventListener('pointermove', onMove);
  box.addEventListener('mousemove', e => { if (!P2Z.drag) moveXh(e); });
  box.addEventListener('pointerleave', offXh);
  box.addEventListener('mouseleave', offXh);
  box.addEventListener('wheel', onWheel, {passive: false});
  box.addEventListener('pointerdown', onDown);
  box.addEventListener('pointerup', onUp);
  box.addEventListener('pointercancel', onUp);
  box.addEventListener('dblclick', onDbl);
}

function p2BindToolbar() {
  if (p2BindToolbar.ok) return; p2BindToolbar.ok = 1;
  if ($('p2Zm')) $('p2Zm').onclick = () => p2ZoomCenter(1.25);
  if ($('p2Zp')) $('p2Zp').onclick = () => p2ZoomCenter(1 / 1.25);
  if ($('p2Zr')) $('p2Zr').onclick = () => p2ResetZoom();
  if ($('p2Zs')) $('p2Zs').onchange = e => { P2Z.scaleView = e.target.checked; paintP2Win(); };
}
p2BindToolbar();

// ===== v2.27 (podgląd 11.12.2026): znacznik świeżości feedów + okna NO-TRADE MAKRO =====
// Znacznik w nagłówku (#dafRisk): wiek ostatniej aktualizacji US500 live, opcji, przepływu 0DTE i HVN/LVN; zielony = świeże, pomarańczowy = lekkie opóźnienie,
// czerwony = przeterminowane (w godzinach pracy rutyny live). Baner #dafNoTrade: okno ±10 min wokół publikacji makro wysokiej wagi (imp 3) – trwa / zbliża się.
// Oba elementy są też blokadą w znaczniku stanu (#stat). Wszystko tylko do odczytu, bez zmian w danych i bez nowych zapytań sieciowych.
var DAF_RISK = (function () {
  const CFG = {
    okMin: 17, warnMin: 20,            // wiek ≤ okMin: świeże; ≤ warnMin: opóźnienie; > warnMin: przeterminowane (rutyna live odświeża US500 co 15 min)
    liveFrom: 6 * 60, liveTo: 22 * 60 + 10,   // godziny pracy rutyny live (pn–pt, czas PL, minuty od północy); poza nimi feed nie jest oceniany
    ntBefore: 10, ntAfter: 10,         // okno NO-TRADE wokół publikacji makro (min)
    ntSoon: 30,                        // od ilu minut przed oknem pokazać baner „zbliża się”
    ntChip: 24 * 60,                   // do ilu minut naprzód pokazać w znaczniku czas do najbliższego okna
    ntMinImp: 3,
  };
  const SRC = {};                      // klucz → {t: ms ostatniej aktualizacji danych, note}
  let skew = 0;                        // różnica zegara serwera i przeglądarki (ms), z nagłówka Date
  const nowMs = () => Date.now() + skew + (window.DAF_RISK_OFFSET || 0);
  const plFmt = new Intl.DateTimeFormat('en-US', {timeZone: 'Europe/Warsaw', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short'});
  const plParts = ms => { const o = {}; plFmt.formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; }); return o; };
  const tzOff = ms => { const p = plParts(ms); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000; };
  function plEpoch(d, t) {   // 'RRRR-MM-DD', 'GG:MM' (czas PL) → ms
    const [y, m, dd] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number), g = Date.UTC(y, m - 1, dd, h, mi);
    let r = g - tzOff(g); const o2 = tzOff(r); if (g - o2 !== r) r = g - o2; return r;
  }
  const hm = ms => { const p = plParts(ms); return p.hour + ':' + p.minute; };
  const dmy = ms => { const p = plParts(ms); return p.day + '.' + p.month; };
  const dur = min => { min = Math.max(0, Math.round(min)); if (min < 60) return min + ' min'; const h = Math.floor(min / 60), m = min % 60; return h + ' h' + (m ? ' ' + m + ' min' : ''); };
  const liveHours = ms => { const p = plParts(ms), wd = p.weekday, mm = (+p.hour) * 60 + (+p.minute); return wd !== 'Sat' && wd !== 'Sun' && mm >= CFG.liveFrom && mm <= CFG.liveTo; };
  function note(key, ms, extra) { if (Number.isFinite(ms)) SRC[key] = Object.assign({t: ms}, extra || {}); }
  function noteSkew(dateHdr) { const s = Date.parse(dateHdr); if (Number.isFinite(s)) skew = s - Date.now(); }
  // źródła z pamięci strony: opcje (OPT.gen), HVN/LVN (HVN.asof, tylko gdy okno otwarte i wczytane)
  function collect() {
    const L = [];
    const d = SRC.day; if (d) L.push({k: 'day', n: 'US500 live', crit: true, t: d.t, extra: d.last ? 'ostatnia świeca ' + d.last : ''});
    try { if (typeof OPT !== 'undefined' && OPT && OPT.gen) L.push({k: 'opt', n: 'opcje', crit: true, t: Date.parse(OPT.gen)}); } catch (e) {}
    const f = SRC.flow; if (f) L.push({k: 'flow', n: 'przepływ 0DTE', crit: false, t: f.t, extra: f.snap ? 'ostatni zrzut ' + f.snap + ' PL' : ''});
    try { if (typeof HVN !== 'undefined' && HVN && HVN.asof && S.hvw) L.push({k: 'hvn', n: 'HVN/LVN', crit: false, t: Date.parse(HVN.asof)}); } catch (e) {}
    return L;
  }
  function evalFeeds(now) {
    const live = liveHours(now), out = collect().map(s => { const age = (now - s.t) / 60000; let st = 'ok'; if (!live) st = 'off'; else if (age > CFG.warnMin) st = s.crit ? 'bad' : 'warn'; else if (age > CFG.okMin) st = 'warn'; return Object.assign(s, {age, st}); });
    const worst = out.some(s => s.st === 'bad') ? 'bad' : out.some(s => s.st === 'warn') ? 'warn' : out.length ? (live ? 'ok' : 'off') : 'none';
    return {list: out, worst, live};
  }
  function macroEvents() {
    if (typeof MAKRO === 'undefined' || !MAKRO || !MAKRO.ev) return null;
    return MAKRO.ev.filter(m => m.imp >= CFG.ntMinImp && m.d && m.t).map(m => ({m, t: plEpoch(m.d, m.t)})).filter(x => Number.isFinite(x.t)).sort((a, b) => a.t - b.t);
  }
  function evalMacro(now) {
    const ev = macroEvents(); if (ev === null) return {st: 'load'};
    const wins = [];   // łączymy nakładające się okna
    ev.forEach(x => { const a = x.t - CFG.ntBefore * 60000, b = x.t + CFG.ntAfter * 60000, w = wins[wins.length - 1]; if (w && a <= w.b) { w.b = Math.max(w.b, b); w.ev.push(x); } else wins.push({a, b, ev: [x]}); });
    const cur = wins.find(w => now >= w.a && now <= w.b), nxt = wins.find(w => w.a > now);
    const last = ev.length ? ev[ev.length - 1].t : 0;
    const outdated = !nxt && (!last || last < now);   // brak jakiegokolwiek przyszłego wydarzenia w kalendarzu
    const names = w => w.ev.map(x => `${x.m.nm} ${x.m.t}`).join(' · ');
    if (cur) return {st: 'now', w: cur, names: names(cur), left: (cur.b - now) / 60000, next: nxt};
    if (nxt && (nxt.a - now) / 60000 <= CFG.ntSoon) return {st: 'soon', w: nxt, names: names(nxt), in: (nxt.a - now) / 60000};
    return {st: 'idle', next: nxt, names: nxt ? names(nxt) : '', in: nxt ? (nxt.a - now) / 60000 : null, outdated, lastDate: last ? dmy(last) : null};
  }
  // blokady do znacznika stanu #stat (tekst), tylko dla US500 i bieżącej sesji
  function blocks() {
    const b = []; try {
      if (typeof INST === 'undefined' || INST !== 'US500') return b;
      const now = nowMs(), mac = evalMacro(now); if (mac.st === 'now') b.push(`NO-TRADE MAKRO do ${hm(mac.w.b)}`); else if (mac.st === 'soon') b.push(`NO-TRADE MAKRO za ${Math.round(mac.in)} min`);
      const f = evalFeeds(now); const cur = typeof DATA !== 'undefined' && S.day && Object.keys(DATA).sort().pop() === S.day;
      if (cur) f.list.filter(s => s.st === 'bad').forEach(s => b.push(`feed ${s.n} przeterminowany (${Math.round(s.age)} min)`));
    } catch (e) {} return b;
  }
  const CSS = `.dafrisk{display:inline-flex;gap:6px;align-items:baseline;flex-wrap:wrap;font-size:12px}
.dafrisk .dr{display:inline-flex;gap:5px;align-items:baseline;padding:2px 9px;border-radius:999px;border:1px solid var(--mut);color:var(--ink);white-space:nowrap;cursor:help}
.dafrisk .dr i{width:8px;height:8px;border-radius:50%;background:var(--mut);display:inline-block;align-self:center}
.dafrisk .dr.ok{border-color:#2e9e5b;background:color-mix(in srgb,#2e9e5b 12%,transparent)}.dafrisk .dr.ok i{background:#2e9e5b}
.dafrisk .dr.warn{border-color:#e08a00;background:color-mix(in srgb,#e08a00 16%,transparent)}.dafrisk .dr.warn i{background:#e08a00}
.dafrisk .dr.bad{border-color:#d1322f;background:color-mix(in srgb,#d1322f 16%,transparent);font-weight:600}.dafrisk .dr.bad i{background:#d1322f}
.dafrisk .dr.off,.dafrisk .dr.idle{color:var(--mut)}
.dafrisk .dr.mnow{border-color:#d1322f;background:color-mix(in srgb,#d1322f 18%,transparent);font-weight:700}
.dafrisk .dr.msoon{border-color:#e08a00;background:color-mix(in srgb,#e08a00 16%,transparent);font-weight:600}
.dafwarn{display:block;margin:0 0 10px;padding:7px 12px;border-radius:8px;font-size:13px;line-height:1.35;border:1px solid}
.dafwarn b{letter-spacing:.04em}.dafwarn.bad,.dafwarn.nt-now{border-color:#d1322f;background:color-mix(in srgb,#d1322f 14%,transparent)}
.dafwarn.nt-soon,.dafwarn.warn{border-color:#e08a00;background:color-mix(in srgb,#e08a00 14%,transparent)}`;
  function ensureDom() {
    if (!document.getElementById('dafRiskCss')) { const st = document.createElement('style'); st.id = 'dafRiskCss'; st.textContent = CSS; document.head.appendChild(st); }
    let badge = document.getElementById('dafRisk');
    if (!badge) { const src = document.getElementById('src'), hd = document.querySelector('header'); badge = document.createElement('span'); badge.id = 'dafRisk'; badge.className = 'dafrisk'; badge.setAttribute('role', 'status');
      if (src && src.parentNode) src.parentNode.insertBefore(badge, src.nextSibling); else if (hd) hd.appendChild(badge); }
    let ban = document.getElementById('dafBanner');
    if (!ban) { const hd = document.querySelector('header'); ban = document.createElement('div'); ban.id = 'dafBanner'; ban.hidden = true; ban.setAttribute('role', 'alert'); if (hd && hd.parentNode) hd.parentNode.insertBefore(ban, hd.nextSibling); }
    return {badge, ban};
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  let lastHtml = '';
  function paint() {
    try {
      if (typeof mkLoad === 'function') mkLoad();
      const now = nowMs(), {badge, ban} = ensureDom(), F = evalFeeds(now), M = evalMacro(now), chips = [];
      const worstList = F.list.slice().sort((a, b) => ({bad: 0, warn: 1, ok: 2, off: 3}[a.st] - {bad: 0, warn: 1, ok: 2, off: 3}[b.st]));
      if (!F.list.length) chips.push('<span class="dr off" title="Brak jeszcze odczytu czasu aktualizacji feedów."><i></i>feed: czekam na dane</span>');
      else {
        const tip = F.list.map(s => `${s.n}: ${dur(s.age)} temu (${hm(s.t)} PL)${s.extra ? ' · ' + s.extra : ''}`).join('\n') + (F.live ? '' : '\nPoza godzinami pracy rutyny live (pn–pt 6:00–22:00 PL) wiek nie jest oceniany.') + `\nPróg: świeże ≤ ${CFG.okMin} min, opóźnienie ≤ ${CFG.warnMin} min, powyżej – przeterminowane (rutyna live odświeża co 15 min).`;
        const main = F.worst === 'off' ? 'poza sesją' : F.worst === 'ok' ? 'świeże' : F.worst === 'warn' ? 'opóźnienie' : 'PRZETERMINOWANY';
        const short = worstList.slice(0, 4).map(s => `${s.n.replace('przepływ 0DTE', 'flow').replace('US500 live', 'US500')} ${Math.round(s.age)} min`).join(' · ');
        if (F.worst === 'off') { const d0 = F.list.find(s => s.k === 'day') || F.list[0]; chips.push(`<span class="dr off" title="${esc(tip)}"><b>FEED</b> poza sesją · ostatnia aktualizacja ${esc(d0.n)} ${hm(d0.t)} PL (${dmy(d0.t)})</span>`); }
      else chips.push(`<span class="dr ${F.worst}" title="${esc(tip)}"><i></i><b>FEED</b> ${main} · ${esc(F.worst === 'ok' ? short : worstList.filter(s => s.st !== 'ok').slice(0, 3).map(s => `${s.n.replace('przepływ 0DTE', 'flow').replace('US500 live', 'US500')} ${Math.round(s.age)} min`).join(' · ') || short)}</span>`);
      }
      if (M.st === 'now') chips.push(`<span class="dr mnow" title="${esc('Okno ±' + CFG.ntBefore + ' min wokół publikacji makro wysokiej wagi: ' + M.names)}"><i></i>NO-TRADE MAKRO · do ${hm(M.w.b)}</span>`);
      else if (M.st === 'soon') chips.push(`<span class="dr msoon" title="${esc(M.names)}"><i></i>NO-TRADE MAKRO za ${Math.round(M.in)} min</span>`);
      else if (M.st === 'idle' && M.next && M.in <= CFG.ntChip) chips.push(`<span class="dr idle" title="${esc('Najbliższe okno NO-TRADE: ' + dmy(M.next.a) + ' ' + hm(M.next.a) + '–' + hm(M.next.b) + ' PL · ' + M.names)}">najbliższe NO-TRADE za ${dur(M.in)}</span>`);
      else if (M.st === 'idle' && M.outdated) chips.push(`<span class="dr warn" title="Kalendarz makro (data/makro.json) nie ma przyszłych publikacji wysokiej wagi${M.lastDate ? ' – ostatnia: ' + M.lastDate : ''}. Okna NO-TRADE nie działają, dopóki kalendarz nie zostanie uzupełniony."><i></i>kalendarz makro nieaktualny${M.lastDate ? ' (do ' + M.lastDate + ')' : ''}</span>`);
      const h = chips.join(''); if (h !== lastHtml) { badge.innerHTML = h; lastHtml = h; }
      // baner
      let bh = '', bc = '';
      if (M.st === 'now') { bc = 'dafwarn nt-now'; bh = `⛔ <b>NO-TRADE MAKRO</b> – trwa okno ±${CFG.ntBefore} min wokół publikacji: ${esc(M.names)}. Do końca okna ${dur(M.left)} (${hm(M.w.a)}–${hm(M.w.b)} PL).${M.next ? ' Kolejne okno za ' + dur((M.next.a - now) / 60000) + '.' : ''}`; }
      else if (M.st === 'soon') { bc = 'dafwarn nt-soon'; bh = `⚠ <b>NO-TRADE MAKRO za ${dur(M.in)}</b> – okno ${hm(M.w.a)}–${hm(M.w.b)} PL (publikacja: ${esc(M.names)}). Nowych sygnałów nie otwieraj.`; }
      else if (F.worst === 'bad') { const bad = F.list.filter(s => s.st === 'bad'); bc = 'dafwarn bad'; bh = `⛔ <b>DANE PRZETERMINOWANE</b> – ${bad.map(s => `${esc(s.n)}: ${dur(s.age)} bez aktualizacji (ostatnia ${hm(s.t)} PL)`).join('; ')}. Sygnały na tym widoku są zablokowane, dopóki feed się nie odświeży.`; }
      const key = bc + '|' + bh;
      if (ban._k !== key) { ban._k = key; ban.className = bc; ban.innerHTML = bh; ban.hidden = !bh; }
    } catch (e) { try { console.warn('DAF_RISK', e); } catch (_) {} }
  }
  setInterval(paint, 10000);
  document.addEventListener('visibilitychange', paint);
  if (document.readyState === 'complete') setTimeout(paint, 300); else addEventListener('load', () => setTimeout(paint, 300), {once: true});
  return {CFG, SRC, note, noteSkew, paint, blocks, evalFeeds, evalMacro, plEpoch, nowMs};
})();
