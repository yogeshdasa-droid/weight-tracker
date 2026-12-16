// 📅 Your day (idea from K-Fitness): times for a walk, the routine, the treadmill or the weigh-in, on the days you choose.
// The main process (checkSchedule) says when one is due: 10 minutes before and on time (a Windows notification too when the
// window is hidden). Here: the prompt (💪 Let's go / ⏰ Later, 30 min / Not today), the "📅 Your day" card on Today and its editor.
// Stored: DATA.schedule [{ id, time, kind, name, days }] and DATA.scheduleLog [{ date, id, answer, until }] (main.js).
(() => {
  const css = document.createElement("style");
  css.textContent = `
  .pl-row { display: flex; align-items: center; gap: 10px; padding: 7px 0; border-top: 1px solid var(--border); }
  .pl-row:first-of-type { border-top: 0; }
  .pl-row .t { font-variant-numeric: tabular-nums; font-weight: 650; min-width: 46px; }
  .pl-row .n { flex: 1; }
  .pl-row .st { font-size: 12.5px; color: var(--text-secondary); white-space: nowrap; }
  .pl-row .st.ok { color: var(--goal); }
  .pl-row button { padding: 3px 9px; font-size: 13px; }
  .pl-pop { position: fixed; right: 18px; bottom: 18px; z-index: 8500; width: min(360px, calc(100vw - 36px)); background: var(--surface-1); border: 1px solid var(--series-1);
    border-radius: 14px; padding: 14px 16px; box-shadow: 0 10px 30px rgba(0,0,0,.35); }
  .pl-pop h3 { margin: 0 0 4px; font-size: 16px; }
  .pl-pop .b { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
  .pl-ed { position: fixed; inset: 0; z-index: 8600; background: rgba(0,0,0,.55); display: flex; align-items: center; justify-content: center; padding: 20px; }
  .pl-ed > div { background: var(--surface-1); border: 1px solid var(--border); border-radius: 14px; padding: 18px 20px; width: min(720px, 100%); max-height: 90vh; overflow: auto; }
  .pl-ed .r { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; padding: 8px 0; border-top: 1px solid var(--border); }
  .pl-ed .r input[type=time] { width: 110px; }
  .pl-ed .r input[name=name] { width: 150px; }
  .pl-days { display: inline-flex; gap: 3px; }
  .pl-days button { width: 30px; padding: 4px 0; font-size: 12.5px; opacity: .55; }
  .pl-days button.on { opacity: 1; border-color: var(--series-1); background: color-mix(in srgb, var(--series-1) 22%, transparent); }`;
  document.head.append(css);

  const KINDS = { walk: ["🚶", "Walk"], routine: ["💪", "Routine"], treadmill: ["🏃", "Treadmill"], weigh: ["⚖️", "Weigh-in"], other: ["✨", "Other"] };
  const iso = d => d.toLocaleDateString("en-CA");
  const nowHM = () => new Date().toTimeString().slice(0, 5);
  const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const plusMin = (t, n) => { const m = Math.min(23 * 60 + 59, mins(t) + n); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const dow = () => String((new Date().getDay() + 6) % 7 + 1);
  const T = x => window.tr ? tr(x) : x;
  const items = () => DATA.schedule || [];
  const label = x => x.name || T(KINDS[x.kind]?.[1] || "Other");
  const icon = x => KINDS[x.kind]?.[0] || "✨";

  // done today? the same rule as main.js planDone: logged from 2 hours before its time on
  function done(x, today = iso(new Date())) {
    const after = r => r.date === today && (!r.time || mins(r.time) >= mins(x.time) - 120);
    if (x.kind === "weigh") return (DATA.entries || []).some(after);
    if (x.kind === "routine") return (DATA.workouts || []).some(after);
    if (x.kind === "treadmill") return (DATA.treadmill || []).some(after);
    return false;
  }
  const answer = (x, today = iso(new Date())) => (DATA.scheduleLog || []).find(a => a.date === today && a.id === x.id);
  const todays = () => items().filter(x => x.days.includes(dow())).sort((a, b) => a.time.localeCompare(b.time));

  async function reply(id, ans) {
    const x = items().find(i => i.id === id); if (!x) return;
    const body = { date: iso(new Date()), id, answer: ans };
    if (ans === "later") body.until = plusMin(nowHM() > x.time ? nowHM() : x.time, 30);
    try { refresh(await api("POST", "/api/schedule/answer", body)); } catch (err) { return toast(err.message); }
    if (popId === id) closePop(); else waiting = waiting.filter(w => w[0] !== id);
    if (ans === "later") toast(`⏰ I'll remind you at ${body.until}.`, 4000);
    if (ans === "no") toast(T("No problem. Tomorrow's another day 🙂"), 4000);
    if (ans === "go") go(x);
    window.renderToday?.();
  }
  // 💪 Let's go: open what it's about
  function go(x) {
    if (x.kind === "routine" && window.EXERCISE?.plan().length) return EXERCISE.guide(EXERCISE.plan());
    if (x.kind === "weigh") return quickAdd("weight");
    if (x.kind === "treadmill") return showTab("activity:treadmill");
    if (x.kind === "walk") { toast(T("🚶 Enjoy your walk! Your steps will move you along your route."), 5000); return; }
    toast(T("💪 Go for it!"), 3000);
  }

  // the prompt when one is due (from main.js), or when the page opens during one
  let pop = null, popId = null, waiting = [];   // one prompt at a time; the others wait their turn
  function closePop() { pop?.remove(); pop = popId = null; const n = waiting.shift(); if (n) prompt(...n); }
  function prompt(id, when) {
    const x = items().find(i => i.id === id); if (!x || done(x)) return;
    const a = answer(x); if (a && a.answer !== "later") return;
    if (pop && popId !== id) { if (!waiting.some(w => w[0] === id)) waiting.push([id, when]); return; }
    pop?.remove(); popId = id;
    pop = document.createElement("div"); pop.className = "pl-pop"; pop.setAttribute("role", "alertdialog");
    pop.innerHTML = `<h3>${icon(x)} <span data-notr>${esc(label(x))}</span> · ${a?.until || x.time}</h3>
      <div class="muted">${when === "soon" ? T("In 10 minutes. Get your shoes ready!") : T("It's time! Shall we?")}</div>
      <div class="b"><button class="primary" data-pl="go">💪 Let's go</button><button data-pl="later" title="Remind me in 30 minutes">⏰ Later</button><button data-pl="no">Not today</button></div>`;
    pop.addEventListener("click", ev => { const b = ev.target.closest("[data-pl]"); if (b) reply(id, b.dataset.pl); });
    pop.querySelector("h3").insertAdjacentHTML("beforeend", `<button class="link" data-close title="Close" aria-label="Close" style="float:right">✕</button>`);
    pop.querySelector("[data-close]").onclick = closePop;
    document.body.append(pop);
    if (window.DATA?.settings?.achievementSound !== false) beep();
  }
  function beep() { try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.value = .08; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + .18); setTimeout(() => c.close(), 400); } catch {} }
  window.desktop?.onPlan?.(x => prompt(x.id, x.when));

  // ---------- 📅 Your day on Today ----------
  // the page opened (or switched person) while one is due: ask once
  let checked = false;
  function checkDue() {
    const now = nowHM();
    for (const x of todays()) { const a = answer(x), at = a?.until || x.time; if ((!a || a.answer === "later") && !done(x) && now >= at && now < plusMin(at, 60)) return prompt(x.id, "now"); }
  }
  function todayHtml() {
    if (!checked) { checked = true; setTimeout(checkDue, 2500); }
    const list = todays(), now = nowHM();
    if (!items().length) return `<section class="card"><h2 style="font-size:16px">📅 Your day</h2>
      <p class="muted" style="margin:0 0 8px">Set times for a walk, your routine or the scale, and get a reminder 10 minutes before and on time.</p>
      <button data-pl-edit>＋ Plan my day</button></section>`;
    const row = x => {
      const a = answer(x), ok = done(x) || a?.answer === "go", due = !ok && (!a || a.answer === "later") && now >= plusMin(a?.until || x.time, -10);
      const st = ok ? `<span class="st ok">✓ ${T("Done")}</span>` : a?.answer === "no" ? `<span class="st">${T("Not today")}</span>`
        : a?.answer === "later" ? `<span class="st">⏰ ${a.until}</span>` : now > plusMin(x.time, 60) ? `<span class="st">${T("missed")}</span>` : "";
      return `<div class="pl-row"><span class="t">${x.time}</span><span aria-hidden="true">${icon(x)}</span><span class="n" data-notr>${esc(label(x))}</span>${st}
        ${due ? `<button class="primary" data-pl-go="${x.id}">💪 Let's go</button><button data-pl-later="${x.id}" title="Remind me in 30 minutes">⏰</button><button data-pl-no="${x.id}" title="Not today">✕</button>` : ""}</div>`;
    };
    return `<section class="card"><h2 style="font-size:16px;display:flex;align-items:center;gap:8px">📅 Your day <button class="link" data-pl-edit style="margin-left:auto;font-size:13px">✏️ Change</button></h2>
      ${list.length ? list.map(row).join("") : `<p class="muted" style="margin:0">Nothing planned today. Enjoy it!</p>`}
      ${DATA.settings.trayOn ? "" : `<p class="muted" style="margin:8px 0 0;font-size:12.5px">Reminders come while the app is open. To get them with the window closed, tick "Keep running in the tray when I close the window" in Settings.</p>`}</section>`;
  }
  document.addEventListener("click", ev => {
    const t = ev.target;
    if (t.closest("[data-pl-edit]")) { ev.stopPropagation(); return edit(); }
    const g = t.closest("[data-pl-go],[data-pl-later],[data-pl-no]");
    if (g) { ev.stopPropagation(); return reply(g.dataset.plGo || g.dataset.plLater || g.dataset.plNo, g.dataset.plGo ? "go" : g.dataset.plLater ? "later" : "no"); }
  }, true);

  // ---------- the editor ----------
  const DAYNAMES = () => [...Array(7)].map((_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(window.LANG === "es" ? "es-ES" : "en-GB", { weekday: "narrow" }));
  function edit() {
    const box = document.createElement("div"); box.className = "pl-ed";
    let rows = items().map(x => ({ ...x }));
    const dn = DAYNAMES();
    const rowHtml = (x, i) => `<div class="r" data-i="${i}">
      <input type="time" name="time" value="${x.time}" aria-label="Time">
      <select name="kind" aria-label="What">${Object.entries(KINDS).map(([k, [ic, n]]) => `<option value="${k}" ${x.kind === k ? "selected" : ""}>${ic} ${T(n)}</option>`).join("")}</select>
      <input name="name" value="${esc(x.name || "")}" placeholder="Name (optional)" maxlength="40">
      <span class="pl-days" role="group" aria-label="Days">${dn.map((d, k) => `<button type="button" data-day="${k + 1}" class="${x.days.includes(String(k + 1)) ? "on" : ""}" data-notr>${d}</button>`).join("")}</span>
      <button type="button" class="link" data-del title="Delete">🗑</button></div>`;
    const draw = () => {
      box.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Plan your day"><h2 style="margin-top:0">📅 Plan your day</h2>
        <p class="muted" style="margin-top:0">A reminder comes 10 minutes before and on time: 💪 Let's go, ⏰ Later (30 minutes) or Not today. A weigh-in, routine or treadmill walk you log counts as done.</p>
        ${rows.map(rowHtml).join("") || `<p class="muted">Nothing yet.</p>`}
        <p><button type="button" data-add>＋ Add a time</button></p>
        ${DATA.settings.trayOn ? "" : `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="tray" checked> Keep running in the tray, so reminders come with the window closed</label>`}
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button type="button" data-cancel>Cancel</button><button type="button" class="primary" data-save>Save</button></div></div>`;
    };
    const read = () => box.querySelectorAll(".r").forEach(r => { const x = rows[+r.dataset.i]; x.time = r.querySelector("[name=time]").value; x.kind = r.querySelector("[name=kind]").value; x.name = r.querySelector("[name=name]").value.trim(); });
    box.addEventListener("click", async ev => {
      const t = ev.target, r = t.closest(".r"), x = r && rows[+r.dataset.i];
      if (t === box || t.closest("[data-cancel]")) return box.remove();
      if (t.closest("[data-day]")) { read(); const k = t.closest("[data-day]").dataset.day; x.days = x.days.includes(k) ? x.days.replace(k, "") : [...x.days + k].sort().join(""); if (!x.days) x.days = k; return draw(); }
      if (t.closest("[data-del]")) { read(); rows.splice(+r.dataset.i, 1); return draw(); }
      if (t.closest("[data-add]")) { read(); const last = rows[rows.length - 1]; rows.push({ time: last ? plusMin(last.time, 120) : "18:00", kind: rows.length ? "routine" : "walk", name: "", days: "1234567" }); return draw(); }
      if (t.closest("[data-save]")) {
        read();
        if (rows.some(x => !/^\d\d:\d\d$/.test(x.time))) return toast(T("Each one needs a time"));
        try {
          const tray = box.querySelector("[name=tray]")?.checked;
          let d = await api("PUT", "/api/schedule", { items: rows });
          if (tray && rows.length) d = await api("PUT", "/api/settings", { trayOn: true });
          refresh(d); box.remove(); toast(T("📅 Saved. I'll remind you."), 3500); window.renderToday?.();
        } catch (err) { toast(err.message); }
      }
    });
    box.addEventListener("keydown", ev => { if (ev.key === "Escape") box.remove(); });
    draw(); document.body.append(box);
    box.querySelector("[data-add]")?.focus();
  }

  window.PLAN = { todayHtml, edit, prompt, done };
})();
