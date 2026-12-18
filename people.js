// 👤 People on this PC: a button at the top switches between people, each with their own data
// (main.js keeps one data folder per person). "＋ Add a person" makes a new one and opens the first-time setup.
// With two or more people, they walk together by themselves (coop-ui.js: duel, family road, each other's walker).
// Uses helpers from index.html: $, esc, toast, DATA.
(() => {
  if (!window.desktop?.profilesList) return;
  const wrap = document.createElement("div");
  wrap.className = "qa who";
  wrap.innerHTML = `<button id="whoBtn" aria-haspopup="true" aria-expanded="false" title="Who's using the app"></button><div class="qa-menu" id="whoMenu" role="menu" hidden></div>`;
  document.querySelector(".top-actions .qa").before(wrap);
  const btn = wrap.querySelector("#whoBtn"), menu = wrap.querySelector("#whoMenu");
  let current = "main";
  window.PEOPLE = [];

  const first = s => (s || "").trim().split(/\s+/)[0];
  async function load() {
    try { const r = await desktop.profilesList(); window.PEOPLE = r.people; current = window.PROFILE_ID = r.current; } catch { return; }
    draw();
  }
  function draw() {
    const me = window.PEOPLE.find(p => p.id === current), S = typeof DATA !== "undefined" && DATA?.settings;
    // this person's name and walker as the page has them now (they may have just changed them)
    const name = first(S?.name) || first(me?.name), icon = S?.walkerIcon || me?.icon || "🚶", photo = S ? S.walkerPhoto : me?.photo;
    const ava = (ph, ic) => ph ? `<span class="who-ava"><img class="ava-img" src="${esc(ph)}" alt=""></span>` : esc(ic);
    btn.innerHTML = `<span aria-hidden="true">${ava(photo, icon)}</span> ${name ? `<span data-notr>${esc(name)}</span>` : "<span>Me</span>"} ▾`;
    menu.innerHTML = window.PEOPLE.map(p => `<div class="who-row"><button role="menuitem" data-who="${p.id}" ${p.id === current ? 'aria-current="true"' : ""}>
        <span aria-hidden="true">${ava(p.id === current && S ? S.walkerPhoto : p.photo, p.icon)}</span> <span data-notr>${esc(first(p.name) || "")}</span>${first(p.name) ? "" : "<span>No name yet</span>"}${p.id === current ? " ✓" : ""}</button>
        <button class="who-del" data-who-photo="${p.id}" title="${esc(tr("Choose a photo for this walker"))}">📷</button>
        ${p.id !== current && p.id !== "main" ? `<button class="who-del" data-who-del="${p.id}" title="Take this person off this PC">🗑</button>` : ""}</div>`).join("")
      + `<button role="menuitem" data-who-add>＋ Add a person</button>
         <input type="file" id="whoPhoto" accept="image/*" hidden>
         <p class="muted who-note">Each person has their own weight, steps, route and badges. Two or more walk together by themselves.</p>`;
  }
  const open = on => { menu.hidden = !on; btn.setAttribute("aria-expanded", on); if (on) menu.querySelector("button")?.focus(); };
  btn.addEventListener("click", ev => { ev.stopPropagation(); open(menu.hidden); });
  document.addEventListener("click", ev => { if (!ev.target.closest(".who")) open(false); });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !menu.hidden) { open(false); btn.focus(); } });
  menu.addEventListener("click", async ev => {
    const b = ev.target.closest("button"); if (!b) return;
    try {
      if (b.dataset.who && b.dataset.who !== current) await desktop.profileSwitch(b.dataset.who);   // the page reloads as that person
      else if (b.dataset.who) open(false);
      else if (b.hasAttribute("data-who-add")) await desktop.profileAdd();
      else if (b.dataset.whoPhoto) { photoFor = b.dataset.whoPhoto; menu.querySelector("#whoPhoto").click(); open(false); }
      else if (b.dataset.whoDel) { const r = await desktop.profileRemove(b.dataset.whoDel); if (r?.ok) { toast("Taken off this PC. Their data is kept in the people-removed folder."); load(); } }
    } catch (e) { toast(e.message); }
  });
  // 📷 a walker picture for anyone on this PC (yours, or someone who never opens Settings)
  let photoFor = null;
  menu.addEventListener("change", async ev => {
    const f = ev.target.id === "whoPhoto" && ev.target.files?.[0]; if (!f || !photoFor) return;
    try {
      ev.target.value = "";
      const ph = await window.PHOTO_OF(f); if (!ph) return;
      if (photoFor === current) await refresh(await api("PUT", "/api/settings", { walkerPhoto: ph }));
      else await desktop.personPhoto(photoFor, ph);
      toast("📷 Photo saved"); window.COOP?.sync?.({ force: true }); load();
    } catch { toast("That picture couldn't be used"); }
  });
  const tr = s => window.tr ? window.tr(s) : s;
  // after a save, the name or walker may have changed
  const prev = window.renderToday;
  window.renderToday = (...a) => { draw(); return prev?.(...a); };
  load();
})();
