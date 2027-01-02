/* The Puppet's animations, made for his own bones and his own positions (poses.json): makeMoves gives them as they stand in moves.json, where they are then
   his to edit. Nothing here runs while he moves: the solver (puppet.js, P.play) plays what this made.

   The walk and the run are the video cat's (reference/walk-video and run-video, map.json: 18 and 12 frames the user checked). What is kept of a video: when
   each paw lands and lifts, how it goes through the air (go: how far of the way, up: how high, in the map's units), which way each bone points (dir: degrees,
   0 ahead, 90 down), how high the rump and the withers are (T, W). What is his: his height and his back are Stand's, his bones their own length, and the
   stride is as long as his legs reach with the paw on the floor: on it a paw never slides. Both have three parts: in, from Stand; loop, one stride that
   repeats; out, in which each paw takes its last step to where Stand has it.
   The others go between his positions: the paws stay where they are while the body starts, step over, and are down before it arrives */
// (a walk's pairs are half a stride apart, so each is the mean of the near and the far leg; a gallop's four legs each have their own)
const WALK = { N: 18, time: 1.2, per: 13.3, low: 0.045, sway: 0.8, set: 5, stop: 9, level: 1, keys: [0, 1, 4, 6, 7, 9, 10, 13, 15, 16],   // keys: the frames kept: each paw landing, each about to lift, and one in its swing between
  legs: {
    front: { land: 0, down: 11, ahead: 95.2, high: 0.85, go: [0.037, 0.124, 0.25, 0.478, 0.714, 0.808, 0.895], up: [14.2, 13.3, 13.0, 15.0, 17.2, 19.8, 14.3],
      dir: [[64,79,46,46,26],[65,83,53,40,25],[66,90,61,34,16],[65,95,67,27,5],[63,102,73,24,0],[65,109,78,29,0],[70,113,84,42,0],[73,117,91,54,0],[75,123,98,56,0],[78,130,104,63,7],[82,135,105,87,37],[84,134,101,120,93],[81,133,93,136,135],[72,128,79,127,139],[65,116,59,100,118],[65,101,44,66,91],[66,92,40,46,53],[64,85,41,44,29]] },
    back: { land: 15, down: 11, ahead: 69.2, high: 1.15, go: [0.03, 0.159, 0.306, 0.474, 0.617, 0.765, 0.877], up: [12.2, 18.8, 19.3, 13.8, 12.9, 6.7, 9.8],
      dir: [[41,107,50,36,6],[47,108,52,39,0],[53,113,60,40,0],[60,119,69,44,5],[64,127,75,49,15],[68,133,79,50,15],[75,133,81,49,4],[80,135,86,50,-1],[82,138,93,58,0],[85,144,100,68,5],[88,151,104,84,30],[89,153,103,102,82],[84,152,98,101,102],[75,150,91,83,84],[66,142,84,69,58],[55,128,71,62,37],[45,119,58,52,24],[40,112,52,39,17]] } },
  T: [0.4, -1.2, -2.9, -3.1, -0.9, 1.6, 2.4, 2.1, 1.5], W: [-0.3, 1.5, 1.9, 1.9, 1.7, 0.5, -1.8, -3, -2.4] };   // (up from their mean; half a stride, then again)
WALK.legs.frontFar = { ...WALK.legs.front, land: 9 }; WALK.legs.backFar = { ...WALK.legs.back, land: 6 };
const RUN = { N: 12, time: 0.72, per: 31.5, low: 0, sway: 1, set: 7, stop: 8, level: 0.4, stream: true, keys: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  legs: {
    front: { land: 1, down: 4, ahead: 45.0, high: 0.75, go: [0.182,0.377,0.54,0.663,0.792,0.872,0.932,0.964], up: [13.3,31.7,40.9,59.2,64.2,50.4,32.5,11.1],
      dir: [[47,134,71,37,2],[47,138,96,38,0],[50,142,107,54,13],[48,150,103,106,128],[41,134,92,126,171],[35,129,61,117,153],[39,123,34,93,111],[38,123,22,38,62],[32,116,16,26,48],[37,112,13,24,32],[47,117,17,24,16],[50,126,35,37,8]] },
    frontFar: { land: 11, down: 3, ahead: 55.8, high: 0.75, go: [0.018,0.167,0.261,0.459,0.608,0.766,0.859,0.944,1], up: [10.4,11.4,10.4,21.3,47.6,58.6,65.4,37.4,13.9],
      dir: [[50,118,53,26,4],[52,143,74,32,0],[56,154,91,57,13],[57,163,90,118,119],[51,164,81,120,135],[44,148,72,127,145],[39,128,52,113,134],[31,119,31,88,120],[25,106,20,63,102],[30,100,19,38,57],[39,92,31,26,38],[44,95,43,26,20]] },
    back: { land: 5, down: 3, ahead: 65.0, high: 0.75, go: [0,0.036,0.16,0.308,0.443,0.6,0.715,0.826,0.97], up: [11.6,38.3,15.7,33.9,48.7,41.5,28.9,17.1,14.3],
      dir: [[17,100,64,32,13],[24,131,86,49,0],[38,152,113,104,11],[46,161,131,125,134],[42,163,131,128,142],[49,162,111,99,113],[48,169,80,89,119],[36,163,65,84,117],[18,143,67,64,70],[12,126,70,50,36],[13,117,65,36,40],[17,105,56,23,54]] },
    backFar: { land: 6, down: 4, ahead: 95.0, high: 0.75, go: [0,0.138,0.238,0.41,0.532,0.668,0.803,0.968], up: [16.7,33.2,54.6,41.6,35.5,20.5,15.1,13.9],
      dir: [[12,92,57,34,2],[13,109,76,41,0],[29,133,85,42,0],[50,148,97,39,155],[53,161,105,75,113],[49,174,89,84,108],[44,177,78,67,104],[39,162,57,51,57],[31,146,50,36,43],[24,127,51,23,51],[18,106,48,21,56],[16,89,43,25,21]] },
  },
  T: [-1.0,-3.9,-11.9,-19.9,-26.1,-31.1,-34.4,-33.5,-28.6,-20.5,-11.9,-5.1], W: [-27.5,-24.8,-22.8,-21.3,-15.9,-6.8,-0.8,0.7,-0.3,-5.7,-15.5,-24.9], long: [1.016,0.995,0.96,0.932,0.937,0.967,1.012,1.054,1.056,1.028,1.019,1.023] };   // long: his back, × its mean
/* Onto his back and up again, and kicking there: Gav's own (the old rig's, as he was drawn: the user, 2027-01-02, "some of the animations seamses has are not transferred … the
   spine rolling for example"). Each moment: [when, the tail point x, y, the withers x, y, which way the head is from them, the eyelids, the face's turn, which way the bones point
   (near back leg, near front, far back, far front, from 1 on), the tail from its point: its tip, its first handle, its tip's handle]. In the page's units and degrees on the page.
   The first and the last moments are put on the Puppet's own positions, the ones between by as much */
