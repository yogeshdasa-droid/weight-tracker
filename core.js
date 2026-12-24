// Days and weights: what every tab, the report and the tests work out the same way.
// Loaded before everything else (index.html, report.html), so these names are there for all the page scripts.

/* ---------- days: "YYYY-MM-DD", always the day here (never UTC) ---------- */
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const noon = ds => new Date(ds + "T12:00");   // noon: a clock change never moves it to another day
const plusDays = (ds, n) => { const d = noon(ds); d.setDate(d.getDate() + n); return isoDay(d); };
const mondayOf = (ds = isoDay(new Date())) => { const d = noon(ds); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoDay(d); };

/* ---------- weights ---------- */
const DAY = 864e5;
const tsOf = e => new Date(e.date + "T" + (e.time || "12:00")).getTime();
// Worked out once for each list of weigh-ins (a change of data always comes with a new list)
const weightCache = new WeakMap();
function weightsOf(E) {
  let c = weightCache.get(E);
  if (c && c.n === E.length) return c;
  // one value per day: the morning (earliest) reading. Times are compared as text: "" counts as noon, like tsOf
  const first = new Map(), at = e => e.time || "12:00";
  for (const e of E) { const cur = first.get(e.date); if (!cur || at(e) < at(cur)) first.set(e.date, e); }
  const daily = [...first.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // the average of the daily values in the 7 days up to each day, in one pass
  const T = daily.map(e => noon(e.date).getTime()), trend = [];
  for (let i = 0, from = 0; i < daily.length; i++) {
    while (T[from] <= T[i] - 6.5 * DAY) from++;   // 6.5: a week with a clock change is still a week
    let sum = 0; for (let j = from; j <= i; j++) sum += daily[j].weight;
    trend.push({ date: daily[i].date, t: T[i], v: sum / (i - from + 1), n: i - from + 1 });
  }
  weightCache.set(E, c = { n: E.length, daily, trend });
  return c;
}
const dailyOf = E => weightsOf(E).daily.slice();
const trendOf = E => weightsOf(E).trend.slice();
// where the weight is going: a straight line through the last 4 weeks of daily values, from the 7-day average to the goal
function forecastOf(E, goal) {
  const { daily, trend } = weightsOf(E); if (!daily.length) return null;
  const last = trend[trend.length - 1], now = last.v;
  if (now <= goal) return { reached: true, now };
  const pts = daily.map((e, i) => ({ x: (trend[i].t - last.t) / DAY, y: e.weight })).filter(p => p.x >= -28);
  if (pts.length < 5 || pts[pts.length - 1].x - pts[0].x < 10) return { tooFew: true, now };
  const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length, my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const slope = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (!(slope < -0.005)) return { flat: true, now, perWeek: slope * 7 };
  const days = (now - goal) / -slope;
  return { now, perWeek: slope * 7, days, eta: last.t + days * DAY, fromT: last.t };
}
if (typeof module !== "undefined") module.exports = { isoDay, plusDays, mondayOf, tsOf, dailyOf, trendOf, forecastOf };
