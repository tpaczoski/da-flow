# Endpoint minut z NinjaTrader 8 → ttechou.com (specyfikacja dla Michała)

Cel: przyjmować minuty footprint wysyłane przez wskaźnik `TtechouFeed` z NT8 Tomka (kontrakt ES z CME) i udostępniać je DA Flow w formacie zbliżonym do minut Scalping DA (flex).

**Dane CME są licencjonowane do użytku osobistego Tomka (Level 1/2, nieprofesjonalny).** Odczyt tylko dla jego konta – nie udostępniać innym użytkownikom ani w wersji dla klientów.

## 1. Zapis – `POST /api/nt/minutes`

- Nagłówek: `Authorization: Bearer <token>` – token generowany po stronie serwera, przypisany do konta Tomka, możliwy do unieważnienia. Brak/zły token → `401`.
- `Content-Type: application/json`, jedna minuta na żądanie (ok. 1–3 kB).
- Klucz unikalny: `(symbol, minute)`. Ta sama minuta drugi raz → `409` (albo `200` z nadpisaniem identyczną treścią) – wskaźnik traktuje oba jako sukces i usuwa plik z bufora.
- Odpowiedzi: `201` zapisane · `409` już jest · `400` zły format (z opisem pola) · `401/403` token · `5xx` = wskaźnik ponowi później (5 s → … 5 min).

Przykład treści:

```json
{"symbol":"ES","contract":"ES 12-26","minute":"2026-11-20T19:31:00Z",
 "open":6955.25,"high":6958.5,"low":6950.0,"close":6956.75,
 "volumeBid":1840,"volumeAsk":2015,"delta":175,"volume":3855,"trades":912,"tickSize":0.25,
 "levels":{"6950":[120,80],"6950.25":[95,110]},
 "source":"NT8 TtechouFeed 1.0"}
```

| Pole | Typ | Opis |
| --- | --- | --- |
| `symbol` | string | etykieta z ustawień wskaźnika (np. `ES`) |
| `contract` | string | pełna nazwa kontraktu NT (rolowanie widać po zmianie) |
| `minute` | string ISO UTC | początek minuty, sekundy = 00 |
| `open` `high` `low` `close` | number | ceny transakcyjne |
| `volumeBid` `volumeAsk` | int | suma kontraktów po bid / po ask |
| `delta` `volume` | int | ask − bid, ask + bid |
| `trades` | int | liczba transakcji |
| `tickSize` | number | krok ceny (ES 0,25) |
| `levels` | obiekt | cena (string, kropka dziesiętna) → `[bid, ask]` |

Walidacja: `high ≥ max(open, close)`, `low ≤ min(open, close)`, suma `levels` = `volumeBid` / `volumeAsk`, `minute` nie z przyszłości (> 2 min).

## 2. Odczyt – `GET /api/nt/minutes?symbol=ES&from=<ISO>&to=<ISO>`

- Ten sam token (albo sesja zalogowanego Tomka). Maks. 1440 minut na zapytanie.
- Zwraca tablicę minut posortowaną rosnąco, w formacie zapisu.
- Wariant zgodny z DA Flow (opcjonalnie `&format=flex`): `{"todayVolumeData":[{"orderBy":"2026-11-20T19:31:00Z","open":…,"high":…,"low":…,"close":…,"summary":{"volumeBid":…,"volumeAsk":…,"volume":…,"delta":…},"priceDeltaToVolumeMap":{"6950.0":{"volumeBid":120,"volumeAsk":80}}}]}` – wtedy DA Flow użyje tego samego kodu co dla Scalping DA.

## 3. Przechowywanie

- Tabela `nt_minutes(symbol, minute, contract, ohlc, volume_bid, volume_ask, trades, levels_json, received_at)`, klucz `(symbol, minute)`.
- Retencja: bez limitu (to historia do badań); ok. 1400 minut × 2 kB ≈ 3 MB na dobę.

## 4. Kolejność i testy

1. Endpoint na środowisku testowym + token testowy → Tomek wpisuje adres i token w ustawieniach wskaźnika (token nie w czacie, nie w mailu – przekazać bezpiecznym kanałem).
2. 30 minut sesji: porównanie wolumenu i delty minut z NT z H1 ES w NT (powinny być równe co do kontraktu).
3. Przerwanie sieci na 5 minut → po powrocie zaległe minuty dochodzą z bufora, bez dziur i duplikatów.
4. Produkcja.

## 5. Uwagi

- Token zapisuje się w workspace NT8 jako zwykły tekst – po wycieku pliku workspace token do unieważnienia.
- DA Flow jako artefakt claude.ai może nie móc wołać ttechou.com wprost (polityka bezpieczeństwa strony); docelowo czyta to wersja DA Flow na ttechou.com, a do czasu – Claude dociąga dane przy paczkach.
- Cena ES ≠ US500 z Capital: baza ES − US500 liczona w DA Flow (jak SPX → US500).
