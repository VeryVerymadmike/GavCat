// lockmaps.js: puts the walk's and the run's maps (reference/walk-video, run-video map.json) to the locked leg lengths of
// reference/legs-lock.js, as the mapper does on loading them (so what fitmap.js reads is what the mapper shows). Prints how far each point moved.
const fs = require('fs'), path = require('path'), { lockLegs } = require('../../reference/legs-lock.js');
const ROOT = path.join(__dirname, '..', '..');
for (const [set, solve3] of [['walk-video', false], ['run-video', true]]){
  const file = path.join(ROOT, 'reference', set, 'map.json'), M = JSON.parse(fs.readFileSync(file, 'utf8')), F = Object.keys(M).filter(k => /^\d+$/.test(k));
  const backs = F.map(k => Math.hypot(M[k].spine[0][0] - M[k].spine[2][0], M[k].spine[0][1] - M[k].spine[2][1])).sort((a, b) => a - b), h = backs.length >> 1;
  const back = backs.length % 2 ? backs[h] : (backs[h - 1] + backs[h]) / 2, pawR = 0.04 * back;   // (as the mapper's setBack, pawR)
  let worst = 0, at = '';
  for (const k of F){ const m = M[k], was = JSON.parse(JSON.stringify(m)); if (m.floorGuess) continue; lockLegs(m, m.floor - pawR, solve3);
    for (const l of ['fn', 'ff', 'bn', 'bf']) m[l].forEach((q, i) => { const e = Math.hypot(q[0] - was[l][i][0], q[1] - was[l][i][1]); if (e > worst){ worst = e; at = `frame ${k} ${l} point ${i + 1}`; } }); }
  fs.writeFileSync(file, JSON.stringify(M, null, 1)); console.log(set, 'most moved:', worst.toFixed(1), at);
}
