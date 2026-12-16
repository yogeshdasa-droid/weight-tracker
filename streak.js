// 🔥 Kind streaks (idea from K-Fitness): a run of days that forgives.
// - One missed day a week (Monday to Sunday) is let off: it doesn't break the run (and doesn't count in it).
// - Days marked "🤒 I don't feel well" (DATA.sickDays) don't break it either: at most 2 in any 14 days (checked by main.js).
// - Today never breaks it: it may still come.
// Used by the Today tile (active days), the exercise card and the treadmill tiles. Badges "… days in a row" stay strict.
(() => {
  const DAY = 864e5;
  const iso = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const mondayOf = s => { const x = new Date(s + "T12:00"); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return iso(x); };

  // days: dates with something done; sick: dates marked ill. Returns the run now, the best run, and this week's free pass.
  function kind(daysIn, sick = window.DATA?.sickDays || []) {
    const days = new Set(daysIn), ill = new Set(sick), today = iso(new Date());
    const first = [...days].sort()[0];
    let run = 0, best = 0, used = {}, passes = [];
    if (first) for (let d = new Date(first + "T12:00"); iso(d) <= today; d.setDate(d.getDate() + 1)) {
      const s = iso(d), wk = mondayOf(s);
      if (days.has(s)) { run++; best = Math.max(best, run); continue; }
      if (s === today || !run) continue;                                   // today may still come; nothing to keep yet
      if (ill.has(s)) { passes.push([s, "ill"]); continue; }
      if (!used[wk]) { used[wk] = s; passes.push([s, "free"]); continue; }  // the week's free day
      run = 0; passes = [];
    }
    const wk = mondayOf(today);
    return { cur: run, best, freeLeft: !used[wk], freeUsed: used[wk] || null, passes: run ? passes : [], doneToday: days.has(today) };
  }

  // how many "I don't feel well" days are still allowed around a date (2 in any 14 days)
  function illLeft(date, sick = window.DATA?.sickDays || []) {
    const t = new Date(date + "T12:00").getTime();
    let worst = 0;
    for (let start = t - 13 * DAY; start <= t; start += DAY) {
      const n = sick.filter(s => { const x = new Date(s + "T12:00").getTime(); return x >= start && x < start + 14 * DAY && s !== date; }).length;
      worst = Math.max(worst, n);
    }
    return Math.max(0, 2 - worst);
  }

  // active days: other exercise, a treadmill walk, or half the step goal walked
  function activeDays(D = window.DATA) {
    const goal = (D.settings?.stepGoal || 10000) / 2, s = new Set();
    for (const a of window.WALK ? WALK.activity(D) : D.activity || []) if ((a.steps || 0) >= goal) s.add(a.date);
    for (const x of [...(D.workouts || []), ...(D.treadmill || [])]) s.add(x.date);
    return s;
  }

  window.STREAK = { kind, illLeft, activeDays, mondayOf };
})();
