// Shared nutrition helpers for the Foods and Food diary tabs and the report.
// Food values: USDA FoodData Central, SR Legacy (public domain), per 100 g, plus the user's own foods.
(() => {
  // % Daily Value uses the US food-label reference amounts for adults.
  const NUT = [
    { k: "kcal", label: "Calories", unit: "kcal", dv: 2000, g: "macro", limit: true },
    { k: "protein", label: "Protein", unit: "g", dv: 50, g: "macro" },
    { k: "fiber", label: "Fiber", unit: "g", dv: 28, g: "macro" },
    { k: "carbs", label: "Carbohydrates", unit: "g", dv: 275, g: "macro" },
    { k: "sugar", label: "Sugars", unit: "g", g: "macro" },
    { k: "fat", label: "Fat", unit: "g", dv: 78, g: "macro" },
    { k: "satfat", label: "Saturated fat", unit: "g", dv: 20, g: "macro", limit: true },
    { k: "ala", label: "Omega-3 (ALA)", unit: "g", dv: 1.6, g: "macro" },
    { k: "omega6", label: "Omega-6 (linoleic)", unit: "g", g: "macro" },
    { k: "cholesterol", label: "Cholesterol", unit: "mg", dv: 300, g: "macro", limit: true },
    { k: "calcium", label: "Calcium", unit: "mg", dv: 1300, g: "mineral" },
    { k: "iron", label: "Iron", unit: "mg", dv: 18, g: "mineral" },
    { k: "magnesium", label: "Magnesium", unit: "mg", dv: 420, g: "mineral" },
    { k: "potassium", label: "Potassium", unit: "mg", dv: 4700, g: "mineral" },
    { k: "zinc", label: "Zinc", unit: "mg", dv: 11, g: "mineral" },
    { k: "phosphorus", label: "Phosphorus", unit: "mg", dv: 1250, g: "mineral" },
    { k: "selenium", label: "Selenium", unit: "µg", dv: 55, g: "mineral" },
    { k: "sodium", label: "Sodium", unit: "mg", dv: 2300, g: "mineral", limit: true },
    { k: "copper", label: "Copper", unit: "mg", dv: 0.9, g: "mineral" },
    { k: "manganese", label: "Manganese", unit: "mg", dv: 2.3, g: "mineral" },
    { k: "vitB12", label: "Vitamin B12", unit: "µg", dv: 2.4, g: "vitamin" },
    { k: "vitD", label: "Vitamin D", unit: "µg", dv: 20, g: "vitamin" },
    { k: "folate", label: "Folate", unit: "µg", dv: 400, g: "vitamin" },
    { k: "vitC", label: "Vitamin C", unit: "mg", dv: 90, g: "vitamin" },
    { k: "vitA", label: "Vitamin A", unit: "µg", dv: 900, g: "vitamin" },
    { k: "vitE", label: "Vitamin E", unit: "mg", dv: 15, g: "vitamin" },
    { k: "vitK", label: "Vitamin K", unit: "µg", dv: 120, g: "vitamin" },
    { k: "vitB6", label: "Vitamin B6", unit: "mg", dv: 1.7, g: "vitamin" },
    { k: "thiamin", label: "Thiamin (B1)", unit: "mg", dv: 1.2, g: "vitamin" },
    { k: "riboflavin", label: "Riboflavin (B2)", unit: "mg", dv: 1.3, g: "vitamin" },
    { k: "niacin", label: "Niacin (B3)", unit: "mg", dv: 16, g: "vitamin" },
    { k: "choline", label: "Choline", unit: "mg", dv: 550, g: "vitamin" },
    // protein quality: lysine is the amino acid plant protein is shortest of; leucine helps keep muscle
    { k: "lysine", label: "Lysine", unit: "g", g: "other" },
    { k: "leucine", label: "Leucine", unit: "g", g: "other" },
    { k: "caffeine", label: "Caffeine", unit: "mg", g: "other" },
    { k: "water", label: "Water", unit: "g", g: "other" },
  ];
  const META = Object.fromEntries(NUT.map(n => [n.k, n]));
  // Nutrients vegetarians are most often short of, checked weekly in the diary.
  const VEG_CHECK = ["protein", "vitB12", "iron", "zinc", "calcium", "vitD", "ala"];

  // "Lentils, mature seeds, cooked, boiled, without salt" -> "Lentils, boiled"
  const DROP = new Set(["without salt", "with salt", "mature seeds", "drained", "nfs", "unprepared", "regular", "commercial", "unenriched",
    "without added salt", "solids and liquids", "all varieties", "unheated", "includes usda commodity", "year round average"]);
  const COOKED_HOW = /^(boiled|steamed|microwaved|baked|roasted|stir-fried|fried|braised|stewed)/;
  function simplify(name) {
    const parts = name.split(", ");
    const out = [parts[0]];
    for (let i = 1; i < parts.length; i++) {
      const p = parts[i], low = p.toLowerCase();
      if (DROP.has(low)) continue;
      if (low === "cooked" && COOKED_HOW.test((parts[i + 1] || "").toLowerCase())) continue;
      out.push(p);
    }
    let s = out.slice(0, 4).join(", ");
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  let FOODS = null, USDA = null, BY_ID = null, RAW_COUNT = 0, loading = null, MINE = null;
  // the user's own foods (typed in, or saved from Open Food Facts): negative ids
  function build() {
    // before the first setMyFoods call, use the page's data if it has loaded already
    const src = MINE ?? (typeof DATA !== "undefined" ? DATA.myFoods : null) ?? [];
    const mine = src.map(m => {
      const f = { ...m, cat: m.source === "off" ? "Packaged (Open Food Facts)" : "My foods", mine: true };
      f.short = m.brand ? `${m.name} (${m.brand})` : m.name;
      f.lc = (f.short + " " + (m.code || "")).toLowerCase();
      return f;
    });
    FOODS = mine.concat(USDA);
    BY_ID = new Map(FOODS.map(f => [f.id, f]));
  }
  function setMyFoods(list) { MINE = list || []; if (USDA) build(); }
  function loadFoods() {
    if (FOODS) return Promise.resolve(FOODS);
    loading ||= fetch("/foods.json").then(r => r.json()).then(list => {
      RAW_COUNT = list.length;
      // hide "with salt" duplicates when the same food exists "without salt"
      const names = new Set(list.map(f => f.name));
      list = list.filter(f => !(f.name.includes(", with salt") && names.has(f.name.replace(", with salt", ", without salt"))));
      for (const f of list) { f.short = simplify(f.name); f.lc = (f.name + " " + f.short).toLowerCase(); }
      USDA = list;
      build();
      // keep ids of hidden duplicates resolvable (e.g. old diary entries)
      return FOODS;
    });
    return loading;
  }
  const food = id => BY_ID?.get(+id) || null;

  // nutrient totals for `grams` of a food
  function forFood(f, grams) {
    const out = {}, k = grams / 100;
    for (const n of NUT) if (f[n.k] != null) out[n.k] = f[n.k] * k;
    return out;
  }
  const add = (a, b, times = 1) => { for (const k in b) a[k] = (a[k] || 0) + b[k] * times; return a; };

  // a recipe: totals for the whole dish, and per serving
  function forRecipe(r) {
    const total = {}; let grams = 0, missing = 0;
    for (const it of r.items || []) {
      const f = food(it.foodId);
      if (!f) { missing++; continue; }
      add(total, forFood(f, it.grams)); grams += it.grams;
    }
    const s = r.servings || 1, per = {};
    for (const k in total) per[k] = total[k] / s;
    return { total, perServing: per, grams, gramsPerServing: grams / s, missing };
  }

  // one diary line -> nutrients
  function forDiary(e, recipes) {
    if (e.kind === "meal") return { ...(e.nutr || {}) };   // imported meal: its own totals
    if (e.kind === "recipe") {
      const r = recipes.find(x => x.id === e.ref);
      return r ? add({}, forRecipe(r).perServing, e.servings || 1) : {};
    }
    const f = food(e.ref);
    return f ? forFood(f, e.grams || 0) : {};
  }
  function forDay(diary, recipes, date) {
    const t = {};
    for (const e of diary) if (e.date === date) add(t, forDiary(e, recipes));
    return t;
  }

  // amount choices for a food: grams, plus its USDA household portion
  function units(f) {
    const u = [{ key: "g", label: "grams", grams: 1 }];
    if (f?.portion) u.push({ key: "portion", label: f.portion[0], grams: f.portion[1] });
    return u;
  }

  // how many diary lines have no value for each nutrient (imported meals and some foods leave gaps)
  function missing(entries, recipes) {
    const out = {};
    for (const e of entries) { const n = forDiary(e, recipes); for (const x of NUT) if (n[x.k] == null) out[x.k] = (out[x.k] || 0) + 1; }
    return out;
  }
  // a bar with a mark at 100% of the target; the bar runs to 150% so you can see past the mark
  function bar(pct, limit) {
    const cls = pct >= 100 ? (limit ? " over" : " ok") : "";
    return `<span class="tbar${cls}" aria-hidden="true"><i style="width:${Math.min(100, pct / 1.5)}%"></i><b></b></span>`;
  }

  // 22 / 2.4 / 0.12 / 1,233: no trailing zeros
  const num = v => v == null || isNaN(v) ? "–" : v >= 100 ? Math.round(v).toLocaleString() : String(+(+v).toFixed(v >= 10 ? 1 : 2));

  window.NUTRITION = { NUT, META, VEG_CHECK, loadFoods, setMyFoods, food, foods: () => FOODS, rawCount: () => RAW_COUNT, simplify, forFood, forRecipe, forDiary, forDay, add, units, num, missing, bar };
})();
