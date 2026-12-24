// Health (2026-12-18, the user asked "para la salud todo"):
//   - 👣 Steps and your weight (Weight tab, under the chart): the last 12 weeks, a bar for the week's average steps a day
//     and a line for the week's average weight, with one sentence comparing the more active weeks with the others.
//   - 🎯 A step goal that fits you (Activity → Steps, at the top): once a week, when your last 2 weeks are well
//     above or below your step goal, it offers a goal a little above what you really walk (+10%, rounded to 500).
//     "Not now" hides it until next Monday.
//   - 📏 / ❤️ Trend lines of the waist and the blood pressure (HEALTH_UI.trend("waist" | "pressure")), over their lists.
// Uses helpers from index.html: DATA, dailyValues, api, refresh, toast, esc; WALK from walk.js.
(() => {
  const loc = () => "en-GB";
  const n0 = v => Math.round(v).toLocaleString(loc());
  const kg = v => v.toLocaleString(loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "always" });
  const WEEKS = 12;

  /* ---------- 👣 Steps and your weight ---------- */
  const wbox = document.createElement("section");
  wbox.className = "card"; wbox.id = "swCard"; wbox.hidden = true;
  document.querySelector("#tab-weight #chart")?.closest("section")?.after(wbox);

  function weeks() {
    const A = WALK.activity(DATA), D = dailyValues(), last = mondayOf(), out = [];
    for (let i = WEEKS - 1; i >= 0; i--) {
      const from = plusDays(last, -7 * i), to = plusDays(from, 6);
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
    return `In your more active weeks (${n0(Math.round(mid / 100) * 100)}+ steps a day) your weight changed ${kg(avg(hi))} kg a week; in the others, ${kg(avg(lo))} kg.`;
  }

  function renderWeight() {
    if (!DATA?.settings) return;
    const W = weeks();
    if (W.filter(w => w.steps != null).length < 2 || W.filter(w => w.weight != null).length < 2) { wbox.hidden = true; return; }
    wbox.hidden = false;
    const w = Math.max(480, Math.min(1000, wbox.clientWidth - 46 || 640)), h = 210, L = 46, R = 46, T = 12, B = 30, cw = (w - L - R) / W.length;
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
    const axis = `<text x="${L - 6}" y="${yS(maxS / 1.1 / 2) + 4}" text-anchor="end" font-size="11" fill="#4f9d69">${n0(maxS / 1.1 / 2)}</text><text x="${L - 6}" y="${yS(maxS / 1.1 / 2) + 18}" text-anchor="end" font-size="10" fill="#4f9d69">steps</text>
      <text x="${w - R + 6}" y="${yW(hi - pad) + 4}" font-size="11" fill="#e8891c">${(hi - pad).toFixed(1)}</text>
      <text x="${w - R + 6}" y="${yW(lo + pad) + 4}" font-size="11" fill="#e8891c">${(lo + pad).toFixed(1)}</text>`;
    const s = sentence(W);
    wbox.innerHTML = `<h2>👣 Steps and your weight</h2>
      <p class="muted" style="margin-top:-4px">Week by week: the bars are your average steps a day (darker at your goal), the orange line your average weight that week.</p>
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block">${gl}${bars}<path d="${line}" fill="none" stroke="#e8891c" stroke-width="2.5"/>${dots}${labels}${axis}</svg>
      ${s ? `<p style="margin:6px 0 0">${esc(s)}</p>` : `<p class="muted" style="margin:6px 0 0">A few more weeks of steps and weigh-ins and this will tell you how your steps move your weight.</p>`}`;
  }

  /* ---------- 📏 ❤️ trend lines: all the measurements, one scale, each line named where it ends ---------- */
  const TL = { w: 390, h: 165, l: 34, r: 66, t: 14, b: 24 };
  function trend(kind) {
    const half = kind === "waist" ? window.KEEP?.waist()?.half : null;
    const rows = kind === "waist" ? (DATA.measures || []).filter(m => m.waist != null).map(m => [m.date, [+m.waist]]) : (DATA.pressure || []).map(p => [p.date, [+p.sys, +p.dia]]);
    if (rows.length < 2) return rows.length ? `<p class="hint">One more and you'll see the line of how it changes.</p>` : "";
    const names = kind === "waist" ? ["Waist"] : ["Top", "Bottom"], unit = kind === "waist" ? " cm" : "", dec = kind === "waist" ? 1 : 0;
    const vals = rows.flatMap(r => r[1]), aim = half && half > Math.min(...vals) - 15 && half < Math.max(...vals) + 15 ? half : null;   // a target far away would flatten the line
    let lo = Math.min(...vals, aim ?? Infinity), hi = Math.max(...vals, aim ?? -Infinity);
    const step = hi - lo > 60 ? 20 : hi - lo > 25 ? 10 : hi - lo > 10 ? 5 : hi - lo > 4 ? 2 : 1;
    lo = Math.floor((lo - step / 4) / step) * step; hi = Math.ceil((hi + step / 4) / step) * step;
    const t0 = noon(rows[0][0]).getTime(), t1 = noon(rows.at(-1)[0]).getTime(), { w, h, l, r, t, b } = TL;
    const x = ds => l + (noon(ds).getTime() - t0) / Math.max(DAY, t1 - t0) * (w - l - r), y = v => t + (hi - v) / (hi - lo) * (h - t - b);
    const day = (ds, year) => noon(ds).toLocaleDateString(loc(), { day: "numeric", month: "short", ...(year && { year: "numeric" }) });
    let s = "";
    for (let v = lo; v <= hi + 1e-9; v += step) s += `<line x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${l - 7}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    s += `<text x="${l}" y="${h - 6}">${day(rows[0][0], t1 - t0 > 300 * DAY)}</text><text x="${w - r}" y="${h - 6}" text-anchor="end">${day(rows.at(-1)[0], t1 - t0 > 300 * DAY)}</text>`;
    if (aim) s += `<line x1="${l}" x2="${w - r}" y1="${y(aim)}" y2="${y(aim)}" stroke="var(--goal)" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${w - r + 8}" y="${y(aim) + (Math.abs(y(aim) - y(rows.at(-1)[1][0])) < 26 ? (aim < rows.at(-1)[1][0] ? 24 : -14) : 4)}">Aim ${(+aim).toFixed(1)}</text>`;
    names.forEach((n, i) => {
      const P = rows.map(([d, v]) => [x(d), y(v[i])]), c = `var(--series-${i + 1})`, last = rows.at(-1)[1][i];
      s += `<path d="M${P.map(p => p.map(q => q.toFixed(1)).join(" ")).join("L")}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      s += (rows.length > 40 ? P.slice(-1) : P).map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="${c}" stroke="var(--surface-1)" stroke-width="2"/>`).join("");
      s += `<text class="v" x="${w - r + 8}" y="${P.at(-1)[1] + (names.length > 1 ? -1 : 4)}">${last.toFixed(dec)}${unit}</text>${names.length > 1 ? `<text x="${w - r + 8}" y="${P.at(-1)[1] + 12}">${n}</text>` : ""}`;
    });
    const tips = rows.map(([d, v]) => [+x(d).toFixed(1), day(d, true), v.map(q => q.toFixed(dec)).join("/") + unit]);
    return `<div class="tl" data-tl="${esc(JSON.stringify(tips))}"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${kind === "waist" ? "Waist" : "Blood pressure"} over time: ${esc(tips[0][2])} on ${esc(tips[0][1])}, ${esc(tips.at(-1)[2])} on ${esc(tips.at(-1)[1])}">${s}<line class="tl-x" y1="${t}" y2="${h - b}" stroke="var(--text-secondary)" stroke-opacity=".5" visibility="hidden"/></svg><div class="tipbox" role="presentation"></div></div>`;
  }
  // the measurement nearest to the mouse
  document.addEventListener("pointermove", ev => {
    const box = ev.target.closest?.(".tl"); document.querySelectorAll(".tl .tipbox").forEach(t => { if (t.parentElement !== box) { t.style.display = "none"; t.parentElement.querySelector(".tl-x").setAttribute("visibility", "hidden"); } });
    if (!box) return;
    const T = JSON.parse(box.dataset.tl), R = box.getBoundingClientRect(), k = R.width / TL.w, px = (ev.clientX - R.left) / k, p = T.reduce((a, q) => Math.abs(q[0] - px) < Math.abs(a[0] - px) ? q : a), tip = box.querySelector(".tipbox"), line = box.querySelector(".tl-x");
    line.setAttribute("x1", p[0]); line.setAttribute("x2", p[0]); line.setAttribute("visibility", "visible");
    tip.innerHTML = `<strong>${esc(p[2])}</strong><div class="muted">${esc(p[1])}</div>`; tip.style.display = "block"; tip.style.top = "6px";
    tip.style.left = (p[0] * k + 12 + tip.offsetWidth > R.width ? p[0] * k - tip.offsetWidth - 12 : p[0] * k + 12) + "px";
  });

  /* ---------- 🎯 A step goal that fits you ---------- */
  function suggestion() {
    const S = DATA?.settings; if (!S) return null;
    const today = isoDay(new Date()), from = plusDays(today, -14);
    const A = WALK.activity(DATA).filter(a => a.date >= from && a.date < today && a.steps != null && a.steps > 0);
    if (A.length < 7) return null;
    const avg = A.reduce((s, a) => s + a.steps, 0) / A.length;
    const goal = S.stepGoal || 10000;
    const next = Math.max(3000, Math.min(20000, Math.ceil(avg * 1.1 / 500) * 500));
    if (Math.abs(next - goal) < 1000) return null;
    return { avg, goal, next, up: next > goal };
  }
  function stepHtml() {
    if (localStorage.getItem("stepSugShut") === mondayOf()) return "";
    const g = suggestion(); if (!g) return "";
    const why = g.up ? `You're walking more than your goal: ${n0(g.avg)} steps a day over the last 2 weeks. A goal of ${n0(g.next)} would keep it a challenge.`
      : `Your last 2 weeks: ${n0(g.avg)} steps a day. A goal of ${n0(g.next)} is a little above that, so you can reach it more often and build from there.`;
    return `<div class="card" id="stepSug" style="border-left:4px solid #4f9d69;margin-bottom:12px">
      <strong>🎯 A step goal that fits you</strong>
      <p style="margin:4px 0 8px">${esc(why)} <span class="muted">${esc(`Now: ${n0(g.goal)}.`)}</span></p>
      <div class="row" style="gap:8px"><button class="primary" data-sg-use="${g.next}">${esc(`Use ${n0(g.next)} steps`)}</button><button data-sg-shut>Not now</button></div></div>`;
  }
  function renderStep() {
    const log = document.getElementById("actLog"); if (!log || !DATA?.settings) return;
    let box = document.getElementById("stepSugBox");
    if (!box) { box = document.createElement("div"); box.id = "stepSugBox"; log.before(box); }
    box.innerHTML = stepHtml();
  }
  document.addEventListener("click", async e => {
    const u = e.target.closest("[data-sg-use]");
    if (u) {
      const n = +u.dataset.sgUse;
      try { await refresh(await api("PUT", "/api/settings", { stepGoal: n })); toast(`Step goal: ${n0(n)} a day.`); } catch (err) { toast(err.message); }
      return;
    }
    if (e.target.closest("[data-sg-shut]")) { localStorage.setItem("stepSugShut", mondayOf()); renderStep(); }
  });

  const prev = window.renderActivity;
  window.renderActivity = (...a) => { const r = prev?.(...a); try { renderStep(); } catch (err) { console.error(err); } return r; };
  window.HEALTH_UI = { weeks, suggestion, renderWeight, renderStep, trend };
})();
