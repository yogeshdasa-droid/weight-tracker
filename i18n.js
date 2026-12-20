// English only since 2026-12-19 (the user asked). This file stays for one job: more than one person on this PC
// (people.js): the page's address says who (?p=<id>), and everything this page keeps in localStorage gets that
// person's prefix, so each person has their own views and choices. tr() and t() are kept so older code still works.
// The Spanish dictionary that lived here was taken out on 2026-12-20 (it's in git history).
(() => {
  const P = new URLSearchParams(location.search).get("p");
  window.PROFILE = /^[a-f0-9]{10}$/.test(P || "") ? P : "";
  if (!window.PROFILE) return;
  const pre = "p:" + window.PROFILE + ":", S = Storage.prototype, get = S.getItem, set = S.setItem, del = S.removeItem;
  const key = (st, k) => st === window.localStorage ? pre + k : k;
  S.getItem = function (k) { return get.call(this, key(this, k)); };
  S.setItem = function (k, v) { return set.call(this, key(this, k), v); };
  S.removeItem = function (k) { return del.call(this, key(this, k)); };
})();
window.LANG = "en";
document.documentElement.lang = "en";
window.tr = s => s;
window.t = s => s;
