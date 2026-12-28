// fitmap.js stand|walk|run [out.json] : Gav's walk and run as the mapper's video sets have them, exactly (the user, 2026-12-27: "fit the
// walk and run into Gav but use the mapping exactly", and Gav takes the new cat's proportions: "keep everything from the new cat and change
// gav to be the new cat size proportions").
//   stand: Stand with the video cat's bones (legBones is Stand's: every position's legs get them): each leg's bones as long as the
//          mapper's locked ones (reference/legs-lock.js), its paw where it was, its joints bent as before; the withers and
//          the tail point as high over the floor as the walk's on average (the hips higher than the withers, as the video cat's), the head,
//          the shoulders and the tail's tip going with them. Writes { shape: S.shapes.stand, tailLength } (the tail as long as the walk's)
//   walk:  the walk's 18 moments (walkK1 … walkK18), each frame of reference/walk-video/map.json: every point of it where the frame has
//          it (the head, the withers, the middle of the back, the tail point, the tail's tip, every leg's points and its toe's turn), then
//          the back's and the tail's handles (spHn … spEt) where the frame has them
//   run:   the run's 12 (runK1 … runK12) from reference/run-video/map.json, the same way
// The frames are put on Gav at one size for both (his standing back, withers to tail point, as long as the walk mapping's median one), their
// floor on his: a paw standing on the mapper's floor stands on his. Along it, each set's body (half way between the withers and the tail
// point) on average where standing's is. Writes { out: { name: state } , report } for tools/jumpmap/putstates.py (default
// reference/<set>/<gait>fit.json). Walk and run go where their fitted frames are now (ANCHOR=stand: by Stand, as at first). Serve the project on 8765 first (never the edit server): cd tools/furcheck && node ../blendmap/fitmap.js walk
const { open } = require('../furcheck/common'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), ARGS = process.argv.slice(2), GAIT = ARGS.find(a => ['stand', 'walk', 'run'].includes(a)) || 'walk';
const SET = { stand: 'walk-video', walk: 'walk-video', run: 'run-video' }[GAIT], N = { stand: 18, walk: 18, run: 12 }[GAIT];
const OUT = ARGS.find(a => a.endsWith('.json')) || path.join(ROOT, 'reference', SET, GAIT + 'fit.json');
const MAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', SET, 'map.json'), 'utf8'));
const WALK = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'walk-video', 'map.json'), 'utf8'));
const FR = Array.from({ length: N }, (_, i) => MAP[String(i + 1)]), WF = Array.from({ length: 18 }, (_, i) => WALK[String(i + 1)]);
const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), med = v => { const s = v.slice().sort((a, b) => a - b); return s[s.length >> 1]; }, mean = v => v.reduce((a, b) => a + b, 0) / v.length;
const GAV_BACK = 98.09;   // Gav's standing back, withers to tail point (2026-12-27)
const S = GAV_BACK / med(WF.map(f => d(f.spine[0], f.spine[2])));   // (Gav units a mapper unit: 0.843)
const PAW_Y = 320 - 4.8;   // a paw standing on the mapper's floor (its pawR above it)
// the walk's bones in Gav's units: front [withers → shoulder, shoulder → elbow, elbow → wrist, wrist → paw], back [tail point → knee, knee → hock, hock → ankle, ankle → paw]
// (the mapper's locked lengths, reference/legs-lock.js, the user 2026-12-28: till then the median of the walk's frames)
const bones = pr => require('../../reference/legs-lock.js').LEG_LOCK[pr].slice(0, 4).map(v => +(v * S).toFixed(2));
const BONES = { f: bones('f'), b: bones('b') };
const bz = (P, t) => [0, 1].map(j => (1 - t) ** 3 * P[0][j] + 3 * (1 - t) ** 2 * t * P[1][j] + 3 * (1 - t) * t * t * P[2][j] + t ** 3 * P[3][j]);
const tailLen = f => { const P = [f.tail[0], f.h.Tt, f.h.Et, f.tail[2]]; let l = 0; for (let i = 1; i <= 40; i++) l += d(bz(P, i / 40), bz(P, (i - 1) / 40)); return l * S; };
const LOWER = +(process.env.LOWER || 0);   // stand: the withers and the tail point this much lower than the walk's average (legs more bent)
const HIGH = { W: mean(WF.map(f => (PAW_Y - f.spine[0][1]) * S)) - LOWER, T: mean(WF.map(f => (PAW_Y - f.spine[2][1]) * S)) - LOWER }, TAIL = med(WF.map(tailLen));
const MIDX = mean(FR.map(f => (f.spine[0][0] + f.spine[2][0]) / 2));
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: 1, url: 'http://127.0.0.1:8765/cat-stretch.html' });
  // a frame's own leg layers, where they differ from its shape group's (zbf … zfn as in SHAPE_DEFAULT: 4 on top; zbelly 2.5, a leg under it goes
  // behind the body): each frame's number, from 1. Run 5 and 6: the near hind leg reaches forward under the near front leg (the user 2026-12-28)
  const LAYERS = { walk: {}, run: { 5: { zbn: 2.75 }, 6: { zbn: 2.75 } } }[GAIT] || {};
  const res = await pg.evaluate(([GAIT, FR, SC, PAW_Y, BONES, HIGH, TAIL, MIDX, TL, LAYERS, process_ANCHOR]) => {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k], len = a => Math.hypot(a[0], a[1]);
    // (no room for the body's circles while fitting: gaitRoom lifts the spine over a frame's own values as the cat plays, worked out from all the
    // frames, so fitted with it on the frames fought the lift as it changed under them, and a refit put the tail point 60 down, 2026-12-28)
    window.gaitRoom = () => null;
    editGroup = 'stand'; stateEdit = null; refreshShapes();
    const St = freeLook().at, FLOOR = { f: St.fn3[1], b: St.bn4[1] };   // (a paw on the floor: its point's height, front and back)
    // a chain from its top (Q[0], held) to its end (Q[n], held), each bone as long as L, bent as it starts
    const fabrik = (Q, L) => { Q = Q.map(q => q.slice()); const A = Q[0].slice(), Z = Q[Q.length - 1].slice(), n = Q.length - 1;
      for (let it = 0; it < 120; it++){
        Q[n] = Z.slice(); for (let j = n - 1; j >= 0; j--){ const e = len(sub(Q[j], Q[j + 1])) || 1e-6; Q[j] = add(Q[j + 1], mul(sub(Q[j], Q[j + 1]), L[j] / e)); }
        Q[0] = A.slice(); for (let j = 0; j < n; j++){ const e = len(sub(Q[j + 1], Q[j])) || 1e-6; Q[j + 1] = add(Q[j], mul(sub(Q[j + 1], Q[j]), L[j] / e)); }
      } return Q; };
    const residual = (tg, L) => { let worst = 0, at = ''; const per = {}; for (const k in tg){ if (!L[k]) continue;
      const e = tg[k].length === 2 ? len(sub(tg[k], L[k])) : Math.abs(((tg[k][0] - L[k][0]) % 360 + 540) % 360 - 180) / 10; per[k] = +e.toFixed(1); if (e > worst){ worst = e; at = k; } }
      return { worst: +worst.toFixed(1), at, per }; };
    // a last pass on what freeSettle left (it stops a point once a few rounds bring it no nearer; a front wrist's own value moves it half as
    // far, and it stopped 6 short): each point's own values stepped straight at its miss, a step halved when it overshoots, the best kept
    const polish = (tg, obj) => { const ids = Object.keys(tg).filter(k => tg[k].length === 2 && /^([fb][nf][0-4]|head|W|M|T|E)$/.test(k)), gain = {};
      const err = () => { const L = freeLook().at; let t = 0; for (const k of ids) if (L[k]) t += len(sub(tg[k], L[k])) ** 2; return t; };
      let best = { e: err(), keep: { ...obj } };
      for (let it = 0; it < 40; it++){ const L = freeLook();
        for (const id of ids){ if (!L.at[id]) continue; const e = sub(tg[id], L.at[id]); if (len(e) < 0.2) continue;
          for (const a of freeAxes(id, L)){ const x = e[0] * a.d[0] + e[1] * (a.d[1] || 0); freeAdd(a, x * (gain[id] ?? 1)); } }
        refreshShapes(); const e = err();
        if (e < best.e - 1e-3){ best = { e, keep: { ...obj } }; for (const id of ids) gain[id] = Math.min(2, (gain[id] ?? 1) * 1.15); }
        else { for (const k in obj) delete obj[k]; Object.assign(obj, best.keep); refreshShapes(); for (const id of ids) gain[id] = (gain[id] ?? 1) * 0.5; }
        if (best.e < 0.05) break; }
      for (const k in obj) delete obj[k]; Object.assign(obj, best.keep); refreshShapes(); };
    if (GAIT === 'stand'){
      const before = { ...S.shapes.stand };
      { const rs = refreshShapes; refreshShapes = () => { TOP_REF.of = null; rs(); }; }   // (Stand's bones are its own: legTops keeps them while its shape is the same object, changed in place)
      const dW = FLOOR.f - HIGH.W - St.W[1], dT = FLOOR.b - HIGH.T - St.T[1], tg = {};
      tg.W = add(St.W, [0, dW]); tg.head = add(St.head, [0, dW]); tg.M = add(St.M, [0, (dW + dT) / 2]); tg.T = add(St.T, [0, dT]); tg.E = add(St.E, [0, dT]);
      for (const l of ['fn', 'ff']){ const Q = fabrik([add(St[l + '0'], [0, dW]), ...[1, 2].map(i => add(St[l + i], [0, dW * (1 - i / 3)])), St[l + '3']], BONES.f.slice(1));
        Q.forEach((q, i) => { tg[l + i] = q; }); tg[l + 'a'] = St[l + 'a'].slice(); }
      for (const l of ['bn', 'bf']){ const Q = fabrik([tg.T, ...[1, 2, 3].map(i => add(St[l + i], [0, dT * (1 - i / 4)])), St[l + '4']], BONES.b);
        Q.forEach((q, i) => { if (i) tg[l + i] = q; }); tg[l + '0'] = tg.T.slice(); tg[l + 'a'] = St[l + 'a'].slice(); }
      for (let i = 0; i < 12; i++) freeSettle(tg, i % 2 ? 'fn1' : 'W');
      polish(tg, S.shapes.stand);
      refreshShapes(); legTops(); const L1 = freeLook().at;
      const shape = Object.fromEntries(Object.entries(S.shapes.stand).filter(([k, v]) => typeof v === 'number' && Math.abs(v - (before[k] ?? 0)) > 1e-4).map(([k, v]) => [k, +v.toFixed(3)]));
      return { shape, tailLength: +(TAIL / tailRef()).toFixed(3), report: { stand: residual(tg, L1) }, bones: legBones(), want: BONES };
    }
    const NAME = GAIT === 'walk' ? 'walkK' : 'runK', GROUP = GAIT === 'walk' ? 'walk' : 'run';
    // where the frames go: by default where they are now, the set's spine (withers, tail point) on average where its fitted frames have it, so
    // a refit after the mapping changes keeps the gait in its place (the walk and the run were placed by Stand's body when first fitted; Stand
    // has changed since, and walk and run frames must not depend on it, the user 2026-12-28). ANCHOR=stand: by Stand's body, as at first
    let OX = (St.W[0] + St.T[0]) / 2 - MIDX * SC, FB = FLOOR.b;
    if (process_ANCHOR !== 'stand' && FR.every((f, i) => S.states[NAME + (i + 1)])){
      const xs = [], ys = [];
      FR.forEach((f, i) => { editGroup = GROUP; stateEdit = NAME + (i + 1); refreshShapes(); const at = freeLook().at;
        xs.push((at.W[0] + at.T[0]) / 2 - (f.spine[0][0] + f.spine[2][0]) / 2 * SC); ys.push(at.W[1] - (f.spine[0][1] - PAW_Y) * SC, at.T[1] - (f.spine[2][1] - PAW_Y) * SC); });
      const mn = v => v.reduce((a, b) => a + b, 0) / v.length; OX = mn(xs); FB = mn(ys);
    }
    const g = (q, k) => [OX + q[0] * SC, FB + (q[1] - PAW_Y) * SC + (k === undefined ? 0 : (FLOOR.f - FLOOR.b) * k / 3)];   // (k: a front leg's point, its paw on the front paws' floor)
    const deg = (a, b) => [Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI];
    const HANDLES = ['Hn', 'Wn', 'Wb', 'Mw', 'Mt', 'Tb', 'Tt', 'Et'];
    // the tail's tip and handles: the frame's tail, its shape, at Gav's length (it is one length in every position, TAIL_GIVE: the mapped
    // ones are 83 to 109): scaled about its root
    let kT = 1; const gt = (q, f) => { const T = g(f.spine[2]); return add(T, mul(sub(g(q), T), kT)); };
    // the back's and the tail's handles, and the tail's tip with them (its length is held, so each moves the others): small steps, the best kept
    const want = f => { const o = { E: gt(f.tail[2], f) }; for (const h of HANDLES) if (f.h[h]) o['h' + h] = h === 'Tt' || h === 'Et' ? gt(f.h[h], f) : g(f.h[h]); return o; };
    const miss = W => { refreshShapes(); const C = freeLook().p.skel.ctl, e = {}; let worst = 0, sum = 0;
      for (const k in W){ if (!C[k]) continue; e[k] = sub(W[k], C[k]); const n = len(e[k]); worst = Math.max(worst, n); sum += n * n; } return { e, worst, sum }; };
    const handles = f => { const W = want(f), st = S.states[stateEdit]; let m = miss(W), best = { sum: m.sum, worst: m.worst, keep: { ...st } };
      for (let it = 0; it < 80 && m.worst > 0.3; it++){
        const k = 0.5, e0 = m.e.E || [0, 0];
        freeAdd({ k: ['spEx'] }, e0[0] * k); freeAdd({ k: ['spEy'] }, e0[1] * k);
        for (const h of HANDLES){ let e = m.e['h' + h]; if (!e) continue; if (h === 'Et') e = sub(e, e0);   // (the tip's handle goes with the tip)
          freeAdd({ k: ['sp' + h + 'x'] }, e[0] * k); freeAdd({ k: ['sp' + h + 'y'] }, e[1] * k); }
        m = miss(W); if (m.sum < best.sum) best = { sum: m.sum, worst: m.worst, keep: { ...st } }; }
      for (const key in st) delete st[key]; Object.assign(st, best.keep); refreshShapes(); return best.worst; };
    const out = {}, report = {};
    FR.forEach((f, i) => {
      // (the body's own values, fitbody.js's, stay: the points don't move them)
      const name = NAME + (i + 1), BODY = ['bellyDc', 'bellyRc', 'bellyTc', 'bellyDb', 'bellyRb', 'bellyTb', 'ribW', 'ribH', 'pelW', 'pelH', 'neckW', 'neckCurve'];
      S.states[name] = Object.fromEntries(Object.entries(S.states[name] || {}).filter(([k]) => BODY.includes(k))); editGroup = GROUP; stateEdit = name; refreshShapes();
      kT = 1;   // (the tail as mapped, its own length: p.exactGait. Till then the run's, 83 to 107 long, at Gav's length)   // (the walk's tail exactly as mapped, the user 2026-12-28: its frames are 100 to 109 long, his tail 107 give or take TAIL_GIVE; the run's, 83 to 107, at his length)
      const tg = { head: g(f.head), W: g(f.spine[0]), M: g(f.spine[1]), T: g(f.spine[2]), E: gt(f.tail[2], f) };
      for (const l of ['fn', 'ff']){ for (let k = 0; k < 4; k++) tg[l + k] = g(f[l][k + 1], k); tg[l + 'a'] = deg(f[l][4], f[l][5]); }
      for (const l of ['bn', 'bf']){ tg[l + '0'] = tg.T.slice(); for (let k = 1; k < 5; k++) tg[l + k] = g(f[l][k]); tg[l + 'a'] = deg(f[l][4], f[l][5]); }
      // every joint where the frame has it: walking and running on the mapped gaits Gav's legs keep each frame's own bones (p.exactGait, the
      // user 2026-12-28). (Till then his one length for every bone: the knee and hock, the elbow, put nearest the mapped ones with it, 10 to 20 off)
      const want = tg;
      let hw = 0;
      for (let r = 0; r < 3; r++){ for (let j = 0; j < 3; j++) freeSettle(tg, 'W'); polish(tg, S.states[name]); hw = handles(f); }
      const L1 = freeLook().at; out[name] = { ...S.states[name] };
      const Z = LAYERS[i + 1]; if (Z) for (const k in Z) out[name][k] = Z[k] - (S.shapes[GROUP][k] ?? SHAPE_DEFAULT[k]); report[name] = { ...residual(tg, L1), handles: +hw.toFixed(1), map: residual(want, L1) };
    });
    stateEdit = null; editGroup = 'stand';
    return { out, report };
  }, [GAIT, FR, S, PAW_Y, BONES, HIGH, TAIL, MIDX, FR.map(tailLen), LAYERS, process.env.ANCHOR || ""]);
  res.scale = S; res.bonesWanted = BONES; res.high = HIGH; res.tail = TAIL;
  fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
  console.log(GAIT, 'scale', S.toFixed(3), 'bones', JSON.stringify(BONES), 'tail', TAIL.toFixed(1), '→', OUT);
  for (const [k, r] of Object.entries(res.report)) console.log(' ', k, 'worst', r.worst, 'at', r.at, r.handles !== undefined ? 'handles ' + r.handles : '', r.map ? '| from the mapping: worst ' + r.map.worst + ' at ' + r.map.at : '');
  if (res.bones) console.log('  legBones now', JSON.stringify(res.bones));
  console.log(errs.filter(e => !/GPU stall/.test(e)).slice(0, 5));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
