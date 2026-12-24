// The page ↔ the app: every call the page can make (preload.js) goes through here.
// - only the app's own pages are listened to (app://local/…), never a web page that ended up in a window
// - each call uses the files of the person whose page sent it (?p=<id> in its address), also when another person's page
//   has been opened since. `me` is that person: anything after an await goes back in with store.withProfile(me, …)
const { ipcMain } = require("electron");
const store = require("./store");

const HOME = "app://local/";
/** @type {import("electron").BrowserWindow | null} */
let win = null;
const isOurs = (url) => String(url || "").startsWith(HOME);
// the person in a page's address; the first person has none
function personOf(url) {
  let p = ""; try { p = new URL(url).searchParams.get("p") || ""; } catch {}
  return store.isPerson(p) ? p : "main";
}
function sender(e) {
  const url = e.senderFrame?.url;
  if (!isOurs(url)) throw new Error("Only the app's own page can do that");
  const me = personOf(url);
  if (me !== store.CURRENT && !store.readProfiles().ids.includes(me)) throw new Error("That person isn't on this PC any more");
  return me;
}

module.exports = {
  HOME, isOurs, personOf,
  handle: (name, fn) => ipcMain.handle(name, (e, ...args) => { const me = sender(e); return store.withProfile(me, () => fn(me, ...args)); }),
  on: (name, fn) => ipcMain.on(name, (e, ...args) => { let me; try { me = sender(e); } catch { return; } fn(me, ...args); }),
  /** something for the page, if it's there */
  send(channel, ...args) { if (win && !win.isDestroyed()) win.webContents.send(channel, ...args); },
  get win() { return win; }, set win(w) { win = w; },
};
