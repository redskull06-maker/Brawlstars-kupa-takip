// Brawl Stars oyuncu verisini RoyaleAPI proxy üzerinden çeker,
// data/player.json (son durum) ve data/history.json (geçmiş) dosyalarını günceller.
// API anahtarı yalnızca BS_API_KEY ortam değişkeninden (GitHub Secret) okunur.
import { readFile, writeFile, mkdir } from "node:fs/promises";

const TAG = (process.env.PLAYER_TAG || "#2JL9GGC9U").toUpperCase();
const KEY = process.env.BS_API_KEY;
const API = "https://bsproxy.royaleapi.dev/v1";
const DATA_DIR = new URL("../data/", import.meta.url);

if (!KEY) {
  console.error("HATA: BS_API_KEY bulunamadı. GitHub > Settings > Secrets and variables > Actions altına ekleyin.");
  process.exit(1);
}

const url = `${API}/players/${encodeURIComponent(TAG)}`;
const res = await fetch(url, { headers: { Authorization: `Bearer ${KEY}`, Accept: "application/json" } });
if (!res.ok) {
  const body = await res.text();
  console.error(`HATA: API ${res.status} döndürdü.`);
  if (res.status === 403) console.error("İpucu: API anahtarında izinli IP olarak 45.79.218.79 (RoyaleAPI proxy) ekli mi?");
  console.error(body.slice(0, 500));
  process.exit(1);
}
const p = await res.json();
const now = new Date().toISOString();

const brawlers = (p.brawlers || [])
  .map((b) => ({
    id: b.id,
    name: b.name,
    power: b.power,
    rank: b.rank,
    trophies: b.trophies,
    highestTrophies: b.highestTrophies,
  }))
  .sort((a, b) => b.trophies - a.trophies);

const player = {
  fetchedAt: now,
  tag: p.tag,
  name: p.name,
  nameColor: p.nameColor,
  icon: p.icon?.id ?? null,
  trophies: p.trophies,
  highestTrophies: p.highestTrophies,
  expLevel: p.expLevel,
  club: p.club?.name ?? null,
  brawlers,
};

await mkdir(DATA_DIR, { recursive: true });
await writeFile(new URL("player.json", DATA_DIR), JSON.stringify(player, null, 2) + "\n");

// --- Geçmiş ---
let history = [];
try {
  history = JSON.parse(await readFile(new URL("history.json", DATA_DIR), "utf8"));
  if (!Array.isArray(history)) history = [];
} catch {}

const snap = { t: now, total: p.trophies, b: Object.fromEntries(brawlers.map((b) => [b.id, b.trophies])) };
const last = history[history.length - 1];
const same = last && last.total === snap.total && JSON.stringify(last.b) === JSON.stringify(snap.b);
const lastAgeH = last ? (Date.parse(now) - Date.parse(last.t)) / 36e5 : Infinity;

// Değişiklik yoksa her seferinde kayıt ekleme; ama günde en az bir kayıt tut.
if (!same || lastAgeH >= 24) history.push(snap);

// Eski kayıtları seyrelt: 90 günden eski olanlardan günde bir tane kalsın.
const cutoff = Date.parse(now) - 90 * 864e5;
const seenDays = new Set();
history = history.filter((s) => {
  if (Date.parse(s.t) >= cutoff) return true;
  const day = s.t.slice(0, 10);
  if (seenDays.has(day)) return false;
  seenDays.add(day);
  return true;
});

await writeFile(new URL("history.json", DATA_DIR), JSON.stringify(history) + "\n");
console.log(`Tamam: ${p.name} (${p.tag}) — ${p.trophies} kupa, ${brawlers.length} brawler, ${history.length} geçmiş kaydı.`);
