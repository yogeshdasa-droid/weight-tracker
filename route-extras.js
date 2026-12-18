// More for the route: 📮 postcards from the stops, ⛰️ the elevation profile, and 📸 a progress card to send.
// - Postcards: at every stop and about every 10 km between stops far apart (marks), when reached (or clicked): a photo and
//   a few lines from Wikipedia (for a stop, its page found near the stop's
//   place on the map, in the app's language first); kept in localStorage, so each one is fetched once.
// - Elevation: heights along the route from Open-Meteo's free elevation service (Copernicus DEM, no key), fetched once
//   per route and kept in localStorage; climbs feed the climbing badges (EXTRAS.climbed()).
// - Progress card: a picture (1080×1350) drawn on a canvas, copied to the clipboard for WhatsApp, or saved as a PNG.
// Uses helpers from index.html: DATA, esc, toast, trendSeries; and TREADMILL, ROUTEMAP, COOP, WALK.
(() => {
  const tr = s => window.tr ? window.tr(s) : s;
  const ES = () => window.LANG === "es";
  const nf = (v, d = 0) => (+v || 0).toLocaleString(ES() ? "es-ES" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  const iso = d => d.toLocaleDateString("en-CA");
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.codePointAt(0)) | 0; return (h >>> 0).toString(36); };
  // a made-in-the-app route can be edited: its cached data goes with its shape
  const keyOf = r => r.id + (r.custom ? "-" + hash(JSON.stringify(r.geo?.stops || r.stops)) : "");

  /* ================= ⛰️ elevation ================= */
  // the built-in routes: heights and villages from relieve.json (made by K-Fitness from the IGN's official Camino
  // tracks and heights, CC BY 4.0, and GeoNames villages, CC BY 4.0), km as on the signs. Routes made in the app: Open-Meteo.
  let REL = null;
  const relief = () => REL ||= fetch("relieve.json").then(x => x.ok ? x.json() : {}).catch(() => ({}));
  const elevKey = r => "elev:" + keyOf(r) + (r.custom ? "" : "-ign");
  const pending = new Map();
  function elevation(r) {
    const k = elevKey(r), have = get(k);
    if (have) return Promise.resolve(have);
    if (pending.has(k)) return pending.get(k);
    const job = (async () => {
      const H = r.custom ? r.heights : (await relief())[r.id]?.heights;   // a route shared with you: its maker's heights
      if (H?.length) { const prof = { km: H.map(h => h[0]), ele: H.map(h => Math.round(h[1])) }; put(k, prof); return prof; }
      const S = await window.ROUTEMAP?.samples(r, 150);
      if (!S) return null;
      const ele = [];
      for (let i = 0; i < S.length; i += 100) {
        const part = S.slice(i, i + 100);
        const url = `https://api.open-meteo.com/v1/elevation?latitude=${part.map(x => x.p[0].toFixed(5)).join(",")}&longitude=${part.map(x => x.p[1].toFixed(5)).join(",")}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("elevation " + res.status);
        ele.push(...(await res.json()).elevation);
      }
      const prof = { km: S.map(x => +x.km.toFixed(3)), ele: ele.map(e => Math.round(e)) };
      put(k, prof);
      return prof;
    })().finally(() => pending.delete(k));
    pending.set(k, job);
    return job;
  }
  // metres up and down until km `upTo` (rises and dips under 5 m don't count: map heights wobble a little)
  function stats(prof, upTo = Infinity) {
    let up = 0, down = 0, base = prof.ele[0], max = -1e9, maxKm = 0, min = 1e9;
    for (let i = 0; i < prof.km.length && prof.km[i] <= upTo + 1e-9; i++) {
      const e = prof.ele[i], d = e - base;
      if (d >= 5) { up += d; base = e; } else if (d <= -5) { down -= d; base = e; }
      if (e > max) { max = e; maxKm = prof.km[i]; } if (e < min) min = e;
    }
    return { up, down, max, maxKm, min };
  }
  // all the metres climbed so far, on every route whose profile is known (for the badges)
  function climbed() {
    const R = window.TREADMILL; if (!R) return 0;
    return R.ROUTES.reduce((t, r) => { const p = get(elevKey(r)); return t + (p ? stats(p, Math.min(R.kmOn(r.id), R.routeLen(r))).up : 0); }, 0);
  }
  // the profile under the route: walked part coloured, you on it, the stops as ticks
  async function drawElevation(box, w, icon, pals = [], photo = "") {
    if (!box) return;
    let prof;
    try { prof = await elevation(w.r); } catch { box.innerHTML = ""; return; }
    if (!prof || !box.isConnected) { box.innerHTML = ""; return; }
    const all = stats(prof), done = stats(prof, w.km), W = 1000, H = 110, pad = 6;
    const lo = Math.max(0, all.min - 30), hi = Math.max(all.max + 30, lo + 100);
    const X = k => pad + (k / w.len) * (W - 2 * pad), Y = e => H - 18 - (e - lo) / (hi - lo) * (H - 34);
    const line = prof.km.map((k, i) => `${X(k).toFixed(1)},${Y(prof.ele[i]).toFixed(1)}`);
    const iw = prof.km.findIndex(k => k > w.km), cut = iw < 0 ? line.length : Math.max(1, iw);
    const eNow = prof.ele[Math.min(prof.ele.length - 1, Math.max(0, cut - 1))];
    const area = pts => `M${pts[0].split(",")[0]},${H - 18} L${pts.join(" L")} L${pts[pts.length - 1].split(",")[0]},${H - 18} Z`;
    box.innerHTML = `<div class="el-head"><b>⛰️ <span>Elevation</span></b>
        <span class="muted"><span>${nf(done.up)} m climbed of ${nf(all.up)} m</span> · <span>${nf(all.down)} m down in all</span> · <span>highest point ${nf(all.max)} m</span></span></div>
      <div class="el-plot"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="display:block;width:100%;height:${H}px" role="img" aria-label="${esc(tr("Elevation profile"))}">
        <path d="${area(line)}" fill="var(--grid)" opacity=".7"/>
        ${cut > 1 ? `<path d="${area(line.slice(0, cut))}" fill="color-mix(in srgb, var(--series-2) 45%, transparent)"/>` : ""}
        <polyline points="${line.join(" ")}" fill="none" stroke="var(--text-secondary)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
        ${w.r.stops.map(([, k]) => `<line x1="${X(k)}" x2="${X(k)}" y1="${H - 18}" y2="${H - 12}" stroke="var(--text-secondary)" vector-effect="non-scaling-stroke"/>`).join("")}
        <line x1="${X(w.km)}" x2="${X(w.km)}" y1="4" y2="${H - 18}" stroke="var(--series-2)" stroke-width="2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>
      </svg>${(() => {
        // everyone on the profile at their km (the user liked K-Fitness's terrain view): you, and the people you walk with
        const eleAt = k => { const i = prof.km.findIndex(x => x >= k); if (i <= 0) return prof.ele[Math.max(0, i)]; if (i < 0) return prof.ele[prof.ele.length - 1];
          const a = prof.km[i - 1], b = prof.km[i], t = b > a ? (k - a) / (b - a) : 0; return prof.ele[i - 1] + (prof.ele[i] - prof.ele[i - 1]) * t; };
        const ava = (k, html, color, title) => `<span class="el-ava" title="${esc(title)}" style="left:${X(Math.min(k, w.len)) / W * 100}%;top:${Y(eleAt(Math.min(k, w.len))) + 30}px;border-color:${color}">${html}</span>`;
        const peak = `<span class="el-peak" style="left:${X(all.maxKm) / W * 100}%;top:${Y(all.max) + 30}px">▲ ${nf(all.max)} m</span>`;
        return peak + pals.map(p => ava(p.km, p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(p.icon || "🚶"), p.color, `${p.name} · ${nf(p.km, 1)} km`)).join("")
          + ava(w.km, photo && w.km < w.len ? `<img src="${esc(photo)}" alt="">` : esc(icon), "var(--series-2)", tr("You"));
      })()}</div>
      <div class="el-axis muted"><span>${nf(lo)} m</span><span class="el-me" style="left:${X(w.km) / W * 100}%">${esc(icon)} <span>${nf(eNow)} m</span></span><span>${nf(w.len, 1)} km</span></div>`;
  }

  /* ================= 📮 postcards ================= */
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  // Wikimedia asks apps to say who they are (browsers can't set User-Agent, so Api-User-Agent)
  const WH = { headers: { "Api-User-Agent": "WeightTracker/1 (https://github.com/yogeshdasa-droid/weight-tracker)" } };
  // a page around [la, lo] for a postcard. With a stop's name: the page named like it first; then (or for a point between
  // stops) the nearest places. Pages and photos already on this route's other postcards are skipped (`used`), so stops
  // all in one town don't all bring the town: the next brings its castle, its spa, a church…
  async function wiki(lang, name, [la, lo], used, skipNames = new Set()) {
    const base = `https://${lang}.wikipedia.org`;
    const g = await fetch(`${base}/w/api.php?action=query&list=geosearch&gscoord=${la}|${lo}&gsradius=10000&gslimit=30&format=json&origin=*`, WH).then(r => r.json());
    const near = (g?.query?.geosearch || []).filter(p => !used.titles.has(norm(p.title))), n = name ? norm(name) : "";
    const named = !n ? [] : [...near.filter(p => norm(p.title) === n || norm(p.title.split(",")[0]) === n),
      ...near.filter(p => (norm(p.title).includes(n) || n.includes(norm(p.title.split(" (")[0]))) && norm(p.title).length > 3)];
    const close = near.filter(p => (!n || p.dist < 3000) && !skipNames.has(norm(p.title.split(/[,(]/)[0])));
    const tried = new Set();
    for (const p of [...named, ...close]) {
      if (tried.has(p.title) || tried.size >= 5) continue;
      tried.add(p.title);
      const s = await fetch(`${base}/api/rest_v1/page/summary/${encodeURIComponent(p.title.replace(/ /g, "_"))}`, WH).then(r => r.ok ? r.json() : null);
      if (!s?.extract || s.type === "disambiguation" || used.titles.has(norm(s.title))) continue;
      const sentences = s.extract.match(/[^.!?]+[.!?]+(\s|$)/g) || [s.extract];
      let text = ""; for (const x of sentences) { if (text && (text + x).length > 340) break; text += x; }
      const img = photo(s);
      return { title: s.title, text: text.trim(), img: img && !used.imgs.has(img) ? img : null, url: s.content_urls?.desktop?.page, lang, near: Math.round(p.dist) };
    }
    return null;
  }
  // a photo, not a drawing (Spanish village pages often lead with the flag or coat of arms, an .svg)
  const photo = s => [s.originalimage?.width <= 1280 ? s.originalimage.source : null, s.thumbnail?.source].find(u => u && !/\.svg/i.test(u)) || null;
  // where postcards come from: every stop (but the start), and between stops far apart a point about every 10 km
  // (so a long stretch still brings news): [{ km, stop }] for stops, [{ km }] for the points between
  function marks(r) {
    const S = r.stops, M = [];
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1][1], b = S[i][1], n = Math.max(0, Math.round((b - a) / 10) - 1);
      for (let j = 1; j <= n; j++) M.push({ km: +(a + (b - a) * j / (n + 1)).toFixed(2) });
      M.push({ km: b, stop: i });
    }
    return M;
  }
  // pc2: postcards that never repeat a page or photo on the same route (pc: was before that)
  const markKey = (r, m) => `pc2:${window.LANG}:${keyOf(r)}:${m.stop ?? "k" + m.km}`;
  async function postcardOf(r, m) {
    const k = markKey(r, m), have = get(k);
    if (have && !(have.retry && Date.now() - have.retry > 864e5)) return have;
    // the earlier postcards of this route first, so this one knows which pages and photos they took
    const M = marks(r), idx = M.findIndex(x => x.km === m.km && x.stop === m.stop), used = { titles: new Set(), imgs: new Set() };
    for (const e of M.slice(0, Math.max(0, idx))) { const c = await postcardOf(r, e); if (c?.title) used.titles.add(norm(c.title)); if (c?.img) used.imgs.add(c.img); }
    const langs = ES() ? ["es", "en"] : ["en", "es"], other = l => l === langs[0] ? langs[1] : langs[0];
    // between stops: the nearest village on the way (within 3 km), else the nearest page around the point
    const place = m.stop != null ? null : ((r.custom ? r.places : (await relief())[r.id]?.places) || []).filter(p => Math.abs(p[1] - m.km) <= 3).sort((a, b) => Math.abs(a[1] - m.km) - Math.abs(b[1] - m.km))[0];
    const name = m.stop != null ? r.stops[m.stop][0] : place ? place[0] : null;
    const at = m.stop != null ? (await window.ROUTEMAP?.stopCoords(r))?.[m.stop] : await window.ROUTEMAP?.pointAt(r, place ? place[1] : m.km);
    if (!at) return null;
    const skipNames = name ? new Set() : new Set(r.stops.map(s => norm(s[0])));   // between stops: not a stop's own page
    let card = null;
    for (const lang of langs) { try { card = await wiki(lang, name, at, used, skipNames); } catch {} if (card) break; }
    if (card && !card.img) { try { const o = await wiki(other(card.lang), card.title, at, { titles: new Set(), imgs: used.imgs }); if (o?.img) card.img = o.img; } catch {} }
    card = card || { title: name || "", text: "", img: null, url: null };
    if (card.lang !== langs[0]) card.retry = Date.now();   // not in the app's language (or nothing): look again tomorrow
    put(k, card);
    return card;
  }
  // the postcards earned on a route: indexes into marks(r)
  const reached = r => { const km = window.TREADMILL.kmOn(r.id) + 1e-9; return marks(r).map((m, i) => m.km <= km ? i : -1).filter(i => i >= 0); };
  // the last postcard earned between two positions (the one to show after a walk), or -1
  const newMark = (r, from, to) => { let n = -1; marks(r).forEach((m, i) => { if (m.km > from + 1e-9 && m.km <= to + 1e-9) n = i; }); return n; };
  const openStop = (r, stop) => openPostcard(r, marks(r).findIndex(m => m.stop === stop));

  const dlg = document.createElement("div");
  dlg.className = "overlay"; dlg.id = "pcDlg";
  document.body.append(dlg);
  let cur = null;   // { r, list: indexes into marks(r), pos }
  async function openPostcard(r, i) {
    if (i < 0) return;
    const list = reached(r); if (!list.includes(i)) list.push(i); list.sort((a, b) => a - b);
    cur = { r, list, pos: list.indexOf(i) };
    await show();
  }
  async function show() {
    const { r, list, pos } = cur, i = list[pos], m = marks(r)[i], km = m.km;
    let name = m.stop != null ? r.stops[m.stop][0] : get(markKey(r, m))?.title || "…";
    const frame = body => `<div class="sheet pc-sheet" role="dialog" aria-modal="true" aria-label="${esc(tr("Postcard"))}">
      <div class="chart-head"><h3 style="margin:0">📮 <span>Postcard</span> <span class="muted" style="font-weight:400">${pos + 1} / ${list.length}</span></h3><button class="link" data-close style="font-size:20px" aria-label="${esc(tr("Close"))}">×</button></div>${body}
      <div class="pc-nav"><button type="button" data-pc="-1" ${pos ? "" : "disabled"}>◀ <span>Previous</span></button><button type="button" data-pc="1" ${pos < list.length - 1 ? "" : "disabled"}><span>Next</span> ▶</button></div></div>`;
    dlg.innerHTML = frame(`<div class="pc-card"><div class="pc-photo pc-wait">📮</div><div class="pc-txt"><div class="pc-stamp" aria-hidden="true">${esc(r.end)}</div><h2 data-notr>${esc(name)}</h2><p class="muted">…</p></div></div>`);
    dlg.classList.add("show");
    let c = null;
    try { c = await postcardOf(r, m); } catch {}
    if (cur?.list[cur.pos] !== i) return;   // moved on meanwhile
    // a stop whose postcard is about something there (its castle, its spa…): that, with the stop's name under it
    const stopName = m.stop != null ? name : null;
    if (m.stop == null) name = c?.title || tr("On the way");
    else if (c?.title && !norm(c.title).startsWith(norm(stopName))) name = c.title;
    dlg.innerHTML = frame(`<div class="pc-card">
        ${c?.img ? `<img class="pc-photo" src="${esc(c.img)}" alt="${esc(name)}">` : `<div class="pc-photo pc-wait" aria-hidden="true">${esc(r.end)}</div>`}
        <div class="pc-txt"><div class="pc-stamp" aria-hidden="true">${esc(r.end)}</div>
          <div class="muted" style="font-size:12.5px"><span data-notr>${esc(r.name)}</span> · <span>${nf(km, 1)} km</span>${stopName && name !== stopName ? ` · 📍 <span data-notr>${esc(stopName)}</span>` : ""}</div>
          <h2 data-notr>${stopName && name === stopName ? "📍" : "📮"} ${esc(name)}</h2>
          ${c?.text ? `<p data-notr>${esc(c.text)}</p>` : `<p class="muted">${navigator.onLine ? "No story found for this place yet. You were here!" : "No internet: the postcard comes when you're back online."}</p>`}
          ${c?.url ? `<p class="pc-src muted"><a href="${esc(c.url)}" target="_blank">Read more on Wikipedia</a> · <span>Text and photo: Wikipedia (CC BY-SA)</span></p>` : ""}</div></div>`);
    if (!c?.text && !navigator.onLine) localStorage.removeItem(markKey(r, m));
  }
  dlg.addEventListener("click", ev => {
    const b = ev.target.closest("[data-pc]");
    if (b && cur) { cur.pos = Math.max(0, Math.min(cur.list.length - 1, cur.pos + +b.dataset.pc)); show(); return; }
    if (ev.target === dlg || ev.target.closest("[data-close]")) { dlg.classList.remove("show"); cur = null; }
  });
  document.addEventListener("keydown", ev => {
    if (!dlg.classList.contains("show")) return;
    if (ev.key === "Escape") { dlg.classList.remove("show"); cur = null; }
    if ((ev.key === "ArrowRight" || ev.key === "ArrowLeft") && cur) { cur.pos = Math.max(0, Math.min(cur.list.length - 1, cur.pos + (ev.key === "ArrowRight" ? 1 : -1))); show(); }
  });
  // how many postcards there are across all routes (for the badges)
  const postcards = () => { const R = window.TREADMILL; return R ? R.ROUTES.reduce((t, r) => t + reached(r).length, 0) : 0; };

  /* ================= 📸 progress card ================= */
  const pdlg = document.createElement("div");
  pdlg.className = "overlay"; pdlg.id = "cardDlg";
  document.body.append(pdlg);
  async function drawCard(withKg) {
    const R = window.TREADMILL, S = DATA.settings, id = R.currentId(), w = R.where(id, R.kmOn(id));
    const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), F = (px, wt = 600) => `${wt} ${px}px "Segoe UI", "Segoe UI Emoji", system-ui, sans-serif`;
    const icon = S.walkerIcon || "🚶", name = (S.name || "").trim().split(/\s+/)[0];
    // background: a warm sky
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#ffe7c2"); bg.addColorStop(1, "#ffd1dc");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = "#3b2a20"; g.textBaseline = "alphabetic";
    g.font = F(64, 800); g.fillText(tr(name ? `${name}'s progress` : "My progress"), 70, 130);
    g.font = F(34, 400); g.fillStyle = "#6b5040";
    g.fillText(new Date().toLocaleDateString(ES() ? "es-ES" : "en-GB", { day: "numeric", month: "long", year: "numeric" }), 70, 185);
    g.font = F(120, 400); g.fillText(icon, W - 210, 170);
    // the route: its shape (when known), walked part in orange
    const box = { x: 70, y: 230, w: W - 140, h: 470 };
    g.fillStyle = "rgba(255,255,255,.75)"; round(g, box.x, box.y, box.w, box.h, 36); g.fill();
    let pts = null; try { pts = await window.ROUTEMAP?.samples(w.r, 200); } catch {}
    if (pts) {
      const la = pts.map(p => p.p[0]), lo = pts.map(p => p.p[1]), k = Math.cos(la[0] * Math.PI / 180);
      const minX = Math.min(...lo) * k, maxX = Math.max(...lo) * k, minY = Math.min(...la), maxY = Math.max(...la);
      const sc = Math.min((box.w - 120) / (maxX - minX || 1), (box.h - 170) / (maxY - minY || 1));
      const ox = box.x + (box.w - (maxX - minX) * sc) / 2, oy = box.y + 50 + (box.h - 170 - (maxY - minY) * sc) / 2;
      const P = pts.map(p => [ox + (p.p[1] * k - minX) * sc, oy + (maxY - p.p[0]) * sc]);
      const path = (arr, col, wd) => { g.beginPath(); arr.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = col; g.lineWidth = wd; g.lineCap = g.lineJoin = "round"; g.stroke(); };
      const cutAt = Math.max(1, pts.findIndex(p => p.km > w.km)) || P.length;
      path(P, "#2b2b2b", 20); path(P, "#ffd60a", 12);
      const walked = pts.findIndex(p => p.km > w.km) < 0 ? P : P.slice(0, cutAt);
      if (w.km > 0) { path(walked, "#2b2b2b", 22); path(walked, "#ff6a00", 14); }
      const [mx, my] = walked[walked.length - 1];
      g.fillStyle = "#fff"; g.beginPath(); g.arc(mx, my, 40, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = "#2b2b2b"; g.stroke();
      g.font = F(46, 400); g.textAlign = "center"; g.fillStyle = "#000"; g.fillText(w.done ? "🏅" : icon, mx, my + 16); g.textAlign = "left";
    } else { g.font = F(140, 400); g.textAlign = "center"; g.fillText(w.r.end, W / 2, box.y + 230); g.textAlign = "left"; }
    g.fillStyle = "#3b2a20"; g.font = F(44, 700); fit(g, `${w.r.end} ${w.r.name}`, box.x + 40, box.y + box.h - 80, box.w - 80);
    // progress bar
    const bx = box.x + 40, by = box.y + box.h - 52, bw = box.w - 80;
    g.fillStyle = "#e8d9cc"; round(g, bx, by, bw, 22, 11); g.fill();
    g.fillStyle = w.done ? "#2f9e44" : "#ff6a00"; round(g, bx, by, Math.max(22, bw * Math.min(1, w.km / w.len)), 22, 11); g.fill();
    g.fillStyle = "#6b5040"; g.font = F(32, 500);
    g.fillText(w.done ? tr("Route complete!") : tr(`${nf(w.km, 1)} of ${nf(w.len, 1)} km`) + (w.next ? " · " + tr(`next: ${w.next[0]}`) : ""), 70, box.y + box.h + 60);
    // numbers
    const A = WALK.activity(DATA), now = new Date(), monday = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7));
    const week = A.filter(a => a.date >= monday).reduce((t, a) => t + (a.steps || 0), 0);
    const kmAll = R.ROUTES.reduce((t, r) => t + Math.min(R.kmOn(r.id), R.routeLen(r)), 0);
    const tiles = [["👟", nf(week), tr("steps this week")], ["🗺️", nf(kmAll, 1) + " km", tr("on routes")], ["🏆", nf((DATA.achievements || []).length), tr("badges")]];
    const T = typeof trendSeries === "function" ? trendSeries() : [], lost = S.startWeight && T.length ? S.startWeight - T[T.length - 1].v : 0;
    if (withKg && lost > 0) tiles.push(["⚖️", "−" + nf(lost, 1) + " kg", tr("since the start")]);
    else tiles.push(["📮", nf(postcards()), tr("postcards")]);
    const ty = box.y + box.h + 110, tw = (W - 140 - 30) / 2, th = 200;
    tiles.forEach(([ic, v, label], i) => {
      const x = 70 + (i % 2) * (tw + 30), y = ty + Math.floor(i / 2) * (th + 26);
      g.fillStyle = "rgba(255,255,255,.75)"; round(g, x, y, tw, th, 28); g.fill();
      g.font = F(56, 400); g.fillStyle = "#000"; g.fillText(ic, x + 30, y + 82);
      g.fillStyle = "#3b2a20"; g.font = F(58, 800); fit(g, v, x + 110, y + 84, tw - 130);
      g.fillStyle = "#6b5040"; g.font = F(30, 500); fit(g, label, x + 32, y + 150, tw - 60);
    });
    g.fillStyle = "#8a6a55"; g.font = F(26, 500); g.textAlign = "center"; g.fillText("Weight Tracker", W / 2, H - 34); g.textAlign = "left";
    return c.toDataURL("image/png");
  }
  function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fit(g, text, x, y, max) { const f = g.font; let px = +f.match(/(\d+)px/)[1]; while (g.measureText(text).width > max && px > 18) { px -= 2; g.font = f.replace(/\d+px/, px + "px"); } g.fillText(text, x, y); g.font = f; }
  let cardUrl = null;
  async function openCard() {
    const withKg = localStorage.getItem("cardKg") === "1";
    pdlg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" style="max-width:520px"><div class="chart-head"><h3 style="margin:0">📸 Progress card</h3><button class="link" data-close style="font-size:20px" aria-label="${esc(tr("Close"))}">×</button></div>
      <div class="card-prev"><span class="muted">…</span></div>
      <label class="check" style="margin:10px 0"><input type="checkbox" id="cardKg" ${withKg ? "checked" : ""}> Show the kilos I've lost</label>
      <div class="row"><button type="button" class="primary" data-card="copy">📋 Copy for WhatsApp</button><button type="button" data-card="save">💾 Save as a picture…</button></div>
      <p class="hint">Copy, then paste it into a WhatsApp chat with Ctrl+V.</p></div>`;
    pdlg.classList.add("show");
    await redraw();
  }
  async function redraw() {
    const prev = pdlg.querySelector(".card-prev"); if (!prev) return;
    try { cardUrl = await drawCard(pdlg.querySelector("#cardKg")?.checked); prev.innerHTML = `<img src="${cardUrl}" alt="${esc(tr("Progress card"))}">`; }
    catch (e) { prev.textContent = e.message; }
  }
  pdlg.addEventListener("change", ev => { if (ev.target.id === "cardKg") { localStorage.setItem("cardKg", ev.target.checked ? "1" : "0"); redraw(); } });
  pdlg.addEventListener("click", async ev => {
    if (ev.target === pdlg || ev.target.closest("[data-close]")) { pdlg.classList.remove("show"); return; }
    const b = ev.target.closest("[data-card]"); if (!b || !cardUrl) return;
    b.disabled = true;
    try {
      if (b.dataset.card === "copy") { const blob = await (await fetch(cardUrl)).blob(); await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); toast("Picture copied: paste it into WhatsApp with Ctrl+V", 5000); }
      else { const r = await window.desktop.saveImage({ dataUrl: cardUrl, name: tr("My progress") + " " + iso(new Date()), title: tr("Save as a picture…") }); if (r.ok) toast("Picture saved"); }
    } catch (e) { toast(e.message); } finally { b.disabled = false; }
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && pdlg.classList.contains("show")) pdlg.classList.remove("show"); });

  // the elevation of every route already started, fetched quietly in the background (for the climbing badges)
  async function warm() {
    const R = window.TREADMILL; if (!R || !navigator.onLine) return;
    let got = false;
    for (const r of R.ROUTES) if (R.kmOn(r.id) > 0 && !get(elevKey(r))) { try { got = !!(await elevation(r)) || got; } catch { return; } }
    if (got) window.checkAchievements?.();
  }
  setTimeout(warm, 20000);
  setInterval(warm, 6 * 3600e3);

  // the height at a km of the route, from the cached profile (null until it's been fetched)
  function heightAt(r, km) {
    const p = get(elevKey(r)); if (!p?.km?.length) return null;
    let i = p.km.findIndex(k => k >= km); if (i < 0) return p.ele[p.ele.length - 1]; if (i === 0) return p.ele[0];
    const a = p.km[i - 1], b = p.km[i], t = b > a ? (km - a) / (b - a) : 0;
    return Math.round(p.ele[i - 1] + (p.ele[i] - p.ele[i - 1]) * t);
  }
  window.EXTRAS = { profile: r => get(elevKey(r)), heightAt, drawElevation, elevation, stats, climbed, openPostcard, openStop, postcardOf, marks, reached, newMark, postcards, openCard, drawCard };
})();
