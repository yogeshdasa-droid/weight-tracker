// 🎮 Today's map (2026-12-19, "Juego (HUD)"; fixed panels since 2026-12-23): your route's map fills the window between the menu and
// the panel on the right (today.js), with everyone walking on it, the next stop, 🏔 3D and 🔄 Refresh. Also the quick windows
// to type a weight, steps or blood pressure without leaving the screen (HUD.quick, any [data-quick] button).
// Uses: DATA, esc, fmt, dailyValues, WALK, TREADMILL, ROUTEMAP, COOP.
(() => {
  const say = (s, ...v) => { let t = s; for (const x of v) t = t.replace("{}", x); return t; };
  const tr = s => s;
  const iso = d => d.toLocaleDateString("en-CA");
  const n0 = v => Math.round(v || 0).toLocaleString("en-GB");
  const n1 = v => (+v || 0).toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const css = document.createElement("style");
  css.textContent = `
  .hud { position: fixed; top: 0; bottom: 0; left: var(--rail); right: var(--side); isolation: isolate; z-index: 0; overflow: hidden; background: linear-gradient(160deg, var(--hdr-1), var(--hdr-2)); }
  .hud-map { position: absolute; inset: 0; }
  .hud-map .leaflet-top { display: none; }
  .hud-map .leaflet-top.leaflet-right { display: block; top: 6px; }   /* 🗺️ the map style button (satellite, topo, streets…) */
  .hud-map .leaflet-top.leaflet-right .leaflet-control:not(.leaflet-control-layers) { display: none; }
  .hud-map .rm-tip { font-size: 11px; }
  .hud-fallback { position: absolute; inset: 0; display: grid; place-items: center; padding: 0 60px; }
  .hud-fallback .td-trail { width: 100%; }
  .td-trail { position: relative; height: 14px; margin: 26px 34px 8px 6px; border-radius: 99px; background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--text-secondary) 35%, transparent) 0 10px, transparent 10px 16px); }
  .td-trail > i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 99px; background: linear-gradient(90deg, var(--accent), var(--accent-2, #e8891c)); }
  .td-tw { position: absolute; top: 50%; transform: translate(-50%, -78%); font-size: 30px; filter: drop-shadow(0 2px 2px rgba(0,0,0,.3)); }
  .td-trail > b { position: absolute; right: -34px; top: 50%; transform: translateY(-58%); font-size: 26px; }
  .hud-g { position: absolute; z-index: 800; background: color-mix(in srgb, var(--surface-1) 86%, transparent); backdrop-filter: blur(10px); border: 1px solid color-mix(in srgb, var(--border) 80%, transparent); border-radius: 20px; box-shadow: 0 8px 26px rgba(0,0,0,.28); padding: 12px 16px; }
  .hud-next { left: 50%; bottom: 30px; transform: translateX(-50%); text-align: center; cursor: pointer; min-width: 210px; max-width: 46%; }
  .hud-next .rt { font-size: 12.5px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .hud-next .stop { font-size: 18px; font-weight: 800; }
  .hud-next .bar { margin-top: 6px; }
  .hud-chips { position: absolute; z-index: 800; top: 14px; left: 50%; transform: translateX(-50%); display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; max-width: calc(100% - 140px); }
  .hud-chips button { background: color-mix(in srgb, var(--accent-2) 94%, transparent); border-color: transparent; color: #fff; font-weight: 700; box-shadow: 0 6px 18px rgba(0,0,0,.25); }
  .hud-btns { position: absolute; z-index: 850; left: 14px; bottom: 30px; display: grid; gap: 8px; justify-items: start; }
  .hud-btns button { font-size: 13px; font-weight: 700; padding: 6px 14px; color: var(--text-primary); background: color-mix(in srgb, var(--surface-1) 86%, transparent); backdrop-filter: blur(8px); box-shadow: 0 6px 18px rgba(0,0,0,.25); }
  .hud-btns button i { display: inline-block; font-style: normal; } .hud-btns button[disabled] i { animation: hudspin 1s linear infinite; }
  @keyframes hudspin { to { transform: rotate(360deg); } }
  @media (max-width: 820px) { .hud { position: relative; left: auto; right: auto; top: auto; bottom: auto; height: 46vh; min-height: 300px; margin: -14px -14px 0; } .hud-next { max-width: calc(100% - 250px); min-width: 0; padding: 8px 12px; } .hud-next .stop { font-size: 15px; } }
  @media (max-width: 560px) { .hud-next { left: auto; right: 10px; transform: none; } }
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
  `;
  document.head.appendChild(css);

  let hud = null, lastKey = "", lastOver = "";

  // the next stop, the buttons, and what needs doing (chips: [[label, attributes], …] from today.js)
  function overlay(chips) {
    const R = window.TREADMILL;
    let h = chips?.length ? `<div class="hud-chips">${chips.map(([t, a]) => `<button type="button" ${a}>${esc(t)}</button>`).join("")}</div>` : "";
    if (R) {
      const w = R.where(R.currentId(), R.kmOn(R.currentId()));
      const steps = Math.round(w.toNext * 1000 / (WALK.strideM(DATA) || 0.75));
      h += `<div class="hud-g hud-next" data-go="activity:steps" title="Your route: postcards, heights and how far everyone is"><div class="rt">🗺️ <span data-notr>${esc(w.r.name)}</span> · ${esc(say("{} of {} km", n1(w.km), n1(w.len)))}</div>
        <div class="stop">${w.done ? "🏅 Route complete!" : `📍 ${esc(w.next[0])} · ${n1(w.toNext)} km`}</div>
        ${!w.done && steps ? `<div class="muted" style="font-size:12px">${esc(say("about {} steps", n0(steps)))}</div>` : ""}
        <div class="bar"><div style="width:${Math.min(100, w.km / w.len * 100)}%"></div></div></div>`;
    }
    return h + `<div class="hud-btns"><button type="button" data-3d title="See the route in 3D: the mountains, everyone's walker and the stops"><i>🏔</i> 3D</button>
      <button type="button" data-hud-refresh title="Load the latest steps and watch everyone walk today's part again"><i>🔄</i> Refresh</button></div>`;
  }

  // everyone walks from where this map last showed them (memo "hud"), slowly, like your own walker.
  // today: 🔄 Refresh, everyone walks today's part again, from where they were this morning
  async function drawMap({ today = false } = {}) {
    const R = window.TREADMILL, el = hud?.querySelector(".hud-map");
    if (!R || !el) return;
    const w = R.where(R.currentId(), R.kmOn(R.currentId()));
    let pals = window.COOP?.onRoute?.(w.r) || [];
    const key = JSON.stringify([w.r.id, +w.km.toFixed(2), pals.map(p => [p.id, +(+p.km).toFixed(2), p.photo ? 1 : 0, p.icon]), DATA.settings.walkerIcon, DATA.settings.walkerPhoto ? 1 : 0]);
    if (!today && key === lastKey && el.querySelector(".leaflet-container, .hud-fallback, .leaflet-pane")) return;
    lastKey = key;
    let from;
    if (today) {
      const d = iso(new Date()), a = (DATA.activity || []).find(x => x.date === d);
      from = Math.max(0, w.km - (a?.steps ? WALK.dayKm(a, DATA) || 0 : 0));
      const F = window.COOP?.friends?.() || [];
      pals = pals.map(p => { const t = F.find(f => f.id === p.id)?.days?.find(x => x.date === d); return { ...p, from: Math.max(0, p.km - (+t?.km || 0)) }; });
    }
    try {
      if (!window.ROUTEMAP || !(await ROUTEMAP.has(w.r.id)) && !w.r.geo) throw new Error("no map");
      el.querySelector(".hud-fallback")?.remove();
      await ROUTEMAP.draw(el, w.r, w.km, { from, pals, force: today, memo: "hud", icon: DATA.settings.walkerIcon || "🚶", photo: DATA.settings.walkerPhoto || "" });
      const keep = localStorage.getItem("mapFocus");
      setTimeout(() => { ROUTEMAP.focus(el, "us"); if (keep == null) localStorage.removeItem("mapFocus"); else localStorage.setItem("mapFocus", keep); }, 300);
    } catch {
      // no map for this route (or no internet): the trail on its own
      const pct = Math.max(0, Math.min(100, w.km / w.len * 100));
      el.innerHTML = `<div class="hud-fallback"><div class="td-trail"><i style="width:${pct}%"></i><span class="td-tw" style="left:${pct}%">${esc(DATA.settings.walkerIcon || "🚶")}</span><b>${esc(w.r.end || "🏁")}</b></div></div>`;
    }
  }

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
  // whoId: whose window it is at first (the person shown on Today), me if not given
  function quick(kind, whoId) {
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
    const pick = async id => { who = id; D = id === window.PROFILE_ID ? DATA : await desktop.personData(id).catch(() => null) || DATA; if (who === id) show(); };
    const show = () => {
      ov.querySelectorAll("[data-hq-who]").forEach(b => { const on = b.dataset.hqWho === who; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
      const a = dayOf(D), DV = dailyValues(D.entries || []), last = DV[DV.length - 1];
      f.querySelector(".muted").textContent = isW ? (last ? say("Last time: {} kg", fmt(last.weight, 1)) : "") : a.steps > 0 ? `${today === now ? "Today" : "That day"} has ${n0(a.steps)} steps${a.brisk ? ` (${n0(a.brisk)} brisk)` : ""}` : today === now ? "Today's steps so far" : "That day's steps";
      if (isW) { inp.placeholder = last ? fmt(last.weight, 1) : "70.0"; inp.value = ""; }
      else { f.querySelector(".hq-mode").hidden = !(a.steps > 0); f.mode.value = a.steps > 0 ? "add" : "set"; f.pace.value = "casual"; fill(); }
      setTimeout(() => { inp.focus(); inp.select(); }, 30);
    };
    if (whoId && whoId !== who) pick(whoId); else show();
    f.addEventListener("input", ev => { if (["v", "wmin", "wkm"].includes(ev.target.name)) sum(); });
    f.addEventListener("change", ev => {
      if (ev.target.name === "pace" || ev.target.name === "walk") sum();
      if (ev.target.name === "mode" && f.walk.checked && f.mode.value !== "set") sum();   // a walk typed already: keep it
      else if (ev.target.name === "mode") { const a = dayOf(D); f.pace.value = f.mode.value === "set" && a.brisk >= a.steps / 2 ? "brisk" : "casual"; fill(); inp.focus(); inp.select(); }
    });
    ov.addEventListener("click", ev => {
      if (ev.target === ov || ev.target.closest("[data-hq-x]")) return close();
      const b = ev.target.closest("[data-hq-who]"); if (!b) return;
      pick(b.dataset.hqWho);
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
        if (!mine) { await window.TOGETHER?.reload?.(who); window.COOP?.sync?.({ force: true }); }
      } catch (err) { toast(err.message); }
    });
  }
  // 🔄 fresh data (steps typed for someone else, the others' news), then everyone walks today's part again
  async function walkAgain(b) {
    if (b?.disabled) return;
    if (b) b.disabled = true;
    try { await refresh(); await window.COOP?.sync?.({ force: true }); await drawMap({ today: true }); }
    catch (e) { toast(e.message); }
    finally { hud?.querySelectorAll("[data-hud-refresh]").forEach(x => { x.disabled = false; }); }
  }
  document.addEventListener("click", ev => {
    const q = ev.target.closest("[data-quick]"), r = ev.target.closest("[data-hud-refresh]");
    if (!q && !r) return;
    ev.stopPropagation();
    if (q) quick(q.dataset.quick, q.dataset.who); else walkAgain(r);
  }, true);
  window.HUD = {
    quick,
    show(root, chips) {
      if (!hud) { hud = document.createElement("section"); hud.className = "hud"; hud.setAttribute("aria-label", "Your route"); hud.innerHTML = `<div class="hud-map"></div><div class="hud-over"></div>`; root.prepend(hud); }
      const h = overlay(chips);
      if (h !== lastOver) { const busy = !!hud.querySelector("[data-hud-refresh]:disabled"); hud.querySelector(".hud-over").innerHTML = lastOver = h; if (busy) hud.querySelector("[data-hud-refresh]").disabled = true; }
      drawMap().catch(e => console.warn("hud map:", e));
    },
  };
})();
