// Weight Tracker - Electron main process.
// Serves the page and a small JSON API over the app:// scheme, and handles the
// desktop parts: updates, tray + reminders, backups, Excel export, PDF reports,
// and reading scale photos with Claude.
// Data lives in the user's app-data folder, never inside the app or the repo.
const { app, BrowserWindow, protocol, ipcMain, shell, Menu, Tray, Notification, dialog, nativeImage, utilityProcess, powerMonitor } = require("electron");
const { autoUpdater } = require("electron-updater");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { writeXlsx } = require("./xlsx");
const scale = require("./scale-reader");
const coach = require("./coach");
const off = require("./off");
const coop = require("./coop");
// testing with no internet: WT_OFFLINE=1 makes every fetch of the main process fail (the page is cut off over the debugger)
if (process.env.WT_OFFLINE) globalThis.fetch = () => Promise.reject(new Error("no internet (WT_OFFLINE)"));

const IMG_EXT = [".jpg", ".jpeg", ".png", ".webp"];
let DATA_DIR, PHOTO_DIR, DATA_FILE, win, tray, quitting = false;

const DEFAULT = {
  settings: {
    name: "",
    heightCm: null,
    startWeight: 80,
    startDate: "2026-10-01",
    goal: 65,
    scaleFolder: "",
    stepGoal: 10000,
    waterGoal: 8,
    kcalGoal: 1800,
    proteinGoal: 80,
    fiberGoal: 30,
    reminderOn: false,
    reminderTime: "08:00",
    trayOn: false,
    startWithWindows: false,
    coachEngine: "local",
    localUrl: "http://localhost:11434/v1",
    localModel: "",
    voiceName: "af_heart",
    lang: "en",
    hiddenRoutes: "", // built-in routes taken off the route list, ids with commas
    weeklyReminder: true,
    mealReminder: true,
    mealReminderTime: "20:00",
    importReminder: true, // once a week, if the Samsung Health steps haven't been imported for 7+ days
    lastStepImport: "", // when steps were last imported from a phone export (ISO time)
    treadmillGoalMin: 30,
    treadmillWeekKm: 15,
    tmRoute: "", // the virtual route walked now (treadmill.js ROUTES id)
    setupDone: false, // the first-time setup was finished or skipped (setup.js)
    routeSource: "treadmill", // what moves you along the route: "treadmill" km or all daily "steps"
    treadmillOn: true, // show the treadmill card
    treadmillSteps: false, // add treadmill steps to daily steps (when no phone app counts them)
    achievementSound: true,
    duelNudge: true, // in the evening, say so if someone is ahead in this week's duel (coop-ui.js duelNudge)
    autoBackup: false,
    backupFolder: "",
    lastAutoBackup: "",
  },
  entries: [],
  activity: [],
  measures: [],
  diary: [],
  recipes: [],
  favorites: [],
  myFoods: [],
  ignored: [],
  progress: [], // body progress photos: { id, date, pose, photo }
  workouts: [], // other exercise (exercise.js): { id, date, time, ex, name, sets, reps, sec, minutes, km, note }
  treadmill: [], // walking treadmill sessions: { id, date, time, minutes, km, speed, incline, kcal, steps, hr, source, photo }
  routeResets: [], // a route started again from 0: { route, date, time, steps } (steps: the day's steps at that moment)
  routeMoves: [], // 🎒 km moved by hand: { id, date, time, steps, from, to, km }; from/to are a route id or "bag" (the backpack)
  routeLog: [], // when each route was chosen: { date, route }; with routeSource "steps", a day's steps count on the route chosen then
  achievements: [], // unlocked achievements: { id, date }
  challenges: [], // weekly challenges (challenges.js): { week (Monday), list: [{ id, t, g }], done: [id], duel: { won, me, best, n } }
  customRoutes: [], // routes made in the app: { id: "c-…", name, end (emoji), stops: [[name, km]], geo: { stops: [[lat, lon]], legs: [[[lat, lon]…]] } }
  schedule: [], // 📅 the day's plan (schedule.js): { id, time "HH:MM", kind: walk|routine|treadmill|weigh|other, name, days "1234567" (Monday = 1) }
  scheduleLog: [], // answers to the reminders: { date, id, answer: go|later|no, until "HH:MM" (later) }
  sickDays: [], // "I don't feel well" days (streak.js): "YYYY-MM-DD", at most 2 in any 14 days; they don't break a streak
  foodMatches: [], // food names from imported meals -> a food here: { name, id } (id 0 = no match)
};
const NUM_SETTINGS = ["getUpMin", "startWeight", "goal", "stepGoal", "waterGoal", "heightCm", "kcalGoal", "proteinGoal", "fiberGoal", "treadmillGoalMin", "treadmillWeekKm"];
const STR_SETTINGS = ["startDate", "scaleFolder", "name", "reminderTime", "coachEngine", "localUrl", "localModel", "voiceEngine", "voiceName", "backupFolder", "mealReminderTime", "tmRoute", "routeSource", "lang", "hiddenRoutes", "walkerIcon", "exPlan", "famFrom", "routeWith", "theme"];
const BOOL_SETTINGS = ["duelNudge", "getUpOn", "simpleMode", "reminderOn", "trayOn", "startWithWindows", "weeklyReminder", "autoBackup", "mealReminder", "animationsOn", "achievementSound", "treadmillOn", "treadmillSteps", "setupDone", "importReminder", "foodOn",
  "shareExercise", "shareRoutine", "shareStats", "shareBadges", "shareProgress", "shareWeight", "shareWaist", "shareOnline"];   // walk together: what this person shows of their day
// files of the app itself that the page may load
const APP_FILES = new Set(["index.html", "i18n.js", "setup.js", "walk.js", "activity.js", "homes.js", "health.js", "hud.js", "weekly.js", "together.js", "treadmill.js", "achievements.js", "foods.js", "foods.json", "nutrition.js", "diary.js", "report.html", "report.js", "coach-ui.js", "today.js", "assets/how-to-measure.webp", "routes-geo.json", "relieve.json", "routemap.js", "coop-ui.js", "help.js", "route-extras.js", "exercise.js", "figures.js", "weight-insights.js", "challenges.js", "people.js", "phone.js", "streak.js", "schedule.js",
  "node_modules/leaflet/dist/leaflet.js", "node_modules/leaflet/dist/leaflet.css",
  "node_modules/leaflet/dist/images/layers.png", "node_modules/leaflet/dist/images/layers-2x.png",
  "node_modules/maplibre-gl/dist/maplibre-gl.js", "node_modules/maplibre-gl/dist/maplibre-gl.css", "node_modules/@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js"]);

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

// ---------- storage ----------
const id = () => crypto.randomBytes(5).toString("hex");
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s));
function load() {
  const d = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) : structuredClone(DEFAULT);
  for (const k of Object.keys(DEFAULT)) if (k !== "settings") d[k] ||= [];
  d.settings = { ...DEFAULT.settings, ...d.settings };
  return d;
}
function save(d) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(d, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}
// ---------- people: more than one person on this PC, each with their own data ----------
// The first person ("main") keeps weights.json and photos/ where they always were; others live in people/<id>/.
// profiles.json: { current, ids }. The page gets the person in its address (?p=<id>), so its own saved
// settings in the page (localStorage) are kept apart too (i18n.js).
const PROFILES = () => path.join(DATA_DIR, "profiles.json");
const pathsOf = (pid) => pid === "main" ? { file: path.join(DATA_DIR, "weights.json"), photos: path.join(DATA_DIR, "photos") }
  : { file: path.join(DATA_DIR, "people", pid, "weights.json"), photos: path.join(DATA_DIR, "people", pid, "photos") };
function readProfiles() {
  let p = {}; try { p = JSON.parse(fs.readFileSync(PROFILES(), "utf8")); } catch {}
  const ids = ["main", ...(Array.isArray(p.ids) ? p.ids : []).filter((x) => /^[a-f0-9]{10}$/.test(x) && fs.existsSync(pathsOf(x).file))];
  return { current: ids.includes(p.current) ? p.current : "main", ids: [...new Set(ids)] };
}
const writeProfiles = (p) => fs.writeFileSync(PROFILES(), JSON.stringify(p, null, 2));
let PROFILE = "main";
function useProfile(pid) { PROFILE = pid; ({ file: DATA_FILE, photos: PHOTO_DIR } = pathsOf(pid)); }
// run fn with another person's files (all sync), then back
function withProfile(pid, fn) { const was = PROFILE; useProfile(pid); try { return fn(); } finally { useProfile(was); } }
const pageUrl = () => "app://local/index.html" + (PROFILE === "main" ? "" : "?p=" + PROFILE);
const nameOfProfile = (pid) => withProfile(pid, () => { const s = load().settings; return { id: pid, name: s.name || "", icon: s.walkerIcon || "🚶", photo: s.walkerPhoto || "", online: !!s.shareOnline }; });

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
function sortAll(d) {
  const k = (e) => e.date + " " + (e.time || "12:00");
  d.entries.sort((a, b) => (k(a) < k(b) ? -1 : k(a) > k(b) ? 1 : 0));
  d.activity.sort((a, b) => (a.date < b.date ? -1 : 1));
  d.measures.sort((a, b) => (a.date < b.date ? -1 : 1));
  d.diary.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  d.treadmill.sort((a, b) => ((a.date + (a.time || "")) < (b.date + (b.time || "")) ? -1 : 1));
  d.progress.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function savePhoto(dataUrl, date, prefix = "") {
  const [head, b64] = String(dataUrl).split(",");
  if (!/^data:image\/(jpeg|png);base64$/.test(head) || !b64) throw new Error("That photo couldn't be read");
  const ext = head.includes("png") ? ".png" : ".jpg";
  const name = `${prefix}${date}_${id()}${ext}`;
  fs.mkdirSync(PHOTO_DIR, { recursive: true });
  fs.writeFileSync(path.join(PHOTO_DIR, name), Buffer.from(b64, "base64"));
  return name;
}

function guessDateTime(full) {
  const fn = path.basename(full);
  const pats = [
    /(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})/, // 20261022_073424
    /(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})/, // photo_2026-12-10_09-29-16
    /(\d{4})(\d{2})(\d{2})-WA/, // IMG-20260924-WA0008
    /(\d{4})-(\d{2})-(\d{2})/,
  ];
  for (const p of pats) {
    const m = fn.match(p);
    if (m) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: m[4] ? `${m[4]}:${m[5]}` : "", sec: m[6] ? +m[6] : null };
  }
  const t = fs.statSync(full).mtime;
  const pad = (n) => String(n).padStart(2, "0");
  return { date: `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`, time: `${pad(t.getHours())}:${pad(t.getMinutes())}`, sec: t.getSeconds() };
}

const num = (v, min, max, label, round = 2) => {
  if (v === "" || v == null) return null;
  const n = parseFloat(v);
  if (!(n >= min && n <= max)) throw new Error(`${label} looks wrong`);
  return Math.round(n * 10 ** round) / 10 ** round;
};

