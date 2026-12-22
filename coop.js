// Walk together (co-op): progress cards shared with family or friends, three ways:
// - online: a small Cloudflare Worker (server/coop-worker.js), one secret family code;
// - a shared folder (Google Drive, OneDrive, Dropbox…): each app writes "<name> <id>.wtcoop" there and reads the others;
// - a file sent by hand (WhatsApp): saved and copied to the clipboard, opened on the other PC.
// A card holds name, route, km, steps and badges; and, only what the person switched on in Settings, their day
// (exercise, routine, weekly stats, badges, weight: "share"). Never photos or measurements.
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
  const share = cleanShare(c.share);
  return {
    app: APP, v: 1, id: c.id, name: str(c.name, 40), icon: str(c.icon, 16), lang: c.lang === "es" ? "es" : "en",
    updated: isNaN(Date.parse(c.updated)) ? new Date(0).toISOString() : new Date(c.updated).toISOString(),
    route: { id: str(r.id, 40), name: str(r.name, 120), end: str(r.end, 8), km: num(r.km, 1e5), len: num(r.len, 1e5),
      custom: !!r.custom, stops: Array.isArray(r.stops) ? r.stops.slice(0, 30).map((s) => [str(s?.[0], 60), num(s?.[1], 1e5)]) : [] },
    routes, totalKm: num(c.totalKm, 1e7), todayDate: /^\d{4}-\d{2}-\d{2}$/.test(c.todayDate) ? c.todayDate : "",
    todaySteps: num(c.todaySteps, 2e5), stepGoal: num(c.stepGoal, 2e5), weekSteps: num(c.weekSteps, 2e6),
    // the week's duel (Monday dates) and the family road (km walked since walking together)
    week: isDay(c.week) ? c.week : "", lastWeek: isDay(c.lastWeek) ? c.lastWeek : "", lastWeekSteps: num(c.lastWeekSteps, 2e6),
    ...(c.weekKm != null && { weekKm: num(c.weekKm, 2000) }), ...(c.lastWeekKm != null && { lastWeekKm: num(c.lastWeekKm, 2000) }),   // the duel, in km
    famKm: num(c.famKm, 1e5),
    days: Array.isArray(c.days) ? c.days.filter((x) => isDay(x?.date)).slice(-14).map((x) => ({ date: x.date, steps: Math.round(num(x.steps, 2e5)), km: +num(x.km, 300).toFixed(2), ...(x.minutes != null && { minutes: Math.round(num(x.minutes, 1440)) }),
      ...(x.runKm != null && { runKm: +num(x.runKm, 300).toFixed(2), runSteps: Math.round(num(x.runSteps || 0, 2e5)) }) })) : [],   // the last 14 days; runKm/runSteps: the part run (proposed to K-Fitness 2026-12-20)
    activeDays: Array.isArray(c.activeDays) ? c.activeDays.filter(isDay).slice(-31) : [],   // days with steps or exercise, the last 14
    famFrom: c.famFrom === "lanjaron" ? "lanjaron" : c.famFrom === "london" ? "london" : "",   // the end of the family road they start from
    stepsFrom: ["walks", "phone"].includes(c.stepsFrom) ? c.stepsFrom : "",   // walks: only logged walks (no step counter)
    badges: num(c.badges, 1e4), lastBadge: c.lastBadge ? { icon: str(c.lastBadge.icon, 8), title: str(c.lastBadge.title, 80), date: str(c.lastBadge.date, 10) } : null,
    cheers: Array.isArray(c.cheers) ? c.cheers.slice(-20).filter((x) => isId(x?.to) && !isNaN(Date.parse(x?.at))).map((x) => ({ to: x.to, at: new Date(x.at).toISOString() })) : [],
    ...(share && { share }),
    ...(c.myRoutes && { myRoutes: cleanMyRoutes(c.myRoutes) }),
    ...(cleanPhoto(c.photo) && { photo: c.photo }),
    ...(cleanHome(c.home) && { home: cleanHome(c.home) }),
    ...(Array.isArray(c.drops) && { drops: cleanDrops(c.drops) }),   // 🎁 presents left on a route; there at all (even empty): can pick them up (only people on this PC)
    ...(cleanTeam(c.teamGoal) && { teamGoal: cleanTeam(c.teamGoal) }),
    ...(Array.isArray(c.pairs) && { pairs: c.pairs.slice(0, 50).filter((p) => isId(p?.with) && Number(p?.km) > 0).map((p) => ({ with: p.with, km: +num(p.km, 40000).toFixed(1) })) }),
  };
}

