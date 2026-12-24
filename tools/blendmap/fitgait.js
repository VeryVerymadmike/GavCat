// fitgait.js walk|run [out.json] : the walk's four key moments (walkNB, walkNF, walkFB, walkFF) or the run's (runLand, runGather, runPush,
// runFly) as the rigged model's walk or run has them (reference/blender/anim.json, see extract.py; the user 2026-12-24: all of the model's
// walk, crouched as it is, the head to be raised after; then the run the same way). Each moment is the model's frame at the same point of
// the stride (the paws land in the model's order, see GAITS: its near front paw landing is the model's frame fnLand). From that frame:
//   - the back: the tail point, the middle of the back and the withers, and the head (the middle of its skull), the model's scaled to
//     Gav's back (tail point → withers, as long as his standing one);
//   - every leg from its top (front: the shoulder, down the shoulder blade from the withers; back: the tail point), each bone pointing as
//     the model's does at Gav's own standing length, so he keeps a kitten's legs and crouches as far as the model's joints bend;
//   - set down so its lowest planted paw stands on the floor (a planted paw still above it is let down to it, its joints with it), and
//     along the floor where the moment has it (the middle of its back); in the air (no paw down) as high as the moment has its back.
// A swinging front paw turns as the model's; the back paws keep the moment's own turn (the model has no bone from the ball to the toe).
// The tail is left as the moment has it. Writes the moments' new values to out.json (default reference/blender/<gait>fit.json); the
// page's own S.states are not saved. Serve the project on 8765 first (never the edit server).
// (Earlier the same day only the swinging legs were taken, the planted ones left as the photos had them: the model's crouch, bone for
// bone, left Gav's paws in the air at his own standing height)
const { open } = require('../furcheck/common'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), A = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference/blender/anim.json'), 'utf8'));
// arguments: walk|run, then (any order) an out.json, --crouch=c (both ends), --front=c, --back=c: how much of the model's crouch to keep,
// 1 (as the model, the default) … 0 (Gav's standing leg angles and back). Each bone's angle is the standing one turned that share of the
// way to the model's, the back's layout (withers, middle, head against the tail point) the same; the paws still set down on the floor;
// --low: the walk's moments written as the crouched walk's (walkLowNB …, see WALK_KEYS_LOW). Gav's two walks: the regular one at
// --crouch=0.5, the crouched one at 1 --low (reference/blender/walkfit-crouch50.json, -crouch100.json: as fitted 2026-12-24);
// --level=k: the back turned k of the way from the model's slope (withers far below the hips) to standing's (level) about the tail point,
// the head and the middle with it, and the front legs then as crouched as it takes for their planted paws to stand on the floor (the back
// paws set him down; with no front paw down, --front). The user, 2026-12-24: the walk and the run had the rump higher than the chest;
// --keephips: levelled, the hips stay as high as without it (the lowest planted paw sets him down as before, a planted paw above the
// floor let down to it), the chest comes up to the hips, not the hips down to the chest (the user, 2026-12-24, the regular walk; the back
// legs as crouched as it took to reach the floor left them straight, at standing's hip height); --head=c: how much of the model's head (against the withers) to keep, 0 standing's … 1 (default --front), not
// turned with the back; --swingfront=c: the crouch kept in a swinging front leg (default --front): less, it reaches lower, forward and down
// rather than out level under the chin (the user, 2026-12-24: the run's front legs reached too high); never through the floor
const ARGS = process.argv.slice(2), flag = k => { const a = ARGS.find(x => x.startsWith('--' + k + '=')); return a === undefined ? undefined : +a.split('=')[1]; };
const GAIT = ARGS.find(a => a === 'walk' || a === 'run') || 'walk', CR = flag('crouch') ?? 1, CROUCH = { f: flag('front') ?? CR, b: flag('back') ?? CR, level: flag('level') ?? 0, keep: ARGS.includes('--keephips') }; CROUCH.head = flag('head') ?? CROUCH.f; CROUCH.sf = flag('swingfront') ?? CROUCH.f;
const OUT = ARGS.find(a => a.endsWith('.json')) || path.join(ROOT, `reference/blender/${GAIT}fit.json`);
// the model's walk (frames of 27) and run (14): when each paw lands and lifts (from the toe's speed against the floor and its height)
const MODEL = {
  walk: { step: { fn: [0.5, 18.5], ff: [14, 31], bn: [7, 21.5], bf: [21, 39.5] }, fnLand: 0.5, group: 'stand' },
  run:  { step: { fn: [2.6, 5.6], ff: [1.6, 4.7], bn: [11.5, 13.5], bf: [9.5, 13] }, fnLand: 2.6, group: 'run' } }[GAIT];
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: 1, url: 'http://127.0.0.1:8765/cat-stretch.html' });
  const res = await pg.evaluate(([A, GAIT, STEP, FN0, GROUP, CROUCH]) => {
    const F = A[GAIT].frames, N = F.length, sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
    const len = a => Math.hypot(a[0], a[1]), unit = a => mul(a, 1 / (len(a) || 1)), mod = (x, m) => ((x % m) + m) % m;
    // a model point at a fractional frame, Gav's way up (y down), forward +x
    const at = (fr, get) => { const i = Math.floor(mod(fr, N)), j = (i + 1) % N, t = mod(fr, N) - i, a = get(F[i]), c = get(F[j]); return [a[0] + (c[0] - a[0]) * t, -(a[1] + (c[1] - a[1]) * t)]; };
    const backOf = f => Math.hypot(f.neck[0][0] - f.tail[0][0], f.neck[0][1] - f.tail[0][1]);
    const BACK = F.map(backOf).sort((a, b) => a - b)[N >> 1];
    // the middle of the model's back: half way along it, tail root → the spine's points → the withers
    const midBack = fr => { const P = [at(fr, f => f.tail[0]), ...[0, 1, 2, 3, 4].map(k => at(fr, f => f.spine[k])), at(fr, f => f.neck[0])], c = [0];
      for (let i = 1; i < P.length; i++) c.push(c[i - 1] + len(sub(P[i], P[i - 1])));
      const h = c[c.length - 1] / 2; let i = 1; while (i < P.length - 1 && c[i] < h) i++; const t = (h - c[i - 1]) / ((c[i] - c[i - 1]) || 1); return add(P[i - 1], mul(sub(P[i], P[i - 1]), t)); };
    // each moment's time in the stride from the near front paw's landing (0 … 1)
    const G = gaitPlan(GAIT, 1e5), m1 = x => ((x % 1) + 1) % 1;
    const moments = GAIT === 'walk' ? Object.fromEntries(Object.entries(walkKeyPhases()).filter(([k]) => !/^walkLow/.test(k)).map(([k, v]) => [k, m1(v - walkKeyPhases().walkNF)])) : runKeyPhases(G);
    editGroup = 'stand'; stateEdit = null; refreshShapes();
    const St = freeLook(), SD = dragPoints(St.p), sW = St.at.W, sT = St.at.T, s = len(sub(sW, sT)) / BACK;
    const bone = (l, k) => len(sub(SD[l][k + 1], SD[l][k])), blade = l => len(sub(SD[l][0], sW)), floor = { fn: SD.fn[3][1], ff: SD.ff[3][1], bn: SD.bn[4][1], bf: SD.bf[4][1] };
    // the crouch kept: a direction turned c of the way from standing's to the model's, a point moved c of the way
    const ang = v => Math.atan2(v[1], v[0]), turn = (ds, dm, c) => { let d = ang(dm) - ang(ds); d = mod(d + Math.PI, 2 * Math.PI) - Math.PI; const a = ang(ds) + c * d; return [Math.cos(a), Math.sin(a)]; };
    const sDir = (l, k) => unit(sub(SD[l][k + 1], SD[l][k])), sBlade = l => unit(sub(SD[l][0], sW)), lerp = (a, b, c) => add(a, mul(sub(b, a), c));
    const cB = (CROUCH.f + CROUCH.b) / 2, sRel = q => sub(q, sT);   // (the back's slope: both ends' share)
    const out = {}, report = {};
    for (const [name, t] of Object.entries(moments)){
      const fr = mod(FN0 + t * N, N); editGroup = GROUP; stateEdit = name; const o = S.states[name] = S.states[name] || {}; for (const k in o) if (/^(sp[TM][xy]|withers|withersX|head[XY]|[fb][nf][2-7][xy]|[fb][nf]Len)$/.test(k)) delete o[k]; refreshShapes();   // (the points it places, from the position itself: settling from the last fit got stuck short of far targets; the rest, the back's curve, the paws' turns, the belly, kept; Gav's own leg lengths, the photo fit had grown them)   // (Gav's own leg lengths: the photo fit had grown them)
      const cur = freeLook().at, T0 = at(fr, f => f.tail[0]), P = q => mul(sub(q, T0), s), tg = {};
      // the back against the tail point: the withers and the middle as far between standing's and the model's as cB, the head (against the withers) as the front's share
      tg.T = [0, 0]; const Wm = P(at(fr, f => f.neck[0])); tg.W = lerp(sRel(sW), Wm, cB); tg.M = lerp(sRel(St.at.M), P(midBack(fr)), cB);
      const headOff = lerp(sub(St.at.head, sW), sub(P(mul(add(at(fr, f => f.head[0]), at(fr, f => f.head[2])), 0.5)), Wm), CROUCH.head); tg.head = add(tg.W, headOff);
      const dirOf = (l, a, c) => unit(sub(at(fr, f => f.legs[l][c]), a === 'T' ? T0 : at(fr, f => f.legs[l][a]))), planted = {};
      for (const l of ['fn', 'ff', 'bn', 'bf']){ const [land, lift] = STEP[l]; planted[l] = mod(fr - land, N) < lift - land; }
      const front = c => { for (const l of ['fn', 'ff']) for (let cl = planted[l] ? c : CROUCH.sf; ; cl += 0.05){   // (a swinging paw: as --swingfront, more if that takes it through the floor)
        const sh = add(tg.W, mul(turn(sBlade(l), dirOf(l, 0, 1), cl), blade(l))), el = add(sh, mul(turn(sDir(l, 0), dirOf(l, 1, 2), cl), bone(l, 0)));
        const wr = add(el, mul(turn(sDir(l, 1), dirOf(l, 2, 3), cl), bone(l, 1))), pw = add(wr, mul(turn(sDir(l, 2), dirOf(l, 3, 4), cl), bone(l, 2)));
        tg[l + '0'] = sh; tg[l + '1'] = el; tg[l + '2'] = wr; tg[l + '3'] = pw;
        const d = turn(sDir(l, 3), dirOf(l, 4, 5), cl); tg[l + 'a'] = planted[l] ? cur[l + 'a'].slice() : [Math.atan2(d[1], d[0]) * 180 / Math.PI];
        if (planted[l] || cl >= 1.4 || pw[1] + dyNow < floor[l] - 4) break;
      } };
      let dyNow = -Infinity;   // (no floor check till he is set down: see front)
      const back = c => { for (const l of ['bn', 'bf']){
        const kn = mul(turn(sDir(l, 0), dirOf(l, 'T', 1), c), bone(l, 0)), hk = add(kn, mul(turn(sDir(l, 1), dirOf(l, 1, 2), c), bone(l, 1)));
        const an = add(hk, mul(turn(sDir(l, 2), dirOf(l, 2, 3), c), bone(l, 2))), pw = add(an, mul(turn(sDir(l, 3), dirOf(l, 3, 4), c), bone(l, 3)));
        tg[l + '1'] = kn; tg[l + '2'] = hk; tg[l + '3'] = an; tg[l + '4'] = pw;
      } };
      front(CROUCH.f); back(CROUCH.b);
      // set down: the lowest planted paw on its floor, along the floor where the moment's back is
      const pawK = l => l + (l[0] === 'f' ? '3' : '4'), down = ['fn', 'ff', 'bn', 'bf'].filter(l => planted[l]);
      const dy0 = down.length ? Math.min(...down.map(l => floor[l] - tg[pawK(l)][1])) : 0;   // (unlevelled: how far down the lowest planted paw sets him)
      if (CROUCH.level){   // (see --level)
        const sl = ang(sRel(sW)) - ang(tg.W), d = (mod(sl + Math.PI, 2 * Math.PI) - Math.PI) * CROUCH.level, co = Math.cos(d), si = Math.sin(d);
        const rot = q => [q[0] * co - q[1] * si, q[0] * si + q[1] * co]; tg.W = rot(tg.W); tg.M = rot(tg.M); tg.head = add(tg.W, headOff); front(CROUCH.f);
      }
      const lv = CROUCH.level && !CROUCH.keep && down.some(l => l[0] === 'b') ? down.filter(l => l[0] === 'b') : down;   // (levelled: the back paws set him down)
      const dy = CROUCH.level && CROUCH.keep && down.length ? dy0 : lv.length ? Math.min(...lv.map(l => floor[l] - tg[pawK(l)][1])) : (cur.W[1] + cur.T[1]) / 2 - (tg.W[1] + tg.T[1]) / 2, dx = (cur.W[0] + cur.T[0]) / 2 - (tg.W[0] + tg.T[0]) / 2;
      for (const k in tg) if (tg[k].length === 2) tg[k] = add(tg[k], [dx, dy]);
      dyNow = 0; front(CROUCH.f);
      tg.bn0 = tg.T.slice(); tg.bf0 = tg.T.slice();
      let cF = CROUCH.f, cB2 = CROUCH.b;
      const bd = down.filter(l => l[0] === 'b');
      if (false && CROUCH.level && CROUCH.keep && bd.length){   // (tried: see --keephips)   // the back legs as crouched as it takes for their planted paws to reach the floor, the hips where they are
        const gap = c => { back(c); for (const l of ['bn', 'bf']) for (let k = 1; k <= 4; k++) tg[l + k] = add(tg[l + k], tg.T); return Math.max(...bd.map(l => tg[pawK(l)][1] - floor[l])); };
        let lo = 0, hi = 1.6; if (gap(lo) < 0) hi = lo; else if (gap(hi) > 0) lo = hi;
        for (let i = 0; i < 30 && hi - lo > 1e-4; i++){ const m = (lo + hi) / 2; if (gap(m) > 0) lo = m; else hi = m; }
        cB2 = (lo + hi) / 2; const r = gap(cB2);   // (out of reach: he comes down that far, all of him)
        if (Math.abs(r) > 0.3) for (const k in tg) if (tg[k].length === 2) tg[k] = [tg[k][0], tg[k][1] - r];
      }
      const fd = down.filter(l => l[0] === 'f');
      if (CROUCH.level && (lv !== down || CROUCH.keep) && fd.length){   // the front legs as crouched as it takes for their planted paws to reach the floor
        const gap = c => { front(c); return Math.max(...fd.map(l => tg[pawK(l)][1] - floor[l])); };   // (> 0: below the floor; more crouch lifts it)
        let lo = 0, hi = 1.4; if (gap(lo) < 0) hi = lo; else if (gap(hi) > 0) lo = hi;
        for (let i = 0; i < 30 && hi - lo > 1e-4; i++){ const m = (lo + hi) / 2; if (gap(m) > 0) lo = m; else hi = m; }
        cF = (lo + hi) / 2; const r = gap(cF);   // (out of reach either way: the front end itself goes that far down or up)
        if (Math.abs(r) > 0.3 && !(CROUCH.keep && r < 0)){ const up = q => [q[0], q[1] - r]; for (const k of ['W', 'head', 'fn0', 'fn1', 'fn2', 'fn3', 'ff0', 'ff1', 'ff2', 'ff3']) tg[k] = up(tg[k]); tg.M = [tg.M[0], tg.M[1] - r / 2]; }
      }
      for (const l of down){ const n = l[0] === 'f' ? 3 : 4, g = floor[l] - tg[pawK(l)][1];   // (a planted paw still above its floor: let down, its joints with it)
        if (g > 0.3) for (let k = 1; k <= n; k++) tg[l + k] = add(tg[l + k], [0, g * k / n]); }
      for (let i = 0; i < 4; i++) freeSettle(tg, 'W');   // (a few times over: one settle's rounds may stop short of a far target)
      const L1 = freeLook(); let worst = 0; const per = {};
      for (const k in tg){ if (!L1.at[k] || tg[k].length !== 2) continue; const e = len(sub(tg[k], L1.at[k])); per[k] = +e.toFixed(1); worst = Math.max(worst, e); }
      out[name] = { ...S.states[name] };
      report[name] = { t: +t.toFixed(3), cF: +cF.toFixed(2), cB: +cB2.toFixed(2), Ty: +L1.at.T[1].toFixed(1), dWT: +(L1.at.W[1] - L1.at.T[1]).toFixed(1), frame: +fr.toFixed(1), worst: +worst.toFixed(1), planted: down.join(' '), tT: tg.T.map(v => +v.toFixed(1)), gotT: L1.at.T.map(v => +v.toFixed(1)), tW: tg.W.map(v => +v.toFixed(1)), gotW: L1.at.W.map(v => +v.toFixed(1)), off: Object.entries(per).filter(([, e]) => e > 4).map(([k, e]) => k + ':' + e).join(' ') };
    }
    return { out, report, scale: s, crouch: CROUCH };
  }, [A, GAIT, MODEL.step, MODEL.fnLand, MODEL.group, CROUCH]);
  if (GAIT === 'walk' && ARGS.includes('--low')) for (const o of [res.out, res.report]) for (const k of Object.keys(o)){ o[k.replace('walk', 'walkLow')] = o[k]; delete o[k]; }
  fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
  console.log('scale', res.scale.toFixed(2), 'units a model unit; crouch kept, front', CROUCH.f, 'back', CROUCH.b);
  for (const [k, r] of Object.entries(res.report)) console.log(k, 'frame', r.frame, 'planted', r.planted, 'front crouch', r.cF, 'back', r.cB, 'hips y', r.Ty, 'withers below hips', r.dWT, 'worst', r.worst, r.off);
  console.log(errs.filter(e => !/GPU stall/.test(e)).slice(0, 5));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
