// Treadmill: walking sessions on a home treadmill, inside the Activity tab.
// - log a session by hand or from a photo of the display (Claude reads it)
// - a live mode: an animated walker on a moving belt, a timer, a ring to the session goal
// - a virtual route: the km add up as a walk along the Camino de Santiago
// Treadmill minutes and km are kept apart from daily steps: the phone may already count those steps.
// Uses helpers from index.html: $, api, toast, esc, fmt, fmtDate, refresh, shrink, openPhoto, DATA.
(() => {
  const tab = document.getElementById("tab-activity");
  const host = document.createElement("div");
  tab.querySelector("#actLog").after(host);   // under "Log a day", so a saved day's walk shows right below
  const $t = s => host.querySelector(s);
  const DAY = 864e5;
  const iso = d => d.toLocaleDateString("en-CA");
  const n1 = v => v == null ? "–" : (+v).toFixed(1);
  // the card shown over a friend's walker: where they are, how high, between which stops, and how far ahead or behind you
  function palTip(r, p, myKm, len) {
    const T = s => window.tr ? window.tr(s) : s, km = Math.min(p.km, len), d = km - Math.min(myKm, len);
    const num = v => (+v).toLocaleString(window.LANG === "es" ? "es-ES" : "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const hgt = window.EXTRAS?.heightAt?.(r, km);
    const at = r.stops.find(([, k]) => Math.abs(k - km) < 0.15);
    const prev = [...r.stops].reverse().find(([, k]) => k <= km), next = r.stops.find(([, k]) => k > km);
    const where = at ? T("At {}").replace("{}", at[0]) : prev && next ? T("Between {} and {}").replace("{}", prev[0]).replace("{}", next[0]) : km >= len ? T("At the finish") : "";
    const lead = Math.abs(d) < 0.05 ? T("Level with you.") : (d > 0 ? T("{} km ahead of you.") : T("{} km behind you.")).replace("{}", num(Math.abs(d)));
    return `<b data-notr>${esc(p.name)}</b><span>${esc((hgt != null ? T("Km {} · {} m high") : T("Km {}")).replace("{}", num(km)).replace("{}", Math.round(hgt || 0).toLocaleString(window.LANG === "es" ? "es-ES" : "en-GB")))}</span>${where ? `<span>${esc(where)}</span>` : ""}<span>${esc(lead)}</span>`;
  }
  // 🧭 Who's where (idea from K-Fitness): a lane per person on this route, their walker at their km, where they are,
  // how far ahead or behind you, their steps today, and the km on the right
  function whoWhere(r, myKm, len, pals) {
    if (!pals.length) return "";
    const T = s => window.tr ? window.tr(s) : s, ES = window.LANG === "es";
    const num = v => (+v).toLocaleString(ES ? "es-ES" : "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const today = new Date().toLocaleDateString("en-CA"), F = DATA.coop?.friends || {};
    const where = km => { const at = r.stops.find(([, k]) => Math.abs(k - km) < 0.15), prev = [...r.stops].reverse().find(([, k]) => k <= km), next = r.stops.find(([, k]) => k > km);
      return km >= len - 0.01 ? T("At the finish") : at ? T("At {}").replace("{}", at[0]) : prev && next ? T("Between {} and {}").replace("{}", prev[0]).replace("{}", next[0]) : ""; };
    const S = DATA.settings, me = { me: true, name: T("You"), km: myKm, color: "var(--rm-walked, var(--series-2))", icon: S.walkerIcon || "🚶", photo: S.walkerPhoto || "" };
    const row = p => {
      const km = Math.min(p.km, len), d = km - Math.min(myKm, len), f = F[p.id];
      const bits = [where(km)];
      if (!p.me) bits.push(Math.abs(d) < 0.05 ? T("Level with you.").replace(/\.$/, "") : (d > 0 ? T("{} km ahead of you.") : T("{} km behind you.")).replace("{}", num(Math.abs(d))).replace(/\.$/, ""));
      const st = p.me ? (WALK.activity(DATA).find(a => a.date === today)?.steps || 0) : f?.todayDate === today ? f.todaySteps || 0 : 0;
      if (st) bits.push(T("{} steps today").replace("{}", Math.round(st).toLocaleString(ES ? "es-ES" : "en-GB")));
      const x = Math.max(0, Math.min(1, km / len)) * 100;
      return `<div class="ww-row${p.me ? " me" : ""}"><div class="ww-who"><b data-notr>${esc(p.name)}</b><span class="muted">${bits.filter(Boolean).map(b => `<span>${esc(b)}</span>`).join(" · ")}</span></div>
        <div class="ww-lane"><div class="ww-bar" style="width:${x}%;background:${p.color}"></div><span class="ww-ava" style="left:${x}%;border-color:${p.color}">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(p.icon || "🚶")}</span></div>
        <b class="ww-km">${num(km)} km</b></div>`;
    };
    return `<div class="ww"><div class="ww-h"><b>🧭 Who's where</b></div>${[me, ...[...pals].sort((a, b) => b.km - a.km)].map(row).join("")}</div>`;
  }
  // 📱 the phone page shows your route and who's where on top: sent to your own phone inbox's view (no photos, no weight)
  // a person's photo made small (48 px webp, ~1–2 KB) for the phone page, whose summary has to stay under 30 KB
  const thumbs = new Map();
  function thumb(src) {
    if (!src || !/^data:image\//.test(src)) return Promise.resolve("");
    if (!thumbs.has(src)) thumbs.set(src, new Promise(res => {
      const im = new Image();
      im.onload = () => { try { const c = document.createElement("canvas"); c.width = c.height = 48; const g = c.getContext("2d"), s = Math.min(im.width, im.height);
        g.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 48, 48); const d = c.toDataURL("image/webp", 0.75); res(d.length < 6000 ? d : ""); } catch { res(""); } };
      im.onerror = () => res(""); im.src = src;
    }));
    return thumbs.get(src);
  }
  async function phoneView(w, len, pals) {
    if (!DATA.settings.phoneToken || !window.desktop?.phoneView) return;
    const today = new Date().toLocaleDateString("en-CA"), F = DATA.coop?.friends || {}, r = w.r;
    const next = r.stops.find(([, k]) => k > w.km);
    const people = [{ me: true, name: (DATA.settings.name || "").trim().split(/\s+/)[0], icon: S().walkerIcon || "🚶", km: +w.km.toFixed(2), color: "#f59e0b",
      steps: WALK.activity(DATA).find(a => a.date === today)?.steps || 0, photo: await thumb(S().walkerPhoto) },
      ...await Promise.all(pals.map(async p => ({ name: p.name, icon: p.icon || "🚶", km: +Math.min(p.km, len).toFixed(2), color: p.color, steps: F[p.id]?.todayDate === today ? F[p.id].todaySteps || 0 : 0, photo: await thumb(p.photo) })))];
    window.desktop.phoneView({ v: 1, lang: window.LANG, route: { name: r.name, km: +w.km.toFixed(2), len: +len.toFixed(2), stops: r.stops.map(([n, k]) => [String(n).slice(0, 60), +(+k).toFixed(2)]).slice(0, 40),
      next: next ? [next[0], +(next[1] - w.km).toFixed(2)] : null }, people }).catch(() => {});
  }
  const n2 = v => v == null ? "–" : (+v).toFixed(2);
  const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const reduce = () => calm.matches && !DATA.settings?.animationsOn;

  // virtual routes: km from the start to each stop (about, along the walking route).
  // Each session counts on the route that was chosen when it was walked, so every route keeps its own progress.
  const BUILT_IN = [
    { id: "alpujarra", group: "Near you: Lanjarón and the Alpujarra", name: "La Alpujarra", end: "🏔", stops: [["Lanjarón", 0], ["Cáñar", 7.5], ["Soportújar", 12.1], ["Pampaneira", 18.9], ["Bubión", 21.4], ["Capileira", 23.1], ["Pitres", 29.1], ["Busquístar", 33.1], ["Trevélez", 45.8]] },
    { id: "granada", group: "Near you: Lanjarón and the Alpujarra", name: "Lanjarón to Granada", end: "🏰", stops: [["Lanjarón", 0], ["Béznar", 8.8], ["Dúrcal", 18.4], ["Padul", 26.2], ["Alhendín", 38.1], ["Granada", 47.6]] },
    { id: "costa", group: "Near you: Lanjarón and the Alpujarra", name: "Lanjarón to the sea", end: "🏖", stops: [["Lanjarón", 0], ["Vélez de Benaudalla", 25.1], ["Lobres", 42.2], ["Salobreña", 47.1]] },
    { id: "mulhacen", group: "Near you: Lanjarón and the Alpujarra", name: "Up the Mulhacén", end: "⛰", stops: [["Capileira", 0], ["Hoya del Portillo", 6.9], ["Mirador de Trevélez", 13.4], ["Mulhacén, 3,479 m", 20.8]] },
    { id: "mozarabe", group: "Caminos de Santiago", name: "Camino Mozárabe", end: "🕌", stops: [["Granada", 0], ["Pinos Puente", 16], ["Moclín", 33], ["Alcalá la Real", 55], ["Alcaudete", 79], ["Baena", 107], ["Castro del Río", 128], ["Santa Cruz", 150], ["Córdoba", 175]] },
    { id: "frances", group: "Caminos de Santiago", name: "Camino Francés", end: "⛪", stops: [["Sarria", 0], ["Portomarín", 22.4], ["Palas de Rei", 47.2], ["Arzúa", 76], ["O Pedrouzo", 95.3], ["Santiago", 114.7]] },
    { id: "portugues", group: "Caminos de Santiago", name: "Camino Portugués", end: "⛪", stops: [["Tui", 0], ["O Porriño", 16], ["Redondela", 31.6], ["Pontevedra", 51.2], ["Caldas de Reis", 72.4], ["Padrón", 91], ["Santiago", 115.3]] },
    { id: "ingles", group: "Caminos de Santiago", name: "Camino Inglés", end: "⛪", stops: [["Ferrol", 0], ["Pontedeume", 28.6], ["Betanzos", 49], ["Hospital de Bruma", 74], ["Sigüeiro", 98], ["Santiago", 114.5]] },
    { id: "finisterre", group: "Caminos de Santiago", name: "Camino Finisterre", end: "🌅", stops: [["Santiago", 0], ["Negreira", 21], ["Olveiroa", 54], ["Cee", 73], ["Fisterra", 89]] },
    { id: "norte", group: "Caminos de Santiago", name: "Camino del Norte", end: "⛪", stops: [["Irún", 0], ["San Sebastián", 26], ["Zarautz", 47], ["Deba", 69], ["Markina", 93], ["Gernika", 118], ["Bilbao", 147], ["Portugalete", 166], ["Castro Urdiales", 190], ["Laredo", 219], ["Güemes", 248], ["Santander", 260], ["Santillana del Mar", 296], ["Comillas", 318], ["San Vicente de la Barquera", 331], ["Llanes", 361], ["Ribadesella", 392], ["Villaviciosa", 436], ["Gijón", 466], ["Avilés", 491], ["Soto de Luiña", 530], ["Cadavedo", 556], ["Luarca", 574], ["La Caridad", 604], ["Ribadeo", 625], ["Mondoñedo", 662], ["Vilalba", 699], ["Baamonde", 719], ["Sobrado", 760], ["Arzúa", 782], ["Santiago", 822]] },
    { id: "aceite", group: "Famous walks in Spain", name: "Vía Verde del Aceite", end: "🫒", stops: [["Jaén", 0], ["Torredonjimeno", 17.7], ["Martos", 24.1], ["Alcaudete", 48.2], ["Luque", 70], ["Doña Mencía", 79.9], ["Cabra", 93.5], ["Lucena", 102.8], ["Puente Genil", 132.2]] },
    { id: "cahorros", group: "Famous walks in Spain", name: "Los Cahorros de Monachil", end: "🌉", stops: [["Monachil", 0], ["Puente colgante", 2.5], ["Los Cahorros", 4.2], ["Back in Monachil", 7.5]] },
    // added 2026-12-20 (the user asked: 40–60 km in exotic places); map km, but the Inca Trail keeps the guide km (OSM's trail is drawn short).
    // Inca Trail and Laugavegur shapes are OSM's hiking relations (15703494, 1225037), split at the stops; the rest from make_routes.js
    { id: "inca", group: "Around the world", name: "Inca Trail to Machu Picchu", end: "🦙", stops: [["Piscacucho (Km 82)", 0], ["Huayllabamba", 12], ["Warmiwañusca pass", 21], ["Runkurakay", 25], ["Phuyupatamarca", 33], ["Wiñay Wayna", 38], ["Inti Punku, the Sun Gate", 42], ["Machu Picchu", 43]] },
    { id: "amazon", group: "Around the world", name: "Manaus and the Amazon forest", end: "🐊", stops: [["Ponta Negra", 0], ["Teatro Amazonas", 11.3], ["Porto da Ceasa (Meeting of the Waters)", 22.1], ["Museu da Amazônia", 41.8]] },
    { id: "sahara", group: "Around the world", name: "Sahara: to the dunes of Merzouga", end: "🐪", stops: [["Erfoud", 0], ["Rissani", 37.1], ["Hassilabied", 60.4], ["Merzouga", 65.2]] },
    { id: "wadirum", group: "Around the world", name: "Wadi Rum desert", end: "🏜", stops: [["Wadi Rum Village", 0], ["Khazali Canyon", 6.8], ["Burdah Rock Bridge", 18.1], ["Back in Wadi Rum Village", 35.2]] },
    { id: "liriver", group: "Around the world", name: "China: the Li River", end: "⛰", stops: [["Yangdi", 0], ["Xingping", 22.5], ["Yangshuo", 47.8]] },
    { id: "kumano", group: "Around the world", name: "Japan: Kumano Kodo", end: "⛩", stops: [["Takijiri-oji", 0], ["Chikatsuyu", 22.5], ["Hosshinmon-oji", 44.9], ["Kumano Hongu Taisha", 51.9]] },
    { id: "laugavegur", group: "Around the world", name: "Iceland: Laugavegur", end: "🌋", stops: [["Landmannalaugar", 0], ["Hrafntinnusker", 10.1], ["Álftavatn", 21.3], ["Emstrur", 36.8], ["Þórsmörk", 52.2]] },
    { id: "poonhill", group: "Around the world", name: "Nepal: Poon Hill", end: "🏔", stops: [["Nayapul", 0], ["Tikhedhunga", 6.7], ["Ulleri", 10.6], ["Ghorepani", 18.5], ["Poon Hill", 19.9], ["Tadapani", 31], ["Ghandruk", 37.1], ["Back in Nayapul", 49.7]] },
  ];
  // with the routes made in the app (Your routes), which carry their own map shape
  const allRoutes = () => [...BUILT_IN, ...(DATA.customRoutes || []).map(r => ({ ...r, group: "Your routes", custom: true }))];
  // built-in routes taken off the list (settings.hiddenRoutes, ids with commas); they keep their km and come back with "Show"
  const hiddenIds = () => new Set(String(S().hiddenRoutes || "").split(",").filter(Boolean));
  const shownRoutes = () => { const h = hiddenIds(), cur = currentId(); return allRoutes().filter(r => !h.has(r.id) || r.id === cur); };
  const routeLen = r => r.stops[r.stops.length - 1][1];
  const routeById = id => allRoutes().find(r => r.id === id);
  const routeOf = t => routeById(t.route) ? t.route : "frances";   // sessions from before routes could be chosen
  const currentId = () => routeById(S().tmRoute) ? S().tmRoute : "frances";
  const source = () => S().routeSource === "steps" || S().treadmillOn === false ? "steps" : "treadmill";
  // Who gets which km, walked in order: each bit goes to the route chosen then, up to that route's end.
  // What's left over once a route is finished goes in the "backpack" (bank) and is handed to the next route
  // that isn't finished: the one chosen next, or the current one at the end.
  // Steps: a day's steps go to the route chosen that day; when it was switched during the day, the steps the day
  // had at the switch (routeLog .steps) stay on the route before. Treadmill: each session on its own route.
  let memo = null;
  function ledger() {
    if (memo && memo.D === DATA && memo.src === source() && memo.cur === currentId()) return memo;
    const R = allRoutes(), lenOf = id => { const r = R.find(x => x.id === id); return r ? routeLen(r) : 0; };
    const got = {}; let bank = 0, bag = 0;
    const give = (id, km) => {
      const L = lenOf(id); if (!L) return;   // a route that's gone: those km went with it
      const take = k => { const room = Math.max(0, L - (got[id] || 0)), t = Math.min(k, room); got[id] = (got[id] || 0) + t; return k - t; };
      bank = take(bank); bank += take(km);
    };
    // 🎒 km moved by hand (routeMoves): taken from a route (at most what it has) or from the backpack, given to a route or the backpack
    const move = e => {
      const t = e.from === "bag" ? Math.min(e.km, bag) : Math.min(e.km, got[e.from] || 0);
      if (!(t > 0)) return;
      if (e.from === "bag") bag -= t; else got[e.from] -= t;
      if (e.to === "bag") bag += t; else give(e.to, t);
    };
    const moves = DATA.routeMoves || [];
    // a route started again (routeResets: { route, date, time, steps }): from that moment its km count from 0
    const resets = DATA.routeResets || [];
    if (source() === "steps") {
      const log = DATA.routeLog || [];
      const days = new Map(WALK.activity(DATA).filter(a => a.steps).map(a => [a.date, a.steps])), perStep = new Map(WALK.activity(DATA).filter(a => a.steps).map(a => [a.date, WALK.kmPerStep(a, DATA)]));
      for (const x of [...resets, ...moves]) if (!days.has(x.date)) days.set(x.date, 0);   // a reset or a move on a day with no steps still counts
      if (log.length) for (const [date, steps] of [...days].filter(([d]) => d >= log[0].date).sort((x, y) => x[0] < y[0] ? -1 : 1)) {
        let cur = null; for (const x of log) if (x.date < date) cur = x.route;
        let pos = 0; const kps = perStep.get(date) || WALK.stepsToKm(1, DATA), toKm = n => n * kps;   // that day's stride (🏃 brisk steps are longer)
        // the day's route switches and resets, in the order of the steps they came at
        const ev = [...log.filter(x => x.date === date).map(e => ({ e, s: +e.steps || 0 })), ...resets.filter(x => x.date === date).map(e => ({ e, s: +e.steps || 0, reset: true })), ...moves.filter(x => x.date === date).map(e => ({ e, s: +e.steps || 0, mv: true }))]
          .sort((p, q) => p.s - q.s);
        for (const { e, s, reset, mv } of ev) {
          const at = Math.min(steps, Math.max(pos, s));
          if (mv) { if (cur) { give(cur, toKm(at - pos)); pos = at; } move(e); continue; }
          if (reset) { if (cur) { give(cur, toKm(at - pos)); pos = at; } got[e.route] = 0; continue; }
          if (!cur) cur = e.route;   // the very first choice: the whole day counts on it
          give(cur, toKm(at - pos)); pos = at; cur = e.route;
        }
        if (cur) give(cur, toKm(steps - pos));
      }
    } else {
      const when = x => x.date + "T" + (x.time || "00:00"), RS = [...resets.map(e => ({ e })), ...moves.map(e => ({ e, mv: true }))].sort((a, b) => when(a.e) < when(b.e) ? -1 : 1);
      let ri = 0;
      const ev = x => x.mv ? move(x.e) : (got[x.e.route] = 0);
      for (const t of [...sessions()].sort((a, b) => when(a) < when(b) ? -1 : 1)) {
        while (ri < RS.length && when(RS[ri].e) <= when(t)) ev(RS[ri++]);
        give(routeOf(t), t.km);
      }
      while (ri < RS.length) ev(RS[ri++]);
    }
    give(currentId(), 0);   // anything in the backpack goes to the route walked now
    return (memo = { D: DATA, src: source(), cur: currentId(), got, bank, bag });
  }
  const kmOn = id => ledger().got[id] || 0;
  const banked = () => ledger().bank;
  const inBag = () => ledger().bag;
  // the day's steps so far, sent along when a route is chosen (see ledger)
  const stepsToday = () => (WALK.activity(DATA).find(a => a.date === iso(new Date()))?.steps) || 0;
  const chooseRoute = (id, more = {}) => api("POST", "/api/route", { route: id, steps: stepsToday(), ...more });
  // how far along a route `km` puts you
  function where(id, km) {
    const r = routeById(id), len = routeLen(r), k = Math.min(km, len);
    const next = r.stops.find(s => s[1] > k);
    return { r, km: k, len, done: km >= len, next, toNext: next ? next[1] - k : 0 };
  }

  host.innerHTML = `
    <section class="card" id="routeCard">
      <div class="chart-head">
        <h2 style="margin:0">🗺️ Your route</h2>
        <div class="seg" id="routeSrc" role="group" aria-label="What moves you along the route">
          <button data-src="steps" title="Every step counts: Log a day, the phone import (and the treadmill, if its steps are added)">👟 All my steps</button><button data-src="treadmill" title="Only treadmill sessions move you; steps from Log a day don't count here">🚶 Only the treadmill</button>
        </div>
      </div>
      <div class="route-tm-hint" id="routeTmHint" hidden><span>🚶 Your treadmill sessions don't count here yet (your phone may count those steps already).</span>
        <button type="button" id="routeTmAdd">＋ Count the treadmill too</button></div>
      <div id="tmMotion"></div>
      <div class="tm-route" id="tmRoute"></div>
    </section>
    <section class="card tm" id="tmCard">
      <div class="chart-head">
        <h2 style="margin:0">🚶 Treadmill</h2>
        <div class="row" style="gap:8px">
          <button class="primary" id="tmLive">▶ Start walking</button>
          <button id="tmAdd">+ Log a session</button>
        </div>
      </div>
      <div class="tm-tiles" id="tmTiles"></div>
      <div id="tmChart" style="position:relative;margin-top:8px"></div>
      <details id="tmListBox" style="margin-top:8px"><summary class="muted" style="cursor:pointer">All sessions</summary>
        <table><thead><tr><th>Date</th><th class="num">Time</th><th class="num">km</th><th class="num">km/h</th><th class="num">Incline</th><th class="num">kcal</th><th class="num">Steps</th><th></th><th></th></tr></thead><tbody id="tmRows"></tbody></table>
      </details>
      <div class="row" style="margin-top:10px;gap:16px;align-items:center">
        <label class="check"><input type="checkbox" id="tmStepsOpt"> Add treadmill steps to my daily steps</label>
        <span class="muted" style="font-size:12.5px;flex:1">Turn on if no phone app counts your steps. Without a step count on the display, steps are worked out from the distance and your height.</span>
        <button class="link" id="tmHide">I don't use a treadmill: hide this</button>
      </div>
    </section>
    <div id="tmLog" class="overlay"><div class="sheet" role="dialog" aria-modal="true" style="max-width:640px"></div></div>
    <div id="tmLiveDlg" class="overlay tm-live-ov"><div class="sheet tm-live" role="dialog" aria-modal="true" aria-label="Treadmill session"></div></div>`;

  const S = () => DATA.settings || {};
  const sessions = () => DATA.treadmill || [];

  /* ---------- tiles: this week, streak, total, speed ---------- */
  const ring = (pct, size, stroke, color, inner = "") => {
    const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" class="tm-ring">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--grid)" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 ${size / 2} ${size / 2})" class="tm-ring-fill" style="--c:${c}"/>${inner}</svg>`;
  };
  function streak() {
    const days = new Set(sessions().map(s => s.date));
    const d = new Date(); if (!days.has(iso(d))) d.setDate(d.getDate() - 1);   // today may still come
    let n = 0; while (days.has(iso(d))) { n++; d.setDate(d.getDate() - 1); }
    return window.STREAK ? STREAK.kind(days).cur : n;   // kind: a free day a week and 🤒 days don't break it
  }
  function renderTiles() {
    const T = sessions(), s = S();
    const mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const week = T.filter(x => x.date >= iso(mon));
    const wkKm = week.reduce((t, x) => t + x.km, 0), goal = s.treadmillWeekKm || 15;
    const tot = T.reduce((t, x) => t + x.km, 0), mins = T.reduce((t, x) => t + x.minutes, 0);
    const last = T.slice(-5), prev = T.slice(-10, -5);
    const avgSp = a => a.length ? a.reduce((t, x) => t + x.km, 0) / (a.reduce((t, x) => t + x.minutes, 0) / 60) : null;
    const sp = avgSp(last), sp0 = avgSp(prev), st = streak();
    $t("#tmTiles").innerHTML = `
      <div class="tm-tile">${ring(wkKm / goal, 64, 8, wkKm >= goal ? "var(--goal)" : "var(--series-1)")}<div><div class="k">This week</div><div class="v">${n1(wkKm)} <small>/ ${goal} km</small></div><div class="s">${week.length} session${week.length === 1 ? "" : "s"}${wkKm >= goal ? " · goal reached 🎉" : ""}</div></div></div>
      <div class="tm-tile"><div class="tm-big ${st ? "tm-flame" : ""}" aria-hidden="true">🔥</div><div><div class="k">Streak</div><div class="v">${st} <small>day${st === 1 ? "" : "s"}</small></div><div class="s">${st ? "in a row, keep it going" : "walk today to start one"}</div></div></div>
      <div class="tm-tile"><div class="tm-big" aria-hidden="true">🧭</div><div><div class="k">All together</div><div class="v">${n1(tot)} <small>km</small></div><div class="s">${Math.floor(mins / 60)} h ${Math.round(mins % 60)} min on the treadmill</div></div></div>
      <div class="tm-tile"><div class="tm-big" aria-hidden="true">⚡</div><div><div class="k">Average speed</div><div class="v">${sp ? n1(sp) : "–"} <small>km/h</small></div><div class="s">${sp && sp0 ? (sp >= sp0 ? `▲ ${n1(sp - sp0)} faster than before` : `▼ ${n1(sp0 - sp)} slower than before`) : "last 5 sessions"}</div></div></div>`;
  }

  /* ---------- the virtual route ---------- */
  let picking = false, replayWalk = false, bagOpen = false;
  // Simple (the drawn road) or Map (OpenStreetMap); the map box is made once and moved into the card on each draw
  let view = localStorage.getItem("routeView") === "map" ? "map" : "simple", replay = view === "map";
  const mapEl = document.createElement("div"); mapEl.className = "rm-map rm-route";
  mapEl.addEventListener("maperror", () => { const n = $t("#tmMapNote"); if (n) n.hidden = false; });

  // ---------- the walker talks: a few words of encouragement, and what's still left to do ----------
  const CHEERS = [
    "Every step counts. Keep going!", "Slow and steady wins the race.", "You're doing great. One more walk today?",
    "Small steps every day make big changes.", "The hardest step is the first one out the door.", "Your future self will thank you.",
    "A walk a day keeps the kilos away!", "Don't stop now, the view is better up ahead.", "Progress, not perfection.",
    "Glad to see you here today.", "Drink some water and let's walk!", "Rain or shine, we keep walking.",
  ];
  let talkT = null, talkN = 0, talkLines = [], talkShow = null;
  function challenges(w) {
    const L = [], big = x => x >= 1000 ? Math.round(x).toLocaleString() : +(+x).toFixed(1);
    if (w.done) L.push(`You finished ${w.r.name}! Pick your next route.`);
    else {
      if (w.next) L.push(source() === "steps" ? `${n1(w.toNext)} km to ${w.next[0]}: about ${Math.round(w.toNext * 1000 / WALK.strideM(DATA)).toLocaleString()} steps.` : `${n1(w.toNext)} km to ${w.next[0]}. Let's go!`);
      const last = w.r.stops[w.r.stops.length - 1][0];
      if (w.len - w.km > w.toNext + 0.05) L.push(`${n1(w.len - w.km)} km left to ${last}.`);
    }
    const goal = S().stepGoal, today = WALK.activity(DATA).find(a => a.date === iso(new Date()));
    if (goal && (source() === "steps" || today?.steps)) {
      const st = today?.steps || 0;
      L.push(st >= goal ? `Step goal done today: ${st.toLocaleString()} steps! 🎉` : `${(goal - st).toLocaleString()} steps to go today.`);
    }
    const nx = window.ACH_NEXT?.();
    if (nx) L.push(nx.t > 1 ? `Next badge: ${nx.title} (${big(nx.v)} / ${big(nx.t)}).` : `Next badge: ${nx.title}.`);
    return [...L, ...(window.COOP?.talkLines(w) || [])];   // and the people you walk with
  }
  function stopTalk() { clearTimeout(talkT); talkT = null; talkShow = null; }
  // the walker says nothing by itself (the user found the bubbles in the way): a click on your walker says one line,
  // a challenge then a cheer, gone after 8 s
  function startTalk(w, show) {
    stopTalk();
    const C = challenges(w), P = [...CHEERS].sort(() => Math.random() - 0.5);
    talkLines = []; for (let i = 0; i < Math.max(C.length, 3); i++) { if (C[i]) talkLines.push(C[i]); talkLines.push(P[i]); }
    talkN = 0; talkShow = show;
  }
  function talkNext() {
    if (!talkShow) return;
    clearTimeout(talkT);
    if (!tab.hidden) talkShow(tr(talkLines[talkN++ % talkLines.length]));
    const sh = talkShow; talkT = setTimeout(() => sh(null), 8000);
  }
  const tr = s => window.tr ? window.tr(s) : s;
  mapEl.addEventListener("walkerclick", talkNext);
  mapEl.addEventListener("stopclick", ev => { const r = where(currentId(), 0).r; if (ev.detail > 0 && r.stops[ev.detail][1] <= kmOn(r.id) + 1e-9) window.EXTRAS?.openStop(r, ev.detail); });
  let onWalkDone = null;
  function renderRoute() {
    stopTalk();
    const box = $t("#tmRoute"), id = currentId(), total = kmOn(id), w = where(id, total), len = w.len;
    const W = Math.max(500, box.clientWidth || 900), H = 150, padX = 30;
    // a winding road across the card
    const pts = []; for (let i = 0; i <= 200; i++) { const f = i / 200; pts.push([padX + f * (W - 2 * padX), 78 + Math.sin(f * Math.PI * 3.2 + 0.6) * 30 + Math.sin(f * Math.PI * 7.5) * 8]); }
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[cum.length - 1];
    const at = f => { const t = Math.max(0, Math.min(1, f)) * L; let i = cum.findIndex(c => c >= t); if (i <= 0) return pts[0]; const k = (t - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; };
    const f = w.km / len;
    const d = "M" + pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L");
    const doneIdx = Math.max(1, Math.round(f * 200));
    const dDone = "M" + pts.slice(0, doneIdx + 1).map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L");
    let h = `<path d="${d}" fill="none" stroke="var(--grid)" stroke-width="7" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="var(--surface-1)" stroke-width="1.5" stroke-dasharray="6 7"/>
      ${w.km > 0 ? `<path d="${dDone}" fill="none" stroke="var(--series-1)" stroke-width="7" stroke-linecap="round" class="tm-done"/>` : ""}`;
    w.r.stops.forEach(([name, km], i) => {
      const [x, y] = at(km / len), reached = km <= w.km, up = i % 2 === 0;
      h += `<circle ${reached && i ? `data-stop="${i}" style="cursor:pointer"` : ""} cx="${x}" cy="${y}" r="${i === 0 || i === w.r.stops.length - 1 ? 7 : 5.5}" fill="${reached ? "var(--series-1)" : "var(--surface-1)"}" stroke="${reached ? "var(--series-1)" : "var(--text-secondary)"}" stroke-width="2"/>
        <text x="${x}" y="${up ? y - 16 : y + 26}" text-anchor="middle" font-size="12" font-weight="${reached ? 600 : 400}" fill="${reached ? "var(--text-primary)" : "var(--text-secondary)"}">${esc(name)}${i === w.r.stops.length - 1 ? " " + w.r.end : ""}</text>
        <text x="${x}" y="${up ? y - 30 : y + 39}" text-anchor="middle" font-size="10" fill="var(--text-secondary)">${km ? n1(km) + " km" : "start"}</text>`;
    });
    const [px, py] = at(f);
    // postcard points between stops (about every 10 km): a 📮, clickable once reached
    (window.EXTRAS?.marks(w.r) || []).forEach((m, mi) => {
      if (m.stop != null) return;
      const [x, y] = at(m.km / len), got = m.km <= w.km + 1e-9;
      h += `<text ${got ? `data-mark="${mi}" style="cursor:pointer"` : ""} x="${x}" y="${y + 5}" text-anchor="middle" font-size="13" opacity="${got ? 1 : .45}"><title>${esc(tr(got ? "Postcard" : `Postcard at ${n1(m.km)} km`))}</title>📮</text>`;
    });
    // the people you walk with, on this route too: their walkers, under yours
    const pals = (window.COOP?.onRoute(w.r) || []).map(p => ({ ...p, tip: palTip(w.r, p, w.km, len) }));
    // what each of the others has walked of this route, a thin line in their colour over the road (yours may cover it all)
    pals.forEach(p => { const k = Math.max(1, Math.round(Math.min(1, p.km / len) * 200)); if (p.km > 0) h += `<path d="M${pts.slice(0, k + 1).map(q => q[0].toFixed(1) + "," + q[1].toFixed(1)).join("L")}" fill="none" stroke="#111" stroke-width="5" stroke-linecap="round" opacity=".55"/><path d="M${pts.slice(0, k + 1).map(q => q[0].toFixed(1) + "," + q[1].toFixed(1)).join("L")}" fill="none" stroke="${p.color}" stroke-width="3" stroke-linecap="round"/>`; });
    pals.forEach((p, i) => {
      const [x, y] = at(Math.min(p.km, len) / len);
      h += `<g transform="translate(${x},${y})" data-pal="${i}" style="cursor:help"><circle r="13" fill="transparent"/><circle r="9" fill="${p.color}" stroke="#fff" stroke-width="2"/>${p.photo ? `<clipPath id="palc${i}"><circle r="8"/></clipPath><image href="${esc(p.photo)}" x="-8" y="-8" width="16" height="16" clip-path="url(#palc${i})" preserveAspectRatio="xMidYMid slice"/>` : `<text y="4" text-anchor="middle" font-size="10">${esc(p.icon || "🚶")}</text>`}
        <text y="${i % 2 ? 24 : -15}" text-anchor="middle" font-size="11" font-weight="600" fill="${p.color}" data-notr>${esc(p.name)}</text></g>`;
    });
    h += `<g class="tm-me" transform="translate(${px},${py})"><circle r="15" fill="var(--series-2)" opacity=".18" class="tm-pulse"/><circle r="11" fill="var(--series-2)"/>${!w.done && S().walkerPhoto ? `<clipPath id="tmMeClip"><circle r="10"/></clipPath><image href="${esc(S().walkerPhoto)}" x="-10" y="-10" width="20" height="20" clip-path="url(#tmMeClip)" preserveAspectRatio="xMidYMid slice"/>` : `<text y="5" text-anchor="middle" font-size="13">${w.done ? "🏅" : esc(S().walkerIcon || "🚶")}</text>`}
      ${pals.length ? `<text y="30" text-anchor="middle" font-size="11" font-weight="700" fill="var(--series-2)">${esc(tr("You"))}</text>` : ""}</g>`;
    const first = w.r.stops[0][0], last = w.r.stops[w.r.stops.length - 1][0];
    box.innerHTML = `<div class="tm-route-head">
        <button type="button" class="tm-route-btn" id="tmPickBtn" aria-expanded="${picking}" aria-controls="tmPick" title="Choose another route">
          <b>${esc(w.r.name)}</b>${w.done ? ` <span class="tm-tick" aria-label="complete">✓</span>` : ""} <span class="muted">from ${esc(first)} to ${esc(last)} · ${n1(w.km)} of ${n1(len)} km</span> <span class="tm-caret">▾</span></button>
        <div class="seg rm-seg" role="group" aria-label="How to show the route"><button type="button" data-view="simple" class="${view === "simple" ? "on" : ""}">〰 Simple</button><button type="button" data-view="map" class="${view === "map" ? "on" : ""}">🗺️ Map</button></div>
        ${pals.length ? `<button type="button" class="link" data-us title="Zoom in on where you all are">👥 Zoom to us</button>` : ""}
        ${total > 0.05 ? `<button type="button" class="link" data-replay title="See the walker walk again">🔁 Watch again</button>` : ""}
        ${window.EXTRAS?.reached(w.r).length ? `<button type="button" class="link" data-postcards title="A postcard from each stop you've reached">📮 <span>Postcards (${EXTRAS.reached(w.r).length})</span></button>` : ""}
        <button type="button" class="link" data-card title="A picture of your progress to send">📸 Share</button>
        <button type="button" class="link" data-bag aria-expanded="${bagOpen}" title="Move km from one route to another, or keep them in your backpack">🎒 <span>Backpack</span>${inBag() >= 0.05 ? ` (${n1(inBag())} km)` : ""}</button>
        <span class="muted" style="margin-left:auto">${w.done ? "" : w.next ? `Next: <b style="color:var(--text-primary)">${esc(w.next[0])}</b> in ${n1(w.toNext)} km` : ""}</span></div>
      ${w.done ? `<div class="tm-done-bar"><span class="tm-tick big" aria-hidden="true">✓</span><div><b>Route complete!</b> <span class="muted">${esc(w.r.name)} · ${n1(len)} km</span>
        <div class="muted">${banked() >= 0.05 ? `🎒 ${n1(banked())} km extra saved: they go to the next route you choose.` : "Choose your next route: every route keeps its own progress."}</div></div>
        <span style="display:flex;gap:6px;flex-wrap:wrap">${picking ? "" : `<button type="button" class="primary" data-open-pick>Choose the next route</button>`}<button type="button" data-reset-route="${id}">↺ Walk it again</button></span></div>` : ""}
      <div class="tm-pick" id="tmPick" ${picking ? "" : "hidden"}>${pickerHtml(id)}</div>
      ${bagOpen ? `<div class="tm-bag" id="tmBag">${bagHtml(id)}</div>` : ""}
      ${view === "map" ? `<div id="tmViz"></div><div class="muted rm-note" id="tmMapNote" hidden>No internet: the map shows only what's saved on this PC. ⬇️ on the map saves the whole route; the Simple view always works.</div>`
        : `<div class="tm-road"><svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:${H}px" role="img" aria-label="Virtual walk: ${esc(w.r.name)}, ${n1(w.km)} of ${n1(len)} km">${h}</svg><div class="tm-say" role="status" title="Click me for another one" hidden></div><div class="pal-tip" hidden></div></div>`}
      <div class="el-box" id="tmElev"></div>
      ${whoWhere(w.r, w.km, len, pals)}
      ${window.COOP?.stripHtml(w) || ""}
      <div class="muted" style="font-size:12.5px">${source() === "steps"
        ? `Your daily steps move you along (${Math.round(WALK.strideM(DATA) * 100)} cm a step${DATA.settings.heightCm ? ", from your height" : ""}): about ${Math.round(1000 / WALK.strideM(DATA)).toLocaleString()} steps a km. Steps count on the route you had chosen that day.`
        : "Every km on the treadmill moves you along."} Click the route's name to choose another: each one keeps its own progress, so you can come back and carry on.</div>`;
    // walk the marker from where it was last time to where it is now
    const key = `tmShown:${source()}:${id}`, shown = localStorage.getItem(key) == null ? null : +localStorage.getItem(key);
    // 🔁 Watch again: the last walk once more, from where it started (or from the start of the route)
    const prevKey = `tmPrev:${source()}:${id}`, again = replayWalk; replayWalk = false;
    if (!again && !tab.hidden && shown != null && total > shown) localStorage.setItem(prevKey, shown);
    let startAt = shown;
    if (again) { const p = localStorage.getItem(prevKey); startAt = p != null && +p < Math.min(total, len) ? +p : 0; }
    // new stops reached since last time: say so (only when the tab is in view, and not the first time a route is shown)
    let newStop = -1;
    if (!again && !tab.hidden && shown != null && total > shown && window.EXTRAS) newStop = EXTRAS.newMark(w.r, shown, total);   // a postcard earned on this walk
    const postcard = () => { if (newStop >= 0 && window.EXTRAS) { const i = newStop; newStop = -1; setTimeout(() => EXTRAS.openPostcard(w.r, i), 700); } };
    if (!again && !tab.hidden && shown != null && total > shown) {
      if (total >= len && shown < len) { const msg = `✅ Route complete: ${w.r.name}!${banked() >= 0.05 ? ` ${n1(banked())} km extra saved for the next one 🎒` : ""} Choose your next route.`; setTimeout(() => toast(msg, 8000), 1800); confetti(document.body); picking = true; setTimeout(renderRoute, 50); }
      else { const passed = w.r.stops.filter(s => s[1] > shown && s[1] <= total && s[1] > 0).pop(); if (passed) { toast(`📍 You reached ${passed[0]} on ${w.r.name}!`, 5000); confetti(document.body); } }
    }
    // hover (or tap) a friend's walker: their card
    const road = box.querySelector(".tm-road"), ptip = road?.querySelector(".pal-tip");
    road?.querySelectorAll("[data-pal]").forEach(g => {
      const show = () => { const a = g.getBoundingClientRect(), b = road.getBoundingClientRect(); ptip.innerHTML = pals[+g.dataset.pal].tip; ptip.style.left = (a.left + a.width / 2 - b.left) + "px"; ptip.style.top = (a.top - b.top) + "px"; ptip.hidden = false;
        const t = ptip.getBoundingClientRect(), dx = Math.max(0, b.left + 4 - t.left) - Math.max(0, t.right - b.right + 4); if (dx) ptip.style.left = (parseFloat(ptip.style.left) + dx) + "px"; };
      g.addEventListener("mouseenter", show); g.addEventListener("click", show); g.addEventListener("mouseleave", () => { ptip.hidden = true; });
    });
    if (view === "map") {
      box.querySelector("#tmViz").append(mapEl);
      // the walker walks from where it was last shown; just after switching to the map, from the start
      const from = replay ? 0 : again ? startAt : shown == null ? null : Math.min(shown, len);
      replay = false;
      mapEl.removeEventListener("walkdone", onWalkDone);
      onWalkDone = () => { startTalk(w, t => window.ROUTEMAP?.say(mapEl, t)); postcard(); };
      mapEl.addEventListener("walkdone", onWalkDone, { once: true });
      window.ROUTEMAP?.draw(mapEl, w.r, w.km, { from, pals, force: again, icon: S().walkerIcon || "🚶", photo: S().walkerPhoto || "", memo: "tm", gifts: window.GIFTS?.onMap(w.r, w.km) || [] }).catch(err => { view = "simple"; renderRoute(); toast("The map couldn't be shown: " + err.message); });
    }
    const me = box.querySelector(".tm-me"), bubble = box.querySelector(".tm-say");
    // the bubble sits over the walker (kept inside the card near the ends)
    const talk = () => {
      if (!bubble) return;
      const left = Math.max(125, Math.min(box.clientWidth - 125, px / W * box.clientWidth));
      bubble.style.left = left + "px"; bubble.style.top = py + "px";
      startTalk(w, t => { if (!t) { bubble.hidden = true; return; } bubble.hidden = false; bubble.textContent = t; bubble.style.animation = "none"; bubble.offsetWidth; bubble.style.animation = ""; });
    };
    if (bubble) { bubble.onclick = talkNext; me.addEventListener("click", talkNext); }
    if (me && (!reduce() || again) && startAt != null && startAt < total && startAt < len) {
      // a slow, steady walk: 4 s at least, longer for a longer stretch, up to 15 s; a gentle start and stop
      const f0 = Math.min(startAt, len) / len, t0 = performance.now(), dur = Math.min(15000, 4000 + (f - f0) * 30000);
      me.setAttribute("transform", `translate(${at(f0).join(",")})`);
      const step = now => {
        if (!me.isConnected) return;
        const k = Math.min(1, (now - t0) / dur), e = (1 - Math.cos(Math.PI * k)) / 2, [x, y] = at(f0 + (f - f0) * e);
        me.setAttribute("transform", `translate(${x},${y})`);
        if (k < 1) requestAnimationFrame(step); else { talk(); postcard(); }
      };
      requestAnimationFrame(step);
    } else if (view !== "map") { talk(); postcard(); }
    window.EXTRAS?.drawElevation(box.querySelector("#tmElev"), w, S().walkerIcon || "🚶", pals, S().walkerPhoto || "");
    phoneView(w, len, pals);
    if (!tab.hidden) localStorage.setItem(key, total);
  }
  // 👥 how far the others are on a route (their card's km; a route made in the app matched by name and length too)
  function othersOn(r) {
    const len = routeLen(r);
    return (window.COOP?.friends() || []).map(f => {
      let km = f.routes?.[r.id];
      if (km == null && r.custom && f.route?.custom && f.route.name === r.name && Math.abs(f.route.len - len) < 0.3) km = f.route.km;
      return km > 0.05 ? { icon: f.icon || "🚶", name: f.name || tr("Your friend"), km, done: km >= len - 0.01 } : null;
    }).filter(Boolean);
  }
  // built-in routes shared with the people I walk with (👫; settings.shareBuiltIn, ids with commas)
  const sharedBuiltIn = () => new Set(String(DATA.settings?.shareBuiltIn || "").split(",").filter(Boolean));
  function pickerHtml(cur) {
    const R = shownRoutes(), groups = [...new Set(R.map(r => r.group))];
    // each group folds (the user asked 2026-12-20); open: the one with the route walked now, and those opened by hand (localStorage.pickOpen)
    const open = new Set(JSON.parse(localStorage.getItem("pickOpen") || "[]"));
    return groups.map(g => { const list = R.filter(r => r.group === g), here = list.some(r => r.id === cur);
      return `<details class="tm-pick-gd" data-pick-g="${esc(g)}" ${here || open.has(g) ? "open" : ""}><summary class="tm-pick-g">${esc(g)} <span class="tm-pick-n">${list.length}${here ? " · 🚶 " + esc(tr("walking now")) : ""}</span></summary><div class="tm-pick-list">${list.map(r => {
      const km = kmOn(r.id), len = routeLen(r), p = Math.min(1, km / len), done = km >= len;
      const item = `<button type="button" class="tm-pick-item ${r.id === cur ? "on" : ""}" data-route="${r.id}">
        <span class="tm-pick-ico" aria-hidden="true">${done ? "🏅" : r.end}</span>
        <span class="tm-pick-txt"><b>${esc(r.name)}${done ? ` <span class="tm-tick" aria-label="complete">✓</span>` : ""}</b><span class="muted">${esc(r.stops[0][0])} → ${esc(r.stops[r.stops.length - 1][0])} · ${n1(len)} km${r.from ? ` · <span>from</span> <span data-notr>${esc(r.from.name)}</span>` : ""}</span>
          <span class="bar"><span style="width:${p * 100}%;${done ? "background:var(--goal)" : ""}"></span></span>
          <span class="muted" style="font-size:12px">${r.id === cur ? "Walking now · " : ""}${done ? "Route complete" : km ? `${n1(km)} km walked (${Math.round(p * 100)}%)` : "Not started"}</span>
          ${(o => o.length ? `<span class="tm-pick-who">${o.map(x => `<span title="${esc(x.name)}: ${x.done ? esc(tr("Route complete")) : n1(x.km) + " km"}" class="${x.done ? "done" : ""}">${esc(x.icon)} <span data-notr>${esc(x.name)}</span> ${x.done ? "✓" : n1(x.km) + " km"}</span>`).join("")}</span>` : "")(othersOn(r))}</span></button>`;
      const again = km > 0.05 ? `<button type="button" class="link" data-reset-route="${r.id}" title="Start this route again from 0" aria-label="Start this route again from 0">↺</button>` : "";
      return `<div class="tm-pick-c">${item}<span class="tm-pick-acts">${again}${r.custom
        ? `${r.from ? "" : `<button type="button" class="link tm-coshare ${r.share ? "on" : ""}" data-coshare-route="${r.id}" title="${r.share ? "Shared with the people you walk with: click to stop" : "Share with the people you walk with"}" aria-label="${r.share ? "Shared with the people you walk with: click to stop" : "Share with the people you walk with"}" aria-pressed="${!!r.share}">👫</button>`}<button type="button" class="link" data-share-route="${r.id}" title="Share this route (save it as a GPX file)" aria-label="Share this route">📤</button><button type="button" class="link" data-edit-route="${r.id}" title="Edit this route" aria-label="Edit this route">✏️</button><button type="button" class="link" data-del-route="${r.id}" title="Delete this route" aria-label="Delete this route">🗑</button>`
        : `${(on => `<button type="button" class="link tm-coshare ${on ? "on" : ""}" data-coshare-route="${r.id}" title="${on ? "Shared with the people you walk with: click to stop" : "Share with the people you walk with"}" aria-label="${on ? "Shared with the people you walk with: click to stop" : "Share with the people you walk with"}" aria-pressed="${on}">👫</button>`)(sharedBuiltIn().has(r.id))}<button type="button" class="link" data-share-route="${r.id}" title="Share this route (save it as a GPX file)" aria-label="Share this route">📤</button>${r.id === cur ? "" : `<button type="button" class="link" data-hide-route="${r.id}" title="Take this route off the list" aria-label="Take this route off the list">🗑</button>`}`}</span></div>`;
    }).join("")}</div></details>`; }).join("") + `<div class="tm-pick-new"><button type="button" class="primary" data-new-route>＋ Create a route</button>${hiddenIds().size ? `<button type="button" class="link" data-unhide>Show the hidden routes (${hiddenIds().size})</button>` : ""}
      <span class="muted">Click places on a map, or import a GPX file (Wikiloc, AllTrails…). The walking path between them is worked out for you.</span></div>
      <p class="muted" style="font-size:12px;margin:6px 0 0">Distances are about right, measured along the walking route between towns.</p>`;
  }
  // remember which route groups were opened or closed by hand
  // (a click, not the toggle event: that also fires when a group is drawn open)
  document.addEventListener("click", e => {
    const d = e.target.closest?.("summary.tm-pick-g")?.parentElement, g = d?.dataset.pickG; if (g == null) return;
    const open = new Set(JSON.parse(localStorage.getItem("pickOpen") || "[]"));
    !d.open ? open.add(g) : open.delete(g);
    localStorage.setItem("pickOpen", JSON.stringify([...open]));
  });
  /* ---------- 🎒 the backpack: move km between routes, or keep them for later (the user asked 2026-12-18) ---------- */
  const UNITS = [["km", "km"], ["steps", "steps"], ["min", "minutes"]];
  const toKm = (n, u) => u === "steps" ? WALK.stepsToKm(n, DATA) : u === "min" ? n * 4.8 / 60 : n;   // minutes walking at 4.8 km/h
  const placeName = x => x === "bag" ? "🎒 " + tr("Backpack") : routeById(x)?.name || x;
  // 👤 whose backpack: mine, or another person's on this PC (their own routes and backpack; worked out with DATA swapped for theirs)
  let bagWho = "", bagData = null;
  const firstOf = s => (s || "").trim().split(/\s+/)[0];
  const asWho = f => { if (!bagWho || !bagData) return f(); const keep = DATA; try { DATA = bagData; return f(); } finally { DATA = keep; } };
  async function loadWho() { try { bagData = bagWho ? await desktop.personData(bagWho) : null; } catch { bagData = null; } }
  function whoBar() {
    const P = (window.PEOPLE || []).filter(p => p.id !== window.PROFILE_ID);
    if (!P.length || !window.desktop?.personMove) return "";
    const o = (k, l) => `<option value="${esc(k)}" ${bagWho === k ? "selected" : ""}>${l}</option>`;
    return `<label style="display:inline-flex;flex-direction:column;margin-bottom:8px">Who <select data-bag-who aria-label="${esc(tr("Whose backpack"))}">${o("", esc(tr("Me")))}${P.map(p => o(p.id, `${esc(p.icon || "🚶")} ${esc(firstOf(p.name))}`)).join("")}</select></label>`;
  }
  function bagHtml(cur) {
    if (bagWho && !bagData) return whoBar() + `<p class="muted">${esc(tr("Loading…"))}</p>`;
    return whoBar() + asWho(() => bagInner(bagWho ? currentId() : cur));
  }
  function bagInner(cur) {
    const R = allRoutes(), has = R.filter(r => kmOn(r.id) >= 0.01);
    const opt = (x, sel, km) => `<option value="${esc(x)}" ${x === sel ? "selected" : ""}>${esc(placeName(x))}${km != null ? ` · ${n1(km)} km` : ""}</option>`;
    const from = has.some(r => r.id === cur) ? cur : inBag() >= 0.01 ? "bag" : has[0]?.id || "bag";
    const M = [...(DATA.routeMoves || [])].reverse().slice(0, 8);
    return `<div class="chart-head" style="margin-bottom:6px"><b>🎒 ${bagWho ? `<span data-notr>${esc(tr("{}'s backpack").replace("{}", firstOf(DATA.settings.name)))}</span>` : "<span>Your backpack</span>"}: ${n1(inBag())} km</b><button type="button" class="link" data-bag>✕</button></div>
      <p class="hint" style="margin:0 0 8px">Take km off one route and put them on another, or keep them in the backpack for later. Steps and minutes are turned into km.</p>
      <form class="row" id="bagForm" style="align-items:flex-end">
        <label>Move <input type="number" name="n" min="0" step="any" required style="width:100px"></label>
        <label><select name="u">${UNITS.map(([k, t]) => `<option value="${k}" ${k === (localStorage.getItem("bagUnit") || "km") ? "selected" : ""}>${esc(tr(t))}</option>`).join("")}</select></label>
        <label>from <select name="from">${opt("bag", from, inBag())}${has.map(r => opt(r.id, from, kmOn(r.id))).join("")}</select></label>
        <label>to <select name="to">${opt("bag", from === "bag" ? cur : "bag")}${R.filter(r => !hiddenIds().has(r.id) || r.id === cur).map(r => opt(r.id, from === "bag" ? cur : "bag")).join("")}</select></label>
        <button type="submit" class="primary">🎒 Move</button><span class="muted" id="bagEst"></span></form>
      ${M.length ? `<div class="tm-bag-list">${M.map(x => `<div><span class="muted">${esc(fmtDate(x.date))}</span> <b>${n1(x.km)} km</b> <span data-notr>${esc(placeName(x.from))}</span> → <span data-notr>${esc(placeName(x.to))}</span>
        <button type="button" class="link" data-bag-undo="${esc(x.id)}">↶ Undo</button></div>`).join("")}</div>` : ""}`;
  }
  $t("#tmRoute").addEventListener("change", async ev => {
    const bw = ev.target.closest("select[data-bag-who]"); if (!bw) return;
    bagWho = bw.value; bagData = null; renderRoute(); await loadWho(); renderRoute();
  });
  $t("#tmRoute").addEventListener("input", ev => {
    const f = ev.target.closest("#bagForm"); if (!f) return;
    const n = +f.n.value, u = f.u.value; localStorage.setItem("bagUnit", u);
    const km = asWho(() => toKm(n, u)), av = asWho(() => f.from.value === "bag" ? inBag() : kmOn(f.from.value));
    $t("#bagEst").textContent = n > 0 ? (u === "km" ? "" : `≈ ${n1(km)} km`) + (km > av + 0.005 ? ` · ${tr("only {} km there").replace("{}", n1(av))}` : "") : "";
  });
  $t("#tmRoute").addEventListener("submit", async ev => {
    const f = ev.target.closest("#bagForm"); if (!f) return;
    ev.preventDefault();
    const km = Math.round(asWho(() => toKm(+f.n.value, f.u.value)) * 100) / 100, from = f.from.value, to = f.to.value;
    const av = asWho(() => from === "bag" ? inBag() : kmOn(from));
    if (!(km > 0)) return toast("How many?");
    if (from === to) return toast("Choose another place to move them to");
    if (km > av + 0.005) return toast(tr("There are only {} km there").replace("{}", n1(av)));
    try {
      const names = asWho(() => [placeName(from), placeName(to)]);
      if (bagWho) { await desktop.personMove(bagWho, { from, to, km }); await loadWho(); await window.COOP?.sync?.({ force: true }); }
      else {
        await refresh(await api("POST", "/api/route/move", { from, to, km, steps: stepsToday() }));
        for (const x of [from, to]) if (x !== "bag") localStorage.removeItem(`tmShown:${source()}:${x}`);
      }
      toast(`🎒 ${n1(km)} km: ${names[0]} → ${names[1]}`, 5000); renderRoute();
    } catch (err) { toast(err.message); }
  });
  $t("#tmRoute").addEventListener("click", async ev => {
    if (ev.target.closest("[data-bag]")) { bagOpen = !bagOpen; renderRoute(); return; }
    const un = ev.target.closest("[data-bag-undo]");
    if (un) {
      try {
        if (bagWho) { await desktop.personMoveUndo(bagWho, un.dataset.bagUndo); await loadWho(); await window.COOP?.sync?.({ force: true }); }
        else await refresh(await api("DELETE", "/api/route/move/" + un.dataset.bagUndo));
        toast("Undone"); renderRoute();
      } catch (err) { toast(err.message); }
      return;
    }
  });
  $t("#tmRoute").addEventListener("click", async ev => {
    if (ev.target.closest("#tmPickBtn")) { picking = !picking; renderRoute(); return; }
    if (ev.target.closest("[data-replay]")) { replayWalk = true; renderRoute(); return; }
    if (ev.target.closest("[data-card]")) { window.EXTRAS?.openCard(); return; }
    const pc = ev.target.closest("[data-postcards], [data-stop], [data-mark]");
    if (pc && window.EXTRAS) {
      const r = where(currentId(), 0).r, got = EXTRAS.reached(r);
      if (pc.dataset.stop) EXTRAS.openStop(r, +pc.dataset.stop); else EXTRAS.openPostcard(r, pc.dataset.mark ? +pc.dataset.mark : got[got.length - 1] ?? -1);
      return;
    }
    const rs = ev.target.closest("[data-reset-route]");
    if (rs) {
      const r = routeById(rs.dataset.resetRoute); if (!r) return;
      if (!confirm((window.tr || (s => s))(`Start ${r.name} again from the beginning? Its km go back to 0; the badges you've earned stay.`))) return;
      try {
        await refresh(await api("POST", "/api/route/reset", { route: r.id, steps: stepsToday() }));
        for (const s of ["steps", "treadmill"]) { localStorage.removeItem(`tmShown:${s}:${r.id}`); localStorage.removeItem(`tmPrev:${s}:${r.id}`); }
        if (r.id === currentId()) picking = false;
        renderRoute(); toast(`↺ ${r.name} starts again from 0. Off you go!`, 5000);
      } catch (err) { toast(err.message); }
      return;
    }
    if (ev.target.closest("[data-open-pick]")) { picking = true; renderRoute(); return; }
    // 👥 the map, close in on you and the others (Simple shows the whole road, so it goes to the map)
    if (ev.target.closest("[data-us]")) {
      if (view !== "map") { view = "map"; localStorage.setItem("routeView", "map"); localStorage.setItem("mapFocus", "us"); renderRoute(); }
      else window.ROUTEMAP?.focus(mapEl, "us");
      return;
    }
    const vb = ev.target.closest("[data-view]");
    if (vb) { view = vb.dataset.view; replay = view === "map"; localStorage.setItem("routeView", view); renderRoute(); return; }
    const nb = ev.target.closest("[data-new-route], [data-edit-route]");
    if (nb) {
      if (!window.ROUTEMAP) return;
      const edit = nb.dataset.editRoute ? (DATA.customRoutes || []).find(r => r.id === nb.dataset.editRoute) : null;
      const cur = routeById(currentId());
      const center = cur?.geo ? cur.geo.stops[0] : await ROUTEMAP.startOf(cur?.id).catch(() => null);
      ROUTEMAP.editor({ route: edit, center, onSave: async (d, r) => {
        if (edit) { await refresh(d); toast(`Route saved: ${r.name}`); return; }
        picking = false;
        const bank0 = banked();
        await refresh(await chooseRoute(r.id));
        const carried = bank0 - banked();
        toast(carried >= 0.05 ? `New route: ${r.name}. Your ${n1(carried)} km extra are already on it 🎒` : `New route: ${r.name}. Buen camino! 🚶`, 6000);
      } }).catch(err => toast(err.message));
      return;
    }
    const cs = ev.target.closest("[data-coshare-route]");
    if (cs) {
      const r = routeById(cs.dataset.coshareRoute); if (!r) return;
      try {
        if (!r.custom) {   // a built-in route: in the card as a route of mine (Weight Trackers have it already; K-Fitness may not)
          const s = sharedBuiltIn(), was = s.has(r.id); was ? s.delete(r.id) : s.add(r.id);
          await window.ROUTEMAP?.load().catch(() => {});
          await refresh(await api("PUT", "/api/settings", { shareBuiltIn: [...s].join(",") }));
          toast(!was ? `👫 ${r.name} is shared: the people you walk with can add it.` : `${r.name} is not shared any more. Whoever added it keeps it.`, 6000);
          window.EXTRAS?.elevation(r).catch(() => {}).finally(() => window.COOP?.sync({ force: true }));
          return;
        }
        await refresh(await api("POST", "/api/routes/share", { id: r.id, on: !r.share }));
        toast(!r.share ? `👫 ${r.name} is shared: the people you walk with can add it.` : `${r.name} is not shared any more. Whoever added it keeps it.`, 6000);
        window.EXTRAS?.elevation(routeById(r.id)).catch(() => {}).finally(() => window.COOP?.sync({ force: true }));
      } catch (err) { toast(err.message); }
      return;
    }
    const sh = ev.target.closest("[data-share-route]");
    if (sh) {
      const r = routeById(sh.dataset.shareRoute); if (!r || !window.ROUTEMAP) return;
      if (!window.desktop?.saveGpx) return toast("Sharing works in the desktop app");
      try {
        await ROUTEMAP.load();   // a built-in route's shape is in routes-geo.json
        const res = await window.desktop.saveGpx({ name: r.name, gpx: ROUTEMAP.toGpx(r), title: tr("Share the route") });
        if (res.ok) toast(res.copied ? `📋 ${r.name}.gpx is copied: paste it (Ctrl+V) into WhatsApp or an email. It opens with 📂 Import GPX in Create a route.`
          : `Saved ${r.name}.gpx. Send it by WhatsApp or email; it opens with 📂 Import GPX in Create a route.`, 8000);
      } catch (err) { toast(err.message); }
      return;
    }
    const hide = ev.target.closest("[data-hide-route], [data-unhide]");
    if (hide) {
      const h = hiddenIds();
      if (hide.dataset.hideRoute) h.add(hide.dataset.hideRoute); else h.clear();
      try {
        await refresh(await api("PUT", "/api/settings", { hiddenRoutes: [...h].join(",") }));
        if (hide.dataset.hideRoute) toast(`${routeById(hide.dataset.hideRoute).name} is off the list. "Show the hidden routes" brings it back.`, 5000);
      } catch (err) { toast(err.message); }
      return;
    }
    const del = ev.target.closest("[data-del-route]");
    if (del) {
      const r = routeById(del.dataset.delRoute); if (!r) return;
      const km = kmOn(r.id);
      if (!confirm(km ? `Delete your route ${r.name}? The ${n1(km)} km walked on it stay in your history.` : `Delete your route ${r.name}?`)) return;
      try { await refresh(await api("DELETE", "/api/routes/" + r.id)); toast("Route deleted"); } catch (err) { toast(err.message); }
      return;
    }
    const b = ev.target.closest("[data-route]"); if (!b) return;
    const id = b.dataset.route;
    if (id === currentId()) { picking = false; renderRoute(); return; }
    const bank0 = banked();
    try {
      picking = false;
      await refresh(await chooseRoute(id));
      const r = routeById(id), km = kmOn(id), carried = bank0 - banked();
      toast(carried >= 0.05 && km - carried < 0.05 ? `New route: ${r.name}. Your ${n1(carried)} km extra are already on it 🎒`
        : carried >= 0.05 ? `Back on ${r.name}: ${n1(Math.min(km, routeLen(r)))} km, with your ${n1(carried)} km extra 🎒`
        : km ? `Back on ${r.name}: carrying on from ${n1(Math.min(km, routeLen(r)))} km` : `New route: ${r.name}. Buen camino! 🚶`, 6000);
    } catch (err) { toast(err.message); }
  });

  /* ---------- chart: minutes per day for 30 days, with speed ---------- */
  function renderChart() {
    const box = $t("#tmChart"), T = sessions();
    if (!T.length) { box.innerHTML = `<p class="muted" style="margin:4px 0">No sessions yet. Press <b>▶ Start walking</b> when you step on, or log one from the display afterwards.</p>`; return; }
    const days = []; for (let i = 29; i >= 0; i--) days.push(iso(new Date(Date.now() - i * DAY)));
    const by = new Map(); for (const s of T) { const o = by.get(s.date) || { min: 0, km: 0 }; o.min += s.minutes; o.km += s.km; by.set(s.date, o); }
    const W = box.clientWidth || 900, H = 180, m = { t: 24, r: 44, b: 22, l: 40 }, goal = S().treadmillGoalMin || 30;
    const maxM = Math.max(goal * 1.3, ...days.map(d => by.get(d)?.min || 0));
    const sps = days.map(d => by.get(d)).filter(Boolean).map(o => o.km / (o.min / 60));
    const sLo = Math.floor(Math.min(...sps) - 0.5), sHi = Math.ceil(Math.max(...sps) + 0.5);
    const cw = (W - m.l - m.r) / days.length, x = i => m.l + i * cw, y = v => m.t + (H - m.t - m.b) * (1 - v / maxM), ys = v => m.t + (H - m.t - m.b) * (1 - (v - sLo) / (sHi - sLo || 1));
    let h = "";
    for (const v of [0, goal]) h += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? "var(--goal)" : "var(--grid)"}" ${v ? `stroke-dasharray="5 4" stroke-width="1.5"` : ""}/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--text-secondary)">${v}</text>`;
    h += `<text x="${m.l - 6}" y="${m.t - 12}" text-anchor="end" font-size="10" fill="var(--text-secondary)">min</text><text x="${W - m.r + 6}" y="${m.t - 12}" font-size="10" fill="var(--text-secondary)">km/h</text>`;
    const sp = [];
    days.forEach((d, i) => {
      const o = by.get(d); if (!o) return;
      const hgt = y(0) - y(o.min);
      h += `<rect x="${x(i) + cw * 0.18}" y="${y(o.min)}" width="${cw * 0.64}" height="${hgt}" rx="3" fill="var(--series-1)" class="tm-bar" style="--h:${hgt}px;animation-delay:${i * 18}ms"><title>${fmtDate(d)}: ${Math.round(o.min)} min, ${n2(o.km)} km, ${n1(o.km / (o.min / 60))} km/h</title></rect>`;
      sp.push([x(i) + cw / 2, ys(o.km / (o.min / 60))]);
    });
    if (sp.length > 1) h += `<path d="M${sp.map(p => p.join(",")).join("L")}" fill="none" stroke="var(--series-2)" stroke-width="2"/>`;
    sp.forEach(p => h += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="var(--surface-1)" stroke="var(--series-2)" stroke-width="2"/>`);
    for (const v of [sLo, sHi]) h += `<text x="${W - m.r + 6}" y="${ys(v) + 4}" font-size="11" fill="var(--text-secondary)">${v}</text>`;
    [0, 10, 20, 29].forEach(i => h += `<text x="${x(i) + cw / 2}" y="${H - 5}" text-anchor="middle" font-size="11" fill="var(--text-secondary)">${new Date(days[i] + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}</text>`);
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:${H}px" role="img" aria-label="${tr("Treadmill minutes per day for the last 30 days, with average speed")}">${h}</svg>
      <div class="legend muted" style="font-size:12.5px;display:flex;gap:14px;flex-wrap:wrap"><span><svg class="sw" width="12" height="12"><rect width="12" height="12" rx="2" fill="var(--series-1)"/></svg> Minutes walked</span><span><svg class="sw" width="22" height="10"><line x1="1" x2="21" y1="5" y2="5" stroke="var(--series-2)" stroke-width="2"/></svg> Average speed (right axis)</span><span><svg class="sw" width="22" height="10"><line x1="1" x2="21" y1="5" y2="5" stroke="var(--goal)" stroke-dasharray="5 4" stroke-width="1.5"/></svg> Session goal (${goal} min)</span></div>`;
  }

  function renderRows() {
    const icon = { live: "▶", photo: "📷", manual: "✍" };
    $t("#tmRows").innerHTML = sessions().slice().reverse().map(s => `<tr data-id="${s.id}">
      <td>${fmtDate(s.date)}${s.time ? ` <span class="muted">${s.time}</span>` : ""}</td><td class="num">${mmss(s.minutes * 60)}</td><td class="num">${n2(s.km)}</td><td class="num">${n1(s.speed)}</td>
      <td class="num">${s.incline ?? "–"}</td><td class="num">${s.kcal ?? "–"}</td><td class="num">${s.steps != null ? Math.round(s.steps).toLocaleString() : "–"}</td>
      <td title="${{ live: "Timed live", photo: "From a display photo", manual: "Typed in" }[s.source] || ""}">${icon[s.source] || ""}${s.photo ? ` <a href="#" data-act="photo">photo</a>` : ""}</td>
      <td style="white-space:nowrap;text-align:right"><button class="link" data-act="edit">Edit</button><button class="link danger" data-act="del" aria-label="Delete">✕</button></td></tr>`).join("") || `<tr><td colspan="9" class="muted">No sessions yet.</td></tr>`;
  }
  $t("#tmRows").addEventListener("click", async ev => {
    const act = ev.target.dataset.act; if (!act) return;
    ev.preventDefault();
    const s = sessions().find(x => x.id === ev.target.closest("tr").dataset.id); if (!s) return;
    if (act === "photo") return openPhoto("/photos/" + encodeURIComponent(s.photo), `${fmtDate(s.date)} · ${n2(s.km)} km`);
    if (act === "edit") return openLog(s);
    if (act === "del" && confirm(`Delete the treadmill session from ${fmtDate(s.date)} (${n2(s.km)} km)?`)) {
      try { await refresh(await api("DELETE", "/api/treadmill/" + s.id)); toast("Session deleted"); } catch (err) { toast(err.message); }
    }
  });

  /* ---------- log a session: typed in, or read from a photo of the display ---------- */
  function openLog(edit, preset = {}) {
    const ov = $t("#tmLog"), sheet = ov.querySelector(".sheet"), v = { ...preset, ...(edit || {}) };
    const now = new Date();
    let photo = null;
    sheet.innerHTML = `<div class="chart-head"><h3 style="margin:0">${edit ? "Edit session" : preset.source === "live" ? "Save your walk 🎉" : "Log a treadmill session"}</h3><button class="link" data-close style="font-size:20px" aria-label="Close">×</button></div>
      ${edit || preset.source === "live" ? "" : `<div class="drop" id="tmDrop" tabindex="0" style="margin:10px 0"><span>📷 Photo of the treadmill display: click, drag one here, or paste (Ctrl+V). ✨ Claude reads the numbers.</span></div>
      <input type="file" id="tmFile" accept="image/*" hidden><div class="muted" id="tmReadMsg" style="min-height:1.2em;font-size:13px"></div>`}
      ${preset.source === "live" ? `<p class="muted" style="margin:6px 0 10px">Check the numbers against the treadmill's display and fix any that differ, then save.</p>` : ""}
      <form class="row" id="tmForm" style="margin-top:6px">
        <label>Date <input type="date" name="date" required value="${v.date || iso(now)}"></label>
        <label>Start <input type="time" name="time" value="${v.time ?? now.toTimeString().slice(0, 5)}"></label>
        <label>Minutes <input type="number" name="minutes" step="0.1" min="0.5" required value="${v.minutes ?? ""}" style="width:90px"></label>
        <label>Distance (km) <input type="number" name="km" step="0.01" min="0.01" required value="${v.km ?? ""}" style="width:100px"></label>
        <label>Avg speed (km/h) <input type="number" name="speed" step="0.1" min="0.5" value="${v.speed ?? ""}" placeholder="auto" style="width:100px"></label>
        <label>Incline <input type="number" name="incline" step="0.5" min="0" value="${v.incline ?? ""}" style="width:80px"></label>
        <label>kcal <input type="number" name="kcal" step="1" min="0" value="${v.kcal ?? ""}" style="width:80px"></label>
        <label>Steps <input type="number" name="steps" step="1" min="0" value="${v.steps ?? ""}" style="width:90px"></label>
        <label>Heart rate <input type="number" name="hr" step="1" min="30" value="${v.hr ?? ""}" placeholder="bpm" style="width:80px"></label>
        <label style="flex:1;min-width:160px">Note <input type="text" name="note" value="${esc(v.note || "")}" placeholder="optional"></label>
      </form>
      <p class="muted" style="font-size:12.5px;margin:8px 0 0">Treadmill steps aren't added to your daily steps: your phone or Samsung Health may already count them.</p>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="primary" id="tmSave">${edit ? "Save changes" : "Save session"}</button></div>`;
    ov.classList.add("show");
    const f = sheet.querySelector("#tmForm");
    f.minutes.focus();
    const close = () => { ov.classList.remove("show"); document.removeEventListener("paste", onPaste); };
    sheet.querySelector("[data-close]").onclick = close;
    ov.onclick = ev => { if (ev.target === ov) close(); };
    const drop = sheet.querySelector("#tmDrop"), msg = sheet.querySelector("#tmReadMsg");
    const usePhoto = async file => {
      if (!file || !file.type.startsWith("image/")) return;
      const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
      photo = await shrink(url);
      drop.innerHTML = `<img src="${photo}" alt="" style="max-height:140px;border-radius:8px"><span>${esc(file.name || "pasted photo")}</span>`;
      if (!window.desktop?.readTreadmill) { msg.textContent = "Reading photos works in the desktop app. Type the numbers."; return; }
      msg.textContent = "✨ Reading the display…";
      const r = await window.desktop.readTreadmill(photo).catch(err => ({ ok: false, message: err.message }));
      if (!r.ok) { msg.textContent = r.message; if (r.reason === "setup") { toast(r.message, 5000); } return; }
      for (const k of ["minutes", "km", "speed", "incline", "kcal", "steps", "hr"]) if (r[k] != null) f[k].value = r[k];
      if (file.lastModified) { const d = new Date(file.lastModified - (r.minutes || 0) * 60000); f.date.value = iso(d); f.time.value = d.toTimeString().slice(0, 5); }
      msg.textContent = `Read: ${r.display}. Check the numbers, then save.`;
    };
    const onPaste = ev => { const it = [...ev.clipboardData.items].find(i => i.type.startsWith("image/")); if (it) usePhoto(it.getAsFile()); };
    if (drop) {
      drop.onclick = () => sheet.querySelector("#tmFile").click();
      sheet.querySelector("#tmFile").onchange = ev => usePhoto(ev.target.files[0]);
      drop.ondragover = ev => { ev.preventDefault(); drop.classList.add("over"); };
      drop.ondragleave = () => drop.classList.remove("over");
      drop.ondrop = ev => { ev.preventDefault(); drop.classList.remove("over"); usePhoto(ev.dataTransfer.files[0]); };
      document.addEventListener("paste", onPaste);
    }
    sheet.querySelector("#tmSave").onclick = async () => {
      if (!f.reportValidity()) return;
      const b = Object.fromEntries(new FormData(f).entries());
      b.source = edit ? edit.source : preset.source || (photo ? "photo" : "manual");
      if (!edit) b.route = currentId();
      if (photo) b.photoData = photo;
      const rid = currentId(), before = kmOn(rid);
      try {
        await refresh(await api(edit ? "PUT" : "POST", edit ? "/api/treadmill/" + edit.id : "/api/treadmill", b));
        close();
        if (!edit) celebrate(rid, before, before + (+b.km || 0));
        else toast("Session updated");
      } catch (err) { toast(err.message); }
    };
  }
  $t("#tmAdd").onclick = () => openLog(null);

  // stops and finished routes are announced by renderRoute; here just confirm
  function celebrate(id, before, after) {
    const b = where(id, after);
    if (after < b.len && !b.r.stops.some(st => st[1] > before && st[1] <= after)) toast(b.next ? `Saved · ${n1(b.toNext)} km to ${b.next[0]}` : "Saved");
  }

  /* ---------- live mode ---------- */
  // calories while walking (ACSM walking equation): VO2 = 3.5 + 0.1·speed(m/min) + 1.8·speed·grade
  const kcalPerMin = (kmh, incline, kg) => { const v = kmh * 1000 / 60; return (3.5 + 0.1 * v + 1.8 * v * (incline || 0) / 100) * kg / 1000 * 5; };
  const lastWeight = () => DATA.entries?.length ? DATA.entries[DATA.entries.length - 1].weight : 70;
  let live = null;
  function walkerSvg() {
    // side view: a person walking on a treadmill; legs and arms swing, the belt moves
    return `<svg viewBox="0 -12 320 242" class="tm-scene" aria-hidden="true">
      <defs><linearGradient id="tmDeck" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4a4f57"/><stop offset="1" stop-color="#2b2f35"/></linearGradient></defs>
      <ellipse cx="160" cy="212" rx="130" ry="7" fill="var(--text-primary)" opacity=".08"/>
      <g transform="translate(150,112)"><g class="tm-person">
        <g transform="translate(0,-62)"><g class="tm-limb tm-arm tm-back"><rect x="-5" y="-3" width="10" height="44" rx="5" fill="#9fb3c8"/></g></g>
        <g class="tm-limb tm-leg tm-back"><rect x="-6.5" y="-4" width="13" height="68" rx="6.5" fill="#34506f"/><rect x="-7" y="58" width="22" height="9" rx="4.5" fill="#22262b"/></g>
        <rect x="-15" y="-74" width="30" height="80" rx="14" fill="var(--series-1)"/>
        <circle cx="3" cy="-91" r="14" fill="#f2c9a0"/><path d="M-11,-95 a14,14 0 0 1 28,-3 q-13,-8 -28,3z" fill="#4a3426"/>
        <g class="tm-limb tm-leg tm-front"><rect x="-6.5" y="-4" width="13" height="68" rx="6.5" fill="#4b6a92"/><rect x="-7" y="58" width="22" height="9" rx="4.5" fill="#2b2f35"/></g>
        <g transform="translate(0,-62)"><g class="tm-limb tm-arm tm-front"><rect x="-5" y="-3" width="10" height="44" rx="5" fill="#f2c9a0"/></g></g>
      </g></g>
      <rect x="28" y="180" width="264" height="18" rx="9" fill="url(#tmDeck)"/>
      <line x1="40" x2="280" y1="181.5" y2="181.5" stroke="#7d8590" stroke-width="3" stroke-dasharray="10 14" class="tm-belt"/>
      <circle cx="40" cy="189" r="7" fill="#6b727c"/><circle cx="280" cy="189" r="7" fill="#6b727c"/>
      <path d="M262,184 L282,96 L300,96" fill="none" stroke="#6b727c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="282" y="86" width="30" height="14" rx="4" fill="#2b2f35"/><rect x="286" y="89" width="22" height="8" rx="2" fill="#47e08a" class="tm-screen"/>
    </svg>`;
  }
  function openLive() {
    const ov = $t("#tmLiveDlg"), sheet = ov.querySelector(".sheet"), goal = S().treadmillGoalMin || 30;
    const startSpeed = +(localStorage.getItem("tmSpeed") || 3.5);
    live = { start: null, ran: 0, km: 0, kcal: 0, speed: startSpeed, incline: +(localStorage.getItem("tmIncline") || 0), paused: true, last: 0, said: {}, goal, startClock: null, timer: 0, lock: null };
    const rid = currentId(), before = kmOn(rid), wr = where(rid, before);
    sheet.innerHTML = `<div class="chart-head"><h3 style="margin:0">▶ Walking</h3><button class="link" data-close style="font-size:20px" aria-label="Close">×</button></div>
      <div class="tm-live-grid">
        <div class="tm-stage">${walkerSvg()}
          <div class="tm-ctrls">
            <div class="tm-ctrl"><span class="k">Speed</span><button data-sp="-0.5" aria-label="Slower">−</button><b id="tlSpeed">${n1(live.speed)}</b><small>km/h</small><button data-sp="0.5" aria-label="Faster">+</button></div>
            <div class="tm-ctrl"><span class="k">Incline</span><button data-in="-1" aria-label="Less incline">−</button><b id="tlIncl">${live.incline}</b><small>%</small><button data-in="1" aria-label="More incline">+</button></div>
          </div>
          <p class="muted" style="font-size:12.5px;margin:6px 0 0;text-align:center">Set the same speed here as on the treadmill, so the distance comes out right.</p>
        </div>
        <div class="tm-panel">
          <div class="tm-ringbox">${ring(0, 200, 14, "var(--series-1)")}<div class="tm-ringtxt"><div id="tlTime">0:00</div><div class="muted" id="tlGoal">goal ${goal} min</div></div></div>
          <div class="tm-nums"><div><b id="tlKm">0.00</b><span>km</span></div><div><b id="tlKcal">0</b><span>kcal (about)</span></div></div>
          <div class="muted tm-next" id="tlNext">${wr.next ? `${n1(wr.toNext)} km to ${esc(wr.next[0])} on ${esc(wr.r.name)}` : ""}</div>
          <div class="row" style="justify-content:center;margin-top:12px;gap:10px">
            <button class="primary tm-go" id="tlGo">▶ Start</button>
            <button id="tlEnd" disabled>■ Finish</button>
          </div>
        </div>
      </div>`;
    ov.classList.add("show");
    const scene = sheet.querySelector(".tm-scene");
    const fill = sheet.querySelector(".tm-ring-fill"), C = parseFloat(fill.style.getPropertyValue("--c"));
    const motion = () => {
      // belt: 24 px of dashes per cycle; legs: about 1.6 steps a second at 3 km/h, faster as you speed up
      const moving = !live.paused;
      scene.classList.toggle("go", moving);
      scene.style.setProperty("--belt", (24 / (live.speed * 22)).toFixed(3) + "s");
      scene.style.setProperty("--stride", (2 / (1.25 + live.speed * 0.13)).toFixed(3) + "s");
      scene.style.setProperty("--lean", (live.incline * 0.8 + live.speed * 0.6) + "deg");
    };
    const tick = () => {
      const now = Date.now();
      if (!live.paused) {
        const dt = (now - live.last) / 1000; live.last = now;
        live.ran += dt; live.km += live.speed * dt / 3600; live.kcal += kcalPerMin(live.speed, live.incline, lastWeight()) * dt / 60;
      }
      const mins = live.ran / 60;
      sheet.querySelector("#tlTime").textContent = mmss(live.ran);
      sheet.querySelector("#tlKm").textContent = n2(live.km);
      sheet.querySelector("#tlKcal").textContent = Math.round(live.kcal);
      const p = Math.min(1, mins / goal);
      fill.setAttribute("stroke-dashoffset", C * (1 - p));
      if (mins >= goal) { fill.setAttribute("stroke", "var(--goal)"); sheet.querySelector("#tlGoal").textContent = "goal reached ✓"; }
      const w = where(rid, before + live.km);
      sheet.querySelector("#tlNext").textContent = w.next ? `${n1(w.toNext)} km to ${w.next[0]} on ${w.r.name}` : `${w.r.name} finished 🏅`;
      // a few words from the coach, as a toast
      const cue = (key, text) => { if (live.said[key]) return; live.said[key] = 1; toast(text, 3500); };
      if (mins >= goal / 2 && mins < goal) cue("half", "Halfway there. Nice and steady, keep going!");
      if (mins >= goal) { if (!live.said.goal) { confetti(sheet); } cue("goal", `${goal} minutes done. Great walk! Stop whenever you like.`); }
      // a stage town passed on the route
      const at = wr.r.stops.filter(st => st[1] > before && st[1] <= before + live.km).pop();
      if (at && !live.said["at" + at[0]]) { live.said["at" + at[0]] = 1; toast(`📍 You reached ${at[0]} on ${wr.r.name}!`, 4000); }
    };
    const setPaused = async p => {
      live.paused = p; live.last = Date.now();
      if (!p && !live.startClock) live.startClock = new Date();
      sheet.querySelector("#tlGo").textContent = p ? (live.ran ? "▶ Resume" : "▶ Start") : "❚❚ Pause";
      sheet.querySelector("#tlEnd").disabled = !live.ran && p;
      motion();
      if (!p && !live.lock) live.lock = await navigator.wakeLock?.request("screen").catch(() => null);   // keep the screen on
    };
    live.timer = setInterval(tick, 250);
    motion();
    sheet.querySelector("#tlGo").onclick = () => { setPaused(!live.paused); };
    sheet.addEventListener("click", ev => {
      const sp = ev.target.dataset.sp, inc = ev.target.dataset.in;
      if (sp) { live.speed = Math.max(0.5, Math.min(12, Math.round((live.speed + +sp) * 10) / 10)); localStorage.setItem("tmSpeed", live.speed); sheet.querySelector("#tlSpeed").textContent = n1(live.speed); motion(); }
      if (inc) { live.incline = Math.max(0, Math.min(15, live.incline + +inc)); localStorage.setItem("tmIncline", live.incline); sheet.querySelector("#tlIncl").textContent = live.incline; motion(); }
    });
    const stop = () => { clearInterval(live.timer); live.lock?.release?.().catch(() => {}); };
    sheet.querySelector("#tlEnd").onclick = () => {
      tick(); stop();
      const l = live, start = l.startClock || new Date();
      ov.classList.remove("show");
      if (l.ran < 30) { toast("That was under 30 seconds, so nothing was saved"); return; }
      openLog(null, { source: "live", date: iso(start), time: start.toTimeString().slice(0, 5), minutes: Math.round(l.ran / 6) / 10, km: Math.round(l.km * 100) / 100, speed: n1(l.km / (l.ran / 3600)), incline: l.incline || "", kcal: Math.round(l.kcal) });
    };
    sheet.querySelector("[data-close]").onclick = () => {
      if (live.ran > 30 && !confirm("Stop this walk without saving it?")) return;
      stop(); ov.classList.remove("show");
    };
  }
  $t("#tmLive").onclick = openLive;
  document.addEventListener("keydown", ev => {
    if (!live || !$t("#tmLiveDlg").classList.contains("show")) return;
    if (ev.key === " ") { ev.preventDefault(); $t("#tlGo").click(); }
    if (ev.key === "ArrowUp") { ev.preventDefault(); $t('[data-sp="0.5"]').click(); }
    if (ev.key === "ArrowDown") { ev.preventDefault(); $t('[data-sp="-0.5"]').click(); }
  });

  /* ---------- confetti ---------- */
  function confetti(el) {
    if (reduce()) return;
    const c = document.createElement("canvas"), r = el.getBoundingClientRect();
    c.className = "tm-confetti"; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const g = c.getContext("2d"), cols = ["#257de0", "#f47230", "#0aac23", "#fbb315", "#dc3c3d", "#9b59b6"];
    const P = Array.from({ length: 140 }, () => ({ x: r.left + r.width / 2, y: r.top + Math.min(r.height, innerHeight) / 3, vx: (Math.random() - .5) * 14, vy: -Math.random() * 12 - 4, s: 4 + Math.random() * 6, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[Math.random() * cols.length | 0] }));
    const t0 = performance.now();
    const frame = now => {
      g.clearRect(0, 0, c.width, c.height);
      for (const p of P) { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
      if (now - t0 < 2600) requestAnimationFrame(frame); else c.remove();
    };
    requestAnimationFrame(frame);
  }

  // Windows' animation effects are off: the walker would stand still, so say how to turn them on
  function renderMotion() {
    const box = $t("#tmMotion");
    if (!calm.matches || DATA.settings.animationsOn || localStorage.getItem("tmMotionHidden") === "1") { box.innerHTML = ""; return; }
    box.innerHTML = `<div class="tm-motion" role="note"><span aria-hidden="true">✨</span><div><b>Animations are turned off in Windows</b>, so the walker, the route and the confetti stand still.
      Turn them on in Windows: <b>Settings → Accessibility → Visual effects → Animation effects</b>. Or show them only in this app.
      <div class="row" style="margin-top:8px;gap:8px">${window.desktop?.openMotionSettings ? `<button data-mo="win">Open Windows settings</button>` : ""}<button class="primary" data-mo="app">Show animations in this app</button><button class="link" data-mo="hide">Not now</button></div></div></div>`;
  }
  $t("#tmMotion").addEventListener("click", async ev => {
    const m = ev.target.dataset.mo; if (!m) return;
    if (m === "win") window.desktop.openMotionSettings();
    if (m === "hide") { localStorage.setItem("tmMotionHidden", "1"); renderMotion(); }
    if (m === "app") { try { await refresh(await api("PUT", "/api/settings", { animationsOn: true })); toast("Animations on ✓ (you can change it in Settings)"); } catch (err) { toast(err.message); } }
  });
  // turned on in Windows while the app is open: update straight away
  calm.addEventListener("change", () => { if (!tab.hidden) render(); });

  $t("#routeSrc").addEventListener("click", async ev => {
    const src = ev.target.closest("[data-src]")?.dataset.src; if (!src || src === source()) return;
    try {
      if (src === "steps" && !(DATA.routeLog || []).length) await chooseRoute(currentId());
      await refresh(await api("PUT", "/api/settings", { routeSource: src }));
      toast(src === "steps" ? "Your steps from today on move you along the route 👟" : "Treadmill km move you along the route 🚶", 4000);
    } catch (err) { toast(err.message); }
  });
  // all steps, but the treadmill left out: say so on the route card, with a way to add it
  $t("#routeTmAdd").addEventListener("click", async () => {
    try { await refresh(await api("PUT", "/api/settings", { treadmillSteps: true })); toast("Treadmill steps now count in your daily steps"); } catch (err) { toast(err.message); }
  });
  $t("#tmStepsOpt").addEventListener("change", async ev => {
    try { await refresh(await api("PUT", "/api/settings", { treadmillSteps: ev.target.checked })); toast(ev.target.checked ? "Treadmill steps now count in your daily steps" : "Treadmill steps no longer added"); } catch (err) { toast(err.message); }
  });
  $t("#tmHide").addEventListener("click", async () => {
    try { await refresh(await api("PUT", "/api/settings", { treadmillOn: false, ...(source() === "treadmill" ? { routeSource: "steps" } : {}) })); toast("Treadmill hidden. Turn it back on in Settings → Walking"); } catch (err) { toast(err.message); }
  });

  function render() {
    const on = S().treadmillOn !== false;
    $t("#tmCard").hidden = !on;
    $t("#routeSrc").style.display = on ? "" : "none";   // without a treadmill, only steps can move you
    $t("#routeSrc").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.src === source()));
    $t("#tmStepsOpt").checked = !!S().treadmillSteps;
    $t("#routeTmHint").hidden = !(on && source() === "steps" && !S().treadmillSteps && (DATA.treadmill || []).length);
    renderMotion(); renderRoute();
    // counting steps needs a start date: the first time, start today on the current route
    if (source() === "steps" && !(DATA.routeLog || []).length && !render.starting) {
      render.starting = true;
      chooseRoute(currentId()).then(refresh, () => {}).finally(() => { render.starting = false; });
    }
    if (!on) return;
    renderTiles(); renderChart(); renderRows(); }
  const prev = window.renderActivity;
  window.renderActivity = () => { prev?.(); if (!tab.hidden && DATA.settings) render(); };
  // ROUTES leaves out hidden routes, except the current one and finished ones (so their badge stays)
  window.TREADMILL = { render: () => renderRoute(), get ROUTES() { const h = hiddenIds(), cur = currentId(); return allRoutes().filter(r => !h.has(r.id) || r.id === cur || kmOn(r.id) >= routeLen(r)); }, routeLen, kmOn, routeOf, source, currentId, where, routeById, allRoutes };
})();