function cleanEntry(b, old = {}) {
  const e = { ...old };
  if ("date" in b) { if (!isDate(b.date)) throw new Error("date is not valid"); e.date = b.date; }
  if ("time" in b) e.time = String(b.time || "").slice(0, 5);
  if ("weight" in b) { e.weight = num(b.weight, 20, 400, "weight"); if (e.weight == null) throw new Error("weight is required"); }
  if ("note" in b) e.note = String(b.note || "").slice(0, 500);
  return e;
}
function cleanDiary(b, old = {}) {
  const e = { ...old };
  if ("date" in b) { if (!isDate(b.date)) throw new Error("date is not valid"); e.date = b.date; }
  if ("meal" in b) { if (!["breakfast", "lunch", "dinner", "snacks"].includes(b.meal)) throw new Error("meal is not valid"); e.meal = b.meal; }
  if ("kind" in b) { if (!["food", "recipe"].includes(b.kind)) throw new Error("kind is not valid"); e.kind = b.kind; }
  if ("ref" in b) e.ref = b.kind === "recipe" || e.kind === "recipe" ? String(b.ref) : parseInt(b.ref, 10);
  if ("grams" in b) e.grams = num(b.grams, 0.1, 5000, "amount", 1);
  if ("servings" in b) e.servings = num(b.servings, 0.05, 50, "servings", 2);
  if ("label" in b) e.label = String(b.label || "").slice(0, 80);
  if ("name" in b) e.name = String(b.name || "").slice(0, 200);
  return e;
}
// an imported meal: its own nutrient totals instead of a link to a food
function cleanMeal(b) {
  if (!isDate(b.date)) throw new Error("date is not valid");
  if (!["breakfast", "lunch", "dinner", "snacks"].includes(b.meal)) throw new Error("meal is not valid");
  const nutr = {};
  for (const k of FOOD_KEYS) if (b.nutr?.[k] != null && b.nutr[k] !== "") { const v = num(b.nutr[k], 0, k === "kcal" ? 20000 : 1000000, k, 3); if (v != null) nutr[k] = v; }
  if (nutr.kcal == null) throw new Error("a meal has no calories");
  return {
    date: b.date, meal: b.meal, kind: "meal",
    name: String(b.name || "Imported meal").slice(0, 500),
    grams: num(b.grams, 0, 100000, "amount", 1),
    source: String(b.source || "import").slice(0, 40),
    importKey: String(b.importKey || "").slice(0, 600),
    nutr,
  };
}
// a treadmill session; minutes and km are needed, the rest is what the display showed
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
function cleanTreadmill(b, old = {}) {
  const t = { ...old };
  if ("date" in b) { if (!isDate(b.date)) throw new Error("date is not valid"); t.date = b.date; }
  if ("time" in b) t.time = /^\d\d:\d\d$/.test(b.time || "") ? b.time : "";
  if ("minutes" in b) t.minutes = num(b.minutes, 0.5, 600, "minutes", 1);
  if ("km" in b) t.km = num(b.km, 0.01, 100, "distance", 2);
  if ("speed" in b) t.speed = num(b.speed, 0.5, 25, "speed", 1);
  if ("incline" in b) t.incline = num(b.incline, 0, 20, "incline", 1);
  if ("kcal" in b) t.kcal = num(b.kcal, 0, 5000, "calories", 0);
  if ("steps" in b) t.steps = num(b.steps, 0, 100000, "steps", 0);
  if ("hr" in b) t.hr = num(b.hr, 30, 230, "heart rate", 0);
  if ("note" in b) t.note = String(b.note || "").slice(0, 300);
  if ("source" in b) t.source = ["live", "photo", "manual"].includes(b.source) ? b.source : "manual";
  if ("route" in b) t.route = String(b.route || "").replace(/[^a-z0-9-]/g, "").slice(0, 40);
  if (!t.minutes || !t.km) throw new Error("enter the minutes and the distance");
  if (t.speed == null) t.speed = Math.round(t.km / (t.minutes / 60) * 10) / 10;
  return t;
}
function cleanRecipe(b, old = {}) {
  const r = { ...old };
  if ("name" in b) { r.name = String(b.name || "").trim().slice(0, 120); if (!r.name) throw new Error("give the recipe a name"); }
  if ("servings" in b) r.servings = num(b.servings, 1, 100, "servings", 1) || 1;
  if ("items" in b) {
    if (!Array.isArray(b.items) || !b.items.length) throw new Error("add at least one ingredient");
    r.items = b.items.map((i) => ({ foodId: parseInt(i.foodId, 10), grams: num(i.grams, 0.1, 10000, "ingredient amount", 1) }));
  }
  if ("note" in b) r.note = String(b.note || "").slice(0, 500);
  return r;
}

// a food the user typed in or saved from Open Food Facts; values are per 100 g
const FOOD_KEYS = ["kcal", "protein", "fiber", "carbs", "sugar", "fat", "satfat", "ala", "omega6", "cholesterol", "calcium", "iron", "magnesium",
  "potassium", "zinc", "phosphorus", "selenium", "sodium", "copper", "manganese", "vitB12", "vitD", "folate", "vitC", "vitA", "vitE", "vitK",
  "vitB6", "thiamin", "riboflavin", "niacin", "choline", "caffeine", "lysine", "leucine", "water"];
function cleanFood(b, old = {}) {
  const f = { ...old };
  if ("name" in b) { f.name = String(b.name || "").trim().slice(0, 150); if (!f.name) throw new Error("give the food a name"); }
  if ("brand" in b) f.brand = String(b.brand || "").trim().slice(0, 100);
  if ("source" in b) f.source = b.source === "off" ? "off" : "own";
  if ("code" in b) f.code = String(b.code || "").replace(/\D/g, "").slice(0, 20);
  if ("veg" in b) f.veg = ["yes", "no", "unknown"].includes(b.veg) ? b.veg : "unknown";
  if ("portion" in b) {
    const g = num(b.portion?.[1], 0.1, 5000, "serving size", 1);
    f.portion = g ? [String(b.portion[0] || "1 serving").slice(0, 60), g] : undefined;
  }
  for (const k of FOOD_KEYS) if (k in b) {
    const v = num(b[k], 0, k === "kcal" ? 1000 : 100000, k, 3);
    if (v == null) delete f[k]; else f[k] = v;
  }
  if (f.kcal == null) throw new Error("enter the calories");
  return f;
}

