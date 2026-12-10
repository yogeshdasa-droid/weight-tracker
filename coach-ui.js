// Coach tab: an animated coach face, free tips worked out from your data,
// and a chat with Claude that knows your numbers.
(() => {
  const root = document.getElementById("tab-coach");
  const css = document.createElement("style");
  css.textContent = `
  .coach-wrap { display: grid; grid-template-columns: 320px 1fr; gap: 18px; align-items: start; }
  @media (max-width: 860px) { .coach-wrap { grid-template-columns: 1fr; } }
  .coach-side { position: sticky; top: 110px; }
  .face-card { background: radial-gradient(circle at 50% 40%, #0f2a3d 0%, #0a1620 70%); border: 1px solid #1d3a4f; border-radius: 16px; padding: 10px 10px 16px; text-align: center; color: #cfe9ff; }
  .face { width: 100%; max-width: 280px; display: block; margin: 0 auto; overflow: visible; }
  .face .ring { transform-origin: 100px 100px; animation: spin 40s linear infinite; }
  .face .ring2 { transform-origin: 100px 100px; animation: spin 60s linear infinite reverse; }
  .face .glow { animation: breathe 4s ease-in-out infinite; transform-origin: 100px 100px; }
  .face .eyes { transition: transform .4s ease; }
  .face .eye { transform-box: fill-box; transform-origin: center; animation: blink 5.5s infinite; }
  .face .mouth-talk { opacity: 0; transform-box: fill-box; transform-origin: center; }
  .face .cheek { opacity: 0; transition: opacity .4s; }
  .face-card.thinking .ring { animation-duration: 3s; }
  .face-card.thinking .ring2 { animation-duration: 5s; }
  .face-card.thinking .eyes { transform: translate(6px, -6px); }
  .face-card.talking .mouth-smile { opacity: 0; }
  .face-card.talking .mouth-talk { opacity: 1; animation: talk .18s ease-in-out infinite alternate; }
  .face-card.happy .cheek { opacity: .55; }
  .face-card.happy .eye { animation: none; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes breathe { 0%,100% { transform: scale(1); } 50% { transform: scale(1.025); } }
  @keyframes blink { 0%, 94%, 100% { transform: scaleY(1); } 96% { transform: scaleY(.1); } }
  @keyframes talk { from { transform: scaleY(.25); } to { transform: scaleY(1); } }
  .face-name { font-weight: 700; letter-spacing: .25em; font-size: 13px; color: #7fd3ff; margin-top: -4px; }
  .face-state { font-size: 12px; color: #7fa7c2; min-height: 18px; }
  .tips { margin-top: 14px; }
  .tips li { margin: 6px 0; }
  .tips ul { padding-left: 18px; margin: 6px 0 0; }
  .chat { display: flex; flex-direction: column; gap: 10px; min-height: 260px; max-height: 58vh; overflow-y: auto; padding: 4px 2px 8px; }
  .msg { max-width: 86%; padding: 9px 13px; border-radius: 14px; white-space: pre-wrap; line-height: 1.5; }
  .msg.user { align-self: flex-end; background: var(--accent); color: #fff; border-bottom-right-radius: 4px; }
  .msg.assistant { align-self: flex-start; background: var(--bg); border: 1px solid var(--border); border-bottom-left-radius: 4px; }
  .msg.err { align-self: flex-start; color: var(--text-secondary); font-size: 13px; border: 1px dashed var(--border); }
  .msg .typing::after { content: "▍"; animation: blinkc 1s steps(1) infinite; }
  @keyframes blinkc { 50% { opacity: 0; } }
  .ask-row { display: flex; gap: 8px; margin-top: 10px; }
  .ask-row textarea { flex: 1; resize: none; height: 44px; }
  .sugg { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .sugg button { border-radius: 999px; font-size: 13px; padding: 5px 12px; }
  `;
  document.head.appendChild(css);

  root.innerHTML = `
  <div class="coach-wrap">
    <div class="coach-side">
      <div class="face-card" id="faceCard">
        <svg class="face" viewBox="0 0 200 200" role="img" aria-label="Your coach">
          <defs>
            <radialGradient id="fg" cx="45%" cy="38%" r="65%">
              <stop offset="0%" stop-color="#5fe0c8"/><stop offset="55%" stop-color="#1f9bb8"/><stop offset="100%" stop-color="#0b4f74"/>
            </radialGradient>
            <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
          </defs>
          <g class="ring"><circle cx="100" cy="100" r="92" fill="none" stroke="#3fc6e8" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="40 14 4 14"/></g>
          <g class="ring2"><circle cx="100" cy="100" r="84" fill="none" stroke="#7fe3c9" stroke-opacity=".35" stroke-width="1" stroke-dasharray="2 8"/></g>
          <g class="glow">
            <circle cx="100" cy="100" r="66" fill="#2bc0d6" opacity=".35" filter="url(#soft)"/>
            <circle cx="100" cy="100" r="64" fill="url(#fg)" stroke="#9af0ff" stroke-opacity=".6" stroke-width="1.5"/>
            <ellipse cx="80" cy="70" rx="22" ry="12" fill="#fff" opacity=".12"/>
          </g>
          <g class="eyes">
            <rect class="eye" x="72" y="86" width="12" height="20" rx="6" fill="#eafcff"/>
            <rect class="eye" x="116" y="86" width="12" height="20" rx="6" fill="#eafcff"/>
          </g>
          <circle class="cheek" cx="66" cy="116" r="7" fill="#ff9db0"/><circle class="cheek" cx="134" cy="116" r="7" fill="#ff9db0"/>
          <path class="mouth-smile" d="M86 122 Q100 134 114 122" fill="none" stroke="#eafcff" stroke-width="4" stroke-linecap="round"/>
          <ellipse class="mouth-talk" cx="100" cy="126" rx="9" ry="7" fill="#eafcff"/>
        </svg>
        <div class="face-name">COACH</div>
        <div class="face-state" id="faceState"></div>
      </div>
      <section class="card tips">
        <h2 style="margin:0">Today</h2>
        <div id="coachTips" class="muted" style="font-size:14px;color:var(--text-primary)"></div>
      </section>
    </div>
    <section class="card">
      <div class="chart-head">
        <h2 style="margin:0">Ask your coach</h2>
        <div class="row" style="gap:6px;align-items:center">
          <label class="check" title="Read the answers out loud with a Windows voice"><input type="checkbox" id="coachSpeak"> 🔊 Speak</label>
          <button class="link" id="coachClear">New conversation</button>
        </div>
      </div>
      <div class="chat" id="chat"></div>
      <div class="sugg" id="sugg"></div>
      <form class="ask-row" id="askForm">
        <textarea id="askText" placeholder="Ask anything: food ideas, why the scale went up, how your week went…" rows="1"></textarea>
        <button class="primary" type="submit" id="askBtn">Send</button>
      </form>
      <p class="hint" style="margin-top:8px">The coach is Claude (by Anthropic). Each question sends a short summary of your data (weights, steps, food diary, measurements) to Anthropic and costs about 2–4 US cents on your Anthropic account. It's not medical advice: for health questions, ask your doctor or your coach.</p>
    </section>
  </div>`;

  const $c = s => root.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const f1 = (n, d = 1) => n == null || isNaN(n) ? "–" : Number(n).toFixed(d);
  const iso = d => d.toLocaleDateString("en-CA");
  const DAYMS = 864e5;
  let chat = JSON.parse(localStorage.getItem("coachChat") || "[]");
  let busy = false, reqId = 0;
  const speak = $c("#coachSpeak");
  speak.checked = localStorage.getItem("coachSpeak") === "1";
  speak.onchange = () => { localStorage.setItem("coachSpeak", speak.checked ? "1" : "0"); if (!speak.checked) speechSynthesis.cancel(); };

  function face(state, label = "") {
    const fc = $c("#faceCard");
    fc.classList.remove("thinking", "talking", "happy");
    if (state) fc.classList.add(state);
    $c("#faceState").textContent = label;
  }

  /* ---------- the user's data, as text for the coach ---------- */
  function contextText() {
    const D = DATA, S = D.settings, lines = [];
    const T = trendSeries(), daily = dailyValues(), fc = D.entries.length ? forecast() : null;
    const last = D.entries[D.entries.length - 1];
    lines.push(`Profile: ${S.name || "(no name)"}; vegetarian; height ${S.heightCm ? S.heightCm + " cm" : "unknown"}. Started ${S.startDate} at ${S.startWeight} kg; goal ${S.goal} kg.`);
    lines.push(`Daily goals: ${S.stepGoal} steps, ${S.waterGoal} glasses of water, ${S.kcalGoal} kcal, ${S.proteinGoal} g protein, ${S.fiberGoal} g fiber.`);
    if (last) {
      lines.push(`Latest weigh-in: ${last.weight} kg on ${last.date}${last.time ? " " + last.time : ""}. Lost so far: ${f1(S.startWeight - last.weight)} kg.`);
      if (S.heightCm) lines.push(`BMI now: ${f1(last.weight / (S.heightCm / 100) ** 2)}.`);
      const at = days => { const t = Date.now() - days * DAYMS; const p = T.filter(x => x.t <= t).pop(); return p ? `${f1(p.v, 2)} kg (${p.date})` : "n/a"; };
      lines.push(`7-day average weight: now ${f1(T[T.length - 1].v, 2)} kg; a week ago ${at(7)}; 2 weeks ago ${at(14)}; 4 weeks ago ${at(28)}.`);
      if (fc?.eta) lines.push(`Forecast (straight line over the last 4 weeks): ${f1(-fc.perWeek, 2)} kg/week, goal around ${iso(new Date(fc.eta))}.`);
      else if (fc?.flat) lines.push("Forecast: no downward trend over the last 4 weeks.");
      else if (fc?.reached) lines.push("The 7-day average has reached the goal.");
      lines.push("Morning weigh-ins, last 45 days (date: kg):");
      lines.push(daily.filter(e => e.date >= iso(new Date(Date.now() - 45 * DAYMS))).map(e => `${e.date}: ${e.weight}`).join("; ") || "none");
    } else lines.push("No weigh-ins yet.");
    const M = D.measures.slice(-8);
    if (M.length) lines.push("Body measurements (cm): " + M.map(m => `${m.date} waist ${m.waist ?? "-"} hips ${m.hips ?? "-"} chest ${m.chest ?? "-"}`).join("; "));
    const A = D.activity.filter(a => a.date >= iso(new Date(Date.now() - 21 * DAYMS)));
    lines.push("Activity, last 21 days: " + (A.map(a => `${a.date} steps ${a.steps ?? "-"} walk ${a.walkMin ?? "-"} min water ${a.water ?? "-"}`).join("; ") || "nothing logged"));
    if (window.NUTRITION && NUTRITION.foods().length) {
      const days = [...new Set(D.diary.map(e => e.date))].sort().filter(d => d >= iso(new Date(Date.now() - 7 * DAYMS)));
      if (days.length) {
        lines.push("Food diary totals, last 7 days:");
        const tot = {};
        for (const d of days) {
          const t = NUTRITION.forDay(D.diary, D.recipes, d); NUTRITION.add(tot, t);
          const items = D.diary.filter(e => e.date === d).map(e => `${e.meal}: ${e.kind === "recipe" ? (D.recipes.find(r => r.id === e.ref)?.name || e.name) + ` x${e.servings}` : (NUTRITION.food(e.ref)?.short || e.name) + ` ${e.grams} g`}`);
          lines.push(`${d}: ${Math.round(t.kcal || 0)} kcal, protein ${f1(t.protein)} g, fiber ${f1(t.fiber)} g, carbs ${f1(t.carbs)} g, fat ${f1(t.fat)} g. Ate: ${items.join(", ")}`);
        }
        lines.push("Average per logged day vs target: " + NUTRITION.VEG_CHECK.map(k => { const m = NUTRITION.META[k], tg = k === "protein" ? S.proteinGoal || m.dv : m.dv; return `${m.label} ${NUTRITION.num((tot[k] || 0) / days.length)} ${m.unit} (${Math.round((tot[k] || 0) / days.length / tg * 100)}%)`; }).join("; ") + ". Supplements are not logged.");
      } else lines.push("Food diary: nothing logged in the last 7 days.");
    }
    if (D.recipes.length) lines.push("Their recipes: " + D.recipes.map(r => r.name).join(", "));
    return lines.join("\n");
  }

  /* ---------- free tips, worked out here (no API call) ---------- */
  function tips() {
    const D = DATA, S = D.settings, out = [];
    const T = trendSeries(), today = iso(new Date());
    const h = new Date().getHours();
    const hello = (h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening") + (S.name ? ", " + esc(S.name.split(" ")[0]) : "") + "!";
    let mood = null;
    if (T.length) {
      const now = T[T.length - 1], wk = T.filter(p => p.t <= now.t - 6.5 * DAYMS).pop();
      if (wk) {
        const d = now.v - wk.v;
        out.push(d < -0.05 ? `Your 7-day average is <b>down ${f1(-d, 2)} kg</b> on last week (${f1(wk.v, 2)} → ${f1(now.v, 2)}). Nice work! 🎉` : d > 0.05 ? `Your 7-day average is up ${f1(d, 2)} kg on last week. One week up is normal; keep going and watch the trend.` : `Your 7-day average is steady at ${f1(now.v, 2)} kg this week.`);
        mood = d < -0.05 ? "happy" : null;
      }
      const fc = forecast();
      if (fc?.eta && fc.days < 365) out.push(`At this pace you'll reach <b>${S.goal} kg around ${new Date(fc.eta).toLocaleDateString(undefined, { day: "numeric", month: "long" })}</b>.`);
      if (fc?.reached) { out.push("You've reached your goal weight. Time to talk to your coach about maintenance!"); mood = "happy"; }
    }
    if (!D.entries.some(e => e.date === today)) out.push("No weigh-in yet today. Best done in the morning, after the bathroom and before breakfast.");
    const lastA = D.activity.filter(a => a.steps != null).pop();
    if (lastA && lastA.date >= iso(new Date(Date.now() - 3 * DAYMS))) out.push(lastA.steps >= S.stepGoal ? `${lastA.date === today ? "Today" : new Date(lastA.date + "T00:00").toLocaleDateString(undefined, { weekday: "long" })}: <b>${lastA.steps.toLocaleString()} steps</b>, goal reached ✓` : `Last logged steps: ${lastA.steps.toLocaleString()} of ${S.stepGoal.toLocaleString()}. A 20-minute walk adds about 2,000.`);
    if (window.NUTRITION && NUTRITION.foods().length && D.diary.some(e => e.date === today)) {
      const t = NUTRITION.forDay(D.diary, D.recipes, today);
      const left = S.proteinGoal - (t.protein || 0);
      out.push(left > 5 ? `Protein today: ${f1(t.protein, 0)} of ${S.proteinGoal} g. Lentils, tofu, Greek yogurt or paneer would close the gap.` : `Protein today: ${f1(t.protein, 0)} g, on target ✓`);
    }
    const M = D.measures.filter(m => m.waist != null);
    if (M.length > 1) { const d = M[M.length - 1].waist - M[0].waist; if (d < 0) out.push(`Your waist is ${f1(-d)} cm smaller than on ${new Date(M[0].date + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}.`); }
    $c("#coachTips").innerHTML = `<p style="margin:8px 0 0">${hello}</p><ul>${out.map(t => `<li>${t}</li>`).join("")}</ul>`;
    if (!busy) face(mood, mood === "happy" ? "proud of you" : "");
  }

  /* ---------- chat ---------- */
  const SUGG = ["How did my week go?", "Why did my weight go up today?", "Give me a high-protein vegetarian dinner idea", "What should I focus on this week?", "Am I eating enough protein?"];
  function drawChat() {
    const box = $c("#chat");
    box.innerHTML = chat.length ? chat.map(m => `<div class="msg ${m.role}">${esc(m.text)}</div>`).join("")
      : `<div class="msg assistant">Hi! I'm your coach. I can see your weigh-ins, steps, food diary and measurements. Ask me anything, in any language.</div>`;
    $c("#sugg").innerHTML = SUGG.map(s => `<button type="button">${esc(s)}</button>`).join("");
    box.scrollTop = box.scrollHeight;
  }
  const save = () => localStorage.setItem("coachChat", JSON.stringify(chat.slice(-40)));

  function say(text) {
    if (!speak.checked || !window.speechSynthesis) { face(null); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[*#_`]/g, ""));
    const es = /[ñ¿¡áéíóú]|\b(que|para|con|los|las|una|pero|muy|tu|peso)\b/i.test(text);
    const voices = speechSynthesis.getVoices();
    const v = voices.find(v => v.lang.toLowerCase().startsWith(es ? "es" : "en"));
    if (v) u.voice = v; u.lang = v?.lang || (es ? "es-ES" : "en-US");
    if (es && !v && !say.hinted) { say.hinted = true; toast("No Spanish voice on this PC. Add one in Windows Settings → Time & language → Speech → Add voices.", 7000); }
    u.onstart = () => face("talking", "speaking");
    u.onend = u.onerror = () => face(null);
    speechSynthesis.speak(u);
  }

  async function ask(q) {
    q = q.trim(); if (!q || busy) return;
    if (!window.desktop?.coachAsk) return toast("The coach works in the desktop app");
    busy = true; $c("#askBtn").textContent = "Stop"; $c("#askText").value = "";
    speechSynthesis?.cancel();
    chat.push({ role: "user", text: q }); drawChat();
    const box = $c("#chat");
    const bubble = document.createElement("div"); bubble.className = "msg assistant"; bubble.innerHTML = `<span class="typing"></span>`;
    box.appendChild(bubble); box.scrollTop = box.scrollHeight;
    face("thinking", "thinking…");
    await NUTRITION.loadFoods().catch(() => {});
    const id = ++reqId; let text = "";
    pending = { id, onText: t => { text += t; face("talking", ""); bubble.innerHTML = esc(text) + `<span class="typing"></span>`; box.scrollTop = box.scrollHeight; } };
    let r;
    try { r = await window.desktop.coachAsk({ id, messages: chat, context: contextText() }); }
    catch (err) { r = { ok: false, message: String(err.message).replace(/^.*Error: /, "") }; }
    pending = null; busy = false; $c("#askBtn").textContent = "Send";
    if (r.ok) {
      chat.push({ role: "assistant", text: r.text || text }); save(); drawChat(); say(r.text || text);
    } else {
      chat.pop(); save(); drawChat();
      if (r.reason !== "stopped") {
        const e = document.createElement("div"); e.className = "msg err"; e.textContent = r.message; box.appendChild(e);
        $c("#askText").value = q;
        if (r.reason === "setup") { toast(r.message, 5000); }
      }
      face(null);
    }
  }
  let pending = null;
  window.desktop?.onCoach?.(ev => { if (pending && ev.id === pending.id && ev.type === "text") pending.onText(ev.text); });

  $c("#askForm").addEventListener("submit", ev => { ev.preventDefault(); if (busy) { window.desktop.coachStop(); return; } ask($c("#askText").value); });
  $c("#askText").addEventListener("keydown", ev => { if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); $c("#askForm").requestSubmit(); } });
  $c("#sugg").addEventListener("click", ev => { if (ev.target.tagName === "BUTTON") ask(ev.target.textContent); });
  $c("#coachClear").onclick = () => { if (busy) return; chat = []; save(); speechSynthesis?.cancel(); drawChat(); };

  window.renderCoach = () => { if (!root.hidden) { NUTRITION.loadFoods().then(tips, tips); if (!$c("#chat").children.length) drawChat(); } };
  drawChat();
})();
