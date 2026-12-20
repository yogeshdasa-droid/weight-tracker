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
    for (const f of C.friends()) {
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
  // part home; it ends when both are home. A road whose length changes keeps what was walked.
  const RESTART = "2026-12-21";
  function roads() {
    const me = DATA.settings.home, C = window.COOP; if (!hasPt(me) || !C?.friends) return [];
    const my = C.myFamKm?.() || 0, out = [];
    for (const f of C.friends()) {
      if (!hasPt(f.home) || crow(me, f.home) < 2) continue;   // same town (or the same PC)
      const km = lengthWith(f, me);
      const key = "pair:" + f.id; let p = null; try { p = JSON.parse(localStorage.getItem(key)); } catch {}
      const them = +f.famKm || 0;
      if (!p) p = { since: today(), me0: my, them0: them, mine: 0, theirs: 0 };
      // the competition starts again on Monday 21 Dec (K-Fitness restarts the friend from zero, buzón 75): every road starts at 0
      // then, counting only what each one walks from that day (mine from my days' km; theirs from their km this week)
      if (today() >= RESTART && (p.restart || "") < RESTART) {
        const mineSince = WALK.sumKm(WALK.activity(DATA).filter(a => a.date >= RESTART), DATA);
        const theirsSince = f.week >= RESTART ? Math.min(them, +f.weekKm || 0) : 0;
        p = { since: RESTART, restart: RESTART, me0: Math.max(0, my - mineSince), them0: Math.max(0, them - theirsSince), mine: 0, theirs: 0 };
      }
      if (my < p.me0) p.me0 = my; if (them < p.them0) p.them0 = them;   // a count that went back to zero: what was walked stays
      p.mine += my - p.me0; p.theirs += them - p.them0; p.me0 = my; p.them0 = them;
      if (km) {
        if (!p.meet && p.mine + p.theirs >= km) {
          const m = p.mine + p.theirs ? km * p.mine / (p.mine + p.theirs) : km / 2;
          p.meet = { date: today(), mine: +m.toFixed(2), theirs: +(km - m).toFixed(2), km };
          setTimeout(() => toast(T("🤝 You met {}! Now the way back.").replace("{}", f.name || T("Your friend")), 7000), 600);
        }
        if (p.meet && !p.home && p.mine - p.meet.mine >= p.meet.mine && p.theirs - p.meet.theirs >= p.meet.theirs) {
          p.home = today(); setTimeout(() => toast(T("🏠 Back home with {}: a whole round trip!").replace("{}", f.name || T("Your friend")), 7000), 600);
        }
      }
      localStorage.setItem(key, JSON.stringify(p));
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
        <div class="muted" style="font-size:12.5px">${note}${T("You {} km · {} {} km, since {}").replace("{}", nf(r.mine, 1)).replace("{}", who).replace("{}", nf(r.theirs, 1)).replace("{}", fmtDate(r.since))}</div></div>`;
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
  .hm-pick { display: flex; flex-direction: column; gap: 6px; margin: 6px 0; } .hm-pick button { text-align: left; }`;
  document.head.appendChild(css);
  window.HOMES = { roads, stats, pairsOut, stripHtml, settingsHtml, team, teamHtml };
})();
