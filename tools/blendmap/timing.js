// timing.js : the model's walk and run as numbers (reference/blender/anim.json): how fast the floor goes by under it (it walks on the spot),
// each paw's stance (planted: its ball goes back with the floor) and lift, where each paw lands and lifts off against its shoulder / hip,
// all in the model's back lengths (withers to the tail's root), so they compare with Gav's whatever the size. Writes reference/blender/timing.json
const fs = require('fs'), path = require('path'), DIR = path.join(__dirname, '../../reference/blender'), A = JSON.parse(fs.readFileSync(path.join(DIR, 'anim.json'), 'utf8'));
const out = {};
for (const name of ['walk', 'run']){
  const F = A[name].frames, n = F.length, fps = A.fps, BALL = l => l[0] === 'f' ? 4 : 3;   // (the ball: front knuckle 5, back ball 4, counted from 0)
  const back = F.map(f => Math.hypot(f.spine[f.spine.length - 1][0] - f.spine[0][0], f.spine[f.spine.length - 1][1] - f.spine[0][1])).reduce((a, b) => a + b) / n;
  const floor = Math.min(...F.flatMap(f => Object.values(f.legs).map(L => L[L.length - 1][1])));
  const low = l => Math.min(...F.map(f => f.legs[l][BALL(l)][1])), dx = (l, i) => F[(i + 1) % n].legs[l][BALL(l)][0] - F[i].legs[l][BALL(l)][0];
  // the floor's speed: the middle of the backward speeds of the balls while low (each paw rests at its own height: the rig rolls the foot)
  const vs = [];
  for (const l of ['fn', 'ff', 'bn', 'bf']){ const lo = low(l); for (let i = 0; i < n; i++) if (F[i].legs[l][BALL(l)][1] < lo + 0.6 && dx(l, i) < 0) vs.push(dx(l, i)); }
  vs.sort((a, b) => a - b); const belt = vs[Math.floor(vs.length / 2)];
  const legs = {};
  for (const l of ['fn', 'ff', 'bn', 'bf']){
    const lo = low(l), st = F.map((f, i) => f.legs[l][BALL(l)][1] < lo + 0.6 && Math.abs(dx(l, i) - belt) < Math.abs(belt) * 0.4);
    // tidy single-frame gaps, then the stance's first and last frame (land, lift)
    for (let i = 0; i < n; i++) if (!st[i] && st[(i + n - 1) % n] && st[(i + 1) % n]) st[i] = true;
    const land = st.findIndex((s, i) => s && !st[(i + n - 1) % n]), lift = st.findIndex((s, i) => !s && st[(i + n - 1) % n]);
    const top = l[0] === 'f' ? 1 : 0, rel = i => (F[i].legs[l][BALL(l)][0] - F[i].legs[l][top][0]) / back;   // the ball ahead (+) of its shoulder / hip
    const lifts = F.map(f => (f.legs[l][BALL(l)][1] - floor) / back), wristH = F.map(f => (f.legs[l][BALL(l) - 1][1] - floor) / back);
    legs[l] = { duty: st.filter(Boolean).length / n, land: land / n, lift: lift / n, landAt: land >= 0 ? rel(land) : null, liftAt: lift >= 0 ? rel((lift + n - 1) % n) : null,
                maxLift: Math.max(...lifts), stance: st.map(s => s ? '#' : '.').join('') };
  }
  out[name] = { frames: n, stride_s: n / fps, back, speed_backs_s: -belt * fps / back, stride_backs: -belt * n / back, legs };
}
fs.writeFileSync(path.join(DIR, 'timing.json'), JSON.stringify(out, null, 1));
for (const [k, o] of Object.entries(out)){
  console.log(`${k}: ${o.frames} frames, stride ${o.stride_s.toFixed(2)} s, ${o.speed_backs_s.toFixed(2)} backs/s, stride ${o.stride_backs.toFixed(2)} backs (back ${o.back.toFixed(2)})`);
  for (const [l, g] of Object.entries(o.legs)) console.log(`  ${l} ${g.stance}  duty ${g.duty.toFixed(2)} land ${g.land.toFixed(2)} lift ${g.lift.toFixed(2)}  lands ${g.landAt?.toFixed(2)} lifts ${g.liftAt?.toFixed(2)} backs from its top  lift ${g.maxLift.toFixed(2)}`);
}
