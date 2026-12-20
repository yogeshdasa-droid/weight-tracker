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
  const EX = [
    { id: "squats", icon: "🏋️", name: "Squats", kind: "reps", about: "Legs and bottom", color: "#5fe0d0" },
    { id: "pushups", icon: "💪", name: "Push-ups", kind: "reps", about: "Chest and arms (on your knees is fine)", color: "#7fd3e3" },
    { id: "abs", icon: "🔥", name: "Abs (crunches)", kind: "reps", about: "Lying down, knees bent", color: "#9fc3ff" },
    { id: "lunges", icon: "🦵", name: "Lunges", kind: "reps", about: "One foot forward, bend both knees", color: "#ff8f7a" },
    { id: "plank", icon: "🧘", name: "Plank", kind: "hold", about: "On your forearms, body straight", color: "#ffc66b" },
    { id: "rowing", icon: "🚣", name: "Rowing machine", kind: "cardio", unit: "m", about: "Minutes and metres", color: "#c9b0ff" },
    { id: "bike", icon: "🚴", name: "Exercise bike", kind: "cardio", unit: "km", about: "Minutes and km", color: "#8fe3a6" },
    { id: "other", icon: "✨", name: "Other", kind: "free", about: "Yoga, swimming, anything", color: "#ffa8c8" },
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
  let picked = null, showAll = false, preset = null, logging = false;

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

  // ---------- the routine: a few exercises done one after the other, guided ----------
  // Saved as text in settings.exPlan: "squats:3x10,pushups:3x8,plank:2x30" (for plank, seconds)
  const DEFAULT_PLAN = "squats:3x10,pushups:3x8,abs:3x12,plank:2x30";
  const REST = 30, GETREADY = 5;
  function plan() {
    const out = [];
    for (const bit of String(DATA.settings.exPlan || DEFAULT_PLAN).split(",")) {
      const m = bit.match(/^(\w+):(\d+)x(\d+)$/), e = m && EX.find(x => x.id === m[1] && (x.kind === "reps" || x.kind === "hold"));
      if (e && !out.some(o => o.ex === e.id)) out.push({ ex: e.id, sets: Math.min(10, Math.max(1, +m[2])), n: Math.min(600, Math.max(1, +m[3])) });
    }
    return out;
  }
  const planText = list => list.map(o => `${o.ex}:${o.sets}x${o.n}`).join(",");
  const each = o => exOf(o.ex).kind === "hold" ? `${o.sets} × ${o.n} s` : `${o.sets} × ${o.n}`;
  const workSecs = o => exOf(o.ex).kind === "hold" ? o.n : Math.round(o.n * (FIGURES?.period(o.ex) || 3));
  const minutes = list => Math.max(1, Math.round((GETREADY + list.reduce((t, o, i) => t + o.sets * workSecs(o) + (o.sets - 1) * REST + (i ? REST : 0), 0)) / 60));
  let editing = false;
  function routineHtml() {
    const list = plan(), today = iso(new Date());
    const done = list.length && list.every(o => W().some(w => w.date === today && w.ex === o.ex));
    if (editing) return `<form class="exr exr-edit" id="exrForm"><div class="exr-k">Your routine</div><h3>Choose the exercises</h3>
      <p>Tick the ones you want. Plank is in seconds.</p>
      ${EX.filter(e => e.kind === "reps" || e.kind === "hold").map(e => { const o = list.find(x => x.ex === e.id) || { sets: 3, n: e.kind === "hold" ? 30 : 10 };
        return `<div class="exr-row"><label class="check"><input type="checkbox" name="on_${e.id}" ${list.some(x => x.ex === e.id) ? "checked" : ""}> <span>${esc(e.name)}</span></label>
          <label><span>Sets</span> <input type="number" name="sets_${e.id}" min="1" max="10" value="${o.sets}"></label>
          <label><span>${e.kind === "hold" ? "Seconds" : "Reps"}</span> <input type="number" name="n_${e.id}" min="1" max="600" value="${o.n}"></label></div>`; }).join("")}
      <div class="exr-btns"><button class="exr-go" type="submit">Save</button><button type="button" class="exr-alt" data-exr-cancel>Cancel</button></div></form>`;
    if (logging && list.length) return `<form class="exr exr-edit" id="exrLog"><div class="exr-k">Routine</div><h3>What did you do?</h3>
      <p>Untick what you didn't do, and change the numbers if you did more or less. Plank is in seconds.</p>
      <label class="exr-date">Date <input type="date" name="date" value="${today}" max="${today}" required></label>
      ${list.map(o => { const e = exOf(o.ex);
        return `<div class="exr-row"><label class="check"><input type="checkbox" name="on_${e.id}" checked> <span>${esc(e.name)}</span></label>
          <label><span>Sets</span> <input type="number" name="sets_${e.id}" min="1" max="20" value="${o.sets}"></label>
          <label><span>${e.kind === "hold" ? "Seconds" : "Reps"}</span> <input type="number" name="n_${e.id}" min="1" max="1800" value="${o.n}"></label></div>`; }).join("")}
      <div class="exr-btns"><button class="exr-go" type="submit">Save</button><button type="button" class="exr-alt" data-exr-cancel>Cancel</button></div></form>`;
    return `<div class="exr"><div class="exr-k">${done ? "Routine · ✓ Done today" : "Routine"}</div>
      <h3>${list.length ? `${list.length} exercises` : "No exercises in your routine"}</h3>
      <p>${done ? "Well done! All logged for today." : "Done them during the day? Log them here. Click one to log just that one."}</p>
      <div class="exr-btns">${list.length ? `<button type="button" class="exr-go" data-exr-log>✓ Log the routine</button>` : ""}<button type="button" class="exr-alt" data-exr-edit>✏️ Change it</button></div>
      <div class="exr-list">${list.map(o => `<button type="button" class="exr-item" data-exr-one="${o.ex}">${FIG(o.ex)}<b>${esc(exOf(o.ex).name)}</b><span>${each(o)}</span></button>`).join("")}</div></div>`;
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
      ${routineHtml()}
      <h3 class="ex-h3">Log something else</h3>
      <div class="ex-tiles" role="group" aria-label="Choose an exercise">${EX.map(e => `<button type="button" data-ex="${e.id}" class="ex-tile ${picked === e.id ? "on" : ""}" style="--c:${e.color}">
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
    if (ev.target.closest("[data-exr-log]")) { logging = true; editing = false; render(); card.querySelector("#exrLog")?.scrollIntoView({ block: "nearest" }); return; }
    const one = ev.target.closest("[data-exr-one]");
    if (one) { picked = one.dataset.exrOne; preset = plan().find(o => o.ex === picked) || null; render(); const fm = card.querySelector("#exForm"); fm?.scrollIntoView({ block: "center" }); fm?.querySelector("input:not([type=date])")?.focus(); return; }
    if (ev.target.closest("[data-exr-edit]")) { editing = true; logging = false; render(); return; }
    if (ev.target.closest("[data-exr-cancel]")) { editing = logging = false; render(); return; }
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
    if (ev.target.id === "exrForm") {
      const f = ev.target, list = [];
      for (const e of EX) if (f["on_" + e.id]?.checked) list.push({ ex: e.id, sets: +f["sets_" + e.id].value || 1, n: +f["n_" + e.id].value || 1 });
      if (!list.length) return toast("Tick at least one exercise");
      try { await refresh(await api("PUT", "/api/settings", { exPlan: planText(list) })); editing = false; render(); toast("Routine saved ✓"); } catch (err) { toast(err.message); }
      return;
    }
    if (ev.target.id === "exrLog") {
      const f = ev.target, date = f.date.value, todo = plan().filter(o => f["on_" + o.ex]?.checked);
      if (!todo.length) return toast("Tick at least one exercise");
      try {
        const before = streak().cur; let d;
        for (const o of todo) {
          const sets = +f["sets_" + o.ex].value || 1, n = +f["n_" + o.ex].value || 1;
          d = await api("POST", "/api/workouts", { ex: o.ex, date, sets, ...(exOf(o.ex).kind === "hold" ? { sec: n } : { reps: n }) });
        }
        await refresh(d); logging = false; render();
        const st = streak().cur;
        toast(st > 1 && st > before ? `💪 Saved! ${st} days in a row 🔥` : "💪 Routine saved ✓", 4000);
      } catch (err) { toast(err.message); }
      return;
    }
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
      <div class="act">${plan().length ? `<button data-ex-routine>✓ Routine</button>` : ""}<button data-add="exercise">+ Log</button></div></div></div>`;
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

  // ---------- the guided routine: full screen, one set at a time ----------
  // Steps: get ready, then for each exercise its sets with a rest between them, and a rest before the next exercise.
  // Reps are counted at the figure's pace (one each time it goes down and up); a hold counts down. "✓ Done"
  // finishes a set early with the reps planned; "✕ End" saves what's been done. Everything is saved at the end.
  let beepCtx = null;
  function beep(f = 880, ms = 120) {
    if (DATA.settings.achievementSound === false) return;
    try { beepCtx ??= new AudioContext(); const o = beepCtx.createOscillator(), g = beepCtx.createGain(); o.frequency.value = f; g.gain.value = .08;
      o.connect(g).connect(beepCtx.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, beepCtx.currentTime + ms / 1000); o.stop(beepCtx.currentTime + ms / 1000 + .02); } catch {}
  }
  // spoken in the app's language: each piece is translated on its own
  // 🔊 the routine's voice (idea from K-Fitness): an intro, a tip per exercise, "the third set", what's next in the rest, and
  // varied words so it doesn't sound like a machine. Spoken text, so each language has its own (not through i18n.js).
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const VL = {
    en: {
      intro: (n, m, first) => pick([`Let's go! ${n === 1 ? "One exercise" : `${n} exercises`}, about ${m} minutes. First up: ${first}.`, `Here we go: ${n === 1 ? "one exercise" : `${n} exercises`}, about ${m} minutes. We start with ${first}.`, `Ready? ${n === 1 ? "One exercise" : `${n} exercises`}, around ${m} minutes in all. First, ${first}.`]),
      tip: { squats: "Feet apart, push your hips back as if you were sitting down, chest up, knees over your toes.", pushups: "Hands under your shoulders, body in one straight line. On your knees is perfectly fine.",
        abs: "Lie on your back, knees bent. Lift your shoulders a little and breathe out as you go up. Don't pull on your neck.", lunges: "One big step forward, bend both knees, keep your back straight, then switch legs.",
        plank: "On your forearms, elbows under your shoulders, body straight from head to heels. Squeeze your tummy and breathe." },
      set: (k, n) => n === 1 ? "" : k === n ? pick(["Last set.", "Last one!", "Final set."]) : `${["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"][k - 1] || `Set ${k}`} set${k === 1 ? "" : ` of ${n}`}.`,
      work: (hold, x) => hold ? pick([`Hold for ${x} seconds. Go!`, `${x} seconds. Hold it!`, `Hold it, ${x} seconds.`]) : pick([`${x} reps. Go!`, `${x} reps, nice and steady.`, `${x} reps. Follow the figure.`]),
      half: hold => hold ? pick(["Halfway. Keep breathing.", "Halfway there. Stay strong.", "Half done. Keep it straight."]) : pick(["Halfway there!", "Half done, keep going.", "Good, halfway."]),
      ten: () => pick(["Ten seconds left.", "Ten more seconds!", "Last ten seconds."]),
      praise: () => pick(["Well done!", "Nice work!", "Great!", "That's it!", "Good job!", "Brilliant!"]),
      rest: x => pick([`Rest for ${x} seconds.`, `Take ${x} seconds.`, `Breathe. ${x} seconds of rest.`, `Shake it out. ${x} seconds.`]),
      next: name => pick([`Next up: ${name}.`, `Coming next: ${name}.`, `Then we do ${name}.`]),
      ready: () => pick(["Get ready.", "Here we go again.", "Ready?", "Back to it."]),
      end: (all) => all ? pick(["Routine done! Well done, see you next time.", "That's the whole routine. Brilliant work!", "All done! Be proud of yourself."]) : pick(["Good effort. Every bit counts.", "Well done for what you did today."]),
    },
    es: {
      intro: (n, m, first) => pick([`¡Vamos! ${n === 1 ? "Un ejercicio" : `${n} ejercicios`}, unos ${m} minutos. Primero: ${first}.`, `Empezamos: ${n === 1 ? "un ejercicio" : `${n} ejercicios`}, unos ${m} minutos. Abrimos con ${first}.`, `¿Listo? ${n === 1 ? "Un ejercicio" : `${n} ejercicios`}, unos ${m} minutos en total. Primero, ${first}.`]),
      tip: { squats: "Pies separados, lleva la cadera atrás como si te sentaras, pecho arriba y rodillas sobre los pies.", pushups: "Manos debajo de los hombros y el cuerpo recto. Con las rodillas en el suelo está muy bien.",
        abs: "Boca arriba, rodillas dobladas. Sube un poco los hombros y suelta el aire al subir. No tires del cuello.", lunges: "Un paso largo adelante, dobla las dos rodillas, la espalda recta, y cambia de pierna.",
        plank: "Sobre los antebrazos, codos bajo los hombros, el cuerpo recto de la cabeza a los talones. Aprieta la tripa y respira." },
      set: (k, n) => n === 1 ? "" : k === n ? pick(["Última serie.", "¡La última!", "Serie final."]) : `${["Primera", "Segunda", "Tercera", "Cuarta", "Quinta", "Sexta", "Séptima", "Octava", "Novena", "Décima"][k - 1] || `Serie ${k}`} serie${k === 1 ? "" : ` de ${n}`}.`,
      work: (hold, x) => hold ? pick([`Aguanta ${x} segundos. ¡Ya!`, `${x} segundos. ¡Aguanta!`, `Aguanta, ${x} segundos.`]) : pick([`${x} repeticiones. ¡Vamos!`, `${x} repeticiones, con calma.`, `${x} repeticiones. Sigue al muñeco.`]),
      half: hold => hold ? pick(["Mitad. Sigue respirando.", "Ya vas por la mitad. Aguanta.", "La mitad. Mantente recto."]) : pick(["¡Ya vas por la mitad!", "La mitad, sigue así.", "Bien, la mitad."]),
      ten: () => pick(["Quedan diez segundos.", "¡Diez segundos más!", "Últimos diez segundos."]),
      praise: () => pick(["¡Muy bien!", "¡Buen trabajo!", "¡Genial!", "¡Eso es!", "¡Bien hecho!", "¡Estupendo!"]),
      rest: x => pick([`Descansa ${x} segundos.`, `Tómate ${x} segundos.`, `Respira. ${x} segundos de descanso.`, `Suelta los brazos. ${x} segundos.`]),
      next: name => pick([`Ahora toca: ${name}.`, `Lo siguiente: ${name}.`, `Luego hacemos ${name}.`]),
      ready: () => pick(["Prepárate.", "Vamos otra vez.", "¿Listo?", "A por ello."]),
      end: (all) => all ? pick(["¡Tabla terminada! Muy bien, hasta la próxima.", "Eso es toda la tabla. ¡Gran trabajo!", "¡Hecho! Puedes estar orgulloso."]) : pick(["Buen esfuerzo. Todo suma.", "Bien hecho por lo de hoy."]),
    },
  };
  const V = () => VL[window.LANG === "es" ? "es" : "en"];
  const say = (...bits) => { const t = bits.filter(Boolean).join(" "); if (t && localStorage.getItem("exVoice") === "1" && window.VOICE) VOICE.say(t); };
  function guide(list) {
    if (!list.length) return;
    const steps = [{ type: "ready", secs: localStorage.getItem("exVoice") === "1" ? 15 : GETREADY, o: list[0] }];   // time for the intro and the first tip
    list.forEach((o, i) => {
      if (i) steps.push({ type: "rest", secs: REST, o, next: true });
      for (let k = 1; k <= o.sets; k++) { if (k > 1) steps.push({ type: "rest", secs: REST, o }); steps.push({ type: "work", o, set: k }); }
    });
    const doneSets = new Map();   // ex → sets done
    let i = -1, elapsed = 0, lastT = 0, paused = false, timer = null, count = 0, closed = false, cues = {};
    const cue = (k, ...t) => { if (!cues[k]) { cues[k] = 1; say(...t); } };   // once per step
    const box = document.createElement("div");
    box.className = "exg"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    document.body.append(box);
    const step = () => steps[i];
    const kindOf = o => exOf(o.ex).kind;
    const pace = o => FIGURES?.period(o.ex) || 3;
    function next() {
      i++;
      if (i >= steps.length) return finish();
      elapsed = 0; count = 0; paused = false;
      const s = step(), e = exOf(s.o.ex), v = V(), name = tr(e.name), hold = kindOf(s.o) === "hold";
      cues = {};
      if (s.type === "work") say(v.set(s.set, s.o.sets), v.work(hold, s.o.n));
      else if (s.type === "rest") say(v.praise(), v.rest(s.secs), s.next ? v.next(name) : "", s.next ? v.tip[e.id] : "");
      else say(v.intro(list.length, minutes(list), name), v.tip[e.id]);
      draw(true);
    }
    function complete(sets = 1) {
      const s = step();
      if (s.type === "work") { doneSets.set(s.o.ex, (doneSets.get(s.o.ex) || 0) + sets); beep(1175, 180); }
      next();
    }
    function tick() {
      const now = performance.now(), dt = (now - lastT) / 1000; lastT = now;
      if (paused || closed) return;
      elapsed += dt;
      const s = step();
      if (s.type === "work" && kindOf(s.o) === "reps") {
        const c = Math.min(s.o.n, Math.floor(elapsed / pace(s.o)));
        if (c !== count) { count = c; if (c < s.o.n) beep(660, 60); if (s.o.n >= 8 && c === Math.floor(s.o.n / 2)) cue("half", V().half(false)); }
        if (count >= s.o.n) return complete();
      } else {
        const total = s.type === "work" ? s.o.n : s.secs, left = Math.ceil(total - elapsed);
        if (left !== count) { count = left; if (left <= 3 && left > 0) beep(880, 90);
          if (s.type === "work" && total >= 20 && left === Math.ceil(total / 2) && total / 2 > 10) cue("half", V().half(true));
          if (s.type === "work" && total >= 25 && left === 10) cue("ten", V().ten());
          if (s.type === "rest" && left === 5) cue("ready", V().ready()); }
        if (elapsed >= total) return complete();
      }
      draw(false);
    }
    // full redraw when the step changes; otherwise just the numbers and the ring
    function draw(full) {
      const s = step(), e = exOf(s.o.ex), work = s.type === "work", hold = kindOf(s.o) === "hold";
      const total = work ? (hold ? s.o.n : s.o.n * pace(s.o)) : s.secs, frac = Math.min(1, elapsed / total);
      const big = work && !hold ? `${count}<small>/${s.o.n}</small>` : `${Math.max(0, Math.ceil(total - elapsed))}<small>s</small>`;
      const pos = list.findIndex(o => o.ex === s.o.ex) + 1;
      if (full) {
        box.innerHTML = `<div class="exg-in" style="--c:${e.color}">
          <div class="exg-top"><span>${list.length > 1 ? `<span>Exercise ${pos} of ${list.length}</span>` : ""}</span>
            <label class="exg-voice" title="Say each step out loud"><input type="checkbox" id="exgVoice" ${localStorage.getItem("exVoice") === "1" ? "checked" : ""}> 🔊</label>
            <button type="button" class="exg-x" data-g="end" title="End and save what's done" aria-label="End and save what's done">✕</button></div>
          <div class="exg-k">${s.type === "ready" ? "Get ready" : s.type === "rest" ? (s.next ? "Rest · next up" : "Rest") : `<span>Set ${s.set} of ${s.o.sets}</span>`}</div>
          <h2>${esc(e.name)}</h2>
          <div class="exg-fig">${FIGURES ? FIGURES.svg(e.id, { still: !work, pace: pace(s.o) }) : ""}</div>
          <div class="exg-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="exg-track"/><circle cx="50" cy="50" r="44" class="exg-bar" pathLength="100"/></svg><div class="exg-big"></div></div>
          <div class="exg-sub">${work ? (hold ? "Hold it, breathe calmly" : "Follow the figure's pace") : `${each(s.o)}`}</div>
          <div class="exg-btns">${work ? `<button type="button" data-g="done">✓ Done</button>` : `<button type="button" data-g="skip">⏭ Skip the rest</button>`}
            <button type="button" data-g="pause">${paused ? "▶ Go on" : "⏸ Pause"}</button>${work ? `<button type="button" data-g="skipset" class="exg-alt">Skip this set</button>` : ""}</div></div>`;
        const svg = box.querySelector("svg.fig"); if (svg) svg.dataset.t0 = performance.now() - elapsed * 1000;
      }
      box.querySelector(".exg-big").innerHTML = big;
      box.querySelector(".exg-bar").style.strokeDashoffset = 100 - frac * 100;
    }
    async function finish(early) {
      if (closed) return; closed = true; clearInterval(timer); window.VOICE?.stop?.();
      const done = list.filter(o => doneSets.get(o.ex));
      const total = list.reduce((t, o) => t + o.sets, 0), got = [...doneSets.values()].reduce((a, b) => a + b, 0);
      box.innerHTML = `<div class="exg-in exg-end"><div class="exg-k">${done.length ? (early ? "Ended" : "Routine done!") : "Nothing saved"}</div>
        <h2>${done.length ? (got >= total ? "🎉 Well done!" : "💪 Good effort") : "Maybe later 🙂"}</h2>
        <p>${done.map(o => `${exOf(o.ex).icon} <span>${esc(exOf(o.ex).name)}</span>: ${kindOf(o) === "hold" ? `${doneSets.get(o.ex)} × ${o.n} s` : `${doneSets.get(o.ex)} × ${o.n}`}`).join("<br>")}</p>
        <div class="exg-btns"><button type="button" data-g="close">Close</button></div></div>`;
      if (!done.length) return;
      if (!early) say(V().end(got >= total));
      try {
        let r;
        for (const o of done) r = await api("POST", "/api/workouts", { ex: o.ex, date: iso(new Date()), sets: doneSets.get(o.ex), ...(kindOf(o) === "hold" ? { sec: o.n } : { reps: o.n }), note: "" });
        if (r) await refresh(r);
        toast(done.length === 1 ? `💪 Saved: ${tr(exOf(done[0].ex).name)}` : `💪 Saved: ${done.length} exercises`, 4000);
      } catch (err) { toast(err.message); }
    }
    function close() { closed = true; clearInterval(timer); document.removeEventListener("keydown", key); window.VOICE?.stop?.(); box.remove(); render(); }
    const key = ev => { if (ev.key === "Escape") { closed ? close() : finish(true); } else if (ev.key === " " && !closed) { ev.preventDefault(); box.querySelector("[data-g=pause]")?.click(); } };
    document.addEventListener("keydown", key);
    box.addEventListener("change", ev => { if (ev.target.id === "exgVoice") localStorage.setItem("exVoice", ev.target.checked ? "1" : "0"); });
    box.addEventListener("click", ev => {
      const g = ev.target.closest("[data-g]")?.dataset.g;
      if (!g) return;
      if (g === "close") return close();
      if (g === "end") return finish(true);
      if (g === "done") return complete();
      if (g === "skip" || g === "skipset") return complete(0);
      if (g === "pause") { paused = !paused; lastT = performance.now(); ev.target.textContent = tr(paused ? "▶ Go on" : "⏸ Pause");
        const svg = box.querySelector("svg.fig"); if (svg && step().type === "work") { if (paused) svg.setAttribute("data-still", ""); else { svg.removeAttribute("data-still"); svg.dataset.t0 = performance.now() - elapsed * 1000; } } }
    });
    lastT = performance.now(); next();
    timer = setInterval(tick, 100);
    box.querySelector("[data-g]")?.focus();
  }

  // "▶ Routine" on the Today tile starts the routine straight away
  document.addEventListener("click", ev => { if (ev.target.closest("[data-ex-routine]")) { ev.stopPropagation(); logging = true; editing = false; open(); card.querySelector("#exrLog")?.scrollIntoView({ block: "center" }); } }, true);

  const prev = window.renderActivity;
  window.renderActivity = () => { prev?.(); if (!tab.hidden) render(); };
  window.EXERCISE = { EX, totals, streak, todayTile, coachLine, sheet, open, amount, label, plan, guide };
})();
