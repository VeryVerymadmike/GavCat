// pointline.js [siamese|3d] [walk|run] [--put] : each leg's point 3 (as the skeleton shows it: a front leg's elbow, a back leg's hock) on one
// line while its paw is down, raised a little as the leg bends (the user, 2026-12-30: "help me align the point 3 of the legs, they should be
// around the same horizontal line when on floor and raised if the leg bends slightly"). The line: where the gait's frames have their point 3s
// while down, all four legs' (their median); raised by RISE × how much shorter the leg is from its top to its paw than it is as a rule while
// down (its median), never lowered. Only point 3's height changes: its x and every other point stay as they are (freeSettle on that point).
// Writes reference/lynx/<gait>line-<cat>.json { report }; --put writes it into cat-stretch.html as the panel's save does (bake_in.py,
// build.sh). Plain server on 8765: cd tools/furcheck && node ../blendmap/pointline.js siamese walk --put
const { open } = require('../furcheck/common'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), ARGS = process.argv.slice(2).filter(a => !a.startsWith('--'));
const COAT = ARGS[0] || 'siamese', AS = ARGS[1] || 'walk', RISE = 0.5;
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: 1, url: 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese' });
  await pg.evaluate('__T.manual()'); await pg.waitForTimeout(300);
  const res = await pg.evaluate(([COAT, AS, RISE]) => {
    coatSwitch(COAT); FUR_OFF = true;
    const KEYS = AS === 'stand' ? [null] : (AS === 'walk' ? WALK_KEYS : RUN_KEYS).map(k => k[0]), N = AS === 'walk' ? WALK_N : RUN_N, PH1 = AS === 'walk' ? WALK_PH1 : RUN_PH1, G = GAITS[AS];
    const process_paws = true, wrap = x => ((x % 1) + 1) % 1, LEGS = ['fn', 'ff', 'bn', 'bf'];
    const p3 = l => l + (l[0] === 'f' ? 1 : 2), paw = l => l + (l[0] === 'f' ? 3 : 4), top = l => l + 0;   // (freeLook's names: fn1 the elbow, bn2 the hock)
    const reachOf = (A, l) => Math.hypot(A[paw(l)][0] - A[top(l)][0], A[paw(l)][1] - A[top(l)][1]);
    // down: the paw on the floor as drawn (Stand's paws' height, FLOOR_GIVE above it at most): not by the gait's timing, which had Walk 2's far
    // back paw lifted while it stood on the floor (the user, 2026-12-30)
    let floorY = 0; const down = AS === 'run' ? (l, A) => A[paw(l)][1] >= floorY - 8 : () => true;   // (the run: only the paws on the floor, its legs in the air reach out)   // (every leg: one lifting is bent, so it goes up by the raise; 2026-12-30, the user: "on the floor, and raised if the leg bends")
    // the line: Stand's own point 3 (each pair's, near and far as one), its reach the one the raise goes by
    stateEdit = null; editGroup = 'stand'; refreshShapes(); const St = freeLook().at, line = {}, usual = {};
    // one line for all four (the user, 2026-12-30: front and back each on Stand's own left the back's 15 lower, "back too low and front too high"):
    // halfway between Stand's front and back point 3s
    floorY = LEGS.reduce((t, l) => t + St[paw(l)][1], 0) / 4;
    const mid = LEGS.reduce((t, l) => t + St[p3(l)][1], 0) / 4;
    for (const pr of ['f', 'b']){ line[pr] = mid; usual[pr] = (reachOf(St, pr + 'n') + reachOf(St, pr + 'f')) / 2; }
    const report = {};
    KEYS.forEach((k, i) => {
      editGroup = AS === 'stand' ? 'stand' : AS; stateEdit = k; refreshShapes();   // (stand: Stand itself, its point 3s all on the line)
      const L = freeLook(), tg = structuredClone(L.at), c = PH1 + i / N, rep = {};
      for (const l of LEGS){ if (!down(l, L.at)) continue;
        const want = line[l[0]] - RISE * Math.max(0, usual[l[0]] - reachOf(L.at, l));
        tg[p3(l)] = [L.at[p3(l)][0], want]; rep[l] = { was: +L.at[p3(l)][1].toFixed(1), want: +want.toFixed(1) }; }
      if (process_paws) rep.paws = Object.fromEntries(LEGS.map(l => [l, +L.at[paw(l)][1].toFixed(1)]));
      if (!Object.keys(rep).filter(x => x !== 'paws').length){ report[k] = rep; return; }
      // (the points below it held where they were: the wrist hung on the elbow in some frames and went 9 with it)
      const below = l => l[0] === 'f' ? [l + 2, l + 3] : [l + 3, l + 4];
      for (let n = 0; n < 6; n++){ const A = freeLook().at;
        for (const l in rep){ if (l === 'paws') continue; const d = tg[p3(l)][1] - A[p3(l)][1]; if (Math.abs(d) > 0.05) freeNudge(p3(l), [0, d]);
          for (const q of below(l)){ const B = freeLook().at, e = [tg[q][0] - B[q][0], tg[q][1] - B[q][1]]; if (Math.hypot(...e) > 0.05) freeNudge(q, e); } }
        refreshShapes(); }
      const A = freeLook().at;
      for (const l in rep){ if (l === 'paws') continue; rep[l].got = +A[p3(l)][1].toFixed(1); }
      const mv = Object.keys(L.at).filter(n => L.at[n].length === 2 && A[n] && !Object.keys(rep).some(l => l !== 'paws' && p3(l) === n)).map(n => [n, Math.hypot(A[n][0] - L.at[n][0], A[n][1] - L.at[n][1])]).sort((x, y) => y[1] - x[1]);
      rep.othersMoved = mv.length ? mv[0][0] + ' ' + mv[0][1].toFixed(1) : '0';
      report[k] = rep;
    });
    stateEdit = null; editGroup = 'stand'; refreshShapes();
    const big = KEYS.flatMap(k => Object.entries(S.states[k] || {})).filter(([, v]) => typeof v === 'number' && Math.abs(v) > SANE_MAX);
    if (big.length) return { error: 'past SANE_MAX: ' + JSON.stringify(big) };
    // what is written: Gav's, the baked DEFAULTS with only these frames' states new (not the test page's quiet settings); the 3D cat's, its own
    let put;
    if (COAT === '3d') put = { ...catDiff(catPick(), S.cats.gav), gaits: S.cats['3d'].gaits };
    else { put = structuredClone(DEFAULTS); delete put.cats; delete put.bakedAt; put.states = structuredClone(DEFAULTS.states); for (const k of KEYS) if (k && S.states[k]) put.states[k] = structuredClone(S.states[k]);
      if (AS === 'stand') put.shapes = { ...structuredClone(SHAPE_PRESET), stand: structuredClone(S.shapes.stand) }; }
    return { line, usual, report, put, floorY };
  }, [COAT, AS, RISE]);
  if (res.error) throw new Error(res.error);
  const out = path.join(ROOT, 'reference', 'lynx', `${AS}line-${COAT}.json`);
  fs.writeFileSync(out, JSON.stringify({ coat: COAT, as: AS, line: res.line, usual: res.usual, report: res.report, cat: COAT === '3d' ? res.put : undefined }, null, 1));
  console.log(`floor ${res.floorY}`); console.log(`${COAT} ${AS}: point 3 on y front ${res.line.f.toFixed(1)}, back ${res.line.b.toFixed(1)} (Stand's), reach front ${res.usual.f.toFixed(0)}, back ${res.usual.b.toFixed(0)}`);
  for (const [k, r] of Object.entries(res.report)) console.log(' ', k, Object.entries(r).filter(([l]) => l !== 'othersMoved' && l !== 'paws').map(([l, v]) => `${l} ${v.was}→${v.got} (${v.want})`).join(' | '), ' others moved', r.othersMoved);
  console.log(errs.filter(e => !/GPU stall/.test(e)).slice(0, 3));
  await b.close();
  if (process.argv.includes('--put')){
    if (COAT === '3d') execFileSync('python3', [path.join(__dirname, 'putcat.py'), out], { stdio: 'inherit' });
    else { const tmp = path.join(ROOT, 'tools', 'furcheck', 'out', '_pointline.json'); fs.writeFileSync(tmp, JSON.stringify(res.put));
      execFileSync('python3', ['-c', `import sys,json; sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'tools'))}); from bake_in import bake; print('baked', bake(json.load(open(${JSON.stringify(tmp)}))))`], { stdio: 'inherit' }); }
    execFileSync('sh', [path.join(ROOT, 'build.sh')], { stdio: 'inherit', cwd: ROOT });
  }
})().catch(e => { console.error(e); process.exit(1); });
