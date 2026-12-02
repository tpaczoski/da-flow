// TtechouFeed – wskaźnik NinjaTrader 8: zbiera transakcje (Last) instrumentu z wykresu, składa minuty footprint
// (OHLC + wolumen bid/ask na każdym ticku ceny) i wysyła je na serwer ttechou.com (POST JSON, token Bearer).
// Każda minuta trafia najpierw do bufora na dysku (Documents\NinjaTrader 8\ttechou_buffer) – po awarii sieci lub restarcie
// NT wysyła zaległe pliki. Działa tylko na danych na żywo (State.Realtime); historii nie wysyła.
// Instalacja: NinjaScript Editor → Indicators → nowy plik TtechouFeed.cs → wklej → Compile (F5).
// Użycie: wykres ES (np. 1 min) → Indicators → TtechouFeed → wpisz Endpoint i Token (token od Michała, nie wklejać do czatu).
// Strona transakcji: cena ≥ ask = kupno (ask), cena ≤ bid = sprzedaż (bid), między – reguła ticku (wzrost = kupno).
// Licencja danych CME (Level 1/2, użytkownik nieprofesjonalny): dane wyłącznie do użytku własnego, bez udostępniania klientom.

#region Using declarations
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using NinjaTrader.Cbi;
using NinjaTrader.Data;
using NinjaTrader.NinjaScript;
#endregion

namespace NinjaTrader.NinjaScript.Indicators
{
    public class TtechouFeed : Indicator
    {
        private class Minute
        {
            public DateTime T;                       // początek minuty, UTC
            public double O, H, L, C;
            public long Bid, Ask; public int Trades;
            public SortedDictionary<double, long[]> Lv = new SortedDictionary<double, long[]>();   // cena → [bid, ask]
        }

