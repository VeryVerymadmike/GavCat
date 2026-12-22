// comp.js <outdir> : each photographed pose held still: a picture and its skeleton's points on screen
const { open } = require('../furcheck/common'), fs = require('fs');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
(async () => {
  const { b, pg, errs } = await open({ w: 900, h: 700, dpr: 1, settings: { blink: false, eyeAuto: false, bgColor: '#ffffff', size: 45, posX: 50, ground: 12 } });
  await pg.evaluate('FUR_OFF = true; furApply()');
  const names = await pg.evaluate('Object.keys(PHOTO_POSE)'); const pts = {};
  for (const n of names){
    await pg.evaluate(n => catDebug.pose(n), n); await pg.waitForTimeout(250);
    pts[n] = await pg.evaluate(() => {
      const p = lastShown, C = p.skel.ctl, D = dragPoints(p), M = document.getElementById('skel').getScreenCTM();
      const sc = q => [M.a * q[0] + M.c * q[1] + M.e, M.b * q[0] + M.d * q[1] + M.f];
      const o = { H: sc([p.head.x, p.head.y + HEAD_DROP]), W: sc(C.W), M: sc(C.M), T: sc(C.T), E: sc(C.E), Tm: sc(p.tail[3]), floor: sc([0, FLOOR_Y])[1] };
      for (const l of ['fn', 'ff', 'bn', 'bf']) o[l] = D[l].map(sc);
      return o;
    });
    await pg.screenshot({ path: `${out}/${n}.png` });
  }
  fs.writeFileSync(out + '/pts.json', JSON.stringify(pts));
  console.log(errs.filter(e => !/GPU stall/.test(e)).slice(0, 5)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
