// 🛒 The healthy shop (2026-12-21, the user asked, from an idea in K-Fitness; our own design, items and text). Points come
// from badges and from each day's good habits; they buy healthy treats (all kinds of nuts, smoothies, fruit and the like).
// A treat bought waits in "Your treats" until you mark it eaten; one not eaten yet can be given back for its points.
// Kind on purpose (like the 🔥 kind streak): nothing is ever taken away for a missed day.
// 🎁 Presents on the route were taken out (2026-12-22); what was given and found still counts: `gave` = the present's id; one found has `from`, its own icon and name, cost 0.
// Data: DATA.shop [{ id, date, time, item, cost, eaten, gave, from, icon, name, portion }] (POST /api/shop, PUT /api/shop/<id> {eaten}, DELETE /api/shop/<id>).
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const n0 = v => Math.round(v).toLocaleString("en-GB");
  const START = () => DATA.settings.achStart || "2026-12-21";   // points count from the competition's start, like the badges

  // [id, icon, name, portion, kcal, group]. Price: a third of the kcal, rounded to 5 (healthy food should come easily)
  const ITEMS = [
    ["almonds", "🌰", "Almonds", "a handful, 30 g", 175, "nuts"], ["walnuts", "🌰", "Walnuts", "a handful, 30 g", 195, "nuts"],
    ["cashews", "🌰", "Cashews", "a handful, 30 g", 165, "nuts"], ["pistachios", "🌰", "Pistachios", "in their shells, 60 g", 170, "nuts"],
    ["hazelnuts", "🌰", "Hazelnuts", "a handful, 30 g", 190, "nuts"], ["brazil", "🌰", "Brazil nuts", "three nuts, 15 g", 100, "nuts"],
    ["pecans", "🌰", "Pecans", "a handful, 30 g", 205, "nuts"], ["macadamias", "🌰", "Macadamias", "a handful, 30 g", 215, "nuts"],
    ["peanuts", "🥜", "Peanuts", "dry roasted, 30 g", 170, "nuts"], ["pine", "🌰", "Pine nuts", "a spoonful, 15 g", 100, "nuts"],
    ["mixed", "🥜", "Mixed nuts", "a handful, 30 g", 180, "nuts"], ["trail", "🥜", "Trail mix", "nuts and raisins, 40 g", 190, "nuts"],
    ["berry", "🫐", "Berry smoothie", "a glass, 300 ml", 160, "smoothies"], ["strawbana", "🍓", "Strawberry & banana smoothie", "a glass, 300 ml", 180, "smoothies"],
    ["green", "🥝", "Green smoothie", "spinach, apple and kiwi, 300 ml", 140, "smoothies"], ["mango", "🥭", "Mango & yogurt smoothie", "a glass, 300 ml", 200, "smoothies"],
    ["pbbanana", "🍌", "Banana, oats & peanut butter shake", "a glass, 300 ml", 290, "smoothies"], ["tropical", "🍍", "Pineapple & coconut smoothie", "a glass, 300 ml", 170, "smoothies"],
    ["yogurt", "🍯", "Greek yogurt, honey & walnuts", "a bowl, 170 g", 230, "more"], ["choc", "🍫", "Dark chocolate 85%", "two squares, 20 g", 120, "more"],
    ["dates", "🌴", "Medjool dates", "two dates, 48 g", 130, "more"], ["applepb", "🍎", "Apple with peanut butter", "an apple and a spoonful", 190, "more"],
    ["hummus", "🥕", "Hummus with carrot sticks", "50 g and a carrot", 150, "more"], ["popcorn", "🍿", "Plain popcorn", "a bowl, 25 g", 95, "more"],
    ["berries", "🍓", "A bowl of berries", "150 g", 75, "more"], ["avocado", "🥑", "Rice cakes with avocado", "two cakes, half an avocado", 200, "more"],
    // 🚫 forbidden (the user asked for a few, 10 at most): dearer (half the kcal, never under 50), one of each a week, never on offer
    ["crisps", "🥔", "Crisps", "a small bag, 25 g", 130, "banned"], ["redbull", "🥫", "Sugar-free Red Bull", "a can, 250 ml", 10, "banned"],
    ["pizza", "🍕", "Pizza", "two slices", 570, "banned"], ["fries", "🍟", "Chips (fries)", "a portion, 150 g", 470, "banned"],
    ["burger", "🍔", "Burger", "one, in a bun", 500, "banned"], ["doughnut", "🍩", "Doughnut", "one, glazed", 260, "banned"],
    ["icecream", "🍦", "Ice cream", "two scoops", 270, "banned"], ["chocbar", "🍫", "Chocolate bar", "one, 50 g", 260, "banned"],
    ["cookies", "🍪", "Cookies", "two big ones", 300, "banned"], ["beer", "🍺", "Beer", "a pint", 210, "banned"],
  ].map(([id, icon, name, portion, kcal, group]) => ({ id, icon, name, portion, kcal, group,
    price: group === "banned" ? Math.max(50, Math.round(kcal / 2 / 5) * 5) : Math.max(5, Math.round(kcal / 3 / 5) * 5) }));
  const GROUPS = [["nuts", "🌰 Nuts"], ["smoothies", "🥤 Smoothies"], ["more", "🍓 Fruit and more"], ["banned", "🚫 Forbidden (once in a while)"]];
  const PER_WEEK = it => it.group === "banned" ? 1 : it.group === "smoothies" ? 2 : 3;   // how many of each a week
  const WAITING_MAX = 5;   // treats bought and not eaten yet

  // this week's deal: one treat 30% off, the same all week (picked from the Monday's date)
  function deal(wk = mondayOf()) {
    let h = 0; for (const c of wk) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const H = ITEMS.filter(i => i.group !== "banned");   // the forbidden ones are never on offer
    return H[h % H.length].id;
  }
  const priceOf = it => it.id === deal() ? Math.max(5, Math.round(it.price * 0.7 / 5) * 5) : it.price;

  // where the points come from: [{ date, what, pts }], newest first
  function earnings() {
    const st = START(), out = [], S = DATA.settings;
    for (const a of DATA.achievements || []) {
      if ((a.date || "") < st) continue;
      const i = window.ACH_INFO?.(a.id); if (i?.pts) out.push({ date: a.date, what: `${i.icon} Badge: ${i.title}`, pts: i.pts });
    }
    const goal = S.stepGoal || 10000;
    for (const a of WALK.activity(DATA)) {
      if (a.date < st) continue;
      if ((a.steps || 0) >= goal) out.push({ date: a.date, what: `👟 Step goal: ${n0(a.steps)} steps`, pts: 10 });
      const km = Math.floor(WALK.dayKm(a, DATA) || 0);   // 2 points for every whole km walked that day (the user asked)
      if (km > 0) out.push({ date: a.date, what: `🚶 ${km} km walked`, pts: 2 * km });
    }
    const ex = new Map();
    for (const w of DATA.workouts || []) if (w.date >= st) ex.set(w.date, (ex.get(w.date) || 0) + 1);
    for (const [date, n] of ex) out.push({ date, what: `💪 Exercise: ${n} ${n === 1 ? "session" : "sessions"}${n > 3 ? " (3 count)" : ""}`, pts: 5 * Math.min(3, n) });
    for (const date of new Set((DATA.entries || []).filter(e => e.date >= st).map(e => e.date))) out.push({ date, what: "⚖️ Weighed in", pts: 2 });
    for (const p of DATA.pressure || []) if (p.date >= st) out.push({ date: p.date, what: "❤️ Blood pressure", pts: 2 });
    for (const m of DATA.measures || []) if (m.date >= st && m.waist != null) out.push({ date: m.date, what: "📏 Waist measured", pts: 2 });
    for (const g of DATA.giftsGot || []) if (g.pts) out.push({ date: g.date, what: `🎁 Present from ${g.fromName || "a friend"}`, pts: g.pts });
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }
  const spent = () => (DATA.shop || []).reduce((t, s) => t + (s.cost || 0), 0) + (DATA.gifts || []).reduce((t, g) => t + (g.pts || 0), 0);   // 🎁 points left on the road are spent
  const balance = () => earnings().reduce((t, e) => t + e.pts, 0) - spent();
  // a treat someone left for you (🎁) carries its own icon and name: another app's shop may have other things
  const lookOf = s => { const it = ITEMS.find(i => i.id === s.item); return { icon: s.icon || it?.icon || "🎁", name: s.name || it?.name || s.item, portion: s.portion || it?.portion || "" }; };
  const waitingNow = () => (DATA.shop || []).filter(s => !s.eaten && !s.gave);

  let root = null, shelf = localStorage.getItem("shopShelf") || GROUPS[0][0];   // one shelf at a time: nothing to scroll
  function css() {
    if (document.getElementById("shop-css")) return;
    const s = document.createElement("style"); s.id = "shop-css";
    s.textContent = `
  .sh-head { display: flex; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
  .sh-head h2 { margin: 0 0 4px; font-size: 26px; }
  .sh-coins { margin-left: auto; display: flex; align-items: center; gap: 10px; font-size: 30px; font-weight: 850; font-variant-numeric: tabular-nums; }
  .sh-coins small { display: block; font-size: 12px; font-weight: 600; color: var(--text-secondary); }
  .sh-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 12px; }
  .sh-it { background: var(--surface-2); border: 1px solid var(--border); border-radius: 18px; padding: 14px 12px 12px; text-align: center; position: relative; display: flex; flex-direction: column; gap: 3px; }
  .sh-it .ic { font-size: 46px; line-height: 1.15; filter: drop-shadow(0 4px 3px rgba(0,0,0,.25)); }
  .sh-it b { font-size: 14.5px; } .sh-it .por { font-size: 12px; color: var(--text-secondary); }
  .sh-it .pr { font-size: 19px; font-weight: 850; margin-top: 4px; } .sh-it .pr s { font-size: 13px; color: var(--text-secondary); font-weight: 600; margin-left: 4px; }
  .sh-it .left { font-size: 12px; color: var(--text-secondary); }
  .sh-it button { margin-top: 8px; align-self: center; }
  .sh-it.off { opacity: .55; }
  .sh-deal { position: absolute; top: 8px; left: 8px; background: var(--accent-2); color: #fff; font-size: 11.5px; font-weight: 800; padding: 2px 8px; border-radius: 99px; }
  .sh-shelves { display: flex; align-items: center; justify-content: space-between; gap: 8px 16px; flex-wrap: wrap; margin-bottom: 14px; } .sh-dot { background: var(--accent-2); color: #fff; font-size: 10.5px; font-weight: 800; padding: 1px 6px; border-radius: 99px; margin-left: 4px; }
  .sh-mine { display: flex; flex-wrap: wrap; gap: 10px; }
  .sh-v { display: flex; align-items: center; gap: 10px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 16px; padding: 8px 12px; }
  .sh-v .ic { font-size: 28px; }
  .sh-log { width: 100%; max-width: 680px; border-collapse: collapse; font-size: 14px; }
  .sh-log td { padding: 6px 4px; border-bottom: 1px solid var(--border); } .sh-log td:last-child { text-align: right; font-weight: 700; }
  .sh-log .plus { color: var(--goal); } .sh-log .minus { color: var(--accent-2); }`;
    document.head.appendChild(s);
  }

  function render() {
    root = document.getElementById("tab-shop");
    if (!root || root.hidden || !DATA?.settings) return;
    css();
    const today = isoDay(new Date()), wk = mondayOf(), bal = balance(), shop = DATA.shop || [];
    const waiting = waitingNow(), bought = waiting.filter(s => !s.from).length;   // presents found don't take up room
    const thisWeek = id => shop.filter(s => s.item === id && s.date >= wk && !s.from).length;
    const nextMon = new Date(wk + "T12:00"); nextMon.setDate(nextMon.getDate() + 7);
    const tile = it => {
      const left = PER_WEEK(it) - thisWeek(it.id), p = priceOf(it), can = left > 0 && bal >= p && bought < WAITING_MAX;
      return `<div class="sh-it ${left > 0 ? "" : "off"}">${it.id === deal() ? `<span class="sh-deal">−30%</span>` : ""}
        <div class="ic" aria-hidden="true">${it.icon}</div><b>${esc(it.name)}</b><div class="por">${esc(it.portion)} · ${it.kcal} kcal</div>
        <div class="pr">🪙 ${p}${p !== it.price ? `<s>${it.price}</s>` : ""}</div>
        <div class="left">${left > 0 ? `${left} left this week` : "None left this week"}</div>
        <button type="button" class="${can ? "primary" : ""}" data-sh-buy="${it.id}" ${can ? "" : "disabled"} title="${left <= 0 ? "Back on Monday" : bought >= WAITING_MAX ? "Eat one of your treats first" : bal < p ? `${p - bal} more points needed` : "Buy it"}">🛒 Buy</button></div>`;
    };
    const on = GROUPS.some(([g]) => g === shelf) ? shelf : GROUPS[0][0], logOpen = !!root.querySelector('[data-sh-log][open]');
    const E = earnings();
    const log = [...E.map(e => ({ date: e.date, what: e.what, pts: e.pts })), ...shop.filter(s => !s.from).map(s => ({ date: s.date, what: `🛒 ${lookOf(s).name}${s.gave ? " (🎁 left as a present)" : ""}`, pts: -s.cost })),
      ...(DATA.gifts || []).filter(g => g.pts).map(g => ({ date: isoDay(new Date(g.at)), what: g.toName ? `🎁 Present for ${g.toName}` : "🎁 Points left on the road", pts: -g.pts }))]
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 25);
    const day = ds => ds === today ? "Today" : new Date(ds + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    root.innerHTML = `
      <section class="card"><div class="sh-head"><div style="flex:1;min-width:260px"><h2>🛒 Healthy shop</h2>
        <div class="muted">Spend your points on healthy treats. You earn them with badges and every day: 2 for every km walked, reaching your step goal +10, each exercise session +5 (up to 3 a day), weighing in +2, blood pressure +2, measuring your waist +2. Nothing is ever taken away.</div></div>
        <div class="sh-coins"><span aria-hidden="true">🪙</span><div>${n0(bal)}<small>points</small></div></div></div></section>
      <section class="card"><h2 style="font-size:17px">🎁 Your treats <span class="muted" style="font-weight:600">${bought} of ${WAITING_MAX}</span></h2>
        ${waiting.length ? `<div class="sh-mine">${waiting.map(s => { const it = lookOf(s);
          return `<div class="sh-v"><span class="ic" aria-hidden="true">${it.icon}</span><div><b>${esc(it.name)}</b><div class="muted" style="font-size:12px">${esc(it.portion)}${it.portion ? " · " : ""}${s.from ? `🎁 from <span>${esc(s.from)}</span>` : `bought ${esc(day(s.date))}`}</div></div>
            <button type="button" class="primary" data-sh-eat="${s.id}">🍽️ I had it</button>${s.from ? "" : `<button type="button" class="link" data-sh-back="${s.id}" title="Give it back: the ${s.cost} points return">↩</button>`}</div>`; }).join("")}</div>`
          : `<p class="muted" style="margin:0">None yet. Buy one below and mark it when you have it.</p>`}</section>
      <section class="card"><div class="sh-shelves"><div class="seg" role="group" aria-label="Shelf">${GROUPS.map(([g, t]) => `<button type="button" data-sh-shelf="${g}" class="${g === on ? "on" : ""}" aria-pressed="${g === on}">${t}${ITEMS.some(i => i.group === g && i.id === deal()) ? ` <span class="sh-dot">−30%</span>` : ""}</button>`).join("")}</div>
        <span class="muted">The shelves fill up again on ${nextMon.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</span></div>
        <div class="sh-grid">${ITEMS.filter(i => i.group === on).sort((a, b) => (b.id === deal()) - (a.id === deal())).map(tile).join("")}</div></section>
      <section class="card"><details class="fold" ${logOpen ? "open" : ""} data-sh-log><summary><h2 style="font-size:17px">📜 Where your points come from</h2></summary>
        ${log.length ? `<table class="sh-log"><tbody>${log.map(l => `<tr><td class="muted" style="white-space:nowrap">${esc(day(l.date))}</td><td>${esc(l.what)}</td><td class="${l.pts >= 0 ? "plus" : "minus"}">${l.pts >= 0 ? "+" : "−"}${Math.abs(l.pts)}</td></tr>`).join("")}</tbody></table>`
          : `<p class="muted" style="margin:0">Nothing yet: reach your step goal, do some exercise or earn a badge.</p>`}
        <p class="hint">Forbidden treats cost half their calories (never under 50), one of each a week. Points count from ${new Date(START() + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long" })}. A treat costs about a third of its calories.</p></details></section>`;
  }

  document.addEventListener("click", ev => {
    const s = ev.target.closest("[data-sh-shelf]"); if (!s || !root?.contains(s)) return;
    shelf = s.dataset.shShelf; localStorage.setItem("shopShelf", shelf); render(); root.querySelector(`[data-sh-shelf="${shelf}"]`)?.focus({ preventScroll: true });
  });
  document.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-sh-buy], [data-sh-eat], [data-sh-back]"); if (!b || !root?.contains(b)) return;
    try {
      if (b.dataset.shBuy) {
        const it = ITEMS.find(i => i.id === b.dataset.shBuy), p = priceOf(it);
        if (balance() < p) return toast(`${p - balance()} more points needed`);
        await refresh(await api("POST", "/api/shop", { item: it.id, cost: p }));
        toast(`${it.icon} ${it.name}: it's yours! Mark it when you have it.`);
      } else if (b.dataset.shEat) {
        await refresh(await api("PUT", "/api/shop/" + b.dataset.shEat, { eaten: true }));
        toast("Enjoy! 😋");
      } else {
        if (!confirm("Give this treat back? Its points return.")) return;
        await refresh(await api("DELETE", "/api/shop/" + b.dataset.shBack));
      }
      render();
    } catch (err) { toast(err.message); }
  });
  window.renderShop = render;
})();