// ---------- API ----------
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };
function file(p) {
  if (!fs.existsSync(p) || !fs.statSync(p).isFile()) return json({ error: "not found" }, 404);
  // no-cache: after an update the page must never run an old copy of a script
  return new Response(fs.readFileSync(p), { headers: { "Content-Type": MIME[path.extname(p).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" } });
}

// a day's steps, walking minutes, water and note (Log a day; also for another person on this PC)
function putActivity(d, date, b) {
  if (!isDate(date)) throw new Error("date is not valid");
  const n = (v, max) => (v === "" || v == null ? null : Math.round(num(v, 0, max, "a number")));
  const a = { date, steps: n(b.steps, 200000), walkMin: n(b.walkMin, 1440), water: n(b.water, 50), note: String(b.note || "").slice(0, 300) };
  if (a.steps == null && a.walkMin == null && a.water == null) throw new Error("enter steps, walking minutes or water");
  const had = d.activity.find((x) => x.date === date);
  if (had?.source && had.steps === a.steps) a.source = had.source; // steps still from the phone import
  if (b.oldDate && b.oldDate !== date) d.activity = d.activity.filter((x) => x.date !== b.oldDate);
  d.activity = d.activity.filter((x) => x.date !== date).concat(a);
}

async function handle(req) {
  const url = new URL(req.url);
  const p = decodeURIComponent(url.pathname);
  const m = req.method;
  const last = path.basename(p);
  try {
    if (m === "GET") {
      if (p === "/") return file(path.join(__dirname, "index.html"));
      if (APP_FILES.has(p.slice(1))) return file(path.join(__dirname, p.slice(1)));
      if (p.startsWith("/tiles/")) return tile(p);
      if (p.startsWith("/ofm/")) return ofm(p);
      if (p.startsWith("/photos/")) return file(path.join(PHOTO_DIR, last));
      if (p.startsWith("/source/")) return file(path.join(load().settings.scaleFolder || "", last));
      if (p === "/api/data") return json(load());
      if (p === "/api/scan") {
        const d = load();
        const folder = d.settings.scaleFolder;
        if (!folder || !fs.existsSync(folder)) return json({ error: `Folder not found: ${folder || "(not set, see Settings)"}` }, 400);
        const known = new Set([...d.entries.map((e) => e.source), ...d.ignored]);
        const files = fs.readdirSync(folder)
          .filter((f) => IMG_EXT.includes(path.extname(f).toLowerCase()) && !known.has(f))
          .sort()
          .map((f) => ({ file: f, ...guessDateTime(path.join(folder, f)) }));
        return json({ files });
      }
      return json({ error: "not found" }, 404);
    }

    const b = m === "DELETE" ? {} : await req.json();
    const d = load();
    const find = (list) => { const x = list.find((e) => e.id === last); if (!x) throw Object.assign(new Error("not found"), { status: 404 }); return x; };

    // weigh-ins
    if (m === "POST" && p === "/api/entries") {
      const e = cleanEntry(b);
      if (e.weight == null || !e.date) throw new Error("date and weight are required");
      // the very first weigh-in on a new install (setup skipped): it's the starting point, not the example values
      if (!d.entries.length && (!d.settings.setupDone || d.settings.startWeight == null)) { d.settings.startWeight = e.weight; d.settings.startDate = e.date; d.settings.setupDone = true; }
      e.id = id();
      if (b.photoData) e.photo = savePhoto(b.photoData, e.date);
      d.entries.push(e);
    } else if (m === "POST" && p === "/api/import") {
      const e = cleanEntry(b);
      if (e.weight == null) throw new Error("weight is required");
      e.id = id();
      e.source = path.basename(b.file);
      if (b.photoData) e.photo = savePhoto(b.photoData, e.date);
      d.entries.push(e);
    } else if (m === "POST" && p === "/api/ignore") {
      d.ignored.push(path.basename(b.file));
    } else if (m === "PUT" && p.startsWith("/api/entries/")) {
      const e = find(d.entries);
      Object.assign(e, cleanEntry(b, e));
      if (b.photoData) e.photo = savePhoto(b.photoData, e.date);
    } else if (m === "DELETE" && p.startsWith("/api/entries/")) {
      for (const e of d.entries.filter((x) => x.id === last)) {
        if (e.source) d.ignored.push(e.source); // don't offer a deleted import again
        if (e.photo) fs.rmSync(path.join(PHOTO_DIR, path.basename(e.photo)), { force: true });
      }
      d.entries = d.entries.filter((x) => x.id !== last);

    // settings
    } else if (m === "PUT" && p === "/api/settings") {
      for (const k of NUM_SETTINGS) if (k in b) d.settings[k] = b[k] === "" || b[k] == null ? null : parseFloat(b[k]);
      for (const k of STR_SETTINGS) if (k in b) d.settings[k] = String(b[k]).slice(0, 300);
      for (const k of BOOL_SETTINGS) if (k in b) d.settings[k] = !!b[k];
      // your avatar picture for walking together: a small inline webp/jpeg/png only (same rule as cleanCard in coop.js), "" removes it
      if ("walkerPhoto" in b) d.settings.walkerPhoto = checkPhoto(b.walkerPhoto);
      if ("home" in b) d.settings.home = coop.cleanHome(b.home);
      if ("teamGoal" in b) d.settings.teamGoal = coop.cleanTeam({ ...b.teamGoal, by: coop.state(d).me });   // 🎯 this week's goal for everyone   // 🏠 your town, for the walk between homes
      if (d.settings.reminderOn) d.settings.trayOn = true; // reminders need the app running in the tray
      setImmediate(() => applyDesktopSettings(d.settings));

    // activity: one record per day
    } else if (m === "PUT" && p.startsWith("/api/activity/")) {
      putActivity(d, last, b);

    // 📅 the day's plan: the whole list at once, and the answers to its reminders
    } else if (m === "PUT" && p === "/api/schedule") {
      if (!Array.isArray(b.items) || b.items.length > 20) throw new Error("At most 20 times a day");
      d.schedule = b.items.map(cleanPlan);
    } else if (m === "POST" && p === "/api/schedule/answer") {
      if (!isDate(b.date) || !d.schedule.some((x) => x.id === b.id) || !["go", "later", "no", "undo"].includes(b.answer)) throw new Error("bad answer");
      d.scheduleLog = d.scheduleLog.filter((x) => !(x.date === b.date && x.id === b.id));
      if (b.answer !== "undo") d.scheduleLog.push({ date: b.date, id: b.id, answer: b.answer, ...(b.answer === "later" && /^\d\d:\d\d$/.test(b.until) ? { until: b.until } : {}) });
      const cut = new Date(Date.now() - 60 * 864e5).toLocaleDateString("en-CA");
      d.scheduleLog = d.scheduleLog.filter((x) => x.date >= cut);

    // 🤒 "I don't feel well": a day that doesn't break a streak; today or the 6 days before, at most 2 in any 14 days
    } else if (m === "PUT" && p.startsWith("/api/sickday/")) {
      if (!isDate(last)) throw new Error("bad date");
      const day = (s) => new Date(s + "T12:00").getTime(), t = day(last), now = new Date();
      const today = day(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
      if (t > today || t < today - 6 * 864e5) throw new Error("Only today or the last few days");
      const rest = d.sickDays.filter((s) => isDate(s) && s !== last);
      if (b.on) {
        for (let start = t - 13 * 864e5; start <= t; start += 864e5)
          if (rest.filter((s) => day(s) >= start && day(s) < start + 14 * 864e5).length >= 2) throw new Error("At most 2 days in 14: rest well, and see a doctor if it goes on");
        rest.push(last);
      }
      d.sickDays = rest.sort().slice(-60);
    } else if (m === "POST" && p === "/api/activity/import") {
      // days from a phone app (Samsung Health): steps and active minutes; water and notes already here stay
      if (!Array.isArray(b.days) || b.days.length > 20000) throw new Error("no days to import");
      const by = new Map(d.activity.map((a) => [a.date, a]));
      for (const x of b.days) {
        if (!isDate(x.date)) continue;
        const steps = x.steps == null ? null : Math.round(num(x.steps, 0, 200000, "steps"));
        const walkMin = x.walkMin == null ? null : Math.round(num(x.walkMin, 0, 1440, "minutes"));
        const a = by.get(x.date) || { date: x.date, steps: null, walkMin: null, water: null, note: "" };
        if (steps != null) a.steps = steps;
        if (walkMin != null) a.walkMin = walkMin;
        a.source = String(x.source || "import").slice(0, 40);
        by.set(x.date, a);
      }
      d.activity = [...by.values()];
      if (b.heightCm != null) d.settings.heightCm = num(b.heightCm, 100, 250, "height", 1);
      d.settings.lastStepImport = new Date().toISOString();
    } else if (m === "DELETE" && p.startsWith("/api/activity/")) {
      d.activity = d.activity.filter((x) => x.date !== last);

    // treadmill sessions
    } else if (m === "POST" && p === "/api/treadmill") {
      const t = cleanTreadmill(b);
      t.id = id();
      if (b.photoData) t.photo = savePhoto(b.photoData, t.date, "tm_");
      d.treadmill.push(t);
    } else if (m === "PUT" && p.startsWith("/api/treadmill/")) {
      const t = find(d.treadmill);
      Object.assign(t, cleanTreadmill(b, t));
    } else if (m === "POST" && p === "/api/workouts") {
      d.workouts.push({ id: id(), ...cleanWorkout(b) });
    } else if (m === "DELETE" && p.startsWith("/api/workouts/")) {
      d.workouts = d.workouts.filter((x) => x.id !== last);
    } else if (m === "DELETE" && p.startsWith("/api/treadmill/")) {
      for (const t of d.treadmill.filter((x) => x.id === last)) if (t.photo) fs.rmSync(path.join(PHOTO_DIR, path.basename(t.photo)), { force: true });
      d.treadmill = d.treadmill.filter((x) => x.id !== last);

    // a route made in the app (new, or an edit of one with the same id)
    } else if (m === "POST" && p === "/api/routes") {
      const r = cleanRoute(b);
      const old = d.customRoutes.find((x) => x.id === r.id);
      if (old && !old.from && !r.from) { r.rev = (old.rev || 1) + 1; delete old.heights; delete old.places; }   // my own route changed: a new version for whoever has it
      if (old) Object.assign(old, r); else d.customRoutes.push(r);
    } else if (m === "POST" && p === "/api/routes/share") {
      // 👫 share one of my routes with the people I walk with (off at first, one switch per route)
      const r = d.customRoutes.find((x) => x.id === String(b.id));
      if (!r || r.from) throw new Error("not found");
      if (b.on) { r.share = true; r.rev ||= 1; } else delete r.share;
    } else if (m === "DELETE" && p.startsWith("/api/routes/")) {
      d.customRoutes = d.customRoutes.filter((x) => x.id !== last);
      if (d.settings.tmRoute === last) d.settings.tmRoute = "";

    // choose the virtual route: remembered with today's date, so steps from today on count on it
    } else if (m === "POST" && p === "/api/route") {
      const r = String(b.route || "").replace(/[^a-z0-9-]/g, "").slice(0, 40);
      if (!r) throw new Error("no route");
      const today = new Date().toLocaleDateString("en-CA");
      // with the day's steps so far: steps before the switch stay on the route walked before it
      const st = Math.max(0, Math.round(Number(b.steps) || 0)), last = d.routeLog[d.routeLog.length - 1];
      if (last && last.date === today && (last.steps || 0) === st) d.routeLog.pop();   // switched again without walking: the last choice counts
      d.routeLog.push(st ? { date: today, route: r, steps: st } : { date: today, route: r });
      d.settings.tmRoute = r;
      if (b.source === "steps" || b.source === "treadmill") d.settings.routeSource = b.source;

    // start a route again from 0: from this moment on, its km count afresh (see ledger() in treadmill.js)
    } else if (m === "POST" && p === "/api/route/reset") {
      const r = String(b.route || "").replace(/[^a-z0-9-]/g, "").slice(0, 40);
      if (!r) throw new Error("no route");
      const now = new Date();
      d.routeResets.push({ route: r, date: now.toLocaleDateString("en-CA"), time: now.toTimeString().slice(0, 5), steps: Math.max(0, Math.round(Number(b.steps) || 0)) });

    // 🎒 move km from a route (or the backpack) to another route (or the backpack); see ledger() in treadmill.js
    } else if (m === "POST" && p === "/api/route/move") {
      addMove(d, b);
    } else if (m === "DELETE" && p.startsWith("/api/route/move/")) {
      const mid = p.slice("/api/route/move/".length);
      d.routeMoves = d.routeMoves.filter((x) => x.id !== mid);

    // achievements: the page works out which are earned; this keeps the date each was first unlocked
    } else if (m === "POST" && p === "/api/achievements") {
      const have = new Set(d.achievements.map((a) => a.id)), today = new Date().toLocaleDateString("en-CA");
      for (const x of Array.isArray(b.ids) ? b.ids.slice(0, 500) : []) {
        const aid = String(x).replace(/[^a-z0-9-]/g, "").slice(0, 60);
        if (aid && !have.has(aid)) { d.achievements.push({ id: aid, date: today }); have.add(aid); }
      }

    // body measurements: one record per day
    } else if (m === "PUT" && p.startsWith("/api/challenges/")) {
      if (!isDate(last)) throw new Error("date is not valid");
      const n = (v) => { const x = Number(v); return Number.isFinite(x) ? Math.max(0, Math.min(x, 1e7)) : 0; };
      const list = (Array.isArray(b.list) ? b.list : []).slice(0, 5).map((c) => ({ id: String(c?.id || "").slice(0, 20), t: n(c?.t), ...(c?.g != null ? { g: n(c.g) } : {}) })).filter((c) => c.id);
      const done = (Array.isArray(b.done) ? b.done : []).map((x) => String(x).slice(0, 20)).filter((x) => list.some((c) => c.id === x)).slice(0, 5);
      const r = { week: last, list, done: [...new Set(done)] };
      if (b.duel && typeof b.duel === "object") r.duel = { won: !!b.duel.won, me: n(b.duel.me), best: n(b.duel.best), n: Math.min(20, n(b.duel.n)) };
      d.challenges = d.challenges.filter((c) => c.week !== last).concat(r).sort((a, b) => (a.week < b.week ? -1 : 1)).slice(-200);
    } else if (m === "PUT" && p.startsWith("/api/measures/")) {
      if (!isDate(last)) throw new Error("date is not valid");
      const r = { date: last, waist: num(b.waist, 30, 250, "waist", 1), hips: num(b.hips, 30, 250, "hips", 1), chest: num(b.chest, 30, 250, "chest", 1), note: String(b.note || "").slice(0, 300) };
      if (r.waist == null && r.hips == null && r.chest == null) throw new Error("enter at least one measurement");
      if (b.oldDate && b.oldDate !== last) d.measures = d.measures.filter((x) => x.date !== b.oldDate);
      d.measures = d.measures.filter((x) => x.date !== last).concat(r);
    } else if (m === "DELETE" && p.startsWith("/api/measures/")) {
      d.measures = d.measures.filter((x) => x.date !== last);

    // food diary
    } else if (m === "POST" && p === "/api/diary/import") {
      // whole meals from another app (e.g. a Foodvisor CSV): totals only; skip ones already imported
      if (!Array.isArray(b.meals) || !b.meals.length) throw new Error("no meals to import");
      if (b.meals.length > 5000) throw new Error("too many meals in one file");
      const have = new Set(d.diary.map((e) => e.importKey).filter(Boolean));
      for (const x of b.meals) {
        const e = cleanMeal(x);
        if (have.has(e.importKey)) continue;
        have.add(e.importKey);
        e.id = id();
        d.diary.push(e);
      }
    } else if (m === "POST" && p === "/api/diary") {
      const e = cleanDiary(b);
      if (!e.date || !e.meal || !e.kind || e.ref == null) throw new Error("missing food details");
      if (e.kind === "food" && !e.grams) throw new Error("enter an amount");
      if (e.kind === "recipe" && !e.servings) throw new Error("enter servings");
      e.id = id();
      d.diary.push(e);
    } else if (m === "PUT" && p.startsWith("/api/diary/")) {
      const e = find(d.diary);
      Object.assign(e, cleanDiary(b, e));
    } else if (m === "DELETE" && p.startsWith("/api/diary/")) {
      d.diary = d.diary.filter((x) => x.id !== last);

    // recipes
    } else if (m === "POST" && p === "/api/recipes") {
      const r = cleanRecipe(b);
      if (!r.name || !r.items) throw new Error("a recipe needs a name and ingredients");
      r.id = id();
      d.recipes.push(r);
    } else if (m === "PUT" && p.startsWith("/api/recipes/")) {
      const r = find(d.recipes);
      Object.assign(r, cleanRecipe(b, r));
    } else if (m === "DELETE" && p.startsWith("/api/recipes/")) {
      if (d.diary.some((x) => x.kind === "recipe" && x.ref === last)) throw new Error("This recipe is in your food diary. Remove it from the diary first.");
      d.recipes = d.recipes.filter((x) => x.id !== last);

    // the user's own foods (negative ids, so they never clash with USDA ids)
    } else if (m === "POST" && p === "/api/myfoods") {
      const f = cleanFood(b);
      if (!f.name) throw new Error("give the food a name");
      f.id = -Date.now();
      while (d.myFoods.some((x) => x.id === f.id)) f.id--;
      d.myFoods.push(f);
    } else if (m === "PUT" && p.startsWith("/api/myfoods/")) {
      const f = d.myFoods.find((x) => x.id === parseInt(last, 10));
      if (!f) throw Object.assign(new Error("not found"), { status: 404 });
      Object.assign(f, cleanFood(b, f));
    } else if (m === "DELETE" && p.startsWith("/api/myfoods/")) {
      const fid = parseInt(last, 10);
      if (d.diary.some((x) => x.kind === "food" && x.ref === fid)) throw new Error("This food is in your food diary. Remove it from the diary first.");
      const r = d.recipes.find((x) => x.items.some((i) => i.foodId === fid));
      if (r) throw new Error(`This food is in your recipe "${r.name}". Remove it from the recipe first.`);
      d.myFoods = d.myFoods.filter((x) => x.id !== fid);
      d.favorites = d.favorites.filter((x) => x !== fid);

    // body progress photos
    } else if (m === "POST" && p === "/api/progress") {
      if (!isDate(b.date)) throw new Error("date is not valid");
      const pose = ["front", "side", "back"].includes(b.pose) ? b.pose : "front";
      if (!b.photoData) throw new Error("add a photo");
      d.progress.push({ id: id(), date: b.date, pose, photo: savePhoto(b.photoData, b.date, "body_") });
    } else if (m === "DELETE" && p.startsWith("/api/progress/")) {
      const x = find(d.progress);
      fs.rmSync(path.join(PHOTO_DIR, path.basename(x.photo)), { force: true });
      d.progress = d.progress.filter((e) => e.id !== last);

    // matches for foods named in imported meals
    } else if (m === "PUT" && p === "/api/foodmatches") {
      if (!Array.isArray(b.matches)) throw new Error("no matches");
      const by = new Map(d.foodMatches.map((x) => [x.name.toLowerCase(), x]));
      for (const x of b.matches.slice(0, 5000)) {
        const name = String(x.name || "").trim().slice(0, 300);
        if (name) by.set(name.toLowerCase(), { name, id: parseInt(x.id, 10) || 0 });
      }
      d.foodMatches = [...by.values()];

    // favourite foods
    } else if (m === "PUT" && p === "/api/favorites") {
      const fid = parseInt(b.id, 10);
      d.favorites = d.favorites.filter((x) => x !== fid);
      if (b.on) d.favorites.push(fid);
    } else {
      return json({ error: "not found" }, 404);
    }
    sortAll(d);
    save(d);
    return json(d);
  } catch (err) {
    return json({ error: err.message }, err.status || 400);
  }
}

// ---------- updates ----------
let updateState = { state: "idle" };
function sendUpdate(state, info = {}) {
  updateState = { state, ...info };
  win?.webContents.send("update", updateState);
}
function setupUpdates() {
  if (!app.isPackaged) return; // updates only work in the installed app
  autoUpdater.autoDownload = true;
  autoUpdater.on("checking-for-update", () => sendUpdate("checking"));
  autoUpdater.on("update-available", (i) => sendUpdate("downloading", { version: i.version, percent: 0 }));
  autoUpdater.on("update-not-available", () => sendUpdate("none"));
  autoUpdater.on("download-progress", (p) => sendUpdate("downloading", { version: updateState.version, percent: Math.round(p.percent) }));
  autoUpdater.on("update-downloaded", (i) => sendUpdate("ready", { version: i.version }));
  autoUpdater.on("error", (e) => {
    sendUpdate("error", { message: String(e.message || e).split("\n")[0] });
    // e.g. offline, or GitHub still serving an old release list: try again soon
    setTimeout(() => autoUpdater.checkForUpdates().catch(() => {}), 15 * 60 * 1000);
  });
  autoUpdater.checkForUpdates().catch(() => {});
  setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 4 * 3600 * 1000);
}
ipcMain.handle("app-info", () => ({ version: app.getVersion(), packaged: app.isPackaged, dataDir: DATA_DIR, hasApiKey: scale.hasSavedKey(), update: updateState }));
ipcMain.handle("check-updates", async () => {
  if (!app.isPackaged) return { state: "dev" };
  if (updateState.state === "ready" || updateState.state === "downloading") return updateState;
  try { await autoUpdater.checkForUpdates(); return { state: "checking" }; }
  catch (e) { return { state: "error", message: e.message }; }
});
ipcMain.handle("install-update", () => { quitting = true; autoUpdater.quitAndInstall(); });
ipcMain.handle("open-data-folder", () => shell.openPath(DATA_DIR));
// share a route: save it as a GPX file where the user picks, then show it in its folder (to drag into WhatsApp or an email)
ipcMain.handle("save-gpx", async (_e, req) => {
  const name = String(req.name || "route").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || "route";
  const r = await dialog.showSaveDialog(win, {
    title: req.title || "Share the route", defaultPath: path.join(app.getPath("downloads"), name + ".gpx"),
    filters: [{ name: "GPX", extensions: ["gpx"] }],
  });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, String(req.gpx || "").slice(0, 20e6), "utf8");
  // also put the file itself on the clipboard (as Explorer's Copy does), so Ctrl+V pastes it into WhatsApp or an email
  const copied = await copyFile(r.filePath);
  if (!copied) shell.showItemInFolder(r.filePath);
  return { ok: true, file: r.filePath, copied };
});
// put a file itself on the clipboard (as Explorer's Copy does): Ctrl+V pastes it into WhatsApp or an email
const copyFile = (file) => new Promise((res) => require("child_process").execFile("powershell.exe",
  ["-NoProfile", "-NonInteractive", "-Command", "Set-Clipboard -LiteralPath $env:WT_FILE"],
  { env: { ...process.env, WT_FILE: file }, windowsHide: true, timeout: 15000 }, (err) => res(!err)));

// the progress card (route-extras.js): saved as a PNG where the user picks (the page copies it to the clipboard itself)
const pngOf = (dataUrl) => { const m = String(dataUrl || "").match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/); if (!m || m[1].length > 30e6) throw new Error("not a picture"); return Buffer.from(m[1], "base64"); };
ipcMain.handle("save-image", async (_e, req) => {
  const buf = pngOf(req.dataUrl), name = String(req.name || "progress").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || "progress";
  const r = await dialog.showSaveDialog(win, { title: req.title || "Save the picture", defaultPath: path.join(app.getPath("pictures"), name + ".png"), filters: [{ name: "PNG", extensions: ["png"] }] });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, buf);
  return { ok: true, file: r.filePath };
});

// ---------- people on this PC ----------
ipcMain.handle("profiles-list", () => { const p = readProfiles(); return { current: PROFILE, people: p.ids.map(nameOfProfile) }; });
ipcMain.handle("profile-switch", (_e, pid) => {
  const p = readProfiles(); if (!p.ids.includes(pid)) throw new Error("not found");
  useProfile(pid); writeProfiles({ ...p, current: pid });
  win.loadURL(pageUrl());
  return { ok: true };
});
// a new person: empty data, so the page opens on the first-time setup
ipcMain.handle("profile-add", () => {
  const p = readProfiles(), pid = crypto.randomBytes(5).toString("hex");
  withProfile(pid, () => save(structuredClone(DEFAULT)));
  useProfile(pid); writeProfiles({ current: pid, ids: [...p.ids, pid] });
  win.loadURL(pageUrl());
  return { ok: true };
});
// taking someone off this PC: their folder is moved to people-removed/, never deleted
// another person on this PC: Log a day for them, and the route they walk (to follow it)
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
// the same for another person on this PC (their backpack, managed from my page; their km stay theirs)
ipcMain.handle("person-move", (_e, pid, b) => withProfile(otherPerson(pid), () => {
  const d = load(), today = new Date().toLocaleDateString("en-CA");
  addMove(d, { ...b, steps: (d.activity.find((a) => a.date === today)?.steps) || 0 }); save(d); return true;
}));
ipcMain.handle("person-move-undo", (_e, pid, mid) => withProfile(otherPerson(pid), () => { const d = load(); d.routeMoves = (d.routeMoves || []).filter((x) => x.id !== mid); save(d); return true; }));
// 🌐 another person on this PC shown online to my family too (only when switched on for them)
ipcMain.handle("person-online", (_e, pid, on) => withProfile(otherPerson(pid), () => { const d = load(); d.settings.shareOnline = !!on; save(d); return true; }));
// 📷 a picture for another person on this PC (the people menu), so someone who never opens Settings can have one too
ipcMain.handle("person-photo", (_e, pid, photo) => withProfile(otherPerson(pid), () => { const d = load(); d.settings.walkerPhoto = checkPhoto(photo); save(d); return true; }));
const otherPerson = (pid) => { if (pid === PROFILE || !readProfiles().ids.includes(pid)) throw new Error("That person isn't on this PC."); return pid; };
ipcMain.handle("person-day", (_e, pid, date) => withProfile(otherPerson(pid), () => load().activity.find((a) => a.date === date) || null));
ipcMain.handle("person-weigh", (_e, pid, b) => withProfile(otherPerson(pid), () => {
  const d = load(), e = cleanEntry({ date: b?.date, time: b?.time, weight: b?.weight });
  if (e.weight == null || !e.date) throw new Error("date and weight are required");
  e.id = id(); d.entries.push(e); save(d); return true;
}));
ipcMain.handle("person-log-day", (_e, pid, date, b) => withProfile(otherPerson(pid), () => { const d = load(); putActivity(d, date, b || {}); save(d); return true; }));
ipcMain.handle("person-route", (_e, pid) => withProfile(otherPerson(pid), () => {
  const d = load(), id = d.settings.tmRoute || "";
  return { route: id, custom: d.customRoutes.find((r) => r.id === id) || null };
}));
// someone who walks my route (their routeWith is me): my page keeps them on it, and keeps their card fresh,
// so they show up on the road even when nobody opened their profile for a while
ipcMain.handle("person-data", (_e, pid) => withProfile(otherPerson(pid), () => load()));
ipcMain.handle("person-follow", (_e, pid, b) => { const me = PROFILE; if (load().settings.routeWith === pid) return false;   // two following each other: whoever picks leads
  return withProfile(otherPerson(pid), () => {
  const d = load(), r = String(b?.route || "").replace(/[^a-z0-9-]/g, "").slice(0, 40);
  if (d.settings.routeWith !== me || !r || d.settings.tmRoute === r) return false;
  if (b.custom && !d.customRoutes.some((x) => x.id === b.custom.id)) d.customRoutes.push(cleanRoute(b.custom));
  const today = new Date().toLocaleDateString("en-CA"), st = Math.max(0, Math.round(Number(b.steps) || 0)), last = d.routeLog[d.routeLog.length - 1];
  if (last && last.date === today && (last.steps || 0) === st) d.routeLog.pop();
  d.routeLog.push(st ? { date: today, route: r, steps: st } : { date: today, route: r });
  d.settings.tmRoute = r; save(d); return true;
}); });
ipcMain.handle("person-card", (_e, pid, card) => withProfile(otherPerson(pid), () => {
  const d = load(); if (!d.settings.setupDone || !card || typeof card !== "object") return false;
  coop.state(d);
  const strip = (c) => JSON.stringify({ ...c, updated: 0, cheers: 0 });
  const next = coop.ownCard(d, card);
  if (d.coop.card && strip(d.coop.card) === strip(next)) return false;
  d.coop.card = next;
  const home = readProfiles().ids.filter((x) => x !== pid).map((x) => withProfile(x, () => load().coop?.card)).filter(Boolean);
  if (home.length) coop.merge(d, home, "home");   // sets their "since" for the family road too
  save(d); return true;
}));
ipcMain.handle("profile-remove", async (_e, pid) => {
  const p = readProfiles();
  if (pid === "main" || pid === PROFILE || !p.ids.includes(pid)) throw new Error("This person can't be removed");
  const es = load().settings.lang === "es", who = nameOfProfile(pid).name || (es ? "a esta persona" : "this person");
  const ok = await dialog.showMessageBox(win, { type: "warning", buttons: es ? ["Quitar", "Cancelar"] : ["Remove", "Cancel"], defaultId: 1, cancelId: 1,
    message: es ? `¿Quitar a ${who} de este PC?` : `Take ${who} off this PC?`,
    detail: es ? `Sus datos se guardan en la carpeta "people-removed" dentro de la carpeta de datos, así que se pueden recuperar.` : `Their data is kept in the "people-removed" folder inside the data folder, so it can be brought back.` });
  if (ok.response !== 0) return { ok: false };
  const to = path.join(DATA_DIR, "people-removed"); fs.mkdirSync(to, { recursive: true });
  fs.renameSync(path.dirname(pathsOf(pid).file), path.join(to, `${pid}-${Date.now()}`));
  writeProfiles({ ...p, ids: p.ids.filter((x) => x !== pid) });
  return { ok: true };
});

// ---------- walk together (co-op): see coop.js ----------
// data is loaded again after anything slow (network, dialogs), so a save made meanwhile isn't lost
function coopSave(fn) {
  const d = load(); coop.state(d); const out = fn(d);
  if (d.coop.card) d.coop.card.cheers = d.coop.cheers.slice(-20);   // the card the others on this PC read
  save(d); return { ...out, coop: d.coop, invite: coopInvite(d) };
}
// the other people on this PC: their last card, straight from their data
const homeCards = () => readProfiles().ids.filter((x) => x !== PROFILE).map((x) => withProfile(x, () => load().coop?.card)).filter(Boolean);
const coopInvite = (d) => { const c = coop.parseCode(d.settings.coopCode); return c ? coop.inviteOf(c.code, c.server) : ""; };
ipcMain.handle("coop-info", () => ({ ...coopSave(() => ({})), online: !!coop.DEFAULT_SERVER }));
ipcMain.handle("coop-sync", async (_e, req) => {
  const d0 = load(); coop.state(d0); save(d0);   // makes our id the first time
  const mine = coop.ownCard(d0, req.card || {});
  const { got, status } = await coop.exchange(d0.settings, mine, { push: req.push !== false });
  const home = homeCards(), homeIds = new Set(home.map((c) => c.id));
  // 🌐 people on this PC switched to "online too" (settings.shareOnline in their data): their card goes to my family as well
  const cc = coop.parseCode(d0.settings.coopCode);
  if (cc && req.push !== false) for (const x of readProfiles().ids.filter((x) => x !== PROFILE)) {
    const o = withProfile(x, () => { const d = load(); return d.settings.shareOnline && d.settings.setupDone ? d.coop?.card : null; });
    if (o?.id) await coop.cloud("PUT", cc, o.id, o).catch(() => {});
  }
  return coopSave((d) => {
    d.coop.card = mine;
    let changed = home.length ? coop.merge(d, home, "home") : false;
    for (const [via, cards] of got) changed = coop.merge(d, cards.filter((c) => !homeIds.has(c?.id)), via) || changed;   // someone on this PC stays "home"
    d.coop.status = { ...d.coop.status, ...status }; return { changed, status };
  });
});
ipcMain.handle("coop-start", async (_e, req) => {
  if (!coop.DEFAULT_SERVER) throw new Error("The online service isn't set up yet.");
  const code = coop.newCode(), cc = coop.parseCode(code);
  const d0 = load(); coop.state(d0); save(d0);
  await coop.cloud("PUT", cc, d0.coop.me, coop.ownCard(d0, req.card || {}));
  return coopSave((d) => { d.settings.coopCode = code; return {}; });
});
ipcMain.handle("coop-join", async (_e, req) => {
  const text = String(req.code || "").trim().replace(/\s+/g, ""), cc = coop.parseCode(text);
  if (!cc) throw new Error(coop.DEFAULT_SERVER || /@/.test(text) ? "That family code doesn't look right." : "The online service isn't set up yet.");
  const d0 = load(); coop.state(d0); save(d0);
  const cards = await coop.cloud("PUT", cc, d0.coop.me, coop.ownCard(d0, req.card || {}));
  return coopSave((d) => { d.settings.coopCode = text; coop.merge(d, cards, "online"); return { found: cards.filter((c) => c.id !== d.coop.me).length }; });
});
ipcMain.handle("coop-leave", async () => {
  const d0 = load(), cc = coop.parseCode(d0.settings.coopCode);
  if (cc) await coop.cloud("DELETE", cc, coop.state(d0).me).catch(() => {});
  return coopSave((d) => { d.settings.coopCode = ""; for (const [id, via] of Object.entries(d.coop.via)) if (via === "online") { delete d.coop.friends[id]; delete d.coop.via[id]; } delete d.coop.status?.online; return {}; });
});
ipcMain.handle("coop-folder", async (_e, on) => {
  let folder = "";
  if (on) {
    const r = await dialog.showOpenDialog(win, { title: "Choose the shared folder", properties: ["openDirectory", "createDirectory"] });
    if (r.canceled) return { canceled: true };
    folder = r.filePaths[0];
  }
  return coopSave((d) => { d.settings.coopFolder = folder; if (!folder) delete d.coop.status?.folder; return {}; });
});
ipcMain.handle("coop-send-file", async (_e, req) => {
  const d0 = load(); coop.state(d0); save(d0);
  const mine = coop.ownCard(d0, req.card || {});
  const r = await dialog.showSaveDialog(win, {
    title: req.title || "Send my progress", defaultPath: path.join(app.getPath("downloads"), coop.fileName(mine)),
    filters: [{ name: "Weight Tracker progress", extensions: ["wtcoop"] }],
  });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, JSON.stringify(mine));
  const copied = await copyFile(r.filePath);
  if (!copied) shell.showItemInFolder(r.filePath);
  return { ok: true, file: r.filePath, copied };
});
// someone's progress file: from the Open dialog, or dropped on the window (then the page sends its text)
function coopTake(texts) {
  const cards = []; for (const t of texts) { try { cards.push(JSON.parse(t)); } catch {} }
  const ok = cards.map(coop.cleanCard).filter(Boolean);
  if (!ok.length) throw new Error("That isn't a Weight Tracker progress file.");
  return coopSave((d) => { const fresh = ok.filter((c) => c.id !== d.coop.me && !(d.coop.friends[c.id]?.updated >= c.updated)); coop.merge(d, ok, "file"); return { names: ok.map((c) => c.name), fresh: fresh.length }; });
}
ipcMain.handle("coop-open-file", async (_e, title) => {
  const r = await dialog.showOpenDialog(win, { title: title || "Open a progress file", properties: ["openFile", "multiSelections"], filters: [{ name: "Weight Tracker progress", extensions: ["wtcoop", "json"] }] });
  if (r.canceled) return { canceled: true };
  return coopTake(r.filePaths.filter((f) => fs.statSync(f).size < 400000).map((f) => fs.readFileSync(f, "utf8")));
});
ipcMain.handle("coop-import-text", (_e, text) => coopTake([String(text || "").slice(0, 400000)]));
ipcMain.handle("coop-cheer", (_e, to) => coopSave((d) => {
  if (!d.coop.friends[to]) throw new Error("not found");
  d.coop.cheers = [...d.coop.cheers, { to, at: new Date().toISOString() }].slice(-20); d.coop.sentCheers++;
  return {};
}));
ipcMain.handle("coop-forget", (_e, id) => coopSave((d) => { delete d.coop.friends[id]; delete d.coop.via[id]; return {}; }));
// Windows' own "Animation effects" switch (Settings → Accessibility → Visual effects)
ipcMain.handle("open-motion-settings", () => shell.openExternal("ms-settings:easeofaccess-visualeffects"));

