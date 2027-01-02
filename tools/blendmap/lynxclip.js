// lynxclip.js <clip> [--as walk|run] [--extract] [--bones] [--put] : one of the lynx's clips (its FBX has walk, trot, run, stalk, pounce, sit, lie, …) as the
// 3D cat's gait, all of it from the file (the user, 2026-12-29: "find a way where we can choose animation and pull information to rebuild it
// here in 2d view, so if next is running you do not need to make all the work all over again"). Every step, whichever clip:
//  1. its frames: reference/lynx/<clip>.json and pictures, from the FBX by lynx_anim.py (Blender), made if missing or with --extract
//  2. its timing, from when each paw is on the floor (its lowest point within FLOOR_EPS): the stride (the clip's length), each paw's time
//     down (duty) and when it lifts (lead), from the near front paw landing (0, as GAITS has it), and the speed the floor goes by under the
//     paws that are down (the clips are on the spot): the 3D cat's own GAITS[gait] (S.cats['3d'].gaits, see catGaits in the page)
//  3. the gait's moments (walk: WALK_KEYS, 18 of a stride; run: RUN_KEYS, 12), each the clip at its moment of the stride (the frames either
//     side of it, blended), put on the 3D cat as its Stand was (lynxfit.js): the same size and floor, each point as far from the lynx's joint
//     as Stand's is (the withers and the tail point under the back's line, the legs' middle joints shifted), the far legs on the near legs'.
//     The gait's own shape (Walk, Run) is the 3D cat's Stand, so it sets off from Stand and stops in it as it is. Each moment's points by
//     freeSettle and a polish, the moment's own state (walkK1 …) cleared first (the 3D cat had Gav's)
//  4. writes reference/lynx/<gait>fit.json { cat: all the 3D cat has of its own now, for putcat.py; report }; --put: putcat.py and build.sh
// --bones (the run's): each leg's middle joint (a back leg's knee, a front leg's elbow) put where the 3D cat's own bones, as long as Stand
// has them, reach from the leg's top to the joint below, bent as the lynx bends it. The lynx's run stretches its shin to twice its length
// while the hind paw pushes back (its rig keeps the paw planted), and a fit to its knee and hock both folded the 3D cat's hind leg, 40 to 58
// off, in 6 of the 12 frames (2026-12-30)
// Run lynxfit.js first (Stand). Plain server on 8765 (never the edit server): cd tools/furcheck && node ../blendmap/lynxclip.js walk --put
// A clip that is not a stride (sit, lie, groom, pounce …) needs another step 3: a transition's states, from frames picked along it (to do).
const { open } = require('../furcheck/common'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), ARGS = process.argv.slice(2), BONES = ARGS.includes('--bones'), CLIP = ARGS.find((a, i) => !a.startsWith('--') && ARGS[i - 1] !== '--as') || 'walk';
const AS = (() => { const i = ARGS.indexOf('--as'); return i >= 0 ? ARGS[i + 1] : CLIP === 'run' ? 'run' : 'walk'; })();
const FBX = process.env.LYNX_FBX || path.join(process.env.HOME, 'Downloads', 'canada_lynx_fbx', 'Models', 'Canada_Lynx_Hero.fbx');
const FLOOR_EPS = 0.003;   // (lynx units: a paw this near the floor is down)
const LX = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'lynx', 'stand.json'), 'utf8'));
const FIT = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'lynx', 'fit.json'), 'utf8'));
// 1. the frames
const CF = path.join(ROOT, 'reference', 'lynx', CLIP + '.json');
if (ARGS.includes('--extract') || !fs.existsSync(CF)){
  console.log('reading', CLIP, 'from', FBX);
  execFileSync('blender', ['-b', '--factory-startup', '--python', path.join(__dirname, 'lynx_anim.py'), '--', FBX, CLIP], { stdio: ['ignore', 'ignore', 'inherit'] });
}
const CL = JSON.parse(fs.readFileSync(CF, 'utf8')), FR = CL.frames, N = FR.length;
// 2. the timing
const ev = {};
for (const l of ['fn', 'ff', 'bn', 'bf']){ const z = FR.map(f => f.low[l]); ev[l] = {};
  for (let i = 0; i < N; i++){ const a = z[i], b = z[(i + 1) % N];
    if (a > FLOOR_EPS && b <= FLOOR_EPS) ev[l].land = i + (a - FLOOR_EPS) / (a - b);
    if (a <= FLOOR_EPS && b > FLOOR_EPS) ev[l].lift = i + (FLOOR_EPS - a) / (b - a); }
  if (ev[l].land === undefined || ev[l].lift === undefined) throw new Error(`${CLIP}: the ${l} paw never lands and lifts: not a stride`); }
