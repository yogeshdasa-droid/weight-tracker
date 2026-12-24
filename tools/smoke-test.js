// Smoke test: opens the app in a throwaway copy with made-up data (never your own), goes through every tab
// and reports errors on the page (exceptions, console errors). Before that it types into the forms key by key
// and checks what was saved.
// Run: npm test   (or node tools/smoke-test.js; add --keep to leave the test folder for a look)
// Exit code 1 when something was found.
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");
const electron = require("electron");

const ROOT = path.join(__dirname, "..");
// --only=en | tabs | phone | safe runs one part (the forms, every tab, the phone page, or data in trouble), so they can run at the same time
const ONLY = (process.argv.find(a => a.startsWith("--only=")) || "").slice(7);
const part = p => !ONLY || ONLY === p;
const PORT = 9400 + Math.floor(Math.random() * 100) + 100 * Math.max(0, ["en", "tabs", "phone", "safe"].indexOf(ONLY));
const DIR = path.join(os.tmpdir(), "wt-smoke-" + (ONLY ? ONLY + "-" : "") + Date.now());
const KEEP = process.argv.includes("--keep");
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- made-up data: 60 days of a person losing weight, walking, some exercise (and old treadmill sessions) ----------
function fakeData(lang) {
  const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const id = () => Math.random().toString(16).slice(2, 12);
  const entries = [], activity = [], treadmill = [], workouts = [], measures = [], pressure = [];
  for (let n = 60; n >= 0; n--) {
    const d = day(n);
    if (n % 2 === 0) entries.push({ id: id(), date: d, time: "08:00", weight: +(92 - (60 - n) * 0.07 + Math.sin(n) * 0.4).toFixed(1) });
    activity.push({ date: d, steps: 4000 + ((n * 977) % 7000), water: n % 3 });
    if (n % 3 === 0) treadmill.push({ id: id(), date: d, time: "18:00", minutes: 30, km: 2.4, speed: 4.8 });
    if (n % 4 === 0) workouts.push({ id: id(), date: d, time: "19:00", ex: "squats", sets: 3, reps: 12 });
    if (n % 14 === 0) { measures.push({ date: d, waist: 100 - (60 - n) * 0.1 }); pressure.push({ date: d, time: "09:00", sys: 124 - n % 5, dia: 80 + n % 3 }); }
  }
  return {
    settings: { name: "Sam", heightCm: 175, startWeight: 92, startDate: day(60), goal: 80, setupDone: true, lang,
      tmRoute: "", achievementSound: false, importReminder: false, reminderOn: false },
    entries, activity, treadmill, workouts, measures, pressure,
    achievements: [{ id: "first-weigh", date: day(60) }],   // not a first check: no summary pop-up
  };
}

// ---------- a small DevTools Protocol client ----------
async function connect() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const pg = list.find(t => t.type === "page" && t.url.startsWith("app://"));
      if (pg) return pg.webSocketDebuggerUrl;
    } catch {}
    await wait(500);
  }
  throw new Error("the app didn't start");
}
function cdp(url, onEvent) {
  const ws = new WebSocket(url); let n = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) pend.get(m.id)?.(m); else onEvent(m); };
  const send = (method, params = {}) => new Promise(r => { const i = ++n; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async expression => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "evaluate failed");
    return r.result?.result?.value;
  };
  return new Promise(r => { ws.onopen = () => r({ send, evaluate, close: () => ws.close() }); });
}

