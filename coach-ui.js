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
  .face .glow { animation: breathe 4s ease-in-out infinite; transform-origin: 100px 100px; }
  /* walking on the treadmill: legs and arms swing from hip and shoulder, the body bobs, the belt runs */
  .face .legF { transform-origin: 103px 170px; animation: swing 1s ease-in-out infinite alternate; }
  .face .legB { transform-origin: 96px 170px; animation: swing 1s ease-in-out infinite alternate-reverse; }
  .face .armF { transform-origin: 122px 122px; animation: swing 1s ease-in-out infinite alternate-reverse; }
  .face .armB { transform-origin: 77px 122px; animation: swing 1s ease-in-out infinite alternate; }
  .face .walker { animation: bob .5s ease-in-out infinite alternate; }
  .face .belt { animation: belt .6s linear infinite; }
  @keyframes swing { from { transform: rotate(20deg); } to { transform: rotate(-20deg); } }
  @keyframes bob { from { transform: translateY(0); } to { transform: translateY(-3px); } }
  @keyframes belt { to { stroke-dashoffset: 18; } }
  .face-card.thinking :is(.legF, .legB, .armF, .armB) { animation-duration: 2s; }
  .face-card.thinking .walker { animation-duration: 1s; }
  .face-card.happy .armF { transform-origin: 122px 122px; animation: wave .5s ease-in-out infinite alternate; }
  @keyframes wave { from { transform: rotate(-150deg); } to { transform: rotate(-190deg); } }
  @media (prefers-reduced-motion: reduce) { :root:not(.motion-on) .face * { animation: none !important; } }
  .face .eyes { transition: transform .4s ease; }
  .face .eye { transform-box: fill-box; transform-origin: center; animation: blink 5.5s infinite; }
  .face .mouth-talk { opacity: 0; transform-box: fill-box; transform-origin: center; }
  .face .cheek { opacity: 0; transition: opacity .4s; }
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
  .week.monday { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent) inset; }
  .wk-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 10px; margin: 10px 0 12px; }
  .wk-grid > div { background: var(--bg); border-radius: 10px; padding: 10px 12px; }
  .wk-grid .k { font-size: 12.5px; color: var(--text-secondary); }
  .wk-grid .v { font-size: 19px; font-weight: 650; font-variant-numeric: tabular-nums; }
  .wk-grid .s { font-size: 12.5px; color: var(--text-secondary); }
  .week ul { margin: 6px 0 0; padding-left: 20px; }
  .week li { margin: 3px 0; }
  .wk-nav { display: flex; gap: 4px; align-items: center; }
  .wk-nav button { padding: 3px 10px; }
  .cs-card { border-color: var(--series-2); }
  .cs-card ol { margin: 8px 0; padding-left: 22px; } .cs-card li { margin: 6px 0; }
  .cs-card .bar > div { background: var(--series-1); transition: width .3s; }
  `;
  document.head.appendChild(css);

  root.innerHTML = `
  <div class="coach-wrap">
    <div class="coach-side">
      <div class="face-card" id="faceCard">
        <svg class="face" viewBox="0 0 200 270" role="img" aria-label="Your coach, walking on a treadmill">
          <defs>
            <radialGradient id="fg" cx="45%" cy="38%" r="65%">
              <stop offset="0%" stop-color="#5fe0c8"/><stop offset="55%" stop-color="#1f9bb8"/><stop offset="100%" stop-color="#0b4f74"/>
            </radialGradient>
            <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
          </defs>
          <!-- treadmill: console, handlebar, deck and moving belt -->
          <g class="tread">
            <path d="M158 236 L146 150" stroke="#3a5468" stroke-width="7" stroke-linecap="round"/>
            <rect x="128" y="138" width="40" height="16" rx="5" fill="#1d3a4f" stroke="#3fc6e8" stroke-opacity=".6"/>
            <rect x="134" y="142" width="18" height="8" rx="2" fill="#7fe3c9" opacity=".8"/>
            <path d="M146 158 L112 158" stroke="#3a5468" stroke-width="5" stroke-linecap="round"/>
            <rect x="22" y="232" width="150" height="16" rx="8" fill="#1d3a4f"/>
            <line class="belt" x1="30" y1="234" x2="164" y2="234" stroke="#7fa7c2" stroke-width="3" stroke-dasharray="10 8"/>
            <rect x="34" y="248" width="10" height="10" rx="2" fill="#3a5468"/><rect x="150" y="248" width="10" height="10" rx="2" fill="#3a5468"/>
          </g>
          <g class="walker">
            <!-- back arm and leg (behind the body) -->
            <g class="armB"><rect x="72" y="118" width="11" height="44" rx="5.5" fill="#1a85a0"/><circle cx="77.5" cy="160" r="6.5" fill="#1a85a0"/></g>
            <g class="legB">
              <rect x="88" y="166" width="17" height="64" rx="8" fill="#1b2a3f"/>
              <path d="M86 224 h22 a6 6 0 0 1 6 6 v3 h-28 z" fill="#e9f2f7"/><rect x="86" y="231" width="28" height="3" fill="#ff5a5f"/>
            </g>
            <!-- body: t-shirt with a number, sports pants with side stripes -->
            <path d="M78 116 Q100 108 122 116 L124 170 Q100 176 76 170 Z" fill="#f5a623"/>
            <path d="M88 114 Q100 122 112 114" fill="none" stroke="#c77d00" stroke-width="2"/>
            <text x="100" y="150" text-anchor="middle" font-size="16" font-weight="800" fill="#fff4dc" font-family="Segoe UI, sans-serif">1</text>
            <path d="M77 166 Q100 172 123 166 L122 180 Q100 186 78 180 Z" fill="#22324a"/>
            <!-- front leg and arm -->
            <g class="legF">
              <rect x="95" y="166" width="17" height="64" rx="8" fill="#22324a"/><rect x="108" y="172" width="3" height="52" rx="1.5" fill="#e9f2f7" opacity=".85"/>
              <path d="M93 224 h22 a6 6 0 0 1 6 6 v3 h-28 z" fill="#ffffff"/><rect x="93" y="231" width="28" height="3" fill="#ff5a5f"/>
            </g>
            <g class="armF"><rect x="117" y="118" width="11" height="44" rx="5.5" fill="#1f9bb8"/><rect x="116" y="116" width="13" height="14" rx="5" fill="#f5a623"/><circle cx="122.5" cy="160" r="6.5" fill="#1f9bb8"/></g>
            <!-- the head: the old face, smaller -->
            <g class="head" transform="translate(100 64) scale(.72) translate(-100 -100)">
              <g class="glow">
                <circle cx="100" cy="100" r="66" fill="#2bc0d6" opacity=".35" filter="url(#soft)"/>
                <circle cx="100" cy="100" r="64" fill="url(#fg)" stroke="#9af0ff" stroke-opacity=".6" stroke-width="1.5"/>
                <ellipse cx="80" cy="70" rx="22" ry="12" fill="#fff" opacity=".12"/>
              </g>
              <path d="M40 78 Q100 26 160 78" fill="none" stroke="#ff5a5f" stroke-width="9" stroke-linecap="round"/>
              <g class="eyes">
                <rect class="eye" x="72" y="86" width="12" height="20" rx="6" fill="#eafcff"/>
                <rect class="eye" x="116" y="86" width="12" height="20" rx="6" fill="#eafcff"/>
              </g>
              <circle class="cheek" cx="66" cy="116" r="7" fill="#ff9db0"/><circle class="cheek" cx="134" cy="116" r="7" fill="#ff9db0"/>
              <path class="mouth-smile" d="M86 122 Q100 134 114 122" fill="none" stroke="#eafcff" stroke-width="4" stroke-linecap="round"/>
              <ellipse class="mouth-talk" cx="100" cy="126" rx="9" ry="7" fill="#eafcff"/>
            </g>
          </g>
        </svg>
        <div class="face-name">COACH</div>
        <div class="face-state" id="faceState"></div>
      </div>
      <section class="card tips">
        <h2 style="margin:0">Today</h2>
        <div id="coachTips" class="muted" style="font-size:14px;color:var(--text-primary)"></div>
      </section>
    </div>
    <div>
    <section class="card week" id="weekCard">
      <div class="chart-head">
        <h2 style="margin:0" id="wkTitle">Your week</h2>
        <div class="wk-nav"><button id="wkPrev" aria-label="Earlier week">‹</button><span class="muted" id="wkRange"></span><button id="wkNext" aria-label="Later week">›</button></div>
      </div>
      <div id="wkBody"></div>
    </section>
    <section class="card cs-card" id="coachSetup" hidden></section>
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
      <p class="hint" style="margin-top:8px" id="coachHint">The coach is Claude (by Anthropic). Each question sends a short summary of your data (weights, steps, food diary, measurements) to Anthropic and costs about 2–4 US cents on your Anthropic account. It's not medical advice: for health questions, ask your doctor or your coach.</p>
    </section>
    </div>
  </div>`;

  const $c = s => root.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const f1 = (n, d = 1) => n == null || isNaN(n) ? "–" : Number(n).toFixed(d);
  const iso = d => d.toLocaleDateString("en-CA");
  // small models like markdown; show it as plain text
  const clean = t => String(t || "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|\n)#{1,6}\s*/g, "$1").replace(/(^|\n)\s*[*•]\s+/g, "$1- ");
  const DAYMS = 864e5;
  let chat = JSON.parse(localStorage.getItem("coachChat") || "[]");
  let busy = false, reqId = 0;
  const speak = $c("#coachSpeak");
  speak.checked = localStorage.getItem("coachSpeak") === "1";
  const warmVoice = () => { if (speak.checked && DATA.settings.voiceEngine !== "windows") window.desktop?.voiceLoad?.(); };
  speak.onchange = () => { localStorage.setItem("coachSpeak", speak.checked ? "1" : "0"); if (!speak.checked) VOICE.stop(); else warmVoice(); };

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
    lines.push(`Daily goals: ${S.stepGoal} steps, ${S.waterGoal} glasses of water` + (FOOD_ON ? `, ${S.kcalGoal} kcal, ${S.proteinGoal} g protein, ${S.fiberGoal} g fiber.` : ". (Food is not tracked in this app.)"));
    if (last) {
      lines.push(`Latest weigh-in: ${last.weight} kg on ${last.date}${last.time ? " " + last.time : ""}. Lost so far: ${f1(S.startWeight - last.weight)} kg.`);
      if (S.heightCm) lines.push(`BMI now: ${f1(last.weight / (S.heightCm / 100) ** 2)}.`);
      const at = days => { const t = Date.now() - days * DAYMS; const p = T.filter(x => x.t <= t).pop(); return p ? `${f1(p.v, 2)} kg (${p.date})` : "n/a"; };
      lines.push(`7-day average weight: now ${f1(T[T.length - 1].v, 2)} kg; a week ago ${at(7)}; 2 weeks ago ${at(14)}; 4 weeks ago ${at(28)}.`);
      if (fc?.eta) lines.push(`Forecast (straight line over the last 4 weeks): ${f1(-fc.perWeek, 2)} kg/week, goal around ${iso(new Date(fc.eta))}.`);
      else if (fc?.flat) lines.push("Forecast: no downward trend over the last 4 weeks.");
      else if (fc?.reached) lines.push("The 7-day average has reached the goal.");
      lines.push(`Morning weigh-ins, last ${S.coachEngine === "local" ? 21 : 45} days (date: kg):`);
      lines.push(daily.filter(e => e.date >= iso(new Date(Date.now() - (S.coachEngine === "local" ? 21 : 45) * DAYMS))).map(e => `${e.date}: ${e.weight}`).join("; ") || "none");
    } else lines.push("No weigh-ins yet.");
    const M = D.measures.slice(-8);
    if (M.length) lines.push("Body measurements (cm): " + M.map(m => `${m.date} waist ${m.waist ?? "-"} hips ${m.hips ?? "-"} chest ${m.chest ?? "-"}`).join("; "));
    const A = WALK.activity(D).filter(a => a.date >= iso(new Date(Date.now() - 21 * DAYMS)));
    lines.push("Activity, last 21 days: " + (A.map(a => `${a.date} steps ${a.steps ?? "-"} walk ${a.walkMin ?? "-"} min water ${a.water ?? "-"}`).join("; ") || "nothing logged"));
    const TM = (DATA.treadmill || []).filter(t => t.date >= iso(new Date(Date.now() - 28 * DAYMS)));
    if (TM.length) lines.push(`Treadmill walks at home, last 28 days (goal ${S.treadmillGoalMin || 30} min a session, ${S.treadmillWeekKm || 15} km a week): ` + TM.map(t => `${t.date} ${t.minutes} min ${t.km} km at ${t.speed} km/h${t.incline ? " incline " + t.incline : ""}`).join("; "));
    const EXL = window.EXERCISE?.coachLine(); if (EXL) lines.push(EXL);
    const WIL = window.INSIGHTS?.coachLine(); if (WIL) lines.push(WIL);
    if (FOOD_ON && window.NUTRITION && NUTRITION.foods().length) {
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

  /* ---------- free tips, worked out here (no AI, no cost) ---------- */
  const FIX = NUTRITION.TIPS;
  const DAILY = [
    "Fill half your plate with vegetables first; they fill you up for very few calories.",
    "Put protein in every meal (dal, tofu, yogurt, eggs, paneer). It keeps you full and protects your muscles while you lose fat.",
    "Thirsty often feels like hungry. Drink a glass of water before each meal.",
    "A 10-minute walk after meals helps your blood sugar and adds about 1,000 steps.",
    "Sleep matters: less than 7 hours makes you hungrier the next day.",
    "Weigh yourself at the same time each day: in the morning, after the bathroom, before eating or drinking.",
    "Oil adds up fast: one tablespoon is about 120 kcal. Measure it instead of pouring.",
    "Pulses (lentils, chickpeas, beans) give protein and fiber together. Aim for one portion a day.",
    "Eat slowly. It takes about 20 minutes for your brain to notice you're full.",
    "Plan tomorrow's meals tonight: it's easier to eat well when you've already decided.",
    "Keep cut fruit or vegetables in the fridge at eye level, and snacks out of sight.",
    "Strength exercises 2–3 times a week (even squats and push-ups at home) help you keep muscle as you lose weight.",
    "Liquid calories count: juices, sweet coffee drinks and alcohol add up without filling you.",
    "Nuts are healthy but dense: a small handful (about 30 g) is a portion.",
    "A bad day doesn't undo a good week. Just make the next meal a good one.",
    "Soak or sprout pulses and grains: it helps your body absorb more iron and zinc.",
    "Tea and coffee block iron. Have them between meals rather than with them.",
    "Swap white rice or bread for whole grains some of the time: more fiber, longer fullness.",
    "Take the stairs, park further away, walk while on the phone: small steps add up.",
    "Measurements and how your clothes fit show progress the scale can miss.",
    "Restaurant tip: start with a salad or soup, and ask for sauces on the side.",
    "Greek yogurt with berries and a spoon of chia is a high-protein, high-fiber snack.",
    "Write down what you eat: people who log their food lose more weight.",
    "Hungry at night? Have a cup of herbal tea and wait 15 minutes before deciding.",
    "Celebrate non-scale wins: more energy, better sleep, walking further.",
    "Cook a big pot of dal or chili on Sunday: easy healthy meals for days.",
    "Spices like chili, cumin and ginger add lots of flavor for no calories.",
    "Weekends are where progress often stalls. Plan one active thing for Saturday and Sunday.",
  ];

  // the free tips, best first: { hello, best: [html], daily, mood } (also used by the Today tab)
  function tipList() {
    const D = DATA, S = D.settings, out = [];   // out: [priority, html]
    const add = (p, html) => out.push([p, html]);
    const T = trendSeries(), daily = dailyValues(), today = iso(new Date()), now = Date.now();
    const dayName = ds => new Date(ds + "T00:00").toLocaleDateString(undefined, { weekday: "long" });
    const short = ds => new Date(ds + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });
    const h = new Date().getHours();
    const hello = (h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening") + (S.name ? ", " + esc(S.name.split(" ")[0]) : "") + "!";
    let mood = null;
    const last = D.entries[D.entries.length - 1];

    if (T.length) {
      const cur = T[T.length - 1], at = days => T.filter(p => p.t <= cur.t - days * DAYMS + DAYMS / 2).pop();
      const wk = at(7), two = at(14);
      if (wk) {
        const d = cur.v - wk.v;
        if (d < -0.05) { add(90, `📉 Your 7-day average is <b>down ${f1(-d, 2)} kg</b> on last week (${f1(wk.v, 2)} → ${f1(cur.v, 2)}). Nice work!`); mood = "happy"; }
        else if (d > 0.05) add(85, `Your 7-day average is up ${f1(d, 2)} kg on last week. One week up is normal; look at your steps for the week and keep going.`);
        else add(80, `Your 7-day average is steady at ${f1(cur.v, 2)} kg this week.`);
        // fast loss: more than 1% of body weight a week, two weeks running
        if (two && (two.v - cur.v) / 2 > cur.v * 0.01) add(95, `⚠️ You're losing more than 1% of your weight a week (${f1((two.v - cur.v) / 2, 2)} kg/week over 2 weeks). That's fast; make sure you eat enough protein and check with your coach.`);
      }
      // plateau: the average hardly moved in 3 weeks
      const three = at(21);
      if (three && Math.abs(cur.v - three.v) < 0.3 && cur.v > S.goal + 0.3) add(88, `⏸️ Your average has stayed within 0.3 kg for 3 weeks. Plateaus are normal. Ideas: add 2,000 steps a day, log your food for a week to spot extras, or add strength exercises. Your waist may still be shrinking.`);
      const fc = forecast();
      if (fc?.eta && fc.days < 365) add(75, `🎯 At this pace you'll reach <b>${S.goal} kg around ${new Date(fc.eta).toLocaleDateString(undefined, { day: "numeric", month: "long" })}</b>.`);
      if (fc?.reached) { add(99, `🏆 Your 7-day average is at your goal of ${S.goal} kg. Time to talk to your coach about maintenance!`); mood = "happy"; }
    }
    if (last) {
      // new lowest weight
      const prevMin = Math.min(...D.entries.slice(0, -1).map(e => e.weight));
      if (D.entries.length > 3 && last.weight < prevMin && last.date >= iso(new Date(now - 2 * DAYMS))) { add(97, `🎉 <b>New lowest weight: ${f1(last.weight, 2)} kg!</b>`); mood = "happy"; }
      // milestones: every 5 kg lost
      const lost = S.startWeight - last.weight, prevLost = D.entries.length > 1 ? S.startWeight - D.entries[D.entries.length - 2].weight : 0;
      if (Math.floor(lost / 5) > Math.floor(prevLost / 5) && lost >= 5) add(96, `🏅 You've passed <b>${Math.floor(lost / 5) * 5} kg lost</b>! That's ${f1(lost / S.startWeight * 100, 0)}% of your starting weight.`);
      else if (lost > 0) add(40, `You've lost ${f1(lost)} kg so far, ${f1(lost / S.startWeight * 100, 0)}% of your starting weight.`);
      // day-to-day jump
      const yd = daily.filter(e => e.date < last.date).pop();
      const td = daily[daily.length - 1];
      if (yd && td.date === today && td.weight - yd.weight >= 0.5) add(92, `Up ${f1(td.weight - yd.weight, 1)} kg since ${short(yd.date)}? That's water, not fat: salt, a late or big meal, carbs, or hard exercise all do it. Your 7-day average is what counts.`);
    }
    // weigh-in habit
    if (!D.entries.some(e => e.date === today)) {
      const gap = last ? Math.round((now - new Date(last.date + "T12:00")) / DAYMS) : null;
      if (gap >= 3) add(87, `It's been ${gap} days since your last weigh-in. Hop on the scale tomorrow morning; regular weigh-ins keep you on track.`);
      else if (h < 12) add(50, "No weigh-in yet today. Best done now: after the bathroom, before breakfast.");
    }
    let streak = 0;
    for (let d = new Date(); ; d.setDate(d.getDate() - 1)) { if (D.entries.some(e => e.date === iso(d))) streak++; else if (iso(d) !== today) break; if (streak > 365) break; }
    if (streak >= 3) add(70, `🔥 ${streak}-day weigh-in streak. Keep it going!`);

    // steps
    const A = WALK.activity(D).filter(a => a.steps != null && a.date >= iso(new Date(now - 14 * DAYMS)));
    const recent = A.filter(a => a.date >= iso(new Date(now - 3 * DAYMS))).pop();
    if (recent) add(65, recent.steps >= S.stepGoal ? `👟 ${recent.date === today ? "Today" : dayName(recent.date)}: <b>${recent.steps.toLocaleString()} steps</b>, goal reached ✓` : `👟 ${recent.date === today ? "Today so far" : dayName(recent.date)}: ${recent.steps.toLocaleString()} of ${S.stepGoal.toLocaleString()} steps. A 20-minute walk adds about 2,000.`);
    if (A.length >= 5) {
      const avg = a => a.reduce((s, x) => s + x.steps, 0) / a.length;
      const we = A.filter(a => [0, 6].includes(new Date(a.date + "T00:00").getDay())), wd = A.filter(a => ![0, 6].includes(new Date(a.date + "T00:00").getDay()));
      if (we.length && wd.length && avg(we) < avg(wd) * 0.7) add(60, `Your weekends are quieter: ${Math.round(avg(we)).toLocaleString()} steps vs ${Math.round(avg(wd)).toLocaleString()} on weekdays. Plan a weekend walk or bike ride.`);
      let st = 0; for (const a of [...A].reverse()) { if (a.steps >= S.stepGoal) st++; else break; }
      if (st >= 3) add(68, `🔥 ${st} days in a row at your step goal.`);
    } else if (!WALK.activity(D).some(a => a.date >= iso(new Date(now - 7 * DAYMS)))) add(45, "No steps logged this week. Add them on the Activity tab; walking is one of the easiest ways to lose more.");
    // water
    const W = D.activity.filter(a => a.water != null && a.date >= iso(new Date(now - 3 * DAYMS)));
    if (W.length >= 2) { const w = W.reduce((s, a) => s + a.water, 0) / W.length; if (w < S.waterGoal * 0.75) add(55, `💧 About ${f1(w)} glasses of water a day lately (goal ${S.waterGoal}). Keep a bottle on your desk.`); }

    // food
    if (FOOD_ON && window.NUTRITION && NUTRITION.foods().length) {
      if (D.diary.some(e => e.date === today)) {
        const t = NUTRITION.forDay(D.diary, D.recipes, today);
        const left = S.proteinGoal - (t.protein || 0);
        add(72, left > 5 ? `🥗 Protein today: ${f1(t.protein, 0)} of ${S.proteinGoal} g. Good ways to close the gap: ${FIX.protein}.` : `🥗 Protein today: ${f1(t.protein, 0)} g, on target ✓`);
        if (h >= 20 && (t.kcal || 0) < S.kcalGoal * 0.6) add(58, `Only ${Math.round(t.kcal || 0)} kcal logged today. Did you forget something? Eating far too little can make you hungrier tomorrow.`);
        if (h >= 18 && (t.fiber || 0) < S.fiberGoal * 0.5) add(52, `Fiber is low today (${f1(t.fiber, 0)} of ${S.fiberGoal} g). Add vegetables, pulses, fruit or whole grains at dinner.`);
      }
      const days = [...new Set(D.diary.map(e => e.date))].filter(d => d >= iso(new Date(now - 7 * DAYMS)));
      if (days.length >= 2) {
        const tot = {}; for (const d of days) NUTRITION.add(tot, NUTRITION.forDay(D.diary, D.recipes, d));
        const pct = NUTRITION.VEG_CHECK.map(k => { const m = NUTRITION.META[k], tg = k === "protein" ? S.proteinGoal || m.dv : m.dv; return [k, (tot[k] || 0) / days.length / tg * 100]; }).sort((a, b) => a[1] - b[1]);
        const [k, p] = pct[0];
        if (p < 70) add(66, `This week you're lowest on <b>${NUTRITION.META[k].label}</b> (${Math.round(p)}% of target). Try ${FIX[k]}.`);
      } else if (!D.diary.length) add(35, "Log a few meals in the Food diary and I'll tell you which nutrients you're short on.");
    }
    // measurements
    const M = D.measures.filter(m => m.waist != null);
    if (M.length > 1) { const d = M[M.length - 1].waist - M[0].waist; if (d < 0) add(62, `📏 Your waist is ${f1(-d)} cm smaller than on ${short(M[0].date)}.${S.heightCm && M[M.length - 1].waist / S.heightCm < 0.5 ? " Your waist is now under half your height, a healthy sign ✓" : ""}`); }
    const lastM = D.measures[D.measures.length - 1];
    if (!lastM || lastM.date < iso(new Date(now - 14 * DAYMS))) add(42, lastM ? `It's been a while since you measured your waist (${short(lastM.date)}). Measure this week to see progress the scale might hide.` : "Measure your waist once (Body tab). It shows fat loss even when the scale is stuck.");
    if (!S.heightCm) add(30, `Add your height in Settings to see your BMI.`);

    return { hello, best: out.sort((a, b) => b[0] - a[0]).map(x => x[1]), daily: DAILY[Math.floor(now / DAYMS) % DAILY.length], mood };
  }
  window.COACH_TIPS = tipList;
  function tips() {
    const { hello, best: all, daily: daily1, mood } = tipList(), best = all.slice(0, 6);
    $c("#coachTips").innerHTML = `<p style="margin:8px 0 0">${hello}</p><ul>${best.map(t => `<li>${t}</li>`).join("")}</ul>
      <div style="margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--bg);font-size:13.5px"><b>💡 Tip of the day</b><br>${daily1}</div>`;
    if (!busy) face(mood, mood === "happy" ? "proud of you" : "");
  }

  /* ---------- weekly summary, Monday to Sunday (no AI, no cost) ---------- */
  // wkOff 0 = the last full week; -1 the one before; 1 = this week so far
  let wkOff = 0;
  const monday = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  function weekData(off) {
    const D = DATA, S = D.settings;
    const from = monday(new Date()); from.setDate(from.getDate() + (off - 1) * 7);
    const to = new Date(from); to.setDate(to.getDate() + 6);
    const f = iso(from), t = iso(to), today = iso(new Date());
    const end = t < today ? t : today;
    const inWk = x => x.date >= f && x.date <= t;
    const T = trendSeries();
    const avgAt = ds => T.filter(p => p.date <= ds).pop();
    const prevEnd = iso(new Date(from.getTime() - DAYMS / 2));
    const a1 = avgAt(end), a0 = avgAt(prevEnd);
    const W = dailyValues().filter(inWk);
    const A = WALK.activity(D).filter(inWk), St = A.filter(a => a.steps != null), Wa = A.filter(a => a.water != null);
    const anyDays = [...new Set(D.diary.filter(inWk).map(e => e.date))];
    const days = window.NUTRITION && NUTRITION.foods() ? NUTRITION.fullDays(D.diary, D.recipes, anyDays, S.kcalGoal) : anyDays;
    const tot = {};
    if (window.NUTRITION && NUTRITION.foods().length) for (const d of days) NUTRITION.add(tot, NUTRITION.forDay(D.diary, D.recipes, d));
    const M = D.measures.filter(m => m.waist != null), mNow = M.filter(m => m.date <= t).pop(), mPrev = mNow && M.filter(m => m.date < f && m.date < mNow.date).pop();
    return {
      f, t, end, partial: t >= today,
      a1: a1 && a1.date >= f ? a1 : null, a0,
      W, lowest: W.length ? Math.min(...W.map(e => e.weight)) : null,
      allTimeLow: W.length && Math.min(...W.map(e => e.weight)) <= Math.min(...D.entries.filter(e => e.date < f).map(e => e.weight), Infinity),
      steps: St.length ? St.reduce((s, a) => s + a.steps, 0) / St.length : null, stepDays: St.length, goalDays: St.filter(a => a.steps >= S.stepGoal).length,
      walk: A.reduce((s, a) => s + (a.walkMin || 0), 0),
      water: Wa.length ? Wa.reduce((s, a) => s + a.water, 0) / Wa.length : null,
      foodDays: days.length, foodDaysAll: anyDays.length, foodDayList: days, tot,
      waist: mNow && mNow.date >= f ? mNow : null, waistPrev: mPrev,
      photos: (D.progress || []).filter(inWk).length,
    };
  }
  // nutrients under 70% of target in a week of food logging, lowest first
  function weekLows(w) {
    if (!FOOD_ON || !w.foodDays || !window.NUTRITION || !NUTRITION.foods()) return [];
    const S = DATA.settings, lines = DATA.diary.filter(e => w.foodDayList.includes(e.date)), miss = NUTRITION.missing(lines, DATA.recipes);
    return NUTRITION.VEG_CHECK.map(k => {
      const m = NUTRITION.META[k], tg = k === "protein" ? S.proteinGoal || m.dv : m.dv;
      return { k, pct: (w.tot[k] || 0) / w.foodDays / tg * 100, unsure: (miss[k] || 0) > lines.length / 2 };
    }).filter(l => l.pct < 70).sort((a, b) => a.pct - b.pct);
  }
  // once a week (from Monday, the first time the app is open): a Windows notification with last week's low nutrients
  function weeklyNotice() {
    if (DATA.settings.weeklyReminder === false || !window.Notification) return;
    const mon = iso(monday(new Date()));
    if (localStorage.getItem("weeklyNotice") === mon) return;
    const w = weekData(0);
    if (!DATA.entries.length) return;
    localStorage.setItem("weeklyNotice", mon);
    const lows = weekLows(w).map(l => NUTRITION.META[l.k].label);
    const n = new Notification("Your week in review", { body: lows.length ? `Low last week: ${lows.join(", ")}. Open the Coach tab for foods that help.` : "Last week's summary is ready on the Coach tab.", silent: false });
    n.onclick = () => { window.focus(); showTab("coach"); };
  }
  setInterval(() => { if (DATA.settings) NUTRITION.loadFoods().then(weeklyNotice, () => {}); }, 3600 * 1000);
  setTimeout(() => NUTRITION.loadFoods().then(weeklyNotice, () => {}), 8000);

  function renderWeek() {
    const S = DATA.settings, w = weekData(wkOff);
    const fd = ds => new Date(ds + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });
    const isMon = new Date().getDay() === 1 && wkOff === 0;
    $c("#weekCard").classList.toggle("monday", isMon);
    $c("#wkTitle").textContent = w.partial ? "This week so far" : isMon ? "📅 Your week in review" : wkOff === 0 ? "Last week" : "Your week";
    $c("#wkRange").textContent = `${fd(w.f)} – ${fd(w.t)}`;
    $c("#wkNext").disabled = wkOff >= 1;
    $c("#wkPrev").disabled = !DATA.entries.length || w.f <= (DATA.entries[0]?.date || "");
    const wins = [], focus = [];
    const d = w.a1 && w.a0 ? w.a1.v - w.a0.v : null;
    // weight
    let wt;
    if (d != null) {
      wt = `<div class="v ${d <= 0 ? "down" : ""}">${d <= 0 ? "−" : "+"}${f1(Math.abs(d), 2)} kg</div><div class="s">7-day average ${f1(w.a0.v, 1)} → ${f1(w.a1.v, 1)}</div>`;
      if (d < -0.05) wins.push(`Your 7-day average went down ${f1(-d, 2)} kg.`);
      else if (d > 0.2) focus.push("Your average went up a little. One week up is normal; look at the evenings and weekends.");
    } else wt = `<div class="v">–</div><div class="s">${w.W.length ? "need weigh-ins the week before too" : "no weigh-ins"}</div>`;
    if (w.allTimeLow && w.lowest != null) wins.push(`New lowest weight: ${f1(w.lowest, 2)} kg 🎉`);
    const nDays = w.partial ? Math.round((new Date(w.end) - new Date(w.f)) / DAYMS) + 1 : 7;
    if (w.W.length >= Math.min(5, nDays)) wins.push(`You weighed in ${w.W.length} of ${nDays} days. Great habit.`);
    else if (!w.partial) focus.push(`You weighed in ${w.W.length} of 7 days. Try every morning: the average gets much more reliable.`);
    // steps
    if (w.steps != null) {
      if (w.goalDays >= 4) wins.push(`${w.goalDays} days at your ${S.stepGoal.toLocaleString()}-step goal.`);
      else if (w.steps < S.stepGoal * 0.8) focus.push(`Steps averaged ${Math.round(w.steps).toLocaleString()} a day. Add a 20-minute walk (about 2,000 steps) on most days.`);
    } else if (!w.partial) focus.push("No steps logged. Add them on the Activity tab so I can track your movement.");
    if (w.water != null && w.water < S.waterGoal * 0.75) focus.push(`Water averaged ${f1(w.water)} glasses (goal ${S.waterGoal}). Keep a bottle in sight.`);
    // food
    let lows = [];
    let foodHtml = `<div class="v">–</div><div class="s">nothing logged</div>`;
    if (!FOOD_ON) {}
    else if (w.foodDays && window.NUTRITION && NUTRITION.foods().length) {
      const per = k => (w.tot[k] || 0) / w.foodDays;
      foodHtml = `<div class="v">${Math.round(per("kcal")).toLocaleString()} kcal</div><div class="s">a day on ${w.foodDays} logged day${w.foodDays > 1 ? "s" : ""} · protein ${f1(per("protein"), 0)} g</div>`;
      if (per("protein") >= S.proteinGoal * 0.9) wins.push(`Protein averaged ${f1(per("protein"), 0)} g a day, on target.`);
      lows = weekLows(w);
    } else if (!w.partial) focus.push("Log your meals for at least 3 days this week, and I'll check your protein, iron and B12.");
    // waist
    let waistHtml = `<div class="v">–</div><div class="s">not measured this week</div>`;
    if (w.waist) {
      const dw = w.waistPrev ? w.waist.waist - w.waistPrev.waist : null;
      waistHtml = `<div class="v">${f1(w.waist.waist)} cm</div><div class="s">${dw != null ? `${dw <= 0 ? "−" : "+"}${f1(Math.abs(dw))} cm since ${fd(w.waistPrev.date)}` : "first measurement"}</div>`;
      if (dw != null && dw < 0) wins.push(`Waist ${f1(-dw)} cm smaller.`);
    }
    if (w.photos) wins.push(`${w.photos} progress photo${w.photos > 1 ? "s" : ""} taken.`);
    const html = `
      <div class="wk-grid">
        <div><div class="k">Weight (7-day average)</div>${wt}</div>
        <div><div class="k">Weigh-ins</div><div class="v">${w.W.length} / ${nDays}</div><div class="s">${w.lowest != null ? "lowest " + f1(w.lowest, 2) + " kg" : "&nbsp;"}</div></div>
        <div><div class="k">Steps a day</div><div class="v">${w.steps != null ? Math.round(w.steps).toLocaleString() : "–"}</div><div class="s">${w.stepDays ? `${w.goalDays} of ${w.stepDays} days at goal${w.walk ? ` · ${w.walk} min walking` : ""}` : "nothing logged"}</div></div>
        ${FOOD_ON ? `<div><div class="k">Food</div>${foodHtml}</div>` : ""}
        <div><div class="k">Waist</div>${waistHtml}</div>
      </div>
      ${wins.length ? `<b>✅ Went well</b><ul>${wins.map(x => `<li>${x}</li>`).join("")}</ul>` : ""}
      ${focus.length ? `<div style="margin-top:8px"><b>🎯 ${w.partial ? "For the rest of the week" : "Focus for this week"}</b><ul>${focus.slice(0, 3).map(x => `<li>${x}</li>`).join("")}</ul></div>` : ""}
      ${lows.length ? `<div style="margin-top:8px"><b>🥗 Nutrients to work on</b> <span class="muted">(average on the ${w.foodDays} day${w.foodDays > 1 ? "s" : ""} you logged in full${w.foodDaysAll > w.foodDays ? `; ${w.foodDaysAll - w.foodDays} day${w.foodDaysAll - w.foodDays > 1 ? "s" : ""} with very little logged left out` : ""})</span><ul>${lows.map(l =>
        `<li><b>${NUTRITION.META[l.k].label}</b>: ${Math.round(l.pct)}% of your daily target${l.unsure ? ` <span class="miss">(many foods had no value, so it may be higher)</span>` : ""}. Good sources: ${FIX[l.k]}.</li>`).join("")}</ul>
        <div class="muted" style="font-size:12.5px">Before starting any supplement, check with your doctor or coach.</div></div>` : ""}
      <div style="margin-top:12px"><button type="button" id="wkAsk">💬 Ask the coach about this week</button></div>`;
    $c("#wkBody").innerHTML = html;
    $c("#wkAsk").onclick = () => ask(`Give me my weekly review for ${fd(w.f)} – ${fd(w.t)}: what went well, what I can do better, and one simple goal for next week.`);
  }
  $c("#wkPrev").onclick = () => { wkOff--; renderWeek(); };
  $c("#wkNext").onclick = () => { if (wkOff < 1) { wkOff++; renderWeek(); } };

  /* ---------- chat ---------- */
  const SUGG = FOOD_ON ? ["How did my week go?", "Why did my weight go up today?", "Give me a high-protein vegetarian dinner idea", "What should I focus on this week?", "Am I eating enough protein?"]
    : ["How did my week go?", "Why did my weight go up today?", "What should I focus on this week?", "How many steps should I aim for?", "When will I reach my goal?"];
  function drawChat() {
    const box = $c("#chat");
    box.innerHTML = chat.length ? chat.map(m => `<div class="msg ${m.role}">${esc(m.role === "assistant" ? clean(m.text) : m.text)}</div>`).join("")
      : `<div class="msg assistant">${window.tr(`Hi! I'm your coach. I can see your weigh-ins, steps${FOOD_ON ? ", food diary" : ""} and measurements. Ask me anything.`)}</div>`;
    $c("#sugg").innerHTML = SUGG.map(s => `<button type="button">${esc(s)}</button>`).join("");
    box.scrollTop = box.scrollHeight;
  }
  const save = () => localStorage.setItem("coachChat", JSON.stringify(chat.slice(-40)));

  const voiceCb = () => ({
    onStart: () => face("talking", "speaking"),
    onEnd: () => { if (!busy) face(null); },
    onStatus: s => { if (s.state === "downloading") face("thinking", `downloading the voice… ${s.percent ?? 0}%`); },
  });
  // the voice starts with the first full sentence while the rest of the answer is still coming
  function speaker() {
    if (!speak.checked) return null;
    const sp = VOICE.stream(voiceCb());
    let sent = 0;   // how much of the answer has gone to the voice
    return {
      // send every finished sentence (or line) not sent yet; the last bit waits until it's complete
      feed(text, final) {
        let cut = text.length;
        if (!final) {
          const re = /[.!?:](?=\s)|\n/g; let m, last = -1;
          re.lastIndex = sent;
          while ((m = re.exec(text))) last = m.index + 1;
          if (last <= sent || last - sent < (sent ? 25 : 8)) return;   // wait for a bit more (the first sentence may be short)
          cut = last;
        }
        const piece = clean(text.slice(sent, cut)); sent = cut;
        sp.add(piece.replace(/\n+/g, " "));
        if (final) sp.end();
      },
    };
  }

  async function ask(q) {
    q = q.trim(); if (!q || busy) return;
    if (!window.desktop?.coachAsk) return toast("The coach works in the desktop app");
    busy = true; $c("#askBtn").textContent = "Stop"; $c("#askText").value = "";
    VOICE.stop(); warmVoice();
    chat.push({ role: "user", text: q }); drawChat();
    const box = $c("#chat");
    const bubble = document.createElement("div"); bubble.className = "msg assistant"; bubble.innerHTML = `<span class="typing"></span>`;
    box.appendChild(bubble); box.scrollTop = box.scrollHeight;
    face("thinking", "thinking…");
    await NUTRITION.loadFoods().catch(() => {});
    const id = ++reqId; let text = "";
    const voice = speaker();
    pending = { id, onText: t => { text += t; face("talking", ""); bubble.innerHTML = esc(clean(text)) + `<span class="typing"></span>`; box.scrollTop = box.scrollHeight; voice?.feed(text); } };
    let r;
    try { r = await window.desktop.coachAsk({ id, messages: chat, context: contextText(), lang: window.LANG || "en" }); }
    catch (err) { r = { ok: false, message: String(err.message).replace(/^.*Error: /, "") }; }
    pending = null; busy = false; $c("#askBtn").textContent = "Send";
    if (r.ok) {
      chat.push({ role: "assistant", text: r.text || text }); save(); drawChat(); window.checkAchievements?.();
      // the rest of the answer (all of it if nothing came while streaming)
      if (voice) voice.feed(r.text && r.text.startsWith(text) ? r.text : text || r.text || "", true); else face(null);
    } else {
      VOICE.stop();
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
  $c("#coachClear").onclick = () => { if (busy) return; chat = []; save(); VOICE.stop(); drawChat(); };

  /* ---------- is the coach ready? If not, say what's missing and help fix it ---------- */
  const PULL_MODEL = "qwen3.5:4b";   // small, quick, good enough for coaching; about 3 GB
  let checkedAt = 0, pulling = false;
  async function coachCheck(force) {
    const box = $c("#coachSetup"), S = DATA.settings;
    if (!window.desktop || pulling || (!force && Date.now() - checkedAt < 30000)) return;
    checkedAt = Date.now();
    const show = html => { box.innerHTML = html; box.hidden = !html; };
    const toClaude = `<p class="muted" style="margin:8px 0 0">Or use Claude instead: better answers, a few cents a question, needs an Anthropic API key. Choose it in <a href="#" data-goto="settings">Settings → Coach AI</a>.</p>`;
    if (S.coachEngine === "claude") {
      const info = await window.desktop.info();
      if (info.hasApiKey) return show("");
      return show(`<h2>💬 One step to set up your coach</h2><p style="margin:0">You chose Claude, but there's no Anthropic API key yet. Get one at <a href="https://console.anthropic.com/settings/keys" target="_blank">console.anthropic.com</a> and paste it in <a href="#" data-goto="settings">Settings</a>. Or switch to the free local AI there.</p>`);
    }
    const m = await window.desktop.localModels(S.localUrl);
    if (!m.ok) return show(`<h2>💬 Set up your free coach</h2>
      <p style="margin:0">The coach runs on a free AI program on this PC, called Ollama. It isn't running yet (${esc(tr(m.message))}).</p>
      <ol><li>Download Ollama for Windows from <a href="https://ollama.com/download" target="_blank">ollama.com/download</a> and install it. It starts by itself and sits next to the clock.</li>
        <li>Come back here and click <b>Check again</b>. I'll then download the coach's brain for you (about 3 GB, once).</li></ol>
      <button class="primary" data-cs="check">Check again</button>${toClaude}`);
    if (!m.models.length) return show(`<h2>💬 Almost ready</h2>
      <p style="margin:0">Ollama is running, but it has no AI model yet. Download one to give the coach a brain: about 3 GB, once. It works offline after that.</p>
      <div style="margin-top:10px"><button class="primary" data-cs="pull">⬇ Download the coach (${PULL_MODEL})</button> <span class="muted" id="csMsg"></span></div>
      <div class="bar" id="csBar" hidden><div style="width:0%"></div></div>${toClaude}`);
    if (S.localModel && !m.models.includes(S.localModel)) return show(`<h2>💬 Check the coach's model</h2><p style="margin:0">The model chosen in Settings (${esc(S.localModel)}) isn't in Ollama any more. Pick another in <a href="#" data-goto="settings">Settings → Coach AI</a>, or leave it empty to use the first one found.</p>`);
    show("");
  }
  window.desktop?.onCoachPull?.(ev => {
    const bar = $c("#csBar"), msg = $c("#csMsg"); if (!bar) return;
    bar.hidden = false;
    if (ev.percent != null) bar.firstElementChild.style.width = ev.percent + "%";
    msg.textContent = ev.status === "success" ? "Done ✓" : (ev.percent != null ? `${ev.percent}%` : "") + (/pulling/.test(ev.status) ? " downloading…" : ev.status ? " " + ev.status : "");
  });
  $c("#coachSetup").addEventListener("click", async ev => {
    const b = ev.target.closest("[data-cs]"); if (!b) return;
    if (b.dataset.cs === "check") { b.disabled = true; await coachCheck(true); return; }
    if (b.dataset.cs === "pull") {
      b.disabled = true; pulling = true; $c("#csMsg").textContent = "Starting…";
      const r = await window.desktop.coachPull({ url: DATA.settings.localUrl, model: PULL_MODEL });
      pulling = false;
      if (!r.ok) { $c("#csMsg").textContent = r.message; b.disabled = false; return; }
      try { DATA = await api("PUT", "/api/settings", { localModel: PULL_MODEL }); } catch {}
      toast("Your coach is ready. Ask it anything!", 4000);
      coachCheck(true);
    }
  });

  window.renderCoach = () => { if (!root.hidden) {
    coachCheck();
    warmVoice();
    const local = DATA.settings.coachEngine === "local";
    $c("#coachHint").innerHTML = local
      ? `The coach uses the free local AI set in <a href="#" data-goto="settings">Settings</a> (${esc(DATA.settings.localModel || "first model found")}); your data stays on your computer or network. Small local models can get numbers wrong, so double-check important ones. It's not medical advice: for health questions, ask your doctor or your coach.`
      : `The coach is Claude (by Anthropic). Each question sends a short summary of your data to Anthropic and costs about 2–4 US cents on your Anthropic account. You can switch to a free local AI in <a href="#" data-goto="settings">Settings</a>. It's not medical advice: for health questions, ask your doctor or your coach.`;
    const both = () => { tips(); renderWeek(); };
    NUTRITION.loadFoods().then(both, both); if (!$c("#chat").children.length) drawChat(); } };
  drawChat();
})();