const T0 = ev.fn.land, wrap = x => ((x % N) + N) % N, ph = x => +(wrap(x - T0) / N).toFixed(3);
const duty = Object.fromEntries(Object.entries(ev).map(([l, e]) => [l, +(wrap(e.lift - e.land) / N).toFixed(3)]));
const lead = Object.fromEntries(Object.entries(ev).map(([l, e]) => [l, ph(e.lift)]));
const dx = []; for (const l of ['fn', 'ff', 'bn', 'bf']){ const j = l[0] === 'f' ? 4 : 3; for (let i = 0; i < N; i++){ const a = FR[i], b = FR[(i + 1) % N];
  if (a.low[l] < 1e-3 && b.low[l] < 1e-3) dx.push(b.legs[l][j][0] - a.legs[l][j][0]); } }
dx.sort((a, b) => a - b);
const TC = +(N / CL.fps).toFixed(3), V = +(-dx[dx.length >> 1] * CL.fps * FIT.scale).toFixed(1);
// where each paw lands, ahead of its shoulder (front: the shoulder joint) or hip, as a share of how far it goes back while down (GAITS' land)
const landAt = l => { const e = ev[l], j = l[0] === 'f' ? 4 : 3, top = l[0] === 'f' ? 1 : 0, f0 = lerpF(e.land), f1 = lerpF(e.lift);
  return (f0.legs[l][j][0] - f0.legs[l][top][0]) / (f0.legs[l][j][0] - f1.legs[l][j][0]); };
function lerpF(x){ x = ((x % N) + N) % N; const i = Math.floor(x), t = x - i, a = FR[i], b = FR[(i + 1) % N]; return { legs: Object.fromEntries(Object.keys(a.legs).map(l => [l, a.legs[l].map((q, k) => [q[0] + (b.legs[l][k][0] - q[0]) * t, q[1] + (b.legs[l][k][1] - q[1]) * t])])) }; }
const land = { f: +((landAt('fn') + landAt('ff')) / 2).toFixed(3), b: +((landAt('bn') + landAt('bf')) / 2).toFixed(3) };
const GAIT = { Tc: TC, V, duty: { f: +((duty.fn + duty.ff) / 2).toFixed(3), b: +((duty.bn + duty.bf) / 2).toFixed(3), ...duty }, lead, land };
console.log(`${CLIP} as the 3D cat's ${AS}: ${N} frames, a stride of ${TC} s at ${V} units/s; down`, JSON.stringify(duty), 'lifts at', JSON.stringify(lead), 'lands ahead', JSON.stringify(land),
  'lands at', JSON.stringify(Object.fromEntries(Object.entries(ev).map(([l, e]) => [l, ph(e.land)]))));