// ---------- what runs in the page ----------
// every tab, every fold opened, plus the Help guide
const VISIT = `(async () => {
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const tabs = ["today", "weight", "activity:steps", "activity:exercise", "history:all", "history:days", "achievements", "shop", "settings"];
  for (const t of tabs) {
    showTab(t); await pause(700);
    document.querySelectorAll("#tab-" + t.split(":")[0] + " details").forEach(d => d.open = true);
    await pause(300);
  }
  for (const b of document.querySelectorAll("#setNav [data-set]")) { b.click(); await pause(250); if ([...document.querySelectorAll("#setForm [data-sec]")].filter(d => !d.hidden).length !== 1) throw new Error("Settings: one section at a time"); }
  // an exercise tile opens its form
  showTab("activity:exercise"); await pause(300); document.querySelector("[data-ex=squats]")?.click(); await pause(300); document.querySelector("[data-ex-cancel]")?.click();
  // Today: each window over it, and the ⋯ More menu
  showTab("today"); await pause(300); document.querySelector("#side [data-sheet=glance]")?.click(); await pause(300); document.querySelector("#tdSheet [data-close]")?.click();
  document.querySelector("#moreBtn").click(); await pause(200); document.querySelector("#moreBtn").click();
  if (window.HELP) { HELP.open(0); await pause(500); }
  return tabs.length;
})()`;
// the keyboard, windows, "Go to" in History, the trend lines and the page's security policy. Returns what's wrong.
const KEYS = `(async () => {
  const pause = ms => new Promise(r => setTimeout(r, ms)), bad = [], ok = (what, x) => { if (!x) bad.push("Keyboard and windows: " + what); };
  const key = (k, el = document.body, more) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...more })), q = s => document.querySelector(s);
  document.querySelectorAll(".overlay.show").forEach(o => o.classList.remove("show")); document.activeElement?.blur();
  showTab("today"); await pause(400);
  key("3"); ok("3 opens Weight", TAB === "weight"); key("5"); ok("5 opens Achievements", TAB === "achievements");
  ok("Achievements opens on what's left", /Still to do/.test(q("#achFilter .on").textContent));
  key("1", document.body, { ctrlKey: true }); ok("Ctrl+1 is left alone", TAB === "achievements"); key("1"); ok("1 opens Today", TAB === "today");
  key("w"); await pause(120); ok("W opens the weight window", q(".hq[role=dialog][aria-modal=true]")?.v && !q(".hq [name=pace]"));
  key("4", q(".hq [name=v]")); key("4"); ok("no shortcuts with a window open", TAB === "today");
  q(".hq [type=submit]").focus(); key("Tab", document.activeElement); ok("Tab stays inside the window", !!document.activeElement.closest(".hq"));
  key("Escape", q(".hq [name=v]")); await pause(50); ok("Esc closes it", !q(".hq"));
  const goal = q("#side .sd-goal [role=link]"); goal.focus(); key("Enter", goal); ok("Enter on the goal opens Weight", TAB === "weight");
  showTab("history:days"); await pause(300); const j = q("#actJump"), all = DATA.activity.map(a => a.date).sort();
  j.value = all[Math.floor(all.length / 2)]; j.dispatchEvent(new Event("change")); ok("Go to a day finds it", q("#actRows .found")?.dataset.date === j.value); q("#actLast").click(); ok("back to the latest days", q("#actRows [data-date]")?.dataset.date === all.at(-1) && !q("#actRows .found"));
  // Settings: saved as it's changed, and what can't be is said next to the box, which keeps what was typed
  showTab("settings:you"); const put = async (n, v) => { const e = q("#setForm [name=" + n + "]"); e.focus(); if (e.type === "checkbox") e.checked = v; else e.value = v; for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true })); await pause(350); return e.closest("label").dataset.mark; };
  ok("height saved", await put("heightCm", "181") === "✓ Saved" && DATA.settings.heightCm === 181); await put("heightCm", "175");
  ok("a goal can't be empty", /always a goal/.test(await put("goal", "")) && DATA.settings.goal === 80); renderSettings(); ok("the box keeps what was typed", q("#setForm [name=goal]").value === ""); await put("goal", "80");
  await put("reminderOn", true); ok("a reminder keeps the app in the tray", DATA.settings.trayOn && q("#setForm [name=trayOn]").checked); await put("reminderOn", false); await put("trayOn", false);
  // Weight: a weigh-in changed and deleted from the list
  showTab("weight"); await pause(200); const n0 = DATA.entries.length, last = DATA.entries.at(-1); window.confirm = () => true;
  q("#rows [data-id='" + last.id + "'] [data-act=edit]").click(); q("#rows .wl-edit [data-f=note]").value = "a note"; q("#rows .wl-edit [data-act=save]").click(); await pause(350); ok("a weigh-in edited in the list", DATA.entries.find(e => e.id === last.id).note === "a note" && DATA.entries.length === n0);
  await refresh(await api("POST", "/api/entries", { date: last.date, time: "23:58", weight: 91 })); q("#rows [data-act=del]").click(); await pause(350); ok("a weigh-in deleted from the list", DATA.entries.length === n0 && !DATA.entries.some(e => e.time === "23:58"));
  ok("the waist number opens its form", (q("[data-jump=measures]").click(), await pause(150), document.activeElement.id === "msWaist"));
  ok("trend lines", document.createRange().createContextualFragment(HEALTH_UI.trend("waist") + HEALTH_UI.trend("pressure")).querySelectorAll("path").length === 3);
  return bad;
})()`;
// 🎯 Keep it (keep.js): what it works out from made-up weigh-ins, then the real thing: the goal is reached, the window, the
// range, the card on Weight, the badge. Returns what's wrong.
const KEEPIT = `(async () => {
  const pause = ms => new Promise(r => setTimeout(r, ms)), bad = [], ok = (what, x) => { if (!x) bad.push("Keep it: " + what); };
  const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString("en-CA"); };
  const D = f => ({ settings: { startWeight: 90, goal: 80, keepBand: 1, heightCm: 175 }, entries: Array.from({ length: 43 }, (_, i) => ({ date: day(42 - i), time: "08:00", weight: f(42 - i) })) });
  const a = KEEP.state(D(() => 80)), b = KEEP.state(D(n => n < 14 ? 82 : 80)), c = KEEP.state(D(() => 77)), e = KEEP.state(D(n => n === 5 ? 79.5 : 83));
  ok("in range: " + JSON.stringify([a.on, a.where, a.run, a.best]), a.on && a.where === "in" && a.run === 5 && a.best === 5);
  ok("over: " + JSON.stringify([b.where, b.by, b.run, b.best]), b.where === "over" && Math.abs(b.by - 1) < 0.01 && b.run === 0 && b.best === 4);
  ok("under: " + JSON.stringify([c.where, c.by]), c.where === "under" && Math.abs(c.by - 2) < 0.01);
  ok("one light day isn't the goal", !e.on);
  ok("window.DATA is the page's data", window.DATA === DATA);
  document.querySelectorAll(".overlay.show").forEach(o => o.classList.remove("show"));
  ok("off before the goal", !KEEP.state().on);
  showTab("today"); await refresh(await api("PUT", "/api/settings", { goal: 89 })); await pause(500);
  const hello = document.querySelector("#keepHello"); if (!hello) return [...bad, "Keep it: no window when the goal is reached"];
  hello.querySelector("[data-keep-band='1.5']").click(); await pause(700);
  ok("range saved", DATA.settings.keepBand === 1.5);
  hello.querySelector("[data-keep-ok]").click(); await pause(200); renderToday();
  ok("the window opens once", !document.querySelector("#keepHello"));
  ok("Today's panel", /keep it/i.test(document.querySelector("#side .sd-goal").textContent));
  showTab("weight"); await pause(400);
  ok("card on the Weight tab", !document.querySelector("#keepCard").hidden && !!document.querySelector("#keepCard .kg"));
  await pause(1200); ok("badge for a week kept", DATA.achievements.some(x => x.id === "keep-1"));
  return bad;
})()`;
async function run(lang) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, "weights.json"), JSON.stringify(fakeData(lang), null, 2));
  const app = spawn(electron, [".", `--remote-debugging-port=${PORT}`], { cwd: ROOT, env: { ...process.env, WT_NO_BROWSER: "1", WT_USER_DATA: DIR, WT_COOP_SERVER: "http://127.0.0.1:9" }, stdio: "ignore" });
  const errors = []; let onPurpose = false;
  try {
    const page = await cdp(await connect(), m => {
      if (m.method === "Runtime.exceptionThrown") errors.push("exception: " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split("\n").slice(0, 3).join(" | "));
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push("console.error: " + m.params.args.map(a => a.value ?? a.description).join(" ").slice(0, 300));
      if (m.method === "Log.entryAdded" && /Content Security Policy/.test(m.params.entry.text) && !onPurpose) errors.push("blocked by the page's policy (main/api.js): " + m.params.entry.text.slice(0, 260));
    });
    await page.send("Runtime.enable"); await page.send("Log.enable");
    for (let i = 0; i < 40 && !(await page.evaluate("typeof DATA !== 'undefined' && !!DATA && document.readyState === 'complete'").catch(() => false)); i++) await wait(500);
    await wait(1500);
    await page.evaluate(VISIT);
    const left = [...await page.evaluate(KEYS), ...await page.evaluate(KEEPIT)];
    onPurpose = true;   // a script from outside that got into the page must not run
    if (await page.evaluate(`(() => { const s = document.createElement("script"); s.textContent = "window.PWNED = 1"; document.body.append(s); const b = document.createElement("b"); b.setAttribute("onclick", "window.PWNED = 1"); document.body.append(b); b.click(); return !!window.PWNED; })()`)) left.push("a script put in the page runs: the page's policy isn't working");
    page.close();
    return { errors, left };
  } finally {
    app.kill();
    await wait(800);
  }
}

