// view-walkrun.js <frames e.g. 1,2,3> <out.png> [map.json] [scale]: photo frames enlarged, with a map's points (old 4-point or new 5-point legs) and a 10 px grid
const { chromium } = require('../furcheck/node_modules/playwright-core'), fs = require('fs');
const ROWS = [108, 353, 594, 850], RH = [219, 215, 224, 213], X0 = 303, CW = 324.7;
const box = n => { const i = n - 1, c = i % 6, r = Math.floor(i / 6); return [X0 + c * CW, ROWS[r], CW, RH[r]]; };
(async () => {
  const [list, out, mapF, scS] = process.argv.slice(2), S = +(scS || 3), M = mapF ? JSON.parse(fs.readFileSync(mapF)) : {};
  const img = 'data:image/jpeg;base64,' + fs.readFileSync(__dirname + '/../../reference/walk-run/photos.jpg').toString('base64');
  const COL = { fn:'#ff3c3c', ff:'#dd5e5e', bn:'#3a7dff', bf:'#5c88dd', spine:'#00c800', tail:'#c85aff' };
  let html = '<body style="margin:0;background:#fff;font:12px sans-serif">';
  for (const n of list.split(',').map(Number)){
    const [x, y, w, h] = box(n), m = M[n] || {};
    let g = '';
    for (let v = 0; v <= w; v += 10) g += `<line x1="${v}" y1="0" x2="${v}" y2="${h}" stroke="${v % 50 ? '#0f02' : '#f0f6'}" stroke-width="0.3"/>`;
    for (let v = 0; v <= h; v += 10) g += `<line x1="0" y1="${v}" x2="${w}" y2="${v}" stroke="${v % 50 ? '#0f02' : '#f0f6'}" stroke-width="0.3"/>`;
    const line = (P, c) => P && P.length ? `<polyline points="${P.map(q => q.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="1"/>` + P.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="2" fill="${c}"/><text x="${q[0] + 2.5}" y="${q[1] - 1.5}" font-size="5" fill="${c}" stroke="#000" stroke-width="0.15">${i + 1}</text>`).join('') : '';
    if (m.head) g += line([m.head, ...(m.spine || [])], COL.spine);
    g += line(m.tail, COL.tail);
    for (const l of ['fn', 'ff', 'bn', 'bf']) g += line(m[l], COL[l]);
    html += `<div style="display:inline-block;margin:2px"><div>Photo ${n}</div><svg width="${w * S}" height="${h * S}" viewBox="0 0 ${w} ${h}"><image href="${img}" x="${-x}" y="${-y}" width="2532" height="1170"/>${g}</svg></div>`;
  }
  const b = await chromium.launch({ channel: 'chrome' }), pg = await (await b.newContext({ viewport: { width: 1000 * 2, height: 800 } })).newPage();
  await pg.setContent(html); await pg.waitForTimeout(300); fs.writeFileSync(out, await pg.screenshot({ fullPage: true })); await b.close();
})();
