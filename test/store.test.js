// The data on disk (main/store.js): saving, copies, going back to one, people.
const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), os = require("os"), path = require("path");
const store = require("../main/store");

let dir, news;
const file = () => path.join(dir, "weights.json"), copies = () => fs.readdirSync(path.join(dir, "copies")).sort();
const entry = (date, weight, time = "08:00") => ({ id: store.id(), date, time, weight });
const add = (e) => { const d = store.load(); d.entries.push(e); store.save(d); };
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "wt-store-")); news = []; store.init(dir); store.onRecovered = (r) => news.push(r); });
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

test("a new install: empty data, saved and read back", () => {
  const d = store.load();
  assert.equal(d.settings.stepGoal, 10000); assert.deepEqual(d.entries, []);
  store.save(d);
  assert.deepEqual(store.load(), d);
  assert.ok(!fs.existsSync(file() + ".tmp"));
});

test("data from an older version keeps everything it had, and gets what's new", () => {
  fs.writeFileSync(file(), JSON.stringify({ settings: { name: "Pat", goal: 70, oldThing: 5 }, entries: [entry("2026-01-01", 80)], diary: [{ date: "2026-01-01", kcal: 1 }], somethingElse: { a: 1 } }));
  add(entry("2026-01-02", 79));
  const d = JSON.parse(fs.readFileSync(file(), "utf8"));
  assert.equal(d.settings.oldThing, 5); assert.deepEqual(d.somethingElse, { a: 1 }); assert.equal(d.diary.length, 1); assert.equal(d.entries.length, 2);
  assert.deepEqual(d.pressure, []); assert.equal(d.settings.keepBand, 1);
});

test("weigh-ins, days and measurements always come back in order", () => {
  const d = store.load();
  d.entries = [entry("2026-01-03", 78), entry("2026-01-01", 80), entry("2026-01-02", 79, "21:00"), entry("2026-01-02", 79.5, "07:00")];
  d.activity = [{ date: "2026-01-02", steps: 2 }, { date: "2026-01-01", steps: 1 }]; d.pressure = [{ date: "2026-02-01" }, { date: "2026-01-01" }];
  store.save(d);
  assert.deepEqual(store.load().entries.map((e) => e.weight), [80, 79.5, 79, 78]);
  // typed out of order by an older version: put right when it's read
  fs.writeFileSync(file(), JSON.stringify({ settings: {}, entries: [entry("2026-01-05", 77), entry("2025-12-01", 90)], activity: [{ date: "2026-01-02" }, { date: "2026-01-01" }] }));
  assert.equal(store.load().entries.at(-1).weight, 77); assert.equal(store.load().activity[0].date, "2026-01-01");
});

test("a copy of the version before each save, and one a day (the newest 7)", () => {
  store.save(store.load()); add(entry("2026-01-01", 80)); add(entry("2026-01-02", 79));
  assert.deepEqual(copies(), ["weights-last.json", `weights-${store.localDay()}.json`].sort());
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "copies", "weights-last.json"), "utf8")).entries.length, 1);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "copies", `weights-${store.localDay()}.json`), "utf8")).entries.length, 0);
  for (let i = 1; i <= 9; i++) fs.writeFileSync(path.join(dir, "copies", `weights-2026-01-0${i}.json`), "{}");
  add(entry("2026-01-03", 78));
  assert.equal(copies().filter((f) => f !== "weights-last.json").length, store.KEEP_DAYS);
  assert.ok(copies().includes(`weights-${store.localDay()}.json`));
});

for (const [what, text] of [["cut short", '{"settings":{"name":"Pa'], ["zeros after a power cut", "\0".repeat(500)], ["empty", ""], ["not our data", "[1,2]"], ["weigh-ins not a list", '{"settings":{},"entries":{}}']])
  test(`a damaged file (${what}): back to the last copy, the damaged one kept, and it says so`, () => {
    store.save(store.load()); add(entry("2026-01-01", 80)); add(entry("2026-01-02", 79));
    fs.writeFileSync(file(), text);
    assert.deepEqual(store.load().entries.map((e) => e.weight), [80]);
    assert.equal(news.length, 1); assert.equal(news[0].person, "main");
    const aside = fs.readdirSync(dir).filter((f) => f.startsWith("weights.damaged-"));
    assert.equal(aside.length, 1); assert.equal(fs.readFileSync(path.join(dir, aside[0]), "utf8"), text);
    store.load(); assert.equal(news.length, 1);   // once
    add(entry("2026-01-04", 78)); assert.equal(store.load().entries.length, 2);
  });

