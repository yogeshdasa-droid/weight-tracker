// 📱 What came from a phone, into the data (phone.js fetches it). No Electron in here: test/inbox.test.js.
// The phone keeps each thing it sent until this PC says it has it, so nothing is lost on the way; what arrives twice is
// known by its id and only counts once.
const { cleanEntry, cleanWorkout, putActivity } = require("./records");
const { id } = require("./store");
const WALK = require("../walk");

const KEEP_IDS = 500;   // more than an inbox holds (300), so whatever is still in it is always recognised
class NotYet extends Error {}   // the person isn't set up yet: it stays in the inbox

// one item into the data, checked like the app's own forms; says what it was
function apply(d, it) {
  if (it.kind === "weight") {
    const e = cleanEntry({ date: it.date, time: /^\d\d:\d\d$/.test(it.time || "") ? it.time : "", weight: it.weight });
    d.entries.push({ ...e, id: id(), from: "phone" });
    return `⚖️ ${e.weight} kg`;
  }
  if (it.kind === "steps") {
    const n = Math.round(Number(it.steps)); if (!(n >= 0)) throw new Error("the steps look wrong");
    const { day, walk, total } = WALK.logSteps(d.activity.find((x) => x.date === it.date), { steps: n, brisk: !!it.brisk, mode: it.mode === "set" ? "set" : "add", walk: it.walk && n > 0 ? { minutes: Number(it.minutes) || 0, km: Number(it.km) || 0 } : null }, d);
    putActivity(d, it.date, day);
    if (walk) return `🚶 ${walk.km} km, ${walk.minutes} min`;
    return it.mode === "set" ? `👟 ${n.toLocaleString("en-GB")}` : `👟 +${n.toLocaleString("en-GB")} (${total.toLocaleString("en-GB")})`;
  }
  if (it.kind === "exercise") {
    const w = cleanWorkout(it);
    d.workouts.push({ id: id(), ...w, from: "phone" });
    return "💪 " + w.ex;
  }
  throw new Error("this version of the app doesn't know it: update the app");
}

// everything waiting, into the data. done: what was added; bad: what couldn't be, and why (the phone shows it);
// ids and upto: what may leave the inbox (upto for the service as it was before it knew ids: the last one with nothing
// still waiting before it)
function takeItems(d, items) {
  const s = d.settings, ready = d.entries.length > 0 || s.setupDone;
  const had = Array.isArray(s.phoneIds) ? s.phoneIds : [], known = new Set(had);
  const done = [], bad = [], ids = []; let upto = 0, waiting = false, fresh = 0;
  for (const it of [...items].sort((a, b) => a.n - b.n)) {
    const key = String(it.id || "n" + it.n).slice(0, 40);
    if (!known.has(key) && !(!it.id && it.n <= (s.phoneSeen || 0))) {
      if (!ready) { waiting = true; continue; }
      try { done.push(apply(d, it)); } catch (err) { bad.push({ id: key, why: String(err.message).slice(0, 120), what: it.kind }); }
      known.add(key); had.push(key); fresh++;
    }
    ids.push(key); if (!waiting) upto = Math.max(upto, Number(it.n) || 0);
  }
  if (fresh) {
    s.phoneIds = had.slice(-KEEP_IDS); s.phoneSeen = Math.max(s.phoneSeen || 0, upto); s.phoneLast = new Date().toISOString();
    if (bad.length) s.phoneBad = [...(s.phoneBad || []), ...bad.map(({ id, why }) => ({ id, why }))].slice(-20);
  }
  return { done, bad, ids, upto, changed: fresh > 0 };
}
// what the phone is told: the last things taken, and those that couldn't be added
const ackOf = (s) => ({ ids: (s.phoneIds || []).slice(-200), bad: s.phoneBad || [] });

module.exports = { takeItems, ackOf, apply };