        private Minute cur;
        private readonly object sync = new object();
        private double lastPrice = double.NaN;
        private int lastSide = 0;
        private readonly ConcurrentQueue<string> outbox = new ConcurrentQueue<string>();   // ścieżki plików w buforze
        private static readonly HttpClient http = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        private CancellationTokenSource cts;
        private string bufferDir;
        private int sentOk, sentFail;

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name = "TtechouFeed";
                Description = "Minuty footprint (bid/ask na poziomach ceny) wysyłane na serwer ttechou.com";
                Calculate = Calculate.OnEachTick;
                IsOverlay = true;
                DisplayInDataBox = false;
                PaintPriceMarkers = false;
                Endpoint = "https://ttechou.com/api/nt/minutes";
                Token = "";
                Label = "ES";
            }
            else if (State == State.DataLoaded)
            {
                bufferDir = Path.Combine(NinjaTrader.Core.Globals.UserDataDir, "ttechou_buffer");
                Directory.CreateDirectory(bufferDir);
                foreach (var f in Directory.GetFiles(bufferDir, "*.json").OrderBy(x => x)) outbox.Enqueue(f);   // zaległe z poprzedniej sesji
            }
            else if (State == State.Realtime)
            {
                cts = new CancellationTokenSource();
                Task.Run(() => SenderLoop(cts.Token));
            }
            else if (State == State.Terminated)
            {
                lock (sync) { if (cur != null) { Persist(cur); cur = null; } }   // niepełna minuta zostaje w buforze
                if (cts != null) cts.Cancel();
            }
        }

        protected override void OnBarUpdate() { }

        protected override void OnMarketData(MarketDataEventArgs e)
        {
            if (State != State.Realtime || e.MarketDataType != MarketDataType.Last || e.Volume <= 0) return;
            double p = Instrument.MasterInstrument.RoundToTickSize(e.Price);
            int side;
            if (e.Ask > 0 && p >= e.Ask) side = 1;
            else if (e.Bid > 0 && p <= e.Bid) side = -1;
            else if (!double.IsNaN(lastPrice) && p > lastPrice) side = 1;
            else if (!double.IsNaN(lastPrice) && p < lastPrice) side = -1;
            else side = lastSide == 0 ? 1 : lastSide;
            lastPrice = p; lastSide = side;

            DateTime utc = TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(e.Time, DateTimeKind.Unspecified), NinjaTrader.Core.Globals.GeneralOptions.TimeZoneInfo);
            DateTime m = new DateTime(utc.Year, utc.Month, utc.Day, utc.Hour, utc.Minute, 0, DateTimeKind.Utc);
            long v = e.Volume;

            lock (sync)
            {
                if (cur != null && m > cur.T) { Persist(cur); cur = null; }
                if (cur == null) cur = new Minute { T = m, O = p, H = p, L = p, C = p };
                if (m < cur.T) return;                                     // spóźniony tick z poprzedniej minuty – pomijamy
                cur.H = Math.Max(cur.H, p); cur.L = Math.Min(cur.L, p); cur.C = p; cur.Trades++;
                long[] lv;
                if (!cur.Lv.TryGetValue(p, out lv)) { lv = new long[2]; cur.Lv[p] = lv; }
                if (side > 0) { lv[1] += v; cur.Ask += v; } else { lv[0] += v; cur.Bid += v; }
            }
        }

        // minuta → plik JSON w buforze → kolejka do wysłania
        private void Persist(Minute x)
        {
            var ci = CultureInfo.InvariantCulture;
            var sb = new StringBuilder();
            sb.Append("{\"symbol\":\"").Append(Label).Append("\",\"contract\":\"").Append(Instrument.FullName)
              .Append("\",\"minute\":\"").Append(x.T.ToString("yyyy-MM-ddTHH:mm:00Z", ci))
              .Append("\",\"open\":").Append(x.O.ToString(ci)).Append(",\"high\":").Append(x.H.ToString(ci))
              .Append(",\"low\":").Append(x.L.ToString(ci)).Append(",\"close\":").Append(x.C.ToString(ci))
              .Append(",\"volumeBid\":").Append(x.Bid).Append(",\"volumeAsk\":").Append(x.Ask)
              .Append(",\"delta\":").Append(x.Ask - x.Bid).Append(",\"volume\":").Append(x.Ask + x.Bid)
              .Append(",\"trades\":").Append(x.Trades).Append(",\"tickSize\":").Append(Instrument.MasterInstrument.TickSize.ToString(ci))
              .Append(",\"levels\":{");
            bool first = true;
            foreach (var kv in x.Lv)
            {
                if (!first) sb.Append(','); first = false;
                sb.Append('"').Append(kv.Key.ToString(ci)).Append("\":[").Append(kv.Value[0]).Append(',').Append(kv.Value[1]).Append(']');
            }
            sb.Append("},\"source\":\"NT8 TtechouFeed 1.0\"}");
            string path = Path.Combine(bufferDir, Label + "_" + x.T.ToString("yyyyMMdd_HHmm", ci) + ".json");
            try { File.WriteAllText(path, sb.ToString(), Encoding.UTF8); outbox.Enqueue(path); }
            catch (Exception ex) { Print("TtechouFeed: nie zapisano minuty " + x.T + " – " + ex.Message); }
        }

        // wysyłka w tle: po kolei, z ponawianiem (5 s → 10 s → … maks. 5 min); 2xx lub 409 (już jest) = plik usuwany
        private async Task SenderLoop(CancellationToken ct)
        {
            int wait = 5;
            while (!ct.IsCancellationRequested)
            {
                // domknięcie minuty, gdy przez ponad 5 s po jej końcu nie przyszedł żaden tick
                lock (sync) { if (cur != null && DateTime.UtcNow > cur.T.AddSeconds(65)) { Persist(cur); cur = null; } }
                string path;
                if (!outbox.TryPeek(out path)) { await Task.Delay(1000, ct).ContinueWith(_ => { }); continue; }
                if (!File.Exists(path)) { outbox.TryDequeue(out path); continue; }
                try
                {
                    var req = new HttpRequestMessage(HttpMethod.Post, Endpoint) { Content = new StringContent(File.ReadAllText(path), Encoding.UTF8, "application/json") };
                    req.Headers.Add("Authorization", "Bearer " + Token);
                    var res = await http.SendAsync(req, ct);
                    int code = (int)res.StatusCode;
                    if ((code >= 200 && code < 300) || code == 409)
                    {
                        File.Delete(path); outbox.TryDequeue(out path); sentOk++; wait = 5;
                        continue;
                    }
                    if (code == 400 || code == 401 || code == 403) { Print("TtechouFeed: serwer odrzucił (" + code + ") – sprawdź token i format; plik zostaje w buforze"); }
                    sentFail++;
                }
                catch (Exception ex) { sentFail++; if (sentFail % 10 == 1) Print("TtechouFeed: brak połączenia – " + ex.Message); }
                await Task.Delay(TimeSpan.FromSeconds(wait), ct).ContinueWith(_ => { });
                wait = Math.Min(wait * 2, 300);
            }
        }

        #region Properties
        [NinjaScriptProperty]
        [Display(Name = "Endpoint", Description = "Adres POST na serwerze ttechou.com", Order = 1, GroupName = "Ttechou")]
        public string Endpoint { get; set; }

        // bez [NinjaScriptProperty] – inaczej token pokazałby się w nazwie wskaźnika na wykresie
        [PasswordPropertyText(true)]
        [Display(Name = "Token", Description = "Token API od Michała (Bearer)", Order = 2, GroupName = "Ttechou")]
        public string Token { get; set; }

        [NinjaScriptProperty]
        [Display(Name = "Etykieta", Description = "Nazwa instrumentu w DA Flow, np. ES", Order = 3, GroupName = "Ttechou")]
        public string Label { get; set; }
        #endregion
    }
}