// 🎁 presents left on a route (2026-12-22), only between the people on this PC: the next one to walk past `km` gets it
function cleanDrops(list) {
  const str = (v, n) => String(v ?? "").slice(0, n), out = [];
  for (const g of (Array.isArray(list) ? list : []).slice(-20)) {
    const km = Number(g?.km), len = Number(g?.len), pts = Math.round(Number(g?.pts));
    if (!g || !/^[a-z0-9-]{4,40}$/i.test(String(g.id)) || !g.route || !(km > 0 && km <= 1e5) || isNaN(Date.parse(g.at))) continue;
    if (g.what !== "treat" && !(g.what === "points" && pts >= 1 && pts <= 500)) continue;
    out.push({ id: String(g.id), route: str(g.route, 40), routeName: str(g.routeName, 120), len: len > 0 ? Math.min(len, 1e5) : 0, km, at: new Date(g.at).toISOString(),
      passed: (Array.isArray(g.passed) ? g.passed : []).filter(isId).slice(0, 50), what: g.what,
      ...(g.what === "points" ? { pts } : { item: { id: str(g.item?.id, 40), icon: str(g.item?.icon, 16) || "🎁", name: str(g.item?.name, 60) || "A treat", portion: str(g.item?.portion, 60) } }),
      ...(isId(g.to) && !isNaN(Date.parse(g.toAt)) && { to: g.to, toAt: new Date(g.toAt).toISOString() }) });
  }
  return out;
}
// how far a card's person is on a present's route (null: not on it). A route made in the app may have another id: name and length then
function kmOnDrop(c, g) {
  const r = c.route || {}, same = r.id === g.route || (r.custom && r.name === g.routeName && Math.abs(r.len - g.len) < 0.3);
  const L = [c.routes?.[g.route], same ? r.km : null].filter((x) => x != null);
  return L.length ? Math.max(...L) : null;
}
const isPast = (c, g) => { const k = kmOnDrop(c, g); return k != null && k >= g.km - 0.005; };
// a new present of mine; those already past it (as far as we know) can't get it
function dropGift(d, b) {
  const c = state(d), at = new Date().toISOString(), it = b.what === "treat" ? d.shop.find((s) => s.id === b.shop) : null;
  if (b.what === "treat" && (!it || it.eaten || it.gave)) throw new Error("that treat isn't there any more");
  if (d.gifts.filter((g) => !g.to).length >= 5) throw new Error("5 presents are out there already");
  const g = cleanDrops([{ ...b, id: crypto.randomBytes(6).toString("hex"), at, passed: [], to: null }])[0];
  if (!g || g.km < 0.1) throw new Error("that present can't be left here");
  g.passed = Object.values(c.friends).filter((f) => isPast(f, g)).map((f) => f.id);
  if (it) { g.shop = it.id; it.gave = g.id; }
  d.gifts.push(g);
  return g;
}
// changed my mind: only while nobody has found it
function takeBack(d, gid) {
  const g = d.gifts.find((x) => x.id === gid); if (!g) throw new Error("not found");
  if (g.to) throw new Error((g.toName || "Someone") + " has found it already");
  for (const s of d.shop) if (s.gave === gid) delete s.gave;
  d.gifts = d.gifts.filter((x) => x !== g);
}
// my presents: has anyone walked past one? Only my app decides, so only one person gets it. Online friends
// (no `drops` in the card) walk past without seeing it. Two at once: the one further along got there first
function settleGifts(d, cards) {
  const me = state(d).me; let n = 0;
  for (const g of d.gifts) {
    if (g.to) continue;
    const who = cards.filter((c) => c?.id && c.id !== me && Array.isArray(c.drops) && !g.passed.includes(c.id) && isPast(c, g))
      .sort((a, b) => kmOnDrop(b, g) - kmOnDrop(a, g) || a.id.localeCompare(b.id))[0];
    if (who) { g.to = who.id; g.toName = who.name || ""; g.toAt = new Date().toISOString(); n++; }
  }
  return n;
}
// the others' presents that are for me: into my data, once
function collectGifts(d, cards) {
  const me = state(d).me, now = new Date(), date = now.toLocaleDateString("en-CA"); let n = 0;
  for (const c of cards) for (const g of c?.id !== me && c?.drops || []) {
    if (g.to !== me || d.giftsGot.some((x) => x.id === g.id && x.from === c.id)) continue;
    d.giftsGot.push({ id: g.id, from: c.id, fromName: c.name || "", date, what: g.what, ...(g.what === "points" ? { pts: g.pts } : { item: g.item }), km: g.km, routeName: g.routeName });
    if (g.what === "treat") d.shop.push({ id: crypto.randomBytes(5).toString("hex"), date, time: now.toTimeString().slice(0, 5), item: g.item.id, cost: 0, from: c.name || "a friend", icon: g.item.icon, name: g.item.name, portion: g.item.portion });
    n++;
  }
  return n;
}

