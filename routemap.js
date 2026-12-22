// The route on a real map (OpenStreetMap, with Leaflet): the walked part in blue, the rest dashed grey,
// a marker where you are now, and the stops with their km. Leaflet and the route shapes (routes-geo.json,
// made by tools/make_routes.js) load the first time a map is shown. A route made in the app carries its own shape (route.geo).
(() => {
  let ready = null, GEO = {};
  function load() {
    if (ready) return ready;
    ready = new Promise((res, rej) => {
      const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "node_modules/leaflet/dist/leaflet.css"; document.head.append(css);
      const s = document.createElement("script"); s.src = "node_modules/leaflet/dist/leaflet.js"; s.onload = res; s.onerror = () => rej(new Error("the map couldn't load")); document.head.append(s);
    }).then(() => fetch("routes-geo.json")).then(r => r.ok ? r.json() : {}).then(g => { GEO = g; }).catch(e => { ready = null; throw e; });
    return ready;
  }
  // km along a line of [lat, lon] points (flat-earth is fine at this size)
  const dist = (a, b) => Math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.2 * Math.cos(a[0] * Math.PI / 180));
  // split a line at fraction f of its length: [walked part, the rest, the point]
  function cut(line, f) {
    if (f <= 0) return [[], line, line[0]];
    if (f >= 1) return [line, [], line[line.length - 1]];
    const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + dist(line[i - 1], line[i]));
    const t = f * cum[cum.length - 1]; let i = cum.findIndex(c => c >= t); if (i < 1) i = 1;
    const k = (t - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = line[i - 1], b = line[i];
    const p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    return [[...line.slice(0, i), p], [p, ...line.slice(i)], p];
  }
  const tr = s => window.tr ? window.tr(s) : s;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // 🏔 3D (map3d.js)
  function view3d(map) {
    const C = L.Control.extend({ options: { position: "topleft" }, onAdd() {
      const box = L.DomUtil.create("div", "leaflet-bar rm-colors");
      box.innerHTML = `<button type="button" class="rm-cbtn" data-3d title="See the route in 3D" aria-label="See the route in 3D" style="font-weight:800;font-size:13px">3D</button>`;
      L.DomEvent.disableClickPropagation(box);
      return box;
    } });
    new C().addTo(map);
  }
  const maps = new WeakMap();
  // trail colours (🎨 on the map): what's left to walk, and what's walked; a dark edge keeps both easy to see
  const PALETTES = {
    sun: { rest: "#ffd60a", walked: "#ff6a00", label: "Yellow and orange" },
    green: { rest: "#a3e4b0", walked: "#1f9d3a", label: "Green" },
    blue: { rest: "#8fd3ff", walked: "#1561d6", label: "Blue" },
    pink: { rest: "#ffb3d1", walked: "#d6336c", label: "Pink" },
    purple: { rest: "#d0bfff", walked: "#7048e8", label: "Purple" },
  };
  const colors = () => PALETTES[localStorage.getItem("mapColors")] || PALETTES.sun;
  const EDGE = "#2b2b2b";
  // the 🎨 button on a map: pick the trail colours, then redraw
  function colorControl(map, redraw) {
    const C = L.Control.extend({ options: { position: "topleft" }, onAdd() {
      const box = L.DomUtil.create("div", "leaflet-bar rm-colors");
      box.innerHTML = `<button type="button" class="rm-cbtn" title="${tr("Trail colours")}" aria-label="${tr("Trail colours")}">🎨</button><div class="rm-cpick" hidden>${Object.entries(PALETTES).map(([k, p]) =>
        `<button type="button" data-pal="${k}" title="${tr(p.label)}" aria-label="${tr(p.label)}"><i style="background:${p.rest}"></i><i style="background:${p.walked}"></i></button>`).join("")}</div>`;
      L.DomEvent.disableClickPropagation(box);
      box.addEventListener("click", ev => {
        const pick = box.querySelector(".rm-cpick");
        if (ev.target.closest(".rm-cbtn")) { pick.hidden = !pick.hidden; return; }
        const b = ev.target.closest("[data-pal]"); if (!b) return;
        localStorage.setItem("mapColors", b.dataset.pal); pick.hidden = true; redraw();
      });
      return box;
    } });
    new C().addTo(map);
  }

  // 👥 close in on you and the others on this route; 🗺️ the whole route again (the choice is remembered)
  function usControl(map, m, el) {
    const C = L.Control.extend({ options: { position: "topleft" }, onAdd() {
      const box = L.DomUtil.create("div", "leaflet-bar rm-colors rm-us");
      box.innerHTML = `<button type="button" class="rm-cbtn" data-f="us" title="${tr("Zoom in on where you all are")}" aria-label="${tr("Zoom in on where you all are")}">👥</button><button type="button" class="rm-cbtn" data-f="all" title="${tr("The whole route")}" aria-label="${tr("The whole route")}">🗺️</button>`;
      L.DomEvent.disableClickPropagation(box);
      box.addEventListener("click", ev => { const b = ev.target.closest("[data-f]"); if (b) focus(el, b.dataset.f); });
      m.usBtn = box; box.style.display = m.us ? "" : "none";
      return box;
    } });
    new C().addTo(map);
  }
  // a map in a hidden tab is 0 × 0: moving it then gives NaN (Leaflet "Invalid LatLng"). Wait until it shows again,
  // and stop a flight if the tab is hidden halfway through.
  const shown = el => el.offsetWidth > 0 && el.offsetHeight > 0;
  function watchSize(el, m) {
    if (m.ro || !window.ResizeObserver) return;
    m.ro = new ResizeObserver(() => {
      if (!shown(el)) { m.map.stop(); return; }
      m.map.invalidateSize();
      if (m.redraw) { const r = m.redraw; m.redraw = null; draw(el, r.route, r.km, r.opts).catch(() => {}); }   // moves made while hidden: walk them now
      if (m.pending) { const w = m.pending; m.pending = null; w === "fit" ? m.map.fitBounds(m.all, { padding: [36, 36] }) : focus(el, w); }
    });
    m.ro.observe(el);
  }
  function focus(el, what) {
    const m = maps.get(el); if (!m?.all) return;
    localStorage.setItem("mapFocus", what === "us" && m.us ? "us" : "all");
    if (!shown(el)) { m.pending = what; return; }
    if (what === "us" && m.us) {
      const b = L.latLngBounds(m.us);
      // all in one place: not closer than a village street; far apart: enough to see each one
      // a map with no view yet can't fly anywhere (it stays blank): there it jumps
      m.map[m.map._loaded ? "flyToBounds" : "fitBounds"](b.pad(0.15), { padding: [70, 70], maxZoom: 15, duration: 0.8 });
    } else m.map[m.map._loaded ? "flyToBounds" : "fitBounds"](m.all, { padding: [36, 36], duration: 0.8 });
  }

  // map styles: Topo (contour lines and paths, like a hiking map) and Streets from OpenStreetMap, and three from Spain's
  // IGN (CC BY 4.0): satellite, its topographic map and its streets. IGN tiles come through the app (main.js keeps each
  // one), so what was seen or saved with ⬇️ shows with no internet. The choice is remembered.
  const IGN_ATTR = '© <a href="https://www.ign.es">IGN</a> / <a href="https://www.scne.es">SCNE</a> (CC BY 4.0)';
  const EOX_ATTR = 'Sentinel-2 cloudless 2025 by <a href="https://s2maps.eu">EOX IT Services GmbH</a> (contains modified Copernicus Sentinel data 2025), CC BY-NC-SA 4.0';
  const OFM_ATTR = '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/">OpenMapTiles</a>, data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  const isIgn = k => k === "pnoa" || k === "mtn" || k === "base";
  const kept = k => isIgn(k) || k === "eox" || k === "ofm";      // styles this PC keeps, so they show with no internet
  const inSpain = ([la, lo]) => (la > 35.8 && la < 43.9 && lo > -9.4 && lo < 4.4) || (la > 27.5 && la < 29.5 && lo > -18.3 && lo < -13.3);
  // MapLibre GL draws the world map (OpenFreeMap's vector data): loaded only the first time it's needed
  let gl = null;
  const loadGL = () => gl ||= new Promise((res, rej) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "node_modules/maplibre-gl/dist/maplibre-gl.css"; document.head.append(css);
    const a = document.createElement("script"); a.src = "node_modules/maplibre-gl/dist/maplibre-gl.js";
    a.onload = () => { const b = document.createElement("script"); b.src = "node_modules/@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js"; b.onload = res; b.onerror = rej; document.head.append(b); };
    a.onerror = rej; document.head.append(a);
  }).catch(e => { gl = null; throw e; });
  const WorldMap = () => L.Layer.extend({
    options: { attribution: OFM_ATTR },
    onAdd(map) { this._wmap = map; loadGL().then(() => { if (this._wmap !== map || this._gl) return; this._gl = L.maplibreGL({ style: "app://local/ofm/styles/liberty", attributionControl: false }).addTo(map); this._gl.getContainer?.().classList.add("rm-gl"); }).catch(() => {}); },
    onRemove(map) { this._wmap = null; if (this._gl) { map.removeLayer(this._gl); this._gl = null; } },
  });
  function baseLayers(map) {
    const L_ = {
      topo: L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 17, subdomains: "abc",
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, SRTM · style © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' }),
      streets: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }),
    };
    for (const k of ["pnoa", "mtn", "base"]) L_[k] = L.tileLayer(`/tiles/${k}/{z}/{x}/{y}`, { maxZoom: 19, maxNativeZoom: 18, attribution: IGN_ATTR });
    L_.eox = L.tileLayer("/tiles/eox/{z}/{x}/{y}", { maxZoom: 18, maxNativeZoom: 14, attribution: EOX_ATTR });
    L_.ofm = new (WorldMap())();
    const names = { [tr("⛰ Topo")]: L_.topo, [tr("🛣 Streets")]: L_.streets, [tr("🛰 Satellite (IGN)")]: L_.pnoa, [tr("🗾 Map (IGN)")]: L_.mtn, [tr("🏘 Streets (IGN)")]: L_.base,
      [tr("🌍 World map")]: L_.ofm, [tr("🛰 World satellite")]: L_.eox };
    let k = localStorage.getItem("mapStyle") || "topo";
    if (!L_[k]) k = "topo";
    if (!navigator.onLine && !kept(k)) k = "mtn";        // no internet: only the maps kept on this PC can show (fixed by _fit below)
    L_[k].addTo(map);
    const ctl = L.control.layers(names, null, { position: "topright" }).addTo(map);
    // remembered only when the person picks one (the automatic switches below aren't a choice)
    ctl.getContainer().addEventListener("change", () => setTimeout(() => { const key = map._style(); if (key) localStorage.setItem("mapStyle", key); }));
    map._style = () => Object.keys(L_).find(x => map.hasLayer(L_[x]));
    // The IGN only has Spain (and the Canaries): elsewhere its satellite shows as the world satellite, its maps as the
    // world map. With no internet, Topo and Streets (never kept) do the same. Decided by the route's stops when it's
    // drawn, then by where the map looks (the route maker moves around the world).
    map.on("moveend", () => { const c = map.getCenter(); map._fit([[c.lat, c.lng]]); });
    map._fit = (pts) => {
      const spain = pts.every(inSpain), off = !navigator.onLine;
      const want = L_[localStorage.getItem("mapStyle")] ? localStorage.getItem("mapStyle") : "topo", cur = map._style();
      let k = want;
      if (spain) { if (off && !kept(want)) k = "mtn"; }
      else if (isIgn(want)) k = want === "pnoa" ? "eox" : "ofm";
      else if (off && !kept(want)) k = "ofm";
      if (cur !== k) { if (cur) map.removeLayer(L_[cur]); L_[k].addTo(map); }
    };
    return Object.values(L_);
  }

  // ⬇️ save the IGN map around this route, to see it with no internet
  let saving = null;
  function offlineControl(map, m) {
    const C = L.Control.extend({ options: { position: "topleft" }, onAdd() {
      const box = L.DomUtil.create("div", "leaflet-bar rm-colors rm-off");
      const t = tr("Save this route's map to see it with no internet");
      box.innerHTML = `<button type="button" class="rm-cbtn" title="${t}" aria-label="${t}">⬇️</button>`;
      L.DomEvent.disableClickPropagation(box);
      const btn = box.firstChild;
      if (!window.desktop?.mapsSave) box.style.display = "none";
      btn.addEventListener("click", () => saveOffline(map, m, btn));
      return box;
    } });
    new C().addTo(map);
  }
  async function saveOffline(map, m, btn) {
    const D = window.desktop, toast_ = x => (window.toast ? toast(x) : alert(x));
    if (saving) { if (confirm(tr("Stop saving the map?"))) D.mapsStop(); return; }
    const route = m.route, geo = route && (route.geo || GEO[route.id]);
    if (!geo) return;
    let layer = map._style();
    if (!kept(layer)) layer = (geo.stops || []).every(inSpain) ? "mtn" : "ofm";
    const LN = { pnoa: tr("🛰 Satellite (IGN)"), mtn: tr("🗾 Map (IGN)"), base: tr("🏘 Streets (IGN)"), ofm: tr("🌍 World map"), eox: tr("🛰 World satellite") };
    const pts = pathOf(route, geo).P.map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]);
    let c; try { c = await D.mapsCount({ layer, pts }); } catch (e) { return toast_(e.message); }
    const left = c.total - c.have;
    if (!left) return toast_(tr("This map is already saved: it shows with no internet.").replace("{}", LN[layer]));
    const mb = Math.max(1, Math.round(left * ({ pnoa: 28, mtn: 22, base: 14, eox: 20, ofm: 32 }[layer] || 20) / 1000));
    if (!confirm(tr("Save the map {} of this route on this PC?").replace("{}", LN[layer]) + "\n\n" +
      tr("{} pictures, about {} MB. It can take a few minutes; you can keep using the app.").replace("{}", left.toLocaleString()).replace("{}", mb) + "\n" +
      (isIgn(layer) ? tr("Only Spain: the IGN has no maps of other countries.") : layer === "ofm" ? tr("Up to 3,000 pictures a time: on a long route the closest zooms are left out.") : tr("The world satellite is less sharp up close than the IGN's.")))) return;
    saving = { btn };
    btn.textContent = "0%";
    D.onMapsProgress?.(saving.on || (saving.on = ev => { if (saving && !ev.end) saving.btn.textContent = Math.floor(ev.done / ev.total * 100) + "%"; }));
    try {
      const r = await D.mapsSave({ layer, pts });
      if (r.busy) toast_(tr("A map is already being saved."));
      else if (r.stopped) toast_(tr("Stopped. {} of {} pictures saved; ⬇️ again carries on.").replace("{}", (r.done - r.bad).toLocaleString()).replace("{}", r.total.toLocaleString()));
      else toast_(tr("✓ Map saved: {} shows with no internet.").replace("{}", LN[layer]) + (r.bad ? " " + tr("({} pictures failed; ⬇️ again tries them.)").replace("{}", r.bad) : ""));
      if (!kept(map._style())) localStorage.setItem("mapStyle", layer);
    } catch (e) { toast_(e.message); }
    finally { btn.textContent = "⬇️"; saving = null; }
  }

  // the whole route as one line, each point with its route km (each leg stretched to the route's own km for it)
  function pathOf(route, geo) {
    const P = [], K = [], S = route.stops;
    geo.legs.forEach((line, i) => {
      const k0 = S[i][1], k1 = S[i + 1][1];
      const c = [0]; for (let j = 1; j < line.length; j++) c.push(c[j - 1] + dist(line[j - 1], line[j]));
      const L_ = c[c.length - 1] || 1;
      line.forEach((p, j) => { if (i && !j) return; P.push(p); K.push(k0 + (c[j] / L_) * (k1 - k0)); });
    });
    return { P, K };
  }
  // the point at route km k, the heading there, and the line walked so far
  function at({ P, K }, k) {
    if (k <= K[0]) return { p: P[0], dir: bearing(P[0], P[1]), walked: [P[0]] };
    let i = K.findIndex(x => x >= k);
    if (i < 0) return { p: P[P.length - 1], dir: bearing(P[P.length - 2], P[P.length - 1]), walked: P };
    const f = (k - K[i - 1]) / (K[i] - K[i - 1] || 1), a = P[i - 1], b = P[i];
    const p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    return { p, dir: bearing(a, b), walked: [...P.slice(0, i), p] };
  }
  // screen angle in degrees (0 = east, 90 = south) from a to b
  const bearing = (a, b) => Math.atan2(-(b[0] - a[0]), (b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180)) * 180 / Math.PI;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches && !document.documentElement.classList.contains("motion-on");

  // the wheel scrolls the page; Ctrl + wheel (or a touchpad pinch) zooms the map (the user asked 2026-12-18)
  function ctrlWheel(map) {
    const el = map.getContainer();
    let acc = 0, t = 0, hintT = 0;
    const hint = document.createElement("div"); hint.className = "rm-wheel-hint"; hint.hidden = true; el.append(hint);
    el.addEventListener("wheel", e => {
      if (!e.ctrlKey) {
        hint.textContent = tr("Ctrl + wheel to zoom the map"); hint.hidden = false;
        clearTimeout(hintT); hintT = setTimeout(() => { hint.hidden = true; }, 1400);
        return;   // the page scrolls
      }
      e.preventDefault(); e.stopPropagation(); hint.hidden = true;
      acc += e.deltaY;
      if (Math.abs(acc) < 40 && Date.now() - t < 200) return;   // touchpads send many small steps
      t = Date.now();
      const step = Math.max(-1, Math.min(1, -acc / 100)) || (acc < 0 ? 0.5 : -0.5); acc = 0;
      map.setZoomAround(map.mouseEventToContainerPoint(e), Math.round((map.getZoom() + step) * 2) / 2);
    }, { passive: false });
  }
  // el: the box for the map; route: { id, stops: [[name, km]], end, geo? }; km: how far along it you are;
  // from: where the walker was last time it was shown (it walks from there to km)
  // from left out (undefined) with a memo: from where this map last showed you. pals[i].from: where that one starts (🔄 Refresh)
  async function draw(el, route, km, { from, pals = [], force = false, icon = "🚶", photo = "", memo = "", gifts = [] } = {}) {
    await load();
    const geo = route.geo || GEO[route.id];
    if (!geo) throw new Error("no map for this route");
    let m = maps.get(el);
    if (!m) {
      const map = L.map(el, { scrollWheelZoom: false, zoomSnap: 0.5 });
      map.getPane("markerPane").style.zIndex = 655;   // walkers on their sticks above the stops' name labels
      ctrlWheel(map);
      baseLayers(map).forEach(t => t.on("tileerror", () => { if (m.warned) return; m.warned = true; el.dispatchEvent(new CustomEvent("maperror", { bubbles: true })); }));
      m = { map, layer: L.layerGroup().addTo(map), id: null };
      maps.set(el, m);
      colorControl(map, () => draw(el, m.route, m.km, { pals: m.pals, icon: m.icon, photo: m.photo, gifts: m.gifts }));
      usControl(map, m, el);
      offlineControl(map, m);
      view3d(map);
    }
    watchSize(el, m);
    cancelAnimationFrame(m.raf);
    m.map.invalidateSize();
    m.layer.clearLayers();
    const S = route.stops, len = S[S.length - 1][1], path = pathOf(route, geo), C = colors();
    m.map._fit?.(geo.stops);
    km = Math.max(0, Math.min(km, len));
    m.route = route; m.km = km; m.pals = pals; m.icon = icon; m.photo = photo; m.gifts = gifts;
    el.style.setProperty("--rm-walked", C.walked);
    // the trail: still to walk and walked, each with a dark edge so it stands out on the map; arrows show the way
    L.polyline(path.P, { color: EDGE, weight: 10, opacity: .75 }).addTo(m.layer);
    L.polyline(path.P, { color: C.rest, weight: 6 }).addTo(m.layer);
    const edge = L.polyline([], { color: EDGE, weight: 11, opacity: .9 }).addTo(m.layer);
    const walked = L.polyline([], { color: C.walked, weight: 7 }).addTo(m.layer);
    const next = S.findIndex(([, k]) => k > km);
    S.forEach(([name, k], i) => {
      const reached = k <= km, first = i === 0, last = i === S.length - 1;
      const icon = first ? `<span class="rm-start"></span>` : last ? `<span class="rm-end">${route.end || "🏁"}</span>` : `<span class="rm-stop ${reached ? "on" : ""}"></span>`;
      L.marker(geo.stops[i], { keyboard: false, icon: L.divIcon({ className: "rm-pin", html: icon, iconSize: [24, 24], iconAnchor: [12, 12] }) })
        .bindTooltip(`<b>${esc(name)}</b><br>${k ? tr(`${(+k).toFixed(1)} km`) : tr("start")}`, { direction: "top", offset: [0, -10], permanent: true, className: "rm-tip" + (reached ? " on" : "") + (i === next ? " next" : "") })
        .on("click", () => el.dispatchEvent(new CustomEvent("stopclick", { detail: i })))
        .addTo(m.layer);
    });
    // 🎁 presents waiting on the road (gifts.js), next to the path; several at about the same place go side by side
    gifts.forEach((g, i) => {
      const n = gifts.slice(0, i).filter(x => Math.abs(x.km - g.km) < Math.max(0.15, len * 0.012)).length;
      L.marker(at(path, Math.min(g.km, len)).p, { zIndexOffset: 500, keyboard: false, title: g.title, icon: L.divIcon({ className: "rm-gift", html: `<span style="--c:${g.color}">🎁</span>`, iconSize: [36, 36], iconAnchor: [-10 - n * 34, 18] }) })
        .bindPopup(`<div class="pal-tip in-map">${g.tip}</div>`, { closeButton: false, offset: [28 + n * 34, -14], className: "rm-pal" })
        .on("mouseover", function () { this.openPopup(); }).on("mouseout", function () { this.closePopup(); }).addTo(m.layer);
    });
    // where each walker was the last time this map was shown (memo: one record per map, "hud" or "tm"), so the others
    // walk from there too instead of jumping (the user, 2026-12-21: the other person's steps made her jump to her new place)
    const memoKey = memo && `rmShown:${memo}:${route.id}`;
    let prev = {}; try { prev = memoKey ? JSON.parse(localStorage.getItem(memoKey) || "{}") : {}; } catch {}
    if (from === undefined) from = prev.me ?? null;
    // the people you walk with, on this route too: each one's walked part in their colour, as wide as yours; whoever is
    // further is drawn underneath, so the road shows a stretch of colour up to each walker (the user liked K-Fitness's map)
    const under = L.layerGroup().addTo(m.layer);
    edge.bringToFront(); walked.bringToFront();
    const over = L.layerGroup().addTo(m.layer);
    // walkers at about the same place stand on taller sticks, one above the other, names one under the other (they overlapped)
    const thr = Math.max(0.15, len * 0.012), placed = [Math.min(km, len)], rowOf = new Map();
    for (const p of [...pals].sort((x, y) => x.km - y.km)) { const k = Math.min(p.km, len); rowOf.set(p, placed.filter(x => Math.abs(x - k) < thr).length); placed.push(k); }
    const movers = [];   // the others: from where they were to where they are now
    for (const p of pals) {
      const k1 = Math.max(0, Math.min(p.km, len)), f = p.from ?? prev[p.id], k0 = f == null ? k1 : Math.max(0, Math.min(f, k1));
      const g = k1 <= km ? over : under;
      const e = L.polyline([], { color: EDGE, weight: 11, opacity: .9, interactive: false }).addTo(g);
      const c = L.polyline([], { color: p.color, weight: 7, interactive: false }).addTo(g);
      const mk = L.marker(at(path, k0).p, { zIndexOffset: 900, keyboard: false, title: `${p.name} · ${tr(`${(+p.km).toFixed(1)} km`)}`, icon: L.divIcon({ className: "rm-me rm-lift", html: `<b class="rm-stem" style="--c:${p.color};--row:${rowOf.get(p) || 0}"></b><b class="rm-dot" style="--c:${p.color}"></b><span class="rm-walker rm-friend" style="border-color:${p.color};--row:${rowOf.get(p) || 0}">${p.photo ? `<img class="ava-img" src="${esc(p.photo)}" alt="">` : `<i>${esc(p.icon || "🚶")}</i>`}</span><em class="rm-you rm-name" style="--c:${p.color};--row:${rowOf.get(p) || 0}">${esc(p.name)}</em>`, iconSize: [2, 2], iconAnchor: [1, 1] }) })
        .bindPopup(p.tip ? `<div class="pal-tip in-map">${p.tip}</div>` : "", { closeButton: false, offset: [0, -56], className: "rm-pal" })
        .on("mouseover", function () { if (p.tip) this.openPopup(); }).on("mouseout", function () { this.closePopup(); })
        .addTo(m.layer);
      const put = k => { const a = at(path, k), w = k > 0 ? a.walked : []; mk.setLatLng(a.p); e.setLatLngs(w); c.setLatLngs(w);
        mk.getElement()?.querySelector("i")?.style.setProperty("--flip", Math.abs(a.dir) < 90 ? -1 : 1); };
      put(k0);
      movers.push({ k0, k1, put, lines: [e, c] });
    }
    // the order of the coloured stretches: whoever is further underneath, yours over those ahead of you, the ones behind you on top
    // (all were drawn in list order, so the other person's purple covered everyone's colour)
    const desc = [...movers].sort((a, b) => b.k1 - a.k1), toTop = w => w.lines.forEach(l => l.bringToFront());
    desc.filter(w => w.k1 > km).forEach(toTop);
    edge.bringToFront(); walked.bringToFront();
    desc.filter(w => w.k1 <= km).forEach(toTop);
    if (memoKey && shown(el)) { m.redraw = null; const now = { me: km }; for (const p of pals) now[p.id] = Math.min(p.km, len); localStorage.setItem(memoKey, JSON.stringify(now)); }
    else m.redraw = memoKey ? { route, km, opts: { from, pals, force, icon, photo, memo, gifts } } : null;   // drawn while hidden: walk when it shows
    // the walker: walks from where it was last time to where you are now, turned the way it's going
    const me = L.marker(path.P[0], { zIndexOffset: 1000, keyboard: false, icon: L.divIcon({ className: "rm-me rm-lift", html: `<b class="rm-stem" style="--c:${C.walked}"></b><b class="rm-dot" style="--c:${C.walked}"></b><span class="rm-walker" style="border-color:${C.walked}">${km < len && photo ? `<img class="ava-img" src="${esc(photo)}" alt="">` : `<i>${km >= len ? "🏅" : esc(icon)}</i>`}</span>${pals.length ? `<em class="rm-you rm-name" style="--c:${C.walked}">${esc(tr("You"))}</em>` : ""}`, iconSize: [2, 2], iconAnchor: [1, 1] }) })
      .bindTooltip(tr(`${km.toFixed(1)} of ${(+len).toFixed(1)} km`), { direction: "right", offset: [26, -44] }).addTo(m.layer);
    m.me = me; m.kmTip = tr(`${km.toFixed(1)} of ${(+len).toFixed(1)} km`);
    me.on("click", () => el.dispatchEvent(new CustomEvent("walkerclick")));
    const put = k => {
      const a = at(path, k);
      me.setLatLng(a.p); edge.setLatLngs(a.walked); walked.setLatLngs(a.walked);
      const east = Math.abs(a.dir) < 90;   // the emoji faces left: turn it round when going east
      me.getElement()?.querySelector("i")?.style.setProperty("--flip", east ? -1 : 1);
    };
    m.all = L.latLngBounds(path.P);
    // "us": everyone, plus the next stop past the one furthest on, so the view shows where you're heading too
    // (all at one spot, e.g. everyone at km 0, it had zoomed down to the streets of the start town)
    const front = Math.max(km, ...pals.map(p => Math.min(p.km, len)));
    const ahead = S.findIndex(([, k]) => k > front + 0.05);
    m.us = pals.length ? [at(path, km).p, ...pals.map(p => at(path, Math.min(p.km, len)).p), ...(ahead >= 0 ? [geo.stops[ahead]] : [])] : null;
    if (m.usBtn) m.usBtn.style.display = m.us ? "" : "none";
    if (m.id !== route.id) {   // a new route: show all of it (or just us, if that was the last choice)
      m.id = route.id;
      if (m.us && localStorage.getItem("mapFocus") === "us") focus(el, "us"); else if (shown(el)) m.map.fitBounds(m.all, { padding: [36, 36] }); else m.pending = "fit";
    }
    const k0 = from == null ? km : Math.max(0, Math.min(from, km));
    const all = [{ k0, k1: km, put }, ...movers], walking = all.filter(w => w.k1 > w.k0 + 1e-6);
    const arrived = () => { el.classList.remove("walking"); el.dispatchEvent(new CustomEvent("walkdone")); };
    if ((calm() && !force) || !walking.length || !shown(el)) { all.forEach(w => w.put(w.k1)); arrived(); return m.map; }   // force: 🔁 Watch again, 🔄 Refresh
    all.forEach(w => w.put(w.k0)); el.classList.add("walking");
    // a slow, steady walk, everyone together: 5 s at least, longer for a longer stretch, up to 20 s; a gentle start and stop
    const most = Math.max(...walking.map(w => w.k1 - w.k0));
    const t0 = performance.now(), dur = Math.min(20000, 5000 + most / len * 40000);
    const step = now => {
      const t = Math.min(1, (now - t0) / dur), e = (1 - Math.cos(Math.PI * t)) / 2;
      for (const w of walking) w.put(w.k0 + (w.k1 - w.k0) * e);
      if (t < 1) m.raf = requestAnimationFrame(step); else arrived();
    };
    m.raf = requestAnimationFrame(step);
    return m.map;
  }

  /* ---------- make or edit a route: click places on a map ---------- */
  // Names come from OpenStreetMap's Nominatim (at most one request a second), walking paths from the OSRM foot router.
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let lastGeo = 0;
  async function nominatim(url) {
    const gap = lastGeo + 1100 - Date.now(); lastGeo = Date.now() + Math.max(0, gap);
    if (gap > 0) await wait(gap);
    const r = await fetch(url, { headers: { "Accept-Language": window.LANG === "es" ? "es" : "en" } });
    if (!r.ok) throw new Error("search failed (" + r.status + ")");
    return r.json();
  }
  async function placeName([la, lo]) {
    try {
      const j = await nominatim(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=16&lat=${la}&lon=${lo}`);
      const a = j.address || {};
      return a.village || a.town || a.city || a.hamlet || a.suburb || a.neighbourhood || a.locality || a.peak || j.name || a.road || tr("Stop");
    } catch { return tr("Stop"); }
  }
  async function osrm(profile, a, b) {
    const u = `https://routing.openstreetmap.de/routed-${profile}/route/v1/${profile === "foot" ? "foot" : "driving"}/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`;
    const j = await (await fetch(u)).json();
    if (j.code !== "Ok") throw new Error(j.code);
    return { km: j.routes[0].distance / 1000, line: j.routes[0].geometry.coordinates.map(([lo, la]) => [+la.toFixed(5), +lo.toFixed(5)]) };
  }
  // the walking path between two points; where only a big road joins them the bike path is shorter; offline: a straight line
  async function pathBetween(a, b) {
    const crow = dist(a, b);
    try {
      const foot = await osrm("foot", a, b);
      if (foot.km < 2.2 * crow + 0.3) return foot;
      const bike = await osrm("bike", a, b).catch(() => foot);
      return bike.km < foot.km ? bike : foot;
    } catch { return { km: crow * 1.25, line: [a, b], straight: true }; }
  }
  // drop points closer than ~25 m to the last one kept
  function thin(line) {
    const out = [line[0]];
    for (const p of line.slice(1, -1)) if (dist(p, out[out.length - 1]) > 0.025) out.push(p);
    out.push(line[line.length - 1]);
    return out;
  }
  // the route's name in a GPX file, without what sites add (Wikiloc: "Wikiloc - … - Wikilo...")
  function gpxName(x) {
    const raw = ["trk > name", "rte > name", "metadata > name"].map(q => x.querySelector(q)?.textContent.trim()).find(Boolean) || "";
    return raw.replace(/^wikiloc\s*-\s*/i, "").replace(/\s*-\s*wikiloc\s*$/i, "").replace(/\s*-\s*wikilo\.*$/i, "")
      .replace(/\s*(\.\.\.|…)$/, "").replace(/\s+(de|del|la|el|y|-)$/i, "").trim().slice(0, 60);
  }
  const ENDS = ["🏁", "🏔", "⛰", "🏖", "🏰", "⛪", "🌳", "🏞", "🌅", "☕", "🏠", "⭐"];

  // route: a made-in-the-app route to edit, or nothing for a new one; center: [lat, lon] to start a new map at
  async function editor({ route = null, center = null, onSave }) {
    await load();
    const ov = document.createElement("div");
    ov.className = "overlay show rm-ed-ov";
    ov.innerHTML = `<div class="sheet rm-ed" role="dialog" aria-modal="true" aria-labelledby="rmEdT">
      <div class="chart-head"><h3 id="rmEdT" style="margin:0">${tr(route ? "Edit your route" : "Create a route")}</h3><button class="link" data-close style="font-size:20px" aria-label="${tr("Close")}">×</button></div>
      <div class="rm-ed-top">
        <label>${tr("Name")} <input id="rmName" type="text" maxlength="60" placeholder="${tr("My route")}"></label>
        <div class="rm-ends" role="group" aria-label="${tr("Finish line icon")}">${ENDS.map(e => `<button type="button" data-end="${e}">${e}</button>`).join("")}</div>
      </div>
      <form class="rm-find" id="rmFind"><input type="search" id="rmQ" placeholder="${tr("Find a place: a town, a mountain…")}"><button type="submit">${tr("Find")}</button>
        <button type="button" id="rmGpxBtn" title="${tr("A route saved as a GPX file, from Wikiloc, AllTrails, Komoot or a watch")}">${tr("📂 Import GPX…")}</button><input type="file" id="rmGpx" accept=".gpx,application/gpx+xml" hidden></form>
      <div class="rm-ed-body">
        <div class="rm-ed-map" id="rmMap"></div>
        <div class="rm-ed-side">
          <ol class="rm-stops" id="rmStops"></ol>
          <p class="muted rm-hint" id="rmHint"></p>
        </div>
      </div>
      <div class="rm-ed-foot"><span id="rmTotal" class="muted"></span>
        <button type="button" id="rmUndo">${tr("↶ Undo last stop")}</button>
        <button type="button" class="primary" id="rmSave">${tr("Save route")}</button></div>
    </div>`;
    document.body.append(ov);
    const $e = q => ov.querySelector(q);
    const st = { name: route?.name || "", end: route?.end || "🏁", pts: [] };
    if (route) route.stops.forEach(([name, k], i) => st.pts.push({ ll: route.geo.stops[i], name, line: i ? route.geo.legs[i - 1] : null, km: i ? k - route.stops[i - 1][1] : 0 }));
    $e("#rmName").value = st.name;
    const map = L.map($e("#rmMap"), { zoomSnap: 0.5 });
    baseLayers(map);
    const layer = L.layerGroup().addTo(map);
    if (route) map.fitBounds(L.latLngBounds(route.geo.legs.flat()), { padding: [30, 30] });
    else map.setView(center || [40.2, -3.7], center ? 12 : 6);
    setTimeout(() => map.invalidateSize(), 50);

    let busy = 0;
    const total = () => st.pts.reduce((t, p) => t + (p.km || 0), 0);
    function paint() {
      layer.clearLayers();
      st.pts.forEach((p, i) => {
        if (p.line) { L.polyline(p.line, { color: EDGE, weight: 10, opacity: .75 }).addTo(layer); L.polyline(p.line, { color: p.straight ? "#ff3b30" : colors().walked, weight: 6, dashArray: p.straight ? "6 6" : null }).addTo(layer); }
        L.marker(p.ll, { draggable: true, icon: L.divIcon({ className: "rm-num", html: `<span>${i === st.pts.length - 1 && i ? st.end : i + 1}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }) })
          .bindTooltip(esc(p.name || "…"), { direction: "top", offset: [0, -12] })
          .on("dragend", ev => { const ll = ev.target.getLatLng(); moveStop(i, [+ll.lat.toFixed(5), +ll.lng.toFixed(5)]); })
          .addTo(layer);
      });
      let k = 0;
      $e("#rmStops").innerHTML = st.pts.map((p, i) => { k += p.km || 0; return `<li><input type="text" data-name="${i}" value="${esc(p.name)}" placeholder="${tr("Looking up the name…")}" aria-label="${tr("Stop name")}">
        <span class="muted">${i ? tr(`${k.toFixed(1)} km`) : tr("start")}${p.straight ? " ⚠" : ""}</span><button type="button" class="link" data-rm="${i}" aria-label="${tr("Remove this stop")}" title="${tr("Remove this stop")}">×</button></li>`; }).join("");
      $e("#rmTotal").textContent = st.pts.length > 1 ? tr(`${total().toFixed(1)} km in all`) : "";
      $e("#rmHint").textContent = tr(busy ? "Working out the walking path…" : !st.pts.length ? "Click on the map where your walk starts." : st.pts.length === 1 ? "Now click the next place. Add as many stops as you like." : st.pts.some(p => p.straight) ? "⚠ No walking path was found for a part (or there's no internet), so it's a straight line." : "Click to add more stops. Drag a stop to move it.");
      $e("#rmSave").disabled = busy > 0 || st.pts.length < 2 || total() < 0.1;
      $e("#rmUndo").disabled = !st.pts.length;
      ov.querySelectorAll("[data-end]").forEach(b => b.classList.toggle("on", b.dataset.end === st.end));
    }
    // work out leg i (from stop i-1 to stop i) again
    async function routeLeg(i) {
      const p = st.pts[i]; if (!p) return;
      if (i === 0) { p.line = null; p.km = 0; p.straight = false; return; }
      const ll0 = st.pts[i - 1].ll, ll1 = p.ll;
      busy++; paint();
      const r = await pathBetween(ll0, ll1);
      busy--;
      if (st.pts[i] === p && st.pts[i - 1].ll === ll0 && p.ll === ll1) Object.assign(p, { line: thin(r.line), km: r.km, straight: !!r.straight });
      paint();
    }
    // the same name as the stop before (a big municipality, a long road): add the km so they can be told apart
    async function nameStop(p) {
      if (p.name) return;
      let n = await placeName(p.ll);
      const i = st.pts.indexOf(p), prev = st.pts.slice(0, i).map(x => x.name.replace(/ · km [\d.,]+$/, ""));
      if (i > 0 && i < st.pts.length - 1 && prev.includes(n)) n += " · km " + st.pts.slice(0, i + 1).reduce((t, x) => t + (x.km || 0), 0).toFixed(1).replace(".", window.LANG === "es" ? "," : ".");
      if (!p.name) { p.name = n; paint(); }
    }
    function addStop(ll) { const p = { ll, name: "" }; st.pts.push(p); paint(); routeLeg(st.pts.length - 1); nameStop(p); }
    function moveStop(i, ll) { const p = st.pts[i]; p.ll = ll; p.name = ""; paint(); routeLeg(i); routeLeg(i + 1); nameStop(p); }
    function removeStop(i) {
      // a stop in the middle of a GPX track: join its two parts of the track instead of working out a new path
      const p = st.pts[i], q = st.pts[i + 1];
      if (i > 0 && q && p.gpx && q.gpx && p.line && q.line) {
        Object.assign(q, { line: [...p.line, ...q.line.slice(1)], km: p.km + q.km });
        st.pts.splice(i, 1); paint(); return;
      }
      st.pts.splice(i, 1); if (st.pts[0]) { st.pts[0].line = null; st.pts[0].km = 0; st.pts[0].straight = false; } paint(); if (i > 0 && i < st.pts.length) routeLeg(i); }

    map.on("click", ev => addStop([+ev.latlng.lat.toFixed(5), +ev.latlng.lng.toFixed(5)]));
    const close = () => { map.remove(); ov.remove(); document.removeEventListener("keydown", onKey); };
    const onKey = ev => { if (ev.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    ov.addEventListener("click", ev => {
      if (ev.target === ov || ev.target.closest("[data-close]")) return close();
      const e = ev.target.closest("[data-end]"); if (e) { st.end = e.dataset.end; paint(); return; }
      const rm = ev.target.closest("[data-rm]"); if (rm) removeStop(+rm.dataset.rm);
    });
    ov.addEventListener("input", ev => {
      if (ev.target.id === "rmName") st.name = ev.target.value;
      if (ev.target.dataset.name != null) st.pts[+ev.target.dataset.name].name = ev.target.value;
    });
    $e("#rmUndo").onclick = () => removeStop(st.pts.length - 1);
    $e("#rmFind").onsubmit = async ev => {
      ev.preventDefault();
      const q = $e("#rmQ").value.trim(); if (!q) return;
      try {
        const j = await nominatim("https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodeURIComponent(q));
        if (!j[0]) return toast(tr("Nothing found with that name"));
        map.setView([+j[0].lat, +j[0].lon], 13);
      } catch (err) { toast(tr("The search didn't work. Is there internet?")); }
    };
    // a GPX file: its track becomes the path; stops at its named waypoints, or about every 5 km
    $e("#rmGpxBtn").onclick = () => $e("#rmGpx").click();
    $e("#rmGpx").onchange = async ev => {
      const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
      try {
        const x = new DOMParser().parseFromString(await f.text(), "application/xml");
        const ll = el => [+(+el.getAttribute("lat")).toFixed(5), +(+el.getAttribute("lon")).toFixed(5)];
        let line = [...x.querySelectorAll("trkpt")].map(ll);
        if (line.length < 2) line = [...x.querySelectorAll("rtept")].map(ll);
        line = line.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
        if (line.length < 2) throw new Error(tr("No track found in that file"));
        const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + dist(line[i - 1], line[i]));
        const len = cum[cum.length - 1];
        // where to put the stops: the waypoints (nearest track point), else evenly
        let cuts = [...x.querySelectorAll("wpt")].map(w => {
          const p = ll(w); let best = 0, bd = Infinity;
          line.forEach((q, i) => { const d = dist(p, q); if (d < bd) { bd = d; best = i; } });
          return bd < 0.5 ? { i: best, name: w.querySelector("name")?.textContent.trim() || "" } : null;
        }).filter(Boolean);
        const named = i => cuts.find(c => c.i === i)?.name || "";
        const startName = named(0), endName = named(line.length - 1);
        const type = x.querySelector("trk > type")?.textContent.trim();
        if (type && type.length <= 8 && !/[a-z]/i.test(type)) st.end = type;
        const loop = dist(line[0], line[line.length - 1]) < 0.3;   // a circular walk: stops on the way, or start and end are the same place
        if (!cuts.length) { const n = Math.max(len > 2 && loop ? 3 : 1, Math.min(10, Math.round(len / 5))); for (let j = 1; j < n; j++) cuts.push({ i: cum.findIndex(c => c >= len * j / n), name: "" }); }
        cuts = cuts.filter(c => c.i > 0 && c.i < line.length - 1).sort((a, b) => a.i - b.i).filter((c, j, a) => !j || c.i !== a[j - 1].i);
        const idx = [{ i: 0, name: startName }, ...cuts, { i: line.length - 1, name: endName }];
        st.pts = idx.map((c, j) => j ? { ll: line[c.i], name: c.name, line: thin(line.slice(idx[j - 1].i, c.i + 1)), km: cum[c.i] - cum[idx[j - 1].i], gpx: true } : { ll: line[0], name: c.name, km: 0, gpx: true });
        if (!st.name) { st.name = gpxName(x); $e("#rmName").value = st.name; }
        map.fitBounds(L.latLngBounds(line), { padding: [30, 30] });
        paint();
        for (const p of st.pts) await nameStop(p);
      } catch (err) { toast(err.message || tr("That file couldn't be read")); }
    };
    $e("#rmSave").onclick = async () => {
      let k = 0;
      const stops = st.pts.map((p, i) => [p.name.trim() || tr(i ? "Stop " + (i + 1) : "Start"), +(k += p.km || 0).toFixed(1)]);
      for (let i = 1; i < stops.length; i++) if (stops[i][1] <= stops[i - 1][1]) stops[i][1] = +(stops[i - 1][1] + 0.1).toFixed(1);
      const body = { id: route?.id, name: st.name.trim() || `${stops[0][0]} → ${stops[stops.length - 1][0]}`, end: st.end, stops,
        geo: { stops: st.pts.map(p => p.ll), legs: st.pts.slice(1).map(p => p.line) } };
      $e("#rmSave").disabled = true;
      try {
        const d = await api("POST", "/api/routes", body);
        const saved = route ? d.customRoutes.find(r => r.id === route.id) : d.customRoutes[d.customRoutes.length - 1];
        close(); await onSave?.(d, saved);
      } catch (err) { $e("#rmSave").disabled = false; toast(err.message); }
    };
    paint();
    $e(route ? "#rmName" : "#rmQ").focus();
  }
  // a route as a GPX file: the track, a waypoint for each stop (so the stops come back when it's imported), the finish icon as its type
  function toGpx(route) {
    const x = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const geo = route.geo || GEO[route.id], { P } = pathOf(route, geo);
    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Weight Tracker" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${x(route.name)}</name></metadata>
${route.stops.map(([n], i) => `  <wpt lat="${geo.stops[i][0]}" lon="${geo.stops[i][1]}"><name>${x(n)}</name></wpt>`).join("\n")}
  <trk><name>${x(route.name)}</name><type>${x(route.end || "")}</type><trkseg>
${P.map(p => `    <trkpt lat="${p[0]}" lon="${p[1]}"/>`).join("\n")}
  </trkseg></trk>
</gpx>
`;
  }
  const startOf = id => load().then(() => GEO[id]?.stops[0] || null);
  // the walker says something: a speech bubble over it (empty text takes it away and puts back the km tooltip)
  function say(el, text) {
    const m = maps.get(el); if (!m?.me) return;
    const me = m.me;
    me.unbindTooltip();
    if (!text) { if (m.kmTip) me.bindTooltip(m.kmTip, { direction: "right", offset: [26, -44] }); return; }
    me.bindTooltip(`<span title="${esc(tr("Click me for another one"))}">${esc(text)}</span>`, { permanent: true, direction: "top", offset: [0, -70], className: "rm-tip rm-say" }).openTooltip();
  }
  // n+1 points evenly along a route, each { km, p: [lat, lon] } (for the elevation profile); null without a shape
  async function samples(route, n = 120) {
    await load();
    const geo = route.geo || GEO[route.id]; if (!geo) return null;
    const path = pathOf(route, geo), len = route.stops[route.stops.length - 1][1];
    return Array.from({ length: n + 1 }, (_, i) => ({ km: len * i / n, p: at(path, len * i / n).p }));
  }
  // where each stop is: [[lat, lon]…] (for its postcard); null without a shape
  // the point at route km `km`: [lat, lon] (a postcard between stops looks around it); null without a shape
  const pointAt = (route, km) => load().then(() => { const geo = route.geo || GEO[route.id]; return geo ? at(pathOf(route, geo), km).p : null; });
  const stopCoords = route => load().then(() => (route.geo || GEO[route.id])?.stops || null);
  // for the 3D view (map3d.js): the route's line with its km
  const path = route => load().then(() => { const geo = route.geo || GEO[route.id]; return geo ? pathOf(route, geo) : null; });
  window.ROUTEMAP = { path, at, colors, loadGL, inSpain, IGN_ATTR, EOX_ATTR, geoNow: id => GEO[id] || null, focus, samples, pointAt, stopCoords, draw, say, load, editor, startOf, toGpx, has: id => load().then(() => !!GEO[id]), cut, dist };
})();