const ROLL = {
  down: [
    [0,53,247,130,150,-40,0,0,[-44,139,6,0,5],[18,140,60,73,-136],[-35,137,4,5,5],[16,133,54,52,-118],[-37,-87,-21,5,-32,-34]],
    [0.09,50,255,104,144,-41,0.3,2,[-49,140,6,0,5],[18,134,28,65,-52],[-36,142,4,5,5],[10,106,10,21,-16],[-34,-89,-19,4,-29,-36]],
    [0.18,50,260,84,138,-41,0.6,-1,[-51,147,5,0,5],[18,5,129,57,-84],[-37,145,4,4,5],[12,69,-14,16,-25],[-36,-89,-19,2,-30,-36]],
    [0.27,66,252,65,147,-50,0.7,-13,[-27,180,21,-8,-12],[9,-11,121,60,-83],[-48,101,-11,3,-25],[-7,46,10,-22,-33],[-70,-60,-30,5,-53,-21]],
    [0.35,100,238,42,157,-61,0.8,-30,[-76,179,51,-55,-53],[3,-45,100,44,-74],[-59,80,-50,-24,-55],[-22,36,-11,-1,-52],[-95,-16,-33,13,-66,5]],
    [0.44,136,222,29,169,-72,0.9,-44,[-178,5,60,-87,-68],[-9,60,-56,-22,-80],[-86,-2,118,-66,-63],[-30,35,-32,-13,-67],[-97,-6,-33,13,-67,8]],
    [0.52,134,221,26,192,-88,0.9,-60,[-55,63,174,-88,-78],[-35,50,-59,-27,-86],[-100,49,-82,-85,-68],[-52,49,-44,-26,-63],[9,-41,-37,1,-28,-8]],
    [0.6,124,228,18,216,-102,0.9,-69,[-65,105,-30,-91,-106],[-59,25,-81,-64,-89],[-110,40,-105,-110,-89],[-61,43,-63,-41,-67],[24,-55,4,-3,93,12]],
    [0.69,111,227,5,238,-111,0.9,-86,[-94,68,-95,-111,-132],[-74,-9,-113,-93,-114],[-125,1,-128,-138,-102],[-66,15,-83,-69,-89],[80,-38,38,8,98,17]],
    [0.79,108,212,6,246,-140,0.9,-102,[-111,-20,-174,-120,-146],[-109,-25,-131,-110,-141],[-149,-25,-142,-142,-110],[-85,-11,-120,-95,-117],[91,-25,14,11,88,14]],
    [1.27,108,216,3,246,-139,0,-87,[-140,-13,-144,-112,-147],[-97,-41,-136,-114,-161],[-127,-51,175,-150,-153],[-79,-20,-123,-104,-143],[50,-6,-4,23,56,63]]],
  up: [
    [0,108,215,2,246,-137,0,-87,[-140,-13,-144,-112,-147],[-96,-41,-136,-114,-161],[-127,-51,175,-150,-153],[-79,-20,-123,-104,-143],[47,-6,-5,23,57,65]],
    [0.09,109,225,2,244,-123,0.4,-86,[-125,17,-131,-112,-141],[-84,-27,-128,-107,-136],[-125,-26,-162,-146,-125],[-72,1,-103,-91,-116],[15,-64,27,8,78,17]],
    [0.17,110,228,2,234,-110,0.8,-84,[-99,60,-102,-109,-135],[-73,-14,-116,-97,-117],[-122,-7,-141,-140,-109],[-65,14,-85,-73,-95],[70,-46,38,7,96,14]],
    [0.25,114,228,6,221,-102,0.9,-79,[-73,116,-41,-99,-124],[-65,3,-99,-84,-91],[-124,11,-122,-137,-101],[-60,24,-76,-49,-71],[79,-43,35,7,99,14]],
    [0.34,126,227,19,213,-100,0.9,-69,[-55,80,-145,-85,-107],[-56,32,-76,-56,-60],[-113,40,-107,-101,-70],[-60,48,-58,-39,-52],[18,-44,-7,-1,99,19]],
    [0.42,134,221,25,192,-86,0.9,-60,[-50,85,162,-58,-64],[-34,50,-58,-26,-35],[-109,50,-80,-91,-39],[-51,49,-44,-26,-27],[2,-41,-43,9,-38,-4]],
    [0.5,139,222,28,176,-74,0.9,-47,[-114,66,75,-72,-62],[-15,57,-56,-22,-22],[-103,-14,97,-88,-25],[-34,37,-36,-16,-11],[-96,-7,-34,14,-69,8]],
    [0.59,122,228,31,162,-66,0.8,-38,[-157,54,-27,-83,-66],[0,14,9,-2,-8],[-74,77,-21,-50,-11],[-24,33,-24,-6,2],[-98,1,-32,15,-66,13]],
    [0.67,92,241,46,156,-58,0.8,-26,[-31,-152,62,-29,-36],[2,-37,106,50,8],[-64,90,-42,-18,-2],[-20,39,-9,0,-1],[-92,-21,-34,15,-65,3]],
    [0.77,60,256,72,143,-46,0.7,-9,[-46,148,1,0,2],[11,-4,124,60,32],[-53,120,-3,1,0],[-1,52,4,-15,0],[-58,-72,-28,4,-46,-27]],
    [0.85,49,261,85,137,-41,0.6,0,[-45,140,6,0,4],[19,6,129,57,45],[-44,143,4,5,0],[13,73,-14,12,9],[-34,-89,-20,4,-29,-36]],
    [0.94,50,257,98,143,-41,0.4,2,[-45,137,6,0,4],[18,124,31,62,40],[-43,141,4,5,0],[10,100,-1,26,11],[-34,-89,-20,5,-29,-35]],
    [1.06,53,247,130,150,-40,0,0,[-43,132,6,0,4],[18,140,59,73,2],[-41,136,4,5,0],[16,134,54,53,1],[-37,-86,-23,7,-32,-32]]],
  kick: [
    [0,108,217,4,248,-137,0.8,-97,[-115,-77,-168,-113,-135],[-93,-50,-144,-131,178],[-170,-38,-161,-148,-113],[-75,-35,-128,-110,-143],[69,-4,8,15,65,56]],
    [0.27,114,221,0,246,-135,0.3,-91,[-85,0,-133,-60,-96],[-96,-30,-129,-111,-141],[-136,-23,-146,-136,-101],[-79,-27,-122,-100,-143],[90,-8,-10,22,66,13]]],
};
const HIGH = 150;   // the rump and the withers over the floor, in the maps' units
const R = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), mod = (v, n) => ((v % n) + n) % n, smooth = t => t * t * (3 - 2 * t), mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const at = (L, x) => { const i = Math.floor(x), u = x - i, a = L[mod(i, L.length)], b = L[mod(i + 1, L.length)]; return a + (b - a) * u; };
const plus2 = (a, b) => [a[0] + b[0], a[1] + b[1]], SPINE_T = [339, 71], SPINE_W = [797, 88];   // (as the solver starts: what the page calls level)
const r1 = v => +v.toFixed(1), r3 = v => +v.toFixed(3);
const NAMES = ['back', 'front', 'backFar', 'frontFar'], isBack = n => n.startsWith('back');

