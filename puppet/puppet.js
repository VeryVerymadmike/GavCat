/* Gav's puppet: the solver only, nothing drawn (index.html beside it draws and drags it; it runs in node too, for tests).

   The spine is a pillar: gravity never moves it, nor does a leg's point. Only dragging the spine itself does, and the legs react. Each leg is a
   chain of points hung on it, stepped as small weights (position based dynamics): gravity, the muscles, then again and again the bones' lengths,
   the joints' limits and the floor. The floor comes last, so it always wins.

   Points, as numbered in the user's drawing: a back leg's 1 is the hip, the point under the spine's own dot, fixed to the spine (hipSwings: it
   swings on it); 2 knee, 3 hock, 4 ankle, 5 paw, 6 toe. A front leg's 1 is the spine's dot; 2 shoulder, 3 elbow, 4 wrist, 5 paw, 6 toe.

   Angles are in degrees, clockwise on the screen (y down), for a cat facing right. A `from: 'spine'` joint is the bone's own direction measured
   from the spine's (0 toward the head, 90 toward the belly, 180 toward the tail), so they hold with the cat turned over too. Any other is how far
   the bone turns from the one before it (0: straight on). On the page the paw's joints are told as the angle between the two bones, 180 − that. */

export const DEFAULTS = {
  gravity: 3000,        // units a second, a second
  muscle: 1,            // on the floor and on his back
  air: 0,               // the muscles of a leg that hangs (0: it hangs straight)
  neck: 1,              // how firmly the neck holds the head: it gives and settles as his body moves, and comes back to where it is held
  carried: { hips: 1, bend: 1, neck: 1 },   // picked up: how heavy the hips are, how round the back goes, how far the head comes down
  stretch: 0.05,        // the most a bone gives
  damp: 5,
  hipSwings: false,
  size: { back: 1, front: 1 },   // a whole leg longer or shorter, its proportions kept
  // each leg's bones, their proportions in one place (from the drawing). top: the spine's dot to the hip. (2–3 took length from 3–4, the two
  // together as long as drawn, split as in Gav's own legs: the user, 2026-12-31. As drawn they were 163.9 and 165.9, 127.9 and 239.3.
  // Then 1–2 took 30 from 2–3 on both legs, the same day: they were 104.3 and 187.3, 86 and 187.3.
  // And point 3 halfway: 2–3 as long as 3–4, the two still as long together. They were 157.3 and 142.5, 157.3 and 179.9)
  bones: { back: { top: 103.2, len: [134.3, 149.9, 149.9, 44.4, 45] }, front: { len: [116, 168.6, 168.6, 79.6, 53.5] } },
  // what each joint allows: [least, most] (the toe, 5–6: from square to 4–5 to 30° past straight, 90–210° between the two bones: the user, 2026-12-31)
  limits: {
    back:  { top: [20, 175], j: [[0, 180], [0, 180], [-180, 0], [-90, 0], [-90, 30]] },
    front: { j: [[0, 180], [0, 180], [-180, -5], [-5, 90], [-90, 30]] },
  },
  // what the muscles pull toward: standing (the drawing), and lying on his back
  rest: {
    stand: { back: { top: 134, j: [69.9, 78.7, -53.1, -35.5, -60] }, front: { j: [76.8, 59.6, -72.1, 9.7, -78] } },
    onBack: { back: { top: 134, j: [75.4, 86.9, -97, -28.3, -62] }, front: { j: [81.8, 60.3, -118.5, 68.3, -62] } },
  },
};
// the settings as the page keeps them in this browser (its sliders'), or the start values: the cat page's Puppet stands by the same ones
export const KEY = 'gav-puppet', V = 5;   // V: the settings' version, see loadSettings
const fill = (d, s) => { if (s === undefined || s === null || typeof d !== typeof s) return structuredClone(d); if (d && typeof d === 'object') return Array.isArray(d) ? d.map((v, i) => fill(v, s[i])) : Object.fromEntries(Object.keys(d).map(k => [k, fill(d[k], s[k])])); return s; };
export function loadSettings(){
  let s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch {}
  const cfg = fill(DEFAULTS, s);
  if (!s.bones) return { ...cfg, v: V };   // (nothing saved: the start values as they are)
  // (saved before the toe's limit became 210°, the user 2026-12-31: whatever its most was then, held by the old slider's end, it is 210 now)
  if (!(s.v >= 2)) for (const n of ['back', 'front']) cfg.limits[n].j[4][1] = 30;
  // (and before 2–3 took length from 3–4: whatever the two were together is split anew, unless 2–3 had been given as much already)
  if (!(s.v >= 3)) for (const n of ['back', 'front']){ const b = cfg.bones[n].len, k = n === 'back' ? 187.3 / 329.8 : 187.3 / 367.2, t = b[1] + b[2]; if (b[1] / t < k){ b[1] = +(t * k).toFixed(1); b[2] = +(t - b[1]).toFixed(1); } }
  // (and before 1–2 took length from 2–3: the same way)
  if (!(s.v >= 4)) for (const n of ['back', 'front']){ const b = cfg.bones[n].len, k = n === 'back' ? 134.3 / 291.6 : 116 / 273.3, t = b[0] + b[1]; if (b[0] / t < k){ b[0] = +(t * k).toFixed(1); b[1] = +(t - b[0]).toFixed(1); } }
  // (and before point 3 was halfway between 2 and 4)
  if (!(s.v >= 5)){ cfg.rest = structuredClone(DEFAULTS.rest); for (const n of ['back', 'front']){ const b = cfg.bones[n].len; b[1] = b[2] = +((b[1] + b[2]) / 2).toFixed(1); } }
  return { ...cfg, v: V };
}
export const SPINE = { T: [339, 71], W: [797, 88], a: 178, b: 280.7, head: { len: 161, at: -10.5 }, tail: { len: 273, at: 174.7 } };   // tail point, withers; the middle sits between, a and b from them
export const FLOOR = 545;   // where a point rests

const R = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t);
const wrap = (a, mid = 0) => a - 2 * Math.PI * Math.round((a - mid) / (2 * Math.PI));   // the turn a, told within half a turn of mid
const hyp = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), dirOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const HZ = 60, SUB = 10, ITER = 14;
const STEP = { time: 0.17, up: 46, lead: 0.35 };   // a paw that must come along: how long its step takes, how high, how far past its place
const ARCH = { least: 12, k: 0.75 };   // the least the back is arched, and how much of an arc's height it takes
const THICK = 14;
const LOW = 14;   // the spine's own dots stay this far over the floor

