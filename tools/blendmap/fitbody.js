// fitbody.js walk|run [--frames 3,9] [--fur] | fitbody.js widths : each walk / run moment's body shaped as the video cat's (the user, 2026-12-28: "adjust the body
// circles and neck to look as close as possible to reference body, can be slightly slightly less fat"). Each moment is drawn on its own
// (no fur, black on white) and its outline set against the video frame's silhouette (videomask.js), put on Gav as fitmap.js puts the mapping
// (one scale, the paws' floor, the set's body over Standing's), less BODY_THIN all round. The heads are left out (Gav's is a kitten's), the
// rest counts: what one of them covers and the other doesn't. The moment's body values (BODY_KEYS: the chest's and the back's circles, how
// far down, how big and turned, the ribcage and the hips, the neck) are stepped one at a time while that shrinks, the steps halving.
// No fur by default (the user, 2026-12-28: "forget fur for now … look almost identical to cat in video in shape without fur"): the drawing
// against the silhouette as it is; --fur grows his outline by FUR_RIM and thins the video's by BODY_THIN, to fit how he looks in his fur.
// widths: the cat's own widths (WIDTH_KEYS: the legs, the haunches, the body, the tail, the neck), one set for every frame of both, so every
// position's shape takes them: fitted over a spread of walk and run frames together. Writes reference/walk-video/widths.json { widths }
// (tools/blendmap/putwidths.py puts them in every shape). Then refit each frame's body (walk, run) on them.
// Writes reference/<set>/<gait>body.json ({ out: { name: state } }, every value of each moment) for tools/jumpmap/putstates.py.
// Run fitmap.js first (the moments' points), then this (it keeps them: fitmap.js keeps these values too). On 8765, never the edit server.
const { open } = require('../furcheck/common'), fs = require('fs'), path = require('path'), { PNG } = require('../furcheck/node_modules/pngjs');
const { mask } = require('./videomask');
const ROOT = path.join(__dirname, '..', '..'), ARGS = process.argv.slice(2), GAIT = ARGS.find(a => ['walk', 'run'].includes(a)) || 'walk';
const ONLY = (() => { const i = ARGS.indexOf('--frames'); return i >= 0 ? ARGS[i + 1].split(',').map(Number) : null; })();
const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), med = v => { const s = v.slice().sort((a, b) => a - b); return s[s.length >> 1]; }, mean = v => v.reduce((a, b) => a + b, 0) / v.length;
const load = set => JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', set, 'map.json'), 'utf8'));
const WF = Array.from({ length: 18 }, (_, i) => load('walk-video')[String(i + 1)]);
// (as fitmap.js: Gav units a mapper unit, a paw on the mapper's floor, each set's body along the floor)
const SC = 98.09 / med(WF.map(f => d(f.spine[0], f.spine[2]))), PAW_Y = 320 - 4.8;
const PX = 2;   // video pixels a mapper unit (the frames are 940 × 690, the mapper's box 470 × 345)
const FUR = ARGS.includes('--fur'), BODY_THIN = FUR ? 3 : 0;   // video pixels off the silhouette all round (with --fur, "slightly slightly less fat": about 1.3 of Gav's units)
// how much wider his fur makes him look all round, in his units (his outline with the fur, over a pale background, less without it, over
// its length: 5.3 standing, 2026-12-28). With --fur his drawing is grown by it before it is set against the video cat, whose coat is smooth
const FUR_RIM = FUR ? 5 : 0;
// the values stepped, each with its first step: a frame's body (a moment's own), and the cat's widths (shape values, the same in Stand's and
// Run's shapes and so in every frame of both)
const BODY_KEYS = { bellyDc: 6, bellyRc: 0.12, bellyTc: 8, bellyDb: 6, bellyRb: 0.12, bellyTb: 8, ribW: 0.06, ribH: 0.06, pelW: 0.06, pelH: 0.06, neckCurve: 3 };   // (no neckW: the neck is one size in every position, see neckSize)
const WIDTH_KEYS = { legThick: 0.12, thighW: 0.1, foldR: 0.1, hipSize: 0.1, bodyW: 0.08, tailThick: 0.1, neckW: 0.1 };
const WIDTHS = ARGS.includes('widths'), SPREAD = { walk: [2, 5, 8, 11, 14, 17], run: [2, 5, 8, 11] };
const DPR = 2;
const erode = (m, W, H, n) => { let A = m; for (let s = 0; s < n; s++){ const B = new Uint8Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++){ const i = y * W + x; B[i] = A[i] & A[i - 1] & A[i + 1] & A[i - W] & A[i + W]; } A = B; } return A; };
// a set's frames: each one's moment, its group, its silhouette; and where the set's body goes along the floor
function setOf(gait, only){
  const set = gait === 'walk' ? 'walk-video' : 'run-video', n = gait === 'walk' ? 18 : 12, M = load(set), FR = Array.from({ length: n }, (_, i) => M[String(i + 1)]);
  const MIDX = mean(FR.map(f => (f.spine[0][0] + f.spine[2][0]) / 2));
  return FR.map((f, i) => ({ i, k: i + 1, gait, set, name: (gait === 'walk' ? 'walkK' : 'runK') + (i + 1), group: gait === 'walk' ? 'walk' : 'run', MIDX })).filter(F => !only || only.includes(F.k))
    .map(F => { const r = mask(path.join(ROOT, 'reference', set, `${F.k}.png`)); return { ...F, V: { W: r.W, H: r.H, m: erode(r.m, r.W, r.H, BODY_THIN) } }; });
}
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: DPR, url: 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese' });
  await pg.evaluate('__T.manual()'); await pg.waitForTimeout(300);
  await pg.evaluate(() => { FUR_OFF = true; furApply(); });
  const base = await pg.evaluate(() => {
    editGroup = 'stand'; stateEdit = null; refreshShapes();
    const St = freeLook().at, FLOOR = { f: St.fn3[1], b: St.bn4[1] };
    const st = document.createElement('style'); st.textContent = '#bg, #shadow, #whiskers, #whiskPaint, #skel, #ghosts { display: none !important } svg { filter: brightness(0) }'; document.head.appendChild(st);
    for (const e of document.querySelectorAll('body > *:not(svg):not(#stage):not(#wrap)')) if (!e.querySelector || !e.querySelector('svg')) e.style.visibility = 'hidden';
    return { mid: (St.W[0] + St.T[0]) / 2, FLb: FLOOR.b };
  });
  // one moment drawn, its own values o and the cat's widths w: where it lies on the screen, its head's box, and its picture there
  const shot = async (F, o, w) => {
    const r = await pg.evaluate(([name, o, GROUP, w]) => {
      if (w) for (const g of ['walk', 'run']) Object.assign(S.shapes[g], w);
      editGroup = GROUP; stateEdit = name; Object.assign(S.states[name], o || {}); refreshShapes();
      const L = freeLook(); applyTransform(0.5, 0, null, L.p); draw(L.p, 0, 0);   // (in the middle of the stage)
      const C = $('skel').parentNode.getScreenCTM(), hb = $('head').getBoundingClientRect(), g = $('catBody').getBoundingClientRect();
      return { C: [C.a, C.b, C.c, C.d, C.e, C.f], head: [hb.left, hb.top, hb.right, hb.bottom], box: [g.left, g.top, g.right, g.bottom] };
    }, [F.name, o, F.group, w]);
    const x0 = Math.max(0, Math.floor(r.box[0]) - 40), y0 = Math.max(0, Math.floor(r.box[1]) - 40), x1 = Math.min(1400, Math.ceil(r.box[2]) + 40), y1 = Math.min(900, Math.ceil(r.box[3]) + 40);
    const im = PNG.sync.read(await pg.screenshot({ clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } }));
    return { ...r, im, x0, y0 };
  };
  // how far apart: the pixels one covers and the other doesn't (out of the heads' box), and a picture of it (Gav red, the video blue, both purple)
  const miss = (s, F, pic) => {
    const v = F.V, OX = base.mid - F.MIDX * SC;
    const [a, bb, c, dd, e, f] = s.C, det = a * dd - bb * c, { im } = s, W = im.width, H = im.height, out = pic ? new PNG({ width: W, height: H }) : null;
    let G = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) G[i] = im.data[4 * i] < 128 ? 1 : 0;
    const grow = Math.round(FUR_RIM * Math.hypot(a, bb) * DPR);   // (the fur rim in this picture's pixels; round, by turns square and cross)
    for (let t = 0; t < grow; t++){ const B = G.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++){ const i = y * W + x; if (G[i]) continue;
      if (G[i - 1] || G[i + 1] || G[i - W] || G[i + W] || (t % 2 && (G[i - W - 1] || G[i - W + 1] || G[i + W - 1] || G[i + W + 1]))) B[i] = 1; } G = B; }
    const hx0 = s.head[0] - 4, hy0 = s.head[1] - 4, hx1 = s.head[2] + 4, hy1 = s.head[3] + 4;
    let n = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++){
      const sx = s.x0 + (i + 0.5) / DPR, sy = s.y0 + (j + 0.5) / DPR, k = 4 * (j * W + i);
      const inHead = sx >= hx0 && sx <= hx1 && sy >= hy0 && sy <= hy1;
      const gx = (dd * (sx - e) - c * (sy - f)) / det, gy = (-bb * (sx - e) + a * (sy - f)) / det;   // (the screen to Gav's units)
      const mx = (gx - OX) / SC, my = (gy - base.FLb) / SC + PAW_Y, vx = Math.round(mx * PX), vy = Math.round(my * PX);
      const vin = vx >= 0 && vy >= 0 && vx < v.W && vy < v.H && v.m[vy * v.W + vx] === 1, gin = G[j * W + i] === 1;
      if (!inHead && vin !== gin) n++;
      if (out){ out.data[k] = gin ? 230 : 255; out.data[k + 1] = gin && vin ? 120 : gin ? 60 : vin ? 150 : 255; out.data[k + 2] = vin ? 230 : gin ? 60 : 255; out.data[k + 3] = inHead ? 90 : 255; }
    }
    return { n: n / (DPR * DPR), out };
  };
  // values stepped one at a time while the miss shrinks, the steps halving
  const descend = async (cur, steps, score, rounds = 6) => {
    let best = await score(cur); const first = best, step = { ...steps };
    for (let round = 0; round < rounds; round++){
      for (const k in steps) for (const sg of [1, -1]){ const o = { ...cur, [k]: cur[k] + sg * step[k] }, e = await score(o); if (e < best - 0.5){ best = e; Object.assign(cur, o); break; } }
      for (const k in step) step[k] *= 0.6;
    }
    return { first, best };
  };
  const all = await pg.evaluate(() => JSON.parse(JSON.stringify(S.states)));
  if (WIDTHS){
    const FS = [...setOf('walk', SPREAD.walk), ...setOf('run', SPREAD.run)];
    const was = await pg.evaluate(K => Object.fromEntries(K.map(k => [k, S.shapes.walk[k] ?? SHAPE_DEFAULT[k] ?? 1])), Object.keys(WIDTH_KEYS)), cur = { ...was };
    const score = async w => { let t = 0; for (const F of FS) t += miss(await shot(F, null, w), F).n; return t; };
    const { first, best } = await descend(cur, WIDTH_KEYS, score, 5);
    for (const F of FS){ const pic = miss(await shot(F, null, cur), F, true).out; fs.writeFileSync(path.join(ROOT, 'tools', 'furcheck', 'out', `widths_${F.gait}${F.k}.png`), PNG.sync.write(pic)); }
    const widths = Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, +v.toFixed(3)]));
    fs.writeFileSync(path.join(ROOT, 'reference', 'walk-video', 'widths.json'), JSON.stringify({ widths, was, apart: { before: Math.round(first), after: Math.round(best) } }, null, 1));
    console.log('widths', JSON.stringify(was), '→', JSON.stringify(widths), ' apart', Math.round(first), '→', Math.round(best));
  } else {
    const FS = setOf(GAIT, ONLY), out = {}, report = {};
    for (const name of Object.keys(all)) if (name.startsWith(GAIT === 'walk' ? 'walkK' : 'runK')) out[name] = all[name];
    for (const F of FS){
      const st = { ...all[F.name] }, cur = Object.fromEntries(Object.keys(BODY_KEYS).map(k => [k, st[k] || 0]));
      const { first, best } = await descend(cur, BODY_KEYS, async o => miss(await shot(F, o), F).n);
      out[F.name] = { ...st, ...Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, +v.toFixed(3)])) };
      const pic = miss(await shot(F, cur), F, true).out; fs.writeFileSync(path.join(ROOT, 'tools', 'furcheck', 'out', `body_${GAIT}${F.k}.png`), PNG.sync.write(pic));
      report[F.name] = { before: Math.round(first), after: Math.round(best) };
      console.log(F.name, 'apart', Math.round(first), '→', Math.round(best));
    }
    const SET = GAIT === 'walk' ? 'walk-video' : 'run-video';
    fs.writeFileSync(path.join(ROOT, 'reference', SET, GAIT + 'body.json'), JSON.stringify({ out, report }, null, 1));
  }
  console.log(errs.filter(e => !/GPU stall/.test(e)).slice(0, 5));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
