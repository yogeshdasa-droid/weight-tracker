// 🎁 Presents on the route (2026-12-22, the user's idea): leave a treat you bought (🛒 Shop) or some points where your walker
// is; the next person on this PC to walk past that km finds it.
// Only between the people on this PC (the user asked): never sent online, in a folder or in a file (outside() in coop.js). What's inside stays a surprise until it's picked up.
// Whoever dropped it decides who got it (coop.js settleGifts, in the main process on every sync), so only one person does.
// Data: gifts (mine) [{ id, route, routeName, len, km, at, passed: [ids], what: "points"|"treat", pts, shop, item, to, toName, toAt }],
// giftsGot (found) [{ id, from, fromName, date, what, pts, item, km, routeName }]. In the card kept on this PC: `drops`.
(() => {
  if (!window.desktop?.coopSync) return;
  const n1 = v => (+v || 0).toFixed(1);
  const MAX_OPEN = 5, MAX_PTS = 500;
  const friends = () => (window.COOP?.friends?.() || []).filter(f => Array.isArray(f.drops));   // the others on this PC
  const open = () => (DATA.gifts || []).filter(g => !g.to);
  const first = s => String(s || "").trim().split(/\s+/)[0];
  const what = g => g.what === "points" ? `🪙 ${g.pts} points` : `${g.item?.icon || "🎁"} ${g.item?.name || "A treat"}`;
  const here = () => { const R = window.TREADMILL, w = R.where(R.currentId(), R.kmOn(R.currentId())); return { r: w.r, km: +Math.min(w.km, w.len).toFixed(2), len: w.len }; };
  function place(r, km) {
    const S = r.stops, at = S.find(([, k]) => Math.abs(k - km) < 0.15), a = [...S].reverse().find(([, k]) => k <= km), b = S.find(([, k]) => k > km);
    return at ? `at ${at[0]}` : a && b ? `between ${a[0]} and ${b[0]}` : "";
  }

  // for the card: the ones still there, and who found the others (for 60 days, so a PC that was off still hears about it).
  // Always there, even empty: a card with `drops` is one that can pick presents up
  const cardDrops = () => (DATA.gifts || []).filter(g => !g.to || Date.now() - Date.parse(g.toAt) < 60 * 864e5).slice(-20)
    .map(({ id, route, routeName, len, km, at, passed, what, pts, item, to, toAt }) => ({ id, route, routeName, len, km, at, passed, what, ...(what === "points" ? { pts } : { item }), ...(to && { to, toAt }) }));

  // the presents lying on a route, for the maps
  const sameRoute = (g, r) => g.route === r.id || (r.custom && g.routeName === r.name && Math.abs(g.len - TREADMILL.routeLen(r)) < 0.3);
  function onMap(r, myKm) {
    const me = DATA.coop?.me, out = open().filter(g => sameRoute(g, r)).map(g => ({ id: g.id, km: g.km, color: "var(--accent-2)", title: "Your present",
      tip: `<b>🎁 Your present</b><span>${esc(what(g))}</span><span>For the next one to get to km ${n1(g.km)}</span>` }));
    for (const f of friends()) for (const g of f.drops || []) if (!g.to && sameRoute(g, r)) {
      const name = f.name || "Your friend", late = g.passed.includes(me), left = g.km - myKm;
      out.push({ id: g.id, km: g.km, color: COOP.colorOf(f.id), title: `A present from ${name}`,
        tip: `<b>🎁 A present from <span data-notr style="display:inline">${esc(name)}</span></b><span>${late ? "You were past here already: it's for whoever comes next" : left > 0.005 ? `${n1(left)} km to go. First one there gets it!` : "You're here! It will be yours in a moment"}</span>` });
    }
    return out;
  }

  /* ---------- drop one ---------- */
  function dialog(shopId = "") {
    const { r, km, len } = here(), W = window.SHOP_WAITING?.() || [], bal = Math.max(0, window.SHOP_POINTS?.() || 0), O = open();
    const behind = friends().filter(f => (COOP.onRoute(r).find(p => p.id === f.id)?.km ?? -1) < km && COOP.onRoute(r).some(p => p.id === f.id));
    const ov = document.createElement("div");
    ov.className = "hq-ov";
    const why = !friends().length ? "Presents are for the other people on this PC, and nobody else is here yet." : km < 0.1 ? "Walk a little first: presents can't be left at the start." : O.length >= MAX_OPEN ? `You have ${MAX_OPEN} presents out there already. Wait until someone finds one, or take one back.` : "";
    ov.innerHTML = `<form class="hq gf" autocomplete="off" role="dialog" aria-modal="true" aria-label="Drop a present"><h3>🎁 Drop a present</h3>
      <p class="muted">Here, at km ${n1(km)} of <span data-notr>${esc(r.name)}</span>${place(r, km) ? `, ${esc(place(r, km))}` : ""}. The next one to walk past gets it.</p>
      ${why ? `<p>${why}</p>` : `<div class="gf-list">${W.map(s => `<label><input type="radio" name="g" value="${esc(s.id)}" ${s.id === shopId ? "checked" : ""}> <span class="ic" aria-hidden="true">${esc(s.icon)}</span> <b>${esc(s.name)}</b></label>`).join("")}
        <label><input type="radio" name="g" value="points" ${W.some(s => s.id === shopId) ? "" : "checked"} ${bal < 1 ? "disabled" : ""}> <span class="ic" aria-hidden="true">🪙</span> <b>Points</b>
          <input type="number" name="pts" min="1" max="${Math.min(MAX_PTS, bal)}" step="1" value="${Math.min(20, bal)}" aria-label="How many points" ${bal < 1 ? "disabled" : ""}> <span class="muted">of ${bal}</span></label></div>
        ${W.length ? "" : `<p class="muted">Treats you buy in the 🛒 Shop show here too.</p>`}
        <p class="muted">${behind.length ? `Behind you now: <span data-notr>${behind.map(f => esc(first(f.name) || "Your friend")).join(", ")}</span>` : "Nobody is behind you on this route now: it waits until someone comes by."}</p>`}
      ${O.length ? `<div class="gf-out"><b>Waiting on the road</b>${O.map(g => `<div><span>${esc(what(g))} · <span data-notr>${esc(g.routeName)}</span>, km ${n1(g.km)}</span> <button type="button" class="link" data-gf-back="${esc(g.id)}">↩ Take it back</button></div>`).join("")}</div>` : ""}
      <div class="row"><button type="button" data-gf-x>${why ? "Close" : "Cancel"}</button>${why ? "" : `<button class="primary" type="submit" ${!W.length && bal < 1 ? "disabled" : ""}>🎁 Drop it</button>`}</div></form>`;
    document.body.appendChild(ov);
    const f = ov.querySelector("form"), close = () => ov.remove();
    f.pts?.addEventListener("focus", () => { f.querySelector('[value="points"]').checked = true; });
    (f.querySelector("input:checked") || f.querySelector("button")).focus();
    ov.addEventListener("keydown", ev => { if (ev.key === "Escape") close(); });
    ov.addEventListener("click", async ev => {
      if (ev.target === ov || ev.target.closest("[data-gf-x]")) return close();
      const b = ev.target.closest("[data-gf-back]"); if (!b) return;
      b.disabled = true;
      try { await refresh(await api("DELETE", "/api/gifts/" + b.dataset.gfBack)); toast("You have it back"); window.COOP?.sync?.({ force: true }); }
      catch (e) { toast(e.message); }
      close();
    });
    f.addEventListener("submit", async ev => {
      ev.preventDefault();
      const v = f.querySelector('input[name="g"]:checked')?.value; if (!v) return;
      const body = { route: r.id, routeName: r.name, len, km }, btn = f.querySelector('[type="submit"]');
      if (v === "points") {
        const pts = Math.round(+f.pts.value), now = window.SHOP_POINTS?.() || 0;
        if (!(pts >= 1 && pts <= Math.min(MAX_PTS, now))) { toast(`Between 1 and ${Math.min(MAX_PTS, now)} points`); return f.pts.focus(); }
        Object.assign(body, { what: "points", pts });
      } else { const s = W.find(x => x.id === v); Object.assign(body, { what: "treat", shop: s.id, item: { id: s.item, icon: s.icon, name: s.name, portion: s.portion } }); }
      btn.disabled = true;
      try {
        await refresh(await api("POST", "/api/gifts", body));
        close(); toast("🎁 Dropped! The next one to walk past finds it.", 5000);
        window.COOP?.sync?.({ force: true });
      } catch (e) { btn.disabled = false; toast(e.message); }
    });
  }

  /* ---------- news: someone found mine, or I found one ---------- */
  const told = () => { try { return JSON.parse(localStorage.getItem("giftTold") || "[]"); } catch { return []; } };
  function news() {
    if (!DATA?.settings) return;
    const T = new Set(told()), n0 = T.size, notes = [];
    for (const g of DATA.gifts || []) if (g.to && !T.has("m" + g.id)) { T.add("m" + g.id); notes.push(`🎁 ${g.toName || "Your friend"} found your present: ${what(g)}!`); }
    const got = (DATA.giftsGot || []).filter(g => !T.has("g" + g.id));
    for (const g of got) { T.add("g" + g.id); notes.push(`🎁 You found a present from ${g.fromName || "your friend"}: ${what(g)}!`); }
    if (T.size === n0) return;
    localStorage.setItem("giftTold", JSON.stringify([...T].slice(-300)));
    notes.filter(t => !t.startsWith("🎁 You found")).forEach((t, i) => setTimeout(() => toast(t, 7000), i * 3500));
    if (got.length) found(got);
    if (document.hidden && "Notification" in window) try { new Notification("Weight Tracker", { body: notes.join("\n") }); } catch {}
  }
  function found(list) {
    const ov = document.createElement("div"), one = list.length === 1;
    ov.className = "hq-ov";
    ov.innerHTML = `<div class="hq gf" role="dialog" aria-modal="true" aria-label="You found a present"><div class="gf-big" aria-hidden="true">🎁</div><h3>${one ? "You found a present!" : `You found ${list.length} presents!`}</h3>
      ${list.map(g => `<div class="gf-got"><div class="ic" aria-hidden="true">${esc(g.what === "points" ? "🪙" : g.item?.icon || "🎁")}</div><b>${g.what === "points" ? `${g.pts} points` : esc(g.item?.name || "A treat")}</b>
        <div class="muted" style="margin:0"><span data-notr>${esc(g.fromName || "Your friend")}</span> left it at km ${n1(g.km)} of <span data-notr>${esc(g.routeName)}</span></div></div>`).join("")}
      <p class="muted">${list.some(g => g.what !== "points") ? "Treats are in 🛒 Shop → Your treats." : "The points are yours to spend in the 🛒 Shop."}</p>
      <div class="row">${one && DATA.coop?.friends?.[list[0].from] ? `<button type="button" data-cheer="${esc(list[0].from)}" data-gf-x>👏 Say thanks</button>` : ""}<button type="button" class="primary" data-gf-x>Great!</button></div></div>`;
    document.body.appendChild(ov);
    ov.querySelector(".primary").focus();
    ov.addEventListener("keydown", ev => { if (ev.key === "Escape") ov.remove(); });
    ov.addEventListener("click", ev => { if (ev.target === ov || ev.target.closest("[data-gf-x]")) setTimeout(() => ov.remove(), 0); });
  }

  const css = document.createElement("style");
  css.textContent = `
  .hq.gf { width: 390px; max-width: calc(100vw - 32px); max-height: calc(100vh - 40px); overflow: auto; }
  .gf-list { display: flex; flex-direction: column; gap: 6px; text-align: left; max-height: 260px; overflow: auto; margin-bottom: 10px; }
  .gf-list label { display: flex; align-items: center; gap: 8px; padding: 7px 12px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface-2); cursor: pointer; }
  .gf-list label:has(input:checked) { border-color: var(--accent-2); box-shadow: inset 0 0 0 1px var(--accent-2); }
  .gf-list .ic { font-size: 22px; } .gf-list input[type=number] { width: 78px; margin-left: auto; } .gf-list .muted { margin: 0; font-size: 12.5px; white-space: nowrap; }
  .gf-out { text-align: left; font-size: 13px; border-top: 1px solid var(--border); padding-top: 8px; } .gf-out > div { display: flex; justify-content: space-between; align-items: center; gap: 8px; } .gf-out button { white-space: nowrap; }
  .gf-big { font-size: 64px; line-height: 1.1; } .gf-got { margin: 10px 0; } .gf-got .ic { font-size: 40px; line-height: 1.2; } .gf-got b { font-size: 17px; }
  .hud-act .gf-btn { grid-column: 1 / -1; flex-direction: row; justify-content: center; gap: 8px; }
  .rm-gift span { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: #fff; border: 3px solid var(--c); font-size: 16px; line-height: 1; box-shadow: 0 2px 6px rgba(0,0,0,.45); }`;
  document.head.appendChild(css);

  window.GIFTS = { on: () => (window.PEOPLE || []).length > 1, cardDrops, onMap, dialog, news };
})();
