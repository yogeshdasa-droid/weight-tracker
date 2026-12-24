// 👫 Walk together (co-op), the app's side: sending my card, taking the others', the family code, the shared folder and
// progress files. What a card is and how cards are merged: coop.js.
// Data is loaded again after anything slow (network, dialogs), so a save made meanwhile isn't lost, and always for `me`,
// the person whose page asked: another person's page may be open by then.
const fs = require("fs");
const { dialog } = require("electron");
const ipc = require("./ipc");
const store = require("./store");
const coop = require("../coop");
const { askWhere, saveToShare } = require("./files");
const { load, save, withProfile, eachPerson } = store;

const inviteOf = (d) => { const c = coop.parseCode(d.settings.coopCode); return c ? coop.inviteOf(c.code, c.server) : ""; };
function coopSave(me, fn) {
  return withProfile(me, () => {
    const d = load(); coop.state(d); const out = fn(d);
    if (d.coop.card) d.coop.card.cheers = d.coop.cheers.slice(-20);   // the card the others on this PC read
    save(d); return { ...out, coop: d.coop, invite: inviteOf(d) };
  });
}
// my data with a co-op id (made the first time), and my card from what the page sent
function mineNow(card) { const d = load(); coop.state(d); save(d); return { d, mine: coop.ownCard(d, card || {}) }; }

const homePushed = new Map();   // card id → { key, at }: the last card of another person on this PC sent to the family
async function sync(me, req) {
  const { d: d0, mine } = mineNow(req.card);
  // someone "online too" with no family code of their own (the other person) uses the code of a person on this PC who has one,
  // so with their profile open the family still gets everyone's progress and they see the online friends (2026-12-20)
  const others = eachPerson((pid) => { const d = load(); return { pid, code: d.settings.coopCode || "", card: (d.settings.shareOnline || d.settings.coopCode) && d.settings.setupDone ? d.coop?.card : null }; }, me);
  const borrowed = d0.settings.coopCode ? "" : others.find((o) => o.code)?.code || "";
  const S = borrowed ? { ...d0.settings, coopCode: borrowed } : d0.settings;
  const { got, status } = await coop.exchange(S, mine, { push: req.push !== false && (!borrowed || !!d0.settings.shareOnline) });
  // 🌐 the others on this PC who are online (their own family code, or "online too"): their card goes to the family as well,
  // whenever it changed (or every 30 min), whoever's profile is open
  const cc = coop.parseCode(S.coopCode);
  if (cc) for (const { card } of others) {
    if (!card?.id) continue;
    const key = JSON.stringify({ ...card, updated: 0 }), last = homePushed.get(card.id);
    if (last && last.key === key && Date.now() - last.at < 30 * 60e3) continue;
    await coop.cloud("PUT", cc, card.id, card).then(() => homePushed.set(card.id, { key, at: Date.now() })).catch(() => {});
  }
  // the others on this PC: their last card, straight from their data
  const home = eachPerson(() => load().coop?.card, me).filter(Boolean), homeIds = new Set(home.map((c) => c.id));
  return coopSave(me, (d) => {
    d.coop.card = mine;
    let changed = home.length ? coop.merge(d, home, "home") : false;
    for (const [via, cards] of got) changed = coop.merge(d, cards.filter((c) => !homeIds.has(c?.id)), via) || changed;   // someone on this PC stays "home"
    d.coop.status = { ...d.coop.status, ...status };
    return { changed, status };
  });
}
// someone's progress file: from the Open dialog, or dropped on the window (then the page sends its text)
function take(me, texts) {
  const cards = []; for (const t of texts) { try { cards.push(JSON.parse(t)); } catch {} }
  const ok = cards.map(coop.cleanCard).filter(Boolean);
  if (!ok.length) throw new Error("That isn't a Weight Tracker progress file.");
  return coopSave(me, (d) => { const fresh = ok.filter((c) => c.id !== d.coop.me && !(d.coop.friends[c.id]?.updated >= c.updated)); coop.merge(d, ok, "file"); return { names: ok.map((c) => c.name), fresh: fresh.length }; });
}

function register() {
  const { handle } = ipc;
  handle("coop-info", (me) => ({ ...coopSave(me, () => ({})), online: !!coop.DEFAULT_SERVER }));
  handle("coop-sync", (me, req) => sync(me, req || {}));
  handle("coop-start", async (me, req) => {
    if (!coop.DEFAULT_SERVER) throw new Error("The online service isn't set up yet.");
    const code = coop.newCode(), { d, mine } = mineNow(req.card);
    await coop.cloud("PUT", coop.parseCode(code), d.coop.me, mine);
    return coopSave(me, (x) => { x.settings.coopCode = code; return {}; });
  });
  handle("coop-join", async (me, req) => {
    const text = String(req.code || "").trim().replace(/\s+/g, ""), cc = coop.parseCode(text);
    if (!cc) throw new Error(coop.DEFAULT_SERVER || /@/.test(text) ? "That family code doesn't look right." : "The online service isn't set up yet.");
    const { d: d0, mine } = mineNow(req.card), cards = await coop.cloud("PUT", cc, d0.coop.me, mine);
    return coopSave(me, (d) => { d.settings.coopCode = text; coop.merge(d, cards, "online"); return { found: cards.filter((c) => c.id !== d.coop.me).length }; });
  });
  handle("coop-leave", async (me) => {
    const d0 = load(), cc = coop.parseCode(d0.settings.coopCode);
    if (cc) await coop.cloud("DELETE", cc, coop.state(d0).me).catch(() => {});
    return coopSave(me, (d) => { d.settings.coopCode = ""; for (const [id, via] of Object.entries(d.coop.via)) if (via === "online") { delete d.coop.friends[id]; delete d.coop.via[id]; } delete d.coop.status?.online; return {}; });
  });
  handle("coop-folder", async (me, on) => {
    let folder = "";
    if (on) {
      const r = await dialog.showOpenDialog(ipc.win, { title: "Choose the shared folder", properties: ["openDirectory", "createDirectory"] });
      if (r.canceled) return { canceled: true };
      folder = r.filePaths[0];
    }
    return coopSave(me, (d) => { d.settings.coopFolder = folder; if (!folder) delete d.coop.status?.folder; return {}; });
  });
  handle("coop-send-file", async (_me, req) => {
    const { mine } = mineNow(req.card);
    const file = await askWhere(req.title || "Send my progress", "downloads", coop.fileName(mine), "Weight Tracker progress", "wtcoop");
    return file ? saveToShare(file, JSON.stringify(mine)) : { ok: false };
  });
  handle("coop-open-file", async (me, title) => {
    const r = await dialog.showOpenDialog(ipc.win, { title: title || "Open a progress file", properties: ["openFile", "multiSelections"], filters: [{ name: "Weight Tracker progress", extensions: ["wtcoop", "json"] }] });
    if (r.canceled) return { canceled: true };
    return take(me, r.filePaths.filter((f) => fs.statSync(f).size < 400000).map((f) => fs.readFileSync(f, "utf8")));
  });
  handle("coop-import-text", (me, text) => take(me, [String(text || "").slice(0, 400000)]));
  handle("coop-cheer", (me, to) => coopSave(me, (d) => {
    if (!d.coop.friends[to]) throw new Error("not found");
    d.coop.cheers = [...d.coop.cheers, { to, at: new Date().toISOString() }].slice(-20); d.coop.sentCheers++;
    return {};
  }));
  handle("coop-forget", (me, fid) => coopSave(me, (d) => { delete d.coop.friends[fid]; delete d.coop.via[fid]; return {}; }));
}

module.exports = { register, sync };
