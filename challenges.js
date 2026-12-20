// 🎯 Weekly challenges: three every Monday, picked for you from what you did the 4 weeks before
// (a step goal a bit above your usual, weigh-ins, other exercise; water and the treadmill were taken out 2026-12-19).
// The week's three are saved when first shown (DATA.challenges: { week, list: [{ id, t, g }], done: [id], duel }),
// so they don't change as you log; finishing one is saved too, so its badge stays.
// Shown on Today and on the Achievements tab. Badges in achievements.js (category "Challenges").
// Uses helpers from index.html: api, refresh, toast, esc, DATA; WALK from walk.js.
(() => {
  const DAY = 864e5;
  const iso = d => d.toLocaleDateString("en-CA");
  const n0 = v => Math.round(v).toLocaleString();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // the English with its values filled in, then translated as a whole (i18n.js matches the {} patterns)
  const say = (s, ...v) => { let t = s; for (const x of v) t = t.replace("{}", x); return tr(t); };
  const mondayOf = (d = new Date()) => iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7));
  const addDays = (ds, n) => { const d = new Date(ds + "T12:00"); d.setDate(d.getDate() + n); return iso(d); };
  const daysOf = week => Array.from({ length: 7 }, (_, i) => addDays(week, i));

  // what a week looked like: steps per day, weigh-in days, water, other exercise, treadmill
  function weekStats(D, week) {
    const days = new Set(daysOf(week)), S = D.settings, A = WALK.activity(D).filter(a => days.has(a.date));
    const steps = daysOf(week).map(d => A.find(a => a.date === d)?.steps || 0);
    let run = 0, bestRun = 0;
    for (const s of steps) { run = S.stepGoal && s >= S.stepGoal ? run + 1 : 0; bestRun = Math.max(bestRun, run); }
    return {
      steps, total: steps.reduce((t, s) => t + s, 0), best: Math.max(...steps),
      goalDays: S.stepGoal ? steps.filter(s => s >= S.stepGoal).length : 0, goalRun: bestRun,
      weighDays: new Set(D.entries.filter(e => days.has(e.date)).map(e => e.date)).size,
      waterDays: S.waterGoal ? A.filter(a => (a.water || 0) >= S.waterGoal).length : 0, waterAny: A.some(a => a.water),
      exDays: new Set((D.workouts || []).filter(w => days.has(w.date)).map(w => w.date)).size,
      tm: (D.treadmill || []).filter(t => days.has(t.date)).length,
    };
  }
  // the 4 weeks before: what's usual for you
  function usual(D, week) {
    const W = [1, 2, 3, 4].map(i => weekStats(D, addDays(week, -7 * i))), avg = k => W.reduce((t, w) => t + w[k], 0) / W.length;
    return { total: avg("total"), goalDays: avg("goalDays"), weighs: W.some(w => w.weighDays), water: W.some(w => w.waterAny), ex: avg("exDays"), exAny: W.some(w => w.exDays),
      tm: avg("tm"), lastBest: W[0].best, steps: W.some(w => w.total) };
  }

  // the kinds of challenge: when it fits you, its target, its text, how far you are (from weekStats)
  const STEPS = new Set(["goal-days", "week-steps", "beat-best", "goal-run"]);
  const KINDS = {
    "goal-days": { icon: "🎯", fits: (u, S) => u.steps && S.stepGoal, make: (u, S) => ({ t: clamp(Math.round(u.goalDays) + 1, 2, 6), g: S.stepGoal }),
      text: c => say("Reach {} steps on {} days", n0(c.g), c.t), value: (w, c) => w.steps.filter(s => s >= c.g).length },
    "week-steps": { icon: "👟", fits: u => u.total > 0, make: u => ({ t: Math.max(20000, Math.round(u.total * 1.1 / 1000) * 1000) }),
      text: c => say("Walk {} steps this week", n0(c.t)), value: w => w.total, big: true },
    "beat-best": { icon: "🚀", fits: u => u.lastBest > 0, make: u => ({ t: u.lastBest + 1 }),
      text: c => say("Beat your best day of last week: {} steps or more", n0(c.t)), value: w => w.best, big: true },
    "goal-run": { icon: "🔥", fits: (u, S) => u.steps && S.stepGoal, make: (u, S) => ({ t: 3, g: S.stepGoal }),
      text: c => say("Reach {} steps 3 days in a row", n0(c.g)), value: (w, c) => { let r = 0, b = 0; for (const s of w.steps) { r = s >= c.g ? r + 1 : 0; b = Math.max(b, r); } return b; } },
    weigh: { icon: "⚖️", fits: u => u.weighs, make: () => ({ t: 3 }),
      text: c => say("Weigh yourself on {} days", c.t), value: w => w.weighDays },
    water: { icon: "💧", fits: () => false,   // water was taken out (2026-12-19)
      make: (u, S) => ({ t: 4, g: S.waterGoal }),
      text: c => say("Drink {} glasses of water on {} days", c.g, c.t), value: w => w.waterDays },
    exercise: { icon: "💪", fits: () => true, make: u => ({ t: u.exAny ? clamp(Math.round(u.ex) + 1, 2, 5) : 1 }),
      text: c => c.t === 1 ? say("Try some other exercise once: squats, push-ups, a plank…") : say("Do other exercise on {} days", c.t), value: w => w.exDays },
    treadmill: { icon: "🚶", fits: (u, S) => S.treadmillOn !== false && u.tm > 0, make: u => ({ t: clamp(Math.round(u.tm) + 1, 2, 6) }),
      text: c => say("{} treadmill sessions this week", c.t), value: w => w.tm },
  };

  // the same three for everyone on the same week and data: a shuffle seeded by the week
  function pick(D, week) {
    const S = D.settings, u = usual(D, week);
    let seed = [...week].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
    const ids = Object.keys(KINDS).filter(k => KINDS[k].fits(u, S)).map(k => [rnd(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const out = [];
    for (const k of ids) { if (out.length >= 3) break; if (STEPS.has(k) && out.filter(o => STEPS.has(o.id)).length >= 2) continue; out.push({ id: k, ...KINDS[k].make(u, S) }); }
    return out;
  }

  const rec = week => (DATA.challenges || []).find(c => c.week === week);
  function progress(c, week) {
    const k = KINDS[c.id]; if (!k) return null;
    const v = k.value(weekStats(DATA, week), c) || 0;
    return { ...c, k, v, done: v >= c.t, text: k.text(c) };
  }

  // after each refresh: this week's three saved, finished ones saved (this week and last, for a Sunday logged on Monday)
  let saving = false;
  async function check() {
    if (saving || !DATA?.settings?.setupDone || !window.WALK) return;
    const week = mondayOf(), last = addDays(week, -7);
    try {
      saving = true;
      if (!rec(week)) {
        const list = pick(DATA, week);
        if (list.length) await refresh(await api("PUT", "/api/challenges/" + week, { list, done: [] }));
      }
      for (const w of [last, week]) {
        const r = rec(w); if (!r) continue;
        const P = r.list.map(c => progress(c, w)).filter(Boolean), newly = P.filter(p => p.done && !r.done.includes(p.id));
        if (!newly.length) continue;
        const done = [...r.done, ...newly.map(p => p.id)];
        await refresh(await api("PUT", "/api/challenges/" + w, { list: r.list, done, duel: r.duel }));
        newly.forEach((p, i) => setTimeout(() => toast(`🎯 ${tr("Challenge done!")} ${p.text}`, 6000), i * 3000));
        if (done.length === r.list.length) setTimeout(() => toast("🌟 Perfect week: all three challenges done!", 6000), newly.length * 3000);
      }
    } catch (e) { console.warn("challenges:", e); }
    finally { saving = false; }
  }

  function cardHtml(compact) {
    const week = mondayOf(), r = rec(week); if (!r?.list?.length) return "";
    const P = r.list.map(c => progress(c, week)).filter(Boolean);
    const left = 7 - Math.round((new Date(iso(new Date()) + "T12:00") - new Date(week + "T12:00")) / DAY);
    const doneN = P.filter(p => p.done).length;
    return `<section class="card ch-card${compact ? " ch-compact" : ""}">
      <div class="chart-head"><h2 style="margin:0">🎯 This week's challenges</h2>
        <span class="muted">${doneN === P.length ? `<span>🌟 Perfect week!</span>` : `<span>${doneN} of ${P.length} done</span> · <span>${left <= 1 ? "Last day!" : `${left} days left`}</span>`}</span></div>
      ${P.map(p => `<div class="ch-row${p.done ? " ch-done" : ""}"><span class="ch-icon" aria-hidden="true">${p.done ? "✅" : p.k.icon}</span>
        <div class="ch-body"><div>${esc(p.text)}</div><span class="bar"><span style="width:${Math.min(1, p.v / p.t) * 100}%"></span></span></div>
        <span class="ch-val">${p.k.big ? `${n0(Math.min(p.v, p.t))} / ${n0(p.t)}` : `${Math.min(p.v, p.t)} / ${p.t}`}</span></div>`).join("")}
      ${compact ? "" : `<p class="muted" style="margin:8px 0 0;font-size:12.5px">New challenges every Monday, picked from what you did the weeks before.</p>`}
    </section>`;
  }

  // for the badges
  function totals() {
    const C = DATA?.challenges || [];
    return { done: C.reduce((t, c) => t + (c.done?.length || 0), 0), perfect: C.filter(c => c.list?.length && c.done?.length >= c.list.length).length,
      duelWins: C.filter(c => c.duel?.won).length };
  }
  // the duel: last week's result, saved on that week (coop-ui.js works it out)
  async function saveDuel(week, duel) {
    const r = rec(week) || { list: [], done: [] };
    if (r.duel && r.duel.won === duel.won && r.duel.me === duel.me) return;
    try { await refresh(await api("PUT", "/api/challenges/" + week, { list: r.list, done: r.done, duel })); } catch {}
  }

  window.CHALLENGES = { check, cardHtml, totals, saveDuel, mondayOf, weekStats, pick };
})();