// ---------- typing like a person: a new install's setup, then each form, key by key ----------
// Fills every form by real key presses (Input.insertText), then checks what was saved is exactly what was typed.
async function forms(lang) {
  const dir = DIR + "-forms-" + lang;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "weights.json"), JSON.stringify({ settings: { lang, achievementSound: false } }));
  // a second person on this PC, on the route a new person starts on (see "steps for the other person")
  fs.mkdirSync(path.join(dir, "people", "a512345678"), { recursive: true });
  fs.writeFileSync(path.join(dir, "profiles.json"), JSON.stringify({ current: "main", ids: ["main", "a512345678"] }));
  fs.writeFileSync(path.join(dir, "people", "a512345678", "weights.json"), JSON.stringify({ settings: { name: "Sam", lang, setupDone: true, heightCm: 165, startWeight: 60, routeSource: "steps", tmRoute: "frances" }, routeLog: [{ date: "2026-01-01", route: "frances" }] }));
  const app = spawn(electron, [".", `--remote-debugging-port=${PORT}`, "--lang=en-GB"], { cwd: ROOT, env: { ...process.env, WT_NO_BROWSER: "1", WT_USER_DATA: dir, WT_COOP_SERVER: "http://127.0.0.1:9" }, stdio: "ignore" });
  const fails = [];
  try {
    // a question like "Add this one anyway?" stops the page until it's answered: say yes, as a person would
    let page;
    page = await cdp(await connect(), m => { if (m.method === "Page.javascriptDialogOpening") page?.send("Page.handleJavaScriptDialog", { accept: true }); });
    await page.send("Page.enable");
    for (let i = 0; i < 40 && !(await page.evaluate("typeof DATA !== 'undefined' && !!DATA?.settings && !!document.querySelector('.su-hero')").catch(() => false)); i++) await wait(500);
    const ev = x => page.evaluate(x);
    const type = async (sel, text) => {
      if (!(await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.focus(); e.select?.(); return true; })()`))) { fails.push(`no box ${sel}`); return; }
      await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Delete", code: "Delete", windowsVirtualKeyCode: 46 });
      await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Delete", code: "Delete", windowsVirtualKeyCode: 46 });
      for (const ch of text) { await page.send("Input.insertText", { text: ch }); await wait(60); }
    };
    const click = async sel => { if (!(await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e || e.disabled) return false; e.click(); return true; })()`))) fails.push(`can't click ${sel}`); await wait(400); };
    // the quick window puts the cursor in its box a moment after it opens: typed before that, the first digits would be lost
    const quickOpen = async () => { for (let i = 0; i < 40 && !(await ev(`!!document.querySelector(".hq") && document.activeElement === document.querySelector(".hq [name=v]")`)); i++) await wait(100); await wait(60); };
    // a save can take a moment (a question to answer, a pop-up): look again for up to 5 s before calling it wrong
    const expect = async (what, expr, want) => {
      let got;
      for (let i = 0; i < 10; i++) { got = await ev(expr).catch(e => "error: " + e.message); if (String(got) === String(want)) return; await wait(500); }
      fails.push(`${what}: typed ${want}, got ${got}`);
    };
    const today = new Date().toLocaleDateString("en-CA");

    // the first-time setup
    await type("#suName", "Pat"); await click(".su-sheet [data-act=next], .sheet [data-act=next]");
    await type("#suH", "165"); await type("#suW", "72.5");
    await expect("setup height box", "document.querySelector('#suH').value", "165");
    await expect("setup weight box", "document.querySelector('#suW').value", "72.5");
    await click(".sheet [data-act=next]");
    await type("#suG", "65"); await expect("setup goal box", "document.querySelector('#suG').value", "65");
    await click(".sheet [data-act=next]");
    await click(".sheet [data-steps='10000']"); await click(".sheet [data-act=next]");
    await click(".sheet [data-act=finish]"); await wait(1500);
    await expect("setup: height saved", "DATA.settings.heightCm", 165);
    await expect("setup: weight saved", "DATA.entries[0]?.weight", 72.5);
    await expect("setup: goal saved", "DATA.settings.goal", 65);
    await expect("setup: name saved", "DATA.settings.name", "Pat");
    await expect("setup: step goal saved", "DATA.settings.stepGoal", 10000);
    await click(".sheet [data-act=close]");

    // a weigh-in
    await ev(`showTab("weight"); 1`); await wait(300);
    await type("#addForm [name=weight]", "71.8");
    await ev(`document.querySelector("#addForm").requestSubmit(); 1`); await wait(1500);
    // any entry, not the last: the form's time is filled in when it's drawn, so across a minute it can sort before the setup's weigh-in
    await expect("weigh-in saved", "DATA.entries.some(e => e.weight === 71.8) ? 71.8 : DATA.entries.map(e => e.weight).join(' / ')", 71.8);

    // Log a day
    await ev(`showTab("activity:steps"); 1`); await wait(300);
    await type("#actForm [name=steps]", "8500");
    await ev(`document.querySelector("#actForm").requestSubmit(); 1`); await wait(1500);
    await expect("Log a day: steps saved", `DATA.activity.find(a => a.date === "${today}")?.steps`, 8500);

    // 🚶 worked out live as it's typed: km and minutes in the empty boxes, then the measured ones with the speed (not saved here)
    await ev(`document.querySelector("#actForm [name=walk]").click(); document.querySelector("#actForm [name=pace]").value = "brisk"; 1`);
    const live = `(f => [f.km.placeholder, f.wmin.placeholder, document.querySelector("#actEst").textContent].join(" | "))(document.querySelector("#actForm"))`;
    await type("#actForm [name=steps]", "12563");
    await expect("live: from the steps", live, "9.48 | 103 | ≈ 9.48 km · 103 min · 5.5 km/h");
    await type("#actForm [name=km]", "10.02"); await type("#actForm [name=wmin]", "99");
    await expect("live: measured", `document.querySelector("#actEst").textContent`, "10.02 km · 99 min · 6.1 km/h");
    await ev(`(f => { f.reset(); f.date.value = "${today}"; f.dispatchEvent(new Event("input")); })(document.querySelector("#actForm")); 1`);

    // 🚶 the same day: one brisk walk that's already in it, then another added; replacing the total keeps them
    const day = `DATA.activity.find(a => a.date === "${today}")`;
    await ev(`document.querySelector("#actForm [name=walk]").click(); document.querySelector("#actForm [name=pace]").value = "brisk"; 1`);
    await type("#actForm [name=steps]", "8000");
    await click("#actForm [name=mode][value=in]"); await type("#actForm [name=wmin]", "65");
    await ev(`document.querySelector("#actForm").requestSubmit(); 1`); await wait(1500);
    await expect("walk already in the day: steps stay", `${day}.steps`, 8500);
    await expect("walk already in the day: marked", `${day}.walks?.map(w => w.steps + "/" + w.minutes).join()`, "8000/65");
    await expect("walk already in the day: brisk", `${day}.brisk`, 8000);
    await ev(`document.querySelector("#actForm [name=walk]").click(); 1`); await type("#actForm [name=steps]", "1000");
    await ev(`document.querySelector("#actForm").requestSubmit(); 1`); await wait(1500);
    await expect("second walk added", `${day}.steps + " " + ${day}.walks.length`, "9500 2");
    await type("#actForm [name=steps]", "9000"); await click("#actForm [name=mode][value=replace]");
    await ev(`document.querySelector("#actForm").requestSubmit(); 1`); await wait(1500);
    await expect("replaced: walks and brisk kept", `${day}.steps + " " + ${day}.walks.length + " " + ${day}.brisk`, "9000 2 8000");
    await expect("single walk badges", `["tm-30min","tm-60min","walk-3","walk-5","tm-5kmh","secret-double"].filter(id => !DATA.achievements.some(a => a.id === id)).join() || "all"`, "all");

    // ✏️ a past day changed from History → Day by day: back to History when saved, and its brisk steps stay
    await ev(`showTab("history:days"); 1`); await wait(500);
    await click("#hiDays [data-date='" + today + "'] [data-act=edit]"); await wait(300);
    await type("#actForm [name=note]", "windy");
    await ev(`document.querySelector("#actForm").requestSubmit(); 1`); await wait(1200);
    await expect("a day changed from History", `${day}.steps + " " + ${day}.brisk + " " + ${day}.note + " " + ${day}.walks.length + " " + TAB`, "9000 8000 windy 2 history");

    // 🚶 a walk measured by the phone, in the game screen's 👟 Steps window: its km and minutes are used as they are
    await ev(`showTab("today"); 1`); await wait(1000);
    await click("#side [data-quick=steps]"); await quickOpen();
    await ev(`document.querySelector(".hq [name=walk]").click(); document.querySelector(".hq [name=pace]").value = "brisk"; 1`);
    await type(".hq [name=v]", "12563"); await type(".hq [name=wmin]", "99"); await type(".hq [name=wkm]", "10.02");
    console.log("   ", await ev(`document.querySelector(".hq-sum").textContent`));
    await ev(`document.querySelector(".hq").requestSubmit(); 1`); await wait(1500);
    await expect("measured walk: its km kept", `${day}.steps + " " + ${day}.walks.at(-1).km + " " + ${day}.walks.at(-1).minutes`, "21563 10.02 99");
    await expect("measured walk: the day's km", `(WALK.dayKm(${day}, DATA) - WALK.dayKm({ steps: 9000, brisk: 8000 }, DATA)).toFixed(2)`, "10.02");
    await expect("measured walk badges", `["tm-6kmh","walk-10","rato-90"].filter(id => !DATA.achievements.some(a => a.id === id)).join() || "all"`, "all");

    // 👟 steps for the other person on this PC: their walker moves on the game screen's map by itself (2026-12-23: it stayed
    // put until the tab was changed, the map was drawn before their card was ready)
    const sam = `(() => { const f = COOP.friends().find(x => x.name === "Sam"); return f ? JSON.parse(localStorage.getItem("rmShown:hud:frances") || "{}")[f.id] ?? "not on the map" : "no Sam"; })()`;
    await ev(`location.reload(); 1`); await wait(3000);   // the people's names are read when the page opens
    for (let i = 0; i < 20 && !(await ev(`!!window.COOP && !!document.querySelector("#side [data-quick=steps]") && (window.PEOPLE || []).length > 1`).catch(() => false)); i++) await wait(500);
    await ev(`showTab("weight"); showTab("today"); COOP.sync({ force: true }).then(() => 1)`); await wait(1500);
    await click("#side [data-quick=steps]"); await quickOpen();
    await click(".hq [data-hq-who=a512345678]"); await wait(400); await type(".hq [name=v]", "8000");
    await ev(`COOP.sync(); document.querySelector(".hq").requestSubmit(); 1`);   // even with another sync on its way
    await wait(1500);
    await expect("steps for the other person: their walker moves", sam, "5.48");

    // Sam's day in the panel: a weigh-in saved for them, not for me
    await click("#side [data-view=a512345678]"); await wait(400);
    await expect("the panel shows the other person", `document.querySelector("#side .sd-lv b").textContent`, "Sam's day");
    await click("#side [data-quick=weight]"); await quickOpen(); await type(".hq [name=v]", "59.5");
    await ev(`document.querySelector(".hq").requestSubmit(); 1`); await wait(1200);
    await expect("weigh-in for the other person", `desktop.personData("a512345678").then(d => d.entries.at(-1).weight + " " + DATA.entries.some(e => e.weight === 59.5))`, "59.5 false");
    await click("#side [data-view='']");

    // other exercise
    await ev(`showTab("activity:exercise"); 1`); await wait(300);
    await click("[data-ex=squats]");
    await type("#exForm [name=sets]", "4"); await type("#exForm [name=reps]", "15");
    await ev(`document.querySelector("#exForm").requestSubmit(); 1`); await wait(1500);
    await expect("exercise: sets saved", "DATA.workouts[DATA.workouts.length - 1]?.sets", 4);
    await expect("exercise: reps saved", "DATA.workouts[DATA.workouts.length - 1]?.reps", 15);
    page.close();
  } catch (e) { fails.push("stopped: " + e.message); }
  finally { app.kill(); await wait(800); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); } catch {} }
  return fails;
}

