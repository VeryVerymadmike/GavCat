// Stand check: do walking and running still set off from Standing and stop in it cleanly, whatever Stand is? (the user, 2026-12-28: Stand
// is where a walk ends up; they tune Stand themselves in the edit panel). Stand as built in, and changed: the body up and down, the front
// and back paws moved. For each, every trip and stop (walk, run, walk-run, a stop mid-walk, a stop mid-run, run then walk) is played at 60
// made-up frames a second, and between the strides (setting off, passing through Standing, stopping; the strides themselves are the
// mapped walk and run, not Stand's) it reports:
//   - a paw on the floor that slides (more than SLIDE units in a frame)
//   - the body (hips, withers) or the tail's tip jumping (more than JUMP units in a frame)
// and it warns when Stand's paws are far from where the walk stands them (more than FAR units: the paws step a long way as he stops) or
// off the floor.
// Run it after changing Stand:   node stands.js [--quick] [--coat 3d] [--strides]      (plain server on 8765; --quick: Stand as built in only;
// --coat: that coat's cat, the 3D cat its own Stand, walk and timing; --strides: the strides counted too, not only between them)
// Exits 1 on a slide, a jump or a page error.
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('playwright'); }
const URL = process.env.CAT_URL || 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese';
const LEGS = ['bn', 'bf', 'fn', 'ff'], SLIDE = 1.5, JUMP = 6, FAR = 40, FLOOR_OFF = 3, EDGE = 0.12;   // EDGE: s either side of a stride's start and end counted as between strides
const STANDS = [['as built in', {}], ['body 8 up', { catY: -8 }], ['body 8 down, paws kept', { catY: 8, fn3y: -8, ff3y: -8, bn4y: -8, bf4y: -8 }],
                ['front paws 12 forward', { fn3x: 12, ff3x: 12 }], ['back paws 10 back', { bn4x: -10, bf4x: -10 }]];
