// gav2map.js : Gav's own walk as a set for the mapper (reference/mapper.html?set=walk-gav), so its points can be put right by hand and the
// walk fitted from them (sheet2anim.py walk-gav → fitgait.js walk). Run it from tools/furcheck with the plain server on 8765:
//   cd tools/furcheck && node ../blendmap/gav2map.js
// Writes reference/walk-gav/1.png … 9.png and map.json (9 is 1 again) (a map already there is kept: only frame 1 and the pictures are made again;
// --fresh makes all of it again from Gav).
// Frame 1 is the run's last frame: Gav as his run has just slowed into the walk (in the run move, the first moment it is all walk). It
// stays as Gav has it: the mapper doesn't let it be moved and the edit server keeps it (the user, 2026-12-27: "the last run frame is the
// start of walk frame, I can not change"), so the walk mapped from it starts where the run ends. Frames 2–8 go on through one stride of
// his walk from there, an eighth of a stride apart, as his walk move has them at its steady pace.
// Points as the mapper has them, in the picture's pixels: legs of 6 (front: withers, shoulder, elbow, wrist, paw, toe; back: tail
// point, knee, hock, ankle, paw, toe), the spine head, withers, middle, tail point, its handles (h), the tail root, middle, tip and its
// two handles (h.Tt, h.Et); the floor under the paws as the mapper measures it (a paw point standing on it is pawR above it).
const { open } = require('../furcheck/common'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), FRESH = process.argv.includes('--fresh'), OPT = (process.argv.find(a => a.startsWith('--out=')) || '').slice(6);
const OUT = OPT ? path.resolve(OPT) : path.join(ROOT, 'reference', 'walk-gav');   // (--out=dir: somewhere else, to compare)
const CW = 360, CH = 260, DPR = 2, N = 8;   // the picture: CSS px round the cat, at 2× (720 × 520)
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const { b, pg, errs } = await open({ w: 1512, h: 982, dpr: DPR, url: 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese', settings: { posX: 15 } });
  await pg.evaluate(() => { document.body.style.background = '#fff'; });
  await pg.waitForTimeout(500);
  // Gav at plan time t: his points on the screen (CSS px)
  const shot = async (t, i, X0, Y0) => {
    const r = await pg.evaluate(t => { planT = t; setPlaying(false); return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => {
      const P = lastShown, C = P.skel.ctl, D = dragPoints(P), m = $('skel').parentNode.getScreenCTM(), sc = q => [m.a * q[0] + m.c * q[1] + m.e, m.b * q[0] + m.d * q[1] + m.f];
      const bz = (A, t) => [0, 1].map(j => (1 - t) ** 3 * A[0][j] + 3 * (1 - t) ** 2 * t * A[1][j] + 3 * (1 - t) * t * t * A[2][j] + t ** 3 * A[3][j]);
      const o = { e: $('cat').getScreenCTM().e, head: sc([P.head.x, P.head.y + HEAD_DROP]), spine: [C.W, C.M, C.T].map(sc), tail: [C.T, bz([C.T, C.hTt, C.hEt, C.E], 0.5), C.E].map(sc), h: {} };
      for (const k of ['Hn', 'Wn', 'Wb', 'Mw', 'Mt', 'Tb', 'Tt', 'Et']) if (C['h' + k]) o.h[k] = sc(C['h' + k]);
      for (const l of ['fn', 'ff']) o[l] = [C.W, ...D[l]].map(sc);
      for (const l of ['bn', 'bf']) o[l] = [C.T, ...D[l].slice(1)].map(sc);
      res(o); }))); }, t);
    if (X0 == null) return r;
    const k = q => [+((q[0] - X0) * DPR).toFixed(1), +((q[1] - Y0) * DPR).toFixed(1)];
    await pg.screenshot({ path: path.join(OUT, `${i}.png`), clip: { x: X0, y: Y0, width: CW, height: CH } });
    const f = { head: k(r.head), spine: r.spine.map(k), tail: r.tail.map(k), h: Object.fromEntries(Object.entries(r.h).map(([a, q]) => [a, k(q)])) };
    for (const l of ['fn', 'ff', 'bn', 'bf']) f[l] = r[l].map(k);
    return f;
  };
  // the floor (and the picture's top from it): under standing's paws (the run's start), the same in every frame
  const floorNow = () => pg.evaluate(() => { planT = 0; setPlaying(false); return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => {
    const P = lastShown, D = dragPoints(P), m = $('skel').parentNode.getScreenCTM(), y = q => m.b * q[0] + m.d * q[1] + m.f;
    res(Math.max(y(D.fn[3]), y(D.ff[3]), y(D.bn[4]), y(D.bf[4]))); }))); });
  // the run: when it is first all walk (its blend with the run gone), and where in the walk's stride that is
  const R = await pg.evaluate(() => { setPlaying(false); doMove('run'); setPlaying(false);
    const i = plan.steps.findIndex(s => s.gait && s.gait.mix), st = plan.steps[i], G = st.gait; let run = false;
    for (let t = 0; t < st.dur; t += 1 / 240){ const X = mixAt(G, t); if (X.m > 0.99) run = true; if (run && X.m <= 1e-3) return { t: st.start + t, ph: ((X.ph % 1) + 1) % 1 }; }
    return null; });
  if (!R) throw new Error('the run never turns into a walk');
  const fl = await floorNow(), Y0 = Math.round(fl - CH + 40);   // (the paws' points 40 px over the bottom)
  const box = r => { const xs = [...r.fn, ...r.ff, ...r.bn, ...r.bf, ...r.tail, r.head].map(q => q[0]); return (Math.min(...xs) + Math.max(...xs)) / 2; };
  const at1 = await shot(R.t), off = box(at1) - at1.e;   // (each picture centred on the cat)
  const back = f => Math.hypot(f.spine[0][0] - f.spine[2][0], f.spine[0][1] - f.spine[2][1]);
  // frame 1: the run's last
  const F = { 1: await shot(R.t, 1, Math.round(at1.e + off - CW / 2), Y0) };
  // (a fresh page for the walk: started where the run ended, it would set off the other way)
  await pg.reload(); await pg.evaluate(() => { document.body.style.background = '#fff'; }); await pg.waitForTimeout(500);
  // frames 2–8: his walk at a steady pace, an eighth of a stride on each, from where frame 1 is
  const W = await pg.evaluate(() => { setPlaying(false); doMove('walk'); setPlaying(false);
    const i = plan.steps.findIndex(s => s.gait && s.gait.kind === 'walk'), st = plan.steps[i]; return { start: st.start, dur: st.dur, Tc: st.gait.Tc }; });
  const mid = W.start + W.dur / 2, ph0 = ((mid - W.start) / W.Tc) % 1;
  for (let i = 2; i <= N; i++){
    const want = (R.ph + (i - 1) / N) % 1, t = mid + (((want - ph0) % 1) + 1) % 1 * W.Tc, at = await shot(t);
    F[i] = await shot(t, i, Math.round(at.e + off - CW / 2), Y0);
  }
  // the floor in the pictures: a paw point standing on it is the mapper's paw size above it (pawR: 0.04 of the back, its median)
  const backs = Object.values(F).map(back).sort((a, b) => a - b), pawR = 0.04 * (backs[(N - 1) >> 1] + backs[N >> 1]) / 2;
  const floor = +((fl - Y0) * DPR + pawR).toFixed(1);
  const file = path.join(OUT, 'map.json'); let old = {}; try { old = JSON.parse(fs.readFileSync(file)); } catch (e) {}
  const map = {};
  for (let i = 1; i <= N; i++){
    const f = { box: [0, 0, CW * DPR, CH * DPR], ...F[i], floor, ground: floor };
    map[i] = !FRESH && i > 1 && old[i] ? old[i] : f;
  }
  map[1].locked = true;
  // frame 9: frame 1 again, the stride come round (the user, 2026-12-27: the last frame is the first, so the walk goes round seamlessly), locked too
  map[N + 1] = { ...JSON.parse(JSON.stringify(map[1])), locked: true }; fs.copyFileSync(path.join(OUT, '1.png'), path.join(OUT, `${N + 1}.png`));
  fs.writeFileSync(file, JSON.stringify(map, null, 1));
  // where in the walk's stride frame 1 is (0 … 1, as walkKeyPhases has it), for gav2anim.py
  fs.writeFileSync(path.join(OUT, 'stride.json'), JSON.stringify({ ph1: +R.ph.toFixed(4), frames: N }));
  console.log('run → walk at', R.t.toFixed(3), 's, stride', R.ph.toFixed(3), '· floor', floor, '· frames', N, errs.slice(0, 3));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
