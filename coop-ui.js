// Walk together (co-op), the page side: builds this person's progress card, shares it every few minutes
// (online and/or a shared folder; by WhatsApp file when asked), and shows the others: a "Walking together"
// strip on the route card, their walkers on the same route, cheers, and a pop-up when they reach a stop.
// The card holds only first name, route, km, steps and badges (see coop.js, which sends it).
// Uses helpers from index.html: DATA, esc, toast, refresh, showTab; and WALK, TREADMILL, ACH_INFO when loaded.
(() => {
  if (!window.desktop?.coopSync) return;
  const iso = d => d.toLocaleDateString("en-CA");
  const tr = s => window.tr ? window.tr(s) : s;
  const n1 = v => (+v || 0).toFixed(1);
  const COLORS = ["#2a9d8f", "#8e5cc4", "#e05a8a", "#3a86ff", "#c27c0e", "#5a8f29"];
  const PUSH_EVERY = 6 * 3600e3, PULL_EVERY = 10 * 60e3;
  let info = { invite: "", online: false }, lastPush = "", lastPushAt = 0, lastPull = 0, busy = false;

  const C = () => (typeof DATA !== "undefined" && DATA?.coop) || {};
  const friends = () => Object.values(C().friends || {}).sort((a, b) => a.id.localeCompare(b.id));
  const colorOf = id => COLORS[Math.max(0, friends().findIndex(f => f.id === id)) % COLORS.length];
  const nameOf = f => f.name || "Your friend";
  // shared online, in a folder, or with the other people on this PC (people.js)
  const on = () => !!(DATA?.settings?.coopCode || DATA?.settings?.coopFolder || (window.PEOPLE?.length || 0) > 1);
  const ago = t => {
    const m = Math.round((Date.now() - Date.parse(t)) / 60e3);
    return m < 2 ? "just now" : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
  };

  /* ---------- 🏡 the family road: London ↔ Lanjarón, one side from each end, meeting on the way ---------- */
  // about the walking km between the towns (with the ferry from Dover to Calais)
  const ES = window.LANG === "es";
  const FAM = { name: ES ? "Londres ↔ Lanjarón" : "London ↔ Lanjarón", end: "🏡", stops: [[ES ? "Londres" : "London", 0], ["Dover", 125], ["Calais", 165], [ES ? "París" : "Paris", 455],
    ["Orléans", 585], [ES ? "Burdeos" : "Bordeaux", 1045], [ES ? "Bayona" : "Bayonne", 1230], ["San Sebastián", 1285], ["Burgos", 1525], ["Madrid", 1765], ["Córdoba", 2165], ["Granada", 2365], ["Lanjarón", 2415]] };
  const FAM_LEN = FAM.stops[FAM.stops.length - 1][1];
  // which end each person starts from (card "famFrom"; chosen in Settings, else by language: Spanish from Lanjarón)
  const sideOf = c => c.famFrom === "london" || c.famFrom === "lanjaron" ? c.famFrom : c.lang === "es" ? "lanjaron" : "london";
  const mySide = () => sideOf({ famFrom: DATA.settings.famFrom, lang: window.LANG });
  // my km since the day we started walking together: steps (or treadmill km, if that's what moves my route)
  function myFamKm() {
    const since = C().since; if (!since || !window.WALK) return 0;
    if (window.TREADMILL?.source() === "treadmill") return +(DATA.treadmill || []).filter(t => t.date >= since).reduce((s, t) => s + (t.km || 0), 0).toFixed(2);
    return +WALK.sumKm(WALK.activity(DATA).filter(a => a.date >= since), DATA).toFixed(2);
  }
  // Agreed with K-Fitness: London is km 0. The London side is at the sum of its km, the Lanjarón side at 2,415 minus theirs.
  // When together they reach 2,415 km, they've met: where (the London side's km, named by the nearest stop), when and who
  // walked what are saved the first time it's seen (localStorage famEnd) and the road stays done, even if the km go down later.
  const famEnd = () => { try { return JSON.parse(localStorage.getItem("famEnd") || "null"); } catch { return null; } };
  const nearest = km => FAM.stops.reduce((b, s) => Math.abs(s[1] - km) < Math.abs(b[1] - km) ? s : b)[0];
  function fam() {
    const F = friends(), mine = myFamKm(), end = famEnd();
    const who = [{ me: true, icon: DATA.settings.walkerIcon || "🚶", name: tr("You"), km: mine, color: "var(--series-1)", side: mySide() },
      ...F.map(x => ({ icon: x.icon || "🚶", name: nameOf(x), km: x.famKm || 0, color: colorOf(x.id), side: sideOf(x) }))];
    const LA = who.filter(w => w.side === "london"), LB = who.filter(w => w.side === "lanjaron");
    const sumA = LA.reduce((t, w) => t + w.km, 0), sumB = LB.reduce((t, w) => t + w.km, 0), total = sumA + sumB;
    const both = LA.length > 0 && LB.length > 0, met = !!end || (both && total >= FAM_LEN);
    let a = Math.min(sumA, FAM_LEN), b = Math.max(0, FAM_LEN - sumB);
    if (end) a = b = end.at; else if (met) b = a;
    const mid = FAM.stops.filter(s => s[1] > 0 && s[1] < FAM_LEN);
    return { total, met, end, both, a, b, gap: Math.max(0, b - a), passedA: LA.length ? mid.filter(s => s[1] <= a) : [], passedB: LB.length ? mid.filter(s => s[1] >= b) : [],
      nextA: mid.find(s => s[1] > a && s[1] < b), nextB: [...mid].reverse().find(s => s[1] < b && s[1] > a), mine, who, A: LA, B: LB };
  }
  function famHtml(compact) {
    const F = friends(); if (!F.length) return "";
    const f = fam(), e = f.end;
    const meetTxt = e ? `<span>You met in <span data-notr>${esc(e.town)}</span></span>` : `<span>${n1(f.gap)} km until you meet</span>`;
    const head = `<b>🏡 <span>Family road</span>: <span data-notr>${esc(FAM.name)}</span></b><span class="muted">${e ? `🤝 <span>${esc(fmtDate(e.date))}</span>` : `<span>${n1(f.total)} of ${FAM_LEN} km</span>`}</span>`;
    if (compact) return `<div class="muted" style="margin:3px 0">🏡 <span>Family road</span>: ${meetTxt}</div>`;
    const icons = L => L.map(w => esc(w.icon)).join("");
    const next = (L, s, at) => !e && L.length && s ? `${icons(L)} <span>${n1(Math.abs(s[1] - at))} km to <span data-notr>${esc(s[0])}</span></span>` : "";
    const people = e ? e.people.map(p => ({ ...p, name: p.me ? tr("You") : p.name })) : f.who;
    return `<div class="fam"><div class="co-head">${head}</div>
      <div class="fam-road" role="img" aria-label="${esc(tr("Family road"))}: ${n1(f.gap)} km">
        <span class="fam-line"><span style="width:${f.a / FAM_LEN * 100}%"></span><span class="r" style="width:${(FAM_LEN - f.b) / FAM_LEN * 100}%"></span></span>
        ${FAM.stops.map(s => `<span class="fam-stop${(s[1] > 0 && s[1] <= f.a) || (s[1] < FAM_LEN && s[1] >= f.b && f.B.length) || (s[1] === 0 && f.A.length) || (s[1] === FAM_LEN && f.B.length) ? " on" : ""}" style="left:${s[1] / FAM_LEN * 100}%" title="${esc(s[0])} · ${s[1]} km"></span>`).join("")}
        ${e || f.met ? `<span class="fam-walker" style="left:${f.a / FAM_LEN * 100}%">${icons(f.A)}🤝${icons(f.B)}</span>`
          : `${f.A.length ? `<span class="fam-walker" style="left:${f.a / FAM_LEN * 100}%">${icons(f.A)}</span>` : ""}${f.B.length ? `<span class="fam-walker" style="left:${f.b / FAM_LEN * 100}%">${icons(f.B)}</span>` : ""}`}
      </div>
      <div class="fam-ends muted"><span data-notr>${esc(FAM.stops[0][0])}</span><span data-notr>${esc(FAM.stops[FAM.stops.length - 1][0])} ${FAM.end}</span></div>
      <div style="font-size:12.5px" class="${e ? "" : "muted"}">${e ? "🤝 <b>" + meetTxt + "</b>" : [meetTxt, next(f.A, f.nextA, f.a), next(f.B, f.nextB, f.b)].filter(Boolean).join(" · ")}</div>
      <div class="muted" style="font-size:12.5px">${people.map(w => `<span style="white-space:nowrap">${esc(w.icon)} <b data-notr${w.color ? ` style="color:${w.color}"` : ""}>${esc(w.name)}</b> ${n1(w.km)} km</span>`).join(" · ")}</div>
      <div class="muted" style="font-size:12px">${e ? "The family road is done. Well walked!" : f.both ? "One side walks from London and the other from Lanjarón: you meet when together you've walked the whole road." : "Everyone's km since you started walking together move this one walker."}</div></div>`;
  }
  // a pop-up when a side passes a town; and when you meet (saved then, so it's said once and stays)
  function famNews() {
    if (!friends().length) return;
    const f = fam();
    if (f.met && !f.end) {
      const town = nearest(f.a), people = f.who.map(w => ({ icon: w.icon, name: w.me ? "" : w.name, me: !!w.me, km: +w.km.toFixed(1) })).sort((x, y) => y.km - x.km);
      localStorage.setItem("famEnd", JSON.stringify({ date: iso(new Date()), at: +f.a.toFixed(1), town, people }));
      localStorage.setItem("famAt2", [1, f.passedA.length, f.passedB.length].join(":"));
      return toast(`🏡 🤝 ${tr("You met in {}!").replace("{}", town)} ${people.map(p => `${p.icon} ${p.me ? tr("You") : p.name} ${n1(p.km)} km`).join(" · ")}`, 12000);
    }
    const at = [f.met ? 1 : 0, f.passedA.length, f.passedB.length], was = String(localStorage.getItem("famAt2") || "").split(":").map(Number);
    localStorage.setItem("famAt2", at.join(":"));
    if (f.met || was.length !== 3 || was.some(isNaN)) return;
    const say = (L, town) => toast(L.some(w => w.me) ? `🏡 ${tr("You reached {}!").replace("{}", town)}` : `🏡 ${tr("{} reached {}!").replace("{}", L.map(w => w.name).join(", ")).replace("{}", town)}`, 7000);
    if (at[1] > was[1]) say(f.A, f.passedA[f.passedA.length - 1][0]);
    if (at[2] > was[2]) say(f.B, f.passedB[0][0]);
  }
  // for the badges: where each side got to (a town counts when either side passes it)
  function famSides() { if (!friends().length) return null; const f = fam(); return { a: f.a, b: f.B.length ? f.b : FAM_LEN, met: f.met }; }

  /* ---------- 🥊 the week's duel: who walks the most km, Monday to Sunday ---------- */
  // In km since 2026-12-16 (the user asked: steps favoured whoever has a phone counting them). Cards say `weekKm` and
  // `lastWeekKm` (agreed with K-Fitness); an older card without them counts its steps at 0.75 m a step.
  function weeks() {
    const now = new Date(), d = (now.getDay() + 6) % 7;
    return { monday: iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - d)), lastMon: iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - d - 7)) };
  }
  const kmFrom = (km, steps) => km != null ? km : steps != null ? steps * 0.00075 : null;
  // everyone's km in a week (people whose card doesn't say: left out)
  function standings(which) {
    const { monday, lastMon } = weeks(), me = card(), wk = which === "last" ? lastMon : monday;
    // the competition started on Monday 21 Dec 2026: the test weeks before it have no winner (same in K-Fitness, buzón 75)
    if (which === "last" && wk < "2026-12-21") return [];
    const kmOf = c => which === "last" ? (c.lastWeek === wk ? kmFrom(c.lastWeekKm, c.lastWeekSteps) : c.week === wk ? kmFrom(c.weekKm, c.weekSteps) : null) : (c.week === wk ? kmFrom(c.weekKm, c.weekSteps) : null);
    const L = [{ me: true, icon: me.icon, name: tr("You"), km: kmOf(me) || 0, color: "var(--series-1)" },
      ...friends().map(f => ({ icon: f.icon || "🚶", name: nameOf(f), km: kmOf(f), color: colorOf(f.id) })).filter(x => x.km != null)];
    return L.sort((a, b) => b.km - a.km);
  }
  const km1 = v => (Math.round(v * 10) / 10).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  function duelHtml(compact) {
    if (!friends().length) return "";
    const now = standings("now"), last = standings("last"), champ = last.length > 1 && last[0].km > 0 ? last[0] : null;
    const left = 7 - (new Date().getDay() + 6) % 7;
    if (compact) return `<div class="muted" style="margin:3px 0">🥊 <span>This week's duel</span>: ${now.map(x => `${esc(x.icon)} <b data-notr style="color:${x.color}">${esc(x.name)}</b> ${km1(x.km)} km`).join(" · ")}</div>`;
    return `<div class="duel"><div class="co-head"><b>🥊 This week's duel</b><span class="muted">${left <= 1 ? "<span>Last day!</span>" : `<span>${left} days left</span>`}</span></div>
      ${now.map((x, i) => `<div class="duel-row"><span class="duel-pos">${i === 0 && x.km > 0 ? "👑" : i + 1}</span><span>${esc(x.icon)}</span>
        <b data-notr style="color:${x.color}">${esc(x.name)}</b>${champ && champ.name === x.name ? ` <span title="${esc(tr("Last week's champion"))}">🏆</span>` : ""}
        <span class="duel-bar"><span style="width:${now[0].km ? x.km / now[0].km * 100 : 0}%;background:${x.color}"></span></span>
        <span class="duel-n">${km1(x.km)} km</span></div>`).join("")}
      ${champ ? `<div class="muted" style="font-size:12.5px">🏆 <span>Last week's champion</span>: <b data-notr>${esc(champ.name)}</b> (${km1(champ.km)} km)</div>` : ""}
      <div class="muted" style="font-size:12px">Km walked this week: steps (with each one's stride) and treadmill.</div></div>`;
  }
  // last week's result, saved for the badges (once everyone's numbers for it are known)
  function duelResult() {
    const last = standings("last"); if (last.length < 2) return;
    const meRow = last.find(x => x.me), others = last.filter(x => !x.me), best = Math.max(...others.map(x => x.km));
    if (!meRow.km && !best) return;
    window.CHALLENGES?.saveDuel(weeks().lastMon, { won: meRow.km > best, me: +meRow.km.toFixed(2), best: +best.toFixed(2), n: last.length, unit: "km" });
  }
  // km walked between two dates: daily steps with my stride, plus treadmill km when they aren't in the steps already
  function walkedKm(from, to) {
    const S = DATA.settings;
    let km = WALK.sumKm(WALK.activity(DATA).filter(a => a.date >= from && a.date < to), DATA);
    if (!S.treadmillSteps) km += (DATA.treadmill || []).filter(t => t.date >= from && t.date < to).reduce((t, x) => t + (x.km || 0), 0);
    return +km.toFixed(2);
  }

  /* ---------- this person's card ---------- */
  function card() {
    const S = DATA.settings, R = window.TREADMILL, A = WALK.activity(DATA), now = new Date(), today = iso(now);
    const monday = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7));
    const lastMon = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7 - 7));
    const c = { name: (S.name || "").trim().split(/\s+/)[0] || "", icon: S.walkerIcon || "🚶", lang: window.LANG, todayDate: today, stepGoal: S.stepGoal || 0,
      todaySteps: A.find(a => a.date === today)?.steps || 0, weekSteps: A.filter(a => a.date >= monday).reduce((t, a) => t + (a.steps || 0), 0),
      week: monday, lastWeek: lastMon, lastWeekSteps: A.filter(a => a.date >= lastMon && a.date < monday).reduce((t, a) => t + (a.steps || 0), 0),
      weekKm: walkedKm(monday, "9999"), lastWeekKm: walkedKm(lastMon, monday),
      famKm: myFamKm(), famFrom: mySide(), activeDays: activeDays(), stepsFrom: S.treadmillSteps ? "walks" : "phone", badges: (DATA.achievements || []).length, routes: {}, totalKm: 0 };
    // the last 14 days' steps and km, newest last (Activity → Daily log shows them as day cards)
    const from14 = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13));
    // minutes (K-Fitness 2026-12-18): walking minutes + exercise + treadmill, like stats.weeks; a day with only a workout counts too
    const dm = new Map(), at = ds => dm.get(ds) || (dm.set(ds, { steps: null, minutes: 0 }), dm.get(ds));
    for (const a of A.filter(a => a.date >= from14)) { const x = at(a.date); if (a.steps != null) x.steps = a.steps; x.km = WALK.dayKm(a, DATA); x.minutes += a.walkMin || 0; }
    for (const t of (DATA.treadmill || []).filter(t => t.date >= from14)) at(t.date).minutes += t.minutes || 0;
    for (const w of (DATA.workouts || []).filter(w => w.date >= from14)) at(w.date).minutes += w.minutes || 0;
    c.days = [...dm].filter(([, x]) => x.steps != null || x.minutes > 0).sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, x]) => ({ date, steps: x.steps || 0, km: +(x.km ?? WALK.stepsToKm(x.steps || 0, DATA)).toFixed(2), minutes: Math.min(1440, Math.round(x.minutes)) }));
    if (R) {
      for (const r of R.ROUTES) { const km = Math.min(R.kmOn(r.id), R.routeLen(r)); if (km > 0) { c.routes[r.id] = +km.toFixed(2); c.totalKm += km; } }
      c.totalKm = +c.totalKm.toFixed(2);
      const w = R.where(R.currentId(), R.kmOn(R.currentId()));
      c.route = { id: w.r.id, name: w.r.name, end: w.r.end, km: +w.km.toFixed(2), len: w.len, custom: !!w.r.custom, stops: w.r.stops };
    }
    const last = [...(DATA.achievements || [])].sort((a, b) => String(a.date).localeCompare(String(b.date))).pop();
    const a = last && window.ACH_INFO?.(last.id);
    if (a) c.lastBadge = { icon: a.icon, title: a.title, date: last.date };
    if (S.walkerPhoto) c.photo = S.walkerPhoto;
    if (S.home?.name) c.home = S.home;
    const pr = window.HOMES?.pairsOut?.(); if (pr?.length) c.pairs = pr;   // the road lengths I measured (agreed with K-Fitness)
    if (S.teamGoal?.week === monday) c.teamGoal = S.teamGoal;   // 🎯 this week's goal for the group (homes.js)   // 🏠 your town, for the walk between homes (homes.js)   // agreed with K-Fitness: "icon" stays the emoji for whoever doesn't show pictures
    const sh = shareOf(today, monday); if (sh) c.share = sh;
    const mr = myRoutes(); if (mr.length) c.myRoutes = mr;
    return c;
  }

  /* ---------- 🗺️ routes shared (agreed with K-Fitness): my own routes with 👫 on go in the card as `myRoutes` ---------- */
  // Google's encoded polyline, 5 decimals
  function enc(pts) {
    let out = "", pla = 0, plo = 0;
    const one = v => { v = v < 0 ? ~(v << 1) : v << 1; let s = ""; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); };
    for (const [la, lo] of pts) { const a = Math.round(la * 1e5), b = Math.round(lo * 1e5); out += one(a - pla) + one(b - plo); pla = a; plo = b; }
    return out;
  }
  function dec(str) {
    const pts = []; let i = 0, la = 0, lo = 0;
    const one = () => { let r = 0, sh = 0, b; do { b = str.charCodeAt(i++) - 63; r |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20 && i <= str.length); return r & 1 ? ~(r >> 1) : r >> 1; };
    while (i < str.length) { la += one(); lo += one(); pts.push([la / 1e5, lo / 1e5]); }
    return pts;
  }
  const thin = l => l.length <= 2 ? l : l.filter((p, i) => i % 2 === 0 || i === l.length - 1);
  function myRoutes() {
    const out = []; let total = 0;
    for (const r of (DATA.customRoutes || []).filter(r => r.share && !r.from).slice(0, 10)) {
      const prof = window.EXTRAS?.profile?.(r);
      let legs = r.geo.legs, x;
      for (let k = 0; k < 8; k++) {   // at most 60 KB a route: fewer points on long ones
        x = { id: r.id, rev: r.rev || 1, name: r.name, end: r.end, stops: r.stops, at: r.geo.stops, legs: legs.map(enc),
          heights: prof ? prof.km.map((km, i) => [km, prof.ele[i]]) : [], places: r.places || [] };
        if (JSON.stringify(x).length <= 60000) break;
        legs = legs.map(thin);
      }
      const n = JSON.stringify(x).length;
      if (n > 60000 || total + n > 200000) continue;   // the whole card must stay under 300 KB
      total += n; out.push(x);
    }
    return out;
  }
  // routes the others shared that I haven't added (or that they changed since), and haven't said no to
  const noKey = (r) => "routeNo:" + r.id + "@" + r.rev;
  function routeOffers() {
    const mine = new Map((DATA.customRoutes || []).map(r => [r.id, r])), out = [];
    for (const f of friends()) for (const r of f.myRoutes || []) {
      const have = mine.get(r.id);
      if (have && (!have.from || have.from.id !== f.id || (have.rev || 1) >= r.rev)) continue;
      if (localStorage.getItem(noKey(r))) continue;
      out.push({ f, r, update: !!have });
    }
    return out;
  }
  function offersHtml() {
    return routeOffers().map(({ f, r, update }) => `<div class="co-offer"><span aria-hidden="true">${esc(r.end || "🗺️")}</span>
      <span>${update ? `<b data-notr>${esc(nameOf(f))}</b> <span>changed the route</span> <b data-notr>${esc(r.name)}</b>` : `<b data-notr>${esc(nameOf(f))}</b> <span>made a route:</span> <b data-notr>${esc(r.name)}</b>`} · <span data-notr>${esc(r.stops[0][0])} → ${esc(r.stops[r.stops.length - 1][0])}</span> · ${n1(r.stops[r.stops.length - 1][1])} km</span>
      <button type="button" class="primary" data-route-add="${esc(f.id)}|${esc(r.id)}">${update ? "Update" : "Add"}</button><button type="button" data-route-no="${esc(f.id)}|${esc(r.id)}">No</button></div>`).join("");
  }
  function offerNews() {
    for (const { f, r, update } of routeOffers()) {
      const k = "routeTold:" + r.id + "@" + r.rev;
      if (localStorage.getItem(k)) continue;
      localStorage.setItem(k, "1");
      toast(update ? `🗺️ ${nameOf(f)} changed the route ${r.name}. It's on your route card: Update or No.` : `🗺️ ${nameOf(f)} made a route: ${r.name}. It's on your route card: Add or No.`, 7000);
    }
  }
  async function addOffer(fid, rid) {
    const f = C().friends?.[fid], r = f?.myRoutes?.find(x => x.id === rid); if (!r) return;
    const body = { id: r.id, rev: r.rev, name: r.name, end: r.end, stops: r.stops, geo: { stops: r.at, legs: r.legs.map(dec) },
      from: { id: f.id, name: nameOf(f) }, heights: r.heights, places: r.places };
    const update = (DATA.customRoutes || []).some(x => x.id === r.id);
    await refresh(await api("POST", "/api/routes", body));
    toast(update ? `🗺️ ${r.name} is up to date.` : `🗺️ ${r.name} is in your routes now: pick it in the route list to walk it.`, 6000);
  }

  // the last 14 days with steps or exercise (for "both walked 7 days in a row", agreed with K-Fitness)
  function activeDays() {
    const from = new Date(); from.setDate(from.getDate() - 13); const cut = iso(from), s = new Set();
    for (const a of WALK.activity(DATA)) if (a.date >= cut && a.steps > 0) s.add(a.date);
    for (const x of [...(DATA.workouts || []), ...(DATA.treadmill || [])]) if (x.date >= cut) s.add(x.date);
    return [...s].sort();
  }

  /* ---------- 📋 share: what this person chose to show of their day (Settings → Walk together, each off by default) ---------- */
  // Format agreed with K-Fitness: docs/SHARE-FORMAT.md. Exercise names go in this app's language.
  const KIND = { squats: "squat", pushups: "pushup", abs: "crunch", lunges: "lunge", plank: "plank", rowing: "row", bike: "bike", other: "other" };
  const EX_OF = Object.fromEntries(Object.entries(KIND).filter(([, k]) => k !== "other").map(([e, k]) => [k, e]));
  const SHARES = ["shareExercise", "shareRoutine", "shareStats", "shareBadges", "shareProgress", "shareWeight", "shareWaist"];
  function shareOf(today, monday) {
    const S = DATA.settings, E = window.EXERCISE, W = DATA.workouts || [];
    if (!SHARES.some(k => S[k])) return null;
    const s = { v: 1, date: today };
    const exName = id => tr(E?.EX.find(e => e.id === id)?.name || id);
    if (S.shareExercise) {
      s.exercise = W.filter(w => w.date === today).map(w => {
        const x = { kind: KIND[w.ex] || "other", name: E ? E.label(w) : w.ex };
        if (w.ex === "plank") x.seconds = Array(w.sets || 1).fill(w.sec || 0);
        else if (w.reps) x.sets = Array(w.sets || 1).fill(w.reps);
        if (w.minutes) x.minutes = w.minutes;
        if (w.km) { if (w.ex === "rowing") x.meters = Math.round(w.km * 1000); else x.km = w.km; }
        return x;
      });
      for (const t of (DATA.treadmill || []).filter(t => t.date === today)) s.exercise.push({ kind: "walk", name: tr("Treadmill"), minutes: t.minutes || 0, km: t.km || 0 });
    }
    if (S.shareRoutine && E) {
      const list = E.plan();
      if (list.length) s.routines = [{ name: tr("My routine"), items: list.map(o => ({ kind: KIND[o.ex], name: exName(o.ex), sets: o.sets, ...(o.ex === "plank" ? { seconds: o.n } : { reps: o.n }) })) }];
    }
    if (S.shareStats) {
      const A = WALK.activity(DATA), T = DATA.treadmill || [], weeks = [];
      for (let i = 0; i < 12; i++) {
        const from = new Date(monday + "T12:00"); from.setDate(from.getDate() - 7 * i);
        const to = new Date(from); to.setDate(to.getDate() + 7);
        const a = iso(from), b = iso(to), inW = x => x.date >= a && x.date < b;
        const steps = A.filter(inW).reduce((t, x) => t + (x.steps || 0), 0), ws = W.filter(inW), ts = T.filter(inW);
        const minutes = A.filter(inW).reduce((t, x) => t + (x.walkMin || 0), 0) + ws.reduce((t, x) => t + (x.minutes || 0), 0) + ts.reduce((t, x) => t + (x.minutes || 0), 0);
        weeks.push({ from: a, steps, km: +WALK.sumKm(A.filter(inW), DATA).toFixed(1), minutes: Math.round(minutes), sessions: ws.length + ts.length });
      }
      s.stats = { weeks, streak: E?.streak().cur || 0 };
    }
    if (S.shareBadges) s.achievements = [...(DATA.achievements || [])].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 200)
      .map(x => { const i = window.ACH_INFO?.(x.id); return i && { id: x.id, title: tr(i.title), icon: i.icon, date: x.date }; }).filter(Boolean);
    if (S.shareProgress) { const g = window.ACH_PROGRESS?.(); if (g?.length) s.goalsProgress = g; }
    const from = new Date(); from.setDate(from.getDate() - 90); const cut = iso(from);
    if (S.shareWeight) {
      const day = new Map();
      for (const e of [...(DATA.entries || [])].sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""))))
        if (e.date >= cut && e.weight != null) day.set(e.date, +(+e.weight).toFixed(1));
      s.health = { weight: [...day] };
    }
    if (S.shareWaist) {   // one a day (measures are one record per day), oldest first
      const W = (DATA.measures || []).filter(m => m.date >= cut && m.waist != null).map(m => [m.date, +(+m.waist).toFixed(1)]).sort((a, b) => a[0].localeCompare(b[0]));
      (s.health ||= {}).waist = W;
    }
    return s;
  }
  // a friend's share, shown folded under their line on the route card
  const nfmt = v => Math.round(v || 0).toLocaleString();
  const numTxt = window.COOP_NUM = v => (+v || 0).toLocaleString(undefined, { maximumFractionDigits: 1 });
  function setsTxt(x) {
    const p = [], same = a => a.every(v => v === a[0]);
    if (x.sets?.length) p.push(same(x.sets) ? (x.sets.length > 1 ? `${x.sets.length} × ${x.sets[0]}` : `${x.sets[0]}`) : x.sets.join(", "));
    if (x.seconds?.length) p.push(same(x.seconds) ? `${x.seconds.length > 1 ? x.seconds.length + " × " : ""}${x.seconds[0]} s` : x.seconds.map(v => v + " s").join(", "));
    if (x.minutes) p.push(`${nfmt(x.minutes)} min`);
    if (x.km) p.push(`${(+x.km).toFixed(1)} km`);
    if (x.meters) p.push(`${nfmt(x.meters)} m`);
    return p.join(" · ");
  }
  function dayHtml(f) {
    const s = f.share; if (!s) return "";
    const today = iso(new Date()), parts = [];
    const ex = s.date === today ? s.exercise || [] : [];
    if (s.exercise) parts.push(`<div>💪 <b>Exercise today</b>: ${ex.length ? ex.map(x => `<span class="co-chip"><span data-notr>${esc(x.name || x.kind)}</span> ${esc(setsTxt(x))}</span>`).join(" ") : `<span class="muted">Nothing yet</span>`}</div>`);
    if (s.stats?.weeks?.length) {
      const [w0, w1] = s.stats.weeks;
      parts.push(`<div>📊 <b>This week</b>: <span>${nfmt(w0.steps)} steps</span> · ${(+w0.km).toFixed(1)} km · <span>${w0.sessions} sessions</span>${w1 ? ` <span class="muted">(<span>last week</span>: ${nfmt(w1.steps)})</span>` : ""}${s.stats.streak ? ` · 🔥 <span>${s.stats.streak}-day streak</span>` : ""}</div>`);
    }
    if (s.goalsProgress?.length) { const g = s.goalsProgress.slice().sort((a, b) => b.value / b.goal - a.value / a.goal)[0];
      parts.push(`<div>🎯 <b>Closest badge</b>: <span class="co-chip">${esc(g.icon)} <span data-notr>${esc(g.title)}</span> ${esc(numTxt(g.value))} / ${esc(numTxt(g.goal))}${g.unit ? ` <span data-notr>${esc(g.unit)}</span>` : ""}</span></div>`); }
    if (s.achievements?.length) parts.push(`<div>🏆 <b>Latest badges</b>: ${s.achievements.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3).map(a => `<span class="co-chip">${esc(a.icon)} <span data-notr>${esc(a.title)}</span></span>`).join(" ")}</div>`);
    (s.routines || []).forEach((r, i) => {
      const can = r.items.some(x => EX_OF[x.kind] && (x.reps || x.seconds));
      parts.push(`<div>📋 <b data-notr>${esc(r.name || "")}</b>: <span data-notr>${r.items.map(x => esc(`${x.name || x.kind} ${x.sets} × ${x.seconds ? x.seconds + " s" : x.reps}`)).join(" · ")}</span>
        ${can ? `<button type="button" class="link" data-co-routine="${esc(f.id)}" data-i="${i}">Copy to my routine</button>` : ""}</div>`);
    });
    const h = s.health;
    if (h?.encrypted) parts.push(`<div class="muted">🔒 Their weight is shared encrypted: this version can't read it.</div>`);
    else if (h) {
      const W = h.weight || [], P = h.pressure || [];
      if (W.length) { const a = W[0], b = W[W.length - 1], d = b[1] - a[1];
        parts.push(`<div>⚖️ <b>Weight</b>: ${b[1].toFixed(1)} kg <span class="muted">(${esc(fmtDate(b[0]))})</span>${W.length > 1 ? ` · <span>${d <= 0 ? "down" : "up"} ${Math.abs(d).toFixed(1)} kg since ${esc(fmtDate(a[0]))}</span>` : ""}</div>`); }
      const Wa = h.waist || [];
      if (Wa.length) { const a = Wa[0], b = Wa[Wa.length - 1], d = b[1] - a[1];
        parts.push(`<div>📏 <b>Waist</b>: ${b[1].toFixed(1)} cm <span class="muted">(${esc(fmtDate(b[0]))})</span>${Wa.length > 1 ? ` · <span>${d <= 0 ? "down" : "up"} ${Math.abs(d).toFixed(1)} cm since ${esc(fmtDate(a[0]))}</span>` : ""}</div>`); }
      if (P.length) { const p = P[P.length - 1]; parts.push(`<div>❤️ <b>Blood pressure</b>: ${p[1]}/${p[2]}${p[3] ? ` · ${p[3]} bpm` : ""} <span class="muted">(${esc(fmtDate(p[0]))})</span></div>`); }
    }
    if (!parts.length) return "";
    return `<details class="co-day"><summary>📋 What they share</summary>${parts.join("")}</details>`;
  }
  // copy a friend's routine into mine (only the exercises this app knows), after asking
  async function copyRoutine(fid, i) {
    const r = C().friends?.[fid]?.share?.routines?.[i]; if (!r) return;
    const list = r.items.filter(x => EX_OF[x.kind] && (x.reps || x.seconds) && (EX_OF[x.kind] === "plank") === !!x.seconds)
      .map(x => `${EX_OF[x.kind]}:${Math.min(10, Math.max(1, x.sets || 1))}x${Math.min(600, Math.max(1, x.seconds || x.reps))}`)
      .filter((t, k, a) => a.findIndex(y => y.split(":")[0] === t.split(":")[0]) === k);
    if (!list.length) return toast("None of those exercises are in this app");
    if (!confirm(tr("Replace your routine with this one?"))) return;
    await refresh(await api("PUT", "/api/settings", { exPlan: list.join(",") }));
    toast("Routine copied ✓");
  }

  /* ---------- sharing ---------- */
  // pushes when the card changed (or every 6 h), otherwise just looks for news (at most once a minute)
  // 🗺️ walk the route another person on this PC chose (Settings → Walk together): checked with every sync
  async function followRoute() {
    const pid = DATA?.settings?.routeWith, who = (window.PEOPLE || []).find(p => p.id === pid);
    if (!who || !window.TREADMILL || !DATA.settings.setupDone) return;
    let r; try { r = await desktop.personRoute(pid); } catch { return; }
    const id = r?.route || "frances";
    if (id === TREADMILL.currentId()) return;
    try {
      if (r.custom && !(DATA.customRoutes || []).some(x => x.id === r.custom.id)) await api("POST", "/api/routes", r.custom);
      const steps = WALK.activity(DATA).find(a => a.date === iso(new Date()))?.steps || 0;
      await refresh(await api("POST", "/api/route", { route: id, steps }));
      toast(`🗺️ ${tr("Your route follows {}'s: now {}").replace("{}", (who.name || "").trim().split(/\s+/)[0]).replace("{}", TREADMILL.where(id, 0).r.name)}`, 6000);
    } catch (e) { console.warn("follow route:", e); }
  }
  // the others on this PC: whoever walks my route is kept on it, and everyone's card is made fresh from their data,
  // so they show on the road (steps logged for them with "Who", too) without opening their profile
  async function homeOthers() {
    if (!desktop.personData || !window.TREADMILL) return;
    for (const p of (window.PEOPLE || []).filter(p => p.id !== window.PROFILE_ID)) {
      try {
        let d = await desktop.personData(p.id);
        if (!d?.settings?.setupDone) continue;
        const mine = TREADMILL.currentId();
        if (d.settings.routeWith === window.PROFILE_ID && (d.settings.tmRoute || "frances") !== mine) {
          const steps = WALK.activity(d).find(a => a.date === iso(new Date()))?.steps || 0;
          if (await desktop.personFollow(p.id, { route: mine, steps, custom: (DATA.customRoutes || []).find(r => r.id === mine) || null })) d = await desktop.personData(p.id);
        }
        const keep = DATA; let c;
        try { DATA = d; c = card(); } finally { DATA = keep; }
        c.lang = d.settings.lang === "es" ? "es" : "en";
        await desktop.personCard(p.id, c);
      } catch (e) { console.warn("home person:", e); }
    }
  }
  async function sync({ force = false } = {}) {
    followRoute();
    if (busy || !DATA?.settings || !on() || !DATA.settings.setupDone) return;   // a new person shows up once their setup is done
    const others = (window.PEOPLE || []).some(p => p.online && p.id !== window.PROFILE_ID);   // 🌐 their cards go with mine: refresh them every 30 min
    const c = card(), key = JSON.stringify(c), push = force || key !== lastPush || Date.now() - lastPushAt > (others ? 30 * 60e3 : PUSH_EVERY);
    if (!push && Date.now() - lastPull < 60e3) return;
    busy = true;
    try {
      const before = C().friends || {};
      await homeOthers();
      const r = await desktop.coopSync({ card: c, push });
      if (push) { lastPush = key; lastPushAt = Date.now(); }
      lastPull = Date.now();
      take(r, before);
    } catch (e) { console.warn("co-op:", e); }
    finally { busy = false; }
  }
  // what came back from the main process: the co-op data, and news to tell
  function take(r, before = C().friends || {}) {
    if (!r?.coop) return;
    DATA.coop = r.coop;
    if (r.invite != null) info.invite = r.invite;
    announce(before);
    famNews();
    offerNews();
    duelResult();
    window.renderActivity?.();
    window.checkAchievements?.();
    renderCard();
  }
  // 🥊 a friendly nudge in the evening (17:00–21:00, once a day) when someone is 1 km or more ahead in this week's duel
  function duelNudge() {
    const h = new Date().getHours(), day = iso(new Date());
    if (h < 17 || h >= 21 || DATA.settings.duelNudge === false || !friends().length || localStorage.getItem("duelNudge") === day) return;
    const L = standings("now"), me = L.find(x => x.me), top = L[0];
    if (!me || !top || top.me || top.km - me.km < 1) return;
    localStorage.setItem("duelNudge", day);
    const gap = top.km - me.km, perKm = 1 / Math.max(1e-4, WALK.stepsToKm(1, DATA)), steps = Math.round(gap * perKm / 100) * 100;
    const msg = tr("🥊 {} is {} km ahead of you this week (about {} steps). A walk this evening?").replace("{}", top.name).replace("{}", km1(gap)).replace("{}", steps.toLocaleString(window.LANG === "es" ? "es-ES" : "en-GB"));
    toast(msg, 9000);
    if (document.hidden && "Notification" in window) try { new Notification("Weight Tracker", { body: msg }); } catch {}
  }
  setInterval(duelNudge, 10 * 60e3); setTimeout(duelNudge, 20e3);

  // pop-ups for what the others did since we last looked
  function announce(old) {
    const me = C().me, msgs = [];
    for (const f of friends()) {
      const o = old[f.id], n = nameOf(f);
      if (!o) { msgs.push(`👫 ${n} is walking with you now!`); continue; }
      if (o.updated >= f.updated) continue;
      const lastCheer = (o.cheers || []).filter(x => x.to === me).map(x => x.at).sort().pop() || "";
      if ((f.cheers || []).some(x => x.to === me && x.at > lastCheer)) { msgs.push(`👏 ${n} cheered for you!`); cheered.set(f.id, Date.now()); }
      if (o.route?.id === f.route?.id && f.route.km > o.route.km) {
        if (f.route.km >= f.route.len && o.route.km < f.route.len) msgs.push(`🏅 ${n} finished ${f.route.name}!`);
        else { const s = (f.route.stops || []).filter(s => s[1] > o.route.km && s[1] <= f.route.km && s[1] > 0).pop(); if (s) msgs.push(`📍 ${n} reached ${s[0]}!`); }
      }
      if (f.badges > (o.badges || 0) && f.lastBadge) msgs.push(`🏆 ${n} earned a badge: ${f.lastBadge.icon} ${f.lastBadge.title}`);
    }
    msgs.forEach((m, i) => setTimeout(() => toast(m, 6000), i * 3500));
    // the window minimised or in the tray: a Windows notification too
    if (msgs.length && document.hidden && "Notification" in window) try { new Notification("Weight Tracker", { body: msgs.map(tr).join("\n"), silent: false }); } catch {}
  }
  const cheered = new Map();   // friend id -> when their last cheer arrived (for the walker's speech bubble)

  // their picture if they sent one (K-Fitness: own photo or its drawn avatar; checked in cleanCard), else their emoji
  const avaOf = window.COOP_AVA = f => f?.photo ? `<img class="ava-img" src="${esc(f.photo)}" alt="">` : esc(f?.icon || "🚶");
  /* ---------- shown on the route card ---------- */
  // the others on this route: where their walker goes
  function onRoute(r) {
    return friends().map(f => {
      let km = f.routes?.[r.id];
      if (km == null && r.custom && f.route?.custom && f.route.name === r.name && Math.abs(f.route.len - TREADMILL.routeLen(r)) < 0.3) km = f.route.km;
      // also someone who has just picked this route (still at the start)
      return km > 0 || f.route?.id === r.id ? { id: f.id, name: nameOf(f), km: km || 0, color: colorOf(f.id), icon: f.icon || "🚶", photo: f.photo || "" } : null;
    }).filter(Boolean);
  }
  function stripHtml(w) {
    const F = friends(); if (!F.length) return "";
    const today = iso(new Date());
    const myKm = Object.values(card().routes).reduce((t, k) => t + k, 0), team = myKm + F.reduce((t, f) => t + (f.totalKm || 0), 0);
    return `<div class="co-strip"><div class="co-head"><b>👫 Walking together</b><span class="muted">🤝 <span>Together: ${n1(team)} km on routes</span></span></div>
      ${offersHtml()}${F.map(f => {
        const r = f.route || {}, p = r.len ? Math.min(1, r.km / r.len) : 0, same = r.id === w.r.id;
        return `<div class="co-f"><span class="co-ava" style="border-color:${colorOf(f.id)}" aria-hidden="true">${avaOf(f)}</span>
          <div class="co-txt"><div><b data-notr>${esc(nameOf(f))}</b> <span class="muted">· <span>${ago(f.updated)}</span></span></div>
            <div class="muted">${esc(r.end || "🗺️")} <span data-notr>${esc(r.name || "")}</span> · <span>${n1(r.km)} of ${n1(r.len)} km</span>${same ? ` · <span>the same route as you</span>` : ""}</div>
            <span class="bar"><span style="width:${p * 100}%;background:${colorOf(f.id)}"></span></span>
            <div class="muted" style="font-size:12.5px">👟 <span>${f.todayDate === today && f.todaySteps ? `${Math.round(f.todaySteps).toLocaleString()} steps today` : "No steps logged today yet"}</span>${f.weekSteps ? ` · <span>${Math.round(f.weekSteps).toLocaleString()} this week</span>` : ""}${f.badges ? ` · 🏆 ${f.badges}` : ""}</div>${doneHtml(f)}${dayHtml(f)}</div>
          ${cheerWait(f.id) ? `<button type="button" disabled title="You can cheer again in a few minutes">👏 ✓</button>` : `<button type="button" data-cheer="${esc(f.id)}" title="Send a cheer">👏 Cheer</button>`}</div>`;
      }).join("")}${duelHtml()}${famHtml()}${window.HOMES?.teamHtml() || ""}${window.HOMES?.stripHtml() || ""}</div>`;
  }
  // 🏅 the routes this person has finished (the ones this app knows)
  function doneHtml(f) {
    const T = window.TREADMILL; if (!T?.routeById) return "";
    const done = Object.entries(f.routes || {}).map(([id, km]) => { const r = T.routeById(id); return r && km >= T.routeLen(r) - 0.01 ? r : null; }).filter(Boolean);
    return done.length ? `<div class="muted" style="font-size:12.5px">🏅 <span>Routes completed</span>: ${done.map(r => `<span data-notr>${esc(r.name)}</span>`).join(", ")}</div>` : "";
  }
  // a cheer to the same person at most every 10 minutes
  const cheerWait = id => (C().cheers || []).some(x => x.to === id && Date.now() - Date.parse(x.at) < 10 * 60e3);
  // on the Today tab, under the route: one line per person
  function todayHtml() {
    const F = friends(); if (!F.length) return "";
    const today = iso(new Date());
    return `<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border)">${F.map(f => `<div class="muted" style="display:flex;gap:8px;align-items:center;margin:3px 0">
      <span class="co-ava" style="border-color:${colorOf(f.id)};width:26px;height:26px;font-size:14px;border-width:2px" aria-hidden="true">${avaOf(f)}</span>
      <span><b data-notr style="color:var(--text-primary)">${esc(nameOf(f))}</b>: <span>${f.todayDate === today && f.todaySteps ? `${Math.round(f.todaySteps).toLocaleString()} steps today` : "No steps logged today yet"}</span> · <span>${n1(f.route?.km)} of ${n1(f.route?.len)} km</span> <span data-notr>${esc(f.route?.name || "")}</span></span></div>`).join("")}${duelHtml(true)}${famHtml(true)}</div>`;
  }
  // a few lines for the walker's speech bubble
  function talkLines(w) {
    const L = [];
    for (const f of friends()) {
      const n = nameOf(f), r = f.route || {};
      if (cheered.get(f.id) > Date.now() - 864e5) L.push(`👏 ${n} cheered for you!`);
      const theirs = onRoute(w.r).find(x => x.id === f.id);
      if (theirs) { const d = theirs.km - w.km; L.push(Math.abs(d) < 0.1 ? `${n} is right next to you!` : d > 0 ? `${n} is ${n1(d)} km ahead. Catch up!` : `You're ${n1(-d)} km ahead of ${n}.`); }
      else if (r.name) L.push(`${n} is on ${r.name}: ${n1(r.km)} of ${n1(r.len)} km.`);
    }
    if (friends().length) {
      const f = fam(); if (f.both && !f.met) L.push(`🏡 ${n1(f.gap)} km until you meet on the family road!`);
      const now = standings("now"); if (now.length > 1 && now[0].km) L.push(now[0].me ? `🥊 You're winning this week's duel!` : `🥊 ${now[0].name} is winning this week's duel. ${km1(now[0].km - now.find(x => x.me).km)} km to catch up!`);
    }
    return L;
  }

  // 📷 a picture → a 128 px square (the middle of it), webp, under 24,000 characters (the card's limit agreed with K-Fitness)
  window.PHOTO_OF = photoOf;
  // 📷 the photo framer: the white (or see-through) margin is trimmed first, then zoom (slider or wheel) and drag to choose
  // what goes in the circle; saved as a 128 px square. null when cancelled.
  async function photoOf(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const W = img.naturalWidth, H = img.naturalHeight; if (!W || !H) throw new Error("not a picture");
      // the picture's content: what isn't near-white or see-through, from a small copy
      const k = Math.min(1, 200 / Math.max(W, H)), sw = Math.max(1, Math.round(W * k)), sh = Math.max(1, Math.round(H * k));
      const sc = document.createElement("canvas"); sc.width = sw; sc.height = sh; const sx = sc.getContext("2d", { willReadFrequently: true }); sx.drawImage(img, 0, 0, sw, sh);
      const px = sx.getImageData(0, 0, sw, sh).data; let x0 = sw, y0 = sh, x1 = -1, y1 = -1;
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const i = (y * sw + x) * 4; if (px[i + 3] > 40 && Math.min(px[i], px[i + 1], px[i + 2]) < 235) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      const box = x1 < 0 ? { x: 0, y: 0, w: W, h: H } : { x: x0 / k, y: y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k };
      // the view: centre (cx, cy) in picture pixels and the side of the square shown
      let side0 = Math.max(box.w, box.h), side = side0 * 0.8, cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      const maxSide = Math.max(W, H, side0);
      const ov = document.createElement("div");
      ov.className = "ph-ov";
      ov.innerHTML = `<div class="ph-box" role="dialog" aria-modal="true" aria-label="${esc(tr("Frame your photo"))}"><h3 style="margin:0 0 4px">${esc(tr("Frame your photo"))}</h3>
        <p class="hint" style="margin:0 0 10px">${esc(tr("Zoom in and drag so what matters fills the circle: it's shown small on the map."))}</p>
        <canvas width="260" height="260" class="ph-cv"></canvas>
        <div class="ph-small"><canvas width="32" height="32"></canvas><canvas width="48" height="48"></canvas><span class="muted">${esc(tr("how it looks"))}</span></div>
        <label class="ph-zoom">🔍 <input type="range" min="0" max="100" step="1" value="0" aria-label="${esc(tr("Zoom"))}"></label>
        <div class="row" style="justify-content:flex-end;gap:8px;margin-top:10px"><button type="button" data-ph="no">${esc(tr("Cancel"))}</button><button type="button" class="primary" data-ph="ok">${esc(tr("Use this"))}</button></div></div>`;
      document.body.append(ov);
      const cv = ov.querySelector(".ph-cv"), g = cv.getContext("2d"), smalls = [...ov.querySelectorAll(".ph-small canvas")], zoom = ov.querySelector("input");
      const minSide = Math.max(16, side0 / 6);
      const toZoom = () => { zoom.value = Math.round(Math.log(side0 / side) / Math.log(side0 / minSide) * 100); };
      const paint = (c, n, round) => { const x = c.getContext("2d"); x.clearRect(0, 0, n, n); x.save(); if (round) { x.beginPath(); x.arc(n / 2, n / 2, n / 2, 0, 7); x.clip(); }
        x.fillStyle = "#fff"; x.fillRect(0, 0, n, n); x.drawImage(img, cx - side / 2, cy - side / 2, side, side, 0, 0, n, n); x.restore(); };
      const draw = () => {
        side = Math.max(minSide, Math.min(maxSide, side));
        paint(cv, 260, false);
        g.save(); g.fillStyle = "rgba(0,0,0,.55)"; g.beginPath(); g.rect(0, 0, 260, 260); g.moveTo(258, 130); g.arc(130, 130, 128, 0, Math.PI * 2); g.fill("evenodd"); g.restore();
        g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(130, 130, 128, 0, 7); g.stroke();
        smalls.forEach(c => paint(c, c.width, true));
      };
      zoom.addEventListener("input", () => { side = side0 / Math.pow(side0 / minSide, zoom.value / 100); draw(); });
      cv.addEventListener("wheel", e => { e.preventDefault(); side *= e.deltaY > 0 ? 1.1 : 1 / 1.1; draw(); toZoom(); }, { passive: false });
      let drag = null;
      cv.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, cx, cy }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener("pointermove", e => { if (!drag) return; const f = side / 260; cx = drag.cx - (e.clientX - drag.x) * f; cy = drag.cy - (e.clientY - drag.y) * f; draw(); });
      cv.addEventListener("pointerup", () => { drag = null; });
      draw(); toZoom();
      const ok = await new Promise(res => {
        ov.addEventListener("click", e => { const b = e.target.closest("[data-ph]"); if (b) res(b.dataset.ph === "ok"); else if (e.target === ov) res(false); });
        ov.addEventListener("keydown", e => { if (e.key === "Escape") res(false); });
        ov.querySelector('[data-ph="ok"]').focus();
      });
      ov.remove();
      if (!ok) return null;
      const out = document.createElement("canvas"); out.width = out.height = 128; paint(out, 128, false);
      for (const q of [0.85, 0.75, 0.6, 0.45, 0.3]) { const d = out.toDataURL("image/webp", q); if (d.startsWith("data:image/webp") && d.length <= 24000) return d; }
      for (const q of [0.8, 0.6, 0.4]) { const d = out.toDataURL("image/jpeg", q); if (d.length <= 24000) return d; }
      throw new Error("too big");
    } finally { URL.revokeObjectURL(url); }
  }
  document.addEventListener("change", async e => {
    if (e.target.id !== "coPhoto" || !e.target.files?.[0]) return;
    const f = e.target.files[0]; e.target.value = "";
    try { const ph = await photoOf(f); if (!ph) return; await refresh(await api("PUT", "/api/settings", { walkerPhoto: ph })); sync({ force: true }); toast("📷 Photo saved: the people you walk with will see it"); }
    catch { toast("That picture couldn't be used"); }
  });
  /* ---------- Settings → Walk together ---------- */
  const ICONS = window.WALKER_ICONS = ["🚶", "🚶‍♀️", "🏃", "🏃‍♀️", "🚴", "🦘", "🐢", "🐕", "🐈", "🦊", "🐻", "🐧", "🦄", "🦸", "🧙", "🤖"];
  const H3 = t => `<h3 style="margin:16px 0 6px;font-size:14.5px">${t}</h3>`;
  const statusLine = s => !s ? "" : s.ok ? `<p class="hint">✓ <span>Shared ${ago(s.at)}</span></p>` : `<p class="hint" style="color:var(--danger, #c0392b)">⚠ ${esc(s.message)}</p>`;
  function renderCard() {
    const box = document.getElementById("coopCard"); if (!box || !DATA?.settings) return;
    const S = DATA.settings, st = C().status || {}, F = friends();
    const VIA = { online: "online", folder: "shared folder", file: "file", home: "on this PC" };
    const mine = S.walkerIcon || "🚶";
    box.innerHTML = `<div class="chart-head"><h2 style="margin:0">👫 Walk together</h2><button type="button" class="link" data-co="help">❓ How does it work?</button></div>
      <p class="hint">Share your walking with family or friends: their walker shows on your route and yours on theirs, and you can cheer each other on. Only your first name, route, km, steps and badges are shared, and what you switch on below. Never your progress photos; weight and waist only if you switch them on.</p>
      ${S.name ? "" : `<p class="hint" style="color:var(--series-2)">Put your name in “You” above first, so the others know who you are.</p>`}
      ${H3("Your walker")}
      <div class="co-icons" role="radiogroup" aria-label="Your walker">${ICONS.map(i => `<button type="button" role="radio" aria-checked="${i === mine}" class="${i === mine ? "on" : ""}" data-co="icon" data-icon="${i}">${i}</button>`).join("")}</div>
      <p class="hint">How you look on your route, and on the routes of the people you walk with.</p>
      <div class="row" style="align-items:center;gap:10px">${S.walkerPhoto ? `<span class="co-ava" style="width:48px;height:48px" aria-hidden="true"><img class="ava-img" src="${esc(S.walkerPhoto)}" alt=""></span>` : ""}
        <button type="button" data-co="photo">${S.walkerPhoto ? "📷 Change the photo…" : "📷 Use a photo…"}</button>${S.walkerPhoto ? `<button type="button" class="link danger" data-co="nophoto">Remove the photo</button>` : ""}
        <input type="file" id="coPhoto" accept="image/*" hidden></div>
      <p class="hint">Optional: your walker shows your photo instead of the emoji, for you and for the people you walk with (a small square picture). The 📷 in the people menu (top) does it for anyone on this PC.</p>
      ${(window.PEOPLE || []).length > 1 ? `<label>🗺️ Walk the route chosen by <select data-co-follow><option value="">${esc(tr("Me (I choose it)"))}</option>${window.PEOPLE.filter(p => p.id !== window.PROFILE_ID).map(p => `<option value="${esc(p.id)}" ${S.routeWith === p.id ? "selected" : ""}>${esc(p.icon || "")} ${esc((p.name || "").trim().split(/\s+/)[0])}</option>`).join("")}</select></label>
        <p class="hint">Whenever they change route, yours changes too, so you walk it together.</p>` : ""}
      ${(window.PEOPLE || []).length > 1 && S.coopCode ? `${H3("🌐 People on this PC, online too")}
        <div class="co-share">${window.PEOPLE.filter(p => p.id !== window.PROFILE_ID).map(p => `<label class="check"><input type="checkbox" data-co-online="${esc(p.id)}" ${p.online ? "checked" : ""}> <span data-notr>${esc(p.icon || "🚶")} ${esc((p.name || "").trim().split(/\s+/)[0])}</span></label>`).join("")}</div>
        <p class="hint">Ticked: the people in your online family see them too, as one more person (their route, km, steps and badges, and what they switch on to share). Unticked: only on this PC.</p>` : ""}
      ${window.HOMES?.settingsHtml() || ""}
      <label>🏡 On the family road you start from <select data-co-fam><option value="london" ${mySide() === "london" ? "selected" : ""}>London</option><option value="lanjaron" ${mySide() === "lanjaron" ? "selected" : ""}>Lanjarón</option></select></label>
      ${H3("📋 What else you share")}
      <div class="co-share">${[["shareExercise", "💪 Today's exercise"], ["shareRoutine", "📋 My routine (they can copy it)"], ["shareStats", "📊 Weekly stats (12 weeks)"], ["shareBadges", "🏆 My badges"], ["shareProgress", "🎯 How close I am to the badges I don't have yet"], ["shareWeight", "⚖️ My weight (last 90 days)"], ["shareWaist", "📏 My waist (last 90 days)"]]
        .map(([k, t]) => `<label class="check"><input type="checkbox" data-co-share="${k}" ${S[k] ? "checked" : ""}> <span>${t}</span></label>`).join("")}</div>
      <p class="hint">All off at first. Whoever has your family code (or your progress file) can see what you switch on. Turn one off and it's gone from your next update.</p>
      ${H3("🌐 Online (automatic)")}
      ${S.coopCode ? `<div class="row" style="align-items:center"><span>Family code:</span> <code data-notr style="font-size:15px;user-select:all">${esc(info.invite || S.coopCode)}</code><button type="button" data-co="copy">📋 Copy</button></div>
          <p class="hint">Send this code to the others (on WhatsApp, for example): they paste it here under Join. While the app is open, your progress is shared by itself.</p>${statusLine(st.online)}
          <button type="button" class="link danger" data-co="leave">Leave the family</button>`
        : `<div class="row" style="align-items:center">${info.online ? `<button type="button" class="primary" data-co="start">Start a family</button><span class="muted">or</span>` : ""}
          <input type="text" id="coJoin" placeholder="Paste a family code" style="flex:1;min-width:180px" autocomplete="off"><button type="button" data-co="join">Join</button></div>
          <p class="hint">${info.online ? "One of you starts a family and sends the code; the others join with it." : "Paste the family code someone sent you."}</p>`}
      ${H3("📁 Shared folder (Google Drive, OneDrive…)")}
      ${S.coopFolder ? `<p style="margin:0 0 6px;word-break:break-all" data-notr>${esc(S.coopFolder)}</p>${statusLine(st.folder)}
          <div class="row"><button type="button" data-co="folder">Change folder…</button><button type="button" class="link danger" data-co="nofolder">Stop using the folder</button></div>`
        : `<button type="button" data-co="folder">Choose the shared folder…</button>`}
      <p class="hint">In Google Drive, make a folder and share it with the other person; each of you picks it here (with Google Drive for desktop it's on drive G:, under My Drive; a folder shared with you needs “Add shortcut to Drive” first).</p>
      ${H3("💬 By WhatsApp")}
      <div class="row"><button type="button" data-co="send">📤 Send my progress</button><button type="button" data-co="open">📥 Open a progress file…</button></div>
      <p class="hint">“Send my progress” saves a small file and copies it: paste it into a WhatsApp chat with Ctrl+V. When you get one, save it and open it here, or drag it onto this window.</p>
      ${F.length ? H3("People you walk with") + F.map(f => `<div class="row" style="align-items:center;gap:8px;margin:4px 0">
          <span class="co-ava" style="border-color:${colorOf(f.id)}" aria-hidden="true">${avaOf(f)}</span>
          <b data-notr>${esc(nameOf(f))}</b><span class="muted">· <span>${VIA[C().via?.[f.id]] || "file"}</span> · <span>updated ${ago(f.updated)}</span></span>
          <button type="button" class="link danger" data-co="forget" data-id="${esc(f.id)}" style="margin-left:auto">Remove</button></div>`).join("") : ""}`;
  }

  async function act(what, el) {
    const S = DATA.settings;
    try {
      if (what === "help") return window.HELP?.open(5);
      if (what === "photo") { document.getElementById("coPhoto")?.click(); return; }
      if (what === "nophoto") { await refresh(await api("PUT", "/api/settings", { walkerPhoto: "" })); sync({ force: true }); return; }
      if (what === "icon") { await refresh(await api("PUT", "/api/settings", { walkerIcon: el.dataset.icon })); sync({ force: true }); return; }
      if (what === "start") { const r = await desktop.coopStart({ card: card() }); await refresh(); take(r); toast("Family started! Copy the code and send it to the others."); }
      else if (what === "join") {
        const code = document.getElementById("coJoin").value.trim(); if (!code) return toast("Paste the family code first");
        const r = await desktop.coopJoin({ code, card: card() }); await refresh(); take(r);
        toast(r.found ? `Joined! ${r.found} more in the family.` : "Joined! Nobody else has shared yet.", 5000);
      }
      else if (what === "copy") { await navigator.clipboard.writeText(info.invite || S.coopCode); toast("Code copied: paste it into WhatsApp"); }
      else if (what === "leave") { if (!confirm(tr("Leave the family? The others won't see your progress any more."))) return; take(await desktop.coopLeave()); await refresh(); }
      else if (what === "folder" || what === "nofolder") { const r = await desktop.coopFolder(what === "folder"); if (r.canceled) return; await refresh(); take(r); if (what === "folder") sync({ force: true }); }
      else if (what === "send") {
        const r = await desktop.coopSendFile({ card: card(), title: tr("Send my progress") });
        if (r.ok) toast(r.copied ? "Progress file copied: paste it into a WhatsApp chat with Ctrl+V" : "Progress file saved: its folder is open", 6000);
      }
      else if (what === "open") {
        const r = await desktop.coopOpenFile(tr("Open a progress file")); if (r.canceled) return;
        take(r); toast(r.fresh ? `Progress of ${r.names.join(", ")} added` : "You already had that progress (or a newer one)", 5000);
      }
      else if (what === "forget") { if (!confirm(tr("Remove this person? They come back if they share again."))) return; take(await desktop.coopForget(el.dataset.id)); }
    } catch (e) { toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "")); }
  }
  document.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-co]");
    if (b && b.closest("#coopCard")) { b.disabled = true; try { await act(b.dataset.co, b); } finally { b.disabled = false; } return; }
    const cr = ev.target.closest("[data-co-routine]");
    if (cr) { try { await copyRoutine(cr.dataset.coRoutine, +cr.dataset.i); } catch (e) { toast(e.message); } return; }
    const ra = ev.target.closest("[data-route-add], [data-route-no]");
    if (ra) {
      const [fid, rid] = (ra.dataset.routeAdd || ra.dataset.routeNo).split("|");
      if (ra.dataset.routeNo) { const r = C().friends?.[fid]?.myRoutes?.find(x => x.id === rid); if (r) localStorage.setItem(noKey(r), "1"); window.renderActivity?.(); return; }
      ra.disabled = true;
      try { await addOffer(fid, rid); } catch (e) { toast(e.message); ra.disabled = false; }
      return;
    }
    const ch = ev.target.closest("[data-cheer]");
    if (ch) {
      ch.disabled = true;
      try {
        const f = C().friends?.[ch.dataset.cheer], r = await desktop.coopCheer(ch.dataset.cheer);
        DATA.coop = r.coop; window.checkAchievements?.(); window.renderActivity?.();
        toast(on() ? `👏 Cheer sent to ${nameOf(f)}!` : `👏 Cheer saved: it goes with your next progress file to ${nameOf(f)}`, 4000);
        sync({ force: true });
      } catch (e) { toast(e.message); ch.disabled = false; }
    }
  });
  document.addEventListener("change", async ev => {
    const fo = ev.target.closest("[data-co-follow]");
    if (fo) { try { await refresh(await api("PUT", "/api/settings", { routeWith: fo.value })); followRoute(); } catch (e) { toast(e.message); } return; }
    const fs = ev.target.closest("[data-co-fam]");
    if (fs) { try { await refresh(await api("PUT", "/api/settings", { famFrom: fs.value })); sync({ force: true }); } catch (e) { toast(e.message); } return; }
    const po = ev.target.closest("[data-co-online]");
    if (po) {
      try {
        await desktop.personOnline(po.dataset.coOnline, po.checked);
        const p = (window.PEOPLE || []).find(x => x.id === po.dataset.coOnline); if (p) p.online = po.checked;
        toast(po.checked ? "🌐 Shown online too, from the next update" : "Only on this PC now"); sync({ force: true });
      } catch (e) { toast(e.message); }
      return;
    }
    const b = ev.target.closest("[data-co-share]"); if (!b) return;
    try { await refresh(await api("PUT", "/api/settings", { [b.dataset.coShare]: b.checked })); sync({ force: true }); } catch (e) { toast(e.message); }
  });
  // a progress file dragged onto the window (from WhatsApp Desktop or a folder)
  const isCoop = ev => [...(ev.dataTransfer?.items || [])].some(i => i.kind === "file");
  document.addEventListener("dragover", ev => { if (isCoop(ev)) ev.preventDefault(); });
  document.addEventListener("drop", async ev => {
    const files = [...(ev.dataTransfer?.files || [])].filter(f => /\.wtcoop$/i.test(f.name));
    if (!files.length) return;
    ev.preventDefault();
    for (const f of files) {
      try { const r = await desktop.coopImportText(await f.text()); take(r); toast(r.fresh ? `Progress of ${r.names.join(", ")} added` : "You already had that progress (or a newer one)", 5000); }
      catch (e) { toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "")); }
    }
  });

  // after every change of data: share if something changed (a little later, so a burst of saves goes as one)
  let soon = null;
  const prev = window.renderBackup;
  window.renderBackup = () => { prev?.(); renderCard(); clearTimeout(soon); soon = setTimeout(() => sync(), 15000); };
  setInterval(() => sync(), PULL_EVERY);
  window.addEventListener("focus", () => { if (Date.now() - lastPull > 2 * 60e3) sync(); });
  desktop.coopInfo().then(r => { info = { invite: r.invite, online: r.online }; if (DATA?.settings) { DATA.coop = r.coop; renderCard(); } setTimeout(() => sync(), 4000); });

  window.COOP = { myFamKm, standings, duelNudge, weeks, colorOf, routeOffers, enc, dec, homeOthers, friends, onRoute, stripHtml, talkLines, todayHtml, sync, card, famTotal: () => friends().length ? fam().total : 0, famSides, famNews, activeDays, FAM_LEN };
})();