const TRIPS = [['walk'], ['run'], ['walkrun'], ['walk', 3, 'stand'], ['run', 2.2, 'stand'], ['run', 1.5, 'walk']];
(async () => {
  let b; try { b = await pw.chromium.launch({ channel: 'chrome' }); } catch (e) { b = await pw.chromium.launch(); }
  const quick = process.argv.includes('--quick'), STRIDES = process.argv.includes('--strides'); let bad = 0;
  const COAT = (() => { const i = process.argv.indexOf('--coat'); return i >= 0 ? process.argv[i + 1] : null; })();
  for (const [sname, mod] of quick ? STANDS.slice(0, 1) : STANDS){
    const pg = await b.newPage({ viewport: { width: 1512, height: 982 } }), errs = [];
    pg.on('pageerror', e => errs.push(String(e)));
    await pg.addInitScript(() => { try { localStorage.clear(); } catch (e) {}
      let a = 12345; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
    await pg.goto(URL);
    await pg.waitForFunction('typeof catDebug !== "undefined"', null, { timeout: 60000 });
    await pg.waitForTimeout(1500);
    const far = await pg.evaluate(([mod, FAR, OFF, COAT]) => {
      if (COAT) coatSwitch(COAT);
      Object.assign(S, { auto:false, routine:false, followCursor:false, lickCursor:false, pounce:false, jumpCursor:false });
      const s = S.shapes.stand; for (const [k, v] of Object.entries(mod)) s[k] = (s[k] || 0) + v; refreshShapes();
      // (drawing is left out: the checks read the pose as it would be drawn)
      window.draw = () => {}; window.trPrevFrame = () => {}; window.floorFrame = () => {}; window.applyTransform = () => {};
      const q = []; window.requestAnimationFrame = cb => { q.push(cb); return 0; }; let now = last;
      window.__step = ms => { now += ms; for (const cb of q.splice(0)) cb(now); };
      const paws = P => { const p = solveLegs(applyShape(addLife(P, 0, 0, true))); return Object.fromEntries(FOOT_LEGS.map(l => [l, p.legs[l][pawAt(l)]])); };
      const A = paws(POSES.stand), W = paws(POSES.walk), out = [];
      for (const l of FOOT_LEGS){ const d = Math.hypot(A[l][0] - W[l][0], A[l][1] - W[l][1]); if (d > FAR) out.push(`${l} paw ${d.toFixed(0)} from the walk's`); if (Math.abs(A[l][1] - W[l][1]) > OFF) out.push(`${l} paw ${(A[l][1] - W[l][1]).toFixed(1)} off the floor`); }
      return out;
    }, [mod, FAR, FLOOR_OFF, COAT]);
    console.log(`Stand ${sname}` + (far.length ? `  ⚠ ${far.join(', ')}` : ''));
    for (const [kind, cutAt, cutKind] of TRIPS){
      const R = await pg.evaluate(([kind, cutAt, cutKind, EDGE]) => {
        doMove('stand', { hold:true }); for (let i = 0; i < 90; i++) __step(1000 / 60); worldX = 0.15; startIdle(1); __step(16);
        const out = []; doMove(kind, { hold:true }); let did = !cutAt;
        for (let n = 0; n < 60 * 30; n++){
          __step(1000 / 60);
          if (!did && planT >= cutAt){ did = true; doMove(cutKind, { hold:true }); }
          const s = wasShown, st = curStep; if (!s || !st) continue;
          const lim = screenLim(lastShown, s.f), xs = clamp(s.x, lim[0], lim[1]);   // (drawn there: never past an edge, see applyTransform)
          const k = stageW / catScale(), sf = screenFacing(s.f), X = q => xs * k + sf * (q[0] - TURN_AXIS), lift = s.lift || 0, T = s.tail[s.tail.length - 1];
          const g = st.gait ? planT - st.start : -1, mid = g > EDGE && g < st.dur - EDGE;   // (in the strides: the mapped gait, not Stand's)
          out.push({ t: planT, i: plan.steps.indexOf(st) + ':' + st.to + ':' + (st.label || ''), mid, kind: plan.kind, f: s.f, spin: st.to === 'standSpun', x: xs * k, paws: FOOT_LEGS.map(l => [X(s.legs[l][pawAt(l)]), s.legs[l][pawAt(l)][1] - lift]),
                     body: [s.legs.bn[0][1] - lift, s.legs.fn[0][1] - lift], tail: Array.isArray(T) ? [X(T), T[1] - lift] : null });
          if (plan.kind !== kind && plan.kind !== cutKind && n > 30) break;   // (the trip is over: idle, or whatever the cat does next)
        }
        return out;
      }, [kind, cutAt, cutKind, EDGE]);
      const floor = Math.max(...R.flatMap(r => r.paws.map(p => p[1]))), worst = { slide: [0], body: [0], tail: [0] };
      for (let i = 1; i < R.length; i++){
        const a = R[i - 1], c = R[i]; if (a.mid && c.mid && !STRIDES) continue;
        if (a.kind !== c.kind && c.kind === 'idle') continue;   // (the trip's end: idle starts where it ended)
        if (a.f !== c.f || a.spin || c.spin) continue;   // (turning round: Turn's own check is slide.js)
        c.paws.forEach((p, j) => { const o = a.paws[j]; if (p[1] > floor - 1 && o[1] > floor - 1){ const d = Math.abs(p[0] - o[0]); if (d > worst.slide[0]) worst.slide = [d, c.t, LEGS[j]]; } });
        const db = Math.max(...c.body.map((v, j) => Math.abs(v - a.body[j]))); if (db > worst.body[0]) worst.body = [db, c.t];
        if (a.tail && c.tail){ const dt = Math.hypot(c.tail[0] - a.tail[0] - (c.x - a.x), c.tail[1] - a.tail[1]); if (dt > worst.tail[0]) worst.tail = [dt, c.t]; }
      }
      if (process.env.DEBUG && worst.slide[0] > SLIDE) for (const r of R) if (Math.abs(r.t - worst.slide[1]) < 0.1) console.log(r.t.toFixed(3), r.i, r.kind, r.mid, r.f, JSON.stringify(r.paws.map(p => p.map(v => +v.toFixed(1)))), r.x.toFixed(1));
      const fail = worst.slide[0] > SLIDE || worst.body[0] > JUMP || worst.tail[0] > JUMP; if (fail) bad++;
      const f = (w, n) => `${n} ${w[0].toFixed(1)}${w[0] ? ` at ${w[1].toFixed(2)} s${w[2] ? ' ' + w[2] : ''}` : ''}`;
      console.log(`  ${fail ? '✗' : '✓'} ${kind}${cutAt ? `, ${cutKind} at ${cutAt} s` : ''}: ${f(worst.slide, 'paw slide')}, ${f(worst.body, 'body jump')}, ${f(worst.tail, 'tail jump')}`);
    }
    if (errs.length){ bad++; console.log('  page errors:', errs.slice(0, 3).join(' | ')); }
    await pg.close();
  }
  await b.close();
  console.log(bad ? `\n${bad} problem(s)` : '\nall clean');
  process.exit(bad ? 1 : 0);
})();
