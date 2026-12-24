// 👤 The people on this PC, each with their own data (store.js keeps the files): switching, taking someone off, and what
// my page does for the others (their steps, weight, photo, route, card and badges).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { dialog } = require("electron");
const ipc = require("./ipc");
const store = require("./store");
const coop = require("../coop");
const { cleanEntry, cleanRoute, putActivity, checkPhoto, addMove, chooseRoute, routeId, addAchievements } = require("./records");
const { load, save, withProfile, readProfiles, writeProfiles, useProfile, localDay } = store;

const pageUrl = () => ipc.HOME + "index.html" + (store.CURRENT === "main" ? "" : "?p=" + store.CURRENT);
// for the lists: someone whose data can't be read is still there, marked
function nameOf(pid) {
  try { const s = withProfile(pid, load).settings; return { id: pid, name: s.name || "", icon: s.walkerIcon || "🚶", photo: s.walkerPhoto || "", online: !!s.shareOnline }; }
  catch { return { id: pid, name: "", icon: "⚠️", photo: "", online: false, damaged: true }; }
}
const otherPerson = (pid) => { if (pid === store.PROFILE || !readProfiles().ids.includes(pid)) throw new Error("That person isn't on this PC."); return pid; };
// change another person's data: fn gets it and says what to answer; false = nothing changed, nothing saved
const change = (pid, fn) => withProfile(otherPerson(pid), () => { const d = load(), out = fn(d); if (out !== false) save(d); return out ?? true; });

function register() {
  const { handle } = ipc;
  handle("profiles-list", () => ({ current: store.PROFILE, people: readProfiles().ids.map(nameOf) }));
  handle("profile-switch", (_me, pid) => {
    const p = readProfiles(); if (!p.ids.includes(pid)) throw new Error("not found");
    useProfile(pid); writeProfiles({ ...p, current: pid });
    ipc.win?.loadURL(pageUrl());
    return { ok: true };
  });
  // a new person: empty data, so the page opens on the first-time setup
  handle("profile-add", () => {
    const p = readProfiles(), pid = crypto.randomBytes(5).toString("hex");
    withProfile(pid, () => save(structuredClone(store.DEFAULT)));
    useProfile(pid); writeProfiles({ current: pid, ids: [...p.ids, pid] });
    ipc.win?.loadURL(pageUrl());
    return { ok: true };
  });
  // taking someone off this PC: their folder is moved to people-removed/, never deleted
  handle("profile-remove", async (_me, pid) => {
    const can = () => pid !== "main" && pid !== store.CURRENT && readProfiles().ids.includes(pid);
    if (!can()) throw new Error("This person can't be removed");
    const who = nameOf(pid).name || "this person";
    const ok = await dialog.showMessageBox(ipc.win, { type: "warning", buttons: ["Remove", "Cancel"], defaultId: 1, cancelId: 1,
      message: `Take ${who} off this PC?`, detail: `Their data is kept in the "people-removed" folder inside the data folder, so it can be brought back.` });
    if (ok.response !== 0 || !can()) return { ok: false };
    const to = path.join(store.DATA_DIR, "people-removed"); fs.mkdirSync(to, { recursive: true });
    fs.renameSync(path.dirname(store.pathsOf(pid).file), path.join(to, `${pid}-${Date.now()}`));
    const p = readProfiles(); writeProfiles({ ...p, ids: p.ids.filter((x) => x !== pid) });
    return { ok: true };
  });

  // Log a day, a weigh-in, a photo or the backpack for another person on this PC
  handle("person-data", (_me, pid) => withProfile(otherPerson(pid), load));
  handle("person-day", (_me, pid, date) => withProfile(otherPerson(pid), () => load().activity.find((a) => a.date === date) || null));
  handle("person-log-day", (_me, pid, date, b) => change(pid, (d) => { putActivity(d, date, b || {}); }));
  handle("person-weigh", (_me, pid, b) => change(pid, (d) => {
    const e = cleanEntry({ date: b?.date, time: b?.time, weight: b?.weight });
    d.entries.push({ ...e, id: store.id() });
  }));
  // a picture for someone who never opens Settings
  handle("person-photo", (_me, pid, photo) => change(pid, (d) => { d.settings.walkerPhoto = checkPhoto(photo); }));
  // their backpack, managed from my page; their km stay theirs
  handle("person-move", (_me, pid, b) => change(pid, (d) => { addMove(d, { ...b, steps: d.activity.find((a) => a.date === localDay())?.steps || 0 }); }));
  handle("person-move-undo", (_me, pid, mid) => change(pid, (d) => { d.routeMoves = d.routeMoves.filter((x) => x.id !== mid); }));
  // 🌐 shown online to my family too (only when switched on for them)
  handle("person-online", (_me, pid, on) => change(pid, (d) => { d.settings.shareOnline = !!on; }));

  // the route they walk (to follow it)
  handle("person-route", (_me, pid) => withProfile(otherPerson(pid), () => {
    const d = load(), rid = d.settings.tmRoute || "";
    return { route: rid, custom: d.customRoutes.find((r) => r.id === rid) || null };
  }));
  // someone who walks my route (their routeWith is me): my page keeps them on it, and keeps their card fresh,
  // so they show up on the road even when nobody opened their profile for a while
  handle("person-follow", (me, pid, b) => {
    if (load().settings.routeWith === pid) return false;   // two following each other: whoever picks leads
    return change(pid, (d) => {
      const r = routeId(b?.route), s = d.settings;
      if (s.routeWith !== me || !r || s.tmRoute === r || s.followed === r || !s.followed) return false;
      if (b.custom && !d.customRoutes.some((x) => x.id === b.custom.id)) d.customRoutes.push(cleanRoute(b.custom));
      chooseRoute(d, r, b.steps);
      s.followed = r;
    });
  });
  handle("person-card", (_me, pid, card) => change(pid, (d) => {
    if (!d.settings.setupDone || !card || typeof card !== "object") return false;
    coop.state(d);
    const strip = (c) => JSON.stringify({ ...c, updated: 0, cheers: 0 }), next = coop.ownCard(d, card);
    if (d.coop.card && strip(d.coop.card) === strip(next)) return false;
    d.coop.card = next;
    const home = store.eachPerson(() => load().coop?.card, pid).filter(Boolean);
    if (home.length) coop.merge(d, home, "home");
  }));
  // 🏆 badges they have earned, worked out by my page from their data (steps typed for them from my profile
  // never earned them a badge: the check only ran for the open profile)
  handle("person-achievements", (_me, pid, ids) => change(pid, (d) => (d.settings.setupDone && addAchievements(d, ids)) || false) || 0);
}

module.exports = { register, pageUrl, nameOf };
