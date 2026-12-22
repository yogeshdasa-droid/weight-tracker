// 🎁 the rules of the presents left on a route (coop.js): who gets one, only once, and never someone already past it.
// Run: node tools/test-gifts.js (part of npm test)
const assert = require("assert"), coop = require("../coop");
const ME = "aaaaaaaaaaaa", B = "bbbbbbbbbbbb", C = "cccccccccccc";
const person = (me) => ({ settings: {}, shop: [], gifts: [], giftsGot: [], coop: { me } });
const card = (id, km, o = {}) => coop.cleanCard({ app: coop.APP, id, name: id[0].toUpperCase(), updated: new Date().toISOString(), route: { id: "alpujarra", name: "La Alpujarra", km, len: 80 }, routes: { alpujarra: km }, drops: [], ...o });
const drop = { route: "alpujarra", routeName: "La Alpujarra", len: 80, km: 10 };
const setup = (...friends) => { const d = person(ME); coop.merge(d, friends, "home"); d.shop.push({ id: "s1", item: "almonds", cost: 60 }); return d; };

{ // someone behind walks past: they get the treat, once
  const d = setup(card(B, 5), card(C, 20));
  coop.dropGift(d, { ...drop, what: "treat", shop: "s1", item: { id: "almonds", icon: "🌰", name: "Almonds" } });
  assert.deepEqual(d.gifts[0].passed, [C]); assert.ok(d.shop[0].gave);
  assert.throws(() => coop.dropGift(d, { ...drop, what: "treat", shop: "s1", item: {} }));   // not twice
  assert.equal(coop.settleGifts(d, [card(B, 9.9), card(C, 25)]), 0);   // C was ahead already
  assert.equal(coop.settleGifts(d, [card(B, 10), card(C, 25)]), 1); assert.equal(d.gifts[0].to, B);
  assert.equal(coop.settleGifts(d, [card(B, 12)]), 0);
  assert.throws(() => coop.takeBack(d, d.gifts[0].id));
  const b = person(B), mine = card(ME, 11, { drops: d.gifts });
  assert.equal(coop.collectGifts(b, [mine]), 1); assert.equal(coop.collectGifts(b, [mine]), 0);
  assert.equal(b.shop.length, 1); assert.equal(b.shop[0].name, "Almonds"); assert.equal(b.shop[0].cost, 0);
  const c = person(C); assert.equal(coop.collectGifts(c, [mine]), 0);
}
{ // two at once: the one further along; an app without `drops` walks past; points; taking it back
  const d = setup(card(B, 1), card(C, 2));
  coop.dropGift(d, { ...drop, what: "points", pts: 20 });
  assert.equal(coop.settleGifts(d, [card(B, 30, { drops: undefined })]), 0);
  assert.equal(coop.settleGifts(d, [card(B, 11), card(C, 15)]), 1); assert.equal(d.gifts[0].to, C);
  coop.dropGift(d, { ...drop, what: "treat", shop: "s1", item: {} }); coop.takeBack(d, d.gifts[1].id);
  assert.equal(d.gifts.length, 1); assert.ok(!d.shop[0].gave);
  assert.throws(() => coop.dropGift(d, { ...drop, what: "points", pts: 9999 })); assert.throws(() => coop.dropGift(d, { ...drop, km: 0, what: "points", pts: 5 }));
}
{ // another route; a route made in the app with another id (same name and length)
  const d = setup(card(B, 1));
  coop.dropGift(d, { ...drop, what: "points", pts: 5 });
  assert.equal(coop.settleGifts(d, [card(B, 0, { route: { id: "frances", name: "x", km: 50, len: 700 }, routes: { frances: 50 } })]), 0);
  const e = setup(); coop.dropGift(e, { route: "c-mine", routeName: "Loop", len: 12, km: 6, what: "points", pts: 5 });
  assert.equal(coop.settleGifts(e, [card(B, 0, { route: { id: "c-other", name: "Loop", custom: true, km: 7, len: 12 }, routes: {} })]), 1);
}
{ // presents never leave this PC, and nothing online brings any in
  assert.ok(!("drops" in coop.outside(card(B, 1)))); assert.equal(coop.outside(card(B, 1)).id, B);
  const d = person(ME); coop.merge(d, [card(B, 5)], "online"); assert.ok(!("drops" in d.coop.friends[B]));
}
console.log("Presents: ✓ all rules hold");
