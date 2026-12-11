// Builds routes-geo.json: map coordinates for the virtual routes in treadmill.js.
// For each stop: a place found with Nominatim (OpenStreetMap search); between stops: the walking path
// from the OSRM foot router (routing.openstreetmap.de). Run with: node tools/make_routes.js
// Results are cached in tools/route-cache.json, so a second run sends nothing.
const fs = require("fs"), path = require("path");
const CACHE = path.join(__dirname, "route-cache.json");
const OUT = path.join(__dirname, "..", "routes-geo.json");
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};
const UA = { "User-Agent": "weight-tracker-route-builder/1.0 (open source desktop app)" };
const wait = ms => new Promise(r => setTimeout(r, ms));
// free public servers answer 429/502/504 now and then: try again a few times
async function getJson(url, opts = {}) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { ...opts, headers: { ...UA, ...opts.headers } });
    const t = await r.text();
    try { if (r.ok || r.status === 400) return JSON.parse(t); } catch {}
    if (i >= 5) throw new Error(`${r.status} from ${url.slice(0, 80)}: ${t.slice(0, 80)}`);
    await wait(5000 * (i + 1));
  }
}

// stop name -> search text (or [lat, lon] where the search can't find it)
const Q = {
  "Lanjarón": "Lanjarón, Granada", "Cáñar": "Cáñar, Granada", "Soportújar": "Soportújar, Granada", "Pampaneira": "Pampaneira, Granada",
  "Bubión": "Bubión, Granada", "Capileira": "Capileira, Granada", "Pitres": "Pitres, Granada", "Busquístar": "Busquístar, Granada", "Trevélez": "Trevélez, Granada",
  "Béznar": "Béznar, Granada", "Dúrcal": "Dúrcal, Granada", "Padul": "Padul, Granada", "Alhendín": "Alhendín, Granada", "Granada": "Granada, Spain",
  "Vélez de Benaudalla": "Vélez de Benaudalla, Granada", "Lobres": "Lobres, Granada", "Salobreña": "Salobreña, Granada",
  "Hoya del Portillo": [36.96913, -3.33391], "Mirador de Trevélez": [37.00924, -3.30141], "Mulhacén, 3,479 m": [37.05338, -3.31156],
  "Pinos Puente": "Pinos Puente, Granada", "Moclín": "Moclín, Granada", "Alcalá la Real": "Alcalá la Real, Jaén", "Alcaudete": "Alcaudete, Jaén",
  "Baena": "Baena, Córdoba", "Castro del Río": "Castro del Río, Córdoba", "Santa Cruz": "Santa Cruz, Córdoba, Spain", "Córdoba": "Córdoba, Spain",
  "Sarria": "Sarria, Lugo", "Portomarín": "Portomarín, Lugo", "Palas de Rei": "Palas de Rei, Lugo", "Arzúa": "Arzúa, A Coruña", "O Pedrouzo": "O Pedrouzo, O Pino", "Santiago": "Santiago de Compostela",
  "Tui": "Tui, Pontevedra", "O Porriño": "O Porriño, Pontevedra", "Redondela": "Redondela, Pontevedra", "Pontevedra": "Pontevedra, Spain", "Caldas de Reis": "Caldas de Reis, Pontevedra", "Padrón": "Padrón, A Coruña",
  "Ferrol": "Ferrol, A Coruña", "Pontedeume": "Pontedeume, A Coruña", "Betanzos": "Betanzos, A Coruña", "Hospital de Bruma": "Bruma, Mesía, A Coruña", "Sigüeiro": "Sigüeiro, Oroso",
  "Negreira": "Negreira, A Coruña", "Olveiroa": "Olveiroa, Dumbría", "Cee": "Cee, A Coruña", "Fisterra": "Fisterra, A Coruña",
};

