// 👟 Samsung Health steps, imported by themselves.
// settings.stepFolder: a folder where Samsung Health exports land (e.g. inside Google Drive / OneDrive on this PC).
// The newest step file in it (up to 3 folders deep) is read when it changes. A day gets the export's steps only when
// it has none yet or fewer than the export: steps typed by hand that are higher are never lowered.
const fs = require("fs");
const path = require("path");
const ipc = require("./ipc");
const store = require("./store");
const { load, save, isDate } = store;

function stepFiles(dir, depth = 0, out = []) {
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of list) {
    const full = path.join(dir, e.name);
    if (e.isDirectory() && depth < 3) stepFiles(full, depth + 1, out);
    else if (e.isFile() && /^com\.samsung\.shealth\.(tracker\.pedometer_day_summary|step_daily_trend)\..*\.csv$/i.test(e.name)) {
      try { out.push({ file: full, mtime: fs.statSync(full).mtimeMs }); } catch {}
    }
  }
  return out;
}
function samsungDays(text) {
  const L = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const h = (L[1] || "").split(",");
  const days = new Map();
  for (const line of L.slice(2)) {
    const v = line.split(","), r = Object.fromEntries(h.map((k, i) => [k, v[i]]));
    const date = String(r.day_time || "").slice(0, 10), steps = Math.round(+(r.step_count ?? r.count));
    if (!isDate(date) || !(steps >= 0 && steps <= 200000)) continue;
    const cur = days.get(date);
    if (!cur || steps > cur.steps) days.set(date, { date, steps, walkMin: r.active_time ? Math.min(1440, Math.round(+r.active_time / 60000)) : null });
  }
  return [...days.values()];
}
let checkedAt = 0;
function check(force = false) {
  if (!force && Date.now() - checkedAt < 5 * 60 * 1000) return { ok: true, skipped: true };
  checkedAt = Date.now();
  const d = load(), s = d.settings;
  if (!s.stepFolder) return { ok: false, message: "No folder chosen yet" };
  if (!fs.existsSync(s.stepFolder)) return { ok: false, message: "The folder isn't there any more: " + s.stepFolder };
  const newest = stepFiles(s.stepFolder).sort((a, b) => b.mtime - a.mtime)[0];
  if (!newest) return { ok: false, message: "No Samsung Health step file in that folder yet" };
  if (!force && String(newest.mtime) === String(s.stepFileSeen || "")) return { ok: true, changed: 0 };
  let days;
  try { days = samsungDays(fs.readFileSync(newest.file, "utf8")); } catch (e) { return { ok: false, message: "Couldn't read " + path.basename(newest.file) + ": " + e.message }; }
  const by = new Map(d.activity.map((a) => [a.date, a]));
  let changed = 0, last = "";
  for (const x of days) {
    const a = by.get(x.date);
    if (a && a.steps != null && a.steps >= x.steps) continue;
    const rec = a || { date: x.date, steps: null, walkMin: null, water: null, note: "" };
    rec.steps = x.steps;
    if (rec.walkMin == null && x.walkMin != null) rec.walkMin = x.walkMin;
    rec.source = "samsung";
    by.set(x.date, rec);
    changed++; if (x.date > last) last = x.date;
  }
  d.activity = [...by.values()];
  d.settings.stepFileSeen = String(newest.mtime);
  d.settings.lastStepImport = new Date().toISOString();
  save(d);
  if (changed) ipc.send("steps-imported", { changed, last });
  return { ok: true, changed, last, file: newest.file };
}
function register() { ipc.handle("steps-import-now", () => check(true)); }

module.exports = { register, check, samsungDays };