// ---------- scale photo reading (Claude) ----------
ipcMain.handle("read-scale", (_e, dataUrl) => scale.readScale(dataUrl));
ipcMain.handle("read-treadmill", (_e, dataUrl) => scale.readTreadmill(dataUrl));
ipcMain.handle("coach-ask", (e, req) => coach.ask(e.sender, req, load().settings));
ipcMain.handle("local-models", (_e, url) => coach.localModels(url));
/* ---------- maps kept on this PC, to see them with no internet ----------
   Raster tiles come through the app as app://x/tiles/<layer>/<z>/<x>/<y> and are kept in <userData>/maps once fetched:
   - Spain's IGN (CC BY 4.0, free, no key): pnoa satellite, mtn map, base streets
   - EOX Sentinel-2 cloudless 2025 (CC BY-NC-SA 4.0, personal use), the satellite for the rest of the world, to zoom 14
   The world map is OpenFreeMap's OpenStreetMap vector data (style "liberty", drawn by MapLibre GL in the page), through
   app://x/ofm/<path> (ofm() below). Saving a route's map (⬇️) follows OpenFreeMap's terms: at most 3,000 tiles a time,
   4 requests at once, our own User-Agent. OSM's and OpenTopoMap's own tiles are never bulk-downloaded (their rules).
   Shared by everyone on this PC (no personal data). Idea and numbers from K-Fitness. */
