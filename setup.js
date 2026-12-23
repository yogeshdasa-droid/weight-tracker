// First-time setup: a short, friendly wizard shown once ever, on a new install with no data.
// People who already have data (and anyone after an update) never see it.
// Uses helpers from index.html: $, api, toast, esc, refresh, showTab, DATA.
(() => {
  const iso = d => d.toLocaleDateString("en-CA");
  const empty = D => !D.entries.length && !(D.activity || []).length && !(D.diary || []).length && !(D.treadmill || []).length;
  const shouldShow = D => D?.settings && !D.settings.setupDone && empty(D);

  const ov = document.createElement("div");
  ov.className = "overlay su-ov"; ov.id = "setupDlg";
  ov.innerHTML = `<div class="sheet su" role="dialog" aria-modal="true" aria-labelledby="suTitle"></div>`;
  document.body.appendChild(ov);
  const sheet = ov.querySelector(".sheet");
  const v = { icon: "", name: "", height: "", weight: "", goal: "", stepGoal: 8000, reminder: true, remindAt: "08:00" };
  let step = 0;
  const STEPS = ["welcome", "you", "goal", "walking", "remind", "done"];

  const num = (x, lo, hi) => { const n = parseFloat(String(x).replace(",", ".")); return n >= lo && n <= hi ? n : null; };
  const bmi = (kg, cm) => kg && cm ? kg / (cm / 100) ** 2 : null;
  const dots = () => `<div class="su-dots" aria-hidden="true">${STEPS.slice(1, -1).map((_, i) => `<span class="${i + 1 < step ? "done" : i + 1 === step ? "on" : ""}"></span>`).join("")}</div>`;

  function view() {
    const s = STEPS[step];
    let h = "", ok = true;
    if (s === "welcome") {
      h = `
        <div class="su-hero" aria-hidden="true">⚖️${esc(v.icon)}</div>
        <h2 id="suTitle">Welcome to Weight Tracker!</h2>
        <p class="muted">A minute of setup and you're ready: your height, weight and goal, how you walk, and your daily goals. You can change everything later in Settings.</p>
        <label class="su-f">What should I call you? <span class="muted">(optional)</span><input id="suName" type="text" value="${esc(v.name)}" placeholder="Your first name" autocomplete="given-name"></label>
        <div class="su-f">Your walker <span class="muted">(how you look on your route, and to the people you walk with)</span>
          <div class="co-icons" role="radiogroup" aria-label="Your walker">${(window.WALKER_ICONS || ["🚶", "🚶‍♀️", "🏃", "🏃‍♀️", "🦊", "🐧", "🦄", "🐈"]).map(i => `<button type="button" role="radio" aria-checked="${i === v.icon}" class="${i === v.icon ? "on" : ""}" data-icon="${i}">${i}</button>`).join("")}</div></div>
        <div class="su-nav"><button class="link" data-act="restore">Moving from another computer? Restore a backup</button><button class="primary" data-act="next">Let's start →</button></div>
        <p style="text-align:center;margin:10px 0 0"><button class="link muted" data-act="skip">Skip setup</button></p>`;
    }
    if (s === "you") {
      const H = num(v.height, 100, 250), W = num(v.weight, 20, 400), b = bmi(W, H);
      ok = H != null && W != null;
      h = `${dots()}<h2 id="suTitle">About you</h2>
        <div class="su-row">
          <label class="su-f">Height (cm)<input id="suH" type="number" inputmode="decimal" min="100" max="250" step="0.5" value="${esc(v.height)}" placeholder="170"></label>
          <label class="su-f">Weight today (kg)<input id="suW" type="number" inputmode="decimal" min="20" max="400" step="0.05" value="${esc(v.weight)}" placeholder="75.0"></label>
        </div>
        <div class="su-note">${b ? `Your BMI today is <b>${b.toFixed(1)}</b>. Today's weight is saved as your first weigh-in and your starting point.` : "Your weight today becomes your starting point, so you can see how far you've come."}</div>
        <div class="su-nav"><button data-act="back">← Back</button><button class="primary" data-act="next" ${ok ? "" : "disabled"}>Next →</button></div>`;
    }
    if (s === "goal") {
      const H = num(v.height, 100, 250), W = num(v.weight, 20, 400);
      const lo = H ? 18.5 * (H / 100) ** 2 : null, hi = H ? 24.9 * (H / 100) ** 2 : null;
      if (v.goal === "" && W) v.goal = String(Math.round(Math.min(W - 0.5, Math.max(lo || 0, W * 0.9)) * 2) / 2);
      const G = num(v.goal, 20, 400);
      ok = G != null;
      const diff = G != null && W ? W - G : null;
      h = `${dots()}<h2 id="suTitle">Your goal</h2>
        <label class="su-f">Goal weight (kg)<input id="suG" type="number" inputmode="decimal" min="20" max="400" step="0.5" value="${esc(v.goal)}"></label>
        ${lo ? `<div class="su-note">For your height, a healthy weight (BMI 18.5–24.9) is about <b>${lo.toFixed(0)}–${hi.toFixed(0)} kg</b>.</div>` : ""}
        ${diff != null ? `<div class="su-note">${diff > 0 ? `That's <b>${diff.toFixed(1)} kg</b> to lose. At a steady 0.5 kg a week, about <b>${Math.ceil(diff / 0.5)} weeks</b>. Slow and steady lasts.` : diff < 0 ? `That's ${(-diff).toFixed(1)} kg more than today.` : "That's your weight today: the goal is to stay there."}</div>` : ""}
        <div class="su-nav"><button data-act="back">← Back</button><button class="primary" data-act="next" ${ok ? "" : "disabled"}>Next →</button></div>`;
    }
    if (s === "walking") {
      h = `${dots()}<h2 id="suTitle">Your steps</h2>
        <p class="muted" style="margin-top:0">Most phones and watches count them (Samsung Health, Google Fit…): you type the day's steps here, or on your phone.</p>
        <label class="su-f">Daily step goal
          <div class="seg su-seg">${[6000, 8000, 10000, 12000].map(n => `<button type="button" data-steps="${n}" class="${v.stepGoal === n ? "on" : ""}">${n.toLocaleString()}</button>`).join("")}</div></label>
        <div class="su-note">Your steps will move you along a virtual walk, like the Camino de Santiago.</div>
        <div class="su-nav"><button data-act="back">← Back</button><button class="primary" data-act="next" ${ok ? "" : "disabled"}>Next →</button></div>`;
    }
    if (s === "remind") {
      h = `${dots()}<h2 id="suTitle">A morning reminder</h2>
        <p class="muted" style="margin-top:0">Change it any time in Settings.</p>
        <label class="check" style="margin-top:12px"><input type="checkbox" id="suRem" ${v.reminder ? "checked" : ""}> Remind me to weigh in every morning at <input type="time" id="suRemAt" value="${v.remindAt}" style="margin-left:6px"></label>
        <div class="su-nav"><button data-act="back">← Back</button><button class="primary" data-act="finish" ${ok ? "" : "disabled"}>Finish ✓</button></div>`;
    }
    if (s === "done") {
      h = `<div class="su-hero su-pop" aria-hidden="true">🎉</div>
        <h2 id="suTitle">All set${v.name ? ", " + esc(v.name) : ""}!</h2>
        <p class="muted">Here's how to get going:</p>
        <ul class="su-tips">
          <li>⚖️ <b>Weight</b>: weigh in each morning, before breakfast. A photo of the scale works too.</li>
          <li>👟 <b>Steps</b>: press 👟 Steps on Today to type them, or import them from your phone's health app.</li>
          <li>🏆 <b>Achievements</b>: badges unlock as you go. Some are secret…</li>
        </ul>
        <div class="su-nav" style="justify-content:center"><button class="primary" data-act="close">Start ✓</button></div>`;
    }
    sheet.innerHTML = h;
    sheet.querySelector("input:not([type=checkbox]):not([type=time])")?.focus();
  }

  // keep typed values without redrawing on every key, except where the page shows live feedback
  sheet.addEventListener("input", ev => {
    const id = ev.target.id, val = ev.target.value;
    const map = { suName: "name", suH: "height", suW: "weight", suG: "goal", suRemAt: "remindAt" };
    if (map[id]) v[map[id]] = val;
    if (["suH", "suW", "suG"].includes(id)) {
      // redraw the live feedback (BMI, healthy range…) but keep the very box being typed in: a new box lost the
      // cursor (72 became 27) and a half-typed "72." (72.5 became 725)
      const box = ev.target; view();
      sheet.querySelector("#" + id)?.replaceWith(box); box.focus();
    }
  });
  sheet.addEventListener("change", ev => { if (ev.target.id === "suRem") v.reminder = ev.target.checked; });
  sheet.addEventListener("keydown", ev => { if (ev.key === "Enter" && ev.target.tagName === "INPUT") sheet.querySelector("[data-act=next]:not([disabled]), [data-act=finish]:not([disabled])")?.click(); });
  sheet.addEventListener("click", async ev => {
    const ic = ev.target.closest("[data-icon]"); if (ic) { v.name = $("#suName")?.value ?? v.name; v.icon = ic.dataset.icon; view(); return; }
    const st = ev.target.closest("[data-steps]"); if (st) { v.stepGoal = +st.dataset.steps; view(); return; }
    const act = ev.target.closest("[data-act]")?.dataset.act; if (!act) return;
    if (act === "next") { step++; view(); }
    if (act === "back") { step--; view(); }
    if (act === "skip") { await api("PUT", "/api/settings", { setupDone: true, startWeight: "", startDate: iso(new Date()), walkerIcon: v.icon, ...(v.name.trim() ? { name: v.name.trim() } : {}) }).then(refresh).catch(() => {}); close(); toast("You can set your goals any time in Settings"); }
    if (act === "restore") {
      try { const r = await window.desktop?.restore(); if (r?.ok) { await api("PUT", "/api/settings", { setupDone: true }); await refresh(); close(); toast("Backup restored. Welcome back!"); } }
      catch (e) { toast(String(e.message).replace(/^.*Error: /, "")); }
    }
    if (act === "finish") await finish(ev.target);
    if (act === "close") { close(); showTab("today"); }
  });

  async function finish(btn) {
    btn.disabled = true;
    const today = iso(new Date()), W = num(v.weight, 20, 400);
    try {
      await api("PUT", "/api/settings", {
        name: v.name.trim(), walkerIcon: v.icon, heightCm: num(v.height, 100, 250), startWeight: W, startDate: today, goal: num(v.goal, 20, 400),
        stepGoal: v.stepGoal,
        reminderOn: v.reminder, reminderTime: v.remindAt || "08:00", setupDone: true,
      });
      await refresh(await api("POST", "/api/entries", { date: today, time: new Date().toTimeString().slice(0, 5), weight: W, note: "Starting weight" }));
      step = STEPS.indexOf("done"); view();
    } catch (err) { btn.disabled = false; toast(err.message); }
  }

  function close() { ov.classList.remove("show"); }
  function open() { step = 0; v.name = v.name || DATA.settings.name || ""; v.icon = v.icon || DATA.settings.walkerIcon || "🚶"; view(); ov.classList.add("show"); }
  window.SETUP = { open };

  // wait for the data, then show it once if this is a brand-new install
  let tries = 0;
  (function wait() {
    if (DATA?.settings && Object.keys(DATA.settings).length) {
      if (shouldShow(DATA)) open();
      // already has data (an update, or a restored backup): mark it so the setup never shows by surprise later
      else if (!DATA.settings.setupDone && !empty(DATA)) api("PUT", "/api/settings", { setupDone: true }).then(d => { DATA = d; }).catch(() => {});
      return;
    }
    if (tries++ < 50) setTimeout(wait, 200);
  })();
})();
