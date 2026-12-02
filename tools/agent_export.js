// Eksport pakietów dla agenta: node tools/agent_export.js <instrument> <dzień|all> [M5|M15|...] → out/agent/<inst>_<dzień>_<tf>.json
// Wymaga zbudowanej strony (python3 build.py) i serwera: python3 -m http.server 8765 w katalogu fpweb.
const {chromium} = require('playwright'); const fs = require('fs'), path = require('path'), {execSync} = require('child_process');
// wersja kodu w pakiecie: commit gita + czy były niezapisane zmiany (żeby różnicę w wynikach dało się przypisać danym albo kodowi)
const sh = c => { try { return execSync(c, {cwd: path.join(__dirname, '..')}).toString().trim(); } catch (e) { return null; } };
const KOD = {commit: sh('git rev-parse --short HEAD'), zmiany_niezapisane: !!sh('git status --porcelain -- app.js head.html body.html build.py data'), wersja: sh('git describe --tags --always')};
(async () => { const [inst = 'US500', dayArg = 'all', tf = 'M5'] = process.argv.slice(2), out = path.join(__dirname, '..', 'out', 'agent'); fs.mkdirSync(out, {recursive: true});
  const days = dayArg === 'all' ? Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', inst + '.json')))).sort() : [dayArg];
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 1000}});
  for (const d of days) { await p.goto(`http://localhost:8765/footprint_us500.html?d=${d}#inst=${inst}&day=${d}`); await p.waitForTimeout(2500);
    await p.evaluate(() => { const f = document.querySelector('#preset button[data-p=full]'); if (f) f.click(); }); await p.waitForTimeout(1200);
    await p.evaluate(tf => { const bt = document.querySelector(`#tf button[data-v=${tf}]`); if (bt) bt.click(); const all = document.querySelector('#rng button[data-v=all]'); if (all) all.click(); }, tf); await p.waitForTimeout(1500);
    const a = await p.evaluate(() => window.__AGENT); a.kod = KOD; a.dane_hash = sh(`git hash-object data/${inst}.json`); const f = path.join(out, `${inst}_${d}_${tf}.json`); fs.writeFileSync(f, JSON.stringify(a));
    console.log(f, a && a.swiece ? `${a.swiece.length} świec, ${a.zdarzenia.length} zdarzeń, ${a.poziomy.length} poziomów` : JSON.stringify(a)); }
  await b.close(); })();
