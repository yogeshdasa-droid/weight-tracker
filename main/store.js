// Everything about keeping the data: one weights.json per person, saved so that a crash or a power cut can't lose it.
// No Electron in here, so it can be tested on its own (test/store.test.js).
// - save(): written to a temporary file, flushed to the disk, then swapped in. Before that, the file there was is kept as
//   copies/weights-last.json, and once a day as copies/weights-<date>.json (the newest KEEP_DAYS).
// - load(): a file that can't be read is put aside (weights.damaged-<when>.json, never deleted) and the newest good copy
//   takes its place; onRecovered() tells the app, which tells the person. With no copy to go back to it throws a
//   DataDamaged error and touches nothing: the page then offers to restore a backup.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DEFAULT = {
  settings: {
    name: "",
    heightCm: null,
    startWeight: 80,
    startDate: "2026-10-01",
    goal: 65,
    scaleFolder: "",
    stepGoal: 10000,
    keepBand: 1, // 🎯 after the goal: how far from it the average may go, in kg (keep.js)
    keepAfter: "", // "I want to lose more": only a goal reached after this day counts
    reminderOn: false,
    reminderTime: "08:00",
    trayOn: false,
    startWithWindows: false,
    lang: "en",
    shareBuiltIn: "", // built-in routes shared with the people I walk with (👫), ids with commas
    hiddenRoutes: "", // built-in routes taken off the route list, ids with commas
    importReminder: true, // once a week, if the Samsung Health steps haven't been imported for 7+ days
    lastStepImport: "", // when steps were last imported from a phone export (ISO time)
    tmRoute: "", // the virtual route walked now (treadmill.js ROUTES id)
    setupDone: false, // the first-time setup was finished or skipped (setup.js)
    treadmillSteps: false, // add old treadmill sessions' steps to daily steps (for someone whose phone didn't count them)
    achievementSound: true,
    duelNudge: true, // in the evening, say so if someone is ahead in this week's duel (coop-ui.js duelNudge)
    autoBackup: false,
    backupFolder: "",
    lastAutoBackup: "",
  },
  entries: [],
  activity: [],
  measures: [],
  pressure: [], // ❤️ blood pressure, one a day (2026-12-21, the user asked): { date, time, sys, dia, pulse }
  shop: [], // 🛒 healthy treats bought with points (shop.js): { id, date, time, item, cost, eaten } (eaten: the date, once had)
  gifts: [], // 🎁 presents I left on a route: taken out 2026-12-22, kept because the points given count as spent in the shop
  giftsGot: [], // 🎁 presents I found (their points still count in the shop): { id, from, fromName, date, what, pts | item, km, routeName }
  // food (diary, recipes, favourites, own foods, matches), taken out 2026-12-19: kept as they are, in the file and the backups
  diary: [],
  recipes: [],
  favorites: [],
  myFoods: [],
  foodMatches: [],
  ignored: [], // scale photos deleted after an import: not offered again
  progress: [], // body progress photos (no longer shown): { id, date, pose, photo }
  workouts: [], // other exercise (exercise.js): { id, date, time, ex, name, sets, reps, sec, minutes, km, note }
  treadmill: [], // old treadmill sessions (taken out 2026-12-19; still counted in badges, the week and the report): { id, date, time, minutes, km, speed, steps… }
  routeResets: [], // a route started again from 0: { route, date, time, steps } (steps: the day's steps at that moment)
  routeMoves: [], // 🎒 km moved by hand: { id, date, time, steps, from, to, km }; from/to are a route id or "bag" (the backpack)
  routeLog: [], // when each route was chosen: { date, route }; a day's steps count on the route chosen then
  achievements: [], // unlocked achievements: { id, date }
  challenges: [], // the weekly duel's results (duel.js; list and done are from the weekly challenges, taken out 2026-12-22): { week (Monday), list: [{ id, t, g }], done: [id], duel: { won, me, best, n } }
  customRoutes: [], // routes made in the app: { id: "c-…", name, end (emoji), stops: [[name, km]], geo: { stops: [[lat, lon]], legs: [[[lat, lon]…]] } }
  schedule: [], scheduleLog: [], // 📅 the day's plan, taken out 2026-12-19: kept as it was
  sickDays: [], // "I don't feel well" days (streak.js): "YYYY-MM-DD", at most 2 in any 14 days; they don't break a streak
};
const KEEP_DAYS = 7;

let DATA_DIR = "";
// whose page is open (CURRENT), and whose files are being used right now (inside: withProfile, for as long as it runs)
let CURRENT = "main", inside = null;
const who = () => inside ?? CURRENT;
/** @type {(r: { person: string, name: string, from: Date, aside: string }) => void} */
let onRecovered = () => {};

