// Every record that goes into the data is checked here first, whether it was typed in the app, on the phone or came from
// someone else on this PC: known kinds, real dates, numbers in range. No Electron in here (test/records.test.js).
const { id, isDate, localDay } = require("./store");
const WALK = require("../walk");

const nowTime = () => new Date().toTimeString().slice(0, 5);
const num = (v, min, max, label, round = 2) => {
  if (v === "" || v == null) return null;
  const n = parseFloat(v);
  if (!(n >= min && n <= max)) throw new Error(`${label} looks wrong`);
  return Math.round(n * 10 ** round) / 10 ** round;
};

/** a weigh-in; `old` when one is being changed
 * @returns {{ id?: string, date?: string, time?: string, weight?: number, note?: string, photo?: string, source?: string, from?: string }} */
function cleanEntry(b, old = {}) {
  const e = /** @type {any} */ ({ ...old });
  if ("date" in b) { if (!isDate(b.date)) throw new Error("date is not valid"); e.date = b.date; }
  if ("time" in b) e.time = String(b.time || "").slice(0, 5);
  if ("weight" in b) { e.weight = num(b.weight, 20, 400, "weight"); if (e.weight == null) throw new Error("weight is required"); }
  if ("note" in b) e.note = String(b.note || "").slice(0, 500);
  return e;
}
// one session of other exercise, checked: a known kind, numbers in range, something done
const EX_IDS = ["squats", "pushups", "abs", "lunges", "plank", "rowing", "bike", "other"];
function cleanWorkout(b) {
  if (!EX_IDS.includes(b.ex)) throw new Error("unknown exercise");
  if (!isDate(b.date)) throw new Error("date is not valid");
  const n = (v, max, dec = 0) => { if (v === "" || v == null) return null; const x = Number(v); if (!Number.isFinite(x) || x < 0 || x > max) throw new Error("a number is out of range"); return dec ? +x.toFixed(dec) : Math.round(x); };
  const now = new Date();
  const w = { date: b.date, time: b.date === now.toLocaleDateString("en-CA") ? now.toTimeString().slice(0, 5) : "", ex: b.ex,
    sets: n(b.sets, 20), reps: n(b.reps, 5000), sec: n(b.sec, 1800), minutes: n(b.minutes, 600), km: n(b.km, 500, 3), note: String(b.note || "").slice(0, 200) };
  if (b.ex === "other") { w.name = String(b.name || "").trim().slice(0, 40); if (!w.name) throw new Error("give the exercise a name"); }
  for (const k of Object.keys(w)) if (w[k] == null) delete w[k];
  if (!w.reps && !w.sec && !w.minutes && !w.km) throw new Error("enter what you did");
  return w;
}

