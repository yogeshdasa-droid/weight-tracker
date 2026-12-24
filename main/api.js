// The page's own small API, over app://local/…: its files, the data, and every change to the data.
// A change is a function in CHANGES ("METHOD /path", a last part that changes is /*); it gets the data, changes it and
// throws when something isn't right. Then the data is saved whole and sent back.
// The page says whose it is (X-Person), so a request sent just before changing person can't land in the other one's data.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const store = require("./store");
const coop = require("../coop");
const WALK = require("../walk");
const { num, cleanEntry, cleanWorkout, cleanRoute, putActivity, checkPhoto, addMove, chooseRoute, routeId, addAchievements, nowTime } = require("./records");
const { id, isDate, localDay } = store;

const ROOT = path.join(__dirname, "..");
const IMG_EXT = [".jpg", ".jpeg", ".png", ".webp"];
const NUM_SETTINGS = ["startWeight", "goal", "keepBand", "stepGoal", "heightCm", "strideCm"];
const STR_SETTINGS = ["startDate", "scaleFolder", "name", "reminderTime", "backupFolder", "stepFolder", "tmRoute", "lang", "keepAfter", "hiddenRoutes", "walkerIcon", "exPlan", "famFrom", "routeWith", "theme", "shareBuiltIn", "followed"];
const BOOL_SETTINGS = ["duelNudge", "simpleMode", "reminderOn", "trayOn", "startWithWindows", "autoBackup", "animationsOn", "achievementSound", "treadmillSteps", "setupDone", "importReminder",
  "shareExercise", "shareRoutine", "shareStats", "shareBadges", "shareProgress", "shareWeight", "shareWaist", "sharePressure", "shareOnline"];   // walk together: what this person shows of their day
// files of the app itself that the page may load
const APP_FILES = new Set([
  "index.html", "report.html", "report.js",
  "i18n.js", "core.js", "walk.js", "streak.js", "duel.js", "keep.js", "figures.js", "weight-insights.js", "health.js", "today.js", "hud.js", "weekly.js", "together.js", "history.js", "days.js",
  "activity.js", "exercise.js", "treadmill.js", "routemap.js", "route-extras.js", "map3d.js", "homes.js", "shop.js", "achievements.js", "coop-ui.js", "people.js", "phone.js", "setup.js", "help.js",
  "assets/how-to-measure.webp", "routes-geo.json", "relieve.json",
  "node_modules/leaflet/dist/leaflet.js", "node_modules/leaflet/dist/leaflet.css",
  "node_modules/leaflet/dist/images/layers.png", "node_modules/leaflet/dist/images/layers-2x.png",
  "node_modules/maplibre-gl/dist/maplibre-gl.js", "node_modules/maplibre-gl/dist/maplibre-gl.css", "node_modules/@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js"]);

