// 📆 History → Day by day (moved here from Activity, 2026-12-23): your numbers, the steps per day chart, the daily log (yours, of
// each person on this PC and of friends online) and week by week. Edit on a day opens it in Activity → Log a day.
// Uses helpers from index.html: api, toast, esc, fmt, fmtDate, refresh, DATA; WALK; TOGETHER for the other people's data.
(() => {
  const root = document.getElementById("hiDays");
  if (!root) return;
  let RANGE = 30;
  const n0 = v => v == null ? "–" : Math.round(v).toLocaleString();
  const firstName = s => (s || "").trim().split(/\s+/)[0];

  root.innerHTML = `
    <div class="stats" id="actStats"></div>
    <section class="card">
      <div class="chart-head">
        <h2 style="margin:0">Steps per day</h2>
        <div class="seg" id="actRange"><button data-r="14">2W</button><button data-r="30" class="on">1M</button><button data-r="90">3M</button><button data-r="0">All</button></div>
      </div>
      <div id="actChart" style="position:relative"><div id="actTip" class="tipbox"></div></div>
      <p class="muted" style="margin:6px 0 0" id="actLegend"></p>
    </section>
    <section class="card">
      <div class="chart-head"><h2 style="margin:0">Daily log</h2><span class="row" style="align-items:center;gap:10px"><span class="muted" id="actRowsSum"></span><label class="dl-jump">Go to <input type="date" id="actJump" aria-label="Go to a day"></label></span></div>
      <nav class="seg dl-who" id="actWho" hidden></nav>
      <div class="dl-week muted" id="actWhoWeek"></div>
      <div class="dl-list" id="actRows"></div>
      <div style="text-align:center;margin-top:8px"><button id="actLast" hidden>Back to the latest days</button> <button id="actMore" hidden>Show all</button></div>
    </section>
    <section class="card">
      <details class="fold" id="actWeeksBox">
      <summary><h2>Week by week</h2><span class="muted" id="actWeeksSum"></span></summary>
      <table style="margin-top:10px"><thead><tr><th>Week of</th><th class="num">Total steps</th><th class="num">Avg steps/day</th><th class="num">Walking (min)</th><th class="num" id="actGoalHead">Days at goal</th></tr></thead>
      <tbody id="actWeeks"></tbody></table>
      </details>
    </section>`;

  function renderStats() {
    const A = WALK.activity(DATA), s = DATA.settings;
    const today = isoDay(new Date());
    const last7 = A.filter(a => a.date > isoDay(new Date(Date.now() - 7 * DAY)) && a.date <= today);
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
    root.querySelector("#actLegend").textContent = `Dashed line: your goal of ${n0(goal)} steps. Hover a bar for that day's details.`;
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
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) days.push(isoDay(d));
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
    const wk = weeks[mondayOf()]?.filter(a => a.steps != null) || [];
    root.querySelector("#actWeeksSum").textContent = rows.length ? `${rows.length} week${rows.length === 1 ? "" : "s"} · this week ${n0(wk.reduce((t, a) => t + a.steps, 0))} steps` : "nothing logged yet";
  }

  // Daily log: a coloured card per day (day number, Today / Yesterday / weekday, steps, distance), like a phone's step history.
  // Whose: me, each person on this PC (their own data) or a friend walking together online (the days in their card).
  let AT = "";   // the day chosen in "Go to": the days around it are shown
  let showAll = false, WHO = localStorage.getItem("actWho") || "";
  const DL_COLORS = ["#4a8fe0", "#e8618c", "#f08c4a", "#d9a521", "#3fae6a", "#2bb3b1", "#9a6ee0"];   // Sun … Sat
  const homeVia = () => DATA.coop?.via || {};
  const onlineFriends = () => Object.values(DATA.coop?.friends || {}).filter(f => homeVia()[f.id] !== "home");
  function whoList() {
    const P = (window.PEOPLE || []).filter(p => p.id !== window.PROFILE_ID).map(p => ({ key: "p:" + p.id, id: p.id, icon: p.icon || "🚶", name: firstName(p.name) || "No name yet" }));
    const F = onlineFriends().map(f => ({ key: "f:" + f.id, icon: f.icon || "🚶", name: f.name || "Your friend" }));
    return [{ key: "", icon: DATA.settings.walkerIcon || "🚶", name: "Me" }, ...P, ...F];
  }
  const dist = km => km < 1 ? `${Math.round(km * 1000).toLocaleString()} m` : `${fmt(km, 2)} km`;
  function dayLabel(ds) {
    const t = new Date(), y = new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1);
    if (ds === isoDay(t)) return "Today";
    if (ds === isoDay(y)) return "Yesterday";
    const d = new Date(ds + "T00:00");
    return d.toLocaleDateString("en-GB", { weekday: "long", ...(d.getFullYear() !== t.getFullYear() ? { year: "numeric" } : {}) });
  }
  function dayCard(a, { goal, mine }) {
    const d = new Date(a.date + "T00:00"), c = DL_COLORS[d.getDay()];
    const extra = [a.walkMin ? `⏱ ${a.walkMin} min` : "", a.brisk ? `🏃 ${n0(Math.min(a.brisk, a.steps || 0))} brisk` : ""].filter(Boolean).join(" · ");
    return `<div class="dl-day" data-date="${a.date}" style="--c:${c}">
      <div class="dl-date"><b>${d.getDate()}</b><span>${d.toLocaleDateString("en-GB", { month: "short" }).replace(".", "").toUpperCase()}</span></div>
      <div class="dl-body"><div class="dl-when">${esc(dayLabel(a.date))}</div>
        <div class="dl-line"><span class="dl-ic">🚶</span><span>${a.steps != null ? `${n0(a.steps)} <span>steps</span>` : "–"}</span>${goal && a.steps >= goal ? ' <span class="down" title="Goal reached">✓</span>' : ""}</div>
        ${a.km != null ? `<div class="dl-line"><span class="dl-ic">📍</span><span>${dist(a.km)}</span></div>` : ""}
        ${extra || a.note ? `<div class="dl-more muted">${extra}${extra && a.note ? " · " : ""}${esc(a.note || "")}</div>` : ""}
        ${(a.walks || []).map(w => `<div class="dl-more muted">🚶 One walk: ${fmt(w.km, 2)} km · ${w.minutes} min · ${fmt(w.km / w.minutes * 60, 1)} km/h${mine ? ` <button class="link" data-act="unwalk" data-walk="${esc(w.id)}" title="Not a single walk (the steps stay)" aria-label="Remove this walk's mark">✕</button>` : ""}</div>`).join("")}</div>
      ${mine ? `<div class="dl-act">${a.onlyTreadmill ? `<span class="muted" style="font-size:12px">from the treadmill</span>` : `<button class="link" data-act="edit">Edit</button><button class="link danger" data-act="del">Delete</button>`}</div>` : ""}</div>`;
  }
  function renderRows() {
    const L = whoList();
    if (!L.some(w => w.key === WHO)) WHO = "";
    const nav = root.querySelector("#actWho");
    nav.hidden = L.length < 2;
    nav.innerHTML = L.map(w => `<button data-who="${esc(w.key)}" class="${w.key === WHO ? "on" : ""}">${esc(w.icon)} <span>${esc(w.name)}</span></button>`).join("");
    let days = [], goal = DATA.settings.stepGoal, mine = !WHO, note = "", weekLine = "";
    const monday = mondayOf();
    if (!WHO) days = WALK.activity(DATA).map(a => ({ ...a, km: WALK.dayKm(a, DATA) }));
    else if (WHO.startsWith("p:")) {
      const id = WHO.slice(2), d = window.TOGETHER?.data(id);
      if (d) { goal = d.settings?.stepGoal; days = WALK.activity(d).map(a => ({ ...a, km: WALK.dayKm(a, d) })); }
      else note = "Loading…";
    } else {
      const f = (DATA.coop?.friends || {})[WHO.slice(2)];
      goal = f?.stepGoal;
      if (Array.isArray(f?.days) && f.days.length) days = f.days.map(x => ({ date: x.date, steps: x.steps, km: x.km ?? (x.steps != null ? x.steps * 0.75 / 1000 : null) }));
      else if (f?.todayDate) { days = [{ date: f.todayDate, steps: f.todaySteps, km: f.todaySteps * 0.75 / 1000 }]; note = "Their app sends only today and the week, not every day yet."; }
      if (f) weekLine = `This week: <b>${n0(f.week === monday ? f.weekSteps : 0)}</b> steps${f.weekKm != null && f.week === monday ? ` · ${fmt(f.weekKm, 1)} km` : ""} · last week: ${n0(f.week === monday ? f.lastWeekSteps : f.weekSteps)}`;
    }
    if (!weekLine && days.length) {
      const wk = days.filter(a => a.date >= monday);
      weekLine = `This week: <b>${n0(wk.reduce((t, a) => t + (a.steps || 0), 0))}</b> steps · ${dist(wk.reduce((t, a) => t + (a.km || 0), 0))}`;
    }
    const all = days.slice().reverse();
    root.querySelector("#actWhoWeek").innerHTML = weekLine + (note ? `<div>${esc(note)}</div>` : "");
    root.querySelector("#actRowsSum").textContent = all.length ? `${all.length} day${all.length === 1 ? "" : "s"} · last ${fmtDate(all[0].date)}` : "nothing logged yet";
    const jump = root.querySelector("#actJump"), near = AT ? all.findIndex(a => a.date <= AT) : -1, at = AT && all.length ? (near < 0 ? all.length - 1 : near) : -1;
    jump.max = isoDay(new Date()); jump.min = all.at(-1)?.date || ""; jump.value = AT; jump.parentElement.hidden = all.length < 2;
    root.querySelector("#actLast").hidden = at < 0;
    const first = Math.max(0, Math.min(at - 3, all.length - 15));   // three days after it, and the ones before
    root.querySelector("#actMore").hidden = showAll || all.length <= 15;
    root.querySelector("#actMore").textContent = `Show all ${all.length}`;
    root.querySelector("#actRows").innerHTML = (showAll ? all : at >= 0 ? all.slice(first, first + 15) : all.slice(0, 15)).map(a => dayCard(a, { goal, mine })).join("")
      || `<p class="muted">Nothing logged yet.</p>`;
    if (at >= 0) root.querySelector(`#actRows [data-date="${all[at].date}"]`)?.classList.add("found");
    return at >= 0 ? all[at].date : "";
  }

  root.querySelector("#actMore").addEventListener("click", () => { showAll = true; AT = ""; renderRows(); });
  root.querySelector("#actLast").addEventListener("click", () => { AT = ""; renderRows(); });
  root.querySelector("#actJump").addEventListener("change", ev => {
    if (ev.target.value && !ev.target.checkValidity()) { ev.target.value = AT; return toast("Choose a day between your first one and today"); }
    AT = ev.target.value; showAll = false; const d = renderRows();
    if (AT && d && d !== AT) toast(`Nothing logged on ${fmtDate(AT)}: this is the nearest day, ${fmtDate(d)}`, 4500);
  });
  root.querySelector("#actWho").addEventListener("click", ev => {
    const b = ev.target.closest("[data-who]"); if (!b) return;
    WHO = b.dataset.who; localStorage.setItem("actWho", WHO); showAll = false; AT = ""; renderRows();
  });
  root.querySelector("#actRows").addEventListener("click", async ev => {
    const act = ev.target.dataset.act; if (!act || WHO) return;
    const date = ev.target.closest("[data-date]").dataset.date;
    if (act === "edit") return window.ACTIVITY_EDIT?.(date);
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

  window.DAYS_WHO = who => { WHO = who; localStorage.setItem("actWho", who); showAll = false; AT = ""; };   // "" me, "p:<id>" someone on this PC, "f:<id>" a friend
  window.renderDays = () => { if (root.hidden || !DATA.settings) return; renderStats(); renderChart(); renderWeeks(); renderRows(); };
})();
