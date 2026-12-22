// 🏔 The route in 3D (2026-12-22, the user asked for a view like Google Maps'): the satellite picture laid over the real shape of
// the land, with the trail, everyone's walker, the stops and the 🎁 presents. Drag to move, right button (or Ctrl) + drag to turn
// and tilt, wheel to zoom; ▶ flies along what you've walked. Drawn by MapLibre GL (already in the app for the world map).
// Heights: the free Terrain Tiles on AWS (terrarium), and the satellite from the IGN (Spain) or EOX (elsewhere), all through
// the app (main.js tile()), which keeps each one, so what was seen shows with no internet.
(() => {
  const n1 = v => (+v || 0).toFixed(1);
  const DEM_ATTR = 'Heights: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles</a> (Mapzen, SRTM, EU-DEM and others)';
  const ll = p => [p[1], p[0]];
  const css = document.createElement("style");
  css.textContent = `
  .m3 { position: fixed; inset: 0; z-index: 2900; background: linear-gradient(#5fa6e6, #dcebf5 45%); }   /* the sky, where the land ends */
  .m3 .m3-map { position: absolute; inset: 0; }   /* .m3 first: maplibre-gl.css says position: relative, which left it 0 high */
  .m3-bar { position: absolute; top: 14px; left: 14px; z-index: 5; display: flex; gap: 8px; flex-wrap: wrap; max-width: calc(100% - 90px); }
  .m3-bar button, .m3-x { background: color-mix(in srgb, var(--surface-1) 88%, transparent); backdrop-filter: blur(8px); box-shadow: 0 6px 18px rgba(0,0,0,.35); font-weight: 700; }
  .m3-x { position: absolute; top: 14px; right: 14px; z-index: 5; }
  .m3 .maplibregl-ctrl-top-right { top: 56px; }
  .m3-tip { position: absolute; left: 50%; bottom: 26px; transform: translateX(-50%); z-index: 5; padding: 6px 14px; border-radius: 99px; background: rgba(0,0,0,.6); color: #fff; font-size: 13px; pointer-events: none; white-space: nowrap; }
  .m3-w { display: flex; flex-direction: column; align-items: center; pointer-events: none; }
  .m3-w b { font-size: 13px; color: #fff; text-shadow: 0 0 4px #000, 0 0 3px #000, 0 1px 2px #000; white-space: nowrap; }
  .m3-w .av { width: 44px; height: 44px; border-radius: 50%; border: 3px solid var(--c); background: #fff; display: grid; place-items: center; overflow: hidden; font-size: 24px; box-shadow: 0 2px 8px rgba(0,0,0,.5); }
  .m3-w .av img { width: 100%; height: 100%; object-fit: cover; }
  .m3-w i { width: 4px; height: calc(22px + var(--row) * 74px); background: var(--c); box-shadow: 0 0 2px #000; }
  .m3-s { display: flex; flex-direction: column; align-items: center; pointer-events: none; }
  .m3-s span { background: rgba(255,255,255,.93); color: #1d2a22; font-size: 11.5px; line-height: 1.2; padding: 2px 7px; border-radius: 7px; white-space: nowrap; text-align: center; }
  .m3-s span b { display: block; } .m3-s i { width: 2px; height: 14px; background: #fff; box-shadow: 0 0 2px #000; }
  .m3-g { width: 34px; height: 34px; border-radius: 50%; background: #fff; border: 3px solid var(--c); display: grid; place-items: center; font-size: 18px; box-shadow: 0 2px 6px rgba(0,0,0,.5); }`;
  document.head.appendChild(css);

  let box = null;
  async function open() {
    if (box) return;
    const R = window.TREADMILL, w = R.where(R.currentId(), R.kmOn(R.currentId())), len = w.len, km = Math.min(w.km, len);
    const path = await ROUTEMAP.path(w.r).catch(() => null);
    if (!path) return toast("This route has no map to show in 3D");
    if (box) return;
    box = document.createElement("div"); box.className = "m3"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "The route in 3D");
    box.innerHTML = `<div class="m3-map"></div><div class="m3-bar"><button type="button" data-m3="us">👥 Us</button><button type="button" data-m3="all">🗺️ Whole route</button>${km > 0.2 ? `<button type="button" data-m3="fly">▶ Fly along my walk</button>` : ""}</div>
      <button type="button" class="m3-x" data-m3="x">✕ Close</button><div class="m3-tip">Drag to move · right button + drag to turn and tilt · wheel to zoom</div>`;
    document.body.append(box);
    const me = box;
    let map = null, raf = 0;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; const b = me.querySelector('[data-m3="fly"]'); if (b) b.textContent = "▶ Fly along my walk"; };
    const close = () => { stop(); document.removeEventListener("keydown", key, true); map?.remove(); me.remove(); if (box === me) box = null; };
    const key = ev => { if (ev.key === "Escape") { ev.stopPropagation(); close(); } };
    document.addEventListener("keydown", key, true);
    me.querySelector(".m3-x").addEventListener("click", close);
    try { await ROUTEMAP.loadGL(); } catch { close(); return toast("The 3D view couldn't load"); }
    if (box !== me) return;

    const pals = (window.COOP?.onRoute?.(w.r) || []).map(p => ({ ...p, km: Math.min(p.km, len) })), gifts = window.GIFTS?.onMap(w.r, w.km) || [];
    const C = ROUTEMAP.colors(), pt = k => ROUTEMAP.at(path, k).p, sat = path.P.every(ROUTEMAP.inSpain) ? "pnoa" : "eox", here = location.origin + "/tiles/";
    const line = (id, pts, color, width) => ({ src: { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: (pts.length > 1 ? pts : [pts[0], pts[0]]).map(ll) } } },
      layer: { id, type: "line", source: id, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": color, "line-width": width } } });
    // the trail as on the flat map: whoever is further on underneath
    const walked = [{ km, color: C.walked }, ...pals].filter(x => x.km > 0).sort((a, b) => b.km - a.km);
    const L = [line("edge", path.P, "#2b2b2b", 9), line("rest", path.P, C.rest, 5), ...walked.map((x, i) => line("w" + i, ROUTEMAP.at(path, x.km).walked, x.color, 6))];
    const goTo = Math.min(len, km + 2), a = pt(km), b = goTo > km + 0.05 ? pt(goTo) : path.P[path.P.length - 1];
    const heading = (p, q) => (Math.atan2((q[1] - p[1]) * Math.cos(p[0] * Math.PI / 180), q[0] - p[0]) * 180 / Math.PI + 360) % 360;
    try {
      map = new maplibregl.Map({ container: me.querySelector(".m3-map"), center: ll(a), zoom: 13.5, pitch: 62, bearing: heading(a, b), maxPitch: 80, attributionControl: { compact: true },
        style: { version: 8, sources: {
          sat: { type: "raster", tiles: [here + sat + "/{z}/{x}/{y}"], tileSize: 256, maxzoom: sat === "pnoa" ? 18 : 14, attribution: sat === "pnoa" ? ROUTEMAP.IGN_ATTR : ROUTEMAP.EOX_ATTR },
          dem: { type: "raster-dem", encoding: "terrarium", tiles: [here + "dem/{z}/{x}/{y}"], tileSize: 256, maxzoom: 14, attribution: DEM_ATTR },
          ...Object.fromEntries(L.map(x => [x.layer.id, x.src])) },
          layers: [{ id: "bg", type: "background", paint: { "background-color": "#5d6f5a" } }, { id: "sat", type: "raster", source: "sat", paint: { "raster-fade-duration": 150 } }, ...L.map(x => x.layer)],
          terrain: { source: "dem", exaggeration: 1.3 },
          sky: { "sky-color": "#6fb1e8", "horizon-color": "#dcebf5", "fog-color": "#dcebf5", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.85 } } });
    } catch (e) { console.warn("3D:", e); close(); return toast("This PC can't show the 3D view"); }
    map.on("error", e => console.warn("3D map:", e?.error?.message || e));   // a picture missing (no internet): the rest still shows
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");

    const pin = (html, cls, p, z, anchor = "bottom") => { const el = document.createElement("div"); el.innerHTML = `<div class="${cls}">${html}</div>`; el.style.zIndex = z; return new maplibregl.Marker({ element: el, anchor, opacityWhenCovered: "0.35" }).setLngLat(ll(p)).addTo(map); };
    w.r.stops.forEach(([name, k], i) => { const p = i === 0 ? path.P[0] : pt(k); pin(`<span><b data-notr>${esc(name)}</b>${k ? n1(k) + " km" : "start"}</span><i></i>`, "m3-s", p, 1); });
    gifts.forEach(g => { const el = pin("🎁", "m3-g", pt(Math.min(g.km, len)), 2, "center").getElement(); el.firstChild.style.setProperty("--c", g.color); el.title = g.title; });
    const S = DATA.settings, near = Math.max(0.15, len * 0.012), done = [];
    let mine = null;
    for (const p of [{ me: true, name: "You", km, color: C.walked, icon: S.walkerIcon || "🚶", photo: S.walkerPhoto || "" }, ...[...pals].sort((x, y) => x.km - y.km)]) {
      const row = done.filter(k => Math.abs(k - p.km) < near).length; done.push(p.km);
      const m = pin(`<b data-notr>${esc(p.name)}</b><span class="av">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(p.icon || "🚶")}</span><i></i>`, "m3-w", pt(p.km), p.me ? 9 : 5);
      const d = m.getElement().firstChild; d.style.setProperty("--c", p.color); d.style.setProperty("--row", row);
      if (p.me) mine = m;
    }

    const box_ = pts => pts.reduce((q, p) => q.extend(ll(p)), new maplibregl.LngLatBounds(ll(pts[0]), ll(pts[0])));
    const view = (what, jump) => {
      stop(); mine.setLngLat(ll(a));
      const all = what === "all", front = Math.max(km, ...pals.map(p => p.km)), next = w.r.stops.find(([, k]) => k > front + 0.05);
      const pts = all ? path.P : [a, ...pals.map(p => pt(p.km)), ...(next && next[1] - front < 6 ? [pt(next[1])] : [])];
      // close together: looking the way you're walking; spread out: from the south, like the flat map, so no mountain hides the trail
      const wide = all || pts.some(p => ROUTEMAP.dist(a, p) > 4);
      map.fitBounds(box_(pts), { padding: { top: 150, bottom: 90, left: 80, right: 80 }, maxZoom: 14.8, pitch: wide ? 50 : 62, bearing: wide ? 0 : heading(a, b), duration: jump ? 0 : 1800 });
    };
    // ▶ from the start to where you are, the camera behind your walker; any drag or wheel stops it
    function fly() {
      if (raf) { stop(); mine.setLngLat(ll(a)); return; }
      me.querySelector('[data-m3="fly"]').textContent = "⏹ Stop";
      const t0 = performance.now(), dur = Math.min(60000, 9000 + km * 2200); let dir = heading(path.P[0], pt(Math.min(len, 1.2))), last = t0, high = null;
      const step = now => {
        const t = Math.min(1, (now - t0) / dur), k = km * (1 - Math.cos(Math.PI * t)) / 2, p = pt(k), to = heading(p, pt(Math.min(len, k + 1.2)));
        if (k + 0.05 < len) dir += (((to - dir) % 360 + 540) % 360 - 180) * Math.min(1, (now - last) / 1600);   // turns gently
        // the camera goes up and down with the land (jumpTo keeps the old height: the walker went off the top of the screen)
        const g = map.terrain?.getElevationForLngLatZoom(new maplibregl.LngLat(p[1], p[0]), 14);
        if (g > 0) high = high == null ? g : high + (g - high) * Math.min(1, (now - last) / 700);
        last = now;
        map.jumpTo({ center: ll(p), zoom: 14.6, pitch: 66, bearing: dir, ...(high != null && { elevation: high }) }); mine.setLngLat(ll(p));
        if (t < 1) raf = requestAnimationFrame(step); else stop();
      };
      raf = requestAnimationFrame(step);
    }
    for (const e of ["mousedown", "wheel", "touchstart"]) map.on(e, () => { if (raf) { stop(); mine.setLngLat(ll(a)); } });
    me.querySelector(".m3-bar").addEventListener("click", ev => { const x = ev.target.closest("[data-m3]")?.dataset.m3; if (x === "fly") fly(); else if (x) view(x); });
    view("us", true);
    setTimeout(() => me.querySelector(".m3-tip")?.remove(), 9000);
    me.map = map;   // for the tests
    me.querySelector('[data-m3="us"]').focus();
  }
  document.addEventListener("click", ev => { if (ev.target.closest("[data-3d]")) { ev.stopPropagation(); open().catch(e => { console.error("3D:", e); toast("The 3D view couldn't open"); }); } }, true);
  window.MAP3D = { open };
})();
