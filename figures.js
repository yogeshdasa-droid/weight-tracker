// Drawn, moving people for the exercises (💪 on the Activity tab and the guided routine).
// Each exercise is a side view in a 120 × 100 box, facing right, worked out every frame from a few
// key points (hips, feet, hands, the lean of the body): knees and elbows come from two-bone IK, so
// arms and legs keep their length while the body moves. One loop draws every figure on screen.
// FIGURES.svg(id, { still }) gives the markup; FIGURES.period(id) is the seconds per repetition.
// With animations off (Windows setting, unless Settings → Animations is ticked) they stand still.
(() => {
  const L = { thigh: 20, shin: 20, torso: 25, upper: 15, fore: 14, neck: 3.5, head: 6.5 };
  const FLOOR = 94;
  const dir = a => { const r = a * Math.PI / 180; return [Math.sin(r), -Math.cos(r)]; };   // 0 = up, 90 = forward
  const add = (p, a, n) => { const d = dir(a); return [p[0] + d[0] * n, p[1] + d[1] * n]; };
  const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : typeof a === "number" ? a + (b - a) * k : k < .5 ? a : b;
  const ease = p => (1 - Math.cos(p * 2 * Math.PI)) / 2;   // 0 → 1 → 0 over one repetition, gently
  // the joint between a and c for two bones; bend: "front" | "back" | "up" | "down" picks which of the two answers
  function joint(a, c, l1, l2, bend) {
    let dx = c[0] - a[0], dy = c[1] - a[1], d = Math.hypot(dx, dy) || .001;
    const max = l1 + l2 - .01;
    if (d > max) { c = [a[0] + dx / d * max, a[1] + dy / d * max]; dx = c[0] - a[0]; dy = c[1] - a[1]; d = max; }
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const px = a[0] + dx / d * along, py = a[1] + dy / d * along, nx = -dy / d, ny = dx / d;
    const j1 = [px + nx * h, py + ny * h], j2 = [px - nx * h, py - ny * h];
    const pick = { front: (p, q) => p[0] > q[0], back: (p, q) => p[0] < q[0], up: (p, q) => p[1] < q[1], down: (p, q) => p[1] > q[1] }[bend];
    return [pick(j1, j2) ? j1 : j2, c];
  }
  // a pose: hip, lean (t), feet [near, far], hands [near, far], how knees and elbows bend
  const P = (hip, t, feet, hands, knee = "front", elbow = "back", far = { knee, elbow }) => ({ hip, t, feet, hands, knee, elbow, far });
  const between = (a, b, k) => ({ ...mix(a, b, k), knee: k < .5 ? a.knee : b.knee, elbow: k < .5 ? a.elbow : b.elbow, far: k < .5 ? a.far : b.far });

  // the props: floor mat, a wall, the rowing machine, the bike. o = the pose of this frame
  const mat = `<rect x="8" y="${FLOOR}" width="104" height="2.4" rx="1.2" class="fg-mat"/>`;
  const EX = {
    squats: { period: 3, props: () => mat,
      pose: p => between(P([54, 54], 0, [[57, 94], [52, 94]], [[57, 80], [52, 80]]),
        P([42, 73], 30, [[57, 94], [52, 94]], [[84, 50], [80, 52]], "front", "down"), ease(p)) },
    pushups: { period: 2.6, props: () => mat,
      pose: p => between(P([61, 77], 68, [[24, 92], [21, 93]], [[84, 94], [81, 94]], "up", "back"),
        P([64, 86.5], 82, [[24, 92], [21, 93]], [[84, 94], [81, 94]], "up", "up"), ease(p)) },
    abs: { period: 2.6, props: () => mat,
      pose: p => between(P([62, 89], 282, [[84, 93], [81, 93]], [[48, 84], [45, 85]], "up", "down"),
        P([62, 89], 305, [[84, 93], [81, 93]], [[70, 74], [67, 75]], "up", "down"), ease(p)) },
    lunges: { period: 3.2, props: () => mat,
      pose: p => between(P([53, 57], 0, [[67, 94], [39, 94]], [[60, 58], [56, 58]], "front", "back", { knee: "down", elbow: "back" }),
        P([53, 72], 0, [[67, 94], [39, 94]], [[60, 73], [56, 73]], "front", "back", { knee: "down", elbow: "back" }), ease(p)) },
    plank: { period: 3.6, props: () => mat,
      // on the forearms: elbows under the shoulders, a straight line from heels to head, breathing
      pose: p => between(P([53.8, 84.2], 75.6, [[15, 94], [12, 94]], [[92, 93], [89, 93]], "up", "down"),
        P([53.8, 82.6], 73.8, [[15, 94], [12, 94]], [[92, 93], [89, 93]], "up", "down"), ease(p)) },
    rowing: { period: 3,
      props: o => `<rect x="10" y="88" width="96" height="3" rx="1.5" class="fg-prop"/><rect x="92" y="70" width="5" height="20" rx="2" class="fg-prop"/>
        <circle cx="100" cy="80" r="9" class="fg-prop"/><circle cx="100" cy="80" r="3.5" class="fg-prop2"/>
        <rect x="${o.hip[0] - 7}" y="${o.hip[1] + 2}" width="14" height="4" rx="2" class="fg-prop"/><path d="M${o.hands[0][0]} ${o.hands[0][1]} L97 78" class="fg-cord"/>`,
      pose: p => { const k = p < .45 ? ease(p / .9) : 1 - ease(.5 + (p - .45) / 1.1);   // pull fast, come back slower
        return between(P([50, 82], 38, [[86, 82], [84, 83]], [[86, 70], [84, 71]], "up", "down"),
          P([30, 82], 340, [[86, 82], [84, 83]], [[50, 64], [48, 65]], "up", "back"), k); } },
    bike: { period: 1.4,
      props: () => `<path d="M30 94 H92 M40 94 L52 64 M52 64 L74 52 L82 44 M74 52 L68 82" class="fg-frame"/><rect x="40" y="58" width="16" height="4.5" rx="2.2" class="fg-prop"/>
        <rect x="78" y="40" width="10" height="4" rx="2" class="fg-prop"/><circle cx="66" cy="80" r="10" class="fg-prop"/><circle cx="66" cy="80" r="3" class="fg-prop2"/>`,
      pose: p => { const a = p * 2 * Math.PI, c = [66, 80], r = 8.5, f = (s) => [c[0] + r * Math.cos(a + s), c[1] + r * Math.sin(a + s)];
        return P([48, 56], 32, [f(0), f(Math.PI)], [[82, 43], [80, 44]], "front", "down"); } },
    other: { period: 1.6, props: () => mat,   // marching on the spot, knees up
      pose: p => { const up = q => Math.max(0, Math.sin(q * 2 * Math.PI)), a = up(p), b = up(p + .5);
        return P([54, 55 - (a + b) * .8], 0, [[56 + a * 12, 94 - a * 20], [52 + b * 12, 94 - b * 20]], [[60 - a * 8 + b * 6, 74 - b * 6], [56 - b * 8 + a * 6, 74 - a * 6]], "front", "back"); } },
  };

  function draw(id, p) {
    const e = EX[id] || EX.other, o = e.pose(p);
    const shoulder = add(o.hip, o.t, L.torso), head = add(shoulder, o.t, L.neck + L.head);
    const limb = (from, to, l1, l2, bend) => { const [j, end] = joint(from, to, l1, l2, bend); return [from, j, end]; };
    const legN = limb(o.hip, o.feet[0], L.thigh, L.shin, o.knee), legF = limb(o.hip, o.feet[1], L.thigh, L.shin, o.far.knee);
    const armN = limb(shoulder, o.hands[0], L.upper, L.fore, o.elbow), armF = limb(shoulder, o.hands[1], L.upper, L.fore, o.far.elbow);
    const f = n => Math.round(n * 10) / 10, pt = q => `${f(q[0])} ${f(q[1])}`;
    const seg = (a, b, cls) => `<path d="M${pt(a)} L${pt(b)}" class="${cls}"/>`;
    const fwd = o.t > 180 ? -1 : 1;   // lying on the back: the face points up-left, shoes still point at the toes
    const shoe = (leg, cls) => { const k = leg[1], ft = leg[2], d = Math.hypot(ft[0] - k[0], ft[1] - k[1]) || 1;
      // the shoe points forward from the ankle, square to the shin
      let sx = -(ft[1] - k[1]) / d, sy = (ft[0] - k[0]) / d; if (sx < 0) { sx = -sx; sy = -sy; }
      if (ft[1] > FLOOR - 2 && k[1] < ft[1] - 8) { sx = 1; sy = 0; }   // standing on the floor: flat
      return seg(ft, [ft[0] + sx * 6, ft[1] + sy * 6], cls); };
    const legs = (leg, far) => seg(leg[0], leg[1], far ? "fg-short fg-far" : "fg-short") + seg(leg[1], leg[2], far ? "fg-skin fg-far" : "fg-skin") + shoe(leg, far ? "fg-shoe fg-far" : "fg-shoe");
    const arms = (arm, far) => seg(arm[0], arm[1], far ? "fg-sleeve fg-far" : "fg-sleeve") + seg(arm[1], arm[2], far ? "fg-skin fg-arm fg-far" : "fg-skin fg-arm");
    const hair = add(head, o.t - 25 * fwd, 2.2);
    return e.props(o) + arms(armF, true) + legs(legF, true) +
      `<path d="M${pt(o.hip)} L${pt(shoulder)}" class="fg-shirt"/><circle cx="${f(o.hip[0])}" cy="${f(o.hip[1])}" r="5" class="fg-shorts"/>` +
      legs(legN) + `<circle cx="${f(head[0])}" cy="${f(head[1])}" r="${L.head}" class="fg-face"/><circle cx="${f(hair[0])}" cy="${f(hair[1])}" r="${L.head - .6}" class="fg-hair"/>` +
      arms(armN);
  }

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => calm.matches && !window.DATA?.settings?.animationsOn;
  const svg = (id, o = {}) => `<svg class="fig" viewBox="0 0 120 100" aria-hidden="true" data-fig="${id}" ${o.still ? "data-still" : ""} ${o.pace ? `data-pace="${o.pace}"` : ""}>${draw(id, .5)}</svg>`;
  // one loop for every figure on screen; a figure can be held still or given its own start (the guided routine)
  let t0 = performance.now(), last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 33) return;   // 30 frames a second is plenty
    last = now;
    const calmNow = still();
    for (const s of document.querySelectorAll("svg.fig[data-fig]")) {
      if (!s.isConnected || s.getBoundingClientRect().width === 0) continue;
      const id = s.dataset.fig, per = (+s.dataset.pace || EX[id]?.period || 2) * 1000;
      if (s.hasAttribute("data-still") || calmNow) { if (!s.dataset.drawn) { s.innerHTML = draw(id, .5); s.dataset.drawn = 1; } continue; }
      delete s.dataset.drawn;
      const start = +s.dataset.t0 || t0;
      s.innerHTML = draw(id, ((now - start) % per) / per);
    }
  }
  requestAnimationFrame(frame);
  window.FIGURES = { svg, draw, period: id => (EX[id] || EX.other).period, has: id => id in EX, still };
})();
