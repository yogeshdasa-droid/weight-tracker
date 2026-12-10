// Open Food Facts: a free, open database of packaged foods (openfoodfacts.org, ODbL licence).
// Search by name or barcode; values are turned into the app's per-100 g format.
const BASE = "https://world.openfoodfacts.org";
const UA = "WeightTracker/1.5 (desktop app)";
const FIELDS = "code,product_name,product_name_en,product_name_es,generic_name,brands,quantity,serving_size,serving_quantity,ingredients_analysis_tags,labels_tags,nutriments";

// OFF stores nutrients per 100 g in grams (energy in kcal); the app uses g, mg or µg
const MAP = [
  ["kcal", "energy-kcal_100g", 1], ["protein", "proteins_100g", 1], ["carbs", "carbohydrates_100g", 1], ["sugar", "sugars_100g", 1],
  ["fat", "fat_100g", 1], ["satfat", "saturated-fat_100g", 1], ["fiber", "fiber_100g", 1], ["ala", "alpha-linolenic-acid_100g", 1],
  ["omega6", "omega-6-fat_100g", 1], ["cholesterol", "cholesterol_100g", 1e3], ["sodium", "sodium_100g", 1e3],
  ["calcium", "calcium_100g", 1e3], ["iron", "iron_100g", 1e3], ["magnesium", "magnesium_100g", 1e3], ["potassium", "potassium_100g", 1e3],
  ["zinc", "zinc_100g", 1e3], ["phosphorus", "phosphorus_100g", 1e3], ["vitC", "vitamin-c_100g", 1e3], ["vitE", "vitamin-e_100g", 1e3],
  ["vitB6", "vitamin-b6_100g", 1e3], ["thiamin", "vitamin-b1_100g", 1e3], ["riboflavin", "vitamin-b2_100g", 1e3], ["niacin", "vitamin-pp_100g", 1e3],
  ["caffeine", "caffeine_100g", 1e3], ["vitD", "vitamin-d_100g", 1e6], ["vitB12", "vitamin-b12_100g", 1e6], ["vitA", "vitamin-a_100g", 1e6],
  ["folate", "folates_100g", 1e6], ["vitK", "vitamin-k_100g", 1e6], ["selenium", "selenium_100g", 1e6],
];

const LABEL = new Set(["kcal", "protein", "carbs", "sugar", "fat", "satfat", "fiber", "sodium"]);

// "Oatly, Oatly AB" or ["xx:oatly"] -> "Oatly"
function brandOf(b) {
  const first = String((Array.isArray(b) ? b[0] : String(b || "").split(",")[0]) || "").replace(/^[a-z]{2}:/, "").trim();
  return first && first === first.toLowerCase() ? first.replace(/\b\w/g, c => c.toUpperCase()) : first;
}

function toFood(p) {
  const n = p.nutriments || {}, f = {};
  for (const [k, key, mult] of MAP) {
    const v = parseFloat(n[key]);
    // a 0 for a vitamin or mineral usually means "not given" on the label, so skip it
    if (isFinite(v) && v >= 0 && (v > 0 || LABEL.has(k))) f[k] = Math.round(v * mult * 1000) / 1000;
  }
  if (f.kcal == null && isFinite(parseFloat(n["energy_100g"]))) f.kcal = Math.round(parseFloat(n["energy_100g"]) / 4.184);
  if (f.sodium == null && isFinite(parseFloat(n["salt_100g"]))) f.sodium = Math.round(parseFloat(n["salt_100g"]) * 400);
  const tags = [...(p.ingredients_analysis_tags || []), ...(p.labels_tags || [])];
  const veg = tags.includes("en:non-vegetarian") ? "no" : tags.some(t => t === "en:vegetarian" || t === "en:vegan") ? "yes" : "unknown";
  const name = (p.product_name_en || p.product_name || p.product_name_es || p.generic_name || "").trim();
  const sq = parseFloat(p.serving_quantity);
  return {
    name, brand: brandOf(p.brands), code: p.code, source: "off", veg,
    quantity: p.quantity || "",
    portion: sq > 0 && sq < 5000 ? [String(p.serving_size || `${sq} g`).slice(0, 60), sq] : null,
    ...f,
  };
}

async function get(url) {
  const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) });
  if (r.status === 429) throw new Error("Open Food Facts is busy. Wait a minute and try again.");
  if (!r.ok && r.status !== 404) throw new Error(`Open Food Facts answered with an error (${r.status}).`);
  return r.json();
}

async function search(query) {
  try {
    const q = String(query || "").trim();
    if (!q) return { ok: true, products: [] };
    if (/^\d{8,14}$/.test(q)) {
      let prod;
      try { prod = (await get(`https://search.openfoodfacts.org/search?q=code:${q}&page_size=1&fields=${FIELDS}`)).hits?.[0]; } catch {}
      if (!prod) prod = (await get(`${BASE}/api/v2/product/${q}.json?fields=${FIELDS}`)).product;
      return { ok: true, products: prod ? [toFood(prod)].filter(p => p.name && p.kcal != null) : [] };
    }
    // the newer, faster search service first; the classic one if that fails
    let list;
    try { list = (await get(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=30&fields=${FIELDS}`)).hits; }
    catch { list = (await get(`${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=30&fields=${FIELDS}`)).products; }
    const order = { yes: 0, unknown: 1, no: 2 };
    return { ok: true, products: (list || []).map(toFood).filter(p => p.name && p.kcal != null).sort((a, b) => order[a.veg] - order[b.veg]) };
  } catch (err) {
    const msg = err.name === "TimeoutError" || /fetch failed/i.test(err.message) ? "Couldn't reach Open Food Facts. Check your internet connection." : err.message;
    return { ok: false, message: msg };
  }
}

module.exports = { search };
