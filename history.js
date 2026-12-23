// 📊 History tab: everything that's past, in one place (2026-12-23). 👥 Everyone: the totals since the start, Together week by
// week (together.js) and a table per week, newest first: a row per person (me, the others on this PC, friends online), a column
// per day and the week's total, in km, steps or minutes. 📆 Day by day: my own days, or another person's (days.js).
// Uses helpers from index.html: esc, fmt, DATA.
(() => {
  const root = document.getElementById("tab-history");
  if (!root) return;
  const METRICS = [["km", "Km"], ["steps", "Steps"], ["minutes", "Time"]];
  const STEP = 4;   // weeks shown at first, and added by the button
  let metric = localStorage.getItem("histMetric") || "km", shown = STEP;

  root.innerHTML = `<nav class="seg subtabs" id="hiNav" aria-label="History"><button data-hs="all">👥 Everyone</button><button data-hs="days">📆 Day by day</button></nav>
    <div id="hiAll"><div id="hiTop"></div><div id="hiWeeks"></div></div><div id="hiDays" hidden></div>`;
  const top = root.querySelector("#hiTop"), list = root.querySelector("#hiWeeks"), pane = { all: root.querySelector("#hiAll"), days: root.querySelector("#hiDays") };
  if (window.TOGETHER) top.after(TOGETHER.box);
  let sub = localStorage.getItem("hiSub") === "days" ? "days" : "all";
  window.HISTORY_TAB = name => {
    if (pane[name]) localStorage.setItem("hiSub", sub = name);
    for (const k in pane) pane[k].hidden = k !== sub;
    root.querySelectorAll("#hiNav button").forEach(b => { b.classList.toggle("on", b.dataset.hs === sub); b.setAttribute("aria-pressed", b.dataset.hs === sub); });
  };
  HISTORY_TAB();
  root.querySelector("#hiNav").addEventListener("click", e => { const b = e.target.closest("[data-hs]"); if (b) { HISTORY_TAB(b.dataset.hs); render(); window.scrollTo(0, 0); } });

  const iso = d => d.toLocaleDateString("en-CA");
  const date = (ds, o) => new Date(ds + "T12:00").toLocaleDateString("en-GB", o);
  const short = ds => date(ds, { day: "numeric", month: "short" });
  const time = m => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`; };
  const txt = (v, m = metric) => m === "km" ? `${fmt(v, 2)} km` : m === "steps" ? Math.round(v).toLocaleString() : time(v);
  const face = p => p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(p.icon);

  // a day with steps but no time typed: the time at a casual pace, shown with ≈
  const withTime = p => ({ ...p, days: new Map([...p.days].map(([d, x]) => [d, x.steps && x.km && !x.minutes ? { ...x, minutes: x.km / 4.8 * 60, about: true } : x])) });

  // the highest total wins the crown (two the same: both; nobody has walked: none)
  const best = vals => { const m = Math.max(0, ...vals.map(v => v || 0)); return vals.map(v => m > 0 && v === m); };

  function week(L, monday, today) {
    const T = window.TOGETHER, days = Array.from({ length: 7 }, (_, i) => T.plus(monday, i));
    const totals = L.map(p => {
      const s = T.sumWeek(p.days, monday)?.[metric] ?? null, w = p.weeks.get(monday)?.[metric] ?? null;
      return w != null && days.some(d => !p.days.has(d)) && w > (s || 0) * 1.02 ? w : s;   // an old week of a friend: only its total is known
    });
    const crown = best(totals), top = days.map(d => best(L.map(p => p.days.get(d)?.[metric] ?? null)));
    const thisWeek = days.includes(today);
    const cell = (p, r, d, i) => {
      if (d > today) return `<td class="num later"></td>`;
      const x = p.days.get(d), v = x?.[metric];
      if (!x || !(x.steps || x.km || x.minutes)) return `<td class="num none ${d === today ? "now" : ""}">${d === today ? "nothing yet" : "–"}</td>`;
      const all = [x.steps ? `${Math.round(x.steps).toLocaleString()} steps` : "", x.km ? txt(x.km, "km") : "", x.minutes ? (x.about ? "≈ " : "") + time(x.minutes) : ""].filter(Boolean);
      const under = metric === "steps" ? (x.km ? txt(x.km, "km") : "") : x.steps ? `${Math.round(x.steps).toLocaleString()} steps` : "";
      return `<td class="num ${d === today ? "now" : ""}" title="${esc(`${p.name}, ${date(d, { weekday: "long", day: "numeric", month: "long" })}\n${all.join("\n")}`)}">${
        v ? `<span class="${top[i][r] && L.length > 1 ? "hi-top" : ""}">${metric === "minutes" && x.about ? "≈ " : ""}${esc(txt(v))}</span>` : `<span class="muted">–</span>`}${under ? `<small>${esc(under)}</small>` : ""}</td>`;
    };
    return `<section class="card hi-card"><h2>${thisWeek ? "This week" : `${short(monday)} – ${short(days[6])}`}</h2>
      <div class="hi-scroll"><table class="hi"><thead><tr><th></th>${days.map(d => `<th class="num ${d === today ? "now" : ""}">${d === today ? "Today" : date(d, { weekday: "short", day: "numeric" })}</th>`).join("")}<th class="num">Total</th></tr></thead>
      <tbody>${L.map((p, r) => `<tr><th scope="row" style="--who:${p.color}"><span class="hi-who"><i>${face(p)}</i><b data-notr>${esc(p.name)}</b></span></th>${days.map((d, i) => cell(p, r, d, i)).join("")}<td class="num hi-tot">${
        totals[r] ? `${crown[r] && L.length > 1 ? "👑 " : ""}${esc(txt(totals[r]))}` : `<span class="muted">–</span>`}</td></tr>`).join("")}</tbody></table></div></section>`;
  }

  function render() {
    if (root.hidden || !DATA?.settings) return;
    if (sub === "days") return window.renderDays?.();
    window.TOGETHER.render();
    const T = window.TOGETHER, L = T.list().map(withTime), today = iso(new Date());
    const dow = (new Date().getDay() + 6) % 7, thisMon = T.plus(today, -dow);
    // every week from this one back to the first with something in it
    const did = p => [...p.days].filter(([d, x]) => d <= today && (x.steps || x.km || x.minutes)).map(([d]) => d).concat([...p.weeks.keys()]);
    const first = L.flatMap(did).sort()[0] || today, weeks = [];
    for (let m = thisMon; T.plus(m, 6) >= first; m = T.plus(m, -7))
      if (m === thisMon || L.some(p => T.sumWeek(p.days, m)?.steps || T.sumWeek(p.days, m)?.minutes || T.sumWeek(p.days, m)?.km || p.weeks.get(m)?.steps)) weeks.push(m);
    // since everyone started together from 0 (settings.achStart)
    const start = DATA.settings.achStart, sums = start && start <= today ? L.map(p => {
      let s = 0; for (const [d, x] of p.days) if (d >= start && d <= today) s += x[metric] || 0; return s; }) : null;
    const crown = sums && best(sums);
    const left = list.querySelectorAll(".hi-scroll"), keep = [...left].map(x => x.scrollLeft);
    top.innerHTML = `<section class="card"><div class="chart-head"><h2 style="margin:0">📊 What everyone did</h2>
        <div class="seg" role="group" aria-label="Show">${METRICS.map(([k, t]) => `<button type="button" data-hi="${k}" class="${metric === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
      ${sums ? `<p class="hint" style="margin:10px 0 6px">Since ${esc(short(start))}</p><div class="hi-sums">${L.map((p, i) => ({ p, v: sums[i], c: crown[i] })).sort((a, b) => b.v - a.v).map(({ p, v, c }) =>
        `<div style="--who:${p.color}"><span class="hi-who"><i>${face(p)}</i><b data-notr>${esc(p.name)}</b></span><strong>${c && L.length > 1 ? "👑 " : ""}${esc(txt(v))}</strong></div>`).join("")}</div>` : ""}</section>`;
    list.innerHTML = `${weeks.slice(0, shown).map(m => week(L, m, today)).join("")}
      ${weeks.length > shown ? `<p style="text-align:center"><button type="button" data-hi-more>Show older weeks</button></p>` : ""}`;
    list.querySelectorAll(".hi-scroll").forEach((x, i) => { x.scrollLeft = keep[i] || 0; });
  }

  root.addEventListener("click", e => {
    const b = e.target.closest("[data-hi]"); if (b) { metric = b.dataset.hi; localStorage.setItem("histMetric", metric); return render(); }
    if (e.target.closest("[data-hi-more]")) { shown += STEP; render(); }
  });
  setInterval(() => { if (!document.hidden) render(); }, 60e3);   // the others' new steps, and midnight
  window.renderHistory = render;
})();
