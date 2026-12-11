// Coach report: an A4 page the desktop side prints to PDF.
// Parameters come in the URL hash: { from, to, name, coach, notes }.
(async () => {
  const done = info => window.desktop?.reportReady(info);
  try {
    const P = JSON.parse(decodeURIComponent(location.hash.slice(1) || "{}"));
    const D = await (await fetch("/api/data")).json();
    const S = D.settings, DAY = 864e5;
    const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const fmt = (n, d = 1) => n == null || isNaN(n) ? "–" : Number(n).toFixed(d);
    const fmtDate = (d, o = { day: "numeric", month: "short", year: "numeric" }) => new Date(d + "T00:00").toLocaleDateString(undefined, o);
    const iso = d => d.toLocaleDateString("en-CA");
    const ts = e => new Date(e.date + "T" + (e.time || "12:00")).getTime();
    const avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
    const inR = d => d >= P.from && d <= P.to;
    const sign = v => (v <= 0 ? "−" : "+") + fmt(Math.abs(v));

    // morning reading of each day
    const daily = (() => { const m = new Map(); for (const e of D.entries) { const c = m.get(e.date); if (!c || ts(e) < ts(c)) m.set(e.date, e); } return [...m.values()].sort((a, b) => ts(a) - ts(b)); })();
    const trend = daily.map(e => { const t = new Date(e.date + "T12:00").getTime(); const w = daily.filter(x => { const tx = new Date(x.date + "T12:00").getTime(); return tx > t - 7 * DAY && tx <= t; }); return { date: e.date, t, v: avg(w.map(x => x.weight)) }; });
    const W = D.entries.filter(e => inR(e.date));
    const before = D.entries.filter(e => e.date < P.from).pop();
    const first = before || W[0], last = W[W.length - 1];
    const trIn = trend.filter(p => inR(p.date));
    const weeks = (new Date(P.to) - new Date(P.from)) / DAY / 7 + 1 / 7;

    const A = D.activity.filter(a => inR(a.date));
    const steps = A.filter(a => a.steps != null), water = A.filter(a => a.water != null), walk = A.filter(a => a.walkMin != null);
    const M = D.measures.filter(m => m.waist != null);
    const mIn = M.filter(m => inR(m.date)), mBefore = M.filter(m => m.date < P.from).pop();
    const lostTotal = last ? S.startWeight - last.weight : null;

    let h = `<div class="head"><div><h1>Progress report</h1>
      <div class="muted">${esc(P.name || S.name || "")}${P.coach ? ` · for ${esc(P.coach)}` : ""}</div></div>
      <div class="muted" style="text-align:right">${fmtDate(P.from)} – ${fmtDate(P.to)}<br><span class="small">made ${fmtDate(iso(new Date()))}</span></div></div>`;

    // summary tiles
    const change = first && last ? last.weight - first.weight : null;
    h += `<div class="tiles">
      <div class="tile"><div class="k">Weight now</div><div class="v">${last ? fmt(last.weight, 2) : "–"} kg</div><div class="s">${last ? fmtDate(last.date) : "no weigh-ins in this period"}</div></div>
      <div class="tile"><div class="k">Change this period</div><div class="v ${change <= 0 ? "down" : ""}">${change != null ? sign(change) : "–"} kg</div><div class="s">${change != null ? `${(change <= 0 ? "−" : "+") + fmt(Math.abs(change / weeks), 2)} kg per week` : ""}</div></div>
      <div class="tile"><div class="k">Lost since ${fmtDate(S.startDate, { day: "numeric", month: "short" })}</div><div class="v down">${lostTotal != null ? "−" + fmt(lostTotal) : "–"} kg</div><div class="s">from ${fmt(S.startWeight)} kg · goal ${fmt(S.goal)} kg</div></div>
      <div class="tile"><div class="k">Average steps</div><div class="v">${steps.length ? Math.round(avg(steps.map(a => a.steps))).toLocaleString() : "–"}</div><div class="s">${steps.length ? `per day · ${steps.filter(a => a.steps >= S.stepGoal).length} of ${steps.length} days at ${S.stepGoal.toLocaleString()}` : "no steps logged"}</div></div>
    </div>`;
    if (S.heightCm && last) { const bmi = last.weight / (S.heightCm / 100) ** 2; h += `<p class="small muted" style="margin:6px 0 0">BMI ${fmt(bmi)} (height ${S.heightCm} cm)${M.length ? ` · latest waist ${fmt(M[M.length - 1].waist)} cm, waist-to-height ${fmt(M[M.length - 1].waist / S.heightCm, 2)}` : ""}</p>`; }

    // weight chart
    if (W.length) {
      const CW = 700, CH = 220, m = { t: 12, r: 50, b: 24, l: 38 };
      const t0 = new Date(P.from + "T00:00").getTime(), t1 = new Date(P.to + "T23:59").getTime();
      const vs = W.map(e => e.weight).concat(trIn.map(p => p.v));
      const lo = Math.floor(Math.min(...vs) - 0.5), hi = Math.ceil(Math.max(...vs) + 0.5);
      const step = hi - lo > 8 ? 2 : hi - lo > 3 ? 1 : 0.5;
      const x = t => m.l + (t - t0) / (t1 - t0) * (CW - m.l - m.r), y = v => m.t + (hi - v) / (hi - lo) * (CH - m.t - m.b);
      let s = "";
      const goalIn = S.goal >= lo && S.goal <= hi;
      for (let v = lo; v <= hi + 1e-9; v += step) s += `<line x1="${m.l}" x2="${CW - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="#ececec"/><text x="${m.l - 6}" y="${y(v) + 3.5}" text-anchor="end" font-size="9" fill="#666">${+v.toFixed(1)}</text>`;
      const span = (t1 - t0) / DAY, d = new Date(t0);
      const every = span > 60 ? 14 : span > 21 ? 7 : span > 10 ? 2 : 1;
      for (let g = 0; d.getTime() <= t1 && g < 40; g++, d.setDate(d.getDate() + every)) s += `<text x="${x(d.getTime() + DAY / 2)}" y="${CH - 8}" text-anchor="middle" font-size="9" fill="#666">${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })}</text>`;
      s += `<line x1="${m.l}" x2="${CW - m.r}" y1="${CH - m.b}" y2="${CH - m.b}" stroke="#999"/>`;
      if (goalIn) s += `<line x1="${m.l}" x2="${CW - m.r}" y1="${y(S.goal)}" y2="${y(S.goal)}" stroke="#008a17" stroke-dasharray="5 4"/><text x="${CW - m.r + 4}" y="${y(S.goal) + 3}" font-size="9" fill="#666">Goal ${S.goal}</text>`;
      s += `<path d="M${W.map(e => x(ts(e)) + "," + y(e.weight)).join("L")}" fill="none" stroke="#257de0" stroke-opacity=".35" stroke-width="1"/>`;
      if (trIn.length > 1) s += `<path d="M${trIn.map(p => x(p.t) + "," + y(p.v)).join("L")}" fill="none" stroke="#f47230" stroke-width="2.5" stroke-linejoin="round"/>`;
      for (const e of W) s += `<circle cx="${x(ts(e))}" cy="${y(e.weight)}" r="2.8" fill="#fff" stroke="#257de0" stroke-width="1.5"/>`;
      s += `<text x="${x(ts(last)) + 6}" y="${y(last.weight) - 6}" font-size="10" font-weight="600">${fmt(last.weight, 2)}</text>`;
      h += `<section><h2>Weight (kg)</h2><svg viewBox="0 0 ${CW} ${CH}" width="100%">${s}</svg>
        <div class="legend"><span><svg width="12" height="12"><circle cx="6" cy="6" r="3" fill="#fff" stroke="#257de0" stroke-width="1.5"/></svg>Weigh-in</span><span><svg width="20" height="8"><line x1="1" x2="19" y1="4" y2="4" stroke="#f47230" stroke-width="2.5"/></svg>7-day average</span>${goalIn ? `<span><svg width="20" height="8"><line x1="1" x2="19" y1="4" y2="4" stroke="#008a17" stroke-dasharray="4 3"/></svg>Goal</span>` : ""}</div></section>`;
    }

    // week by week (Monday weeks)
    const monday = ds => { const d = new Date(ds + "T00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
    const wk = new Map();
    for (let d = new Date(P.from + "T00:00"); iso(d) <= P.to; d.setDate(d.getDate() + 1)) { const k = monday(iso(d)); if (!wk.has(k)) wk.set(k, { days: [] }); wk.get(k).days.push(iso(d)); }
    const rows = [...wk.entries()].map(([k, w]) => {
      const dw = daily.filter(e => w.days.includes(e.date)), aw = A.filter(a => w.days.includes(a.date));
      const st = aw.filter(a => a.steps != null), wa = aw.filter(a => a.water != null), mw = aw.filter(a => a.walkMin != null);
      return `<tr><td>${fmtDate(k, { day: "numeric", month: "short" })}</td>
        <td class="num">${dw.length ? fmt(avg(dw.map(e => e.weight)), 2) : "–"}</td><td class="num">${dw.length ? dw.length : ""}</td>
        <td class="num">${st.length ? st.reduce((s, a) => s + a.steps, 0).toLocaleString() : "–"}</td>
        <td class="num">${st.length ? Math.round(avg(st.map(a => a.steps))).toLocaleString() : "–"}</td>
        <td class="num">${mw.length ? mw.reduce((s, a) => s + a.walkMin, 0) : "–"}</td>
        <td class="num">${wa.length ? fmt(avg(wa.map(a => a.water))) : "–"}</td></tr>`;
    });
    h += `<section><h2>Week by week</h2><table><thead><tr><th>Week of</th><th class="num">Avg weight (kg)</th><th class="num">Weigh-ins</th><th class="num">Steps</th><th class="num">Avg steps/day</th><th class="num">Walking (min)</th><th class="num">Water (glasses/day)</th></tr></thead><tbody>${rows.join("")}</tbody></table></section>`;

    // highlights
    const hl = [];
    if (steps.length) { const b = steps.reduce((a, c) => c.steps > a.steps ? c : a); hl.push(`Most steps: <b>${b.steps.toLocaleString()}</b> on ${fmtDate(b.date, { weekday: "short", day: "numeric", month: "short" })}`); }
    if (walk.length) hl.push(`Walking: <b>${walk.reduce((s, a) => s + a.walkMin, 0).toLocaleString()} min</b> in total`);
    if (water.length) hl.push(`Water: <b>${fmt(avg(water.map(a => a.water)))}</b> glasses a day on average (goal ${S.waterGoal}), logged on ${water.length} days`);
    if (W.length) { const lo = W.reduce((a, c) => c.weight < a.weight ? c : a); hl.push(`Lowest weigh-in: <b>${fmt(lo.weight, 2)} kg</b> on ${fmtDate(lo.date)}`); }
    if (trIn.length > 1) hl.push(`7-day average went from <b>${fmt(trIn[0].v, 2)}</b> to <b>${fmt(trIn[trIn.length - 1].v, 2)} kg</b>`);
    if (mIn.length) { const a = mBefore || mIn[0], b = mIn[mIn.length - 1]; hl.push(`Waist: <b>${fmt(b.waist)} cm</b>${a !== b ? ` (${sign(b.waist - a.waist)} cm since ${fmtDate(a.date, { day: "numeric", month: "short" })})` : ""}`); }
    if (hl.length) h += `<section><h2>Highlights</h2><ul>${hl.map(x => `<li>${x}</li>`).join("")}</ul></section>`;

    // food
    const fdays = [...new Set(D.diary.filter(e => inR(e.date)).map(e => e.date))].sort();
    if (fdays.length) {
      NUTRITION.setMyFoods(D.myFoods); NUTRITION.setMatches(D.foodMatches); await NUTRITION.loadFoods();
      const tot = {};
      for (const d of fdays) NUTRITION.add(tot, NUTRITION.forDay(D.diary, D.recipes, d));
      const per = k => (tot[k] || 0) / fdays.length, num = NUTRITION.num, META = NUTRITION.META;
      const macro = [["Calories", per("kcal"), S.kcalGoal, "kcal"], ["Protein", per("protein"), S.proteinGoal, "g"], ["Fiber", per("fiber"), S.fiberGoal, "g"], ["Carbohydrates", per("carbs"), null, "g"], ["Fat", per("fat"), null, "g"]];
      const veg = NUTRITION.VEG_CHECK.map(k => {
        const m = META[k], target = k === "protein" ? (S.proteinGoal || m.dv) : m.dv, pct = per(k) / target * 100;
        const st = pct >= 90 ? ["good", "✓", "On track"] : pct >= 50 ? ["warning", "!", "A bit low"] : ["critical", "✕", "Low"];
        return `<tr><td>${m.label}</td><td class="num">${num(per(k))} ${m.unit}</td><td class="num">${Math.round(pct)}%</td><td><span class="status ${st[0]}"><span class="ico">${st[1]}</span>${st[2]}</span></td></tr>`;
      });
      h += `<section><h2>Food (average of ${fdays.length} logged day${fdays.length > 1 ? "s" : ""})</h2><div class="cols">
        <table><thead><tr><th></th><th class="num">Per day</th><th class="num">Goal</th></tr></thead><tbody>${macro.map(r => `<tr><td>${r[0]}</td><td class="num">${num(r[1])} ${r[3]}</td><td class="num muted">${r[2] ? num(r[2]) + " " + r[3] : ""}</td></tr>`).join("")}</tbody></table>
        <table><thead><tr><th>Vegetarian check</th><th class="num">Per day</th><th class="num">% of target</th><th></th></tr></thead><tbody>${veg.join("")}</tbody></table>
      </div><p class="small muted">Food values from the USDA FoodData Central database; supplements are not included.</p></section>`;
    }

    if (mIn.length) h += `<section><h2>Body measurements (cm)</h2><table><thead><tr><th>Date</th><th class="num">Waist</th><th class="num">Hips</th><th class="num">Chest</th><th>Note</th></tr></thead><tbody>${D.measures.filter(r => inR(r.date)).map(r => `<tr><td>${fmtDate(r.date)}</td><td class="num">${fmt(r.waist)}</td><td class="num">${fmt(r.hips)}</td><td class="num">${fmt(r.chest)}</td><td class="muted">${esc(r.note)}</td></tr>`).join("")}</tbody></table></section>`;

    const notes = String(P.notes || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (notes.length) h += `<section><h2>Questions and notes</h2><ul class="notes">${notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul></section>`;

    h += `<div class="foot">Made with Weight Tracker. Weights are from the scale (morning reading used for daily averages); steps and water as logged.</div>`;
    document.getElementById("root").innerHTML = h;
    await document.fonts?.ready;
    done({});
  } catch (err) {
    done({ error: "Couldn't build the report: " + err.message });
  }
})();
