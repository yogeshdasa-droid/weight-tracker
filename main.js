// Weight Tracker - Electron main process.
// Serves the page and a small JSON API over the app:// scheme.
// Data lives in the user's app-data folder, never inside the app or the repo.
const { app, BrowserWindow, protocol, ipcMain, shell, Menu } = require("electron");
const { autoUpdater } = require("electron-updater");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const IMG_EXT = [".jpg", ".jpeg", ".png", ".webp"];
let DATA_DIR, PHOTO_DIR, DATA_FILE, win;

const DEFAULT = {
  settings: {
    startWeight: 80,
    startDate: "2026-10-01",
    goal: 65,
    scaleFolder: "",
    stepGoal: 10000,
    waterGoal: 8,
  },
  entries: [],
  activity: [],
  ignored: [],
};
// files of the app itself that the page may load
const APP_FILES = new Set(["index.html", "activity.js", "foods.js", "foods.json"]);

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

// ---------- storage ----------
const id = () => crypto.randomBytes(5).toString("hex");
function load() {
  if (!fs.existsSync(DATA_FILE)) return structuredClone(DEFAULT);
  const d = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  d.ignored ||= [];
  d.activity ||= [];
  d.settings = { ...DEFAULT.settings, ...d.settings };
  return d;
}
function save(d) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(d, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}
function sortEntries(d) {
  const k = (e) => e.date + " " + (e.time || "12:00");
  d.entries.sort((a, b) => (k(a) < k(b) ? -1 : k(a) > k(b) ? 1 : 0));
}

function savePhoto(dataUrl, date) {
  const [head, b64] = dataUrl.split(",");
  const ext = head.includes("png") ? ".png" : ".jpg";
  const name = `${date}_${id()}${ext}`;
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
    if (m) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: m[4] ? `${m[4]}:${m[5]}` : "" };
  }
  const t = fs.statSync(full).mtime;
  const pad = (n) => String(n).padStart(2, "0");
  return {
    date: `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`,
    time: `${pad(t.getHours())}:${pad(t.getMinutes())}`,
  };
}

function cleanEntry(b, old = {}) {
  const e = { ...old };
  if ("date" in b) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date)) throw new Error("date is not valid");
    e.date = b.date;
  }
  if ("time" in b) e.time = String(b.time || "").slice(0, 5);
  if ("weight" in b) {
    const w = parseFloat(b.weight);
    if (!(w >= 20 && w <= 400)) throw new Error("weight looks wrong");
    e.weight = Math.round(w * 100) / 100;
  }
  if ("note" in b) e.note = String(b.note || "").slice(0, 500);
  return e;
}

// ---------- API ----------
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };
function file(p) {
  if (!fs.existsSync(p) || !fs.statSync(p).isFile()) return json({ error: "not found" }, 404);
  return new Response(fs.readFileSync(p), { headers: { "Content-Type": MIME[path.extname(p).toLowerCase()] || "application/octet-stream" } });
}

