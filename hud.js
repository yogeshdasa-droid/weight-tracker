// 🎮 The game screen (2026-12-19, the user chose "Juego (HUD)" for a whole new look): Today is your route's map, big, with
// everyone walking on it, and a game-style HUD on top: level and points, rings for steps and the streak, today's weight,
// the next stop, and big buttons. The rest of Today (At a glance…) stays underneath as before.
// The tab bar becomes a dock at the bottom (CSS in index.html, #tabs). Viewing another person's day shows the old tiles.
// Uses: DATA, esc, fmt, dailyValues, quickAdd, showTab, WALK, TREADMILL, ROUTEMAP, COOP, STREAK, EXERCISE, ACH_LEVEL.
(() => {
  const tr = s => window.tr ? window.tr(s) : s;
  const say = (s, ...v) => { let t = tr(s); for (const x of v) t = t.replace("{}", x); return t; };
  const iso = d => d.toLocaleDateString("en-CA");
  const loc = () => window.LANG === "es" ? "es-ES" : "en-GB";
  const n0 = v => Math.round(v || 0).toLocaleString(loc());
  const n1 = v => (+v || 0).toLocaleString(loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const css = document.createElement("style");
  css.textContent = `
  #tab-today.hud-on > .td-hello, #tab-today.hud-on > .td-who, #tab-today.hud-on > .td-todo, #tab-today.hud-on .td-tiles, #tab-today.hud-on > .td-route { display: none; }
  .hud { position: relative; isolation: isolate; z-index: 0; height: clamp(520px, calc(100vh - 230px), 860px); border-radius: 26px; overflow: hidden; margin-bottom: 18px;
    border: 1px solid var(--border); box-shadow: var(--shadow); background: linear-gradient(160deg, var(--hdr-1), var(--hdr-2)); }
  .hud-map { position: absolute; inset: 0; }
  .hud-map .leaflet-top { display: none; }
  .hud-map .leaflet-top.leaflet-right { display: block; top: 74px; }   /* 🗺️ the map style button (satellite, topo, streets…) */
  .hud-map .leaflet-top.leaflet-right .leaflet-control:not(.leaflet-control-layers) { display: none; }
  .hq-ov { position: fixed; inset: 0; z-index: 3000; background: rgba(0,0,0,.45); display: grid; place-items: center; backdrop-filter: blur(2px); }
  .hq { background: var(--surface-1); border: 1px solid var(--border); border-radius: 24px; padding: 22px 24px 18px; width: 320px; box-shadow: 0 20px 60px rgba(0,0,0,.5); text-align: center; }
  .hq h3 { margin: 0 0 4px; font-size: 20px; }
  .hq .muted { margin: 0 0 14px; }
  .hq input[name=v] { width: 100% !important; font-size: 34px; font-weight: 800; text-align: center; padding: 10px; border-radius: 16px; font-variant-numeric: tabular-nums; }
  .hq-date { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 6px 0 2px; font-weight: 600; }
  .hq-date input { font-size: 15px; padding: 4px 8px; border-radius: 10px; } .hq-date[hidden], .hq-mode label[hidden] { display: none; } .hq-date input[type=checkbox] { width: 18px; height: 18px; padding: 0; } .hq-date input[type=number] { width: 90px; } .hq-mode { flex-wrap: wrap; }
  .hq-bp { display: flex; align-items: center; gap: 8px; } .hq-bp b { font-size: 30px; color: var(--text-secondary); }
  .hq-bp input { flex: 1; min-width: 0; width: 100%; font-size: 34px; font-weight: 800; text-align: center; padding: 10px; border-radius: 16px; font-variant-numeric: tabular-nums; }
  .hq .row { justify-content: center; margin-top: 14px; }
  .hq-who { display: flex; justify-content: center; gap: 8px; margin: 10px 0 6px; flex-wrap: wrap; }
  .hq-who button { display: flex; align-items: center; gap: 6px; padding: 4px 12px 4px 4px; font-weight: 700; }
  .hq-who button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
  .hq-who .av { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); overflow: hidden; font-size: 16px; }
  .hq-who .av img { width: 100%; height: 100%; object-fit: cover; }
  .hq-mode { display: flex; justify-content: center; gap: 8px; margin-top: 8px; } .hq-mode[hidden] { display: none; }
  .hq-mode label { display: flex; align-items: center; gap: 5px; padding: 5px 11px; border: 1px solid var(--border); border-radius: 99px; background: var(--surface-2); font-size: 13.5px; font-weight: 650; cursor: pointer; }
  .hq-mode label:has(input:checked) { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
  .hq p.hq-sum { margin: 8px 0 0; min-height: 1.3em; font-variant-numeric: tabular-nums; }
  .hq .row button { min-width: 110px; }
  .hud-map .rm-tip { font-size: 11px; }
  .hud-fallback { position: absolute; inset: 0; display: grid; place-items: center; padding: 0 60px; }
  .hud-fallback .td-trail { width: 100%; }
  .hud-g { position: absolute; z-index: 800; background: color-mix(in srgb, var(--surface-1) 84%, transparent); backdrop-filter: blur(10px);
    border: 1px solid color-mix(in srgb, var(--border) 80%, transparent); border-radius: 20px; box-shadow: 0 8px 26px rgba(0,0,0,.28); padding: 12px 16px; }
  .hud-lv { top: 14px; left: 14px; display: flex; align-items: center; gap: 12px; cursor: pointer; min-width: 250px; }
  .hud-lv .lv { width: 52px; height: 52px; border-radius: 16px; background: linear-gradient(135deg, var(--accent-2), var(--accent)); color: #fff; display: grid; place-items: center; font-weight: 850; font-size: 22px; line-height: 1; text-align: center; box-shadow: inset 0 -3px 0 rgba(0,0,0,.2); }
  .hud-lv .lv small { display: block; font-size: 9.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; opacity: .9; }
  .hud-lv .xp { height: 9px; border-radius: 99px; background: color-mix(in srgb, var(--text-secondary) 25%, transparent); overflow: hidden; margin: 5px 0 3px; }
  .hud-lv .xp i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--accent-2), var(--accent)); }
  .hud-lv b { font-size: 15px; }
  .hud-who { top: 14px; right: 14px; display: flex; align-items: center; gap: 6px; padding: 8px; }
  .hud-who button { padding: 4px 12px 4px 4px; display: flex; align-items: center; gap: 6px; font-weight: 650; font-size: 13.5px; }
  .hud-who button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
  .hud-who .av { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); overflow: hidden; font-size: 15px; }
  .hud-who .av img { width: 100%; height: 100%; object-fit: cover; }
  .hud-todo { top: 84px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; padding: 0; background: none; border: none; box-shadow: none; backdrop-filter: none; }
  .hud-todo button { background: color-mix(in srgb, var(--accent-2) 92%, transparent); border-color: transparent; color: #fff; font-weight: 700; box-shadow: 0 6px 18px rgba(0,0,0,.25); }
  .hud-ring { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 14px 16px 12px; cursor: pointer; text-align: center; }
  .hud-ring svg { display: block; }
  .hud-ring .big { font-size: 22px; font-weight: 850; font-variant-numeric: tabular-nums; line-height: 1; }
  .hud-ring .lbl { font-size: 12px; color: var(--text-secondary); font-weight: 600; }
  .hud-streak { right: 14px; top: 50%; transform: translateY(-50%); }
  .hud-next { left: 50%; bottom: 30px; transform: translateX(-50%); text-align: center; cursor: pointer; max-width: 40%; }
  .hud-next .rt { font-size: 12.5px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .hud-next .stop { font-size: 18px; font-weight: 800; }
  .hud-next .bar { margin-top: 6px; }
  .hud-act { right: 14px; bottom: 30px; display: grid; grid-template-columns: repeat(2, auto); gap: 8px; padding: 10px; }
  .hud-act button { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 12px; border-radius: 16px; font-size: 12px; font-weight: 700; min-width: 78px; }
  .hud-act button i { font-style: normal; font-size: 22px; }
  .hud-act button.go { background: var(--accent); border-color: var(--accent); color: #fff; }
  .hud-over > .hud-g { cursor: grab; user-select: none; touch-action: none; }
  .hud-over > .hud-g.dragging { cursor: grabbing; opacity: .92; box-shadow: 0 16px 40px rgba(0,0,0,.4); z-index: 900; }
  .hud-g > .hud-min { position: absolute; top: 6px; right: 6px; width: 22px !important; min-width: 0 !important; height: 22px; padding: 0 !important; border-radius: 50% !important; font-size: 14px !important; line-height: 1; font-weight: 800; box-shadow: none; border: 1px solid var(--border);
    display: grid; place-items: center; opacity: 0; transition: opacity .15s; background: var(--surface-2); color: var(--text-primary); z-index: 2; }
  .hud-g:hover > .hud-min, .hud-g.mini > .hud-min, .hud-min:focus-visible { opacity: 1; }
  .hud-m { display: none; }
  .hud-g.mini { min-width: 0 !important; padding: 9px 36px 9px 14px !important; display: block !important; cursor: pointer; }
  .hud-g.mini > :not(.hud-m):not(.hud-min) { display: none !important; }
  .hud-g.mini > .hud-m { display: block; font-weight: 800; font-size: 17px; white-space: nowrap; }
  .hud-g.mini > .hud-min { top: 50%; transform: translateY(-50%); }
  .hud-wk { top: 14px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 14px; padding: 8px 16px; cursor: pointer; white-space: nowrap; }
  .hud-wk .k { font-size: 12px; color: var(--text-secondary); font-weight: 700; line-height: 1.2; }
  .hud-wk .s { display: flex; flex-direction: column; align-items: center; line-height: 1.15; }
  .hud-wk .s b { font-size: 16px; font-variant-numeric: tabular-nums; }
  .hud-wk .s span { font-size: 11.5px; color: var(--text-secondary); }
  .hud-wk .good { color: var(--goal); font-weight: 700; } .hud-wk .bad { color: var(--accent-2); font-weight: 700; }
  @media (max-width: 1100px) { .hud-wk { display: none; } }
  .hud-reset { position: absolute; z-index: 850; left: 50%; bottom: 4px; transform: translateX(-50%); font-size: 12px; padding: 4px 12px;
    background: color-mix(in srgb, var(--surface-1) 84%, transparent); backdrop-filter: blur(8px); }
  .hud-ww { left: 14px; top: 150px; width: 270px; padding: 10px 14px; cursor: pointer; }
  .hud-ww .ww-t { font-weight: 800; font-size: 14px; margin-bottom: 4px; }
  .hud-ww .ww-r { display: flex; gap: 10px; align-items: center; padding: 6px 0; border-top: 1px solid color-mix(in srgb, var(--border) 70%, transparent); }
  .hud-ww .ww-t + .ww-r { border-top: 0; }
  .hud-ww .ww-a { flex: none; width: 34px; height: 34px; border-radius: 50%; border: 2px solid; display: grid; place-items: center; overflow: hidden; background: var(--surface-2); font-size: 18px; }
  .hud-ww .ww-a img { width: 100%; height: 100%; object-fit: cover; }
  .hud-ww b { font-size: 13.5px; } .hud-ww .ww-k { font-size: 12px; font-weight: 700; color: var(--accent); }
  .hud-ww .ww-s { font-size: 11.5px; color: var(--text-secondary); line-height: 1.3; }
  @media (max-height: 700px) { .hud-ww { display: none; } }
  .hud-refresh { position: absolute; z-index: 850; left: 14px; bottom: 30px; font-size: 13px; font-weight: 700; padding: 6px 14px;
    background: color-mix(in srgb, var(--surface-1) 84%, transparent); backdrop-filter: blur(8px); box-shadow: 0 6px 18px rgba(0,0,0,.25); }
  .hud-3d { bottom: 72px; }
  .hud-refresh[disabled] i { display: inline-block; animation: hudspin 1s linear infinite; }
  @keyframes hudspin { to { transform: rotate(360deg); } }
  .hud-fold > h2 { cursor: pointer; margin: 0; } .hud-fold > h2::after { content: " ▾"; color: var(--text-secondary); font-size: 14px; }
  .hud-fold.shut > h2::after { content: " ▸"; } .hud-fold:not(.shut) > h2 { margin-bottom: 12px; }
  .hud-fold.shut > :not(h2) { display: none !important; }
  @media (max-width: 900px) { .hud-next { display: none; } }
  `;
  document.head.appendChild(css);

  let hud = null, lastKey = "";
  const MINI = {};   // what a minimised panel shows, by panel
  // ✋ panels can be dragged anywhere on the map and minimised (the user asked 2026-12-19); kept per person
  const POS = () => { try { return JSON.parse(localStorage.getItem("hudPos") || "{}"); } catch { return {}; } };
  const MIN = () => { try { return JSON.parse(localStorage.getItem("hudMini") || "[]"); } catch { return []; } };
  const keyOf = el => (el.className.match(/hud-(lv|who|wk|steps|streak|w|next|act|todo|ww)\b/) || [])[1];
  const mapFocusKeep = () => localStorage.getItem("mapFocus");

  function ring(p, color, inner) {
    const r = 46, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, p || 0));
    return `<svg width="116" height="116" viewBox="0 0 116 116" aria-hidden="true"><circle cx="58" cy="58" r="${r}" fill="none" stroke="color-mix(in srgb, var(--text-secondary) 22%, transparent)" stroke-width="11"/>
      <circle cx="58" cy="58" r="${r}" fill="none" stroke="${color}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 58 58)"/>
      <text x="58" y="66" text-anchor="middle" font-size="26">${inner}</text></svg>`;
  }

  function overlay(root) {
    const S = DATA.settings, today = iso(new Date());
    // level and points
    const L = window.ACH_LEVEL?.() || { level: 1, pts: 0, lo: 0, hi: 20 };
    MINI.lv = `⭐ ${L.level}`; MINI.who = "👥"; MINI.act = "⚡";
    const hello = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 18 ? "Good afternoon" : "Good evening";
    const first = (S.name || "").trim().split(/\s+/)[0];
    let h = `<div class="hud-g hud-lv" data-go="achievements"><div class="lv"><span><small>${esc(tr("Level"))}</small>${L.level}</span></div>
      <div style="flex:1"><b>${esc(tr(hello))}${first ? ", " + esc(first) : ""}!</b><div class="xp"><i style="width:${Math.round((L.pts - L.lo) / Math.max(1, L.hi - L.lo) * 100)}%"></i></div>
      <span class="muted" style="font-size:12px">${esc(say("{} points · {} to level {}", n0(L.pts), n0(L.hi - L.pts), L.level + 1))}</span></div></div>`;
    // people on this PC: switch whose day is shown (the old tiles show for someone else)
    const people = (window.PEOPLE || []).filter(p => p.name);
    if (people.length > 1) h += `<div class="hud-g hud-who">${people.map(p => {
      const me = p.id === window.PROFILE_ID;
      return `<button data-view="${me ? "" : esc(p.id)}" class="${me ? "on" : ""}"><span class="av">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(p.icon || "🚶")}</span>${esc((p.name || "").trim().split(/\s+/)[0])}</button>`;
    }).join("")}</div>`;
    // 📅 this week next to the same days of last week: steps, exercise sessions, weight (weekly average)
    {
      const DAY = 864e5, d0 = new Date(today + "T12:00"), n = (d0.getDay() + 6) % 7 + 1;   // days of this week so far, Monday = 1
      const mon = iso(new Date(d0 - (n - 1) * DAY)), lastMon = iso(new Date(d0 - (n + 6) * DAY)), lastEnd = iso(new Date(d0 - 7 * DAY));
      const inWk = (dt, a, b) => dt >= a && dt <= b;
      const A = WALK.activity(DATA), W = DATA.workouts || [], DV = dailyValues();
      const st = A.filter(a => inWk(a.date, mon, today)).reduce((t, a) => t + (a.steps || 0), 0), st0 = A.filter(a => inWk(a.date, lastMon, lastEnd)).reduce((t, a) => t + (a.steps || 0), 0);
      const ex = W.filter(w => inWk(w.date, mon, today)).length, ex0 = W.filter(w => inWk(w.date, lastMon, lastEnd)).length;
      const avg = L => L.length ? L.reduce((t, e) => t + e.weight, 0) / L.length : null;
      const w1 = avg(DV.filter(e => inWk(e.date, mon, today))), w0 = avg(DV.filter(e => inWk(e.date, lastMon, iso(new Date(new Date(mon + "T12:00") - DAY)))));
      const pct = st0 ? Math.round((st - st0) / st0 * 100) : null, dw = w1 != null && w0 != null ? w1 - w0 : null;
      MINI.wk = `📅 ${n0(st)}`;
      h += `<div class="hud-g hud-wk" data-go="activity:steps" title="${esc(tr("This week so far, next to the same days of last week (weight: this week's average against last week's)"))}">
        <div class="k">📅 ${esc(tr("This week"))}<br><span style="font-weight:500">${esc(tr("vs last week"))}</span></div>
        <div class="s"><b>👟 ${n0(st)}</b><span>${pct == null ? esc(tr("steps")) : `<span class="${pct >= 0 ? "good" : "bad"}">${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct)}%</span>`}</span></div>
        <div class="s"><b>💪 ${ex}</b><span>${ex === ex0 ? esc(tr("same")) : `<span class="${ex > ex0 ? "good" : "bad"}">${ex > ex0 ? "▲" : "▼"} ${Math.abs(ex - ex0)}</span>`}</span></div>
        ${w1 != null ? `<div class="s"><b>⚖️ ${fmt(w1, 1)}</b><span>${dw == null ? esc(tr("average")) : `<span class="${dw <= 0 ? "good" : "bad"}">${dw <= 0 ? "▼" : "▲"} ${n1(Math.abs(dw))} kg</span>`}</span></div>` : ""}</div>`;
    }
    // to-dos from the old Today, as chips
    const todo = [...root.querySelectorAll(".td-todo [data-do]")].map(b => `<button data-do="${b.dataset.do}">${b.dataset.do === "measure" ? "📏 " + esc(tr("Measure your waist")) : "📲 " + esc(tr("Import your steps"))}</button>`);
    if (todo.length) h += `<div class="hud-g hud-todo">${todo.join("")}</div>`;
    // (the 👟 steps ring and the ⚖️ weight panel were taken out 2026-12-21, the user asked: the Weigh in / Steps buttons do the same)
    // streak ring (a week of active days fills it)
    if (window.STREAK) {
      const K = STREAK.kind(STREAK.activeDays(DATA));
      MINI.streak = `🔥 ${K.cur}`;
      h += `<div class="hud-g hud-ring hud-streak" data-go="activity:exercise">${ring(Math.min(1, K.cur / 7), "var(--accent-2)", "🔥")}
        <div class="big">${K.cur}</div><div class="lbl">${esc(tr(K.cur === 1 ? "day in a row" : "days in a row"))}${K.doneToday ? " ✓" : ""}</div></div>`;
    }
    const tw = dailyValues().find(e => e.date === today);   // weighed in today: the Weigh in button stops glowing
    // the next stop
    const R = window.TREADMILL;
    if (R) {
      const w = R.where(R.currentId(), R.kmOn(R.currentId()));
      MINI.next = w.done ? "🏅" : `📍 ${n1(w.toNext)} km`;
      const steps = R.source() === "steps" ? Math.round(w.toNext * 1000 / (WALK.strideM(DATA) || 0.75)) : null;
      h += `<div class="hud-g hud-next" data-go="activity:steps"><div class="rt">🗺️ ${esc(w.r.name)} · ${esc(say("{} of {} km", n1(w.km), n1(w.len)))}</div>
        <div class="stop">${w.done ? "🏅 " + esc(tr("Route complete!")) : `📍 ${esc(w.next[0])} · ${n1(w.toNext)} km`}</div>
        ${!w.done && steps ? `<div class="muted" style="font-size:12px">${esc(say("about {} steps", n0(steps)))}</div>` : ""}
        <div class="bar"><div style="width:${Math.min(100, w.km / w.len * 100)}%"></div></div></div>`;
      // 🧭 who's where (the user liked K-Fitness's list): everyone on this route, furthest first, between which stops,
      // how far ahead or behind you, steps today
      const pals = window.COOP?.onRoute?.(w.r) || [];
      if (pals.length) {
        const len = w.len, F = window.COOP?.friends?.() || [], day = iso(new Date());
        const place = km => { const S = w.r.stops, at = S.find(([, k]) => Math.abs(k - km) < 0.15), prev = [...S].reverse().find(([, k]) => k <= km), nx = S.find(([, k]) => k > km);
          return km >= len - 0.01 ? tr("At the finish") : at ? say("At {}", at[0]) : prev && nx ? say("Between {} and {}", prev[0], nx[0]) : ""; };
        const me = { me: true, name: tr("You"), km: w.km, icon: DATA.settings.walkerIcon || "🚶", photo: DATA.settings.walkerPhoto || "", color: "var(--accent)",
          steps: WALK.activity(DATA).find(a => a.date === day)?.steps || 0 };
        const all = [me, ...pals.map(p => { const f = F.find(x => x.id === p.id); return { ...p, steps: f?.todayDate === day ? f.todaySteps || 0 : 0 }; })]
          .map(p => ({ ...p, km: Math.min(p.km, len) })).sort((a, b) => b.km - a.km);
        const lead = all[0];
        MINI.ww = `🧭 ${lead.me ? tr("You lead") : say("{} leads", lead.name)}`;
        h += `<div class="hud-g hud-ww" data-go="activity:steps"><div class="ww-t">🧭 ${esc(tr("Who's where"))}</div>${all.map(p => {
          const d = p.km - Math.min(w.km, len);
          const bits = [place(p.km), p.me ? "" : !WALK.gapTxt(d) ? tr("level with you") : say(d > 0 ? "{} ahead" : "{} behind", WALK.gapTxt(d)), p.steps ? say("{} steps today", n0(p.steps)) : ""].filter(Boolean);
          return `<div class="ww-r"><span class="ww-a" style="border-color:${p.color}">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(p.icon || "🚶")}</span>
            <div><b data-notr>${esc(p.name)}</b> <span class="ww-k">${p.km.toFixed(2)} km</span><div class="ww-s">${bits.map(esc).join(" · ")}</div></div></div>`;
        }).join("")}</div>`;
      }
    }
    // big buttons
    h += `<div class="hud-g hud-act">
      <button class="${tw ? "" : "go"}" data-quick="weight"><i>⚖️</i>${esc(tr("Weigh in"))}</button>
      <button data-quick="steps"><i>👟</i>${esc(tr("Steps"))}</button>
      <button data-add="exercise"><i>💪</i>${esc(tr("Exercise"))}</button>
      <button data-quick="pressure"><i>❤️</i>${esc(tr("Pressure"))}</button></div>`;
    return h;
  }

  // everyone walks from where this map last showed them (memo "hud"), slowly, like your own walker.
  // today: 🔄 Refresh, everyone walks today's part again, from where they were this morning
  async function drawMap({ today = false } = {}) {
    const R = window.TREADMILL, el = hud?.querySelector(".hud-map");
    if (!R || !el) return;
    const w = R.where(R.currentId(), R.kmOn(R.currentId()));
    let pals = window.COOP?.onRoute?.(w.r) || [];
    const key = JSON.stringify([w.r.id, +w.km.toFixed(2), pals.map(p => [p.id, +(+p.km).toFixed(2), p.photo ? 1 : 0, p.icon]), DATA.settings.walkerIcon, DATA.settings.walkerPhoto ? 1 : 0]);
    if (!today && key === lastKey && el.querySelector(".leaflet-container, .hud-fallback, .leaflet-pane")) { window.dispatchEvent(new Event("resize")); return; }
    lastKey = key;
    let from;
    if (today) {
      const d = iso(new Date()), a = (DATA.activity || []).find(x => x.date === d);
      from = Math.max(0, w.km - (R.source() === "steps" && a?.steps ? WALK.dayKm(a, DATA) || 0 : 0));
      const F = window.COOP?.friends?.() || [];
      pals = pals.map(p => { const t = F.find(f => f.id === p.id)?.days?.find(x => x.date === d); return { ...p, from: Math.max(0, p.km - (+t?.km || 0)) }; });
    }
    try {
      if (!window.ROUTEMAP || !(await ROUTEMAP.has(w.r.id)) && !w.r.geo) throw new Error("no map");
      el.querySelector(".hud-fallback")?.remove();
      await ROUTEMAP.draw(el, w.r, w.km, { from, pals, force: today, memo: "hud", icon: DATA.settings.walkerIcon || "🚶", photo: DATA.settings.walkerPhoto || "" });
      const keep = mapFocusKeep();
      setTimeout(() => { ROUTEMAP.focus(el, "us"); if (keep == null) localStorage.removeItem("mapFocus"); else localStorage.setItem("mapFocus", keep); }, 300);
    } catch {
      // no map for this route (or no internet): the trail on its own
      const pct = Math.max(0, Math.min(100, w.km / w.len * 100));
      el.innerHTML = `<div class="hud-fallback"><div class="td-trail"><i style="width:${pct}%"></i><span class="td-tw" style="left:${pct}%">${esc(DATA.settings.walkerIcon || "🚶")}</span><b>${esc(w.r.end || "🏁")}</b></div></div>`;
    }
  }

  document.addEventListener("click", ev => {
    const h = ev.target.closest(".hud-fold > h2"); if (!h) return;
    ev.stopPropagation();
    const g = h.parentElement, shut = !g.classList.toggle("shut");
    localStorage.setItem("glanceOpen", shut ? "1" : "0");
  }, true);
  // put each panel where it was left, minimised or not, and give it its – / + button
  function layout() {
    const pos = POS(), mini = new Set(MIN());
    for (const el of hud.querySelectorAll(".hud-over > .hud-g")) {
      const k = keyOf(el); if (!k) continue;
      el.dataset.p = k;
      el.querySelectorAll(":scope > .hud-m, :scope > .hud-min").forEach(x => x.remove());
      if (k !== "todo") {
        el.insertAdjacentHTML("afterbegin", `<span class="hud-m">${esc(MINI[k] || "•")}</span>`);
        el.insertAdjacentHTML("beforeend", `<button class="hud-min" data-hud-min title="${esc(tr(mini.has(k) ? "Expand" : "Minimise"))}" aria-label="${esc(tr(mini.has(k) ? "Expand" : "Minimise"))}">${mini.has(k) ? "+" : "–"}</button>`);
        el.classList.toggle("mini", mini.has(k));
      }
      const p = pos[k];
      if (p) Object.assign(el.style, { left: (p[0] * 100).toFixed(2) + "%", top: (p[1] * 100).toFixed(2) + "%", right: "auto", bottom: "auto", transform: "none" });
    }
    const custom = Object.keys(pos).length || mini.size;
    hud.querySelector(".hud-reset")?.remove();
    if (custom) hud.querySelector(".hud-over").insertAdjacentHTML("beforeend", `<button class="hud-reset" data-hud-reset title="${esc(tr("Put the panels back where they were"))}">↺ ${esc(tr("Reset layout"))}</button>`);
  }
  let drag = null, dragged = false;
  document.addEventListener("pointerdown", ev => {
    const el = ev.target.closest(".hud-over > .hud-g"); if (!el || ev.button !== 0 || ev.target.closest("button, a, input")) return;
    const box = hud.getBoundingClientRect(), r = el.getBoundingClientRect();
    drag = { el, box, dx: ev.clientX - r.left, dy: ev.clientY - r.top, x0: ev.clientX, y0: ev.clientY, on: false };
  });
  document.addEventListener("pointermove", ev => {
    if (!drag) return;
    if (!drag.on && Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < 6) return;
    drag.on = true; drag.el.classList.add("dragging");
    const { el, box } = drag, w = el.offsetWidth, h = el.offsetHeight;
    const x = Math.max(0, Math.min(box.width - w, ev.clientX - box.left - drag.dx)), y = Math.max(0, Math.min(box.height - h, ev.clientY - box.top - drag.dy));
    Object.assign(el.style, { left: x + "px", top: y + "px", right: "auto", bottom: "auto", transform: "none" });
  });
  document.addEventListener("pointerup", () => {
    if (!drag) return;
    const { el, box, on } = drag; drag = null;
    if (!on) return;
    el.classList.remove("dragging"); dragged = true; setTimeout(() => dragged = false, 0);
    const pos = POS(); pos[el.dataset.p] = [el.offsetLeft / box.width, el.offsetTop / box.height];
    localStorage.setItem("hudPos", JSON.stringify(pos));
    layout();   // the reset button shows up
  });
  document.addEventListener("click", ev => {
    if (dragged && ev.target.closest(".hud")) { ev.stopPropagation(); ev.preventDefault(); return; }   // a drag is not a click
    const m = ev.target.closest("[data-hud-min]");
    if (m) {
      ev.stopPropagation();
      const k = m.closest(".hud-g").dataset.p, mini = new Set(MIN());
      mini.has(k) ? mini.delete(k) : mini.add(k);
      localStorage.setItem("hudMini", JSON.stringify([...mini]));
      return layout();
    }
    const mini = ev.target.closest(".hud-g.mini");
    if (mini && !ev.target.closest("button")) { ev.stopPropagation(); mini.querySelector("[data-hud-min]")?.click(); return; }   // a click on a small one opens it
    const rf = ev.target.closest("[data-hud-refresh]");
    if (rf) {   // 🔄 fresh data (steps typed for someone else, the others' news), then everyone walks today's part again
      ev.stopPropagation(); if (rf.disabled) return;
      rf.disabled = true;
      (async () => {
        try { await refresh(); await window.COOP?.sync?.({ force: true }); await drawMap({ today: true }); }
        catch (e) { toast(e.message); }
        finally { const b = hud?.querySelector("[data-hud-refresh]"); if (b) b.disabled = false; }
      })();
      return;
    }
    if (ev.target.closest("[data-hud-reset]")) {
      ev.stopPropagation(); localStorage.removeItem("hudPos"); localStorage.removeItem("hudMini");
      window.renderToday?.();
    }
  }, true);
  // ⚡ quick boxes: the shoe and the weight open a small window to type one number, without leaving the screen
  // ❤️ blood pressure (2026-12-21, the user asked): top and bottom number and the pulse, one a day, for whoever's profile is open
  function pressure() {
    const now = iso(new Date());
    const ov = document.createElement("div");
    ov.className = "hq-ov";
    ov.innerHTML = `<form class="hq" autocomplete="off"><h3>❤️ ${esc(tr("Blood pressure"))}</h3>
      <label class="hq-date">${esc(tr("Date"))} <input type="date" name="d" value="${now}" max="${now}" required></label>
      <p class="muted"></p>
      <div class="hq-bp"><input name="sys" inputmode="numeric" placeholder="120" aria-label="Top number (systolic)"><b>/</b><input name="dia" inputmode="numeric" placeholder="80" aria-label="Bottom number (diastolic)"></div>
      <label class="hq-date">${esc(tr("Pulse"))} <input name="pulse" inputmode="numeric" placeholder="bpm" style="width:80px" aria-label="Pulse (beats a minute)"></label>
      <div class="row"><button type="button" data-hq-x>${esc(tr("Cancel"))}</button><button class="primary" type="submit">${esc(tr("Save"))}</button></div></form>`;
    document.body.appendChild(ov);
    const f = ov.querySelector("form"), close = () => ov.remove();
    const show = () => {
      const x = (DATA.pressure || []).find(p => p.date === f.d.value), last = (DATA.pressure || []).slice(-1)[0];
      f.querySelector(".muted").textContent = x ? say("That day: {} (saving replaces it)", `${x.sys}/${x.dia}${x.pulse ? ` · ${x.pulse} bpm` : ""}`) : last ? say("Last time: {}", `${last.sys}/${last.dia}${last.pulse ? ` · ${last.pulse} bpm` : ""}`) : "";
      f.sys.value = x?.sys ?? ""; f.dia.value = x?.dia ?? ""; f.pulse.value = x?.pulse ?? "";
      setTimeout(() => f.sys.focus(), 30);
    };
    show();
    f.d.addEventListener("change", () => { if (f.d.value && f.d.value <= now) show(); });
    ov.addEventListener("click", ev => { if (ev.target === ov || ev.target.closest("[data-hq-x]")) close(); });
    ov.addEventListener("keydown", ev => { if (ev.key === "Escape") close(); });
    f.addEventListener("submit", async ev => {
      ev.preventDefault();
      const time = f.d.value === now ? new Date().toTimeString().slice(0, 5) : "";
      try {
        await refresh(await api("PUT", "/api/pressure/" + f.d.value, { sys: f.sys.value.trim(), dia: f.dia.value.trim(), pulse: f.pulse.value.trim(), time }));
        toast(say("Saved: {} ✓", `${f.sys.value.trim()}/${f.dia.value.trim()}`));
        close(); window.COOP?.sync?.();
      } catch (err) { toast(err.message); }
    });
  }
  function quick(kind) {
    if (kind === "pressure") return pressure();
    const isW = kind === "weight";
    let today = iso(new Date());   // the day being typed for: today, or one before
    const now = today;
    const people = (window.PEOPLE || []).filter(p => p.name);
    let who = window.PROFILE_ID, D = DATA;   // whose data the window is for: me, or another person on this PC
    const first = p => esc((p.name || "").trim().split(/\s+/)[0]);
    const ov = document.createElement("div");
    ov.className = "hq-ov";
    ov.innerHTML = `<form class="hq" autocomplete="off"><h3>${isW ? "⚖️ " + esc(tr("Your weight")) : "👟 " + esc(tr("Steps"))}</h3>
      ${people.length > 1 ? `<div class="hq-who" role="radiogroup">${people.map(p => `<button type="button" role="radio" data-hq-who="${esc(p.id)}"><span class="av">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(p.icon || "🚶")}</span>${first(p)}</button>`).join("")}</div>` : ""}
      <label class="hq-date">${esc(tr("Date"))} <input type="date" name="d" value="${now}" max="${now}" required></label>
      <p class="muted"></p>
      <input name="v" inputmode="decimal" aria-label="${esc(isW ? tr("Weight (kg)") : tr("Steps"))}">
      ${isW ? "" : `<label class="hq-date" title="Brisk walking takes longer steps (75.5 cm where casual is 68.5)">Pace <select name="pace"><option value="casual">🚶 Casual</option><option value="brisk">🏃 Brisk</option></select></label>
      <label class="hq-date hq-walk" title="For the badges of a single walk: 30 minutes, an hour, 3 km, 5 km…"><input type="checkbox" name="walk"> 🚶 One walk, without stopping</label>
      <label class="hq-date" data-wmin hidden>Minutes <input type="number" name="wmin" min="1" max="1440" step="1"></label>
      <label class="hq-date" data-wkm hidden title="As your phone or watch measured it; empty: worked out from the steps">Km <input name="wkm" inputmode="decimal" size="7"></label>
      <div class="hq-mode" role="radiogroup" aria-label="This day already has steps" hidden><label><input type="radio" name="mode" value="add"> ➕ Add to it</label><label><input type="radio" name="mode" value="set"> ✏️ Replace it</label><label data-in hidden><input type="radio" name="mode" value="in"> 🚶 Already in it</label></div>
      <p class="muted hq-sum" aria-live="polite"></p>`}
      <div class="row"><button type="button" data-hq-x>${esc(tr("Cancel"))}</button><button class="primary" type="submit">${esc(tr("Save"))}</button></div></form>`;
    document.body.appendChild(ov);
    const f = ov.querySelector("form"), inp = f.v, close = () => ov.remove();
    // 👟 a day that already has steps: ➕ adds what's typed, at its own pace (at first), ✏️ replaces the whole day. It only replaced
    // before, so an evening's casual total wiped the morning's brisk walk (2026-12-22)
    const dayOf = d => (d.activity || []).find(x => x.date === today) || {};
    const typed = () => Math.round(String(inp.value).replace(/[\s.,]/g, "") * 1) || 0;
    const wkm = () => parseFloat(String(f.wkm.value).replace(",", ".")) || 0;
    const theWalk = d => WALK.oneWalk(typed(), f.pace.value === "brisk", +f.wmin.value || 0, d, wkm());
    // the day's km for the line under the boxes: the walks it has, and the one being typed
    // (the newest that fit in its steps, as putActivity in main.js keeps them)
    const withWalks = (x, d) => { let room = x.steps; return { ...x, walks: [...(f.walk.checked && typed() ? [theWalk(d)] : []), ...(dayOf(d).walks || []).slice().reverse()].filter(w => w.steps <= room && ((room -= w.steps), true)) }; };
    const newDay = d => { const a = dayOf(d), n = typed(), add = a.steps > 0 && f.mode.value === "add", br = f.pace.value === "brisk" ? n : 0;
      if (a.steps > 0 && f.mode.value === "in") { const x = { steps: a.steps, brisk: Math.max(a.brisk || 0, br) }; return { ...x, walkMin: WALK.dayMin(x, d) }; }   // the walk is part of the day: only marked
      const x = { steps: (add ? a.steps : 0) + n, brisk: (add ? a.brisk || 0 : 0) + br }; return { ...x, walkMin: WALK.dayMin(x, d) }; };
    const sum = () => { if (isW) return;
      f.querySelector("[data-wmin]").hidden = f.querySelector("[data-wkm]").hidden = f.querySelector("[data-in]").hidden = !f.walk.checked;
      if (!f.walk.checked && f.mode.value === "in") f.mode.value = "add";
      const t = typed(); const w0 = t ? WALK.oneWalk(t, f.pace.value === "brisk", 0, D, wkm()) : null; f.wmin.placeholder = w0?.minutes ?? ""; if (!wkm()) f.wkm.placeholder = w0 ? fmt(w0.km, 2) : "";
      const x = newDay(D), had = dayOf(D).steps > 0;
      f.querySelector(".hq-sum").textContent = typed() ? `${had && f.mode.value !== "set" ? "The day will have" : "The day:"} ${n0(x.steps)} steps${x.brisk && x.brisk < x.steps ? ` (${n0(x.brisk)} brisk)` : ""} · ${n1(WALK.dayKm(withWalks(x, D), D))} km${f.walk.checked ? ` · this walk ${n1(theWalk(D).km / theWalk(D).minutes * 60)} km/h` : ""}` : ""; };
    const fill = () => { const a = dayOf(D), add = a.steps > 0 && f.mode.value !== "set"; inp.value = !add && a.steps != null ? a.steps : ""; inp.placeholder = add ? "2000" : "8000"; sum(); };
    const show = () => {
      ov.querySelectorAll("[data-hq-who]").forEach(b => { const on = b.dataset.hqWho === who; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
      const a = dayOf(D), DV = dailyValues(D.entries || []), last = DV[DV.length - 1];
      f.querySelector(".muted").textContent = isW ? (last ? say("Last time: {} kg", fmt(last.weight, 1)) : "") : a.steps > 0 ? `${today === now ? "Today" : "That day"} has ${n0(a.steps)} steps${a.brisk ? ` (${n0(a.brisk)} brisk)` : ""}` : today === now ? "Today's steps so far" : "That day's steps";
      if (isW) { inp.placeholder = last ? fmt(last.weight, 1) : "70.0"; inp.value = ""; }
      else { f.querySelector(".hq-mode").hidden = !(a.steps > 0); f.mode.value = a.steps > 0 ? "add" : "set"; f.pace.value = "casual"; fill(); }
      setTimeout(() => { inp.focus(); inp.select(); }, 30);
    };
    show();
    f.addEventListener("input", ev => { if (["v", "wmin", "wkm"].includes(ev.target.name)) sum(); });
    f.addEventListener("change", ev => {
      if (ev.target.name === "pace" || ev.target.name === "walk") sum();
      if (ev.target.name === "mode" && f.walk.checked && f.mode.value !== "set") sum();   // a walk typed already: keep it
      else if (ev.target.name === "mode") { const a = dayOf(D); f.pace.value = f.mode.value === "set" && a.brisk >= a.steps / 2 ? "brisk" : "casual"; fill(); inp.focus(); inp.select(); }
    });
    ov.addEventListener("click", async ev => {
      if (ev.target === ov || ev.target.closest("[data-hq-x]")) return close();
      const b = ev.target.closest("[data-hq-who]"); if (!b) return;
      who = b.dataset.hqWho;
      D = who === window.PROFILE_ID ? DATA : await desktop.personData(who).catch(() => null) || DATA;
      show();
    });
    f.d.addEventListener("change", () => { if (f.d.value && f.d.value <= now) { today = f.d.value; show(); } });
    ov.addEventListener("keydown", ev => { if (ev.key === "Escape") close(); });
    f.addEventListener("submit", async ev => {
      ev.preventDefault();
      const mine = who === window.PROFILE_ID, name = first(people.find(p => p.id === who) || {});
      D = mine ? DATA : await desktop.personData(who).catch(() => null) || D;   // the phone may have added steps meanwhile
      const a = dayOf(D);
      const keep = { date: today, walkMin: a.walkMin ?? "", water: a.water ?? "", note: a.note || "" };
      try {
        if (isW) {
          const v = parseFloat(String(inp.value).replace(/\s/g, "").replace(",", "."));
          if (!(v >= 20 && v <= 400)) return inp.focus();
          const time = today === now ? new Date().toTimeString().slice(0, 5) : "08:00";
          if (mine) {
            if (typeof okToAdd === "function" && !okToAdd(today, time)) return;
            await refresh(await api("POST", "/api/entries", { date: today, time, weight: v, note: "" }));
          } else await desktop.personWeigh(who, { date: today, time, weight: v });
          toast(mine ? say("Saved: {} kg ✓", fmt(v, 1)) : say("Saved for {}: {} kg ✓", name, fmt(v, 1)));
        } else {
          const add = a.steps > 0 && f.mode.value === "add", day = newDay(D), n = day.steps;
          if (!/\d/.test(inp.value) || (add && typed() < 1) || !(n >= 0 && n <= 150000)) return inp.focus();
          const one = f.walk.checked, inIt = f.mode.value === "in";
          if (one && typed() < 1) return inp.focus();
          if (inIt && typed() > a.steps) return toast(`The day has ${n0(a.steps)} steps, fewer than this walk: choose ➕ Add to it`);
          if (one && wkm() && !WALK.kmFit(typed(), wkm())) return toast(`${fmt(wkm(), 2)} km don't fit ${n0(typed())} steps: check both`);
          if (one) day.walk = theWalk(D);
          if (add && typed() === a.steps && !confirm(`That day already has ${n0(a.steps)} steps. Add the same number again?`)) return;
          if (mine) await refresh(await api("PUT", "/api/activity/" + today, { ...keep, ...day }));
          else await desktop.personLogDay(who, today, { ...keep, ...day });   // km and time from the steps (their stride, 🏃 brisk or casual)
          toast((mine ? "" : `${name}: `) + (one ? `🚶 Walk saved: ${fmt(day.walk.km, 2)} km in ${day.walk.minutes} min, ${n1(day.walk.km / day.walk.minutes * 60)} km/h ✓` : add ? `Added ✓ The day now has ${n0(n)} steps` : `Saved: ${n0(n)} steps ✓`));
        }
        close();
        if (!mine) { window.COOP?.sync?.({ force: true }); window.renderToday?.(); }
      } catch (err) { toast(err.message); }
    });
  }
  document.addEventListener("click", ev => {
    const q = ev.target.closest(".hud [data-quick]");
    if (!q || dragged || ev.target.closest("[data-hud-min]") || q.classList.contains("mini")) return;
    ev.stopPropagation(); quick(q.dataset.quick);
  }, true);
  window.HUD_AFTER = (root, other) => {
    root.classList.toggle("hud-on", !other);
    if (other) { hud?.remove(); return; }
    if (!hud) { hud = document.createElement("section"); hud.className = "hud"; hud.innerHTML = `<div class="hud-map"></div><div class="hud-over"></div>`; }
    hud.querySelector(".hud-over").innerHTML = overlay(root) + `<button class="hud-refresh" data-hud-refresh title="${esc(tr("Load the latest steps and watch everyone walk today's part again"))}"><i>🔄</i> ${esc(tr("Refresh"))}</button><button class="hud-refresh hud-3d" data-3d title="See the route in 3D: the mountains, everyone's walker and the stops">🏔 3D</button>`;
    layout();
    root.prepend(hud);
    // 👥 At a glance folds (closed at first) so the page stays short
    const g = root.querySelector(".td-glance");
    if (g) { g.classList.add("hud-fold"); g.classList.toggle("shut", localStorage.getItem("glanceOpen") !== "1"); }
    drawMap().catch(e => console.warn("hud map:", e));
  };
})();