function solver(P, FLOOR){
  // one leg's joints, the spine as P has it: the paw at x, y, the bones as nearly as they can the way `want` has them (the back leg's first, its hip's, stays).
  // deep: how far under the line of his back a knee stays at least
  return (n, x, y, want, down, rest, deep) => {
    const L = P.legs[n], last = L => L.x.length - 2, b = isBack(n), i0 = b ? 1 : 0, F = L.def.stand, len = L.def.len, S = P.spine, sp = b ? Math.atan2(S.M[1] - S.T[1], S.M[0] - S.T[0]) : Math.atan2(S.W[1] - S.M[1], S.W[0] - S.M[0]), top = b ? S.T : S.W, pw = last(L), m = len.length, q = rest.slice();
    const go = q => { const X = [top.slice()], A = []; let a = 0; for (let i = 0; i < m; i++){ a = F[i][0] ? sp + q[i] : a + q[i]; A.push(a); X.push([X[i][0] + Math.cos(a) * len[i], X[i][1] + Math.sin(a) * len[i]]); } return { X, A }; };
    { let a = 0; for (let i = i0; i < m; i++){ q[i] = wrap(want[i] - (F[i][0] ? sp : a)); a = want[i]; } }   // (from the bones as wanted)
    const wD = [0.35, 0.35, 0.2, 0.5, 0.6, 0.5], over = down ? FLOOR : FLOOR - clamp((FLOOR - y) * 0.4, 0, 12);
    const err = q => { const { X, A } = go(q), e = [(X[pw][0] - x) * 3, (X[pw][1] - y) * 3];
      for (let i = i0; i < m; i++){ const [lo, hi] = L.def.lim[i][1], v = q[i]; e.push(wrap(A[i] - want[i]) / R * wD[b ? i : i + 1] * 0.25, (v < lo + 0.02 ? lo + 0.02 - v : v > hi - 0.02 ? hi - 0.02 - v : 0) / R * 4, wrap(v - rest[i]) / R * 0.02); }
      for (let i = 2; i < X.length; i++) e.push(Math.max(0, X[i][1] - over) * 2);
      if (b && deep !== undefined){ const a = Math.atan2(S.W[1] - S.T[1], S.W[0] - S.T[0]); e.push(Math.max(0, deep - (X[2][1] - S.T[1]) * Math.cos(a) + (X[2][0] - S.T[0]) * Math.sin(a)) * 3); }
      if (down) e.push((X[m][1] - FLOOR) * 1.5); return e; }, sum = e => e.reduce((a, v) => a + v * v, 0);
    let lam = 1e-2, e = err(q), c = sum(e); const K = m - i0;
    for (let it = 0; it < 80; it++){
      const J = []; for (let k = 0; k < K; k++){ const p = q.slice(); p[i0 + k] += 1e-4; J.push(err(p).map((v, i) => (v - e[i]) / 1e-4)); }
      const A = J.map((a, r) => J.map((b, c) => a.reduce((t, v, i) => t + v * b[i], 0) * (r === c ? 1 + lam : 1))), g = J.map(a => -a.reduce((t, v, i) => t + v * e[i], 0));
      for (let r = 0; r < K; r++){ const d = A[r][r] || 1e-9; for (let t = r + 1; t < K; t++){ const f = A[t][r] / d; for (let c = r; c < K; c++) A[t][c] -= f * A[r][c]; g[t] -= f * g[r]; } }
      for (let r = K - 1; r >= 0; r--){ for (let c = r + 1; c < K; c++) g[r] -= A[r][c] * g[c]; g[r] /= A[r][r] || 1e-9; }
      const p = q.slice(); for (let k = 0; k < K; k++) p[i0 + k] += clamp(g[k], -0.3, 0.3); const e1 = err(p), c1 = sum(e1);
      if (c1 < c){ const end = c - c1 < 1e-7 * c; for (let i = 0; i < m; i++) q[i] = p[i]; e = e1; c = c1; lam = Math.max(lam / 4, 1e-7); if (end) break; } else { lam *= 5; if (lam > 1e7) break; } }
    return q.map(v => r1(v / R));
  };
}