// ---------- 📱 the phone page, from end to end, with the co-op service running here ----------
// Two people's phones: set up from Settings, weight and steps typed on one screen, and the PC adds them to the right person.
async function phone() {
  const dir = DIR + "-phone", fails = [], srv = await require("./local-worker").start(PORT + 50);
  fs.mkdirSync(path.join(dir, "people", "a512345678"), { recursive: true });
  const today = new Date().toLocaleDateString("en-CA"), S = { achievementSound: false, setupDone: true, heightCm: 165, stepGoal: 8000, goal: 60, importReminder: false, duelNudge: false };
  fs.writeFileSync(path.join(dir, "weights.json"), JSON.stringify({ settings: { ...S, name: "Pat", startWeight: 72 }, entries: [{ id: "aaaaaaaaaa", date: "2026-01-05", time: "08:00", weight: 72 }], activity: [{ date: today, steps: 3000 }] }));
  fs.writeFileSync(path.join(dir, "profiles.json"), JSON.stringify({ current: "main", ids: ["main", "a512345678"] }));
  fs.writeFileSync(path.join(dir, "people", "a512345678", "weights.json"), JSON.stringify({ settings: { ...S, name: "Sam", startWeight: 60 }, entries: [{ id: "bbbbbbbbbb", date: "2026-01-05", time: "08:00", weight: 60 }], activity: [] }));
  const app = spawn(electron, [".", `--remote-debugging-port=${PORT}`, "--lang=en-GB"], { cwd: ROOT, env: { ...process.env, WT_NO_BROWSER: "1", WT_USER_DATA: dir, WT_COOP_SERVER: srv.url }, stdio: "ignore" });
  try {
    const page = await cdp(await connect(), m => { if (m.method === "Runtime.exceptionThrown") fails.push("exception: " + (m.params.exceptionDetails.exception?.description || "").slice(0, 300)); });
    await page.send("Runtime.enable"); await page.send("Page.enable");
    const ev = x => page.evaluate(x), until = async (x, n = 40) => { for (let i = 0; i < n; i++) { if (await ev(x).catch(() => false)) return true; await wait(250); } return false; };
    const expect = async (what, expr, want) => { let got; for (let i = 0; i < 12; i++) { got = await ev(expr).catch(e => "error: " + e.message); if (String(got) === String(want)) return; await wait(300); } fails.push(`${what}: expected ${want}, got ${got}`); };
    // (reload: another link is only another #…, and the app's window doesn't let a web page load itself again)
    const open = async url => { await page.send("Page.navigate", { url }); await wait(300); if (url.startsWith("http")) { await page.send("Page.reload"); await wait(500); } };
    const put = (sel, v) => ev(`(e => { e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event("input", { bubbles: true })); return 1; })(document.querySelector(${JSON.stringify(sel)}))`);
    await until("typeof DATA !== 'undefined' && !!DATA?.settings && !!document.querySelector('.hud') && (window.PEOPLE || []).length > 1");
    await ev(`showTab("settings"); 1`); await until("document.querySelectorAll('#phoneCard [data-ph=setup]').length === 2");
    await ev(`document.querySelector("#phoneCard [data-ph=setup][data-id=a512345678]").click(); 1`); await until("!!document.querySelector('#phoneCard img')");
    await ev(`document.querySelector("#phoneCard [data-ph=setup]").click(); 1`); await until("document.querySelectorAll('#phoneCard img').length === 2");
    const urls = Object.fromEntries((await ev("desktop.phoneInfo()")).map(p => [p.name, p.url]));
    if (!urls.Pat || !urls.Sam || urls.Pat === urls.Sam) { fails.push("two phones, each with their own link: " + JSON.stringify(urls)); return fails; }
    await ev("refresh().then(() => 1)"); await wait(800);   // the route goes to the phone page
    // Pat's phone: weight and steps together, then a brisk measured walk yesterday
    await open(urls.Pat); await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await expect("phone: the name", "document.querySelector('#hello').textContent", "Hi, Pat!");
    await expect("a web page in the window doesn't get the app's bridge", "typeof window.desktop", "undefined");
    await expect("phone: the route from the PC", "!document.querySelector('#rt').hidden", true);
    await put("[name=weight]", "71,4"); await put("[name=steps]", "1500");
    await expect("phone: the day's steps so far", "document.querySelector('#so').textContent", "3,000 so far today → 4,500");
    await ev("document.querySelector('#f').requestSubmit(); 1");
    await expect("phone: both sent", "document.querySelector('#msg').className + ' ' + document.querySelectorAll('#sent li').length", "ok 2");
    const went = await ev("JSON.parse(localStorage.sent)");
    await expect("phone: an empty form after sending", "document.querySelector('[name=weight]').value + document.querySelector('[name=steps]').value", "");
    await ev("document.querySelectorAll('[data-day]')[1].click(); document.querySelector('details').open = true; document.querySelector('[name=walk]').click(); document.querySelector('[name=pace]').value = 'brisk'; 1");
    await put("[name=steps]", "12563"); await put("[name=wkm]", "10.02"); await put("[name=wmin]", "99");
    await expect("phone: the walk's speed", "document.querySelector('#wv').textContent", "10.02 km · 99 min · 6.1 km/h");
    await ev("document.querySelector('#f').requestSubmit(); 1"); await expect("phone: walk sent", "document.querySelectorAll('#sent li').length", 3);
    // Sam's phone
    await open(urls.Sam); await expect("the other phone: the name", "document.querySelector('#hello').textContent", "Hi, Sam!");
    await expect("the other phone: nothing of Pat's", "document.querySelectorAll('#sent li').length", 0);
    await put("[name=weight]", "59.8"); await ev("document.querySelector('#f').requestSubmit(); 1"); await expect("the other phone: sent", "document.querySelector('#msg').className", "ok");
    // back on the PC
    await open("app://local/index.html"); await page.send("Emulation.clearDeviceMetricsOverride");
    await until("typeof DATA !== 'undefined' && !!DATA?.settings && !!document.querySelector('.hud')");
    await ev("desktop.phoneCheck().then(() => 1)"); await wait(600); await ev("refresh(null).then(() => 1)").catch(() => {});
    const y = new Date(); y.setDate(y.getDate() - 1); const yd = y.toLocaleDateString("en-CA");
    await expect("on the PC: weight and steps", `DATA.entries.at(-1).weight + " " + DATA.activity.find(a => a.date === "${today}")?.steps`, "71.4 4500");
    await expect("on the PC: the measured walk", `(a => a?.steps + " " + a?.brisk + " " + a?.walks?.[0].km + " " + a?.walks?.[0].minutes)(DATA.activity.find(a => a.date === "${yd}"))`, "12563 12563 10.02 99");
    await expect("on the PC: the other person's weight", `desktop.personData("a512345678").then(d => d.entries.at(-1).weight + " " + DATA.entries.some(e => e.weight === 59.8))`, "59.8 false");
    // a phone that lost the signal before the answer sends the same again: once to the service, once straight into the inbox
    const token = urls.Pat.match(/#t=(\w+)/)[1];
    await fetch(srv.url + "/v1/in/" + token, { method: "POST", body: JSON.stringify(went) });
    if (JSON.parse(srv.kv.get("in:" + token)).items.length) fails.push("the service took the same items twice");
    srv.kv.set("in:" + token, JSON.stringify({ next: 4e9, items: went.map((x, i) => ({ ...x, n: 3e9 + i })) }));
    await ev("desktop.phoneCheck().then(() => 1)"); await wait(400); await ev("refresh(null).then(() => 1)").catch(() => {});
    await expect("on the PC: the same steps sent twice count once", `DATA.activity.find(a => a.date === "${today}")?.steps + " " + DATA.entries.filter(e => e.weight === 71.4).length`, "4500 1");
    // an item lost on the way (the PC emptied the inbox in the same moment): the phone sends it again, and shows when it's in the app
    await open(urls.Pat); await put("[name=weight]", "71.2"); await ev("document.querySelector('#f').requestSubmit(); 1");
    await expect("phone: sent, not in the app yet", "document.querySelector('#sent li .st').textContent", "waiting for your PC");
    srv.kv.set("in:" + token, JSON.stringify({ next: 5e9, items: [] }));
    await ev("localStorage.sent = JSON.stringify(JSON.parse(localStorage.sent).map(x => ({ ...x, sentAt: new Date(Date.now() - 3 * 60e3).toISOString() }))); dispatchEvent(new Event('online')); 1");
    for (let i = 0; i < 20 && !JSON.parse(srv.kv.get("in:" + token)).items.length; i++) await wait(250);
    if (JSON.parse(srv.kv.get("in:" + token)).items.length !== 1) fails.push("an item lost on the way isn't sent again");
    await open("app://local/index.html"); await until("typeof DATA !== 'undefined' && !!DATA?.settings && !!window.desktop");
    await ev("desktop.phoneCheck().then(() => 1)"); await wait(400); await ev("refresh(null).then(() => 1)").catch(() => {});
    await expect("on the PC: the lost weigh-in arrived", "DATA.entries.filter(e => e.weight === 71.2).length", 1);
    await open(urls.Pat); await expect("phone: it says it's in the app", "document.querySelector('#sent li .st').textContent", "✓ in the app");
    page.close();
  } catch (e) { fails.push("stopped: " + e.message); }
  finally { app.kill(); await srv.close(); await wait(800); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); } catch {} }
  return fails;
}