const id = () => crypto.randomBytes(5).toString("hex");
const pad = (n) => String(n).padStart(2, "0");
const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;   // the day here, not in UTC
const isDate = (s) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s))) return false; const t = new Date(s + "T12:00"); return !Number.isNaN(+t) && localDay(t) === s; };   // a day that exists

class DataDamaged extends Error {
  /** @param {string} file */
  constructor(file) { super("The data file is damaged and there is no copy of it to go back to"); this.code = "DAMAGED"; this.file = file; this.status = 500; }
}

// ---------- files ----------
// antivirus and cloud folders hold a file for a moment on Windows: try again instead of failing
function patient(fn) {
  for (let i = 0; ; i++) {
    try { return fn(); } catch (e) {
      if (i >= 6 || !["EPERM", "EBUSY", "EACCES"].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * 2 ** i);
    }
  }
}
// all or nothing: the file is either the old one or the whole new one, also after a power cut
function writeSafe(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp", fd = fs.openSync(tmp, "w");
  try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  patient(() => fs.renameSync(tmp, file));
}
// is this our data? (settings an object, and every list a list or not there yet)
const LISTS = Object.keys(DEFAULT).filter((k) => k !== "settings");
const isObject = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const isData = (d) => isObject(d) && (d.settings == null || isObject(d.settings)) && LISTS.every((k) => d[k] == null || Array.isArray(d[k]));
function parse(text) {
  const d = JSON.parse(text.replace(/^\uFEFF/, ""));
  if (!isData(d)) throw new SyntaxError("not Weight Tracker data");
  return d;
}
const sig = (file) => { try { const s = fs.statSync(file); return s.mtimeMs + ":" + s.size; } catch { return ""; } };
const known = new Map();   // file → its signature when it was last read or written well, so a copy is never made of a bad one
const good = (file) => { if (known.get(file) === sig(file)) return true; try { parse(fs.readFileSync(file, "utf8")); return true; } catch { return false; } };