const UA = `WeightTracker/${app.getVersion()} (+https://github.com/yogeshdasa-droid/weight-tracker)`;
const RASTER = {
  pnoa: { url: (z, x, y) => ign("pnoa-ma", "OI.OrthoimageCoverage", z, x, y), max: 20 },
  mtn: { url: (z, x, y) => ign("mapa-raster", "MTN", z, x, y), max: 20 },
  base: { url: (z, x, y) => ign("ign-base", "IGNBaseTodo", z, x, y), max: 20 },
  eox: { url: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/${z}/${y}/${x}.jpg`, max: 14 },
};
const ign = (svc, layer, z, x, y) => `https://www.ign.es/wmts/${svc}?layer=${layer}&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix=${z}&TileCol=${x}&TileRow=${y}`;
const tilePath = (l, z, x, y) => l === "ofm" ? path.join(DATA_DIR, "maps", "ofm-planet", String(z), String(x), y + ".pbf") : path.join(DATA_DIR, "maps", l, String(z), String(x), y + ".jpg");
const isJpeg = (b) => b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9;
async function fetchTile(l, z, x, y) {
  if (l === "ofm") return (await ofmGet(await ofmTileRel(z, x, y))).body;
  const r = await fetch(RASTER[l].url(z, x, y), { signal: AbortSignal.timeout(30000), headers: { "User-Agent": UA } });
  if (r.status === 403 || r.status === 429) throw Object.assign(new Error("The map service said no"), { stop: true });
  if (!r.ok) throw new Error("map " + r.status);
  const b = Buffer.from(await r.arrayBuffer());
  if (!isJpeg(b)) throw new Error("not a picture");
  const f = tilePath(l, z, x, y);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, b);
  return b;
}
async function tile(p) {
  const [, , l, z, x, y] = p.split("/");
  if (!RASTER[l] || ![z, x, y].every((v) => /^\d{1,7}$/.test(v)) || +z > RASTER[l].max) return json({ error: "not found" }, 404);
  const f = tilePath(l, +z, +x, +y);
  let b = fs.existsSync(f) ? fs.readFileSync(f) : null;
  if (!b) try { b = await fetchTile(l, +z, +x, +y); } catch { return json({ error: "no tile" }, 404); }
  return new Response(b, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "max-age=604800" } });
}

