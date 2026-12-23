// Activity tab: log a day's steps, and Samsung Health's (the past days are in History → Day by day, days.js, since 2026-12-23;
// water was taken out 2026-12-19, old values stay in the data). The route card is treadmill.js, the exercise card exercise.js.
// Uses helpers from index.html: $, api, toast, esc, fmt, fmtDate, refresh, DATA.
(() => {
  const root = document.getElementById("tab-activity");
  const iso = d => d.toLocaleDateString("en-CA");
  const n0 = v => v == null ? "–" : Math.round(v).toLocaleString();

  root.innerHTML = `
    <nav class="seg subtabs" id="actNav" aria-label="Activity"><button data-sub="steps">👟 Steps and route</button><button data-sub="exercise">💪 Exercise</button></nav>
    <section class="card" id="actLog">
      <div class="chart-head"><h2 style="margin:0">Log a day</h2>
        <button type="button" id="shImport" title="Choose the folder you exported from Samsung Health">⇪ Import from Samsung Health…</button>
        <input type="file" id="shFolder" webkitdirectory multiple hidden></div>
      <form id="actForm" class="row">
        <label id="actWhoL" hidden>Who <select name="who"></select></label>
        <label>Date <input type="date" name="date" required></label>
        <label>Steps <input type="number" name="steps" min="0" step="1" placeholder="8000"></label>
        <label>Km <input type="number" name="km" min="0" max="200" step="0.01" placeholder="5.5"></label>
        <label title="Brisk walking takes longer steps (75.5 cm where casual is 68.5), so the same steps make more km, and it goes faster">Pace <select name="pace"><option value="casual">🚶 Casual</option><option value="brisk">🏃 Brisk</option></select></label>
        <input type="hidden" name="walkMin">
        <label class="act-walk" id="actWalkL" title="For the badges of a single walk: 30 minutes, an hour, 3 km, 5 km…"><span><input type="checkbox" name="walk"> 🚶 One walk, without stopping</span></label>
        <label id="actWminL" hidden>Minutes <input type="number" name="wmin" min="1" max="1440" step="1" style="width:90px"></label>
        <span class="muted act-est" id="actEst" aria-live="polite"></span>
        <input type="hidden" name="water">
        <label style="flex:1;min-width:160px">Note <input type="text" name="note" placeholder="optional"></label>
        <input type="hidden" name="oldDate">
        <div class="act-has" id="actHas" hidden></div>
        <button class="primary" type="submit" id="actSave">Save day</button>
        <button type="button" class="link" id="actCancel" hidden>Cancel edit</button>
      </form>
      <details class="howto" style="margin:10px 0 0"><summary>How it works</summary><p class="muted" style="margin:6px 0 0">Type the steps (or only the km): the km and the time are worked out (your stride from your height, walking at 4.8 km/h). For a day that already has data, you choose whether what you type adds to it or replaces it. Tick 🚶 One walk when it was a single walk: it counts for the badges for long and fast walks. Type its km and minutes too if your phone or watch measured them, and they're used as they are.</p></details>
      <p class="hint" style="margin:8px 0 0"><a href="#" data-goto="history:days">📆 Past days, to look at or change, are in History</a></p>
    </section>
`;

  // Activity's own tabs: 💪 Exercise is one card (exercise.js), everything else is Steps and route
  let sub = localStorage.getItem("actSub") === "exercise" ? "exercise" : "steps";
  function showSub(name) {
    if (name) sub = name === "exercise" ? name : "steps";
    localStorage.setItem("actSub", sub);
    root.querySelectorAll("#actNav button").forEach(b => { b.classList.toggle("on", b.dataset.sub === sub); b.setAttribute("aria-pressed", b.dataset.sub === sub); });
    root.querySelectorAll("section.card").forEach(el => el.classList.toggle("sub-off", (el.id === "exCard") !== (sub === "exercise")));
  }
  window.ACTIVITY_TAB = showSub;
  root.querySelector("#actNav").addEventListener("click", ev => { const b = ev.target.closest("[data-sub]"); if (b) { showSub(b.dataset.sub); window.scrollTo(0, 0); } });

  const form = root.querySelector("#actForm");
  form.date.value = iso(new Date());

  // 👤 with more people on this PC, a day can be logged for one of them too (their own data; main.js person-log-day)
  const firstName = s => (s || "").trim().split(/\s+/)[0];
  let otherHad = null, otherKey = "";
  function fillWho() {
    const P = (window.PEOPLE || []).filter(p => p.id !== window.PROFILE_ID), sel = form.who, ids = P.map(p => p.id).join(",");
    root.querySelector("#actWhoL").hidden = !P.length;
    if (sel.dataset.ids === ids) return;
    const v = sel.value; sel.dataset.ids = ids;
    sel.innerHTML = `<option value="">${esc(tr("Me"))}</option>` + P.map(p => `<option value="${esc(p.id)}">${esc(p.icon || "")} ${esc(firstName(p.name))}</option>`).join("");
    sel.value = P.some(p => p.id === v) ? v : "";
  }
  // what the other person's chosen day has already
  async function loadOther() {
    const who = form.who.value, key = who + "|" + form.date.value;
    if (!who || key === otherKey) return;
    otherKey = key; otherHad = null;
    try { otherHad = await desktop.personDay(who, form.date.value); } catch {}
    hint();
  }
  function resetForm() {
    const who = form.who.value;
    form.reset(); form.date.value = iso(new Date()); form.oldDate.value = ""; form.who.value = who; otherKey = "";
    root.querySelector("#actSave").textContent = "Save day";
    root.querySelector("#actCancel").hidden = true; hint();
  }
  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    const b = Object.fromEntries(new FormData(form).entries()), inIt = b.mode === "in", add = b.mode !== "replace" && !inIt, isWalk = !!b.walk && !b.oldDate, wmin = +b.wmin || 0, who = b.oldDate ? "" : b.who;
    delete b.mode; delete b.who; delete b.walk; delete b.wmin;
    // steps typed (or only km → steps from the stride); 🚶 casual or 🏃 brisk (longer stride, faster); km and time worked out
    const was = b.oldDate ? DATA.activity.find(a => a.date === b.oldDate) : null, samePace = was && b.pace === paceOf(was);   // changing a day
    const PD = who ? await desktop.personData(who).catch(() => null) || DATA : DATA;   // their height, their stride
    const km = parseFloat(String(b.km || "").replace(",", ".")), brisk = b.pace === "brisk";
    delete b.km; delete b.pace;   // typed km kept only for 🚶 one walk (measured, 2026-12-23); for a day not: the km and time always come from the steps and the stride (the user decided 2026-12-20)
    const est = b.steps === "" && km > 0 ? Math.round(km * 1000 / WALK.strideM(PD, brisk)) : null;
    if (est) b.steps = String(est);
    const typed = b.steps !== "" ? +b.steps : null;
    // a day that has something already (water from Today's +1 glass, steps from earlier…):
    // add what's typed to it (the default), or replace; boxes left empty keep what it had
    // the other person's day read again now, so the sum is never made on old numbers
    if (who) try { otherHad = await desktop.personDay(who, b.date); otherKey = who + "|" + b.date; } catch (err) { return toast(err.message); }
    const had = !b.oldDate && (who ? otherHad : DATA.activity.find(a => a.date === b.date));
    if (isWalk && !(typed > 0)) return toast("Type the walk's steps");
    if (isWalk && km > 0 && !WALK.kmFit(typed, km)) return toast(`${fmt(km, 2)} km don't fit ${n0(typed)} steps: check both`);
    if (had && inIt && isWalk && typed > (had.steps || 0)) return toast(`The day has ${n0(had.steps || 0)} steps, fewer than this walk: choose ➕ adds to it`);
    // the same steps typed again for a day that has them: most likely the same walk twice, not a second walk
    if (had && add && b.steps !== "" && +b.steps === +had.steps && !confirm(tr(`This day already has ${(+had.steps).toLocaleString()} steps. Add another ${(+b.steps).toLocaleString()} (OK), or keep the day as it is (Cancel)?`))) return;
    let msg = est ? `Day saved: about ${est.toLocaleString()} steps from ${fmt(km, 2)} km` : "Day saved";
    if (had) for (const k of ["steps", "water", "note"]) {
      const old = had[k] == null || had[k] === "" ? null : had[k];
      if (b[k] === "") { if (old != null) b[k] = String(old); }
      else if (inIt && k === "steps") b[k] = String(old);   // the walk is part of the day already: only marked
      else if (add && k !== "note" && old != null) b[k] = String(+old + +b[k]);
    }
    // how many of the day's steps were brisk: added to what it had, or the new count when replacing
    // (a day being changed keeps its mix when the pace is left as it was: only the steps typed more or less change it)
    b.brisk = samePace && typed != null ? String(Math.max(0, Math.min(typed, (was.brisk || 0) + (brisk ? typed - (was.steps || 0) : 0)))) : had && inIt ? String(Math.max(had.brisk || 0, brisk ? typed : 0)) : typed == null ? String(had?.brisk ?? "") : String((had && add ? had.brisk || 0 : 0) + (brisk ? typed : 0));
    // the day's walking time from its steps (casual 4.8 km/h, brisk 5.5 km/h)
    b.walkMin = b.steps !== "" ? String(WALK.dayMin({ steps: +b.steps, brisk: +b.brisk || 0 }, PD)) : String(had?.walkMin ?? "");
    if (isWalk) { b.walk = WALK.oneWalk(typed, brisk, wmin, PD, km); msg = `🚶 Walk saved: ${fmt(b.walk.km, 2)} km in ${b.walk.minutes} min, ${fmt(b.walk.km / b.walk.minutes * 60, 1)} km/h`; }
    else if (had && add && had.steps != null && b.steps !== "") msg = `Added: the day now has ${(+b.steps).toLocaleString()} steps`;
    try {
      if (who) {
        await desktop.personLogDay(who, b.date, b); resetForm(); window.COOP?.sync({ force: true });   // their walker moves on the road now
        return toast(`👤 ${tr("Saved for {}").replace("{}", firstName((window.PEOPLE || []).find(p => p.id === who)?.name))} · ${tr(msg)}`);
      }
      await refresh(await api("PUT", "/api/activity/" + b.date, b)); resetForm();
      toast(was ? "Day updated" : msg);
      if (was) return showTab("history:days");   // back where the change started
      // the route card is just below: bring it into view so the walker can be seen moving on
      document.getElementById("routeCard")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    catch (err) { toast(err.message); }
  });
  root.querySelector("#actCancel").addEventListener("click", () => { resetForm(); showTab("history:days"); });
  // show the steps that minutes alone would give
  form.addEventListener("input", hint);
  form.addEventListener("change", hint);
  // what the chosen day has already, and add or replace (shown only for a day with data, when not editing a row)
  function hint() {
    // what's worked out from what's typed: steps from km, or km from steps, and the time
    const km = parseFloat(String(form.km.value).replace(",", ".")), st = +form.steps.value, bk = form.pace.value === "brisk";
    const est = !form.steps.value && km > 0 ? Math.round(km * 1000 / WALK.strideM(DATA, bk)) : null;
    const n = st > 0 ? st : est || 0, kmShow = n ? WALK.dayKm({ steps: n, brisk: bk ? n : 0 }, DATA) : 0;
    root.querySelector("#actEst").textContent = !kmShow ? "" : [est ? `≈ ${est.toLocaleString()} steps` : `≈ ${fmt(kmShow, 1)} km`, `≈ ${WALK.dayMin({ steps: n, brisk: bk ? n : 0 }, DATA)} min`].filter(Boolean).join(" · ");
    root.querySelector("#actWalkL").hidden = !!form.oldDate.value;
    const walking = form.walk.checked && !form.oldDate.value;
    root.querySelector("#actWminL").hidden = !walking;
    form.wmin.placeholder = n ? WALK.dayMin({ steps: n, brisk: bk ? n : 0 }, DATA) : "";
    // the empty boxes show, in grey, what's worked out from the others as you type
    form.km.placeholder = n ? fmt(kmShow, 2) : "5.5";
    form.steps.placeholder = est || "8000";
    if (walking && n) {   // one walk: its km (typed as measured, or worked out), minutes and speed
      const w = WALK.oneWalk(n, bk, +form.wmin.value || 0, DATA, km);
      root.querySelector("#actEst").textContent = km > 0 && !w.real ? `⚠️ ${fmt(km, 2)} km don't fit ${n0(n)} steps` : `${est ? `≈ ${n0(est)} steps · ` : ""}${w.real ? "" : "≈ "}${fmt(w.km, 2)} km · ${w.minutes} min · ${fmt(w.km / w.minutes * 60, 1)} km/h`;
      form.wmin.placeholder = WALK.oneWalk(n, bk, 0, DATA, km).minutes;
    }
    fillWho();
    const who = form.oldDate.value ? "" : form.who.value;
    if (who && otherKey !== who + "|" + form.date.value) loadOther();
    const box = root.querySelector("#actHas"), had = !form.oldDate.value && (who ? otherHad : (DATA?.activity || []).find(a => a.date === form.date.value));
    const parts = had ? [had.steps != null && `${(+had.steps).toLocaleString()} steps`, had.walkMin && `${had.walkMin} min walking`].filter(Boolean) : [];
    box.hidden = !parts.length;
    if (!parts.length) return;
    let mode = form.querySelector("[name=mode]:checked")?.value || "add";
    if (mode === "in" && !walking) mode = "add";
    const typed = form.steps.value !== "" ? +form.steps.value : est;
    box.innerHTML = `<span>${tr("This day already has {}. What you type:").replace("{}", `<b>${parts.join(" · ")}</b>`)}</span>
      <label><input type="radio" name="mode" value="add" ${mode === "add" ? "checked" : ""}> ➕ adds to it</label>
      <label><input type="radio" name="mode" value="replace" ${mode === "replace" ? "checked" : ""}> ✏️ replaces it</label>
      ${walking ? `<label><input type="radio" name="mode" value="in" ${mode === "in" ? "checked" : ""}> 🚶 is already in it (just mark the walk)</label>` : ""}
      ${mode === "add" && typed && had.steps != null ? `<span class="muted">→ ${(+had.steps).toLocaleString()} + ${typed.toLocaleString()} = <b>${(+had.steps + typed).toLocaleString()}</b> steps</span>` : ""}`;
  }
  const paceOf = a => a.brisk && a.brisk >= a.steps / 2 ? "brisk" : "casual";   // the pace shown for a day: what most of its steps were
  // ✏️ a day from History → Day by day, to change it here
  window.ACTIVITY_EDIT = date => {
    const a = DATA.activity.find(x => x.date === date) || { date };
    showTab("activity:steps");
    form.date.value = a.date; form.oldDate.value = a.date; form.who.value = "";
    form.steps.value = a.steps ?? ""; form.km.value = ""; form.walkMin.value = ""; form.pace.value = paceOf(a); form.water.value = a.water ?? ""; form.note.value = a.note || "";
    root.querySelector("#actSave").textContent = "Update day";
    root.querySelector("#actCancel").hidden = false; hint();
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // ---------- import from a Samsung Health export (Settings → Download personal data) ----------
  // Its CSVs have one extra line before the header row.
  function shCsv(text) {
    const L = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim());
    const h = L[1]?.split(",") || [];
    return L.slice(2).map(l => { const v = l.split(","); return Object.fromEntries(h.map((k, i) => [k, v[i]])); });
  }
  async function shRead(files) {
    const pick = re => files.find(f => re.test(f.name));
    const ped = pick(/^com\.samsung\.shealth\.tracker\.pedometer_day_summary\..*\.csv$/i) || pick(/^com\.samsung\.shealth\.step_daily_trend\..*\.csv$/i);
    if (!ped) throw new Error("No Samsung Health step file in that folder. Choose the folder named samsunghealth_… that the export made.");
    const days = new Map();
    for (const r of shCsv(await ped.text())) {
      const date = String(r.day_time || "").slice(0, 10), steps = +(r.step_count ?? r.count);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isFinite(steps)) continue;
      // the phone and the "all devices" total can both be listed: keep the highest
      const cur = days.get(date);
      if (!cur || steps > cur.steps) days.set(date, { date, steps, walkMin: r.active_time ? Math.round(+r.active_time / 60000) : null, source: "samsung" });
    }
    const hf = pick(/^com\.samsung\.health\.height\..*\.csv$/i);
    const hs = hf ? shCsv(await hf.text()).map(r => +r.height).filter(h => h >= 100 && h <= 250) : [];
    return { days: [...days.values()].sort((a, b) => a.date < b.date ? -1 : 1), height: hs.length ? hs[hs.length - 1] : null };
  }
  root.querySelector("#shImport").onclick = () => root.querySelector("#shFolder").click();
  root.querySelector("#shFolder").addEventListener("change", async ev => {
    const files = [...ev.target.files]; ev.target.value = "";
    if (!files.length) return;
    let r;
    try { r = await shRead(files); } catch (err) { return toast(err.message, 7000); }
    if (!r.days.length) return toast("No steps found in that export.");
    const have = new Map((DATA.activity || []).map(a => [a.date, a]));
    const fresh = r.days.filter(d => !have.has(d.date)).length;
    const changed = r.days.filter(d => have.has(d.date) && have.get(d.date).steps !== d.steps).length;
    const setH = r.height && !DATA.settings.heightCm;
    const msg = `Samsung Health: ${r.days.length} days of steps, ${fmtDate(r.days[0].date)} to ${fmtDate(r.days[r.days.length - 1].date)}.\n\n`
      + `• ${fresh} new day${fresh === 1 ? "" : "s"}\n• ${changed} day${changed === 1 ? "" : "s"} where the steps change\n• ${r.days.length - fresh - changed} already the same\n`
      + (setH ? `• Your height, ${r.height} cm, goes into Settings (for your BMI)\n` : "")
      + `\nNotes you typed stay as they are. Import?`;
    if (!confirm(msg)) return;
    try {
      await refresh(await api("POST", "/api/activity/import", { days: r.days, heightCm: setH ? r.height : null }));
      toast(`${r.days.length} days imported${setH ? ", height set" : ""}`, 4000);
    } catch (err) { toast(err.message, 6000); }
  });

  window.renderActivity = () => { showSub(); hint(); };
})();
