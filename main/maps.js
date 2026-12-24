/* Maps kept on this PC, to see them with no internet.
   Raster tiles come through the app as app://x/tiles/<layer>/<z>/<x>/<y> and are kept in <userData>/maps once fetched:
   - Spain's IGN (CC BY 4.0, free, no key): pnoa satellite, mtn map, base streets
   - EOX Sentinel-2 cloudless 2025 (CC BY-NC-SA 4.0, personal use), the satellite for the rest of the world, to zoom 14
   The world map is OpenFreeMap's OpenStreetMap vector data (style "liberty", drawn by MapLibre GL in the page), through
   app://x/ofm/<path> (ofm() below). Saving a route's map (⬇️) follows OpenFreeMap's terms: at most 3,000 tiles a time,
   4 requests at once, our own User-Agent. OSM's and OpenTopoMap's own tiles are never bulk-downloaded (their rules).
   Shared by everyone on this PC (no personal data). Idea and numbers from K-Fitness. */
const fs = require("fs");
const path = require("path");
const { app } = require("electron");
const ipc = require("./ipc");
const store = require("./store");
const { json } = require("./api");

const UA = `WeightTracker/${app?.getVersion()} (+https://github.com/yogeshdasa-droid/weight-tracker)`;
const RASTER = {
  pnoa: { url: (z, x, y) => ign("pnoa-ma", "OI.OrthoimageCoverage", z, x, y), max: 20 },
  mtn: { url: (z, x, y) => ign("mapa-raster", "MTN", z, x, y), max: 20 },
  base: { url: (z, x, y) => ign("ign-base", "IGNBaseTodo", z, x, y), max: 20 },
  eox: { url: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/${z}/${y}/${x}.jpg`, max: 14 },
  // heights for the 🏔 3D view (map3d.js): Terrain Tiles on AWS Open Data, free, no key; PNGs whose colours are metres
  dem: { url: (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, max: 14, png: true },
};
const ign = (svc, layer, z, x, y) => `https://www.ign.es/wmts/${svc}?layer=${layer}&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix=${z}&TileCol=${x}&TileRow=${y}`;
const tilePath = (l, z, x, y) => l === "ofm" ? path.join(store.DATA_DIR, "maps", "ofm-planet", String(z), String(x), y + ".pbf") : path.join(store.DATA_DIR, "maps", l, String(z), String(x), y + (RASTER[l]?.png ? ".png" : ".jpg"));
const isJpeg = (b) => b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9;
const isPng = (b) => b.length > 60 && b.readUInt32BE(0) === 0x89504e47 && b.subarray(-8, -4).toString("latin1") === "IEND";
async function fetchTile(l, z, x, y) {
  if (l === "ofm") return (await ofmGet(await ofmTileRel(z, x, y))).body;
  const r = await fetch(RASTER[l].url(z, x, y), { signal: AbortSignal.timeout(30000), headers: { "User-Agent": UA } });
  if (r.status === 403 || r.status === 429) throw Object.assign(new Error("The map service said no"), { stop: true });
  if (!r.ok) throw new Error("map " + r.status);
  const b = Buffer.from(await r.arrayBuffer());
  if (!(RASTER[l].png ? isPng : isJpeg)(b)) throw new Error("not a picture");
  const f = tilePath(l, z, x, y);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, b);
  return b;
}
async function tile(p) {
  const [, , l, z, x, y] = p.split("/");
  if (!RASTER[l] || ![z, x, y].every((v) => /^\d{1,7}$/.test(v)) || +z > RASTER[l].max) return json({ error: "not found" }, 404);
  const f = tilePath(l, +z, +x, +y);
  let b = fs.existsSync(f) ? fs.readFileSync(f) : null;
  if (!b) try { b = await fetchTile(l, +z, +x, +y); } catch { return json({ error: "no tile" }, 404); }
  return new Response(b, { headers: { "Content-Type": RASTER[l].png ? "image/png" : "image/jpeg", "Cache-Control": "max-age=604800" } });
}

// OpenFreeMap through the app: its style and TileJSON (with its address swapped for ours), sprites, fonts and tiles.
// Vector tiles are kept without the data's date in the path, so a map saved before a data update still shows offline.
const OFM = "https://tiles.openfreemap.org/", OFM_HERE = "app://local/ofm/";
const ofmFile = (rel) => path.join(store.DATA_DIR, "maps", "ofm", ...rel.split("/"));
const ofmIsJson = (rel) => rel === "styles/liberty" || rel === "planet" || rel.endsWith(".json");
async function ofmGet(rel) {
  if (!/^[A-Za-z0-9_.,@ \-/]+$/.test(rel) || rel.split("/").some((s) => !s || s === "." || s === "..")) throw new Error("not found");
  const t = rel.match(/^planet\/[^/]+\/(\d+)\/(\d+)\/(\d+)\.pbf$/);
  const f = t ? tilePath("ofm", +t[1], +t[2], +t[3]) : ofmFile(rel);
  const type = t || rel.endsWith(".pbf") ? "application/x-protobuf" : rel.endsWith(".png") ? "image/png" : "application/json";
  const have = fs.existsSync(f) ? fs.statSync(f) : null;
  // the style and TileJSON are looked at again once a day (the data's date changes); everything else is kept as it is
  if (have && !(ofmIsJson(rel) && Date.now() - have.mtimeMs > 86400e3)) return { body: fs.readFileSync(f), type };
  try {
    const r = await fetch(OFM + rel.split("/").map(encodeURIComponent).join("/"), { signal: AbortSignal.timeout(30000), headers: { "User-Agent": UA } });
    if (r.status === 403 || r.status === 429) throw Object.assign(new Error("OpenFreeMap said no"), { stop: true });
    if (!r.ok && r.status !== 204) throw new Error("OpenFreeMap " + r.status);
    let body = Buffer.from(r.status === 204 ? new ArrayBuffer(0) : await r.arrayBuffer());
    if (ofmIsJson(rel)) body = Buffer.from(body.toString("utf8").split(OFM).join(OFM_HERE));
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, body);
    return { body, type };
  } catch (err) {
    if (have) return { body: fs.readFileSync(f), type };   // no internet: the copy we have
    throw err;
  }
}
async function ofmTileRel(z, x, y) {
  const tj = JSON.parse((await ofmGet("planet")).body.toString("utf8"));
  const m = String(tj.tiles?.[0] || "").match(/\/ofm\/(planet\/[^/]+)\//);
  if (!m) throw new Error("no tiles");
  return `${m[1]}/${z}/${x}/${y}.pbf`;
}
async function ofm(p) {
  try { const { body, type } = await ofmGet(p.slice(5)); return new Response(body, { headers: { "Content-Type": type, "Cache-Control": "max-age=86400" } }); }
  catch { return json({ error: "no map" }, 404); }
}
// what the world map needs besides its tiles: style, TileJSON, sprites and the fonts' common letters
async function ofmExtras() {
  const st = JSON.parse((await ofmGet("styles/liberty")).body.toString("utf8"));
  await ofmGet("planet");
  const rel = (u) => String(u).replace(OFM_HERE, "");
  for (const sp of [].concat(st.sprite || []).map((s) => rel(s.url || s))) for (const ext of [".json", ".png", "@2x.json", "@2x.png"]) await ofmGet(sp + ext).catch(() => {});
  const fonts = new Set(); for (const l of st.layers || []) { const f = l.layout?.["text-font"]; if (Array.isArray(f)) f.flat(9).forEach((x) => typeof x === "string" && /^[A-Za-z ]+$/.test(x) && fonts.add(x)); }
  for (const font of fonts) for (const range of ["0-255", "256-511", "8192-8447"]) await ofmGet(rel(st.glyphs).replace("{fontstack}", font).replace("{range}", range)).catch(() => {});
}

// the tiles for a route: the whole box with little detail, and close up only a strip each side of the path
// (as K-Fitness does: km each side per zoom level; 16 only for short routes); up to the layer's own last zoom
function routeTiles(pts, maxZ = 16) {
  const xy = (la, lo, z) => [(lo + 180) / 360 * 2 ** z, (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * 2 ** z];
  const set = new Set(), add = (z, x, y) => set.add(z + "/" + x + "/" + y);
  const la = pts.map((p) => p[0]), lo = pts.map((p) => p[1]);
  const n = Math.max(...la), s = Math.min(...la), w = Math.min(...lo), e = Math.max(...lo);
  for (let z = 7; z <= 12; z++) {
    const [x0, y0] = xy(n, w, z), [x1, y1] = xy(s, e, z);
    for (let x = Math.floor(x0); x <= Math.floor(x1); x++) for (let y = Math.floor(y0); y <= Math.floor(y1); y++) add(z, x, y);
    if (x1 - x0 > 9) break;
  }
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], (pts[i][1] - pts[i - 1][1]) * Math.cos(pts[i][0] * Math.PI / 180)) * 111.2;
  const STRIP = { 11: 20, 12: 10, 13: 6, 14: 4, 15: 2, 16: 1 };
  for (const [zs, km] of Object.entries(STRIP)) {
    const z = +zs; if (z > maxZ || (z === 16 && len > 120)) continue;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = xy(...pts[i - 1], z), [bx, by] = xy(...pts[i], z);
      const m = km * 1000 / (40075017 * Math.cos(pts[i][0] * Math.PI / 180) / 2 ** z);
      const steps = Math.floor(Math.max(Math.abs(ax - bx), Math.abs(ay - by)) * 4) + 1;
      for (let k = 0; k < steps; k++) {
        const x = ax + (bx - ax) * k / steps, y = ay + (by - ay) * k / steps;
        for (let i2 = Math.floor(x - m); i2 <= Math.floor(x + m); i2++) for (let j = Math.floor(y - m); j <= Math.floor(y + m); j++) add(z, i2, j);
      }
    }
  }
  return [...set].map((t) => t.split("/").map(Number));
}
const SAVE_LAYERS = new Set(["pnoa", "mtn", "base", "eox", "ofm"]);
function tilesFor(layer, pts) {
  let all = routeTiles(pts.slice(0, 20000).map((p) => [+p[0], +p[1]]), layer === "ofm" || layer === "eox" ? 14 : 16);
  // OpenFreeMap: at most 3,000 tiles a download; a long route loses its closest zooms first
  if (layer === "ofm") for (let z = 14; all.length > 3000 && z > 10; z--) all = all.filter((t) => t[0] < z);
  return all;
}
let job = null;

