// Indeks strachu i chciwości ttechou v1 – liczenie w karcie barchart.com (np. /stocks/quotes/$SPX/interactive-chart), wynik → data/fg.json (przez zrzut tekstu).
// 1) pobranie: queryeod.ashx?symbol=..&data=daily&maxrecords=4000 dla $SPX $VIX $VXV $CPC $S5FI $TRIN HYG IEF SPY TLT (kolumny: symbol,data,O,H,L,C,...)
// 2) składniki: mom=SPX/MA125−1; vol=−(VIX/MA50−1); pc=−MA5(CPC); str=$S5FI; brd=−ln(MA10 TRIN); junk=Δ20 ln HYG − Δ20 ln IEF; safe=Δ20 ln SPY − Δ20 ln TLT; term=−VIX/VXV
// 3) percentyl każdego składnika w oknie 504 sesji (min 126), indeks = średnia; test: zwroty SPX po 5/20/60 sesjach dla ≤10, ≤20, ≥80 vs wszystkie dni, bootstrap po epizodach.
// Kod jak w sesji 21.11.2026 (window.__H, window.__FG) – patrz historia rozmowy; do odtworzenia przy aktualizacji.
// 27.11.2026 – odtworzony kod (karta barchart.com): H[s]=queryeod(s,760) dla 10 symboli → C.mom..C.term jak wyżej (każdy na własnych datach, potem wyrównanie do dat $SPX z przeniesieniem ostatniej wartości),
// percentyl = 100·(liczba < x + 0,5·liczba = x)/n w oknie ostatnich 504 wartości (min 126), zaokrąglony; indeks = round(średnia 8). Odchyłki ±1–3 pkt w pc/str vs wcześniejsze wiersze = rewizje danych Barchart.