// P: a puppet of his (puppet.js, the far legs too), not the one on the stage; poses: poses.json; FLOOR: puppet.js's
export function makeMoves(P, poses, FLOOR, only){
  const last = L => L.x.length - 2, was = P.moved, stand = poses.stand; P.moved = 0;
  const mean = (o, ns) => ns.reduce((t, n) => t + o[n][0], 0) / ns.length, HIND = ['back', 'backFar'], FORE = ['front', 'frontFar'];
  // a position as it is: its spine, where its paws are, its joints, which way its bones point
  const seen = q => { P.pose(q); const o = { q, T: P.spine.T.slice(), W: P.spine.W.slice(), H: P.spine.H.slice(), paw: {}, rest: {}, dir: {}, down: {} };
    for (const n of NAMES){ const L = P.legs[n]; o.paw[n] = L.x[last(L)].slice(); o.rest[n] = L.rest.map(r => r[1]); o.dir[n] = L.x.slice(1).map((p, i) => Math.atan2(p[1] - L.x[i][1], p[0] - L.x[i][0])); o.down[n] = o.paw[n][1] > FLOOR - 8; } return o; };
  const st = seen(stand), high = FLOOR - (st.T[1] + st.W[1]) / 2, s = high / HIGH;   // (s: his units a map unit)

  const solveLeg = solver(P, FLOOR), solve = (n, x, y, want, down, rest = st.rest[n], deep) => solveLeg(n, x, y, want, down, rest, deep);
  const spineAt = (T, W, head) => P.pose({ T, W, head, legs: Object.fromEntries(NAMES.map(n => [n, st.rest[n].map(v => v / R)])) });
  // a frame: the spine at T, W, the head turned as said, and the legs of the position `as`, with the paws in `paws` put where it says ([x, y])
  function frame(as, T, W, head, paws = {}, tailAt = as.q.tailAt || {}){
    spineAt(T, W, head); const legs = {};
    for (const n of NAMES){ const p = paws[n]; if (p) legs[n] = solve(n, p[0], p[1], as.dir[n], p[1] > FLOOR - 8, as.rest[n]); else legs[n] = as.q.legs[n].slice(); }
    return { T: T.map(r1), W: W.map(r1), head: r1(head), legs, tailAt: { ...tailAt } };
  }
  const tails = (a, b, u) => { const o = {}; for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) o[k] = +(((a || {})[k] || 0) * (1 - u) + ((b || {})[k] || 0) * u).toFixed(2); return o; };
  /* the tail between a position where it is behind him and one where it lies round in front (the Puppet's Lie): it goes round behind, never through him. First down and out
     along the floor, then its tip comes round, seen from the side as a hook that opens forward. Its points are where the handles' values (tailAt) put them: TAIL0 is where they
     are with none, from the rump's point, level, in the page's units (UNIT of them the solver's one); the tip's handle goes with the tip */
  const UNIT = 0.262, TAIL0 = { E: [-28, -85.3], Tt: [-37.2, 15], Et: [-12, -61.5] }, LEVEL = Math.atan2(SPINE_W[1] - SPINE_T[1], SPINE_W[0] - SPINE_T[0]);
  const spin = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], slope = (T, W) => Math.atan2(W[1] - T[1], W[0] - T[0]) - LEVEL;
  const tailPts = (v, T, W) => { const a = slope(T, W), g = k => [v[k + 'x'] || 0, v[k + 'y'] || 0], E = plus2(TAIL0.E, g('spE')); return { E: spin(E, a), Tt: spin(plus2(TAIL0.Tt, g('spTt')), a), Et: spin(plus2(plus2(TAIL0.Et, g('spE')), g('spEt')), a) }; };
  const tailVals = (q, T, W) => { const a = -slope(T, W), E = spin(q.E, a), Tt = spin(q.Tt, a), Et = spin(q.Et, a), e = [E[0] - TAIL0.E[0], E[1] - TAIL0.E[1]], o = { spE: e, spTt: [Tt[0] - TAIL0.Tt[0], Tt[1] - TAIL0.Tt[1]], spEt: [Et[0] - TAIL0.Et[0] - e[0], Et[1] - TAIL0.Et[1] - e[1]] }; return Object.fromEntries(Object.entries(o).flatMap(([k, v]) => [[k + 'x', +v[0].toFixed(2)], [k + 'y', +v[1].toFixed(2)]])); };
  const round = (A, B, u, T, W) => {
    const a = tailPts(A.q.tailAt || {}, A.T, A.W), b = tailPts(B.q.tailAt || {}, B.T, B.W), front = q => q.E[0] > 0, all = tails(A.q.tailAt, B.q.tailAt, u); if (front(a) === front(b)) return all;
    const f = (FLOOR - T[1]) * UNIT - 2, far = front(a) ? a : b, way = [front(a) ? b : a, { E: [-96, f], Tt: [-48, Math.min(f, 30)], Et: [-74, f] }, { E: [-62, f + 6], Tt: [-62, Math.min(f, 50)], Et: [-84, f + 4] }, { E: [-12, f + 10], Tt: [-62, Math.min(f + 6, 62)], Et: [-44, f + 10] }, far], at = [0, 0.42, 0.62, 0.8, 1], x = front(a) ? 1 - u : u;
    let i = 0; while (i < 3 && x > at[i + 1]) i++; const k = (x - at[i]) / (at[i + 1] - at[i]), q = {}; for (const n of ['E', 'Tt', 'Et']) q[n] = mix(way[i][n], way[i + 1][n], k); return { ...all, ...tailVals(q, T, W) };
  };
  const plus = (p, dx) => [p[0] + dx, p[1]], on = p => [p[0], FLOOR];

  // ---- walking and running
  function gait(G, label, o = {}){
    const { N } = G, sec = G.time / N, leg = n => G.legs[n], sink = high * G.low, yOf = (q, f) => st[q][1] + sink - at(G[q], f) * s * G.sway;
    // how far a paw on the floor may be from its leg's top, and so how far he goes in a frame, and where each paw lands
    const room = {}; for (const n of NAMES){ P.pose(stand); const L = P.legs[n], first = isBack(n) ? 1 : 0, len = L.def.len.slice(first, -1).reduce((a, b) => a + b, 0) * 0.965, off = L.x[first][0] - L.x[0][0], dy = L.x[first][1] - L.x[0][1]; let h = 0;
      for (let j = 0; j < leg(n).down; j++) h = Math.max(h, FLOOR - (yOf(isBack(n) ? 'T' : 'W', leg(n).land + j) + dy)); room[n] = { off, r: Math.sqrt(Math.max(0, len * len - h * h)) }; }
    const per = Math.min(G.per * s, ...NAMES.map(n => (isBack(n) ? 1.9 : 2) * room[n].r / leg(n).down)), D = per * N, k = per / (G.per * s), ahead = {};
    for (const n of NAMES){ const { off, r } = room[n]; ahead[n] = clamp(leg(n).ahead * s * k, Math.min(off + r, per * leg(n).down - r + off), off + r); }
    // f: frames along it. a0: where in the stride he is as he stands at first, b1: as he stands at the end. The body is at per × (f − a0)
    const landed = (n, f) => Math.floor((f - leg(n).land) / N + 1e-9) * N + leg(n).land, top = n => isBack(n) ? st.T[0] : st.W[0], spot = (n, l) => top(n) + ahead[n] + per * l, rel = n => st.paw[n][0] - top(n);
    const offIn = a => Math.max(...NAMES.map(n => { const d = leg(n).down, j = a - landed(n, a); return j < d ? Math.max(0, ahead[n] - per * d - (rel(n) - per * (d - j))) : j > d + (N - d) / 2 ? 1e3 : 0; }));
    const offOut = b => Math.max(...NAMES.map(n => { const d = leg(n).down, j = b - landed(n, b); return j < d ? Math.max(0, rel(n) + per * j - ahead[n]) : j < d + (N - d) * 0.28 ? 1e3 : Math.abs(rel(n)) * 0.1; }));
    const best = f => { let b = 0; for (let a = 0; a < N; a += 0.5) if (f(a) < f(b) - 1e-6) b = a; return b; }, a0 = best(offIn), b0 = best(offOut);
    let k0 = Math.ceil(Math.max(...NAMES.map(n => { const l = landed(n, a0); return a0 - l < leg(n).down ? l + leg(n).down : a0; })) - 1e-6); while (!G.keys.includes(mod(k0, N))) k0++;   // (the loop's first frame: every paw has left where Stand had it)
    const lastLand = (n, b) => b - landed(n, b) < leg(n).down ? landed(n, b) : landed(n, b) + N; let b1 = b0; while (Math.min(...NAMES.map(n => lastLand(n, b1))) < k0 + N - 0.01) b1 += N;
    // (walking and running his knees stay under his back, nearly as far as standing: gathered under him they stood up over it, a hump)
    const knee = (() => { P.pose(stand); const { T, W } = P.spine, a = Math.atan2(W[1] - T[1], W[0] - T[0]), k = P.legs.back.x[2]; return 0.8 * ((k[1] - T[1]) * Math.cos(a) - (k[0] - T[0]) * Math.sin(a)); })();
    const end = per * (b1 - a0), ease = N * 0.39, flow = G.stream && poses.runOut ? poses.runOut.tailAt : null;
    function moment(f, part){
      const w = part === 'in' ? smooth(clamp((f - a0) / ease, 0, 1)) : part === 'out' ? smooth(clamp((b1 - f) / ease, 0, 1)) : 1, dx = per * (f - a0), grow = (st.W[0] - st.T[0]) * ((G.long ? at(G.long, f) : 1) - 1) * w / 2;
      const T = [st.T[0] + dx - grow, st.T[1] + (yOf('T', f) - st.T[1]) * w], W = [st.W[0] + dx + grow, st.W[1] + (yOf('W', f) - st.W[1]) * w];
      // (his head goes level while the withers rise and sink, or, running, along with them by G.level of it)
      spineAt(T, W, stand.head); const M = P.spine.M, H = P.spine.H, len = Math.hypot(H[0] - W[0], H[1] - W[1]), hy = G.level === 1 ? st.H[1] + sink * 0.8 * w : st.H[1] + (W[1] - st.W[1]) * (1 - G.level), head = (Math.asin(clamp((hy - W[1]) / len, -1, 1)) - Math.atan2(W[1] - M[1], W[0] - M[0])) / R;
      const legs = {}; for (const n of NAMES){ const g = leg(n), d = g.down, l = landed(n, f), j = f - l, home = part === 'in' && l + 1e-6 < a0, fin = lastLand(n, b1), put = l => part === 'out' && Math.abs(l - fin) < 0.01 ? st.paw[n][0] + end : spot(n, l) - per * a0, here = home ? st.paw[n][0] : put(l);
        let x = here, y = FLOOR, t = j;
        if (j > d - 1 + 1e-6){ const from = home && a0 - l >= d ? a0 - l : d - 1, u = clamp((j - from) / ((part === 'out' ? Math.min(N, b1 - 0.4 - l) : N) - from), 0, 1); t = clamp(d - 1 + u * (N - d + 1), 0, N);
          const go = [0, ...g.go, 1], up = [0, ...g.up, 0], i = Math.min(Math.floor(t - d + 1), go.length - 2), v = t - d + 1 - i; x = here + (put(l + N) - here) * (go[i] + (go[i + 1] - go[i]) * v); y = FLOOR - (up[i] + (up[i + 1] - up[i]) * v) * s * g.high * (u > 0.8 ? 1 - (u - 0.8) * 2 : 1); }
        const i = Math.floor(t), v = t - i, A = g.dir[mod(i, N)], B = g.dir[mod(i + 1, N)], want = A.map((a, c) => (a + wrap((B[c] - a) * R) / R * v) * R), L = P.legs[n];
        if (isBack(n)){   // (the map's first bone runs from the tail point to 2; his has the hip between)
          const q = st.rest[n][0] + Math.atan2(P.spine.M[1] - P.spine.T[1], P.spine.M[0] - P.spine.T[0]), h = [P.spine.T[0] + Math.cos(q) * L.def.len[0], P.spine.T[1] + Math.sin(q) * L.def.len[0]], z = 56 * s; want[0] = Math.atan2(P.spine.T[1] + Math.sin(want[0]) * z - h[1], P.spine.T[0] + Math.cos(want[0]) * z - h[0]); want.unshift(q); }
        legs[n] = solve(n, x, y, want, y > FLOOR - 0.01, st.rest[n], knee); }
      const t = flow ? tails(stand.tailAt, { ...(stand.tailAt || {}), ...flow }, w) : { ...(stand.tailAt || {}) }; t.spEx = +((t.spEx || 0) + Math.sin(f / N * 2 * Math.PI) * 5 * w).toFixed(2);
      return { T: T.map(r1), W: W.map(r1), head: r1(head), legs, tailAt: t };
    }
    // when he is there: slower as he gets going and as he stops
    const clock = f => f - a0 < G.set ? 2 * G.set * Math.sqrt(Math.max(0, f - a0) / G.set) - G.set : b1 - f < G.stop ? b1 - a0 - (2 * G.stop * Math.sqrt(Math.max(0, b1 - f) / G.stop) - G.stop) : f - a0;
    const keys = (a, b) => { const o = []; for (let f = Math.ceil(a); f < b - 1e-6; f++) if (G.keys.includes(mod(f, N))) o.push(f); return o; };
    const loop = keys(k0, k0 + N), all = [...keys(a0 + 0.9, k0).map(f => [f, 'in']), ...loop.map(f => [f, 'loop']), ...keys(k0 + N, b1 - 2.9).map(f => [f, 'out']), [b1 - 2, 'out'], [b1 - 1, 'out']];
    let t = clock(a0); const frames = all.map(([f, part]) => { const c = clock(f), d = c - t; t = c; return { t: r3(d * sec), part, pose: moment(f, part) }; });
    return { label, from: 'stand', to: 'stand', dx: r1(end), end: r3((clock(b1) - t) * sec), loop: { t: r3((k0 + N - loop[loop.length - 1]) * sec), dx: r1(D) }, frames };
  }

  // ---- from one position to another: the paws stay while the body starts, step, and are down where the other has them before it arrives
  const between = (from, to, label, time = 0.95, o = {}) => {
    const A = seen(poses[from]), B = seen(poses[to]), dx = o.dx ?? mean(A.paw, o.hold || HIND) - mean(B.paw, o.hold || HIND), body = (u, k) => mix(A[k], plus(B[k], dx), u), head = u => A.q.head + ((B.q.head ?? 0) - A.q.head) * u;
    const f1 = frame(A, body(0.38, 'T'), body(0.38, 'W'), head(0.3), Object.fromEntries(NAMES.filter(n => A.down[n]).map(n => [n, on(A.paw[n])])), tails(A.q.tailAt, B.q.tailAt, 0.35));
    const f2 = frame(B, body(0.78, 'T'), body(0.78, 'W'), head(0.75), Object.fromEntries(NAMES.map(n => [n, B.down[n] ? on(plus(B.paw[n], dx)) : [B.paw[n][0] + dx, Math.min(B.paw[n][1], FLOOR)]])), tails(A.q.tailAt, B.q.tailAt, 0.75));
    return { label, from, to, dx: r1(dx), end: r3(time * 0.3), frames: [{ t: r3(time * 0.35), pose: f1 }, { t: r3(time * 0.35), pose: f2 }] };
  };
  // ---- down to sit, and up again: one paw at a time. ns: the legs that walk, the others stay where they are; at: when each of them has put its paw down and how far the body
  // and the folding of the legs are by then. Every frame has its paws on the floor (the solver lifts a paw between two places) and the knees under the line of his back
  const paces = (from, to, label, time, ns, at) => {
    const A = seen(poses[from]), B = seen(poses[to]), stay = ns === HIND ? FORE : HIND, dx = mean(A.paw, stay) - mean(B.paw, stay);
    const deep = q => { const a = Math.atan2(q.W[1] - q.T[1], q.W[0] - q.T[0]); P.pose(q.q); return Math.min(...HIND.map(n => { const k = P.legs[n].x[2]; return (k[1] - q.T[1]) * Math.cos(a) - (k[0] - q.T[0]) * Math.sin(a); })); }, knee = 0.9 * Math.min(deep(A), deep(B));
    let t = 0; const frames = at.map(([when, u, fold, steps, tail]) => {
      const T = mix(A.T, plus(B.T, dx), u), W = mix(A.W, plus(B.W, dx), u), head = A.q.head + (B.q.head - A.q.head) * u; spineAt(T, W, head); const legs = {};
      for (const n of NAMES){ const i = ns.indexOf(n), k = i < 0 ? u : steps[i], x = A.paw[n][0] + (B.paw[n][0] + dx - A.paw[n][0]) * k; legs[n] = solve(n, x, FLOOR, A.dir[n].map((a, j) => a + wrap(B.dir[n][j] - a) * fold), true, A.rest[n].map((v, j) => v + (B.rest[n][j] - v) * fold), isBack(n) ? knee : undefined); }
      const f = { t: r3((when - t) * time), pose: { T: T.map(r1), W: W.map(r1), head: r1(head), legs, tailAt: round(A, B, tail ?? u, T, W) } }; t = when; return f; });
    return { label, from, to, dx: r1(dx), end: r3((1 - t) * time), frames };
  };
  // ---- there and back: into the position, held, out of it again the way he came
  const visit = (from, to, label, { time = 0.95, hold = 1, back = time, extra } = {}) => {
    const a = between(from, to, '', time), b = between(to, from, '', back), B = poses[to], far = a.dx, held = { T: plus(B.T, far).map(r1), W: plus(B.W, far).map(r1), head: B.head, legs: structuredClone(B.legs), tailAt: { ...(B.tailAt || {}), ...extra } }, go = f => ({ ...f, pose: { ...f.pose, T: plus(f.pose.T, far).map(r1), W: plus(f.pose.W, far).map(r1) } });
    return { label, from, to: from, dx: r1(far + b.dx), end: b.end, frames: [...a.frames, { t: a.end, pose: held }, { t: hold, pose: structuredClone(held) }, ...b.frames.map(go)] };
  };
  // ---- a jump: down on all four paws, off the hind ones, through the air, onto the front ones, and up
  function jump(label, { far = 2.6, high = 1 } = {}){
    const C = seen(poses.crouch), O = seen(poses.takeoff), A = seen(poses.air), L = seen(poses.land), long = st.W[0] - st.T[0], dx = long * far, pin = (ns, d) => Object.fromEntries(ns.map(n => [n, on(plus(st.paw[n], d))])), mid = q => (q.T[0] + q.W[0]) / 2;
    const low = (u, d, lean) => { const T = mix(st.T, C.T, u), W = mix(st.W, C.W, u), c = mid(st) - (T[0] + W[0]) / 2 + lean + d; return [plus(T, c), plus(W, c)]; };
    const [T1, W1] = low(0.75, 0, -14), o = mean(st.paw, HIND) - mean(O.paw, HIND), l = mean(st.paw, FORE) + dx - mean(L.paw, FORE), [T5, W5] = low(0.6, dx, 10), x3 = ((mid(O) + o) + (mid(L) + l)) / 2 - mid(A), up = q => [q[0] + x3, q[1] * high + (1 - high) * 40];
    return { label, from: 'stand', to: 'stand', dx: r1(dx), end: 0.36, frames: [
      { t: 0.36, pose: frame(C, T1, W1, C.q.head - 6, pin(NAMES, 0), tails(stand.tailAt, C.q.tailAt, 0.7)) },
      { t: 0.17, pose: frame(O, plus(O.T, o), plus(O.W, o), O.q.head, pin(HIND, 0), tails(stand.tailAt, A.q.tailAt, 0.5)) },
      { t: 0.22, pose: frame(A, up(A.T), up(A.W), A.q.head, {}, A.q.tailAt) },
      { t: 0.22, pose: frame(L, plus(L.T, l), plus(L.W, l), L.q.head, pin(FORE, dx), tails(A.q.tailAt, stand.tailAt, 0.3)) },
      { t: 0.13, pose: frame(C, T5, W5, C.q.head, pin(NAMES, dx), tails(A.q.tailAt, stand.tailAt, 0.6)) }] };
  }
  // ---- over onto his back, kicking, and up (ROLL). A moment of it as it was drawn, in his units: the spine, the joints, the tail
  const rolled = m => {
    const [, tx, ty, wx, wy, hd, lid, rot, bn, fn, bf, ff, tl] = m, u = ([x, y]) => [x / UNIT, FLOOR + (y - 250) / UNIT], low = q => [q[0], Math.min(q[1], FLOOR - 26)], T = low(u([tx, ty])), W = low(u([wx, wy])); spineAt(T, W, 0);
    const S = P.spine, sb = Math.atan2(S.M[1] - S.T[1], S.M[0] - S.T[0]), sf = Math.atan2(S.W[1] - S.M[1], S.W[0] - S.M[0]), legs = {};
    for (const [n, D] of [['back', bn], ['front', fn], ['backFar', bf], ['frontFar', ff]]){ const A = D.map(v => v * R), back = isBack(n); legs[n] = A.map((a, i) => wrap(a - (i ? A[i - 1] : back ? sb + 90 * R : sf)) / R); if (back) legs[n].unshift(90); }
    return { T, W, head: wrap(hd * R - sf) / R, legs, lid, rot, tail: { E: tl.slice(0, 2), Tt: tl.slice(2, 4), Et: tl.slice(4) } }; };
  const held = (n, L) => L.map((v, i) => { const [lo, hi] = P.legs[n].def.lim[i][1]; return r1(clamp(v, lo / R, hi / R)); });
  // (his face as the page turns it, see pupStep: what its own turn, `turn`, has to add to it so it lies as it was drawn)
  const faceOf = (T, W, head) => { const a = Math.atan2(W[1] - T[1], W[0] - T[0]), by = wrap(a - LEVEL + Math.PI / 2) - Math.PI / 2, was = 0.45 * Math.sin(by / 2) + 0.5 * (head + 10.5) * R, back = smooth(clamp((-Math.cos(a) - 0.3) / 0.6, 0, 1)); return (was * back + clamp(0.3 * was, -0.12, 0.12) * (1 - back)) / R; };
  const onBack = m => { const q = rolled(m), legs = Object.fromEntries(NAMES.map(n => [n, held(n, q.legs[n])])), x = (st.T[0] + st.W[0] - q.T[0] - q.W[0]) / 2; q.T[0] += x; q.W[0] += x; return { T: q.T.map(r1), W: q.W.map(r1), head: r1(q.head), legs, tailAt: { ...tailVals(q.tail, q.T, q.W), turn: r1(q.rot - faceOf(q.T, q.W, q.head)), ...(q.lid ? { lid: q.lid } : {}) } }; };
  function roll(rows, from, to, label, slow){
    const A = poses[from], B = poses[to], a = rolled(rows[0]), z = rolled(rows[rows.length - 1]), all = rows[rows.length - 1][0], x0 = A.T[0] - a.T[0], dx = r1(z.T[0] + x0 - B.T[0]);   // (the tail point is where he goes round)
    const S0 = seen(A), S1 = seen(B), face = (v, q) => (v.turn || 0) + faceOf(q.T, q.W, q.head), fa = face(A.tailAt || {}, A), fb = face(B.tailAt || {}, B), down = [A, B].map((q, i) => Math.cos(Math.atan2(q.W[1] - q.T[1], q.W[0] - q.T[0])) > 0 ? [S0, S1][i] : null);
    const off = (k, c, u) => { const p = (c ? 0 : x0), e = [A[k][c] - a[k][c] - p, B[k][c] + (c ? 0 : dx) - z[k][c] - p]; return p + e[0] + (e[1] - e[0]) * u; }, turnBy = (p, q) => wrap((q - p) * R) / R;
    let t = 0; const frames = rows.slice(1, -1).map(m => {
      const u = smooth(m[0] / all), q = rolled(m), T = [0, 1].map(c => q.T[c] + off('T', c, u)), W = [0, 1].map(c => q.W[c] + off('W', c, u)), head = q.head + turnBy(a.head, A.head) * (1 - u) + turnBy(z.head, B.head) * u, legs = {}; T[1] = Math.min(T[1], FLOOR - 14); W[1] = Math.min(W[1], FLOOR - 14);
      for (const n of NAMES) legs[n] = held(n, A.legs[n].map((v, i) => v + (B.legs[n][i] - v) * u));   // (his legs fold over from the one position into the other: as drawn, they bent there as no leg of his can)
      // (sitting still, or nearly again: his hind paws where Sit has them)
      const side = down[0] && m[0] < all * 0.2 ? [S0, 0] : down[1] && m[0] > all * 0.72 ? [S1, dx] : null; if (side){ spineAt(T, W, head); for (const n of HIND) legs[n] = solve(n, side[0].paw[n][0] + side[1], FLOOR, side[0].dir[n], true, side[0].rest[n]); }
      const tailAt = { ...tails(A.tailAt, B.tailAt, u),  lid: r1(Math.max(q.lid, ((A.tailAt || {}).lid || 0) * (1 - u) + ((B.tailAt || {}).lid || 0) * u)), turn: r1(q.rot + (fa - a.rot) * (1 - u) + (fb - z.rot) * u - faceOf(T, W, head)) };
      const f = { t: r3((m[0] - t) * slow), pose: { T: T.map(r1), W: W.map(r1), head: r1(head), legs, tailAt } }; t = m[0]; return f; });
    return { label, from, to, dx, end: r3((all - t) * slow), frames };
  }
  const KICK_FAR = 0.6;
  function kick(label){
    const B = poses.spine, z = rolled(ROLL.down[ROLL.down.length - 1]), f = (t, m) => { const q = rolled(m), d = (k, c) => r1(B[k][c] + (q[k][c] - z[k][c])); return { t, part: 'loop', pose: { T: [d('T', 0), d('T', 1)], W: [d('W', 0), d('W', 1)], head: r1(B.head + q.head - z.head), legs: Object.fromEntries(NAMES.map(n => [n, held(n, q.legs[n].map((v, i) => B.legs[n][i] + wrap((v - z.legs[n][i]) * R) / R))])), tailAt: { ...(B.tailAt || {}), lid: q.lid, turn: r1(((B.tailAt || {}).turn || 0) + q.rot - z.rot) } } }; }, F = [f(0.17, ROLL.kick[0]), f(0.21, ROLL.kick[1])];
    // (the far hind leg does what the near one does in the other frame, so they kick in turn: as drawn it went down through the floor, and flipped over to its other side)
    F.forEach((q, i) => { q.pose.legs.backFar = held('backFar', B.legs.backFar.map((v, j) => v + KICK_FAR * (F[1 - i].pose.legs.back[j] - B.legs.back[j]))); });
    return { label, from: 'spine', to: 'spine', dx: 0, end: 0.3, loop: { t: 0.19, dx: 0 }, frames: F };
  }
  // ---- looking at you: sitting, his head tipped to one side, then to the other, as Gav does
  function tilt(label){ const B = poses.sit, t = (B.tailAt || {}).turn || 0, f = (s, by, on) => ({ t: s, pose: { T: B.T.slice(), W: B.W.slice(), head: r1(B.head + on), legs: structuredClone(B.legs), tailAt: { ...(B.tailAt || {}), turn: r1(t + by) } } });
    return { label, from: 'sit', to: 'sit', dx: 0, end: 0.9, frames: [f(0.9, -11, -3), f(0.6, -11, -3), f(1.2, 11, 2), f(0.6, 11, 2)] }; }
  // ---- washing: sitting, a front paw up at the mouth, the tongue down along it and back, as often as he likes
  function wash(label){
    const B = seen(poses.sit), h = B.q.head, to = (head, x, y, tongue, lid = 1) => { spineAt(B.T, B.W, h + 14); const H = P.spine.H.slice(), q = frame({ ...B, dir: { ...B.dir, front: [70, 20, -40, 60, 95].map(v => v * R) } }, B.T, B.W, h + head, { front: [H[0] + x, H[1] + y] }, { ...(B.q.tailAt || {}), lid, tongue }); for (const n of NAMES) if (n !== 'front') q.legs[n] = B.q.legs[n].slice(); return q; };
    return { label, from: 'sit', to: 'sit', dx: 0, end: 0.4, loop: { t: 0.28, dx: 0 }, frames: [
      { t: 0.45, part: 'in', pose: to(8, 60, 88, 0, 0.6) },
      { t: 0.3, part: 'loop', pose: to(14, 58, 84, 0) }, { t: 0.24, part: 'loop', pose: to(20, 58, 88, 1) }, { t: 0.34, part: 'loop', pose: to(10, 58, 72, 1) },
      { t: 0.3, part: 'out', pose: to(6, 62, 130, 0, 0.3) }] };
  }
  const MAKE = {
    walk: () => gait(WALK, 'Walk'), run: () => gait(RUN, 'Run'), jump: () => jump('Jump'), hop: () => jump('Small jump', { far: 1.7, high: 0.45 }),
    standSit: () => paces('stand', 'sit', 'Stand → Sit', 1.25, FORE, [[0.2, 0.1, 0.1, [0.45, 0]], [0.4, 0.3, 0.3, [0.45, 1]], [0.6, 0.58, 0.58, [1, 1]], [0.8, 0.85, 0.85, [1, 1]]]), sitStand: () => paces('sit', 'stand', 'Sit → Stand', 1.15, FORE, [[0.2, 0.16, 0.18, [0, 0]], [0.42, 0.44, 0.46, [0, 0.6]], [0.64, 0.74, 0.74, [1, 0.6]], [0.82, 0.92, 0.92, [1, 1]]]), standLie: () => paces('stand', 'lie', 'Stand → Lie', 1.35, FORE, [[0.22, 0.2, 0.2, [0, 0]], [0.44, 0.48, 0.48, [0, 0.9]], [0.64, 0.74, 0.74, [0.9, 0.9]], [0.82, 0.92, 0.92, [1, 1]]]), lieStand: () => paces('lie', 'stand', 'Lie → Stand', 1.25, FORE, [[0.2, 0.12, 0.12, [0, 0.1]], [0.42, 0.38, 0.38, [0.1, 1]], [0.62, 0.66, 0.66, [1, 1]], [0.82, 0.9, 0.9, [1, 1]]]),
    sitLie: () => paces('sit', 'lie', 'Sit → Lie', 1.2, FORE, [[0.24, 0.2, 0.2, [0, 0.5]], [0.46, 0.46, 0.46, [0.6, 0.5]], [0.66, 0.74, 0.74, [0.6, 1]], [0.84, 0.93, 0.93, [1, 1]]]), lieSit: () => paces('lie', 'sit', 'Lie → Sit', 1.2, FORE, [[0.18, 0.1, 0.1, [0, 0.4]], [0.4, 0.34, 0.34, [0.5, 0.4]], [0.6, 0.62, 0.62, [0.5, 1]], [0.8, 0.88, 0.88, [1, 1]]]),
    standCrouch: () => between('stand', 'crouch', 'Stand → Crouch', 0.8), crouchStand: () => between('crouch', 'stand', 'Crouch → Stand', 0.8),
    lieSleep: () => between('lie', 'sleep', 'Lie → Asleep', 1.6), sleepLie: () => between('sleep', 'lie', 'Asleep → Lie', 1.2),
    stretching: () => visit('stand', 'stretch', 'Stretch', { time: 1.3, hold: 1.1, extra: { lid: 1 } }), scare: () => visit('stand', 'scared', 'Scared', { time: 0.34, hold: 0.9, back: 0.9 }), washing: () => wash('Wash'),
    sitSpine: () => roll(ROLL.down, 'sit', 'spine', 'Sit → On spine', 1.15), spineSit: () => roll(ROLL.up, 'spine', 'sit', 'On spine → Sit', 1.15), kicking: () => kick('Kick'), tilting: () => tilt('Tilt his head'),
  };
  if (only === 'spine'){ const q = onBack(ROLL.down[ROLL.down.length - 1]); P.moved = was; P.pose(stand); return q; }   // (the position itself, on his back)
  const out = {}; for (const id in MAKE) if (!only || only.includes(id)) try { out[id] = MAKE[id](); } catch (e) { console.warn('puppet: not made', id, e); }
  P.moved = was; P.pose(stand); return out;
}
/* His positions on the floor with the bones he has now: where a paw stood on the floor with the bones a position was made for (drawn: puppet.js's start values)
   and now hangs over it or sinks in (his legs were made shorter or longer after), it is put back down, the leg bent as it was, and the spine comes down where
   the legs no longer reach. One that stands on the floor as he is now is left alone. Gives the positions changed */
