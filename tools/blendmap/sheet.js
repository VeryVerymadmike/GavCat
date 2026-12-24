// sheet.js [walk|run] : a contact sheet of the model's frames (reference/blender/<action>/NN.png, mirrored to face right as Gav does) with the
// points read off them (reference/blender/anim.json, see extract.py) drawn over, to check the reading: reference/blender/<action>-sheet.png
// Needs playwright-core from tools/furcheck (npm install there once).
const { chromium } = require('../furcheck/node_modules/playwright-core'), fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../../reference/blender'), A = JSON.parse(fs.readFileSync(path.join(DIR, 'anim.json'), 'utf8'));
const COL = { fn:'#7d63c4', ff:'#1f9e89', bn:'#d97a1e', bf:'#2f62d9' };   // as the page's skeleton
(async () => {
  for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ['walk', 'run']){
    const V = A.view, k = V.w / V.scale, X = u => V.w / 2 + (u - V.cam[0]) * k, Y = v => V.h / 2 - (v - V.cam[1]) * k;
    const line = (P, c, w = 2) => `<polyline points="${P.map(p => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}"/>` + P.map((p, i) => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="3.2" fill="${c}"/><text x="${(X(p[0]) + 4).toFixed(1)}" y="${(Y(p[1]) - 3).toFixed(1)}" font-size="9" fill="${c}">${i + 1}</text>`).join('');
    const cells = A[name].frames.map((f, i) => {
      const fp = path.join(DIR, name, String(i + 1).padStart(2, '0') + '.png');
      return `<div class="c"><img src="data:image/png;base64,${fs.readFileSync(fp).toString('base64')}"><svg viewBox="0 0 ${V.w} ${V.h}">
        ${line(f.spine, '#d0679a', 3)}${line(f.neck, '#d0679a', 2)}${line(f.head, '#5aa0bf', 2)}${line(f.tail, '#9c2f6b', 2)}
        ${['bf', 'ff', 'bn', 'fn'].map(l => line(f.legs[l], COL[l], 2.5)).join('')}</svg><b>${i + 1}</b></div>`; }).join('');
    const html = `<style>body{margin:0;background:#4f5158;font:12px sans-serif;color:#fff}.g{display:grid;grid-template-columns:repeat(5,${V.w / 2}px);gap:4px;padding:4px}
      .c{position:relative;width:${V.w / 2}px;height:${V.h / 2}px;background:#686b73}.c img,.c svg{position:absolute;inset:0;width:100%;height:100%}.c img{transform:scaleX(-1);opacity:.75}
      .c b{position:absolute;left:4px;top:2px}</style><div class="g">${cells}</div>`;
    const b = await chromium.launch({ channel: 'chrome', headless: true }), pg = await b.newPage({ viewport: { width: 5 * V.w / 2 + 28, height: 400 } });
    await pg.setContent(html); await pg.screenshot({ path: path.join(DIR, name + '-sheet.png'), fullPage: true }); await b.close();
    console.log('wrote', name + '-sheet.png');
  }
})();