async function place(name) {
  const q = Q[name] || name;
  if (Array.isArray(q)) return q;
  const key = "geo:" + q;
  if (!cache[key]) {
    await wait(1100);   // Nominatim: at most one request a second
    const j = await getJson("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=es&q=" + encodeURIComponent(q));
    if (!j[0]) throw new Error("not found: " + q);
    cache[key] = [+(+j[0].lat).toFixed(5), +(+j[0].lon).toFixed(5)];
    fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));
  }
  // Nominatim often gives the middle of the municipality: use the village's own point (OSM place node) nearby
  const pkey = "place:" + q;
  if (!(pkey in cache)) {
    const nm = q.split(",")[0].trim(), [la, lo] = cache[key], d = 0.25;
    const ql = `[out:json][timeout:25];node[place~"^(city|town|village|hamlet|suburb|neighbourhood|locality)$"][name="${nm}"](${la - d},${lo - d},${la + d},${lo + d});out;`;
    await wait(1500);
    const els = (await getJson("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(ql) })).elements || [];
    // the closest one to the search result
    els.sort((a, b) => Math.hypot(a.lat - la, a.lon - lo) - Math.hypot(b.lat - la, b.lon - lo));
    cache[pkey] = els[0] ? [+els[0].lat.toFixed(5), +els[0].lon.toFixed(5)] : null;
    fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));
  }
  return cache[pkey] || cache[key];
}
const crow = (a, b) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 89);
// the foot router sometimes makes a huge detour where only a main road joins two places (Vélez de Benaudalla → Lobres):
// then take the bike router's path, which may use quiet roads
async function leg(a, b) {
  const foot = await legBy("foot", a, b);
  if (foot.km < 2.2 * crow(a, b)) return foot;
  const bike = await legBy("bike", a, b);
  return bike.km < foot.km ? bike : foot;
}
async function legBy(profile, a, b) {
  const key = `${profile === "foot" ? "leg" : profile}:${a.join(",")};${b.join(",")}`;
  if (!cache[key]) {
    await wait(1100);
    const u = `https://routing.openstreetmap.de/routed-${profile}/route/v1/${profile === "foot" ? "foot" : "driving"}/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`;
    const j = await getJson(u);
    if (j.code !== "Ok") throw new Error("no route " + key + " " + j.code);
    cache[key] = { km: +(j.routes[0].distance / 1000).toFixed(2), line: j.routes[0].geometry.coordinates.map(([lon, lat]) => [+lat.toFixed(5), +lon.toFixed(5)]) };
    fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));
  }
  return cache[key];
}
// drop points closer than ~25 m to the last one kept (keeps the file small)
function thin(line) {
  const out = [line[0]];
  for (const p of line.slice(1, -1)) { const q = out[out.length - 1]; if (Math.hypot((p[0] - q[0]) * 111, (p[1] - q[1]) * 89) > 0.025) out.push(p); }
  out.push(line[line.length - 1]);
  return out;
}

(async () => {
  // the ROUTES list from treadmill.js
  const src = fs.readFileSync(path.join(__dirname, "..", "treadmill.js"), "utf8");
  const ROUTES = eval(src.match(/const ROUTES = (\[[\s\S]*?\n  \]);/)[1]);
  const out = {};
  for (const r of ROUTES) {
    const stops = []; for (const [name] of r.stops) stops.push(await place(name));
    const legs = []; for (let i = 1; i < stops.length; i++) legs.push(await leg(stops[i - 1], stops[i]));
    out[r.id] = { stops, legs: legs.map(l => thin(l.line)), legKm: legs.map(l => l.km) };
    let cum = 0;
    console.log(r.name, r.stops.map(([n, km], i) => `${n} ${km}${i ? ` (map ${(cum += legs[i - 1].km).toFixed(1)})` : ""}`).join(" · "));
  }
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log("wrote", OUT, Math.round(fs.statSync(OUT).size / 1024), "KB");
})().catch(e => { console.error(e); process.exit(1); });
