/* Gav's puppet: the solver only, nothing drawn (index.html beside it draws and drags it; it runs in node too, for tests).

   The spine is a pillar: gravity never moves it, nor does a leg's point. Only dragging the spine itself does, and the legs react. Each leg is a
   chain of points hung on it, stepped as small weights (position based dynamics): gravity, the muscles, then again and again the bones' lengths,
   the joints' limits and the floor. The floor comes last, so it always wins.

   Points, as numbered in the user's drawing: a back leg's 1 is the spine's own dot, as a front leg's is (the user, 2027-01-02: "point 1 hip legback is not
   point of the spine back. and it creates probles. i can not set the cat sitting good": it hung 103 units under the dot on a bone of its own, which had no
   room as he sat. In the chain that bone is still the first, TOP long, so its points are numbered as drawn); 2 knee, 3 hock, 4 ankle, 5 paw, 6 toe. A front leg's 1 is the spine's dot; 2 shoulder, 3 elbow, 4 wrist, 5 paw, 6 toe.

   Angles are in degrees, clockwise on the screen (y down), for a cat facing right. A `from: 'spine'` joint is the bone's own direction measured
   from the spine's (0 toward the head, 90 toward the belly, 180 toward the tail), so they hold with the cat turned over too. Any other is how far
   the bone turns from the one before it (0: straight on). On the page the paw's joints are told as the angle between the two bones, 180 − that. */

