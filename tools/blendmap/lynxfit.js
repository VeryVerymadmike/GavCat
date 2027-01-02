// lynxfit.js : the 3D cat (the coat "3D cat", see CAT_OWN in cat-stretch.html) standing as the Canada lynx stands (reference/lynx/, made by
// lynx_extract.py), with Gav's own head (the user, 2026-12-28: "make sure the shapes of the cat is exact, but the head we will still use from
// original my cat"; "do it without fur for now").
//  1. its points: the lynx's joints seen from its right side, put on Gav at one size (the back, withers to hip, as long as Gav's standing one)
//     and on his floor: the withers (the blade's top), the hip (the tail point: a back leg's top), each near leg's joints (front: shoulder,
//     elbow, wrist, paw and the toe's turn; back: knee, hock, the ball three quarters down from the hock to the paw, paw, toe), the head (the
//     middle of the lynx's), the tail's tip at the tail's own length. The far legs keep Gav's step from the near ones (the lynx stands with
//     them right behind its near legs, which drawn flat would look like two legs).
//  2. its shapes: the drawing (no fur, its far legs hidden) set against the lynx's silhouette, both heads left out: the body's values
//     (BODY: the chest's and the back's circles, belly, ribs, hips, the tail's handles) and the cat's widths (WIDTHS: legs, paws, haunches,
//     neck, tail) are stepped one at a time while what one covers and the other doesn't shrinks, the steps halving; then the points again.
//  3. the widths go into every position (each as many times Gav's own there as standing's is), so every position is this cat's; standing's
//     bones are every position's anyway (legBones), and the tail's length is the cat's.
// Writes reference/lynx/fit.json { cat: what the 3D cat has of its own (S.cats['3d'] as catDiff makes it), report } for putcat.py, and
// pictures to tools/furcheck/out/ (lynx-fit.png: the drawing red, the lynx blue, both purple; lynx-3dcat.png: how it looks).
// Serve the project on 8765 first (never the edit server): cd tools/furcheck && node ../blendmap/lynxfit.js [--rounds 2]
const { open } = require('../furcheck/common'), fs = require('fs'), path = require('path'), { PNG } = require('../furcheck/node_modules/pngjs');
const ROOT = path.join(__dirname, '..', '..'), ARGS = process.argv.slice(2), OUTD = path.join(ROOT, 'tools', 'furcheck', 'out');
const ROUNDS = (() => { const i = ARGS.indexOf('--rounds'); return i >= 0 ? +ARGS[i + 1] : 2; })();
const LX = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'lynx', 'stand.json'), 'utf8'));
const SIL = (() => { const im = PNG.sync.read(fs.readFileSync(path.join(ROOT, 'reference', 'lynx', 'stand.png'))), m = new Uint8Array(im.width * im.height);
  for (let i = 0; i < m.length; i++) m[i] = im.data[4 * i + 3] > 127 ? 1 : 0; return { W: im.width, H: im.height, m }; })();
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// the values stepped, each with its first step
const BODY = { ribW: 0.06, ribH: 0.06, pelW: 0.06, pelH: 0.06, waistLen: 0.05, waistH: 0.05, bodyH: 0.06, bellyDc: 6, bellyRc: 0.12, bellyTc: 8, bellyDb: 6, bellyRb: 0.12, bellyTb: 8,
  bellyDr: 3, bellyDm: 3, bellyDf: 3, bellyHf: 0.1, bellyHr: 0.1, bellyX: 3, bellyY: 3, neckCurve: 3, spTtx: 6, spTty: 6, spEtx: 6, spEty: 6, spTbx: 4, spTby: 4,
  spineCurve: 2, spWbx: 4, spWby: 4, spMwx: 4, spMwy: 4, spMtx: 4, spMty: 4, spWnx: 4, spWny: 4, spHnx: 4, spHny: 4 };   // (the back's line between its points: its handles)
