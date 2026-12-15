// pass 1: every transition in made-up time at 240 steps a second; each fur spine's points followed on screen
// flags: a point that jumps (moves far in one step while its steps before and after are small), fur hidden, bend() errors,
// spines stretched / folded far from the drawing, legs changing layer, the turn's mirror switching while fur shows
const { open, SCENARIOS, OUT } = require('./common'), fs = require('fs');
const DT = 1000 / 120, only = (process.argv[2] || '').startsWith('--') ? '' : process.argv[2];
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
(async () => {
  const { b, pg, errs } = await open({ w: 1512, h: 982, old: true, dpr: 1 });
  await pg.evaluate('__T.manual()'); await pg.waitForTimeout(150);
  const info = await pg.evaluate('__T.info()');
  const report = [], rows = [];
  for (const facingRun of (process.argv.includes('--right') ? [1] : [1, -1])){
    if (facingRun === -1){ await pg.evaluate(`__T.runMove('stand', ${DT}, 20); __T.runMove('turn', ${DT}, 20)`); }
    for (const [name, from, kind, cut] of SCENARIOS){
      if (only && !name.includes(only)) continue;
      if (process.env.PART === 'cut' && !cut) continue; if (process.env.PART === 'plain' && cut) continue;
      const F = await pg.evaluate(`(() => { __T.runMove(${JSON.stringify(from)}, ${DT}, 20); return __T.runMove(${JSON.stringify(kind)}, ${DT}, 40, ${JSON.stringify(cut || null)}); })()`);
      const tag = name + (facingRun < 0 ? ' [facing left]' : '');
      const R = { name: tag, frames: F.length, secs: +(F.length * DT / 1000).toFixed(2), jumps: [], hidden: [], layer: [], flips: [], grow: [], stretch: {}, fold: 0, bad: 0, endKind: F[F.length - 1].kind, labels: [...new Set(F.map(f => f.label))] };
      // screen position (in body units) of each spine point
      const pos = F.map(f => f.g.map(g => {
        if (!g.sp || g.vis !== 'visible') return null;
        const m = /matrix\(([^)]+)\)/.exec(g.tf)[1].split(',').map(Number), k = Math.hypot(m[0], m[1]);
        return g.sp.map((P, i) => (g.show && !g.show.includes(i)) || P[0][0] > 5e4 ? null : P.map(q => {
          if (!q.every(v => v === undefined || Number.isFinite(v))) R.bad++;
          const x = q[0] - g.v[0], y = q[1] - g.v[1]; return [(m[0] * x + m[2] * y + m[4]) / k, (m[1] * x + m[3] * y + m[5]) / k, q[2] ?? 1, q[3] ?? 1];
        }));
      }));
      info.rest.forEach((G, gi) => {
        const gname = G.part + (G.show ? '[' + G.show + ']' : '');
        // hidden while used and meant to show something
        let hid = 0, hidAt = null; F.forEach((f, k) => { const g = f.g[gi]; if (g.used && (!g.show || g.show.length) && (g.vis !== 'visible' || !g.sp)){ hid++; hidAt ??= f; } });
        if (hid) R.hidden.push({ group: gname, frames: hid, firstAt: hidAt.t, label: hidAt.label });
        for (let k = 1; k < F.length; k++){
          const a = F[k - 1].g[gi], c = F[k].g[gi];
          if (a.side !== c.side && a.side) R.grow.push({ group: gname, from: a.side, to: c.side, t: F[k].t, label: F[k].label });
          if (JSON.stringify(a.show) !== JSON.stringify(c.show)) R.layer.push({ group: gname, from: a.show, to: c.show, t: F[k].t, label: F[k].label });
        }
        G.rest.forEach((rest, si) => {
          const restLen = rest.slice(1).map((q, j) => Math.hypot(q[0] - rest[j][0], q[1] - rest[j][1]));
          for (let pi = 0; pi < rest.length; pi++){
            const d = [], dw = [];
            for (let k = 1; k < F.length; k++){
              const A = pos[k - 1][gi] && pos[k - 1][gi][si], B = pos[k][gi] && pos[k][gi][si];
              d.push(A && B ? Math.hypot(B[pi][0] - A[pi][0], B[pi][1] - A[pi][1]) : null); dw.push(A && B ? Math.abs(B[pi][2] - A[pi][2]) : null);
            }
            for (let k = 0; k < d.length; k++){
              if (d[k] === null) continue;
              const nb = []; for (let j = k - 4; j <= k + 4; j++) if (j !== k && j >= 0 && j < d.length && d[j] !== null) nb.push(d[j]);
              const m = med(nb);
              if (d[k] > 2.5 && d[k] > 4 * m + 1.5) R.jumps.push({ group: gname, spine: si, point: pi, by: +d[k].toFixed(1), around: +m.toFixed(2), t: F[k + 1].t, label: F[k + 1].label, to: F[k + 1].to, kind: F[k + 1].kind, facingChange: F[k].facing !== F[k + 1].facing, flipChange: F[k].flipB !== F[k + 1].flipB || F[k].flipH !== F[k + 1].flipH });
              if (dw[k] > 0.08) R.jumps.push({ group: gname, spine: si, point: pi, widthBy: +dw[k].toFixed(2), t: F[k + 1].t, label: F[k + 1].label });
            }
          }
          // stretch against the drawing, and the body's line folding back on itself
          for (let k = 0; k < F.length; k++){
            const P = pos[k][gi] && pos[k][gi][si]; if (!P) continue;
            for (let j = 1; j < P.length; j++){
              const r = Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]) / (restLen[j - 1] || 1), key = gname + ':' + si + ':' + j, S = R.stretch[key] ||= { min: 9, max: 0 };
              if (r < S.min){ S.min = +r.toFixed(2); S.minAt = F[k].label + '@' + F[k].t; } if (r > S.max){ S.max = +r.toFixed(2); S.maxAt = F[k].label + '@' + F[k].t; }
            }
            if (G.part === 'body') for (let j = 1; j + 1 < P.length; j++){
              const a = [P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]], c = [P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]];
              const ang = Math.acos(Math.max(-1, Math.min(1, (a[0] * c[0] + a[1] * c[1]) / ((Math.hypot(...a) * Math.hypot(...c)) || 1)))) * 180 / Math.PI;
              if (ang > R.fold){ R.fold = +ang.toFixed(0); R.foldAt = `point ${j} ${F[k].label}@${F[k].t} endOn=${F[k].endOn}`; }
            }
          }
        });
      });
      for (let k = 1; k < F.length; k++){
        const a = F[k - 1], c = F[k];
        if (a.flipB !== c.flipB) R.flips.push({ what: 'body mirror', t: c.t, label: c.label, bodyFurOpacity: c.endOn, spin: c.spin });
        if (a.flipH !== c.flipH) R.flips.push({ what: 'legs+tail mirror', t: c.t, label: c.label, bodyFurOpacity: c.endOn, spin: c.spin });
        if (a.stack !== c.stack) R.layer.push({ stack: a.stack + ' → ' + c.stack, t: c.t, label: c.label });
      }
      report.push(R);
      const worst = R.jumps.filter(j => j.by).sort((x, y) => y.by - x.by)[0];
      console.log(tag.padEnd(34), String(R.secs).padStart(6) + 's', 'jumps', String(R.jumps.length).padStart(4), worst ? `worst ${worst.by} (${worst.group} s${worst.spine} p${worst.point} ${worst.label}@${worst.t})`.padEnd(64) : ''.padEnd(64),
        'hidden', R.hidden.length, 'layer', R.layer.length, 'flips', R.flips.length, 'grow', R.grow.length, 'fold', R.fold, 'end', R.endKind);
    }
  }
  const bendErrs = await pg.evaluate('__T.errs');
  fs.writeFileSync(OUT + '/spines' + (only ? '_' + only.replace(/[^\w]+/g, '_') : '') + (process.env.PART ? '_' + process.env.PART : '') + '.json', JSON.stringify({ report, bendErrs, errs }, null, 1));
  console.log('bend errors:', bendErrs.length, bendErrs.slice(0, 5), '\npage errors:', errs.slice(0, 10));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
