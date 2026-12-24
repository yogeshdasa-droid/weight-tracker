// Days and weights (core.js) and the kind streak (streak.js).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path"), vm = require("vm");
const { isoDay, plusDays, mondayOf, tsOf, dailyOf, trendOf, forecastOf } = require("../core");

const DAY = 864e5, near = (a, b, d = 1e-9) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);
// made-up weigh-ins, the same every time: some days none, some days several
function made(n, seed = 7) {
  let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, E = [];
  for (let i = 0; i < n; i++) for (let k = Math.floor(rnd() * 3); k > 0; k--) E.push({ date: plusDays("2025-10-01", i), time: rnd() < 0.2 ? "" : `${String(6 + Math.floor(rnd() * 16)).padStart(2, "0")}:15`, weight: +(90 - i * 0.03 + rnd()).toFixed(1) });
  return E.sort((a, b) => tsOf(a) - tsOf(b));
}
// the same sums done the slow, obvious way (as the app did them until 2026-12-24)
function slowly(E) {
  const by = new Map(); for (const e of E) { const c = by.get(e.date); if (!c || tsOf(e) < tsOf(c)) by.set(e.date, e); }
  const D = [...by.values()].sort((a, b) => tsOf(a) - tsOf(b)), at = (e) => Math.round(new Date(e.date + "T12:00Z").getTime() / DAY);
  return D.map((e) => { const w = D.filter((x) => at(x) > at(e) - 7 && at(x) <= at(e)); return { date: e.date, v: w.reduce((s, x) => s + x.weight, 0) / w.length, n: w.length }; });
}

test("the 7-day average is the same as worked out day by day, over a clock change too", () => {
  for (const seed of [7, 99, 12345]) {
    const E = made(420, seed), a = trendOf(E), b = slowly(E);
    assert.equal(a.length, b.length);
    a.forEach((x, i) => { assert.equal(x.date, b[i].date); assert.equal(x.n, b[i].n, x.date); near(x.v, b[i].v); });
  }
});
test("a day counts its first weigh-in; with no time it's noon", () => {
  const E = [{ date: "2026-01-01", time: "21:00", weight: 81 }, { date: "2026-01-01", time: "", weight: 80 }, { date: "2026-01-01", time: "07:00", weight: 79 }, { date: "2026-01-02", time: "", weight: 78 }];
  assert.deepEqual(dailyOf(E).map((e) => e.weight), [79, 78]); near(trendOf(E)[1].v, 78.5);
});
test("nothing yet, and a list that grows", () => {
  assert.deepEqual(trendOf([]), []); assert.equal(forecastOf([], 70), null);
  const E = [{ date: "2026-01-01", weight: 80 }]; assert.equal(trendOf(E).length, 1);
  E.push({ date: "2026-01-02", weight: 82 }); near(trendOf(E)[1].v, 81);
  trendOf(E).pop(); assert.equal(trendOf(E).length, 2);   // what's handed out can be changed without spoiling the next
});
test("the goal date: from the 7-day average, at the pace of the last 4 weeks", () => {
  const line = (perDay, n = 40) => Array.from({ length: n }, (_, i) => ({ date: plusDays("2026-03-01", i), time: "08:00", weight: 80 + perDay * i }));
  const f = forecastOf(line(-0.1), 70); near(f.perWeek, -0.7, 0.01); near(f.now, 80 - 3.9 + 0.3, 1e-6); near(f.days, 64, 0.5);   // (a clock change in March: an hour)
  assert.ok(forecastOf(line(0.01), 70).flat); assert.ok(forecastOf(line(-0.1, 6), 70).tooFew); assert.ok(forecastOf(line(-0.1), 79).reached);
});
test("a year and a half of weigh-ins takes no time", () => {
  const E = made(1500), t = performance.now(); trendOf(E); assert.ok(performance.now() - t < 100);
});
test("days: over months, years and clock changes; weeks start on Monday", () => {
  assert.equal(plusDays("2026-12-31", 1), "2027-01-01"); assert.equal(plusDays("2028-03-01", -1), "2028-02-29"); assert.equal(plusDays("2026-03-28", 2), "2026-03-30"); assert.equal(plusDays("2026-10-24", 2), "2026-10-26");
  assert.equal(mondayOf("2026-12-21"), "2026-12-21"); assert.equal(mondayOf("2026-12-27"), "2026-12-21"); assert.equal(mondayOf("2027-01-01"), "2026-12-28");
  assert.equal(isoDay(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

test("🔥 the kind streak: one day off a week, and days when ill don't break it", () => {
  const w = { DATA: { sickDays: [] } }, ctx = vm.createContext({ window: w, isoDay, plusDays, mondayOf, DAY });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "streak.js"), "utf8"), ctx);
  const today = isoDay(new Date()), back = (...n) => n.map((k) => plusDays(today, -k)), run = (days, sick = []) => w.STREAK.kind(days, sick).cur;
  assert.equal(run([]), 0); assert.equal(run(back(0, 1, 2)), 3); assert.equal(run(back(1, 2)), 2);   // today may still come
  assert.equal(run(back(1, 2, 4, 5), back(3)), 4);
  // four days missed in a row are never all let off: it starts again
  assert.equal(run(back(1, 6, 7, 8)), 1);
});
