// Weight Tracker - Electron main process: starts the app, opens the window and sets what runs by itself.
// The rest is in main/:
//   store.js   the data on disk (one weights.json per person), its copies, and going back to one if it gets damaged
//   api.js     the page's API over app://local/ (its files, the data and every change to it); records.js checks each record
//   ipc.js     the calls from the page (preload.js): only from the app's own pages, always for the person whose page it is
//   people.js  family.js  phone.js + inbox.js  steps.js  maps.js  files.js  backup.js  desktop.js (updates, tray, reminders)
// Data lives in the user's app-data folder, never inside the app or the repo.
const { app, BrowserWindow, Menu, protocol, shell } = require("electron");
const fs = require("fs");
const path = require("path");
// testing with no internet: WT_OFFLINE=1 makes every fetch of the main process fail (the page is cut off over the debugger)
if (process.env.WT_OFFLINE) globalThis.fetch = () => Promise.reject(new Error("no internet (WT_OFFLINE)"));

const store = require("./main/store");
const ipc = require("./main/ipc");
const api = require("./main/api");
const people = require("./main/people");
const files = require("./main/files");
const family = require("./main/family");
const maps = require("./main/maps");
const phone = require("./main/phone");
const steps = require("./main/steps");
const backup = require("./main/backup");
const desktop = require("./main/desktop");
const scale = require("./scale-reader");

protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
for (const part of [desktop, files, people, family, maps, phone, steps, backup]) part.register();
Object.assign(api.hooks, { tile: maps.tile, ofm: maps.ofm, settingsSaved: desktop.applySettings });

// data that had to go back to a copy: kept until the page has shown it
const recovered = [];
store.onRecovered = (r) => { recovered.push({ ...r, from: r.from.toISOString() }); ipc.send("recovered"); };
ipc.handle("recovered", () => recovered.splice(0));

// Every window only ever shows the app's own pages, with the bridge to this side (preload.js). A web link opens in the
// normal browser, wherever it's clicked (the credits on the maps too: they opened inside the app until 2026-12-24).
const outside = (url) => { if (!/^https?:\/\//i.test(url)) return; if (process.env.WT_NO_BROWSER) console.log("browser: " + url); else shell.openExternal(url); };
app.on("web-contents-created", (_e, wc) => {
  wc.setWindowOpenHandler(({ url }) => { outside(url); return { action: "deny" }; });
  /** @param {{ url: string, isMainFrame: boolean, preventDefault(): void }} e */
  const stay = (e) => { if (!ipc.isOurs(e.url)) { e.preventDefault(); if (e.isMainFrame) outside(e.url); } };
  wc.on("will-navigate", stay); wc.on("will-redirect", stay);
  wc.on("will-attach-webview", (e) => e.preventDefault());
});

// For testing: WT_USER_DATA=<folder> runs a separate copy with its own data (WT_NO_BROWSER=1: links are only written down).
if (process.env.WT_USER_DATA) app.setPath("userData", process.env.WT_USER_DATA);
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", desktop.showWindow);

// something that runs by itself: trouble in it (a damaged file, a drive that isn't there) never stops the app
const quietly = (fn) => () => { try { Promise.resolve(fn()).catch((e) => console.warn(e.message)); } catch (e) { console.warn(e.message); } };
const every = (first, then, fn) => { const run = quietly(fn); setTimeout(run, first); setInterval(run, then); };
const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN;

app.whenReady().then(() => {
  app.setAppUserModelId("com.yogeshdasa.weighttracker"); // needed for Windows notifications
  store.init(app.getPath("userData"));
  if (!fs.existsSync(store.DATA_FILE) && !store.copiesOf(store.DATA_FILE).length) store.save(structuredClone(store.DEFAULT));
  store.useProfile(store.readProfiles().current);
  scale.init(store.DATA_DIR);

  protocol.handle("app", api.handle);
  Menu.setApplicationMenu(null);
  // data that can't be read, with no copy to go back to: the window still opens, and the page offers to restore a backup
  let settings = store.DEFAULT.settings; try { settings = store.load().settings; } catch (e) { console.warn(e.message); }
  const win = new BrowserWindow({
    width: 1180, height: 920, minWidth: 420, show: !(process.argv.includes("--hidden") && settings.trayOn),
    title: "Weight Tracker", icon: desktop.ICON, backgroundColor: "#111214",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true },
  });
  ipc.win = win;
  // with the tray on, closing the window keeps the app running for reminders
  win.on("close", (e) => { if (!desktop.quitting && desktop.hasTray()) { e.preventDefault(); win.hide(); } });
  win.loadURL(people.pageUrl());
  win.webContents.once("did-finish-load", desktop.setupUpdates);
  desktop.applySettings(settings);

  every(15 * SEC, MIN, desktop.checkReminder);
  every(90 * SEC, 3 * HOUR, desktop.checkImportReminder);
  every(MIN, 6 * HOUR, () => backup.autoBackup());
  every(8 * SEC, 2 * MIN, phone.check);
  every(20 * SEC, 30 * MIN, () => steps.check());
  for (const fn of [phone.check, () => steps.check()]) win.on("focus", quietly(fn));
});
app.on("before-quit", () => { desktop.quitting = true; });
app.on("window-all-closed", () => { if (!desktop.hasTray()) app.quit(); });
