// What your weight is telling you: short notes under the Weight tab's numbers (and the most useful one on Today).
//   - a jump up or down since the last weigh-in: water, not fat
//   - a plateau: the 7-day average holding for 2+ weeks, with your steps then and before
//   - the pace: too fast (over 1% of your weight a week), a good pace, or going up
//   - no weigh-in for a week
// Uses helpers from index.html: dailyValues, trendSeries, forecast, fmt, fmtDate, esc, DATA, DAY; WALK from walk.js.
//   - 🎯 after the goal: the average out of the range to keep (keep.js)
(() => {
  const iso = d => d.toLocaleDateString("en-CA");
  const dayMs = ds => new Date(ds + "T12:00").getTime();
  const n0 = v => Math.round(v).toLocaleString();

  // average steps a day between two dates (days with steps only)
  function stepsAvg(fromMs, toMs) {
    const A = (window.WALK?.activity(DATA) || DATA.activity).filter(a => a.steps != null && dayMs(a.date) > fromMs && dayMs(a.date) <= toMs);
    return A.length >= 4 ? A.reduce((s, a) => s + a.steps, 0) / A.length : null;
  }
  function stepsLine(weeks) {
    const now = Date.now(), w = weeks * 7 * DAY, lately = stepsAvg(now - w, now), before = stepsAvg(now - 2 * w, now - w);
    if (lately == null || before == null) return null;
    return `Your steps: ${n0(lately)} a day lately, ${n0(before)} a day before.`;
  }

  function list() {
    const s = DATA?.settings, D = dailyValues();
    if (!s || D.length < 2) return [];
    const out = [], T = trendSeries(), now = T[T.length - 1], last = D[D.length - 1];
    const today = dayMs(iso(new Date())), sinceLast = Math.round((today - dayMs(last.date)) / DAY);
    const K = window.KEEP?.state() || { on: false }, kg = v => fmt(v, 1);   // 🎯 after the goal: keep it (keep.js)
    const atGoal = K.on || (s.goal != null && now.v <= s.goal);

    // keeping it: the average has left the range (a kind note, not an alarm)
    if (K.on && K.where === "over") out.push({ id: "keep-over", icon: "🎯", tone: "warn", title: `${kg(K.by)} kg over your range`, lines: [
      `Your 7-day average is ${kg(K.avg)} kg and your range ends at ${kg(K.hi)}. No drama: it's easiest to turn around now, while it's little.`,
      stepsLine(2),
      "One thing is enough: about 1,500 more steps a day, or a look at snacks and drinks for two weeks.",
    ].filter(Boolean) });
    if (K.on && K.where === "under") out.push({ id: "keep-under", icon: "🎯", tone: "warn", title: `${kg(K.by)} kg under your range`, lines: [
      `Your 7-day average is ${kg(K.avg)} kg and your range starts at ${kg(K.lo)}. You've done the losing: eat a little more, with enough protein.`,
      "If it keeps going down without you meaning it to, tell your doctor.",
    ] });

    // a jump since the weigh-in before (if the last one is recent)
    const prev = D[D.length - 2], gap = (dayMs(last.date) - dayMs(prev.date)) / DAY, diff = last.weight - prev.weight;
    if (sinceLast <= 2 && gap <= 4) {
      const weekAgo = T.filter(x => x.t <= now.t - 6 * DAY).pop();
      const trendDown = weekAgo && now.v <= weekAgo.v;
      if (diff >= 0.6) out.push({ id: "up", icon: "💧", tone: "info", title: `Up ${fmt(diff, 1)} kg since ${fmtDate(prev.date)}`, lines: [
        "That's water, not fat: putting on 1 kg of fat takes about 7,700 kcal more than you burn.",
        "Salty or big meals, more carbs, a hard workout, poor sleep or the time you weigh all move water for a few days.",
        trendDown ? "Your 7-day average (the orange line) is still going down." : "Watch the orange 7-day line, not a single day.",
      ] });
      else if (diff <= -1) out.push({ id: "down", icon: "📉", tone: "info", title: `Down ${fmt(-diff, 1)} kg since ${fmtDate(prev.date)}`, lines: [
        "Part of a quick drop is water, so a little may come back in the next days. That's normal: the trend is what counts.",
      ] });
    }

    // a plateau: the 7-day average holding for 2, 3 or 4 weeks
    let plateau = 0;
    if (!atGoal) for (const w of [4, 3, 2]) {
      const then = T.filter(x => x.t <= now.t - w * 7 * DAY).pop();
      const inside = D.filter(x => dayMs(x.date) > now.t - w * 7 * DAY).length;
      if (!then || now.t - then.t > (w * 7 + 4) * DAY || inside < 4) continue;
      const ch = now.v - then.v;
      if (ch > -0.3 && ch < 0.5) {
        plateau = w;
        out.push({ id: "plateau", icon: "⏸️", tone: "warn", title: `Holding steady for ${w} weeks`, lines: [
          `Your 7-day average moved ${Math.abs(ch) < 0.05 ? "0" : (ch > 0 ? "+" : "−") + fmt(Math.abs(ch), 1)} kg in ${w} weeks. Plateaus are normal: the body often holds on to water for a while, then lets it go all at once.`,
          stepsLine(w),
          w < 3 ? "Keep going as you are for another week or two before changing anything."
                : "To get it moving again: about 1,500 more steps a day, or a look at portions, snacks and drinks, usually does it.",
        ].filter(Boolean) });
        break;
      }
    }

    // the pace over the last 4 weeks
    const fc = forecast();
    if (fc && !fc.tooFew && !fc.reached && !plateau && fc.perWeek != null) {
      const rate = -fc.perWeek, pct = rate / now.v * 100;
      if (pct > 1 && rate > 0.9) out.push({ id: "fast", icon: "⚠️", tone: "warn", title: `Losing fast: ${fmt(rate, 1)} kg a week`, lines: [
        "That's more than 1% of your weight a week. Faster than that, you lose muscle as well as fat, and it tends to come back.",
        "Eat enough protein, keep moving, and it's fine to slow down a little.",
      ] });
      else if (rate >= 0.25) out.push({ id: "pace", icon: "✅", tone: "good", title: `Good pace: ${fmt(rate, 2)} kg a week`, lines: [
        `About ${fmt(pct, 1)}% of your weight a week: a steady pace like this is the kind that stays off.`,
      ] });
      else if (fc.perWeek > 0.15) out.push({ id: "gain", icon: "📈", tone: "warn", title: `Going up ${fmt(fc.perWeek, 2)} kg a week`, lines: [
        "Over the last 4 weeks your 7-day average has gone up. No drama: look at what changed (steps, snacks, drinks, sleep) and pick one thing to fix.",
        stepsLine(4),
      ].filter(Boolean) });
    }

    // no weigh-in for a week
    if (sinceLast >= 7) out.push({ id: "none", icon: "⚖️", tone: "info", title: `No weigh-in for ${sinceLast} days`, lines: [
      "Once or twice a week is enough to see the trend: same time, after the bathroom, before breakfast.",
    ] });
    return out;
  }

  const item = x => `<div class="wi-item wi-${x.tone}" data-wi="${x.id}"><div class="wi-icon" aria-hidden="true">${x.icon}</div><div>
    <div class="wi-title">${esc(x.title)}</div>${x.lines.map(l => `<p>${esc(l)}</p>`).join("")}</div></div>`;

  // the card under the Weight tab's numbers
  const host = document.createElement("section");
  host.className = "card wi-card"; host.id = "wiCard"; host.hidden = true;
  (document.getElementById("keepCard") || document.getElementById("stats")).after(host);
  function render() {
    const L = list();
    host.hidden = !L.length;
    host.innerHTML = L.length ? `<h2>💡 What your weight is telling you</h2>${L.map(x => item(x)).join("")}` : "";
  }
  window.INSIGHTS = { list, render };   // Today shows the one that matters most in a line (today.js)
  window.renderInsights = render;
})();
