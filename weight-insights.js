// What your weight is telling you: short notes under the Weight tab's numbers (and the most useful one on Today).
//   - a jump up or down since the last weigh-in: water, not fat
//   - a plateau: the 7-day average holding for 2+ weeks, with your steps then and before
//   - the pace: too fast (over 1% of your weight a week), a good pace, or going up
//   - no weigh-in for a week
// Uses helpers from index.html: dailyValues, trendSeries, forecast, fmt, fmtDate, esc, DATA, DAY; WALK from walk.js.
// Each sentence is its own element with no markup inside, so i18n.js can translate it whole ({} patterns).
(() => {
  const iso = d => d.toLocaleDateString("en-CA");
  const dayMs = ds => new Date(ds + "T12:00").getTime();
  const n0 = v => Math.round(v).toLocaleString();

  // the English with its values filled in, then translated as a whole (i18n.js matches the {} patterns)
  const say = (s, ...v) => { let t = s; for (const x of v) t = t.replace("{}", x); return tr(t); };
  // average steps a day between two dates (days with steps only)
  function stepsAvg(fromMs, toMs) {
    const A = (window.WALK?.activity(DATA) || DATA.activity).filter(a => a.steps != null && dayMs(a.date) > fromMs && dayMs(a.date) <= toMs);
    return A.length >= 4 ? A.reduce((s, a) => s + a.steps, 0) / A.length : null;
  }
  function stepsLine(weeks) {
    const now = Date.now(), w = weeks * 7 * DAY, lately = stepsAvg(now - w, now), before = stepsAvg(now - 2 * w, now - w);
    if (lately == null || before == null) return null;
    return say("Your steps: {} a day lately, {} a day before.", n0(lately), n0(before));
  }

  function list() {
    const s = DATA?.settings, D = dailyValues();
    if (!s || D.length < 2) return [];
    const out = [], T = trendSeries(), now = T[T.length - 1], last = D[D.length - 1];
    const today = dayMs(iso(new Date())), sinceLast = Math.round((today - dayMs(last.date)) / DAY);
    const atGoal = s.goal != null && now.v <= s.goal;

    // a jump since the weigh-in before (if the last one is recent)
    const prev = D[D.length - 2], gap = (dayMs(last.date) - dayMs(prev.date)) / DAY, diff = last.weight - prev.weight;
    if (sinceLast <= 2 && gap <= 4) {
      const weekAgo = T.filter(x => x.t <= now.t - 6 * DAY).pop();
      const trendDown = weekAgo && now.v <= weekAgo.v;
      if (diff >= 0.6) out.push({ id: "up", icon: "💧", tone: "info", title: say("Up {} kg since {}", fmt(diff, 1), fmtDate(prev.date)), lines: [
        say("That's water, not fat: putting on 1 kg of fat takes about 7,700 kcal more than you burn."),
        say("Salty or big meals, more carbs, a hard workout, poor sleep or the time you weigh all move water for a few days."),
        trendDown ? say("Your 7-day average (the orange line) is still going down.") : say("Watch the orange 7-day line, not a single day."),
      ] });
      else if (diff <= -1) out.push({ id: "down", icon: "📉", tone: "info", title: say("Down {} kg since {}", fmt(-diff, 1), fmtDate(prev.date)), lines: [
        say("Part of a quick drop is water, so a little may come back in the next days. That's normal: the trend is what counts."),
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
        out.push({ id: "plateau", icon: "⏸️", tone: "warn", title: say("Holding steady for {} weeks", w), lines: [
          say("Your 7-day average moved {} kg in {} weeks. Plateaus are normal: the body often holds on to water for a while, then lets it go all at once.", Math.abs(ch) < 0.05 ? "0" : (ch > 0 ? "+" : "−") + fmt(Math.abs(ch), 1), w),
          stepsLine(w),
          w < 3 ? say("Keep going as you are for another week or two before changing anything.")
                : say("To get it moving again: about 1,500 more steps a day, or a look at portions, snacks and drinks, usually does it."),
        ].filter(Boolean) });
        break;
      }
    }

    // the pace over the last 4 weeks
    const fc = forecast();
    if (fc && !fc.tooFew && !fc.reached && !plateau && fc.perWeek != null) {
      const rate = -fc.perWeek, pct = rate / now.v * 100;
      if (pct > 1 && rate > 0.9) out.push({ id: "fast", icon: "⚠️", tone: "warn", title: say("Losing fast: {} kg a week", fmt(rate, 1)), lines: [
        say("That's more than 1% of your weight a week. Faster than that, you lose muscle as well as fat, and it tends to come back."),
        say("Eat enough protein, keep moving, and it's fine to slow down a little."),
      ] });
      else if (rate >= 0.25) out.push({ id: "pace", icon: "✅", tone: "good", title: say("Good pace: {} kg a week", fmt(rate, 2)), lines: [
        say("About {}% of your weight a week: a steady pace like this is the kind that stays off.", fmt(pct, 1)),
      ] });
      else if (fc.perWeek > 0.15) out.push({ id: "gain", icon: "📈", tone: "warn", title: say("Going up {} kg a week", fmt(fc.perWeek, 2)), lines: [
        say("Over the last 4 weeks your 7-day average has gone up. No drama: look at what changed (steps, snacks, drinks, sleep) and pick one thing to fix."),
        stepsLine(4),
      ].filter(Boolean) });
    }

    // no weigh-in for a week
    if (sinceLast >= 7) out.push({ id: "none", icon: "⚖️", tone: "info", title: say("No weigh-in for {} days", sinceLast), lines: [
      say("Once or twice a week is enough to see the trend: same time, after the bathroom, before breakfast."),
    ] });
    return out;
  }

  const item = (x, short) => `<div class="wi-item wi-${x.tone}" data-wi="${x.id}"><div class="wi-icon" aria-hidden="true">${x.icon}</div><div>
    <div class="wi-title">${esc(x.title)}</div>${(short ? x.lines.slice(0, 1) : x.lines).map(l => `<p>${esc(l)}</p>`).join("")}</div></div>`;

  // the card under the Weight tab's numbers
  const host = document.createElement("section");
  host.className = "card wi-card"; host.id = "wiCard"; host.hidden = true;
  document.getElementById("stats").after(host);
  function render() {
    const L = list();
    host.hidden = !L.length;
    host.innerHTML = L.length ? `<h2>💡 What your weight is telling you</h2>${L.map(x => item(x)).join("")}` : "";
  }
  // on Today: the one that matters most (a jump, a plateau, too fast), not the everyday "good pace"
  function todayHtml() {
    const x = list().find(x => x.id !== "pace" && x.id !== "none");
    return x ? `<section class="card wi-card" data-go="weight" style="cursor:pointer">${item(x, true)}</section>` : "";
  }
  function coachLine() {
    const L = list();
    return L.length ? "Weight notes: " + L.map(x => x.title).join("; ") : null;
  }
  window.INSIGHTS = { list, render, todayHtml, coachLine };
  window.renderInsights = render;
  if (typeof DATA !== "undefined" && DATA?.settings) render();
})();