// OpenFreeMap through the app: its style and TileJSON (with its address swapped for ours), sprites, fonts and tiles.
// Vector tiles are kept without the data's date in the path, so a map saved before a data update still shows offline.
const OFM = "https://tiles.openfreemap.org/", OFM_HERE = "app://local/ofm/";
const ofmFile = (rel) => path.join(DATA_DIR, "maps", "ofm", ...rel.split("/"));
const ofmIsJson = (rel) => rel === "styles/liberty" || rel === "planet" || rel.endsWith(".json");
async function ofmGet(rel) {
  if (!/^[A-Za-z0-9_.,@ \-/]+$/.test(rel) || rel.split("/").some((s) => !s || s === "." || s === "..")) throw new Error("not found");
  const t = rel.match(/^planet\/[^/]+\/(\d+)\/(\d+)\/(\d+)\.pbf$/);
  const f = t ? tilePath("ofm", +t[1], +t[2], +t[3]) : ofmFile(rel);
  const type = t || rel.endsWith(".pbf") ? "application/x-protobuf" : rel.endsWith(".png") ? "image/png" : "application/json";
  const have = fs.existsSync(f) ? fs.statSync(f) : null;
  // the style and TileJSON are looked at again once a day (the data's date changes); everything else is kept as it is
  if (have && !(ofmIsJson(rel) && Date.now() - have.mtimeMs > 86400e3)) return { body: fs.readFileSync(f), type };
  try {
    const r = await fetch(OFM + rel.split("/").map(encodeURIComponent).join("/"), { signal: AbortSignal.timeout(30000), headers: { "User-Agent": UA } });
    if (r.status === 403 || r.status === 429) throw Object.assign(new Error("OpenFreeMap said no"), { stop: true });
    if (!r.ok && r.status !== 204) throw new Error("OpenFreeMap " + r.status);
    let body = Buffer.from(r.status === 204 ? new ArrayBuffer(0) : await r.arrayBuffer());
    if (ofmIsJson(rel)) body = Buffer.from(body.toString("utf8").split(OFM).join(OFM_HERE));
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, body);
    return { body, type };
  } catch (err) {
    if (have) return { body: fs.readFileSync(f), type };   // no internet: the copy we have
    throw err;
  }
}
async function ofmTileRel(z, x, y) {
  const tj = JSON.parse((await ofmGet("planet")).body.toString("utf8"));
  const m = String(tj.tiles?.[0] || "").match(/\/ofm\/(planet\/[^/]+)\//);
  if (!m) throw new Error("no tiles");
  return `${m[1]}/${z}/${x}/${y}.pbf`;
}
async function ofm(p) {
  try { const { body, type } = await ofmGet(p.slice(5)); return new Response(body, { headers: { "Content-Type": type, "Cache-Control": "max-age=86400" } }); }
  catch { return json({ error: "no map" }, 404); }
}
// what the world map needs besides its tiles: style, TileJSON, sprites and the fonts' common letters
async function ofmExtras() {
  const st = JSON.parse((await ofmGet("styles/liberty")).body.toString("utf8"));
  await ofmGet("planet");
  const rel = (u) => String(u).replace(OFM_HERE, "");
  for (const sp of [].concat(st.sprite || []).map((s) => rel(s.url || s))) for (const ext of [".json", ".png", "@2x.json", "@2x.png"]) await ofmGet(sp + ext).catch(() => {});
  const fonts = new Set(); for (const l of st.layers || []) { const f = l.layout?.["text-font"]; if (Array.isArray(f)) f.flat(9).forEach((x) => typeof x === "string" && /^[A-Za-z ]+$/.test(x) && fonts.add(x)); }
  for (const font of fonts) for (const range of ["0-255", "256-511", "8192-8447"]) await ofmGet(rel(st.glyphs).replace("{fontstack}", font).replace("{range}", range)).catch(() => {});
}

// the tiles for a route: the whole box with little detail, and close up only a strip each side of the path
// (as K-Fitness does: km each side per zoom level; 16 only for short routes); up to the layer's own last zoom
function routeTiles(pts, maxZ = 16) {
  const xy = (la, lo, z) => [(lo + 180) / 360 * 2 ** z, (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * 2 ** z];
  const set = new Set(), add = (z, x, y) => set.add(z + "/" + x + "/" + y);
  const la = pts.map((p) => p[0]), lo = pts.map((p) => p[1]);
  const n = Math.max(...la), s = Math.min(...la), w = Math.min(...lo), e = Math.max(...lo);
  for (let z = 7; z <= 12; z++) {
    const [x0, y0] = xy(n, w, z), [x1, y1] = xy(s, e, z);
    for (let x = Math.floor(x0); x <= Math.floor(x1); x++) for (let y = Math.floor(y0); y <= Math.floor(y1); y++) add(z, x, y);
    if (x1 - x0 > 9) break;
  }
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], (pts[i][1] - pts[i - 1][1]) * Math.cos(pts[i][0] * Math.PI / 180)) * 111.2;
  const STRIP = { 11: 20, 12: 10, 13: 6, 14: 4, 15: 2, 16: 1 };
  for (const [zs, km] of Object.entries(STRIP)) {
    const z = +zs; if (z > maxZ || (z === 16 && len > 120)) continue;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = xy(...pts[i - 1], z), [bx, by] = xy(...pts[i], z);
      const m = km * 1000 / (40075017 * Math.cos(pts[i][0] * Math.PI / 180) / 2 ** z);
      const steps = Math.floor(Math.max(Math.abs(ax - bx), Math.abs(ay - by)) * 4) + 1;
      for (let k = 0; k < steps; k++) {
        const x = ax + (bx - ax) * k / steps, y = ay + (by - ay) * k / steps;
        for (let i2 = Math.floor(x - m); i2 <= Math.floor(x + m); i2++) for (let j = Math.floor(y - m); j <= Math.floor(y + m); j++) add(z, i2, j);
      }
    }
  }
  let all = [...set].map((t) => t.split("/").map(Number));
  return all;
}
const SAVE_LAYERS = new Set(["pnoa", "mtn", "base", "eox", "ofm"]);
function tilesFor(layer, pts) {
  let all = routeTiles(pts.slice(0, 20000).map((p) => [+p[0], +p[1]]), layer === "ofm" || layer === "eox" ? 14 : 16);
  // OpenFreeMap: at most 3,000 tiles a download; a long route loses its closest zooms first
  if (layer === "ofm") for (let z = 14; all.length > 3000 && z > 10; z--) all = all.filter((t) => t[0] < z);
  return all;
}
let mapsJob = null;
ipcMain.handle("maps-count", (_e, { layer, pts }) => {
  if (!SAVE_LAYERS.has(layer) || !Array.isArray(pts) || pts.length < 2) throw new Error("no route");
  const all = tilesFor(layer, pts);
  const have = all.filter(([z, x, y]) => fs.existsSync(tilePath(layer, z, x, y))).length;
  return { total: all.length, have, busy: !!mapsJob };
});
ipcMain.handle("maps-save", async (e, { layer, pts }) => {
  if (!SAVE_LAYERS.has(layer) || !Array.isArray(pts) || pts.length < 2) throw new Error("no route");
  if (mapsJob) return { busy: true };
  const todo = tilesFor(layer, pts).filter(([z, x, y]) => !fs.existsSync(tilePath(layer, z, x, y)));
  mapsJob = { stop: false };
  let done = 0, bad = 0, i = 0, said = 0;
  const say = (end) => { if (!e.sender.isDestroyed()) e.sender.send("maps-progress", { layer, done, bad, total: todo.length, end: !!end }); };
  try {
    if (layer === "ofm") await ofmExtras();
    await Promise.all(Array.from({ length: layer === "ofm" ? 4 : 3 }, async () => {      // a few at a time, kind to the services
      while (i < todo.length && !mapsJob.stop) {
        const t = todo[i++];
        try { await fetchTile(layer, ...t); } catch (err) { bad++; if (err.stop || bad > 300) mapsJob.stop = true; }
        done++;
        if (Date.now() - said > 700) { said = Date.now(); say(); }
      }
    }));
  } finally { const stopped = mapsJob.stop; mapsJob = null; say(true); if (stopped && done < todo.length) return { done, bad, total: todo.length, stopped: true }; }
  return { done, bad, total: todo.length };
});
ipcMain.handle("maps-stop", () => { if (mapsJob) mapsJob.stop = true; });

/* ---------- 📱 the phone page: each person's secret inbox on the co-op server (server/coop-worker.js, /m) ----------
   Settings → 📱 Your phone makes a token (settings.phoneToken) and shows a link and QR code with it. What the person
   types on the phone waits in "in:<token>" until this PC takes it, adds it to that person's data and empties the inbox. */
