// fitdraw.js <targets.json> [out.json] : Stand's legs onto points drawn over it (the user, 2026-12-28: a drawing of how standing's legs
// should look). targets.json: { fn: [[x,y] …], ff: …, bn: …, bf: … } in Gav's units, front [shoulder, elbow, wrist, paw], back [knee,
// hock, ankle, ball of the foot]; the withers, the tail point and the toes stay. Each chain is first given the locked bones (fabrik), then
// fitted as fitmap.js stand does. Writes { shape } for putstand.py. Serve the project on 8765 first: cd tools/furcheck && node ../blendmap/fitdraw.js t.json
const { open } = require('../furcheck/common'), fs = require('fs');
const TG = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), OUT = process.argv[3] || 'standdraw.json';
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: 1, url: 'http://127.0.0.1:8765/cat-stretch.html' });
  const res = await pg.evaluate((TG) => {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k], len = a => Math.hypot(a[0], a[1]);
    editGroup = 'stand'; stateEdit = null; refreshShapes();
    const St = freeLook().at, B = TG.bones || legBones(), before = { ...S.shapes.stand };
    // (while fitting, the legs as Stand's values put them: the bones every pose is given are Stand's own, so with them on the fit chased itself)
    TOP_BUSY = true; refreshShapes();
    const fabrik = (Q, L) => { Q = Q.map(q => q.slice()); const A = Q[0].slice(), Z = Q[Q.length - 1].slice(), n = Q.length - 1;
      for (let it = 0; it < 120; it++){
        Q[n] = Z.slice(); for (let j = n - 1; j >= 0; j--){ const e = len(sub(Q[j], Q[j + 1])) || 1e-6; Q[j] = add(Q[j + 1], mul(sub(Q[j], Q[j + 1]), L[j] / e)); }
        Q[0] = A.slice(); for (let j = 0; j < n; j++){ const e = len(sub(Q[j + 1], Q[j])) || 1e-6; Q[j + 1] = add(Q[j], mul(sub(Q[j + 1], Q[j]), L[j] / e)); }
      } return Q; };
    const mv = { ...(TG.move || {}) };   // (move: the spine's points and the head by [dx, dy]; set: W or T put at [x, y], the head with W, E with T, M half way)
    if (TG.set){ const d = k => TG.set[k] ? [TG.set[k][0] - St[k][0], TG.set[k][1] - St[k][1]] : [0, 0], dW = d('W'), dT = d('T');
      Object.assign(mv, { W: dW, head: dW, T: dT, E: dT, M: [(dW[0] + dT[0]) / 2, (dW[1] + dT[1]) / 2] }); }
    const at = k => mv[k] ? [St[k][0] + mv[k][0], St[k][1] + mv[k][1]] : St[k];   // (move: the spine's points and the head by [dx, dy])
    const tg = { W: at('W'), T: at('T'), M: at('M'), E: at('E'), head: at('head') };
    for (const l of ['fn', 'ff']){ const Q = fabrik(TG[l], B.f.slice(1)); Q.forEach((q, i) => { tg[l + i] = q; }); tg[l + 'a'] = St[l + 'a'].slice(); }
    for (const l of ['bn', 'bf']){ const Q = fabrik([tg.T, ...TG[l]], B.b); Q.forEach((q, i) => { if (i) tg[l + i] = q; }); tg[l + '0'] = tg.T.slice(); tg[l + 'a'] = St[l + 'a'].slice(); }
    for (let i = 0; i < 16; i++) freeSettle(tg, i % 2 ? 'fn1' : 'W');
    const ids = Object.keys(tg).filter(k => tg[k].length === 2 && /^([fb][nf][0-4]|W|T|M|head)$/.test(k)), gain = {};
    const err = () => { const L = freeLook().at; let t = 0; for (const k of ids) if (L[k]) t += len(sub(tg[k], L[k])) ** 2; return t; }, obj = S.shapes.stand;
    let best = { e: err(), keep: { ...obj } };
    for (let it = 0; it < 60; it++){ const L = freeLook();
      for (const id of ids){ if (!L.at[id]) continue; const e = sub(tg[id], L.at[id]); if (len(e) < 0.2) continue;
        for (const a of freeAxes(id, L)){ const x = e[0] * a.d[0] + e[1] * (a.d[1] || 0); freeAdd(a, x * (gain[id] ?? 1)); } }
      refreshShapes(); const e = err();
      if (e < best.e - 1e-3){ best = { e, keep: { ...obj } }; for (const id of ids) gain[id] = Math.min(2, (gain[id] ?? 1) * 1.15); }
      else { for (const k in obj) delete obj[k]; Object.assign(obj, best.keep); refreshShapes(); for (const id of ids) gain[id] = (gain[id] ?? 1) * 0.5; }
      if (best.e < 0.05) break; }
    for (const k in obj) delete obj[k]; Object.assign(obj, best.keep); TOP_BUSY = false; TOP_REFS.stand.of = null; refreshShapes(); legTops();
    const L1 = freeLook().at, per = {}; for (const k of ids) if (L1[k]) per[k] = +len(sub(tg[k], L1[k])).toFixed(1);
    const shape = Object.fromEntries(Object.entries(S.shapes.stand).filter(([k, v]) => typeof v === 'number' && Math.abs(v - (before[k] ?? 0)) > 1e-4).map(([k, v]) => [k, +v.toFixed(3)]));
    return { shape, per, tg, bones: B, bonesNow: legBones(), at: Object.fromEntries(ids.map(k => [k, L1[k]])) };
  }, TG);
  fs.writeFileSync(OUT, JSON.stringify(res, null, 1)); console.log('miss', JSON.stringify(res.per)); console.log(errs.slice(0, 5)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
