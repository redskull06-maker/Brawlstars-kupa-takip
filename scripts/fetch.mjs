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

const HEADERS = { Authorization: `Bearer ${KEY}`, Accept: "application/json" };
const url = `${API}/players/${encodeURIComponent(TAG)}`;
const res = await fetch(url, { headers: HEADERS });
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
// --- Kalıcı arşiv (data/archive.json) ---
// Her çalışmada bir kupa kaydı eklenir; maç geçmişi (battlelog) tekrarsız biriktirilir.
// Bu dosyadan HİÇBİR kayıt silinmez.
let battleItems = [];
try {
  const r = await fetch(`${url}/battlelog`, { headers: HEADERS });
  if (!r.ok) throw new Error(`API ${r.status}`);
  battleItems = (await r.json()).items || [];
} catch (e) {
  console.warn(`UYARI: Maç geçmişi alınamadı (${e.message}); sadece kupa kaydı eklenecek.`);
}

// "20261206T123456.000Z" -> "2026-12-06T12:34:56.000Z"
const isoFromBattleTime = (bt) =>
  bt.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/, "$1-$2-$3T$4:$5:$6");

function compactBattle(it) {
  const bt = it.battle || {};
  const all = [...(bt.teams || []).flat(), ...(bt.players || [])];
  const me = all.find((x) => x.tag === p.tag);
  const brawlerOf = (x) => {
    const b = x?.brawler || x?.brawlers?.[0];
    return b ? { name: b.name, power: b.power, trophies: b.trophies } : null;
  };
  return {
    battleTime: it.battleTime,
    time: isoFromBattleTime(it.battleTime),
    mode: bt.mode ?? it.event?.mode ?? null,
    map: it.event?.map ?? null,
    type: bt.type ?? null,
    result: bt.result ?? null,          // victory / defeat / draw (3v3)
    rank: bt.rank ?? null,              // hesaplaşma sıralaması
    duration: bt.duration ?? null,      // saniye
    trophyChange: bt.trophyChange ?? 0,
    brawler: brawlerOf(me),
    starPlayer: bt.starPlayer ? bt.starPlayer.tag === p.tag : null,
    teams: bt.teams ? bt.teams.map((t) => t.map((x) => ({ tag: x.tag, name: x.name, brawler: brawlerOf(x)?.name ?? null }))) : null,
    players: bt.players ? bt.players.map((x) => ({ tag: x.tag, name: x.name, brawler: brawlerOf(x)?.name ?? null })) : null,
  };
}

let archive;
try {
  archive = JSON.parse(await readFile(new URL("archive.json", DATA_DIR), "utf8"));
} catch {
  archive = null;
}
if (!archive || !Array.isArray(archive.snapshots) || !Array.isArray(archive.battles)) {
  archive = { snapshots: [], battles: [], ...(archive || {}) };
}

// Kupa kaydı: kupa değiştiyse ya da son kayıttan 3 saat geçtiyse eklenir (saatlik çalışmada dosya şişmesin).
const aSnap = {
  t: now,
  total: p.trophies,
  highest: p.highestTrophies,
  brawlers: Object.fromEntries(brawlers.map((b) => [b.name, b.trophies])),
};
const aLast = archive.snapshots[archive.snapshots.length - 1];
const aSame = aLast && aLast.total === aSnap.total && JSON.stringify(aLast.brawlers) === JSON.stringify(aSnap.brawlers);
if (!aSame || (Date.parse(now) - Date.parse(aLast.t)) / 36e5 >= 3) archive.snapshots.push(aSnap);

const known = new Set(archive.battles.map((b) => b.battleTime));
let added = 0;
for (const it of battleItems) {
  if (!it?.battleTime || known.has(it.battleTime)) continue;
  archive.battles.push(compactBattle(it));
  known.add(it.battleTime);
  added++;
}
archive.battles.sort((a, b) => a.battleTime.localeCompare(b.battleTime));

const out = {
  player: p.tag,
  name: p.name,
  description: "Kupa kayıtları (her çalışmada bir tane) ve maç geçmişi. Eski kayıtlar silinmez. Zamanlar UTC.",
  updatedAt: now,
  snapshotCount: archive.snapshots.length,
  battleCount: archive.battles.length,
  snapshots: archive.snapshots,
  battles: archive.battles,
};
await writeFile(new URL("archive.json", DATA_DIR), JSON.stringify(out) + "\n");
console.log(`Arşiv: ${out.snapshotCount} kupa kaydı, ${out.battleCount} maç (${added} yeni).`);

console.log(`Tamam: ${p.name} (${p.tag}) — ${p.trophies} kupa, ${brawlers.length} brawler, ${history.length} geçmiş kaydı.`);