// ---------- copies ----------
const copiesDir = (file) => path.join(path.dirname(file), "copies");
// the copies of a person's data, newest first
function copiesOf(file) {
  const dir = copiesDir(file);
  let L; try { L = fs.readdirSync(dir); } catch { return []; }
  return L.filter((f) => /^weights-(last|\d{4}-\d{2}-\d{2})\.json$/.test(f)).map((f) => path.join(dir, f))
    .map((f) => ({ file: f, at: fs.statSync(f).mtimeMs })).sort((a, b) => b.at - a.at || (a.file.includes("last") ? -1 : 1));
}
function keepCopies(file) {
  if (!fs.existsSync(file) || !good(file)) return;
  const dir = copiesDir(file), day = path.join(dir, `weights-${localDay()}.json`);
  fs.mkdirSync(dir, { recursive: true });
  for (const to of [path.join(dir, "weights-last.json"), ...(fs.existsSync(day) ? [] : [day])]) {
    patient(() => fs.copyFileSync(file, to + ".tmp")); patient(() => fs.renameSync(to + ".tmp", to));
    const t = fs.statSync(file).mtime; fs.utimesSync(to, t, t);   // the copy says when its data is from
  }
  const days = fs.readdirSync(dir).filter((f) => /^weights-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  for (const f of days.slice(0, -KEEP_DAYS)) fs.rmSync(path.join(dir, f), { force: true });
}
// the file can't be read (or isn't there): the newest good copy takes its place
function recover(file) {
  for (const c of copiesOf(file)) {
    let text, d; try { text = fs.readFileSync(c.file, "utf8"); d = parse(text); } catch { continue; }
    const now = new Date(), when = `${localDay(now)}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const aside = path.join(path.dirname(file), `weights.damaged-${when}.json`), had = fs.existsSync(file);
    if (had) patient(() => fs.renameSync(file, aside));
    writeSafe(file, text); known.set(file, sig(file));
    onRecovered({ person: who(), name: String(d.settings?.name || ""), from: new Date(c.at), aside: had ? aside : "" });
    return d;
  }
  throw new DataDamaged(file);
}

// ---------- one person's data ----------
function sortAll(d) {
  const by = (k) => (a, b) => { const x = k(a), y = k(b); return x < y ? -1 : x > y ? 1 : 0; };
  d.entries.sort(by((e) => e.date + " " + (e.time || "12:00")));
  for (const k of ["activity", "measures", "pressure", "diary", "progress"]) d[k]?.sort(by((x) => x.date));
  d.treadmill?.sort(by((t) => t.date + (t.time || "")));
  return d;
}
function load() {
  const { file } = pathsOf(who());
  let d;
  if (fs.existsSync(file)) {
    const text = patient(() => fs.readFileSync(file, "utf8"));   // can't be opened at all: not damage, the error goes up
    try { d = parse(text); known.set(file, sig(file)); } catch { d = recover(file); }
  } else d = copiesOf(file).length ? recover(file) : structuredClone(DEFAULT);
  for (const k of LISTS) d[k] ||= [];
  d.settings = { ...DEFAULT.settings, ...d.settings };
  d.achievements = d.achievements.filter((a) => a && !/^((ch|perfect)-\d+|backup)$/.test(a.id));   // badges taken out, earned or not: weekly challenges, Safe and sound (2026-12-22, the user asked)
  return sortAll(d);   // always in order: "the last weigh-in" is the newest, however it was typed
}
function save(d) {
  const { file } = pathsOf(who()), text = JSON.stringify(sortAll(d), null, 2);
  try { keepCopies(file); } catch (e) { console.warn("copy of the data:", e.message); }   // no room for a copy must not stop the save
  writeSafe(file, text);
  known.set(file, sig(file));
}
// a backup's data, checked before it takes the place of what's there
function fromBackup(b) {
  if (b?.app !== "weight-tracker" || !b.data?.settings) throw new Error("That file isn't a Weight Tracker backup");
  if (!isData(b.data)) throw new Error("That backup is damaged");
  const d = structuredClone(b.data);
  for (const k of LISTS) d[k] ||= [];
  if (d.entries.some((e) => !/^\d{4}-\d{2}-\d{2}$/.test(e?.date) || !(Number(e?.weight) > 0))) throw new Error("That backup is damaged");
  return d;
}

// ---------- people: more than one person on this PC, each with their own data ----------
// The first person ("main") keeps weights.json and photos/ where they always were; others live in people/<id>/.
// profiles.json: { current, ids }. The page gets the person in its address (?p=<id>), so its own saved
// settings in the page (localStorage) are kept apart too (i18n.js).
const PROFILES = () => path.join(DATA_DIR, "profiles.json");
const isPerson = (x) => /^[a-f0-9]{10}$/.test(x);
const pathsOf = (pid) => pid === "main" ? { file: path.join(DATA_DIR, "weights.json"), photos: path.join(DATA_DIR, "photos") }
  : { file: path.join(DATA_DIR, "people", pid, "weights.json"), photos: path.join(DATA_DIR, "people", pid, "photos") };
function readProfiles() {
  let p = {}, ids = [];
  try { p = JSON.parse(fs.readFileSync(PROFILES(), "utf8")); ids = Array.isArray(p.ids) ? p.ids : []; }
  catch (e) { if (e.code !== "ENOENT") try { ids = fs.readdirSync(path.join(DATA_DIR, "people")); } catch {} }   // the list is damaged: everyone who has a folder
  ids = ["main", ...ids.filter((x) => isPerson(x) && (fs.existsSync(pathsOf(x).file) || copiesOf(pathsOf(x).file).length))];
  return { current: ids.includes(p?.current) ? p.current : "main", ids: [...new Set(ids)] };
}
const writeProfiles = (p) => writeSafe(PROFILES(), JSON.stringify(p, null, 2));
function useProfile(pid) { CURRENT = pid; }
// run fn with someone's files, then back. Only what runs at once counts: after an await it's the open person's again, so
// anything slow (network, dialogs) goes back in with withProfile, or it would save into whoever's page is open by then
function withProfile(pid, fn) { const was = inside; inside = pid; try { return fn(); } finally { inside = was; } }
// the same for each person on this PC (but `not`): someone whose data can't be read is left out, the rest go on
function eachPerson(fn, not = "") {
  const out = [];
  for (const pid of readProfiles().ids) if (pid !== not) try { out.push(withProfile(pid, () => fn(pid))); } catch (e) { console.warn("person " + pid + ":", e.message); }
  return out;
}

module.exports = {
  DEFAULT, KEEP_DAYS, DataDamaged, id, isDate, localDay, isData, load, save, sortAll, fromBackup, writeSafe, copiesOf,
  readProfiles, writeProfiles, useProfile, withProfile, eachPerson, pathsOf, isPerson,
  init(dir) { DATA_DIR = dir; inside = null; useProfile("main"); },
  set onRecovered(fn) { onRecovered = fn; },
  /** whose files are being used now */ get PROFILE() { return who(); },
  /** whose page is open */ get CURRENT() { return CURRENT; },
  get DATA_DIR() { return DATA_DIR; }, get DATA_FILE() { return pathsOf(who()).file; }, get PHOTO_DIR() { return pathsOf(who()).photos; },
};
