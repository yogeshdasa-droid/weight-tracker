// 👤 People on this PC: ⋯ More in the menu switches between people, each with their own data
// (main.js keeps one data folder per person). (＋ Add a person was taken out on 2026-12-19: just the two of us.)
// With two or more people, they walk together by themselves (coop-ui.js: duel, family road, each other's walker).
// Uses helpers from index.html: $, esc, toast, DATA.
(() => {
  if (!window.desktop?.profilesList) return;
  const menu = document.getElementById("morePeople");
  let current = "main";
  window.PEOPLE = [];

  const first = s => (s || "").trim().split(/\s+/)[0];
  async function load() {
    try { const r = await desktop.profilesList(); window.PEOPLE = r.people; current = window.PROFILE_ID = r.current; } catch { return; }
    draw(); window.renderToday?.(); window.renderHistory?.();
  }
  function draw() {
    const me = window.PEOPLE.find(p => p.id === current), S = typeof DATA !== "undefined" && DATA?.settings;
    // this person's name and walker as the page has them now (they may have just changed them)
    const mine = { name: first(S?.name) || first(me?.name), icon: S?.walkerIcon || me?.icon || "🚶", photo: S ? S.walkerPhoto : me?.photo };
    const ava = (ph, ic) => ph ? `<span class="who-ava"><img class="ava-img" src="${esc(ph)}" alt=""></span>` : esc(ic);
    menu.innerHTML = window.PEOPLE.map(p => `<div class="who-row"><button role="menuitem" data-who="${p.id}" ${p.id === current ? 'aria-current="true"' : ""}>
        <span aria-hidden="true">${p.id === current ? ava(mine.photo, mine.icon) : ava(p.photo, p.icon)}</span> <span data-notr>${esc((p.id === current ? mine.name : first(p.name)) || "")}</span>${first(p.name) || p.id === current ? "" : "<span>No name yet</span>"}${p.id === current ? " ✓" : ""}</button>
        <button class="who-del" data-who-photo="${p.id}" title="Choose a photo for this walker">📷</button>
        ${p.id !== current && p.id !== "main" ? `<button class="who-del" data-who-del="${p.id}" title="Take this person off this PC">🗑</button>` : ""}</div>`).join("")
      + `<input type="file" id="whoPhoto" accept="image/*" hidden>
         <p class="muted who-note">Each person has their own weight, steps, route and badges. Two or more walk together by themselves.</p>`;
  }
  menu.addEventListener("click", async ev => {
    const b = ev.target.closest("button"); if (!b) return;
    try {
      if (b.dataset.who && b.dataset.who !== current) await desktop.profileSwitch(b.dataset.who);   // the page reloads as that person
      else if (b.dataset.who) moreMenu(false);
      else if (b.dataset.whoPhoto) { photoFor = b.dataset.whoPhoto; menu.querySelector("#whoPhoto").click(); moreMenu(false); }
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
  onData(draw);   // after a save, the name or walker may have changed
  load();
})();
