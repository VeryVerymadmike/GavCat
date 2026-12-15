// slide.js [name …] : do the hairs stay where they grow? Every transition (or those named) at 60 made-up frames a second: how far each part's hairs move
// along its outline from one frame to the next, apart from how the part itself moves and turns (its best fit), in the drawing's units: the mean of each
// transition, and its worst frames. A part changing shape slides some; a jump (a frame far above those round it) is a fault
const { open, SCENARIOS, OUT } = require('./common'), fs = require('fs');
const names = process.argv.slice(2), pick = names.length ? SCENARIOS.filter(s => names.includes(s[0])) : SCENARIOS.filter(s => !s[3]);
(async () => {
  const { b, pg, errs } = await open({ w: 1200, h: 800, dpr: 1, settings: { blink: false, eyeAuto: false } });
  await pg.evaluate('__T.manual()'); const rows = [];
  for (const [name, from, kind, cut] of pick) {
    const r = await pg.evaluate(`(() => { __T.runMove(${JSON.stringify(from)}, 1000 / 60, 20); for (let i = 0; i < 40; i++) __T.step(1000 / 60);
      const B = () => { const m = catBody.getScreenCTM(); return Math.hypot(m.a, m.b); }, out = []; let A = RIM_FUR.fur.roots(), did = false, idle = 0, cut = ${JSON.stringify(cut || null)}; __T.start(${JSON.stringify(kind)});
      for (let i = 0; i < 900; i++) { const s = __T.step(1000 / 60), N = RIM_FUR.fur.roots(), u = B();
        if (cut && !did && s.total > 0 && Number.isFinite(s.total) && s.t / s.total >= cut.at) { did = true; __T.start(cut.kind); }
        for (const [k, n] of N) { const a = A.get(k); if (!a || !/^(tail|leg|low|body|neck)/.test(k) || k === 'tailTip') continue; const S = n.length / 4;
          let ax = 0, ay = 0, nx = 0, ny = 0; for (let j = 0; j < n.length; j += 4) { ax += a[j]; ay += a[j + 1]; nx += n[j]; ny += n[j + 1]; } ax /= S; ay /= S; nx /= S; ny /= S;
          let c = 0, w = 0; for (let j = 0; j < n.length; j += 4) { const x = a[j] - ax, y = a[j + 1] - ay, X = n[j] - nx, Y = n[j + 1] - ny; c += x * X + y * Y; w += x * Y - y * X; } const l = Math.hypot(c, w) || 1; c /= l; w /= l;
          let t = 0; for (let j = 0; j < n.length; j += 4) { const x = a[j] - ax, y = a[j + 1] - ay, L = Math.hypot(n[j + 2], n[j + 3]) || 1; t += Math.abs((n[j] - nx - c * x + w * y) * -n[j + 3] + (n[j + 1] - ny - w * x - c * y) * n[j + 2]) / L; }
          out.push([+(t / S / u).toFixed(2), k, i, s.label]); }
        A = N; if (s.kind === 'idle') { if (++idle > 12) break; } else idle = 0; }
      return out; })()`);
    const mean = r.reduce((t, q) => t + q[0], 0) / (r.length || 1);
    // (a jump: far above the same part's frames either side)
    const by = {}; for (const q of r) (by[q[1]] ||= []).push(q);
    const jumps = Object.values(by).flatMap(Q => Q.filter((q, i) => q[0] > 1.5 && q[0] > 3 * Math.max(0.2, ...[i - 2, i + 2].map(j => Q[j] ? Q[j][0] : 0)))).sort((p, q) => q[0] - p[0]);
    rows.push({ name, mean: +mean.toFixed(3), jumps }); console.log(name.padEnd(20), 'mean', mean.toFixed(2), ' jumps', String(jumps.length).padStart(3), ' ', jumps.slice(0, 5).map(q => `${q[1]} ${q[0]} #${q[2]} ${q[3] || ''}`).join(' | '));
  }
  fs.writeFileSync(OUT + '/slide.json', JSON.stringify(rows, null, 1)); console.log('page errors:', errs.slice(0, 10)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
