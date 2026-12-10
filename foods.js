// Foods tab: vegetarian foods ranked by any nutrient, with full details per food.
// Nutrient values: USDA FoodData Central, SR Legacy (public domain), per 100 g.
(() => {
  const root = document.getElementById("tab-foods");
  let FOODS = null, loading = null;
  const state = { q: "", cat: "", rank: "protein", basis: "100g", spices: false, limit: 60 };

  // % Daily Value uses the US food-label reference amounts for adults.
  const NUT = [
    { k: "kcal", label: "Calories", unit: "kcal", dv: 2000, g: "macro" },
    { k: "protein", label: "Protein", unit: "g", dv: 50, g: "macro" },
    { k: "fiber", label: "Fiber", unit: "g", dv: 28, g: "macro" },
    { k: "carbs", label: "Carbohydrates", unit: "g", dv: 275, g: "macro" },
    { k: "sugar", label: "Sugars", unit: "g", g: "macro" },
    { k: "fat", label: "Fat", unit: "g", dv: 78, g: "macro" },
    { k: "satfat", label: "Saturated fat", unit: "g", dv: 20, g: "macro" },
    { k: "ala", label: "Omega-3 (ALA)", unit: "g", dv: 1.6, g: "macro" },
    { k: "calcium", label: "Calcium", unit: "mg", dv: 1300, g: "mineral" },
    { k: "iron", label: "Iron", unit: "mg", dv: 18, g: "mineral" },
    { k: "magnesium", label: "Magnesium", unit: "mg", dv: 420, g: "mineral" },
    { k: "potassium", label: "Potassium", unit: "mg", dv: 4700, g: "mineral" },
    { k: "zinc", label: "Zinc", unit: "mg", dv: 11, g: "mineral" },
    { k: "phosphorus", label: "Phosphorus", unit: "mg", dv: 1250, g: "mineral" },
    { k: "selenium", label: "Selenium", unit: "µg", dv: 55, g: "mineral" },
    { k: "sodium", label: "Sodium", unit: "mg", dv: 2300, g: "mineral" },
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
  ];
  const META = Object.fromEntries(NUT.map(n => [n.k, n]));
  const QUICK = ["protein", "fiber", "iron", "calcium", "magnesium", "potassium", "zinc", "vitB12", "ala", "folate"];
  // 3 significant-ish digits, no trailing zeros: 22, 2.4, 0.12, 1,233
  const num = v => v == null ? "–" : v >= 100 ? Math.round(v).toLocaleString()
    : String(+v.toFixed(v >= 10 ? 1 : 2));

  root.innerHTML = `
    <section class="card">
      <h2 style="margin-bottom:6px">Vegetarian foods: what's in them</h2>
      <p class="boast"><strong id="fdTotal">2,497</strong> vegetarian foods from the official USDA nutrient database</p>
      <p class="muted" style="margin:0 0 12px">Find foods high in protein, fiber, minerals or vitamins. Click any food to see all its nutrients.</p>
      <div class="chips" id="fdQuick"></div>
      <div class="row" style="margin-top:12px">
        <label style="flex:1;min-width:200px">Search <input type="text" id="fdQ" placeholder="e.g. lentils, tofu, spinach, almonds"></label>
        <label>Category <select id="fdCat"><option value="">All categories</option></select></label>
        <label>Rank by <select id="fdRank"></select></label>
        <label>Amounts <select id="fdBasis">
          <option value="100g">per 100 g</option>
          <option value="100kcal">per 100 kcal (good for weight loss)</option>
          <option value="portion">per typical portion</option></select></label>
        <label style="flex-direction:row;align-items:center;gap:6px;color:var(--text-primary)"><input type="checkbox" id="fdSpices"> Include spices &amp; herbs</label>
      </div>
    </section>
    <section class="card">
      <div class="chart-head"><h2 style="margin:0" id="fdTitle"></h2><span class="muted" id="fdCount"></span></div>
      <table class="foods"><thead><tr><th>Food</th><th class="num" id="fdRankHead"></th><th class="num">Calories</th><th class="num">Protein</th><th class="num">Carbs</th><th class="num">Fat</th><th class="num">Fiber</th></tr></thead>
      <tbody id="fdRows"><tr><td colspan="7" class="muted">Loading foods…</td></tr></tbody></table>
      <div style="text-align:center;margin-top:10px"><button id="fdMore" hidden>Show more</button></div>
      <p class="muted" style="margin:12px 0 0">Values from USDA FoodData Central (SR Legacy). % Daily Value uses US food-label amounts for adults. Your own needs may differ, so ask your coach or doctor.</p>
    </section>
    <div id="fdDetail" class="overlay"><div class="sheet" role="dialog" aria-modal="true"></div></div>`;

  const style = document.createElement("style");
  style.textContent = `
    .boast { margin:0 0 6px; font-size:16px; }
    .boast strong { color:var(--goal); font-size:20px; font-variant-numeric:tabular-nums; }
    .chips { display:flex; flex-wrap:wrap; gap:6px; }
    .chips button { border-radius:999px; padding:5px 12px; font-size:13px; }
    .chips button.on { background:var(--accent); border-color:var(--accent); color:#fff; }
    table.foods tbody tr { cursor:pointer; }
    table.foods tbody tr:hover td { background:var(--bg); }
    table.foods td:first-child { max-width:420px; }
    .fname b { font-weight:600; } .fname .muted { display:block; font-size:12px; }
    .dvbar { display:inline-block; width:60px; height:6px; background:var(--grid); border-radius:3px; vertical-align:middle; margin-left:6px; overflow:hidden; }
    .dvbar > i { display:block; height:100%; background:var(--series-1); border-radius:3px; }
    .overlay { position:fixed; inset:0; background:rgba(0,0,0,.55); display:none; align-items:flex-start; justify-content:center; z-index:15; overflow:auto; padding:30px 12px; }
    .overlay.show { display:flex; }
    .sheet { background:var(--surface-1); border:1px solid var(--border); border-radius:14px; max-width:760px; width:100%; padding:20px; }
    .sheet h3 { margin:0 0 2px; font-size:19px; }
    .sheet h4 { margin:16px 0 6px; font-size:14px; color:var(--text-secondary); text-transform:uppercase; letter-spacing:.04em; }
    .sheet table td { padding:5px 6px; }
    .ncols { display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:0 24px; }`;
  document.head.appendChild(style);

  const $f = s => root.querySelector(s);
  // quick-pick chips + selects
  $f("#fdQuick").innerHTML = QUICK.map(k => `<button data-k="${k}">High ${META[k].label.replace(/ \(.*\)/, "")}</button>`).join("");
  $f("#fdRank").innerHTML = NUT.filter(n => n.k !== "kcal").map(n => `<option value="${n.k}">${n.label}</option>`).join("") + `<option value="-kcal">Fewest calories</option>`;

  function factor(f) {
    if (state.basis === "100kcal") return f.kcal >= 5 ? 100 / f.kcal : null;
    if (state.basis === "portion") return f.portion ? f.portion[1] / 100 : null;
    return 1;
  }
  const basisText = () => ({ "100g": "per 100 g", "100kcal": "per 100 kcal", portion: "per portion" })[state.basis];

  function nameHtml(f) {
    const [head, ...rest] = f.name.split(", ");
    return `<div class="fname"><b>${esc(head)}</b>${rest.length ? ", " + esc(rest.join(", ")) : ""}<span class="muted">${esc(f.cat)}${state.basis === "portion" && f.portion ? " · " + esc(f.portion[0]) + " (" + f.portion[1] + " g)" : ""}</span></div>`;
  }

  function render() {
    if (!FOODS) return;
    const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    const desc = state.rank !== "-kcal";
    const key = desc ? state.rank : "kcal";
    let L = FOODS.filter(f =>
      (state.spices || f.cat !== "Spices & herbs" || state.cat === "Spices & herbs") &&
      (!state.cat || f.cat === state.cat) &&
      words.every(w => f.lc.includes(w)) &&
      f[key] != null && factor(f) != null);
    L = L.map(f => ({ f, v: f[key] * factor(f) })).sort((a, b) => desc ? b.v - a.v : a.v - b.v);
    const meta = META[key];
    $f("#fdTitle").textContent = desc ? `Highest in ${meta.label.toLowerCase()} (${basisText()})` : `Fewest calories (${basisText()})`;
    $f("#fdRankHead").textContent = `${meta.label} (${meta.unit})`;
    $f("#fdCount").textContent = `${L.length.toLocaleString()} foods`;
    $f("#fdRows").innerHTML = L.slice(0, state.limit).map(({ f, v }) => {
      const k = factor(f), pct = meta.dv ? Math.min(100, v / meta.dv * 100) : null;
      return `<tr data-id="${f.id}"><td>${nameHtml(f)}</td>
        <td class="num"><strong>${num(v)}</strong>${pct != null ? `<span class="dvbar" title="${Math.round(v / meta.dv * 100)}% of daily value"><i style="width:${pct}%"></i></span>` : ""}</td>
        <td class="num">${num(f.kcal * k)}</td><td class="num">${num(f.protein * k)}</td><td class="num">${num(f.carbs * k)}</td><td class="num">${num(f.fat * k)}</td><td class="num">${num(f.fiber != null ? f.fiber * k : null)}</td></tr>`;
    }).join("") || `<tr><td colspan="7" class="muted">No foods match. Try another search or category.</td></tr>`;
    $f("#fdMore").hidden = L.length <= state.limit;
    root.querySelectorAll("#fdQuick button").forEach(b => b.classList.toggle("on", b.dataset.k === state.rank));
  }

  function detail(f, basis = state.basis === "portion" && f.portion ? "portion" : "100g") {
    const k = basis === "portion" ? f.portion[1] / 100 : 1;
    const rowsFor = g => NUT.filter(n => n.g === g).map(n => {
      const v = f[n.k] != null ? f[n.k] * k : null;
      const pct = v != null && n.dv ? v / n.dv * 100 : null;
      return `<tr><td>${n.label}</td><td class="num">${num(v)} ${v != null ? n.unit : ""}</td>
        <td class="num" style="white-space:nowrap">${pct != null ? Math.round(pct) + "%" : ""}${pct != null ? `<span class="dvbar"><i style="width:${Math.min(100, pct)}%"></i></span>` : ""}</td></tr>`;
    }).join("");
    const [head, ...rest] = f.name.split(", ");
    $f("#fdDetail .sheet").innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
        <div><h3>${esc(head)}</h3><div class="muted">${esc(rest.join(", "))}${rest.length ? " · " : ""}${esc(f.cat)}</div></div>
        <button class="link" data-close style="font-size:20px;line-height:1">×</button>
      </div>
      <div class="row" style="margin-top:12px;align-items:center">
        <div class="seg" id="fdDBasis">
          <button data-b="100g" class="${basis === "100g" ? "on" : ""}">Per 100 g</button>
          ${f.portion ? `<button data-b="portion" class="${basis === "portion" ? "on" : ""}">Per ${esc(f.portion[0])} (${f.portion[1]} g)</button>` : ""}
        </div>
        <span class="muted">% = share of daily value</span>
      </div>
      <div class="ncols">
        <div><h4>Energy &amp; macros</h4><table>${rowsFor("macro")}</table></div>
        <div><h4>Minerals</h4><table>${rowsFor("mineral")}</table></div>
        <div><h4>Vitamins</h4><table>${rowsFor("vitamin")}</table></div>
      </div>
      <p class="muted" style="margin:12px 0 0">A dash means USDA has no value for this nutrient in this food. Source: USDA FoodData Central, food #${f.id}.</p>`;
    $f("#fdDetail").classList.add("show");
    $f("#fdDetail").dataset.id = f.id;
  }

  // events
  let t;
  $f("#fdQ").addEventListener("input", ev => { clearTimeout(t); t = setTimeout(() => { state.q = ev.target.value; state.limit = 60; render(); }, 120); });
  $f("#fdCat").addEventListener("change", ev => { state.cat = ev.target.value; state.limit = 60; render(); });
  $f("#fdRank").addEventListener("change", ev => { state.rank = ev.target.value; state.limit = 60; render(); });
  $f("#fdBasis").addEventListener("change", ev => { state.basis = ev.target.value; render(); });
  $f("#fdSpices").addEventListener("change", ev => { state.spices = ev.target.checked; render(); });
  $f("#fdMore").addEventListener("click", () => { state.limit += 60; render(); });
  $f("#fdQuick").addEventListener("click", ev => {
    if (!ev.target.dataset.k) return;
    state.rank = ev.target.dataset.k; state.limit = 60; $f("#fdRank").value = state.rank; render();
  });
  $f("#fdRows").addEventListener("click", ev => {
    const tr = ev.target.closest("tr[data-id]");
    if (tr) detail(FOODS.find(f => f.id === +tr.dataset.id));
  });
  $f("#fdDetail").addEventListener("click", ev => {
    const ov = $f("#fdDetail");
    if (ev.target === ov || ev.target.dataset.close != null) return ov.classList.remove("show");
    if (ev.target.dataset.b) detail(FOODS.find(f => f.id === +ov.dataset.id), ev.target.dataset.b);
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") $f("#fdDetail").classList.remove("show"); });

  window.initFoods = () => {
    if (FOODS || loading) return;
    loading = fetch("/foods.json").then(r => r.json()).then(list => {
      list.forEach(f => f.lc = f.name.toLowerCase());
      FOODS = list;
      $f("#fdTotal").textContent = list.length.toLocaleString("en-US");
      const cats = [...new Set(list.map(f => f.cat))].sort();
      $f("#fdCat").innerHTML += cats.map(c => `<option>${esc(c)}</option>`).join("");
      render();
    }).catch(err => { $f("#fdRows").innerHTML = `<tr><td colspan="7" class="muted">Couldn't load foods: ${esc(err.message)}</td></tr>`; });
  };
})();