// ---------- 🛟 data in trouble: a damaged file, a change of person in the middle of something, a web link ----------
async function safe() {
  const dir = DIR + "-safe", other = path.join(dir, "people", "a512345678"), fails = [];
  const S = { achievementSound: false, setupDone: true, heightCm: 165, stepGoal: 8000, goal: 60, importReminder: false, duelNudge: false };
  const data = (name, weight) => JSON.stringify({ settings: { ...S, name, startWeight: weight }, entries: [{ id: "aaaaaaaaaa", date: "2026-01-05", time: "08:00", weight }], activity: [] });
  fs.mkdirSync(path.join(dir, "copies"), { recursive: true }); fs.mkdirSync(other, { recursive: true });
  fs.writeFileSync(path.join(dir, "profiles.json"), JSON.stringify({ current: "main", ids: ["main", "a512345678"] }));
  // a family service that takes its time, so there's a moment to change person in the middle of a sync
  const cards = {}; let slow = 0;
  const srv = require("http").createServer(async (q, a) => { const c = []; for await (const x of q) c.push(x); if (q.method === "PUT") { const k = JSON.parse(Buffer.concat(c)); cards[k.id] = k; if (slow) await wait(slow); } a.setHeader("Content-Type", "application/json"); a.end(JSON.stringify({ members: cards })); });
  await new Promise(ok => srv.listen(PORT + 50, "127.0.0.1", ok));
  let app, page, said = "";
  const start = async () => {
    app = spawn(electron, [".", `--remote-debugging-port=${PORT}`, "--lang=en-GB"], { cwd: ROOT, env: { ...process.env, WT_NO_BROWSER: "1", WT_USER_DATA: dir, WT_COOP_SERVER: `http://127.0.0.1:${PORT + 50}` }, stdio: ["ignore", "pipe", "ignore"] });
    app.stdout.on("data", x => { said += x; });
    page = await cdp(await connect(), () => {}); await page.send("Page.enable");
  };
  const stop = async () => { page?.close(); app.kill(); await wait(1200); };
  const ev = x => page.evaluate(x), expect = async (what, expr, want) => { let got; for (let i = 0; i < 30; i++) { got = await ev(expr).catch(e => "error: " + e.message); if (String(got) === String(want)) return; await wait(300); } fails.push(`${what}: expected ${want}, got ${got}`); };
  try {
    // 1. my file damaged, with a copy; the other person's damaged, with none
    fs.writeFileSync(path.join(dir, "weights.json"), "\0".repeat(400)); fs.writeFileSync(path.join(dir, "copies", "weights-last.json"), data("Pat", 72)); fs.writeFileSync(path.join(other, "weights.json"), '{"settings":{"name":"Sa');
    await start();
    await expect("back to the copy", "DATA.entries?.[0]?.weight", 72);
    await expect("it says so", "document.querySelector('.data-note h2')?.textContent", "🛟 A data file was damaged, and it's fixed");
    if (fs.readdirSync(dir).filter(f => f.startsWith("weights.damaged-")).length !== 1) fails.push("the damaged file isn't kept");
    await expect("the other person is still in the list", "window.PEOPLE?.map(p => p.id + (p.damaged ? ' damaged' : '')).join()", "main,a512345678 damaged");
    await expect("the phones, the family and the backup carry on", "Promise.all([desktop.phoneCheck(), desktop.phoneInfo(), desktop.coopSync({ card: COOP.card() }), desktop.autoBackupState()]).then(() => 'ok', e => e.message)", "ok");
    // a web link never replaces the app's page
    await ev(`location.href = "http://127.0.0.1:${PORT + 50}/page"; 1`); await wait(700);
    await expect("a web link leaves the app's page alone", "location.origin + ' ' + typeof window.desktop", "app://local object");
    if (!said.includes(`browser: http://127.0.0.1:${PORT + 50}/page`)) fails.push("a web link isn't sent to the browser");
    // 2. their file: the page of someone whose data can't be read offers a backup, and changes nothing
    await ev(`desktop.profileSwitch("a512345678"); 1`);
    await expect("no copy: it offers a backup", "document.querySelector('.data-note h2')?.textContent", "⚠️ Your data can't be read");
    if (fs.readFileSync(path.join(other, "weights.json"), "utf8") !== '{"settings":{"name":"Sa') fails.push("the damaged file was changed");
    await stop();
    // 3. both fine again: changing person while a slow sync is on its way
    fs.writeFileSync(path.join(other, "weights.json"), data("Sam", 60)); fs.writeFileSync(path.join(dir, "profiles.json"), JSON.stringify({ current: "a512345678", ids: ["main", "a512345678"] }));
    const d = JSON.parse(data("Sam", 60)); d.settings.coopCode = "abcdefghjkmnpqrs"; fs.writeFileSync(path.join(other, "weights.json"), JSON.stringify(d));
    await start(); await expect("Sam's page", "DATA.settings?.name", "Sam"); await wait(1500);
    slow = 2500; await ev(`window.__late = desktop.coopSync({ card: { ...COOP.card(), name: "Sam" }, push: true }); desktop.profileSwitch("main"); 1`).catch(() => {});
    await wait(4500); slow = 0;
    const mine = JSON.parse(fs.readFileSync(path.join(dir, "weights.json"), "utf8")), theirs = JSON.parse(fs.readFileSync(path.join(other, "weights.json"), "utf8"));
    if (mine.coop?.card?.name === "Sam" || (mine.coop?.me && mine.coop.me === theirs.coop?.me)) fails.push("Sam's card was saved in Pat's data");
    // a save from Sam's page that arrives when Pat's is open
    await expect("Pat's page", "DATA.settings?.name", "Pat");
    await expect("a late save lands in its own person's data", `fetch("/api/entries", { method: "POST", headers: { "X-Person": "a512345678" }, body: JSON.stringify({ date: "2026-02-01", time: "08:00", weight: 59 }) }).then(() => refresh()).then(() => desktop.personData("a512345678")).then(x => x.entries.at(-1).weight + " " + DATA.entries.length)`, "59 1");
    await stop();
  } catch (e) { fails.push("stopped: " + e.message); try { await stop(); } catch {} }
  finally { srv.close(); srv.closeAllConnections?.(); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); } catch {} }
  return fails;
}

