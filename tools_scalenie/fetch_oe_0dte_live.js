// DA Flow – przepływ 0DTE na żywo. Uruchamiać W ZALOGOWANEJ karcie ttechou.com (DevTools / CDP Runtime.evaluate, awaitPromise:true).
// Pobiera zrzuty SPX 0DTE co 15 min od 09:30 ET do ostatniego zrzutu starszego niż 20 min (opóźnienie Option Edge ~15 min) i zapisuje
// dokładnie ten sam format co theta_hist/api_raw/day_*.json. Przyrostowo: pomija zrzuty już pobrane (window.__OE_LIVE), więc kolejne
// uruchomienia w tej samej karcie robią 1–2 zapytania (x2: strike-levels + prices). Bez haseł, bez cookies w kodzie – używa sesji karty.
// Użycie: window.__OE_DATE='2026-12-03' (opcjonalnie; domyślnie dziś wg ET) ; wynik: window.__OE_LIVE + plik day_<data>.json (pobranie)
//   Docelowy plik na boksie: /workspace/raporty/theta_hist/api_raw_live/day_<data>.json  (NIE api_raw/ – tam pisze wieczorny potok)
(async () => {
  const B = 'https://ttechou.com/opcje-priv/api/', DELAY_MIN = 20, STEP = 15;
  const nyParts = d => Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'}).formatToParts(d).map(p => [p.type, p.value]));
  const now = new Date(), np = nyParts(now), date = window.__OE_DATE || `${np.year}-${np.month}-${np.day}`;
  const offH = (() => { const [Y, M, D] = date.split('-').map(Number), noon = new Date(Date.UTC(Y, M - 1, D, 17)); const q = nyParts(noon); return 17 - Number(q.hour); })();   // godziny UTC−ET (5 zimą, 4 latem)
  const toUTC = (h, m) => { const [Y, M, D] = date.split('-').map(Number); return new Date(Date.UTC(Y, M - 1, D, h + offH, m)); };
  const TIMES = []; for (let t = 9 * 60 + 30; t <= 15 * 60 + 45; t += STEP) TIMES.push([Math.floor(t / 60), t % 60]);   // 09:30..15:45 ET (15:59 pomijamy – jak generator)
  const keep = (window.__OE_LIVE && window.__OE_LIVE.date === date) ? window.__OE_LIVE : {date, snapshots: []};
  const have = new Set(keep.snapshots.filter(s => s.price != null && s.strikes && s.strikes.length).map(s => s.time_us));
  const out = keep.snapshots.filter(s => have.has(s.time_us)), log = [];
  for (const [h, m] of TIMES) {
    const time_us = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'), dt = toUTC(h, m);
    if (have.has(time_us)) continue;
    if (now - dt < DELAY_MIN * 60000) { log.push(time_us + ' za swieze'); break; }
    const iso = dt.toISOString(), q = encodeURIComponent(iso);
    try {
      const [a, b] = await Promise.all([fetch(B + 'options/strike-levels/latest?forDte0=true&fromDteValue=0&toDteValue=0&dateTime=' + q), fetch(B + 'prices/latest?dateTime=' + q)]);
      if (!a.ok || !b.ok) throw new Error('HTTP ' + a.status + '/' + b.status);
      const L = await a.json(), p = await b.json(), o = x => x ?? 0, price = Number(p.price ?? p.close ?? p.open);
      const strikes = (L.optionStrikeLevels || []).map(l => ({strike: l.strike, call_theta: o(l.callOption?.theta), put_theta: o(l.putOption?.theta), call_oi: o(l.callOption?.oi), put_oi: o(l.putOption?.oi), call_vol: o(l.callOption?.volume), put_vol: o(l.putOption?.volume), call_iv: o(l.callOption?.iv), put_iv: o(l.putOption?.iv)}));
      if (!Number.isFinite(price) || !strikes.length) { log.push(time_us + ' pusty'); continue; }
      out.push({time_us, price, strikes, dateTime: iso}); log.push(time_us + ' ok');
    } catch (e) { log.push(time_us + ' blad ' + e.message); }
    await new Promise(r => setTimeout(r, 80));
  }
  out.sort((x, y) => x.time_us < y.time_us ? -1 : 1);
  const res = {date, snapshots: out, fetched_at: now.toISOString(), snaps: out.length, last: out.length ? out[out.length - 1].time_us : null, log};
  window.__OE_LIVE = res;
  if (!window.__OE_NO_DOWNLOAD) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({date, snapshots: out, fetched_at: res.fetched_at})], {type: 'application/json'})); a.download = 'day_' + date + '.json'; document.body.appendChild(a); a.click(); a.remove(); }
  return {date, snaps: res.snaps, last: res.last, log};
})();
