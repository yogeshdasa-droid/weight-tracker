// 💪 Other exercise, on the Activity tab: squats, push-ups, abs, lunges, plank, rowing machine, exercise bike, or any other.
// Each session: { id, date, time, ex, name (for "other"), sets, reps, sec (plank: each hold), minutes, km, note }.
// Shown: today's chips, this week against last week, a streak, and all sessions (folded). Also on Today, in ＋ Add,
// in the coach's data, the Excel export and the badges (achievements.js reads EXERCISE.totals()).
// Uses helpers from index.html: api, toast, esc, refresh, fmtDate, DATA.
(() => {
  const tab = document.getElementById("tab-activity");
  const iso = d => d.toLocaleDateString("en-CA");
  const DAY = 864e5;
  const ES = () => window.LANG === "es";
  const nf = (v, d = 0) => (+v || 0).toLocaleString(ES() ? "es-ES" : "en-GB", { minimumFractionDigits: 0, maximumFractionDigits: d });
  // kind: reps (sets × reps), hold (sets × seconds), cardio (minutes and a distance), free (a name, minutes and/or reps)
  // gone: no tile any more (2026-12-22, the user asked); sessions already logged still show
  const EX = [
    { id: "squats", icon: "🏋️", name: "Squats", kind: "reps", about: "Legs and bottom", color: "#5fe0d0" },
    { id: "pushups", icon: "💪", name: "Push-ups", kind: "reps", about: "Chest and arms (on your knees is fine)", color: "#7fd3e3" },
    { id: "abs", icon: "🔥", name: "Abs (crunches)", kind: "reps", about: "Lying down, knees bent", color: "#9fc3ff" },
    { id: "lunges", icon: "🦵", name: "Lunges", kind: "reps", about: "One foot forward, bend both knees", color: "#ff8f7a" },
    { id: "plank", icon: "🧘", name: "Plank", kind: "hold", about: "On your forearms, body straight", color: "#ffc66b" },
    { id: "rowing", icon: "🚣", name: "Rowing machine", kind: "cardio", unit: "m", about: "Minutes and metres", color: "#c9b0ff" },
    { id: "bike", icon: "🚴", name: "Exercise bike", kind: "cardio", unit: "km", about: "Minutes and km", color: "#8fe3a6", gone: true },
    { id: "other", icon: "✨", name: "Other", kind: "free", about: "Yoga, swimming, anything", color: "#ffa8c8", gone: true },
  ];
  const exOf = id => EX.find(e => e.id === id) || EX[EX.length - 1];
  const W = () => DATA.workouts || [];
  const tr = s => window.tr ? window.tr(s) : s;
  const label = w => w.ex === "other" ? (w.name || tr("Other")) : tr(exOf(w.ex).name);
  // what a session amounts to, in words: "3 × 12 (36)", "2 × 45 s", "20 min · 4,000 m"
  function amount(w) {
    const e = exOf(w.ex), parts = [];
    if (e.kind === "reps" || (e.kind === "free" && w.reps)) parts.push(w.sets > 1 ? `${w.sets} × ${w.reps} (${w.sets * w.reps})` : `${w.reps}`);
    if (e.kind === "hold") parts.push(w.sets > 1 ? `${w.sets} × ${secs(w.sec)}` : secs(w.sec));
    if (w.minutes) parts.push(`${nf(w.minutes)} min`);
    if (w.km) parts.push(e.unit === "m" ? `${nf(w.km * 1000)} m` : `${nf(w.km, 1)} km`);
    return parts.join(" · ");
  }
  const secs = s => s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? " " + (s % 60) + " s" : ""}` : `${s} s`;
  const mondayOf = d => { const x = new Date(d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return iso(x); };
  // longest and current run of days with exercise
  function streak() {
    const days = new Set(W().map(w => w.date));
    let cur = 0; const d = new Date(); if (!days.has(iso(d))) d.setDate(d.getDate() - 1);
    while (days.has(iso(d))) { cur++; d.setDate(d.getDate() - 1); }
    if (window.STREAK) cur = STREAK.kind(days).cur;   // shown: the kind streak (a free day a week, 🤒 days); best (for the badges) stays strict
    let best = 0, run = 0, prev = null;
    for (const x of [...days].sort()) { run = prev && (new Date(x + "T12:00") - new Date(prev + "T12:00")) / DAY === 1 ? run + 1 : 1; best = Math.max(best, run); prev = x; }
    return { cur, best, days: days.size };
  }
  // totals for the badges: reps per exercise, longest plank hold, km rowed and cycled
  function totals() {
    const t = { squats: 0, pushups: 0, abs: 0, lunges: 0, plankMax: 0, rowKm: 0, bikeKm: 0, sessions: W().length, ...streak() };
    for (const w of W()) {
      if (w.ex in t && w.reps) t[w.ex] += (w.sets || 1) * w.reps;
      if (w.ex === "plank") t.plankMax = Math.max(t.plankMax, w.sec || 0);
      if (w.ex === "rowing") t.rowKm += w.km || 0;
      if (w.ex === "bike") t.bikeKm += w.km || 0;
    }
    return t;
  }

  const card = document.createElement("section");
  card.className = "card"; card.id = "exCard";
  (document.getElementById("tmCard") || tab.lastElementChild).after(card);
  let picked = null, showAll = false, preset = null;

  function form(e) {
    const o = preset && preset.ex === e.id ? preset : null;   // from a routine tile: the routine's sets and reps
    const last = o ? (e.kind === "hold" ? { sets: o.sets, sec: o.n } : { sets: o.sets, reps: o.n }) : [...W()].reverse().find(w => w.ex === e.id) || {};
    const v = (k, d = "") => last[k] ?? d;
    const today = iso(new Date());
    let f = `<label>Date <input type="date" name="date" value="${today}" max="${today}" required></label>`;
    if (e.kind === "free") f += `<label style="flex:1;min-width:160px">Exercise <input type="text" name="name" maxlength="40" placeholder="Yoga, swimming, dumbbells…" value="${esc(v("name"))}" required></label>`;
    if (e.kind === "reps" || e.kind === "hold") f += `<label>Sets <input type="number" name="sets" min="1" max="20" value="${v("sets", 3)}" required style="width:80px"></label>`;
    if (e.kind === "reps") f += `<label>Reps each <input type="number" name="reps" min="1" max="500" value="${v("reps", 10)}" required style="width:90px"></label>`;
    if (e.kind === "free") f += `<label>Reps <input type="number" name="reps" min="0" max="5000" value="${v("reps")}" style="width:90px"></label>`;
    if (e.kind === "hold") f += `<label>Seconds each <input type="number" name="sec" min="5" max="1800" value="${v("sec", 30)}" required style="width:100px"></label>`;
    if (e.kind === "cardio" || e.kind === "free") f += `<label>Minutes <input type="number" name="minutes" min="1" max="600" value="${v("minutes", e.kind === "cardio" ? 20 : "")}" ${e.kind === "cardio" ? "required" : ""} style="width:90px"></label>`;
    if (e.kind === "cardio") f += `<label>${e.unit === "m" ? "Metres" : "Km"} <input type="number" name="dist" min="0" step="${e.unit === "m" ? 10 : 0.1}" max="${e.unit === "m" ? 100000 : 500}" value="${last.km ? (e.unit === "m" ? Math.round(last.km * 1000) : last.km) : ""}" style="width:100px"></label>`;
    f += `<label style="flex:1;min-width:140px">Note <input type="text" name="note" maxlength="200"></label>`;
    return `<form id="exForm" class="ex-form"><div class="ex-form-h"><b>${e.icon} <span>${esc(e.name)}</span></b>${o ? ` <span class="muted">· <span>filled in from your routine</span></span>` : last.id ? ` <span class="muted">· <span>filled in like last time</span></span>` : ""}</div>
      <div class="row">${f}</div><div class="row" style="margin-top:8px"><button class="primary" type="submit">Save</button><button type="button" data-ex-cancel>Cancel</button></div></form>`;
  }

  const FIG = (id, o) => window.FIGURES ? FIGURES.svg(id, o) : `<span class="ex-emoji">${exOf(id).icon}</span>`;
  // the last time, in words: "Yesterday: 3 × 12 (36)", "12 Dec: 20 min", "Not done yet"
  function lastLine(id) {
    const w = [...W()].filter(x => x.ex === id).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""))).pop();
    if (!w) return esc(tr("Not done yet"));
    const ago = Math.round((new Date(iso(new Date()) + "T12:00") - new Date(w.date + "T12:00")) / DAY);
    return `<span>${ago === 0 ? "Today" : ago === 1 ? "Yesterday" : esc(new Date(w.date + "T12:00").toLocaleDateString(ES() ? "es-ES" : "en-GB", { day: "numeric", month: "short" }))}</span>: ${esc(amount(w))}`;
  }

  // ---------- the routine (settings.exPlan): no longer shown since 2026-12-20, still shared with friends ----------
  // Saved as text in settings.exPlan: "squats:3x10,pushups:3x8,plank:2x30" (for plank, seconds)
  const DEFAULT_PLAN = "squats:3x10,pushups:3x8,abs:3x12,plank:2x30";
  function plan() {
    const out = [];
    for (const bit of String(DATA.settings.exPlan || DEFAULT_PLAN).split(",")) {
      const m = bit.match(/^(\w+):(\d+)x(\d+)$/), e = m && EX.find(x => x.id === m[1] && (x.kind === "reps" || x.kind === "hold"));
      if (e && !out.some(o => o.ex === e.id)) out.push({ ex: e.id, sets: Math.min(10, Math.max(1, +m[2])), n: Math.min(600, Math.max(1, +m[3])) });
    }
    return out;
  }
  function render() {
    if (!DATA?.settings) return;
    const today = iso(new Date()), mon = mondayOf(new Date()), lastMon = mondayOf(new Date(Date.now() - 7 * DAY));
    const todayW = W().filter(w => w.date === today), st = streak();
    // this week and last week, per exercise
    const sum = (list) => { const m = new Map(); for (const w of list) { const k = w.ex === "other" ? "other:" + (w.name || "") : w.ex, x = m.get(k) || { w, n: 0, reps: 0, sec: 0, minutes: 0, km: 0 };
      x.n++; x.reps += (w.sets || 1) * (w.reps || 0); x.sec = Math.max(x.sec, w.sec || 0); x.minutes += w.minutes || 0; x.km += w.km || 0; m.set(k, x); } return m; };
    const thisW = sum(W().filter(w => w.date >= mon)), prevW = sum(W().filter(w => w.date >= lastMon && w.date < mon));
    const line = (x) => { const e = exOf(x.w.ex), p = []; if (x.reps) p.push(`${nf(x.reps)} ${tr("reps")}`); if (e.kind === "hold") p.push(`${tr("best")} ${secs(x.sec)}`); if (x.minutes) p.push(`${nf(x.minutes)} min`); if (x.km) p.push(e.unit === "m" ? `${nf(x.km * 1000)} m` : `${nf(x.km, 1)} km`); return p.join(" · "); };
    const all = [...W()].sort((a, b) => (b.date + (b.time || "")).localeCompare(a.date + (a.time || "")));
    card.innerHTML = `<div class="chart-head"><h2 style="margin:0">💪 Other exercise</h2>
        <span class="muted">${st.cur ? `🔥 <span>${st.cur}-day streak</span> · ` : ""}<span>${thisW.size ? `${[...thisW.values()].reduce((t, x) => t + x.n, 0)} sessions this week` : "Nothing this week yet"}</span></span></div>
      <h3 class="ex-h3">Log an exercise</h3>
      <div class="ex-tiles" role="group" aria-label="Choose an exercise">${EX.filter(e => !e.gone).map(e => `<button type="button" data-ex="${e.id}" class="ex-tile ${picked === e.id ? "on" : ""}" style="--c:${e.color}">
        <b>${esc(e.name)}</b><span class="ex-about">${esc(e.about)}</span>${FIG(e.id)}<span class="ex-last">${lastLine(e.id)}</span></button>`).join("")}</div>
      ${picked ? form(exOf(picked)) : ""}
      ${todayW.length ? `<div class="ex-chips"><b>Today:</b> ${todayW.map(w => `<span class="ex-chip">${exOf(w.ex).icon} <span data-notr>${esc(label(w))}</span> ${esc(amount(w))}</span>`).join("")}</div>` : ""}
      ${thisW.size || prevW.size ? `<table class="ex-week"><thead><tr><th></th><th>This week</th><th>Last week</th></tr></thead><tbody>
        ${[...new Set([...thisW.keys(), ...prevW.keys()])].map(k => { const a = thisW.get(k), b = prevW.get(k), w = (a || b).w;
          return `<tr><td>${exOf(w.ex).icon} <span data-notr>${esc(label(w))}</span></td><td>${a ? esc(line(a)) : "–"}</td><td class="muted">${b ? esc(line(b)) : "–"}</td></tr>`; }).join("")}</tbody></table>` : ""}
      ${all.length ? `<details class="fold" ${showAll ? "open" : ""}><summary>All sessions (${all.length})</summary><table class="ex-list"><tbody>
        ${all.slice(0, showAll === "all" ? all.length : 15).map(w => `<tr><td class="muted">${fmtDate(w.date)}</td><td>${exOf(w.ex).icon} <span data-notr>${esc(label(w))}</span></td><td>${esc(amount(w))}</td><td class="muted" data-notr>${esc(w.note || "")}</td>
          <td><button type="button" class="link danger" data-ex-del="${w.id}" title="Delete" aria-label="Delete">🗑</button></td></tr>`).join("")}</tbody></table>
        ${all.length > 15 && showAll !== "all" ? `<button type="button" class="link" data-ex-all>Show all</button>` : ""}</details>` : ""}`;
  }

  card.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-ex]");
    if (b) { picked = picked === b.dataset.ex ? null : b.dataset.ex; preset = null; render(); card.querySelector("#exForm input:not([type=date])")?.focus(); return; }
    if (ev.target.closest("[data-ex-cancel]")) { picked = preset = null; render(); return; }
    if (ev.target.closest("[data-ex-all]")) { showAll = "all"; render(); return; }
    const del = ev.target.closest("[data-ex-del]");
    if (del) {
      if (!confirm((window.tr || (s => s))("Delete this session?"))) return;
      try { showAll = showAll || true; await refresh(await api("DELETE", "/api/workouts/" + del.dataset.exDel)); toast("Deleted"); } catch (e) { toast(e.message); }
    }
  });
  card.addEventListener("toggle", ev => { if (ev.target.matches("details.fold")) showAll = ev.target.open ? (showAll || true) : false; }, true);
  card.addEventListener("submit", async ev => {
    ev.preventDefault();
    const f = ev.target, e = exOf(picked), val = n => f[n]?.value ?? "";
    const body = { ex: e.id, date: val("date"), name: val("name"), sets: val("sets"), reps: val("reps"), sec: val("sec"), minutes: val("minutes"), note: val("note") };
    if (f.dist?.value) body.km = e.unit === "m" ? +f.dist.value / 1000 : +f.dist.value;
    if (e.kind === "free" && !body.reps && !body.minutes) return toast("Add the minutes or the reps");
    try {
      const before = streak().cur;
      await refresh(await api("POST", "/api/workouts", body));
      picked = preset = null; render();
      const st = streak().cur;
      toast(st > 1 && st > before ? `💪 Saved! ${st} days in a row 🔥` : `💪 Saved: ${label(body.ex === "other" ? body : { ex: body.ex })}`, 4000);
    } catch (err) { toast(err.message); }
  });

  // on the Today tab: what's done today, and a button to log
  function todayTile() {
    const today = iso(new Date()), T = W().filter(w => w.date === today);
    return `<div class="td-tile ${T.length ? "done" : ""}" data-go="activity:exercise"><div class="td-big">💪</div><div><div class="k">Exercise today</div>
      <div class="v">${T.length ? `${T.length} <small>${T.length === 1 ? "session" : "sessions"}</small>` : "Not yet"}</div>
      <div class="s">${T.length ? T.map(w => `${exOf(w.ex).icon} ${esc(amount(w))}`).join(" · ") : "Squats, push-ups, abs, rowing…"}</div>
      <div class="act"><button data-add="exercise">+ Log</button></div></div></div>`;
  }
  // for the coach: the last 28 days
  function coachLine() {
    const from = iso(new Date(Date.now() - 28 * DAY)), L = W().filter(w => w.date >= from);
    return L.length ? "Other exercise, last 28 days: " + L.map(w => `${w.date} ${label(w)} ${amount(w)}`).join("; ") : "";
  }
  function sheet() {
    return { name: "Exercise", rows: [["Date", "Time", "Exercise", "Sets", "Reps each", "Seconds each", "Minutes", "Distance (km)", "Note"],
      ...W().map(w => [w.date, w.time || "", label(w), w.sets ?? null, w.reps ?? null, w.sec ?? null, w.minutes ?? null, w.km ?? null, w.note || ""])] };
  }
  function open() { showTab("activity:exercise"); picked = picked || null; render(); card.scrollIntoView({ block: "center" }); card.classList.add("flash"); setTimeout(() => card.classList.remove("flash"), 1400); card.querySelector("[data-ex]")?.focus(); }

  const prev = window.renderActivity;
  window.renderActivity = () => { prev?.(); if (!tab.hidden) render(); };
  window.EXERCISE = { EX, totals, streak, todayTile, coachLine, sheet, open, amount, label, plan };
})();