test("the newest copy damaged too: the one before it", () => {
  store.save(store.load()); add(entry("2026-01-01", 80)); add(entry("2026-01-02", 79));
  fs.writeFileSync(file(), "{"); fs.writeFileSync(path.join(dir, "copies", "weights-last.json"), "{");
  assert.equal(store.load().entries.length, 0); assert.equal(news.length, 1);
});

test("the file gone but copies there: brought back", () => {
  store.save(store.load()); add(entry("2026-01-01", 80)); add(entry("2026-01-02", 79));
  fs.rmSync(file());
  assert.equal(store.load().entries.length, 1); assert.equal(news[0].aside, "");
});

test("no copy to go back to: an error, and the damaged file stays as it is", () => {
  fs.writeFileSync(file(), "{oops");
  assert.throws(() => store.load(), (e) => e.code === "DAMAGED");
  assert.equal(fs.readFileSync(file(), "utf8"), "{oops"); assert.deepEqual(fs.readdirSync(dir), ["weights.json"]);
});

test("a damaged file is never copied over a good copy", () => {
  store.save(store.load()); add(entry("2026-01-01", 80)); add(entry("2026-01-02", 79));
  const d = store.load(); fs.writeFileSync(file(), "broken by something else");
  store.save(d);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "copies", "weights-last.json"), "utf8")).entries.length, 1);
  assert.equal(store.load().entries.length, 2);
});

test("people: each one's own file, and one in trouble doesn't stop the others", () => {
  const ana = "aaaaaaaaaa", bo = "bbbbbbbbbb";
  store.save(store.load());
  for (const [p, w] of [[ana, 60], [bo, 70]]) store.withProfile(p, () => add(entry("2026-01-01", w)));
  store.writeProfiles({ current: ana, ids: ["main", ana, bo, "cccccccccc", "../evil"] });
  assert.deepEqual(store.readProfiles(), { current: ana, ids: ["main", ana, bo] });
  store.useProfile(ana);
  assert.equal(store.load().entries[0].weight, 60);
  assert.equal(store.withProfile(bo, () => store.withProfile("main", () => store.load().entries.length) + store.load().entries[0].weight), 70);
  assert.equal(store.PROFILE, ana);
  fs.writeFileSync(store.pathsOf(bo).file, "{"); fs.rmSync(path.join(dir, "people", bo, "copies"), { recursive: true, force: true });
  assert.deepEqual(store.eachPerson((p) => p + store.load().entries.length), ["main0", ana + "1"]);
  // changing person while someone's files are in use: that keeps going to its own
  store.withProfile(ana, () => { store.useProfile("main"); assert.equal(store.PROFILE, ana); });
  assert.equal(store.PROFILE, "main");
});

test("the list of people damaged: found again from their folders", () => {
  const ana = "aaaaaaaaaa";
  store.save(store.load()); store.withProfile(ana, () => store.save(store.load()));
  fs.writeFileSync(path.join(dir, "profiles.json"), "\0\0\0");
  assert.deepEqual(store.readProfiles(), { current: "main", ids: ["main", ana] });
});

test("backups are checked before they replace anything", () => {
  const good = { app: "weight-tracker", data: { settings: { name: "Pat" }, entries: [entry("2026-01-01", 80)] } };
  assert.deepEqual(store.fromBackup(good).pressure, []);
  for (const b of [null, {}, { app: "other", data: good.data }, { app: "weight-tracker" }]) assert.throws(() => store.fromBackup(b), /isn't a Weight Tracker backup/);
  for (const data of [{ settings: {}, entries: {} }, { settings: {}, activity: "x" }, { settings: {}, entries: [{ date: "2026-01-01" }] }, { settings: {}, entries: [{ date: "soon", weight: 80 }] }]) assert.throws(() => store.fromBackup({ app: "weight-tracker", data }), /damaged/);
});

test("only days that exist", () => {
  for (const s of ["2026-02-28", "2028-02-29", "2026-12-31"]) assert.ok(store.isDate(s), s);
  for (const s of ["2026-02-30", "2026-13-01", "26-01-01", "", null, "2026-01-01T10:00"]) assert.ok(!store.isDate(s), String(s));
});
