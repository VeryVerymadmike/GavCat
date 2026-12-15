// pass 2: every transition at 60 made-up frames a second, a picture of each frame
// pop: a frame whose picture differs from the one before far more than the frames round it do (something snapped)
const { open, SCENARIOS, OUT } = require('./common'), fs = require('fs'), { PNG } = require('pngjs');
const DT = 1000 / 60, only = (process.argv[2] || '').startsWith('--') ? '' : process.argv[2], POPS = OUT + '/pops';
fs.mkdirSync(POPS, { recursive: true });
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const W = 1280, H = 720, CLIP = { x: 0, y: 250, width: W, height: H - 250 };
function diff(a, b){   // strongly changed pixels, and their box
  let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const A = a.data, B = b.data, w = a.width;
  for (let i = 0; i < A.length; i += 4){
    const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
    if (d > 60){ n++; const p = i >> 2, x = p % w, y = (p / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return { n, box: [x0, y0, x1, y1] };
}
function strip(imgs, box, file){   // frames side by side, cut to the box
  const m = 40, x0 = Math.max(0, box[0] - m), y0 = Math.max(0, box[1] - m), x1 = Math.min(imgs[0].width - 1, box[2] + m), y1 = Math.min(imgs[0].height - 1, box[3] + m), w = x1 - x0 + 1, h = y1 - y0 + 1;
  const out = new PNG({ width: (w + 6) * imgs.length, height: h }); out.data.fill(255);
  imgs.forEach((im, k) => PNG.bitblt(im, out, x0, y0, w, h, k * (w + 6), 0));
  fs.writeFileSync(file, PNG.sync.write(out));
}
(async () => {
  const { b, pg, errs } = await open({ w: W, h: H, dpr: 1, settings: { blink: false, eyeAuto: false, bgColor: '#ffffff' } });
  await pg.evaluate('__T.manual()'); await pg.waitForTimeout(150);
  const shot = async () => PNG.sync.read(await pg.screenshot({ clip: CLIP, scale: 'css' }));
  const report = [];
  for (const [name, from, kind, cut] of SCENARIOS){
    if (only && !name.includes(only)) continue;
    await pg.evaluate(`__T.runMove(${JSON.stringify(from)}, ${DT}, 20) && 0`);
    await pg.evaluate(`__T.start(${JSON.stringify(kind)})`);
    const fr = []; let idle = 0, did = false;
    for (let n = 0; n < 40 * 60; n++){
      const s = await pg.evaluate(`(() => { const s = __T.step(${DT}); return { t: s.t, total: s.total, kind: s.kind, label: s.label, to: s.to, facing: s.facing }; })()`);
      fr.push({ ...s, img: await shot() });
      if (cut && !did && Number.isFinite(s.total) && s.total > 0 && s.t / s.total >= cut.at){ did = true; await pg.evaluate(`__T.start(${JSON.stringify(cut.kind)})`); }
      if (s.kind === 'idle'){ if (++idle > 12) break; } else idle = 0;
    }
    const D = fr.slice(1).map((f, k) => diff(fr[k].img, f.img)), pops = [];
    for (let k = 0; k < D.length; k++){
      const nb = []; for (let j = k - 4; j <= k + 4; j++) if (j !== k && j >= 0 && j < D.length) nb.push(D[j].n);
      const m = med(nb);
      if (D[k].n > 150 && D[k].n > 3 * m + 100){
        const f = fr[k + 1], p = fr[k], why = [f.facing !== p.facing && 'facing swap', f.label !== p.label && 'next step: ' + f.label].filter(Boolean);
        const file = `${POPS}/${name.replace(/[^\w]+/g, '_')}_${String(k + 1).padStart(4, '0')}.png`;
        strip([fr[Math.max(0, k - 1)].img, fr[k].img, fr[k + 1].img, fr[Math.min(fr.length - 1, k + 2)].img], D[k].box, file);
        pops.push({ frame: k + 1, t: f.t, label: f.label, to: f.to, px: D[k].n, around: m, why, file });
      }
    }
    report.push({ name, frames: fr.length, pops, moveMedian: med(D.map(d => d.n)), moveMax: Math.max(...D.map(d => d.n)) });
    console.log(name.padEnd(24), String(fr.length).padStart(5), 'frames  pops', String(pops.length).padStart(3), pops.slice(0, 4).map(p => `#${p.frame} ${p.px}px(${p.around}) ${p.why.join('+') || '?'}`).join(' | '));
  }
  fs.writeFileSync(OUT + '/pixels' + (only ? '_' + only.replace(/[^\w]+/g, '_') : '') + '.json', JSON.stringify({ report, errs }, null, 1));
  console.log('page errors:', errs.slice(0, 10));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
