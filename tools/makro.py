"""Kalendarz makro dla DA Flow → data/makro.json (czas polski). Źródła: harmonogramy BLS, BEA, Fed, ECB, BoE, BoJ, ISM (sprawdzone 08.11.2026).
imp: 3 = wysoki wpływ, 2 = średni. Docelowo plik dostarcza zespół danych (ten sam format)."""
import json
from datetime import datetime, date, timedelta
from zoneinfo import ZoneInfo
ET, PL, LDN, FRA, TYO = (ZoneInfo(z) for z in ('America/New_York', 'Europe/Warsaw', 'Europe/London', 'Europe/Berlin', 'Asia/Tokyo'))
EV = [  # (data, czas lokalny, strefa, kraj, nazwa, imp, źródło)
 ('2026-10-01', '10:00', ET, 'US', 'ISM przemysł (wrz)', 3, 'ISM'),
 ('2026-10-02', '08:30', ET, 'US', 'Raport z rynku pracy NFP (wrz)', 3, 'BLS'),
 ('2026-10-05', '10:00', ET, 'US', 'ISM usługi (wrz)', 2, 'ISM'),
 ('2026-10-06', '08:30', ET, 'US', 'Bilans handlowy (sie)', 2, 'BEA'),
 ('2026-10-14', '08:30', ET, 'US', 'CPI inflacja (wrz)', 3, 'BLS'),
 ('2026-10-15', '08:30', ET, 'US', 'PPI (wrz)', 2, 'BLS'),
 ('2026-10-16', '08:30', ET, 'US', 'Ceny importu i eksportu (wrz)', 2, 'BLS'),
 ('2026-10-28', '14:00', ET, 'US', 'FOMC – decyzja o stopach', 3, 'Fed'),
 ('2026-10-28', '14:30', ET, 'US', 'FOMC – konferencja prasowa', 3, 'Fed'),
 ('2026-10-29', '08:30', ET, 'US', 'PKB Q3 (wstępny)', 3, 'BEA'),
 ('2026-10-29', '08:30', ET, 'US', 'Dochody i wydatki, PCE (wrz)', 3, 'BEA'),
 ('2026-10-29', '14:15', FRA, 'EU', 'EBC – decyzja o stopach', 3, 'ECB'),
 ('2026-10-29', '14:45', FRA, 'EU', 'EBC – konferencja prasowa', 3, 'ECB'),
 ('2026-10-30', '12:00', TYO, 'JP', 'BoJ – decyzja o stopach (godzina orientacyjna)', 3, 'BoJ'),
 ('2026-10-30', '08:30', ET, 'US', 'Indeks kosztów zatrudnienia ECI (Q3)', 2, 'BLS'),
 ('2026-11-02', '10:00', ET, 'US', 'ISM przemysł (paź)', 3, 'ISM'),
 ('2026-11-03', '10:00', ET, 'US', 'JOLTS – wolne miejsca pracy (wrz)', 2, 'BLS'),
 ('2026-11-04', '08:30', ET, 'US', 'Bilans handlowy (wrz)', 2, 'BEA'),
 ('2026-11-04', '10:00', ET, 'US', 'ISM usługi (paź)', 2, 'ISM'),
 ('2026-11-05', '12:00', LDN, 'UK', 'BoE – decyzja o stopach', 3, 'BoE'),
 ('2026-11-05', '08:30', ET, 'US', 'Wydajność i koszty pracy (Q3)', 2, 'BLS'),
 ('2026-11-06', '08:30', ET, 'US', 'Raport z rynku pracy NFP (paź)', 3, 'BLS'),
 ('2026-11-10', '08:30', ET, 'US', 'CPI inflacja (paź)', 3, 'BLS'),
 ('2026-11-13', '08:30', ET, 'US', 'PPI (paź)', 2, 'BLS'),
 ('2026-11-17', '08:30', ET, 'US', 'Ceny importu i eksportu (paź)', 2, 'BLS'),
 ('2026-11-25', '08:30', ET, 'US', 'Dochody i wydatki, PCE (paź)', 3, 'BEA'),
]
d0, d1 = date(2026, 10, 1), date(2026, 11, 30)   # cotygodniowe wnioski o zasiłek: czwartki 8:30 ET (poza Świętem Dziękczynienia)
d = d0
while d <= d1:
    if d.weekday() == 3 and d != date(2026, 11, 26): EV.append((d.isoformat(), '08:30', ET, 'US', 'Wnioski o zasiłek dla bezrobotnych', 2, 'DOL'))
    d += timedelta(days=1)
out = []
for ds, tm, tz, cc, nm, imp, src in EV:
    lt = datetime.fromisoformat(f'{ds}T{tm}').replace(tzinfo=tz).astimezone(PL)
    sess = (lt.date() + timedelta(days=1)) if lt.hour >= 23 else lt.date()   # sesja DA Flow zaczyna się ok. 23:00 dnia poprzedniego
    out.append(dict(sess=sess.isoformat(), d=lt.date().isoformat(), t=lt.strftime('%H:%M'), cc=cc, nm=nm, imp=imp, src=src, loc=f'{tm} {str(tz).split("/")[-1].replace("_", " ")}'))
out.sort(key=lambda e: (e['d'], e['t']))
json.dump(dict(gen='2026-11-08', note='Harmonogramy: BLS, BEA, Fed, ECB, BoE, BoJ, ISM; czas polski', ev=out), open('/home/claude/fpweb/data/makro.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(out), 'zdarzeń'); print([e for e in out if e['sess'] in ('2026-10-28', '2026-10-30', '2026-11-06')])
