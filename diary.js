// Food diary tab: log what you eat, daily totals vs goals, all vitamins and
// minerals, a weekly check of nutrients vegetarians often miss, and recipes.
// Uses NUTRITION (nutrition.js) and helpers from index.html.
(() => {
  const root = document.getElementById("tab-diary");
  const { NUT, META, VEG_CHECK, num } = NUTRITION;
  const MEALS = [["breakfast", "Breakfast"], ["lunch", "Lunch"], ["dinner", "Dinner"], ["snacks", "Snacks"]];
  const iso = d => d.toLocaleDateString("en-CA");
  let day = iso(new Date());

  root.innerHTML = `
    <div class="chart-head" style="margin-bottom:14px">
      <div class="row" style="align-items:center;gap:6px">
        <button id="dyPrev" aria-label="Previous day">◀</button>
        <input type="date" id="dyDate">
        <button id="dyNext" aria-label="Next day">▶</button>
        <button id="dyToday" class="link">Today</button>
      </div>
      <div class="row" style="gap:8px;align-items:center">
        <button id="dyImport" title="Import meals exported from Foodvisor as a CSV file">⇪ Import meals (CSV)…</button>
        <input type="file" id="dyImportFile" accept=".csv,text/csv" hidden>
        <button class="primary" id="dyAddBtn">+ Add food</button>
      </div>
    </div>
    <section class="card"><h2 id="dyTotalsTitle">Today's totals</h2><div id="dyTotals" class="goalbars"></div></section>
    <div class="meals" id="dyMeals"></div>
    <section class="card">
      <h2>Vegetarian check, last 7 days</h2>
      <p class="muted" style="margin:-6px 0 10px" id="dyWeekNote"></p>
      <div id="dyWeek"></div>
    </section>
    <section class="card">
      <details id="dyMicro"><summary>All vitamins and minerals for this day</summary><div id="dyMicroBody" style="margin-top:8px"></div></details>
    </section>
    <section class="card">
      <div class="chart-head"><h2 style="margin:0">My recipes</h2><button id="rcNew">+ New recipe</button></div>
      <p class="muted" style="margin:6px 0 10px">Save dishes you make often, like your dal or tofu stir-fry. Their nutrition per serving is worked out from the ingredients.</p>
      <table><thead><tr><th>Recipe</th><th class="num">Servings</th><th class="num">kcal / serving</th><th class="num">Protein</th><th class="num">Fiber</th><th></th></tr></thead><tbody id="rcRows"></tbody></table>
    </section>
    <div id="dyAdd" class="overlay"><div class="sheet" role="dialog" aria-modal="true"></div></div>
    <div id="dyImp" class="overlay"><div class="sheet" role="dialog" aria-modal="true" style="max-width:560px"></div></div>
    <div id="rcEdit" class="overlay"><div class="sheet" role="dialog" aria-modal="true"></div></div>`;
  const $d = s => root.querySelector(s);

  const itemName = e => {
    if (e.kind === "meal") return e.name || "Imported meal";
    if (e.kind === "recipe") return DATA.recipes.find(r => r.id === e.ref)?.name || e.name || "Deleted recipe";
    return NUTRITION.food(e.ref)?.short || e.name || "Unknown food";
  };
  const amountText = e => e.kind === "meal" ? `${e.grams ? num(e.grams) + " g · " : ""}imported from ${e.source === "foodvisor" ? "Foodvisor" : "a file"}` : e.kind === "recipe" ? `${num(e.servings)} serving${e.servings == 1 ? "" : "s"}` : (e.label || `${num(e.grams)} g`);

  // ---------- daily view ----------
  function renderTotals() {
    const s = DATA.settings, t = NUTRITION.forDay(DATA.diary, DATA.recipes, day);
    const isToday = day === iso(new Date());
    $d("#dyTotalsTitle").textContent = isToday ? "Today's totals" : `Totals for ${fmtDate(day)}`;
    const rows = [
      ["Calories", t.kcal, s.kcalGoal, "kcal", "limit"],
      ["Protein", t.protein, s.proteinGoal, "g", "target"],
      ["Fiber", t.fiber, s.fiberGoal, "g", "target"],
      ["Carbohydrates", t.carbs, null, "g"],
      ["Fat", t.fat, null, "g"],
    ];
    $d("#dyTotals").innerHTML = rows.map(([label, v, goal, unit, kind]) => {
      const pct = goal ? Math.min(100, (v || 0) / goal * 100) : null;
      const over = kind === "limit" && goal && v > goal;
      const left = goal ? (kind === "limit" ? (v > goal ? `${num(v - goal)} ${unit} over` : `${num(goal - (v || 0))} ${unit} left`) : (v >= goal ? "goal reached ✓" : `${num(goal - (v || 0))} ${unit} to go`)) : "";
      return `<div class="gb"><div class="gb-top"><span>${label}</span><span><strong>${num(v || 0)}</strong>${goal ? ` / ${num(goal)}` : ""} ${unit}</span></div>
        ${goal ? `<div class="bar"><div style="width:${pct}%;background:${over ? "var(--status-serious)" : "var(--series-1)"}"></div></div><div class="muted gb-sub">${left}</div>` : ""}</div>`;
    }).join("");
  }

  function renderMeals() {
    const items = DATA.diary.filter(e => e.date === day);
    $d("#dyMeals").innerHTML = MEALS.map(([key, label]) => {
      const L = items.filter(e => e.meal === key);
      const kcal = L.reduce((t, e) => t + (NUTRITION.forDiary(e, DATA.recipes).kcal || 0), 0);
      return `<section class="card meal"><div class="chart-head"><h2 style="margin:0">${label}</h2><span class="muted">${L.length ? num(kcal) + " kcal" : ""}</span></div>
        <table>${L.map(e => {
          const n = NUTRITION.forDiary(e, DATA.recipes);
          return `<tr data-id="${e.id}"><td><div class="fname"><b>${esc(itemName(e))}</b><span class="muted">${esc(amountText(e))}${e.kind === "recipe" ? " · recipe" : ""}</span></div></td>
            <td class="num">${num(n.kcal || 0)} kcal</td><td class="num muted">${num(n.protein || 0)} g protein</td>
            <td style="white-space:nowrap;text-align:right">${e.kind === "meal" ? "" : `<button class="link" data-act="edit">Edit</button>`}<button class="link danger" data-act="del" aria-label="Remove">✕</button></td></tr>`;
        }).join("")}</table>
        <button class="link" data-addmeal="${key}">+ Add to ${label.toLowerCase()}</button></section>`;
    }).join("");
  }

  function renderWeek() {
    const end = new Date(day + "T00:00"), days = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(end); d.setDate(d.getDate() - i); days.push(iso(d)); }
    const logged = days.filter(d => DATA.diary.some(e => e.date === d));
    $d("#dyWeekNote").textContent = logged.length
      ? `Average per day over the ${logged.length} day${logged.length > 1 ? "s" : ""} you logged food (${fmtDate(days[0])} to ${fmtDate(days[6])}). Vitamin B12 and D are rare in plant foods, so many vegetarians use fortified foods or supplements. Ask your coach or doctor what's right for you.`
      : "Log some meals to see how you're doing on the nutrients vegetarians most often miss.";
    if (!logged.length) { $d("#dyWeek").innerHTML = ""; return; }
    const tot = {};
    for (const d of logged) NUTRITION.add(tot, NUTRITION.forDay(DATA.diary, DATA.recipes, d));
    const lines = DATA.diary.filter(e => logged.includes(e.date)), miss = NUTRITION.missing(lines, DATA.recipes);
    $d("#dyWeek").innerHTML = `<table><thead><tr><th>Nutrient</th><th class="num">Average per day</th><th class="num">Target</th><th>Progress to target</th><th>Status</th></tr></thead><tbody>` +
      VEG_CHECK.map(k => {
        const m = META[k], avg = (tot[k] || 0) / logged.length;
        const target = k === "protein" ? (DATA.settings.proteinGoal || m.dv) : m.dv;
        const pct = avg / target * 100, gap = (miss[k] || 0) / lines.length;
        const st = pct >= 90 ? ["good", "✓", "On track"] : pct >= 50 ? ["warning", "!", "A bit low"] : ["critical", "✕", "Low"];
        const note = miss[k] ? `<div class="miss">⚠ no data for ${miss[k]} of ${lines.length} items${gap > 0.5 ? ": the real amount is probably higher" : ""}</div>` : "";
        return `<tr><td>${m.label}${note}</td><td class="num">${num(avg)} ${m.unit}</td><td class="num muted">${num(target)} ${m.unit}</td>
          <td style="white-space:nowrap"><span class="pct">${Math.round(pct)}%</span>${NUTRITION.bar(pct)}</td>
          <td><span class="status ${st[0]}"><span class="ico" aria-hidden="true">${st[1]}</span>${st[2]}</span>${pct < 90 ? `<div class="tgt">${num(target - avg)} ${m.unit} more a day</div>` : ""}</td></tr>`;
      }).join("") + `</tbody></table><p class="muted nlegend">The <b>mark</b> on each bar is your daily target. Reach it and the bar turns green.</p>`;
  }

  function renderMicro() {
    if (!$d("#dyMicro").open) return;
    const S = DATA.settings, lines = DATA.diary.filter(e => e.date === day);
    $d("#dyMicroBody").innerHTML = window.nutrientPanel(NUTRITION.forDay(DATA.diary, DATA.recipes, day),
      { goals: { kcal: S.kcalGoal, protein: S.proteinGoal, fiber: S.fiberGoal }, missing: NUTRITION.missing(lines, DATA.recipes), lines: lines.length });
  }

  function renderRecipes() {
    $d("#rcRows").innerHTML = DATA.recipes.map(r => {
      const n = NUTRITION.forRecipe(r).perServing;
      return `<tr data-id="${r.id}"><td><b>${esc(r.name)}</b><div class="muted" style="font-size:12px">${r.items.length} ingredient${r.items.length > 1 ? "s" : ""}</div></td>
        <td class="num">${num(r.servings)}</td><td class="num">${num(n.kcal || 0)}</td><td class="num">${num(n.protein || 0)} g</td><td class="num">${num(n.fiber || 0)} g</td>
        <td style="white-space:nowrap;text-align:right"><button class="link" data-act="log">+ Diary</button><button class="link" data-act="edit">Edit</button><button class="link danger" data-act="del">Delete</button></td></tr>`;
    }).join("") || `<tr><td colspan="6" class="muted">No recipes yet.</td></tr>`;
  }

  async function render() {
    await NUTRITION.loadFoods();
    $d("#dyDate").value = day;
    renderTotals(); renderMeals(); renderWeek(); renderMicro(); renderRecipes();
  }
  window.renderDiary = () => { if (!root.hidden) render(); };

  // ---------- food picker (used by "add food" and the recipe editor) ----------
  function picker(box, { recipes, onPick }) {
    box.innerHTML = `<input type="text" class="pk-q" placeholder="Search foods${recipes ? " and recipes" : ""}… e.g. lentils, oats, yogurt" style="width:100%"><div class="pk-list"></div>`;
    const q = box.querySelector(".pk-q"), list = box.querySelector(".pk-list");
    const favs = () => (DATA.favorites || []).map(NUTRITION.food).filter(Boolean);
    const recent = () => {
      const seen = new Set(), out = [];
      for (const e of DATA.diary.slice().reverse()) {
        const k = e.kind + ":" + e.ref;
        if (seen.has(k)) continue; seen.add(k);
        if (e.kind === "food" && NUTRITION.food(e.ref)) out.push({ kind: "food", f: NUTRITION.food(e.ref) });
        if (e.kind === "recipe" && recipes && DATA.recipes.some(r => r.id === e.ref)) out.push({ kind: "recipe", r: DATA.recipes.find(r => r.id === e.ref) });
        if (out.length >= 8) break;
      }
      return out;
    };
    function show() {
      const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      let rows = [];
      if (!words.length) {
        const rec = recent();
        if (rec.length) rows.push({ head: "Recent" }, ...rec);
        if (recipes && DATA.recipes.length) rows.push({ head: "My recipes" }, ...DATA.recipes.map(r => ({ kind: "recipe", r })));
        const fv = favs();
        if (fv.length) rows.push({ head: "★ Favourites" }, ...fv.map(f => ({ kind: "food", f })));
        if (!rows.length) rows.push({ head: "Type to search 2,497 foods" });
      } else {
        if (recipes) rows.push(...DATA.recipes.filter(r => words.every(w => r.name.toLowerCase().includes(w))).map(r => ({ kind: "recipe", r })));
        const favSet = new Set(DATA.favorites || []);
        const found = NUTRITION.foods().filter(f => words.every(w => f.lc.includes(w)))
          .sort((a, b) => (favSet.has(b.id) - favSet.has(a.id)) || a.short.length - b.short.length).slice(0, 40);
        rows.push(...found.map(f => ({ kind: "food", f })));
        if (!rows.length) rows.push({ head: "No foods match" });
      }
      list.innerHTML = rows.map((r, i) => r.head ? `<div class="pk-head">${esc(r.head)}</div>`
        : r.kind === "recipe" ? `<button class="pk-item" data-i="${i}"><b>${esc(r.r.name)}</b><span class="muted">recipe · ${num(NUTRITION.forRecipe(r.r).perServing.kcal || 0)} kcal per serving</span></button>`
        : `<button class="pk-item" data-i="${i}"><b>${(DATA.favorites || []).includes(r.f.id) ? "★ " : ""}${esc(r.f.short)}</b><span class="muted">${esc(r.f.cat)} · ${num(r.f.kcal)} kcal, ${num(r.f.protein)} g protein per 100 g</span></button>`).join("");
      list._rows = rows;
    }
    q.addEventListener("input", show);
    list.addEventListener("click", ev => { const b = ev.target.closest(".pk-item"); if (b) onPick(list._rows[+b.dataset.i]); });
    show();
    setTimeout(() => q.focus(), 50);
  }

  // amount chooser for a picked food / recipe; returns a function giving {grams|servings,label}
  function amountForm(box, pick, preset = {}) {
    if (pick.kind === "recipe") {
      box.innerHTML = `<div class="row" style="align-items:end"><label>Servings <input type="number" class="am-q" min="0.05" step="0.25" value="${preset.servings || 1}" style="width:90px"></label><div class="am-prev muted"></div></div>`;
      const qEl = box.querySelector(".am-q"), prev = box.querySelector(".am-prev");
      const val = () => ({ servings: +qEl.value || 0 });
      const upd = () => { const n = NUTRITION.add({}, NUTRITION.forRecipe(pick.r).perServing, val().servings); prev.innerHTML = macroLine(n); };
      qEl.addEventListener("input", upd); upd();
      return val;
    }
    const f = pick.f, U = NUTRITION.units(f);
    let unit = preset.unit || (f.portion ? "portion" : "g"), qty = preset.qty ?? (unit === "g" ? 100 : 1);
    box.innerHTML = `<div class="row" style="align-items:end">
      <label>Amount <input type="number" class="am-q" min="0" step="any" value="${qty}" style="width:90px"></label>
      <label>Unit <select class="am-u">${U.map(u => `<option value="${u.key}" ${u.key === unit ? "selected" : ""}>${esc(u.label)}${u.key === "portion" ? ` (${u.grams} g)` : ""}</option>`).join("")}</select></label>
      <div class="am-prev muted"></div></div>`;
    const qEl = box.querySelector(".am-q"), uEl = box.querySelector(".am-u"), prev = box.querySelector(".am-prev");
    const val = () => {
      const u = U.find(x => x.key === uEl.value), q = +qEl.value || 0, grams = q * u.grams;
      return { grams, label: u.key === "g" ? `${num(q)} g` : `${num(q)} × ${u.label} (${num(grams)} g)`, unit: u.key, qty: q };
    };
    const upd = () => { prev.innerHTML = macroLine(NUTRITION.forFood(f, val().grams)); };
    uEl.addEventListener("change", () => { qEl.value = uEl.value === "g" ? (f.portion ? Math.round(f.portion[1]) : 100) : 1; upd(); });
    qEl.addEventListener("input", upd); upd();
    return val;
  }
  const macroLine = n => `<strong>${num(n.kcal || 0)} kcal</strong> · ${num(n.protein || 0)} g protein · ${num(n.carbs || 0)} g carbs · ${num(n.fat || 0)} g fat · ${num(n.fiber || 0)} g fiber`;

  // ---------- add / edit a diary line ----------
  function openAdd({ meal, kind, ref, edit } = {}) {
    const ov = $d("#dyAdd"), sheet = ov.querySelector(".sheet");
    const defMeal = meal || edit?.meal || (() => { const h = new Date().getHours(); return h < 11 ? "breakfast" : h < 16 ? "lunch" : h < 21 ? "dinner" : "snacks"; })();
    sheet.innerHTML = `<div class="chart-head"><h3 style="margin:0">${edit ? "Change amount" : "Add food"}</h3><button class="link" data-close style="font-size:20px" aria-label="Close">×</button></div>
      <div class="row" style="margin:10px 0"><label>Day <input type="date" class="ad-date" value="${edit?.date || day}"></label>
      <label>Meal <select class="ad-meal">${MEALS.map(([k, l]) => `<option value="${k}" ${k === defMeal ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
      <div class="ad-pick"></div><div class="ad-chosen" hidden></div>
      <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="primary ad-save" disabled>${edit ? "Save" : "Add"}</button></div>`;
    ov.classList.add("show");
    let getVal = null, chosen = null;
    const choose = (pick, preset) => {
      chosen = pick;
      sheet.querySelector(".ad-pick").hidden = true;
      const c = sheet.querySelector(".ad-chosen"); c.hidden = false;
      const title = pick.kind === "recipe" ? pick.r.name : pick.f.short;
      c.innerHTML = `<div class="chosen-name"><b>${esc(title)}</b>${edit ? "" : ` <button class="link ad-change">change</button>`}</div><div class="ad-amount"></div>`;
      getVal = amountForm(c.querySelector(".ad-amount"), pick, preset);
      c.querySelector(".ad-change")?.addEventListener("click", () => { c.hidden = true; sheet.querySelector(".ad-pick").hidden = false; sheet.querySelector(".ad-save").disabled = true; });
      sheet.querySelector(".ad-save").disabled = false;
    };
    if (edit) {
      const pick = edit.kind === "recipe" ? { kind: "recipe", r: DATA.recipes.find(r => r.id === edit.ref) } : { kind: "food", f: NUTRITION.food(edit.ref) };
      if (!pick.r && !pick.f) { toast("This food no longer exists"); ov.classList.remove("show"); return; }
      const unit = edit.label && !/ g$/.test(edit.label) ? "portion" : "g";
      const u = pick.f && NUTRITION.units(pick.f).find(x => x.key === unit);
      choose(pick, edit.kind === "recipe" ? { servings: edit.servings } : { unit, qty: u ? +(edit.grams / u.grams).toFixed(2) : edit.grams });
    } else {
      picker(sheet.querySelector(".ad-pick"), { recipes: true, onPick: p => choose(p) });
      if (kind === "food" && ref != null) choose({ kind: "food", f: NUTRITION.food(ref) });
      if (kind === "recipe" && ref != null) choose({ kind: "recipe", r: DATA.recipes.find(r => r.id === ref) });
    }
    sheet.querySelector(".ad-save").onclick = async () => {
      const v = getVal(), date = sheet.querySelector(".ad-date").value, mealSel = sheet.querySelector(".ad-meal").value;
      const body = chosen.kind === "recipe"
        ? { date, meal: mealSel, kind: "recipe", ref: chosen.r.id, servings: v.servings, name: chosen.r.name }
        : { date, meal: mealSel, kind: "food", ref: chosen.f.id, grams: v.grams, label: v.label, name: chosen.f.short };
      try {
        await refresh(await api(edit ? "PUT" : "POST", edit ? "/api/diary/" + edit.id : "/api/diary", body));
        ov.classList.remove("show"); day = date; render(); toast(edit ? "Saved" : "Added to your diary");
      } catch (err) { toast(err.message); }
    };
  }
  window.openDiaryAdd = async opts => {
    await NUTRITION.loadFoods();
    showTab("diary");
    openAdd(opts);
  };

  // ---------- recipe editor ----------
  function openRecipe(r) {
    const ov = $d("#rcEdit"), sheet = ov.querySelector(".sheet");
    const draft = r ? structuredClone(r) : { name: "", servings: 2, note: "", items: [] };
    sheet.innerHTML = `<div class="chart-head"><h3 style="margin:0">${r ? "Edit recipe" : "New recipe"}</h3><button class="link" data-close style="font-size:20px" aria-label="Close">×</button></div>
      <div class="row" style="margin:10px 0"><label style="flex:1;min-width:200px">Name <input type="text" class="rc-name" value="${esc(draft.name)}" placeholder="e.g. Lentil and spinach dal"></label>
      <label>Servings <input type="number" class="rc-serv" min="1" step="1" value="${draft.servings}" style="width:80px"></label></div>
      <h4>Ingredients (for the whole dish)</h4>
      <table class="rc-items"></table>
      <details class="rc-adder" ${draft.items.length ? "" : "open"}><summary>+ Add an ingredient</summary><div class="rc-pick" style="margin-top:8px"></div><div class="rc-amt"></div></details>
      <div class="rc-sum muted" style="margin-top:12px"></div>
      <label style="display:flex;flex-direction:column;gap:4px;margin-top:10px;font-size:13px;color:var(--text-secondary)">Notes <input type="text" class="rc-note" value="${esc(draft.note || "")}" placeholder="optional"></label>
      <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="primary rc-save">Save recipe</button></div>`;
    ov.classList.add("show");
    const drawItems = () => {
      sheet.querySelector(".rc-items").innerHTML = draft.items.map((it, i) => {
        const f = NUTRITION.food(it.foodId);
        return `<tr><td>${esc(f?.short || "Unknown food")}</td><td class="num"><input type="number" min="0.1" step="any" value="${it.grams}" data-g="${i}" style="width:80px"> g</td>
          <td class="num muted">${f ? num(NUTRITION.forFood(f, it.grams).kcal) + " kcal" : ""}</td><td><button class="link danger" data-rm="${i}" aria-label="Remove">✕</button></td></tr>`;
      }).join("") || `<tr><td class="muted">No ingredients yet.</td></tr>`;
      const serv = +sheet.querySelector(".rc-serv").value || 1;
      const t = NUTRITION.forRecipe({ ...draft, servings: serv });
      sheet.querySelector(".rc-sum").innerHTML = draft.items.length ? `Per serving (${num(t.gramsPerServing)} g): ${macroLine(t.perServing)}` : "";
    };
    picker(sheet.querySelector(".rc-pick"), {
      recipes: false,
      onPick: p => {
        const amt = sheet.querySelector(".rc-amt");
        amt.innerHTML = `<div class="chosen-name" style="margin-top:8px"><b>${esc(p.f.short)}</b></div><div class="rc-a"></div><button class="rc-addit" style="margin-top:8px">Add ingredient</button>`;
        const get = amountForm(amt.querySelector(".rc-a"), p);
        amt.querySelector(".rc-addit").onclick = () => {
          const v = get(); if (!v.grams) return toast("Enter an amount");
          draft.items.push({ foodId: p.f.id, grams: Math.round(v.grams * 10) / 10 });
          amt.innerHTML = ""; sheet.querySelector(".rc-pick .pk-q").value = ""; sheet.querySelector(".rc-pick .pk-q").dispatchEvent(new Event("input"));
          drawItems();
        };
      },
    });
    sheet.querySelector(".rc-items").addEventListener("input", ev => { const i = ev.target.dataset.g; if (i != null) { draft.items[i].grams = +ev.target.value || 0; drawItems(); sheet.querySelector(`[data-g="${i}"]`).focus(); } });
    sheet.querySelector(".rc-items").addEventListener("click", ev => { const i = ev.target.dataset.rm; if (i != null) { draft.items.splice(i, 1); drawItems(); } });
    sheet.querySelector(".rc-serv").addEventListener("input", drawItems);
    drawItems();
    sheet.querySelector(".rc-save").onclick = async () => {
      const body = { name: sheet.querySelector(".rc-name").value, servings: sheet.querySelector(".rc-serv").value, note: sheet.querySelector(".rc-note").value, items: draft.items };
      try { await refresh(await api(r ? "PUT" : "POST", r ? "/api/recipes/" + r.id : "/api/recipes", body)); ov.classList.remove("show"); render(); toast("Recipe saved"); }
      catch (err) { toast(err.message); }
    };
  }

  // ---------- events ----------
  const shift = n => { const d = new Date(day + "T00:00"); d.setDate(d.getDate() + n); day = iso(d); render(); };
  $d("#dyPrev").onclick = () => shift(-1);
  $d("#dyNext").onclick = () => shift(1);
  $d("#dyToday").onclick = () => { day = iso(new Date()); render(); };
  $d("#dyDate").onchange = ev => { if (ev.target.value) { day = ev.target.value; render(); } };
  $d("#dyAddBtn").onclick = () => openAdd();
  $d("#rcNew").onclick = () => openRecipe(null);
  $d("#dyMicro").addEventListener("toggle", renderMicro);
  // ---------- import meals from a CSV (Foodvisor export: one row per meal, with nutrient totals) ----------
  function parseCsv(t) {
    const rows = []; let row = [], f = "", q = false;
    t = t.replace(/^\uFEFF/, "");
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n") { row.push(f.replace(/\r$/, "")); rows.push(row); row = []; f = ""; }
      else f += c;
    }
    if (f || row.length) { row.push(f.replace(/\r$/, "")); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  }
  // Foodvisor column -> our nutrient key. Its "Cholesterol (g)" column holds milligrams.
  const FV = { "Calories": "kcal", "Carbohydrates": "carbs", "Fibers": "fiber", "Proteins": "protein", "Fat": "fat", "Saturated fat": "satfat", "Sugars": "sugar",
    "Omega 3": "ala", "Omega 6": "omega6", "Cholesterol": "cholesterol", "Calcium": "calcium", "Iron": "iron", "Magnesium": "magnesium", "Potassium": "potassium",
    "Zinc": "zinc", "Phosphorus": "phosphorus", "Selenium": "selenium", "Sodium": "sodium", "Copper": "copper", "Manganese": "manganese",
    "Vitamin B12": "vitB12", "Vitamin D": "vitD", "Vitamin B9": "folate", "Vitamin C": "vitC", "Vitamin E": "vitE", "Vitamin K1": "vitK", "Vitamin B6": "vitB6",
    "Vitamin B1": "thiamin", "Vitamin B2": "riboflavin", "Vitamin B3": "niacin", "Water": "water" };
  const MEAL_OF = t => /breakfast/i.test(t) ? "breakfast" : /lunch/i.test(t) ? "lunch" : /dinner|supper/i.test(t) ? "dinner" : "snacks";
  function mealsFromCsv(text) {
    const rows = parseCsv(text), h = rows[0] || [];
    const col = name => h.indexOf(name), base = s => s.replace(/\s*\(.*$/, "").trim();
    const iDate = col("Date"), iMeal = col("Meal type"), iList = col("Food list"), iQty = h.findIndex(x => /^Quantity/.test(x));
    if (iDate < 0 || iMeal < 0 || !h.some(x => /^Calories/.test(x))) throw new Error("This doesn't look like a Foodvisor meals export (it needs Date, Meal type and Calories columns).");
    const iRet = h.findIndex(x => /Vitamin A Retinol/.test(x)), iBk = h.findIndex(x => /Vitamin A βk/.test(x));
    const out = [];
    for (const r of rows.slice(1)) {
      const date = (r[iDate] || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      const nutr = {};
      h.forEach((name, i) => {
        const k = FV[base(name)], v = r[i] === "" || r[i] == null ? null : Number(r[i]);
        if (!k || v == null || !isFinite(v) || v < 0) return;
        // drop impossible values (e.g. thousands of times the daily amount in one meal)
        if (META[k]?.dv && k !== "kcal" && v > META[k].dv * 25) return;
        nutr[k] = v;
      });
      // vitamin A as retinol activity: retinol + beta-carotene / 12
      const ret = Number(r[iRet]), bk = Number(r[iBk]);
      if (r[iRet] !== "" && r[iRet] != null || r[iBk] !== "" && r[iBk] != null) nutr.vitA = (isFinite(ret) ? ret : 0) + (isFinite(bk) ? bk / 12 : 0);
      if (nutr.kcal == null) continue;
      const name = (r[iList] || "").trim() || "Imported meal", meal = MEAL_OF(r[iMeal] || "");
      out.push({ date, meal, name, grams: iQty >= 0 && r[iQty] !== "" ? Number(r[iQty]) : null, nutr, source: "foodvisor", importKey: `foodvisor|${date}|${r[iMeal]}|${name}` });
    }
    return out;
  }
  $d("#dyImport").onclick = () => $d("#dyImportFile").click();
  $d("#dyImportFile").addEventListener("change", async ev => {
    const file = ev.target.files[0]; ev.target.value = "";
    if (!file) return;
    const dlg = $d("#dyImp"), sheet = dlg.querySelector(".sheet");
    let meals;
    try { meals = mealsFromCsv(await file.text()); } catch (err) { return toast(err.message, 6000); }
    if (!meals.length) return toast("No meals found in that file.");
    const have = new Set(DATA.diary.map(e => e.importKey).filter(Boolean));
    const fresh = meals.filter(m => !have.has(m.importKey));
    const dates = meals.map(m => m.date).sort(), days = new Set(fresh.map(m => m.date));
    const clash = [...days].filter(d => DATA.diary.some(e => e.date === d && e.kind !== "meal")).length;
    sheet.innerHTML = `<div class="chart-head"><h3 style="margin:0">Import meals</h3><button class="link" data-close style="font-size:20px" aria-label="Close">×</button></div>
      <p><b>${meals.length} meals</b> from ${fmtDate(dates[0])} to ${fmtDate(dates[dates.length - 1])}.</p>
      <ul style="padding-left:20px;margin:0 0 10px">
        <li>${fresh.length ? `<b>${fresh.length}</b> new meal${fresh.length > 1 ? "s" : ""} on ${days.size} day${days.size > 1 ? "s" : ""} will be added to your food diary.` : "All of them are already in your diary."}</li>
        ${meals.length - fresh.length ? `<li>${meals.length - fresh.length} already imported before: skipped.</li>` : ""}
        ${clash ? `<li>⚠️ On ${clash} of those days you also logged food here. If it's the same food, that day will count it twice.</li>` : ""}
      </ul>
      <p class="muted">Each meal comes in with its totals (calories, protein, fiber, vitamins and minerals) and the list of foods as its name. Empty values in the file stay unknown, not zero.</p>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button data-close>Cancel</button><button class="primary" id="dyImpGo" ${fresh.length ? "" : "disabled"}>Import ${fresh.length || ""} meals</button></div>`;
    dlg.classList.add("show");
    sheet.querySelector("#dyImpGo").onclick = async () => {
      try {
        await refresh(await api("POST", "/api/diary/import", { meals: fresh }));
        dlg.classList.remove("show");
        day = [...days].sort().pop(); render();
        toast(`${fresh.length} meals imported`);
      } catch (err) { toast(err.message, 6000); }
    };
  });
  $d("#dyImp").addEventListener("click", ev => { if (ev.target.id === "dyImp" || ev.target.closest("[data-close]")) $d("#dyImp").classList.remove("show"); });

  $d("#dyMeals").addEventListener("click", async ev => {
    const m = ev.target.dataset.addmeal; if (m) return openAdd({ meal: m });
    const act = ev.target.dataset.act; if (!act) return;
    const e = DATA.diary.find(x => x.id === ev.target.closest("tr").dataset.id);
    if (act === "edit") openAdd({ edit: e });
    if (act === "del") { try { await refresh(await api("DELETE", "/api/diary/" + e.id)); render(); } catch (err) { toast(err.message); } }
  });
  $d("#rcRows").addEventListener("click", async ev => {
    const act = ev.target.dataset.act; if (!act) return;
    const r = DATA.recipes.find(x => x.id === ev.target.closest("tr").dataset.id);
    if (act === "edit") openRecipe(r);
    if (act === "log") openAdd({ kind: "recipe", ref: r.id });
    if (act === "del" && confirm(`Delete the recipe "${r.name}"?`)) { try { await refresh(await api("DELETE", "/api/recipes/" + r.id)); render(); toast("Recipe deleted"); } catch (err) { toast(err.message); } }
  });
  for (const ov of [$d("#dyAdd"), $d("#rcEdit")]) ov.addEventListener("click", ev => { if (ev.target === ov || ev.target.closest("[data-close]")) ov.classList.remove("show"); });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") { $d("#dyAdd").classList.remove("show"); $d("#rcEdit").classList.remove("show"); } });
})();
