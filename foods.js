// Foods tab: vegetarian foods ranked by any nutrient, with full details per food.
// Uses NUTRITION (nutrition.js) and helpers from index.html: esc, api, refresh, toast, DATA.
(() => {
  const root = document.getElementById("tab-foods");
  const { NUT, META, num } = NUTRITION;
  const state = { q: "", cat: "", rank: "protein", basis: "100g", spices: false, favs: false, limit: 60 };
  const QUICK = ["protein", "fiber", "iron", "calcium", "magnesium", "potassium", "zinc", "vitB12", "ala", "folate"];
  const isFav = id => (DATA.favorites || []).includes(id);

  root.innerHTML = `
    <section class="card">
      <h2 style="margin-bottom:6px">Vegetarian foods: what's in them</h2>
      <p class="boast"><strong id="fdTotal">2,497</strong> vegetarian foods from the official USDA nutrient database</p>
      <p class="muted" style="margin:0 0 12px">Find foods high in protein, fiber, minerals or vitamins. Click a food for all its nutrients; ★ saves it as a favourite.</p>
      <div class="chips" id="fdQuick"></div>
      <div class="row" style="margin-top:12px">
        <label style="flex:1;min-width:200px">Search <input type="text" id="fdQ" placeholder="e.g. lentils, tofu, spinach, almonds"></label>
        <label>Category <select id="fdCat"><option value="">All categories</option></select></label>
        <label>Rank by <select id="fdRank"></select></label>
        <label>Amounts <select id="fdBasis">
          <option value="100g">per 100 g</option>
          <option value="100kcal">per 100 kcal (good for weight loss)</option>
          <option value="portion">per typical portion</option></select></label>
        <label class="check"><input type="checkbox" id="fdSpices"> Include spices &amp; herbs</label>
      </div>
    </section>
    <section class="card">
      <div class="chart-head"><h2 style="margin:0" id="fdTitle"></h2><span class="muted" id="fdCount"></span></div>
      <table class="foods"><thead><tr><th style="width:28px"></th><th>Food</th><th class="num" id="fdRankHead"></th><th class="num">Calories</th><th class="num">Protein</th><th class="num">Carbs</th><th class="num">Fat</th><th class="num">Fiber</th></tr></thead>
      <tbody id="fdRows"><tr><td colspan="8" class="muted">Loading foods…</td></tr></tbody></table>
      <div style="text-align:center;margin-top:10px"><button id="fdMore" hidden>Show more</button></div>
      <p class="muted" style="margin:12px 0 0">Values from USDA FoodData Central (SR Legacy). % Daily Value uses US food-label amounts for adults. Your own needs may differ, so ask your coach or doctor.</p>
    </section>
    <div id="fdDetail" class="overlay"><div class="sheet" role="dialog" aria-modal="true"></div></div>`;

  const $f = s => root.querySelector(s);
  $f("#fdQuick").innerHTML = `<button data-fav="1">★ Favourites</button>` + QUICK.map(k => `<button data-k="${k}">High ${META[k].label.replace(/ \(.*\)/, "")}</button>`).join("");
  $f("#fdRank").innerHTML = NUT.filter(n => n.k !== "kcal").map(n => `<option value="${n.k}">${n.label}</option>`).join("") + `<option value="-kcal">Fewest calories</option>`;

  function factor(f) {
    if (state.basis === "100kcal") return f.kcal >= 5 ? 100 / f.kcal : null;
    if (state.basis === "portion") return f.portion ? f.portion[1] / 100 : null;
    return 1;
  }
  const basisText = () => ({ "100g": "per 100 g", "100kcal": "per 100 kcal", portion: "per portion" })[state.basis];
  const star = f => `<button class="star ${isFav(f.id) ? "on" : ""}" data-star="${f.id}" title="${isFav(f.id) ? "Remove from favourites" : "Add to favourites"}" aria-label="Favourite">${isFav(f.id) ? "★" : "☆"}</button>`;
  const nameHtml = f => `<div class="fname" title="${esc(f.name)}"><b>${esc(f.short)}</b><span class="muted">${esc(f.cat)}${state.basis === "portion" && f.portion ? " · " + esc(f.portion[0]) + " (" + f.portion[1] + " g)" : ""}</span></div>`;

  function render() {
    const FOODS = NUTRITION.foods(); if (!FOODS) return;
    const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    const desc = state.rank !== "-kcal";
    const key = desc ? state.rank : "kcal";
    let L = FOODS.filter(f =>
      (!state.favs || isFav(f.id)) &&
      (state.spices || state.favs || f.cat !== "Spices & herbs" || state.cat === "Spices & herbs") &&
      (!state.cat || f.cat === state.cat) &&
      words.every(w => f.lc.includes(w)) &&
      f[key] != null && factor(f) != null);
    L = L.map(f => ({ f, v: f[key] * factor(f) })).sort((a, b) => desc ? b.v - a.v : a.v - b.v);
    const meta = META[key];
    const what = desc ? `highest in ${meta.label.toLowerCase()}` : "fewest calories";
    $f("#fdTitle").textContent = state.favs ? `Your favourites, ${what} first (${basisText()})` : `${what[0].toUpperCase() + what.slice(1)} (${basisText()})`;
    $f("#fdRankHead").textContent = `${meta.label} (${meta.unit})`;
    $f("#fdCount").textContent = `${L.length.toLocaleString()} foods`;
    $f("#fdRows").innerHTML = L.slice(0, state.limit).map(({ f, v }) => {
      const k = factor(f), pct = meta.dv ? Math.min(100, v / meta.dv * 100) : null;
      return `<tr data-id="${f.id}"><td>${star(f)}</td><td>${nameHtml(f)}</td>
        <td class="num"><strong>${num(v)}</strong>${pct != null ? `<span class="dvbar" title="${Math.round(v / meta.dv * 100)}% of daily value"><i style="width:${pct}%"></i></span>` : ""}</td>
        <td class="num">${num(f.kcal * k)}</td><td class="num">${num(f.protein * k)}</td><td class="num">${num(f.carbs * k)}</td><td class="num">${num(f.fat * k)}</td><td class="num">${num(f.fiber != null ? f.fiber * k : null)}</td></tr>`;
    }).join("") || `<tr><td colspan="8" class="muted">${state.favs ? "No favourites yet. Click ☆ next to a food to save it." : "No foods match. Try another search or category."}</td></tr>`;
    $f("#fdMore").hidden = L.length <= state.limit;
    root.querySelectorAll("#fdQuick [data-k]").forEach(b => b.classList.toggle("on", !state.favs && b.dataset.k === state.rank));
    $f("#fdQuick [data-fav]").classList.toggle("on", state.favs);
  }

  // full nutrient panel (also used by the diary)
  function nutrientTable(vals, group) {
    return NUT.filter(n => n.g === group).map(n => {
      const v = vals[n.k];
      const pct = v != null && n.dv ? v / n.dv * 100 : null;
      return `<tr><td>${n.label}</td><td class="num">${num(v)} ${v != null ? n.unit : ""}</td>
        <td class="num" style="white-space:nowrap">${pct != null ? Math.round(pct) + "%" : ""}${pct != null ? `<span class="dvbar"><i style="width:${Math.min(100, pct)}%"></i></span>` : ""}</td></tr>`;
    }).join("");
  }
  window.nutrientPanel = vals => `<div class="ncols">
      <div><h4>Energy &amp; macros</h4><table>${nutrientTable(vals, "macro")}</table></div>
      <div><h4>Minerals</h4><table>${nutrientTable(vals, "mineral")}</table></div>
      <div><h4>Vitamins</h4><table>${nutrientTable(vals, "vitamin")}</table></div></div>`;

  function detail(f, basis = state.basis === "portion" && f.portion ? "portion" : "100g") {
    const grams = basis === "portion" ? f.portion[1] : 100;
    const vals = NUTRITION.forFood(f, grams);
    $f("#fdDetail .sheet").innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
        <div><h3>${star(f)} ${esc(f.short)}</h3><div class="muted">${esc(f.name)} · ${esc(f.cat)}</div></div>
        <button class="link" data-close style="font-size:20px;line-height:1" aria-label="Close">×</button>
      </div>
      <div class="row" style="margin-top:12px;align-items:center">
        <div class="seg">
          <button data-b="100g" class="${basis === "100g" ? "on" : ""}">Per 100 g</button>
          ${f.portion ? `<button data-b="portion" class="${basis === "portion" ? "on" : ""}">Per ${esc(f.portion[0])} (${f.portion[1]} g)</button>` : ""}
        </div>
        <span class="muted">% = share of daily value</span>
        <span style="flex:1"></span>
        <button class="primary" data-adddiary>+ Add to food diary</button>
      </div>
      ${window.nutrientPanel(vals)}
      <p class="muted" style="margin:12px 0 0">A dash means USDA has no value for this nutrient in this food. Source: USDA FoodData Central, food #${f.id}.</p>`;
    $f("#fdDetail").classList.add("show");
    $f("#fdDetail").dataset.id = f.id;
  }

  async function toggleFav(id) {
    try {
      await refresh(await api("PUT", "/api/favorites", { id, on: !isFav(id) }));
      render();
      const ov = $f("#fdDetail");
      if (ov.classList.contains("show") && +ov.dataset.id === id) detail(NUTRITION.food(id));
    } catch (err) { toast(err.message); }
  }

  // events
  let t;
  $f("#fdQ").addEventListener("input", ev => { clearTimeout(t); t = setTimeout(() => { state.q = ev.target.value; state.limit = 60; render(); }, 120); });
  $f("#fdCat").addEventListener("change", ev => { state.cat = ev.target.value; state.limit = 60; render(); });
  $f("#fdRank").addEventListener("change", ev => { state.rank = ev.target.value; state.favs = false; state.limit = 60; render(); });
  $f("#fdBasis").addEventListener("change", ev => { state.basis = ev.target.value; render(); });
  $f("#fdSpices").addEventListener("change", ev => { state.spices = ev.target.checked; render(); });
  $f("#fdMore").addEventListener("click", () => { state.limit += 60; render(); });
  $f("#fdQuick").addEventListener("click", ev => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.fav) state.favs = !state.favs;
    else { state.favs = false; state.rank = b.dataset.k; $f("#fdRank").value = state.rank; }
    state.limit = 60; render();
  });
  $f("#fdRows").addEventListener("click", ev => {
    const s = ev.target.closest("[data-star]"); if (s) return toggleFav(+s.dataset.star);
    const tr = ev.target.closest("tr[data-id]");
    if (tr) detail(NUTRITION.food(+tr.dataset.id));
  });
  $f("#fdDetail").addEventListener("click", ev => {
    const ov = $f("#fdDetail");
    if (ev.target === ov || ev.target.closest("[data-close]")) return ov.classList.remove("show");
    const s = ev.target.closest("[data-star]"); if (s) return toggleFav(+s.dataset.star);
    if (ev.target.closest("[data-adddiary]")) { ov.classList.remove("show"); return window.openDiaryAdd?.({ kind: "food", ref: +ov.dataset.id }); }
    if (ev.target.dataset.b) detail(NUTRITION.food(+ov.dataset.id), ev.target.dataset.b);
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") $f("#fdDetail").classList.remove("show"); });

  let inited = false;
  window.initFoods = () => {
    if (inited) return render();
    inited = true;
    NUTRITION.loadFoods().then(list => {
      $f("#fdTotal").textContent = NUTRITION.rawCount().toLocaleString("en-US");
      const cats = [...new Set(list.map(f => f.cat))].sort();
      $f("#fdCat").innerHTML += cats.map(c => `<option>${esc(c)}</option>`).join("");
      render();
    }).catch(err => { inited = false; $f("#fdRows").innerHTML = `<tr><td colspan="8" class="muted">Couldn't load foods: ${esc(err.message)}</td></tr>`; });
  };
})();
