// 📱 The phone page: each person's secret inbox on the co-op server (server/coop-worker.js, /m).
// Settings → 📱 Phones makes a token (settings.phoneToken) and shows a link and QR code with it. What the person types on
// the phone waits in "in:<token>" until this PC takes it (check), adds it to that person's data (inbox.js), tells the
// phone it has it (ack) and empties the inbox.
const crypto = require("crypto");
const QR = require("qrcode");
const ipc = require("./ipc");
const store = require("./store");
const coop = require("../coop");
const { takeItems, ackOf } = require("./inbox");
const { load, save, withProfile, readProfiles, eachPerson } = store;

const first = (s) => (s.name || "").trim().split(/\s+/)[0] || "";
const call = (method, path, body, ms = 20000) => fetch(coop.DEFAULT_SERVER + path, { method, signal: AbortSignal.timeout(ms), ...(body && { headers: { "Content-Type": "application/json" }, body }) });
const phoneUrl = (s) => `${coop.DEFAULT_SERVER}/m#t=${s.phoneToken}&n=${encodeURIComponent(first(s))}&l=en`;

// everyone on this PC, so each one's phone is set up from here without changing person (2026-12-23, the user asked); me first
async function info(me) {
  const all = eachPerson((pid) => { const s = load().settings; return { id: pid, me: pid === me, name: first(s), icon: s.walkerIcon || "🚶", on: !!s.phoneToken, ready: !!s.setupDone, url: s.phoneToken ? phoneUrl(s) : "", last: s.phoneLast || "" }; });
  const out = [];
  for (const { ready, url, last, ...who } of all.sort((a, b) => Number(b.me) - Number(a.me))) {
    if (!who.me && !ready) continue;
    out.push(who.on ? { ...who, url, last, qr: await QR.toDataURL(url, { margin: 1, width: 240 }) } : who);
  }
  return out;
}
const person = (me, pid) => { const x = pid || me; if (!readProfiles().ids.includes(x)) throw new Error("not found"); return x; };

// what the phone page shows on top (route, who's where): built by the page, sent when it changed, at most every 10 min
const views = new Map();   // person → { token, at, body } last sent
async function sendView(me, view, pid) {
  const who = person(me, pid), t = withProfile(who, () => load().settings.phoneToken);
  if (!t || !coop.DEFAULT_SERVER || !view || typeof view !== "object") return false;
  const body = JSON.stringify(view).slice(0, 29000), was = views.get(who);
  if (was?.token === t && (was.body === body || Date.now() - was.at < 10 * 60e3)) return false;
  views.set(who, { token: t, at: Date.now(), body });
  try { return (await call("PUT", "/v1/view/" + t, JSON.stringify({ ...view, at: new Date().toISOString() }))).ok; }
  catch { views.delete(who); return false; }
}

// "this PC has them": what was taken from a phone, for that phone to see. Sent when it changes; an older service without it
// answers 404 and is asked again after some hours
const acks = new Map();   // token → { body, until }
async function ack(token, s) {
  const body = JSON.stringify(ackOf(s)), was = acks.get(token);
  if (was && (was.body === body || Date.now() < was.until)) return;
  try {
    const r = await call("PUT", "/v1/ack/" + token, JSON.stringify({ ...ackOf(s), at: new Date().toISOString() }));
    if (r.ok) acks.set(token, { body, until: 0 }); else if (r.status === 404) acks.set(token, { body: "", until: Date.now() + 6 * 3600e3 });
  } catch {}   // no signal: next time
}
let busy = false;
async function check() {
  if (busy || !store.DATA_DIR || !coop.DEFAULT_SERVER) return 0;
  busy = true;
  let added = 0;
  try {
    for (const { pid, token } of eachPerson((pid) => ({ pid, token: load().settings.phoneToken })).filter((x) => x.token)) {
      let items;
      try {
        const r = await call("GET", "/v1/in/" + token);
        if (!r.ok) continue;
        items = (await r.json()).items || [];
      } catch { continue; }
      try {
        const got = withProfile(pid, () => {
          const d = load(); if (d.settings.phoneToken !== token) return null;   // stopped or changed meanwhile
          const r = takeItems(d, items);
          if (r.changed) save(d);
          return { ...r, s: d.settings };
        });
        if (!got) continue;
        added += got.done.length;
        if (got.done.length || got.bad.length) ipc.send("phone-news", got.done, pid === store.CURRENT ? null : { id: pid, name: first(got.s) }, got.bad);
        await ack(token, got.s);
        if (got.ids.length) await call("DELETE", `/v1/in/${token}?upto=${got.upto}&ids=${encodeURIComponent(got.ids.join(","))}`).catch(() => {});
      } catch (e) { console.warn("phone:", e.message); }   // one person's trouble doesn't stop the others'
    }
  } finally { busy = false; }
  return added;
}

function register() {
  const { handle } = ipc;
  handle("phone-info", (me) => info(me));
  handle("phone-view", (me, view, pid) => sendView(me, view, pid));
  handle("phone-setup", (me, pid) => {
    if (!coop.DEFAULT_SERVER) throw new Error("The online service isn't set up yet.");
    withProfile(person(me, pid), () => { const d = load(); if (d.settings.phoneToken) return; d.settings.phoneToken = crypto.randomBytes(16).toString("hex"); d.settings.phoneSeen = 0; save(d); });
    return info(me);
  });
  handle("phone-off", (me, pid) => {
    const t = withProfile(person(me, pid), () => { const d = load(), was = d.settings.phoneToken; for (const k of ["phoneToken", "phoneSeen", "phoneIds", "phoneBad"]) delete d.settings[k]; save(d); return was; });
    // nothing of theirs stays on the server
    if (t) for (const p of [`/v1/in/${t}?upto=1e15`, "/v1/view/" + t, "/v1/ack/" + t]) call("DELETE", p, null, 15000).catch(() => {});
    return info(me);
  });
  handle("phone-check", () => check());
}

module.exports = { register, check };
