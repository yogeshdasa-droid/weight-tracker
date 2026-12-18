// 📅 Monday's family summary (Today, Monday to Wednesday, until closed): last week's km for everyone you walk with
// (on this PC and online), the km together, the badges each one earned, and a picture to send on WhatsApp.
// Everything comes from the cards already shared (lastWeekKm, share.achievements) and from my own data.
(() => {
  const T = s => window.tr ? window.tr(s) : s;
  const iso = d => d.toLocaleDateString("en-CA");
  const nf = (v, d = 1) => (+v || 0).toLocaleString(window.LANG === "es" ? "es-ES" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  const MEDAL = ["🥇", "🥈", "🥉"];
  const myName = () => (DATA.settings.name || "").trim().split(/\s+/)[0] || T("You");

  function week() {
    const C = window.COOP; if (!C?.friends?.().length) return null;
    const { monday, lastMon } = C.weeks(), inW = d => d >= lastMon && d < monday;
    const rows = C.standings("last");
    const mine = (DATA.achievements || []).filter(a => inW(String(a.date))).map(a => window.ACH_INFO?.(a.id)).filter(Boolean);
    const badges = new Map([[T("You"), mine]]);
    for (const f of C.friends()) badges.set(f.name || T("Your friend"), (f.share?.achievements || []).filter(a => inW(String(a.date))));
    const total = rows.reduce((t, r) => t + (r.km || 0), 0);
    return { lastMon, monday, rows, badges, total };
  }
  const range = w => { const a = new Date(w.lastMon + "T12:00"), b = new Date(w.monday + "T12:00"); b.setDate(b.getDate() - 1);
    const o = { day: "numeric", month: "short" }, L = window.LANG === "es" ? "es-ES" : "en-GB"; return `${a.toLocaleDateString(L, o)} – ${b.toLocaleDateString(L, o)}`; };

  function todayHtml() {
    const now = new Date(), wd = (now.getDay() + 6) % 7; if (wd > 2) return "";   // Monday to Wednesday
    const w = week(); if (!w || !w.rows.length || localStorage.getItem("wkShut") === w.lastMon) return "";
    const max = Math.max(...w.rows.map(r => r.km), 0.1);
    const rows = w.rows.map((r, i) => `<div class="wk-row"><span class="wk-m">${r.km > 0 ? MEDAL[i] || "" : ""}</span><span class="wk-ic" aria-hidden="true">${esc(r.icon || "🚶")}</span>
      <b data-notr>${esc(r.name)}</b><div class="bar"><div style="width:${r.km / max * 100}%;background:${r.color}"></div></div><span class="wk-km">${nf(r.km)} km</span></div>`).join("");
    const bad = [...w.badges].filter(([, l]) => l.length).map(([n, l]) => `<div class="wk-b"><b data-notr>${esc(n)}</b> <span>${l.slice(0, 8).map(a => `<span title="${esc(a.title || "")}">${esc(a.icon || "🏅")}</span>`).join(" ")}</span>${l.length > 8 ? ` <span class="muted">+${l.length - 8}</span>` : ""}</div>`).join("");
    return `<section class="card wk"><div class="wk-h"><h2>📅 <span>Last week together</span> <span class="muted" style="font-size:13px;font-weight:400">${range(w)}</span></h2>
        <button class="link" data-wk="shut" aria-label="Close" title="Close until next Monday">×</button></div>
      ${rows}
      <p style="margin:10px 0 4px">🤝 <span>${T("Together: {} km").replace("{}", nf(w.total))}</span></p>
      ${bad ? `<div class="wk-bs"><div class="muted" style="font-size:13px">🏆 Badges earned</div>${bad}</div>` : ""}
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button data-wk="copy">📋 Copy as a picture</button><button data-wk="save">💾 Save the picture…</button></div></section>`;
  }

  // a 1080×1350 picture for WhatsApp
  function picture() {
    const w = week(); if (!w) return null;
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const g = c.getContext("2d");
    const bg = g.createLinearGradient(0, 0, 0, 1350); bg.addColorStop(0, "#1d2733"); bg.addColorStop(1, "#11161d"); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1350);
    const font = (px, wgt = 600) => `${wgt} ${px}px "Segoe UI", system-ui, sans-serif`;
    g.fillStyle = "#fff"; g.font = font(64, 800); g.fillText("📅 " + T("Last week together"), 70, 140);
    g.fillStyle = "#9fb0c2"; g.font = font(38, 500); g.fillText(range(w), 70, 200);
    const max = Math.max(...w.rows.map(r => r.km), 0.1);
    const color = s => /^#/.test(s) ? s : "#f59e0b";
    w.rows.slice(0, 8).forEach((r, i) => {
      const y = 290 + i * 118;
      g.font = font(54, 500); g.fillText(r.km > 0 ? MEDAL[i] || "" : "", 70, y + 40); g.fillText(r.icon || "🚶", 150, y + 40);
      g.fillStyle = "#fff"; g.font = font(44, 700); g.fillText(r.me ? myName() : r.name, 230, y + 36);
      g.fillStyle = "#2c3846"; g.fillRect(230, y + 58, 560, 16); g.fillStyle = color(r.color); g.fillRect(230, y + 58, 560 * r.km / max, 16);
      g.fillStyle = "#fff"; g.font = font(44, 800); g.textAlign = "right"; g.fillText(nf(r.km) + " km", 1010, y + 72); g.textAlign = "left";
    });
    const y = 290 + Math.min(8, w.rows.length) * 118 + 50;
    g.fillStyle = "#f5c451"; g.font = font(50, 800); g.fillText("🤝 " + T("Together: {} km").replace("{}", nf(w.total)), 70, y);
    let yy = y + 80; g.font = font(38, 600);
    for (const [n, l] of w.badges) { if (!l.length || yy > 1290) continue; g.fillStyle = "#cfd8e3"; g.fillText(`${n === T("You") ? myName() : n}: ${l.slice(0, 10).map(a => a.icon || "🏅").join(" ")}`, 70, yy); yy += 58; }
    g.fillStyle = "#6f8195"; g.font = font(28, 500); g.fillText("Weight Tracker", 70, 1320);
    return c.toDataURL("image/png");
  }

  document.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-wk]"); if (!b) return;
    ev.stopPropagation();
    if (b.dataset.wk === "shut") { const w = week(); if (w) localStorage.setItem("wkShut", w.lastMon); window.renderToday?.(); return; }
    const url = picture(); if (!url) return;
    b.disabled = true;
    try {
      if (b.dataset.wk === "copy") { const blob = await (await fetch(url)).blob(); await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); toast("Picture copied: paste it into WhatsApp with Ctrl+V", 5000); }
      else { const r = await window.desktop.saveImage({ dataUrl: url, name: T("Last week together") + " " + iso(new Date()), title: T("Save as a picture…") }); if (r.ok) toast("Picture saved"); }
    } catch (e) { toast(e.message); } finally { b.disabled = false; }
  });

  const css = document.createElement("style");
  css.textContent = `
  .wk-h { display: flex; justify-content: space-between; align-items: start; } .wk-h h2 { margin: 0 0 8px; } .wk-h .link { font-size: 22px; }
  .wk-row { display: grid; grid-template-columns: 26px 28px minmax(80px, 160px) 1fr 80px; gap: 10px; align-items: center; margin: 6px 0; font-size: 14.5px; }
  .wk-m { font-size: 20px; } .wk-ic { font-size: 20px; } .wk-km { text-align: right; font-variant-numeric: tabular-nums; font-weight: 650; }
  .wk-row .bar { height: 9px; }
  .wk-bs { margin-top: 6px; } .wk-b { font-size: 14px; margin: 3px 0; } .wk-b span span { font-size: 18px; }`;
  document.head.appendChild(css);
  window.WEEKLY = { todayHtml, picture };
})();
