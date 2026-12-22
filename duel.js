// 🥊 The weekly duel's results, saved for its badges (duel-1, duel-5 in achievements.js). coop-ui.js works out who won.
// They live in DATA.challenges ({ week (Monday), list, done, duel }): the weekly challenges that shared those records were
// taken out on 2026-12-22 (the user asked), and what was saved of them stays in the file.
// Uses helpers from index.html: api, refresh, DATA.
(() => {
  const wins = () => (DATA?.challenges || []).filter(c => c.duel?.won).length;
  async function save(week, duel) {
    const r = (DATA.challenges || []).find(c => c.week === week) || { list: [], done: [] };
    if (r.duel && r.duel.won === duel.won && r.duel.me === duel.me) return;
    try { await refresh(await api("PUT", "/api/challenges/" + week, { list: r.list, done: r.done, duel })); } catch {}
  }
  window.DUEL = { wins, save };
})();