export const DEFAULTS = {
  gravity: 3000,        // units a second, a second
  muscle: 1,            // on the floor and on his back
  air: 0,               // the muscles of a leg that hangs (0: it hangs straight)
  neck: 1,              // how firmly the neck holds the head: it gives and settles as his body moves, and comes back to where it is held
  carried: { hips: 1, bend: 1, neck: 1, legs: 0.8 },   // picked up: how heavy the hips are, how round the back goes, how far the head comes down, how firmly he holds his legs to him as he is moved about (0: they trail after him, 1: they only go where he goes)
  stretch: 0.05,        // the most a bone gives
  damp: 5,
  size: { back: 1, front: 1 },   // a whole leg longer or shorter, its proportions kept
  // each leg's bones, their proportions in one place (from the drawing). (2–3 took length from 3–4, the two
  // together as long as drawn, split as in Gav's own legs: the user, 2026-12-31. As drawn they were 163.9 and 165.9, 127.9 and 239.3.
  // Then 1–2 took 30 from 2–3 on both legs, the same day: they were 104.3 and 187.3, 86 and 187.3.
  // And point 3 halfway: 2–3 as long as 3–4, the two still as long together. They were 157.3 and 142.5, 157.3 and 179.9. And the back leg's 1–2 took in the bone over it, 2027-01-02: 134.3 and 103.2, at a right angle nearly, are 171)
  bones: { back: { top: 0.01, len: [171, 149.9, 149.9, 44.4, 45] }, front: { len: [116, 168.6, 168.6, 79.6, 53.5] } },
  // what each joint allows: [least, most] (the toe, 5–6: from square to 4–5 to 30° past straight, 90–210° between the two bones: the user, 2026-12-31)
  limits: {
    back:  { top: [20, 175], j: [[-10, 180], [0, 180], [-180, 0], [-90, 0], [-90, 30]] },
    // (the front leg's 1–2 forward past the spine's line, and 2–3 past straight on from it: both stopped there, and with his back sloping down to
    // the floor, as he stretches, neither could point ahead: the elbow stayed bent square. The user, 2027-01-02: "i can not move the legs front to stretch straight")
    front: { j: [[-90, 180], [-40, 180], [-180, -5], [-5, 90], [-90, 30]] },
  },
  // what the muscles pull toward: standing (the drawing), and lying on his back
  rest: {
    stand: { back: { top: 90, j: [111.6, 15.6, -31.7, -35.5, -60] }, front: { j: [76.8, 59.6, -72.1, 9.7, -78] } },
    onBack: { back: { top: 90, j: [110.8, 32.4, -77.8, -28.3, -62] }, front: { j: [81.8, 60.3, -118.5, 68.3, -62] } },
  },
};
const TOP = 0.01;   // the back leg's bone over its 1, next to nothing
// the settings as the page keeps them in this browser (its sliders'), or the start values: the cat page's Puppet stands by the same ones
export const KEY = 'gav-puppet', V = 7;   // V: the settings' version, see loadSettings
const fill = (d, s) => { if (s === undefined || s === null || typeof d !== typeof s) return structuredClone(d); if (d && typeof d === 'object') return Array.isArray(d) ? d.map((v, i) => fill(v, s[i])) : Object.fromEntries(Object.keys(d).map(k => [k, fill(d[k], s[k])])); return s; };
export function loadSettings(s){   // (s: kept elsewhere, with Stand in the project)
  if (!s) try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { s = {}; }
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
  // (and before the back leg's 1 was the spine's own dot: 1–2 is as long as from there to 2, as he stood)
  if (!(s.v >= 6)){ const b = cfg.bones.back, k = cfg.size.back, l = b.len[0] * k; if (b.top > 1) b.len[0] = +(Math.sqrt(b.top ** 2 + l ** 2 + 2 * b.top * l * Math.cos(88.6 * Math.PI / 180)) / k).toFixed(1); b.top = TOP; cfg.rest = structuredClone(DEFAULTS.rest); cfg.limits.back.j[0][0] = Math.min(cfg.limits.back.j[0][0], DEFAULTS.limits.back.j[0][0]); }
  // (and before the front legs could reach straight out ahead)
  if (!(s.v >= 7)) for (const i of [0, 1]) cfg.limits.front.j[i][0] = Math.min(cfg.limits.front.j[i][0], DEFAULTS.limits.front.j[i][0]);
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
  function neckSet(){ S.neck = { x: S.H.slice(), v: [0, 0], to: S.H.slice() }; S.headNow = S.head; S.tl = { x: S.E.slice(), v: [0, 0], to: S.E.slice() }; S.tailNow = S.tailOff = 0; }
  // (and the tail the same way, looser, hanging as he is carried. S.tailNow: how far round it is from where it is held)
  const TAIL = { w: 11, damp: 0.4, with: 0.7, most: 1.1 };
  function tailStep(h){
    const N = S.tl, tn = P.firm, w = TAIL.w * (0.2 + 0.8 * tn), most = TAIL.most + 1.3 * (1 - tn), c = 2 * TAIL.damp * w + 6 * (1 - tn), E = [S.T[0] + Math.cos(dirOf(S.T, S.M) + S.tail) * SPINE.tail.len, S.T[1] + Math.sin(dirOf(S.T, S.M) + S.tail) * SPINE.tail.len];
    for (const i of [0, 1]){ const u = clamp((E[i] - N.to[i]) / h, -6000, 6000); N.v[i] += (w * w * (E[i] - N.x[i]) - c * (N.v[i] - u * TAIL.with) + (i ? 9500 * (1 - tn) : 0)) * h; N.x[i] += N.v[i] * h; N.to[i] = E[i]; }
    const base = dirOf(S.T, E), off = wrap(dirOf(S.T, N.x) - base), a = clamp(off, -most, most), L = SPINE.tail.len; S.tailNow = a;
    { const g = [w * w * (E[0] - S.T[0]), w * w * (E[1] - S.T[1]) + 9500 * (1 - tn)]; S.tailOff = a - clamp(wrap(Math.atan2(g[1], g[0]) - base), -most, most); }   // (how far it swings from where it would hang still)
    if (a !== off) N.v = N.v.map(v => v * 0.8);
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
    L.def.len.forEach((len, i) => { if (!i && P.held === 0 && hipFixed(L)) len *= 1 - P.hip; a = rest[i][0] ? s + rest[i][1] : a + rest[i][1]; L.x[i + 1] = [L.x[i][0] + Math.cos(a) * len, L.x[i][1] + Math.sin(a) * len]; });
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
  const CARRY = { clear: [440, 220], hips: [5, 10, 90], mid: [1.6, 0, 80], chest: [2.6, -30, 80], head: 1.1, own: 90, g0: 8200, curl: { past: 9, round: 0.08, nod: 18, pull: 30, hip: 0.99 }, damp: 7.6, level: 1.8, round: 0.4, least: 0.14, most: 0.52, firm: 170, nod: [26, 46, 16], limp: 0.3,
    hang: { back: [50, 140, -138, -18, -30], front: [24, 58, -78, 12, -55], low: [2, 14, -24, 6, -35], tuck: [106, 26, -84, 6, 70], paws: [62, 85, -36, -12, 70], under: [14, 100, -84, 0, -4], far: { back: [10, -9, 32], front: [-18, 26] } }, fold: { back: 2.5, front: 1 } };
  // held: how he hangs taken by the shoulders and by the hips are positions of his own (P.holds: [shoulders', hips'], as the page has them; the user, 2027-01-01:
  // "where can i edit the basic position of the grabbing front and back"): a carry comes to rest exactly in them, swinging on the way. Taken between the two he
  // hangs by his weights alone, as he does all over without them. hw: how much of each there is now. P.held: 0 or 1, the one he is posed in, to be edited:
  // still, but drawn as he is in the hand (firm: 0 hanging … 1 on his own feet)
  const free0 = () => { P.carry = P.fall = P.ease = P.held = P.low = null; P.tone = 1; P.nod = P.hip = 0; P.hw = [0, 0]; };
  Object.defineProperty(P, 'firm', { get: () => P.held != null ? 0 : P.tone });
  const heldBy = u => P.holds ? [(u - 0.5) / 0.25, (0.5 - u) / 0.25].map((v, i) => P.holds[i] ? smooth(clamp(v, 0, 1)) : 0) : [0, 0];
  // ({ body: true } just taken out of one of those, to be edited no more: q is where he lands)
  P.become = (q, h) => { const C = P.carry; if (!C) return; P.moved = C.hand[0] - (q.T[0] + q.W[0]) / 2; C.home = { T: [q.T[0] + P.moved, q.T[1]], W: [q.W[0] + P.moved, q.W[1]] }; P.tone = 0; P.hw = [+(h === 0), +(h === 1)]; P.hip = h === 0 ? CARRY.curl.hip : 0; P.clear = 0;
    P.nod += S.head - (q.head ?? SPINE.head.at) * R; S.head = (q.head ?? SPINE.head.at) * R; for (const n of NAMES) P.legs[n].rest = q.legs[n].map((v, i) => [P.legs[n].def.stand[i][0], v * R]); };
  const spin = (d, a) => { const c = Math.cos(a), z = Math.sin(a); return [d[0] * c - d[1] * z, d[0] * z + d[1] * c]; };   // (along the back and toward the belly → the world)
  // how far over the floor he is (the nearest spot of him), and put down from there as he is (settle): let go in the air he hung there, and the next time he was picked
  // up that was where he came back to. clear: how far over it his position has him by itself, one in the air (see pose)
  const liftNow = () => Math.min(FLOOR - LOW - S.T[1], FLOOR - LOW - S.W[1], ...NAMES.flatMap(n => P.legs[n].x.slice(1).map((q, i) => lowest(P.legs[n], i + 1) - q[1])));
  const overBy = () => { const o = liftNow() - (P.clear || 0); return o > 4 ? o : 0; };
  P.keepUp = () => { P.clear = Math.max(0, liftNow()); };   // (left up there on purpose)
  P.settle = () => { const o = P.low || P.carry || P.fall || P.ease || P.film || P.turn || P.drag ? 0 : overBy(); if (!o) return false;
    P.fall = fallFrom({ T: [S.T[0], S.T[1] + o], W: [S.W[0], S.W[1] + o] }, [(S.T[0] + S.W[0]) / 2, (S.T[1] + S.W[1]) / 2], [0, 0], dirOf(S.T, S.W), 0); return true; };
  // picked up in the middle of an animation: he comes down in the position it ends in
  function endFilm(){ const F = P.film, keep = [S.T, S.W, S.head], X = NAMES.map(n => P.legs[n].x.map(q => q.slice())); filmAt(F, F.end); const home = { T: S.T.slice(), W: S.W.slice() }; P.clear = Math.max(0, liftNow());
    [S.T, S.W] = keep; NAMES.forEach((n, i) => { P.legs[n].x = X[i]; }); placeSpine(); P.film = null; if (F.done) F.done(); return home; }
  const homeNow = () => P.film ? endFilm() : P.low ? P.low.home : P.carry ? P.carry.home : P.fall ? P.fall.home : P.hold && !P.turn && bellyUp() <= 0 ? (o => ({ T: [S.T[0], S.T[1] + o], W: [S.W[0], S.W[1] + o] }))(P.ease ? 0 : overBy()) : P.hold || bellyUp() > 0 && !P.turn ? { T: S.T.slice(), W: S.W.slice() } : { T: [SPINE.T[0] + P.moved, SPINE.T[1]], W: [SPINE.W[0] + P.moved, SPINE.W[1]] };
  // the back for a roundness b, along and toward the belly from the tail point: its curve (a parabola by its two ends and its middle), a spot on it, and past an end straight on
  function backOf(b){ const d = total * (1 - b * b), [x, h] = archOf(d), t = clamp(x / d, 0.25, 0.75), Q = [(x - t * t * d) / (2 * t * (1 - t)), -h / (2 * t * (1 - t))];
    const on = (u, n) => { const v = clamp(u, 0, 1), g = [2 * (1 - v) * Q[0] + 2 * v * (d - Q[0]), 2 * (1 - 2 * v) * Q[1]], l = Math.hypot(...g), e = [g[0] / l, g[1] / l], o = (u - v) * total; return [2 * v * (1 - v) * Q[0] + v * v * d + e[0] * o - e[1] * n, 2 * v * (1 - v) * Q[1] + e[1] * o + e[0] * n]; };
    return { d, on, mid: t }; }
  function pickUp(at){ const a = dirOf(S.T, S.W), q = spin([at[0] - S.T[0], at[1] - S.T[1]], -a), b = Math.sqrt(Math.max(0.0004, 1 - hyp(S.T, S.W) / total)), B = backOf(b); let u = 0, n = 0, best = 1e9;
    for (let i = -80; i <= 180; i++){ const p = B.on(i / 100, 0), e = B.on(i / 100, 1), k = (q[0] - p[0]) * (e[0] - p[0]) + (q[1] - p[1]) * (e[1] - p[1]), m = Math.hypot(p[0] + (e[0] - p[0]) * k - q[0], p[1] + (e[1] - p[1]) * k - q[1]) + Math.abs(k) * 0.01; if (m < best){ best = m; u = i / 100; n = k; } }
    P.carry = { home: homeNow(), u, n, a, b, w: 0, wb: 0, hand: at.slice(), v: [0, 0], acc: [0, 0] }; P.fall = P.turn = null; }
  function letGo(){ const C = P.carry, h = C.home, m = [(S.T[0] + S.W[0]) / 2, (S.T[1] + S.W[1]) / 2], k = Math.min(1, 2200 / (Math.hypot(...C.v) || 1)); P.carry = null;
    P.fall = fallFrom(h, m, C.v.map(v => v * k), dirOf(S.T, S.W), C.w); }
  function put(m, a, d){ const u = [Math.cos(a) * d / 2, Math.sin(a) * d / 2]; S.T = [m[0] - u[0], m[1] - u[1]]; S.W = [m[0] + u[0], m[1] + u[1]]; const o = Math.max(S.T[1], S.W[1]) - (FLOOR - LOW); if (o > 0){ S.T[1] -= o; S.W[1] -= o; } }
  function carryStep(h){
    const C = P.carry, to = P.drag.at, k = 1 - Math.exp(-h * 45);
    for (const i of [0, 1]){ const d = (to[i] - C.hand[i]) * k; C.hand[i] += d; const a = (clamp(d / h, -6000, 6000) - C.v[i]) * 22; C.v[i] += a * h; C.acc[i] = clamp(a, -7000, 7000); }   // (the hand comes once a frame: its speed evened out first, or a steady lift read as a hard pull)
    // (taken by the head or a leg, the hand slides to the scruff or the belly: they hang their own way)
    const K = cfg.carried, slide = 1 - Math.exp(-h * 14), near = (v, lo, hi) => v + (clamp(v, lo, hi) - v) * slide; C.u = near(C.u, -0.04, 1.04); C.n = near(C.n, -20, 105);
    const deep = Math.max(0, C.n - 45), at = (b, a) => { const B = backOf(b), o = B.on(C.u, C.n), W = B.on(1, 0), W1 = B.on(1.01, 0), e = Math.atan2(W1[1] - W[1], W1[0] - W[0]) + S.head + P.nod;
      return [B.on(CARRY.hips[1] / total, CARRY.hips[2]), B.on(B.mid, CARRY.mid[2]), B.on(1 + CARRY.chest[1] / total, CARRY.chest[2]), [W[0] + Math.cos(e) * SPINE.head.len, W[1] + Math.sin(e) * SPINE.head.len]].map(q => spin([q[0] - o[0], q[1] - o[1] + deep], a)); };
    const hw = heldBy(C.u), hs = hw[0] + hw[1], tgt = (f, own) => own * (1 - hs) + hw.reduce((s, w, i) => s + (w ? w * f(P.holds[i]) : 0), 0);
    const m = [CARRY.hips[0] * K.hips, CARRY.mid[0], CARRY.chest[0], CARRY.head], p = at(C.b, C.a), p2 = at(C.b + 0.01, C.a), f = [-C.acc[0], CARRY.g0 - C.acc[1]];
    let A = 0, B = 0, qa = 0, qb = 0; m.forEach((w, i) => { const r = p[i], g = [(p2[i][0] - r[0]) * 100, (p2[i][1] - r[1]) * 100]; A += w * (r[0] ** 2 + r[1] ** 2 + CARRY.own ** 2); B += w * (g[0] ** 2 + g[1] ** 2 + CARRY.own ** 2); qa += w * (r[0] * f[1] - r[1] * f[0]); qb += w * (g[0] * f[0] + g[1] * (f[1] - CARRY.g0 * hs)); });   // (held in a position, his weight is in it already: only the swing bends him)
    const by = C.by = smooth(clamp((C.u - 0.5) / 0.25, 0, 1)), to1 = tgt(q => Math.sqrt(Math.max(0.0004, 1 - hyp(q.T, q.W) / total)), clamp((CARRY.round + CARRY.curl.round * by) * K.bend, CARRY.least, CARRY.most)), hard = clamp(C.b, Math.min(CARRY.least, to1), Math.max(CARRY.most, to1)) - C.b;
    // (the turn and the bend each by itself: tied together, the back's first bend threw him right round)
    const hang = CARRY.curl.pull * Math.min(2, Math.hypot(...f) / CARRY.g0) * Math.sin(Math.atan2(f[1], f[0]) - Math.PI - CARRY.curl.past * R - C.a), own = qa / A + CARRY.level * cfg.muscle * clamp(wrap(SPINE_A - C.a), -1.5, 1.5);
    const pull = CARRY.curl.pull * Math.min(2, Math.hypot(...f) / CARRY.g0), sway = Math.atan2(f[1], f[0]) - Math.PI / 2, to0 = own + (hang - own) * by;   // (sway: straight down is where he is pulled, leaning as he is swung)
    C.w += (tgt(q => pull * Math.sin(dirOf(q.T, q.W) + sway - C.a), to0) - CARRY.damp * C.w) * h; C.w = clamp(C.w, -11, 11); C.a = wrap(C.a + C.w * h);
    C.wb += (clamp(qb / B * 0.45, -50, 50) + CARRY.firm * (to1 - C.b) + 500 * hard - 21 * C.wb) * h; C.wb = clamp(C.wb, -6, 6); C.b = clamp(C.b + C.wb * h, 0.02, 0.6);
    const E = backOf(C.b), g = spin(E.on(C.u, C.n), C.a), T = [C.hand[0] - g[0], C.hand[1] - g[1]]; put([T[0] + Math.cos(C.a) * E.d / 2, T[1] + Math.sin(C.a) * E.d / 2], C.a, E.d);
  }
  // ---- taken while he is on the floor (the user, 2027-01-01: "know if cat is on the ground and not change his position too much only if i drag it and disconnect
  // its legs from the ground ... i like that cat resonds to click drag and a bit crouches but this is enough"): he stays in his position, gives a little
  // under the hand (dip) and goes along with it, his paws on the floor, stepping. Only once they have left it is he carried (see CARRY). Let go before, he is
  // back as he was: on his spot, or where he was moved to if that is further than `spot`. down: how far he can be pressed; w: how quick he follows
  // reach: pulled up this far, his paws leave the floor; lag: sooner, past `least`, when the hand is that far ahead of him, a fast grab (the user, 2027-01-01: "it
  // happens on fast grab and legs are trying to stay on ground": they held it till they were straight, and trailed after him). along: for this long his legs
  // then come up with him in the shape they had, and are let hang
  const GROUND = { dip: 24, down: 50, w: 17, spot: 90, reach: 110, least: 45, lag: 40, along: 0.3 };
  const onFloor = () => P.low || !P.film && !P.carry && !P.fall && !P.ease && !P.turn && P.held == null && bellyUp() <= 0 && NAMES.filter(n => P.legs[n].plant !== null || P.legs[n].step).length > 1;
  const lowAt = at => { const d = P.low ? P.low.d : [0, 0]; return { home: homeNow(), from: [at[0] - d[0], at[1] - d[1]], d: d.slice(), v: P.low ? P.low.v : [0, 0] }; };
  function lowStep(h, keep){
    const C = P.low, D = P.drag && P.drag.body ? P.drag : null, H = C.home, r = D ? [D.at[0] - C.from[0], D.at[1] - C.from[1]] : [Math.abs(C.d[0]) > GROUND.spot ? C.d[0] : 0, 0], mid = (H.T[0] + H.W[0]) / 2, pull = D ? -r[1] : 0;
    if (D) r[1] = (r[1] > 0 ? GROUND.down * Math.tanh(r[1] / GROUND.down / 2) : r[1]) + GROUND.dip * clamp((FLOOR - 140 - Math.max(H.T[1], H.W[1])) / 260, 0.25, 1) * smooth(clamp(1 + r[1] / 70, 0, 1));   // (low already, he hardly gives)
    if (P.room) r[0] = clamp(mid + r[0], P.room[0], P.room[1]) - mid;
    for (const i of [0, 1]){ C.v[i] += (GROUND.w ** 2 * (r[i] - C.d[i]) - 2 * GROUND.w * C.v[i]) * h; C.d[i] += C.v[i] * h; }
    const at = q => [q[0] + C.d[0], Math.min(q[1] + C.d[1], FLOOR - LOW)]; S.T = at(H.T); S.W = at(H.W);
    const L = Object.values(P.legs), up = L.filter(l => l.plant === null && !l.step);
    if (Math.max(...L.map(l => l.push)) > 0.035 && S.T[1] > keep[0][1]){ C.d[1] -= S.T[1] - keep[0][1]; C.v[1] = 0; S.T[1] = keep[0][1]; S.W[1] = keep[1][1]; }   // (pressed as far as his legs fold)
    if (D && (C.d[1] < -12 && up.length === 4 || C.d[1] < -GROUND.reach || pull > GROUND.least && pull + C.d[1] > GROUND.lag)){
      pickUp([C.from[0] + C.d[0], C.from[1] + C.d[1]]); P.low = null; P.carry.along = 1; for (const l of L){ l.plant = l.step = null; l.v = l.x.map(() => [0, 0]); } return; }
    if (D || Math.hypot(r[0] - C.d[0], r[1] - C.d[1]) > 0.7 || Math.hypot(...C.v) > 12) return;
    S.T = [H.T[0] + r[0], H.T[1]]; S.W = [H.W[0] + r[0], H.W[1]]; P.moved += r[0]; P.low = null;
    P.ease = { t: 0, to: Object.fromEntries(NAMES.map(n => [n, P.hold ? P.legs[n].rest : P.legs[n].first])), from: Object.fromEntries(NAMES.map(n => [n, now(P.legs[n]).map(v => v[1])])) };
  }
  // ---- let go (the user, 2027-01-01: "the fall should be much faster, calculate how long takes to cat fall ... realistic", "always front legs first then
  // back legs join since cat tried to balance itself"). As fast as a real kitten falls: his shoulders are 17 cm up, W's 430 units, so a unit is 0.4 mm and
  // gravity 24800 units a second, a second (40 cm take 0.29 s). On the way he turns the right way up and nose down (tilt), the front legs reaching for the
  // floor, the hind ones drawn up. The front paws land and give, which slows his hips (brake); they come down after, and give in turn. A low drop takes
  // the time he needs to turn (least), and his hind paws are never down sooner than `after` the front ones
  const FALL = { g: 24800, tilt: 34 * R, least: 0.2, after: 0.05, brake: 0.42, give: 0.8, deep: 190, soft: 3000,
    legs: { front: [72, 18, -34, 8, -46], back: [134, 62, 104, -92, -12, -30] } };   // (the first as from a level back)
  function fallFrom(home, at, v, a, w){
    const back = -Math.cos(dirOf(home.T, home.W)) > 0, air = (P.clear || 0) > 4, y = (home.T[1] + home.W[1]) / 2, h = y - at[1], a1 = dirOf(home.T, home.W), free = back || air, tilt = free ? 0 : FALL.tilt * clamp(0.35 + h / 400, 0.35, 1) * (Math.cos(a1) < 0 ? -1 : 1);
    const t = h > 0 ? (-v[1] + Math.sqrt(v[1] * v[1] + 2 * FALL.g * h)) / FALL.g : 0, T = Math.max(t, FALL.least);
    return { home, at, v, a, a0: a, w0: clamp(w, -9, 9), by: wrap(a1 + tilt - a), t: 0, T, free, d: hyp(S.T, S.W), g: t >= FALL.least ? FALL.g : 0, y0: at[1], h, W: null, T2: null }; }
  // the spine's way at either end, in a position (as placeSpine has it)
  const spineAt = (q, back) => { const d = Math.max(hyp(q.T, q.W), 1), [x, h] = archOf(d), a = dirOf(q.T, q.W); return back ? a - Math.atan2(h, x) : a + Math.atan2(h, d - x); };
  // an end of him on his legs: as stiff as it takes to stop him within `deep`
  const landAt = (y, v) => ({ y, v, k: Math.max(22, 0.424 * v / (FALL.deep * v / (v + FALL.soft) + 1)) });
  const give = (E, to, h) => { E.v += (E.k ** 2 * (to - E.y) - 2 * FALL.give * E.k * E.v) * h; E.y = Math.min(E.y + E.v * h, FLOOR - LOW); };
  // (a pair of paws down, now: each where it is over the floor, as far as its leg reaches)
  const pawsDown = which => { for (const n of NAMES){ const L = P.legs[n], pw = pawI(L); if (kind(n) !== which || L.plant !== null || L.step || bellyUp() > 0) continue;
    const q = L.x[hipFixed(L) ? 1 : 0], len = L.def.len.slice(hipFixed(L) ? 1 : 0, -1).reduce((a, b) => a + b, 0) * 0.94, up = FLOOR - q[1], r = Math.sqrt(Math.max(0, len * len - up * up)); if (r > 0) L.plant = clamp(L.x[pw][0], q[0] - r, q[0] + r); } };
  function fallStep(h){
    const F = P.fall, H = F.home, dh = hyp(H.T, H.W); F.t += h; F.d += (dh - F.d) * Math.min(1, h * 16);
    F.v[0] *= Math.exp(-h * (F.W ? 12 : 0.5)); let x = F.v[0] * h; if (P.room) x += (clamp(F.at[0], P.room[0], P.room[1]) - F.at[0]) * Math.min(1, h * 6); F.at[0] += x;
    if (!F.W){
      const u = clamp(F.t / (F.T * 0.9), 0, 1), was = F.at[1]; F.a = F.a0 + F.w0 * F.t * (1 - u) ** 2 + F.by * smooth(u);
      if (F.g){ F.v[1] += F.g * h; F.at[1] += F.v[1] * h; } else { F.at[1] = F.y0 + F.h * smooth(clamp(F.t / F.T, 0, 1)); F.v[1] = (F.at[1] - was) / h; }   // (from low down: set down as he turns)
      put(F.at, F.a, F.d);
      const on = F.free ? F.at[1] >= (H.T[1] + H.W[1]) / 2 - 1 && u >= 1 : u > 0.6 && NAMES.some(n => kind(n) === 'front' && P.legs[n].plant !== null) || S.W[1] >= H.W[1] - 2 && u >= 1;
      if (on){ const v = Math.max(F.v[1], 300); F.W = landAt(S.W[1], v); F.T2 = F.free ? landAt(S.T[1], v) : { y: S.T[1], v: v * FALL.brake, k: 0 }; F.x = S.W[0]; F.on = F.t; if (!F.free) pawsDown('front'); }
      return; }
    F.x += x; give(F.W, H.W[1], h);
    if (F.T2.k) give(F.T2, H.T[1], h); else { F.T2.v += FALL.g * 0.5 * h; F.T2.y += F.T2.v * h; if (F.T2.y > H.T[1] && F.t < F.on + FALL.after) F.T2.y = H.T[1]; if (F.t >= F.on + FALL.after && (F.T2.y >= H.T[1] - 2 || NAMES.some(n => kind(n) === 'back' && P.legs[n].plant !== null))){ F.T2 = landAt(F.T2.y, F.T2.v); pawsDown('back'); } }
    const dy = clamp(F.W.y - F.T2.y, -F.d * 0.98, F.d * 0.98), dx = Math.sqrt(F.d * F.d - dy * dy) * (Math.cos(dirOf(H.T, H.W)) < 0 ? -1 : 1); S.W = [F.x, F.W.y]; S.T = [F.x - dx, F.T2.y]; F.at = [(S.T[0] + S.W[0]) / 2, (S.T[1] + S.W[1]) / 2];
    if (F.T2.k && [[F.W, H.W], [F.T2, H.T]].every(([E, q]) => Math.abs(E.y - q[1]) < 1.5 && Math.abs(E.v) < 40) && Math.abs(F.v[0]) < 12 && Math.abs(F.d - dh) < 1.5){
      const m = F.at[0] - (H.T[0] + H.W[0]) / 2; S.T = [H.T[0] + m, H.T[1]]; S.W = [H.W[0] + m, H.W[1]]; P.moved += m; P.fall = null; P.ease = { t: 0, to: Object.fromEntries(NAMES.map(n => { const L = P.legs[n]; return [n, P.hold ? L.rest : bellyUp() > 0 ? L.def.onBack : L.first]; })), from: Object.fromEntries(NAMES.map(n => [n, now(P.legs[n]).map(v => v[1])])) }; }
  }
  const pawI = L => L.x.length - 2, hipFixed = L => L.def.back;
  function holdTop(L){
    L.x[0] = rootOf(L).slice(); L.w[0] = 0;
    if (hipFixed(L)){ const to = (P.hold && !P.carry ? L.rest : L.def.stand)[0][1] * (P.carry ? 1 - P.hw[0] - P.hw[1] : 1) + (P.carry ? P.hw.reduce((s, w, i) => s + (w ? w * P.holds[i].legs[L.name][0] * R : 0), 0) : 0); L.hip = L.hip === undefined ? to : L.hip + (to - L.hip) * 0.02; const a = spineDir(true) + L.hip; L.x[1] = [L.x[0][0] + Math.cos(a) * L.def.len[0] * (1 - P.hip), Math.min(L.x[0][1] + Math.sin(a) * L.def.len[0] * (1 - P.hip), FLOOR)]; L.w[1] = 0; }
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
    if (P.carry && P.carry.along > 0) P.carry.along -= h / GROUND.along;
    const before = P.turn && { back: [S.T.slice(), spineDir(true)], front: [S.W.slice(), spineDir(false)] };
    moveSpine(h); neckStep(h); tailStep(h); { const to = P.carry ? heldBy(P.carry.u) : [0, 0]; for (const i of [0, 1]) P.hw[i] += (to[i] - P.hw[i]) * Math.min(1, h * (P.carry ? 11 : 16)); } P.tone += ((P.carry ? 0 : 1) - P.tone) * Math.min(1, h * (P.carry ? 20 : 8));
    if (P.held == null){ const to = P.carry ? CARRY.curl.hip * (P.carry.by || 0) : 0; P.hip += (to - P.hip) * Math.min(1, h * (P.carry ? 11 : 16)); if (!P.carry && P.hip < 1e-3) P.hip = 0; }
    { const up = -Math.sin(dirOf(S.T, S.W)), [n0, n1, n2] = CARRY.nod, hw = P.carry ? heldBy(P.carry.u) : [0, 0], to = P.carry ? (n0 + n1 * up + n2 * up * up + CARRY.curl.nod * (P.carry.by || 0) * clamp(up, 0, 1)) * cfg.carried.neck * R * (1 - hw[0] - hw[1]) + hw.reduce((s, w, i) => s + (w ? w * ((P.holds[i].head ?? SPINE.head.at) * R - S.head) : 0), 0) : 0; P.nod += (to - P.nod) * Math.min(1, h * (P.carry ? 11 : 10)); if (!P.carry && !P.fall && Math.abs(P.nod) < 1e-4) P.nod = 0; }
    // (down again: his legs go the rest of the way into the position, joint by joint, however they came down)
    if (P.ease){ const E = P.ease, u = smooth(Math.min(1, (E.t += h) / 0.28)); for (const n in P.legs){ const L = P.legs[n]; L.hip = undefined; shape(L, E.to[n].map(([sp, v], i) => [sp, E.from[n][i] + (v - E.from[n][i]) * u])); for (const q of L.x) q[1] = Math.min(q[1], FLOOR); L.v = L.x.map(() => [0, 0]); if (u >= 1) stood(L); else L.plant = L.step = null; }
      if (u >= 1) P.ease = null; return; }
    // (turned over, his legs go round with him, instead of being swung round by their limits)
    if (before) for (const n in P.legs){ const L = P.legs[n], [o, a0] = before[kind(n)], q = rootOf(L), a = wrap(spineDir(L.def.back) - a0), c = Math.cos(a), z = Math.sin(a); L.plant = L.step = null;
      for (const x of L.x){ const u = x[0] - o[0], v = x[1] - o[1]; x[0] = q[0] + u * c - v * z; x[1] = q[1] + u * z + v * c; } }
    const over = smooth(clamp((bellyUp() + 0.1) / 0.6, 0, 1));
    for (const n in P.legs){
      const L = P.legs[n], N = L.x.length, pw = pawI(L), held = P.drag && P.drag.leg === n ? P.drag.i : -1, air = P.fall && L.plant === null && !L.step;
      if (air){ const q = rootOf(L), x = q[0] - L.x[0][0], y = q[1] - L.x[0][1]; for (const e of L.x){ e[0] += x; e[1] += y; } }   // (falling, they come along: they only move on him)
      // (carried: how much of his own way and turn his legs take along at once; all of it just off the floor, see GROUND. Without it they stayed behind as he was dragged from side to side, as if he had no muscles)
      else if (P.carry && L.plant === null && !L.step){ const q = rootOf(L), o = L.x[0].slice(), k = Math.max(clamp(cfg.carried.legs ?? 0.8, 0, 1), smooth(Math.max(0, P.carry.along || 0))), t = L.way == null ? 0 : wrap(spineDir(L.def.back) - L.way) * k, c = Math.cos(t), z = Math.sin(t), x = o[0] + (q[0] - o[0]) * k, y = o[1] + (q[1] - o[1]) * k;
        for (const e of L.x){ const u = e[0] - o[0], v = e[1] - o[1]; e[0] = x + u * c - v * z; e[1] = Math.min(y + u * z + v * c, FLOOR); } }
      L.way = P.carry ? spineDir(L.def.back) : null;
      const was = L.x.map(q => q.slice()); L.w.fill(1); holdTop(L); was[0] = L.x[0].slice(); if (!L.w[1]) was[1] = L.x[1].slice();
      if (P.carry) L.plant = L.step = null;   // (in the hand no paw holds the floor: one that brushed it was held there again, its leg stretched down to it)
      if (held >= pw - 1){ L.plant = L.step = null; L.put = true; }
      if (over > 0.4){ L.plant = L.step = null; L.put = false; }
      const cr = crouch(L); if (L.plant !== null) L.plant += (cr - (L.cr ?? cr)) * side(); L.cr = cr;
      // a step: the paw goes over in an arc to its place under the leg
      if (L.step){ const s = L.step; s.t += h / STEP.time; const u = smooth(clamp(s.t, 0, 1)), to = placeOf(L);
        L.x[pw] = [s.from[0] + (to - s.from[0]) * u, s.from[1] + (FLOOR - s.from[1]) * u - Math.sin(Math.PI * u) * STEP.up]; L.w[pw] = 0;
        if (s.t >= 1){ L.step = null; L.plant = to; } }
      if (L.plant !== null && !L.step){ L.x[pw] = [L.plant, FLOOR]; L.w[pw] = 0; }
      // (in a position, a paw just over the floor stays where it is too while the spine is dragged, as far as its leg reaches: it swung round with his back, up in the air)
      else if (L.stay && P.hold && P.drag && P.drag.spine && !L.step){ if (L.pull > 0.004) L.stay = null; else { L.x[pw] = L.stay.slice(); L.w[pw] = 0; } }
      for (let i = 1; i < N; i++) if (L.w[i]){
        const v = L.v[i]; v[1] += cfg.gravity * h * (P.hold && L.plant === null ? 1 - P.tone : 1) * (P.carry ? 1 - P.hw[0] - P.hw[1] : air ? 0 : 1); const k = Math.exp(-cfg.damp * h); v[0] *= k; v[1] *= k; L.x[i][0] += v[0] * h; L.x[i][1] += v[1] * h; }
      if (held > 0){ const q = P.drag.at, x = L.x[held], dx = q[0] - x[0], dy = Math.min(q[1], FLOOR) - x[1], d = Math.hypot(dx, dy), k = (d ? Math.min(d * 0.3, 26) / d : 0) * Math.max(clamp(1 - Math.max(L.pull, L.push - 0.01) / 0.008, 0, 1), P.held != null ? 0.3 : 0);   // (no further than the leg can follow; hanging, never stuck: a joint at its limit gives the moment it is dragged the other way)
        x[0] += dx * k; x[1] += dy * k; if (L.w[held]) L.w[held] = 0.12; }
      // the muscles: all there on the floor and on his back, hardly any while the leg hangs
      const on = P.hold || P.turn || L.plant !== null || L.step || Math.max(L.x[N - 1][1], L.x[pw][1]) > FLOOR - 1.5 && inReach(L, L.x[pw][0], 0.96) ? 1 : 0;   // (turned over, he keeps them drawn up)
      L.on += (on - L.on) * Math.min(1, h * (on ? 9 : 14));
      const m = cfg.muscle * ((P.hold ? P.tone ** 2 : Math.max(L.on * (1 - over), over)) + (P.carry || P.fall ? 0 : CARRY.limp * (1 - P.tone))) + cfg.air + (held > 0 ? 0.04 * cfg.muscle : 0), rest = P.hold ? L.rest : over > 0.5 ? L.def.onBack : L.def.stand;
      if (m > 0.001) for (let i = hipFixed(L) ? 1 : 0; i < N - 1; i++) joint(L, i, rest[i][0], rest[i][1], rest[i][1], 1 / (m * 6e7 * h * h * (L.plant !== null && i >= N - 3 ? 0.15 : 1)));
      L.loose = P.held === 0 ? 45 * R : 0;
      // (carried: a little drawn up as they hang, so none stays folded up in his face after a swing)
      if (air && !P.fall.free){   // (falling: the front legs toward the floor, the hind ones drawn up under him; once he is down in front, each as he stands. Whichever way he is turned, they point to the floor)
        const F = P.fall, t = spineDir(L.def.back) - spineAt(F.home, L.def.back), i0 = hipFixed(L) ? 1 : 0, to = (F.W ? L.def.stand.map(v => v[1]) : FALL.legs[kind(n)].map(v => v * R)), lm = L.def.lim[i0][1], q = 1 / (2.2 * cfg.muscle * 6e7 * h * h + 1e-9);
        for (let i = i0; i < N - 1; i++){ const v = i === i0 ? clamp(to[i] - clamp(wrap(t), -1.2, 1.2) * (L.def.back && !F.W ? 0.6 : 1) - (isFar(n) ? 7 * R : 0), Math.max(lm[0], 0.05), Math.min(lm[1], 2.8)) : to[i]; joint(L, i, i === i0, v, v, q); } }
      else if ((P.carry || P.fall) && held < 0 && L.plant === null){ const sn = Math.sin(dirOf(S.T, S.W)), dn = smooth(clamp(sn * 1.3, 0, 1)), up = smooth(clamp(-sn * 1.6 - 0.15, 0, 1)), c = L.def.back ? CARRY.hang.back.map((v, i) => v + (CARRY.hang.paws[i] - v) * up + (CARRY.hang.under[i] - v) * dn + (isFar(n) && CARRY.hang.far.back[i] * (1 - dn) || 0)) : CARRY.hang.front.map((v, i) => v + (CARRY.hang.low[i] - v) * dn + (i ? (CARRY.hang.tuck[i] - v) * up : 0)), hw = P.carry ? P.hw : [0, 0], hs = hw[0] + hw[1], q = 1 / (CARRY.limp * (1 + 1.5 * hs) * (CARRY.fold[kind(n)] + (L.def.back ? 0 : 1.5 * up)) * (1 - P.tone) * 6e7 * h * h + 1e-9), i0 = hipFixed(L) ? 1 : 0, lm = L.def.lim[i0][1], down = clamp(L.def.back ? c[0] * R : wrap(Math.PI / 2 - c[0] * R - spineDir(false), Math.PI / 2), Math.max(lm[0], 0.05), Math.min(lm[1], 2.8)), aside = isFar(n) && !L.def.back ? (CARRY.hang.far.front[0] + (CARRY.hang.far.front[1] - CARRY.hang.far.front[0]) * dn) * R : 0, root = L.def.back ? down : clamp(down + (CARRY.hang.tuck[0] * R - down) * up + aside, 0.05, 2.8); L.loose = 45 * R * (up * (1 - hs) + hw[0]);
        // (a hind leg that brushes the floor is folded up first, and then hangs: too long to swing by under him, it dragged there, for seconds at some heights)
        const on = P.carry && L.def.back && L.x.some((e, i) => i > 1 && e[1] > lowest(L, i) - 3); L.tuck = (L.tuck || 0) + ((on ? 1 : 0) - (L.tuck || 0)) * Math.min(1, h * (on ? 14 : 5)); const tk = L.def.back ? L.tuck : 0, fold = CARRY.hang.back;
        for (let i = i0; i < N - 1; i++){ const to1 = (i === i0 ? root : c[i - i0] * R) * (1 - hs) + hw.reduce((s, w, k) => s + (w ? w * P.holds[k].legs[n][i] * R : 0), 0), to = to1 + ((i === i0 ? clamp(fold[0] * R, Math.max(lm[0], 0.05), lm[1]) : fold[i - i0] * R) - to1) * tk; joint(L, i, i === i0, to, to, q / (1 + 2 * tk)); } }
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
        if (i || !hipFixed(L)){ const [sp, [lo, hi]] = L.def.lim[i], t = jointAt(L, i, sp, (lo + hi) / 2); L.push = Math.max(L.push, Math.abs(t - clamp(t, lo, hi + (i === N - 2 ? L.loose || 0 : 0))) * 0.35); } }   // (loose: the toes' own limit while he hangs. Without it a leg held by the shoulders counted as bent too far, and no dot of it could be dragged)
      // the paw lets go of the floor once the leg is as long as it gets: it steps if its place on the floor is in reach, or hangs. Left behind as he
      // is moved along (or crooked once he is still), it steps to its place too, one paw at a time
      if (L.plant !== null && held < 0){
        const from = L.x[pw].slice(), off = Math.abs(L.plant - placeOf(L)), still = Math.abs(P.vel || 0) < 15, other = Object.values(P.legs).filter(o => o !== L && o.step).length > (far ? 1 : 0);
        if (P.fall) L.plant += clamp(placeOf(L) - L.plant, -1, 1) * Math.min(1, h * 9) * Math.min(Math.abs(placeOf(L) - L.plant), 90);   // (just landed: they stay down, drawn in under him)
        else if (L.pull > 0.004 && FLOOR - rootOf(L)[1] < 225 && off < 150) L.plant += (rootOf(L)[0] - L.plant) * Math.min(1, h * 5);   // (pressed flat, a leg reaching too far draws its paw in: it stepped on the spot, over and over)
        else if (L.pull > 0.004){ L.plant = null; if (inReach(L, placeOf(L), 0.985)) L.step = { t: 0, from }; }
        else if (off > (still && FLOOR - rootOf(L)[1] > 225 ? 45 : 150) && !other && inReach(L, placeOf(L), 0.985)){ L.plant = null; L.step = { t: 0, from }; }
        else if (L.push > 0.02) L.plant += (placeOf(L) - L.plant) * Math.min(1, h * 9);   // pressed: the paw slides to where it can fold
      }
      if (L.plant === null && !L.step && !P.carry && !(held >= pw - 1) && !(P.fall && !P.fall.free && L.def.back && !(P.fall.T2 && P.fall.T2.k)) && over < 0.4 && L.x[pw][1] > FLOOR - 2 && inReach(L, L.x[pw][0], 0.97)){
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
    else if (P.low) lowStep(h, keep);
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
  function pose(p, held = null){
    free0(); P.held = held; P.hip = held === 0 ? CARRY.curl.hip : 0; P.film = null; S.T = [p.T[0] + P.moved, p.T[1]]; S.W = [p.W[0] + P.moved, p.W[1]]; S.head = (p.head ?? SPINE.head.at) * R; S.tail = (p.tail ?? SPINE.tail.at) * R; P.drag = P.turn = null; P.vel = 0; P.hold = true; placeSpine(); neckSet();
    for (const n of NAMES){
      const L = P.legs[n]; L.hip = undefined; L.rest = p.legs[n].map((v, i) => [L.def.stand[i][0], v * R]); shape(L, L.rest); stood(L); }
    // (held, to be edited: he hangs clear of the floor, tail and all, wherever he was saved)
    if (held != null){ const up = Math.max(0, Math.max(...NAMES.flatMap(n => P.legs[n].x.map(q => q[1]))) - (FLOOR - CARRY.clear[held])); if (up){ S.T[1] -= up; S.W[1] -= up; placeSpine(); neckSet(); for (const n of NAMES){ const L = P.legs[n]; shape(L, L.rest); stood(L); } } }
    P.clear = Math.max(0, liftNow());
  }
  function stood(L){ const pw = pawI(L); L.v = L.x.map(() => [0, 0]); L.step = null; L.on = 1; L.put = false; L.pull = L.push = 0;
    L.plant = bellyUp() < 0 && L.x[pw][1] > FLOOR - 4 ? L.x[pw][0] : null; L.cr = crouch(L); L.home = (L.x[pw][0] - rootOf(L)[0]) * side() - L.cr; }
  const pose1 = v => +v.toFixed(1), at0 = q => [pose1(q[0] - P.moved), pose1(q[1])], taken = () => { const f = P.carry || P.fall || P.low, h = f ? f.home : S, own = P.hold && (f || P.ease);   // (carried, falling or landing: the position he comes back to, never how he hangs)
    return { T: at0(h.T), W: at0(h.W), head: pose1(S.head / R), legs: Object.fromEntries(NAMES.map(n => [n, (own ? P.legs[n].rest : now(P.legs[n])).map(a => pose1(a[1] / R))])) }; };
  /* several points put somewhere at once, from a position as it was (base: taken's): want { T, W, H, legs: { back: { 2: [x, y] } } }, where he is now. The legs are bent
     to it within their limits, the points asked for first, then the paws (they stay where they were; one well off the floor goes with its leg), then the rest */
  function place(base, want){
    pose(base, P.held); const was = Object.fromEntries(NAMES.map(n => [n, P.legs[n].x.map(q => q.slice())])), T0 = S.T.slice(), W0 = S.W.slice(), low = q => [q[0], Math.min(q[1], FLOOR - LOW)], head = S.head, legs = {}, slope = [spineDir(false), spineDir(true)];
    if (want.T) S.T = low(want.T); if (want.W) S.W = low(want.W); placeSpine(); if (want.H) S.head = clamp(wrap(dirOf(S.W, want.H) - dirOf(S.M, S.W), 0), -1.6, 1.6); else S.head = head; placeSpine();
    for (const n of NAMES){
      const L = P.legs[n], W = (want.legs || {})[n] || {}, back = L.def.back, r0 = back ? T0 : W0, r1 = rootOf(L), go = [r1[0] - r0[0], r1[1] - r0[1]], asked = Object.keys(W).length; legs[n] = base.legs[n];
      if (!asked && hyp(r0, r1) < 0.05 && Math.abs(wrap(spineDir(back) - slope[+back])) < 1e-4) continue;
      const pw = pawI(L), X0 = was[n], air = X0[pw][1] < FLOOR - 60, first = back ? 1 : 0, m = L.def.len.length, lims = L.def.lim.map(l => l[1]), dir = spineDir(back), moved = W[pw] && [W[pw][0] - X0[pw][0], W[pw][1] - X0[pw][1]];
      const aim = X0.map((q, i) => i <= first ? null : W[i] ? [W[i], 3] : i > pw && moved ? [[q[0] + moved[0], q[1] + moved[1]], 0.6] : i >= pw ? [air ? [q[0] + go[0], q[1] + go[1]] : q, 1] : [air || !asked ? [q[0] + go[0] * 0.5, q[1] + go[1] * 0.5] : q, 0.08]);
      const at = q => { let a = 0, p = r1; const X = [p]; for (let i = 0; i < m; i++){ a = L.def.stand[i][0] ? dir + q[i] : a + q[i]; p = [p[0] + Math.cos(a) * L.def.len[i], p[1] + Math.sin(a) * L.def.len[i]]; X.push(p); } return X; };
      const err = q => { const X = at(q), e = []; aim.forEach((t, i) => { if (t) e.push((X[i][0] - t[0][0]) * t[1], (X[i][1] - t[0][1]) * t[1]); }); for (let i = first + 1; i < X.length; i++) e.push(Math.max(0, X[i][1] - lowest(L, i)) * 15); for (let i = first; i < m; i++){ const [lo, hi] = lims[i]; e.push((q[i] < lo ? lo - q[i] : q[i] > hi ? hi - q[i] : 0) * 400, (q[i] - q0[i]) * 0.5); } return e; }, sum = e => e.reduce((t, v) => t + v * v, 0);
      const q0 = now(L).map(v => v[1]); let q = q0.slice(), e = err(q), c = sum(e), lam = 1e-2;
      for (let it = 0; it < 60; it++){
        const J = []; for (let k = first; k < m; k++){ const p = q.slice(); p[k] += 1e-4; J.push(err(p).map((v, i) => (v - e[i]) / 1e-4)); }
        const K = J.length, A = J.map((a, x) => [...J.map((b, y) => a.reduce((t, v, i) => t + v * b[i], 0) * (x === y ? 1 + lam : 1)), -a.reduce((t, v, i) => t + v * e[i], 0)]);
        for (let x = 0; x < K; x++) for (let y = 0; y < K; y++) if (y !== x){ const f = A[y][x] / (A[x][x] || 1e-9); for (let z = x; z <= K; z++) A[y][z] -= f * A[x][z]; }
        const p = q.slice(); for (let k = 0; k < K; k++) p[first + k] += clamp(A[k][K] / (A[k][k] || 1e-9), -0.3, 0.3); const e1 = err(p), c1 = sum(e1);
        if (c1 < c){ const end = c - c1 < 1e-6 * c; q = p; e = e1; c = c1; lam = Math.max(lam / 4, 1e-7); if (end) break; } else { lam *= 5; if (lam > 1e7) break; } }
      legs[n] = q.map((v, i) => pose1((i < first ? v : clamp(v, lims[i][0], lims[i][1])) / R));
    }
    const out = { ...base, T: at0(S.T), W: at0(S.W), head: pose1(S.head / R), legs }; pose(out, P.held); return out;
  }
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
  // the leg brought along to a paw's place, its whole shape with it, before its bones are put right: put there alone, the paw left the others to find
  // their own way to it, which was another one from one frame to the next, and the toe flipped over to point back (a knee or a toe jumped and came back)
  function carry(L, to){
    const pw = pawI(L), h = hipFixed(L) ? 1 : 0, o = L.x[h], p = L.x[pw], u = [p[0] - o[0], p[1] - o[1]], v = [to[0] - o[0], to[1] - o[1]], l = u[0] * u[0] + u[1] * u[1] || 1, c = (u[0] * v[0] + u[1] * v[1]) / l, n = (u[0] * v[1] - u[1] * v[0]) / l, by = [to[0] - p[0], to[1] - p[1]];
    for (let j = h + 1; j < pw; j++){ const x = L.x[j][0] - o[0], y = L.x[j][1] - o[1]; L.x[j] = [o[0] + x * c - y * n, o[1] + x * n + y * c]; }
    for (let j = pw + 1; j < L.x.length; j++) L.x[j] = [L.x[j][0] + by[0], L.x[j][1] + by[1]];
    L.x[pw] = to;
  }
  // under a paw that stands, a toe in the floor lies along it, ahead of the paw (the way he looks), never behind
  function toeUp(L){ const pw = pawI(L), p = L.x[pw], q = L.x[pw + 1]; if (!q || q[1] <= FLOOR || p[1] > FLOOR + 1) return; const l = L.def.len[pw], y = Math.min(FLOOR - p[1], l); L.x[pw + 1] = [p[0] + side() * Math.sqrt(Math.max(0, l * l - y * y)), FLOOR]; }
  function filmAt(F, t){
    let i = 0; while (i < F.at.length - 2 && t >= F.at[i + 1]) i++; const u = clamp((t - F.at[i]) / (F.at[i + 1] - F.at[i]), 0, 1);
    S.T = [F.Tx(i, u) + F.base, F.Ty(i, u)]; S.W = [F.Wx(i, u) + F.base, F.Wy(i, u)]; S.head = F.head(i, u); placeSpine(); P.extra = Object.fromEntries(Object.entries(F.tail).map(([c, f]) => [c, f(i, u)]));
    for (const n of NAMES){
      const L = P.legs[n], N = L.x.length, pw = pawI(L), a = F.paw[n][i], b = F.paw[n][i + 1], was = L.x.map(q => q.slice()); L.hip = undefined; L.rest = F.rest[n].map((f, j) => [L.def.stand[j][0], f(i, u)]); shape(L, L.rest); L.w.fill(1); L.w[0] = 0; if (hipFixed(L)) L.w[1] = 0;
      if (a.down && b.down){ const d = b.q[0] - a.q[0], far1 = Math.abs(d) > 12, mate = F.paw[isFar(n) ? kind(n) : n + 'Far'], both = far1 && mate && mate[i].down && mate[i + 1].down && Math.abs(mate[i + 1].q[0] - mate[i].q[0]) > 12, k = smooth(both ? clamp((u - (isFar(n) ? 0.42 : 0)) / 0.58, 0, 1) : u);
        carry(L, [a.q[0] + d * k + F.base, a.q[1] + (b.q[1] - a.q[1]) * k - (far1 ? Math.sin(Math.PI * k) * Math.min(26 + Math.abs(d) * 0.14, 78) : 0)]); L.w[pw] = 0; toeUp(L); }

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
    if (F.t >= F.end){ P.film = null; P.clear = Math.max(0, liftNow()); for (const n of NAMES){ const L = P.legs[n]; L.rest = now(L); stood(L); } if (F.done) F.done(); } }

  let left = 0;
  function step(dt){ left = Math.min(left + dt, 0.05); while (left >= 1 / HZ - 1e-9){ if (P.film) filmStep(1 / HZ); else for (let i = 0; i < SUB; i++) sub(1 / HZ / SUB); left -= 1 / HZ; P.time += 1 / HZ; } }
  Object.assign(P, { step, reset, define: () => { define(); for (const n in P.legs) P.legs[n].def = legDef[kind(n)]; }, bellyUp,
    // what may be dragged, by the names the page gives them: 'T','M','W','H','E', or a leg's point { leg, i }. A leg's own top drags the spine
    // { body: true }: him, picked up by the spot at (see CARRY)
    grab(id, at){ if (id.body){ if (onFloor()){ P.low = lowAt(at); P.held = null; P.drag = { body: true, at: at.slice() }; return; } pickUp(at); P.low = null; P.held = null; P.ease = P.film = null; P.drag = { body: true, at: at.slice() }; return; } if (P.low){ S.T = P.low.home.T.slice(); S.W = P.low.home.W.slice(); P.low = null; placeSpine(); } P.ease = P.film = null; P.carry = P.fall = null; const top = id.leg && (id.i === 0 || kind(id.leg) === 'back' && id.i === 1);
      P.turn = null; P.drag = top ? { spine: kind(id.leg) === 'back' ? 'T' : 'W', off: id.i ? [S.T[0] - P.legs[id.leg].x[1][0], S.T[1] - P.legs[id.leg].x[1][1]] : [0, 0] } : id.leg ? { leg: id.leg, i: id.i } : { spine: id.spine, all: id.all }; for (const n of NAMES){ const L = P.legs[n], q = L.x[pawI(L)]; L.stay = P.hold && P.held == null && P.drag.spine && L.plant === null && bellyUp() < 0 && q[1] > FLOOR - 60 ? q.slice() : null; } P.dragTo(at); },
    dragTo(at){ const D = P.drag; if (D) D.at = D.off ? [at[0] + D.off[0], at[1] + D.off[1]] : at.slice(); }, drop(){ const D = P.drag; P.drag = null; if (P.low) return; if (P.carry){ letGo(); return; } if (P.hold && D) keepRest(); }, pose, taken, place,
    setHold(on){ if (on && !P.hold) keepRest(); P.hold = on; },
    angle: (n, i) => { const L = P.legs[n], [sp, [lo, hi]] = L.def.lim[i]; return jointAt(L, i, sp, (lo + hi) / 2) / R; } });
  reset(); return P;
}
