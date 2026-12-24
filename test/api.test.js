// The page's API (main/api.js, main/records.js): every change checked, saved for the right person.
const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), os = require("os"), path = require("path");
const store = require("../main/store");
const { handle, hooks, APP_FILES } = require("../main/api");
const pkg = require("../package.json");

let dir;
const today = store.localDay(), ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return store.localDay(d); };
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "wt-api-")); store.init(dir); const d = store.load(); Object.assign(d.settings, { setupDone: true, heightCm: 165, startWeight: 80, goal: 70 }); store.save(d); });
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
async function call(method, url, body, person) {
  const r = await handle(new Request("http://local" + url, { method, headers: person ? { "X-Person": person } : {}, ...(body && { body: JSON.stringify(body) }) }));
  return { status: r.status, ...(await r.json()) };
}
const ok = async (...a) => { const r = await call(...a); assert.equal(r.status, 200, r.error); return r; };
const no = async (why, ...a) => { const before = fs.readFileSync(path.join(dir, "weights.json"), "utf8"), r = await call(...a); assert.notEqual(r.status, 200, "should be refused: " + JSON.stringify(a)); assert.match(r.error, why); assert.equal(fs.readFileSync(path.join(dir, "weights.json"), "utf8"), before); };

test("weigh-ins: add, a past one goes in its place, change, delete", async () => {
  await ok("POST", "/api/entries", { date: "2026-03-02", time: "08:00", weight: "79.4" });
  let d = await ok("POST", "/api/entries", { date: "2026-03-01", time: "08:00", weight: 80.123 });
  assert.deepEqual(d.entries.map((e) => e.weight), [80.12, 79.4]);
  d = await ok("PUT", "/api/entries/" + d.entries[0].id, { weight: 80.5, note: "after dinner" });
  assert.equal(d.entries[0].weight, 80.5); assert.equal(d.entries[0].date, "2026-03-01");
  d = await ok("DELETE", "/api/entries/" + d.entries[0].id);
  assert.equal(d.entries.length, 1);
});
test("weigh-ins that can't be: refused, nothing saved", async () => {
  await no(/weight/, "POST", "/api/entries", { date: today, weight: 5 });
  await no(/weight/, "POST", "/api/entries", { date: today, weight: "" });
  await no(/date/, "POST", "/api/entries", { date: "2026-02-31", weight: 80 });
  await no(/date/, "POST", "/api/entries", { weight: 80 });
  await no(/not found/, "PUT", "/api/entries/nope", { weight: 80 });
  await no(/not found/, "POST", "/api/nothing", {});
});
test("the first weigh-in of someone who skipped the setup is where they start", async () => {
  const d0 = store.load(); d0.settings.setupDone = false; store.save(d0);
  const d = await ok("POST", "/api/entries", { date: today, weight: 91.5 });
  assert.equal(d.settings.startWeight, 91.5); assert.equal(d.settings.startDate, today); assert.equal(d.settings.setupDone, true);
});

test("settings: only the known ones, numbers as numbers, there's always a goal", async () => {
  let said; hooks.settingsSaved = (s) => { said = s; };
  const d = await ok("PUT", "/api/settings", { goal: "68.5", heightCm: "", reminderOn: true, name: "Pat", hacked: 1, phoneToken: "x" });
  assert.equal(d.settings.goal, 68.5); assert.equal(d.settings.heightCm, null); assert.equal(d.settings.trayOn, true); assert.equal(d.settings.hacked, undefined); assert.equal(d.settings.phoneToken, undefined);
  assert.equal((await ok("PUT", "/api/settings", { goal: "" })).settings.goal, 68.5);
  await new Promise(setImmediate); assert.equal(said.name, "Pat");
  await no(/number/, "PUT", "/api/settings", { stepGoal: "lots" });
  await no(/picture/, "PUT", "/api/settings", { walkerPhoto: "javascript:alert(1)" });
});