/** what the rest of the app adds: map tiles, and Windows settings to apply after a save (set in main.js) */
const hooks = { tile: async (_p) => json({ error: "not found" }, 404), ofm: async (_p) => json({ error: "not found" }, 404), settingsSaved: (_s) => {} };

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };
function file(p) {
  if (!fs.existsSync(p) || !fs.statSync(p).isFile()) return json({ error: "not found" }, 404);
  // no-cache: after an update the page must never run an old copy of a script
  const body = fs.readFileSync(p), headers = { "Content-Type": MIME[path.extname(p).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" };
  if (p.endsWith(".html")) headers["Content-Security-Policy"] = policy(body.toString("utf8"));
  return new Response(body, { headers });
}
/**
 * What a page may load and run (a second lock, after escaping everything that comes from outside): only the app's own scripts,
 * the ones written in the page itself (by their fingerprint), and the few places maps, postcards and heights come from.
 */
function policy(html) {
  const inline = [...html.replace(/\r\n/g, "\n").matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${crypto.createHash("sha256").update(m[1]).digest("base64")}'`);
  return Object.entries({
    "default-src": "'self'",
    "script-src": ["'self'", ...inline].join(" "),
    "worker-src": "'self' blob:",   // the 3D map
    "style-src": "'self' 'unsafe-inline'",
    "img-src": "'self' data: blob: https://*.tile.opentopomap.org https://tile.openstreetmap.org https://upload.wikimedia.org",
    "connect-src": "'self' data: blob: https://*.wikipedia.org https://api.open-meteo.com https://nominatim.openstreetmap.org https://routing.openstreetmap.de",
    "object-src": "'none'", "frame-src": "'none'", "base-uri": "'none'", "form-action": "'none'",
  }).map(([k, v]) => `${k} ${v}`).join("; ");
}
const picture = (folder, name) => (folder && IMG_EXT.includes(path.extname(name).toLowerCase()) ? file(path.join(folder, name)) : json({ error: "not found" }, 404));

function savePhoto(dataUrl, date) {
  const [head, b64] = String(dataUrl).split(",");
  if (!/^data:image\/(jpeg|png);base64$/.test(head) || !b64) throw new Error("That photo couldn't be read");
  const name = `${date}_${id()}${head.includes("png") ? ".png" : ".jpg"}`;
  fs.mkdirSync(store.PHOTO_DIR, { recursive: true });
  fs.writeFileSync(path.join(store.PHOTO_DIR, name), Buffer.from(b64, "base64"));
  return name;
}
// when a scale photo was taken: from its name, else from the file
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
  return { date: localDay(t), time: t.toTimeString().slice(0, 5), sec: t.getSeconds() };
}
function scan() {
  const d = store.load(), folder = d.settings.scaleFolder;
  if (!folder || !fs.existsSync(folder)) return json({ error: `Folder not found: ${folder || "(not set, see Settings)"}` }, 400);
  const known = new Set([...d.entries.map((e) => e.source), ...d.ignored]);
  return json({ files: fs.readdirSync(folder).filter((f) => IMG_EXT.includes(path.extname(f).toLowerCase()) && !known.has(f)).sort().map((f) => ({ file: f, ...guessDateTime(path.join(folder, f)) })) });
}

// ---------- changes to the data ----------
const notFound = () => Object.assign(new Error("not found"), { status: 404 });
const need = (list, last) => { const x = list.find((e) => e.id === last); if (!x) throw notFound(); return x; };
const without = (list, last) => list.filter((x) => x.id !== last);
const onDay = (last) => { if (!isDate(last)) throw new Error("date is not valid"); return last; };

const CHANGES = {
  // weigh-ins
  "POST /api/entries"(d, b) {
    const e = cleanEntry(b);
    if (e.weight == null || !e.date) throw new Error("date and weight are required");
    // the very first weigh-in on a new install (setup skipped): it's the starting point, not the example values
    if (!d.entries.length && (!d.settings.setupDone || d.settings.startWeight == null)) Object.assign(d.settings, { startWeight: e.weight, startDate: e.date, setupDone: true });
    e.id = id();
    if (b.photoData) e.photo = savePhoto(b.photoData, e.date);
    d.entries.push(e);
  },
  "POST /api/import"(d, b) {
    const e = cleanEntry(b);
    if (e.weight == null || !e.date) throw new Error("date and weight are required");
    e.id = id();
    e.source = path.basename(b.file);
    if (b.photoData) e.photo = savePhoto(b.photoData, e.date);
    d.entries.push(e);
  },
  "POST /api/ignore"(d, b) { d.ignored.push(path.basename(b.file)); },
  "PUT /api/entries/*"(d, b, last) {
    const e = need(d.entries, last);
    Object.assign(e, cleanEntry(b, e));
    if (b.photoData) e.photo = savePhoto(b.photoData, e.date);
  },
  "DELETE /api/entries/*"(d, _b, last) {
    for (const e of d.entries.filter((x) => x.id === last)) {
      if (e.source) d.ignored.push(e.source); // don't offer a deleted import again
      if (e.photo) fs.rmSync(path.join(store.PHOTO_DIR, path.basename(e.photo)), { force: true });
    }
    d.entries = without(d.entries, last);
  },

  "PUT /api/settings"(d, b) {
    for (const k of NUM_SETTINGS) if (k in b) {
      const v = b[k] === "" || b[k] == null ? null : parseFloat(b[k]);
      if (v != null && !Number.isFinite(v)) throw new Error("that number doesn't look right");
      if (k !== "goal" || v > 0) d.settings[k] = v;   // there's always a goal weight: an emptied box keeps the one there was
    }
    if ("stepFolder" in b && b.stepFolder !== d.settings.stepFolder) d.settings.stepFileSeen = "";   // a new folder: read its newest file
    for (const k of STR_SETTINGS) if (k in b) d.settings[k] = String(b[k]).slice(0, 300);
    for (const k of BOOL_SETTINGS) if (k in b) d.settings[k] = !!b[k];
    // your avatar picture for walking together: a small inline webp/jpeg/png only (same rule as cleanCard in coop.js), "" removes it
    if ("walkerPhoto" in b) d.settings.walkerPhoto = checkPhoto(b.walkerPhoto);
    if ("home" in b) d.settings.home = coop.cleanHome(b.home);
    if (d.settings.reminderOn) d.settings.trayOn = true; // reminders need the app running in the tray
    if (store.PROFILE === store.CURRENT) setImmediate(() => hooks.settingsSaved(d.settings));
  },

  // steps: one record per day
  "PUT /api/activity/*"(d, b, last) { putActivity(d, last, b); },
  "DELETE /api/activity/*"(d, _b, last) { d.activity = d.activity.filter((x) => x.date !== last); },
  "DELETE /api/walks/*"(d, _b, last) {   // only the mark: the day keeps its steps
    for (const a of d.activity) if (a.walks) {
      const real = a.walks.some((w) => w.id === last && w.real);
      a.walks = without(a.walks, last); if (!a.walks.length) delete a.walks;
      if (real) a.walkMin = WALK.dayMin(a, d);
    }
  },
  // days from a phone app (Samsung Health): steps and active minutes; water and notes already here stay
  "POST /api/activity/import"(d, b) {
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
  },
  // 🤒 "I don't feel well": a day that doesn't break a streak; today or the 6 days before, at most 2 in any 14 days
  "PUT /api/sickday/*"(d, b, last) {
    onDay(last);
    const day = (s) => new Date(s + "T12:00").getTime(), t = day(last), today = day(localDay());
    if (t > today || t < today - 6.5 * 864e5) throw new Error("Only today or the last few days");
    const rest = d.sickDays.filter((s) => isDate(s) && s !== last);
    if (b.on) {
      for (let start = t - 13 * 864e5; start <= t; start += 864e5)
        if (rest.filter((s) => day(s) >= start && day(s) < start + 14 * 864e5).length >= 2) throw new Error("At most 2 days in 14: rest well, and see a doctor if it goes on");
      rest.push(last);
    }
    d.sickDays = rest.sort().slice(-60);
  },

  // other exercise
  "POST /api/workouts"(d, b) { d.workouts.push({ id: id(), ...cleanWorkout(b) }); },
  "DELETE /api/workouts/*"(d, _b, last) { d.workouts = without(d.workouts, last); },

  // a route made in the app (new, or an edit of one with the same id)
  "POST /api/routes"(d, b) {
    const r = cleanRoute(b), old = d.customRoutes.find((x) => x.id === r.id);
    if (old && !old.from && !r.from) { r.rev = (old.rev || 1) + 1; delete old.heights; delete old.places; }   // my own route changed: a new version for whoever has it
    if (old) Object.assign(old, r); else d.customRoutes.push(r);
  },
  // 👫 share one of my routes with the people I walk with (off at first, one switch per route)
  "POST /api/routes/share"(d, b) {
    const r = d.customRoutes.find((x) => x.id === String(b.id));
    if (!r || r.from) throw notFound();
    if (b.on) { r.share = true; r.rev ||= 1; } else delete r.share;
  },
  "DELETE /api/routes/*"(d, _b, last) {
    d.customRoutes = without(d.customRoutes, last);
    if (d.settings.tmRoute === last) d.settings.tmRoute = "";
  },
  // choose the virtual route: steps from now on count on it
  "POST /api/route"(d, b) { chooseRoute(d, b.route, b.steps); },
  // start a route again from 0: from this moment on, its km count afresh (see ledger() in treadmill.js)
  "POST /api/route/reset"(d, b) {
    const r = routeId(b.route); if (!r) throw new Error("no route");
    d.routeResets.push({ route: r, date: localDay(), time: nowTime(), steps: Math.max(0, Math.round(Number(b.steps) || 0)) });
  },
  // 🎒 move km from a route (or the backpack) to another route (or the backpack); see ledger() in treadmill.js
  "POST /api/route/move"(d, b) { addMove(d, b); },
  "DELETE /api/route/move/*"(d, _b, last) { d.routeMoves = without(d.routeMoves, last); },

  "POST /api/achievements"(d, b) { addAchievements(d, b.ids); },
  // the weekly duel's results
  "PUT /api/challenges/*"(d, b, last) {
    onDay(last);
    const n = (v) => { const x = Number(v); return Number.isFinite(x) ? Math.max(0, Math.min(x, 1e7)) : 0; };
    const list = (Array.isArray(b.list) ? b.list : []).slice(0, 5).map((c) => ({ id: String(c?.id || "").slice(0, 20), t: n(c?.t), ...(c?.g != null ? { g: n(c.g) } : {}) })).filter((c) => c.id);
    const done = (Array.isArray(b.done) ? b.done : []).map((x) => String(x).slice(0, 20)).filter((x) => list.some((c) => c.id === x)).slice(0, 5);
    const r = { week: last, list, done: [...new Set(done)] };
    if (b.duel && typeof b.duel === "object") r.duel = { won: !!b.duel.won, me: n(b.duel.me), best: n(b.duel.best), n: Math.min(20, n(b.duel.n)) };
    d.challenges = d.challenges.filter((c) => c.week !== last).concat(r).sort((x, y) => (x.week < y.week ? -1 : x.week > y.week ? 1 : 0)).slice(-200);
  },

  // body measurements: one record per day
  "PUT /api/measures/*"(d, b, last) {
    onDay(last);
    const r = { date: last, waist: num(b.waist, 30, 250, "waist", 1), hips: num(b.hips, 30, 250, "hips", 1), chest: num(b.chest, 30, 250, "chest", 1), note: String(b.note || "").slice(0, 300) };
    if (r.waist == null && r.hips == null && r.chest == null) throw new Error("enter at least one measurement");
    d.measures = d.measures.filter((x) => x.date !== last && x.date !== b.oldDate).concat(r);
  },
  "DELETE /api/measures/*"(d, _b, last) { d.measures = d.measures.filter((x) => x.date !== last); },
  // ❤️ blood pressure: one record per day (the latest typed that day wins), like K-Fitness shares it
  "PUT /api/pressure/*"(d, b, last) {
    onDay(last);
    const r = { date: last, time: /^\d\d:\d\d$/.test(b.time || "") ? b.time : "", sys: num(b.sys, 60, 260, "systolic", 0), dia: num(b.dia, 30, 160, "diastolic", 0), pulse: num(b.pulse, 25, 220, "pulse", 0) };
    if (r.sys == null || r.dia == null) throw new Error("enter both numbers (e.g. 120 / 80)");
    if (r.dia >= r.sys) throw new Error("the first number should be the bigger one");
    if (r.pulse == null) delete r.pulse;
    d.pressure = d.pressure.filter((x) => x.date !== last).concat(r);
  },
  "DELETE /api/pressure/*"(d, _b, last) { d.pressure = d.pressure.filter((x) => x.date !== last); },

  // 🛒 the healthy shop (shop.js works out prices and points; this keeps what was bought and when it was eaten)
  "POST /api/shop"(d, b) {
    const item = String(b.item || "").replace(/[^a-z0-9-]/g, "").slice(0, 40), cost = Math.round(Number(b.cost));
    if (!item || !(cost > 0 && cost <= 10000)) throw new Error("that treat isn't valid");
    d.shop.push({ id: id(), date: localDay(), time: nowTime(), item, cost });
    d.shop = d.shop.slice(-2000);
  },
  "PUT /api/shop/*"(d, b, last) {
    const x = need(d.shop, last);
    if (x.gave) throw new Error("you left that one on the road as a present");
    if (b.eaten) x.eaten = localDay(); else delete x.eaten;
  },
  "DELETE /api/shop/*"(d, _b, last) {
    const x = d.shop.find((s) => s.id === last);
    if (x?.gave || x?.from) throw new Error("a present can't be given back for points");
    if (x?.eaten) throw new Error("already eaten: it can't be given back");
    d.shop = without(d.shop, last);   // given back: the points return
  },
};

// ---------- requests ----------
// the person whose page is asking; pages from before a change of person keep to their own data
function personOf(req) {
  const p = req.headers.get("x-person") || "";
  if (!p || p === store.CURRENT) return store.CURRENT;
  if (!store.readProfiles().ids.includes(p)) throw new Error("That person isn't on this PC any more");
  return p;
}
function get(p) {
  const last = path.basename(p);
  if (p === "/") return file(path.join(ROOT, "index.html"));
  if (APP_FILES.has(p.slice(1))) return file(path.join(ROOT, p.slice(1)));
  if (p.startsWith("/tiles/")) return hooks.tile(p);
  if (p.startsWith("/ofm/")) return hooks.ofm(p);
  if (p.startsWith("/photos/")) return picture(store.PHOTO_DIR, last);
  if (p.startsWith("/source/")) return picture(store.load().settings.scaleFolder, last);
  if (p === "/api/data") return json(store.load());
  if (p === "/api/scan") return scan();
  throw notFound();
}
async function handle(req) {
  try {
    const p = decodeURIComponent(new URL(req.url).pathname), m = req.method, who = personOf(req);
    if (m === "GET") return await store.withProfile(who, () => get(p));
    const change = CHANGES[`${m} ${p}`] || CHANGES[`${m} ${p.slice(0, p.lastIndexOf("/"))}/*`];
    if (!change) throw notFound();
    const b = m === "DELETE" ? {} : await req.json();
    if (!b || typeof b !== "object") throw new Error("nothing to save");
    return store.withProfile(who, () => { const d = store.load(); change(d, b, path.basename(p)); store.save(d); return json(d); });
  } catch (err) {
    return json({ error: err.message, ...(err.code === "DAMAGED" && { code: "DAMAGED" }) }, err.status || 400);
  }
}

module.exports = { handle, hooks, json, APP_FILES, CHANGES };