// 🎯 a goal for the whole group this week (proposed to K-Fitness 2026-12-18): { week: Monday, km, by: who set it }
function cleanTeam(t) {
  if (!t || typeof t !== "object" || !isDay(t.week)) return null;
  const km = Math.round(Number(t.km)); if (!(km >= 1 && km <= 10000)) return null;
  return { week: t.week, km, by: isId(t.by) ? t.by : "" };
}

// 🏠 their town (agreed with K-Fitness 2026-12-18, chat 1): only the town's name and its point rounded to 2 decimals (~1 km), never an address
function cleanHome(h) {
  if (!h || typeof h !== "object") return null;
  const name = String(h.name ?? "").trim().slice(0, 60), la = Number(h.lat), lo = Number(h.lon);
  if (!name) return null;
  const out = { name };
  if (Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180) { out.lat = +la.toFixed(2); out.lon = +lo.toFixed(2); }
  return out;
}

// their avatar picture (agreed with K-Fitness 2026-12-17): only a small inline webp/jpeg/png, never a link or svg; otherwise the emoji
const cleanPhoto = (v) => typeof v === "string" && v.length <= 24000 && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(v);

// 🗺️ routes someone made and chose to share (agreed with K-Fitness): at most 10, each at most 60 KB.
// legs stay as Google encoded polylines (5 decimals) until the person adds the route; then the page decodes them.
function cleanMyRoutes(list) {
  if (!Array.isArray(list)) return [];
  const str = (v, n) => String(v ?? "").trim().slice(0, n);
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
  const out = [];
  for (const r of list.slice(0, 10)) {
    try {
      if (!/^c-[a-z0-9]{4,20}$/.test(String(r?.id)) || JSON.stringify(r).length > 61440) continue;
      const stops = (r.stops || []).slice(0, 30).map((x) => [str(x?.[0], 60) || "Stop", +num(x?.[1]).toFixed(2)]);
      const at = (r.at || []).slice(0, 30).map((p) => [num(p?.[0]), num(p?.[1])]);
      const legs = (r.legs || []).slice(0, 29).map((l) => String(l));
      if (stops.length < 2 || at.length !== stops.length || legs.length !== stops.length - 1) continue;
      if (stops.some((x, i) => !Number.isFinite(x[1]) || (i && !(x[1] > stops[i - 1][1]))) || at.some((p) => !(Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180))) continue;
      if (legs.some((l) => !l || /[^\x3f-\x7e]/.test(l))) continue;   // polyline characters only
      const heights = Array.isArray(r.heights) ? r.heights.slice(0, 3000).map((h) => [num(h?.[0]), num(h?.[1])]).filter((h) => Number.isFinite(h[0]) && Number.isFinite(h[1]) && Math.abs(h[1]) < 9000) : [];
      const places = Array.isArray(r.places) ? r.places.slice(0, 300).map((x) => [str(x?.[0], 60), num(x?.[1])]).filter((x) => x[0] && Number.isFinite(x[1])) : [];
      out.push({ id: r.id, rev: Math.max(1, Math.min(1e6, Math.round(num(r.rev)) || 1)), name: str(r.name, 60) || "Route", end: str(r.end, 8) || "🏁", stops, at, legs, heights, places });
    } catch { /* skip it */ }
  }
  return out;
}