async function handle(req) {
  const url = new URL(req.url);
  const p = decodeURIComponent(url.pathname);
  const m = req.method;
  try {
    if (m === "GET") {
      if (p === "/") return file(path.join(__dirname, "index.html"));
      if (APP_FILES.has(p.slice(1))) return file(path.join(__dirname, p.slice(1)));
      if (p.startsWith("/photos/")) return file(path.join(PHOTO_DIR, path.basename(p)));
      if (p.startsWith("/source/")) return file(path.join(load().settings.scaleFolder || "", path.basename(p)));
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

    if (m === "POST" && p === "/api/entries") {
      const e = cleanEntry(b);
      if (e.weight == null || !e.date) throw new Error("date and weight are required");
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
    } else if (m === "PUT" && p === "/api/settings") {
      for (const k of ["startWeight", "goal", "stepGoal", "waterGoal"]) if (b[k] !== "" && b[k] != null) d.settings[k] = parseFloat(b[k]);
      for (const k of ["startDate", "scaleFolder"]) if (k in b) d.settings[k] = String(b[k]);
    } else if (m === "PUT" && p.startsWith("/api/entries/")) {
      const e = d.entries.find((x) => x.id === path.basename(p));
      if (!e) return json({ error: "entry not found" }, 404);
      Object.assign(e, cleanEntry(b, e));
      if (b.photoData) e.photo = savePhoto(b.photoData, e.date);
    } else if (m === "PUT" && p.startsWith("/api/activity/")) {
      // one activity record per day: create or replace
      const date = path.basename(p);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("date is not valid");
      const num = (v, max) => {
        if (v === "" || v == null) return null;
        const n = Math.round(parseFloat(v));
        if (!(n >= 0 && n <= max)) throw new Error("a number looks wrong");
        return n;
      };
      const a = { date, steps: num(b.steps, 200000), walkMin: num(b.walkMin, 1440), water: num(b.water, 50), note: String(b.note || "").slice(0, 300) };
      if (a.steps == null && a.walkMin == null && a.water == null) throw new Error("enter steps, walking minutes or water");
      if (b.oldDate && b.oldDate !== date) d.activity = d.activity.filter((x) => x.date !== b.oldDate);
      d.activity = d.activity.filter((x) => x.date !== date).concat(a);
    } else if (m === "DELETE" && p.startsWith("/api/activity/")) {
      d.activity = d.activity.filter((x) => x.date !== path.basename(p));
    } else if (m === "DELETE" && p.startsWith("/api/entries/")) {
      const eid = path.basename(p);
      for (const e of d.entries.filter((x) => x.id === eid)) {
        if (e.source) d.ignored.push(e.source); // don't offer a deleted import again
        if (e.photo) fs.rmSync(path.join(PHOTO_DIR, path.basename(e.photo)), { force: true });
      }
      d.entries = d.entries.filter((x) => x.id !== eid);
    } else {
      return json({ error: "not found" }, 404);
    }
    sortEntries(d);
    d.activity.sort((a, b) => (a.date < b.date ? -1 : 1));
    save(d);
    return json(d);
  } catch (err) {
    return json({ error: err.message }, 400);
  }
}

// ---------- updates ----------
function sendUpdate(state, info = {}) {
  win?.webContents.send("update", { state, ...info });
}
function setupUpdates() {
  if (!app.isPackaged) return; // updates only work in the installed app
  autoUpdater.autoDownload = true;
  autoUpdater.on("update-available", (i) => sendUpdate("downloading", { version: i.version }));
  autoUpdater.on("update-not-available", () => sendUpdate("none"));
  autoUpdater.on("download-progress", (p) => sendUpdate("downloading", { percent: Math.round(p.percent) }));
  autoUpdater.on("update-downloaded", (i) => sendUpdate("ready", { version: i.version }));
  autoUpdater.on("error", (e) => {
    sendUpdate("error", { message: String(e.message || e).split("\n")[0] });
    // e.g. offline, or GitHub still serving an old release list: try again soon
    setTimeout(() => autoUpdater.checkForUpdates().catch(() => {}), 15 * 60 * 1000);
  });
  autoUpdater.checkForUpdates().catch(() => {});
  setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 4 * 3600 * 1000);
}
ipcMain.handle("app-info", () => ({ version: app.getVersion(), packaged: app.isPackaged, dataDir: DATA_DIR }));
ipcMain.handle("check-updates", async () => {
  if (!app.isPackaged) return { state: "dev" };
  try { await autoUpdater.checkForUpdates(); return { state: "checking" }; }
  catch (e) { return { state: "error", message: e.message }; }
});
ipcMain.handle("install-update", () => autoUpdater.quitAndInstall());
ipcMain.handle("open-data-folder", () => shell.openPath(DATA_DIR));

// ---------- window ----------
// For testing: WT_USER_DATA=<folder> runs a separate copy with its own data.
if (process.env.WT_USER_DATA) app.setPath("userData", process.env.WT_USER_DATA);
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  DATA_DIR = app.getPath("userData");
  PHOTO_DIR = path.join(DATA_DIR, "photos");
  DATA_FILE = path.join(DATA_DIR, "weights.json");
  if (!fs.existsSync(DATA_FILE)) save(DEFAULT);

  protocol.handle("app", handle);
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1120, height: 900, minWidth: 420,
    title: "Weight Tracker",
    icon: path.join(__dirname, "build", "icon.png"),
    backgroundColor: "#111214",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true },
  });
  // links open in the normal browser, not inside the app
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
  win.loadURL("app://local/index.html");
  win.webContents.once("did-finish-load", setupUpdates);
});
app.on("window-all-closed", () => app.quit());
