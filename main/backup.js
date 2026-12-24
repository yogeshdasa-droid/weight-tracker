// 💾 Backups (by hand, and once a week into a folder), restoring one, Excel export and the PDF report.
const fs = require("fs");
const path = require("path");
const { app, BrowserWindow, dialog, shell } = require("electron");
const ipc = require("./ipc");
const store = require("./store");
const { askWhere } = require("./files");
const { writeXlsx } = require("../xlsx");
const { load, save, withProfile, localDay, writeSafe } = store;

// the person's first name in backup file names (not for the first person, whose names stay as they were)
const whoTag = () => store.PROFILE === "main" ? "" : ((load().settings.name || "").trim().split(/\s+/)[0].replace(/[\\/:*?"<>|]+/g, "") || store.PROFILE) + " ";
const PICTURE = /\.(jpe?g|png|webp)$/i;
function backupObject() {
  const photos = {}, dir = store.PHOTO_DIR;
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (PICTURE.test(f)) photos[f] = fs.readFileSync(path.join(dir, f)).toString("base64");
  return { app: "weight-tracker", format: 1, version: app.getVersion(), createdAt: new Date().toISOString(), data: load(), photos };
}

// ---------- automatic backup: once a week into a folder the person picked, keeping the newest few ----------
const AUTO_KEEP = 6, autoName = (tag) => new RegExp("^Weight Tracker auto-backup " + tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\d{4}-\\d{2}-\\d{2}\\.wtbackup$");
const autoState = new Map();   // person → how their last one went
// everyone on this PC, each into the folder they chose; the page shows its own person's
function autoBackup(force = false, me = store.CURRENT) {
  for (const pid of store.readProfiles().ids) {
    try { autoState.set(pid, withProfile(pid, () => autoBackupOne(force && pid === me))); }
    catch (e) { autoState.set(pid, { ok: false, message: "The automatic backup failed: " + String(e.message || e).split("\n")[0] }); }
  }
  const mine = autoState.get(me) || { ok: true };
  if (me === store.CURRENT) ipc.send("auto-backup", mine);
  return mine;
}
function autoBackupOne(force) {
  const s = load().settings;
  if (!s.autoBackup || !s.backupFolder) return { ok: true, off: true };
  if (!fs.existsSync(s.backupFolder)) return { ok: false, message: `The backup folder isn't there: ${s.backupFolder}. Is the drive connected?` };
  if (!force && Date.now() - (Date.parse(s.lastAutoBackup || "") || 0) < 7 * 864e5) return { ok: true, last: s.lastAutoBackup };
  const tag = whoTag(), file = path.join(s.backupFolder, `Weight Tracker auto-backup ${tag}${localDay()}.wtbackup`);
  writeSafe(file, JSON.stringify(backupObject()));
  // keep the newest AUTO_KEEP automatic backups; never touch other files
  for (const f of fs.readdirSync(s.backupFolder).filter((x) => autoName(tag).test(x)).sort().slice(0, -AUTO_KEEP)) fs.rmSync(path.join(s.backupFolder, f), { force: true });
  const d = load(); d.settings.lastAutoBackup = new Date().toISOString(); save(d);
  return { ok: true, last: d.settings.lastAutoBackup, file };
}

// ---------- restore ----------
// a backup takes the place of this person's data; what was there is kept first in backups/, also when it can't be read
function putBack(b) {
  const d = store.fromBackup(b), dir = path.join(store.DATA_DIR, "backups"), stamp = Date.now();
  let before = ""; try { before = JSON.stringify(backupObject()); } catch (e) { if (e.code !== "DAMAGED") throw e; }
  if (before) writeSafe(path.join(dir, `before-restore-${stamp}.wtbackup`), before);
  else if (fs.existsSync(store.DATA_FILE)) { fs.mkdirSync(dir, { recursive: true }); fs.copyFileSync(store.DATA_FILE, path.join(dir, `damaged-${stamp}.json`)); }
  fs.mkdirSync(store.PHOTO_DIR, { recursive: true });
  for (const [name, b64] of Object.entries(b.photos || {})) if (PICTURE.test(name) && typeof b64 === "string") fs.writeFileSync(path.join(store.PHOTO_DIR, path.basename(name)), Buffer.from(b64, "base64"));
  save(d);
  return d;
}
async function restore(me) {
  const r = await dialog.showOpenDialog(ipc.win, { title: "Restore a backup", properties: ["openFile"], filters: [{ name: "Weight Tracker backup", extensions: ["wtbackup"] }] });
  if (r.canceled) return { ok: false };
  let b; try { b = JSON.parse(fs.readFileSync(r.filePaths[0], "utf8")); } catch { throw new Error("That file isn't a Weight Tracker backup"); }
  const d = store.fromBackup(b), of = d.settings.name ? ` of ${d.settings.name}'s data` : "";
  const ok = await dialog.showMessageBox(ipc.win, {
    type: "warning", buttons: ["Replace my data", "Cancel"], defaultId: 1, cancelId: 1,
    message: "Replace your current data with this backup?",
    detail: `The backup${of} is from ${String(b.createdAt).slice(0, 10)} and has ${d.entries.length} weigh-ins. What you have now is kept first in the "backups" folder inside your data folder, so you can go back.`,
  });
  if (ok.response !== 0) return { ok: false };
  withProfile(me, () => putBack(b));
  return { ok: true };
}

// ---------- report (PDF) ----------
let reportWaiter = null;
async function report(me, params) {
  const file = await askWhere("Save the progress report", "documents", `Progress report ${params.to || localDay()}.pdf`, "PDF", "pdf");
  if (!file) return { ok: false };
  const rw = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { preload: path.join(__dirname, "..", "preload.js"), contextIsolation: true, sandbox: true } });
  let timer;
  try {
    const ready = new Promise((res, rej) => { reportWaiter = res; timer = setTimeout(() => rej(new Error("The report took too long to build")), 20000); });
    await rw.loadURL(`${ipc.HOME}report.html${me === "main" ? "" : "?p=" + me}#` + encodeURIComponent(JSON.stringify(params)));
    const info = await ready;
    if (info?.error) throw new Error(info.error);
    fs.writeFileSync(file, await rw.webContents.printToPDF({ pageSize: "A4", printBackground: true, margins: { marginType: "custom", top: 0.4, bottom: 0.5, left: 0.4, right: 0.4 } }));
    shell.openPath(file);
    return { ok: true, path: file };
  } finally {
    clearTimeout(timer); reportWaiter = null; rw.destroy();
  }
}

function register() {
  const { handle } = ipc;
  handle("backup", async (me) => {
    const file = await askWhere("Save a backup", "documents", `Weight Tracker backup ${whoTag()}${localDay()}.wtbackup`, "Weight Tracker backup", "wtbackup");
    if (!file) return { ok: false };
    writeSafe(file, JSON.stringify(withProfile(me, backupObject)));
    return { ok: true, path: file };
  });
  handle("auto-backup", (me, force) => autoBackup(!!force, me));
  handle("auto-backup-state", (me) => autoState.get(me) || { ok: true });
  handle("restore", (me) => restore(me));
  handle("export-excel", async (_me, sheets) => {
    const file = await askWhere("Export to Excel", "documents", `Weight Tracker ${localDay()}.xlsx`, "Excel workbook", "xlsx");
    if (!file) return { ok: false };
    fs.writeFileSync(file, writeXlsx(sheets));
    shell.openPath(file);
    return { ok: true, path: file };
  });
  handle("make-report", (me, params) => report(me, params || {}));
  ipc.on("report-ready", (_me, info) => reportWaiter?.(info));
}

module.exports = { register, autoBackup, putBack, backupObject };