test("a day's steps: its single walks stay while they fit, and a brisk walk stays brisk", async () => {
  await ok("PUT", "/api/activity/" + today, { steps: 12000, brisk: 11920, walk: { steps: 11920, minutes: 98, km: 9, brisk: true } });
  let d = await ok("PUT", "/api/activity/" + today, { steps: 15000, note: "evening" });   // the day's total typed again, casual
  assert.equal(d.activity[0].walks.length, 1); assert.equal(d.activity[0].brisk, 11920);
  d = await ok("PUT", "/api/activity/" + today, { steps: 5000 });   // fewer than the walk: it can't be part of the day
  assert.equal(d.activity[0].walks, undefined); assert.equal(d.activity.length, 1);
  await no(/enter steps/, "PUT", "/api/activity/" + today, { steps: "" });
  await no(/wrong/, "PUT", "/api/activity/" + today, { steps: 900000 });
});
test("a day moved to another date leaves the old one", async () => {
  await ok("PUT", "/api/activity/" + ago(2), { steps: 4000 });
  const d = await ok("PUT", "/api/activity/" + ago(1), { steps: 4000, oldDate: ago(2) });
  assert.deepEqual(d.activity.map((a) => a.date), [ago(1)]);
});
test("Samsung Health days: water and notes stay", async () => {
  await ok("PUT", "/api/activity/" + ago(1), { steps: 100, water: 3, note: "hill" });
  const d = await ok("POST", "/api/activity/import", { days: [{ date: ago(1), steps: 9000, walkMin: 80, source: "samsung" }, { date: "nonsense", steps: 1 }] });
  assert.deepEqual(d.activity, [{ date: ago(1), steps: 9000, walkMin: 80, water: 3, note: "hill", source: "samsung" }]);
});

test("🤒 at most two days in 14, today or the 6 before", async () => {
  await ok("PUT", "/api/sickday/" + today, { on: true }); await ok("PUT", "/api/sickday/" + ago(6), { on: true });
  await no(/2 days in 14/, "PUT", "/api/sickday/" + ago(3), { on: true });
  await no(/last few days/, "PUT", "/api/sickday/" + ago(7), { on: true });
  await no(/last few days/, "PUT", "/api/sickday/" + ago(-1), { on: true });
  assert.deepEqual((await ok("PUT", "/api/sickday/" + ago(6), { on: false })).sickDays, [today]);
});

test("waist and blood pressure: one a day, checked", async () => {
  await ok("PUT", "/api/measures/" + today, { waist: 90, hips: 100 });
  const d = await ok("PUT", "/api/measures/" + today, { waist: 89.55 });
  assert.equal(d.measures.length, 1); assert.equal(d.measures[0].waist, 89.6); assert.equal(d.measures[0].hips, null);
  await no(/at least one/, "PUT", "/api/measures/" + today, {});
  await ok("PUT", "/api/pressure/" + today, { sys: 121, dia: 78, pulse: "" });
  await no(/bigger/, "PUT", "/api/pressure/" + today, { sys: 80, dia: 120 });
  await no(/both/, "PUT", "/api/pressure/" + today, { sys: 120 });
});

