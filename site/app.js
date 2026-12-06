const GOAL = 1000;          // hedef kupa
const RATE_DAYS = 7;        // günlük hız hesabı için bakılan süre
const MIN_HOURS = 6;        // hız hesabı için gereken en kısa veri süresi

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString("tr-TR");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase());

async function getJSON(path) {
  const r = await fetch(`${path}?v=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(path);
  return r.json();
}

// Geçmişten, hız hesabı için başlangıç noktası seç.
function pickBaseline(history, nowMs) {
  const windowStart = nowMs - RATE_DAYS * 864e5;
  const latestAllowed = nowMs - MIN_HOURS * 36e5;
  const inWindow = history.filter((s) => { const t = Date.parse(s.t); return t >= windowStart && t <= latestAllowed; });
  if (inWindow.length) return inWindow[0];
  const older = history.filter((s) => Date.parse(s.t) < windowStart);
  return older.length ? older[older.length - 1] : null;
}

function relTime(ms) {
  const m = Math.round((Date.now() - ms) / 6e4);
  if (m < 1) return "az önce";
  if (m < 60) return `${m} dk önce`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} saat önce`;
  return `${Math.round(h / 24)} gün önce`;
}

function rateText(rate) {
  if (rate == null) return `<b>—</b>`;
  const cls = rate > 0.05 ? "up" : rate < -0.05 ? "down" : "";
  const sign = rate > 0 ? "+" : "";
  return `<b class="${cls}">${sign}${rate.toFixed(1)}/gün</b>`;
}

function etaText(b) {
  if (b.trophies >= GOAL) return `<span class="badge">1000 ✓</span>`;
  if (b.rate == null) return `<b>veri toplanıyor</b>`;
  if (b.rate <= 0) return `<b>—</b>`;
  const d = Math.ceil(b.remaining / b.rate);
  return `<b>~${fmt(d)} gün</b>`;
}

let state = { brawlers: [] };

function render() {
  const q = $("search").value.trim().toLowerCase();
  const sort = $("sort").value;
  const under = $("under").checked;

  let list = state.brawlers.filter((b) => b.name.toLowerCase().includes(q) && (!under || b.trophies < GOAL));
  const sorters = {
    trophies: (a, b) => b.trophies - a.trophies,
    remaining: (a, b) => (a.remaining || Infinity) - (b.remaining || Infinity) || b.trophies - a.trophies,
    rate: (a, b) => (b.rate ?? -Infinity) - (a.rate ?? -Infinity),
    name: (a, b) => a.name.localeCompare(b.name, "tr"),
  };
  list.sort(sorters[sort]);

  $("grid").innerHTML = list.map((b) => {
    const pct = Math.min(100, (b.trophies / GOAL) * 100);
    const done = b.trophies >= GOAL;
    return `
      <article class="card${done ? " done" : ""}">
        <div class="head">
          <div class="avatar"><img src="https://cdn.brawlify.com/brawlers/borderless/${b.id}.png" alt="" loading="lazy"
               onerror="this.replaceWith(document.createTextNode('${esc(b.name[0])}'))"></div>
          <div>
            <div class="name">${esc(titleCase(b.name))}</div>
            <div class="meta">Güç ${b.power}</div>
          </div>
          <div class="trophy">
            <div class="num"><small>🏆</small> ${fmt(b.trophies)}</div>
            <div class="max">rekor ${fmt(b.highestTrophies)}</div>
          </div>
        </div>
        <div class="bar" title="%${pct.toFixed(1)}"><i style="width:${pct}%"></i></div>
        <div class="row"><span>1000'e kalan</span>${done ? `<b class="up">tamamlandı</b>` : `<b>${fmt(b.remaining)} kupa</b>`}</div>
        <div class="row"><span>Günlük hız</span>${rateText(b.rate)}</div>
        <div class="row"><span>Tahmini varış</span>${etaText(b)}</div>
      </article>`;
  }).join("");

  const empty = $("empty");
  empty.hidden = list.length > 0;
  empty.textContent = "Eşleşen brawler yok.";
}

function stat(label, value, hint = "") {
  return `<div class="stat"><div class="label">${label}</div><div class="value">${value}</div><div class="hint">${hint}</div></div>`;
}

async function main() {
  let player, history = [];
  try {
    player = await getJSON("data/player.json");
  } catch {
    $("playerName").textContent = "Henüz veri yok";
    $("playerMeta").textContent = "İlk otomatik veri çekimi bekleniyor. Kurulum adımları tamamlandıysa birkaç dakika içinde burada olacak.";
    $("search").closest(".toolbar").hidden = true;
    return;
  }
  try { history = await getJSON("data/history.json"); } catch {}

  const nowMs = Date.parse(player.fetchedAt);
  const base = pickBaseline(history, nowMs);
  const baseDays = base ? (nowMs - Date.parse(base.t)) / 864e5 : 0;

  state.brawlers = player.brawlers.map((b) => {
    const prev = base?.b?.[b.id];
    const rate = base && prev != null && baseDays > 0 ? (b.trophies - prev) / baseDays : null;
    return { ...b, remaining: Math.max(0, GOAL - b.trophies), rate };
  });

  const totalRate = base && baseDays > 0 ? (player.trophies - base.total) / baseDays : null;
  const doneCount = state.brawlers.filter((b) => b.trophies >= GOAL).length;
  const totalRemaining = state.brawlers.reduce((s, b) => s + b.remaining, 0);
  const windowLabel = baseDays ? `son ${baseDays < 1.5 ? fmt(baseDays * 24) + " saat" : fmt(baseDays) + " gün"}` : "veri toplanıyor";

  $("playerName").textContent = player.name;
  document.title = `${player.name} · Kupa Takip`;
  $("playerMeta").innerHTML = `${esc(player.tag)}${player.club ? ` · <b>${esc(player.club)}</b>` : ""} · Seviye ${player.expLevel}`;

  $("stats").innerHTML =
    stat("Toplam kupa", fmt(player.trophies), `En yüksek: ${fmt(player.highestTrophies)}`) +
    stat("Günlük kupa hızı", totalRate == null ? "—" : `${totalRate >= 0 ? "+" : ""}${fmt(totalRate)}`, windowLabel) +
    stat("1000+ brawler", `${doneCount} / ${state.brawlers.length}`, `%${state.brawlers.length ? fmt((doneCount / state.brawlers.length) * 100) : 0} tamamlandı`) +
    stat("1000'e toplam kalan", fmt(totalRemaining), "tüm brawler'lar için");

  $("updated").textContent = `Son güncelleme: ${new Date(nowMs).toLocaleString("tr-TR")} (${relTime(nowMs)})`;

  ["search", "sort", "under"].forEach((id) => $(id).addEventListener("input", render));
  render();
}

main();
