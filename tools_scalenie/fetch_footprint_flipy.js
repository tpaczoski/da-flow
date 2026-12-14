// DA Flow – footprint ttechou dla karty „Flipy” (PODGLĄD, nieuruchamiane w rutynie). Uruchamiać W ZALOGOWANEJ karcie ttechou.com
// (ta sama karta i ten sam sposób co fetch_oe_0dte_live.js: CDP Runtime.evaluate, awaitPromise:true). Bez haseł i cookies w kodzie – używa sesji karty.
// Pobiera /opcje-priv/api/options/footprint/<data ET> (pod koniec sesji ~6,5 MB) i KOMPAKTUJE w przeglądarce do formatu fp1
// ({fmt:'fp1', date, fetched, K:[strike], m:[[czas UTC, cena SPX, [acc call per K], [acc put per K]]]}, ~0,3–0,5 MB), potem pobiera plik footprint_<data>.json.
// Docelowo na boksie: /workspace/raporty/theta_hist/api_raw_live/footprint_<data>.json  → gen_flipy.py.
(async () => {
  const np = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date()).reduce((a, p) => (a[p.type] = p.value, a), {});
  const date = window.__FP_DATE || (np.year + '-' + np.month + '-' + np.day);
  const r = await fetch('https://ttechou.com/opcje-priv/api/options/footprint/' + date, {credentials: 'include'});
  if (r.status === 401 || r.status === 403) return {date, err: 'NIE ZALOGOWANO (HTTP ' + r.status + ')'};
  if (!r.ok) return {date, err: 'HTTP ' + r.status};
  const J = await r.json(), D = J.data || {}, ts = Object.keys(D).sort();
  if (!ts.length) return {date, err: 'pusty footprint'};
  const K = [...new Set(ts.flatMap(t => Object.keys(D[t].strikeSnapshots || {}).map(Number)))].sort((a, b) => a - b);
  const m = ts.map(t => { const ss = D[t].strikeSnapshots || {}, g = (k, f) => { const x = ss[String(k)]; return x && x.accumulatedVolume > 0 ? x[f] : 0; };
    return [t, D[t].price, K.map(k => g(k, 'accumulatedCallVolume')), K.map(k => g(k, 'accumulatedPutVolume'))]; });
  const out = {fmt: 'fp1', date, fetched: new Date().toISOString(), K, m}, s = JSON.stringify(out);
  window.__FP_FLIPY = {date, n: m.length, last: ts[ts.length - 1], bytes: s.length};
  if (!window.__FP_NO_DOWNLOAD) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], {type: 'application/json'})); a.download = 'footprint_' + date + '.json'; document.body.appendChild(a); a.click(); a.remove(); }
  return window.__FP_FLIPY;
})();