const QR = require("qrcode");
const phoneUrl = (s) => `${coop.DEFAULT_SERVER}/m#t=${s.phoneToken}&n=${encodeURIComponent((s.name || "").trim().split(/\s+/)[0] || "")}&l=${s.lang === "es" ? "es" : "en"}`;
async function phoneInfo() {
  const s = load().settings;
  if (!s.phoneToken) return { on: false };
  const url = phoneUrl(s);
  return { on: true, url, qr: await QR.toDataURL(url, { margin: 1, width: 240 }), last: s.phoneLast || "" };
}
ipcMain.handle("phone-info", () => phoneInfo());
// 📱 what the phone page shows on top (route, who's where): built by the page, sent when it changed, at most every 10 min
let phoneViewLast = { key: "", at: 0, body: "" };
ipcMain.handle("phone-view", async (_e, view) => {
  const t = load().settings.phoneToken;
  if (!t || !coop.DEFAULT_SERVER || !view || typeof view !== "object") return false;
  const body = JSON.stringify(view).slice(0, 29000), key = PROFILE + ":" + t;
  const same = phoneViewLast.key === key && phoneViewLast.body === body;
  if (same || (phoneViewLast.key === key && Date.now() - phoneViewLast.at < 10 * 60e3)) { if (!same) phoneViewLast.pending = body; return false; }
  phoneViewLast = { key, at: Date.now(), body };
  try { const r = await fetch(`${coop.DEFAULT_SERVER}/v1/view/${t}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...view, at: new Date().toISOString() }), signal: AbortSignal.timeout(20000) }); return r.ok; }
  catch { phoneViewLast.at = 0; return false; }
});
ipcMain.handle("phone-setup", () => {
  if (!coop.DEFAULT_SERVER) throw new Error("The online service isn't set up yet.");
  const d = load(); d.settings.phoneToken = crypto.randomBytes(16).toString("hex"); d.settings.phoneSeen = 0; save(d);
  return phoneInfo();
});
ipcMain.handle("phone-off", async () => {
  const d = load(), t = d.settings.phoneToken;
  delete d.settings.phoneToken; delete d.settings.phoneSeen; save(d);
  if (t) fetch(`${coop.DEFAULT_SERVER}/v1/in/${t}?upto=1e15`, { method: "DELETE", signal: AbortSignal.timeout(15000) }).catch(() => {});
  return { on: false };
});
// one item from the phone into the data: someone's typing, checked like the app's own forms
function phoneApply(d, it) {
  if (it.kind === "weight") {
    const e = cleanEntry({ date: it.date, time: /^\d\d:\d\d$/.test(it.time || "") ? it.time : "", weight: it.weight });
    if (!d.entries.length && (!d.settings.setupDone || d.settings.startWeight == null)) return "skip";   // not set up yet
    d.entries.push({ ...e, id: id(), from: "phone" });
    return `⚖️ ${e.weight} kg`;
  }
  if (it.kind === "steps") {
    // added to the day unless the phone says it's the day's total ("set")
    const had = d.activity.find((x) => x.date === it.date) || {}, add = it.mode !== "set";
    const steps = add ? (had.steps || 0) + Number(it.steps) : it.steps;
    putActivity(d, it.date, { steps, walkMin: had.walkMin, water: had.water, note: had.note });
    return add ? `👟 +${Math.round(it.steps).toLocaleString()} (${Math.round(steps).toLocaleString()})` : `👟 ${Math.round(it.steps).toLocaleString()}`;
  }
  if (it.kind === "exercise") {
    const w = cleanWorkout(it);
    d.workouts.push({ id: id(), ...w, from: "phone" });
    return "💪 " + w.ex;
  }
  return "skip";
}
let phoneBusy = false;
async function phoneCheck() {
  if (phoneBusy || !DATA_DIR || !coop.DEFAULT_SERVER) return 0;
  phoneBusy = true;
  let added = 0;
  try {
    for (const pid of readProfiles().ids) {
      const s = withProfile(pid, () => load().settings);
      if (!s.phoneToken) continue;
      let items;
      try {
        const r = await fetch(`${coop.DEFAULT_SERVER}/v1/in/${s.phoneToken}`, { signal: AbortSignal.timeout(20000) });
        if (!r.ok) continue;
        items = (await r.json()).items || [];
      } catch { continue; }
      let upto = 0;
      withProfile(pid, () => {
        const d = load(), seen = d.settings.phoneSeen || 0, done = [];
        for (const it of items.filter((x) => Number(x.n) > seen).sort((a, b) => a.n - b.n)) {
          let what = "skip";
          try { what = phoneApply(d, it); } catch (err) { console.warn("phone item:", err.message); }
          if (what !== "skip") done.push(what);
          upto = Math.max(upto, Number(it.n));
        }
        if (upto) {
          d.settings.phoneSeen = upto; d.settings.phoneLast = new Date().toISOString();
          sortAll(d); save(d);
          if (done.length) { added += done.length; if (pid === PROFILE && win && !win.isDestroyed()) win.webContents.send("phone-news", done); }
        }
      });
      if (upto) await fetch(`${coop.DEFAULT_SERVER}/v1/in/${s.phoneToken}?upto=${upto}`, { method: "DELETE", signal: AbortSignal.timeout(20000) }).catch(() => {});
    }
  } finally { phoneBusy = false; }
  return added;
}
ipcMain.handle("phone-check", () => phoneCheck());

ipcMain.handle("coach-pull", (e, req) => coach.pullModel(e.sender, req.url, String(req.model || "").slice(0, 100)));
ipcMain.handle("off-search", (_e, q) => off.search(q));
ipcMain.handle("coach-stop", () => coach.stop());
ipcMain.handle("save-api-key", (_e, key) => { scale.saveKey(key); return { ok: true }; });
ipcMain.handle("remove-api-key", () => { scale.removeKey(); return { ok: true }; });

// ---------- the coach's voice (Paradee, in its own process) ----------
let voiceProc = null, voiceState = { state: "idle" };
function voice() {
  if (voiceProc) return voiceProc;
  voiceProc = utilityProcess.fork(path.join(__dirname, "voice-worker.js"), [], { serviceName: "Weight Tracker voice" });
  voiceProc.on("message", (m) => {
    if (m.type === "status") voiceState = m;
    win?.webContents.send("voice-event", m);
  });
  voiceProc.on("exit", () => {
    voiceProc = null;
    if (voiceState.state !== "error") voiceState = { state: "idle" };
    win?.webContents.send("voice-event", { type: "exit" });
  });
  return voiceProc;
}
const voiceDir = () => path.join(DATA_DIR, "voice-model");
ipcMain.handle("voice-say", (_e, req) => { voice().postMessage({ type: "say", cacheDir: voiceDir(), id: req.id, text: String(req.text || "").slice(0, 4000), voice: req.voice, more: !!req.more }); });
// while the coach is still writing: the next sentences, then the end
ipcMain.handle("voice-add", (_e, req) => { voiceProc?.postMessage({ type: "add", id: req.id, text: String(req.text || "").slice(0, 4000) }); });
ipcMain.handle("voice-end", (_e, req) => { voiceProc?.postMessage({ type: "end", id: req.id }); });
ipcMain.handle("voice-stop", () => { voiceProc?.postMessage({ type: "stop" }); });
ipcMain.handle("voice-load", () => { voice().postMessage({ type: "load", cacheDir: voiceDir() }); return voiceState; });
ipcMain.handle("voice-status", () => ({ ...voiceState, downloaded: fs.existsSync(path.join(voiceDir(), "paradee-1.3", "onnx", "paradee_int8.onnx")) }));
app.on("will-quit", () => voiceProc?.kill());

// ---------- backup, restore, Excel export ----------
const stamp = () => new Date().toLocaleDateString("en-CA"); // local date, not UTC
// the person's first name in backup file names (not for the first person, whose names stay as they were)
const whoTag = () => PROFILE === "main" ? "" : ((load().settings.name || "").trim().split(/\s+/)[0].replace(/[\\/:*?"<>|]+/g, "") || PROFILE) + " ";
function backupObject() {
  const photos = {};
  if (fs.existsSync(PHOTO_DIR)) for (const f of fs.readdirSync(PHOTO_DIR)) photos[f] = fs.readFileSync(path.join(PHOTO_DIR, f)).toString("base64");
  return { app: "weight-tracker", format: 1, version: app.getVersion(), createdAt: new Date().toISOString(), data: load(), photos };
}
ipcMain.handle("backup", async () => {
  const r = await dialog.showSaveDialog(win, {
    title: "Save a backup", defaultPath: path.join(app.getPath("documents"), `Weight Tracker backup ${whoTag()}${stamp()}.wtbackup`),
    filters: [{ name: "Weight Tracker backup", extensions: ["wtbackup"] }],
  });
  if (r.canceled) return { ok: false };
  fs.writeFileSync(r.filePath, JSON.stringify(backupObject()));
  return { ok: true, path: r.filePath };
});
// automatic backup: once a week into a folder the user picked, keeping the newest few
const AUTO_KEEP = 6, autoName = (tag) => new RegExp("^Weight Tracker auto-backup " + tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\d{4}-\\d{2}-\\d{2}\\.wtbackup$");
let autoBackupState = { ok: true };
// everyone on this PC, each into the folder they chose; the state shown is the current person's
function autoBackup(force = false) {
  let mine = null;
  for (const pid of readProfiles().ids) { const r = withProfile(pid, () => autoBackupOne(force)); if (pid === PROFILE) mine = r; }
  autoBackupState = mine || autoBackupState;
  win?.webContents.send("auto-backup", autoBackupState);
  return autoBackupState;
}
function autoBackupOne(force) {
  let autoBackupState;
  const s = load().settings;
  if (!s.autoBackup || !s.backupFolder) return (autoBackupState = { ok: true, off: true });
  if (!fs.existsSync(s.backupFolder)) return (autoBackupState = { ok: false, message: `The backup folder isn't there: ${s.backupFolder}. Is the drive connected?` });
  const last = Date.parse(s.lastAutoBackup || "") || 0;
  if (!force && Date.now() - last < 7 * 864e5) return (autoBackupState = { ok: true, last: s.lastAutoBackup });
  try {
    const tag = whoTag(), file = path.join(s.backupFolder, `Weight Tracker auto-backup ${tag}${stamp()}.wtbackup`);
    fs.writeFileSync(file + ".tmp", JSON.stringify(backupObject()));
    fs.renameSync(file + ".tmp", file);
    // keep the newest AUTO_KEEP automatic backups; never touch other files
    const old = fs.readdirSync(s.backupFolder).filter((f) => autoName(tag).test(f)).sort().slice(0, -AUTO_KEEP);
    for (const f of old) fs.rmSync(path.join(s.backupFolder, f), { force: true });
    const d = load(); d.settings.lastAutoBackup = new Date().toISOString(); save(d);
    autoBackupState = { ok: true, last: d.settings.lastAutoBackup, file };
  } catch (e) {
    autoBackupState = { ok: false, message: "The automatic backup failed: " + String(e.message || e).split("\n")[0] };
  }
  return autoBackupState;
}
ipcMain.handle("auto-backup", (_e, force) => autoBackup(!!force));
ipcMain.handle("auto-backup-state", () => autoBackupState);
ipcMain.handle("pick-folder", async (_e, title) => {
  const r = await dialog.showOpenDialog(win, { title: title || "Choose a folder", properties: ["openDirectory", "createDirectory"] });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle("restore", async () => {
  const r = await dialog.showOpenDialog(win, { title: "Restore a backup", properties: ["openFile"], filters: [{ name: "Weight Tracker backup", extensions: ["wtbackup"] }] });
  if (r.canceled) return { ok: false };
  let b;
  try { b = JSON.parse(fs.readFileSync(r.filePaths[0], "utf8")); } catch { throw new Error("That file isn't a Weight Tracker backup"); }
  if (b.app !== "weight-tracker" || !b.data?.settings) throw new Error("That file isn't a Weight Tracker backup");
  const n = b.data.entries?.length || 0;
  const ok = await dialog.showMessageBox(win, {
    type: "warning", buttons: ["Replace my data", "Cancel"], defaultId: 1, cancelId: 1,
    message: "Replace your current data with this backup?",
    detail: `The backup is from ${String(b.createdAt).slice(0, 10)} and has ${n} weigh-ins. Your current data is saved first in the "backups" folder inside your data folder, so you can go back.`,
  });
  if (ok.response !== 0) return { ok: false };
  const safety = path.join(DATA_DIR, "backups");
  fs.mkdirSync(safety, { recursive: true });
  fs.writeFileSync(path.join(safety, `before-restore-${Date.now()}.wtbackup`), JSON.stringify(backupObject()));
  fs.mkdirSync(PHOTO_DIR, { recursive: true });
  for (const [name, b64] of Object.entries(b.photos || {})) fs.writeFileSync(path.join(PHOTO_DIR, path.basename(name)), Buffer.from(b64, "base64"));
  save(b.data);
  return { ok: true };
});
ipcMain.handle("export-excel", async (_e, sheets) => {
  const r = await dialog.showSaveDialog(win, {
    title: "Export to Excel", defaultPath: path.join(app.getPath("documents"), `Weight Tracker ${stamp()}.xlsx`),
    filters: [{ name: "Excel workbook", extensions: ["xlsx"] }],
  });
  if (r.canceled) return { ok: false };
  fs.writeFileSync(r.filePath, writeXlsx(sheets));
  shell.openPath(r.filePath);
  return { ok: true, path: r.filePath };
});

// ---------- coach report (PDF) ----------
let reportWaiter = null;
ipcMain.on("report-ready", (_e, info) => reportWaiter?.(info));
ipcMain.handle("make-report", async (_e, params) => {
  const r = await dialog.showSaveDialog(win, {
    title: "Save the progress report",
    defaultPath: path.join(app.getPath("documents"), `Progress report ${params.to || stamp()}.pdf`),
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (r.canceled) return { ok: false };
  const rw = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true } });
  try {
    const ready = new Promise((res, rej) => { reportWaiter = res; setTimeout(() => rej(new Error("The report took too long to build")), 20000); });
    await rw.loadURL("app://local/report.html#" + encodeURIComponent(JSON.stringify(params)));
    const info = await ready;
    if (info?.error) throw new Error(info.error);
    const pdf = await rw.webContents.printToPDF({ pageSize: "A4", printBackground: true, margins: { marginType: "custom", top: 0.4, bottom: 0.5, left: 0.4, right: 0.4 } });
    fs.writeFileSync(r.filePath, pdf);
    shell.openPath(r.filePath);
    return { ok: true, path: r.filePath };
  } finally {
    reportWaiter = null;
    rw.destroy();
  }
});

// ---------- tray, start with Windows, reminders ----------
function showWindow() { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
function applyDesktopSettings(s) {
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!s.startWithWindows, args: ["--hidden"] });
  if (s.trayOn && !tray) {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, "build", "icon.png")).resize({ width: 16, height: 16 }));
    tray.setToolTip("Weight Tracker");
    tray.on("click", showWindow);
  } else if (!s.trayOn && tray) { tray.destroy(); tray = null; }
  if (tray) {
    const es = s.lang === "es";
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: es ? "Abrir Weight Tracker" : "Open Weight Tracker", click: showWindow },
      { type: "separator" },
      { label: es ? "Salir" : "Quit", click: () => { quitting = true; app.quit(); } },
    ]));
  }
}
// ---------- 📅 the day's plan: a reminder 10 minutes before and on time (schedule.js answers: Let's go / Later / Not today) ----------
const PLAN_KINDS = ["walk", "routine", "treadmill", "weigh", "other"];
function cleanPlan(x) {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(x?.time) ? x.time : null;
  if (!time) throw new Error("Each one needs a time");
  const days = [...new Set(String(x.days || "").replace(/[^1-7]/g, ""))].sort().join("");
  return { id: typeof x.id === "string" && /^[a-z0-9]{4,12}$/.test(x.id) ? x.id : id(), time, kind: PLAN_KINDS.includes(x.kind) ? x.kind : "other", name: String(x.name || "").slice(0, 40), days: days || "1234567" };
}
const hmMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
// already done today? (a weigh-in, a workout or a treadmill walk logged from 2 hours before its time on)
function planDone(d, x, today) {
  const after = (r) => r.date === today && (!r.time || hmMin(r.time) >= hmMin(x.time) - 120);
  if (x.kind === "weigh") return d.entries.some(after);
  if (x.kind === "routine") return d.workouts.some(after);
  if (x.kind === "treadmill") return d.treadmill.some(after);
  return false;
}
const planTold = new Set();
function checkSchedule() {
  if (!win || win.isDestroyed()) return;
  const d = load(), s = d.settings;
  if (!d.schedule.length || !s.setupDone) return;
  const now = new Date(), today = now.toLocaleDateString("en-CA"), dow = String((now.getDay() + 6) % 7 + 1), mins = now.getHours() * 60 + now.getMinutes();
  for (const x of d.schedule) {
    if (!x.days.includes(dow) || planDone(d, x, today)) continue;
    const ans = d.scheduleLog.find((a) => a.date === today && a.id === x.id);
    if (ans && ans.answer !== "later") continue;
    const at = hmMin(ans?.until || x.time);
    const when = !ans && mins >= at - 10 && mins < at ? "soon" : mins >= at && mins < at + 60 ? "now" : null;
    const key = `${PROFILE}:${today}:${x.id}:${when}:${at}`;
    if (!when || planTold.has(key)) continue;
    planTold.add(key);
    win.webContents.send("plan-due", { id: x.id, when });
    if ((!win.isVisible() || !win.isFocused()) && Notification.isSupported()) {
      const es = s.lang === "es", name = x.name || (es ? { walk: "tu paseo", routine: "tu tabla", treadmill: "la cinta", weigh: "pesarte", other: "tu plan" } : { walk: "your walk", routine: "your routine", treadmill: "the treadmill", weigh: "weighing in", other: "your plan" })[x.kind];
      const n = new Notification({
        title: `📅 ${x.time}${ans ? (es ? ` (aplazado a ${ans.until})` : ` (moved to ${ans.until})`) : ""}`,
        body: when === "soon" ? (es ? `En 10 minutos: ${name}.` : `In 10 minutes: ${name}.`) : (es ? `¡Es la hora! ${name[0].toUpperCase() + name.slice(1)}. ¿Vamos?` : `It's time! ${name[0].toUpperCase() + name.slice(1)}. Shall we?`),
        icon: path.join(__dirname, "build", "icon.png"),
      });
      n.on("click", () => { showWindow(); win.webContents.send("plan-due", { id: x.id, when }); });
      n.show();
    }
  }
}

