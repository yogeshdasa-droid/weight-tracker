// 🎯 Keep it (2026-12-23, the user asked): what comes after the goal. When the 7-day average reaches the goal weight, the aim
// changes from losing to staying there: a range around the goal (± settings.keepBand, 1 kg at first), a kind note when the
// average leaves it, the weeks kept in a row (badges keep-1 … keep-52) and a waist under half the height.
// Everything is worked out from the weigh-ins, nothing is stored but the range (keepBand) and keepAfter ("I want to lose
// again": only an average reached after that day counts). Every function takes a person's data, so it works for the others
// on this PC and for the badges too.
// Uses helpers from index.html: DATA, dailyValues, trendSeries, fmt, esc, api, refresh, toast, showTab, gotoMeasures.
(() => {
  const DAY = 864e5;
  const BANDS = [0.5, 1, 1.5, 2];
  const iso = d => d.toLocaleDateString("en-CA");
  const at = ds => new Date(ds + "T12:00").getTime();
  const plus = (ds, n) => { const d = new Date(ds + "T12:00"); d.setDate(d.getDate() + n); return iso(d); };
  const up1 = v => Math.ceil(v * 10 - 1e-6) / 10;

  // the range to stay in: goal ± band; the low end is never under a healthy weight (BMI 18.5) for the height
  function range(S) {
    const band = BANDS.includes(+S.keepBand) ? +S.keepBand : 1, g = +S.goal;
    const healthy = S.heightCm ? up1(18.5 * (S.heightCm / 100) ** 2) : 0;
    return { band, goal: g, lo: Math.max(+(g - band).toFixed(2), Math.min(g, healthy)), hi: +(g + band).toFixed(2) };
  }

  const memo = new WeakMap();
  function state(D = DATA) {
    const S = D?.settings || {}, E = D?.entries || [], today = iso(new Date());
    if (!E.length || !(+S.goal > 0)) return { on: false };
    const key = [today, E.length, S.goal, S.keepBand, S.keepAfter, S.heightCm, S.startWeight].join("|");
    const hit = memo.get(E);
    if (hit?.key === key) return hit.v;
    const v = work(S, E, today);
    memo.set(E, { key, v });
    return v;
  }
  function work(S, E, today) {
    const T = trendSeries(E), goal = +S.goal, r = range(S);
    if (!(+S.startWeight > goal)) return { on: false, ...r };
    // reached: the average at the goal with 3+ days weighed that week, or on two weigh-ins in a row (one light day isn't it)
    const i = T.findIndex((p, k) => p.v <= goal + 1e-6 && (!S.keepAfter || p.date > S.keepAfter) && (p.n >= 3 || (k > 0 && T[k - 1].v <= goal + 1e-6)));
    if (i < 0) return { on: false, ...r };
    const since = T[i].date, now = T[T.length - 1], days = dailyValues(E);
    const over = Math.max(0, now.v - r.hi), under = Math.max(0, r.lo - now.v);
    const where = over >= 0.05 ? "over" : under >= 0.05 ? "under" : "in";
    // weeks of 7 days from the day it was reached: kept when their average is in the range; a week with no weigh-in is let off
    let run = 0, best = 0, total = 0;
    const weeks = [];
    for (let a = since; plus(a, 6) < today; a = plus(a, 7)) {
      const b = plus(a, 6), L = days.filter(e => e.date >= a && e.date <= b);
      if (!L.length) { weeks.push({ from: a, avg: null, ok: null }); continue; }
      const avg = L.reduce((t, e) => t + e.weight, 0) / L.length, ok = avg < r.hi + 0.05 && avg > r.lo - 0.05;
      weeks.push({ from: a, avg, ok });
      if (ok) { run++; total++; best = Math.max(best, run); } else run = 0;
    }
    const daysIn = Math.round((at(today) - at(since)) / DAY);   // days since the goal was reached
    return { on: true, ...r, since, avg: now.v, where, by: over || under, run, best, total, weeks, daysIn, nextIn: 7 - daysIn % 7 };
  }

  // 📏 the waist to aim for: under half the height
  function waist(D = DATA) {
    const h = D?.settings?.heightCm, M = (D?.measures || []).filter(m => m.waist != null), last = M[M.length - 1];
    if (!h) return null;
    const half = h / 2;
    return { half, last: last?.waist ?? null, date: last?.date || null, toGo: last ? Math.max(0, last.waist - half) : null, ok: last ? last.waist <= half : false,
      old: last ? Math.floor((Date.now() - at(last.date)) / DAY) : null };
  }

  const kg = v => fmt(v, 1);
  const weeksTxt = n => `${n} ${n === 1 ? "week" : "weeks"}`;
  const whereTxt = k => k.where === "in" ? "✓ in range" : `${kg(k.by)} kg ${k.where === "over" ? "over" : "under"}`;

  // the range as a bar: green is where to stay, the mark is the 7-day average
  function gauge(k) {
    const pad = Math.max(0.6, (k.hi - k.lo) * 0.45), a = Math.min(k.lo - pad, k.avg - 0.2), b = Math.max(k.hi + pad, k.avg + 0.2);
    const x = v => ((v - a) / (b - a) * 100).toFixed(1);
    return `<div class="kg" role="img" aria-label="${esc(`7-day average ${kg(k.avg)} kg; range ${kg(k.lo)} to ${kg(k.hi)} kg`)}">
      <div class="kg-t"><i class="kg-ok" style="left:${x(k.lo)}%;right:${(100 - x(k.hi)).toFixed(1)}%"></i><i class="kg-g" style="left:${x(k.goal)}%"></i><i class="kg-m ${k.where}" style="left:${x(k.avg)}%"></i></div>
      <div class="kg-l"><span style="left:${x(k.lo)}%">${kg(k.lo)}</span><span style="left:${x(k.hi)}%">${kg(k.hi)}</span></div></div>`;
  }

  // the panel on Today (for me, or for another person on this PC)
  function panel(D = DATA) {
    const k = state(D), w = waist(D);
    const kept = k.run ? `<b>${weeksTxt(k.run)}</b> kept${k.best > k.run ? ` · best ${k.best}` : ""}` : k.weeks.length ? `average ${kg(k.avg)} kg` : `first week: ${k.nextIn} ${k.nextIn === 1 ? "day" : "days"} to go`;
    const wt = !w ? "" : w.last == null ? "measure your waist" : w.ok ? `waist ${kg(w.last)} cm ✓` : `waist: ${kg(w.toGo)} cm to go`;
    return `<h4>⚖️ Keep it <span class="${k.where === "in" ? "good" : "bad"}">${whereTxt(k)}</span></h4>${gauge(k)}
      <div class="kp-l"><small>${kept}</small>${wt ? `<small title="Under half your height (${kg(w.half)} cm) is the healthy side">📏 ${wt}</small>` : ""}</div>`;
  }

  /* ---------- the card on the Weight tab: the range, the weeks, and the way back to losing ---------- */
  const card = document.createElement("section");
  card.className = "card"; card.id = "keepCard"; card.hidden = true;
  document.getElementById("stats")?.after(card);
  function render() {
    const k = state();
    card.hidden = !k.on;
    if (!k.on) { card.innerHTML = ""; return; }
    const w = waist(), next = [1, 4, 12, 26, 52].find(n => n > k.best);
    const say = k.where === "in" ? `Your 7-day average is <b>${kg(k.avg)} kg</b>, inside your range. This is the hard part, and you're doing it.`
      : k.where === "over" ? `Your 7-day average is <b>${kg(k.avg)} kg</b>, ${kg(k.by)} kg over your range. It happens: a longer walk most days, or a look at snacks and drinks, usually brings it back in a couple of weeks.`
      : `Your 7-day average is <b>${kg(k.avg)} kg</b>, ${kg(k.by)} kg under your range. You don't need to lose more: eat a little more, enough protein, and keep moving.`;
    card.innerHTML = `<div class="chart-head"><h2 style="margin:0">🎯 Keep it <span class="muted" style="font-size:13px;font-weight:400">goal reached on ${fmtDate(k.since)}</span></h2>
        <div class="row" style="align-items:center;gap:8px"><span class="muted">Range</span><div class="seg" role="group" aria-label="Range around your goal">${BANDS.map(b => `<button type="button" data-keep-band="${b}" class="${b === k.band ? "on" : ""}" aria-pressed="${b === k.band}">±${b} kg</button>`).join("")}</div></div></div>
      <p style="margin:4px 0 10px">${say}</p>${gauge(k)}
      ${k.weeks.length ? `<div class="kw" aria-label="Weeks since you reached your goal">${k.weeks.slice(-26).map(x => `<i class="${x.ok == null ? "" : x.ok ? "ok" : "no"}" title="${esc(`Week from ${fmtDate(x.from)}: ${x.avg == null ? "no weigh-in" : `${kg(x.avg)} kg on average${x.ok ? " ✓" : ""}`}`)}">${x.ok ? "✓" : x.ok == null ? "·" : "–"}</i>`).join("")}</div>` : ""}
      <p class="muted" style="margin:8px 0 0">${k.run ? `<b>${weeksTxt(k.run)} kept in a row.</b> ` : ""}${next ? `Next badge at ${weeksTxt(next)}. ` : ""}${k.nextIn === 1 ? "This week closes today." : `This week closes in ${k.nextIn} days.`} A week counts when its average is inside the range.${w ? ` 📏 Next aim: a waist under half your height, ${kg(w.half)} cm${w.last != null ? (w.ok ? " (you're there ✓)" : ` (${kg(w.toGo)} cm to go)`) : ""}.` : ""}</p>
      <p style="margin:8px 0 0"><button type="button" class="link" data-keep-lose>I want to lose more weight…</button></p>`;
  }

  /* ---------- once, when the goal is reached: what happens now ---------- */
  const seenKey = () => `${DATA.settings.goal}|${DATA.settings.keepAfter || ""}`;
  function welcome() {
    const k = state();
    if (!k.on || !DATA.settings.setupDone || localStorage.getItem("keepSeen") === seenKey() || document.querySelector(".overlay.show, .hq-ov, .ph-ov")) return;
    localStorage.setItem("keepSeen", seenKey());
    const ov = document.createElement("div");
    ov.className = "overlay show"; ov.id = "keepHello"; ov.style.alignItems = "center";
    const draw = () => { const r = state(); ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="You reached your goal" style="max-width:520px;text-align:center">
      <div style="font-size:56px;line-height:1.2" aria-hidden="true">🎉</div><h2 style="font-size:24px;margin:4px 0 8px">You reached your goal!</h2>
      <p>Your 7-day average is <b>${kg(r.avg)} kg</b>. Losing it is done. From today the app helps you <b>keep it</b>: stay between <b>${kg(r.lo)}</b> and <b>${kg(r.hi)} kg</b>, and every week inside counts.</p>
      <p class="muted" style="margin:14px 0 6px">How much room do you want around ${kg(r.goal)} kg?</p>
      <div class="seg" role="group" aria-label="Range around your goal">${BANDS.map(b => `<button type="button" data-keep-band="${b}" class="${b === r.band ? "on" : ""}">±${b} kg</button>`).join("")}</div>
      <div style="margin-top:20px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button type="button" class="primary" data-keep-ok>💪 Keep it</button><button type="button" data-keep-lose>I want to lose more</button></div></div>`; };
    draw();
    document.body.appendChild(ov);
    ov.querySelector(".primary").focus();
    window.TREADMILL?.confetti?.();
    ov.redraw = draw;
  }
  document.addEventListener("click", async ev => {
    const ov = document.getElementById("keepHello"), b = ev.target.closest("[data-keep-band]");
    if (b) {
      try { await refresh(await api("PUT", "/api/settings", { keepBand: +b.dataset.keepBand })); ov?.redraw(); } catch (e) { toast(e.message); }
      return;
    }
    if (ev.target.closest("[data-keep-ok]")) return ov?.remove();
    if (ev.target.closest("[data-keep-lose]")) {
      ov?.remove(); newGoal();
    }
  });
  // a new, lower goal: the app goes back to losing until the average gets there
  function newGoal() {
    const k = state(), S = DATA.settings, low = S.heightCm ? up1(18.5 * (S.heightCm / 100) ** 2) : 30;
    const ov = document.createElement("div");
    ov.className = "hq-ov";
    ov.innerHTML = `<form class="hq" autocomplete="off"><h3>🎯 A new goal</h3><p class="muted">Now: ${kg(k.goal)} kg. The app goes back to losing until your 7-day average gets there.</p>
      <input name="v" inputmode="decimal" aria-label="New goal (kg)" placeholder="${kg(Math.max(low, k.goal - 1))}">
      <p class="muted hq-sum" role="status"></p>
      <div class="row"><button type="button" data-x>Cancel</button><button class="primary" type="submit">Save</button></div></form>`;
    document.body.appendChild(ov);
    const f = ov.querySelector("form"), close = () => ov.remove(), msg = f.querySelector(".hq-sum");
    f.v.focus();
    ov.addEventListener("click", e => { if (e.target === ov || e.target.closest("[data-x]")) close(); });
    ov.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const v = parseFloat(String(f.v.value).replace(",", "."));
      if (!(v >= 30 && v <= 400)) return f.v.focus();
      if (v < low) { msg.textContent = `Under ${kg(low)} kg is below the healthy range for your height.`; return; }
      try {
        // a lower goal is reached afresh by itself; the same one, or a higher one, only counts from tomorrow
        await refresh(await api("PUT", "/api/settings", { goal: v, keepAfter: v < k.goal ? S.keepAfter || "" : iso(new Date()) }));
        toast(`New goal: ${kg(v)} kg`); close();
      } catch (err) { toast(err.message); }
    });
  }

  const css = document.createElement("style");
  css.textContent = `
  .kg { margin: 10px 0 4px; } .kg-t { position: relative; height: 12px; border-radius: 99px; background: color-mix(in srgb, var(--text-secondary) 22%, transparent); }
  .kg-t i { position: absolute; top: 0; bottom: 0; } .kg-ok { background: color-mix(in srgb, #2fa35c 78%, transparent); border-radius: 99px; }
  .kg-g { width: 2px; margin-left: -1px; background: rgba(255,255,255,.75); }
  .kg-t .kg-m { top: 50%; bottom: auto; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%; background: #fff; border: 4px solid #2fa35c; box-shadow: 0 1px 5px rgba(0,0,0,.4); }
  .kg-t .kg-m.over, .kg-t .kg-m.under { border-color: var(--accent-2); }
  .kg-l { position: relative; height: 17px; margin-top: 4px; } .kg-l span { position: absolute; transform: translateX(-50%); font-size: 11.5px; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
  .kw { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 10px; }
  .kw i { width: 24px; height: 24px; border-radius: 8px; display: grid; place-items: center; font-style: normal; font-size: 13px; font-weight: 800; color: var(--text-secondary); background: var(--grid); }
  .kw .ok { background: #2fa35c; color: #fff; } .kw .no { background: color-mix(in srgb, var(--accent-2) 45%, var(--grid)); color: var(--text-primary); }`;
  document.head.appendChild(css);

  window.KEEP = { state, waist, range, gauge, panel, render, welcome, whereTxt, weeksTxt, BANDS };
})();
