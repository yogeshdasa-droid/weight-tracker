// Smoke test: opens the app in a throwaway copy with made-up data (never your own), goes through every tab
// in English and then in Spanish, and reports
//   - errors on the page (exceptions, console errors)
//   - texts still in English while Spanish is on (a word that appears in the English keys of i18n.js
//     but in none of the Spanish translations)
// Run: npm test   (or node tools/smoke-test.js; add --keep to leave the test folder for a look)
// Exit code 1 when something was found.
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");
const electron = require("electron");

const ROOT = path.join(__dirname, "..");
const PORT = 9400 + Math.floor(Math.random() * 400);
const DIR = path.join(os.tmpdir(), "wt-smoke-" + Date.now());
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
// every tab, every fold opened, plus the Help guide; then (in Spanish) the visible texts left in English
const VISIT = `(async () => {
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const tabs = ["today", "weight", "body", "activity:steps", "activity:treadmill", "activity:exercise", "coach", "achievements", "settings"];
  for (const t of tabs) {
    showTab(t); await pause(700);
    document.querySelectorAll("#tab-" + t.split(":")[0] + " details").forEach(d => d.open = true);
    await pause(300);
  }
  if (window.EXERCISE) { EXERCISE.guide(EXERCISE.plan()); await pause(6000); document.querySelector("[data-g=done]")?.click(); await pause(400);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); await pause(1500); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); }
  if (window.HELP) { HELP.open(0); await pause(500); }
  return tabs.length;
})()`;
const LEFTOVERS = words => `(() => {
  const WORDS = new Set(${JSON.stringify(words)});
  const found = new Map();
  const skip = el => !el || el.closest("script, style, textarea, [data-notr], .msg, .leaflet-control-attribution");
  const seen = el => el && el.getClientRects().length > 0;
  const check = (s, where) => {
    const t = String(s).replace(/\\s+/g, " ").trim();
    if (!t || t.length > 300) return;
    const hit = (t.match(/[A-Za-zÀ-ÿ]{3,}/g) || []).find(w => WORDS.has(w.toLowerCase()));
    if (hit && !found.has(t)) found.set(t, where);
  };
  const scan = root => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n; (n = w.nextNode());) {
      if (n.nodeType === 3) { if (!skip(n.parentElement) && seen(n.parentElement)) check(n.nodeValue, n.parentElement.closest("[id]")?.id || ""); }
      else if (!skip(n)) for (const a of ["placeholder", "title", "aria-label", "alt"]) if (n.getAttribute(a)) check(n.getAttribute(a), (n.closest("[id]")?.id || "") + " @" + a);
    }
  };
  const tabs = ["today", "weight", "body", "activity:steps", "activity:treadmill", "activity:exercise", "coach", "achievements", "settings"];
  return (async () => {
    for (const t of tabs) {
      showTab(t); await new Promise(r => setTimeout(r, 500));
      document.querySelectorAll("#tab-" + t.split(":")[0] + " details").forEach(d => d.open = true);
      await new Promise(r => setTimeout(r, 200));
      scan(document.body);
    }
    // the routine editor and the guided routine (get ready, a set, a rest, the end)
    if (window.EXERCISE) {
      const p = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s);
      showTab("activity:exercise"); await p(300); q("[data-exr-edit]")?.click(); await p(200); scan(document.body); q("[data-exr-cancel]")?.click();
      EXERCISE.guide(EXERCISE.plan()); await p(300); scan(document.body);
      await p(5300); scan(document.body); q("[data-g=done]")?.click(); await p(300); scan(document.body);
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); await p(1500); scan(document.body);
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); await p(200);
    }
    if (window.HELP) { HELP.open(0); await new Promise(r => setTimeout(r, 400)); scan(document.body); }
    return [...found].map(([t, w]) => w ? t + "   (" + w + ")" : t);
  })();
})()`;

