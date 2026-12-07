# 🏆 Brawl Stars Kupa Takip

**#2JL9GGC9U** hesabının brawler kupalarını takip eden site. Her brawler için kupa, 1000'e kalan, ilerleme çubuğu, günlük kupa hızı (son 7 gün) ve tahmini varış süresi gösterilir.

- **Site:** GitHub Pages (`https://<kullanıcı-adı>.github.io/Brawlstars-kupa-takip/`)
- **Veri:** GitHub Actions saatte bir resmi Brawl Stars API'sinden (RoyaleAPI proxy üzerinden) çeker.
- **API anahtarı:** Sadece GitHub Secrets'ta (`BS_API_KEY`) durur, kodda yoktur.

## Dosyalar
| Yol | Ne işe yarar |
|---|---|
| `site/` | Sitenin kendisi (HTML, CSS, JS) |
| `scripts/fetch.mjs` | API'den veriyi çeken betik |
| `data/player.json` | Son durum (otomatik güncellenir) |
| `data/history.json` | Kupa geçmişi, günlük hız buradan hesaplanır (90 günden eskiler günde bire seyreltilir) |
| `data/archive.json` | **Kalıcı arşiv:** kupa kayıtları (kupa değiştikçe, en az 3 saatte bir) + maç geçmişi (battlelog). Hiçbir kayıt silinmez. |
| `.github/workflows/update.yml` | Zamanlanmış veri çekme + siteyi yayınlama |

## Arşivi dışarıdan okumak
`data/archive.json` herkese açıktır, iki adresten okunabilir:
- GitHub (ham dosya): `https://raw.githubusercontent.com/redskull06-maker/Brawlstars-kupa-takip/main/data/archive.json`
- Site üzerinden: `https://redskull06-maker.github.io/Brawlstars-kupa-takip/data/archive.json`

Yapısı:
```json
{
  "player": "#2JL9GGC9U", "updatedAt": "…", "snapshotCount": 0, "battleCount": 0,
  "snapshots": [ { "t": "2026-12-06T12:17:00Z", "total": 21000, "highest": 22500, "brawlers": { "SHELLY": 1180 } } ],
  "battles": [ { "battleTime": "20261206T120000.000Z", "time": "2026-12-06T12:00:00.000Z", "mode": "gemGrab", "map": "…",
                 "type": "ranked", "result": "victory", "rank": null, "duration": 120, "trophyChange": 8,
                 "brawler": { "name": "SHELLY", "power": 11, "trophies": 900 }, "starPlayer": true,
                 "teams": [[{ "tag": "…", "name": "…", "brawler": "…" }]], "players": null } ]
}
```
Zamanlar UTC'dir. API son 25 maçı verir; bir saatte 25'ten fazla maç oynanırsa aradakiler kaçabilir.

## Kurulum (bir kerelik)
1. **API anahtarı:** [developer.brawlstars.com](https://developer.brawlstars.com) → hesap aç → *My Account* → *Create New Key* → IP adresi olarak **`45.79.218.79`** yaz → anahtarı kopyala.
2. **Secret:** Depo → *Settings* → *Secrets and variables* → *Actions* → *New repository secret* → Ad: `BS_API_KEY`, Değer: anahtar.
3. **Pages:** Depo → *Settings* → *Pages* → *Source*: **GitHub Actions**.
4. **İlk çalıştırma:** Depo → *Actions* → *Kupaları güncelle ve siteyi yayınla* → *Run workflow*.

Oyuncu etiketini değiştirmek için `.github/workflows/update.yml` içinde `PLAYER_TAG` ortam değişkeni eklenebilir.