function register() {
  ipc.handle("maps-count", (_me, { layer, pts }) => {
    if (!SAVE_LAYERS.has(layer) || !Array.isArray(pts) || pts.length < 2) throw new Error("no route");
    const all = tilesFor(layer, pts);
    const have = all.filter(([z, x, y]) => fs.existsSync(tilePath(layer, z, x, y))).length;
    return { total: all.length, have, busy: !!job };
  });
  ipc.handle("maps-save", async (_me, { layer, pts }) => {
    if (!SAVE_LAYERS.has(layer) || !Array.isArray(pts) || pts.length < 2) throw new Error("no route");
    if (job) return { busy: true };
    const todo = tilesFor(layer, pts).filter(([z, x, y]) => !fs.existsSync(tilePath(layer, z, x, y)));
    job = { stop: false };
    let done = 0, bad = 0, i = 0, said = 0;
    const say = (end) => ipc.send("maps-progress", { layer, done, bad, total: todo.length, end: !!end });
    try {
      if (layer === "ofm") await ofmExtras();
      await Promise.all(Array.from({ length: layer === "ofm" ? 4 : 3 }, async () => {      // a few at a time, kind to the services
        while (i < todo.length && !job.stop) {
          const t = todo[i++];
          try { await fetchTile(layer, ...t); } catch (err) { bad++; if (err.stop || bad > 300) job.stop = true; }
          done++;
          if (Date.now() - said > 700) { said = Date.now(); say(); }
        }
      }));
    } finally { const stopped = job.stop; job = null; say(true); if (stopped && done < todo.length) return { done, bad, total: todo.length, stopped: true }; }
    return { done, bad, total: todo.length };
  });
  ipc.handle("maps-stop", () => { if (job) job.stop = true; });
}

module.exports = { register, tile, ofm, routeTiles, tilesFor };
