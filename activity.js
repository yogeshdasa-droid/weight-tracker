// Activity tab: daily steps, walking minutes and water.
// Uses helpers from index.html: $, api, toast, esc, fmt, fmtDate, refresh, DATA.
(() => {
  const root = document.getElementById("tab-activity");
  let RANGE = 30;
  const DAY = 864e5;
  const iso = d => d.toLocaleDateString("en-CA");
  const n0 = v => v == null ? "–" : Math.round(v).toLocaleString();
  const mondayOf = ds => { const d = new Date(ds + "T00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };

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
      <h2>Log a day</h2>
      <form id="actForm" class="row">
        <label>Date <input type="date" name="date" required></label>
        <label>Steps <input type="number" name="steps" min="0" step="1" placeholder="8000"></label>
        <label>Walking (min) <input type="number" name="walkMin" min="0" step="1" placeholder="45"></label>
        <label>Water (glasses) <input type="number" name="water" min="0" step="1" placeholder="8"></label>
        <label style="flex:1;min-width:160px">Note <input type="text" name="note" placeholder="optional"></label>
        <input type="hidden" name="oldDate">
        <button class="primary" type="submit" id="actSave">Save day</button>
        <button type="button" class="link" id="actCancel" hidden>Cancel edit</button>
      </form>
      <p class="muted" style="margin:8px 0 0">Saving a date that's already logged replaces that day.</p>
    </section>
    <section class="card">
      <h2>Week by week</h2>
      <table><thead><tr><th>Week of</th><th class="num">Total steps</th><th class="num">Avg steps/day</th><th class="num">Walking (min)</th><th class="num" id="actGoalHead">Days at goal</th><th class="num">Avg water</th></tr></thead>
      <tbody id="actWeeks"></tbody></table>
    </section>
    <section class="card">
      <h2>Daily log</h2>
      <table><thead><tr><th>Date</th><th class="num">Steps</th><th class="num">Walking (min)</th><th class="num">Water</th><th>Note</th><th></th></tr></thead>
      <tbody id="actRows"></tbody></table>
    </section>`;

  const form = root.querySelector("#actForm");
  form.date.value = iso(new Date());

  function renderStats() {
    const A = DATA.activity || [], s = DATA.settings;
    const today = iso(new Date());
    const last7 = A.filter(a => a.date > iso(new Date(Date.now() - 7 * DAY)) && a.date <= today);
    const withSteps = A.filter(a => a.steps != null);
    const avg = arr => arr.length ? arr.reduce((t, x) => t + x, 0) / arr.length : null;
    const avg7 = avg(last7.filter(a => a.steps != null).map(a => a.steps));
    const water7 = avg(last7.filter(a => a.water != null).map(a => a.water));
    const thisWeek = A.filter(a => a.date >= mondayOf(today) && a.steps >= s.stepGoal).length;
    const best = withSteps.reduce((b, a) => !b || a.steps > b.steps ? a : b, null);
    const latest = withSteps[withSteps.length - 1];
    root.querySelector("#actStats").innerHTML = `
      <div class="stat"><div class="k">Last logged day</div><div class="v">${n0(latest?.steps)}</div><div class="s">${latest ? "steps on " + fmtDate(latest.date) : "nothing logged yet"}</div></div>
      <div class="stat"><div class="k">Last 7 days</div><div class="v">${n0(avg7)}</div><div class="s">average steps per day</div></div>
      <div class="stat"><div class="k">This week at goal</div><div class="v">${thisWeek} / 7</div><div class="s">days with ${n0(s.stepGoal)}+ steps</div></div>
      <div class="stat"><div class="k">Best day</div><div class="v">${n0(best?.steps)}</div><div class="s">${best ? fmtDate(best.date) : ""}</div></div>
      <div class="stat"><div class="k">Water, last 7 days</div><div class="v">${water7 == null ? "–" : fmt(water7)}</div><div class="s">glasses a day (goal ${s.waterGoal})</div></div>`;
  }

  function renderChart() {
    const box = root.querySelector("#actChart");
    box.querySelector("svg")?.remove();
    const A = (DATA.activity || []).filter(a => a.steps != null);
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
    const byDate = Object.fromEntries((DATA.activity || []).map(a => [a.date, a]));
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
        ? `<div>${n0(a.steps)} steps</div>${a.walkMin != null ? `<div class="muted">${a.walkMin} min walking</div>` : ""}${a.water != null ? `<div class="muted">${a.water} glasses of water</div>` : ""}${a.note ? `<div class="muted">${esc(a.note)}</div>` : ""}`
        : `<div class="muted">Nothing logged</div>`);
      tip.style.display = "block";
      const px = (m.l + slot * (i + 0.5)) * r.width / W, tw = tip.offsetWidth;
      tip.style.left = (px + 14 + tw > r.width ? px - tw - 14 : px + 14) + "px";
      tip.style.top = "10px";
    });
    svg.querySelector("#actHit").addEventListener("mouseleave", () => { tip.style.display = "none"; hov.setAttribute("visibility", "hidden"); });
  }

  function renderWeeks() {
    const A = DATA.activity || [], goal = DATA.settings.stepGoal;
    root.querySelector("#actGoalHead").textContent = `Days ${n0(goal)}+`;
    const weeks = {};
    A.forEach(a => (weeks[mondayOf(a.date)] ||= []).push(a));
    const rows = Object.keys(weeks).sort().reverse().map(w => {
      const L = weeks[w], st = L.filter(a => a.steps != null), wa = L.filter(a => a.water != null);
      const total = st.reduce((t, a) => t + a.steps, 0);
      return `<tr><td>${fmtDate(w)}</td><td class="num">${n0(total)}</td><td class="num">${st.length ? n0(total / st.length) : "–"}</td>
        <td class="num">${n0(L.reduce((t, a) => t + (a.walkMin || 0), 0))}</td><td class="num">${st.filter(a => a.steps >= goal).length} / ${L.length}</td>
        <td class="num">${wa.length ? fmt(wa.reduce((t, a) => t + a.water, 0) / wa.length) : "–"}</td></tr>`;
    });
    root.querySelector("#actWeeks").innerHTML = rows.join("") || `<tr><td colspan="6" class="muted">Nothing logged yet.</td></tr>`;
  }

  function renderRows() {
    const A = DATA.activity || [], goal = DATA.settings.stepGoal;
    root.querySelector("#actRows").innerHTML = A.slice().reverse().map(a => `
      <tr data-date="${a.date}"><td>${fmtDate(a.date)}</td>
      <td class="num">${a.steps != null ? `<strong>${n0(a.steps)}</strong>${a.steps >= goal ? ' <span class="down" title="Goal reached">✓</span>' : ""}` : "–"}</td>
      <td class="num">${a.walkMin ?? "–"}</td><td class="num">${a.water ?? "–"}</td><td class="muted">${esc(a.note)}</td>
      <td style="white-space:nowrap"><button class="link" data-act="edit">Edit</button><button class="link danger" data-act="del">Delete</button></td></tr>`).join("")
      || `<tr><td colspan="6" class="muted">Nothing logged yet.</td></tr>`;
  }

  function resetForm() {
    form.reset(); form.date.value = iso(new Date()); form.oldDate.value = "";
    root.querySelector("#actSave").textContent = "Save day";
    root.querySelector("#actCancel").hidden = true;
  }
  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    const b = Object.fromEntries(new FormData(form).entries());
    try { await refresh(await api("PUT", "/api/activity/" + b.date, b)); resetForm(); toast("Day saved"); }
    catch (err) { toast(err.message); }
  });
  root.querySelector("#actCancel").addEventListener("click", resetForm);
  root.querySelector("#actRows").addEventListener("click", async ev => {
    const act = ev.target.dataset.act; if (!act) return;
    const date = ev.target.closest("tr").dataset.date;
    const a = DATA.activity.find(x => x.date === date);
    if (act === "edit") {
      form.date.value = a.date; form.oldDate.value = a.date;
      form.steps.value = a.steps ?? ""; form.walkMin.value = a.walkMin ?? ""; form.water.value = a.water ?? ""; form.note.value = a.note || "";
      root.querySelector("#actSave").textContent = "Update day";
      root.querySelector("#actCancel").hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "center" });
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

  window.renderActivity = () => {
    if (root.hidden) { renderStats(); return; }
    renderStats(); renderChart(); renderWeeks(); renderRows();
  };
})();
