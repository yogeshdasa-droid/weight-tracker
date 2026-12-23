// Smoke test: opens the app in a throwaway copy with made-up data (never your own), goes through every tab
// and reports errors on the page (exceptions, console errors). Before that it types into the forms key by key
// and checks what was saved.
// Run: npm test   (or node tools/smoke-test.js; add --keep to leave the test folder for a look)
// Exit code 1 when something was found.
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");
const electron = require("electron");

const ROOT = path.join(__dirname, "..");
// --only=en | tabs runs one part (the forms, or every tab), so the two can run at the same time
const ONLY = (process.argv.find(a => a.startsWith("--only=")) || "").slice(7);
const part = p => !ONLY || ONLY === p;
const PORT = 9400 + Math.floor(Math.random() * 100) + 100 * Math.max(0, ["en", "tabs"].indexOf(ONLY));
const DIR = path.join(os.tmpdir(), "wt-smoke-" + (ONLY ? ONLY + "-" : "") + Date.now());
const KEEP = process.argv.includes("--keep");
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- made-up data: 60 days of a person losing weight, walking, a treadmill and some exercise ----------
function fakeData(lang) {
  const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const id = () => Math.random().toString(16).slice(2, 12);
  const entries = [], activity = [], treadmill = [], workouts = [], measures = [];
  for (let n = 60; n >= 0; n--) {
    const d = day(n);
    if (n % 2 === 0) entries.push({ id: id(), date: d, time: "08:00", weight: +(92 - (60 - n) * 0.07 + Math.sin(n) * 0.4).toFixed(1) });
    activity.push({ date: d, steps: 4000 + ((n * 977) % 7000), water: n % 3 });
    if (n % 3 === 0) treadmill.push({ id: id(), date: d, time: "18:00", minutes: 30, km: 2.4, speed: 4.8 });
    if (n % 4 === 0) workouts.push({ id: id(), date: d, time: "19:00", ex: "squats", sets: 3, reps: 12 });
    if (n % 14 === 0) measures.push({ date: d, waist: 100 - (60 - n) * 0.1 });
  }
  return {
    settings: { name: "Sam", heightCm: 175, startWeight: 92, startDate: day(60), goal: 80, setupDone: true, lang,
      routeSource: "steps", tmRoute: "", treadmillOn: true, achievementSound: false, weeklyReminder: false, importReminder: false,
      mealReminder: false, reminderOn: false, coachEngine: "local", localUrl: "http://127.0.0.1:9/v1" },
    entries, activity, treadmill, workouts, measures,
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
  const tabs = ["today", "weight", "activity:steps", "activity:exercise", "history", "achievements", "shop", "settings"];
  for (const t of tabs) {
    showTab(t); await pause(700);
    document.querySelectorAll("#tab-" + t.split(":")[0] + " details").forEach(d => d.open = true);
    await pause(300);
  }
  // an exercise tile opens its form; the Samsung steps folder section draws
  showTab("activity:exercise"); await pause(300); document.querySelector("[data-ex=squats]")?.click(); await pause(300); document.querySelector("[data-ex-cancel]")?.click();
  if (window.HELP) { HELP.open(0); await pause(500); }
  return tabs.length;
})()`;
async function run(lang) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, "weights.json"), JSON.stringify(fakeData(lang), null, 2));
  const app = spawn(electron, [".", `--remote-debugging-port=${PORT}`], { cwd: ROOT, env: { ...process.env, WT_USER_DATA: DIR, WT_COOP_SERVER: "http://127.0.0.1:9" }, stdio: "ignore" });
  const errors = [];
  try {
    const page = await cdp(await connect(), m => {
      if (m.method === "Runtime.exceptionThrown") errors.push("exception: " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split("\n").slice(0, 3).join(" | "));
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push("console.error: " + m.params.args.map(a => a.value ?? a.description).join(" ").slice(0, 300));
    });
    await page.send("Runtime.enable");
    for (let i = 0; i < 40 && !(await page.evaluate("typeof DATA !== 'undefined' && !!DATA && document.readyState === 'complete'").catch(() => false)); i++) await wait(500);
    await wait(1500);
    await page.evaluate(VISIT);
    const left = [];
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
  const app = spawn(electron, [".", `--remote-debugging-port=${PORT}`, "--lang=en-GB"], { cwd: ROOT, env: { ...process.env, WT_USER_DATA: dir, WT_COOP_SERVER: "http://127.0.0.1:9" }, stdio: "ignore" });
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
    await click("[data-k=phone][data-v=yes]"); await click(".sheet [data-act=next]");
    await click(".sheet [data-act=finish]"); await wait(1500);
    await expect("setup: height saved", "DATA.settings.heightCm", 165);
    await expect("setup: weight saved", "DATA.entries[0]?.weight", 72.5);
    await expect("setup: goal saved", "DATA.settings.goal", 65);
    await expect("setup: name saved", "DATA.settings.name", "Pat");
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

    // 🚶 a walk measured by the phone, in the game screen's 👟 Steps window: its km and minutes are used as they are
    await ev(`showTab("today"); 1`); await wait(1000);
    await ev(`document.querySelector(".hud [data-quick=steps]").click(); 1`); await wait(300);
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
    for (let i = 0; i < 20 && !(await ev(`!!window.COOP && !!document.querySelector(".hud [data-quick=steps]") && (window.PEOPLE || []).length > 1`).catch(() => false)); i++) await wait(500);
    await ev(`showTab("weight"); showTab("today"); COOP.sync({ force: true }).then(() => 1)`); await wait(1500);
    await ev(`document.querySelector(".hud [data-quick=steps]").click(); 1`); await wait(300);
    await click(".hq [data-hq-who=a512345678]"); await type(".hq [name=v]", "8000");
    await ev(`COOP.sync(); document.querySelector(".hq").requestSubmit(); 1`);   // even with another sync on its way
    await wait(1500);
    await expect("steps for the other person: their walker moves", sam, "5.48");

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
    console.log(`\n=== ${lang === "en" ? "English" : "Spanish"} ===`);
    // offline services in the test (co-op, local AI) are expected to fail: only page errors count
    const real = errors.filter(e => !/Failed to fetch|ERR_CONNECTION_REFUSED|net::ERR|127\.0\.0\.1:9/.test(e));
    console.log(real.length ? real.map(e => "  ✗ " + e).join("\n") : "  ✓ no errors");
    bad += real.length + left.length;
  }
  if (!KEEP) try { fs.rmSync(DIR, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); } catch {} else console.log("\nTest folder kept: " + DIR);
  console.log(bad ? `\n${bad} problems` : "\nAll good");
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
