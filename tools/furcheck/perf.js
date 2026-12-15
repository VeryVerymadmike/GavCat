// pass 3: every transition in real time, at this Mac's screen size: frame pacing, main-thread time per frame and the fur's share,
// head fur rebuilds, long tasks; then the GPU time of each fur layer (drawn and waited for)
const { open, SCENARIOS, OUT } = require('./common'), fs = require('fs');
const only = (process.argv[2] || '').startsWith('--') ? '' : process.argv[2], furOff = process.argv.includes('--nofur'), headed = process.argv.includes('--headed');
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
const HOOK = `(() => {
  window.__P = { frames: [], cur: null, long: [], head: [] };
  const wrap = name => { const o = window[name]; window[name] = function(...a){ const t0 = performance.now(); try { return o.apply(this, a); } finally { if (__P.cur) __P.cur[name] = (__P.cur[name] || 0) + performance.now() - t0; } }; };
  ['draw', 'bodyFur', 'rimFur', 'headFur', 'furUnder', 'drawEdgeFur', 'solveLegs'].forEach(wrap);   // (rimFur: the cat's, bodyFur: with ?oldfur)
  const f0 = window.frame; window.frame = function(now){ const c = __P.cur = { ts: now }; const t0 = performance.now(); try { return f0(now); } finally { c.frame = performance.now() - t0; c.kind = plan.kind; c.label = curStep && curStep.label; __P.frames.push(c); __P.cur = null; } };
  const hb = window.headFurBuild; window.headFurBuild = async function(job){ const t0 = performance.now(), busy = HEAD_FUR.busy; try { return await hb(job); } finally { if (!busy) __P.head.push({ at: t0, ms: performance.now() - t0, kind: plan.kind, label: curStep && curStep.label }); } };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) __P.long.push({ at: e.startTime, ms: e.duration }); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
})()`;
(async () => {
  const { b, pg, errs } = await open({ w: 1512, h: 982, dpr: 2, headed });
  await pg.evaluate(HOOK);
  if (furOff) await pg.evaluate('FUR_OFF = true; furApply()');
  const idle = () => pg.waitForFunction('plan.kind === "idle"', null, { timeout: 60000, polling: 50 });
  const report = [];
  for (const [name, from, kind, cut] of SCENARIOS){
    if (only && !name.includes(only)) continue;
    if (cut) continue;
    await pg.evaluate(`doMove(${JSON.stringify(from)})`); await pg.waitForTimeout(60); await idle(); await pg.waitForTimeout(700);
    await pg.evaluate(`__P.frames.length = 0; __P.long.length = 0; __P.head.length = 0; __P.t0 = performance.now(); doMove(${JSON.stringify(kind)})`);
    await pg.waitForTimeout(60); await idle(); await pg.waitForTimeout(600);
    const P = await pg.evaluate('({ frames: __P.frames, long: __P.long, head: __P.head, t0: __P.t0 })');
    const F = P.frames, iv = F.slice(1).map((f, i) => f.ts - F[i].ts), col = k => F.map(f => f[k] || 0);
    const R = { name, frames: F.length, secs: +((F[F.length - 1].ts - F[0].ts) / 1000).toFixed(2), fps: +(1000 * iv.length / iv.reduce((t, v) => t + v, 0)).toFixed(1),
      ivP50: +pct(iv, 0.5).toFixed(1), ivP99: +pct(iv, 0.99).toFixed(1), ivMax: +Math.max(...iv).toFixed(1), over20: iv.filter(v => v > 20).length, over34: iv.filter(v => v > 34).length,
      frameMean: +(col('frame').reduce((t, v) => t + v, 0) / F.length).toFixed(2), frameP95: +pct(col('frame'), 0.95).toFixed(2), frameMax: +Math.max(...col('frame')).toFixed(2),
      furMean: +(col('bodyFur').reduce((t, v) => t + v, 0) / F.length).toFixed(2), furP95: +pct(col('bodyFur'), 0.95).toFixed(2), furMax: +Math.max(...col('bodyFur')).toFixed(2),
      rimMean: +(col('rimFur').reduce((t, v) => t + v, 0) / F.length).toFixed(2), rimP95: +pct(col('rimFur'), 0.95).toFixed(2),
      underMean: +(col('furUnder').reduce((t, v) => t + v, 0) / F.length).toFixed(2), drawMean: +(col('draw').reduce((t, v) => t + v, 0) / F.length).toFixed(2), legsMean: +(col('solveLegs').reduce((t, v) => t + v, 0) / F.length).toFixed(2),
      headBuilds: P.head.length, headMs: P.head.map(h => Math.round(h.ms)), headDuring: P.head.filter(h => h.kind !== 'idle').length, long: P.long.map(l => Math.round(l.ms)),
      slow: iv.map((v, i) => ({ v: +v.toFixed(1), label: F[i + 1].label, at: +((F[i + 1].ts - F[0].ts) / 1000).toFixed(2) })).filter(x => x.v > 20).slice(0, 12) };
    report.push(R);
    console.log(name.padEnd(14), `${R.frames}f ${R.secs}s`.padEnd(13), `fps ${R.fps} p99 ${R.ivP99} max ${R.ivMax} >20ms:${R.over20} >34ms:${R.over34}`.padEnd(52), `rim ${R.rimMean}/${R.rimP95}ms  frame() ${R.frameMean}/${R.frameP95}/${R.frameMax}ms  fur ${R.furMean}/${R.furP95}/${R.furMax} (under ${R.underMean}) draw ${R.drawMean}`.padEnd(70), `head ${R.headBuilds}x [${R.headMs}] long [${R.long}]`);
  }
  // each fur layer's GPU time: drawn 30 times with its last spines, waiting for the GPU each time
  let gpu = null;
  // (the rim fur: its one canvas, drawn again for the cat as last shown)
  if (!furOff && await pg.evaluate('RIM_FUR.ready')) gpu = await pg.evaluate(() => { const cv = RIM_FUR.fur.canvas, gl = cv.getContext('webgl2'), px = new Uint8Array(4), one = () => { rimFur(lastShown); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    for (let i = 0; i < 5; i++) one(); const t0 = performance.now(); for (let i = 0; i < 30; i++) one();
    return [{ part: 'rim', ms: +((performance.now() - t0) / 30).toFixed(2), canvas: cv.width + 'x' + cv.height, hairs: RIM_FUR.fur.stats().hairs }]; });
  else if (!furOff) gpu = await pg.evaluate(() => BODY_FUR.groups.map(g => {
    const cv = [...g.box.querySelectorAll('canvas')].find(c => c.getContext('webgl2')), gl = cv && cv.getContext('webgl2'), L = g.__last, px = new Uint8Array(4);
    if (!gl || !L || g.box.style.visibility !== 'visible') return { part: g.part, show: g.showNow || g.show || null, skipped: true };
    const one = () => { g.fur.bend(L.sp, L.view, L.floor, L.z, L.skip, ...(L.more || [])); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    for (let i = 0; i < 5; i++) one();
    const t0 = performance.now(); for (let i = 0; i < 30; i++) one();
    return { part: g.part, show: g.showNow || g.show || null, ms: +((performance.now() - t0) / 30).toFixed(2), canvas: cv.width + 'x' + cv.height, hairs: g.fur.stats().lines, side: g.side, quality: g.fur.get().quality };
  }));
  if (gpu){ console.log('GPU per fur layer (draw + wait):'); for (const g of gpu) console.log(' ', JSON.stringify(g)); console.log('  total ms:', gpu.reduce((t, g) => t + (g.ms || 0), 0).toFixed(2), ' hairs drawn per frame:', gpu.reduce((t, g) => t + (g.hairs || 0), 0)); }
  fs.writeFileSync(OUT + '/perf' + (furOff ? '_nofur' : '') + (headed ? '_headed' : '') + '.json', JSON.stringify({ report, gpu, errs }, null, 1));
  console.log('page errors:', errs.slice(0, 10));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
