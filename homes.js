// 🏠 The walk between homes (proposed by K-Fitness 2026-12-18, agreed in the buzón): each person may say their town
// (Settings → 👫 Walk together; only the town and its point rounded to ~1 km, in the card as `home`). With each friend
// whose town is known there's a road between the two homes (length: see `measure`). What both walk from the day both
// towns are known (`famKm`, as on the family road) brings you closer; when it reaches the length you've met, then each
// walks their part back home (rules agreed with K-Fitness, buzón 61). Kept on this PC: `localStorage.pair:<id>`.
(() => {
  const T = s => window.tr ? window.tr(s) : s;
  const nf = (v, d = 0) => (+v || 0).toLocaleString(window.LANG === "es" ? "es-ES" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  const rad = x => x * Math.PI / 180;
  const crow = (a, b) => { const R = 6371, dLa = rad(b.lat - a.lat), dLo = rad(b.lon - a.lon);
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const hasPt = h => h && Number.isFinite(h.lat) && Number.isFinite(h.lon);
  const today = () => new Date().toLocaleDateString("en-CA");
  // a friend's end of the road set on this PC (settings.friendHomes { <id>: { name, lat, lon } }), e.g. their very house
  // instead of the town their card says; only used here, never sent
  const homeOf = f => { const o = DATA.settings.friendHomes?.[f.id]; return o && Number.isFinite(o.lat) && Number.isFinite(o.lon) ? { ...f, home: { name: o.name || f.home?.name, lat: o.lat, lon: o.lon } } : f; };
  const friendsHere = () => window.COOP.friends().map(homeOf);
  const SAME = 30;   // km: towns closer than this are the same city (no road between them; they leave from the same end)

  // The road's length, agreed with K-Fitness (buzón 61, 64): the walking route from FOSSGIS (routing.openstreetmap.de, foot);
  // if it doesn't answer, or the towns are over 2,500 km apart in a straight line, the straight line. Whoever has the
  // smaller id sends it in the card as `pairs: [{ with, km }]` and the other uses that number, so both see the same.
  const LEN = "pairLen:";   // localStorage cache of my measured lengths, per friend and towns
  const lenKey = (f, me) => LEN + f.id + ":" + [me.lat, me.lon, f.home.lat, f.home.lon].join(",");
  const measuring = new Set();
  async function measure(f, me) {
    const k = lenKey(f, me); if (measuring.has(k)) return; measuring.add(k);
    const line = crow(me, f.home); let km = line;
    if (line <= 2500) {
      try {
        const r = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${me.lon},${me.lat};${f.home.lon},${f.home.lat}?overview=false`);
        const j = r.ok ? await r.json() : null; if (j?.routes?.[0]?.distance) km = j.routes[0].distance / 1000;
      } catch {}
    }
    localStorage.setItem(k, String(+km.toFixed(1)));
    window.COOP?.sync?.({ force: true });   // my card now carries it
  }
  // what goes in my card: the lengths I measure (only for friends whose id is bigger than mine)
  function pairsOut() {
    const me = DATA.settings.home, C = window.COOP, my = DATA.coop?.me; if (!hasPt(me) || !C?.friends || !my) return [];
    const out = [];
    for (const f of friendsHere()) {
      if (!hasPt(f.home) || !(String(my) < String(f.id))) continue;
      const v = +localStorage.getItem(lenKey(f, me)); if (v > 0) out.push({ with: f.id, km: v }); else measure(f, me);
    }
    return out;
  }
  function lengthWith(f, me) {
    const my = DATA.coop?.me;
    if (String(my) < String(f.id)) { const v = +localStorage.getItem(lenKey(f, me)); if (v > 0) return v; measure(f, me); return null; }
    const theirs = (f.pairs || []).find(p => p.with === my)?.km; return theirs > 0 ? theirs : null;   // waiting for theirs
  }

  // every road: { f, km, mine, theirs (walked since the road exists), phase: "go" | "back" | "done", meet: { mine, theirs } }
  // Going: you meet when the sum reaches km; the meeting point splits it by what each walked. Back: each walks their own
  // part home; it ends when both are home. What was walked comes from the days, never added up here.
  const RESTART = "2026-12-21";
  // "c" (22 Dec): the km used to be added up bit by bit from the last count seen, and the counts seen went up and down (the
  // badges of the others on this PC are worked out here with their data), so the same km were added again and again
  // (444 km in two days). Now they're worked out from scratch every time: nothing is added up.
  const RESTART_KEY = "2026-12-21c";
  // my km from a day on, from my own days (the same count as the card's famKm)
  const mineFrom = since => window.TREADMILL?.source() === "treadmill" ? (DATA.treadmill || []).filter(t => t.date >= since).reduce((s, t) => s + (t.km || 0), 0)
    : WALK.sumKm(WALK.activity(DATA).filter(a => a.date >= since), DATA);
  function roads() {
    const me = DATA.settings.home, C = window.COOP; if (!hasPt(me) || !C?.friends) return [];
    const out = [], other = !!window.DATA_OF_OTHER;   // someone else's data for a moment (their badges): nothing saved or said
    for (const f of friendsHere()) {
      if (!hasPt(f.home) || crow(me, f.home) < SAME) continue;   // the same city, or the same PC: no road between them
      const km = lengthWith(f, me);
      const key = "pair:" + f.id; let p = null; if (!other) try { p = JSON.parse(localStorage.getItem(key)); } catch {}
      const them = +f.famKm || 0;
      // the competition started again on Monday 21 Dec (K-Fitness restarted the friend from zero, buzón 75): roads from before start then
      if (!p) p = other || DATA.coop?.since === RESTART ? { since: RESTART, restart: RESTART_KEY, base: 0 } : { since: today(), restart: RESTART_KEY, base: them };
      if (today() >= RESTART && (p.restart || "") < RESTART_KEY) p = { since: p.since > RESTART ? p.since : RESTART, restart: RESTART_KEY, base: p.since > RESTART ? them : 0 };
      if (them < p.base) p.base = them;   // their count started again from zero
      p.mine = +mineFrom(p.since).toFixed(2); p.theirs = +(them - p.base).toFixed(2);
      if (km) {
        if (!p.meet && p.mine + p.theirs >= km) {
          const m = p.mine + p.theirs ? km * p.mine / (p.mine + p.theirs) : km / 2;
          p.meet = { date: today(), mine: +m.toFixed(2), theirs: +(km - m).toFixed(2), km };
          if (!other) setTimeout(() => toast(T("🤝 You met {}! Now the way back.").replace("{}", f.name || T("Your friend")), 7000), 600);
        }
        if (p.meet && !p.home && p.mine - p.meet.mine >= p.meet.mine && p.theirs - p.meet.theirs >= p.meet.theirs) {
          p.home = today(); if (!other) setTimeout(() => toast(T("🏠 Back home with {}: a whole round trip!").replace("{}", f.name || T("Your friend")), 7000), 600);
        }
      }
      if (!other) localStorage.setItem(key, JSON.stringify(p));
      out.push({ f, km, mine: p.mine, theirs: p.theirs, since: p.since, meet: p.meet || null, phase: p.home ? "done" : p.meet ? "back" : "go" });
    }
    return out;
  }
  // for the badges (achievements.js; ids shared with K-Fitness): how many met, round trips, the longest road met on
  function stats() {
    const R = roads().filter(r => r.meet);
    return { met: R.length, back: R.filter(r => r.phase === "done").length, longest: Math.max(0, ...R.map(r => r.meet.km)) };
  }

  function stripHtml() {
    const R = roads(); if (!R.length) return "";
    const me = DATA.settings.home;
    return `<div class="hm"><div class="co-head"><b>🏠 <span>Between our homes</span></b></div>${R.map(r => {
      const who = r.f.name || T("Your friend"), col = window.COOP.colorOf(r.f.id);
      if (!r.km) return `<div class="hm-r"><div class="hm-t"><b data-notr>${esc(me.name)} ↔ ${esc(r.f.home.name)}</b> <span class="muted">· <span data-notr>${esc(who)}</span> · <span>Measuring the road…</span></span></div></div>`;
      let a, b, left, note;
      if (r.phase === "go") { a = r.mine / r.km * 100; b = r.theirs / r.km * 100; left = T("{} km to go").replace("{}", nf(Math.max(0, r.km - r.mine - r.theirs), 1)); note = "";
        if (a + b > 100) { const k = 100 / (a + b); a *= k; b *= k; } }
      else {   // back home: each one's part shrinks from the meeting point towards their home
        const m = r.meet, myBack = Math.min(m.mine, r.mine - m.mine), thBack = Math.min(m.theirs, r.theirs - m.theirs);
        a = (m.mine - myBack) / m.km * 100; b = (m.theirs - thBack) / m.km * 100;
        left = r.phase === "done" ? `🏅 <span>Round trip done</span>` : `🔁 <span>On the way back</span>: ${T("You {} km, {} {} km").replace("{}", nf(m.mine - myBack, 1)).replace("{}", who).replace("{}", nf(m.theirs - thBack, 1))}`;
        note = `🤝 ${T("Met on {}").replace("{}", fmtDate(m.date))} · `;
      }
      return `<div class="hm-r"><div class="hm-t"><b data-notr>${esc(me.name)} ↔ ${esc(r.f.home.name)}</b> <span class="muted">· ${nf(r.km)} km · <span data-notr>${esc(who)}</span></span>
          <span class="muted" style="margin-left:auto">${left}</span></div>
        <div class="hm-road"><span class="hm-a" style="width:${a}%"></span><span class="hm-b" style="width:${b}%;background:${col}"></span>
          <span class="hm-end l" data-notr>🏠 ${esc(me.name)}</span><span class="hm-end r" data-notr>${esc(r.f.home.name)} 🏠</span></div>
        <div class="muted" style="font-size:12.5px">${note}${T("You {} km · {} {} km, since {}").replace("{}", nf(r.mine, 1)).replace("{}", who).replace("{}", nf(r.theirs, 1)).replace("{}", fmtDate(r.since))}</div>
        <button type="button" class="hm-mapb" data-hmm="open" data-id="${esc(r.f.id)}" title="See the progress on a map, and share it">🗺️ <span>See on map</span></button></div>`;
    }).join("")}</div>`;
  }

  // 🎯 a team goal for this week: anyone sets it (in their card); if several do, the one set by the smallest id counts,
  // so everyone sees the same. Progress: the week's km of everyone whose card is for this week.
  function team() {
    const C = window.COOP; if (!C?.friends?.().length) return null;
    const { monday } = C.weeks(), me = C.card(), F = C.friends();
    const goals = [me, ...F].map(c => c.teamGoal).filter(g => g?.week === monday && g.km > 0).sort((a, b) => String(a.by).localeCompare(String(b.by)));
    const people = [{ name: T("You"), km: +me.weekKm || 0, color: "var(--series-1)" }, ...F.filter(f => f.week === monday).map(f => ({ name: f.name || T("Your friend"), km: +f.weekKm || (f.weekSteps || 0) * 0.00075, color: C.colorOf(f.id) }))];
    return { goal: goals[0] || null, monday, people, done: people.reduce((t, p) => t + p.km, 0) };
  }
  let teamEdit = false;
  function teamHtml() {
    const t = team(); if (!t) return "";
    if (!t.goal || teamEdit) return `<div class="tg"><div class="co-head"><b>🎯 <span>Team goal this week</span></b></div>
      ${teamEdit ? `<div class="row" style="gap:8px;align-items:end"><label>Km for all of us together <input type="number" id="tgKm" min="1" max="10000" step="1" value="${t.goal?.km || Math.max(10, Math.round(t.done * 1.5 / 5) * 5 || 50)}" style="width:110px"></label>
        <button type="button" class="primary" data-tg="save">Save</button><button type="button" data-tg="cancel">Cancel</button></div>`
        : `<p class="muted" style="margin:4px 0">No goal yet this week. <button type="button" class="link" data-tg="edit">🎯 Set one for everyone</button></p>`}</div>`;
    const g = t.goal, p = Math.min(1, t.done / g.km), left = g.km - t.done;
    if (p >= 1 && localStorage.getItem("tgDone") !== t.monday) { localStorage.setItem("tgDone", t.monday); setTimeout(() => toast(T("🎯 Team goal reached: {} km together!").replace("{}", nf(g.km)), 7000), 600); }
    let x = 0;
    const segs = t.people.filter(q => q.km > 0).map(q => { const w = Math.min(100 - x, q.km / g.km * 100), h = `<span style="left:${x}%;width:${w}%;background:${q.color}" title="${esc(q.name)}: ${nf(q.km, 1)} km"></span>`; x += w; return h; }).join("");
    return `<div class="tg"><div class="co-head"><b>🎯 <span>Team goal this week</span>: ${nf(g.km)} km</b><span class="muted">${p >= 1 ? `🎉 <span>Done!</span>` : T("{} km to go").replace("{}", nf(left, 1))} · <button type="button" class="link" data-tg="edit">✏️</button></span></div>
      <div class="tg-bar">${segs}</div>
      <div class="muted" style="font-size:12.5px">${t.people.map(q => `<span style="color:${q.color}">●</span> <span data-notr>${esc(q.name)}</span> ${nf(q.km, 1)} km`).join(" · ")}</div></div>`;
  }
  document.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-tg]"); if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    if (b.dataset.tg === "edit") { teamEdit = true; window.TREADMILL?.render?.(); return; }
    if (b.dataset.tg === "cancel") { teamEdit = false; window.TREADMILL?.render?.(); return; }
    if (b.dataset.tg === "save") {
      const km = Math.round(+document.getElementById("tgKm")?.value); if (!(km >= 1 && km <= 10000)) return toast("Enter the km.");
      try { await refresh(await api("PUT", "/api/settings", { teamGoal: { week: window.COOP.weeks().monday, km } })); teamEdit = false; window.COOP.sync({ force: true }); toast(T("🎯 Team goal: {} km this week. Everyone sees it.").replace("{}", nf(km))); window.TREADMILL?.render?.(); }
      catch (e) { toast(e.message); }
    }
  });

  // Settings → 👫: your town
  function settingsHtml() {
    const h = DATA.settings.home;
    return `<h3 style="margin:16px 0 6px;font-size:14.5px">🏠 Your town</h3>
      <div class="row" style="gap:8px;align-items:end"><label style="flex:1">Town or city <input type="text" id="hmQ" maxlength="60" value="${esc(h?.name || "")}" placeholder="Lanjarón"></label>
        <button type="button" data-hm="find">🔎 Find</button>${h ? `<button type="button" class="link danger" data-hm="clear">Remove</button>` : ""}</div>
      <div id="hmPick"></div>
      <p class="hint">${h ? (hasPt(h) ? `📍 <span data-notr>${esc(h.name)}</span> (${h.lat.toFixed(2)}, ${h.lon.toFixed(2)}). ` : "") : ""}With each friend who says their town too, there's a road between your homes: what you both walk brings you closer. Only the town is shared, never your address.</p>`;
  }
  async function find() {
    const q = document.getElementById("hmQ")?.value.trim(), box = document.getElementById("hmPick"); if (!q || !box) return;
    box.innerHTML = `<p class="hint">…</p>`;
    try {
      const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=5&featuretype=settlement&q=" + encodeURIComponent(q), { headers: { "Accept-Language": window.LANG === "es" ? "es" : "en" } });
      const L = r.ok ? await r.json() : [];
      box.innerHTML = L.length ? `<div class="hm-pick">${L.map((x, i) => `<button type="button" data-hm="pick" data-i="${i}">📍 <span data-notr>${esc(x.display_name.split(",").slice(0, 3).join(","))}</span></button>`).join("")}</div>`
        : `<p class="hint">Nothing found: try the town's name with its country.</p>`;
      box._list = L;
    } catch { box.innerHTML = `<p class="hint">The search needs internet.</p>`; }
  }
  async function save(home) {
    try { await refresh(await api("PUT", "/api/settings", { home })); window.COOP?.sync?.({ force: true }); toast(home ? T("🏠 Saved: {}").replace("{}", home.name) : "Removed."); }
    catch (e) { toast(e.message); }
  }
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-hm]"); if (!b) return;
    ev.preventDefault();
    if (b.dataset.hm === "find") return find();
    if (b.dataset.hm === "clear") return save(null);
    if (b.dataset.hm === "pick") { const x = document.getElementById("hmPick")._list?.[+b.dataset.i]; if (x) save({ name: (x.name || x.display_name.split(",")[0]).slice(0, 60), lat: +(+x.lat).toFixed(2), lon: +(+x.lon).toFixed(2) }); }
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Enter" && ev.target.id === "hmQ") { ev.preventDefault(); find(); } });


  /* ---------- 🗺️ the road between two homes on a topo map (the user asked 2026-12-20): once a week by itself, and from the
     🗺️ button; each one's walked part from their own home in their colour, their picture where they are, and a picture to share ---------- */
  const GEO = "pairGeo2:";   // full shapes (pairGeo: had simplified ones)
  const geoKey = (f, me) => GEO + [me.lat, me.lon, f.home.lat, f.home.lon].join(",");
  // Google's encoded polyline (precision 5) → [[lat, lon]]
  function decode(str) {
    const out = []; let i = 0, lat = 0, lon = 0;
    while (i < str.length) {
      for (const k of [0, 1]) { let r = 0, sh = 0, c; do { c = str.charCodeAt(i++) - 63; r |= (c & 31) << sh; sh += 5; } while (c >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; if (k) lon += d; else lat += d; }
      out.push([lat / 1e5, lon / 1e5]);
    }
    return out;
  }
  // the walking route's shape (FOSSGIS foot, simplified; kept on this PC); a straight line when it can't be had
  async function shape(f, me) {
    const k = geoKey(f, me); try { const c = JSON.parse(localStorage.getItem(k)); if (Array.isArray(c) && c.length > 1) return c; } catch {}
    let line = null;
    if (crow(me, f.home) <= 2500) try {
      // the full shape (a "simplified" one is only a few points over 2,000 km), as an encoded polyline, thinned to ~800 points
      const r = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${me.lon},${me.lat};${f.home.lon},${f.home.lat}?overview=full&geometries=polyline`);
      const j = r.ok ? await r.json() : null, c = j?.routes?.[0]?.geometry ? decode(j.routes[0].geometry) : null;
      if (c?.length > 1) { const step = Math.max(1, Math.ceil(c.length / 800)); line = c.filter((_, i) => i % step === 0 || i === c.length - 1).map(([y, x]) => [+y.toFixed(5), +x.toFixed(5)]); }
    } catch {}
    if (!line) return Array.from({ length: 41 }, (_, i) => [me.lat + (f.home.lat - me.lat) * i / 40, me.lon + (f.home.lon - me.lon) * i / 40]);   // not kept: try the route again next time
    try { localStorage.setItem(k, JSON.stringify(line)); } catch {}
    return line;
  }
  // how far along each one is, as fractions of the road from their own end (going; on the way back, shrinking towards home)
  function fracs(r) {
    if (r.phase === "go") { let a = r.mine / r.km, b = r.theirs / r.km; if (a + b > 1) { const k = 1 / (a + b); a *= k; b *= k; } return { a, b }; }
    const m = r.meet, myBack = Math.min(m.mine, r.mine - m.mine), thBack = Math.min(m.theirs, r.theirs - m.theirs);
    return { a: (m.mine - myBack) / m.km, b: (m.theirs - thBack) / m.km };
  }
  const myAva = () => ({ photo: DATA.settings.walkerPhoto, icon: DATA.settings.walkerIcon || "🚶" });
  const colMe = "#f59e0b", colOf = f => { const c = window.COOP?.colorOf?.(f.id); return /^#/.test(c || "") ? c : "#3b82f6"; };
  const leftTxt = r => r.phase === "done" ? T("Round trip done") : r.phase === "back" ? T("On the way back") : T("{} km to go").replace("{}", nf(Math.max(0, r.km - r.mine - r.theirs), 1));

  // people on this PC who live in my town: they leave from the same home, so they walk on my map
  // too, each with their own km since the road started (their own road with the friend is in their profile)
  async function housemates(r) {
    const me = DATA.settings.home, out = [];
    for (const p of (window.PEOPLE || []).filter(p => p.id !== window.PROFILE_ID)) {
      try {
        const d = await window.desktop.personData(p.id), h = d?.settings?.home;
        if (hasPt(h) && crow(me, h) >= SAME) continue;   // no town set: on this PC, they live here too
        const km = WALK.sumKm(WALK.activity(d).filter(a => a.date >= r.since), d);
        const c = window.COOP?.colorOf?.(d.coop?.me);
        out.push({ name: (d.settings.name || "").trim().split(/\s+/)[0] || "?", photo: d.settings.walkerPhoto, icon: d.settings.walkerIcon || "🚶", km, color: /^#/.test(c || "") ? c : "#a78bfa" });
      } catch {}
    }
    return out;
  }
  let mapR = null, mapObj = null;
  async function openMap(fid) {
    const R = roads().filter(r => r.km); if (!R.length) return toast(T("The road between your homes is still being measured."));
    const r = R.find(x => x.f.id === fid) || R[0], me = DATA.settings.home, who = r.f.name || T("Your friend");
    mapR = r;
    document.querySelector(".hmm-ov")?.remove();
    const ov = document.createElement("div"); ov.className = "hmm-ov";
    ov.innerHTML = `<div class="hmm" role="dialog" aria-label="${esc(T("Between our homes"))}">
      <div class="hmm-h"><b>🏠 <span>Between our homes</span></b>${R.length > 1 ? R.map(x => `<button type="button" class="${x === r ? "on" : ""}" data-hmm="pick" data-id="${esc(x.f.id)}">${esc(x.f.name || "?")}</button>`).join("") : ""}
        <button type="button" class="link hmm-x" data-hmm="x" aria-label="Close">×</button></div>
      <div class="hmm-t"><b data-notr>${esc(me.name)} ↔ ${esc(r.f.home.name)}</b> <span class="muted">· ${nf(r.km)} km · ${esc(leftTxt(r))}</span></div>
      <div class="hmm-map" id="hmmMap"><p class="muted" style="padding:20px">…</p></div>
      <div class="hmm-who"><span><i style="background:${colMe}"></i>${T("You")}: <b>${nf(r.mine, 1)} km</b></span><span><i style="background:${colOf(r.f)}"></i><span data-notr>${esc(who)}</span>: <b>${nf(r.theirs, 1)} km</b></span><span id="hmmMates"></span>
        <span class="muted">${T("since {}").replace("{}", fmtDate(r.since))}</span></div>
      <div class="hmm-b"><button type="button" data-hmm="copy">📋 Copy as a picture</button><button type="button" data-hmm="save">💾 Save the picture…</button></div></div>`;
    document.body.append(ov);
    try {
      await window.ROUTEMAP.load();
      const line = await shape(r.f, me); if (mapR !== r || !document.getElementById("hmmMap")) return;
      const box = document.getElementById("hmmMap"); box.innerHTML = "";
      mapObj = L.map(box, { zoomControl: true, attributionControl: true, scrollWheelZoom: true });
      L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 17, subdomains: "abc", crossOrigin: true,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, SRTM · style © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' }).addTo(mapObj);
      const { a, b } = fracs(r), mine = window.ROUTEMAP.cut(line, a), rev = [...line].reverse(), theirs = window.ROUTEMAP.cut(rev, b);
      L.polyline(line, { color: "#555", weight: 4, opacity: .7, dashArray: "6 8" }).addTo(mapObj);
      if (a > 0) L.polyline(mine[0], { color: colMe, weight: 7, opacity: .95 }).addTo(mapObj);
      if (b > 0) L.polyline(theirs[0], { color: colOf(r.f), weight: 7, opacity: .95 }).addTo(mapObj);
      const pin = (pt, html, cls) => L.marker(pt, { icon: L.divIcon({ className: "", html: `<span class="${cls}">${html}</span>`, iconSize: [0, 0] }) }).addTo(mapObj);
      pin(line[0], `🏠 <span data-notr>${esc(me.name)}</span>`, "hmm-home"); pin(line[line.length - 1], `🏠 <span data-notr>${esc(r.f.home.name)}</span>`, "hmm-home");
      pin(mine[2], window.COOP_AVA(myAva()), "hmm-ava\" style=\"border-color:" + colMe);
      pin(theirs[2], window.COOP_AVA({ photo: r.f.photo, icon: r.f.icon }), "hmm-ava\" style=\"border-color:" + colOf(r.f));
      const mates = await housemates(r); if (mapR !== r) return;
      for (const m of mates) pin(window.ROUTEMAP.cut(line, Math.min(1, m.km / r.km))[2], window.COOP_AVA(m), "hmm-ava\" style=\"border-color:" + m.color);
      const mb = document.getElementById("hmmMates");
      if (mb) mb.innerHTML = mates.map(m => `<span style="margin-right:16px"><i style="background:${m.color}"></i><span data-notr>${esc(m.name)}</span>: <b>${nf(m.km, 1)} km</b> <span class="muted">${esc(T("from home too"))}</span></span>`).join("");
      mapObj.fitBounds(L.latLngBounds(line), { padding: [30, 30] });
    } catch { const box = document.getElementById("hmmMap"); if (box) box.innerHTML = `<p class="muted" style="padding:20px">${esc(T("The map needs internet."))}</p>`; }
  }
  function closeMap() { mapObj?.remove(); mapObj = null; mapR = null; document.querySelector(".hmm-ov")?.remove(); }

  // the picture: the topo map drawn tile by tile (OpenTopoMap allows it: CORS *), the road, both walkers and the numbers
  const img = src => new Promise(res => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  async function picture(r) {
    const me = DATA.settings.home, line = await shape(r.f, me), who = r.f.name || T("Your friend");
    const W = 1080, H = 1350, MX = 40, MY = 230, MW = 1000, MH = 860;
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#1f3a2a"); bg.addColorStop(1, "#121a15"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const font = (px, wgt = 600) => `${wgt} ${px}px "Segoe UI", system-ui, sans-serif`;
    g.fillStyle = "#fff"; g.font = font(60, 800); g.fillText("🏠 " + T("Between our homes"), 50, 105);
    g.fillStyle = "#cfe3d4"; g.font = font(40, 600); g.fillText(`${me.name} ↔ ${r.f.home.name} · ${nf(r.km)} km`, 50, 170);
    // Web Mercator: the zoom that fits the road in the map box
    const wx = (lon, z) => (lon + 180) / 360 * 256 * 2 ** z, wy = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z; };
    const la = line.map(p => p[0]), lo = line.map(p => p[1]), lat0 = Math.min(...la), lat1 = Math.max(...la), lon0 = Math.min(...lo), lon1 = Math.max(...lo);
    // the exact zoom that fits (with room for the labels), drawn with the next whole zoom's tiles made a little smaller
    const sx = Math.max(1e-9, wx(lon1, 0) - wx(lon0, 0)), sy = Math.max(1e-9, wy(lat0, 0) - wy(lat1, 0));
    const zf = Math.min(14, Math.log2((MW - 160) / sx), Math.log2((MH - 220) / sy)), z = Math.max(1, Math.min(15, Math.ceil(zf))), k = 2 ** (zf - z), T256 = 256 * k;
    const cx = (wx(lon0, z) + wx(lon1, z)) / 2 * k, cy = (wy(lat0, z) + wy(lat1, z)) / 2 * k, ox = cx - MW / 2, oy = cy - MH / 2;
    const P = ([lat, lon]) => [MX + wx(lon, z) * k - ox, MY + wy(lat, z) * k - oy];
    g.save(); g.beginPath(); g.roundRect(MX, MY, MW, MH, 28); g.clip(); g.fillStyle = "#dfe6d8"; g.fillRect(MX, MY, MW, MH);
    const n = 2 ** z, jobs = [];
    for (let tx = Math.floor(ox / T256); tx <= Math.floor((ox + MW) / T256); tx++) for (let ty = Math.floor(oy / T256); ty <= Math.floor((oy + MH) / T256); ty++) {
      if (ty < 0 || ty >= n) continue;
      jobs.push(img(`https://${"abc"[(tx + ty) % 3]}.tile.opentopomap.org/${z}/${((tx % n) + n) % n}/${ty}.png`).then(i => i && g.drawImage(i, MX + tx * T256 - ox, MY + ty * T256 - oy, T256 + .5, T256 + .5)));
    }
    await Promise.all(jobs);
    const path = (L2, col, w, dash) => { if (L2.length < 2) return; g.beginPath(); L2.forEach((p, i) => { const [x, y] = P(p); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.setLineDash(dash || []); g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.stroke(); g.setLineDash([]); };
    const { a, b } = fracs(r), mine = window.ROUTEMAP.cut(line, a), theirs = window.ROUTEMAP.cut([...line].reverse(), b);
    path(line, "rgba(60,60,60,.75)", 6, [10, 12]);
    if (a > 0) { path(mine[0], "#fff", 14); path(mine[0], colMe, 9); }
    if (b > 0) { path(theirs[0], "#fff", 14); path(theirs[0], colOf(r.f), 9); }
    const label = (p, txt, up) => { const [x, y] = P(p); g.font = font(30, 700); const w = g.measureText(txt).width + 24;
      const top = up ? y - 112 : y + 66;   // clear of a walker standing at home (radius 46)
      g.fillStyle = "rgba(255,255,255,.92)"; g.beginPath(); g.roundRect(x - w / 2, top, w, 46, 12); g.fill(); g.fillStyle = "#1b2a20"; g.textAlign = "center"; g.fillText(txt, x, top + 33); g.textAlign = "left"; };
    const walker = async (p, ava, col) => { const [x, y] = P(p), R0 = 40;
      g.beginPath(); g.arc(x, y, R0 + 6, 0, 7); g.fillStyle = col; g.fill(); g.beginPath(); g.arc(x, y, R0, 0, 7); g.fillStyle = "#fff"; g.fill();
      const pic = ava.photo && await img(ava.photo);
      if (pic) { g.save(); g.beginPath(); g.arc(x, y, R0 - 2, 0, 7); g.clip(); g.drawImage(pic, x - R0, y - R0, R0 * 2, R0 * 2); g.restore(); }
      else { g.font = font(44, 400); g.textAlign = "center"; g.fillText(ava.icon || "🚶", x, y + 16); g.textAlign = "left"; } };
    // each home's label on its outer side (the northern one above, the southern one below)
    const startUp = P(line[0])[1] <= P(line[line.length - 1])[1];
    const mates = await housemates(r);
    await walker(theirs[2], { photo: r.f.photo, icon: r.f.icon }, colOf(r.f));
    for (const m of mates) await walker(window.ROUTEMAP.cut(line, Math.min(1, m.km / r.km))[2], m, m.color);
    await walker(mine[2], myAva(), colMe);
    label(line[0], "🏠 " + me.name, startUp); label(line[line.length - 1], "🏠 " + r.f.home.name, !startUp);
    g.restore();
    const row = (y, col, name, km) => { g.fillStyle = col; g.beginPath(); g.arc(70, y - 14, 16, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = font(42, 700); g.fillText(name, 105, y);
      g.textAlign = "right"; g.font = font(42, 800); g.fillText(nf(km, 1) + " km", W - 50, y); g.textAlign = "left"; };
    const myName = (DATA.settings.name || "").trim().split(/\s+/)[0] || T("You");
    // the people and their km under the map (rows closer together when there are more)
    const L2 = [[colMe, myName, r.mine], ...mates.map(m => [m.color, m.name, m.km]), [colOf(r.f), who, r.theirs]], gap = L2.length > 2 ? 52 : 62;
    L2.forEach(([c2, n2, k2], i) => row(1160 + i * gap, c2, n2, k2));
    g.fillStyle = "#f5c451"; g.font = font(34, 700); g.fillText(leftTxt(r), 50, Math.min(1312, 1160 + L2.length * gap + 4));
    g.fillStyle = "#8fa597"; g.font = font(22, 500); g.textAlign = "right"; g.fillText("© OpenStreetMap · OpenTopoMap (CC-BY-SA) · Weight Tracker", W - 50, 1330); g.textAlign = "left";
    return c.toDataURL("image/png");
  }

  document.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-hmm]"); if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    const k = b.dataset.hmm;
    if (k === "open") return openMap(b.dataset.id);
    if (k === "x") return closeMap();
    if (k === "pick") { closeMap(); return openMap(b.dataset.id); }
    if ((k === "copy" || k === "save") && mapR) {
      b.disabled = true; const old = b.textContent; b.textContent = "…";
      try {
        const url = await picture(mapR);
        if (k === "copy") { const blob = await (await fetch(url)).blob(); await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); toast("Picture copied: paste it into WhatsApp with Ctrl+V", 5000); }
        else { const res = await window.desktop.saveImage({ dataUrl: url, name: T("Between our homes") + " " + today(), title: T("Save as a picture…") }); if (res.ok) toast("Picture saved"); }
      } catch (e) { toast(e.message); } finally { b.disabled = false; b.textContent = old; }
    }
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && document.querySelector(".hmm-ov")) closeMap(); });
  document.addEventListener("click", ev => { if (ev.target.classList?.contains("hmm-ov")) closeMap(); });
  // once a week (from the first open on or after Monday), the map shows by itself
  const RESTART_WK = "2026-12-21";
  setInterval(() => {
    if (!window.COOP?.weeks || !window.DATA?.settings?.home || document.querySelector(".hmm-ov") || document.hidden) return;
    const { monday } = window.COOP.weeks(); if (monday < RESTART_WK || localStorage.getItem("hmMapWk") === monday) return;
    if (!roads().some(r => r.km)) return;
    localStorage.setItem("hmMapWk", monday); openMap();
  }, 20e3);

  const css = document.createElement("style");
  css.textContent = `
  .hm { margin-top: 10px; } .hm-r { margin: 8px 0 12px; }
  .hm-t { display: flex; gap: 6px; align-items: baseline; flex-wrap: wrap; font-size: 14px; }
  .hm-road { position: relative; height: 34px; margin: 4px 0 2px; }
  .hm-road::before { content: ""; position: absolute; left: 0; right: 0; top: 6px; height: 8px; border-radius: 4px; background: var(--grid); }
  .hm-a, .hm-b { position: absolute; top: 6px; height: 8px; } .hm-a { left: 0; background: var(--series-1); border-radius: 4px 0 0 4px; }
  .hm-b { right: 0; border-radius: 0 4px 4px 0; }
  .hm-end { position: absolute; top: 17px; font-size: 12px; color: var(--text-secondary); } .hm-end.l { left: 0; } .hm-end.r { right: 0; }
  .tg { margin-top: 10px; } .tg-bar { position: relative; height: 12px; border-radius: 6px; background: var(--grid); overflow: hidden; margin: 6px 0 4px; }
  .tg-bar span { position: absolute; top: 0; bottom: 0; }
  .hm-pick { display: flex; flex-direction: column; gap: 6px; margin: 6px 0; } .hm-pick button { text-align: left; }
  .hm-mapb { margin-top: 6px; padding: 5px 14px; font-size: 13.5px; }
  .hmm-ov { position: fixed; inset: 0; z-index: 3000; background: rgba(0,0,0,.55); display: flex; align-items: center; justify-content: center; padding: 20px; }
  .hmm { background: var(--surface-1, #1b211d); color: var(--text-primary); border-radius: 18px; width: min(1000px, 100%); max-height: 100%; display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; box-shadow: 0 20px 60px rgba(0,0,0,.5); }
  .hmm-h { display: flex; gap: 8px; align-items: center; font-size: 17px; } .hmm-h button.on { outline: 2px solid var(--accent-2, #e8891c); }
  .hmm-x { margin-left: auto; font-size: 26px; line-height: 1; }
  .hmm-t { font-size: 14.5px; }
  .hmm-map { height: min(62vh, 560px); border-radius: 12px; overflow: hidden; background: #dfe6d8; }
  .hmm-who { display: flex; gap: 16px; flex-wrap: wrap; font-size: 14px; align-items: center; } .hmm-who i { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 6px; vertical-align: -1px; }
  .hmm-b { display: flex; gap: 8px; flex-wrap: wrap; }
  .hmm-home { position: absolute; transform: translate(-50%, 8px); white-space: nowrap; background: rgba(255,255,255,.92); color: #1b2a20; font: 600 12.5px system-ui; padding: 2px 8px; border-radius: 8px; box-shadow: 0 1px 4px rgba(0,0,0,.3); }
  .hmm-ava { position: absolute; transform: translate(-50%, -50%); width: 34px; height: 34px; border-radius: 50%; border: 3px solid; background: #fff; display: flex; align-items: center; justify-content: center; font-size: 19px; overflow: hidden; box-shadow: 0 2px 6px rgba(0,0,0,.4); }
  .hmm-ava img { width: 100%; height: 100%; object-fit: cover; }`;
  document.head.appendChild(css);
  window.HOMES = { roads, stats, pairsOut, stripHtml, settingsHtml, team, teamHtml, openMap, picture };
})();
