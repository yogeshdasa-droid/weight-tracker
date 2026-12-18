// Health (2026-12-18, the user asked "para la salud todo"):
//   - 👣 Steps and your weight (Weight tab, under the chart): the last 12 weeks, a bar for the week's average steps a day
//     and a line for the week's average weight, with one sentence comparing the more active weeks with the others.
//   - 🎯 A step goal that fits you (Activity → Steps, above the numbers): once a week, when your last 2 weeks are well
//     above or below your step goal, it offers a goal a little above what you really walk (+10%, rounded to 500).
//     "Not now" hides it until next Monday.
// Uses helpers from index.html: DATA, dailyValues, api, refresh, toast, esc; WALK from walk.js. Sentences are filled in
// English first and translated whole (i18n.js {} patterns).
(() => {
  const tr = s => window.tr ? window.tr(s) : s;
  const say = (s, ...v) => { let t = s; for (const x of v) t = t.replace("{}", x); return tr(t); };
  const iso = d => d.toLocaleDateString("en-CA");
  const loc = () => window.LANG === "es" ? "es-ES" : "en-GB";
  const n0 = v => Math.round(v).toLocaleString(loc());
  const kg = v => v.toLocaleString(loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "always" });
  const plus = (ds, n) => { const d = new Date(ds + "T12:00"); d.setDate(d.getDate() + n); return iso(d); };
  const monday = (t = new Date()) => iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() - (t.getDay() + 6) % 7));
  const WEEKS = 12;

  /* ---------- 👣 Steps and your weight ---------- */
  const wbox = document.createElement("section");
  wbox.className = "card"; wbox.id = "swCard"; wbox.hidden = true;
  document.querySelector("#tab-weight #chart")?.closest("section")?.after(wbox);

  function weeks() {
    const A = WALK.activity(DATA), D = dailyValues(), last = monday(), out = [];
    for (let i = WEEKS - 1; i >= 0; i--) {
      const from = plus(last, -7 * i), to = plus(from, 6);
      const st = A.filter(a => a.date >= from && a.date <= to && a.steps != null);
      const wt = D.filter(e => e.date >= from && e.date <= to);
      out.push({ from, steps: st.length ? st.reduce((s, a) => s + a.steps, 0) / st.length : null,
        weight: wt.length ? wt.reduce((s, e) => s + e.weight, 0) / wt.length : null });
    }
    // change from the week before with a weight (a gap week is skipped)
    while (out.length > 4 && out[0].steps == null && out[0].weight == null) out.shift();   // no empty weeks before you started
    let prev = null;
    for (const w of out) { if (w.weight != null) { w.change = prev != null ? w.weight - prev : null; prev = w.weight; } }
    return out;
  }

  function sentence(W) {
    const both = W.filter(w => w.steps != null && w.change != null);
    if (both.length < 4) return "";
    const sorted = both.map(w => w.steps).sort((a, b) => a - b), mid = sorted[Math.floor(sorted.length / 2)];
    const hi = both.filter(w => w.steps >= mid), lo = both.filter(w => w.steps < mid);
    if (hi.length < 2 || lo.length < 2) return "";
    const avg = L => L.reduce((s, w) => s + w.change, 0) / L.length;
    return say("In your more active weeks ({}+ steps a day) your weight changed {} kg a week; in the others, {} kg.",
      n0(Math.round(mid / 100) * 100), kg(avg(hi)), kg(avg(lo)));
  }

  function renderWeight() {
    if (!DATA?.settings) return;
    const W = weeks();
    if (W.filter(w => w.steps != null).length < 2 || W.filter(w => w.weight != null).length < 2) { wbox.hidden = true; return; }
    wbox.hidden = false;
    const w = 640, h = 210, L = 46, R = 46, T = 12, B = 30, cw = (w - L - R) / W.length;
    const maxS = Math.max(1000, ...W.map(x => x.steps || 0)) * 1.1;
    const ws = W.filter(x => x.weight != null).map(x => x.weight);
    let lo = Math.min(...ws), hi = Math.max(...ws); if (hi - lo < 1) { const m = (hi + lo) / 2; lo = m - 0.5; hi = m + 0.5; }
    const pad = (hi - lo) * 0.15; lo -= pad; hi += pad;
    const yS = v => T + (h - T - B) * (1 - v / maxS), yW = v => T + (h - T - B) * (1 - (v - lo) / (hi - lo));
    const x = i => L + cw * i + cw / 2;
    const goal = DATA.settings.stepGoal || 0;
    let bars = "", pts = [], labels = "";
    W.forEach((q, i) => {
      if (q.steps != null) bars += `<rect x="${(x(i) - cw * 0.32).toFixed(1)}" y="${yS(q.steps).toFixed(1)}" width="${(cw * 0.64).toFixed(1)}" height="${(h - B - yS(q.steps)).toFixed(1)}" rx="3" fill="${q.steps >= goal ? "#4f9d69" : "#9bbfa6"}"><title>${esc(n0(q.steps))}</title></rect>`;
      if (q.weight != null) pts.push([x(i), yW(q.weight), q.weight]);
      if (W.length <= 8 || i % 2 === (W.length - 1) % 2) labels += `<text x="${x(i).toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">${new Date(q.from + "T12:00").toLocaleDateString(loc(), { day: "numeric", month: "short" })}</text>`;
    });
    const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    const dots = pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="#e8891c"><title>${p[2].toFixed(1)} kg</title></circle>`).join("");
    const gl = goal && goal < maxS ? `<line x1="${L}" x2="${w - R}" y1="${yS(goal).toFixed(1)}" y2="${yS(goal).toFixed(1)}" stroke="#4f9d69" stroke-dasharray="4 4" opacity=".6"/>` : "";
    const axis = `<text x="${L - 6}" y="${yS(maxS / 1.1 / 2) + 4}" text-anchor="end" font-size="11" fill="#4f9d69">${n0(maxS / 1.1 / 2)}</text><text x="${L - 6}" y="${yS(maxS / 1.1 / 2) + 18}" text-anchor="end" font-size="10" fill="#4f9d69">${esc(tr("steps"))}</text>
      <text x="${w - R + 6}" y="${yW(hi - pad) + 4}" font-size="11" fill="#e8891c">${(hi - pad).toFixed(1)}</text>
      <text x="${w - R + 6}" y="${yW(lo + pad) + 4}" font-size="11" fill="#e8891c">${(lo + pad).toFixed(1)}</text>`;
    const s = sentence(W);
    wbox.innerHTML = `<h2>👣 Steps and your weight</h2>
      <p class="muted" style="margin-top:-4px">Week by week: green bars are your average steps a day (darker at your goal), the orange line your average weight that week.</p>
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block">${gl}${bars}<path d="${line}" fill="none" stroke="#e8891c" stroke-width="2.5"/>${dots}${labels}${axis}</svg>
      ${s ? `<p style="margin:6px 0 0">${esc(s)}</p>` : `<p class="muted" style="margin:6px 0 0">${esc(tr("A few more weeks of steps and weigh-ins and this will tell you how your steps move your weight."))}</p>`}`;
  }

  /* ---------- 🎯 A step goal that fits you ---------- */
  function suggestion() {
    const S = DATA?.settings; if (!S) return null;
    const today = iso(new Date()), from = plus(today, -14);
    const A = WALK.activity(DATA).filter(a => a.date >= from && a.date < today && a.steps != null && a.steps > 0);
    if (A.length < 7) return null;
    const avg = A.reduce((s, a) => s + a.steps, 0) / A.length;
    const goal = S.stepGoal || 10000;
    const next = Math.max(3000, Math.min(20000, Math.ceil(avg * 1.1 / 500) * 500));
    if (Math.abs(next - goal) < 1000) return null;
    return { avg, goal, next, up: next > goal };
  }
  function stepHtml() {
    if (localStorage.getItem("stepSugShut") === monday()) return "";
    const g = suggestion(); if (!g) return "";
    const why = g.up ? say("You're walking more than your goal: {} steps a day over the last 2 weeks. A goal of {} would keep it a challenge.", n0(g.avg), n0(g.next))
      : say("Your last 2 weeks: {} steps a day. A goal of {} is a little above that, so you can reach it more often and build from there.", n0(g.avg), n0(g.next));
    return `<div class="card" id="stepSug" style="border-left:4px solid #4f9d69;margin-bottom:12px">
      <strong>🎯 ${esc(tr("A step goal that fits you"))}</strong>
      <p style="margin:4px 0 8px">${esc(why)} <span class="muted">${esc(say("Now: {}.", n0(g.goal)))}</span></p>
      <div class="row" style="gap:8px"><button class="primary" data-sg-use="${g.next}">${esc(say("Use {} steps", n0(g.next)))}</button><button data-sg-shut>Not now</button></div></div>`;
  }
  function renderStep() {
    const stats = document.querySelector("#tab-activity #actStats"); if (!stats || !DATA?.settings) return;
    let box = document.getElementById("stepSugBox");
    if (!box) { box = document.createElement("div"); box.id = "stepSugBox"; stats.before(box); }
    box.innerHTML = stepHtml();
  }
  document.addEventListener("click", async e => {
    const u = e.target.closest("[data-sg-use]");
    if (u) {
      const n = +u.dataset.sgUse;
      try { await refresh(await api("PUT", "/api/settings", { stepGoal: n })); toast(say("Step goal: {} a day.", n0(n))); } catch (err) { toast(err.message); }
      return;
    }
    if (e.target.closest("[data-sg-shut]")) { localStorage.setItem("stepSugShut", monday()); renderStep(); }
  });

  const prev = window.renderActivity;
  window.renderActivity = (...a) => { const r = prev?.(...a); try { renderStep(); renderWeight(); } catch (err) { console.error(err); } return r; };
  window.HEALTH_UI = { weeks, suggestion, renderWeight, renderStep };
})();
