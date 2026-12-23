// 👥 Together, week by week (History → Everyone): a bar per person for each of the last 8 weeks, in km, steps or minutes;
// a click on a week shows its 7 days. Me, each person on this PC (their own data) and each friend walking together online
// (their card: share.stats.weeks for whole weeks, days + d.coop.dayLog for single days, kept by coop.merge).
// Idea from K-Fitness (Progress → Together → Week by week); our own code. Uses helpers from index.html: esc, fmt, DATA, WALK.
// It also keeps the data of the other people on this PC (TOGETHER.home), read again when older than 30 s, for Today and History.
(() => {
  const tr = s => s;
  const iso = d => d.toLocaleDateString("en-CA");
  const first = s => (s || "").trim().split(/\s+/)[0];
  const WEEKS = 8;
  const METRICS = [["km", "Kilometres"], ["steps", "Steps"], ["minutes", "Minutes"]];
  let metric = localStorage.getItem("togMetric") || "km", openWeek = null;
  const people = {};   // person id -> { d, at }

  const box = document.createElement("section");
  box.className = "card"; box.id = "togCard"; box.hidden = true;

  function mondays() {
    const t = new Date(), m = new Date(t.getFullYear(), t.getMonth(), t.getDate() - (t.getDay() + 6) % 7), L = [];
    for (let i = WEEKS - 1; i >= 0; i--) L.push(iso(new Date(m.getFullYear(), m.getMonth(), m.getDate() - 7 * i)));
    return L;
  }
  const plus = (ds, n) => { const d = new Date(ds + "T12:00"); d.setDate(d.getDate() + n); return iso(d); };

  // one person's days from their own data: steps, km (steps × stride, plus treadmill km when not in the steps), minutes moving
  function daysOf(d) {
    const out = new Map(), stride = WALK.strideM(d) / 1000, S = d.settings || {};
    const at = ds => { let x = out.get(ds); if (!x) out.set(ds, x = { steps: 0, km: 0, minutes: 0 }); return x; };
    for (const a of WALK.activity(d)) { const x = at(a.date); x.steps += a.steps || 0; x.km += a.steps ? WALK.dayKm(a, d) : 0; x.minutes += a.walkMin || 0; }
    for (const t of d.treadmill || []) { const x = at(t.date); if (!S.treadmillSteps) x.km += t.km || 0; x.minutes += t.minutes || 0; }
    for (const w of d.workouts || []) at(w.date).minutes += w.minutes || 0;
    return out;
  }
  // a friend online: the days they sent (the last 14) plus the ones kept from before; whole weeks from their stats when shared
  function friendOf(f) {
    const days = new Map();
    for (const [ds, steps, km, minutes] of DATA.coop?.dayLog?.[f.id] || []) days.set(ds, { steps, km, minutes: minutes ?? null });
    for (const x of f.days || []) days.set(x.date, { steps: x.steps || 0, km: x.km ?? (x.steps || 0) * 0.00075, minutes: x.minutes ?? null });
    const weeks = new Map((f.share?.stats?.weeks || []).map(w => [w.from, { steps: w.steps, km: w.km, minutes: w.minutes }]));
    return { days, weeks };
  }
  function sumWeek(days, monday) {
    let s = { steps: 0, km: 0, minutes: 0 }, any = false, mins = false;
    for (let i = 0; i < 7; i++) { const x = days.get(plus(monday, i)); if (!x) continue; any = true; s.steps += x.steps || 0; s.km += x.km || 0; if (x.minutes != null) { mins = true; s.minutes += x.minutes; } }
    if (!mins) s.minutes = null;
    return any ? s : null;
  }

  function list() {
    const via = DATA.coop?.via || {}, color = id => window.COOP?.colorOf?.(id) || "var(--series-2)";
    const L = [{ me: true, name: tr("You"), icon: DATA.settings.walkerIcon || "🚶", photo: DATA.settings.walkerPhoto, color: "var(--series-1)", days: daysOf(DATA), weeks: new Map() }];
    for (const { d } of home()) L.push({ id: d.coop?.me, name: first(d.settings.name), icon: d.settings.walkerIcon || "🚶", photo: d.settings.walkerPhoto, color: color(d.coop?.me), days: daysOf(d), weeks: new Map() });
    for (const f of Object.values(DATA.coop?.friends || {}).filter(f => via[f.id] !== "home").sort((a, b) => a.id.localeCompare(b.id)))
      L.push({ id: f.id, name: f.name || tr("Your friend"), icon: f.icon || "🚶", photo: f.photo, color: color(f.id), ...friendOf(f), online: true });
    return L;
  }
  // the other people on this PC with their data; what's older than 30 s is read again, and what's on screen drawn when it comes
  function data(id) {
    const c = people[id];
    if (!c || Date.now() - c.at > 30e3) load(id);
    return c?.d || null;
  }
  const home = () => (window.PEOPLE || []).filter(p => p.id !== window.PROFILE_ID).map(p => ({ id: p.id, d: data(p.id) })).filter(x => x.d?.settings?.setupDone);
  async function load(id) {
    people[id] = { d: people[id]?.d || null, at: Date.now() };
    try { people[id].d = await desktop.personData(id); } catch {}
    window.renderToday?.(); window.renderHistory?.();
  }

  const value = (x, m) => x == null || x[m] == null ? null : x[m];
  const txt = (v, m) => v == null ? tr("no data") : m === "km" ? `${fmt(v, 1)} km` : m === "steps" ? `${Math.round(v).toLocaleString()} ${tr("steps")}` : `${Math.round(v).toLocaleString()} min`;
  const loc = () => "en-GB";
  const short = ds => new Date(ds + "T12:00").toLocaleDateString(loc(), { day: "numeric", month: "short" });

  function render() {
    if (!DATA?.settings) return;
    const L = list();
    box.hidden = L.length < 2;
    if (box.hidden) return;
    const M = mondays(), thisMon = M[M.length - 1], today = iso(new Date());
    // the groups: weeks, or the 7 days of the week opened
    const groups = openWeek ? Array.from({ length: 7 }, (_, i) => plus(openWeek, i)).map(ds => ({ key: ds, label: new Date(ds + "T12:00").toLocaleDateString(loc(), { weekday: "short", day: "numeric" }), later: ds > today,
        vals: L.map(p => value(p.days.get(ds), metric) ?? (p.days.has(ds) || p.online ? null : 0)) }))
      : M.map(m => ({ key: m, label: short(m), vals: L.map(p => value(p.weeks.get(m) || sumWeek(p.days, m), metric) ?? (p.online ? null : 0)) }));
    const max = Math.max(1e-9, ...groups.flatMap(g => g.vals.map(v => v || 0)));
    const title = openWeek ? (openWeek === thisMon ? tr("This week") : tr("Week of {}").replace("{}", short(openWeek))) : tr("👥 Together, week by week");
    const totals = L.map((p, i) => openWeek ? groups.reduce((t, g) => g.vals[i] == null ? t : (t ?? 0) + g.vals[i], null) : groups[groups.length - 1].vals[i]);
    box.innerHTML = `<div class="chart-head"><h2 style="margin:0">${openWeek ? `<button type="button" class="link" data-tog-back title="${esc(tr("All weeks"))}">←</button> ` : ""}${esc(title)}</h2>
        <div class="seg" role="group">${METRICS.map(([k, t]) => `<button type="button" data-tog="${k}" class="${metric === k ? "on" : ""}">${esc(tr(t))}</button>`).join("")}</div></div>
      <div class="tog-bars" role="img" aria-label="${esc(title)}">${groups.map(g => {
        const tip = `${g.label}\n${L.map((p, i) => `${p.name}: ${txt(g.vals[i], metric)}`).join("\n")}`;
        return `<div class="tog-g ${g.later ? "later" : ""} ${openWeek ? "" : "open"}" ${openWeek ? "" : `data-tog-week="${g.key}"`} title="${esc(tip + (openWeek ? "" : "\n" + tr("Click to see its days")))}">
          <div class="tog-col">${g.vals.map((v, i) => `<i style="height:${v ? Math.max(2, v / max * 100) : 0}%;background:${L[i].color}"></i>`).join("")}</div><small>${esc(g.label)}</small></div>`;
      }).join("")}</div>
      <p class="tog-leg">${L.map((p, i) => `<span><i style="background:${p.color}"></i>${esc(p.icon)} <b data-notr>${esc(p.name)}</b>: ${esc(txt(totals[i], metric))}</span>`).join("")}<span class="muted">${esc(openWeek ? tr("that week") : tr("this week"))}</span></p>
      ${metric === "minutes" && L.some(p => p.online && groups.every(g => g.vals[L.indexOf(p)] == null)) ? `<p class="hint">${esc(tr("Minutes from friends online come from their weekly stats or their days, when they share them."))}</p>` : ""}
      ${openWeek && L.some(p => p.online && ![...Array(7).keys()].some(i => p.days.has(plus(openWeek, i)))) ? `<p class="hint">${esc(tr("Friends online send only their last 14 days; from now on they're kept here, so older weeks fill in with time."))}</p>` : ""}`;
  }

  box.addEventListener("click", e => {
    const b = e.target.closest("[data-tog]"); if (b) { metric = b.dataset.tog; localStorage.setItem("togMetric", metric); return render(); }
    if (e.target.closest("[data-tog-back]")) { openWeek = null; return render(); }
    const w = e.target.closest("[data-tog-week]"); if (w) { openWeek = w.dataset.togWeek; render(); }
  });
  window.TOGETHER = { list, sumWeek, plus, home, data, reload: load, box, render };   // for Today and the History tab (history.js puts the card in its place)
})();
