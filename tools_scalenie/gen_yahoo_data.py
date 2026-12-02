"""Generuje (publiczne dane Yahoo Finance, bez logowania) pliki pomocnicze dla okien silnika Mio:
 data/ichi.json (dzienne OHLC, ok. 2 lat), data/cta.json (zamknięcia ^GSPC), data/dhist.json (to samo OHLC do drabiny interwałów).
Uwaga: to NIE jest Barchart (źródło Mio) – daty/ceny mogą się minimalnie różnić (rewizje, kontrakty ciągłe)."""
import json, urllib.request, datetime, time
SYM = {'US500':'^GSPC','US100':'^NDX','US30':'^DJI','RTY':'^RUT','SPY':'SPY','QQQ':'QQQ','GOLD':'GC=F','DE40':'^GDAXI','FR40':'^FCHI','EU50':'^STOXX50E','UK100':'^FTSE','J225':'^N225','HK50':'^HSI','VIX':'^VIX',
 'EURUSD':'EURUSD=X','GBPUSD':'GBPUSD=X','AUDUSD':'AUDUSD=X','NZDUSD':'NZDUSD=X','USDJPY':'USDJPY=X','USDCHF':'USDCHF=X','USDCAD':'USDCAD=X','DXY':'DX-Y.NYB','EURGBP':'EURGBP=X','EURCHF':'EURCHF=X','GBPJPY':'GBPJPY=X','AUDJPY':'AUDJPY=X','AUDCAD':'AUDCAD=X','GBPCAD':'GBPCAD=X','NZDJPY':'NZDJPY=X','EURPLN':'EURPLN=X','USDPLN':'USDPLN=X','USDHKD':'USDHKD=X',
 'OIL_CRUDE':'CL=F','SILVER':'SI=F','NATURALGAS':'NG=F','COPPER':'HG=F','BTCUSD':'BTC-USD','ETHUSD':'ETH-USD'}
d = {}; meta = {'sym': {}, 'src': 'Yahoo Finance (publiczne), wygenerowano ' + datetime.date.today().isoformat()}
for inst, s in SYM.items():
    url = 'https://query1.finance.yahoo.com/v8/finance/chart/' + urllib.request.quote(s) + '?range=2y&interval=1d'
    try:
        r = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=25))['chart']['result'][0]
    except Exception as e:
        print('BRAK', inst, s, e); continue
    q = r['indicators']['quote'][0]; rows = []
    for i, t in enumerate(r['timestamp']):
        o, h, l, c = (q[k][i] for k in ('open', 'high', 'low', 'close'))
        if None in (o, h, l, c): continue
        day = datetime.datetime.fromtimestamp(t + r['meta'].get('gmtoffset', 0), datetime.timezone.utc).strftime('%Y-%m-%d')
        rows.append([day, round(o, 5), round(h, 5), round(l, 5), round(c, 5)])
    d[inst] = rows; meta['sym'][inst] = s; print(inst, s, len(rows), rows[0][0], rows[-1][0]); time.sleep(.3)
json.dump({'d': d, 'meta': meta}, open('data/ichi.json', 'w'), separators=(',', ':'))
json.dump({'spx': [[r[0], r[4]] for r in d['US500']], 'src': meta['src']}, open('data/cta.json', 'w'), separators=(',', ':'))
json.dump({k: v for k, v in d.items()}, open('data/dhist.json', 'w'), separators=(',', ':'))