// the clip at a moment of the stride (0: the near front paw lands): the frames either side, blended
const lerp = (a, b, t) => Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : typeof a === 'object' ? Object.fromEntries(Object.keys(a).map(k => [k, lerp(a[k], b[k], t)])) : a + (b - a) * t;
const at = p => { const x = wrap(T0 + p * N), i = Math.floor(x), t = x - i; return lerp(FR[i], FR[(i + 1) % N], t); };
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: 1, url: 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese' });
  await pg.evaluate('__T.manual()'); await pg.waitForTimeout(300);
  // the moments, where they are in the stride, and what the clip has at each
  const M = await pg.evaluate(AS => AS === 'walk' ? { keys: WALK_KEYS.map(k => k[0]), ph1: WALK_PH1, n: WALK_N, group: 'walk' } : { keys: RUN_KEYS.map(k => k[0]), ph1: RUN_PH1, n: RUN_N, group: 'run' }, AS);
  const moments = M.keys.map((k, i) => ({ name: k, frame: at(M.ph1 + i / M.n) }));
  // 3. on the 3D cat
  const res = await pg.evaluate(([LX, moments, GROUP, AS, GAIT, BONES]) => {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], len = a => Math.hypot(a[0], a[1]);
    // the size and floor lynxfit.js put the lynx on: from Gav's Stand
    if (S.coat === '3d') coatSwitch('black');
    editGroup = 'stand'; stateEdit = null; refreshShapes(); const G0 = freeLook().at;
    coatSwitch('3d'); FUR_OFF = true; furApply(); refreshShapes(); const St = freeLook().at;
    const Wl = LX.legs.fn[0], Tl = LX.legs.bn[0], s = Math.hypot(G0.W[0] - G0.T[0], G0.W[1] - G0.T[1]) / Math.hypot(Wl[0] - Tl[0], Wl[1] - Tl[1]);
    const pawZ = LX.legs.fn[4][1], FLOOR = G0.fn3[1], midL = (Wl[0] + Tl[0]) / 2, OX = (G0.W[0] + G0.T[0]) / 2;
    const g = q => [OX + s * (q[0] - midL), FLOOR - s * (q[1] - pawZ)], deg = (a, b) => [Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI];
    const ball = B => [B[2][0] + 0.75 * (B[3][0] - B[2][0]), B[2][1] + 0.75 * (B[3][1] - B[2][1])];
    // a frame's points where the lynx has them (Gav's units), before the offsets
    const raw = f => { const o = { W: g(f.legs.fn[0]), T: g(f.legs.bn[0]), head: g(f.head), E: g(f.tail[2]) };
      for (const l of ['fn', 'ff']){ const F = f.legs[l]; for (let k = 0; k < 4; k++) o[l + k] = g(F[k + 1]); o[l + 'a'] = deg(F[4], F[5]); }
      for (const l of ['bn', 'bf']){ const B = f.legs[l]; o[l + '1'] = g(B[1]); o[l + '2'] = g(B[2]); o[l + '3'] = g(ball(B)); o[l + '4'] = g(B[3]); o[l + 'a'] = deg(B[3], B[4]); }
      o.M = [(o.W[0] + o.T[0]) / 2, (o.W[1] + o.T[1]) / 2]; return o; };
    // Stand's offsets from the lynx's joints (the far legs take the near legs'), turned with the back (withers → tail point)
    const R0 = raw(LX), off = {};
    for (const k in R0) if (R0[k].length === 2){ const n = k.replace(/^ff/, 'fn').replace(/^bf/, 'bn'); off[k] = sub(St[n] || St[k], R0[n] || R0[k]); }
    const ang = o => Math.atan2(o.W[1] - o.T[1], o.W[0] - o.T[0]), a0 = ang(R0);
    const targets = f => { const r = raw(f), da = ang(r) - a0, c = Math.cos(da), sn = Math.sin(da), rot = v => [v[0] * c - v[1] * sn, v[0] * sn + v[1] * c], tg = {};
      for (const k in r) tg[k] = r[k].length === 2 ? add(r[k], /^[WMTE]$|^head$/.test(k) ? rot(off[k]) : off[k]) : r[k].slice();
      tg.bn0 = tg.T.slice(); tg.bf0 = tg.T.slice();
      if (BONES) for (const l of ['fn', 'ff', 'bn', 'bf']){ const [a, m, c] = l[0] === 'f' ? [l + 0, l + 1, l + 2] : [l + 0, l + 1, l + 2], n = l[0] === 'f' ? 'fn' : 'bn';
        const A = tg[a], C = tg[c], L1 = len(sub(St[n + 1], St[n === 'bn' ? 'T' : n + 0])), L2 = len(sub(St[n + 2], St[n + 1])), d = sub(C, A), D = Math.max(1e-6, len(d));
        const k = Math.min(D, (L1 + L2) * 0.999), x = (L1 * L1 - L2 * L2 + k * k) / (2 * k), h = Math.sqrt(Math.max(0, L1 * L1 - x * x)), u = [d[0] / D, d[1] / D];
        const side = Math.sign(u[0] * (tg[m][1] - A[1]) - u[1] * (tg[m][0] - A[0])) || 1;   // (the lynx's bend: which side of the line top → joint below)
        tg[m] = [A[0] + u[0] * x - u[1] * h * side, A[1] + u[1] * x + u[0] * h * side]; }
      return tg; };
    S.cats['3d'] = { ...S.cats['3d'], gaits: { ...(S.cats['3d'].gaits || {}), [AS]: GAIT } }; catGaits();
    const pin = tg => {
      { const o0 = { ...(stateEdit ? S.states[stateEdit] : S.shapes[editGroup]) };
        for (let i = 0; i < 12; i++) freeSettle(tg, i % 2 ? 'fn1' : 'W');
        const o = stateEdit ? S.states[stateEdit] : S.shapes[editGroup]; if (Object.values(o).some(v => typeof v === 'number' && Math.abs(v) > 600)){ for (const k in o) delete o[k]; Object.assign(o, o0); refreshShapes(); } }
      const ids = Object.keys(tg).filter(k => tg[k].length === 2), obj = stateEdit ? S.states[stateEdit] : S.shapes[editGroup], gain = {};
      // (no value past WILD: a leg's point the lynx's stretched bones put out of its reach was pushed to -3370, past the page's SANE_MAX, and
      // the page then saved nothing of the 3D cat, 2026-12-30)
      const WILD = 600, wild = () => Object.values(obj).some(v => typeof v === 'number' && Math.abs(v) > WILD);
      const err = () => { if (wild()) return Infinity; const L = freeLook().at; let t = 0; for (const k of ids) if (L[k]) t += len(sub(tg[k], L[k])) ** 2; return t; };
      let best = { e: err(), keep: { ...obj } };
      for (let it = 0; it < 40; it++){ const L = freeLook();
        for (const id of ids){ if (!L.at[id]) continue; const e = sub(tg[id], L.at[id]); if (len(e) < 0.2) continue;
          for (const a of freeAxes(id, L)){ const x = e[0] * a.d[0] + e[1] * (a.d[1] || 0); freeAdd(a, x * (gain[id] ?? 1)); } }
        refreshShapes(); const e = err();
        if (e < best.e - 1e-3){ best = { e, keep: { ...obj } }; for (const id of ids) gain[id] = Math.min(2, (gain[id] ?? 1) * 1.15); }
        else { for (const k in obj) delete obj[k]; Object.assign(obj, best.keep); refreshShapes(); for (const id of ids) gain[id] = (gain[id] ?? 1) * 0.5; }
        if (best.e < 0.05) break; }
      for (const k in obj) delete obj[k]; Object.assign(obj, best.keep); refreshShapes();
      const L = freeLook().at; let worst = 0, w = '';
      for (const k in tg){ if (!L[k]) continue; const e = tg[k].length === 2 ? len(sub(tg[k], L[k])) : Math.abs(((tg[k][0] - L[k][0]) % 360 + 540) % 360 - 180) / 10; if (e > worst){ worst = e; w = k; } }
      return { worst: +worst.toFixed(1), at: w };
    };
    // the gait's own shape (Walk, Run) drawn as the 3D cat's Stand is: Stand's values, then its points pinned to Stand's and its tail's six
    // points to Stand's (the Walk and Run poses' own head and tail are not Stand's: copied as they were, Stand's values put the tail's tip 44
    // off, and setting off, the moments only part way in, the tail swung out to 640 long)
    const sT = (() => { editGroup = 'stand'; stateEdit = null; refreshShapes(); return freeLook().p.tail.map(q => q.slice(0, 2)); })();
    S.shapes[GROUP] = structuredClone(S.shapes.stand); editGroup = GROUP; stateEdit = null;
    S.shapes[GROUP].headRot = (S.shapes.stand.headRot || 0) - (POSES[GROUP].head.rot - POSES.stand.head.rot); refreshShapes();
    const base = { ...St }; delete base.head; base.head = St.head; const shapeFit = pin(base);
    { const sh = S.shapes[GROUP], K = { tail1x: 3, tail1y: 3, tail2x: 3, tail2y: 3, tail3x: 3, tail3y: 3, spTtx: 3, spTty: 3, spEtx: 3, spEty: 3 };
      const err = () => { refreshShapes(); const T = freeLook().p.tail; return T.reduce((t, q, i) => t + (q[0] - sT[i][0]) ** 2 + (q[1] - sT[i][1]) ** 2, 0); };
      let best = err(); const step = { ...K };
      for (let r = 0; r < 10; r++){ for (const k in K) for (const sg of [1, -1]){ const was = sh[k] || 0; sh[k] = +(was + sg * step[k]).toFixed(3); const e = err(); if (e < best - 1e-3){ best = e; break; } sh[k] = was; } for (const k in step) step[k] *= 0.6; }
      refreshShapes(); shapeFit.tail = +Math.sqrt(best / sT.length).toFixed(1); }
    // stopping (runStop, the walk's too): the 3D cat stops in its own Stand. Gav's stop has his back, head and tail in it, which on the
    // lynx's short tail swung its tip 66 up in a tenth of a second as the walk ended
    // and the run's setting off and landing too (runStart, runLanding: Gav's legs as his run sets off and ends, on top of the lynx's run)
    S.states.runStop = {}; if (AS === 'run'){ S.states.runStart = {}; S.states.runLanding = {}; }
    const report = {};
    for (const m of moments){
      S.states[m.name] = {}; editGroup = GROUP; stateEdit = m.name; refreshShapes();
      report[m.name] = pin(targets(m.frame));
    }
    stateEdit = null; editGroup = 'stand'; refreshShapes();
    const own = { ...catDiff(catPick(), S.cats.gav), gaits: S.cats['3d'].gaits };
    return { own, report: { [GROUP + ' shape as Stand']: shapeFit, ...report }, scale: s };
  }, [LX, moments, M.group, AS, GAIT, BONES]);
  const out = path.join(ROOT, 'reference', 'lynx', AS + 'fit.json');
  fs.writeFileSync(out, JSON.stringify({ clip: CLIP, as: AS, gait: GAIT, cat: res.own, report: res.report }, null, 1));
  const worst = Object.entries(res.report).sort((a, b) => b[1].worst - a[1].worst)[0];
  console.log(`${M.keys.length} moments fitted; worst ${worst[1].worst} (${worst[0]}, ${worst[1].at}) → ${path.relative(ROOT, out)}`);
  console.log(errs.filter(e => !/GPU stall/.test(e)).slice(0, 5));
  await b.close();
  // 4. into the source
  if (ARGS.includes('--put')){
    execFileSync('python3', [path.join(__dirname, 'putcat.py'), out], { stdio: 'inherit' });
    execFileSync('sh', [path.join(ROOT, 'build.sh')], { stdio: 'inherit', cwd: ROOT });
  }
})().catch(e => { console.error(e); process.exit(1); });