// far: the two far legs as well (backFar, frontFar), standing that much further forward
export function makePuppet(cfg = structuredClone(DEFAULTS), { far = 0 } = {}){
  const NAMES = far ? ['back', 'front', 'backFar', 'frontFar'] : ['back', 'front'], isFar = n => n.endsWith('Far'), kind = n => n.replace('Far', '');
  const P = { cfg, spine: { T: SPINE.T.slice(), W: SPINE.W.slice(), M: [0, 0], H: [0, 0], E: [0, 0], head: SPINE.head.at * R, tail: SPINE.tail.at * R }, legs: {}, drag: null, turn: null, time: 0, hold: false, carry: null, fall: null, tone: 1, nod: 0, hip: 0, ease: null, moved: 0, room: null };
  const S = P.spine;

  // ---- the spine: two ends, its middle arched toward the back when they come nearer than it is long
  const archOf = d => { const all = SPINE.a + SPINE.b, at = SPINE.a / all, h = Math.max(ARCH.least, ARCH.k * Math.sqrt(0.375 * Math.max(0, all - d) * d)); return [d * (at + (0.5 - at) * smooth(clamp((h - ARCH.least) / 50, 0, 1))), h]; };   // [how far along the middle is, how high]
  function placeSpine(){
    // (the back one wide curve, always arched a little: the middle as high as an arc as long as the spine is, and the more arched the nearer halfway.
    // As the corner between two straight halves it stood out as a hump over the hips: the user, 2026-12-31)
    const d = Math.max(hyp(S.T, S.W), 1), u = [(S.W[0] - S.T[0]) / d, (S.W[1] - S.T[1]) / d], [x, h] = archOf(d);
    S.M = [S.T[0] + u[0] * x + u[1] * h, Math.min(S.T[1] + u[1] * x - u[0] * h, FLOOR - LOW)];
    const f = dirOf(S.M, S.W) + S.head + P.nod, t = dirOf(S.T, S.M) + S.tail;
    S.H = [S.W[0] + Math.cos(f) * SPINE.head.len, Math.min(S.W[1] + Math.sin(f) * SPINE.head.len, FLOOR - LOW)];
    S.E = [S.T[0] + Math.cos(t) * SPINE.tail.len, Math.min(S.T[1] + Math.sin(t) * SPINE.tail.len, FLOOR - LOW)];
  }
  // ---- the neck: the head a weight on it, pulled to its place (S.H as placed) by the neck's muscle, a little behind when he moves off and a little
  // over when he stops (the user, 2026-12-31: "add muscle to neck or head to react to body but keep strong"). At rest it is exactly there.
  // S.headNow: its turn as it is now, S.head: as it is held
  const NECK = { w: 20, damp: 0.55, with: 0.88, most: 0.28 };   // how quick (radians a second), how soon still (1: no swing), how much of the body's own speed it takes along at once, the most it gives (radians)
  function neckSet(){ S.neck = { x: S.H.slice(), v: [0, 0], to: S.H.slice() }; S.headNow = S.head; S.tl = { x: S.E.slice(), v: [0, 0], to: S.E.slice() }; S.tailNow = 0; }
  // (and the tail the same way, looser, hanging as he is carried. S.tailNow: how far round it is from where it is held)
  const TAIL = { w: 11, damp: 0.4, with: 0.7, most: 1.1 };
  function tailStep(h){
    const N = S.tl, w = TAIL.w * (0.2 + 0.8 * P.tone), most = TAIL.most + 1.3 * (1 - P.tone), c = 2 * TAIL.damp * w + 6 * (1 - P.tone), E = [S.T[0] + Math.cos(dirOf(S.T, S.M) + S.tail) * SPINE.tail.len, S.T[1] + Math.sin(dirOf(S.T, S.M) + S.tail) * SPINE.tail.len];
    for (const i of [0, 1]){ const u = clamp((E[i] - N.to[i]) / h, -6000, 6000); N.v[i] += (w * w * (E[i] - N.x[i]) - c * (N.v[i] - u * TAIL.with) + (i ? 9500 * (1 - P.tone) : 0)) * h; N.x[i] += N.v[i] * h; N.to[i] = E[i]; }
    const base = dirOf(S.T, E), off = wrap(dirOf(S.T, N.x) - base), a = clamp(off, -most, most), L = SPINE.tail.len; S.tailNow = a; if (a !== off) N.v = N.v.map(v => v * 0.8);
    N.x = [S.T[0] + Math.cos(base + a) * L, S.T[1] + Math.sin(base + a) * L]; S.E = [N.x[0], Math.min(N.x[1], FLOOR - LOW)];
  }
  function neckStep(h){
    const N = S.neck, k = Math.max(cfg.neck, 0.05), w = NECK.w * Math.sqrt(k), c = 2 * NECK.damp * w, base = dirOf(S.M, S.W);
    for (const i of [0, 1]){ const u = clamp((S.H[i] - N.to[i]) / h, -6000, 6000); N.v[i] += (w * w * (S.H[i] - N.x[i]) - c * (N.v[i] - u * NECK.with)) * h; N.x[i] += N.v[i] * h; N.to[i] = S.H[i]; }
    const off = wrap(dirOf(S.W, N.x) - base - S.head - P.nod), a = clamp(off, -NECK.most, NECK.most); S.headNow = S.head + P.nod + a;
    const f = base + S.headNow, q = [S.W[0] + Math.cos(f) * SPINE.head.len, Math.min(S.W[1] + Math.sin(f) * SPINE.head.len, FLOOR - LOW)];
    for (const i of [0, 1]) if (a !== off) N.v[i] *= 0.8; N.x = q; S.H = q.slice();
  }
  const spineDir = back => back ? dirOf(S.T, S.M) : dirOf(S.M, S.W);
  const bellyUp = () => -Math.cos(dirOf(S.T, S.W));   // 1: on his back, −1: on his feet

  // ---- a leg: its points, the first held by the spine
  const legDef = {};
  function define(){
    for (const n of ['back', 'front']){
      const c = cfg.bones[n], k = cfg.size[n], back = n === 'back', first = back ? [c.top] : [];
      const J = (o, f) => (back ? [[1, f(o.top)]] : []).concat(o.j.map((v, i) => [i === 0 ? 1 : 0, f(v)]));   // [measured from the spine, value]
      legDef[n] = { back, len: first.concat(c.len.map(v => v * k)),
        lim: J(cfg.limits[n], v => [v[0] * R, v[1] * R]), stand: J(cfg.rest.stand[n], v => v * R), onBack: J(cfg.rest.onBack[n], v => v * R) };
    }
  }
  const rootOf = L => L.def.back ? S.T : S.W;
  function shape(L, rest){
    let a = 0; const s = spineDir(L.def.back); L.x[0] = rootOf(L).slice();
    L.def.len.forEach((len, i) => { a = rest[i][0] ? s + rest[i][1] : a + rest[i][1]; L.x[i + 1] = [L.x[i][0] + Math.cos(a) * len, L.x[i][1] + Math.sin(a) * len]; });
  }
  function reset(){
    define(); S.T = SPINE.T.slice(); S.W = SPINE.W.slice(); S.head = SPINE.head.at * R; S.tail = SPINE.tail.at * R; P.drag = P.turn = null; P.hold = false; free0(); P.moved = 0; placeSpine(); neckSet();
    for (const n of NAMES){
      const L = P.legs[n] = { name: n, def: legDef[kind(n)], x: [], v: [], w: [], plant: null, step: null, on: 1, up: 0, pull: 0, push: 0 };
      shape(L, L.def.stand); L.v = L.x.map(() => [0, 0]); L.w = L.x.map(() => 1);
      const i = L.x.length - 2; L.x[i][1] = L.x[i + 1][1] = FLOOR; if (isFar(n)) L.x[i][0] += far; L.plant = L.x[i][0];
      L.home = L.x[i][0] - L.x[0][0];   // where the paw stands, from the leg's top
    }
    for (let i = 0; i < 60; i++) step(1 / HZ);
    for (const n of NAMES) P.legs[n].first = now(P.legs[n]);   // (as he stands on his own: where his legs go back to once put down)
  }
  const lowest = (L, i) => i < pawI(L) - 1 ? FLOOR - THICK : FLOOR;   // (the knee, the hock, the elbow: thicker than a paw)
  // ---- picked up by his body (the user, 2026-12-31: "the dragging of the cat now can be free since muscle will bend the parts"): the spot taken stays
  // under the hand and the rest hangs from it by its own weight, the hips the heaviest ("the tail and hips need to be heavier than grabbed area ... the
  // spine should bend but not like this, the opposite direction", with a cat hung by its scruff as the picture). Two things move: how he is turned (a),
  // and how round his back is (b: its ends nearer by b² of its length), always outward, never hollow. His neck lets the head come forward and down, not
  // all the way (nod), his legs and tail hang with hardly any muscle (tone). Let go, he falls, turning the right way up, his legs give as he lands, and
  // he is back in the position he was in
  // on him: [mass, how far along from its point, how far to the belly]; round: the back's own roundness, firm how it keeps it; nod: the head's turn level, and what
  // being upright adds; curl: held by the shoulders he rolls up a bit, the hips under them and this many degrees past, the back rounder, the head as much further round, the hind legs' 1 up to the spine's own hip point, the two one (and 3 never lower than it); g0: his weight's pull (a swing is over soon,
  // and ends softly: "right now cat feels a bit as if in the water"); hang: a hind leg from the spine, a front one how far forward of straight down, then the joints (low: a front one's, held by
  // the hips; tuck: held by the shoulders, from the spine too: 3 only a little away from the head, 4 and 5 toward it, only 6 away; paws: the hind
  // legs then, their 6 away as well, for which the toes may bend past their limit while he hangs so; under: the hind legs held
  // by the hips, 2 and 4 nearer the head; far: how much further round the far leg goes, so it shows by the near one: a hind one and its next joints (behind the body when held by the hips), a front one's held by the shoulders, by the hips) (the hind legs
  // folded nearly all the way, 2 toward the head, 3 back by the tail's start, 4 to 6 toward the head again, the cat hung by its scruff in the user's picture); fold: how firmly
  const CARRY = { hips: [5, 10, 90], mid: [1.6, 0, 80], chest: [2.6, -30, 80], head: 1.1, own: 90, g0: 8200, curl: { past: 9, round: 0.08, nod: 18, pull: 30, hip: 0.99 }, damp: 7.6, level: 1.8, round: 0.4, least: 0.14, most: 0.52, firm: 170, nod: [26, 46, 16], limp: 0.3,
    hang: { back: [50, 140, -138, -18, -30], front: [24, 58, -78, 12, -55], low: [2, 14, -24, 6, -35], tuck: [106, 26, -84, 6, 70], paws: [62, 85, -36, -12, 70], under: [14, 100, -84, 0, -4], far: { back: [10, -9, 32], front: [-18, 26] } }, fold: { back: 2.5, front: 1 }, g: 3600, up: 15, legs: 19, give: 0.62 };
  const free0 = () => { P.carry = P.fall = P.ease = null; P.tone = 1; P.nod = P.hip = 0; };
  const spin = (d, a) => { const c = Math.cos(a), z = Math.sin(a); return [d[0] * c - d[1] * z, d[0] * z + d[1] * c]; };   // (along the back and toward the belly → the world)
  const homeNow = () => P.fall ? P.fall.home : P.hold || bellyUp() > 0 && !P.turn ? { T: S.T.slice(), W: S.W.slice() } : { T: [SPINE.T[0] + P.moved, SPINE.T[1]], W: [SPINE.W[0] + P.moved, SPINE.W[1]] };
  // the back for a roundness b, along and toward the belly from the tail point: its curve (a parabola by its two ends and its middle), a spot on it, and past an end straight on
  function backOf(b){ const d = total * (1 - b * b), [x, h] = archOf(d), t = clamp(x / d, 0.25, 0.75), Q = [(x - t * t * d) / (2 * t * (1 - t)), -h / (2 * t * (1 - t))];
    const on = (u, n) => { const v = clamp(u, 0, 1), g = [2 * (1 - v) * Q[0] + 2 * v * (d - Q[0]), 2 * (1 - 2 * v) * Q[1]], l = Math.hypot(...g), e = [g[0] / l, g[1] / l], o = (u - v) * total; return [2 * v * (1 - v) * Q[0] + v * v * d + e[0] * o - e[1] * n, 2 * v * (1 - v) * Q[1] + e[1] * o + e[0] * n]; };
    return { d, on, mid: t }; }
  function pickUp(at){ const a = dirOf(S.T, S.W), q = spin([at[0] - S.T[0], at[1] - S.T[1]], -a), b = Math.sqrt(Math.max(0.0004, 1 - hyp(S.T, S.W) / total)), B = backOf(b); let u = 0, n = 0, best = 1e9;
    for (let i = -80; i <= 180; i++){ const p = B.on(i / 100, 0), e = B.on(i / 100, 1), k = (q[0] - p[0]) * (e[0] - p[0]) + (q[1] - p[1]) * (e[1] - p[1]), m = Math.hypot(p[0] + (e[0] - p[0]) * k - q[0], p[1] + (e[1] - p[1]) * k - q[1]) + Math.abs(k) * 0.01; if (m < best){ best = m; u = i / 100; n = k; } }
    P.carry = { home: homeNow(), u, n, a, b, w: 0, wb: 0, hand: at.slice(), v: [0, 0], acc: [0, 0] }; P.fall = P.turn = null; }
  function letGo(){ const C = P.carry, h = C.home, m = [(S.T[0] + S.W[0]) / 2, (S.T[1] + S.W[1]) / 2], k = Math.min(1, 2200 / (Math.hypot(...C.v) || 1)); P.carry = null;
    P.fall = { home: h, at: m, v: C.v.map(v => v * k), a: dirOf(S.T, S.W), w: clamp(C.w, -9, 9), t: 0 }; }
  function put(m, a, d){ const u = [Math.cos(a) * d / 2, Math.sin(a) * d / 2]; S.T = [m[0] - u[0], m[1] - u[1]]; S.W = [m[0] + u[0], m[1] + u[1]]; const o = Math.max(S.T[1], S.W[1]) - (FLOOR - LOW); if (o > 0){ S.T[1] -= o; S.W[1] -= o; } }
  function carryStep(h){
    const C = P.carry, to = P.drag.at, k = 1 - Math.exp(-h * 45);
    for (const i of [0, 1]){ const d = (to[i] - C.hand[i]) * k; C.hand[i] += d; const a = (clamp(d / h, -6000, 6000) - C.v[i]) * 22; C.v[i] += a * h; C.acc[i] = clamp(a, -7000, 7000); }   // (the hand comes once a frame: its speed evened out first, or a steady lift read as a hard pull)
    // (taken by the head or a leg, the hand slides to the scruff or the belly: they hang their own way)
    const K = cfg.carried, slide = 1 - Math.exp(-h * 14), near = (v, lo, hi) => v + (clamp(v, lo, hi) - v) * slide; C.u = near(C.u, -0.04, 1.04); C.n = near(C.n, -20, 105);
    const deep = Math.max(0, C.n - 45), at = (b, a) => { const B = backOf(b), o = B.on(C.u, C.n), W = B.on(1, 0), W1 = B.on(1.01, 0), e = Math.atan2(W1[1] - W[1], W1[0] - W[0]) + S.head + P.nod;
      return [B.on(CARRY.hips[1] / total, CARRY.hips[2]), B.on(B.mid, CARRY.mid[2]), B.on(1 + CARRY.chest[1] / total, CARRY.chest[2]), [W[0] + Math.cos(e) * SPINE.head.len, W[1] + Math.sin(e) * SPINE.head.len]].map(q => spin([q[0] - o[0], q[1] - o[1] + deep], a)); };
    const m = [CARRY.hips[0] * K.hips, CARRY.mid[0], CARRY.chest[0], CARRY.head], p = at(C.b, C.a), p2 = at(C.b + 0.01, C.a), f = [-C.acc[0], CARRY.g0 - C.acc[1]];
    let A = 0, B = 0, qa = 0, qb = 0; m.forEach((w, i) => { const r = p[i], g = [(p2[i][0] - r[0]) * 100, (p2[i][1] - r[1]) * 100]; A += w * (r[0] ** 2 + r[1] ** 2 + CARRY.own ** 2); B += w * (g[0] ** 2 + g[1] ** 2 + CARRY.own ** 2); qa += w * (r[0] * f[1] - r[1] * f[0]); qb += w * (g[0] * f[0] + g[1] * f[1]); });
    const by = C.by = smooth(clamp((C.u - 0.5) / 0.25, 0, 1)), to1 = clamp((CARRY.round + CARRY.curl.round * by) * K.bend, CARRY.least, CARRY.most), hard = clamp(C.b, CARRY.least, CARRY.most) - C.b;
    // (the turn and the bend each by itself: tied together, the back's first bend threw him right round)
    const hang = CARRY.curl.pull * Math.min(2, Math.hypot(...f) / CARRY.g0) * Math.sin(Math.atan2(f[1], f[0]) - Math.PI - CARRY.curl.past * R - C.a), own = qa / A + CARRY.level * cfg.muscle * clamp(wrap(SPINE_A - C.a), -1.5, 1.5);
    C.w += (own + (hang - own) * by - CARRY.damp * C.w) * h; C.w = clamp(C.w, -11, 11); C.a = wrap(C.a + C.w * h);
    C.wb += (clamp(qb / B * 0.45, -50, 50) + CARRY.firm * (to1 - C.b) + 500 * hard - 21 * C.wb) * h; C.wb = clamp(C.wb, -6, 6); C.b = clamp(C.b + C.wb * h, 0.02, 0.6);
    const E = backOf(C.b), g = spin(E.on(C.u, C.n), C.a), T = [C.hand[0] - g[0], C.hand[1] - g[1]]; put([T[0] + Math.cos(C.a) * E.d / 2, T[1] + Math.sin(C.a) * E.d / 2], C.a, E.d);
  }
  function fallStep(h){
    const Fl = P.fall, H = Fl.home, y = (H.T[1] + H.W[1]) / 2, a1 = dirOf(H.T, H.W), d0 = hyp(S.T, S.W), d = d0 + (hyp(H.T, H.W) - d0) * Math.min(1, h * 8), down = Object.values(P.legs).some(L => L.plant !== null); Fl.t += h;
    Fl.v[1] += (Fl.at[1] < y - 1 && !Fl.landed ? CARRY.g : (Fl.landed = true, CARRY.legs ** 2 * (y - Fl.at[1]) - 2 * CARRY.give * CARRY.legs * Fl.v[1])) * h; Fl.v[0] *= Math.exp(-h * (down ? 9 : 1.5));
    const off = wrap(a1 - Fl.a); Fl.w += (CARRY.up ** 2 * off - 2 * 0.9 * CARRY.up * Fl.w) * h; Fl.a = wrap(Fl.a + Fl.w * h);
    Fl.at[0] += Fl.v[0] * h; Fl.at[1] += Fl.v[1] * h; if (P.room) Fl.at[0] += (clamp(Fl.at[0], P.room[0], P.room[1]) - Fl.at[0]) * Math.min(1, h * 6);
    put(Fl.at, Fl.a, d);
    if (Fl.landed && Math.abs(Fl.at[1] - y) < 0.6 && Math.abs(Fl.v[1]) < 12 && Math.abs(off) < 0.004 && Math.abs(Fl.w) < 0.05 && Math.abs(Fl.v[0]) < 6){
      const m = (H.T[0] + H.W[0]) / 2, dx = Fl.at[0] - m; S.T = [H.T[0] + dx, H.T[1]]; S.W = [H.W[0] + dx, H.W[1]]; P.moved += dx; P.fall = null; P.ease = { t: 0, to: Object.fromEntries(NAMES.map(n => { const L = P.legs[n]; return [n, P.hold ? L.rest : bellyUp() > 0 ? L.def.onBack : L.first]; })), from: Object.fromEntries(NAMES.map(n => [n, now(P.legs[n]).map(v => v[1])])) }; }
  }
  const pawI = L => L.x.length - 2, hipFixed = L => L.def.back && !cfg.hipSwings;
  function holdTop(L){
    L.x[0] = rootOf(L).slice(); L.w[0] = 0;
    if (hipFixed(L)){ const to = (P.hold && !P.carry ? L.rest : L.def.stand)[0][1]; L.hip = L.hip === undefined ? to : L.hip + (to - L.hip) * 0.02; const a = spineDir(true) + L.hip; L.x[1] = [L.x[0][0] + Math.cos(a) * L.def.len[0] * (1 - P.hip), Math.min(L.x[0][1] + Math.sin(a) * L.def.len[0] * (1 - P.hip), FLOOR)]; L.w[1] = 0; }
    else L.w[1] = 1;
  }

  // ---- constraints
  const move = (L, i, x, y) => { L.x[i][0] += x * L.w[i]; L.x[i][1] += y * L.w[i]; };
  function bone(L, i){
    const a = L.x[i], b = L.x[i + 1], w = L.w[i] + L.w[i + 1]; if (!w) return;
    const d = Math.max(hyp(a, b), 1e-6), len = L.def.len[i], most = len * (1 + cfg.stretch), e = d > most ? d - most + (most - len) * 0.05 : d < len ? d - len : (d - len) * 0.05;
    const x = (b[0] - a[0]) / d * e / w, y = (b[1] - a[1]) / d * e / w; move(L, i, x, y); move(L, i + 1, -x, -y);
  }
  // joint i (at point i, before bone i): how far off [lo, hi] it is, and put right by `soft` (0: all of it, more: a spring)
  function jointAt(L, i, spine, mid){
    const a2 = dirOf(L.x[i], L.x[i + 1]); return wrap(a2 - (spine ? spineDir(L.def.back) : dirOf(L.x[i - 1], L.x[i])), mid);
  }
  function joint(L, i, spine, lo, hi, soft){
    const mid = (lo + hi) / 2, t = jointAt(L, i, spine, mid), C = clamp(t - clamp(t, lo, hi), -0.5, 0.5); if (!C) return;
    const b = L.x[i], c = L.x[i + 1], x2 = c[0] - b[0], y2 = c[1] - b[1], l2 = Math.max(x2 * x2 + y2 * y2, 1), gc = [-y2 / l2, x2 / l2];
    let ga = [0, 0];
    if (!spine){ const a = L.x[i - 1], x1 = b[0] - a[0], y1 = b[1] - a[1], l1 = Math.max(x1 * x1 + y1 * y1, 1); ga = [-y1 / l1, x1 / l1]; }
    const gb = [-ga[0] - gc[0], -ga[1] - gc[1]], n = g => g[0] * g[0] + g[1] * g[1];
    const W = (spine ? 0 : L.w[i - 1] * n(ga)) + L.w[i] * n(gb) + L.w[i + 1] * n(gc); if (W < 1e-12) return;
    const k = -C / (W + soft); if (!spine) move(L, i - 1, ga[0] * k, ga[1] * k); move(L, i, gb[0] * k, gb[1] * k); move(L, i + 1, gc[0] * k, gc[1] * k);
  }

  // ---- one small step
  function sub(h){
    const before = P.turn && { back: [S.T.slice(), spineDir(true)], front: [S.W.slice(), spineDir(false)] };
    moveSpine(h); neckStep(h); tailStep(h); P.tone += ((P.carry ? 0 : 1) - P.tone) * Math.min(1, h * (P.carry ? 20 : 8));
    { const to = P.carry ? CARRY.curl.hip * (P.carry.by || 0) : 0; P.hip += (to - P.hip) * Math.min(1, h * (P.carry ? 11 : 16)); if (!P.carry && P.hip < 1e-3) P.hip = 0; }
    { const up = -Math.sin(dirOf(S.T, S.W)), [n0, n1, n2] = CARRY.nod, to = P.carry ? (n0 + n1 * up + n2 * up * up + CARRY.curl.nod * (P.carry.by || 0) * clamp(up, 0, 1)) * cfg.carried.neck * R : 0; P.nod += (to - P.nod) * Math.min(1, h * (P.carry ? 11 : 10)); if (!P.carry && !P.fall && Math.abs(P.nod) < 1e-4) P.nod = 0; }
    // (down again: his legs go the rest of the way into the position, joint by joint, however they came down)
    if (P.ease){ const E = P.ease, u = smooth(Math.min(1, (E.t += h) / 0.4)); for (const n in P.legs){ const L = P.legs[n]; L.hip = undefined; shape(L, E.to[n].map(([sp, v], i) => [sp, E.from[n][i] + (v - E.from[n][i]) * u])); for (const q of L.x) q[1] = Math.min(q[1], FLOOR); L.v = L.x.map(() => [0, 0]); if (u >= 1) stood(L); else L.plant = L.step = null; }
      if (u >= 1) P.ease = null; return; }
    // (turned over, his legs go round with him, instead of being swung round by their limits)
    if (before) for (const n in P.legs){ const L = P.legs[n], [o, a0] = before[kind(n)], q = rootOf(L), a = wrap(spineDir(L.def.back) - a0), c = Math.cos(a), z = Math.sin(a); L.plant = L.step = null;
      for (const x of L.x){ const u = x[0] - o[0], v = x[1] - o[1]; x[0] = q[0] + u * c - v * z; x[1] = q[1] + u * z + v * c; } }
    const over = smooth(clamp((bellyUp() + 0.1) / 0.6, 0, 1));
    for (const n in P.legs){
      const L = P.legs[n], N = L.x.length, pw = pawI(L), held = P.drag && P.drag.leg === n ? P.drag.i : -1, was = L.x.map(q => q.slice());
      L.w.fill(1); holdTop(L); was[0] = L.x[0].slice(); if (!L.w[1]) was[1] = L.x[1].slice();
      if (held >= pw - 1){ L.plant = L.step = null; L.put = true; }
      if (over > 0.4){ L.plant = L.step = null; L.put = false; }
      const cr = crouch(L); if (L.plant !== null) L.plant += (cr - (L.cr ?? cr)) * side(); L.cr = cr;
      // a step: the paw goes over in an arc to its place under the leg
      if (L.step){ const s = L.step; s.t += h / STEP.time; const u = smooth(clamp(s.t, 0, 1)), to = placeOf(L);
        L.x[pw] = [s.from[0] + (to - s.from[0]) * u, s.from[1] + (FLOOR - s.from[1]) * u - Math.sin(Math.PI * u) * STEP.up]; L.w[pw] = 0;
        if (s.t >= 1){ L.step = null; L.plant = to; } }
      if (L.plant !== null && !L.step){ L.x[pw] = [L.plant, FLOOR]; L.w[pw] = 0; }
      for (let i = 1; i < N; i++) if (L.w[i]){
        const v = L.v[i]; v[1] += cfg.gravity * h * (P.hold && L.plant === null ? 1 - P.tone : 1); const k = Math.exp(-cfg.damp * h); v[0] *= k; v[1] *= k; L.x[i][0] += v[0] * h; L.x[i][1] += v[1] * h; }
      if (held > 0){ const q = P.drag.at, x = L.x[held], dx = q[0] - x[0], dy = Math.min(q[1], FLOOR) - x[1], d = Math.hypot(dx, dy), k = (d ? Math.min(d * 0.3, 26) / d : 0) * clamp(1 - Math.max(L.pull, L.push - 0.01) / 0.008, 0, 1);   // (no further than the leg can follow)
        x[0] += dx * k; x[1] += dy * k; if (L.w[held]) L.w[held] = 0.12; }
      // the muscles: all there on the floor and on his back, hardly any while the leg hangs
      const on = P.hold || P.turn || L.plant !== null || L.step || Math.max(L.x[N - 1][1], L.x[pw][1]) > FLOOR - 1.5 && inReach(L, L.x[pw][0], 0.96) ? 1 : 0;   // (turned over, he keeps them drawn up)
      L.on += (on - L.on) * Math.min(1, h * (on ? 9 : 14));
      const m = cfg.muscle * ((P.hold ? P.tone ** 2 : Math.max(L.on * (1 - over), over)) + (P.carry || P.fall ? 0 : CARRY.limp * (1 - P.tone))) + cfg.air + (held > 0 ? 0.04 * cfg.muscle : 0), rest = P.hold ? L.rest : over > 0.5 ? L.def.onBack : L.def.stand;
      if (m > 0.001) for (let i = hipFixed(L) ? 1 : 0; i < N - 1; i++) joint(L, i, rest[i][0], rest[i][1], rest[i][1], 1 / (m * 6e7 * h * h * (L.plant !== null && i >= N - 3 ? 0.15 : 1)));
      L.loose = 0;
      // (carried: a little drawn up as they hang, so none stays folded up in his face after a swing)
      if ((P.carry || P.fall) && held < 0 && L.plant === null){ const sn = Math.sin(dirOf(S.T, S.W)), dn = smooth(clamp(sn * 1.3, 0, 1)), up = smooth(clamp(-sn * 1.6 - 0.15, 0, 1)), c = L.def.back ? CARRY.hang.back.map((v, i) => v + (CARRY.hang.paws[i] - v) * up + (CARRY.hang.under[i] - v) * dn + (isFar(n) && CARRY.hang.far.back[i] * (1 - dn) || 0)) : CARRY.hang.front.map((v, i) => v + (CARRY.hang.low[i] - v) * dn + (i ? (CARRY.hang.tuck[i] - v) * up : 0)), q = 1 / (CARRY.limp * (CARRY.fold[kind(n)] + (L.def.back ? 0 : 1.5 * up)) * (1 - P.tone) * 6e7 * h * h + 1e-9), i0 = hipFixed(L) ? 1 : 0, lm = L.def.lim[i0][1], down = clamp(L.def.back ? c[0] * R : wrap(Math.PI / 2 - c[0] * R - spineDir(false), Math.PI / 2), Math.max(lm[0], 0.05), Math.min(lm[1], 2.8)), aside = isFar(n) && !L.def.back ? (CARRY.hang.far.front[0] + (CARRY.hang.far.front[1] - CARRY.hang.far.front[0]) * dn) * R : 0, root = L.def.back ? down : clamp(down + (CARRY.hang.tuck[0] * R - down) * up + aside, 0.05, 2.8); L.loose = 45 * R * up;
        for (let i = i0; i < N - 1; i++) joint(L, i, i === i0, i === i0 ? root : c[i - i0] * R, i === i0 ? root : c[i - i0] * R, q); }
      if (L.plant !== null) L.x[N - 1][1] += (FLOOR - L.x[N - 1][1]) * 0.3;   // (the toe down flat, the ankle giving way)
      // (a far leg folds the way its near one does while both stand: pressed low, the two found different folds, one hock out behind him)
      if (isFar(n) && !P.hold){ const O = P.legs[kind(n)], hand = P.drag && P.drag.leg && kind(P.drag.leg) === kind(n);
        if (!hand && O.plant !== null && L.plant !== null && Math.abs(L.plant - O.plant) < 2.5 * far) for (let i = 2; i < pw; i++) if (L.w[i]){ const t = i / pw * (L.plant - O.plant); L.x[i][0] += (O.x[i][0] + t - L.x[i][0]) * 0.15; L.x[i][1] += (O.x[i][1] - L.x[i][1]) * 0.15; } }
      for (let it = 0; it < ITER; it++){
        for (let i = 0; i < N - 1; i++) bone(L, i);
        for (let i = N - 2; i >= (hipFixed(L) ? 1 : 0); i--) joint(L, i, L.def.lim[i][0], L.def.lim[i][1][0], L.def.lim[i][1][1] + (i === N - 2 ? L.loose : 0), 0);
        for (let i = N - 2; i >= 0; i--) bone(L, i);
        for (let i = 1; i < N; i++) if (L.x[i][1] > lowest(L, i)){ L.x[i][1] = lowest(L, i); if (it === 0 && L.w[i] && i !== held) L.x[i][0] = was[i][0] + (L.x[i][0] - was[i][0]) * 0.4; }
      }
      for (let i = 1; i < N; i++){
        const v = [(L.x[i][0] - was[i][0]) / h, (L.x[i][1] - was[i][1]) / h], s = Math.hypot(...v), k = i === held ? 0 : Math.min(1, 2600 / (s || 1)); L.v[i] = [v[0] * k, v[1] * k]; }
      // what is left over: pull, a bone longer than it may be; push, one shorter, or a joint past its limit
      L.pull = 0; L.push = 0;
      for (let i = hipFixed(L) ? 1 : 0; i < N - 1; i++){ const r = hyp(L.x[i], L.x[i + 1]) / L.def.len[i]; L.pull = Math.max(L.pull, r - 1 - cfg.stretch); L.push = Math.max(L.push, 1 - r);
        if (i || !hipFixed(L)){ const [sp, [lo, hi]] = L.def.lim[i], t = jointAt(L, i, sp, (lo + hi) / 2); L.push = Math.max(L.push, Math.abs(t - clamp(t, lo, hi)) * 0.35); } }
      // the paw lets go of the floor once the leg is as long as it gets: it steps if its place on the floor is in reach, or hangs. Left behind as he
      // is moved along (or crooked once he is still), it steps to its place too, one paw at a time
      if (L.plant !== null && held < 0){
        const from = L.x[pw].slice(), off = Math.abs(L.plant - placeOf(L)), still = Math.abs(P.vel || 0) < 15, other = Object.values(P.legs).filter(o => o !== L && o.step).length > (far ? 1 : 0);
        if (L.pull > 0.004 && FLOOR - rootOf(L)[1] < 225 && off < 150) L.plant += (rootOf(L)[0] - L.plant) * Math.min(1, h * 5);   // (pressed flat, a leg reaching too far draws its paw in: it stepped on the spot, over and over)
        else if (L.pull > 0.004){ L.plant = null; if (inReach(L, placeOf(L), 0.985)) L.step = { t: 0, from }; }
        else if (off > (still && FLOOR - rootOf(L)[1] > 225 ? 45 : 150) && !other && inReach(L, placeOf(L), 0.985)){ L.plant = null; L.step = { t: 0, from }; }
        else if (L.push > 0.02) L.plant += (placeOf(L) - L.plant) * Math.min(1, h * 9);   // pressed: the paw slides to where it can fold
      }
      if (L.plant === null && !L.step && !(held >= pw - 1) && over < 0.4 && L.x[pw][1] > FLOOR - 2 && inReach(L, L.x[pw][0], 0.97)){
        L.plant = L.x[pw][0]; if (L.put){ L.home = (L.plant - rootOf(L)[0]) * side() - crouch(L); L.put = false; } }   // (a paw put down by hand: there is its place from now on)
    }
  }
  const side = () => Math.cos(dirOf(S.T, S.W)) >= 0 ? 1 : -1;
  // (low down, a front paw goes forward, so the long forearm lies down instead of the elbow standing up over his back)
  const crouch = L => L.def.back ? 0 : 220 * smooth(clamp((FLOOR - rootOf(L)[1] - 420) / -330, 0, 1));
  const placeOf = L => rootOf(L)[0] + (L.home + crouch(L)) * side() + clamp((P.vel || 0) * STEP.time * STEP.lead, -120, 120);
  // can the paw be on the floor at x, the leg's top where it is? (k: how much of the leg's length it may take)
  function inReach(L, x, k){ const n = hipFixed(L) ? 1 : 0, len = L.def.len.slice(n, -1).reduce((a, b) => a + b, 0), q = L.x[n]; return Math.hypot(x - q[0], FLOOR - q[1]) < len * k; }

  // ---- dragging the spine
  const total = SPINE.a + SPINE.b;
  function moveSpine(h){
    const D = P.drag, x0 = (S.T[0] + S.W[0]) / 2, keep = [S.T.slice(), S.W.slice()];
    if (P.turn){ turnStep(h); }
    else if (P.carry || P.fall){
      if (P.carry) carryStep(h); else fallStep(h);
      if (Math.max(...Object.values(P.legs).map(L => L.push)) > 0.035 && P.carry && Object.values(P.legs).some(L => L.x.some(q => q[1] > FLOOR - THICK - 2)) && Math.max(S.T[1] - keep[0][1], S.W[1] - keep[1][1]) > 0){ S.T = keep[0]; S.W = keep[1]; P.carry.w *= 0.9; P.carry.wb *= 0.9; }
    }
    else if (D && D.spine){
      const push = Math.max(...Object.values(P.legs).map(L => L.push));
      const to = (a, b, k) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), s = d ? Math.min(d * 0.12, 3000 * h) * k / d : 0; return [dx * s, dy * s]; };
      const k = push > 0.02 ? 0.2 : 1, lim = q => { q[1] = Math.min(q[1], FLOOR - LOW); };
      if (D.spine === 'H' || D.spine === 'E'){   // the head and the tail turn on the spine's end
        const head = D.spine === 'H', o = head ? S.W : S.T, base = head ? dirOf(S.M, S.W) : dirOf(S.T, S.M), mid = head ? 0 : Math.PI, a = clamp(wrap(dirOf(o, D.at) - base, mid), mid - 1.6, mid + 1.6), k0 = head ? 'head' : 'tail';
        S[k0] += (a - wrap(S[k0], mid)) * 0.12 + (wrap(S[k0], mid) - S[k0]); }
      else if (D.spine === 'M' || D.all){ const v = to(S[D.spine === 'T' ? 'T' : D.spine === 'W' ? 'W' : 'M'], D.at, k); for (const q of [S.T, S.W]){ q[0] += v[0]; q[1] += v[1]; } const o = Math.max(S.T[1], S.W[1]) - (FLOOR - LOW); if (o > 0){ S.T[1] -= o; S.W[1] -= o; } }
      else { const a = S[D.spine], b = D.spine === 'T' ? S.W : S.T, v = to(a, D.at, k); a[0] += v[0]; a[1] += v[1]; lim(a);
        const d = Math.max(hyp(a, b), 1), most = total * 1.02, least = total * 0.62, L = clamp(d, least, most);   // (the other end stays, till the spine is as long, or as bent, as it gets)
        if (L !== d){ b[0] = a[0] + (b[0] - a[0]) * L / d; b[1] = a[1] + (b[1] - a[1]) * L / d; lim(b); } }
      // pressed further than a leg folds: back to where it was
      if (push > 0.035 && Math.max(S.T[1] - keep[0][1], S.W[1] - keep[1][1]) > 0){ S.T = keep[0]; S.W = keep[1]; }
    }
    placeSpine();
    const v = ((S.T[0] + S.W[0]) / 2 - x0) / h; P.vel = (P.vel || 0) + (v - (P.vel || 0)) * Math.min(1, h * 20);
  }
  // turned over: lifted, half a turn round his middle, and down on his back or his feet
  function turnStep(h){
    const t = P.turn; t.t += h / 1.3; const u = clamp(t.t, 0, 1), a = t.a0 + t.by * smooth(clamp((u - 0.12) / 0.7, 0, 1)), y = t.y0 + (t.y1 - t.y0) * smooth(u) - Math.sin(Math.PI * smooth(u)) * t.up, d = t.d / 2;
    S.T = [t.x - Math.cos(a) * d, Math.min(y - Math.sin(a) * d, FLOOR - LOW)]; S.W = [t.x + Math.cos(a) * d, Math.min(y + Math.sin(a) * d, FLOOR - LOW)];
    if (u >= 1) P.turn = null;
  }
  P.turnOver = () => { if (P.turn) return; P.drag = null; const a0 = dirOf(S.T, S.W), toBack = bellyUp() < 0, end = toBack ? Math.PI : SPINE_A, by = toBack ? wrap(end - a0, -Math.PI) : wrap(end - a0, -Math.PI);
    P.turn = { t: 0, a0, by, d: SPINE_D, x: (S.T[0] + S.W[0]) / 2, y0: (S.T[1] + S.W[1]) / 2, y1: toBack ? FLOOR - LOW - 12 : (SPINE.T[1] + SPINE.W[1]) / 2, up: toBack ? 120 : 240 }; };
  // ---- a position: where the spine's ends are, the head's turn, and each leg's joints in degrees (back: the hip's first, from the spine; then as
  // in `rest`), its paw's place following from them. Held: every leg keeps the shape it has, in the air too, and what is dragged stays as it is
  // let go (keepRest), so a position can be made by hand
  const now = L => L.def.len.map((_, i) => [L.def.stand[i][0], jointAt(L, i, L.def.stand[i][0], (L.def.lim[i][1][0] + L.def.lim[i][1][1]) / 2)]);
  const keepRest = () => { for (const n in P.legs){ const L = P.legs[n]; L.rest = now(L); L.v = L.x.map(() => [0, 0]); if (L.plant !== null) L.home = (L.plant - rootOf(L)[0]) * side() - crouch(L); } };
  function pose(p){
    free0(); P.film = null; S.T = [p.T[0] + P.moved, p.T[1]]; S.W = [p.W[0] + P.moved, p.W[1]]; S.head = (p.head ?? SPINE.head.at) * R; S.tail = (p.tail ?? SPINE.tail.at) * R; P.drag = P.turn = null; P.vel = 0; P.hold = true; placeSpine(); neckSet();
    for (const n of NAMES){
      const L = P.legs[n]; L.hip = undefined; L.rest = p.legs[n].map((v, i) => [L.def.stand[i][0], v * R]); shape(L, L.rest); stood(L); }
  }
  function stood(L){ const pw = pawI(L); L.v = L.x.map(() => [0, 0]); L.step = null; L.on = 1; L.put = false; L.pull = L.push = 0;
    L.plant = bellyUp() < 0 && L.x[pw][1] > FLOOR - 4 ? L.x[pw][0] : null; L.cr = crouch(L); L.home = (L.x[pw][0] - rootOf(L)[0]) * side() - L.cr; }
  const pose1 = v => +v.toFixed(1), at0 = q => [pose1(q[0] - P.moved), pose1(q[1])], taken = () => ({ T: at0(S.T), W: at0(S.W), head: pose1(S.head / R), legs: Object.fromEntries(NAMES.map(n => [n, now(P.legs[n]).map(a => pose1(a[1] / R))])) });
  const SPINE_D = hyp(SPINE.T, SPINE.W), SPINE_A = dirOf(SPINE.T, SPINE.W);

  // ---- a move: frames ({ t: when, T, W, head, legs, tailAt? }) gone through, each hit exactly. Between them the spine and the joints go along one
  // smooth line (monotone: no overshoot), a paw on the floor in both of two frames stays put, or steps over in an arc if they have it elsewhere (one
  // of a pair after the other), and the leg is put right by its bones, limits and the floor. The neck and the tail swing along by themselves
  function filmMake(keys){
    const keep = [S.T, S.W, S.M, S.H, S.E, S.head], old = NAMES.map(n => P.legs[n].x), F = { t: 0, base: P.moved, end: keys[keys.length - 1].t, at: keys.map(k => k.t), paw: {}, rest: {} }, ln = f => { const v = keys.map(f); return line(F.at, v); };
    for (const n of NAMES) P.legs[n].x = P.legs[n].x.map(q => q.slice());
    F.Tx = ln(k => k.T[0]); F.Ty = ln(k => k.T[1]); F.Wx = ln(k => k.W[0]); F.Wy = ln(k => k.W[1]); F.head = ln(k => (k.head ?? SPINE.head.at) * R);
    const tn = [...new Set(keys.flatMap(k => Object.keys(k.tailAt || {})))]; F.tail = Object.fromEntries(tn.map(c => [c, ln(k => (k.tailAt || {})[c] || 0)]));
    for (const n of NAMES){ F.rest[n] = P.legs[n].def.len.map((_, i) => ln(k => k.legs[n][i] * R)); F.paw[n] = []; }
    for (const k of keys){ S.T = k.T.slice(); S.W = k.W.slice(); S.head = (k.head ?? SPINE.head.at) * R; placeSpine(); for (const n of NAMES){ const L = P.legs[n]; shape(L, k.legs[n].map((v, i) => [L.def.stand[i][0], v * R])); const q = L.x[pawI(L)].slice(); F.paw[n].push({ q, down: q[1] > FLOOR - 6 && Math.cos(dirOf(S.T, S.W)) > 0 }); } }
    [S.T, S.W, S.M, S.H, S.E, S.head] = keep; NAMES.forEach((n, i) => { P.legs[n].x = old[i]; }); return F;
  }
  function line(t, v){ const n = v.length, d = v.slice(1).map((x, i) => (x - v[i]) / (t[i + 1] - t[i])), m = v.map((_, i) => { if (!i || i === n - 1 || d[i - 1] * d[i] <= 0) return 0; const a = t[i] - t[i - 1], b = t[i + 1] - t[i]; return 3 * (a + b) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]); });
    return (i, u) => { const h = t[i + 1] - t[i], a = u * u, b = a * u; return v[i] * (2 * b - 3 * a + 1) + m[i] * h * (b - 2 * a + u) + v[i + 1] * (3 * a - 2 * b) + m[i + 1] * h * (b - a); }; }
  function filmAt(F, t){
    let i = 0; while (i < F.at.length - 2 && t >= F.at[i + 1]) i++; const u = clamp((t - F.at[i]) / (F.at[i + 1] - F.at[i]), 0, 1);
    S.T = [F.Tx(i, u) + F.base, F.Ty(i, u)]; S.W = [F.Wx(i, u) + F.base, F.Wy(i, u)]; S.head = F.head(i, u); placeSpine(); P.extra = Object.fromEntries(Object.entries(F.tail).map(([c, f]) => [c, f(i, u)]));
    for (const n of NAMES){
      const L = P.legs[n], N = L.x.length, pw = pawI(L), a = F.paw[n][i], b = F.paw[n][i + 1], was = L.x.map(q => q.slice()); L.hip = undefined; L.rest = F.rest[n].map((f, j) => [L.def.stand[j][0], f(i, u)]); shape(L, L.rest); L.w.fill(1); L.w[0] = 0; if (hipFixed(L)) L.w[1] = 0;
      if (a.down && b.down){ const d = b.q[0] - a.q[0], far1 = Math.abs(d) > 12, mate = F.paw[isFar(n) ? kind(n) : n + 'Far'], both = far1 && mate && mate[i].down && mate[i + 1].down && Math.abs(mate[i + 1].q[0] - mate[i].q[0]) > 12, k = smooth(both ? clamp((u - (isFar(n) ? 0.42 : 0)) / 0.58, 0, 1) : u);
        L.x[pw] = [a.q[0] + d * k + F.base, a.q[1] + (b.q[1] - a.q[1]) * k - (far1 ? Math.sin(Math.PI * k) * Math.min(26 + Math.abs(d) * 0.14, 78) : 0)]; L.w[pw] = 0; }
      for (let r = 0; r < 40; r++){ let off = 0; for (let j = 1; j < N; j++){ const lo = lowest(L, j); if (L.x[j][1] > lo){ if (L.w[j]){ off = Math.max(off, L.x[j][1] - lo); L.x[j][1] = lo; } } }
        for (let j = 0; j < N - 1; j++){ const e = hyp(L.x[j], L.x[j + 1]) - L.def.len[j]; off = Math.max(off, Math.abs(e)); bone(L, j); }
        for (let j = N - 2; j >= (hipFixed(L) ? 1 : 0); j--) joint(L, j, L.def.lim[j][0], L.def.lim[j][1][0], L.def.lim[j][1][1], 0);
        if (off < 0.05) break; }
      L.v = L.x.map((q, j) => [(q[0] - was[j][0]) * HZ, (q[1] - was[j][1]) * HZ]); L.plant = L.step = null; }
  }
  // play: from its first frame; at its end he is held in the last one, and done is called. show: him at t of it, still
  P.play = (keys, done) => { free0(); P.drag = P.turn = null; P.hold = true; P.film = filmMake(keys); P.film.done = done; };
  P.show = (keys, t) => { free0(); P.drag = P.turn = null; P.hold = true; const F = filmMake(keys); filmAt(F, t); for (const n of NAMES){ const L = P.legs[n]; L.rest = now(L); stood(L); } neckSet(); };
  function filmStep(h){ const F = P.film; F.t = Math.min(F.t + h, F.end); filmAt(F, F.t); for (let i = 0; i < SUB; i++){ neckStep(h / SUB); tailStep(h / SUB); }
    if (F.t >= F.end){ P.film = null; for (const n of NAMES){ const L = P.legs[n]; L.rest = now(L); stood(L); } if (F.done) F.done(); } }

  let left = 0;
  function step(dt){ left = Math.min(left + dt, 0.05); while (left >= 1 / HZ - 1e-9){ if (P.film) filmStep(1 / HZ); else for (let i = 0; i < SUB; i++) sub(1 / HZ / SUB); left -= 1 / HZ; P.time += 1 / HZ; } }
  Object.assign(P, { step, reset, define: () => { define(); for (const n in P.legs) P.legs[n].def = legDef[kind(n)]; }, bellyUp,
    // what may be dragged, by the names the page gives them: 'T','M','W','H','E', or a leg's point { leg, i }. A leg's own top drags the spine
    // { body: true }: him, picked up by the spot at (see CARRY)
    grab(id, at){ P.ease = P.film = null; if (id.body){ P.drag = { body: true, at: at.slice() }; pickUp(at); return; } P.carry = P.fall = null; const top = id.leg && (id.i === 0 || kind(id.leg) === 'back' && id.i === 1 && !cfg.hipSwings);
      P.turn = null; P.drag = top ? { spine: kind(id.leg) === 'back' ? 'T' : 'W', off: id.i ? [S.T[0] - P.legs[id.leg].x[1][0], S.T[1] - P.legs[id.leg].x[1][1]] : [0, 0] } : id.leg ? { leg: id.leg, i: id.i } : { spine: id.spine, all: id.all }; P.dragTo(at); },
    dragTo(at){ const D = P.drag; if (D) D.at = D.off ? [at[0] + D.off[0], at[1] + D.off[1]] : at.slice(); }, drop(){ const D = P.drag; P.drag = null; if (P.carry){ letGo(); return; } if (P.hold && D) keepRest(); }, pose, taken,
    setHold(on){ if (on && !P.hold) keepRest(); P.hold = on; },
    angle: (n, i) => { const L = P.legs[n], [sp, [lo, hi]] = L.def.lim[i]; return jointAt(L, i, sp, (lo + hi) / 2) / R; } });
  reset(); return P;
}
