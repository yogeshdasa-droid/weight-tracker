// More than one person on this PC (people.js): the page's address says who (?p=<id>), and everything this page keeps in
// localStorage gets that person's prefix, so each person has their own views and choices.
// (The Spanish dictionary that lived here was taken out on 2026-12-20: the app is in English only.)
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
