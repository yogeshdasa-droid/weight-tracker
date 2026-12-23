// Activity tab: daily steps and walking minutes (water was taken out 2026-12-19; old values stay in the data).
// Uses helpers from index.html: $, api, toast, esc, fmt, fmtDate, refresh, DATA.
(() => {
  const root = document.getElementById("tab-activity");
  let RANGE = 30;
  const DAY = 864e5;
  const iso = d => d.toLocaleDateString("en-CA");
  const n0 = v => v == null ? "–" : Math.round(v).toLocaleString();
  const mondayOf = ds => { const d = new Date(ds + "T00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };

  root.innerHTML = `
    <nav class="seg subtabs" id="actNav" aria-label="Activity"><button data-sub="steps">👟 Steps and route</button><button data-sub="treadmill">🏃 Treadmill</button><button data-sub="exercise">💪 Exercise</button></nav>
    <div class="stats" id="actStats"></div>
    <section class="card" id="actLog">
      <div class="chart-head"><h2 style="margin:0">Log a day</h2>
        <button type="button" id="shImport" title="Choose the folder you exported from Samsung Health">⇪ Import from Samsung Health…</button>
        <input type="file" id="shFolder" webkitdirectory multiple hidden></div>
      <form id="actForm" class="row">
        <label id="actWhoL" hidden>Who <select name="who"></select></label>
        <label>Date <input type="date" name="date" required></label>
        <label>Steps <input type="number" name="steps" min="0" step="1" placeholder="8000"></label>
        <label>Km <input type="number" name="km" min="0" max="200" step="0.01" placeholder="5.5"></label>
        <label title="Brisk walking takes longer steps (75.5 cm where casual is 68.5), so the same steps make more km, and it goes faster">Pace <select name="pace"><option value="casual">🚶 Casual</option><option value="brisk">🏃 Brisk</option></select></label>
        <input type="hidden" name="walkMin">
        <label class="act-walk" id="actWalkL" title="For the badges of a single walk: 30 minutes, an hour, 3 km, 5 km…"><span><input type="checkbox" name="walk"> 🚶 One walk, without stopping</span></label>
        <label id="actWminL" hidden>Minutes <input type="number" name="wmin" min="1" max="1440" step="1" style="width:90px"></label>
        <span class="muted act-est" id="actEst" aria-live="polite"></span>
        <input type="hidden" name="water">
        <label style="flex:1;min-width:160px">Note <input type="text" name="note" placeholder="optional"></label>
        <input type="hidden" name="oldDate">
        <div class="act-has" id="actHas" hidden></div>
        <button class="primary" type="submit" id="actSave">Save day</button>
        <button type="button" class="link" id="actCancel" hidden>Cancel edit</button>
      </form>
      <p class="muted" style="margin:8px 0 0">Type the steps (or only the km): the km and the time are worked out (your stride from your height, walking at 4.8 km/h). For a day that already has data, you choose whether what you type adds to it or replaces it. Tick 🚶 One walk when it was a single walk: it counts for the badges for long and fast walks. Type its km and minutes too if your phone or watch measured them, and they're used as they are.</p>
    </section>
    <section class="card">
      <div class="chart-head">
        <h2 style="margin:0">Steps per day</h2>
        <div class="seg" id="actRange"><button data-r="14">2W</button><button data-r="30" class="on">1M</button><button data-r="90">3M</button><button data-r="0">All</button></div>
      </div>
      <div id="actChart" style="position:relative"><div id="actTip" class="tipbox"></div></div>
      <p class="muted" style="margin:6px 0 0" id="actLegend"></p>
    </section>
    <section class="card">
      <details class="fold" id="actWeeksBox">
      <summary><h2>Week by week</h2><span class="muted" id="actWeeksSum"></span></summary>
      <table style="margin-top:10px"><thead><tr><th>Week of</th><th class="num">Total steps</th><th class="num">Avg steps/day</th><th class="num">Walking (min)</th><th class="num" id="actGoalHead">Days at goal</th></tr></thead>
      <tbody id="actWeeks"></tbody></table>
      </details>
    </section>
    <section class="card">
      <details class="fold" id="actRowsBox" open>
      <summary><h2>Daily log</h2><span class="muted" id="actRowsSum"></span></summary>
      <nav class="seg dl-who" id="actWho" hidden></nav>
      <div class="dl-week muted" id="actWhoWeek"></div>
      <div class="dl-list" id="actRows"></div>
      <div style="text-align:center;margin-top:8px"><button id="actMore" hidden>Show all</button></div>
      </details>
    </section>`;

  // Activity's own tabs: each card belongs to one (cards made by treadmill.js and exercise.js by their id)
  const SUBS = { tmCard: "treadmill", exCard: "exercise" };
  let sub = localStorage.getItem("actSub") || "steps";
  function showSub(name) {
    const tmOn = DATA?.settings?.treadmillOn !== false;
    if (name) sub = name;
    if (sub === "treadmill" && !tmOn) sub = "steps";
    localStorage.setItem("actSub", sub);
    const nav = root.querySelector("#actNav");
    nav.querySelector("[data-sub=treadmill]").hidden = !tmOn;
    nav.querySelectorAll("button").forEach(b => { b.classList.toggle("on", b.dataset.sub === sub); b.setAttribute("aria-pressed", b.dataset.sub === sub); });
    // the cards: the treadmill and exercise ones by id, everything else is Steps and route; pop-ups (.overlay) always stay
    root.querySelectorAll("section.card, .stats").forEach(el => el.classList.toggle("sub-off", (SUBS[el.id] || "steps") !== sub));
  }
  window.ACTIVITY_TAB = showSub;
  root.querySelector("#actNav").addEventListener("click", ev => { const b = ev.target.closest("[data-sub]"); if (b) { showSub(b.dataset.sub); window.scrollTo(0, 0); } });

  const form = root.querySelector("#actForm");
  form.date.value = iso(new Date());

  function renderStats() {
    const A = WALK.activity(DATA), s = DATA.settings;
    const today = iso(new Date());
    const last7 = A.filter(a => a.date > iso(new Date(Date.now() - 7 * DAY)) && a.date <= today);
    const withSteps = A.filter(a => a.steps != null);
    const avg = arr => arr.length ? arr.reduce((t, x) => t + x, 0) / arr.length : null;
    const avg7 = avg(last7.filter(a => a.steps != null).map(a => a.steps));
    const thisWeek = A.filter(a => a.date >= mondayOf(today) && a.steps >= s.stepGoal).length;
    const best = withSteps.reduce((b, a) => !b || a.steps > b.steps ? a : b, null);
    const latest = withSteps[withSteps.length - 1];
    root.querySelector("#actStats").innerHTML = `
      <div class="stat"><div class="k">Last logged day</div><div class="v">${n0(latest?.steps)}</div><div class="s">${latest ? "steps on " + fmtDate(latest.date) : "nothing logged yet"}</div></div>
      <div class="stat"><div class="k">Last 7 days</div><div class="v">${n0(avg7)}</div><div class="s">average steps per day</div></div>
      <div class="stat"><div class="k">This week at goal</div><div class="v">${thisWeek} / 7</div><div class="s">days with ${n0(s.stepGoal)}+ steps</div></div>
      <div class="stat"><div class="k">Best day</div><div class="v">${n0(best?.steps)}</div><div class="s">${best ? fmtDate(best.date) : ""}</div></div>`;
  }

  function renderChart() {
    const box = root.querySelector("#actChart");
    box.querySelector("svg")?.remove();
    const A = WALK.activity(DATA).filter(a => a.steps != null);
    const goal = DATA.settings.stepGoal;
    root.querySelector("#actLegend").textContent = `Dashed green line: your goal of ${n0(goal)} steps. Hover a bar for that day's details.`;
    const W = box.clientWidth || 900, H = 280, m = { t: 14, r: 12, b: 28, l: 52 };
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Bar chart of steps per day");
    svg.style.cssText = "display:block;width:100%;height:280px";
    box.prepend(svg);
    if (!A.length) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="var(--text-secondary)">No steps logged yet</text>`; return; }

    // one slot per calendar day in range (empty days stay empty)
    const end = new Date(A[A.length - 1].date + "T00:00");
    const startAll = new Date(A[0].date + "T00:00");
    const start = RANGE ? new Date(Math.max(startAll, end - (RANGE - 1) * DAY)) : startAll;
    const days = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) days.push(iso(d));
    const byDate = Object.fromEntries(WALK.activity(DATA).map(a => [a.date, a]));
    const max = Math.max(goal, ...days.map(d => byDate[d]?.steps || 0));
    const top = Math.ceil(max / 2000) * 2000;
    const slot = (W - m.l - m.r) / days.length;
    const bw = Math.max(2, Math.min(28, slot - 2));
    const y = v => m.t + (1 - v / top) * (H - m.t - m.b);
    let h = "";
    for (let v = 0; v <= top; v += top > 12000 ? 4000 : 2000) {
      h += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/>`;
      h += `<text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--text-secondary)">${v.toLocaleString()}</text>`;
    }
    const every = Math.ceil(days.length / 10);
    days.forEach((d, i) => {
      const cx = m.l + slot * (i + 0.5), a = byDate[d];
      if (a?.steps) {
        const top = y(a.steps), bh = H - m.b - top;
        // 4px rounded top, square at the baseline
        const r = Math.min(4, bw / 2, bh);
        h += `<path d="M${cx - bw / 2},${H - m.b} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${H - m.b} Z" fill="var(--series-1)"/>`;
      }
      if (i % every === 0) h += `<text x="${cx}" y="${H - 9}" text-anchor="middle" font-size="11" fill="var(--text-secondary)">${new Date(d + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}</text>`;
    });
    h += `<line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}" stroke="var(--text-secondary)" stroke-opacity=".5"/>`;
    h += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(goal)}" y2="${y(goal)}" stroke="var(--goal)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
    h += `<rect id="actHover" fill="var(--text-secondary)" fill-opacity=".12" visibility="hidden" y="${m.t}" height="${H - m.t - m.b}" width="${slot}"/>`;
    h += `<rect x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent" id="actHit"/>`;
    svg.innerHTML = h;

    const tip = root.querySelector("#actTip"), hov = svg.querySelector("#actHover");
    svg.querySelector("#actHit").addEventListener("mousemove", ev => {
      const r = svg.getBoundingClientRect();
      const i = Math.max(0, Math.min(days.length - 1, Math.floor(((ev.clientX - r.left) * W / r.width - m.l) / slot)));
      const d = days[i], a = byDate[d];
      hov.setAttribute("x", m.l + slot * i); hov.setAttribute("visibility", "visible");
      tip.innerHTML = `<strong>${fmtDate(d)}</strong>` + (a
        ? `<div>${n0(a.steps)} steps</div>${a.tmSteps ? `<div class="muted">incl. ${n0(a.tmSteps)} on the treadmill</div>` : ""}${a.walkMin != null ? `<div class="muted">${a.walkMin} min walking</div>` : ""}${a.note ? `<div class="muted">${esc(a.note)}</div>` : ""}`
        : `<div class="muted">Nothing logged</div>`);
      tip.style.display = "block";
      const px = (m.l + slot * (i + 0.5)) * r.width / W, tw = tip.offsetWidth;
      tip.style.left = (px + 14 + tw > r.width ? px - tw - 14 : px + 14) + "px";
      tip.style.top = "10px";
    });
    svg.querySelector("#actHit").addEventListener("mouseleave", () => { tip.style.display = "none"; hov.setAttribute("visibility", "hidden"); });
  }

  function renderWeeks() {
    const A = WALK.activity(DATA), goal = DATA.settings.stepGoal;
    root.querySelector("#actGoalHead").textContent = `Days ${n0(goal)}+`;
    const weeks = {};
    A.forEach(a => (weeks[mondayOf(a.date)] ||= []).push(a));
    const rows = Object.keys(weeks).sort().reverse().map(w => {
      const L = weeks[w], st = L.filter(a => a.steps != null);
      const total = st.reduce((t, a) => t + a.steps, 0);
      return `<tr><td>${fmtDate(w)}</td><td class="num">${n0(total)}</td><td class="num">${st.length ? n0(total / st.length) : "–"}</td>
        <td class="num">${n0(L.reduce((t, a) => t + (a.walkMin || 0), 0))}</td><td class="num">${st.filter(a => a.steps >= goal).length} / ${L.length}</td></tr>`;
    });
    root.querySelector("#actWeeks").innerHTML = rows.join("") || `<tr><td colspan="5" class="muted">Nothing logged yet.</td></tr>`;
    const wk = weeks[mondayOf(iso(new Date()))]?.filter(a => a.steps != null) || [];
    root.querySelector("#actWeeksSum").textContent = rows.length ? `${rows.length} week${rows.length === 1 ? "" : "s"} · this week ${n0(wk.reduce((t, a) => t + a.steps, 0))} steps` : "nothing logged yet";
  }

  // Daily log: a coloured card per day (day number, Today / Yesterday / weekday, steps, distance), like a phone's step history.
  // Whose: me, each person on this PC (their own data) or a friend walking together online (the days in their card).
  let showAll = false, WHO = localStorage.getItem("actWho") || "";
  const DL_COLORS = ["#4a8fe0", "#e8618c", "#f08c4a", "#d9a521", "#3fae6a", "#2bb3b1", "#9a6ee0"];   // Sun … Sat
  const others = {};   // person id -> { d, at }
  const homeVia = () => DATA.coop?.via || {};
  const onlineFriends = () => Object.values(DATA.coop?.friends || {}).filter(f => homeVia()[f.id] !== "home");
  function whoList() {
    const P = (window.PEOPLE || []).filter(p => p.id !== window.PROFILE_ID).map(p => ({ key: "p:" + p.id, id: p.id, icon: p.icon || "🚶", name: firstName(p.name) || tr("No name yet") }));
    const F = onlineFriends().map(f => ({ key: "f:" + f.id, icon: f.icon || "🚶", name: f.name || tr("Your friend") }));
    return [{ key: "", icon: DATA.settings.walkerIcon || "🚶", name: tr("Me") }, ...P, ...F];
  }
  const dist = km => km < 1 ? `${Math.round(km * 1000).toLocaleString()} m` : `${fmt(km, 2)} km`;
  function dayLabel(ds) {
    const t = new Date(), y = new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1);
    if (ds === iso(t)) return tr("Today");
    if (ds === iso(y)) return tr("Yesterday");
    const d = new Date(ds + "T00:00");
    return d.toLocaleDateString(window.LANG === "es" ? "es-ES" : "en-GB", { weekday: "long", ...(d.getFullYear() !== t.getFullYear() ? { year: "numeric" } : {}) });
  }
  function dayCard(a, { goal, mine }) {
    const d = new Date(a.date + "T00:00"), c = DL_COLORS[d.getDay()], es = window.LANG === "es";
    const extra = [a.walkMin ? `⏱ ${a.walkMin} min` : "", a.brisk ? `🏃 ${n0(Math.min(a.brisk, a.steps || 0))} brisk` : "", a.tmSteps ? `${tr("incl.")} ${n0(a.tmSteps)} ${tr("treadmill")}` : ""].filter(Boolean).join(" · ");
    return `<div class="dl-day" data-date="${a.date}" style="--c:${c}">
      <div class="dl-date"><b>${d.getDate()}</b><span>${d.toLocaleDateString(es ? "es-ES" : "en-GB", { month: "short" }).replace(".", "").toUpperCase()}</span></div>
      <div class="dl-body"><div class="dl-when">${esc(dayLabel(a.date))}</div>
        <div class="dl-line"><span class="dl-ic">🚶</span><span>${a.steps != null ? `${n0(a.steps)} <span>steps</span>` : "–"}</span>${goal && a.steps >= goal ? ' <span class="down" title="Goal reached">✓</span>' : ""}</div>
        ${a.km != null ? `<div class="dl-line"><span class="dl-ic">📍</span><span>${dist(a.km)}</span></div>` : ""}
        ${extra || a.note ? `<div class="dl-more muted">${extra}${extra && a.note ? " · " : ""}${esc(a.note || "")}</div>` : ""}
        ${(a.walks || []).map(w => `<div class="dl-more muted">🚶 One walk: ${fmt(w.km, 2)} km · ${w.minutes} min · ${fmt(w.km / w.minutes * 60, 1)} km/h${mine ? ` <button class="link" data-act="unwalk" data-walk="${esc(w.id)}" title="Not a single walk (the steps stay)" aria-label="Remove this walk's mark">✕</button>` : ""}</div>`).join("")}</div>
      ${mine ? `<div class="dl-act">${a.onlyTreadmill ? `<span class="muted" style="font-size:12px">from the treadmill</span>` : `<button class="link" data-act="edit">Edit</button><button class="link danger" data-act="del">Delete</button>`}</div>` : ""}</div>`;
  }
  async function loadPerson(id) {
    const o = others[id];
    if (o && Date.now() - o.at < 30e3) return;
    others[id] = { d: o?.d || null, at: Date.now() };
    try { others[id].d = await desktop.personData(id); } catch {}
    renderRows();
  }
  function renderRows() {
    const L = whoList();
    if (!L.some(w => w.key === WHO)) WHO = "";
    const nav = root.querySelector("#actWho");
    nav.hidden = L.length < 2;
    nav.innerHTML = L.map(w => `<button data-who="${esc(w.key)}" class="${w.key === WHO ? "on" : ""}">${esc(w.icon)} <span data-notr>${esc(w.name)}</span></button>`).join("");
    let days = [], goal = DATA.settings.stepGoal, mine = !WHO, note = "", weekLine = "";
    const monday = mondayOf(iso(new Date()));
    if (!WHO) days = WALK.activity(DATA).map(a => ({ ...a, km: WALK.dayKm(a, DATA) }));
    else if (WHO.startsWith("p:")) {
      const id = WHO.slice(2), d = others[id]?.d;
      loadPerson(id);
      if (d) { goal = d.settings?.stepGoal; days = WALK.activity(d).map(a => ({ ...a, km: WALK.dayKm(a, d) })); }
      else note = tr("Loading…");
    } else {
      const f = (DATA.coop?.friends || {})[WHO.slice(2)];
      goal = f?.stepGoal;
      if (Array.isArray(f?.days) && f.days.length) days = f.days.map(x => ({ date: x.date, steps: x.steps, km: x.km ?? (x.steps != null ? x.steps * 0.75 / 1000 : null) }));
      else if (f?.todayDate) { days = [{ date: f.todayDate, steps: f.todaySteps, km: f.todaySteps * 0.75 / 1000 }]; note = tr("Their app sends only today and the week, not every day yet."); }
      if (f) weekLine = `${tr("This week")}: <b>${n0(f.week === monday ? f.weekSteps : 0)}</b> ${tr("steps")}${f.weekKm != null && f.week === monday ? ` · ${fmt(f.weekKm, 1)} km` : ""} · ${tr("last week")}: ${n0(f.week === monday ? f.lastWeekSteps : f.weekSteps)}`;
    }
    if (!weekLine && days.length) {
      const wk = days.filter(a => a.date >= monday);
      weekLine = `${tr("This week")}: <b>${n0(wk.reduce((t, a) => t + (a.steps || 0), 0))}</b> ${tr("steps")} · ${dist(wk.reduce((t, a) => t + (a.km || 0), 0))}`;
    }
    const all = days.slice().reverse();
    root.querySelector("#actWhoWeek").innerHTML = weekLine + (note ? `<div>${esc(note)}</div>` : "");
    root.querySelector("#actRowsSum").textContent = all.length ? `${all.length} day${all.length === 1 ? "" : "s"} · last ${fmtDate(all[0].date)}` : "nothing logged yet";
    root.querySelector("#actMore").hidden = showAll || all.length <= 15;
    root.querySelector("#actMore").textContent = `Show all ${all.length}`;
    root.querySelector("#actRows").innerHTML = (showAll ? all : all.slice(0, 15)).map(a => dayCard(a, { goal, mine })).join("")
      || `<p class="muted">Nothing logged yet.</p>`;
  }

  // 👤 with more people on this PC, a day can be logged for one of them too (their own data; main.js person-log-day)
  const firstName = s => (s || "").trim().split(/\s+/)[0];
  let otherHad = null, otherKey = "";
  function fillWho() {
    const P = (window.PEOPLE || []).filter(p => p.id !== window.PROFILE_ID), sel = form.who, ids = P.map(p => p.id).join(",");
    root.querySelector("#actWhoL").hidden = !P.length;
    if (sel.dataset.ids === ids) return;
    const v = sel.value; sel.dataset.ids = ids;
    sel.innerHTML = `<option value="">${esc(tr("Me"))}</option>` + P.map(p => `<option value="${esc(p.id)}">${esc(p.icon || "")} ${esc(firstName(p.name))}</option>`).join("");
    sel.value = P.some(p => p.id === v) ? v : "";
  }
  // what the other person's chosen day has already
  async function loadOther() {
    const who = form.who.value, key = who + "|" + form.date.value;
    if (!who || key === otherKey) return;
    otherKey = key; otherHad = null;
    try { otherHad = await desktop.personDay(who, form.date.value); } catch {}
    hint();
  }
  function resetForm() {
    const who = form.who.value;
    form.reset(); form.date.value = iso(new Date()); form.oldDate.value = ""; form.who.value = who; otherKey = "";
    root.querySelector("#actSave").textContent = "Save day";
    root.querySelector("#actCancel").hidden = true; hint();
  }
  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    const b = Object.fromEntries(new FormData(form).entries()), inIt = b.mode === "in", add = b.mode !== "replace" && !inIt, isWalk = !!b.walk && !b.oldDate, wmin = +b.wmin || 0, who = b.oldDate ? "" : b.who;
    delete b.mode; delete b.who; delete b.walk; delete b.wmin;
    // steps typed (or only km → steps from the stride); 🚶 casual or 🏃 brisk (longer stride, faster); km and time worked out
    const PD = who ? await desktop.personData(who).catch(() => null) || DATA : DATA;   // their height, their stride
    const km = parseFloat(String(b.km || "").replace(",", ".")), brisk = b.pace === "brisk";
    delete b.km; delete b.pace;   // typed km kept only for 🚶 one walk (measured, 2026-12-23); for a day not: the km and time always come from the steps and the stride (the user decided 2026-12-20)
    const est = b.steps === "" && km > 0 ? Math.round(km * 1000 / WALK.strideM(PD, brisk)) : null;
    if (est) b.steps = String(est);
    const typed = b.steps !== "" ? +b.steps : null;
    // a day that has something already (water from Today's +1 glass, steps from earlier…):
    // add what's typed to it (the default), or replace; boxes left empty keep what it had
    // the other person's day read again now, so the sum is never made on old numbers
    if (who) try { otherHad = await desktop.personDay(who, b.date); otherKey = who + "|" + b.date; } catch (err) { return toast(err.message); }
    const had = !b.oldDate && (who ? otherHad : DATA.activity.find(a => a.date === b.date));
    if (isWalk && !(typed > 0)) return toast("Type the walk's steps");
    if (isWalk && km > 0 && !WALK.kmFit(typed, km)) return toast(`${fmt(km, 2)} km don't fit ${n0(typed)} steps: check both`);
    if (had && inIt && isWalk && typed > (had.steps || 0)) return toast(`The day has ${n0(had.steps || 0)} steps, fewer than this walk: choose ➕ adds to it`);
    // the same steps typed again for a day that has them: most likely the same walk twice, not a second walk
    if (had && add && b.steps !== "" && +b.steps === +had.steps && !confirm(tr(`This day already has ${(+had.steps).toLocaleString()} steps. Add another ${(+b.steps).toLocaleString()} (OK), or keep the day as it is (Cancel)?`))) return;
    let msg = est ? `Day saved: about ${est.toLocaleString()} steps from ${fmt(km, 2)} km` : "Day saved";
    if (had) for (const k of ["steps", "water", "note"]) {
      const old = had[k] == null || had[k] === "" ? null : had[k];
      if (b[k] === "") { if (old != null) b[k] = String(old); }
      else if (inIt && k === "steps") b[k] = String(old);   // the walk is part of the day already: only marked
      else if (add && k !== "note" && old != null) b[k] = String(+old + +b[k]);
    }
    // how many of the day's steps were brisk: added to what it had, or the new count when replacing
    b.brisk = had && inIt ? String(Math.max(had.brisk || 0, brisk ? typed : 0)) : typed == null ? String(had?.brisk ?? "") : String((had && add ? had.brisk || 0 : 0) + (brisk ? typed : 0));
    // the day's walking time from its steps (casual 4.8 km/h, brisk 5.5 km/h)
    b.walkMin = b.steps !== "" ? String(WALK.dayMin({ steps: +b.steps, brisk: +b.brisk || 0 }, PD)) : String(had?.walkMin ?? "");
    if (isWalk) { b.walk = WALK.oneWalk(typed, brisk, wmin, PD, km); msg = `🚶 Walk saved: ${fmt(b.walk.km, 2)} km in ${b.walk.minutes} min, ${fmt(b.walk.km / b.walk.minutes * 60, 1)} km/h`; }
    else if (had && add && had.steps != null && b.steps !== "") msg = `Added: the day now has ${(+b.steps).toLocaleString()} steps`;
    try {
      if (who) {
        await desktop.personLogDay(who, b.date, b); resetForm(); window.COOP?.sync({ force: true });   // their walker moves on the road now
        return toast(`👤 ${tr("Saved for {}").replace("{}", firstName((window.PEOPLE || []).find(p => p.id === who)?.name))} · ${tr(msg)}`);
      }
      await refresh(await api("PUT", "/api/activity/" + b.date, b)); resetForm();
      toast(msg);
      // the route card is just below: bring it into view so the walker can be seen moving on
      document.getElementById("routeCard")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    catch (err) { toast(err.message); }
  });
  root.querySelector("#actCancel").addEventListener("click", resetForm);
  // show the steps that minutes alone would give
  form.addEventListener("input", hint);
  form.addEventListener("change", hint);
  // what the chosen day has already, and add or replace (shown only for a day with data, when not editing a row)
  function hint() {
    // what's worked out from what's typed: steps from km, or km from steps, and the time
    const km = parseFloat(String(form.km.value).replace(",", ".")), st = +form.steps.value, bk = form.pace.value === "brisk";
    const est = !form.steps.value && km > 0 ? Math.round(km * 1000 / WALK.strideM(DATA, bk)) : null;
    const n = st > 0 ? st : est || 0, kmShow = n ? WALK.dayKm({ steps: n, brisk: bk ? n : 0 }, DATA) : 0;
    root.querySelector("#actEst").textContent = !kmShow ? "" : [est ? `≈ ${est.toLocaleString()} steps` : `≈ ${fmt(kmShow, 1)} km`, `≈ ${WALK.dayMin({ steps: n, brisk: bk ? n : 0 }, DATA)} min`].filter(Boolean).join(" · ");
    root.querySelector("#actWalkL").hidden = !!form.oldDate.value;
    const walking = form.walk.checked && !form.oldDate.value;
    root.querySelector("#actWminL").hidden = !walking;
    form.wmin.placeholder = n ? WALK.dayMin({ steps: n, brisk: bk ? n : 0 }, DATA) : "";
    // the empty boxes show, in grey, what's worked out from the others as you type
    form.km.placeholder = n ? fmt(kmShow, 2) : "5.5";
    form.steps.placeholder = est || "8000";
    if (walking && n) {   // one walk: its km (typed as measured, or worked out), minutes and speed
      const w = WALK.oneWalk(n, bk, +form.wmin.value || 0, DATA, km);
      root.querySelector("#actEst").textContent = km > 0 && !w.real ? `⚠️ ${fmt(km, 2)} km don't fit ${n0(n)} steps` : `${est ? `≈ ${n0(est)} steps · ` : ""}${w.real ? "" : "≈ "}${fmt(w.km, 2)} km · ${w.minutes} min · ${fmt(w.km / w.minutes * 60, 1)} km/h`;
      form.wmin.placeholder = WALK.oneWalk(n, bk, 0, DATA, km).minutes;
    }
    fillWho();
    const who = form.oldDate.value ? "" : form.who.value;
    if (who && otherKey !== who + "|" + form.date.value) loadOther();
    const box = root.querySelector("#actHas"), had = !form.oldDate.value && (who ? otherHad : (DATA?.activity || []).find(a => a.date === form.date.value));
    const parts = had ? [had.steps != null && `${(+had.steps).toLocaleString()} steps`, had.walkMin && `${had.walkMin} min walking`].filter(Boolean) : [];
    box.hidden = !parts.length;
    if (!parts.length) return;
    let mode = form.querySelector("[name=mode]:checked")?.value || "add";
    if (mode === "in" && !walking) mode = "add";
    const typed = form.steps.value !== "" ? +form.steps.value : est;
    box.innerHTML = `<span>${tr("This day already has {}. What you type:").replace("{}", `<b>${parts.join(" · ")}</b>`)}</span>
      <label><input type="radio" name="mode" value="add" ${mode === "add" ? "checked" : ""}> ➕ adds to it</label>
      <label><input type="radio" name="mode" value="replace" ${mode === "replace" ? "checked" : ""}> ✏️ replaces it</label>
      ${walking ? `<label><input type="radio" name="mode" value="in" ${mode === "in" ? "checked" : ""}> 🚶 is already in it (just mark the walk)</label>` : ""}
      ${mode === "add" && typed && had.steps != null ? `<span class="muted">→ ${(+had.steps).toLocaleString()} + ${typed.toLocaleString()} = <b>${(+had.steps + typed).toLocaleString()}</b> steps</span>` : ""}`;
  }
  root.querySelector("#actMore").addEventListener("click", () => { showAll = true; renderRows(); });
  root.querySelector("#actWho").addEventListener("click", ev => {
    const b = ev.target.closest("[data-who]"); if (!b) return;
    WHO = b.dataset.who; localStorage.setItem("actWho", WHO); showAll = false; renderRows();
  });
  root.querySelector("#actRows").addEventListener("click", async ev => {
    const act = ev.target.dataset.act; if (!act || WHO) return;
    const date = ev.target.closest("[data-date]").dataset.date;
    const a = DATA.activity.find(x => x.date === date) || { date };   // a day with only treadmill steps has no record yet
    if (act === "edit") {
      form.date.value = a.date; form.oldDate.value = a.date; form.who.value = "";
      form.steps.value = a.steps ?? ""; form.km.value = ""; form.walkMin.value = ""; form.pace.value = a.brisk && a.brisk >= a.steps / 2 ? "brisk" : "casual"; form.water.value = a.water ?? ""; form.note.value = a.note || "";
      root.querySelector("#actSave").textContent = "Update day";
      root.querySelector("#actCancel").hidden = false; hint();
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (act === "unwalk") {
      try { await refresh(await api("DELETE", "/api/walks/" + ev.target.dataset.walk)); toast("The walk is no longer marked; the steps stay"); } catch (err) { toast(err.message); }
    }
    if (act === "del" && confirm(`Delete the activity logged for ${fmtDate(date)}?`)) {
      try { await refresh(await api("DELETE", "/api/activity/" + date)); toast("Deleted"); } catch (err) { toast(err.message); }
    }
  });
  root.querySelector("#actRange").addEventListener("click", ev => {
    if (!ev.target.dataset.r) return;
    RANGE = +ev.target.dataset.r;
    root.querySelectorAll("#actRange button").forEach(b => b.classList.toggle("on", b === ev.target));
    renderChart();
  });

  // ---------- import from a Samsung Health export (Settings → Download personal data) ----------
  // Its CSVs have one extra line before the header row.
  function shCsv(text) {
    const L = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim());
    const h = L[1]?.split(",") || [];
    return L.slice(2).map(l => { const v = l.split(","); return Object.fromEntries(h.map((k, i) => [k, v[i]])); });
  }
  async function shRead(files) {
    const pick = re => files.find(f => re.test(f.name));
    const ped = pick(/^com\.samsung\.shealth\.tracker\.pedometer_day_summary\..*\.csv$/i) || pick(/^com\.samsung\.shealth\.step_daily_trend\..*\.csv$/i);
    if (!ped) throw new Error("No Samsung Health step file in that folder. Choose the folder named samsunghealth_… that the export made.");
    const days = new Map();
    for (const r of shCsv(await ped.text())) {
      const date = String(r.day_time || "").slice(0, 10), steps = +(r.step_count ?? r.count);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isFinite(steps)) continue;
      // the phone and the "all devices" total can both be listed: keep the highest
      const cur = days.get(date);
      if (!cur || steps > cur.steps) days.set(date, { date, steps, walkMin: r.active_time ? Math.round(+r.active_time / 60000) : null, source: "samsung" });
    }
    const hf = pick(/^com\.samsung\.health\.height\..*\.csv$/i);
    const hs = hf ? shCsv(await hf.text()).map(r => +r.height).filter(h => h >= 100 && h <= 250) : [];
    return { days: [...days.values()].sort((a, b) => a.date < b.date ? -1 : 1), height: hs.length ? hs[hs.length - 1] : null };
  }
  root.querySelector("#shImport").onclick = () => root.querySelector("#shFolder").click();
  root.querySelector("#shFolder").addEventListener("change", async ev => {
    const files = [...ev.target.files]; ev.target.value = "";
    if (!files.length) return;
    let r;
    try { r = await shRead(files); } catch (err) { return toast(err.message, 7000); }
    if (!r.days.length) return toast("No steps found in that export.");
    const have = new Map((DATA.activity || []).map(a => [a.date, a]));
    const fresh = r.days.filter(d => !have.has(d.date)).length;
    const changed = r.days.filter(d => have.has(d.date) && have.get(d.date).steps !== d.steps).length;
    const setH = r.height && !DATA.settings.heightCm;
    const msg = `Samsung Health: ${r.days.length} days of steps, ${fmtDate(r.days[0].date)} to ${fmtDate(r.days[r.days.length - 1].date)}.\n\n`
      + `• ${fresh} new day${fresh === 1 ? "" : "s"}\n• ${changed} day${changed === 1 ? "" : "s"} where the steps change\n• ${r.days.length - fresh - changed} already the same\n`
      + (setH ? `• Your height, ${r.height} cm, goes into Settings (for your BMI)\n` : "")
      + `\nNotes you typed stay as they are. Import?`;
    if (!confirm(msg)) return;
    try {
      await refresh(await api("POST", "/api/activity/import", { days: r.days, heightCm: setH ? r.height : null }));
      toast(`${r.days.length} days imported${setH ? ", height set" : ""}`, 4000);
    } catch (err) { toast(err.message, 6000); }
  });

  window.renderActivity = () => {
    showSub();
    hint();
    if (root.hidden) { renderStats(); return; }
    renderStats(); renderChart(); renderWeeks(); renderRows();
  };
})();
