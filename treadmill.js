// Treadmill: walking sessions on a home treadmill, inside the Activity tab.
// - log a session by hand or from a photo of the display (Claude reads it)
// - a live mode: an animated walker on a moving belt, a timer, a ring to the session goal
// - a virtual route: the km add up as a walk along the Camino de Santiago
// Treadmill minutes and km are kept apart from daily steps: the phone may already count those steps.
// Uses helpers from index.html: $, api, toast, esc, fmt, fmtDate, refresh, shrink, openPhoto, DATA, VOICE.
(() => {
  const tab = document.getElementById("tab-activity");
  const host = document.createElement("div");
  tab.querySelector("#actStats").after(host);
  const $t = s => host.querySelector(s);
  const DAY = 864e5;
  const iso = d => d.toLocaleDateString("en-CA");
  const n1 = v => v == null ? "–" : (+v).toFixed(1);
  const n2 = v => v == null ? "–" : (+v).toFixed(2);
  const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const reduce = () => calm.matches && !DATA.settings?.animationsOn;

  // routes walked one after another; km from the start of each route (stage towns, about)
  const ROUTES = [
    { name: "Camino Francés", from: "Sarria", stops: [["Sarria", 0], ["Portomarín", 22.4], ["Palas de Rei", 47.2], ["Arzúa", 76], ["O Pedrouzo", 95.3], ["Santiago", 114.7]] },
    { name: "Camino Portugués", from: "Tui", stops: [["Tui", 0], ["O Porriño", 16], ["Redondela", 31.6], ["Pontevedra", 51.2], ["Caldas de Reis", 72.4], ["Padrón", 91], ["Santiago", 115.3]] },
    { name: "Camino Inglés", from: "Ferrol", stops: [["Ferrol", 0], ["Pontedeume", 28.6], ["Betanzos", 49], ["Hospital de Bruma", 74], ["Sigüeiro", 98], ["Santiago", 114.5]] },
    { name: "Camino Finisterre", from: "Santiago", stops: [["Santiago", 0], ["Negreira", 21], ["Olveiroa", 54], ["Cee", 73], ["Fisterra", 89]] },
  ];
  const routeLen = r => r.stops[r.stops.length - 1][1];
  // where the total km put you: which route, how far along it, routes finished
  function where(totalKm) {
    let left = totalKm, i = 0, done = [];
    while (left >= routeLen(ROUTES[i % ROUTES.length])) { left -= routeLen(ROUTES[i % ROUTES.length]); done.push(ROUTES[i % ROUTES.length].name); i++; }
    const r = ROUTES[i % ROUTES.length];
    const next = r.stops.find(s => s[1] > left);
    return { r, km: left, done, next, toNext: next ? next[1] - left : 0 };
  }

  host.innerHTML = `
    <section class="card tm">
      <div class="chart-head">
        <h2 style="margin:0">🚶 Treadmill</h2>
        <div class="row" style="gap:8px">
          <button class="primary" id="tmLive">▶ Start walking</button>
          <button id="tmAdd">+ Log a session</button>
        </div>
      </div>
      <div id="tmMotion"></div>
      <div class="tm-tiles" id="tmTiles"></div>
      <div class="tm-route" id="tmRoute"></div>
      <div id="tmChart" style="position:relative;margin-top:8px"></div>
      <details id="tmListBox" style="margin-top:8px"><summary class="muted" style="cursor:pointer">All sessions</summary>
        <table><thead><tr><th>Date</th><th class="num">Time</th><th class="num">km</th><th class="num">km/h</th><th class="num">Incline</th><th class="num">kcal</th><th class="num">Steps</th><th></th><th></th></tr></thead><tbody id="tmRows"></tbody></table>
      </details>
    </section>
    <div id="tmLog" class="overlay"><div class="sheet" role="dialog" aria-modal="true" style="max-width:640px"></div></div>
    <div id="tmLiveDlg" class="overlay tm-live-ov"><div class="sheet tm-live" role="dialog" aria-modal="true" aria-label="Treadmill session"></div></div>`;

  const S = () => DATA.settings || {};
  const sessions = () => DATA.treadmill || [];

  /* ---------- tiles: this week, streak, total, speed ---------- */
  const ring = (pct, size, stroke, color, inner = "") => {
    const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" class="tm-ring">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--grid)" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 ${size / 2} ${size / 2})" class="tm-ring-fill" style="--c:${c}"/>${inner}</svg>`;
  };
  function streak() {
    const days = new Set(sessions().map(s => s.date));
    const d = new Date(); if (!days.has(iso(d))) d.setDate(d.getDate() - 1);   // today may still come
    let n = 0; while (days.has(iso(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function renderTiles() {
    const T = sessions(), s = S();
    const mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const week = T.filter(x => x.date >= iso(mon));
    const wkKm = week.reduce((t, x) => t + x.km, 0), goal = s.treadmillWeekKm || 15;
    const tot = T.reduce((t, x) => t + x.km, 0), mins = T.reduce((t, x) => t + x.minutes, 0);
    const last = T.slice(-5), prev = T.slice(-10, -5);
    const avgSp = a => a.length ? a.reduce((t, x) => t + x.km, 0) / (a.reduce((t, x) => t + x.minutes, 0) / 60) : null;
    const sp = avgSp(last), sp0 = avgSp(prev), st = streak();
    $t("#tmTiles").innerHTML = `
      <div class="tm-tile">${ring(wkKm / goal, 64, 8, wkKm >= goal ? "var(--goal)" : "var(--series-1)")}<div><div class="k">This week</div><div class="v">${n1(wkKm)} <small>/ ${goal} km</small></div><div class="s">${week.length} session${week.length === 1 ? "" : "s"}${wkKm >= goal ? " · goal reached 🎉" : ""}</div></div></div>
      <div class="tm-tile"><div class="tm-big ${st ? "tm-flame" : ""}" aria-hidden="true">🔥</div><div><div class="k">Streak</div><div class="v">${st} <small>day${st === 1 ? "" : "s"}</small></div><div class="s">${st ? "in a row, keep it going" : "walk today to start one"}</div></div></div>
      <div class="tm-tile"><div class="tm-big" aria-hidden="true">🧭</div><div><div class="k">All together</div><div class="v">${n1(tot)} <small>km</small></div><div class="s">${Math.floor(mins / 60)} h ${Math.round(mins % 60)} min on the treadmill</div></div></div>
      <div class="tm-tile"><div class="tm-big" aria-hidden="true">⚡</div><div><div class="k">Average speed</div><div class="v">${sp ? n1(sp) : "–"} <small>km/h</small></div><div class="s">${sp && sp0 ? (sp >= sp0 ? `▲ ${n1(sp - sp0)} faster than before` : `▼ ${n1(sp0 - sp)} slower than before`) : "last 5 sessions"}</div></div></div>`;
  }

  /* ---------- the virtual route ---------- */
  let shownKm = +localStorage.getItem("tmShownKm") || 0;
  function renderRoute() {
    const box = $t("#tmRoute"), total = sessions().reduce((t, x) => t + x.km, 0), w = where(total);
    const W = Math.max(500, box.clientWidth || 900), H = 150, padX = 30;
    // a winding road across the card
    const pts = []; for (let i = 0; i <= 200; i++) { const f = i / 200; pts.push([padX + f * (W - 2 * padX), 78 + Math.sin(f * Math.PI * 3.2 + 0.6) * 30 + Math.sin(f * Math.PI * 7.5) * 8]); }
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[cum.length - 1];
    const at = f => { const t = Math.max(0, Math.min(1, f)) * L; let i = cum.findIndex(c => c >= t); if (i <= 0) return pts[0]; const k = (t - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; };
    const len = routeLen(w.r), f = w.km / len;
    const d = "M" + pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L");
    const doneIdx = Math.max(1, Math.round(f * 200));
    const dDone = "M" + pts.slice(0, doneIdx + 1).map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L");
    let h = `<path d="${d}" fill="none" stroke="var(--grid)" stroke-width="7" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="var(--surface-1)" stroke-width="1.5" stroke-dasharray="6 7"/>
      <path d="${dDone}" fill="none" stroke="var(--series-1)" stroke-width="7" stroke-linecap="round" class="tm-done"/>`;
    w.r.stops.forEach(([name, km], i) => {
      const [x, y] = at(km / len), reached = km <= w.km, up = i % 2 === 0;
      h += `<circle cx="${x}" cy="${y}" r="${i === 0 || i === w.r.stops.length - 1 ? 7 : 5.5}" fill="${reached ? "var(--series-1)" : "var(--surface-1)"}" stroke="${reached ? "var(--series-1)" : "var(--text-secondary)"}" stroke-width="2"/>
        <text x="${x}" y="${up ? y - 16 : y + 26}" text-anchor="middle" font-size="12" font-weight="${reached ? 600 : 400}" fill="${reached ? "var(--text-primary)" : "var(--text-secondary)"}">${esc(name)}${i === w.r.stops.length - 1 ? " ⛪" : ""}</text>
        <text x="${x}" y="${up ? y - 4 + -26 : y + 39}" text-anchor="middle" font-size="10" fill="var(--text-secondary)">${km ? n1(km) + " km" : "start"}</text>`;
    });
    const [px, py] = at(f);
    h += `<g class="tm-me" transform="translate(${px},${py})"><circle r="15" fill="var(--series-2)" opacity=".18" class="tm-pulse"/><circle r="11" fill="var(--series-2)"/><text y="5" text-anchor="middle" font-size="13">🚶</text></g>`;
    box.innerHTML = `<div class="tm-route-head"><b>${esc(w.r.name)}</b> <span class="muted">from ${esc(w.r.from)} to ${esc(w.r.stops[w.r.stops.length - 1][0])} · ${n1(w.km)} of ${n1(len)} km</span>
      <span class="muted" style="margin-left:auto">${w.next ? `Next: <b style="color:var(--text-primary)">${esc(w.next[0])}</b> in ${n1(w.toNext)} km` : ""}</span></div>
      <svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:${H}px" role="img" aria-label="Virtual walk along the ${esc(w.r.name)}: ${n1(w.km)} of ${n1(len)} km">${h}</svg>
      ${w.done.length ? `<div class="tm-badges">${w.done.map(n => `<span class="tm-badge">🏅 ${esc(n)}</span>`).join("")}</div>` : `<div class="muted" style="font-size:12.5px">Every km on the treadmill moves you along the Camino de Santiago. Finish it and the next Camino starts.</div>`}`;
    // walk the marker from where it was last time to where it is now
    const me = box.querySelector(".tm-me"), from = where(shownKm);
    if (!reduce() && from.r === w.r && shownKm < total) {
      const f0 = from.km / len, t0 = performance.now(), dur = Math.min(2500, 600 + (f - f0) * 6000);
      const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3), [x, y] = at(f0 + (f - f0) * e); me.setAttribute("transform", `translate(${x},${y})`); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    if (!tab.hidden) { shownKm = total; localStorage.setItem("tmShownKm", total); }
  }

  /* ---------- chart: minutes per day for 30 days, with speed ---------- */
  function renderChart() {
    const box = $t("#tmChart"), T = sessions();
    if (!T.length) { box.innerHTML = `<p class="muted" style="margin:4px 0">No sessions yet. Press <b>▶ Start walking</b> when you step on, or log one from the display afterwards.</p>`; return; }
    const days = []; for (let i = 29; i >= 0; i--) days.push(iso(new Date(Date.now() - i * DAY)));
    const by = new Map(); for (const s of T) { const o = by.get(s.date) || { min: 0, km: 0 }; o.min += s.minutes; o.km += s.km; by.set(s.date, o); }
    const W = box.clientWidth || 900, H = 180, m = { t: 24, r: 44, b: 22, l: 40 }, goal = S().treadmillGoalMin || 30;
    const maxM = Math.max(goal * 1.3, ...days.map(d => by.get(d)?.min || 0));
    const sps = days.map(d => by.get(d)).filter(Boolean).map(o => o.km / (o.min / 60));
    const sLo = Math.floor(Math.min(...sps) - 0.5), sHi = Math.ceil(Math.max(...sps) + 0.5);
    const cw = (W - m.l - m.r) / days.length, x = i => m.l + i * cw, y = v => m.t + (H - m.t - m.b) * (1 - v / maxM), ys = v => m.t + (H - m.t - m.b) * (1 - (v - sLo) / (sHi - sLo || 1));
    let h = "";
    for (const v of [0, goal]) h += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? "var(--goal)" : "var(--grid)"}" ${v ? `stroke-dasharray="5 4" stroke-width="1.5"` : ""}/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--text-secondary)">${v}</text>`;
    h += `<text x="${m.l - 6}" y="${m.t - 12}" text-anchor="end" font-size="10" fill="var(--text-secondary)">min</text><text x="${W - m.r + 6}" y="${m.t - 12}" font-size="10" fill="var(--text-secondary)">km/h</text>`;
    const sp = [];
    days.forEach((d, i) => {
      const o = by.get(d); if (!o) return;
      const hgt = y(0) - y(o.min);
      h += `<rect x="${x(i) + cw * 0.18}" y="${y(o.min)}" width="${cw * 0.64}" height="${hgt}" rx="3" fill="var(--series-1)" class="tm-bar" style="--h:${hgt}px;animation-delay:${i * 18}ms"><title>${fmtDate(d)}: ${Math.round(o.min)} min, ${n2(o.km)} km, ${n1(o.km / (o.min / 60))} km/h</title></rect>`;
      sp.push([x(i) + cw / 2, ys(o.km / (o.min / 60))]);
    });
    if (sp.length > 1) h += `<path d="M${sp.map(p => p.join(",")).join("L")}" fill="none" stroke="var(--series-2)" stroke-width="2"/>`;
    sp.forEach(p => h += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="var(--surface-1)" stroke="var(--series-2)" stroke-width="2"/>`);
    for (const v of [sLo, sHi]) h += `<text x="${W - m.r + 6}" y="${ys(v) + 4}" font-size="11" fill="var(--text-secondary)">${v}</text>`;
    [0, 10, 20, 29].forEach(i => h += `<text x="${x(i) + cw / 2}" y="${H - 5}" text-anchor="middle" font-size="11" fill="var(--text-secondary)">${new Date(days[i] + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}</text>`);
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:${H}px" role="img" aria-label="Treadmill minutes per day for the last 30 days, with average speed">${h}</svg>
      <div class="legend muted" style="font-size:12.5px;display:flex;gap:14px;flex-wrap:wrap"><span><svg class="sw" width="12" height="12"><rect width="12" height="12" rx="2" fill="var(--series-1)"/></svg> Minutes walked</span><span><svg class="sw" width="22" height="10"><line x1="1" x2="21" y1="5" y2="5" stroke="var(--series-2)" stroke-width="2"/></svg> Average speed (right axis)</span><span><svg class="sw" width="22" height="10"><line x1="1" x2="21" y1="5" y2="5" stroke="var(--goal)" stroke-dasharray="5 4" stroke-width="1.5"/></svg> Session goal (${goal} min)</span></div>`;
  }

  function renderRows() {
    const icon = { live: "▶", photo: "📷", manual: "✍" };
    $t("#tmRows").innerHTML = sessions().slice().reverse().map(s => `<tr data-id="${s.id}">
      <td>${fmtDate(s.date)}${s.time ? ` <span class="muted">${s.time}</span>` : ""}</td><td class="num">${mmss(s.minutes * 60)}</td><td class="num">${n2(s.km)}</td><td class="num">${n1(s.speed)}</td>
      <td class="num">${s.incline ?? "–"}</td><td class="num">${s.kcal ?? "–"}</td><td class="num">${s.steps != null ? Math.round(s.steps).toLocaleString() : "–"}</td>
      <td title="${{ live: "Timed live", photo: "From a display photo", manual: "Typed in" }[s.source] || ""}">${icon[s.source] || ""}${s.photo ? ` <a href="#" data-act="photo">photo</a>` : ""}</td>
      <td style="white-space:nowrap;text-align:right"><button class="link" data-act="edit">Edit</button><button class="link danger" data-act="del" aria-label="Delete">✕</button></td></tr>`).join("") || `<tr><td colspan="9" class="muted">No sessions yet.</td></tr>`;
  }
  $t("#tmRows").addEventListener("click", async ev => {
    const act = ev.target.dataset.act; if (!act) return;
    ev.preventDefault();
    const s = sessions().find(x => x.id === ev.target.closest("tr").dataset.id); if (!s) return;
    if (act === "photo") return openPhoto("/photos/" + encodeURIComponent(s.photo), `${fmtDate(s.date)} · ${n2(s.km)} km`);
    if (act === "edit") return openLog(s);
    if (act === "del" && confirm(`Delete the treadmill session from ${fmtDate(s.date)} (${n2(s.km)} km)?`)) {
      try { await refresh(await api("DELETE", "/api/treadmill/" + s.id)); toast("Session deleted"); } catch (err) { toast(err.message); }
    }
  });

  /* ---------- log a session: typed in, or read from a photo of the display ---------- */
  function openLog(edit, preset = {}) {
    const ov = $t("#tmLog"), sheet = ov.querySelector(".sheet"), v = { ...preset, ...(edit || {}) };
    const now = new Date();
    let photo = null;
    sheet.innerHTML = `<div class="chart-head"><h3 style="margin:0">${edit ? "Edit session" : preset.source === "live" ? "Save your walk 🎉" : "Log a treadmill session"}</h3><button class="link" data-close style="font-size:20px" aria-label="Close">×</button></div>
      ${edit || preset.source === "live" ? "" : `<div class="drop" id="tmDrop" tabindex="0" style="margin:10px 0"><span>📷 Photo of the treadmill display: click, drag one here, or paste (Ctrl+V). ✨ Claude reads the numbers.</span></div>
      <input type="file" id="tmFile" accept="image/*" hidden><div class="muted" id="tmReadMsg" style="min-height:1.2em;font-size:13px"></div>`}
      ${preset.source === "live" ? `<p class="muted" style="margin:6px 0 10px">Check the numbers against the treadmill's display and fix any that differ, then save.</p>` : ""}
      <form class="row" id="tmForm" style="margin-top:6px">
        <label>Date <input type="date" name="date" required value="${v.date || iso(now)}"></label>
        <label>Start <input type="time" name="time" value="${v.time ?? now.toTimeString().slice(0, 5)}"></label>
        <label>Minutes <input type="number" name="minutes" step="0.1" min="0.5" required value="${v.minutes ?? ""}" style="width:90px"></label>
        <label>Distance (km) <input type="number" name="km" step="0.01" min="0.01" required value="${v.km ?? ""}" style="width:100px"></label>
        <label>Avg speed (km/h) <input type="number" name="speed" step="0.1" min="0.5" value="${v.speed ?? ""}" placeholder="auto" style="width:100px"></label>
        <label>Incline <input type="number" name="incline" step="0.5" min="0" value="${v.incline ?? ""}" style="width:80px"></label>
        <label>kcal <input type="number" name="kcal" step="1" min="0" value="${v.kcal ?? ""}" style="width:80px"></label>
        <label>Steps <input type="number" name="steps" step="1" min="0" value="${v.steps ?? ""}" style="width:90px"></label>
        <label>Heart rate <input type="number" name="hr" step="1" min="30" value="${v.hr ?? ""}" placeholder="bpm" style="width:80px"></label>
        <label style="flex:1;min-width:160px">Note <input type="text" name="note" value="${esc(v.note || "")}" placeholder="optional"></label>
      </form>
      <p class="muted" style="font-size:12.5px;margin:8px 0 0">Treadmill steps aren't added to your daily steps: your phone or Samsung Health may already count them.</p>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="primary" id="tmSave">${edit ? "Save changes" : "Save session"}</button></div>`;
    ov.classList.add("show");
    const f = sheet.querySelector("#tmForm");
    f.minutes.focus();
    const close = () => { ov.classList.remove("show"); document.removeEventListener("paste", onPaste); };
    sheet.querySelector("[data-close]").onclick = close;
    ov.onclick = ev => { if (ev.target === ov) close(); };
    const drop = sheet.querySelector("#tmDrop"), msg = sheet.querySelector("#tmReadMsg");
    const usePhoto = async file => {
      if (!file || !file.type.startsWith("image/")) return;
      const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
      photo = await shrink(url);
      drop.innerHTML = `<img src="${photo}" alt="" style="max-height:140px;border-radius:8px"><span>${esc(file.name || "pasted photo")}</span>`;
      if (!window.desktop?.readTreadmill) { msg.textContent = "Reading photos works in the desktop app. Type the numbers."; return; }
      msg.textContent = "✨ Reading the display…";
      const r = await window.desktop.readTreadmill(photo).catch(err => ({ ok: false, message: err.message }));
      if (!r.ok) { msg.textContent = r.message; if (r.reason === "setup") { toast(r.message, 5000); } return; }
      for (const k of ["minutes", "km", "speed", "incline", "kcal", "steps", "hr"]) if (r[k] != null) f[k].value = r[k];
      if (file.lastModified) { const d = new Date(file.lastModified - (r.minutes || 0) * 60000); f.date.value = iso(d); f.time.value = d.toTimeString().slice(0, 5); }
      msg.textContent = `Read: ${r.display}. Check the numbers, then save.`;
    };
    const onPaste = ev => { const it = [...ev.clipboardData.items].find(i => i.type.startsWith("image/")); if (it) usePhoto(it.getAsFile()); };
    if (drop) {
      drop.onclick = () => sheet.querySelector("#tmFile").click();
      sheet.querySelector("#tmFile").onchange = ev => usePhoto(ev.target.files[0]);
      drop.ondragover = ev => { ev.preventDefault(); drop.classList.add("over"); };
      drop.ondragleave = () => drop.classList.remove("over");
      drop.ondrop = ev => { ev.preventDefault(); drop.classList.remove("over"); usePhoto(ev.dataTransfer.files[0]); };
      document.addEventListener("paste", onPaste);
    }
    sheet.querySelector("#tmSave").onclick = async () => {
      if (!f.reportValidity()) return;
      const b = Object.fromEntries(new FormData(f).entries());
      b.source = edit ? edit.source : preset.source || (photo ? "photo" : "manual");
      if (photo) b.photoData = photo;
      const before = sessions().reduce((t, x) => t + x.km, 0);
      try {
        await refresh(await api(edit ? "PUT" : "POST", edit ? "/api/treadmill/" + edit.id : "/api/treadmill", b));
        close();
        if (!edit) celebrate(before, before + (+b.km || 0));
        else toast("Session updated");
      } catch (err) { toast(err.message); }
    };
  }
  $t("#tmAdd").onclick = () => openLog(null);

  // a new stop reached on the route: say so
  function celebrate(before, after) {
    const a = where(before), b = where(after);
    let news = "";
    if (b.done.length > a.done.length) news = `🏅 You finished the ${a.r.name}! Next: the ${b.r.name}.`;
    else { const passed = b.r.stops.filter(s => s[1] > a.km && s[1] <= b.km && s[1] > 0); if (passed.length) news = `📍 You reached ${passed[passed.length - 1][0]} on the ${b.r.name}!`; }
    toast(news || `Saved · ${n1(b.toNext)} km to ${b.next?.[0] || "the end"}`, news ? 5000 : 2800);
    if (news) confetti(document.body);
  }

  /* ---------- live mode ---------- */
  // calories while walking (ACSM walking equation): VO2 = 3.5 + 0.1·speed(m/min) + 1.8·speed·grade
  const kcalPerMin = (kmh, incline, kg) => { const v = kmh * 1000 / 60; return (3.5 + 0.1 * v + 1.8 * v * (incline || 0) / 100) * kg / 1000 * 5; };
  const lastWeight = () => DATA.entries?.length ? DATA.entries[DATA.entries.length - 1].weight : 70;
  let live = null;
  function walkerSvg() {
    // side view: a person walking on a treadmill; legs and arms swing, the belt moves
    return `<svg viewBox="0 -12 320 242" class="tm-scene" aria-hidden="true">
      <defs><linearGradient id="tmDeck" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4a4f57"/><stop offset="1" stop-color="#2b2f35"/></linearGradient></defs>
      <ellipse cx="160" cy="212" rx="130" ry="7" fill="var(--text-primary)" opacity=".08"/>
      <g transform="translate(150,112)"><g class="tm-person">
        <g transform="translate(0,-62)"><g class="tm-limb tm-arm tm-back"><rect x="-5" y="-3" width="10" height="44" rx="5" fill="#9fb3c8"/></g></g>
        <g class="tm-limb tm-leg tm-back"><rect x="-6.5" y="-4" width="13" height="68" rx="6.5" fill="#34506f"/><rect x="-7" y="58" width="22" height="9" rx="4.5" fill="#22262b"/></g>
        <rect x="-15" y="-74" width="30" height="80" rx="14" fill="var(--series-1)"/>
        <circle cx="3" cy="-91" r="14" fill="#f2c9a0"/><path d="M-11,-95 a14,14 0 0 1 28,-3 q-13,-8 -28,3z" fill="#4a3426"/>
        <g class="tm-limb tm-leg tm-front"><rect x="-6.5" y="-4" width="13" height="68" rx="6.5" fill="#4b6a92"/><rect x="-7" y="58" width="22" height="9" rx="4.5" fill="#2b2f35"/></g>
        <g transform="translate(0,-62)"><g class="tm-limb tm-arm tm-front"><rect x="-5" y="-3" width="10" height="44" rx="5" fill="#f2c9a0"/></g></g>
      </g></g>
      <rect x="28" y="180" width="264" height="18" rx="9" fill="url(#tmDeck)"/>
      <line x1="40" x2="280" y1="181.5" y2="181.5" stroke="#7d8590" stroke-width="3" stroke-dasharray="10 14" class="tm-belt"/>
      <circle cx="40" cy="189" r="7" fill="#6b727c"/><circle cx="280" cy="189" r="7" fill="#6b727c"/>
      <path d="M262,184 L282,96 L300,96" fill="none" stroke="#6b727c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="282" y="86" width="30" height="14" rx="4" fill="#2b2f35"/><rect x="286" y="89" width="22" height="8" rx="2" fill="#47e08a" class="tm-screen"/>
    </svg>`;
  }
  function openLive() {
    const ov = $t("#tmLiveDlg"), sheet = ov.querySelector(".sheet"), goal = S().treadmillGoalMin || 30;
    const startSpeed = +(localStorage.getItem("tmSpeed") || 3.5);
    live = { start: null, ran: 0, km: 0, kcal: 0, speed: startSpeed, incline: +(localStorage.getItem("tmIncline") || 0), paused: true, last: 0, said: {}, goal, startClock: null, timer: 0, lock: null };
    const before = sessions().reduce((t, x) => t + x.km, 0), wr = where(before);
    sheet.innerHTML = `<div class="chart-head"><h3 style="margin:0">▶ Walking</h3><button class="link" data-close style="font-size:20px" aria-label="Close">×</button></div>
      <div class="tm-live-grid">
        <div class="tm-stage">${walkerSvg()}
          <div class="tm-ctrls">
            <div class="tm-ctrl"><span class="k">Speed</span><button data-sp="-0.5" aria-label="Slower">−</button><b id="tlSpeed">${n1(live.speed)}</b><small>km/h</small><button data-sp="0.5" aria-label="Faster">+</button></div>
            <div class="tm-ctrl"><span class="k">Incline</span><button data-in="-1" aria-label="Less incline">−</button><b id="tlIncl">${live.incline}</b><small>%</small><button data-in="1" aria-label="More incline">+</button></div>
          </div>
          <p class="muted" style="font-size:12.5px;margin:6px 0 0;text-align:center">Set the same speed here as on the treadmill, so the distance comes out right.</p>
        </div>
        <div class="tm-panel">
          <div class="tm-ringbox">${ring(0, 200, 14, "var(--series-1)")}<div class="tm-ringtxt"><div id="tlTime">0:00</div><div class="muted" id="tlGoal">goal ${goal} min</div></div></div>
          <div class="tm-nums"><div><b id="tlKm">0.00</b><span>km</span></div><div><b id="tlKcal">0</b><span>kcal (about)</span></div></div>
          <div class="muted tm-next" id="tlNext">${wr.next ? `${n1(wr.toNext)} km to ${esc(wr.next[0])} on the ${esc(wr.r.name)}` : ""}</div>
          <div class="row" style="justify-content:center;margin-top:12px;gap:10px">
            <button class="primary tm-go" id="tlGo">▶ Start</button>
            <button id="tlEnd" disabled>■ Finish</button>
          </div>
        </div>
      </div>`;
    ov.classList.add("show");
    const scene = sheet.querySelector(".tm-scene");
    const fill = sheet.querySelector(".tm-ring-fill"), C = parseFloat(fill.style.getPropertyValue("--c"));
    const motion = () => {
      // belt: 24 px of dashes per cycle; legs: about 1.6 steps a second at 3 km/h, faster as you speed up
      const moving = !live.paused;
      scene.classList.toggle("go", moving);
      scene.style.setProperty("--belt", (24 / (live.speed * 22)).toFixed(3) + "s");
      scene.style.setProperty("--stride", (2 / (1.25 + live.speed * 0.13)).toFixed(3) + "s");
      scene.style.setProperty("--lean", (live.incline * 0.8 + live.speed * 0.6) + "deg");
    };
    const tick = () => {
      const now = Date.now();
      if (!live.paused) {
        const dt = (now - live.last) / 1000; live.last = now;
        live.ran += dt; live.km += live.speed * dt / 3600; live.kcal += kcalPerMin(live.speed, live.incline, lastWeight()) * dt / 60;
      }
      const mins = live.ran / 60;
      sheet.querySelector("#tlTime").textContent = mmss(live.ran);
      sheet.querySelector("#tlKm").textContent = n2(live.km);
      sheet.querySelector("#tlKcal").textContent = Math.round(live.kcal);
      const p = Math.min(1, mins / goal);
      fill.setAttribute("stroke-dashoffset", C * (1 - p));
      if (mins >= goal) { fill.setAttribute("stroke", "var(--goal)"); sheet.querySelector("#tlGoal").textContent = "goal reached ✓"; }
      const w = where(before + live.km);
      sheet.querySelector("#tlNext").textContent = w.next ? `${n1(w.toNext)} km to ${w.next[0]} on the ${w.r.name}` : "";
      // a few words from the coach, if the coach's voice is on
      const cue = (key, text) => { if (live.said[key]) return; live.said[key] = 1; if (localStorage.getItem("coachSpeak") === "1" && typeof VOICE !== "undefined") VOICE.say(text); toast(text, 3500); };
      if (mins >= goal / 2 && mins < goal) cue("half", "Halfway there. Nice and steady, keep going!");
      if (mins >= goal) { if (!live.said.goal) { confetti(sheet); } cue("goal", `${goal} minutes done. Great walk! Stop whenever you like.`); }
      // a stage town passed on the route
      const at = wr.r.stops.filter(st => st[1] > wr.km && st[1] <= wr.km + live.km).pop();
      if (at && !live.said["at" + at[0]]) { live.said["at" + at[0]] = 1; toast(`📍 You reached ${at[0]} on the ${wr.r.name}!`, 4000); }
    };
    const setPaused = async p => {
      live.paused = p; live.last = Date.now();
      if (!p && !live.startClock) live.startClock = new Date();
      sheet.querySelector("#tlGo").textContent = p ? (live.ran ? "▶ Resume" : "▶ Start") : "❚❚ Pause";
      sheet.querySelector("#tlEnd").disabled = !live.ran && p;
      motion();
      if (!p && !live.lock) live.lock = await navigator.wakeLock?.request("screen").catch(() => null);   // keep the screen on
    };
    live.timer = setInterval(tick, 250);
    motion();
    sheet.querySelector("#tlGo").onclick = () => { setPaused(!live.paused); };
    sheet.addEventListener("click", ev => {
      const sp = ev.target.dataset.sp, inc = ev.target.dataset.in;
      if (sp) { live.speed = Math.max(0.5, Math.min(12, Math.round((live.speed + +sp) * 10) / 10)); localStorage.setItem("tmSpeed", live.speed); sheet.querySelector("#tlSpeed").textContent = n1(live.speed); motion(); }
      if (inc) { live.incline = Math.max(0, Math.min(15, live.incline + +inc)); localStorage.setItem("tmIncline", live.incline); sheet.querySelector("#tlIncl").textContent = live.incline; motion(); }
    });
    const stop = () => { clearInterval(live.timer); live.lock?.release?.().catch(() => {}); };
    sheet.querySelector("#tlEnd").onclick = () => {
      tick(); stop();
      const l = live, start = l.startClock || new Date();
      ov.classList.remove("show");
      if (l.ran < 30) { toast("That was under 30 seconds, so nothing was saved"); return; }
      openLog(null, { source: "live", date: iso(start), time: start.toTimeString().slice(0, 5), minutes: Math.round(l.ran / 6) / 10, km: Math.round(l.km * 100) / 100, speed: n1(l.km / (l.ran / 3600)), incline: l.incline || "", kcal: Math.round(l.kcal) });
    };
    sheet.querySelector("[data-close]").onclick = () => {
      if (live.ran > 30 && !confirm("Stop this walk without saving it?")) return;
      stop(); ov.classList.remove("show");
    };
  }
  $t("#tmLive").onclick = openLive;
  document.addEventListener("keydown", ev => {
    if (!live || !$t("#tmLiveDlg").classList.contains("show")) return;
    if (ev.key === " ") { ev.preventDefault(); $t("#tlGo").click(); }
    if (ev.key === "ArrowUp") { ev.preventDefault(); $t('[data-sp="0.5"]').click(); }
    if (ev.key === "ArrowDown") { ev.preventDefault(); $t('[data-sp="-0.5"]').click(); }
  });

  /* ---------- confetti ---------- */
  function confetti(el) {
    if (reduce()) return;
    const c = document.createElement("canvas"), r = el.getBoundingClientRect();
    c.className = "tm-confetti"; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const g = c.getContext("2d"), cols = ["#257de0", "#f47230", "#0aac23", "#fbb315", "#dc3c3d", "#9b59b6"];
    const P = Array.from({ length: 140 }, () => ({ x: r.left + r.width / 2, y: r.top + Math.min(r.height, innerHeight) / 3, vx: (Math.random() - .5) * 14, vy: -Math.random() * 12 - 4, s: 4 + Math.random() * 6, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[Math.random() * cols.length | 0] }));
    const t0 = performance.now();
    const frame = now => {
      g.clearRect(0, 0, c.width, c.height);
      for (const p of P) { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
      if (now - t0 < 2600) requestAnimationFrame(frame); else c.remove();
    };
    requestAnimationFrame(frame);
  }

  // Windows' animation effects are off: the walker would stand still, so say how to turn them on
  function renderMotion() {
    const box = $t("#tmMotion");
    if (!calm.matches || DATA.settings.animationsOn || localStorage.getItem("tmMotionHidden") === "1") { box.innerHTML = ""; return; }
    box.innerHTML = `<div class="tm-motion" role="note"><span aria-hidden="true">✨</span><div><b>Animations are turned off in Windows</b>, so the walker, the route and the confetti stand still.
      Turn them on in Windows: <b>Settings → Accessibility → Visual effects → Animation effects</b>. Or show them only in this app.
      <div class="row" style="margin-top:8px;gap:8px">${window.desktop?.openMotionSettings ? `<button data-mo="win">Open Windows settings</button>` : ""}<button class="primary" data-mo="app">Show animations in this app</button><button class="link" data-mo="hide">Not now</button></div></div></div>`;
  }
  $t("#tmMotion").addEventListener("click", async ev => {
    const m = ev.target.dataset.mo; if (!m) return;
    if (m === "win") window.desktop.openMotionSettings();
    if (m === "hide") { localStorage.setItem("tmMotionHidden", "1"); renderMotion(); }
    if (m === "app") { try { await refresh(await api("PUT", "/api/settings", { animationsOn: true })); toast("Animations on ✓ (you can change it in Settings)"); } catch (err) { toast(err.message); } }
  });
  // turned on in Windows while the app is open: update straight away
  calm.addEventListener("change", () => { if (!tab.hidden) render(); });

  function render() { renderMotion(); renderTiles(); renderRoute(); renderChart(); renderRows(); }
  const prev = window.renderActivity;
  window.renderActivity = () => { prev?.(); if (!tab.hidden && DATA.settings) render(); };
  window.TREADMILL = { where, ROUTES };
})();
