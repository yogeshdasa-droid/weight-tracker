// Today: the first screen (2026-12-23, the user chose it from a picture). The map fills the window (hud.js) and this panel sits
// on its right, with nothing to scroll: level and greeting, whose day it is, the week's race, your week against the last one,
// the goal (or 🎯 Keep it once it's reached, keep.js), what your weight is saying, the next badge and the buttons to log.
// 👥 At a glance and 📅 Last week together open over it. Another person on this PC: the same panel from their data (DATA swapped).
// Uses helpers from index.html: api, toast, esc, fmt, fmtDate, refresh, DATA, showTab, quickAdd, dailyValues, forecast; WALK,
// STREAK, KEEP; and TOGETHER, TREADMILL, COOP, HUD, INSIGHTS, WEEKLY, ACH_LEVEL, ACH_NEXT when loaded.
(() => {
  const root = document.getElementById("tab-today");
  const short = ds => new Date(ds + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const n0 = v => v == null ? "–" : Math.round(v).toLocaleString();
  const first = s => (s || "").trim().split(/\s+/)[0];
  const face = p => p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(p.icon || "🚶");
  const css = document.createElement("style");
  css.textContent = `
  #side { position: fixed; top: 0; right: 0; bottom: 0; width: var(--side); z-index: 1; overflow-y: auto; scrollbar-width: thin; display: flex; flex-direction: column; gap: 14px; padding: 16px 18px; background: var(--surface-1); border-left: 1px solid var(--border); }
  #side button { color: var(--text-primary); }
  #side h4 { margin: 0 0 8px; font-size: 14.5px; display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  #side h4 span { font-weight: 500; font-size: 12px; color: var(--text-secondary); white-space: nowrap; }
  #side .good, #side h4 .good { color: #2fa35c; font-weight: 700; } #side .bad, #side h4 .bad { color: var(--accent-2); font-weight: 700; }
  #side [data-go] { cursor: pointer; } #side [role=link]:focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; border-radius: 4px; }
  #side .bar2 { display: block; height: 7px; border-radius: 9px; background: color-mix(in srgb, var(--text-secondary) 20%, transparent); overflow: hidden; } #side .bar2 i { display: block; height: 100%; border-radius: 9px; }
  .sd-lv { display: flex; align-items: center; gap: 12px; }
  .sd-lv .lv { flex: none; width: 52px; height: 52px; border-radius: 16px; background: linear-gradient(135deg, var(--accent-2), var(--accent)); color: #fff; display: grid; place-items: center; font-weight: 850; font-size: 22px; line-height: 1; text-align: center; box-shadow: inset 0 -3px 0 rgba(0,0,0,.2); }
  .sd-lv .lv small { display: block; font-size: 9.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; opacity: .9; }
  .sd-lv > div:last-child { flex: 1; min-width: 0; } .sd-lv b { display: block; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .sd-lv .bar2 { height: 9px; margin: 5px 0 3px; } .sd-lv .bar2 i { background: linear-gradient(90deg, var(--accent-2), var(--accent)); }
  .sd-lv small.m { font-size: 12px; color: var(--text-secondary); }
  .sd-who { display: flex; gap: 4px; padding: 4px; border-radius: 99px; background: var(--surface-2); }
  .sd-who button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 7px; padding: 4px 10px 4px 4px; border: 0; background: none; font-weight: 650; font-size: 13.5px; min-width: 0; }
  #side .sd-who button.on { background: var(--accent); color: #fff; }
  .sd-who .av { flex: none; width: 27px; height: 27px; border-radius: 50%; display: grid; place-items: center; background: var(--surface-1); overflow: hidden; font-size: 15px; } .sd-who .av img { width: 100%; height: 100%; object-fit: cover; }
  .sd-box { background: var(--surface-2); border-radius: 18px; padding: 13px 14px; }
  .sd-box > small, .kp-l small { color: var(--text-secondary); font-size: 12px; }
  .rc { display: grid; grid-template-columns: 38px 1fr auto; gap: 2px 10px; align-items: center; padding: 8px 0; border-top: 1px solid var(--border); } h4 + .rc { border-top: 0; padding-top: 2px; }
  .rc .f { grid-row: 1 / 5; align-self: start; margin-top: 3px; width: 38px; height: 38px; border-radius: 50%; border: 2px solid; overflow: hidden; display: grid; place-items: center; font-size: 18px; background: var(--surface-1); } .rc .f img { width: 100%; height: 100%; object-fit: cover; }
  .rc b { font-size: 14px; } .rc .k { font-weight: 800; font-variant-numeric: tabular-nums; } .rc .bar2, .rc small { grid-column: 2 / 4; }
  .rc small { color: var(--text-secondary); font-size: 11.8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .sd-more { display: block; width: 100%; margin: 4px 0 -6px; padding: 5px; border: 0; background: none; font-size: 12.5px; font-weight: 650; } #side .sd-more { color: var(--text-secondary); } #side .sd-more:hover { color: var(--accent); }
  .st { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; text-align: center; }
  .st button { padding: 4px 0; border: 0; border-radius: 10px; background: none; min-width: 0; } .st button:hover { background: color-mix(in srgb, var(--text-secondary) 12%, transparent); }
  .st b { display: block; font-size: 17px; font-variant-numeric: tabular-nums; } .st span { font-size: 11.3px; color: var(--text-secondary); white-space: nowrap; }
  .sd-ill { margin-top: 4px; text-align: center; } .sd-ill button { font-size: 12px; } #side .sd-ill button { color: var(--text-secondary); }
  .sd-goal .bar2 { height: 9px; margin: 8px 0 6px; } .sd-goal .bar2 i { background: linear-gradient(90deg, var(--accent), var(--accent-2)); }
  .kp-l { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; } .kp-l b { color: var(--text-primary); }
  .sd-tip { display: flex; align-items: center; gap: 10px; font-size: 12.5px; line-height: 1.35; color: var(--text-secondary); padding: 0 4px; } .sd-tip > i { font-style: normal; font-size: 21px; flex: none; width: 28px; text-align: center; }
  .sd-tip > div { flex: 1; min-width: 0; } .sd-tip b { color: var(--text-primary); } .sd-tip p { margin: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .sd-tip .bar2 { margin-top: 5px; } .sd-tip .bar2 i { background: var(--accent-2); }
  .sd-act { margin-top: auto; display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; position: sticky; bottom: -16px; margin-bottom: -16px; padding: 6px 0 16px; background: var(--surface-1); }
  .sd-act button { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 2px; border-radius: 16px; font-size: 12px; font-weight: 700; min-width: 0; } .sd-act i { font-style: normal; font-size: 22px; }
  #side .sd-act .go { background: var(--accent); border-color: var(--accent); color: #fff; } .sd-act .wide { grid-column: span 2; }
  @media (max-width: 1250px) { :root { --side: 330px; } }
  @media (max-height: 930px) and (min-width: 821px) { #side { gap: 11px; padding: 13px 16px; } .sd-box { padding: 11px 13px; } .rc { padding: 6px 0; } .sd-act { bottom: -13px; margin-bottom: -13px; padding-bottom: 13px; } }
  #side.no-badge .opt2, #side.no-place .rc .pl, #side.no-tip .sd-tip { display: none; }   /* only when there's no room: fit() */
  @media (max-height: 760px) and (min-width: 821px) { #side { gap: 8px; padding: 10px 14px; } .sd-box { padding: 8px 12px; border-radius: 15px; } #side h4 { margin-bottom: 4px; } .rc { padding: 4px 0; } .sd-lv .lv { width: 44px; height: 44px; } .sd-act { bottom: -10px; margin-bottom: -10px; padding: 4px 0 10px; } .sd-act button { padding: 6px 2px; } }
  @media (max-width: 820px) { :root { --side: 0px; } #side { position: static; width: auto; overflow: visible; margin: 0 -14px; border-left: 0; } .sd-act { bottom: 62px; margin-bottom: 0; padding: 8px 0; z-index: 2; } }
  .td-us { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; }
  .td-us > div { background: var(--bg); border-radius: 14px; padding: 12px 14px; }
  .td-us .who { display: flex; align-items: center; gap: 8px; font-weight: 650; font-size: 16px; margin-bottom: 6px; }
  .td-us .who .ic { font-size: 24px; }
  .td-us .who button { margin-left: auto; padding: 2px 9px; font-size: 12.5px; font-weight: 400; }
  .td-us .ln { display: flex; gap: 8px; align-items: center; font-size: 13.5px; margin: 5px 0; font-variant-numeric: tabular-nums; }
  .td-us .ln > span:first-child { width: 20px; text-align: center; flex: none; }
  .td-us .ln .bar { flex: 1; min-width: 50px; height: 7px; margin: 0; }
  .td-us .ln .bar.ok > div { background: var(--goal); }
  .td-us .m { color: var(--text-secondary); font-size: 12.5px; }
  .td-sheet .sheet { max-width: 1040px; } .td-sheet .card { border: 0; box-shadow: none; padding: 0; margin: 0; }
  `;
  document.head.appendChild(css);

  const side = document.createElement("aside");
  side.id = "side"; side.setAttribute("aria-label", "Your day");
  root.append(side);

  let viewWho = "", lastSide = "", sheet = null;   // whose day the panel shows ("" = me); the window open over Today: "glance" or "week"
  const home = () => window.TOGETHER?.home?.() || [];

  // days since steps were last imported from Samsung Health (null: they don't use it)
  function importAge() {
    const A = DATA.activity || [], sam = A.filter(a => a.source === "samsung");
    if (!sam.length) return null;
    const last = Date.parse(DATA.settings.lastStepImport || "") || Math.max(...sam.map(a => Date.parse(a.date + "T12:00")));
    return Math.floor((Date.now() - last) / DAY);
  }

  /* ---------- 🥊 the week's race: everyone you walk with, km since Monday, and where each one is on your route ---------- */
  function raceHtml(today, monday) {
    const T = window.TOGETHER; if (!T) return "";
    const L = T.list().map(p => ({ ...p, km: T.sumWeek(p.days, monday)?.km || 0, steps: p.days.get(today)?.steps || 0 })).sort((a, b) => b.km - a.km);
    if (L.length < 2) {   // on your own: today's steps against the goal
      const me = L[0]; if (!me) return "";
      const goal = DATA.settings.stepGoal || 10000;
      return `<div class="sd-box" data-go="history:days"><h4><a role="link" tabindex="0">👟 Today</a> <span>goal ${n0(goal)}</span></h4><b style="font-size:20px">${n0(me.steps)}</b> <small>steps · ${fmt(me.km)} km this week</small><div class="bar2" style="margin-top:7px"><i style="width:${Math.min(100, me.steps / goal * 100)}%;background:var(--accent)"></i></div></div>`;
    }
    const left = 6 - (new Date().getDay() + 6) % 7, top = Math.max(0.1, L[0].km);
    // where each one is on the route I'm walking now
    const R = window.TREADMILL, w = R?.where(R.currentId(), R.kmOn(R.currentId())), pals = w ? window.COOP?.onRoute?.(w.r) || [] : [];
    const mine = L.find(p => p.me);
    const place = p => {
      const km0 = !w ? null : p.me ? w.km : pals.find(x => x.id === p.id)?.km; if (km0 == null) return "";
      const km = Math.min(km0, w.len), S = w.r.stops, on = S.find(([, k]) => Math.abs(k - km) < 0.15), prev = [...S].reverse().find(([, k]) => k <= km), nx = S.find(([, k]) => k > km);
      const spot = km >= w.len - 0.01 ? "At the finish" : on ? `At ${on[0]}` : prev && nx ? `${prev[0]} → ${nx[0]}` : "";
      // on the route, how far from me: only when it isn't what the race says already
      const d = km - Math.min(w.km, w.len), g = p.me || Math.abs(d - (p.km - (mine?.km || 0))) < 0.15 ? "" : !WALK.gapTxt(d) ? "level with you" : `${WALK.gapTxt(d)} ${d > 0 ? "ahead of you" : "behind you"}`;
      return [spot, g].filter(Boolean).join(" · ");
    };
    return `<div class="sd-box" data-go="history"><h4><a role="link" tabindex="0">🥊 This week's race</a> <span>${left ? `${left} ${left === 1 ? "day" : "days"} left` : "last day"}</span></h4>${L.map((p, i) => {
      const pl = place(p), gap = L[0].km - p.km;
      const bits = [i && gap >= 0.05 ? `${fmt(gap)} km behind` : "", `today ${n0(p.steps)} steps`].filter(Boolean);
      return `<div class="rc"><span class="f" style="border-color:${p.color}">${face(p)}</span><b>${esc(p.name)}${!i && p.km > 0 ? " 👑" : ""}</b><span class="k">${fmt(p.km)} km</span>
        <span class="bar2"><i style="width:${p.km / top * 100}%;background:${p.color}"></i></span><small>${bits.join(" · ")}</small>${pl ? `<small class="pl" title="${esc(`On ${w.r.name}: ${pl}`)}">📍 ${esc(pl)}</small>` : ""}</div>`;
    }).join("")}<button type="button" class="sd-more" data-sheet="glance">👥 Everyone at a glance</button></div>`;
  }

  /* ---------- 📅 this week next to the same days of the last one (whoever's day it is) ---------- */
  function weekHtml(today, monday, mine) {
    const lastMon = plusDays(monday, -7), lastEnd = plusDays(today, -7), inWk = (d, a, b) => d >= a && d <= b;
    const A = WALK.activity(DATA), W = DATA.workouts || [], DV = dailyValues();
    const steps = (a, b) => A.filter(x => inWk(x.date, a, b)).reduce((t, x) => t + (x.steps || 0), 0), ex = (a, b) => W.filter(x => inWk(x.date, a, b)).length;
    const avg = L => L.length ? L.reduce((t, e) => t + e.weight, 0) / L.length : null;
    const s1 = steps(monday, today), s0 = steps(lastMon, lastEnd), e1 = ex(monday, today), e0 = ex(lastMon, lastEnd);
    const w1 = avg(DV.filter(e => inWk(e.date, monday, today))), w0 = avg(DV.filter(e => inWk(e.date, lastMon, plusDays(monday, -1)))), dw = w1 != null && w0 != null ? w1 - w0 : null;
    const pct = s0 ? Math.round((s1 - s0) / s0 * 100) : null, keep = window.KEEP?.state().on;
    const up = (v, good, t) => `<span class="${good ? "good" : "bad"}">${v > 0 ? "▲" : "▼"} ${t}</span>`;
    const K = window.STREAK ? STREAK.kind(STREAK.activeDays(DATA), DATA.sickDays || []) : null, ill = (DATA.sickDays || []).includes(today);
    const canIll = mine && K && !K.doneToday && !ill && STREAK.illLeft(today) > 0;
    return `<div class="sd-box"><h4>📅 ${mine ? "Your week" : "This week"} <span>against last week</span></h4><div class="st">
      <button type="button" data-go="history:days" title="Steps this week, against the same days of last week"><b>${n0(s1)}</b><span>👟 ${pct == null ? "steps" : pct === 0 ? "the same" : up(pct, pct > 0, Math.abs(pct) + "%")}</span></button>
      <button type="button" data-go="activity:exercise" title="Exercise sessions this week, against the same days of last week"><b>${e1}</b><span>💪 ${e1 === e0 ? "the same" : up(e1 - e0, e1 > e0, Math.abs(e1 - e0))}</span></button>
      <button type="button" data-go="weight" title="This week's average weight, against last week's"><b>${w1 != null ? fmt(w1) : "–"}</b><span>⚖️ ${dw == null ? "kg" : Math.abs(dw) < 0.05 ? "steady" : keep ? `${dw > 0 ? "▲" : "▼"} ${fmt(Math.abs(dw))} kg` : up(dw, dw < 0, fmt(Math.abs(dw)) + " kg")}</span></button>
      ${K ? `<button type="button" data-go="activity:exercise" title="Active days in a row. A day counts with exercise or half your step goal. One missed day a week is let off (${K.freeLeft ? "still yours this week" : "used this week"}), and so are days you don't feel well (2 in 14 at most)."><b>${K.cur}</b><span>🔥 ${ill && !K.doneToday ? "resting" : K.doneToday ? "today ✓" : "streak"}</span></button>` : ""}</div>
      ${canIll ? `<div class="sd-ill"><button type="button" class="link" data-ill="1" title="A day off that doesn't break your streak (2 in 14 days at most)">🤒 I don't feel well today</button></div>` : ill && mine ? `<div class="sd-ill"><button type="button" class="link" data-ill="0">🤒 Resting today: the streak waits for you. Undo</button></div>` : ""}</div>`;
  }

  /* ---------- ⚖️ the goal, or 🎯 Keep it ---------- */
  function goalHtml() {
    if (window.KEEP?.state().on) return `<div class="sd-box sd-goal" data-go="weight">${KEEP.panel()}</div>`;
    const S = DATA.settings, D = dailyValues(), last = D[D.length - 1];
    if (!last) return `<div class="sd-box sd-goal" data-go="weight"><h4><a role="link" tabindex="0">⚖️ Goal ${+S.goal} kg</a></h4><small>Add your first weigh-in to see how far it is.</small></div>`;
    const f = forecast(), pct = S.startWeight > S.goal ? Math.max(0, Math.min(100, (S.startWeight - last.weight) / (S.startWeight - S.goal) * 100)) : last.weight <= S.goal ? 100 : 0, togo = Math.max(0, last.weight - S.goal);
    const when = f?.eta && f.days <= 730 ? `about ${new Date(f.eta).toLocaleDateString(undefined, { day: "numeric", month: "short", ...(f.days > 300 ? { year: "numeric" } : {}) })}` : f?.flat ? "holding steady" : "";
    return `<div class="sd-box sd-goal" data-go="weight"><h4><a role="link" tabindex="0">⚖️ Goal ${+S.goal} kg</a> <span>${when}</span></h4><div class="bar2"><i style="width:${pct}%"></i></div>
      <div class="kp-l"><small>${fmt(pct, 0)}% there · ${togo > 0 ? `${fmt(togo)} kg to go` : "at the goal today: now the 7-day average"}</small><small>last ${fmt(last.weight)} kg, ${last.date === isoDay(new Date()) ? "today" : short(last.date)}</small></div></div>`;
  }

  // one line each, when there's room: what the weight is saying, and the badge that's closest
  function tipsHtml() {
    const x = window.INSIGHTS?.list().find(x => x.id !== "pace" && x.id !== "none"), nx = window.ACH_NEXT?.();
    const show = v => v >= 1000 ? Math.round(v).toLocaleString() : +(+v).toFixed(1);
    return (x ? `<div class="sd-tip td-insights" data-go="weight"><i aria-hidden="true">${x.icon}</i><div><b role="link" tabindex="0">${esc(x.title)}</b><p>${esc(x.lines[0])}</p></div></div>` : "")
      + (nx ? `<div class="sd-tip opt2" data-go="achievements" title="${esc(nx.how)}"><i aria-hidden="true">${nx.icon}</i><div>Next badge: <b role="link" tabindex="0">${esc(nx.title)}</b>${nx.t > 1 ? ` · ${show(nx.v)} of ${show(nx.t)}` : ""}<span class="bar2"><i style="width:${nx.pct * 100}%"></i></span></div></div>` : "");
  }

  // nothing to scroll: when the window is too low for everything, the least useful lines go, one kind at a time
  function fit() {
    const L = ["no-badge", "no-place", "no-tip"]; side.classList.remove(...L);
    if (innerWidth > 820) for (const c of L) { if (side.scrollHeight <= side.clientHeight + 1) break; side.classList.add(c); }
  }
  window.addEventListener("resize", () => { if (!root.hidden) fit(); });

  function render() {
    if (!root || root.hidden || !DATA?.settings || DATA.settings.goal === undefined) return;
    const S0 = DATA.settings, today = isoDay(new Date()), monday = plusDays(today, -(new Date().getDay() + 6) % 7), h = new Date().getHours();
    const others = home(), other = others.find(x => x.id === viewWho);
    const race = raceHtml(today, monday);   // always from me: "You", ahead and behind

    // the rest is the person's whose day it is
    const keep = DATA; let me;
    try {
      if (other) { DATA = other.d; window.DATA_OF_OTHER = true; }
      const S = DATA.settings, L = window.ACH_LEVEL?.() || { level: 1, pts: 0, lo: 0, hi: 20 }, mine = !other, who = other ? ` data-who="${esc(other.id)}"` : "";
      const hello = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening", name = first(S.name);
      const weighed = dailyValues().some(e => e.date === today);
      const people = [{ id: "", s: S0 }, ...others.map(o => ({ id: o.id, s: o.d.settings }))].filter(p => first(p.s.name));
      me = `<div class="sd-lv" ${mine ? `data-go="achievements"` : ""}><div class="lv"><span><small>Level</small>${L.level}</span></div><div><b>${mine ? `${hello}${name ? ", " + esc(name) : ""}!` : `<span>${esc(name)}</span>'s day`}</b>
          <div class="bar2"><i style="width:${Math.round((L.pts - L.lo) / Math.max(1, L.hi - L.lo) * 100)}%"></i></div><small class="m">${n0(L.pts)} points · ${n0(L.hi - L.pts)} to level ${L.level + 1}</small></div></div>
        ${people.length > 1 ? `<div class="sd-who" role="group" aria-label="Whose day">${people.map(p => `<button type="button" data-view="${esc(p.id)}" class="${(other?.id || "") === p.id ? "on" : ""}" aria-pressed="${(other?.id || "") === p.id}"><span class="av" aria-hidden="true">${face({ photo: p.s.walkerPhoto, icon: p.s.walkerIcon })}</span><span>${esc(first(p.s.name))}</span></button>`).join("")}</div>` : ""}
        ${race}${weekHtml(today, monday, mine)}${goalHtml()}${mine ? tipsHtml() : ""}
        <div class="sd-act"><button type="button" class="${weighed ? "" : "go"}" data-quick="weight"${who}><i aria-hidden="true">⚖️</i>Weigh in</button><button type="button" data-quick="steps"${who}><i aria-hidden="true">👟</i>Steps</button>
        ${mine ? `<button type="button" data-add="exercise"><i aria-hidden="true">💪</i>Exercise</button><button type="button" data-quick="pressure"><i aria-hidden="true">❤️</i>Pressure</button>`
          : `<button type="button" class="wide" data-switch="${esc(other.id)}" title="For exercise, badges and the rest"><i aria-hidden="true">👤</i>Open ${esc(name)}'s profile</button>`}</div>`;
    } finally { DATA = keep; window.DATA_OF_OTHER = false; }
    if (me !== lastSide) { const y = side.scrollTop; side.innerHTML = lastSide = me; fit(); side.scrollTop = y; }

    const chips = [], age = importAge();
    if (age != null && age >= 7) chips.push([`📲 Import your steps (last time ${age} days ago)`, `data-do="import"`]);
    if (window.WEEKLY?.todayHtml()) chips.push(["📅 Last week together", `data-sheet="week"`]);
    window.HUD?.show(root, chips);
    if (sheet) drawSheet();
    window.KEEP?.welcome();
  }

  /* ---------- windows over Today: 👥 At a glance, 📅 Last week together ---------- */
  function drawSheet() {
    let ov = document.getElementById("tdSheet");
    const html = sheet === "week" ? window.WEEKLY?.todayHtml() : usHtml();
    if (!sheet || !html) { ov?.remove(); sheet = null; return; }
    if (!ov) {
      ov = document.createElement("div"); ov.id = "tdSheet"; ov.className = "overlay show td-sheet";
      ov.addEventListener("click", ev => { if (ev.target === ov || ev.target.closest("[data-close]")) return closeSheet(); click(ev); });
      document.body.appendChild(ov);
    }
    if (ov.shown === html) return;
    ov.shown = html;
    ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${sheet === "week" ? "Last week together" : "At a glance"}">${sheet === "week" ? "" : `<div class="chart-head"><h2 style="margin:0">👥 At a glance</h2><button class="link" data-close style="font-size:20px" aria-label="Close">×</button></div>`}${html}${sheet === "week" ? `<p style="text-align:right;margin:10px 0 0"><button data-close>Close</button></p>` : ""}</div>`;
  }
  function closeSheet() { sheet = null; document.getElementById("tdSheet")?.remove(); }
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && sheet) closeSheet(); });

  // the last 30 days of weigh-ins, [[date, kg]], for the little line in At a glance
  const last30 = L => { const cut = isoDay(new Date(Date.now() - 30 * DAY)); return L.filter(([d, w]) => d >= cut && w != null); };
  function spark(L) {
    if (!L || L.length < 2) return "";
    const W = 120, H = 26, ks = L.map(x => +x[1]), lo = Math.min(...ks), hi = Math.max(...ks), span = Math.max(0.5, hi - lo);
    const t0 = Date.parse(L[0][0]), t1 = Date.parse(L[L.length - 1][0]) || t0 + 1;
    const pts = L.map(([d, w]) => `${((Date.parse(d) - t0) / Math.max(1, t1 - t0) * (W - 4) + 2).toFixed(1)},${(H - 3 - (w - lo) / span * (H - 6)).toFixed(1)}`).join(" ");
    const down = ks[ks.length - 1] <= ks[0];
    return `<svg class="td-spark" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight, last 30 days"><polyline points="${pts}" fill="none" stroke="${down ? "var(--goal)" : "var(--series-2)"}" stroke-width="2" stroke-linejoin="round"/></svg>`;
  }
  function person(d, card, id) {
    const S = d.settings || {}, today = isoDay(new Date()), monday = plusDays(today, -(new Date().getDay() + 6) % 7);
    const DV = dailyValues(d.entries || []), last = DV[DV.length - 1];
    const A = WALK.activity(d), week = A.filter(a => a.date >= monday);
    return { id, name: first(S.name) || "?", icon: S.walkerIcon || "🚶", photo: S.walkerPhoto, last, start: S.startWeight ?? DV[0]?.weight, goal: S.goal,
      steps: A.find(a => a.date === today)?.steps || 0, stepGoal: S.stepGoal || 10000, week: week.reduce((t, a) => t + (a.steps || 0), 0), weekKm: WALK.sumKm(week, d),   // km this week, like a friend's (the user asked)
      ex: (d.workouts || []).filter(w => w.date === today).length, route: card?.route, badges: (d.achievements || []).length, series: last30(DV.map(e => [e.date, e.weight])),
      // 📏 the latest waist and ❤️ blood pressure, like a friend's ([date, cm] and [date, sys, dia, pulse]; the user asked 2026-12-21)
      waist: (() => { const m = (d.measures || []).filter(m => m.waist != null).slice(-1)[0]; return m ? [m.date, m.waist] : null; })(),
      pressure: (() => { const p = (d.pressure || []).slice(-1)[0]; return p ? [p.date, p.sys, p.dia, p.pulse || 0] : null; })() };
  }
  // an online friend (K-Fitness or another Weight Tracker) from their card: only what they share
  function friend(f) {
    const today = isoDay(new Date()), sh = f.share || {}, W = sh.health?.weight || [], lw = W[W.length - 1];
    const ex = sh.date === today ? (sh.exercise || []).length : 0, td = (f.days || []).find(x => x.date === today);
    return { friend: true, name: first(f.name) || "?", icon: f.icon || "🚶", photo: f.photo, color: window.COOP?.colorOf?.(f.id),
      series: last30(W), last: lw ? { date: lw[0], weight: lw[1] } : null, start: W.length > 1 ? W[0][1] : null, hasWeight: !!W.length,
      steps: f.todayDate === today ? f.todaySteps || 0 : td?.steps || 0, stepGoal: f.stepGoal || 10000, week: f.weekSteps || 0, weekKm: f.weekKm,
      walksOnly: f.stepsFrom === "walks", ex, exNames: sh.date === today ? (sh.exercise || []).map(e => e.name).filter(Boolean).slice(0, 3) : [],
      route: f.route, badges: f.badges || 0, lastBadge: f.lastBadge,
      waist: (sh.health?.waist || []).slice(-1)[0] || null, pressure: (sh.health?.pressure || []).slice(-1)[0] || null };
  }
  // 👥 everyone side by side (the people on this PC, never shared; and what online friends share). Each day's km: History
  function usHtml() {
    const C = DATA.coop || {}, via = C.via || {}, H = home();
    const F = Object.values(C.friends || {}).filter(f => via[f.id] !== "home" && !H.some(h => h.d.coop?.me === f.id)).map(friend);
    if (!H.length && !F.length) return "";
    const P = [person(DATA, window.COOP?.card?.(), null), ...H.map(h => person(h.d, h.d.coop?.card, h.id)), ...F], today = isoDay(new Date());
    const bar = (p, ok) => `<div class="bar ${ok ? "ok" : ""}"><div style="width:${Math.max(0, Math.min(1, p)) * 100}%"></div></div>`, when = d => d === today ? "today" : short(d);
    const col = p => {
      const w = p.last, lost = w && p.start != null ? p.start - w.weight : null, r = p.route;
      const wl = w ? `<b>${fmt(w.weight, 1)}</b> kg <span class="m">${when(w.date)}${lost != null && Math.abs(lost) >= 0.05 ? ` · ${lost > 0 ? "−" : "+"}${fmt(Math.abs(lost), 1)} kg since the start` : ""}</span>` : `<span class="m">No weigh-in yet</span>`;
      const ava = window.COOP_AVA ? window.COOP_AVA({ photo: p.photo, icon: p.icon }) : esc(p.icon);
      const wk = p.friend && p.walksOnly ? `<b>${fmt(p.weekKm || 0)}</b> <span class="m">km this week</span>` : `<b>${n0(p.week)}</b> <span class="m">steps this week${p.weekKm ? ` · ${fmt(p.weekKm)} km` : ""}</span>`;
      return `<div${p.color ? ` style="border-top:3px solid ${p.color}"` : ""}><div class="who"><span class="ic co-ava" aria-hidden="true">${ava}</span><span>${esc(p.name)}</span>${p.id ? `<button data-switch="${esc(p.id)}" title="Switch to this person">Open</button>` : p.friend ? `<span class="m" title="Online">🌐</span>` : ""}</div>
        ${!p.friend || p.hasWeight ? `<div class="ln"><span>⚖️</span><span>${wl}</span></div>${spark(p.series) ? `<div class="ln"><span></span>${spark(p.series)}<span class="m">30 days</span></div>` : ""}` : ""}
        ${p.waist ? `<div class="ln"><span>📏</span><span><b>${fmt(+p.waist[1], 1)}</b> cm <span class="m">${when(p.waist[0])}</span></span></div>` : ""}
        ${p.pressure ? `<div class="ln"><span>❤️</span><span><b>${esc(String(p.pressure[1]))}/${esc(String(p.pressure[2]))}</b>${p.pressure[3] ? ` <span class="m">· ${esc(String(p.pressure[3]))} bpm</span>` : ""} <span class="m">${when(p.pressure[0])}</span></span></div>` : ""}
        ${p.friend && p.walksOnly ? "" : `<div class="ln"><span>👟</span><b>${n0(p.steps)}</b>${bar(p.steps / p.stepGoal, p.steps >= p.stepGoal)}<span class="m">${n0(p.stepGoal)}</span></div>`}
        <div class="ln"><span>📅</span><span>${wk}</span></div>
        ${r ? `<div class="ln"><span>🗺️</span><span>${esc(r.name)}</span></div><div class="ln"><span></span>${bar(r.km / r.len, r.km >= r.len)}<span class="m">${fmt(r.km)} / ${fmt(r.len)} km</span></div>` : ""}
        <div class="ln"><span>💪</span><span>${p.ex ? `${p.ex} <span class="m">${p.ex === 1 ? "session today" : "sessions today"}</span>${p.exNames?.length ? ` <span class="m">· ${esc(p.exNames.join(", "))}</span>` : ""}` : `<span class="m">No exercise today</span>`}</span></div>
        <div class="ln"><span>🏆</span><span>${p.badges} <span class="m">badges</span></span></div>${p.lastBadge ? `<div class="ln"><span aria-hidden="true">${esc(p.lastBadge.icon || "🏅")}</span><span><span class="m">latest:</span> <span>${esc(p.lastBadge.title || "")}</span></span></div>` : ""}</div>`;
    };
    return `<div class="td-us">${P.map(col).join("")}</div>
      <p class="muted" style="margin:10px 0 0;font-size:12.5px">${F.length ? "🌐 Online friends: only what they share. " : "On this PC: only you see this. "}<a href="#" data-goto="history">📊 Each day's km and steps are in History</a></p>`;
  }

  function click(ev) {
    const t = ev.target, on = s => t.closest(s);
    if (on("[data-goto]")) return closeSheet();   // the page's own handler opens the tab
    const vw = on("[data-view]"); if (vw) { viewWho = vw.dataset.view; return render(); }
    const sw = on("[data-switch]"); if (sw) { ev.preventDefault(); return desktop.profileSwitch(sw.dataset.switch); }
    const sh = on("[data-sheet]"); if (sh) { sheet = sh.dataset.sheet; return drawSheet(); }
    const add = on("[data-add]"); if (add) return quickAdd(add.dataset.add);
    const il = on("[data-ill]");
    if (il) {
      const ill = il.dataset.ill === "1";
      api("PUT", "/api/sickday/" + isoDay(new Date()), { on: ill }).then(d => { refresh(d); toast(ill ? "🤒 Rest well. Your streak is kept for today." : "Undone."); }, err => toast(err.message));
      return;
    }
    if (on("[data-do=import]")) return document.getElementById("shImport")?.click();
    if (on("a[href], [data-3d], .hud-map")) return;
    const go = on("[data-go]"); if (!go) return;
    if (go.dataset.go === "history:days") window.DAYS_WHO?.(viewWho ? "p:" + viewWho : "");   // the days of whoever the panel shows
    showTab(go.dataset.go);
  }
  root.addEventListener("click", click);

  window.renderToday = render;
  setInterval(() => { if (!root.hidden && !document.hidden) render(); }, 30e3);   // the others' numbers stay fresh, and midnight comes
})();
