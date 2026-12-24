// 📱 Phones (Settings): a page on the phone to log the weight and the steps (or an exercise) from anywhere.
// Each person on this PC gets their own secret link and QR code, all set up from here (2026-12-23, the user asked: without
// changing person). What they type waits on the co-op server until this PC picks it up (main.js phoneCheck, every 2 minutes
// and when the window gets focus). Page: server/phone.html.
(() => {
  const box = document.getElementById("phoneCard");
  const D = window.desktop;
  if (!box || !D?.phoneInfo) return;
  let people = null;
  const why = e => toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ""));
  const nameOf = p => p.name || (p.me ? "You" : "No name yet");
  function person(p) {
    const n = esc(nameOf(p));
    if (!p.on) return `<div class="ph-p"><div class="ph-h"><span aria-hidden="true">${esc(p.icon)}</span><b>${n}</b><span class="muted">no phone yet</span></div>
      <button type="button" class="primary" data-ph="setup" data-id="${p.id}">📱 Set up ${p.me ? "my" : n + "'s"} phone</button></div>`;
    return `<div class="ph-p"><div class="ph-h"><span aria-hidden="true">${esc(p.icon)}</span><b>${n}</b>${p.last ? `<span class="muted">last sent ${esc(new Date(p.last).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</span>` : `<span class="muted">nothing sent yet</span>`}</div>
      <img src="${p.qr}" width="170" height="170" alt="QR code for ${n}'s phone">
      <div class="row" style="gap:8px"><button type="button" data-ph="copy" data-id="${p.id}">📋 Copy the link</button><button type="button" class="link" data-ph="off" data-id="${p.id}">Stop</button></div></div>`;
  }
  function render() {
    if (!people) { box.innerHTML = ""; return; }
    const any = people.some(p => p.on);
    box.innerHTML = `<h2>📱 ${people.length > 1 ? "Your phones" : "Your phone"}</h2>
      <p class="hint">Log your weight and steps from your phone, on one screen. They reach this app the next time this PC is on.</p>
      ${any ? `<ol class="ph-how"><li>Point the phone's camera at the QR code${people.length > 1 ? " <b>with that person's name</b>" : ""} and open the link.</li><li>In the browser's menu, choose <b>Add to Home screen</b>: it stays there like an app.</li></ol>` : ""}
      <div class="ph-all">${people.map(person).join("")}</div>
      ${any ? `<div class="row" style="margin-top:12px;gap:10px"><button type="button" data-ph="check">🔄 Look now</button><span class="hint" style="margin:0">Each link is secret: anyone who has it can add to that person's data.</span></div>` : ""}`;
  }
  async function load() { try { people = await D.phoneInfo(); } catch { people = null; } render(); }
  box.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-ph]"); if (!b) return;
    const what = b.dataset.ph, p = people?.find(x => x.id === b.dataset.id);
    try {
      if (what === "setup") { people = await D.phoneSetup(p.id); render(); box.querySelector(`[data-ph=copy][data-id="${p.id}"]`)?.focus(); }
      if (what === "off") { if (!confirm(`Stop ${p.me ? "your" : nameOf(p) + "'s"} phone page? Its link stops working; a new one can be made any time.`)) return; people = await D.phoneOff(p.id); render(); }
      if (what === "copy") { await navigator.clipboard.writeText(p.url); toast(`📋 ${p.me ? "Your link" : nameOf(p) + "'s link"} copied: send it (WhatsApp, email) and open it on that phone.`, 5000); }
      if (what === "check") { b.disabled = true; const n = await D.phoneCheck(); if (!n) toast("Nothing new from the phones."); await load(); }
    } catch (e) { why(e); }
  });
  // something came from a phone: mine, or (who) someone else's on this PC
  D.onPhone?.(async (list, who, bad) => {
    if (who) await window.TOGETHER?.reload?.(who.id); else await refresh(await api("GET", "/api/data"));
    const no = (bad || []).map(b => `⚠️ ${b.what} not added (${b.why})`);
    toast(`📱 ${who ? `${who.name || "Someone"}, from the phone` : "From your phone"}: ${[...list, ...no].join(" · ")}`, no.length ? 12000 : 6000);
    window.COOP?.sync({ force: true });   // their badges, the race and the map
    if (TAB === "settings") load();
  });
  window.renderPhone = load;
})();
