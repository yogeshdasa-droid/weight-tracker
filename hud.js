// 🎮 The game screen (2026-12-19, the user chose "Juego (HUD)" for a whole new look): Today is your route's map, big, with
// everyone walking on it, and a game-style HUD on top: level and points, rings for steps and the streak, today's weight,
// the next stop, and big buttons. The rest of Today (Your day, challenges, At a glance…) stays underneath as before.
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
  .hud-steps { left: 14px; top: 50%; transform: translateY(-50%); }
  .hud-streak { right: 14px; top: 50%; transform: translateY(-50%); }
  .hud-w { left: 14px; bottom: 30px; display: flex; align-items: center; gap: 12px; cursor: pointer; }
  .hud-w .ico { font-size: 30px; }
  .hud-w .big { font-size: 26px; font-weight: 850; font-variant-numeric: tabular-nums; line-height: 1; }
  .hud-w .big small { font-size: 14px; font-weight: 600; color: var(--text-secondary); }
  .hud-w .sub { font-size: 12.5px; color: var(--text-secondary); }
  .hud-w .down { color: var(--goal); font-weight: 700; } .hud-w .up { color: var(--accent-2); font-weight: 700; }
  .hud-next { left: 50%; bottom: 30px; transform: translateX(-50%); text-align: center; cursor: pointer; max-width: 40%; }
  .hud-next .rt { font-size: 12.5px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .hud-next .stop { font-size: 18px; font-weight: 800; }
  .hud-next .bar { margin-top: 6px; }
  .hud-act { right: 14px; bottom: 30px; display: grid; grid-template-columns: repeat(2, auto); gap: 8px; padding: 10px; }
  .hud-act button { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 12px; border-radius: 16px; font-size: 12px; font-weight: 700; min-width: 78px; }
  .hud-act button i { font-style: normal; font-size: 22px; }
  .hud-act button.go { background: var(--accent); border-color: var(--accent); color: #fff; }
  .hud-fold > h2 { cursor: pointer; margin: 0; } .hud-fold > h2::after { content: " ▾"; color: var(--text-secondary); font-size: 14px; }
  .hud-fold.shut > h2::after { content: " ▸"; } .hud-fold:not(.shut) > h2 { margin-bottom: 12px; }
  .hud-fold.shut > :not(h2) { display: none !important; }
  @media (max-width: 900px) { .hud-next { display: none; } }
  `;
  document.head.appendChild(css);

  let hud = null, lastKey = "";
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
    // to-dos from the old Today, as chips
    const todo = [...root.querySelectorAll(".td-todo [data-do]")].map(b => `<button data-do="${b.dataset.do}">${b.dataset.do === "measure" ? "📏 " + esc(tr("Measure your waist")) : "📲 " + esc(tr("Import your steps"))}</button>`);
    if (todo.length) h += `<div class="hud-g hud-todo">${todo.join("")}</div>`;
    // steps ring
    const A = WALK.activity(DATA), st = A.find(a => a.date === today)?.steps || 0, goal = S.stepGoal || 10000;
    h += `<div class="hud-g hud-ring hud-steps" data-go="activity:steps">${ring(st / goal, "var(--accent)", st >= goal ? "✓" : "👟")}
      <div class="big">${n0(st)}</div><div class="lbl">${esc(say("of {} steps", n0(goal)))}</div></div>`;
    // streak ring (a week of active days fills it)
    if (window.STREAK) {
      const K = STREAK.kind(STREAK.activeDays(DATA));
      h += `<div class="hud-g hud-ring hud-streak" data-go="activity:exercise">${ring(Math.min(1, K.cur / 7), "var(--accent-2)", "🔥")}
        <div class="big">${K.cur}</div><div class="lbl">${esc(tr(K.cur === 1 ? "day in a row" : "days in a row"))}${K.doneToday ? " ✓" : ""}</div></div>`;
    }
    // today's weight
    const DV = dailyValues(), tw = DV.find(e => e.date === today), prev = DV.filter(e => e.date < (tw ? today : "9999")).filter(e => e !== tw).pop();
    const wk = DV.filter(e => e.date <= iso(new Date(Date.now() - 7 * 864e5))).pop();
    const now = tw || DV[DV.length - 1];
    const ch = now && wk ? now.weight - wk.weight : null;
    h += `<div class="hud-g hud-w" data-go="weight"><span class="ico">⚖️</span><div>${now ? `<div class="big">${fmt(now.weight, 1)} <small>kg</small></div>
      <div class="sub">${tw ? esc(tr("today")) : esc(say("last: {}", new Date(now.date + "T12:00").toLocaleDateString(loc(), { day: "numeric", month: "short" })))}${ch != null ? ` · <span class="${ch <= 0 ? "down" : "up"}">${ch <= 0 ? "▼" : "▲"} ${n1(Math.abs(ch))}</span> ${esc(tr("in a week"))}` : ""}</div>` : `<div class="big">–</div><div class="sub">${esc(tr("No weigh-in yet"))}</div>`}</div></div>`;
    // the next stop
    const R = window.TREADMILL;
    if (R) {
      const w = R.where(R.currentId(), R.kmOn(R.currentId()));
      const steps = R.source() === "steps" ? Math.round(w.toNext * 1000 / (WALK.strideM(DATA) || 0.75)) : null;
      h += `<div class="hud-g hud-next" data-go="activity:steps"><div class="rt">🗺️ ${esc(w.r.name)} · ${esc(say("{} of {} km", n1(w.km), n1(w.len)))}</div>
        <div class="stop">${w.done ? "🏅 " + esc(tr("Route complete!")) : `📍 ${esc(w.next[0])} · ${n1(w.toNext)} km`}</div>
        ${!w.done && steps ? `<div class="muted" style="font-size:12px">${esc(say("about {} steps", n0(steps)))}</div>` : ""}
        <div class="bar"><div style="width:${Math.min(100, w.km / w.len * 100)}%"></div></div></div>`;
    }
    // big buttons
    const routine = window.EXERCISE?.plan?.().length;
    h += `<div class="hud-g hud-act">
      <button class="${tw ? "" : "go"}" data-add="weight"><i>⚖️</i>${esc(tr("Weigh in"))}</button>
      <button data-add="steps"><i>👟</i>${esc(tr("Steps"))}</button>
      ${routine ? `<button data-ex-routine><i>▶️</i>${esc(tr("Routine"))}</button>` : ""}
      <button data-add="exercise"><i>💪</i>${esc(tr("Exercise"))}</button></div>`;
    return h;
  }

  async function drawMap() {
    const R = window.TREADMILL, el = hud?.querySelector(".hud-map");
    if (!R || !el) return;
    const w = R.where(R.currentId(), R.kmOn(R.currentId()));
    const pals = window.COOP?.onRoute?.(w.r) || [];
    const key = JSON.stringify([w.r.id, +w.km.toFixed(2), pals.map(p => [p.id, +(+p.km).toFixed(2), p.photo ? 1 : 0, p.icon]), DATA.settings.walkerIcon, DATA.settings.walkerPhoto ? 1 : 0]);
    if (key === lastKey && el.querySelector(".leaflet-container, .hud-fallback, .leaflet-pane")) { window.dispatchEvent(new Event("resize")); return; }
    lastKey = key;
    try {
      if (!window.ROUTEMAP || !(await ROUTEMAP.has(w.r.id)) && !w.r.geo) throw new Error("no map");
      el.querySelector(".hud-fallback")?.remove();
      await ROUTEMAP.draw(el, w.r, w.km, { pals, icon: DATA.settings.walkerIcon || "🚶", photo: DATA.settings.walkerPhoto || "" });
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
  window.HUD_AFTER = (root, other) => {
    root.classList.toggle("hud-on", !other);
    if (other) { hud?.remove(); return; }
    if (!hud) { hud = document.createElement("section"); hud.className = "hud"; hud.innerHTML = `<div class="hud-map"></div><div class="hud-over"></div>`; }
    hud.querySelector(".hud-over").innerHTML = overlay(root);
    root.prepend(hud);
    // 👥 At a glance folds (closed at first) so the page stays short
    const g = root.querySelector(".td-glance");
    if (g) { g.classList.add("hud-fold"); g.classList.toggle("shut", localStorage.getItem("glanceOpen") !== "1"); }
    drawMap().catch(e => console.warn("hud map:", e));
  };
})();