export function grounded(P, drawn, list, FLOOR){
  const out = {}, was = P.moved; P.moved = drawn.moved = 0;
  for (const id in list){ const q = list[id], on = {}, off = {}; drawn.pose(q); for (const n of NAMES){ const x = drawn.legs[n].x, y = x[x.length - 2][1]; on[n] = Math.abs(y - FLOOR) < 9; }
    P.pose(q); const now = {}; for (const n of NAMES){ const x = P.legs[n].x, y = x[x.length - 2][1]; now[n] = x[x.length - 2].slice(); off[n] = Math.abs(y - FLOOR) > 5; }
    const fix = NAMES.filter(n => on[n] && off[n]); if (!fix.length || NAMES.some(n => on[n] && !off[n] && fix.includes(n.endsWith('Far') ? n.slice(0, -3) : n + 'Far'))) continue;
    const T = q.T.slice(), W = q.W.slice(), x = {}; drawn.pose(q); for (const n of NAMES) x[n] = drawn.legs[n].x[drawn.legs[n].x.length - 2][0];
    for (const [end, a, i0] of [[T, 'back', 1], [W, 'front', 0]]){ const ns = fix.filter(n => n.startsWith(a)); if (!ns.length) continue; const L = P.legs[a], len = L.def.len.slice(i0, -1).reduce((t, v) => t + v, 0) * 0.97; let low = 0;
      // (what the paws are under is nearer the floor by as much as the legs are shorter, or stays, where they reach as it is)
      for (const n of ns){ const tx = P.legs[n].x[i0][0], ty = P.legs[n].x[i0][1], c = clamp(x[n], tx - len * 0.5, tx + len * 0.5); x[n] = c; low = Math.max(low, FLOOR - ty - Math.sqrt(len * len - (c - tx) ** 2)); } end[1] += low; }
    P.pose({ ...q, T, W }); const made = solver(P, FLOOR), legs = structuredClone(q.legs); for (const n of fix){ const L = P.legs[n], dir = L.x.slice(1).map((p, i) => Math.atan2(p[1] - L.x[i][1], p[0] - L.x[i][0])), rest = L.rest.map(v => v[1]); legs[n] = made(n, x[n], FLOOR, dir, true, rest); }
    out[id] = { ...q, T: T.map(r1), W: W.map(r1), legs }; }
  P.moved = was; return out;
}
// asleep: as he lies, his front legs stretched a little further and his head down on them (made from Lie until it is one of his own positions)
export function asleepFrom(P, lie, FLOOR){
  const was = P.moved; P.moved = 0; P.pose(lie); const { T, W } = P.spine, W1 = [W[0] + 20, W[1] + 4], legs = {}; for (const n of ['front', 'frontFar']){ const X = P.legs[n].x; legs[n] = Object.fromEntries([X.length - 2, X.length - 1].map(i => [i, [X[i][0] + 60, X[i][1]]])); }
  const q = P.place(P.place(lie, { T: T.slice(), W: W1, legs }), { H: [W1[0] + 78, FLOOR - 41] }); P.moved = was; return { ...q, tailAt: { ...(lie.tailAt || {}), lid: 1, paws: 1 } };   // (paws: his front legs from 3 down over his face)
}
