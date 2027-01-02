// pawfloor.js [walk|run] [--put] : the 3D cat's paws on the floor as the Siamese's are (the user, 2026-12-30: "5-6 are paws always to moving
// direction on floor, 4 bends to left of point 5 unless the leg is in the air … look how the Siamese cat is done with legs, don't redesign,
// learn from it"). Points as the skeleton shows them: a back leg's 4 · 5 (ball of the foot) · 6 (toe), a front leg's 3 (wrist) · 4 · 5 (tip).
// For each of the gait's moments, each paw that is down then (by the 3D cat's own lead and duty, GAITS) gets Gav's two angles at the same
// point of its time down (0 landing … 1 lifting, from Gav's moments by his own lead and duty): its paw (5 → 6, front 4 → 5) and the bone
// above it (4 → 5, front 3 → 4). The point it stands on stays where it is, the bone keeps its length, the joints above follow by
// freeSettle and a polish; a paw in the air is left as the lynx has it. Writes reference/lynx/<gait>paws.json { cat, report } and with
// --put puts it in (putcat.py, build.sh). Plain server on 8765: cd tools/furcheck && node ../blendmap/pawfloor.js walk --put
const { open } = require('../furcheck/common'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), ARGS = process.argv.slice(2), AS = ARGS.find(a => !a.startsWith('--')) || 'walk';
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: 1, url: 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese' });
  await pg.evaluate('__T.manual()'); await pg.waitForTimeout(300);
  const res = await pg.evaluate(AS => {
    const KEYS = (AS === 'walk' ? WALK_KEYS : RUN_KEYS).map(k => k[0]), N = AS === 'walk' ? WALK_N : RUN_N, PH1 = AS === 'walk' ? WALK_PH1 : RUN_PH1, GROUP = AS;
    const LEGS = ['fn', 'ff', 'bn', 'bf'], wrap = x => ((x % 1) + 1) % 1, deg = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;   // (y down: + is downward)
    // the leg's last three drawn points: [the point above the foot bone, the point it stands on, the tip]
    const tri = (P, l) => l[0] === 'b' ? [P[3], P[4], P[5]] : [P[2], P[3], P[4]];
    const down = (G, l, c) => { const du = dutyOf(G.duty, l), s = wrap(c - (G.lead[l] - du)); return s < du ? s / du : null; };   // (0 landing … 1 lifting)
    const look = () => { const o = KEYS.map((k, i) => { editGroup = GROUP; stateEdit = k; refreshShapes(); return { k, c: PH1 + i / N, P: structuredClone(freeLook().p.legs) }; });
      stateEdit = null; editGroup = 'stand'; refreshShapes(); return o; };   // (no state held while the coat changes)
    // Gav's: his angles by the point of each paw's time down (near legs for both sides: his far front paw is drawn tipped up)
    coatSwitch('siamese'); const Gg = structuredClone(GAITS[AS]), gav = look(), curve = { f: [], b: [] };
    for (const m of gav) for (const l of ['fn', 'bn']){ const s = down(Gg, l, m.c); if (s === null) continue; const [a, p, t] = tri(m.P[l], l); curve[l[0]].push([s, deg(a, p), deg(p, t)]); }
    for (const k in curve) curve[k].sort((x, y) => x[0] - y[0]);
    const at = (pr, s) => { const C = curve[pr]; let i = 0; while (i < C.length - 1 && C[i + 1][0] < s) i++; const A = C[i], B = C[Math.min(i + 1, C.length - 1)];
      const f = B[0] > A[0] ? Math.min(1, Math.max(0, (s - A[0]) / (B[0] - A[0]))) : 0; return [A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f]; };
    // the 3D cat
    coatSwitch('3d'); FUR_OFF = true; const G = GAITS[AS];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = a => Math.hypot(a[0], a[1]);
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
    };
    // (SEG_MAX: the bone above the paw never past upright, so point 4 stays behind point 5 while it is down: Gav's lifting heel went to 92°)
    const EASE = 0.12, SEG_MAX = 85, TIP_MAX = 15, report = {};   // (TIP_MAX: down, or coming down, a paw tipped no further than the floor lets it: Gav lands on his toes, 55°, his paw shaped for it)
    KEYS.forEach((k, i) => {
      editGroup = GROUP; stateEdit = k; refreshShapes(); S.states[k] = S.states[k] || {};
      const L = freeLook(), tg = structuredClone(L.at), c = PH1 + i / N, rep = {};
      for (const l of LEGS){
        const s = down(G, l, c), P = L.p.legs[l], [a, p, t] = tri(P, l);
        // in the air: as the lynx has it, but eased toward the paw's angles on the floor over the EASE of the stride before it lands and after it
        // lifts, so it doesn't turn all at once as it touches down or leaves (w: 1 at the floor … 0 EASE away)
        let w = 1, edge = null;
        if (s === null){ const du = dutyOf(G.duty, l), toLand = wrap((G.lead[l] - du) - c), sinceLift = wrap(c - G.lead[l]), d = Math.min(toLand, sinceLift);
          if (d >= EASE) continue; w = smooth(1 - d / EASE); edge = toLand < sinceLift ? 0 : 1; }
        const g0 = at(l[0], s ?? edge), g = [g0[0], s !== null || edge === 0 ? Math.min(TIP_MAX, g0[1]) : g0[1]], wasA = [deg(a, p), deg(p, t)], segA = Math.min(SEG_MAX, wasA[0] + (g[0] - wasA[0]) * w), tipA = wasA[1] + (g[1] - wasA[1]) * w;
        const r = len(sub(p, a)), A = segA * Math.PI / 180;
        const up = l[0] === 'b' ? 'bn3' : 'fn2', mid = l[0] === 'b' ? 'bn2' : 'fn1', name = n => l + n.slice(2);
        tg[name(up)] = [p[0] - r * Math.cos(A), p[1] - r * Math.sin(A)];   // (the bone above the foot at Gav's angle, its length kept, the point it stands on still)
        delete tg[name(mid)];   // (the joint above it follows)
        tg[l + 'a'] = [tipA];   // (the paw's own turn: freeLook's angle, + downward as here)
        rep[l] = { s: s === null ? 'air ' + w.toFixed(2) : +s.toFixed(2), was: [+wasA[0].toFixed(0), +wasA[1].toFixed(0)], now: [+segA.toFixed(0), +tipA.toFixed(0)] };
      }
      if (Object.keys(rep).length) pin(tg);
      const N2 = freeLook().p.legs; for (const l in rep){ const [a, p, t] = tri(N2[l], l); rep[l].got = [+deg(a, p).toFixed(0), +deg(p, t).toFixed(0)]; const p0 = tri(L.p.legs[l], l)[1]; rep[l].moved = +len(sub(p, p0)).toFixed(1); }
      report[k] = rep;
    });
    stateEdit = null; editGroup = 'stand'; refreshShapes();
    return { own: { ...catDiff(catPick(), S.cats.gav), gaits: S.cats['3d'].gaits }, report, curve };
  }, AS);
  const out = path.join(ROOT, 'reference', 'lynx', AS + 'paws.json');
  fs.writeFileSync(out, JSON.stringify({ as: AS, cat: res.own, report: res.report, gavCurve: res.curve }, null, 1));
  for (const [k, r] of Object.entries(res.report)) console.log(k, Object.entries(r).map(([l, v]) => `${l} ${v.s} was ${v.was} → ${v.got} (Gav ${v.now}) stands-point moved ${v.moved}`).join(' | '));
  console.log('→', path.relative(ROOT, out), errs.filter(e => !/GPU stall/.test(e)).slice(0, 3));
  await b.close();
  if (ARGS.includes('--put')){
    execFileSync('python3', [path.join(__dirname, 'putcat.py'), out], { stdio: 'inherit' });
    execFileSync('sh', [path.join(ROOT, 'build.sh')], { stdio: 'inherit', cwd: ROOT });
  }
})().catch(e => { console.error(e); process.exit(1); });
