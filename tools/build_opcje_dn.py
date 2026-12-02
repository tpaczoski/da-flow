"""Okno opcji SPX jak w DN v1.9.2 (Expected Move | Profil strike'ów | Mapa tygodnia | Struktura terminowa | Skew | P/C | zmiany) jako osobna strona
opcje_dn.html, osadzana w DA Flow w ramce (iframe) – kod DN działa bez zmian, w swojej przestrzeni nazw.
Dane: out/mid/mid_data.json → optd (em, opt5, tfp, migawki dnia z danych DN). Hash strony: #day=RRRR-MM-DD&p=cena&t=HH:MM&theme=light|dark
Użycie: python3 tools/build_opcje_dn.py   (po: python3 /home/claude/intraday_v1/tools/build_mid.py --export)"""
import json, re
DN = '/home/claude/intraday_v1'
dn = open(f'{DN}/template/raport_godzinowy_v1_3.template.html', encoding='utf-8').read()
mid = open(f'{DN}/template/navigator_mid.template.html', encoding='utf-8').read()
def cut(a, b, src):
    i = src.index(a); j = src.index(b, i) + len(b); return src[i:j]
STYLE = cut('<style>', '</style>', mid)
EMCSS = cut('<style id="em-css">', '</style>', dn)
EMWIN = cut('<aside class="daw emw" id="emw"', '</aside>', dn).replace(' id="emw" hidden ', ' id="emw" ', 1)
EMJS = cut('<script id="em-js">', '</script>', dn)
O5JS = cut('<script id="o5-js">', '</script>', dn)
# 24.11: data łańcucha zamiast wpisanej na sztywno „23.10” (wolumen / OI z sesji wyceny łańcucha); „zamknięcie piątku” → „zamknięcie”
O5JS = O5JS.replace("['vol','Wolumen 23.10']", "['vol','Wolumen '+(window.O5D||'')]").replace("`Wolumen 23.10 · ${s.lab}", "`Wolumen ${window.O5D||''} · ${s.lab}")
O5JS = O5JS.replace("Wolumen = sesja 23.10 (dla danej serii), OI = stan po rozliczeniu 23.10", "Wolumen = sesja ${window.O5D||''} (dla danej serii), OI = stan po rozliczeniu ${window.O5D||''}")
O5JS = O5JS.replace("(wycena na zamknięcie piątku)", "(wycena na zamknięcie)")
_d = "g+=`<text x=\"${X[0]+w}\" y=\"${y(pc)-3}\" text-anchor=\"end\""
assert _d in EMJS
EMJS = EMJS.replace(_d, "g+=`<text x=\"${X[0]+w*(OH?.74:1)}\" y=\"${y(pc)-3}\" text-anchor=\"end\"", 1)
# v2.5 (DA Flow): świeca dzienna OHLC (doba od 23:00 do świecy widoku, z DA Flow → window.DAF.ohlc) między profilem DA a wolumenem opcji
_a = "let lo=Math.min(r0.lo,s.price,...(P.length?P:[s.price])),hi=Math.max(r0.hi,s.price,...(P.length?P:[s.price]));"
assert _a in EMJS
EMJS = EMJS.replace(_a, "const OH=(window.DAF||{}).ohlc;" + _a + "if(OH){lo=Math.min(lo,OH.l);hi=Math.max(hi,OH.h)}", 1)
_b = "fill=\"${p===pc?col.gold:col.navy}\" fill-opacity=\"${p===pc?.95:.45}\"><title>${fmt(p,dc)} · wolumen ${fmt(pv[p],0)}</title></rect>`});"
assert _b in EMJS
EMJS = EMJS.replace("width=\"${Math.max(1,pv[p]/vm*w)}\" height=\"${bh}\" " + _b, "width=\"${Math.max(1,pv[p]/vm*w*(OH?.74:1))}\" height=\"${bh}\" " + _b, 1)
_c = " // 2) i 3) opcje – motylkowo"
assert _c in EMJS
EMJS = EMJS.replace(_c, r""" // v2.5 świeca dzienna OHLC (DA Flow): knot H–L, korpus O–C, między profilem DA a wolumenem opcji
 if(OH){const cx=X[0]+w*.88,cw=Math.min(22,w*.14),up=OH.c>=OH.o,cc=up?col.up:col.dn,yb=y(Math.max(OH.o,OH.c)),ye=y(Math.min(OH.o,OH.c));
  g+=`<g><title>Doba ${OH.t0}–${OH.t1} PL: O ${fmt(OH.o,dc)} · H ${fmt(OH.h,dc)} · L ${fmt(OH.l,dc)} · C ${fmt(OH.c,dc)}</title><line x1="${cx}" x2="${cx}" y1="${y(OH.h)}" y2="${y(OH.l)}" stroke="${cc}" stroke-width="2"/><rect x="${cx-cw/2}" y="${yb}" width="${cw}" height="${Math.max(2,ye-yb)}" rx="2" fill="${cc}" fill-opacity=".85"/>`
   +`<text x="${cx}" y="${y(OH.h)-5}" text-anchor="middle" font-size="9.5" fill="${col.mut}" ${FM}>H ${fmt(OH.h,0)}</text><text x="${cx}" y="${y(OH.l)+12}" text-anchor="middle" font-size="9.5" fill="${col.mut}" ${FM}>L ${fmt(OH.l,0)}</text>`
   +`<text x="${cx-cw/2-3}" y="${y(OH.o)+3}" text-anchor="end" font-size="9" fill="${col.mut}" ${FM}>O</text><text x="${cx+cw/2+3}" y="${y(OH.c)+3}" font-size="9" font-weight="700" fill="${cc}" ${FM}>C</text>`
   +`<text x="${cx}" y="${pt-4}" text-anchor="middle" font-size="10" font-weight="600" fill="${col.ink}" ${F}>doba</text></g>`}
""" + _c, 1)
OPTD = json.load(open(f'{DN}/out/mid/mid_data.json', encoding='utf-8')).get('optd', {})
html = f"""<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Opcje SPX (DN)</title>
{STYLE}
<style>body{{padding:6px 10px 16px;background:var(--panel)}}#optmsg{{font-size:13px;color:var(--muted);padding:10px 2px}}.o5m{{display:none!important}}</style>
{EMCSS}</head><body>
<button id="emopen" hidden></button><div id="optmsg" hidden></div><div id="optwin">{EMWIN}</div>
<script>
const $ = id => document.getElementById(id);
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const fmt = (v, d = 1) => v == null || isNaN(v) ? '–' : Number(v).toLocaleString('pl-PL', {{minimumFractionDigits: d, maximumFractionDigits: d}});
const OPTD = {json.dumps(OPTD, ensure_ascii=False, separators=(',', ':'), default=float)};
let idx = 0, OPTSEL = null;
function dec() {{ return 1; }}
function D() {{ return OPTSEL || {{snaps: [{{cut: '', price: 0}}], em: null, opt5: null, tfp: []}}; }}
</script>
{EMJS}
{O5JS}
<script>
// stan z DA Flow (hash): dzień sesji, cena i godzina ostatniej świecy widoku, motyw
function boot() {{
  const S0 = window.DAF || {{}}, H = new URLSearchParams(location.hash.slice(1)), day = S0.day || H.get('day') || '', p = parseFloat(S0.p ?? H.get('p')), t = S0.t || H.get('t') || '', th = S0.theme || H.get('theme');
  if (th === 'light' || th === 'dark') document.documentElement.setAttribute('data-theme', th); else document.documentElement.removeAttribute('data-theme');
  const nx = Object.keys(OPTD).filter(k => k > day).sort()[0], aft = !!(nx && t >= '21:55'), dd = aft ? nx : day;   // 24.11: po zamknięciu sesji (świeca od 21:55 – ostatnia M5 sesji kasowej) – łańcuch z dzisiejszego zamknięcia, czyli dane na następną sesję
  const ks = Object.keys(OPTD).filter(k => k <= dd).sort(), ke = ks.filter(k => OPTD[k].em).pop(), ko = ks.filter(k => OPTD[k].opt5).pop();
  {{ const o5 = ko ? OPTD[ko].opt5 : null, a = o5 && o5.asof; window.O5D = a ? a.slice(8, 10) + '.' + a.slice(5, 7) : ''; }}
  if (!ke && !ko) {{ $('optwin').hidden = true; $('optmsg').hidden = false; $('optmsg').textContent = 'Brak danych łańcucha SPX z DN do ' + day.split('-').reverse().join('.') + '. Dane DN mamy od: ' + Object.keys(OPTD).sort().map(k => k.slice(8) + '.' + k.slice(5, 7)).join(', ') + '.'; return; }}
  $('optwin').hidden = false; $('optmsg').hidden = true;
  const b = OPTD[ke || ko];
  OPTSEL = {{em: ke ? OPTD[ke].em : null, opt5: ko ? OPTD[ko].opt5 : null, tfp: (ke === day ? b.tfp : []) || [], snaps: [{{cut: t, price: isFinite(p) ? p : (b.snaps && b.snaps.length ? b.snaps[b.snaps.length - 1].price : 0)}}], date: ke || ko}};
  idx = 0;
  // v2.5: profil wolumenu DA z DA Flow (dzień do ostatniej świecy widoku) – jeden wpis „godzinowy” zamknięty przed migawką
  // v2.5: EM 1 DTE z DS DA Flow (to samo co plan sesji i migracja EM/ATR) – nadpisuje wiersz 1 DTE, gdy źródła się różnią
  if (S0.em1 && OPTSEL.em && OPTSEL.em.rows) {{ const X = S0.em1; let ch = false;
    OPTSEL.em = Object.assign({{}}, OPTSEL.em, {{rows: OPTSEL.em.rows.map((r, i) => {{ if (r.dte !== 1 && !(i === 0 && r.dte <= 1)) return r; if (Math.abs(r.em - X.em) < .5 && Math.abs(r.ref - X.ctr) < .5 && r.exp === (X.exp ? X.exp.slice(8) + '.' + X.exp.slice(5, 7) : r.exp)) return r; ch = true;
      const dm = k => k ? k.slice(8) + '.' + k.slice(5, 7) : ''; return Object.assign({{}}, r, {{em: +X.em.toFixed(1), straddle: X.em, ref: +X.ctr.toFixed(1), lo: +(X.ctr - X.em).toFixed(1), hi: +(X.ctr + X.em).toFixed(1), pct: +(X.em / X.ctr * 100).toFixed(2), dte: 1, lab: 'z zamknięcia ' + dm(X.od), exp: dm(X.exp), asof: dm(X.od) + ' 22:00'}}); }})}});
    if (ch) OPTSEL.em.src = (OPTSEL.em.src || '') + ' · EM 1 DTE z DA Flow: ' + X.src; }}
  if (S0.prof && S0.prof.length) {{ OPTSEL.tfp = [{{h: '23', rows: S0.prof}}]; OPTSEL.snaps = [{{cut: '00:00', price: OPTSEL.snaps[0].price}}, OPTSEL.snaps[0]]; idx = 1; }}
  try {{ EM_DOM(); if (window.EM_PROF) EM_PROF(); if (window.O5_UPD) O5_UPD(); }} catch (e) {{ console.warn('okno opcji', e); }}
  if (aft) {{ const s = $('emsub'); if (s) s.textContent += ` · po zamknięciu: łańcuch z dzisiejszego zamknięcia – dane na sesję ${{nx.split('-').reverse().join('.')}}`; }}
  else if (ke !== day || ko !== day) {{ const s = $('emsub'); if (s) s.textContent += ` · dane DN z ${{(ke || ko).split('-').reverse().join('.')}} (ostatnie dostępne do wybranej sesji)`; }}
}}
window.boot = boot; addEventListener('hashchange', boot); boot();
</script></body></html>"""
open('/home/claude/fpweb/opcje_dn.html', 'w', encoding='utf-8').write(html)
print('opcje_dn.html', len(html) // 1024, 'kB; dni:', sorted(OPTD))
