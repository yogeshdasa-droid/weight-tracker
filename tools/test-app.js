// npm run test:app: the four parts of the smoke test at the same time (each opens its own throwaway copy of the app, on
// its own port and folder). A part that fails is run once more by itself: on a busy PC a click can come too early.
const { spawn } = require("child_process");
const path = require("path");
const PARTS = ["en", "tabs", "phone", "safe"];
const run = (part) => new Promise((done) => {
  const p = spawn(process.execPath, [path.join(__dirname, "smoke-test.js"), "--only=" + part], { stdio: ["ignore", "pipe", "pipe"] });
  let out = ""; for (const s of [p.stdout, p.stderr]) s.on("data", (x) => { out += x; });
  const late = setTimeout(() => { out += "\nStopped: over 3 minutes\n"; p.kill(); }, 180e3);
  p.on("close", (code) => { clearTimeout(late); done({ part, out, ok: code === 0 && out.includes("All good") }); });
});
(async () => {
  const t = Date.now(), first = process.env.CI ? [] : await Promise.all(PARTS.map(run));
  if (process.env.CI) for (const p of PARTS) first.push(await run(p));   // GitHub's machine is small: one by one
  let bad = 0;
  for (const r of first) {
    if (!r.ok) console.log(r.out.trim() + `\n↻ ${r.part}: once more`);
    const x = r.ok ? r : await run(r.part);
    console.log(x.ok ? `✓ ${x.part}${r.ok ? "" : " (the second time)"}` : x.out.trim() + `\n✗ ${x.part}`); if (!x.ok) bad++;
  }
  console.log(`${bad ? bad + " part(s) failed" : "The app works"} (${Math.round((Date.now() - t) / 1000)} s)`);
  process.exit(bad ? 1 : 0);
})();
