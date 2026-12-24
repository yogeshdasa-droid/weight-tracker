// Saving something where the person chooses (routes as GPX, pictures, progress files), and putting a file on the clipboard.
const fs = require("fs");
const path = require("path");
const { app, dialog, shell } = require("electron");
const { execFile } = require("child_process");
const ipc = require("./ipc");
const store = require("./store");

// a name that Windows accepts
const cleanName = (s, or) => String(s || or).replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || or;
// put a file itself on the clipboard (as Explorer's Copy does): Ctrl+V pastes it into WhatsApp or an email
const copyFile = (file) => new Promise((res) => execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "Set-Clipboard -LiteralPath $env:WT_FILE"],
  { env: { ...process.env, WT_FILE: file }, windowsHide: true, timeout: 15000 }, (err) => res(!err)));
// where to save it? "" when they changed their mind
async function askWhere(title, folder, name, kind, ext) {
  const r = await dialog.showSaveDialog(ipc.win, { title, defaultPath: path.join(app.getPath(folder), name), filters: [{ name: kind, extensions: [ext] }] });
  return r.canceled ? "" : r.filePath || "";
}
// saved, and on the clipboard too (or shown in its folder if that fails)
async function saveToShare(file, text) {
  fs.writeFileSync(file, text, "utf8");
  const copied = await copyFile(file);
  if (!copied) shell.showItemInFolder(file);
  return { ok: true, file, copied };
}

function register() {
  const { handle } = ipc;
  handle("open-data-folder", () => shell.openPath(store.DATA_DIR));
  // Windows' own "Animation effects" switch (Settings → Accessibility → Visual effects)
  handle("open-motion-settings", () => shell.openExternal("ms-settings:easeofaccess-visualeffects"));
  handle("pick-folder", async (_me, title) => {
    const r = await dialog.showOpenDialog(ipc.win, { title: title || "Choose a folder", properties: ["openDirectory", "createDirectory"] });
    return r.canceled ? null : r.filePaths[0];
  });
  // share a route: a GPX file, on the clipboard too
  handle("save-gpx", async (_me, req) => {
    const file = await askWhere(req.title || "Share the route", "downloads", cleanName(req.name, "route") + ".gpx", "GPX", "gpx");
    return file ? saveToShare(file, String(req.gpx || "").slice(0, 20e6)) : { ok: false };
  });
  // the progress card (route-extras.js): the page copies it to the clipboard itself
  handle("save-image", async (_me, req) => {
    const m = String(req.dataUrl || "").match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
    if (!m || m[1].length > 30e6) throw new Error("not a picture");
    const file = await askWhere(req.title || "Save the picture", "pictures", cleanName(req.name, "progress") + ".png", "PNG", "png");
    if (!file) return { ok: false };
    fs.writeFileSync(file, Buffer.from(m[1], "base64"));
    return { ok: true, file };
  });
}

module.exports = { register, askWhere, saveToShare };
