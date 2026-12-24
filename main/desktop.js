// The Windows side: updates, the tray, starting with Windows, reminders.
const path = require("path");
const { app, Tray, Menu, Notification, nativeImage } = require("electron");
const { autoUpdater } = require("electron-updater");
const ipc = require("./ipc");
const store = require("./store");
const scale = require("../scale-reader");
const { load, save, localDay } = store;

const ICON = path.join(__dirname, "..", "build", "icon.png");
let quitting = false;

// ---------- updates ----------
/** @type {{ state: string, version?: string, percent?: number, message?: string }} */
let updateState = { state: "idle" };
function sendUpdate(state, info = {}) { updateState = { state, ...info }; ipc.send("update", updateState); }
function setupUpdates() {
  if (!app.isPackaged) return; // updates only work in the installed app
  const look = () => { autoUpdater.checkForUpdates().catch(() => {}); };
  autoUpdater.autoDownload = true;
  autoUpdater.on("checking-for-update", () => sendUpdate("checking"));
  autoUpdater.on("update-available", (i) => sendUpdate("downloading", { version: i.version, percent: 0 }));
  autoUpdater.on("update-not-available", () => sendUpdate("none"));
  autoUpdater.on("download-progress", (p) => sendUpdate("downloading", { version: updateState.version, percent: Math.round(p.percent) }));
  autoUpdater.on("update-downloaded", (i) => sendUpdate("ready", { version: i.version }));
  autoUpdater.on("error", (e) => {
    sendUpdate("error", { message: String(e.message || e).split("\n")[0] });
    setTimeout(look, 15 * 60 * 1000);   // e.g. offline, or GitHub still serving an old release list: try again soon
  });
  look();
  setInterval(look, 4 * 3600 * 1000);
}

// ---------- tray, start with Windows ----------
let tray = null;
function showWindow() { const w = ipc.win; if (!w) return; if (w.isMinimized()) w.restore(); w.show(); w.focus(); }
function applySettings(s) {
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!s.startWithWindows, args: ["--hidden"] });
  if (s.trayOn && !tray) {
    tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
    tray.setToolTip("Weight Tracker");
    tray.on("click", showWindow);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: "Open Weight Tracker", click: showWindow },
      { type: "separator" },
      { label: "Quit", click: () => { quitting = true; app.quit(); } },
    ]));
  } else if (!s.trayOn && tray) { tray.destroy(); tray = null; }
}

// ---------- reminders ----------
function notify(title, body, click = showWindow) {
  const n = new Notification({ title, body, icon: ICON });
  n.on("click", click);
  n.show();
}
let remindedOn = "";
function checkReminder() {
  const d = load(), s = d.settings;
  if (!s.reminderOn || !Notification.isSupported()) return;
  const today = localDay(), hm = new Date().toTimeString().slice(0, 5);
  if (remindedOn === today || hm < (s.reminderTime || "08:00")) return;
  remindedOn = today;
  const weighed = d.entries.some((e) => e.date === today), logged = d.activity.some((a) => a.date === today && a.steps != null); // water alone doesn't count
  if (!weighed || !logged) notify("Weight Tracker", !weighed ? "Time to weigh in! Tap to log today's weight." : "Don't forget to log today's steps.");
}
// once a week: if steps come from a Samsung Health export and the last import is 7+ days old
function stepImportAge(d) {
  const fromPhone = d.activity.filter((a) => a.source === "samsung"); if (!fromPhone.length) return null;
  const last = Date.parse(d.settings.lastStepImport || "") || Math.max(...fromPhone.map((a) => Date.parse(a.date + "T12:00")));
  return Math.floor((Date.now() - last) / 864e5);
}
function checkImportReminder() {
  const d = load(), s = d.settings;
  if (s.importReminder === false || !Notification.isSupported()) return;
  const age = stepImportAge(d);
  if (age == null || age < 7) return;
  if (Date.now() - (Date.parse(s.importNoticeAt || "") || 0) < 7 * 864e5) return;
  s.importNoticeAt = new Date().toISOString(); save(d);
  notify("Import your steps", `Your Samsung Health steps were last imported ${age} days ago. Export them on your phone, then click here to import.`,
    () => { showWindow(); ipc.send("goto", "activity:steps"); });
}

function register() {
  const { handle } = ipc;
  handle("app-info", () => ({ version: app.getVersion(), packaged: app.isPackaged, dataDir: store.DATA_DIR, hasApiKey: scale.hasSavedKey(), update: updateState }));
  handle("check-updates", async () => {
    if (!app.isPackaged) return { state: "dev" };
    if (updateState.state === "ready" || updateState.state === "downloading") return updateState;
    try { await autoUpdater.checkForUpdates(); return { state: "checking" }; }
    catch (e) { return { state: "error", message: e.message }; }
  });
  handle("install-update", () => { quitting = true; autoUpdater.quitAndInstall(); });
  // reading a scale photo with Claude
  handle("read-scale", (_me, dataUrl) => scale.readScale(dataUrl));
  handle("save-api-key", (_me, key) => { scale.saveKey(key); return { ok: true }; });
  handle("remove-api-key", () => { scale.removeKey(); return { ok: true }; });
}

module.exports = {
  register, setupUpdates, applySettings, showWindow, checkReminder, checkImportReminder, ICON,
  hasTray: () => !!tray, get quitting() { return quitting; }, set quitting(v) { quitting = v; },
};
