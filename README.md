# 🏆 Brawl Stars Kupa Takip

**#2JL9GGC9U** hesabının brawler kupalarını takip eden site. Her brawler için kupa, 1000'e kalan, ilerleme çubuğu, günlük kupa hızı (son 7 gün) ve tahmini varış süresi gösterilir.

- **Site:** GitHub Pages (`https://<kullanıcı-adı>.github.io/Brawlstars-kupa-takip/`)
- **Veri:** GitHub Actions her 3 saatte bir resmi Brawl Stars API'sinden (RoyaleAPI proxy üzerinden) çeker.
- **API anahtarı:** Sadece GitHub Secrets'ta (`BS_API_KEY`) durur, kodda yoktur.

## Dosyalar
| Yol | Ne işe yarar |
|---|---|
| `site/` | Sitenin kendisi (HTML, CSS, JS) |
| `scripts/fetch.mjs` | API'den veriyi çeken betik |
| `data/player.json` | Son durum (otomatik güncellenir) |
| `data/history.json` | Kupa geçmişi, günlük hız buradan hesaplanır |
| `.github/workflows/update.yml` | Zamanlanmış veri çekme + siteyi yayınlama |

## Kurulum (bir kerelik)
1. **API anahtarı:** [developer.brawlstars.com](https://developer.brawlstars.com) → hesap aç → *My Account* → *Create New Key* → IP adresi olarak **`45.79.218.79`** yaz → anahtarı kopyala.
2. **Secret:** Depo → *Settings* → *Secrets and variables* → *Actions* → *New repository secret* → Ad: `BS_API_KEY`, Değer: anahtar.
3. **Pages:** Depo → *Settings* → *Pages* → *Source*: **GitHub Actions**.
4. **İlk çalıştırma:** Depo → *Actions* → *Kupaları güncelle ve siteyi yayınla* → *Run workflow*.

Oyuncu etiketini değiştirmek için `.github/workflows/update.yml` içinde `PLAYER_TAG` ortam değişkeni eklenebilir.
