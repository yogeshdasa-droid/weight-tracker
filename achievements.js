// Achievements: badges for weigh-ins, weight lost, steps, routes, exercise, challenges, walking together and habits.
// The page works out which are earned from the data; the server keeps the date each was unlocked.
// A new one pops up like in a game (with a short chime, if the sound is on).
// Uses helpers from index.html: api, esc, fmtDate, toast, dailyValues, trendSeries, DATA, showTab.
(() => {
  const root = document.getElementById("tab-achievements");
  const iso = d => d.toLocaleDateString("en-CA");
  const DAY = 864e5;
  const TIER = { bronze: { pts: 10, label: "Bronze" }, silver: { pts: 25, label: "Silver" }, gold: { pts: 50, label: "Gold" }, legend: { pts: 100, label: "Legend" } };

  // longest run of consecutive dates in a set of "YYYY-MM-DD"
  function longestRun(dates) {
    const s = [...new Set(dates)].sort(); let best = 0, run = 0, prev = null;
    for (const d of s) { run = prev && (new Date(d + "T12:00") - new Date(prev + "T12:00")) / DAY === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
    return best;
  }

  // the Monday of a date, "YYYY-MM-DD"
  const mondayOf = d => { const x = new Date(d + "T12:00"); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return iso(x); };
  // a day is active with other exercise, a treadmill walk, or the step goal reached
  function activeFacts(D, A, TM) {
    const S = D.settings || {}, W = D.workouts || [], goal = S.stepGoal || 10000, days = new Set(), mins = {};
    const add = (d, m) => { mins[d] = (mins[d] || 0) + (m || 0); };
    for (const w of W) {
      days.add(w.date);
      // minutes: as logged; reps at about 3 s each; plank as held
      add(w.date, w.minutes || (w.ex === "plank" ? (w.sets || 1) * (w.sec || 0) / 60 : (w.sets || 1) * (w.reps || 0) * 3 / 60));
    }
    for (const t of TM) { days.add(t.date); add(t.date, t.minutes); }
    // walking: minutes typed in, else the steps above an ordinary day's 4,000 at a brisk 100 a minute
    for (const a of A) { if (a.steps >= goal) days.add(a.date); add(a.date, a.walkMin || Math.max(0, (a.steps || 0) - 4000) / 100); }
    const weekDays = {}; for (const d of days) { const m = mondayOf(d); weekDays[m] = (weekDays[m] || 0) + 1; }
    const weekMins = {}; for (const [d, m] of Object.entries(mins)) { const k = mondayOf(d); weekMins[k] = (weekMins[k] || 0) + m; }
    // weeks in a row with 3+ active days; one short week is let off (it doesn't count, it doesn't break the run), two in a row break it
    let run = 0, best = 0, missed = 0;
    const firstWeek = Object.keys(weekDays).sort()[0];
    if (firstWeek) for (let m = new Date(firstWeek + "T12:00"); iso(m) <= mondayOf(iso(new Date())); m.setDate(m.getDate() + 7)) {
      if ((weekDays[iso(m)] || 0) >= 3) { run++; missed = 0; best = Math.max(best, run); }
      else if (iso(m) !== mondayOf(iso(new Date())) && ++missed > 1) { run = 0; missed = 0; }
    }
    // personal records: a session that beats every earlier one of the same exercise (the first doesn't count)
    let records = 0; const top = {};
    const score = w => w.ex === "plank" ? w.sec : ["rowing", "bike"].includes(w.ex) ? w.km : w.ex === "other" ? 0 : w.reps;
    for (const w of [...W].sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")))) {
      const v = score(w) || 0; if (!v) continue;
      if (w.ex in top && v > top[w.ex]) records++;
      top[w.ex] = Math.max(top[w.ex] || 0, v);
    }
    for (const t of [...TM].sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")))) {
      if ("tm" in top && t.km > top.tm) records++;
      top.tm = Math.max(top.tm || 0, t.km || 0);
    }
    // the whole body in one week: legs, upper body and core
    const GROUP = { squats: "legs", lunges: "legs", bike: "legs", pushups: "upper", rowing: "upper", abs: "core", plank: "core" };
    const wk = {}; for (const w of W) if (GROUP[w.ex]) (wk[mondayOf(w.date)] ||= new Set()).add(GROUP[w.ex]);
    return {
      activeDays: days.size, activeWeeks: best,
      whoWeeks: Object.values(weekMins).filter(m => m >= 150).length,
      exSessions: W.length, reps: W.reduce((t, w) => t + (w.reps ? (w.sets || 1) * w.reps : 0), 0),
      kinds: new Set(W.map(w => w.ex === "other" ? "other:" + (w.name || "").toLowerCase() : w.ex)).size,
      allKinds: ["squats", "pushups", "abs", "lunges", "plank", "rowing"].every(k => W.some(w => w.ex === k)),
      wholeBody: Object.values(wk).filter(s => s.size === 3).length, records,
      weighWeeks: new Set(D.entries.map(e => mondayOf(e.date))).size,
    };
  }

  // facts worked out once per check
  function facts(D) {
    const S = D.settings || {}, f = { S };
    f.weighDays = new Set(D.entries.map(e => e.date));
    f.weighIns = D.entries.length;
    const T = typeof trendSeries === "function" ? trendSeries() : [];
    f.avgNow = T.length ? T[T.length - 1].v : null;
    f.lost = f.avgNow != null && S.startWeight ? S.startWeight - f.avgNow : 0;
    f.toGoal = S.startWeight && S.goal ? S.startWeight - S.goal : 0;
    f.bmi = f.avgNow && S.heightCm ? f.avgNow / (S.heightCm / 100) ** 2 : null;
    f.weighRun = longestRun(D.entries.map(e => e.date));
    const A = WALK.activity(D);
    f.maxSteps = Math.max(0, ...A.map(a => a.steps || 0));
    f.totalSteps = A.reduce((t, a) => t + (a.steps || 0), 0);
    f.walkedKm = WALK.sumKm(A, D);
    f.maxDayKm = Math.max(0, ...A.map(a => a.steps ? WALK.dayKm(a, D) || 0 : 0));   // the most km in one day (from the steps)
    f.goalDays = A.filter(a => a.steps >= (S.stepGoal || 10000)).length;
    f.goalRun = longestRun(A.filter(a => a.steps >= (S.stepGoal || 10000)).map(a => a.date));
    f.waterDays = A.filter(a => a.water >= (S.waterGoal || 8)).length;
    const TM = D.treadmill || [];
    f.tmCount = TM.length;
    f.tmKm = TM.reduce((t, x) => t + x.km, 0);
    f.tmLongest = Math.max(0, ...TM.map(x => x.minutes));
    f.tmFastest = Math.max(0, ...TM.filter(x => x.minutes >= 10).map(x => x.speed || 0));
    f.tmRun = longestRun(TM.map(x => x.date));
    f.tmIncline = TM.some(x => x.incline >= 5 && x.minutes >= 20);
    // 🚶 single walks: those marked "One walk" when logging steps (a day's `walks`), and treadmill sessions (2026-12-22, the user asked)
    const ONE = [...TM, ...(D.activity || []).flatMap(a => (a.walks || []).map(w => ({ ...w, date: a.date, speed: w.minutes ? w.km / w.minutes * 60 : 0 })))];
    f.oneLongest = Math.max(0, ...ONE.map(x => x.minutes || 0));
    f.oneFastest = Math.max(0, ...ONE.filter(x => x.minutes >= 10).map(x => x.speed || 0));
    f.oneKm = Math.max(0, ...ONE.map(x => x.km || 0));
    const R = window.TREADMILL;
    f.routeKm = R ? Object.fromEntries(R.ROUTES.map(r => [r.id, R.kmOn(r.id)])) : {};   // worked out here, so after the reset (resetFacts) only its km count
    f.routesDone = R ? R.ROUTES.filter(r => f.routeKm[r.id] >= R.routeLen(r)).map(r => r.id) : [];
    const foodDays = [...new Set((D.diary || []).map(e => e.date))].sort();
    f.foodDays = foodDays.length;
    f.foodRun = longestRun(foodDays);
    f.proteinDays = 0; f.fiberDays = 0;
    if (window.NUTRITION?.foods()) for (const d of foodDays) {
      const t = NUTRITION.forDay(D.diary, D.recipes, d);
      if (t.protein >= (S.proteinGoal || 80)) f.proteinDays++;
      if (t.fiber >= (S.fiberGoal || 30)) f.fiberDays++;
    }
    f.recipes = (D.recipes || []).length;
    f.favs = (D.favorites || []).length;
    f.myFoods = (D.myFoods || []).length;
    f.photos = (D.progress || []).length;
    f.measures = (D.measures || []).filter(m => m.waist != null);
    f.waistDown = f.measures.length > 1 ? f.measures[0].waist - Math.min(...f.measures.map(m => m.waist)) : 0;
    f.chat = (() => { try { return JSON.parse(localStorage.getItem("coachChat") || "[]").filter(m => m.role === "user").length; } catch { return 0; } })();
    f.scalePhotos = D.entries.filter(e => e.photo).length;
    // for the secret ones
    const perDay = {}; for (const x of ONE) perDay[x.date] = (perDay[x.date] || 0) + 1;
    f.twoWalks = Object.values(perDay).some(n => n >= 2);
    f.tmNight = TM.some(x => x.time && x.time >= "00:00" && x.time < "05:00");
    f.tmEarly = TM.some(x => x.time && x.time >= "05:00" && x.time < "07:00");
    f.lucky7 = A.some(a => a.steps === 7777);
    f.palindrome = A.some(a => a.steps >= 10000 && String(a.steps) === [...String(a.steps)].reverse().join(""));
    f.roundKg = D.entries.some(e => Number.isInteger(e.weight));
    f.xmas = TM.some(x => x.date.slice(5) === "12-25") || A.some(a => a.date.slice(5) === "12-25" && a.steps >= 5000);
    f.newYear = D.entries.some(e => e.date.slice(5) === "01-01");
    const wd = [...f.weighDays].sort();
    f.comeback = wd.some((d, i) => i && (new Date(d + "T12:00") - new Date(wd[i - 1] + "T12:00")) / DAY >= 14);
    f.allTabs = !!S.autoBackup;
    // postcards from the stops reached, metres climbed (from the elevation profiles known so far)
    f.postcards = window.EXTRAS?.postcards() || 0;
    f.climbM = window.EXTRAS?.climbed() || 0;
    // other exercise
    f.ex = window.EXERCISE?.totals() || { sessions: 0, squats: 0, pushups: 0, abs: 0, lunges: 0, plankMax: 0, rowKm: 0, bikeKm: 0, best: 0, days: 0 };
    // weekly challenges and the duel
    f.ch = window.CHALLENGES?.totals() || { done: 0, perfect: 0, duelWins: 0 };
    // walk together (co-op)
    const co = D.coop || {}, pals = Object.values(co.friends || {});
    f.pals = pals.length;
    f.homes = window.HOMES?.stats?.() || { met: 0, back: 0, longest: 0 };
    f.fam = null;   // the family road was taken out (2026-12-20); its badges show only if earned (GONE)
    f.cheersSent = co.sentCheers || 0;
    f.cheersGot = co.gotCheers || 0;
    // shared with K-Fitness (2026-12-16): active days and weeks, the WHO's 150 minutes, single walks, reps, records, whole body
    Object.assign(f, activeFacts(D, A, TM));
    // both of you: the same route finished, 7 days in a row walked on the same days (cards' activeDays)
    f.bothRoute = pals.some(p => f.routesDone.some(id => { const r = R?.ROUTES.find(x => x.id === id); return r && (p.routes?.[id] || 0) >= R.routeLen(r) - 0.05; }));
    const mine = new Set(window.COOP?.activeDays?.() || []);
    f.bothDays = Math.max(0, ...pals.map(p => longestRun((p.activeDays || []).filter(d => mine.has(d)))));
    f.teamKm = (R ? R.ROUTES.reduce((t, r) => t + Math.min(R.kmOn(r.id), R.routeLen(r)), 0) : 0) + pals.reduce((t, p) => t + (p.totalKm || 0), 0);
    return f;
  }

  // [id, category, tier, icon, title, how to earn it, progress(f) -> [value, target]]
  const L = (v, t) => [Math.min(v, t), t];
  // a town of the family road (km from London), reached from either end: the London side at a, the Lanjarón side at b
  const famAt = (f, km) => !f.fam ? [0, km] : L(Math.max(f.fam.a, (2415 - f.fam.b) * km / (2415 - km)), km);
  const DEFS = [
    ["first-weigh", "Weight", "bronze", "⚖️", "First step", "Log your first weigh-in", f => L(f.weighIns, 1)],
    ["weigh-run-7", "Weight", "silver", "📆", "A week on the scale", "Weigh in 7 days in a row", f => L(f.weighRun, 7)],
    ["weigh-run-30", "Weight", "gold", "🗓️", "Month of mornings", "Weigh in 30 days in a row", f => L(f.weighRun, 30)],
    ["scale-photo", "Weight", "bronze", "📸", "Proof on the scale", "Save a weigh-in with a photo of the scale", f => L(f.scalePhotos, 1)],
    ["lost-1", "Weight", "bronze", "🌱", "First kilo", "Your 7-day average is 1 kg below where you started", f => L(Math.max(0, f.lost), 1)],
    ["lost-3", "Weight", "bronze", "🍃", "Three down", "7-day average 3 kg below your start", f => L(Math.max(0, f.lost), 3)],
    ["lost-5", "Weight", "silver", "🌿", "Five kilos lighter", "7-day average 5 kg below your start", f => L(Math.max(0, f.lost), 5)],
    ["lost-10", "Weight", "gold", "🌳", "Ten kilos lighter", "7-day average 10 kg below your start", f => L(Math.max(0, f.lost), 10)],
    ["lost-15", "Weight", "legend", "🏔️", "Fifteen kilos", "7-day average 15 kg below your start", f => L(Math.max(0, f.lost), 15)],
    ["halfway", "Weight", "silver", "🌗", "Halfway there", "Lose half of what you set out to lose", f => f.toGoal > 0 ? L(Math.max(0, f.lost), f.toGoal / 2) : [0, 1]],
    ["goal", "Weight", "legend", "🏆", "Goal reached", "Your 7-day average reaches your goal weight", f => f.toGoal > 0 ? L(Math.max(0, f.lost), f.toGoal) : [0, 1]],
    ["bmi-25", "Weight", "gold", "💚", "Healthy range", "7-day average BMI under 25", f => f.bmi ? [f.bmi < 25 ? 1 : 0, 1] : [0, 1]],
    ["first-waist", "Body", "bronze", "📏", "Tape measure", "Log your first waist measurement", f => L(f.measures.length, 1)],
    ["waist-3", "Body", "silver", "🎯", "Belt notch", "Your waist is 3 cm smaller than your first measurement", f => L(Math.max(0, f.waistDown), 3)],
    ["waist-6", "Body", "gold", "👖", "New jeans", "Your waist is 6 cm smaller than your first measurement", f => L(Math.max(0, f.waistDown), 6)],
    ["first-photo", "Body", "bronze", "🪞", "Mirror, mirror", "Add your first progress photo", f => L(f.photos, 1)],
    ["photos-6", "Body", "silver", "🖼️", "Before and after", "Add 6 progress photos", f => L(f.photos, 6)],
    ["steps-5k", "Activity", "bronze", "👟", "5,000 steps", "Walk 5,000 steps in a day", f => L(f.maxSteps, 5000)],
    ["steps-10k", "Activity", "silver", "🥾", "10,000 steps", "Walk 10,000 steps in a day", f => L(f.maxSteps, 10000)],
    ["steps-15k", "Activity", "gold", "🚀", "15,000 steps", "Walk 15,000 steps in a day", f => L(f.maxSteps, 15000)],
    ["steps-20k", "Activity", "legend", "🦸", "20,000 steps", "Walk 20,000 steps in a day", f => L(f.maxSteps, 20000)],
    // km badges with K-Fitness's ids, so they share a row with the friend's in All of us (the user asked 2026-12-21)
    ["km-1", "Activity", "bronze", "👟", "First kilometre", "Walk your first km (all your steps added up)", f => L(f.walkedKm, 1)],
    ["km-dia-5", "Activity", "bronze", "🥾", "5 km in a day", "Walk 5 km or more in one day", f => L(f.maxDayKm, 5)],
    ["km-dia-8", "Activity", "silver", "🌄", "8 km in a day", "Walk 8 km or more in one day", f => L(f.maxDayKm, 8)],
    ["km-dia-12", "Activity", "gold", "🏔️", "12 km in a day", "Walk 12 km or more in one day", f => L(f.maxDayKm, 12)],
    ["goal-days-7", "Activity", "bronze", "✅", "On target", "Reach your step goal on 7 days", f => L(f.goalDays, 7)],
    ["goal-run-7", "Activity", "gold", "🔥", "Week on fire", "Reach your step goal 7 days in a row", f => L(f.goalRun, 7)],
    ["water-7", "Activity", "bronze", "💧", "Well watered", "Reach your water goal on 7 days", f => L(f.waterDays, 7)],
    ["tm-30min", "Activity", "bronze", "⏱️", "Half an hour", "One walk of 30 minutes or more, without stopping", f => L(f.oneLongest, 30)],
    ["tm-60min", "Activity", "silver", "⌛", "The full hour", "One walk of 60 minutes or more, without stopping", f => L(f.oneLongest, 60)],
    ["rato-90", "Activity", "gold", "🕰️", "An hour and a half", "One walk of 90 minutes or more, without stopping", f => L(f.oneLongest, 90)],   // K-Fitness's id
    ["tm-5kmh", "Activity", "silver", "⚡", "Brisk walker", "One walk of 10+ minutes at 5 km/h or more on average", f => L(f.oneFastest, 5)],
    ["tm-6kmh", "Activity", "gold", "💨", "Power walker", "One walk of 10+ minutes at 6 km/h or more on average", f => L(f.oneFastest, 6)],
    ["tm-hill", "Treadmill", "silver", "⛰️", "Hill climber", "20+ minutes at an incline of 5 or more", f => [f.tmIncline ? 1 : 0, 1]],
    ["tm-run-3", "Treadmill", "bronze", "🔥", "Three in a row", "Treadmill on 3 days in a row", f => L(f.tmRun, 3)],
    ["tm-run-7", "Treadmill", "gold", "☄️", "Seven in a row", "Treadmill on 7 days in a row", f => L(f.tmRun, 7)],
    ["food-first", "Food", "bronze", "🥗", "Food diary", "Log your first meal", f => L(f.foodDays, 1)],
    ["food-run-7", "Food", "silver", "🍽️", "Week of meals", "Log food 7 days in a row", f => L(f.foodRun, 7)],
    ["protein-1", "Food", "bronze", "💪", "Protein goal", "Reach your protein goal in a day", f => L(f.proteinDays, 1)],
    ["protein-7", "Food", "silver", "🫘", "Protein habit", "Reach your protein goal on 7 days", f => L(f.proteinDays, 7)],
    ["fiber-1", "Food", "bronze", "🌾", "Fiber goal", "Reach your fiber goal in a day", f => L(f.fiberDays, 1)],
    ["recipe", "Food", "bronze", "👩‍🍳", "Home cook", "Save your first recipe", f => L(f.recipes, 1)],
    ["favs-5", "Food", "bronze", "⭐", "Favourites", "Star 5 foods", f => L(f.favs, 5)],
    ["my-food", "Food", "bronze", "🏷️", "Label reader", "Add your own food from a label", f => L(f.myFoods, 1)],
    ["coach-1", "Habits", "bronze", "💬", "Hello, coach", "Ask the coach a question", f => L(f.chat, 1)],
    ["coach-10", "Habits", "silver", "🧠", "Good student", "Ask the coach 10 questions", f => L(f.chat, 10)],
    ["ex-first", "Exercise", "bronze", "💪", "Let's move", "Log your first session of other exercise", f => L(f.ex.sessions, 1)],
    ["squats-100", "Exercise", "bronze", "🏋️", "100 squats", "Do 100 squats in all", f => L(f.ex.squats, 100)],
    ["squats-1000", "Exercise", "gold", "🦿", "1,000 squats", "Do 1,000 squats in all", f => L(f.ex.squats, 1000)],
    ["pushups-100", "Exercise", "bronze", "💪", "100 push-ups", "Do 100 push-ups in all", f => L(f.ex.pushups, 100)],
    ["pushups-1000", "Exercise", "gold", "🦾", "1,000 push-ups", "Do 1,000 push-ups in all", f => L(f.ex.pushups, 1000)],
    ["abs-500", "Exercise", "silver", "🔥", "Iron core", "Do 500 crunches in all", f => L(f.ex.abs, 500)],
    ["plank-60", "Exercise", "bronze", "🧘", "One-minute plank", "Hold a plank for a minute", f => L(f.ex.plankMax, 60)],
    ["plank-180", "Exercise", "gold", "🪨", "Three-minute plank", "Hold a plank for three minutes", f => L(f.ex.plankMax, 180)],
    ["row-5", "Exercise", "silver", "🚣", "5 km rowed", "Row 5 km in all on the rowing machine", f => L(f.ex.rowKm, 5)],
    ["row-42", "Exercise", "gold", "🛶", "Rowed a marathon", "Row 42.2 km in all on the rowing machine", f => L(f.ex.rowKm, 42.195)],
    ["bike-100", "Exercise", "silver", "🚴", "100 km on the bike", "Ride 100 km in all on the exercise bike", f => L(f.ex.bikeKm, 100)],
    ["plank-30", "Exercise", "bronze", "⏱️", "Half-minute plank", "Hold a plank for 30 seconds", f => L(f.ex.plankMax, 30)],
    ["plank-120", "Exercise", "silver", "🧱", "Two-minute plank", "Hold a plank for two minutes", f => L(f.ex.plankMax, 120)],
    ["kinds-5", "Exercise", "bronze", "🧩", "Trying things", "Try 5 different exercises", f => L(f.kinds, 5)],
    ["kinds-all", "Exercise", "gold", "🎨", "Tried them all", "Do every exercise at least once: squats, push-ups, abs, lunges, plank and rowing", f => [f.allKinds ? 1 : 0, 1]],
    ["body-1", "Exercise", "bronze", "🧍", "Whole body", "In one week, work legs, upper body and core (squats or lunges; push-ups or rowing; abs or plank)", f => L(f.wholeBody, 1)],
    ["body-4", "Exercise", "silver", "🏋️", "Whole body, 4 weeks", "Work the whole body in 4 different weeks", f => L(f.wholeBody, 4)],
    ["body-12", "Exercise", "gold", "🦸", "Whole body, 12 weeks", "Work the whole body in 12 different weeks", f => L(f.wholeBody, 12)],
    ["record-1", "Exercise", "bronze", "📈", "New record", "Beat your own best at an exercise (more reps in a set, a longer plank, more km)", f => L(f.records, 1)],
    ["record-10", "Exercise", "silver", "🚀", "Ten records", "Beat your own best 10 times", f => L(f.records, 10)],
    ["record-30", "Exercise", "gold", "🌠", "Record breaker", "Beat your own best 30 times", f => L(f.records, 30)],
    ["aweek-2", "Activity", "bronze", "🔗", "Two good weeks", "2 weeks in a row with 3 active days or more (one short week is let off)", f => L(f.activeWeeks, 2)],
    ["aweek-4", "Activity", "silver", "⛓️", "A good month", "4 weeks in a row with 3 active days or more", f => L(f.activeWeeks, 4)],
    ["aweek-8", "Activity", "silver", "📿", "Eight good weeks", "8 weeks in a row with 3 active days or more", f => L(f.activeWeeks, 8)],
    ["aweek-12", "Activity", "gold", "🏅", "A good quarter", "12 weeks in a row with 3 active days or more", f => L(f.activeWeeks, 12)],
    ["aweek-26", "Activity", "gold", "🌗", "Half a good year", "26 weeks in a row with 3 active days or more", f => L(f.activeWeeks, 26)],
    ["aweek-52", "Activity", "legend", "🌕", "A good year", "52 weeks in a row with 3 active days or more", f => L(f.activeWeeks, 52)],
    ["who-1", "Activity", "bronze", "💚", "150 minutes", "A week with 150 minutes of exercise, the least the WHO recommends (brisk walking counts)", f => L(f.whoWeeks, 1)],
    ["who-4", "Activity", "silver", "🫀", "150 × 4", "4 weeks with 150 minutes of exercise", f => L(f.whoWeeks, 4)],
    ["who-12", "Activity", "gold", "❤️‍🔥", "150 × 12", "12 weeks with 150 minutes of exercise", f => L(f.whoWeeks, 12)],
    ["who-26", "Activity", "legend", "🩺", "150 × 26", "26 weeks with 150 minutes of exercise", f => L(f.whoWeeks, 26)],
    ["walk-3", "Activity", "bronze", "🚶", "A 3 km walk", "One walk of 3 km or more, without stopping", f => L(f.oneKm, 3)],
    ["walk-5", "Activity", "silver", "🚶‍♂️", "A 5 km walk", "One walk of 5 km or more, without stopping", f => L(f.oneKm, 5)],
    ["walk-10", "Activity", "gold", "🏃", "A 10 km walk", "One walk of 10 km or more, without stopping", f => L(f.oneKm, 10)],
    ["wweek-4", "Weight", "bronze", "📆", "Four weeks on the scale", "Weigh in at least once in 4 different weeks", f => L(f.weighWeeks, 4)],
    ["wweek-12", "Weight", "silver", "🗓️", "Twelve weeks on the scale", "Weigh in at least once in 12 different weeks", f => L(f.weighWeeks, 12)],
    ["wweek-26", "Weight", "gold", "📅", "Half a year on the scale", "Weigh in at least once in 26 different weeks", f => L(f.weighWeeks, 26)],
    ["ex-run-7", "Exercise", "gold", "📅", "Workout week", "Exercise 7 days in a row", f => L(f.ex.best, 7)],
    ["ex-days-30", "Exercise", "silver", "🗓️", "30 workout days", "Exercise on 30 different days", f => L(f.ex.days, 30)],
    ["pc-1", "Routes", "bronze", "📮", "First postcard", "Reach a stop on a route and get its postcard", f => L(f.postcards, 1)],
    ["pc-10", "Routes", "silver", "🗂️", "Postcard collector", "Collect 10 postcards from route stops", f => L(f.postcards, 10)],
    ["pc-50", "Routes", "gold", "🌍", "Globetrotter", "Collect 50 postcards from route stops", f => L(f.postcards, 50)],
    ["climb-100", "Routes", "bronze", "⛰️", "First hill", "Climb 100 m on your routes", f => L(f.climbM, 100)],
    ["climb-1000", "Routes", "silver", "🐐", "Mountain goat", "Climb 1,000 m on your routes", f => L(f.climbM, 1000)],
    ["climb-3479", "Routes", "gold", "🏔️", "As high as the Mulhacén", "Climb 3,479 m on your routes, the height of the Mulhacén", f => L(f.climbM, 3479)],
    ["climb-8849", "Routes", "legend", "🗻", "Everest", "Climb 8,849 m on your routes, the height of Everest", f => L(f.climbM, 8849)],
    ["ch-1", "Challenges", "bronze", "🎯", "Challenge accepted", "Finish a weekly challenge", f => L(f.ch.done, 1)],
    ["ch-10", "Challenges", "silver", "🎖️", "Up for anything", "Finish 10 weekly challenges", f => L(f.ch.done, 10)],
    ["ch-50", "Challenges", "gold", "🥇", "Challenge machine", "Finish 50 weekly challenges", f => L(f.ch.done, 50)],
    ["perfect-1", "Challenges", "silver", "🌟", "Perfect week", "Finish all three challenges of a week", f => L(f.ch.perfect, 1)],
    ["perfect-4", "Challenges", "gold", "💫", "Four perfect weeks", "Finish all three challenges in 4 different weeks", f => L(f.ch.perfect, 4)],
    ["perfect-12", "Challenges", "legend", "👑", "Unstoppable", "12 perfect weeks", f => L(f.ch.perfect, 12)],
    ["duel-1", "Together", "silver", "🏆", "Champion of the week", "Walk the most km of everyone you walk with in a week (Monday to Sunday)", f => L(f.ch.duelWins, 1)],
    ["duel-5", "Together", "gold", "🥊", "Five-time champion", "Win the week's duel 5 times", f => L(f.ch.duelWins, 5)],
    ["fam-dover", "Together", "bronze", "⛴️", "To the ferry", "On the family road, reach Dover (from either end)", f => famAt(f, 125)],
    ["fam-paris", "Together", "silver", "🗼", "Together in Paris", "On the family road, reach Paris (from either end)", f => famAt(f, 455)],
    ["fam-madrid", "Together", "gold", "🐻", "Together in Madrid", "On the family road, reach Madrid (from either end)", f => famAt(f, 1765)],
    // the walk between homes; same ids as K-Fitness (buzón 61), so they match by themselves
    ["road-met-1", "Together", "silver", "🫂", "Halfway hug", "Meet someone on the road between your homes", f => L(f.homes.met, 1)],
    ["road-met-3", "Together", "gold", "👨‍👩‍👧", "Three meetings", "Meet 3 people on the roads between your homes", f => L(f.homes.met, 3)],
    ["road-back-1", "Together", "gold", "🏡", "There and back", "Meet someone between your homes, then both walk back home", f => L(f.homes.back, 1)],
    ["road-long-1000", "Together", "legend", "🌍", "A long way for a hug", "Meet someone on a road of 1,000 km or more", f => f.homes.longest >= 1000 ? [1, 1] : [0, 1]],
    ["fam-home", "Together", "legend", "🤝", "You met!", "Meet on the family road: one side from London, the other from Lanjarón (2,415 km between you)", f => f.fam?.met ? [1, 1] : [Math.min(f.famKm / 2415, 0.99), 1]],
    ["both-route", "Together", "gold", "🎌", "Both at the finish", "You and someone you walk with have both finished the same route", f => [f.bothRoute ? 1 : 0, 1]],
    ["both-days-7", "Together", "silver", "👣", "Side by side", "You and someone you walk with both walk 7 days in a row, the same days", f => L(f.bothDays, 7)],
    ["pal-1", "Together", "bronze", "👫", "Walking buddies", "Walk together with someone: Settings → Walk together", f => L(f.pals, 1)],
    ["cheer-1", "Together", "bronze", "👏", "Cheerleader", "Cheer for someone you walk with", f => L(f.cheersSent, 1)],
    ["cheer-got-1", "Together", "bronze", "📣", "Fan club", "Get a cheer from someone you walk with", f => L(f.cheersGot, 1)],
    ["cheer-25", "Together", "silver", "🎉", "Number one fan", "Send 25 cheers", f => L(f.cheersSent, 25)],
    ["team-100", "Together", "silver", "🤝", "Team 100", "Walk 100 km on routes, all of you together", f => L(f.teamKm, 100)],
    ["team-500", "Together", "gold", "🌍", "Team 500", "Walk 500 km on routes, all of you together", f => L(f.teamKm, 500)],
    // secret: hidden until earned
    ["secret-double", "Secret", "gold", "✌️", "Double shift", "Two separate walks on the same day", f => [f.twoWalks ? 1 : 0, 1]],
    ["secret-night", "Secret", "gold", "🦉", "Night owl", "A treadmill walk after midnight", f => [f.tmNight ? 1 : 0, 1]],
    ["secret-early", "Secret", "silver", "🐓", "Early bird", "A treadmill walk before 7 in the morning", f => [f.tmEarly ? 1 : 0, 1]],
    ["secret-777", "Secret", "gold", "🎰", "Lucky sevens", "Exactly 7,777 steps in a day", f => [f.lucky7 ? 1 : 0, 1]],
    ["secret-palindrome", "Secret", "gold", "🔁", "Palindrome", "A day's steps read the same backwards, like 12,321", f => [f.palindrome ? 1 : 0, 1]],
    ["secret-round", "Secret", "silver", "🎯", "Bang on", "A weigh-in of an exact whole number of kilos", f => [f.roundKg ? 1 : 0, 1]],
    ["secret-xmas", "Secret", "silver", "🎄", "Christmas walk", "A walk on Christmas Day", f => [f.xmas ? 1 : 0, 1]],
    ["secret-newyear", "Secret", "silver", "🥂", "New year, new me", "Weigh in on the 1st of January", f => [f.newYear ? 1 : 0, 1]],
    ["secret-comeback", "Secret", "bronze", "🔙", "Comeback", "Weigh in again after two weeks or more away", f => [f.comeback ? 1 : 0, 1]],
    ["backup", "Habits", "bronze", "🛟", "Safe and sound", "Turn on the automatic weekly backup", f => [f.S.autoBackup ? 1 : 0, 1]],
  ];
  // milestone ladders: one badge per step, shown as a row of medals (ids kept from earlier versions where they existed)
  const K = n => n >= 1e6 ? +(n / 1e6).toFixed(1) + "M" : n >= 1000 ? +(n / 1000).toFixed(1) + "K" : String(n);
  const LADDERS = [
    { key: "steps", title: "Total steps", icon: "👣", unit: "steps", fmt: v => Math.round(v).toLocaleString(), val: f => f.totalSteps,
      steps: [["total-10k", 1e4, "bronze"], ["total-50k", 5e4, "bronze"], ["steps-100k", 1e5, "silver"], ["total-250k", 2.5e5, "silver"], ["steps-500k", 5e5, "gold"], ["steps-1m", 1e6, "gold"], ["total-2500k", 2.5e6, "legend"], ["total-5m", 5e6, "legend"]], label: K },
    { key: "walked", title: "Distance walked (from your steps)", icon: "🧭", unit: "km", fmt: v => Math.round(v).toLocaleString() + " km", val: f => f.walkedKm,
      steps: [["walked-10", 10, "bronze"], ["walked-50", 50, "bronze"], ["walked-100", 100, "silver"], ["walked-250", 250, "silver"], ["walked-500", 500, "gold"], ["walked-1000", 1000, "legend"]], label: v => v + " km" },
    { key: "tmkm", title: "Treadmill distance", icon: "🛤️", unit: "km", fmt: v => (+v).toFixed(1) + " km", val: f => f.tmKm, need: f => f.S.treadmillOn !== false || f.tmCount,
      steps: [["tm-10km", 10, "bronze"], ["tm-42", 42.2, "silver"], ["tm-100", 100, "gold"], ["tm-250", 250, "gold"], ["tm-500", 500, "legend"], ["tm-1000", 1000, "legend"]], label: v => v + " km" },
    { key: "tmn", title: "Treadmill sessions", icon: "🚶", unit: "sessions", fmt: v => String(v), val: f => f.tmCount, need: f => f.S.treadmillOn !== false || f.tmCount,
      steps: [["tm-first", 1, "bronze"], ["tm-10", 10, "silver"], ["tm-50", 50, "gold"], ["tm-100s", 100, "legend"]], label: String },
    { key: "active", title: "Active days (exercise, a treadmill walk or your step goal)", icon: "⚡", unit: "days", fmt: v => String(v), val: f => f.activeDays,
      steps: [["active-5", 5, "bronze"], ["active-20", 20, "bronze"], ["active-50", 50, "silver"], ["active-100", 100, "gold"], ["active-250", 250, "legend"]], label: String },
    { key: "exn", title: "Exercises done", icon: "💪", unit: "exercises", fmt: v => String(v), val: f => f.exSessions,
      steps: [["exn-1", 1, "bronze"], ["exn-25", 25, "silver"], ["exn-100", 100, "gold"], ["exn-300", 300, "legend"]], label: String },
    { key: "reps", title: "Repetitions", icon: "🔁", unit: "reps", fmt: v => Math.round(v).toLocaleString(), val: f => f.reps,
      steps: [["reps-500", 500, "bronze"], ["reps-2000", 2000, "silver"], ["reps-10000", 10000, "gold"]], label: K },
    { key: "weigh", title: "Weigh-ins", icon: "⚖️", unit: "weigh-ins", fmt: v => String(v), val: f => f.weighIns,
      steps: [["weigh-10", 10, "bronze"], ["weigh-50", 50, "silver"], ["weigh-100", 100, "gold"], ["weigh-250", 250, "gold"], ["weigh-365", 365, "legend"]], label: String },
    { key: "food", title: "Days with food logged", icon: "🥗", unit: "days", fmt: v => String(v), val: f => f.foodDays,
      steps: [["food-7d", 7, "bronze"], ["food-30", 30, "silver"], ["food-100", 100, "gold"], ["food-365", 365, "legend"]], label: String },
  ];
  const ladderDefs = () => LADDERS.filter(l => FOOD_ON || l.key !== "food").flatMap(l => l.steps.map(([id, target, tier]) =>
    [id, "Milestones", tier, l.icon, l.unit === "km" ? l.label(target) : `${l.label(target)} ${target === 1 ? l.unit.replace(/s$/, "") : l.unit}${l.key === "steps" ? " in total" : ""}`, `${l.title}: reach ${l.fmt(target)}`, f => L(l.val(f), target), l.key]));

  // one achievement per virtual route finished
  // where in the app each achievement is earned
  const WHERE = { Weight: "weight", Body: "body", Activity: "activity:steps", Treadmill: "activity:treadmill", Routes: "activity:steps", Food: "diary", Milestones: "activity:steps", Together: "activity:steps", Exercise: "activity:exercise", Challenges: "today" };
  const goTo = a => ({ "favs-5": "foods", "my-food": "foods", "backup": "settings", "coach-1": "coach", "coach-10": "coach", "pal-1": "settings" })[a.id] || WHERE[a.cat];

  function routeDefs() {
    const R = window.TREADMILL; if (!R) return [];
    return R.ROUTES.map(r => [`route-${r.id}`, "Routes", r.custom || r.group.startsWith("Near") ? "gold" : "legend", r.end, r.name, `Walk all of ${r.name} (${r.stops[0][0]} → ${r.stops[r.stops.length - 1][0]}, ${R.routeLen(r)} km), with your steps or on the treadmill`, f => L(Math.min(f?.routeKm?.[r.id] ?? R.kmOn(r.id), R.routeLen(r)), R.routeLen(r))]);
  }
  const all = () => [...ladderDefs(), ...DEFS, ...routeDefs()].map(([id, cat, tier, icon, title, how, prog, ladder]) => ({ id, cat, tier, icon, title, how, prog, ladder }))
    .filter(a => FOOD_ON || (a.cat !== "Food" && a.ladder !== "food"))   // food badges only while the Food section is on
    .filter(a => !GONE(a) || (DATA.achievements || []).some(x => x.id === a.id));   // badges for what was taken out stay only if earned
  // taken out on 2026-12-19 (the user asked): the treadmill, the Body tab (measurements, progress photos) and water
  // badges for what was taken out (treadmill, body, water 2026-12-19; food and the coach too): shown only if earned
  const GONE = a => /^fam-/.test(a.id) || a.cat === "Treadmill" || a.cat === "Body" || a.cat === "Food" || /^coach-/.test(a.id) || a.id === "water-7" || a.id === "bike-100" || ["tmkm", "tmn", "food"].includes(a.ladder);

  /* ---------- checking ---------- */
  let checking = false, queue = [], showing = false;
  // ↺ one reset of the badges (settings.achStart; 2026-12-20, the user asked: the competition starts on Monday 21 Dec, one reset
  // and that's it, no seasons): badges count only what's done from that day. The data before stays; the badges earned before are kept in achievementsBefore.
  // Weight counts from the 7-day average just before the start; cheers from the counts at the start (settings.achBase).
  function resetFacts() {
    const st = DATA.settings.achStart;
    if (!st) return facts(DATA);
    const real = DATA, T = typeof trendSeries === "function" ? trendSeries() : [], before = T.filter(x => x.date < st).pop();
    const since = (L, k = "date") => (L || []).filter(x => String(x[k] || "") >= st), base = real.settings.achBase || {};
    const SD = { ...real, entries: since(real.entries), activity: since(real.activity), treadmill: since(real.treadmill), workouts: since(real.workouts),
      measures: since(real.measures), diary: since(real.diary), progress: since(real.progress), routeMoves: since(real.routeMoves),
      challenges: since(real.challenges, "week"), sickDays: (real.sickDays || []).filter(d => d >= st),
      settings: { ...real.settings, startWeight: before ? +before.v.toFixed(1) : real.settings.startWeight, startDate: st },
      coop: real.coop && { ...real.coop, sentCheers: Math.max(0, (real.coop.sentCheers || 0) - (base.sent || 0)), gotCheers: Math.max(0, (real.coop.gotCheers || 0) - (base.got || 0)) } };
    DATA = SD;   // the helpers (routes, exercise, challenges, streak…) read DATA: give them the data since the reset
    try { const f = facts(SD); f.chat = 0; return f; } finally { DATA = real; }   // the coach was taken out: no chat badge
  }
  async function check() {
    if (checking || !DATA?.settings) return;
    checking = true;
    try {
      if (DATA.settings.achStart && new Date().toLocaleDateString("en-CA") < DATA.settings.achStart) return;   // before the reset day: nothing yet
      const f = resetFacts(), have = new Set((DATA.achievements || []).map(a => a.id));
      const earned = all().filter(a => { const [v, t] = a.prog(f); return t > 0 && v >= t; }).map(a => a.id).filter(id => !have.has(id));
      if (!earned.length) return;
      const first = !(DATA.achievements || []).length && !localStorage.getItem("achSeen");
      localStorage.setItem("achSeen", "1");
      DATA = await api("POST", "/api/achievements", { ids: earned });
      render();
      const defs = all();
      if (first && earned.length > 3) pop({ icon: "🏆", title: `${earned.length} achievements unlocked`, how: "for everything you've done so far. Open the Achievements tab to see them all.", tier: "gold" });
      else {
        // secrets first; with many at once, a few pop-ups and then one for the rest
        const list = earned.map(id => defs.find(a => a.id === id)).sort((x, y) => (y.cat === "Secret") - (x.cat === "Secret"));
        const showN = list.length > 4 ? 3 : list.length;
        queue.push(...list.slice(0, showN));
        if (list.length > showN) queue.push({ icon: "🏆", tier: "gold", title: `+${list.length - showN} more achievements`, how: "Open the Achievements tab to see them all." });
        next();
      }
    } catch {} finally { checking = false; }
  }

  /* ---------- the pop-up, like in a game ---------- */
  function chime() {
    if (DATA.settings.achievementSound === false) return;
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)(), t = ac.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((fq, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = "triangle"; o.frequency.value = fq;
        g.gain.setValueAtTime(0, t + i * 0.09); g.gain.linearRampToValueAtTime(0.12, t + i * 0.09 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.5);
        o.connect(g).connect(ac.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.55);
      });
      setTimeout(() => ac.close(), 1500);
    } catch {}
  }
  function pop(a) {
    showing = true;
    const el = document.createElement("div");
    el.className = `ach-pop tier-${a.tier}`; el.setAttribute("role", "status");
    el.innerHTML = `<div class="ach-pop-ico">${a.icon}</div><div><div class="ach-pop-k">${a.cat === "Secret" ? "🤫 Secret achievement" : "🏆 Achievement unlocked"}${TIER[a.tier] ? ` · ${TIER[a.tier].label} +${TIER[a.tier].pts}` : ""}</div><div class="ach-pop-t">${esc(a.title)}</div><div class="ach-pop-d">${esc(a.how)}</div></div>`;
    el.onclick = () => { showTab("achievements"); el.remove(); };
    document.body.appendChild(el);
    chime();
    requestAnimationFrame(() => el.classList.add("in"));
    setTimeout(() => { el.classList.remove("in"); el.classList.add("out"); setTimeout(() => { el.remove(); showing = false; next(); }, 500); }, 4200);
  }
  function next() { if (showing || !queue.length) return; pop(queue.shift()); }

  /* ---------- the tab ---------- */
  let filter = "all";
  // 👥 like Steam: see the badges of the people you walk with: Mine | each person | All of us.
  // Online friends: the badges they share (📋 share, "achievements"); people on this PC: straight from their data (only here).
  let whose = "me", home = null, homeAt = 0;
  async function loadHome() {
    if (!desktop?.personData || Date.now() - homeAt < 30e3) return;
    homeAt = Date.now();
    const list = [];
    for (const p of (window.PEOPLE || []).filter(p => p.id !== window.PROFILE_ID)) {
      try { const d = await desktop.personData(p.id); if (d?.settings?.setupDone) list.push({ key: "p:" + p.id, name: (d.settings.name || p.name || "").trim().split(/\s+/)[0], icon: d.settings.walkerIcon || p.icon || "🚶", got: (d.achievements || []).map(a => ({ id: a.id, date: a.date })) }); } catch {}
    }
    home = list; render();
  }
  function others() {
    const via = DATA.coop?.via || {};
    const online = (window.COOP?.friends() || []).filter(f => via[f.id] !== "home" && (f.share?.achievements?.length || f.share?.goalsProgress?.length))
      .map(f => ({ key: "f:" + f.id, name: f.name || "Your friend", icon: f.icon || "🚶", photo: f.photo || "", got: f.share.achievements, prog: f.share.goalsProgress || [] }));
    return [...online, ...(home || [])];
  }
  // Badges a friend's app doesn't have (total steps, 5 km in a day), worked out for All of us from the days they share, counted
  // from the reset like ours (2026-12-22, the user asked). Kept in localStorage: only their last 120 days are here.
  function workedOut(p) {
    if (!p.key.startsWith("f:")) return [];
    const id = p.key.slice(2), from = DATA.settings.achStart || "", days = new Map(), store = "achOut:" + id;
    for (const [date, steps, km] of DATA.coop?.dayLog?.[id] || []) days.set(date, { steps, km });
    for (const x of DATA.coop?.friends?.[id]?.days || []) days.set(x.date, x);
    let kept = {}; try { kept = JSON.parse(localStorage.getItem(store) || "{}") || {}; } catch {}
    const before = JSON.stringify(kept), ladder = LADDERS.find(l => l.key === "steps").steps; let total = 0;
    for (const [date, x] of [...days].filter(([d]) => d >= from).sort((a, b) => a[0].localeCompare(b[0]))) {
      total += x.steps || 0;
      for (const [b, n] of ladder) if (total >= n) kept[b] ||= date;
      if (x.km >= 5) kept["km-dia-5"] ||= date;
    }
    if (JSON.stringify(kept) !== before) localStorage.setItem(store, JSON.stringify(kept));
    const got = new Set((p.got || []).map(g => g.id));
    return Object.entries(kept).filter(([b]) => !got.has(b)).map(([b, date]) => ({ id: b, date }));
  }
  function whoBar(P) {
    if (!P.length) return "";
    const b = (k, l, notr) => `<button data-who="${esc(k)}" class="${whose === k ? "on" : ""}" ${notr ? "data-notr" : ""}>${l}</button>`;
    return `<div class="seg ach-who" id="achWho">${b("me", esc(tr("Mine")))}${P.map(p => b(p.key, `${esc(p.icon)} ${esc(p.name)}`, true)).join("")}${b("all", esc(tr("All of us")))}</div>`;
  }
  const tr = s => window.tr ? window.tr(s) : s;
  // 🎯 the badges they're working on (their share.goalsProgress), closest first, with a bar
  function progHtml(p, def, mine) {
    const L = (p.prog || []).slice().sort((a, b) => b.value / b.goal - a.value / a.goal);
    if (!L.length) return "";
    const n = v => window.COOP_NUM ? window.COOP_NUM(v) : String(v);
    return `<h3 style="margin:18px 0 8px">${esc(tr("🎯 On the way"))}</h3><div class="ach-grid">${L.map(g => {
      const a = def.get(g.id), pct = Math.min(100, g.value / g.goal * 100);
      return `<div class="ach ${a ? "tier-" + a.tier : ""}" title="${esc(a?.how || g.desc || "")}"><div class="ach-ico" aria-hidden="true" style="opacity:.55">${esc(a?.icon || g.icon || "🏅")}</div>
        <div class="ach-txt"><b ${a ? "" : "data-notr"}>${esc(a ? a.title : g.title || g.id)}</b>${a ? `<span>${esc(a.how)}</span>` : g.desc ? `<span data-notr>${esc(g.desc)}</span>` : ""}
          <span class="bar"><span style="width:${pct}%"></span></span>
          <span class="ach-date">${esc(n(g.value))} / ${esc(n(g.goal))}${g.unit ? ` <span data-notr>${esc(g.unit)}</span>` : ""}${a ? ` · ${mine.has(g.id) ? esc(tr("You have it ✓")) : esc(tr("You: not yet"))}` : ""}</span></div></div>`;
    }).join("")}</div>`;
  }
  function renderOthers(P) {
    const A = all(), def = new Map(A.map(a => [a.id, a])), mine = new Map((DATA.achievements || []).map(a => [a.id, a.date]));
    const me = { key: "me", name: tr("You"), icon: DATA.settings.walkerIcon || "🚶", got: (DATA.achievements || []) };
    const info = g => { const a = def.get(g.id); return a ? { icon: a.icon, title: a.title, how: a.how, tier: a.tier, ours: true } : { icon: g.icon || "🏅", title: g.title || g.id, how: g.desc || "", tier: "", ours: false }; };   // desc: what it is, when their app sends it
    if (whose !== "all") {
      const p = P.find(x => x.key === whose); if (!p) { whose = "me"; return render(); }
      const list = [...p.got].sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const both = list.filter(g => mine.has(g.id)).length;
      root.innerHTML = `${whoBar(P)}
        <section class="card ach-head"><div class="ach-level"><div class="ach-lv" style="font-size:26px">${p.photo ? `<span class="co-ava" style="width:96px;height:96px;border:0"><img class="ava-img" src="${esc(p.photo)}" alt=""></span>` : esc(p.icon)}</div></div>
          <div style="flex:1;min-width:220px"><h2 style="margin:0 0 4px" data-notr>${esc(p.name)}</h2>
          <div>${esc(tr("{} badges").replace("{}", new Set(list.map(g => g.kf || g.id)).size))} · ${esc(tr("{} you have too").replace("{}", both))}</div>
          ${p.key.startsWith("p:") ? `<div class="muted" style="font-size:12.5px;margin-top:4px">${esc(tr("On this PC: only you see this."))}</div>` : ""}</div></section>
        <div class="ach-grid">${list.map(g => {
          const a = info(g);
          return `<div class="ach on ${a.tier ? "tier-" + a.tier : ""}" title="${esc(a.how)}"><div class="ach-ico" aria-hidden="true">${esc(a.icon)}</div>
            <div class="ach-txt"><b ${a.ours ? "" : "data-notr"}>${esc(a.title)}</b>${a.how ? `<span>${esc(a.how)}</span>` : `<span class="muted">${esc(tr("A badge from their app"))}</span>`}
            <span class="ach-date">✓ ${g.date ? fmtDate(g.date) : ""}${a.ours ? ` · ${mine.has(g.id) ? esc(tr("You too ✓")) : esc(tr("You: not yet"))}` : ""}</span></div></div>`;
        }).join("") || `<p class="muted">${esc(tr("No badges shared yet."))}</p>`}</div>${progHtml(p, def, mine)}`;
      return;
    }
    // All of us: a row per badge anyone has, a column per person
    const ppl = [me, ...P], rows = new Map();
    for (const [i, p] of ppl.entries()) for (const g of [...(p.got || []), ...workedOut(p)]) { const r = rows.get(g.id) || { g, has: [] }; r.has[i] = g.date || "✓"; rows.set(g.id, r); }
    const R = [...rows.values()].sort((a, b) => b.has.filter(Boolean).length - a.has.filter(Boolean).length || String(b.has.find(Boolean)).localeCompare(String(a.has.find(Boolean))));
    // badges everyone has are hidden at first (2026-12-22, the user asked); the button shows them, remembered
    const everyone = R.filter(r => ppl.every((p, i) => r.has[i])), hide = localStorage.getItem("achEveryone") !== "show", shownR = hide ? R.filter(r => !everyone.includes(r)) : R;
    root.innerHTML = `${whoBar(P)}
      <section class="card">${everyone.length ? `<div style="display:flex;justify-content:flex-end;margin-bottom:8px"><button type="button" data-everyone>${hide ? `👁 Show the ${everyone.length} everyone has` : `🙈 Hide the ${everyone.length} everyone has`}</button></div>` : ""}
      ${shownR.length ? "" : `<p class="muted">Everyone has all of these badges.</p>`}<table class="ach-cmp"><thead><tr><th></th>${ppl.map(p => `<th data-notr>${esc(p.icon)}<br>${esc(p.name)}<br><span class="muted">${new Set(p.got.map(g => g.kf || g.id)).size}</span></th>`).join("")}</tr></thead>
      <tbody>${shownR.map(r => { const a = info(r.g); return `<tr title="${esc(a.how)}"><td><span aria-hidden="true">${esc(a.icon)}</span> <span ${a.ours ? "" : "data-notr"}>${esc(a.title)}</span></td>${ppl.map((p, i) => `<td class="${r.has[i] ? "on" : ""}">${r.has[i] ? `✓<br><span class="muted">${r.has[i] === "✓" ? "" : fmtDate(r.has[i])}</span>` : "·"}</td>`).join("")}</tr>`; }).join("")}</tbody></table></section>`;
  }
  function render() {
    if (!root || root.hidden || !DATA?.settings) return;
    loadHome();
    const P = others();
    if (whose !== "me" && P.length) return renderOthers(P);
    whose = "me";
    const f = resetFacts(), got = new Map((DATA.achievements || []).map(a => [a.id, a.date])), A = all();
    const pts = A.filter(a => got.has(a.id)).reduce((t, a) => t + TIER[a.tier].pts, 0);
    const secrets = A.filter(a => a.cat === "Secret"), found = secrets.filter(a => got.has(a.id)).length, open = A.filter(a => a.cat !== "Secret");
    const level = Math.floor(Math.sqrt(pts / 20)) + 1, lo = 20 * (level - 1) ** 2, hi = 20 * level ** 2;
    const cats = [...new Set(A.map(a => a.cat))];
    const shown = A.filter(a => !a.ladder && (filter === "all" || (filter === "got" ? got.has(a.id) : filter === "todo" ? !got.has(a.id) : a.cat === filter)));
    const showLadders = ["all", "Milestones"].includes(filter);
    // nearly there first among the locked ones
    const pct = a => { const [v, t] = a.prog(f); return t ? v / t : 0; };
    const lockedSecret = a => a.cat === "Secret" && !got.has(a.id);
    shown.sort((a, b) => (lockedSecret(a) - lockedSecret(b)) || (got.has(b.id) - got.has(a.id)) || (got.has(a.id) ? (got.get(b.id) || "").localeCompare(got.get(a.id) || "") : pct(b) - pct(a)));
    root.innerHTML = `${whoBar(P)}
      <section class="card ach-head">
        <div class="ach-level"><div class="ach-lv">${level}</div><div class="muted" style="font-size:12px">level</div></div>
        <div style="flex:1;min-width:220px">
          <h2 style="margin:0 0 4px">Achievements</h2>
          <div><b>${open.filter(a => got.has(a.id)).length}</b> of ${open.length} unlocked · <b>${pts}</b> points · 🤫 ${found} of ${secrets.length} secrets found</div>
          <div class="bar" style="height:10px;margin-top:8px"><div style="width:${(pts - lo) / (hi - lo) * 100}%;background:linear-gradient(90deg,var(--series-1),var(--series-2))"></div></div>
          <div class="muted" style="font-size:12.5px;margin-top:4px">${hi - pts} points to level ${level + 1}</div>
        </div>
        <label class="check" style="align-self:flex-start"><input type="checkbox" id="achSound" ${DATA.settings.achievementSound === false ? "" : "checked"}> Sound</label>
      </section>
      ${window.CHALLENGES?.cardHtml() || ""}
      <div class="seg ach-filter" id="achFilter">${[["all", "All"], ["got", "Unlocked"], ["todo", "Still to do"], ...cats.map(c => [c, c])].map(([k, l]) => `<button data-f="${esc(k)}" class="${filter === k ? "on" : ""}">${esc(l)}</button>`).join("")}</div>
      ${showLadders ? `<section class="card ach-ladders"><h2>🎖️ Milestones</h2>${LADDERS.filter(l => (!l.need || l.need(f)) && (FOOD_ON || l.key !== "food")).map(l => {
        const v = l.val(f), nextStep = l.steps.find(([, t]) => v < t), prevT = [...l.steps].reverse().find(([, t]) => v >= t)?.[1] || 0;
        const p = nextStep ? (v - prevT) / (nextStep[1] - prevT) : 1;
        return `<div class="lad"><div class="lad-head"><span class="lad-ico" aria-hidden="true">${l.icon}</span><b>${esc(l.title)}</b><span class="muted">${l.fmt(v)}${nextStep ? ` · next: ${l.label(nextStep[1])}` : " · all done! 🎉"}</span></div>
          <div class="lad-row">${l.steps.map(([id, t, tier], i) => {
            const on = got.has(id) || v >= t, isNext = nextStep && nextStep[0] === id;
            return `${i ? `<span class="lad-link ${on ? "on" : ""}">${isNext ? `<span style="width:${Math.max(0, Math.min(1, p)) * 100}%"></span>` : ""}</span>` : ""}<span class="lad-medal tier-${tier} ${on ? "on" : ""} ${isNext ? "next" : ""}" title="${esc(l.fmt(t))}${got.has(id) ? " · " + fmtDate(got.get(id)) : ""}"><span>${esc(l.label(t))}</span></span>`;
          }).join("")}</div></div>`;
      }).join("")}</section>` : ""}
      <div class="ach-grid">${shown.map(a => {
        const on = got.has(a.id), [v, t] = a.prog(f), p = t ? Math.min(1, v / t) : 0;
        if (a.cat === "Secret" && !on) return `<div class="ach ach-secret" title="A secret achievement"><div class="ach-ico" aria-hidden="true">🔒</div><div class="ach-txt"><b>???</b><span>Secret achievement. Keep going: it shows itself when you earn it.</span><span class="ach-date">${TIER[a.tier].label}</span></div></div>`;
        const show = x => x >= 1000 ? Math.round(x).toLocaleString() : +(+x).toFixed(1);
        return `<div class="ach ${on ? "on" : ""} tier-${a.tier}" title="${esc(a.how)}">
          <div class="ach-ico" aria-hidden="true">${a.icon}</div>
          <div class="ach-txt"><b>${esc(a.title)}</b><span>${esc(a.how)}</span>
            ${on ? `<span class="ach-date">✓ ${fmtDate(got.get(a.id))} · ${TIER[a.tier].label}</span>` : `<span class="bar"><span style="width:${p * 100}%"></span></span><span class="ach-date">${t > 1 ? `${show(v)} / ${show(t)}` : "Not yet"} · ${TIER[a.tier].label}${goTo(a) ? ` · <a href="#" class="ach-go" data-goto="${goTo(a)}">Go there →</a>` : ""}</span>`}
          </div></div>`;
      }).join("") || `<p class="muted">Nothing here yet.</p>`}</div>`;
  }
  root?.addEventListener("click", ev => {
    if (ev.target.closest("[data-everyone]")) { localStorage.setItem("achEveryone", localStorage.getItem("achEveryone") === "show" ? "hide" : "show"); render(); return; }
    const w = ev.target.closest("[data-who]"); if (w) { whose = w.dataset.who; render(); return; }
    const b = ev.target.closest("[data-f]"); if (b) { filter = b.dataset.f; render(); }
  });
  root?.addEventListener("change", async ev => {
    if (ev.target.id !== "achSound") return;
    try { DATA = await api("PUT", "/api/settings", { achievementSound: ev.target.checked }); if (ev.target.checked) chime(); } catch (err) { toast(err.message); }
  });

  window.renderAchievements = render;
  // the locked achievement you're closest to (not secret ones), for the Today tab
  // 🎮 the game screen (hud.js): your level and points, worked out like the Achievements tab
  window.ACH_LEVEL = () => {
    const got = new Set((DATA?.achievements || []).map(a => a.id));
    const pts = all().filter(a => got.has(a.id)).reduce((t, a) => t + TIER[a.tier].pts, 0);
    const level = Math.floor(Math.sqrt(pts / 20)) + 1;
    return { pts, level, lo: 20 * (level - 1) ** 2, hi: 20 * level ** 2, badges: got.size };
  };
  window.ACH_NEXT = () => {
    if (!DATA?.settings) return null;
    const f = resetFacts(), got = new Set((DATA.achievements || []).map(a => a.id));
    let best = null, bp = -1;
    const A = all();
    for (const a of A) {
      if (got.has(a.id) || a.cat === "Secret") continue;
      const lad = a.ladder && LADDERS.find(l => l.key === a.ladder);
      if (lad?.need && !lad.need(f)) continue;
      const [v, t] = a.prog(f); if (!(t > 0) || v >= t) continue;
      if (lad && A.some(b => b.ladder === a.ladder && !got.has(b.id) && b.prog(f)[1] < t)) continue;   // only the next step of a ladder
      if (v / t > bp) { bp = v / t; best = { ...a, v, t, pct: v / t, go: goTo(a) }; }
    }
    return best;
  };
  // 🎯 badges not earned yet and how far along, for the card's share.goalsProgress (agreed with K-Fitness 2026-12-16):
  // no secret ones, nothing about weight, BMI or waist (Weight and Body), only the next step of a ladder, at most 200
  window.ACH_PROGRESS = () => {
    if (!DATA?.settings) return [];
    const f = resetFacts(), got = new Set((DATA.achievements || []).map(a => a.id)), A = all(), out = [];
    for (const a of A) {
      if (got.has(a.id) || ["Secret", "Weight", "Body"].includes(a.cat)) continue;
      const lad = a.ladder && LADDERS.find(l => l.key === a.ladder);
      if (lad?.need && !lad.need(f)) continue;
      let v, t; try { [v, t] = a.prog(f); } catch { continue; }
      if (!(t > 0) || !(v >= 0) || v >= t) continue;
      if (lad && A.some(b => b.ladder === a.ladder && !got.has(b.id) && b.prog(f)[1] < t)) continue;
      out.push({ id: a.id, title: tr(a.title), icon: a.icon, value: +(+v).toFixed(2), goal: +(+t).toFixed(2), pct: v / t, ...(typeof a.how === "string" && a.how ? { desc: tr(a.how).slice(0, 300) } : {}) });
    }
    return out.sort((x, y) => y.pct - x.pct).slice(0, 200).map(({ pct, ...g }) => g);
  };
  // one badge's icon and title (the co-op card shows the latest one to the others)
  window.ACH_INFO = id => { const a = all().find(x => x.id === id); return a && { icon: a.icon, title: a.title, how: a.how, pts: TIER[a.tier]?.pts || 0 }; };   // pts: what it adds to points (and to the 🛒 shop)
  // check after every change of data (refresh calls this), once the foods are loaded for the food ones
  // 👥 the badges another person on this PC has earned and not got yet, from their data (DATA swapped, like their card).
  // Steps typed for the other person from one person's profile never earned her a badge: check() only runs for the open profile (2026-12-21).
  window.ACH_EARNED_FOR = d => {
    if (!d?.settings?.setupDone || d.settings.achStart && new Date().toLocaleDateString("en-CA") < d.settings.achStart) return [];
    const keep = DATA;
    try {
      DATA = d; window.DATA_OF_OTHER = true;
      const f = resetFacts(), have = new Set((d.achievements || []).map(a => a.id));
      return all().filter(a => { const [v, t] = a.prog(f); return t > 0 && v >= t; }).map(a => a.id).filter(id => !have.has(id));
    } catch (e) { console.warn("badges for", d.settings.name, e); return []; }
    finally { DATA = keep; window.DATA_OF_OTHER = false; }
  };
  window.checkAchievements = () => { const go = () => setTimeout(check, 600); window.NUTRITION ? NUTRITION.loadFoods().then(go, go) : go(); };
  window.checkAchievements();
})();