// node ends quietly with code 0 when it's left waiting for something that never comes: that's not a pass
let finished = false;
process.on("exit", code => { if (!finished && !code) { console.error("\nStopped early: not everything was checked"); process.exitCode = 3; } });
(async () => {
  let bad = 0;
  // every script the page loads must be in the installer's file list (together.js was missing for a day, 2026-12-18)
  {
    const files = require(path.join(ROOT, "package.json")).build.files, html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const own = [...html.matchAll(/src="([^"]+\.js)"/g)].map(m => m[1]).filter(s => !s.startsWith("node_modules") && !/^https?:/.test(s));
    const miss = own.filter(s => !files.includes(s));
    console.log("\n=== Installer file list ===\n" + (miss.length ? miss.map(x => `  ✗ ${x} is not in package.json build.files`).join("\n") : "  ✓ every script is packaged"));
    bad += miss.length;
  }
  for (const lang of ["en"].filter(part)) {
    const f = await forms(lang);
    console.log(`\n=== Typing into the forms ===\n` + (f.length ? f.map(x => "  ✗ " + x).join("\n") : "  ✓ everything saved as typed"));
    bad += f.length;
  }
  for (const lang of part("tabs") ? ["en"] : []) {   // the app is English only since 2026-12-19
    const { errors, left } = await run(lang);
    console.log("\n=== Every tab, and Keep it ===");
    // the co-op service is off in this test, so its errors are expected: only page errors count
    const real = errors.filter(e => !/Failed to fetch|ERR_CONNECTION_REFUSED|net::ERR|127\.0\.0\.1:9/.test(e));
    console.log([...real, ...left].length ? [...real, ...left].map(e => "  ✗ " + e).join("\n") : "  ✓ no errors");
    bad += real.length + left.length;
  }
  if (part("phone")) {
    const f = await phone();
    console.log("\n=== The phone page ===\n" + (f.length ? f.map(x => "  ✗ " + x).join("\n") : "  ✓ weight, steps and a walk reach the right person"));
    bad += f.length;
  }
  if (part("safe")) {
    const f = await safe();
    console.log("\n=== Data in trouble ===\n" + (f.length ? f.map(x => "  ✗ " + x).join("\n") : "  ✓ nothing lost, nothing in the wrong place"));
    bad += f.length;
  }
  if (!KEEP) try { fs.rmSync(DIR, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); } catch {} else console.log("\nTest folder kept: " + DIR);
  console.log(bad ? `\n${bad} problems` : "\nAll good");
  finished = true;
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
