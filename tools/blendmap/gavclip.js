// gavclip.js [run|walk] [--put] : the 3D cat's gait from the Siamese's own (the user, 2026-12-30, after the lynx's run: "the running is very
// bad. Can you align the running to Siamese closer"). Each of the gait's moments (RUN_KEYS, WALK_KEYS) is the Siamese's at that moment, put on
// the 3D cat as lynxclip.js puts the lynx's: each skeleton point as far from the Siamese's as the 3D cat's Stand is from the Siamese's Stand
// (the back's points and the head turned with the back), the paws' turns the Siamese's, each leg's middle joint (knee, elbow) where the 3D
// cat's own bones reach, bent as the Siamese bends it. The timing is the Siamese's too (the 3D cat's own GAITS[gait] taken away). Setting off,
// landing and stopping (runStart, runLanding, runStop) are left as they are. Then pawfloor.js and pointline.js as for the walk.
// Writes reference/lynx/<gait>gav.json { cat, report }; --put: putcat.py and build.sh. Plain server on 8765:
//   cd tools/furcheck && node ../blendmap/gavclip.js run --put
const { open } = require('../furcheck/common'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), ARGS = process.argv.slice(2), AS = ARGS.find(a => !a.startsWith('--')) || 'run';
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: ARGS.includes('--only') ? 3 : 1, url: 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese' });
  await pg.evaluate('__T.manual()'); await pg.waitForTimeout(300);
  const first = await pg.evaluate(AS => {
    const KEYS = (AS === 'walk' ? WALK_KEYS : RUN_KEYS).map(k => k[0]), GROUP = AS;
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], len = a => Math.hypot(a[0], a[1]);
    const at = k => { if (k === 'stand'){ editGroup = 'stand'; stateEdit = null; } else { editGroup = GROUP; stateEdit = k; } refreshShapes(); const A = structuredClone(freeLook().at); stateEdit = null; editGroup = 'stand'; refreshShapes(); return A; };
    // the Siamese's
    coatSwitch('siamese'); FUR_OFF = true; const G0 = at('stand'), GK = Object.fromEntries(KEYS.map(k => [k, at(k)]));
    // the 3D cat's Stand, its timing the Siamese's
    coatSwitch('3d'); FUR_OFF = true; if (S.cats['3d'].gaits){ delete S.cats['3d'].gaits[AS]; } catGaits(); const St = at('stand');
    const off = {}; for (const k in G0) if (G0[k].length === 2 && St[k]) off[k] = sub(St[k], G0[k]);
    const ang = o => Math.atan2(o.W[1] - o.T[1], o.W[0] - o.T[0]), a0 = ang(G0);
    const targets = A => { const da = ang(A) - a0, c = Math.cos(da), sn = Math.sin(da), rot = v => [v[0] * c - v[1] * sn, v[0] * sn + v[1] * c], tg = {};
      for (const k in A){ if (!St[k]) continue; tg[k] = A[k].length === 2 ? add(A[k], /^[WMTE]$|^head$/.test(k) ? rot(off[k]) : off[k]) : A[k].slice(); }
      // the body from the withers: the 3D cat's Stand shape turned as the Siamese's back turns, with his back's bend on top, as much bigger as the
      // 3D cat's back is longer (his points plus Stand's offsets put the 3D cat's tail point 40 over its middle, its rump sticking up)
      { const sc = len(sub(St.T, St.W)) / len(sub(G0.T, G0.W));
        const TILT = 1,   // (the back kept level as the 3D cat's Stand has it: tipped as the Siamese's, even by half, its tail root stood up as a fin over the rump; running, the seesaw of GAITS.run still tips it)
        ch = Math.cos(da * TILT), sh2 = Math.sin(da * TILT), rotH = v => [v[0] * ch - v[1] * sh2, v[0] * sh2 + v[1] * ch];
        for (const k of ['M', 'T', 'fn0', 'ff0']) tg[k] = add(tg.W, add(rotH(sub(St[k], St.W)), [sc * (A[k][0] - A.W[0] - rot(sub(G0[k], G0.W))[0]), sc * (A[k][1] - A.W[1] - rot(sub(G0[k], G0.W))[1])])); }
      // the head where the Siamese holds his from his withers: up and forward, so the front legs show under it (the 3D cat's Stand has its
      // head 39 lower, and running that way it hid the front legs)
      tg.head = add(tg.W, sub(A.head, A.W));
      tg.bn0 = tg.T.slice(); tg.bf0 = tg.T.slice();
      // the tail's tip: where the 3D cat's Stand has it from its tail point, turned as the back turns. (The Siamese's tip, his tail twice as long,
      // as an offset pulled the 3D cat's tail down to the floor and its back up with it; the lynx fit's tail values kept, its root stuck up
      // as a block where the back tipped)
      tg.E = add(tg.T, sub(St.E, St.T));
      // the legs: the paws and the joints above them where the Siamese has his (Stand's offsets on top), so the stride and the body's height
      // go by them as by his; the middle joint (knee, elbow) where the 3D cat's own bones reach from the leg's top to the joint below, bent as he
      // bends it. (By his bones' angles at the 3D cat's lengths, the paws came out elsewhere than the stride puts them, and running, the
      // body came down 20 to reach them)
      for (const l of ['fn', 'ff', 'bn', 'bf']){ const n = l[0] === 'f' ? 'fn' : 'bn', a = l + 0, m = l + 1, cc = l + 2;
        const P = tg[a], C = tg[cc], L1 = len(sub(St[n + 1], St[n + 0])), L2 = len(sub(St[n + 2], St[n + 1])), d = sub(C, P), D = Math.max(1e-6, len(d));
        const kk = Math.min(D, (L1 + L2) * 0.999), x = (L1 * L1 - L2 * L2 + kk * kk) / (2 * kk), h = Math.sqrt(Math.max(0, L1 * L1 - x * x)), u = [d[0] / D, d[1] / D];
        const side = Math.sign(u[0] * (A[m][1] - A[a][1]) - u[1] * (A[m][0] - A[a][0])) || 1;
        tg[m] = [P[0] + u[0] * x - u[1] * h * side, P[1] + u[1] * x + u[0] * h * side]; }
      return tg; };
    const pin = tg => {   // (lynxclip.js's: freeSettle, then a polish, no value past WILD)
      const obj = S.states[stateEdit], WILD = 600, wild = () => Object.values(obj).some(v => typeof v === 'number' && Math.abs(v) > WILD);
      { const o0 = { ...obj }; for (let i = 0; i < 12; i++) freeSettle(tg, i % 2 ? 'fn1' : 'W'); if (wild()){ for (const k in obj) delete obj[k]; Object.assign(obj, o0); refreshShapes(); } }
      const ids = Object.keys(tg).filter(k => tg[k].length === 2), gain = {};
      const err = () => { if (wild()) return Infinity; const L = freeLook().at; let t = 0; for (const k of ids) if (L[k]) t += len(sub(tg[k], L[k])) ** 2; for (const k in tg) if (tg[k].length === 1 && L[k]) t += ((((tg[k][0] - L[k][0]) % 360 + 540) % 360 - 180) / 4) ** 2; return t; };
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
      for (const k of ids){ if (!L[k]) continue; const e = len(sub(tg[k], L[k])); if (e > worst){ worst = e; w = k; } }
      return { worst: +worst.toFixed(1), at: w };
    };
    S.shapes[GROUP].tailBack = 0;   // (see tailBack in the page)
    window.__gc = { KEYS, GROUP, GK, targets, pin };
    return { keys: KEYS };
  }, AS);
  // a moment at a time (each takes a minute or two)
  const report = {};
  const ONLY = (() => { const i = ARGS.indexOf('--only'); return i >= 0 ? ARGS[i + 1] : null; })();
  for (const k of first.keys.filter(k => !ONLY || k === ONLY)){ report[k] = await pg.evaluate(k => { const { GROUP, GK, targets, pin } = __gc; S.states[k] = {}; { const sh = S.shapes[GROUP]; for (const h of ['spTbx', 'spTby', 'spTtx', 'spTty']) if (sh[h]) S.states[k][h] = -sh[h]; }   // (T's handles as the page makes them: the run shape's, fitted to the lynx's level back, pointed the back's handle 36 under T and the tail's 57 over it when the back tipped: the rump stood up as a fin)
      editGroup = GROUP; stateEdit = k; refreshShapes(); const r = pin(targets(GK[k]));
        // the tail's middle (the pose's own, which the tail leaves T toward) halfway along T → tip, a little under the line: the run shape's
        // stood 65 over T when the back tipped, and the tail rose out of the rump as a fin
        { const o = S.states[k], mid = () => { const L = freeLook(), T = L.at.T, E = L.at.E, q = L.p.tail[3]; return [q[0] - (T[0] + E[0]) / 2, q[1] - ((T[1] + E[1]) / 2 + 8)]; };
          for (let it = 0; it < 6; it++){ for (const [ax, i] of [['tail2x', 0], ['tail2y', 1]]){ const e0 = mid()[i]; if (Math.abs(e0) < 0.5) continue; const was = o[ax] || 0; o[ax] = was + 1; refreshShapes(); const d = mid()[i] - e0; o[ax] = Math.abs(d) > 1e-3 ? +(was - e0 / d).toFixed(3) : was; refreshShapes(); } }
          r.tailMid = mid().map(v => +v.toFixed(1)); } stateEdit = null; editGroup = 'stand'; refreshShapes(); return r; }, k); console.log(k, JSON.stringify(report[k])); }
  // --only <moment>: that moment alone, its picture with the targets (green) and the points (red) in /tmp/gavclip-<moment>.png, nothing written
  if (ONLY){ await pg.evaluate(([k, G]) => { editGroup = G; stateEdit = k; refreshShapes(); const L = freeLook(); applyTransform(innerWidth * 0.25, 0, null, L.p); draw(L.p, 0, 0, 0);
      const tg = __gc.targets(__gc.GK[k]), g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); document.getElementById('cat').appendChild(g);
      for (const n in tg) if (tg[n].length === 2 && L.at[n]) g.innerHTML += `<circle cx="${tg[n][0]}" cy="${tg[n][1]}" r="2" fill="lime"/><circle cx="${L.at[n][0]}" cy="${L.at[n][1]}" r="1.5" fill="red"/><text x="${L.at[n][0]+2}" y="${L.at[n][1]}" font-size="5">${n}</text>`; }, [ONLY, AS]);
    await pg.waitForTimeout(100); const bb = await pg.evaluate(() => { const r = document.getElementById('cat').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
    await pg.screenshot({ path: '/tmp/gavclip-' + ONLY + '.png', clip: { x: Math.max(0, bb[0] - 40), y: Math.max(0, bb[1] - 40), width: Math.min(1400 - Math.max(0, bb[0] - 40), bb[2] + 80), height: Math.min(900 - Math.max(0, bb[1] - 40), bb[3] + 80) } }); await b.close(); return; }
  const res = await pg.evaluate(AS => { const { KEYS } = __gc;
    const big = KEYS.flatMap(k => Object.entries(S.states[k] || {})).filter(([, v]) => typeof v === 'number' && Math.abs(v) > SANE_MAX);
    if (big.length) return { error: 'past SANE_MAX: ' + JSON.stringify(big) };
    return { own: { ...catDiff(catPick(), S.cats.gav), gaits: S.cats['3d'].gaits }, report: {} };
  }, AS);
  if (res.error) throw new Error(res.error);
  const out = path.join(ROOT, 'reference', 'lynx', AS + 'gav.json');
  fs.writeFileSync(out, JSON.stringify({ as: AS, cat: res.own, report }, null, 1));
  console.log( '→', path.relative(ROOT, out), errs.filter(e => !/GPU stall/.test(e)).slice(0, 3));
  await b.close();
  if (ARGS.includes('--put')){
    execFileSync('python3', [path.join(__dirname, 'putcat.py'), out], { stdio: 'inherit' });
    execFileSync('sh', [path.join(ROOT, 'build.sh')], { stdio: 'inherit', cwd: ROOT });
  }
})().catch(e => { console.error(e); process.exit(1); });
