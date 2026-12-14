// Walk together (co-op): progress cards shared with family or friends, three ways:
// - online: a small Cloudflare Worker (server/coop-worker.js), one secret family code;
// - a shared folder (Google Drive, OneDrive, Dropbox…): each app writes "<name> <id>.wtcoop" there and reads the others;
// - a file sent by hand (WhatsApp): saved and copied to the clipboard, opened on the other PC.
// A card holds only name, route, km, steps and badges: never weight, photos or measurements.
// Main-process side: the page builds the card, this sends it and brings the others' back.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// the online service; a family code may name another one as "code@host"
const DEFAULT_SERVER = process.env.WT_COOP_SERVER || "https://weight-tracker-coop.trotamundos-paseos.workers.dev";   // WT_COOP_SERVER: for testing against a local copy
const APP = "weight-tracker-coop";
const isId = (s) => /^[a-f0-9]{8,32}$/.test(String(s));

// a card from someone else, cut down to what the page uses (numbers checked, text cut short)
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s));
function cleanCard(c) {
  if (!c || c.app !== APP || !isId(c.id)) return null;
  const str = (v, n = 80) => String(v ?? "").slice(0, n);
  const num = (v, max = 1e9) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(n, max)) : 0; };
  const r = c.route || {};
  const routes = {};
  for (const [k, v] of Object.entries(c.routes || {}).slice(0, 200)) routes[str(k, 40)] = num(v, 1e5);
  return {
    app: APP, v: 1, id: c.id, name: str(c.name, 40), icon: str(c.icon, 16), lang: c.lang === "es" ? "es" : "en",
    updated: isNaN(Date.parse(c.updated)) ? new Date(0).toISOString() : new Date(c.updated).toISOString(),
    route: { id: str(r.id, 40), name: str(r.name, 120), end: str(r.end, 8), km: num(r.km, 1e5), len: num(r.len, 1e5),
      custom: !!r.custom, stops: Array.isArray(r.stops) ? r.stops.slice(0, 30).map((s) => [str(s?.[0], 60), num(s?.[1], 1e5)]) : [] },
    routes, totalKm: num(c.totalKm, 1e7), todayDate: /^\d{4}-\d{2}-\d{2}$/.test(c.todayDate) ? c.todayDate : "",
    todaySteps: num(c.todaySteps, 2e5), stepGoal: num(c.stepGoal, 2e5), weekSteps: num(c.weekSteps, 2e6),
    // the week's duel (Monday dates) and the family road (km walked since walking together)
    week: isDay(c.week) ? c.week : "", lastWeek: isDay(c.lastWeek) ? c.lastWeek : "", lastWeekSteps: num(c.lastWeekSteps, 2e6),
    famKm: num(c.famKm, 1e5),
    badges: num(c.badges, 1e4), lastBadge: c.lastBadge ? { icon: str(c.lastBadge.icon, 8), title: str(c.lastBadge.title, 80), date: str(c.lastBadge.date, 10) } : null,
    cheers: Array.isArray(c.cheers) ? c.cheers.slice(-20).filter((x) => isId(x?.to) && !isNaN(Date.parse(x?.at))).map((x) => ({ to: x.to, at: new Date(x.at).toISOString() })) : [],
  };
}

function state(d) {
  if (!d.coop || typeof d.coop !== "object" || Array.isArray(d.coop)) d.coop = {};
  const c = d.coop;
  if (!isId(c.me)) c.me = crypto.randomBytes(6).toString("hex");
  c.friends ||= {}; c.cheers ||= []; c.seen ||= {}; c.sentCheers ||= 0; c.gotCheers ||= 0; c.via ||= {};
  return c;
}

