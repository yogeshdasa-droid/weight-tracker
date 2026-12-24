// 📱 From the phone to the data: main/inbox.js (what arrives), server/coop-worker.js (the inbox) and walk.js (the sums).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { takeItems, ackOf } = require("../main/inbox");
const store = require("../main/store");
const WALK = require("../walk");
const worker = require("../tools/local-worker");

const day = "2026-03-01";
const data = (over = {}) => { const d = structuredClone(store.DEFAULT); Object.assign(d.settings, { setupDone: true, heightCm: 165, goal: 60 }, over); return d; };
const steps = (n, id, more = {}) => ({ kind: "steps", steps: n, date: day, id, n: +id.slice(1), ...more });

test("steps from a phone: added to the day, or the day's total", () => {
  const d = data(); d.activity.push({ date: day, steps: 3000, brisk: 1000, water: 2, note: "hill" });
  const r = takeItems(d, [steps(1500, "i1"), steps(500, "i2", { brisk: true })]);
  assert.deepEqual(r.done, ["👟 +1,500 (4,500)", "👟 +500 (5,000)"]);
  assert.equal(d.activity[0].steps, 5000); assert.equal(d.activity[0].brisk, 1500); assert.equal(d.activity[0].note, "hill"); assert.equal(d.activity[0].water, 2);
  takeItems(d, [steps(4000, "i3", { mode: "set" })]);
  assert.equal(d.activity[0].steps, 4000); assert.equal(d.activity[0].brisk || 0, 0);
});
test("one walk measured by the phone keeps its km and minutes", () => {
  const d = data(); takeItems(d, [steps(12563, "i1", { brisk: true, walk: true, km: 10.02, minutes: 99 })]);
  assert.equal(d.activity[0].walks[0].km, 10.02); assert.equal(d.activity[0].walkMin, 99); assert.equal(WALK.dayKm(d.activity[0], d), 10.02);
});
test("the same thing twice counts once, whatever number it comes with", () => {
  const d = data(); takeItems(d, [steps(1500, "i5")]);
  for (const n of [5, 1, 9]) { const r = takeItems(d, [{ ...steps(1500, "i5"), n }]); assert.equal(r.changed, false); assert.deepEqual(r.ids, ["i5"]); assert.equal(r.upto, n); }   // and it may leave the inbox
  assert.equal(d.activity[0].steps, 1500);
  // a new one with a lower number (the inbox was written over): it counts
  takeItems(d, [{ ...steps(200, "i6"), n: 2 }]); assert.equal(d.activity[0].steps, 1700);
});
test("without an id (a very old page): by its number", () => {
  const d = data({ phoneSeen: 10 }); takeItems(d, [{ kind: "steps", steps: 100, date: day, n: 10 }, { kind: "steps", steps: 200, date: day, n: 11 }]);
  assert.equal(d.activity[0].steps, 200);
});
test("something that can't be: not added, the rest goes on, and the phone is told why", () => {
  const d = data(), r = takeItems(d, [{ kind: "weight", weight: 5, date: day, id: "i1", n: 1 }, { kind: "weight", weight: 71.4, date: "2026-02-31", id: "i2", n: 2 }, steps(100, "i3"), { kind: "dance", id: "i4", n: 4, date: day }]);
  assert.equal(r.done.length, 1); assert.deepEqual(r.bad.map((b) => b.id), ["i1", "i2", "i4"]); assert.equal(d.entries.length, 0);
  const a = ackOf(d.settings); assert.deepEqual(a.ids, ["i1", "i2", "i3", "i4"]); assert.match(a.bad[0].why, /weight/);
});
test("someone not set up yet: it waits, nothing is thrown away", () => {
  const d = data({ setupDone: false }), items = [{ kind: "weight", weight: 71.4, date: day, id: "i1", n: 1 }], r = takeItems(d, items);
  assert.equal(r.changed, false); assert.deepEqual(r.ids, []); assert.equal(r.upto, 0);
  d.settings.setupDone = true; takeItems(d, items); assert.equal(d.entries.length, 1);
});
test("an older weigh-in from the phone goes in its place", () => {
  const d = data(); d.entries.push({ id: "x", date: "2026-03-05", time: "08:00", weight: 70 }); takeItems(d, [{ kind: "weight", weight: 71.4, date: day, id: "i1", n: 1 }]);
  assert.equal(store.sortAll(d).entries.at(-1).weight, 70);
});

test("the service: each item once, emptied by id, and what arrives meanwhile stays", async (t) => {
  const s = await worker.start(0); t.after(() => s.close());
  const tok = "a".repeat(32), url = s.url + "/v1/in/" + tok, call = async (m, u, b) => (await fetch(u, { method: m, ...(b && { body: JSON.stringify(b) }) })).json();
  await call("POST", url, [steps(1, "i1"), steps(2, "i2")].map(({ n, ...x }) => x)); await call("POST", url, { ...steps(1, "i1"), n: undefined });
  let items = (await call("GET", url)).items; assert.deepEqual(items.map((x) => x.id), ["i1", "i2"]);
  await call("POST", url, { kind: "steps", steps: 3, date: day, id: "i3" });
  const left = await call("DELETE", `${url}?upto=${items.at(-1).n}&ids=i1,i2`); assert.deepEqual(left.items.map((x) => x.id), ["i3"]);
  // the PC app before it sent ids: up to a number
  items = (await call("GET", url)).items; assert.deepEqual((await call("DELETE", `${url}?upto=${items[0].n}`)).items, []);
  // what the PC says it has
  const ack = s.url + "/v1/ack/" + tok;
  assert.deepEqual(await call("GET", ack), {}); await call("PUT", ack, { ids: ["i1"], at: "now" }); assert.deepEqual((await call("GET", ack)).ids, ["i1"]);
  await call("DELETE", ack); assert.deepEqual(await call("GET", ack), {});
  assert.equal((await fetch(ack, { method: "PUT", body: "x".repeat(30001) })).status, 413); assert.equal((await fetch(ack, { method: "PUT", body: "{" })).status, 400);
});

test("steps typed for a day (the app, the quick window and the phone do the same sums)", () => {
  const D = { settings: { heightCm: 165 } }, had = { steps: 11920, brisk: 11920, note: "am" };
  assert.deepEqual((({ total, day }) => [total, day.brisk, day.note])(WALK.logSteps(had, { steps: 1649 }, D)), [13569, 11920, "am"]);
  assert.equal(WALK.logSteps(had, { steps: 5000, mode: "set" }, D).day.brisk, 0);
  const inIt = WALK.logSteps({ steps: 9000 }, { steps: 4000, brisk: true, mode: "in", walk: { minutes: 40 } }, D);
  assert.equal(inIt.total, 9000); assert.equal(inIt.day.brisk, 4000); assert.equal(inIt.walk.minutes, 40);
  assert.equal(WALK.logSteps(null, { steps: 0, walk: {} }, D).walk, null);
  assert.equal(WALK.logSteps(null, { steps: 1000, walk: { km: 9 } }, D).walk.real, undefined);   // 9 m a step: not kept
});
test("a day's walks: the newest that fit in its steps", () => {
  const w = (id, steps) => ({ id, steps }), L = [w("a", 3000), w("b", 5000), w("c", 2000)];
  assert.deepEqual(WALK.fitWalks(L, 10000).map((x) => x.id), ["a", "b", "c"]); assert.deepEqual(WALK.fitWalks(L, 7000).map((x) => x.id), ["b", "c"]); assert.deepEqual(WALK.fitWalks(L, 0), []);
});