test("the shop: bought, eaten, given back", async () => {
  const d = await ok("POST", "/api/shop", { item: "almonds", cost: 50 }); const x = d.shop[0].id;
  await ok("PUT", "/api/shop/" + x, { eaten: true });
  await no(/already eaten/, "DELETE", "/api/shop/" + x);
  await ok("PUT", "/api/shop/" + x, { eaten: false });
  assert.equal((await ok("DELETE", "/api/shop/" + x)).shop.length, 0);
  await no(/isn't valid/, "POST", "/api/shop", { item: "almonds", cost: -5 });
});

test("routes: the choice, moving km, made-up routes", async () => {
  await ok("POST", "/api/route", { route: "alpujarra" }); await ok("POST", "/api/route", { route: "frances" });
  assert.deepEqual(store.load().routeLog, [{ date: today, route: "frances" }]);   // switched again without walking
  await ok("POST", "/api/route", { route: "ingles", steps: 3000 });
  assert.equal(store.load().routeLog.length, 2);
  await no(/how many/, "POST", "/api/route/move", { from: "frances", to: "bag", km: 0 });
  const m = (await ok("POST", "/api/route/move", { from: "frances", to: "bag", km: 2 })).routeMoves[0];
  assert.equal((await ok("DELETE", "/api/route/move/" + m.id)).routeMoves.length, 0);
  await no(/two stops/, "POST", "/api/routes", { name: "x", stops: [["a", 0]] });
  const route = { name: "Mine", stops: [["a", 0], ["b", 1.2]], geo: { stops: [[1, 1], [1, 2]], legs: [[[1, 1], [1, 2]]] } };
  const r = (await ok("POST", "/api/routes", route)).customRoutes[0];
  assert.match(r.id, /^c-/); assert.equal((await ok("POST", "/api/routes", { ...route, id: r.id, name: "Mine 2" })).customRoutes[0].rev, 2);
});

test("each request goes to the person whose page sent it", async () => {
  const ana = "aaaaaaaaaa";
  store.withProfile(ana, () => store.save(store.load())); store.writeProfiles({ current: "main", ids: ["main", ana] });
  await ok("POST", "/api/entries", { date: today, weight: 60 }, ana);
  assert.equal(store.load().entries.length, 0); assert.equal(store.withProfile(ana, store.load).entries.length, 1);
  assert.equal((await ok("GET", "/api/data", null, ana)).entries.length, 1); assert.equal((await ok("GET", "/api/data")).entries.length, 0);
  assert.match((await call("POST", "/api/entries", { date: today, weight: 60 }, "bbbbbbbbbb")).error, /isn't on this PC/);
});

test("damaged data: the page is told, and a save doesn't write over it", async () => {
  fs.writeFileSync(path.join(dir, "weights.json"), "{"); fs.rmSync(path.join(dir, "copies"), { recursive: true, force: true });
  assert.equal((await call("GET", "/api/data")).code, "DAMAGED");
  assert.equal((await call("POST", "/api/entries", { date: today, weight: 60 })).code, "DAMAGED");
  assert.equal(fs.readFileSync(path.join(dir, "weights.json"), "utf8"), "{");
});

test("only the app's own files, never outside them", async () => {
  assert.equal((await handle(new Request("http://local/walk.js"))).status, 200);
  for (const p of ["/main.js", "/package.json", "/..%2f..%2fmain.js", "/photos/..%2fweights.json", "/photos/weights.json", "/server/phone.html"]) assert.equal((await handle(new Request("http://local" + p))).status, 404, p);
});

test("everything the page loads is served and in the installer", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8"), own = [...html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css|webp))"/g)].map((m) => m[1]);
  assert.ok(own.length > 25);
  for (const f of own) assert.ok(APP_FILES.has(f), f + " isn't served");
  for (const f of APP_FILES) if (!f.startsWith("node_modules")) { assert.ok(pkg.build.files.includes(f), f + " isn't in the installer"); assert.ok(fs.existsSync(path.join(__dirname, "..", f)), f + " isn't there"); }
  assert.ok(pkg.build.files.includes("main/*.js"));
});

test("the pages say what they may run: their own scripts and nothing else written inline", async () => {
  const crypto = require("crypto");
  for (const url of ["/", "/report.html"]) {
    const r = await handle(new Request("http://local" + url)), html = (await r.text()).replace(/\r\n/g, "\n"), csp = r.headers.get("Content-Security-Policy");
    const script = /script-src ([^;]*)/.exec(csp)[1];
    assert.doesNotMatch(script, /unsafe|https?:|\*/); assert.match(csp, /default-src 'self'; /); assert.match(csp, /object-src 'none'/);
    for (const [, js] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) assert.ok(script.includes(crypto.createHash("sha256").update(js).digest("base64")), "a script of the page is missing");
    assert.doesNotMatch(html, /<[^>]+ on[a-z]+="/, "no onclick=… in the page: the policy blocks them");
  }
});