// a made-in-the-app route from the page, checked: 2–30 stops with km going up, and a walking line for each leg
function cleanRoute(b) {
  const num = (v) => { const n = Number(v); if (!Number.isFinite(n)) throw new Error("bad route"); return n; };
  const pt = (p) => { const la = num(p?.[0]), lo = num(p?.[1]); if (Math.abs(la) > 90 || Math.abs(lo) > 180) throw new Error("bad route"); return [+la.toFixed(5), +lo.toFixed(5)]; };
  const stops = Array.isArray(b.stops) ? b.stops.slice(0, 30).map((x) => [String(x?.[0] || "").trim().slice(0, 60) || "Stop", +num(x?.[1]).toFixed(2)]) : [];
  if (stops.length < 2) throw new Error("A route needs at least two stops");
  stops[0][1] = 0;
  for (let i = 1; i < stops.length; i++) if (!(stops[i][1] > stops[i - 1][1])) throw new Error("bad route");
  const g = b.geo || {};
  const gs = Array.isArray(g.stops) ? g.stops.map(pt) : [], legs = Array.isArray(g.legs) ? g.legs.map((l) => (Array.isArray(l) ? l.slice(0, 5000).map(pt) : [])) : [];
  if (gs.length !== stops.length || legs.length !== stops.length - 1 || legs.some((l) => l.length < 2)) throw new Error("bad route");
  const rid = /^c-[a-z0-9]{4,20}$/.test(String(b.id)) ? String(b.id) : "c-" + id();
  const r = { id: rid, name: String(b.name || "").trim().slice(0, 60) || "My route", end: String(b.end || "🏁").slice(0, 8), stops, geo: { stops: gs, legs } };
  // from someone you walk with (🗺️ routes shared, agreed with K-Fitness): who made it, its version, and the heights
  // and villages its maker worked out (used as they are, so both apps show the same)
  if (b.from && /^[a-z0-9-]{4,40}$/i.test(String(b.from.id))) r.from = { id: String(b.from.id), name: String(b.from.name || "").slice(0, 40) };
  if (b.rev != null) r.rev = Math.max(1, Math.min(1e6, Math.round(num(b.rev))));
  if (Array.isArray(b.heights)) r.heights = b.heights.slice(0, 3000).map((h) => [+num(h?.[0]).toFixed(3), Math.round(num(h?.[1]))]).filter((h) => h[0] >= 0 && Math.abs(h[1]) < 9000);
  if (Array.isArray(b.places)) r.places = b.places.slice(0, 300).map((x) => [String(x?.[0] || "").trim().slice(0, 60), +num(x?.[1]).toFixed(2)]).filter((x) => x[0]);
  return r;
}
// a day's steps, walking minutes, water and note (Log a day; also for another person on this PC)
function putActivity(d, date, b) {
  if (!isDate(date)) throw new Error("date is not valid");
  const n = (v, max) => (v === "" || v == null ? null : Math.round(num(v, 0, max, "a number")));
  const a = { date, steps: n(b.steps, 200000), walkMin: n(b.walkMin, 1440), water: n(b.water, 50), note: String(b.note || "").slice(0, 300) };
  // km as the phone's step app counts them (Log a day, 2026-12-20); left out, the km come from the steps and the stride
  const km = b.km === "" || b.km == null ? null : Math.round(num(b.km, 0, 300, "km") * 1000) / 1000;
  if (km != null) a.km = km;
  // 🏃 how many of the day's steps were brisk (longer stride; walk.js)
  const brisk = n(b.brisk, 200000);
  if (brisk && a.steps) a.brisk = Math.min(brisk, a.steps);
  if (a.steps == null && a.walkMin == null && a.water == null) throw new Error("enter steps, walking minutes or water");
  const had = d.activity.find((x) => x.date === date);
  // 🚶 the day's single walks ("one walk, without stopping", 2026-12-22), for the badges: their steps are part of the day's.
  // Kept whatever way the day is saved, unless they no longer fit in its steps; a brisk walk's steps stay brisk
  const moved = b.oldDate && b.oldDate !== date ? d.activity.find((x) => x.date === b.oldDate) : null;
  const walks = [...(had?.walks || []), ...(moved?.walks || [])];
  if (b.walk) {
    const w = { id: id(), steps: Math.round(num(b.walk.steps, 1, 200000, "the walk's steps")), minutes: Math.round(num(b.walk.minutes, 1, 1440, "the walk's minutes")), km: num(b.walk.km, 0, 300, "the walk's km", 2) };
    if (b.walk.brisk) w.brisk = true;
    if (b.walk.real) w.real = true;   // its km were measured (walk.js)
    walks.push(w);
  }
  const fit = WALK.fitWalks(walks, a.steps);
  if (fit.length) {
    a.walks = fit;
    const bk = Math.min(a.steps, Math.max(a.brisk || 0, fit.reduce((t, w) => t + (w.brisk ? w.steps : 0), 0)));
    if (bk) a.brisk = bk;
    if (a.walks.some((w) => w.real)) a.walkMin = Math.min(1440, WALK.dayMin(a, d));   // a measured walk's own minutes
  }
  if (had?.source && had.steps === a.steps) a.source = had.source; // steps still from the phone import
  if (b.oldDate && b.oldDate !== date) d.activity = d.activity.filter((x) => x.date !== b.oldDate);
  d.activity = d.activity.filter((x) => x.date !== date).concat(a);
}

// a walker picture: a small inline webp/jpeg/png only (same rule as cleanCard in coop.js), "" removes it
function checkPhoto(x) {
  const v = String(x || "");
  if (v && !(v.length <= 24000 && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(v))) throw new Error("that picture can't be used");
  return v;
}
// 🎒 a move of km between this person's own routes and backpack (routeMoves, see ledger() in treadmill.js)
function addMove(d, b) {
  const end = (x) => (x === "bag" ? "bag" : String(x || "").replace(/[^a-z0-9-]/g, "").slice(0, 40));
  const from = end(b.from), to = end(b.to), km = Math.round(Number(b.km) * 100) / 100;
  if (!from || !to || from === to) throw new Error("choose where from and where to");
  if (!(km >= 0.01 && km <= 10000)) throw new Error("how many km?");
  const now = new Date();
  d.routeMoves.push({ id: id(), date: now.toLocaleDateString("en-CA"), time: now.toTimeString().slice(0, 5), steps: Math.max(0, Math.round(Number(b.steps) || 0)), from, to, km });
  d.routeMoves = d.routeMoves.slice(-500);
}
// the route walked from now on, with the day's steps so far: steps before the switch stay on the route walked before it
function chooseRoute(d, route, steps) {
  const r = routeId(route); if (!r) throw new Error("no route");
  const st = Math.max(0, Math.round(Number(steps) || 0)), date = localDay(), last = d.routeLog[d.routeLog.length - 1];
  if (last && last.date === date && (last.steps || 0) === st) d.routeLog.pop();   // switched again without walking: the last choice counts
  d.routeLog.push(st ? { date, route: r, steps: st } : { date, route: r });
  d.settings.tmRoute = r;
}
const routeId = (x) => String(x || "").replace(/[^a-z0-9-]/g, "").slice(0, 40);
// badges earned: the page works them out, this keeps the day each was first earned; how many were new
function addAchievements(d, ids) {
  const have = new Set(d.achievements.map((a) => a.id)); let n = 0;
  for (const x of Array.isArray(ids) ? ids.slice(0, 500) : []) {
    const aid = String(x).replace(/[^a-z0-9-]/g, "").slice(0, 60);
    if (aid && !have.has(aid)) { d.achievements.push({ id: aid, date: localDay() }); have.add(aid); n++; }
  }
  return n;
}

module.exports = { num, cleanEntry, cleanWorkout, cleanRoute, putActivity, checkPhoto, addMove, chooseRoute, routeId, addAchievements, nowTime };