// words of the English source that never appear in Spanish: a text with one of them wasn't translated
function englishWords() {
  const src = fs.readFileSync(path.join(ROOT, "i18n.js"), "utf8");
  const body = src.slice(src.indexOf("const ES = {"), src.indexOf("// ---------- lookup"));
  const keys = new Set(), vals = new Set();
  const words = (s, into) => (s.replace(/\{\d?\}/g, " ").match(/[A-Za-zÀ-ÿ]{3,}/g) || []).forEach(w => into.add(w.toLowerCase()));
  for (const m of body.matchAll(/"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) { words(m[1], keys); words(m[2], vals); }
  // words the same in both languages, or that mean nothing on their own
  const both = ["km", "kcal", "bmi", "imc", "app", "coach", "chat", "ollama", "claude", "kokoro", "gpx", "csv", "pdf", "excel", "samsung", "health",
    "wikiloc", "alltrails", "whatsapp", "google", "drive", "onedrive", "windows", "github", "weight", "tracker", "local", "online", "ok", "usda", "wikipedia",
    "open", "meteo", "openstreetmap", "opentopomap", "topo", "leaflet", "merach", "qwen", "santiago", "camino", "lanjarón", "finisterre", "mulhacén", "everest", "zoom", "http", "download"];
  return [...keys].filter(w => !vals.has(w) && !both.includes(w));
}

// the pop-up messages (toast("…")) in the code: each needs a Spanish version, which the page check can't see
function toastsWithoutSpanish() {
  const src = fs.readFileSync(path.join(ROOT, "i18n.js"), "utf8");
  const ES = new Function("return " + src.slice(src.indexOf("{", src.indexOf("const ES = {")), src.indexOf("// ---------- lookup")).trim().replace(/;$/, ""))();
  const exact = new Set(Object.keys(ES).filter(k => !k.includes("{}")));
  const pats = Object.keys(ES).filter(k => k.includes("{}")).map(k => new RegExp("^" + k.split("{}").map(x => x.replace(/[.*+?^$()|[\]\\]/g, "\\$&")).join("(.+?)") + "$"));
  const known1 = t => exact.has(t) || pats.some(re => re.test(t));
  const known = t => known1(t) || known1(t + " x") || known1("x " + t) || known1(t + "x");   // a piece of a longer message ("Saved: " + file)
  const missing = [];
  for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith(".js") && !["main.js", "preload.js", "i18n.js", "help.js", "coach.js", "coop.js", "voice-worker.js", "es-phonemes.js", "scale-reader.js", "xlsx.js", "diary.js", "foods.js", "off.js", "nutrition.js"].includes(f))   // food is hidden
    .concat("index.html")) {
    fs.readFileSync(path.join(ROOT, f), "utf8").split("\n").forEach((line, i) => {
      if (!/\btoast\(/.test(line)) return;
      let call = line.slice(line.search(/\btoast\(/));
      if (call.includes("`")) call = call.slice(0, call.indexOf("`"));   // a template: checked on the page, not here
      for (const m of call.matchAll(/"((?:[^"\\$]|\\.)*)"/g)) {
        const t = m[1].replace(/\s+/g, " ").trim();
        if (t.length < 4 || !/[A-Za-z]{3}/.test(t) || /^[a-z-]+$/.test(t) || /^[#.[]/.test(t) || known(t)) continue;
        missing.push(`${t}   (${f}:${i + 1})`);
      }
    });
  }
  return missing;
}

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
    const left = lang === "es" ? await page.evaluate(LEFTOVERS(englishWords())) : [];
    page.close();
    return { errors, left };
  } finally {
    app.kill();
    await wait(800);
  }
}

