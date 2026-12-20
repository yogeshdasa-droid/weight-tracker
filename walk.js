// Walking helpers shared by the app page and the PDF report.
// - stride length (from height), steps <-> km
// - daily activity with treadmill steps added, for people whose phone doesn't count them
//   (setting treadmillSteps); the stored activity is never changed.
// The Food section (diary, foods, nutrients) is each person's choice: Settings → "Show the Food diary"
// (settings.foodOn, mirrored in localStorage.foodOn so it's known before the data loads; a change reloads the page).
window.FOOD_ON = false;   // 🥗 the Food diary was taken out (2026-12-19, the user asked); its data stays in the file and backups

(() => {
  // a stride set by hand (Settings → You, cm) wins over the one from height (the user set 75 cm, 2026-12-20)
  const strideM = D => { const s = D.settings || {}; return s.strideCm >= 30 && s.strideCm <= 150 ? s.strideCm / 100 : s.heightCm ? s.heightCm * 0.415 / 100 : 0.7; };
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
  const stepsToKm = (steps, D) => steps * strideM(D) / 1000;
  // steps in some minutes of ordinary walking (about 4.8 km/h)
  const minutesToSteps = (min, D) => Math.round(min * 4800 / 60 / strideM(D));
  // and back: km to steps, and the minutes some steps or km take at that pace
  const kmToSteps = (km, D) => Math.round(km * 1000 / strideM(D));
  const kmToMin = km => Math.round(km / 4.8 * 60);
  const stepsToMin = (steps, D) => kmToMin(stepsToKm(steps, D));
  // a day's km: as typed from the phone's step app (a.km), else from its steps and the stride
  const dayKm = (a, D) => a.km != null ? a.km + (a.tmSteps ? stepsToKm(a.tmSteps, D) : 0) : a.steps != null ? stepsToKm(a.steps, D) : null;
  window.WALK = { strideM, sessionSteps, activity, stepsToKm, minutesToSteps, kmToSteps, kmToMin, stepsToMin, dayKm };
})();
