// Pose check: every position as drawn, against the rules the code sets (see CLAUDE.md, "Limits on every pose"):
//   - a leg no longer than standing's + LEG_GIVE (front: shoulder → elbow → wrist, back: hip → knee → hock → ball)
//   - the tail the set length (TAIL_BASE × Tail length), give or take TAIL_GIVE
//   - nothing below the floor (FLOOR_Y)
//   - a front elbow open no more than ELBOW_MAX
//   - no value that is not a number
//   - every pose has its bones, skin and shape group (a pose made after those are worked out misses them)
//   - a fresh page keeps the built-in values (no one-time fix writing over them on every load)
// Run it before a push:   node poses.js [name …] [--strict]      (plain server on 8765)
// Exits 1 on a value that is not a number, a part below the floor, a pose missing its bones, skin or group, or a page error. Lengths and
// elbows are warnings (⚠): a position whose leg was longer already may keep it (legLimits); --strict makes them errors too.
// Left out: the run's legs (legStretch: they may stretch), and BASES, poses no move plays (only the frames made from them are drawn).
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('playwright'); }
const URL = process.env.CAT_URL || 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese';
const STRETCHY = new Set(['run']);   // legs that may stretch (p.legStretch)
const BASES = new Set(['jumpPush', 'jumpFly', 'jumpReach', 'jumpAbsorb']);   // the far jump's photo frames are made from these (PHOTO_POSE)
const STRICT = process.argv.includes('--strict');
(async () => {
  let b; try { b = await pw.chromium.launch({ channel: 'chrome' }); } catch (e) { b = await pw.chromium.launch(); }
  const pg = await b.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(String(e)));
  await pg.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });   // the built-in values, not what a browser kept
  await pg.goto(URL);
  await pg.waitForFunction('typeof catDebug !== "undefined"', null, { timeout: 60000 });
  await pg.waitForTimeout(1500);
  const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const names = await pg.evaluate(() => Object.keys(POSES));
  const setup = await pg.evaluate(() => {
    const bad = [];
    for (const k in POSES){ const p = POSES[k];
      if (!p.bones) bad.push(`${k}: no bones`); if (!p.skin) bad.push(`${k}: no skin`);
      if (!GROUP_OF[k] && !MID_OF[k]) bad.push(`${k}: no shape group (takes Stand's)`);
      if (!Array.isArray(p.tail) || p.tail.slice(1).some(a => typeof a !== 'number')) bad.push(`${k}: tail not in angles`); }
    // a fresh page shows the built-in values: a one-time fix whose flag is missing from DEFAULTS puts its values back over them on every
    // load, while the edit server (which starts from DEFAULTS) shows and saves the others (2026-12-23: the jump's, walk's and run's frames)
    const FROM_FUR = new Set(['coatColors', 'coatEarTop', 'coatEarBottom', 'savedAt']);   // (the inner ears' colours come from fur/settings.json)
    for (const k in S){ if (k === 'shapes' || FROM_FUR.has(k)) continue;
      if (k === 'states'){ for (const st in S.states) if (JSON.stringify(S.states[st]) !== JSON.stringify((DEFAULTS.states || {})[st])) bad.push(`state ${st}: a fresh page changes its built-in values`); }
      else if (JSON.stringify(S[k]) !== JSON.stringify(DEFAULTS[k])) bad.push(`setting ${k}: a fresh page changes its built-in value`); }
    return bad;
  });
  const shot = async k => { await pg.evaluate(k => catDebug.pose(k), k); await pg.waitForTimeout(90);
    return pg.evaluate(() => {
      const p = catDebug.shown, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      const D = dragPoints(p), legs = {}; for (const l of ['fn', 'ff', 'bn', 'bf']){ const Q = D[l], n = legPts(l) - 1; let t = 0; for (let i = 1; i < n; i++) t += d(Q[i], Q[i - 1]); legs[l] = t; }   // (as the skeleton's limit measures it: legLimits)
      const elbow = {}; for (const l of ['fn', 'ff']){ const [s, e, w] = p.legs[l], a = Math.atan2(s[1] - e[1], s[0] - e[0]) - Math.atan2(w[1] - e[1], w[0] - e[0]); let g = Math.abs(a * 180 / Math.PI) % 360; elbow[l] = g > 180 ? 360 - g : g; }
      const pts = [...p.body, ...p.tail, ...Object.values(p.legs).flat()];
      const nan = pts.some(q => !Number.isFinite(q[0]) || !Number.isFinite(q[1])) || !Number.isFinite(p.head.x) || !Number.isFinite(p.head.y);
      const low = Math.max(...Object.values(p.legs).flat().map(q => q[1]), ...p.body.map(q => q[1]));
      const tail = p.tail.reduce((t, q, i) => i ? t + d(q, p.tail[i - 1]) : 0, 0);
      return { legs, elbow, nan, low, tail, view: p.fx.view || 0 };
    }); };
  const K = await pg.evaluate(() => ({ LEG_GIVE, TAIL_GIVE, FLOOR_Y, ELBOW_MAX, TAIL_L: typeof TAIL_BASE !== 'undefined' ? TAIL_BASE * tailK() : 0 }));
  const ref = await shot('stand'), bad = [...setup], rows = [], warns = [];
  for (const k of names){
    if (only.length ? !only.includes(k) : BASES.has(k)) continue;
    const r = await shot(k), out = [], warn = [];
    if (r.nan) out.push('a value not a number');
    for (const l in r.legs) if (!STRETCHY.has(k) && r.legs[l] > ref.legs[l] * (1 + K.LEG_GIVE) + 1) warn.push(`${l} leg ${r.legs[l].toFixed(0)} (stand ${ref.legs[l].toFixed(0)}, +${((r.legs[l] / ref.legs[l] - 1) * 100).toFixed(0)}%)`);
    // (against the one length every tail is held to, TAIL_BASE × Tail length: standing's own tail is only one of them, 2026-12-23)
    if (r.view < 0.5 && K.TAIL_L > 1 && Math.abs(r.tail / K.TAIL_L - 1) > K.TAIL_GIVE + 0.01) warn.push(`tail ${r.tail.toFixed(0)} (set ${K.TAIL_L.toFixed(0)})`);
    if (r.low > K.FLOOR_Y + 0.5) out.push(`below the floor by ${(r.low - K.FLOOR_Y).toFixed(1)}`);
    for (const l in r.elbow) if (r.elbow[l] > K.ELBOW_MAX + 0.5) warn.push(`${l} elbow ${r.elbow[l].toFixed(0)}°`);
    if (STRICT) out.push(...warn.splice(0));
    const all = [...out, ...warn];
    rows.push(`${out.length ? '✗' : warn.length ? '⚠' : '✓'} ${k}${all.length ? ': ' + all.join(', ') : ''}`);
    if (out.length) bad.push(`${k}: ${out.join(', ')}`); if (warn.length) warns.push(k);
  }
  console.log(rows.join('\n'));
  if (errs.length) { console.log('\npage errors:\n' + errs.join('\n')); bad.push(...errs); }
  if (warns.length) console.log(`\n⚠ ${warns.length} longer than standing allows (or an elbow past ELBOW_MAX): ${warns.join(' ')}`);
  console.log(bad.length ? `\n${bad.length} problem(s):\n` + bad.join('\n') : '\nno errors');
  await b.close(); process.exit(bad.length ? 1 : 0);
})();
