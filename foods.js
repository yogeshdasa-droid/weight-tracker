// Foods tab: vegetarian foods ranked by any nutrient, with full details per food.
// Uses NUTRITION (nutrition.js) and helpers from index.html: esc, api, refresh, toast, DATA.
(() => {
  const root = document.getElementById("tab-foods");
  const { NUT, META, num } = NUTRITION;
  const state = { q: "", cat: "", rank: "protein", basis: "100g", spices: false, favs: false, limit: 60 };
  const QUICK = ["protein", "lysine", "fiber", "iron", "calcium", "magnesium", "potassium", "zinc", "vitB12", "ala", "folate"];
  const isFav = id => (DATA.favorites || []).includes(id);

  root.innerHTML = `
    <section class="card">
      <h2 style="margin-bottom:6px">Vegetarian foods: what's in them</h2>
      <div class="chart-head" style="align-items:flex-start">
        <div><p class="boast"><strong id="fdTotal">4,125</strong> vegetarian foods from the official USDA nutrient database</p>
          <p class="muted" id="fdMine" style="margin:-2px 0 0"></p></div>
        <div class="row" style="gap:8px"><button id="fdOwnBtn">+ Add my own food</button><button id="fdOffBtn">🔎 Packaged foods (online)</button></div>
      </div>
      <p class="muted" style="margin:6px 0 12px">Find foods high in protein, fiber, minerals or vitamins. Click a food for all its nutrients; ★ saves it as a favourite.</p>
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
      <p class="muted" style="margin:12px 0 0">Values from USDA FoodData Central (SR Legacy), your own labels, and Open Food Facts (openfoodfacts.org, ODbL). % Daily Value uses US food-label amounts for adults. Your own needs may differ, so ask your coach or doctor.</p>
    </section>
    <div id="fdDetail" class="overlay"><div class="sheet" role="dialog" aria-modal="true"></div></div>
    <div id="fdOwn" class="overlay"><div class="sheet" role="dialog" aria-modal="true"></div></div>
    <div id="fdOff" class="overlay"><div class="sheet" role="dialog" aria-modal="true" style="max-width:820px"></div></div>`;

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
      (f[key] != null || f.mine) && factor(f) != null);
    // your own foods stay in the list even without this nutrient (shown last, with a dash)
    L = L.map(f => ({ f, v: f[key] != null ? f[key] * factor(f) : null })).sort((a, b) => (a.v == null) - (b.v == null) || (desc ? b.v - a.v : a.v - b.v));
    const meta = META[key];
    const what = desc ? `highest in ${meta.label.toLowerCase()}` : "fewest calories";
    $f("#fdTitle").textContent = state.favs ? `Your favourites, ${what} first (${basisText()})` : `${what[0].toUpperCase() + what.slice(1)} (${basisText()})`;
    $f("#fdRankHead").textContent = `${meta.label} (${meta.unit})`;
    $f("#fdCount").textContent = `${L.length.toLocaleString()} foods`;
    $f("#fdRows").innerHTML = L.slice(0, state.limit).map(({ f, v }) => {
      const k = factor(f), pct = meta.dv && v != null ? Math.min(100, v / meta.dv * 100) : null;
      return `<tr data-id="${f.id}"><td>${star(f)}</td><td>${nameHtml(f)}</td>
        <td class="num"><strong>${num(v)}</strong>${pct != null ? `<span class="dvbar" title="${Math.round(v / meta.dv * 100)}% of daily value"><i style="width:${pct}%"></i></span>` : ""}</td>
        <td class="num">${num(f.kcal * k)}</td><td class="num">${num(f.protein != null ? f.protein * k : null)}</td><td class="num">${num(f.carbs != null ? f.carbs * k : null)}</td><td class="num">${num(f.fat != null ? f.fat * k : null)}</td><td class="num">${num(f.fiber != null ? f.fiber * k : null)}</td></tr>`;
    }).join("") || `<tr><td colspan="8" class="muted">${state.favs ? "No favourites yet. Click ☆ next to a food to save it." : "No foods match. Try another search or category."}</td></tr>`;
    $f("#fdMore").hidden = L.length <= state.limit;
    const nMine = FOODS.filter(f => f.mine).length;
    $f("#fdMine").textContent = nMine ? `+ ${nMine} of your own foods and packaged products` : "";
    const cats = [...new Set(FOODS.map(f => f.cat))].sort();
    const sel = $f("#fdCat");
    if (sel.options.length !== cats.length + 1) { sel.innerHTML = `<option value="">All categories</option>` + cats.map(c => `<option>${esc(c)}</option>`).join(""); sel.value = state.cat; }
    root.querySelectorAll("#fdQuick [data-k]").forEach(b => b.classList.toggle("on", !state.favs && b.dataset.k === state.rank));
    $f("#fdQuick [data-fav]").classList.toggle("on", state.favs);
  }

  // full nutrient panel (also used by the diary)
  // opt.goals: the user's own targets (calories, protein, fiber); opt.missing / opt.lines: gaps in the data
  function nutrientTable(vals, group, opt = {}) {
    return NUT.filter(n => n.g === group).map(n => {
      const v = vals[n.k], tg = opt.goals?.[n.k] || n.dv;
      const pct = v != null && tg ? v / tg * 100 : null;
      const miss = opt.lines && opt.missing?.[n.k] ? `<div class="miss" title="Your food data has no ${n.label.toLowerCase()} value for some items, so the real amount is probably higher">⚠ no data for ${opt.missing[n.k]} of ${opt.lines}</div>` : "";
      const est = opt.lines && opt.estimated?.[n.k] ? `<div class="est">≈ estimated for ${opt.estimated[n.k]} of ${opt.lines}</div>` : "";
      return `<tr><td>${n.label}${miss}${est}</td><td class="num">${num(v)} ${v != null ? n.unit : ""}${tg ? `<div class="tgt">${n.limit ? "max" : "of"} ${num(tg)} ${n.unit}</div>` : ""}</td>
        <td class="num" style="white-space:nowrap">${pct != null ? `<span class="pct">${Math.round(pct)}%</span>` + NUTRITION.bar(pct, n.limit) : ""}</td></tr>`;
    }).join("");
  }
  window.nutrientPanel = (vals, opt = {}) => `<div class="ncols">
      <div><h4>Energy &amp; macros</h4><table>${nutrientTable(vals, "macro", opt)}</table></div>
      <div><h4>Minerals</h4><table>${nutrientTable(vals, "mineral", opt)}</table></div>
      <div><h4>Vitamins</h4><table>${nutrientTable(vals, "vitamin", opt)}</table></div>
      <p class="muted nlegend">The <b>mark</b> on each bar is the daily target (100%). Green = reached. For <b>max</b> values (calories, saturated fat, cholesterol, sodium), stay under the mark; orange = over. Targets are the adult daily values used on food labels${opt.goals ? "; calories, protein and fiber use your goals from Settings" : ""}.</p>
      ${NUT.some(n => n.g === "other" && vals[n.k] != null) ? `<div><h4>Protein quality &amp; more</h4><table>${nutrientTable(vals, "other", opt)}</table>
        <p class="muted" style="font-size:12px;margin:6px 0 0">Lysine is the amino acid plant protein is usually shortest of (pulses, soy and dairy are rich in it). Leucine helps keep muscle while you lose weight.</p></div>` : ""}</div>`;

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
      ${f.mine
        ? `<p class="muted" style="margin:12px 0 0">${f.source === "off" ? `From Open Food Facts${f.code ? ", barcode " + esc(f.code) : ""}. ${vegBadge(f.veg)} Values come from the packet label and can contain mistakes.` : "Your own food, from the label you typed in."} A dash means no value was given.</p>
           <div class="row" style="margin-top:10px;gap:8px"><button data-editown>Edit</button><button class="link danger" data-delown>Delete</button></div>`
        : `<p class="muted" style="margin:12px 0 0">A dash means USDA has no value for this nutrient in this food. Source: USDA FoodData Central, food #${f.id}.</p>`}`;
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
    if (ev.target.closest("[data-editown]")) { ov.classList.remove("show"); return ownForm(NUTRITION.food(+ov.dataset.id)); }
    if (ev.target.closest("[data-delown]")) {
      const f = NUTRITION.food(+ov.dataset.id);
      if (!confirm(`Delete "${f.short}" from your foods?`)) return;
      api("DELETE", "/api/myfoods/" + f.id).then(d => { ov.classList.remove("show"); return refresh(d); }).then(() => { render(); toast("Deleted"); }, err => toast(err.message));
    }
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") for (const o of ["#fdDetail", "#fdOwn", "#fdOff"]) $f(o).classList.remove("show"); });

  /* ---------- status badge for Open Food Facts' vegetarian flag ---------- */
  function vegBadge(v) {
    const [c, i, t] = v === "yes" ? ["good", "✓", "Vegetarian"] : v === "no" ? ["critical", "✕", "Not vegetarian"] : ["warning", "?", "Not sure if vegetarian"];
    return `<span class="status ${c}"><span class="ico" aria-hidden="true">${i}</span>${t}</span>`;
  }

  /* ---------- add or edit your own food (from a nutrition label) ---------- */
  const MAIN = [["kcal", "Calories", "kcal"], ["protein", "Protein", "g"], ["carbs", "Carbohydrates", "g"], ["sugar", "of which sugars", "g"],
    ["fat", "Fat", "g"], ["satfat", "of which saturated", "g"], ["fiber", "Fiber", "g"], ["salt", "Salt", "g"]];
  const EXTRA = [["calcium", "Calcium", "mg"], ["iron", "Iron", "mg"], ["potassium", "Potassium", "mg"], ["magnesium", "Magnesium", "mg"], ["zinc", "Zinc", "mg"],
    ["vitC", "Vitamin C", "mg"], ["vitD", "Vitamin D", "µg"], ["vitB12", "Vitamin B12", "µg"], ["folate", "Folate", "µg"], ["ala", "Omega-3", "g"], ["caffeine", "Caffeine", "mg"]];
  function ownForm(f = null) {
    const ov = $f("#fdOwn"), sh = ov.querySelector(".sheet");
    const val = k => k === "salt" ? (f?.sodium != null ? +(f.sodium / 400).toFixed(2) : "") : (f?.[k] ?? "");
    const field = ([k, label, unit]) => `<label>${label} (${unit}) <input type="number" step="any" min="0" data-k="${k}" value="${val(k)}" style="width:100%"></label>`;
    sh.innerHTML = `
      <div class="chart-head"><h3 style="margin:0">${f ? "Edit food" : "Add my own food"}</h3><button class="link" data-close style="font-size:20px" aria-label="Close">×</button></div>
      <p class="muted" style="margin:4px 0 12px">Copy the values from the nutrition label on the packet.</p>
      <div class="row">
        <label style="flex:2;min-width:200px">Name <input type="text" class="of-name" value="${esc(f?.name || "")}" placeholder="e.g. Wholemeal chapati"></label>
        <label style="flex:1;min-width:140px">Brand (optional) <input type="text" class="of-brand" value="${esc(f?.brand || "")}"></label>
      </div>
      <div class="row" style="margin-top:12px;align-items:center;gap:14px">
        <span class="muted">The label's values are</span>
        <label class="check"><input type="radio" name="ofBasis" value="100" checked> per 100 g (or 100 ml)</label>
        <label class="check"><input type="radio" name="ofBasis" value="serving"> per serving</label>
      </div>
      <div class="row" style="margin-top:10px">
        <label>Serving name <input type="text" class="of-sname" value="${esc(f?.portion?.[0] || "")}" placeholder="e.g. 1 slice"></label>
        <label>Serving size (g or ml) <input type="number" step="any" min="0" class="of-sg" value="${f?.portion?.[1] ?? ""}" placeholder="e.g. 40"></label>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:12px" class="row-grid">${MAIN.map(field).join("")}</div>
      <details style="margin-top:12px" ${EXTRA.some(([k]) => f?.[k] != null) ? "open" : ""}><summary>Vitamins and minerals (if the label shows them)</summary>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:10px">${EXTRA.map(field).join("")}</div></details>
      <div class="row" style="margin-top:16px;justify-content:flex-end"><span class="muted of-msg"></span><button class="primary of-save">${f ? "Save changes" : "Add food"}</button></div>`;
    sh.querySelectorAll(".row-grid label, details label").forEach(l => Object.assign(l.style, { display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px", color: "var(--text-secondary)" }));
    ov.classList.add("show");
    sh.querySelector(".of-name").focus();
    sh.querySelector(".of-save").onclick = async () => {
      const perServing = sh.querySelector("[name=ofBasis]:checked").value === "serving";
      const sg = parseFloat(sh.querySelector(".of-sg").value);
      if (perServing && !(sg > 0)) { sh.querySelector(".of-msg").textContent = "Enter the serving size in grams"; return; }
      const k100 = perServing ? 100 / sg : 1;
      const b = { name: sh.querySelector(".of-name").value, brand: sh.querySelector(".of-brand").value, source: f?.source || "own",
        portion: sg > 0 ? [sh.querySelector(".of-sname").value || `1 serving`, sg] : null };
      sh.querySelectorAll("[data-k]").forEach(i => {
        const v = i.value === "" ? null : parseFloat(i.value) * k100;
        if (i.dataset.k === "salt") b.sodium = v == null ? null : v * 400; else b[i.dataset.k] = v;
      });
      try {
        const d = await api(f ? "PUT" : "POST", f ? "/api/myfoods/" + f.id : "/api/myfoods", b);
        await refresh(d); render(); ov.classList.remove("show");
        toast(f ? "Saved" : `Added "${b.name}" to your foods`);
      } catch (err) { sh.querySelector(".of-msg").textContent = err.message; }
    };
  }
  $f("#fdOwnBtn").onclick = () => ownForm();

  /* ---------- Open Food Facts: packaged products, by name or barcode ---------- */
  let offList = [];
  function offDialog() {
    const ov = $f("#fdOff"), sh = ov.querySelector(".sheet");
    sh.innerHTML = `
      <div class="chart-head"><h3 style="margin:0">Packaged foods (online)</h3><button class="link" data-close style="font-size:20px" aria-label="Close">×</button></div>
      <p class="muted" style="margin:4px 0 12px">Search millions of products from <b>Open Food Facts</b>, a free public database. Type a product name, or the barcode number (the digits under the barcode on the packet).</p>
      <form class="row off-form"><input type="text" class="off-q" placeholder="e.g. oat milk, Oatly, or 7394376616228" style="flex:1"><button class="primary" type="submit">Search</button></form>
      <div class="off-res" style="margin-top:12px"></div>
      <p class="muted" style="font-size:12px;margin:12px 0 0">Data © Open Food Facts contributors, ODbL licence. Values come from packet labels typed in by volunteers and can contain mistakes. Only what you type in the search box is sent.</p>`;
    ov.classList.add("show");
    sh.querySelector(".off-q").focus();
    sh.querySelector(".off-form").onsubmit = async ev => {
      ev.preventDefault();
      const q = sh.querySelector(".off-q").value.trim(), box = sh.querySelector(".off-res");
      if (!q) return;
      if (!window.desktop?.offSearch) { box.textContent = "This works in the desktop app."; return; }
      box.innerHTML = `<span class="muted">Searching…</span>`;
      const r = await window.desktop.offSearch(q);
      if (!r.ok) { box.innerHTML = `<span class="muted">${esc(r.message)}</span>`; return; }
      offList = r.products;
      if (!offList.length) { box.innerHTML = `<span class="muted">Nothing found. Try fewer words, the brand name, or the barcode number.</span>`; return; }
      const saved = new Set((DATA.myFoods || []).map(m => m.code).filter(Boolean));
      box.innerHTML = `<table><thead><tr><th>Product</th><th class="num">kcal</th><th class="num">Protein</th><th class="num">Fiber</th><th>Vegetarian?</th><th></th></tr></thead><tbody>${offList.map((p, i) => `
        <tr><td><b>${esc(p.name)}</b><span class="muted" style="display:block;font-size:12px">${esc([p.brand, p.quantity].filter(Boolean).join(" · "))}</span></td>
          <td class="num">${num(p.kcal)}</td><td class="num">${p.protein != null ? num(p.protein) + " g" : "–"}</td><td class="num">${p.fiber != null ? num(p.fiber) + " g" : "–"}</td>
          <td>${vegBadge(p.veg)}</td>
          <td style="white-space:nowrap">${saved.has(p.code) ? `<span class="muted">Saved ✓</span>` : `<button data-off="${i}">Save</button>`}</td></tr>`).join("")}</tbody></table>
        <p class="muted" style="font-size:12px;margin:6px 0 0">Values per 100 g (or 100 ml).</p>`;
    };
    sh.querySelector(".off-res").onclick = async ev => {
      const b = ev.target.closest("[data-off]"); if (!b) return;
      const p = offList[+b.dataset.off];
      if (p.veg === "no" && !confirm(`Open Food Facts says "${p.name}" is not vegetarian. Save it anyway?`)) return;
      b.disabled = true;
      try {
        const { quantity, ...food } = p;
        await refresh(await api("POST", "/api/myfoods", food));
        b.outerHTML = `<span class="muted">Saved ✓</span>`; render();
        toast(`Saved "${p.name}". Find it in the food list and the food diary.`);
      } catch (err) { b.disabled = false; toast(err.message); }
    };
  }
  $f("#fdOffBtn").onclick = offDialog;
  for (const id of ["#fdOwn", "#fdOff"]) $f(id).addEventListener("click", ev => { if (ev.target === $f(id) || ev.target.closest("[data-close]")) $f(id).classList.remove("show"); });

  let inited = false;
  window.initFoods = () => {
    if (inited) return render();
    inited = true;
    NUTRITION.loadFoods().then(list => {
      $f("#fdTotal").textContent = NUTRITION.rawCount().toLocaleString("en-US");
      render();
    }).catch(err => { inited = false; $f("#fdRows").innerHTML = `<tr><td colspan="8" class="muted">Couldn't load foods: ${esc(err.message)}</td></tr>`; });
  };
})();