// "share": what each person chose to show of their day (each part has its own switch, off by default).
// Agreed with K-Fitness (docs/SHARE-FORMAT.md). Someone else's text: cut short here, escaped when shown, never given to an AI.
const KINDS = ["walk", "run", "bike", "row", "squat", "pushup", "crunch", "plank", "lunge", "bridge", "other"];
function cleanShare(s) {
  if (!s || typeof s !== "object" || Array.isArray(s)) return null;
  const str = (v, n = 80) => String(v ?? "").slice(0, n);
  const num = (v, max) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(n, max)) : 0; };
  const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
  const kind = (k) => (KINDS.includes(k) ? k : "other");
  const nums = (v, max) => arr(v, 20).map((x) => Math.round(num(x, max)));
  const out = { v: 1, date: isDay(s.date) ? s.date : "" };
  if (Array.isArray(s.exercise)) out.exercise = arr(s.exercise, 40).map((e) => {
    const x = { kind: kind(e?.kind), name: str(e?.name, 40) };
    if (Array.isArray(e?.sets)) x.sets = nums(e.sets, 1000);
    if (Array.isArray(e?.seconds)) x.seconds = nums(e.seconds, 3600);
    for (const [k, max] of [["minutes", 1440], ["km", 500], ["meters", 1e5]]) if (e?.[k] != null) x[k] = num(e[k], max);
    return x;
  });
  if (Array.isArray(s.routines)) out.routines = arr(s.routines, 10).map((r) => ({
    name: str(r?.name, 60),
    items: arr(r?.items, 20).map((i) => {
      const x = { kind: kind(i?.kind), name: str(i?.name, 40), sets: Math.round(num(i?.sets, 20)) || 1 };
      if (i?.seconds != null) x.seconds = Math.round(num(i.seconds, 3600)); else x.reps = Math.round(num(i?.reps, 1000));
      return x;
    }),
  }));
  if (s.stats && typeof s.stats === "object") out.stats = {
    weeks: arr(s.stats.weeks, 12).filter((w) => isDay(w?.from)).map((w) => ({ from: w.from, steps: num(w.steps, 2e6), km: num(w.km, 2000), minutes: num(w.minutes, 1e4), sessions: num(w.sessions, 500) })),
    streak: Math.round(num(s.stats.streak, 1e4)),
  };
  // badges not earned yet, with how far along (K-Fitness 2026-12-16): never secret ones or ones about weight, BMI or waist
  if (Array.isArray(s.goalsProgress)) out.goalsProgress = arr(s.goalsProgress, 200).filter((g) => g?.id && num(g.goal, 1e9) > 0)
    .map((g) => ({ id: str(g.id, 40), title: str(g.title, 80), icon: str(g.icon, 8), value: num(g.value, 1e9), goal: num(g.goal, 1e9), unit: str(g.unit, 12), ...(g.desc ? { desc: str(g.desc, 300) } : {}) }));
  if (Array.isArray(s.achievements)) out.achievements = arr(s.achievements, 200).map((a) => ({ id: str(a?.id, 40), title: str(a?.title, 80), icon: str(a?.icon, 8), date: isDay(a?.date) ? a.date : "", ...(a?.kf ? { kf: str(a.kf, 40) } : {}), ...(a?.desc ? { desc: str(a.desc, 300) } : {}) }));   // kf: K-Fitness's own id (one of its badges can be two of ours)
  // weight (and blood pressure from K-Fitness): plain, only when that person switched it on. An encrypted one is noted, not read.
  const h = s.health;
  if (h && typeof h === "object") out.health = h.alg ? { encrypted: true } : {
    weight: arr(h.weight, 90).filter((w) => isDay(w?.[0]) && num(w[1], 500) > 20).map((w) => [w[0], Math.round(num(w[1], 500) * 10) / 10]).sort((a, b) => a[0].localeCompare(b[0])),
    waist: arr(h.waist, 90).filter((w) => isDay(w?.[0]) && num(w[1], 300) > 30).map((w) => [w[0], Math.round(num(w[1], 300) * 10) / 10]).sort((a, b) => a[0].localeCompare(b[0])),   // cm (K-Fitness 2026-12-17)
    pressure: arr(h.pressure, 90).filter((p) => isDay(p?.[0])).map((p) => [p[0], Math.round(num(p[1], 300)), Math.round(num(p[2], 200)), Math.round(num(p[3], 250))]).sort((a, b) => a[0].localeCompare(b[0])),
  };
  return Object.keys(out).length > 2 ? out : null;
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
    if (via !== "home") delete card.drops;   // 🎁 only between the people on this PC
    const old = c.friends[card.id];
    if (old && old.updated >= card.updated) continue;
    const seen = c.seen[card.id] || "";
    const mine = card.cheers.filter((x) => x.to === c.me && x.at > seen);
    if (mine.length) { c.gotCheers += mine.length; c.seen[card.id] = mine[mine.length - 1].at; }
    c.friends[card.id] = card; c.via[card.id] = via; changed = true;
    // their days (a card has only the last 14): kept here so "Together, week by week" can show older weeks too
    if (via !== "home" && card.days.length) {
      const log = new Map((c.dayLog?.[card.id] || []).map((x) => [x[0], x]));
      for (const x of card.days) log.set(x.date, [x.date, x.steps, x.km, x.minutes ?? null]);
      (c.dayLog ||= {})[card.id] = [...log.values()].sort((a, b) => a[0].localeCompare(b[0])).slice(-120);
    }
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
  // WT_COOP_SERVER (tests) wins over a code's own host too: a test copy of real data must never reach the real family
  const server = process.env.WT_COOP_SERVER || (host ? (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? "http://" : "https://") + host : DEFAULT_SERVER);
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

// 🎁 presents are only between the people on this PC (the user, 2026-12-22): they never leave it, online, in a folder or in a file
const outside = ({ drops, ...card }) => card;

async function cloud(method, { code, server }, member, body) {
  const url = `${server.replace(/\/+$/, "")}/v1/${code}${member ? "/" + member : ""}`;
  const r = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(outside(body)) : undefined, signal: AbortSignal.timeout(15000) });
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
  fs.writeFileSync(file, JSON.stringify(outside(card)));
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

module.exports = { outside, dropGift, takeBack, settleGifts, collectGifts, cleanTeam, cleanHome, exchange, merge, state, ownCard, cleanCard, parseCode, newCode, inviteOf, cloud, fileName, DEFAULT_SERVER, APP };
