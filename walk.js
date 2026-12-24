// Walking helpers shared by the app page and the PDF report.
// - stride length (from height), steps <-> km
// - daily activity with treadmill steps added, for people whose phone doesn't count them
//   (setting treadmillSteps); the stored activity is never changed.

(() => {
  // casual stride: set by hand (Settings → You, cm), else from height (0.415 × height: 70.6 cm at 1.70 m).
  // 🏃 brisk walking takes longer steps: 75.5 cm where casual is 68.5 (measured on a real walk, 2026-12-22: 9.00 km, 11,920 steps, 5.5 km/h).
  const BRISK = 75.5 / 68.5, CASUAL_KMH = 4.8, BRISK_KMH = 5.5;
  const strideM = (D, brisk) => { const s = D.settings || {}; const c = s.strideCm >= 30 && s.strideCm <= 150 ? s.strideCm / 100 : s.heightCm ? s.heightCm * 0.415 / 100 : 0.7; return brisk ? c * BRISK : c; };
  // steps of one session: what the display showed, or worked out from the distance
  const sessionSteps = (t, D) => t.steps != null ? t.steps : Math.round(t.km * 1000 / strideM(D));
  function activity(D) {
    const A = D.activity || [];
    if (!D.settings?.treadmillSteps || !(D.treadmill || []).length) return A;
    const by = new Map(A.map(a => [a.date, { ...a }]));
    for (const t of D.treadmill) {
      const a = by.get(t.date) || { date: t.date, steps: null, walkMin: null, water: null, note: "", onlyTreadmill: true };
      a.steps = (a.steps || 0) + sessionSteps(t, D);
      a.walkMin = Math.round((a.walkMin || 0) + t.minutes);
      a.tmSteps = (a.tmSteps || 0) + sessionSteps(t, D);
      by.set(t.date, a);
    }
    return [...by.values()].sort((x, y) => (x.date < y.date ? -1 : 1));
  }
  const stepsToKm = (steps, D, brisk) => steps * strideM(D, brisk) / 1000;
  // steps in some minutes of ordinary walking (about 4.8 km/h)
  const minutesToSteps = (min, D) => Math.round(min * 4800 / 60 / strideM(D));
  // and back: km to steps, and the minutes some steps or km take at that pace
  const kmToSteps = (km, D, brisk) => Math.round(km * 1000 / strideM(D, brisk));
  const kmToMin = km => Math.round(km / 4.8 * 60);
  const stepsToMin = (steps, D) => kmToMin(stepsToKm(steps, D));
  // a day's km: its brisk steps (a.brisk, how many of the day's steps were brisk) with the brisk stride, the rest casual
  // (a.km typed from a phone app is no longer written, 2026-12-20, but still read if there)
  const briskOf = a => Math.max(0, Math.min(a.steps || 0, a.brisk || 0));
  // 🚶 walks with their km measured by the phone or watch (`real`, 2026-12-23) count with those km and minutes; `rest` is the day without them
  const realOf = a => (a.walks || []).filter(w => w.real);
  const rest = a => { const R = realOf(a), sum = (k, L = R) => L.reduce((t, w) => t + w[k], 0); return { km: sum("km"), min: sum("minutes"), a: { steps: Math.max(0, (a.steps || 0) - sum("steps")), brisk: Math.max(0, briskOf(a) - sum("steps", R.filter(w => w.brisk))) } }; };
  const dayKm = (a, D) => a.steps != null && realOf(a).length ? (r => r.km + dayKm(r.a, D))(rest(a)) : a.km != null ? a.km + (a.tmSteps ? stepsToKm(a.tmSteps, D) : 0) : a.steps != null ? stepsToKm(a.steps - briskOf(a), D) + stepsToKm(briskOf(a), D, true) : null;
  // a day's walking minutes worked out from its steps: casual at 4.8 km/h, brisk at 5.5 km/h
  const dayMin = (a, D) => realOf(a).length ? (r => r.min + dayMin(r.a, D))(rest(a)) : Math.round((stepsToKm((a.steps || 0) - briskOf(a), D) / CASUAL_KMH + stepsToKm(briskOf(a), D, true) / BRISK_KMH) * 60);
  // km per step on that day (for parts of a day, like a route switch at some step)
  const kmPerStep = (a, D) => a.steps ? dayKm(a, D) / a.steps : stepsToKm(1, D);
  // km walked over some days
  const sumKm = (A, D) => A.reduce((t, a) => t + (a.steps ? dayKm(a, D) : 0), 0);
  // how far apart two walkers are: metres under 1 km ("20 m"), else km; "" when they're level (under 5 m)
  const gapTxt = km => { const m = Math.round(Math.abs(km) * 100) * 10; return !m ? "" : m < 1000 ? m + " m" : (m / 1000).toFixed(1) + " km"; };
  // 🚶 one walk without stopping, from its steps, pace and minutes (left out: worked out from the pace), as saved in the day's `walks`
  // km: as measured by the phone or watch, kept (`real`) when they fit the steps (30 cm to 1.5 m each); left out: from the stride
  const kmFit = (steps, km) => km > 0 && steps > 0 && km * 1000 / steps >= 0.3 && km * 1000 / steps <= 1.5;
  const oneWalk = (steps, brisk, minutes, D, km) => { const x = { steps, brisk: brisk ? steps : 0 };
    if (kmFit(steps, km)) return { steps, brisk: !!brisk, minutes: minutes > 0 ? Math.round(minutes) : Math.max(1, Math.round(km / (brisk ? BRISK_KMH : CASUAL_KMH) * 60)), km: +km.toFixed(2), real: true };
    return { steps, brisk: !!brisk, minutes: minutes > 0 ? Math.round(minutes) : Math.max(1, dayMin(x, D)), km: +dayKm(x, D).toFixed(2) }; };
  // the single walks that still fit in the day's steps, the newest first (20 at most, in the order they were walked)
  const fitWalks = (walks, steps) => { let room = steps || 0; return [...walks].reverse().filter(w => w.steps <= room && ((room -= w.steps), true)).reverse().slice(-20); };
  // steps typed for a day, in the app or on the phone: what the day becomes. mode: "add" to what it has, "set" the day's
  // total, "in" a walk already counted in the day (only marked). walk: { minutes, km } when it was one walk (0 = worked out)
  const logSteps = (had, { steps, brisk = false, mode = "add", walk = null }, D) => {
    const h = had || {}, was = mode === "set" ? {} : h, b = brisk ? steps : 0;
    const total = mode === "in" ? was.steps || 0 : (was.steps || 0) + steps;
    const bk = Math.min(total, mode === "in" ? Math.max(was.brisk || 0, b) : (was.brisk || 0) + b);
    const w = walk && steps > 0 ? oneWalk(steps, brisk, walk.minutes, D, walk.km) : null;
    return { total, walk: w, day: { steps: total, brisk: bk, walkMin: dayMin({ steps: total, brisk: bk }, D), water: h.water, note: h.note, ...(w && { walk: w }) } };
  };
  const WALK = { logSteps, fitWalks, oneWalk, kmFit, gapTxt, strideM, sessionSteps, activity, stepsToKm, minutesToSteps, kmToSteps, kmToMin, stepsToMin, dayKm, dayMin, kmPerStep, sumKm };
  if (typeof window !== "undefined") /** @type {any} */ (window).WALK = WALK; else module.exports = WALK;   // the page, or the app's own side (main/)
})();