// take in others' cards: newer ones win; count cheers for me that weren't seen yet
function merge(d, cards, via) {
  const c = state(d);
  let changed = false;
  for (const raw of cards) {
    const card = cleanCard(raw);
    if (!card || card.id === c.me) continue;
    const old = c.friends[card.id];
    if (old && old.updated >= card.updated) continue;
    const seen = c.seen[card.id] || "";
    const mine = card.cheers.filter((x) => x.to === c.me && x.at > seen);
    if (mine.length) { c.gotCheers += mine.length; c.seen[card.id] = mine[mine.length - 1].at; }
    c.friends[card.id] = card; c.via[card.id] = via; changed = true;
  }
  // the day you first walked with someone: the family road counts your km from then
  if (!isDay(c.since) && Object.keys(c.friends).length) { c.since = new Date().toLocaleDateString("en-CA"); changed = true; }
  return changed;
}

// "code" or "code@host" -> { code, server }
function parseCode(s) {
  const m = String(s || "").trim().match(/^([A-Za-z0-9-]{12,64})(?:@([A-Za-z0-9.-]+(?::\d+)?))?$/);
  if (!m) return null;
  const host = m[2];
  const server = host ? (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? "http://" : "https://") + host : DEFAULT_SERVER;
  return server ? { code: m[1], server } : null;
}
function newCode() {
  const A = "abcdefghjkmnpqrstuvwxyz23456789", b = crypto.randomBytes(16);
  const s = [...b].map((x) => A[x % A.length]).join("");
  return s.match(/.{4}/g).join("-");
}
const inviteOf = (code, server) => {
  const host = server.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return server === DEFAULT_SERVER ? code : `${code}@${host}`;
};

async function cloud(method, { code, server }, member, body) {
  const url = `${server.replace(/\/+$/, "")}/v1/${code}${member ? "/" + member : ""}`;
  const r = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `the online service answered ${r.status}`);
  return Object.values(j.members || {});
}

const fileName = (card) => `${(card.name || "Walker").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 40) || "Walker"} ${card.id}.wtcoop`;
function folderSync(folder, card) {
  if (!fs.existsSync(folder)) throw new Error(`The shared folder isn't there: ${folder}`);
  // ours: one file, renamed if the name changed
  for (const f of fs.readdirSync(folder)) if (f.endsWith(` ${card.id}.wtcoop`) && f !== fileName(card)) fs.rmSync(path.join(folder, f), { force: true });
  const file = path.join(folder, fileName(card));
  fs.writeFileSync(file, JSON.stringify(card));
  const out = [];
  for (const f of fs.readdirSync(folder)) {
    if (!f.endsWith(".wtcoop") || f.endsWith(` ${card.id}.wtcoop`)) continue;
    try { const st = fs.statSync(path.join(folder, f)); if (st.size < 400000) out.push(JSON.parse(fs.readFileSync(path.join(folder, f), "utf8"))); } catch {}
  }
  return out;
}

// the card the page sent, with our id and the cheers we gave
function ownCard(d, card) {
  const c = state(d);
  return { ...card, app: APP, v: 1, id: c.me, updated: new Date().toISOString(), cheers: c.cheers.slice(-20) };
}

// one round: send our card wherever it's switched on, bring back everyone else's.
// Touches no data (the network can be slow): the caller merges what comes back into freshly loaded data.
async function exchange(settings, mine, { push = true } = {}) {
  const status = {}, got = [];
  if (settings.coopCode) {
    try {
      const cc = parseCode(settings.coopCode);
      if (!cc) throw new Error("the family code isn't right");
      got.push(["online", push ? await cloud("PUT", cc, mine.id, mine) : await cloud("GET", cc)]);
      status.online = { ok: true, at: new Date().toISOString() };
    } catch (e) { status.online = { ok: false, message: String(e.message || e).split("\n")[0] }; }
  }
  if (settings.coopFolder) {
    try { got.push(["folder", folderSync(settings.coopFolder, mine)]); status.folder = { ok: true, at: new Date().toISOString() }; }
    catch (e) { status.folder = { ok: false, message: String(e.message || e).split("\n")[0] }; }
  }
  return { got, status };
}

module.exports = { exchange, merge, state, ownCard, cleanCard, parseCode, newCode, inviteOf, cloud, fileName, DEFAULT_SERVER, APP };
