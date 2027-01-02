// sheet-walkrun.js <map.json> <out.png> [frames]: each photo with its skeleton beside Gav in the key frame fitted to it (KEY), or at the same moment of "Walk, run" with his
const { open } = require('../furcheck/common'), { chromium } = require('../furcheck/node_modules/playwright-core'), fs = require('fs');
const ROWS = [108, 353, 594, 850], RH = [219, 215, 224, 213], X0 = 303, CW = 324.7;
const box = n => { const i = n - 1, c = i % 6, r = Math.floor(i / 6); return [X0 + c * CW, ROWS[r], CW, RH[r]]; };
const COL = { fn:'#ff3c3c', ff:'#dd5e5e', bn:'#3a7dff', bf:'#5c88dd', spine:'#00b400', tail:'#c85aff' };
(async () => {
  const [mapF, out, listS] = process.argv.slice(2), M = JSON.parse(fs.readFileSync(mapF)), list = listS ? listS.split(',').map(Number) : Array.from({ length: 24 }, (_, i) => i + 1);
  const { b, pg, errs } = await open({ w: 2600, h: 800, dpr: 1, url: 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese', settings: { blink: false, eyeAuto: false, bgColor: '#ffffff', size: 45, posX: 8, ground: 12 } });
  await pg.evaluate('FUR_OFF = true; furApply(); __T.manual()'); await pg.waitForTimeout(250);
  const gav = {};
  const want = list.map(n => [n, M.gav[n][0]]).sort((a, c) => a[1] - c[1]);
  await pg.evaluate(`__T.start('walkrun')`); let t = 0;
  for (const [n, tt] of want){
    while (t < tt - 1e-6){ const dt = Math.min(1 / 60, tt - t); await pg.evaluate(`__T.step(${dt * 1000})`); t += dt; }
    await pg.waitForTimeout(60);
    const r = await pg.evaluate(() => {
      const p = lastShown, C = p.skel.ctl, D = dragPoints(p), Mx = document.getElementById('skel').getScreenCTM();
      const sc = q => [Mx.a * q[0] + Mx.c * q[1] + Mx.e, Mx.b * q[0] + Mx.d * q[1] + Mx.f];
      const o = { spine: [sc([p.head.x, p.head.y + HEAD_DROP]), sc(C.W), sc(C.M), sc(C.T)], tail: [sc(C.T), sc(p.tail[3]), sc(C.E)], floor: sc([0, FLOOR_Y])[1], label: catDebug.step && catDebug.step.label };
      for (const l of ['fn', 'ff', 'bn', 'bf']) o[l] = (l[0] === 'f' ? [sc(C.W)] : []).concat(D[l].map(sc));
      return o;
    });
    const xs = [...r.spine, ...r.tail, ...r.fn, ...r.ff, ...r.bn, ...r.bf].map(q => q[0]), ys = [...r.spine, ...r.tail, ...r.fn, ...r.ff, ...r.bn, ...r.bf].map(q => q[1]);
    const x0 = Math.min(...xs) - 70, y0 = Math.min(...ys) - 60, w = Math.max(...xs) - x0 + 70, h = Math.max(r.floor, ...ys) - y0 + 20;
    const png = await pg.screenshot({ clip: { x: Math.max(0, x0), y: Math.max(0, y0), width: w, height: h } });
    gav[n] = { r, x0: Math.max(0, x0), y0: Math.max(0, y0), w, h, img: 'data:image/png;base64,' + png.toString('base64'), t: tt };
  }
  // a photo a key frame was fitted to: Gav held in that frame, as the Animation tab holds it (a real walk or run at full speed, near leg on near leg)
  const KEY = { 1: 'walkFB', 4: 'walkFF', 9: 'runStart', 24: 'runLand', 18: 'runGather', 21: 'runPush', 22: 'runFly', 15: 'runLanding', 2: 'runStop' };
  for (const n of list.filter(n => KEY[n])){
    await pg.evaluate(name => { const { P, T } = stateMoment([name]); window.__key = { pose: poseAt(P, T), T }; draw(__key.pose, trPrevAt(P, T, 0, 1).lift || 0); }, KEY[n]);   // (drawn as its window in the panel is: drawSnaps)
    await pg.waitForTimeout(80);
    const r = await pg.evaluate(name => {
      const p = __key.pose, C = p.skel.ctl, D = dragPoints(p), Mx = document.getElementById('skel').getScreenCTM();
      const sc = q => [Mx.a * q[0] + Mx.c * q[1] + Mx.e, Mx.b * q[0] + Mx.d * q[1] + Mx.f];
      const o = { spine: [sc([p.head.x, p.head.y + HEAD_DROP]), sc(C.W), sc(C.M), sc(C.T)], tail: [sc(C.T), sc(p.tail[3]), sc(C.E)], floor: sc([0, FLOOR_Y])[1],
        label: 'key frame "' + GAIT_KEY[name] + '"' };
      for (const l of ['fn', 'ff', 'bn', 'bf']) o[l] = (l[0] === 'f' ? [sc(C.W)] : []).concat(D[l].map(sc));
      return o;
    }, KEY[n]);
    const all = [...r.spine, ...r.tail, ...r.fn, ...r.ff, ...r.bn, ...r.bf], xs = all.map(q => q[0]), ys = all.map(q => q[1]);
    const x0 = Math.max(0, Math.min(...xs) - 70), y0 = Math.max(0, Math.min(...ys) - 60), w = Math.max(...xs) - x0 + 70, h = Math.max(r.floor, ...ys) - y0 + 20;
    const png = await pg.screenshot({ clip: { x: x0, y: y0, width: w, height: h } });
    gav[n] = { r, x0, y0, w, h, img: 'data:image/png;base64,' + png.toString('base64'), key: true };
  }
  await b.close();
  const photo = 'data:image/jpeg;base64,' + fs.readFileSync(__dirname + '/../../reference/walk-run/photos.jpg').toString('base64');
  const line = (P, c, sc = 1) => P && P.length ? `<polyline points="${P.map(q => q.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${1.2 * sc}"/>` + P.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="${2.3 * sc}" fill="${c}"/><text x="${q[0] + 2.6 * sc}" y="${q[1] - 1.5 * sc}" font-size="${6 * sc}" fill="${c}" font-weight="bold">${i + 1}</text>`).join('') : '';
  const sk = (m, sc) => line(m.spine, COL.spine, sc) + line(m.tail, COL.tail, sc) + ['fn', 'ff', 'bn', 'bf'].map(l => line(m[l], COL[l], sc)).join('');
  let html = `<body style="margin:0;background:#fff;font:15px sans-serif;width:2400px"><div style="font:bold 22px sans-serif;padding:6px">Walk → run: the photos (Muybridge) on Gav's skeleton, beside Gav: in the key frame fitted to it, or else at the same moment of \"Walk, run\"</div>
    <div style="padding:0 6px 6px">${Object.entries({ 'front leg, near': COL.fn, 'front leg, far': COL.ff, 'back leg, near': COL.bn, 'back leg, far': COL.bf, spine: COL.spine, tail: COL.tail }).map(([k, c]) => `<span style="color:${c}">■</span> ${k}`).join(' &nbsp; ')} &nbsp; front legs 1 withers · 2 shoulder · 3 elbow · 4 wrist · 5 paw tip &nbsp; back legs 1 hip · 2 knee · 3 hock · 4 ball · 5 toe</div>`;
  const H = 230;
  for (const n of list){
    const [x, y, w, h] = box(n), m = M[n] || {}, sp = { spine: [m.head, ...m.spine], tail: m.tail, fn: m.fn, ff: m.ff, bn: m.bn, bf: m.bf }, g = gav[n];
    const gm = { spine: g.r.spine, tail: g.r.tail, fn: g.r.fn, ff: g.r.ff, bn: g.r.bn, bf: g.r.bf };
    const off = q => [q[0] - g.x0, q[1] - g.y0], gl = Object.fromEntries(Object.entries(gm).map(([k, P]) => [k, P.map(off)]));
    html += `<div style="display:inline-block;margin:3px;vertical-align:top"><div>Photo ${n} · ${g.key ? 'Gav, ' + g.r.label : 'Gav ' + g.t.toFixed(2) + ' s into "Walk, run" (between key frames)'}</div>
      <svg height="${H}" width="${H * w / h}" viewBox="0 0 ${w} ${h}"><image href="${photo}" x="${-x}" y="${-y}" width="2532" height="1170"/>${sk(sp, 1)}</svg>
      <svg height="${H}" width="${H * g.w / g.h}" viewBox="0 0 ${g.w} ${g.h}"><image href="${g.img}" width="${g.w}" height="${g.h}"/>${sk(gl, 3)}</svg></div>`;
  }
  const b2 = await chromium.launch({ channel: 'chrome' }), p2 = await (await b2.newContext({ viewport: { width: 2400, height: 900 } })).newPage();
  await p2.setContent(html); await p2.waitForTimeout(500); fs.writeFileSync(out, await p2.screenshot({ fullPage: true })); await b2.close();
  console.log(errs.filter(e => !/GPU/.test(e)).slice(0, 3).join('\n') || 'no page errors');
})();