const WIDTHS = { bodyW: 0.08, legThick: 0.12, thighW: 0.1, foldR: 0.1, hipSize: 0.1, hipW: 0.1, hipLen: 0.1, rumpR: 0.1, chestR: 0.1, bladeSize: 0.3, tailThick: 0.1,   /* (no neckW: the user's, 1.08, 2026-12-30) */
  rf2: 0.1, rf3: 0.1, rf4: 0.15, rb2: 0.1, rb3: 0.1, rb4: 0.1, rb5: 0.15, pawW: 0.06, pawH: 0.06, pawFront: 0.1, toeR: 0.1, legWrap: 0.1, hipSquare: 0.08, shoulderSquare: 0.08,
  hipX: 2, hipY: 2, shoulderX: 2, shoulderY: 2, hipSpread: 0.1, shoulderSpread: 0.1, bMidX: 2, bMidY: 2, fMidX: 2, fMidY: 2 };   // (the haunch's and the blade's place, the legs' middles)
// Some move the joints too (waistLen a front paw by 12 at three steps, hipLen a far knee by 17, spineCurve the back's middle by 6; legThick,
// thighW, foldR, rf2 a few): a step that takes any joint (all but the tail's tip) more than DRIFT from the lynx's is not taken. Without
// that the far front elbow, hidden from the silhouette, folded forward 31
const PROP = !ARGS.includes('--lynx-legs');   // (the legs in Gav's proportions, see PROP below; --lynx-legs: the lynx's own)
const DRIFT = 2, MOVES_POINTS = ['legThick', 'thighW', 'foldR', 'rf2'];
const DPR = 2;
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: DPR, url: 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese', settings: { coat: '3d' } });
  await pg.evaluate('__T.manual()'); await pg.waitForTimeout(300);
  // 1. the points
  const put = await pg.evaluate(([LX, PROP]) => {
    if (S.coat !== '3d') coatSwitch('3d');
    FUR_OFF = true; furApply();
    editGroup = 'stand'; stateEdit = null;
    refreshShapes(); legTops();
    const St = freeLook().at, sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]];
    const Wl = LX.legs.fn[0], Tl = LX.legs.bn[0], s = Math.hypot(St.W[0] - St.T[0], St.W[1] - St.T[1]) / Math.hypot(Wl[0] - Tl[0], Wl[1] - Tl[1]);
    const pawZ = LX.legs.fn[4][1], FLOOR = St.fn3[1], midL = (Wl[0] + Tl[0]) / 2, OX = (St.W[0] + St.T[0]) / 2;
    const g = q => [OX + s * (q[0] - midL), FLOOR - s * (q[1] - pawZ)], deg = (a, b) => [Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI];
    const tg = { W: g(Wl), T: g(Tl), head: g(LX.head) };
    tg.M = [(tg.W[0] + tg.T[0]) / 2, (tg.W[1] + tg.T[1]) / 2];
    const F = LX.legs.fn; for (let k = 0; k < 4; k++) tg['fn' + k] = g(F[k + 1]); tg.fna = deg(F[4], F[5]);
    const B = LX.legs.bn, ball = [B[2][0] + 0.75 * (B[3][0] - B[2][0]), B[2][1] + 0.75 * (B[3][1] - B[2][1])];
    tg.bn0 = tg.T.slice(); tg.bn1 = g(B[1]); tg.bn2 = g(B[2]); tg.bn3 = g(ball); tg.bn4 = g(B[3]); tg.bna = deg(B[3], B[4]);
    const len = a => Math.hypot(a[0], a[1]), mul = (a, k) => [a[0] * k, a[1] * k];
    const fabrik = (Q, L) => { Q = Q.map(q => q.slice()); const A = Q[0].slice(), Z = Q[Q.length - 1].slice(), n = Q.length - 1;
      for (let it = 0; it < 120; it++){
        Q[n] = Z.slice(); for (let j = n - 1; j >= 0; j--){ const e = len(sub(Q[j], Q[j + 1])) || 1e-6; Q[j] = add(Q[j + 1], mul(sub(Q[j], Q[j + 1]), L[j] / e)); }
        Q[0] = A.slice(); for (let j = 0; j < n; j++){ const e = len(sub(Q[j + 1], Q[j])) || 1e-6; Q[j + 1] = add(Q[j], mul(sub(Q[j + 1], Q[j]), L[j] / e)); }
      } return Q; };
    // the near legs' bones in Gav's proportions (the user, 2026-12-30: "i have a good ratio on the legs in the Siamese cat for the length of the
    // legs and what moves where … yes give proportion"): each leg as long as the lynx's from its top to its paw, its bones shared as Gav's
    // Stand shares them, the top and the paw where the lynx has them, the joints between bent as the lynx's (fabrik from them)
    if (PROP){
      const sh = S.cats.gav.shapes.stand, gavAt = (() => { const keep = { shapes: S.shapes, states: S.states, tailLength: S.tailLength };
        Object.assign(S, structuredClone(S.cats.gav)); refreshShapes(); const at = freeLook().at; Object.assign(S, keep); refreshShapes(); return at; })();
      window.__GAV_AT = gavAt;
      for (const [n, k1] of [['fn', 3], ['bn', 4]]){
        const Q0 = Array.from({ length: k1 + 1 }, (_, i) => tg[n + i]), G = Array.from({ length: k1 + 1 }, (_, i) => gavAt[n + i]);
        const Lg = G.slice(1).map((q, i) => len(sub(q, G[i]))), Ll = Q0.slice(1).map((q, i) => len(sub(q, Q0[i]))), tot = Ll.reduce((a, b) => a + b, 0), gt = Lg.reduce((a, b) => a + b, 0);
        const Q = fabrik(Q0, Lg.map(x => x / gt * tot)); Q.forEach((q, i) => { tg[n + i] = q; });
        (window.__PROP ||= {})[n] = { lynx: Ll.map(x => +x.toFixed(1)), now: Lg.map(x => +(x / gt * tot).toFixed(1)) };
      }
    }
    // the far legs: their top and paw Gav's step from the near ones', the bones between as long as the near leg's (a leg's bones are the near
    // and the far leg's averaged, legBones: far bones of other lengths pulled the near leg off its joints by up to 125)
    for (const [f, n, k0, k1] of [['ff', 'fn', 0, 3], ['bf', 'bn', 0, 4]]){
      const near = Array.from({ length: k1 - k0 + 1 }, (_, i) => tg[n + (k0 + i)]), L = near.slice(1).map((q, i) => len(sub(q, near[i])));
      const Q = fabrik(near.map((q, i) => add(q, sub(St[f + (k0 + i)], St[n + (k0 + i)]))), L);
      Q.forEach((q, i) => { tg[f + (k0 + i)] = q; }); tg[f + 'a'] = tg[n + 'a'].slice(); }
    tg.bf0 = tg.T.slice();
    // the tail: as long as the lynx's (hip → its root → its tip bone → its end), its tip at the end
    const TL = LX.tail, tailL = s * (Math.hypot(TL[0][0] - Tl[0], TL[0][1] - Tl[1]) + Math.hypot(TL[1][0] - TL[0][0], TL[1][1] - TL[0][1]) + Math.hypot(TL[2][0] - TL[1][0], TL[2][1] - TL[1][1]));
    S.tailLength = +(tailL / tailRef()).toFixed(3); tg.E = g(TL[2]);
    window.__LYNX = { s, pawZ, FLOOR, midL, OX, tg };
    return { s, tailLength: S.tailLength, tg };
  }, [LX, PROP]);
  console.log('scale', put.s.toFixed(1), 'Gav units a lynx unit; tail length', put.tailLength);
  // the points to their places: freeSettle, then a polish of what it leaves (as fitmap.js)
  const pin = () => pg.evaluate(() => {
    const { tg } = __LYNX, sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = a => Math.hypot(a[0], a[1]);
    for (let i = 0; i < 12; i++) freeSettle(tg, i % 2 ? 'fn1' : 'W');
    const ids = Object.keys(tg).filter(k => tg[k].length === 2), obj = S.shapes.stand, gain = {};
    const err = () => { const L = freeLook().at; let t = 0; for (const k of ids) if (L[k]) t += len(sub(tg[k], L[k])) ** 2; return t; };
    let best = { e: err(), keep: { ...obj } };
    for (let it = 0; it < 40; it++){ const L = freeLook();
      for (const id of ids){ if (!L.at[id]) continue; const e = sub(tg[id], L.at[id]); if (len(e) < 0.2) continue;
        for (const a of freeAxes(id, L)){ const x = e[0] * a.d[0] + e[1] * (a.d[1] || 0); freeAdd(a, x * (gain[id] ?? 1)); } }
      refreshShapes(); const e = err();
      if (e < best.e - 1e-3){ best = { e, keep: { ...obj } }; for (const id of ids) gain[id] = Math.min(2, (gain[id] ?? 1) * 1.15); }
      else { for (const k in obj) delete obj[k]; Object.assign(obj, best.keep); refreshShapes(); for (const id of ids) gain[id] = (gain[id] ?? 1) * 0.5; }
      if (best.e < 0.05) break; }
    for (const k in obj) delete obj[k]; Object.assign(obj, best.keep); refreshShapes(); legTops();
    const L = freeLook().at, per = {}; let worst = 0, at = '';
    for (const k in tg){ if (!L[k]) continue; const e = tg[k].length === 2 ? len(sub(tg[k], L[k])) : Math.abs(((tg[k][0] - L[k][0]) % 360 + 540) % 360 - 180) / 10; per[k] = +e.toFixed(1); if (e > worst){ worst = e; at = k; } }
    return { worst: +worst.toFixed(1), at, per };
  });
  let pinned = await pin(); console.log('points: worst', pinned.worst, 'at', pinned.at);
  // 2. the shapes against the silhouette: the drawing black on white, its far legs hidden
  await pg.evaluate(() => {
    const st = document.createElement('style'); st.id = 'fitStyle';
    st.textContent = '#bg, #shadow, #whiskers, #whiskPaint, #skel, #ghosts, #leg-bf, #leg-ff, #low-bf, #low-ff, #ptLow-bf, #ptLow-ff { display: none !important } svg { filter: brightness(0) }';
    document.head.appendChild(st);
    for (const e of document.querySelectorAll('body > *:not(svg):not(#stage):not(#wrap)')) if (!e.querySelector || !e.querySelector('svg')) e.style.visibility = 'hidden';
  });
  // (settle: a step that takes the joints off the lynx's has them put back first, freeSettle; revert() undoes a step not taken, that too)
  const shot = async (o, settle) => {
    const r = await pg.evaluate(([o, settle]) => {
      const sh = S.shapes.stand; window.__SNAP = { ...sh }; if (o) Object.assign(sh, o);
      refreshShapes(); let L = freeLook();
      const drift = () => { let d = 0; if (window.__LYNX) for (const k in __LYNX.tg){ const t = __LYNX.tg[k]; if (t.length === 2 && k !== 'E' && L.at[k]) d = Math.max(d, Math.hypot(t[0] - L.at[k][0], t[1] - L.at[k][1])); } return d; };
      let dr = drift();
      if (settle && dr > __LYNX.DRIFT){ const tg = { ...__LYNX.tg }; delete tg.E; freeSettle(tg, 'W'); for (const k in o) sh[k] = o[k]; refreshShapes(); L = freeLook(); dr = drift(); }
      applyTransform(0.5, 0, null, L.p); draw(L.p, 0, 0);
      const C = $('skel').parentNode.getScreenCTM(), hb = $('head').getBoundingClientRect(), g = $('catBody').getBoundingClientRect();
      return { C: [C.a, C.b, C.c, C.d, C.e, C.f], head: [hb.left, hb.top, hb.right, hb.bottom], box: [g.left, g.top, g.right, g.bottom], drift: dr };
    }, [o, settle]);
    const x0 = Math.max(0, Math.floor(r.box[0]) - 40), y0 = Math.max(0, Math.floor(r.box[1]) - 40), x1 = Math.min(1400, Math.ceil(r.box[2]) + 40), y1 = Math.min(900, Math.ceil(r.box[3]) + 40);
    return { ...r, im: PNG.sync.read(await pg.screenshot({ clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } })), x0, y0 };
  };
  const V = put, view = LX.view, hbL = LX.headBox;
  // a place in Gav's units to the lynx picture's pixel
  const toL = (gx, gy) => { const lx = (gx - V.OX) / V.s + V.midL, lz = (V.FLOOR - gy) / V.s + V.pawZ; return [(lx - view.cx) * view.ppu + view.w / 2, view.h / 2 - (lz - view.cz) * view.ppu, lx, lz]; };
  const lv = await pg.evaluate(() => ({ OX: __LYNX.OX, FLOOR: __LYNX.FLOOR, s: __LYNX.s, midL: __LYNX.midL, pawZ: __LYNX.pawZ })); Object.assign(V, lv);
  const miss = (s, pic) => {
    const [a, bb, c, dd, e, f] = s.C, det = a * dd - bb * c, { im } = s, W = im.width, H = im.height, out = pic ? new PNG({ width: W, height: H }) : null;
    const hx0 = s.head[0] - 4, hy0 = s.head[1] - 4, hx1 = s.head[2] + 4, hy1 = s.head[3] + 4;
    let n = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++){
      const sx = s.x0 + (i + 0.5) / DPR, sy = s.y0 + (j + 0.5) / DPR, k = 4 * (j * W + i);
      const gx = (dd * (sx - e) - c * (sy - f)) / det, gy = (-bb * (sx - e) + a * (sy - f)) / det, [px, py, lx, lz] = toL(gx, gy);
      const inHead = (sx >= hx0 && sx <= hx1 && sy >= hy0 && sy <= hy1) || (lx >= hbL[0] - 0.01 && lz >= hbL[1] - 0.01);   // (Gav's head, and the lynx's: its box forward of its back and up)
      const vx = Math.round(px), vy = Math.round(py), vin = vx >= 0 && vy >= 0 && vx < SIL.W && vy < SIL.H && SIL.m[vy * SIL.W + vx] === 1, gin = im.data[k] < 128;
      if (!inHead && vin !== gin) n++;
      if (out){ out.data[k] = gin ? 230 : 255; out.data[k + 1] = gin && vin ? 120 : gin ? 60 : vin ? 150 : 255; out.data[k + 2] = vin ? 230 : gin ? 60 : 255; out.data[k + 3] = inHead ? 90 : 255; }
    }
    return { n: n / (DPR * DPR), out };
  };
  // the back: Gav's withers, middle and tail point are on his back's line (a back leg's top is the tail point), the lynx's blade top and hip
  // inside its body. So they go as far under the lynx's back as they are under his own outline there (measured on the drawing, twice round)
  const silTop = lx => { const px = Math.round((lx - view.cx) * view.ppu + view.w / 2); for (let y = 0; y < SIL.H; y++) if (SIL.m[y * SIL.W + px]) return view.cz - (y - view.h / 2) / view.ppu; return null; };
  for (let it = 0; it < 3; it++){
    const s = await shot(null), [a, bb, c, dd, e, f] = s.C, W = s.im.width, H = s.im.height;
    const tg = await pg.evaluate(() => __LYNX.tg), at = await pg.evaluate(() => freeLook().at), set = {};
    for (const k of ['W', 'M', 'T']){
      const gx = at[k][0], col = Math.round((a * gx + c * at[k][1] + e - s.x0) * DPR);
      let top = null; for (let j = 0; j < H; j++) if (s.im.data[4 * (j * W + col)] < 128){ top = j; break; }
      if (top === null) continue;
      const sy = s.y0 + (top + 0.5) / DPR, sx = s.x0 + (col + 0.5) / DPR, det = a * dd - bb * c, topY = (-bb * (sx - e) + a * (sy - f)) / det;
      const lx = (gx - V.OX) / V.s + V.midL, lz = silTop(lx), want = V.FLOOR - V.s * (lz - V.pawZ);
      set[k] = [tg[k][0], tg[k][1] + (want - topY)];
    }
    await pg.evaluate(set => { const tg = __LYNX.tg; Object.assign(tg, set); if (set.T){ tg.bn0 = set.T.slice(); tg.bf0 = set.T.slice(); } }, set);
    pinned = await pin(); console.log('back to the lynx\'s:', Object.entries(set).map(([k, v]) => k + ' ' + v.map(x => x.toFixed(1)).join(',')).join('  '), '| points: worst', pinned.worst, 'at', pinned.at);
  }
  // the tail as long as the lynx's from where the tail point is now (on the back's line, 20 above its hip: measured from the hip, the tip was
  // 76 from the tail point with a tail 64 long, and the fit pulled its tip's offset out to -619, 734 trying to reach it; a walk's moments then
  // took it back, and setting off, them only part way in, the tail swung out to 640 long). Its tip's offset starts again from Gav's
  { const tl = await pg.evaluate(([LX]) => { const { tg } = __LYNX, g = q => [__LYNX.OX + __LYNX.s * (q[0] - __LYNX.midL), __LYNX.FLOOR - __LYNX.s * (q[1] - __LYNX.pawZ)];
      const P = [tg.T, g(LX.tail[0]), g(LX.tail[1]), g(LX.tail[2])], L = P.reduce((t, q, i) => i ? t + Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) : 0, 0);
      // (2026-12-30, the user: "make the tail of the cat match the Siamese cat's length": Gav's Tail length, the lynx's tail stretched to it
      // from the tail point, its bend kept. Till then the lynx's own, 0.775)
      S.tailLength = S.cats.gav.tailLength ?? 1; const k = tailRef() * tailK() / L; tg.E = [tg.T[0] + (P[3][0] - tg.T[0]) * k, tg.T[1] + (P[3][1] - tg.T[1]) * k];
      for (const k of ['spEx', 'spEy']) S.shapes.stand[k] = S.cats.gav.shapes.stand[k] ?? 0; refreshShapes(); return S.tailLength; }, [LX]);
    pinned = await pin(); console.log('tail length', tl, '(Gav\'s)', JSON.stringify(await pg.evaluate(() => window.__PROP)), '| points: worst', pinned.worst, 'at', pinned.at); }
  const was = await pg.evaluate(K => Object.fromEntries(K.map(k => [k, S.shapes.stand[k] ?? SHAPE_DEFAULT[k] ?? 0])), [...Object.keys(BODY), ...Object.keys(WIDTHS)]);
  const cur = { ...was }, steps = { ...BODY, ...WIDTHS };
  const revert = () => pg.evaluate(() => { const sh = S.shapes.stand; for (const k in sh) delete sh[k]; Object.assign(sh, __SNAP); refreshShapes(); });
  await pg.evaluate(D => { __LYNX.DRIFT = D; }, DRIFT);
  const score = async o => { const s = await shot(o, !!o); if (o && s.drift > DRIFT){ await revert(); return Infinity; } return miss(s).n; };
  let best = await score(cur); const first = best;
  for (let R = 0; R < ROUNDS; R++){
    const step = { ...steps };
    for (let round = 0; round < 8; round++){
      for (const k in steps) for (const sg of [1, -1]){
        const v = cur[k] + sg * step[k]; if (k in WIDTHS && v <= 0.05) continue;
        const o = { ...cur, [k]: +v.toFixed(4) }, e = await score(o); if (e < best - 0.5){ best = e; Object.assign(cur, o); break; } else await revert(); }
      for (const k in step) step[k] *= 0.6;
      console.log(`  round ${R + 1}.${round + 1}: apart ${Math.round(best)}`);
    }
    await pg.evaluate(o => { Object.assign(S.shapes.stand, o); refreshShapes(); }, cur);
    pinned = await pin(); best = await score(cur); console.log('points again: worst', pinned.worst, 'at', pinned.at, '; apart', Math.round(best));
  }
  // the legs' joints as far forward or back as puts the drawn leg on the lynx's: its mesh isn't centred on its bones (the elbow and wrist,
  // the knee and hock, near and far alike; drawn on the bones the near legs lay 3 behind the lynx's)
  const base = await pg.evaluate(() => JSON.parse(JSON.stringify(__LYNX.tg))), shift = { f: 0, b: 0 };
  for (const [leg, ids] of [['f', ['fn1', 'fn2', 'ff1', 'ff2']], ['b', ['bn1', 'bn2', 'bf1', 'bf2']]]){
    let bestD = 0, bestE = best;
    for (const dx of [-3, 3, 6, -6, 9]){
      await pg.evaluate(([base, sh, ids, dx]) => { const tg = __LYNX.tg; for (const k of ids) tg[k] = [base[k][0] + dx, base[k][1]];
        for (const k of ['fn1', 'fn2', 'ff1', 'ff2', 'bn1', 'bn2', 'bf1', 'bf2']) if (!ids.includes(k)) tg[k] = [base[k][0] + (k[0] === 'f' ? sh.f : sh.b), base[k][1]]; }, [base, shift, ids, dx]);
      await pin(); const e = await score(cur); console.log(`  ${leg === 'f' ? 'front' : 'back'} joints ${dx > 0 ? '+' : ''}${dx}: apart ${Math.round(e)}`);
      if (e < bestE - 2){ bestE = e; bestD = dx; }
    }
    shift[leg] = bestD;
    await pg.evaluate(([base, sh]) => { const tg = __LYNX.tg; for (const k of ['fn1', 'fn2', 'ff1', 'ff2', 'bn1', 'bn2', 'bf1', 'bf2']) tg[k] = [base[k][0] + (k[0] === 'f' ? sh.f : sh.b), base[k][1]]; }, [base, shift]);
    pinned = await pin(); best = await score(cur);
  }
  console.log('joints moved: front', shift.f, 'back', shift.b, '; apart', Math.round(best));
  // the last pass: only what leaves the joints where they are
  { const step = Object.fromEntries(Object.entries(steps).filter(([k]) => !MOVES_POINTS.includes(k)).map(([k, v]) => [k, v * 0.5]));
    for (const k in cur) cur[k] = await pg.evaluate(k => S.shapes.stand[k] ?? SHAPE_DEFAULT[k] ?? 0, k);   // (the pin moved some of them)
    for (let round = 0; round < 5; round++){
      for (const k in step) for (const sg of [1, -1]){
        const v = cur[k] + sg * step[k]; if (k in WIDTHS && v <= 0.05) continue;
        const o = { ...cur, [k]: +v.toFixed(4) }, e = await score(o); if (e < best - 0.5){ best = e; Object.assign(cur, o); break; } else await revert(); }
      for (const k in step) step[k] *= 0.6;
    }
    await pg.evaluate(o => { Object.assign(S.shapes.stand, o); refreshShapes(); }, cur);
    console.log('  last pass: apart', Math.round(best)); }
  // (the last round ends on the shapes, not the points: putting them back undid a third of what it won. How far they are off now)
  pinned = await pg.evaluate(() => { const { tg } = __LYNX, L = freeLook().at, per = {}; let worst = 0, at = '';
    for (const k in tg){ if (!L[k]) continue; const e = tg[k].length === 2 ? Math.hypot(tg[k][0] - L[k][0], tg[k][1] - L[k][1]) : Math.abs(((tg[k][0] - L[k][0]) % 360 + 540) % 360 - 180) / 10; per[k] = +e.toFixed(1); if (e > worst){ worst = e; at = k; } }
    return { worst: +worst.toFixed(1), at, per }; });
  console.log('points at the end: worst', pinned.worst, 'at', pinned.at, JSON.stringify(Object.fromEntries(Object.entries(pinned.per).filter(([, v]) => v > 1))));
  fs.writeFileSync(path.join(OUTD, 'lynx-fit.png'), PNG.sync.write(miss(await shot(cur), true).out));
  // 3. the widths into every position, and what the 3D cat has of its own
  const cat = await pg.evaluate(([W]) => {
    const st = S.shapes.stand, gav = S.cats.gav.shapes.stand;
    for (const g in S.shapes){ if (g === 'stand') continue; const o = S.shapes[g], G = S.cats.gav.shapes[g] || {};
      for (const k of W){ const g0 = G[k] ?? SHAPE_DEFAULT[k], s0 = gav[k] ?? SHAPE_DEFAULT[k]; if (typeof g0 !== 'number' || typeof s0 !== 'number' || typeof st[k] !== 'number') continue;
        o[k] = +(Math.abs(s0) > 1e-6 ? g0 * st[k] / s0 : st[k]).toFixed(3); } }
    for (const g in S.shapes) for (const k in S.shapes[g]) if (typeof S.shapes[g][k] === 'number') S.shapes[g][k] = +S.shapes[g][k].toFixed(3);
    refreshShapes(); legTops();
    return { cat: catDiff(catPick(), S.cats.gav), bones: legBones() };
  }, [Object.keys(WIDTHS)]);
  // how it looks: drawn in its colours, standing, no fur
  await pg.evaluate(() => { document.getElementById('fitStyle').remove(); const st = document.createElement('style'); st.textContent = '#skel, #ghosts { display: none !important }'; document.head.appendChild(st);
    refreshShapes(); const L = freeLook(); applyTransform(0.5, 0, null, L.p); draw(L.p, 0, 0); });
  { const r = await pg.evaluate(() => { const g = $('catBody').getBoundingClientRect(), h = $('head').getBoundingClientRect(); return [Math.min(g.left, h.left), Math.min(g.top, h.top), Math.max(g.right, h.right), Math.max(g.bottom, h.bottom)]; });
    const x0 = Math.max(0, Math.floor(r[0]) - 30), y0 = Math.max(0, Math.floor(r[1]) - 30);
    await pg.screenshot({ path: path.join(OUTD, 'lynx-3dcat.png'), clip: { x: x0, y: y0, width: Math.min(1400, Math.ceil(r[2]) + 30) - x0, height: Math.min(900, Math.ceil(r[3]) + 30) - y0 } }); }
  const report = { jointShift: shift, points: pinned, apart: { before: Math.round(first), after: Math.round(best) }, values: Object.fromEntries(Object.keys(cur).filter(k => Math.abs(cur[k] - was[k]) > 1e-4).map(k => [k, [was[k], cur[k]]])), bones: cat.bones };
  fs.writeFileSync(path.join(ROOT, 'reference', 'lynx', 'fit.json'), JSON.stringify({ cat: cat.cat, scale: put.s, report }, null, 1));
  console.log('apart', report.apart.before, '→', report.apart.after, '; bones', JSON.stringify(cat.bones), '→ reference/lynx/fit.json');
  console.log(errs.filter(e => !/GPU stall/.test(e)).slice(0, 5));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
