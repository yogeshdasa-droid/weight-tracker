// 📱 Your phone (Settings): a page on the phone to add a weigh-in, the day's steps or an exercise from anywhere.
// Each person on this PC gets their own secret link (and QR code); what they type waits on the co-op server until
// this PC picks it up (main.js phoneCheck, every 2 minutes and when the window gets focus). Page: server/phone.html.
(() => {
  const box = document.getElementById("phoneCard");
  const D = window.desktop;
  if (!box || !D?.phoneInfo) return;
  let info = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const tr = s => window.tr ? window.tr(s) : s;
  function render() {
    if (!info) { box.innerHTML = ""; return; }
    box.innerHTML = `<h2>📱 Your phone</h2>
      <p class="hint">Weigh yourself in the bathroom, or log today's steps or an exercise, from your phone. It reaches this app the next time this PC is on.</p>
      ${info.on ? `<div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center">
          <img src="${info.qr}" width="180" height="180" alt="QR code for your phone" style="border-radius:10px;background:#fff">
          <div style="flex:1;min-width:220px">
            <p style="margin:0 0 8px"><b>Scan it with your phone's camera</b>, then add the page to your home screen (browser menu → Add to Home screen).</p>
            <p class="hint" style="margin:0 0 10px">Or send yourself the link. It's yours only: anyone with it can add to your data.</p>
            <div class="row" style="gap:8px"><button type="button" data-ph="copy">📋 Copy the link</button><button type="button" data-ph="check">🔄 Look now</button><button type="button" class="link" data-ph="off">Stop</button></div>
            ${info.last ? `<p class="hint" style="margin:8px 0 0"><span>Last from the phone:</span> ${esc(new Date(info.last).toLocaleString())}</p>` : ""}
          </div></div>`
        : `<button type="button" class="primary" data-ph="setup">📱 Set up my phone</button>`}`;
  }
  async function load() { try { info = await D.phoneInfo(); } catch { info = null; } render(); }
  box.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-ph]"); if (!b) return;
    const what = b.dataset.ph;
    try {
      if (what === "setup") { info = await D.phoneSetup(); render(); }
      if (what === "off") { if (!confirm(tr("Stop the phone page? Its link stops working; a new one can be made any time."))) return; info = await D.phoneOff(); render(); }
      if (what === "copy") { await navigator.clipboard.writeText(info.url); toast(tr("📋 Link copied: send it to yourself (WhatsApp, email) and open it on your phone.")); }
      if (what === "check") { b.disabled = true; const n = await D.phoneCheck(); if (!n) toast(tr("Nothing new from the phone.")); await load(); }
    } catch (e) { toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "")); }
  });
  D.onPhone?.(async list => {
    await refresh(await api("GET", "/api/data"));
    toast(tr("📱 From your phone: {}").replace("{}", list.join(" · ")), 6000);
    load();
  });
  load();
})();
