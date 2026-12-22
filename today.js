// Today tab: the first screen. Today's weigh-in, steps, food and water at a glance,
// what's still to do (import steps, measure your waist), your route, the next achievement and the coach's tips.
// Uses helpers from index.html: $, api, toast, esc, fmt, fmtDate, refresh, DATA, showTab, quickAdd,
// dailyValues, trendSeries, gotoMeasures, WALK; and TREADMILL, ACH_NEXT, COACH_TIPS, NUTRITION when loaded.
(() => {
  const root = document.getElementById("tab-today");
  const DAY = 864e5;
  const iso = d => d.toLocaleDateString("en-CA");
  const short = ds => new Date(ds + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const n0 = v => v == null ? "–" : Math.round(v).toLocaleString();
  const css = document.createElement("style");
  css.textContent = `
  .td-hello { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; margin: 4px 0 14px; }
  .td-hello h2 { margin: 0; font-size: 22px; }
  .td-todo { display: flex; flex-direction: column; gap: 8px; margin-bottom: 18px; }
  .td-todo > div { display: flex; align-items: center; gap: 12px; background: var(--surface-1); border: 1px solid var(--border); border-left: 4px solid var(--series-2); border-radius: 10px; padding: 10px 14px; }
  .td-todo .ico { font-size: 22px; }
  .td-todo .txt { flex: 1; }
  .td-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 18px; }
  .td-tile { text-align: left; display: flex; gap: 14px; align-items: center; background: var(--surface-1); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; cursor: pointer; transition: border-color .15s, transform .15s; }
  .td-tile:hover { border-color: var(--series-1); transform: translateY(-1px); }
  .td-tile.done { border-color: var(--goal); }
  .td-tile .k { color: var(--text-secondary); font-size: 13px; }
  .td-tile .v { font-size: 22px; font-weight: 650; font-variant-numeric: tabular-nums; }
  .td-tile .v small { font-size: 13px; font-weight: 400; color: var(--text-secondary); }
  .td-tile .s { color: var(--text-secondary); font-size: 12.5px; }
  .td-tile .act { margin-top: 6px; display: flex; gap: 6px; flex-wrap: wrap; }
  .td-tile .act button { padding: 3px 10px; font-size: 13px; white-space: nowrap; }
  .td-big { font-size: 30px; width: 64px; text-align: center; flex: none; }
  .td-ring { flex: none; }
  .td-ring text { font-size: 20px; }
  .td-route { background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 14%, var(--surface-1)), var(--surface-1) 70%); }
  .td-route h2 { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; } .td-route h2 .muted { font-weight: 500; font-size: 14px; }
  .td-trail { position: relative; height: 14px; margin: 26px 34px 8px 6px; border-radius: 99px; background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--text-secondary) 35%, transparent) 0 10px, transparent 10px 16px); }
  .td-trail > i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 99px; background: linear-gradient(90deg, var(--accent), var(--accent-2, #e8891c)); }
  .td-tw { position: absolute; top: 50%; transform: translate(-50%, -78%); font-size: 30px; filter: drop-shadow(0 2px 2px rgba(0,0,0,.3)); }
  .td-pal { position: absolute; top: calc(100% + 6px); transform: translateX(-50%); width: 28px; height: 28px; border-radius: 50%; border: 2.5px solid; background: var(--surface-1); display: grid; place-items: center; font-size: 15px; z-index: 1; }
  .td-pal .ava-img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
  .td-pal small { position: absolute; top: 100%; left: 50%; transform: translateX(-50%); font-size: 11.5px; font-weight: 700; white-space: nowrap; margin-top: 1px; }
  .td-trail > b { position: absolute; right: -34px; top: 50%; transform: translateY(-58%); font-size: 26px; }
  .td-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 0 18px; }
  .td-grid .card h2 { font-size: 16px; }
  .td-tips ul { margin: 6px 0 0; padding-left: 18px; } .td-tips li { margin: 5px 0; }
  .td-row { display: flex; gap: 12px; align-items: center; }
  .td-row .bar { flex: 1; }
  .td-row .bar > div { background: var(--series-1); }
  .td-ach-ico { font-size: 30px; }
  .td-who { display: flex; flex-wrap: wrap; gap: 8px; margin: -4px 0 14px; }
  .td-who button { display: inline-flex; align-items: center; gap: 7px; padding: 5px 14px 5px 6px; border-radius: 999px; font-size: 14.5px; }
  .td-who button .co-ava { width: 26px; height: 26px; font-size: 18px; display: inline-grid; place-items: center; }
  .td-who button.on { border-color: var(--series-1); background: color-mix(in srgb, var(--series-1) 18%, transparent); font-weight: 650; }
  .td-viewing { margin: -6px 0 12px; font-size: 13.5px; }
  .ro-only { display: none !important; }
  .td-ro .ro-only { display: flex !important; }
  .td-ro .act button:not([data-water]):not([data-add="weight"]):not([data-add="steps"]):not([data-ro-save]):not([data-ro-cancel]) { display: none; }
  .td-ro .act input { width: 110px; padding: 6px 8px; }
  .td-ro .td-tile { cursor: default; }
  .td-us { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; }
  .td-us > div { background: var(--bg); border-radius: 10px; padding: 12px 14px; }
  .td-us .who { display: flex; align-items: center; gap: 8px; font-weight: 650; font-size: 16px; margin-bottom: 6px; }
  .td-us .who .ic { font-size: 24px; }
  .td-us .who button { margin-left: auto; padding: 2px 9px; font-size: 12.5px; font-weight: 400; }
  .td-us .ln { display: flex; gap: 8px; align-items: center; font-size: 13.5px; margin: 5px 0; font-variant-numeric: tabular-nums; }
  .td-us .ln > span:first-child { width: 20px; text-align: center; flex: none; }
  .td-us .ln .bar { flex: 1; min-width: 50px; height: 7px; }
  .td-us .ln .bar > div { background: var(--series-1); }
  .td-us .ln .bar.ok > div { background: var(--goal); }
  .td-us .m { color: var(--text-secondary); font-size: 12.5px; }
  .td-days { margin: 4px 0 6px; }
  .td-days summary { cursor: pointer; font-size: 13.5px; list-style-position: inside; }
  .td-days table { width: 100%; border-collapse: collapse; font-size: 12.5px; font-variant-numeric: tabular-nums; margin-top: 4px; }
  .td-days th { font-weight: 500; color: var(--text-secondary); text-align: right; padding: 2px 4px; white-space: nowrap; }
  .td-days td { text-align: right; padding: 2px 4px; border-top: 1px solid var(--border, rgba(127,127,127,.2)); }
  .td-days td:first-child { text-align: left; color: var(--text-secondary); white-space: nowrap; }
  .td-days tr.td-now td { font-weight: 650; }
  `;
  document.head.appendChild(css);
  // 📆 Day by day in At a glance: opening or closing one does all, and stays so when Today redraws
  document.addEventListener("toggle", e => {
    const t = e.target; if (!t.classList?.contains("td-days")) return;
    localStorage.setItem("glanceDays", t.open ? "1" : "0");
    document.querySelectorAll("details.td-days").forEach(x => { if (x.open !== t.open) x.open = t.open; });
  }, true);

  const ring = (pct, inner, color) => {
    const size = 64, st = 7, r = (size - st) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
    return `<svg class="td-ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle cx="32" cy="32" r="${r}" fill="none" stroke="var(--grid)" stroke-width="${st}"/>
      <circle cx="32" cy="32" r="${r}" fill="none" stroke="${color || (p >= 1 ? "var(--goal)" : "var(--series-1)")}" stroke-width="${st}" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 32 32)"/>
      <text x="32" y="39" text-anchor="middle" fill="var(--text-primary)">${inner}</text></svg>`;
  };

  // days since steps were last imported from Samsung Health (null: they don't use it)
  function importAge() {
    const A = DATA.activity || [], sam = A.filter(a => a.source === "samsung");
    if (!sam.length) return null;
    const last = Date.parse(DATA.settings.lastStepImport || "") || Math.max(...sam.map(a => Date.parse(a.date + "T12:00")));
    return Math.floor((Date.now() - last) / DAY);
  }

  let viewWho = localStorage.todayWho || "";
  const T2 = x => window.tr ? window.tr(x) : x;
  function render() {
    if (!root || root.hidden || !DATA?.settings) return;
    const D = DATA, S = D.settings, today = iso(new Date()), h = new Date().getHours();
    const T = null;   // 💬 the coach was taken out (2026-12-19, the user asked)

    // ---- to do ----
    const todo = [];
    const age = importAge();
    if (age != null && age >= 7) {
      const lastDay = (D.activity || []).filter(a => a.source === "samsung").map(a => a.date).sort().pop();
      todo.push(["📲", `<b>Import your steps.</b> Your Samsung Health steps were last imported ${age} days ago (they reach ${fmtDate(lastDay)}). On your phone: Samsung Health → Settings → Download personal data, copy the folder to this PC, then import it.`, `<button class="primary" data-do="import">⇪ Import…</button>`]);
    }

    // ---- tiles (for me, or for another person on this PC: their data, read-only) ----
    const tilesOf = (D, S) => {
    // ---- tiles ----
    const DV = dailyValues(), todayW = DV.find(e => e.date === today), prevW = DV.filter(e => e.date < today).pop();
    const TR = trendSeries(), avg = TR.length ? TR[TR.length - 1].v : null;
    const weightTile = todayW
      ? `<div class="td-tile done" data-go="weight"><div class="td-big">⚖️</div><div><div class="k">Weight today</div><div class="v">${fmt(todayW.weight, 2)} <small>kg</small></div>
          <div class="s">${prevW ? `${todayW.weight <= prevW.weight ? "−" : "+"}${fmt(Math.abs(todayW.weight - prevW.weight), 2)} since ${short(prevW.date)}` : "first weigh-in"}${avg != null ? ` · 7-day avg ${fmt(avg, 2)}` : ""}</div></div></div>`
      : `<div class="td-tile" data-go="weight"><div class="td-big">⚖️</div><div><div class="k">Weight today</div><div class="v">Not yet</div>
          <div class="s">${h < 12 ? "Best now: after the bathroom, before breakfast" : prevW ? `last: ${fmt(prevW.weight, 2)} kg on ${short(prevW.date)}` : "add your first weigh-in"}</div>
          <div class="act"><button class="primary" data-add="weight">Weigh in</button></div></div></div>`;

    const A = WALK.activity(D), todayA = A.find(a => a.date === today), lastA = A.filter(a => a.steps != null).sort((x, y) => x.date.localeCompare(y.date)).pop();
    const goal = S.stepGoal || 10000;
    const stepsTile = todayA?.steps != null
      ? `<div class="td-tile ${todayA.steps >= goal ? "done" : ""}" data-go="activity:steps">${ring(todayA.steps / goal, todayA.steps >= goal ? "✓" : Math.round(todayA.steps / goal * 100) + "%")}<div><div class="k">Steps today</div><div class="v">${n0(todayA.steps)} <small>/ ${n0(goal)}</small></div>
          <div class="s">${todayA.steps >= goal ? "goal reached 🎉" : `${n0(goal - todayA.steps)} to go: about ${Math.max(5, Math.round((goal - todayA.steps) / 100))} min walking`}</div>
          <div class="act ro-only"><button data-add="steps">Edit</button></div></div></div>`
      : `<div class="td-tile" data-go="activity:steps">${ring(0, "👟")}<div><div class="k">Steps today</div><div class="v">–</div>
          <div class="s">${lastA ? `last logged: ${n0(lastA.steps)} on ${short(lastA.date)}` : "nothing logged yet"}</div>
          <div class="act">${age != null ? `<button data-do="import">⇪ Import</button>` : ""}<button data-add="steps">Log steps</button></div></div></div>`;

    // ---- 🔥 kind streak: active days in a row; one free day a week, and "I don't feel well" days, don't break it (streak.js) ----
    let streakTile = "";
    if (window.STREAK) {
      const K = STREAK.kind(STREAK.activeDays(D)), ill = (D.sickDays || []).includes(today);
      const canIll = !K.doneToday && !ill && STREAK.illLeft(today) > 0;
      const sub = K.doneToday ? "today counts ✓" : ill ? "🤒 resting today: the streak waits for you" : K.cur ? "do something today to keep it" : "exercise or half your step goal";
      const pass = K.freeLeft ? "This week's free day: still yours" : "This week's free day: used";
      streakTile = `<div class="td-tile ${K.doneToday ? "done" : ""}" data-go="activity:exercise" title="A day counts with exercise or half your step goal. One missed day a week is let off, and so are days you don't feel well (2 in 14 at most).">
        <div class="td-big ${K.cur ? "tm-flame" : ""}" aria-hidden="true">🔥</div><div><div class="k">Active streak</div><div class="v">${K.cur} <small>${K.cur === 1 ? "day" : "days"}</small></div>
        <div class="s">${sub}</div><div class="s">${pass}</div>
        ${canIll ? `<div class="act"><button data-ill="1" title="A day off that doesn't break your streak (2 in 14 days at most)">🤒 I don't feel well</button></div>` : ill ? `<div class="act"><button data-ill="0">Undo 🤒</button></div>` : ""}</div></div>`;
    }

    return `<div class="td-tiles">${weightTile}${stepsTile}${window.EXERCISE?.todayTile() || ""}${streakTile}</div>`;
    };
    const other = home.find(x => x.id === viewWho && x.d?.settings);
    let tilesHtml;
    window.DATA_ME = DATA;
    if (other) { const keep = DATA; try { DATA = other.d; window.DATA_OF_OTHER = true; tilesHtml = tilesOf(other.d, other.d.settings); } finally { DATA = keep; window.DATA_OF_OTHER = false; } }
    else tilesHtml = tilesOf(D, S);

    // ---- route, next achievement, coach ----
    let routeHtml = "";
    const R = window.TREADMILL;
    if (R) {
      const id = R.currentId(), w = R.where(id, R.kmOn(id));
      const pct = Math.max(0, Math.min(100, w.km / w.len * 100));
      // the others on this route (on this PC and online): a face under the trail at their km, in their colour
      const rows = [];   // faces close together go a row lower: each takes the first row with room
      const pals = (window.COOP?.onRoute?.(w.r) || []).sort((a, b) => a.km - b.km).map(f => {
        const p = Math.max(0, Math.min(100, f.km / w.len * 100));
        let row = rows.findIndex(x => p - x >= 6); if (row < 0) row = rows.length; rows[row] = p;
        return `<span class="td-pal" style="left:${p}%;top:calc(100% + ${6 + row * 46}px);border-color:${f.color}" title="${esc(f.name)}: ${fmt(f.km)} km">${window.COOP_AVA ? COOP_AVA(f) : esc(f.icon)}<small style="color:${f.color}">${esc(f.name)}</small></span>`; }).join("");
      // 🌲 Aventura look: the route is the hero of Today, a trail with your walker on it
      routeHtml = `<section class="card td-route" data-go="activity:steps" style="cursor:pointer"><h2>🗺️ ${esc(w.r.name)} <span class="muted">${fmt(w.km)} of ${fmt(w.len)} km</span></h2>
        <div class="td-trail" aria-hidden="true" style="margin-bottom:${rows.length ? 8 + rows.length * 46 : 8}px"><i style="width:${pct}%"></i>${pals}<span class="td-tw" style="left:${pct}%">${esc(S.walkerIcon || "🚶")}</span><b>${esc(w.r.end || "🏁")}</b></div>
        <p class="muted" style="margin:8px 0 0">${w.done ? `<b style="color:var(--goal)">Finished! 🏅</b> Choose your next route on the Activity tab.` : `Next stop: <b style="color:var(--text-primary)">${esc(w.next[0])}</b> in ${fmt(w.toNext)} km${R.source() === "steps" ? `, about ${n0(w.toNext * 1000 / WALK.strideM(D))} steps` : " on the treadmill"}.`}</p>${window.COOP?.todayHtml() || ""}</section>`;
    }
    const nx = window.ACH_NEXT?.();
    const show = x => x >= 1000 ? Math.round(x).toLocaleString() : +(+x).toFixed(1);
    const achHtml = nx ? `<section class="card" data-go="${nx.go || "achievements"}" style="cursor:pointer"><h2>🏆 Next achievement</h2>
      <div class="td-row"><span class="td-ach-ico" aria-hidden="true">${nx.icon}</span><div style="flex:1"><b>${esc(nx.title)}</b><div class="muted" style="font-size:13px">${esc(nx.how)}</div>
        <div class="td-row"><div class="bar"><div style="width:${nx.pct * 100}%"></div></div><span class="muted" style="font-size:12.5px">${nx.t > 1 ? `${show(nx.v)} / ${show(nx.t)}` : "almost"}</span></div></div></div></section>` : "";
    const tipsHtml = T ? `<section class="card td-tips"><h2>💬 Your coach says</h2><ul>${T.best.slice(0, 3).map(t => `<li>${t}</li>`).join("")}</ul>
      <div style="margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--bg);font-size:13.5px"><b>💡 Tip of the day</b><br>${T.daily}</div>
      <p style="margin:8px 0 0"><a href="#" data-goto="coach">Ask your coach →</a></p></section>` : "";

    const dateStr = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
    const names = [S.name, ...home.map(x => x.d.settings?.name)].map(n => (n || "").trim().split(/\s+/)[0]).filter(Boolean).map(esc);
    const hello = (h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening") + (names.length ? ", " + (names.length > 1 ? names.slice(0, -1).join(", ") + " " + T2("and") + " " + names[names.length - 1] : names[0]) : "") + "!";
    loadHome();
    root.innerHTML = `
      <div class="td-hello"><h2>${hello}</h2><span class="muted">${dateStr}</span></div>
      ${home.length ? `<div class="td-who" role="group" aria-label="Whose day">${[[null, S], ...home.filter(x => (x.d.settings.name || "").trim()).map(x => [x.id, x.d.settings])].map(([id, s2]) => `<button data-view="${id || ""}" class="${(other ? other.id : null) === id ? "on" : ""}" aria-pressed="${(other ? other.id : null) === id}"><span class="co-ava" aria-hidden="true">${window.COOP_AVA ? COOP_AVA({ photo: s2.walkerPhoto, icon: s2.walkerIcon || "🚶" }) : esc(s2.walkerIcon || "🚶")}</span><span data-notr>${esc((s2.name || "?").trim().split(/\s+/)[0])}</span></button>`).join("")}</div>` : ""}
      ${other ? `<p class="muted td-viewing">Showing ${esc((other.d.settings.name || "").trim().split(/\s+/)[0])}'s day. Weight and steps are saved for them; for the rest, <a href="#" data-switch="${esc(other.id)}">open their profile</a>.</p>` : ""}
      ${todo.length && !other ? `<div class="td-todo">${todo.map(([i, t, b]) => `<div><span class="ico" aria-hidden="true">${i}</span><span class="txt">${t}</span>${b}</div>`).join("")}</div>` : ""}
      ${other ? "" : window.WEEKLY?.todayHtml() || ""}
      <div class="${other ? "td-ro" : ""}">${tilesHtml}</div>
      ${other ? "" : routeHtml}
      ${usHtml()}
      <div class="td-insights">${window.INSIGHTS?.todayHtml() || ""}</div>
      ${window.CHALLENGES?.cardHtml(true) || ""}
      <div class="td-grid"><div></div><div>${achHtml}${tipsHtml}</div></div>`;
    window.HUD_AFTER?.(root, other);   // 🎮 the game screen goes on top (hud.js)
  }

  /* ---------- 👥 At a glance: everyone on this PC side by side (only shown here, never shared) ---------- */
  let home = [], homeAt = 0;
  async function loadHome() {
    if (!window.desktop?.personData || Date.now() - homeAt < 30e3) return;
    // the people list (people.js) may not be loaded yet when Today is first drawn: try again in a moment
    if (!(window.PEOPLE || []).length) { clearTimeout(loadHome.t); loadHome.t = setTimeout(loadHome, 800); return; }
    homeAt = Date.now();
    const list = [];
    for (const p of (window.PEOPLE || []).filter(p => p.id !== window.PROFILE_ID)) {
      try { const d = await desktop.personData(p.id); if (d?.settings?.setupDone) list.push({ id: p.id, d, card: d.coop?.card || null }); } catch {}
    }
    home = list; render();
  }
  setInterval(() => { if (root && !root.hidden) loadHome(); }, 30e3);   // the others' numbers stay fresh while Today is open
  // the last 30 days of weigh-ins, [[date, kg]], for the little line in At a glance
  const last30 = L => { const cut = iso(new Date(Date.now() - 30 * DAY)); return L.filter(([d, w]) => d >= cut && w != null); };
  function spark(L) {
    if (!L || L.length < 2) return "";
    const W = 120, H = 26, ks = L.map(x => +x[1]), lo = Math.min(...ks), hi = Math.max(...ks), span = Math.max(0.5, hi - lo);
    const t0 = Date.parse(L[0][0]), t1 = Date.parse(L[L.length - 1][0]) || t0 + 1;
    const pts = L.map(([d, w]) => `${((Date.parse(d) - t0) / Math.max(1, t1 - t0) * (W - 4) + 2).toFixed(1)},${(H - 3 - (w - lo) / span * (H - 6)).toFixed(1)}`).join(" ");
    const down = ks[ks.length - 1] <= ks[0];
    return `<svg class="td-spark" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T("Weight, last 30 days"))}"><polyline points="${pts}" fill="none" stroke="${down ? "var(--goal)" : "var(--series-2)"}" stroke-width="2" stroke-linejoin="round"/></svg>`;
  }
  function person(d, card, id) {
    const S = d.settings || {}, today = iso(new Date());
    const DV = dailyValues(d.entries || []), last = DV[DV.length - 1];
    const start = S.startWeight ?? DV[0]?.weight;
    const A = WALK.activity(d), steps = A.find(a => a.date === today)?.steps || 0, goal = S.stepGoal || 10000;
    const now = new Date(), monday = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7));
    const week = A.filter(a => a.date >= monday).reduce((t, a) => t + (a.steps || 0), 0), weekKm = WALK.sumKm(A.filter(a => a.date >= monday), d);   // km this week, like a friend's (the user asked)
    const ex = (d.workouts || []).filter(w => w.date === today).length;
    // the last 7 days: steps, km and minutes (walking + exercise + treadmill, like the card's `days`)
    // walking minutes not typed: worked out from the km at an ordinary pace (4.8 km/h, stride from height), shown with ≈
    const from = iso(new Date(Date.now() - 6 * DAY)), dm = new Map(), at = ds => dm.get(ds) || (dm.set(ds, { steps: 0, minutes: 0, est: false }), dm.get(ds));
    for (const a of A.filter(a => a.date >= from)) {
      const x = at(a.date); x.steps = a.steps || 0; x.km = WALK.dayKm(a, d);
      if (a.walkMin) x.minutes += a.walkMin; else if (x.steps) { x.minutes += WALK.dayMin(a, d); x.est = true; }
    }
    for (const t of (d.treadmill || []).filter(t => t.date >= from)) at(t.date).minutes += t.minutes || 0;
    for (const w of (d.workouts || []).filter(w => w.date >= from)) at(w.date).minutes += w.minutes || 0;
    const daily = [...dm].map(([date, x]) => ({ date, steps: x.steps, km: x.km ?? WALK.stepsToKm(x.steps, d), minutes: Math.round(x.minutes), est: x.est }));
    return { id, name: (S.name || "").trim().split(/\s+/)[0] || "?", icon: S.walkerIcon || "🚶", last, start, goal: S.goal, daily,
      steps, stepGoal: goal, week, weekKm, ex, route: card?.route, badges: (d.achievements || []).length, series: last30(DV.map(e => [e.date, e.weight])),
      // 📏 the latest waist and ❤️ blood pressure, like a friend's ([date, cm] and [date, sys, dia, pulse]; the user asked 2026-12-21)
      waist: (() => { const m = (d.measures || []).filter(m => m.waist != null).slice(-1)[0]; return m ? [m.date, m.waist] : null; })(),
      pressure: (() => { const p = (d.pressure || []).slice(-1)[0]; return p ? [p.date, p.sys, p.dia, p.pulse || 0] : null; })() };
  }
  // a friend's last 7 days from their card's `days` plus what we kept of earlier cards (d.coop.dayLog)
  function friendDays(f) {
    const from = iso(new Date(Date.now() - 6 * DAY)), m = new Map();
    for (const [date, steps, km, minutes] of DATA.coop?.dayLog?.[f.id] || []) if (date >= from) m.set(date, { date, steps: steps || 0, km: km ?? null, minutes: minutes ?? null });
    for (const x of f.days || []) if (x.date >= from) m.set(x.date, { date: x.date, steps: x.steps || 0, km: x.km ?? null, minutes: x.minutes ?? null, runKm: x.runKm ?? null });
    return [...m.values()];
  }
  const T = x => window.tr ? window.tr(x) : x;
  // an online friend (K-Fitness or another Weight Tracker) from their card: only what they share
  function friend(f) {
    const today = iso(new Date()), sh = f.share || {}, W = sh.health?.weight || [], lw = W[W.length - 1];
    const ex = sh.date === today ? (sh.exercise || []).length : 0;
    const daily = friendDays(f), td = daily.find(x => x.date === today);
    return { friend: true, daily, todayKm: td?.km, todayMin: td?.minutes, name: (f.name || "?").split(/\s+/)[0], icon: f.icon || "🚶", photo: f.photo, color: window.COOP?.colorOf?.(f.id),
      series: last30(W), last: lw ? { date: lw[0], weight: lw[1] } : null, start: W.length > 1 ? W[0][1] : null, hasWeight: !!W.length,
      steps: f.todayDate === today ? f.todaySteps || 0 : td?.steps || 0, stepGoal: f.stepGoal || 10000, week: f.weekSteps || 0, weekKm: f.weekKm,
      walksOnly: f.stepsFrom === "walks", ex, exNames: sh.date === today ? (sh.exercise || []).map(e => e.name).filter(Boolean).slice(0, 3) : [],
      route: f.route, badges: f.badges || 0, lastBadge: f.lastBadge, updated: f.updated,
      // 📏 waist and ❤️ blood pressure, the latest of each, when they share them (K-Fitness: share.health; the user asked 2026-12-21)
      waist: (sh.health?.waist || []).slice(-1)[0] || null, pressure: (sh.health?.pressure || []).slice(-1)[0] || null };
  }
  function usHtml() {
    const C = DATA.coop || {}, via = C.via || {};
    const F = Object.values(C.friends || {}).filter(f => via[f.id] !== "home" && !home.some(h => h.id === f.id)).map(friend);
    if (!home.length && !F.length) return "";
    const me = person(DATA, window.COOP?.card?.(), null);
    me.photo = DATA.settings.walkerPhoto;
    const P = [me, ...home.map(h => Object.assign(person(h.d, h.card, h.id), { photo: h.d.settings?.walkerPhoto })), ...F], today = iso(new Date());
    // 📆 day by day, the last 7 days (newest first): steps, km and time; folded, remembered in localStorage.glanceDays
    const dailyHtml = p => {
      const byDate = new Map((p.daily || []).map(x => [x.date, x])), rows = [];
      for (let i = 0; i < 7; i++) {
        const ds = iso(new Date(Date.now() - i * DAY)), x = byDate.get(ds);
        const day = i === 0 ? T("Today") : new Date(ds + "T12:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric" });
        const km = x?.km != null ? fmt(x.km, 1) + (x.runKm ? ` <span class="m" title="of them run">🏃${fmt(x.runKm, 1)}</span>` : "") : x ? "?" : "–", min = x?.minutes != null ? (x.est ? "≈" : "") + n0(x.minutes) : x ? "?" : "–";
        rows.push(`<tr${i === 0 ? ` class="td-now"` : ""}><td>${day}</td><td>${x ? n0(x.steps) : "–"}</td><td>${km}</td><td>${min}</td></tr>`);
      }
      const open = localStorage.getItem("glanceDays") !== "0";
      return `<details class="td-days"${open ? " open" : ""}><summary>📆 <span class="m">Day by day</span></summary>
        <table><thead><tr><th></th><th>👟 steps</th><th>📍 km</th><th title="Walking and exercise minutes. ≈ when no minutes were typed: worked out from the steps at an ordinary pace (4.8 km/h)">⏱️ min</th></tr></thead><tbody>${rows.join("")}</tbody></table></details>`;
    };
    const bar = (p, ok) => `<div class="bar ${ok ? "ok" : ""}"><div style="width:${Math.max(0, Math.min(1, p)) * 100}%"></div></div>`;
    const col = p => {
      const w = p.last, lost = w && p.start != null ? p.start - w.weight : null;
      const wl = w ? `<b>${fmt(w.weight, 1)}</b> kg <span class="m">${w.date === today ? T("today") : short(w.date)}${lost != null && Math.abs(lost) >= 0.05 ? ` · ${lost > 0 ? "−" : "+"}${fmt(Math.abs(lost), 1)} kg ${T("since the start")}` : ""}</span>` : `<span class="m">No weigh-in yet</span>`;
      const r = p.route;
      const ava = window.COOP_AVA ? window.COOP_AVA({ photo: p.photo, icon: p.icon }) : esc(p.icon);
      const wk = p.friend && p.walksOnly ? `<b>${fmt(p.weekKm || 0)}</b> <span class="m">km this week</span>` : `<b>${n0(p.week)}</b> <span class="m">steps this week</span>${p.weekKm ? ` <span class="m">· ${fmt(p.weekKm)} km</span>` : ""}`;
      return `<div${p.color ? ` style="border-top:3px solid ${p.color}"` : ""}><div class="who"><span class="ic co-ava" aria-hidden="true">${ava}</span><span data-notr>${esc(p.name)}</span>${p.id ? `<button data-switch="${esc(p.id)}" title="Switch to this person">Open</button>` : p.friend ? `<span class="m" title="Online">🌐</span>` : ""}</div>
        ${!p.friend || p.hasWeight ? `<div class="ln"><span>⚖️</span><span>${wl}</span></div>${spark(p.series) ? `<div class="ln"><span></span>${spark(p.series)}<span class="m">${T("30 days")}</span></div>` : ""}` : ""}
        ${p.waist ? `<div class="ln"><span>📏</span><span><b>${fmt(+p.waist[1], 1)}</b> cm <span class="m">${p.waist[0] === today ? T("today") : short(p.waist[0])}</span></span></div>` : ""}
        ${p.pressure ? `<div class="ln"><span>❤️</span><span><b>${esc(String(p.pressure[1]))}/${esc(String(p.pressure[2]))}</b>${p.pressure[3] ? ` <span class="m">· ${esc(String(p.pressure[3]))} bpm</span>` : ""} <span class="m">${p.pressure[0] === today ? T("today") : short(p.pressure[0])}</span></span></div>` : ""}
        ${p.friend && p.walksOnly ? "" : `<div class="ln"><span>👟</span><b>${n0(p.steps)}</b>${bar(p.steps / p.stepGoal, p.steps >= p.stepGoal)}<span class="m">${n0(p.stepGoal)}</span></div>`}
        ${dailyHtml(p)}
        <div class="ln"><span>📅</span><span>${wk}</span></div>
        ${r ? `<div class="ln"><span>🗺️</span><span data-notr>${esc(r.name)}</span></div><div class="ln"><span></span>${bar(r.km / r.len, r.km >= r.len)}<span class="m">${fmt(r.km)} / ${fmt(r.len)} km</span></div>` : ""}
        <div class="ln"><span>💪</span><span>${p.ex ? `${p.ex} <span class="m">${p.ex === 1 ? "session today" : "sessions today"}</span>${p.exNames?.length ? ` <span class="m" data-notr>· ${esc(p.exNames.join(", "))}</span>` : ""}` : `<span class="m">No exercise today</span>`}</span></div>
        <div class="ln"><span>🏆</span><span>${p.badges} <span class="m">badges</span></span></div>${p.lastBadge ? `<div class="ln"><span aria-hidden="true">${esc(p.lastBadge.icon || "🏅")}</span><span><span class="m">${T("latest:")}</span> <span data-notr>${esc(p.lastBadge.title || "")}</span></span></div>` : ""}</div>`;
    };
    return `<section class="card td-glance"><h2 style="font-size:16px">👥 At a glance</h2><div class="td-us">${P.map(col).join("")}</div>
      <p class="muted" style="margin:8px 0 0;font-size:12.5px">${F.length ? "🌐 Online friends: only what they share." : "On this PC: only you see this."}</p></section>`;
  }

  // another person on this PC (Today → their name): weigh-in, today's steps and water saved in their data, without switching profile
  const viewed = () => home.find(x => x.id === viewWho);
  async function roSaved(msg) {
    toast(msg); homeAt = 0; await loadHome(); window.COOP?.sync?.({ force: true });
  }
  async function roClick(ev) {
    const o = viewed(), b = ev.target.closest("button"); if (!o || !b) return;
    ev.stopPropagation();
    const today = iso(new Date()), raw = (o.d.activity || []).find(a => a.date === today) || {};
    const keep = { steps: raw.steps ?? "", walkMin: raw.walkMin ?? "", water: raw.water ?? "", note: raw.note || "" };
    const who = esc((o.d.settings.name || "").trim().split(/\s+/)[0]);
    try {
      if (b.dataset.water) {
        const w = Math.max(0, (raw.water || 0) + +b.dataset.water);
        await desktop.personLogDay(o.id, today, { ...keep, water: w });
        return roSaved(T2("Saved for {}.").replace("{}", who));
      }
      if (b.dataset.add === "weight" || b.dataset.add === "steps") {
        const kind = b.dataset.add, act = b.closest(".act");
        act.innerHTML = `<input type="text" inputmode="decimal" aria-label="${kind === "weight" ? "Weight (kg)" : "Steps today"}" placeholder="${kind === "weight" ? "kg" : "steps"}" value="${kind === "steps" && raw.steps != null ? raw.steps : ""}">
          <button class="primary" data-ro-save="${kind}">Save</button><button data-ro-cancel="1">Cancel</button>`;
        act.querySelector("input").focus();
        return;
      }
      if (b.dataset.roCancel) return render();
      if (b.dataset.roSave) {
        const v = b.closest(".act").querySelector("input").value.trim().replace(",", ".");
        if (b.dataset.roSave === "weight") {
          const kg = +v; if (!(kg >= 20 && kg <= 400)) return toast("Enter a weight in kg.");
          const now = new Date();
          await desktop.personWeigh(o.id, { date: today, time: String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0"), weight: kg });
        } else {
          const st = Math.round(+v.replace(/[.\s]/g, "")); if (!(st >= 0 && st <= 200000)) return toast("Enter the steps.");
          await desktop.personLogDay(o.id, today, { ...keep, steps: st });
        }
        return roSaved(T2("Saved for {}.").replace("{}", who));
      }
    } catch (err) { toast(err.message); }
  }

  async function water(delta) {
    const today = iso(new Date()), a = (DATA.activity || []).find(x => x.date === today) || {};
    const w = Math.max(0, (a.water || 0) + delta);
    const b = { date: today, steps: a.steps ?? "", walkMin: a.walkMin ?? "", water: w, note: a.note || "" };
    try {
      if (w === 0 && a.steps == null && a.walkMin == null && !a.note) await refresh(await api("DELETE", "/api/activity/" + today));
      else await refresh(await api("PUT", "/api/activity/" + today, b));
      if (delta > 0 && w === (DATA.settings.waterGoal || 8)) toast("💧 Water goal reached!");
    } catch (err) { toast(err.message); }
  }

  root.addEventListener("click", ev => {
    const vw = ev.target.closest("[data-view]");
    if (vw) { ev.stopPropagation(); viewWho = localStorage.todayWho = vw.dataset.view; return render(); }
    if (root.querySelector(".td-ro")?.contains(ev.target)) return roClick(ev);   // another person's tiles: weight, steps and water go to their data
    const sw = ev.target.closest("[data-switch]"); if (sw) { ev.stopPropagation(); ev.preventDefault(); return desktop.profileSwitch(sw.dataset.switch); }
    const add = ev.target.closest("[data-add]"); if (add) { ev.stopPropagation(); return quickAdd(add.dataset.add); }
    const wt = ev.target.closest("[data-water]"); if (wt) { ev.stopPropagation(); return water(+wt.dataset.water); }
    const il = ev.target.closest("[data-ill]");
    if (il) {
      ev.stopPropagation();
      const on = il.dataset.ill === "1";
      api("PUT", "/api/sickday/" + iso(new Date()), { on }).then(d => { refresh(d); toast(on ? "🤒 Rest well. Your streak is kept for today." : "Undone."); }, err => toast(err.message));
      return;
    }
    const d = ev.target.closest("[data-do]");
    if (d) {
      ev.stopPropagation();
      if (d.dataset.do === "import") document.getElementById("shImport")?.click();
      return;
    }
    if (ev.target.closest("a")) return;
    const go = ev.target.closest("[data-go]"); if (go) showTab(go.dataset.go);
  });

  root.addEventListener("keydown", ev => {
    if (ev.key === "Enter" && ev.target.matches(".td-ro .act input")) ev.target.closest(".act").querySelector("[data-ro-save]")?.click();
    if (ev.key === "Escape" && ev.target.matches(".td-ro .act input")) render();
  });
  window.renderToday = () => { if (!root.hidden) render(); };
  window.renderToday();
})();