let remindedOn = "";
function checkReminder() {
  const d = load(), s = d.settings;
  if (!s.reminderOn || !Notification.isSupported()) return;
  const now = new Date(), today = now.toLocaleDateString("en-CA");
  const hm = now.toTimeString().slice(0, 5);
  if (remindedOn === today || hm < (s.reminderTime || "08:00")) return;
  remindedOn = today;
  const weighed = d.entries.some((e) => e.date === today);
  const logged = d.activity.some((a) => a.date === today && a.steps != null); // water alone doesn't count
  if (weighed && logged) return;
  const n = new Notification({
    title: "Weight Tracker",
    body: s.lang === "es"
      ? (!weighed ? "¡Hora de pesarte! Toca para apuntar el peso de hoy." : "No olvides apuntar los pasos y el agua de hoy.")
      : (!weighed ? "Time to weigh in! Tap to log today's weight." : "Don't forget to log today's steps and water."),
    icon: path.join(__dirname, "build", "icon.png"),
  });
  n.on("click", showWindow);
  n.show();
}
// 🚶 get up: after a long time at the PC (keyboard or mouse used without a break of 5 minutes) a notification asks for a
// short walk; not in quiet hours (22:00–08:00). Idea from K-Fitness. Setting `getUpOn`, minutes `getUpMin` (default 50).
let sitMin = 0;
function checkGetUp() {
  let s; try { s = load().settings; } catch { return; }
  if (!s.getUpOn || !Notification.isSupported()) { sitMin = 0; return; }
  const idle = powerMonitor.getSystemIdleTime();   // seconds since the last key or mouse move
  if (idle >= 300 || powerMonitor.getSystemIdleState(300) === "locked") { sitMin = 0; return; }
  sitMin++;
  const h = new Date().getHours(), quiet = h >= 22 || h < 8;
  if (sitMin < (Number(s.getUpMin) || 50) || quiet) return;
  sitMin = 0;
  const es = s.lang === "es", n = new Notification({ title: es ? "🚶 Hora de levantarse" : "🚶 Time to get up",
    body: es ? `Llevas ${Number(s.getUpMin) || 50} minutos en el ordenador. ¿Un paseo de 5 minutos? Tus pasos cuentan en la ruta.` : `You've been at the computer for ${Number(s.getUpMin) || 50} minutes. A 5-minute walk? Your steps count on the route.`,
    icon: path.join(__dirname, "build", "icon.png") });
  n.on("click", showWindow); n.show();
}
// in the evening, if today's food diary has only one meal: a half-logged day makes the nutrient averages wrong.
// Days with nothing logged are left alone (meals may be imported later from Foodvisor).
let mealRemindedOn = "";
const ONLY_MEAL = { breakfast: "breakfast is", lunch: "lunch is", dinner: "dinner is", snacks: "snacks are" };
function checkMealReminder() {
  const d = load(), s = d.settings;
  return;   // the Food diary was taken out (2026-12-19), so no meal reminder
  if (!s.foodOn || !s.mealReminder || !Notification.isSupported()) return;
  const now = new Date(), today = now.toLocaleDateString("en-CA");
  if (mealRemindedOn === today || now.toTimeString().slice(0, 5) < (s.mealReminderTime || "20:00")) return;
  const meals = new Set(d.diary.filter((e) => e.date === today).map((e) => e.meal));
  if (meals.size !== 1) return;
  mealRemindedOn = today;
  const only = ONLY_MEAL[[...meals][0]] || "one meal is";
  const n = new Notification({
    title: "Food diary",
    body: `Only ${only} logged today. Add your other meals so your nutrient averages are right.`,
    icon: path.join(__dirname, "build", "icon.png"),
  });
  n.on("click", () => { showWindow(); win?.webContents.executeJavaScript('showTab("diary")').catch(() => {}); });
  n.show();
}

// once a week: if steps come from a Samsung Health export and the last import is 7+ days old
const stepImportAge = (d) => {
  if (!d.activity.some((a) => a.source === "samsung")) return null;
  const last = Date.parse(d.settings.lastStepImport || "") || Math.max(...d.activity.filter((a) => a.source === "samsung").map((a) => Date.parse(a.date + "T12:00")));
  return Math.floor((Date.now() - last) / 864e5);
};
function checkImportReminder() {
  const d = load(), s = d.settings;
  if (s.importReminder === false || !Notification.isSupported()) return;
  const age = stepImportAge(d);
  if (age == null || age < 7) return;
  if (Date.now() - (Date.parse(s.importNoticeAt || "") || 0) < 7 * 864e5) return;
  d.settings.importNoticeAt = new Date().toISOString(); save(d);
  const n = new Notification({
    title: s.lang === "es" ? "Importa tus pasos" : "Import your steps",
    body: s.lang === "es" ? `Importaste los pasos de Samsung Health hace ${age} días. Expórtalos en el móvil y luego haz clic aquí para importarlos.`
      : `Your Samsung Health steps were last imported ${age} days ago. Export them on your phone, then click here to import.`,
    icon: path.join(__dirname, "build", "icon.png"),
  });
  n.on("click", () => { showWindow(); win?.webContents.executeJavaScript('showTab("today")').catch(() => {}); });
  n.show();
}

// ---------- window ----------
// For testing: WT_USER_DATA=<folder> runs a separate copy with its own data.
if (process.env.WT_USER_DATA) app.setPath("userData", process.env.WT_USER_DATA);
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", showWindow);

app.whenReady().then(() => {
  app.setAppUserModelId("com.yogeshdasa.weighttracker"); // needed for Windows notifications
  DATA_DIR = app.getPath("userData");
  useProfile("main");
  if (!fs.existsSync(DATA_FILE)) save(DEFAULT);
  useProfile(readProfiles().current);
  scale.init(DATA_DIR);

  protocol.handle("app", handle);
  Menu.setApplicationMenu(null);
  const settings = load().settings;
  const startHidden = process.argv.includes("--hidden") && settings.trayOn;
  win = new BrowserWindow({
    width: 1180, height: 920, minWidth: 420, show: !startHidden,
    title: "Weight Tracker",
    icon: path.join(__dirname, "build", "icon.png"),
    backgroundColor: "#111214",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true },
  });
  // links open in the normal browser, not inside the app
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
  // with the tray on, closing the window keeps the app running for reminders
  win.on("close", (e) => {
    if (!quitting && tray) { e.preventDefault(); win.hide(); }
  });
  win.loadURL(pageUrl());
  win.webContents.once("did-finish-load", setupUpdates);
  applyDesktopSettings(settings);
  setInterval(checkReminder, 60 * 1000);
  setInterval(checkSchedule, 30 * 1000);
  setTimeout(checkSchedule, 10 * 1000);
  setInterval(checkMealReminder, 60 * 1000);
  setInterval(checkGetUp, 60 * 1000);
  setTimeout(() => autoBackup(), 60 * 1000);
  setInterval(() => autoBackup(), 6 * 3600 * 1000);
  setTimeout(checkReminder, 15 * 1000);
  setTimeout(checkMealReminder, 20 * 1000);
  setTimeout(checkImportReminder, 90 * 1000);
  setInterval(checkImportReminder, 3 * 3600 * 1000);
  setTimeout(phoneCheck, 8 * 1000);
  setInterval(phoneCheck, 2 * 60 * 1000);
  win.on("focus", () => phoneCheck());
});
app.on("before-quit", () => { quitting = true; });
app.on("window-all-closed", () => { if (!tray) app.quit(); });
