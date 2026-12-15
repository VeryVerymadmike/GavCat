// border.js [name …] [--every=N] : does the fur sit on the drawn outline? Each Nth frame (60 made-up frames a second) is taken twice, with
// the fur and with Fur ticked off (the plain drawing), on green (no fur is near it: on white the pale fur's tips counted as background), and compared: how much fur lies more than TOL units outside the drawing
// (stray: smears, lumps, a fatter cat) and how much of the drawing the fur leaves bare more than TOL units in from its outline (bare: a
// thinner cat, the drawing showing beside the fur), in square units, and how far out the fur reaches (its 99th percentile, units).
// Works with the rim fur and with fur.js's (CAT_URL=…?wallpaper&oldfur). Default: a few transitions; names from SCENARIOS
const { open, SCENARIOS, OUT } = require('./common'), fs = require('fs'), { PNG } = require('pngjs');
const args = process.argv.slice(2), every = +((args.find(a => a.startsWith('--every=')) || '').split('=')[1] || 4), DT = 1000 / 60, TOL = 3;
const names = args.filter(a => !a.startsWith('--')), pick = names.length ? SCENARIOS.filter(s => names.includes(s[0])) : SCENARIOS.filter(s => ['stand>sit', 'sit>lie', 'lie>stand', 'turn(sit)', 'turn(stand)', 'walk'].includes(s[0]));
// distance (pixels) from each pixel to the nearest one where m is set (8-neighbour chamfer)
function dist(m, w, h){
  const d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) d[i] = m[i] ? 0 : 1e9;
  const F = [[-1, 0, 1], [-1, -1, 1.414], [0, -1, 1], [1, -1, 1.414]];
  for (const dir of [1, -1]) for (let k = 0; k < w * h; k++){ const i = dir > 0 ? k : w * h - 1 - k, x = i % w, y = i / w | 0;
    for (const [dx, dy, c] of F){ const X = x + dx * dir, Y = y + dy * dir; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const v = d[Y * w + X] + c; if (v < d[i]) d[i] = v; } }
  return d;
}
const mask = im => { const m = new Uint8Array(im.width * im.height); for (let i = 0; i < m.length; i++){ const q = i * 4; m[i] = Math.max(im.data[q], 255 - im.data[q + 1], im.data[q + 2]) > 40 ? 1 : 0; } return m; };   // (not the green)
// the worst frame of each transition, out/border_<name>.png: the fur's picture, red where the drawing is bare, blue where the fur strays
function worstPic(on, mF, mD, dOut, dIn, upx, file){
  const o = new PNG({ width: on.width, height: on.height });
  for (let i = 0; i < mF.length; i++){ const q = i * 4, g = (on.data[q] + on.data[q + 1] + on.data[q + 2]) / 6 + 127;
    o.data.set(mF[i] && dOut[i] / upx > TOL ? [0, 90, 255, 255] : !mF[i] && mD[i] && dIn[i] / upx > TOL ? [255, 0, 0, 255] : mF[i] ? [g, g, g, 255] : [255, 255, 255, 255], q); }
  fs.writeFileSync(file, PNG.sync.write(o));
}
(async () => {
  const { b, pg, errs } = await open({ w: 1512, h: 982, dpr: 2, settings: { blink: false, eyeAuto: false, bgColor: '#00ff00' } });
  await pg.evaluate("for (const e of [document.documentElement, document.body]) e.style.setProperty('background', '#00ff00', 'important')");   // (?wallpaper is see-through: the page itself green)
  await pg.evaluate('__T.manual()'); await pg.waitForTimeout(150);
  const rows = [];
  for (const [name, from, kind, cut] of pick){
    await pg.evaluate(`__T.runMove(${JSON.stringify(from)}, ${DT}, 20) && 0`); await pg.evaluate(`__T.start(${JSON.stringify(kind)})`);
    let did = false, idle = 0, worst = -1; const fr = [];
    for (let n = 1; n < 2400; n++){
      const s = await pg.evaluate(`(() => { const s = __T.step(${DT}); const r = catBody.getBoundingClientRect(), B = catBody.getScreenCTM(); return { t: s.t, total: s.total, kind: s.kind, label: s.label, r: [r.left, r.top, r.right, r.bottom], u: Math.hypot(B.a, B.b) }; })()`);
      if (cut && !did && Number.isFinite(s.total) && s.total > 0 && s.t / s.total >= cut.at){ did = true; await pg.evaluate(`__T.start(${JSON.stringify(cut.kind)})`); }
      if (s.kind === 'idle'){ if (++idle > 6) break; } else idle = 0;
      if (n % every) continue;
      // (the head's fur picture is kept in the plain shot too: only the body's fur is measured)
      const pad = 40, clip = { x: Math.max(0, s.r[0] - pad), y: Math.max(0, s.r[1] - pad), width: s.r[2] - s.r[0] + 2 * pad, height: s.r[3] - s.r[1] + 2 * pad };
      const on = PNG.sync.read(await pg.screenshot({ clip }));
      await pg.evaluate('FUR_OFF = true; furApply(); if (HEAD_FUR.ready) HEAD_FUR.img.removeAttribute("display")'); const off = PNG.sync.read(await pg.screenshot({ clip })); await pg.evaluate('FUR_OFF = false; furApply()');
      const w = on.width, h = on.height, k = w / clip.width, upx = s.u * k;   // (pixels per unit)
      const mF = mask(on), mD = mask(off), dOut = dist(mD, w, h), inv = mD.map(v => 1 - v), dIn = dist(inv, w, h);
      let stray = 0, bare = 0; const far = [];
      for (let i = 0; i < mF.length; i++){ if (mF[i]){ const u = dOut[i] / upx; far.push(u); if (u > TOL) stray++; } else if (mD[i] && dIn[i] / upx > TOL) bare++; }
      far.sort((a, c) => a - c);
      fr.push({ n, label: s.label, stray: stray / (upx * upx), bare: bare / (upx * upx), reach: far.length ? far[Math.floor(far.length * 0.99)] : 0 });
      if (stray + bare > worst){ worst = stray + bare; worstPic(on, mF, mD, dOut, dIn, upx, OUT + `/border_${name.replace(/[^a-z0-9]+/gi, '_')}.png`); }
    }
    const max = k => Math.max(...fr.map(f => f[k])), mean = k => fr.reduce((t, f) => t + f[k], 0) / (fr.length || 1);
    const wf = fr.reduce((a, f) => f.stray + f.bare > a.stray + a.bare ? f : a, fr[0] || {});
    rows.push({ name, frames: fr.length, worstFrame: wf.n, strayMax: +max('stray').toFixed(0), strayMean: +mean('stray').toFixed(0), bareMax: +max('bare').toFixed(0), bareMean: +mean('bare').toFixed(0), reach: +max('reach').toFixed(1) });
    console.log(name.padEnd(14), JSON.stringify(rows[rows.length - 1]));
  }
  fs.writeFileSync(OUT + '/border.json', JSON.stringify(rows, null, 1));
  if (errs.length) console.log(errs.slice(0, 5).join('\n'));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