// ---------- typing like a person: a new install's setup, then each form, key by key ----------
// Fills every form by real key presses (Input.insertText), then checks what was saved is exactly what was typed.
// In Spanish the PC itself is Spanish too (--lang=es-ES), so decimals are typed with a comma, as a Spanish user would.
async function forms(lang) {
  const dir = DIR + "-forms-" + lang;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "weights.json"), JSON.stringify({ settings: { lang, achievementSound: false } }));
  const app = spawn(electron, [".", `--remote-debugging-port=${PORT}`, `--lang=${lang === "es" ? "es-ES" : "en-GB"}`], { cwd: ROOT, env: { ...process.env, WT_USER_DATA: dir, WT_COOP_SERVER: "http://127.0.0.1:9" }, stdio: "ignore" });
  const fails = [], dec = s => lang === "es" ? s.replace(".", ",") : s;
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
    await type("#suH", "165"); await type("#suW", dec("72.5"));
    await expect("setup height box", "document.querySelector('#suH').value", "165");
    await expect("setup weight box", "document.querySelector('#suW').value", "72.5");
    await click(".sheet [data-act=next]");
    await type("#suG", "65"); await expect("setup goal box", "document.querySelector('#suG').value", "65");
    await click(".sheet [data-act=next]");
    await click("[data-k=treadmill][data-v=no]"); await click("[data-k=phone][data-v=yes]"); await click(".sheet [data-act=next]");
    await type("#suWa", "8"); await click(".sheet [data-act=finish]"); await wait(1500);
    await expect("setup: height saved", "DATA.settings.heightCm", 165);
    await expect("setup: weight saved", "DATA.entries[0]?.weight", 72.5);
    await expect("setup: goal saved", "DATA.settings.goal", 65);
    await expect("setup: name saved", "DATA.settings.name", "Pat");
    await click(".sheet [data-act=close]");

    // a weigh-in
    await ev(`showTab("weight"); 1`); await wait(300);
    await type("#addForm [name=weight]", dec("71.8"));
    await ev(`document.querySelector("#addForm").requestSubmit(); 1`); await wait(1500);
    // any entry, not the last: the form's time is filled in when it's drawn, so across a minute it can sort before the setup's weigh-in
    await expect("weigh-in saved", "DATA.entries.some(e => e.weight === 71.8) ? 71.8 : DATA.entries.map(e => e.weight).join(' / ')", 71.8);

    // Log a day
    await ev(`showTab("activity:steps"); 1`); await wait(300);
    await type("#actForm [name=steps]", "8500"); await type("#actForm [name=water]", "6");
    await ev(`document.querySelector("#actForm").requestSubmit(); 1`); await wait(1500);
    await expect("Log a day: steps saved", `DATA.activity.find(a => a.date === "${today}")?.steps`, 8500);
    await expect("Log a day: water saved", `DATA.activity.find(a => a.date === "${today}")?.water`, 6);

    // a body measurement
    await ev(`showTab("body"); 1`); await wait(300);
    await type("#msForm [name=waist]", dec("88.5")); await type("#msForm [name=hips]", "101");
    await ev(`document.querySelector("#msForm").requestSubmit(); 1`); await wait(1500);
    await expect("measurement: waist saved", "DATA.measures[DATA.measures.length - 1]?.waist", 88.5);
    await expect("measurement: hips saved", "DATA.measures[DATA.measures.length - 1]?.hips", 101);

    // other exercise
    await ev(`showTab("activity:exercise"); 1`); await wait(300);
    await click("[data-ex=squats]");
    await type("#exForm [name=sets]", "4"); await type("#exForm [name=reps]", "15");
    await ev(`document.querySelector("#exForm").requestSubmit(); 1`); await wait(1500);
    await expect("exercise: sets saved", "DATA.workouts[DATA.workouts.length - 1]?.sets", 4);
    await expect("exercise: reps saved", "DATA.workouts[DATA.workouts.length - 1]?.reps", 15);
    page.close();
  } catch (e) { fails.push("stopped: " + e.message); }
  finally { app.kill(); await wait(800); fs.rmSync(dir, { recursive: true, force: true }); }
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
  for (const lang of ["en", "es"]) {
    const f = await forms(lang);
    console.log(`\n=== Typing into the forms (${lang === "en" ? "English" : "Spanish, comma decimals"}) ===\n` + (f.length ? f.map(x => "  ✗ " + x).join("\n") : "  ✓ everything saved as typed"));
    bad += f.length;
  }
  for (const lang of ["en", "es"]) {
    const { errors, left } = await run(lang);
    console.log(`\n=== ${lang === "en" ? "English" : "Spanish"} ===`);
    // offline services in the test (co-op, local AI) are expected to fail: only page errors count
    const real = errors.filter(e => !/Failed to fetch|ERR_CONNECTION_REFUSED|net::ERR|127\.0\.0\.1:9/.test(e));
    console.log(real.length ? real.map(e => "  ✗ " + e).join("\n") : "  ✓ no errors");
    if (lang === "es") console.log(left.length ? `  ✗ ${left.length} texts still in English:\n` + left.map(t => "    · " + t).join("\n") : "  ✓ everything translated");
    bad += real.length + left.length;
  }
  const toasts = toastsWithoutSpanish();
  console.log("\n=== Messages (toast) ===\n" + (toasts.length ? `  ✗ ${toasts.length} without Spanish:\n` + toasts.map(t => "    · " + t).join("\n") : "  ✓ all have Spanish"));
  bad += toasts.length;
  if (!KEEP) fs.rmSync(DIR, { recursive: true, force: true }); else console.log("\nTest folder kept: " + DIR);
  console.log(bad ? `\n${bad} problems` : "\nAll good");
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
