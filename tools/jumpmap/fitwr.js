// fitwr.js <map.json> <out.json> : fits the walk's and the run's key moments (S.states walk… / run…) to the walk-run photos
// (reference/walk-run/map.json, Gav's numbering: front legs withers, shoulder, elbow, wrist, paw tip; back legs hip, knee, hock,
// ball, toe). As fit.js does for the jumps: Gav takes the photo cat's leg lengths (fnLen …, the paws stay his) and from the photo the back
// line, the direction of every bone, the head's and the tail's. Each moment is held where it is in a real walk or run (its
// own height and paws), so what is fitted is that moment's change. A photo's legs are matched to Gav's either way round
// as the map has them (near is near, so a key frame looks as its photo, leg for leg), or swapped (1: the walk's mirrored moments),
// or 'auto' (the paw further forward in the photo is the one further forward on Gav). The map as set by hand on
// reference/mapper.html (2026-12-23) adds the shoulder blade (front 1 → 2: where the shoulder is from the withers) and the spine's
// handles (h: the neck, the back's and the loin's curve), which are fitted to Gav's own handles (spWn … spTb) too
const { open } = require('../furcheck/common'), fs = require('fs');
const MAP = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
// moment: [photo, front legs swapped, back legs swapped]
const PICK = {
  runStart: [9, 0, 0], runLand: [24, 0, 0], runGather: [18, 0, 0], runPush: [21, 0, 0], runFly: [22, 0, 0],
  runLanding: [15, 0, 0], runStop: [2, 0, 0],
  // (photo 1: the near back paw has just landed, photo 4: the near front one; mirrored, the far ones. Till 2026-12-23 the other way
  // round: each moment had the paw about to lift where the stride had it landing, and its paws moved up to 145 px while down)
  walkNB: [1, 0, 0], walkFB: [1, 1, 1], walkNF: [4, 0, 0], walkFF: [4, 1, 1],
};
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: 1, url: 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese' });
  const res = await pg.evaluate(([MAP, PICK]) => {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
    const len = a => Math.hypot(a[0], a[1]), unit = a => mul(a, 1 / (len(a) || 1)), dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    // the spine's handles, as the skeleton drags them, for the fit to move (this page only: the source's freeLook and freeAxes are left as they are)
    const HK = ['Hn', 'Wn', 'Wb', 'Mw', 'Mt', 'Tb'], fl0 = freeLook, fa0 = freeAxes;
    freeLook = () => { const L = fl0(), C = L.p.skel.ctl; if (C && !L.front) for (const k of HK) if (C['h' + k]) L.at['h' + k] = C['h' + k].slice(0, 2); return L; };
    freeAxes = (id, L) => /^h[A-Z]/.test(id) ? [{ k:['sp' + id.slice(1) + 'x'], d:[1, 0] }, { k:['sp' + id.slice(1) + 'y'], d:[0, 1] }] : fa0(id, L);
    const look = name => { stateEdit = name; return freeLook(); };
    editGroup = 'stand'; stateEdit = null; const St = freeLook(), sp = St.p;
    const sW = St.at.W, sT = St.at.T, Lwt = len(sub(sW, sT)), su = unit(sub(sW, sT)), sv = [-su[1], su[0]];
    const loc = (q, o) => [dot(sub(q, o), su), dot(sub(q, o), sv)];
    const D = dragPoints(sp), bone = (l, i) => len(sub(D[l][i + 1], D[l][i]));
    // each leg as long as the photo cat's (to Gav's back: the user 2026-12-23, Gav's kitten legs left the bends short): the share
    // its bones grow by (fnLen …), worked out on the moment as shown until its legs are that much longer than standing's
    // the photo cat's size: the middle of the photos' backs (withers to tail point), as long as Gav's standing back. The photos are one
    // cat at one distance; the back stretches and bends as it moves (each photo's own made Gav up to a fifth too big or small)
    const median = v => { v = v.slice().sort((a, b) => a - b); const h = v.length >> 1; return v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2; };
    const BACK = median(Object.values(MAP).filter(m => m && m.spine).map(m => len(sub(m.spine[0], m.spine[2]))));
    const boneSum = (P, l) => P.bones[l].reduce((a, v) => a + v, 0);
    // (only longer: where the photo's leg is shorter than his, mostly as it points toward the camera, he keeps his own; followed there,
    // his legs shrank by half and grew again through a move. The jumps' own poses had front legs 0.57 of standing's: they bent short of the photos')
    function lens(name, r){
      const o = S.states[name] = S.states[name] || {}; for (const l in r) delete o[l + 'Len']; refreshShapes();
      const P0 = look(name).p; r = Object.fromEntries(Object.entries(r).map(([l, v]) => [l, Math.max(1, v, boneSum(P0, l) / boneSum(St.p, l))]));   // (as long as standing at least, and as the pose's own: the run's reach further)
      for (let k = 0; k < 4; k++){ const P = look(name).p; for (const l in r){ const got = boneSum(P, l) / boneSum(St.p, l); o[l + 'Len'] = +((1 + (o[l + 'Len'] || 0)) * r[l] / got - 1).toFixed(4); } refreshShapes(); }
    }

    const tailLen = (() => { let s = 0; for (let i = 1; i < sp.tail.length; i++) s += len(sub(sp.tail[i], sp.tail[i - 1])); return s; })();
    const headR = len(sub(St.at.head, sW)), floorY = D.fn[2][1];
    const rootF = { fn: loc(D.fn[0], sW), ff: loc(D.ff[0], sW) }, rootB = { bn: loc(D.bn[0], sT), bf: loc(D.bf[0], sT) };
    const blade = { fn: len(sub(D.fn[0], sW)), ff: len(sub(D.ff[0], sW)) };   // withers to shoulder, Gav's
    const out = {}, report = {};
    for (const [name, [photo, swF, swB]] of Object.entries(PICK)){
      const m = MAP[photo], f = { W: m.spine[0], M: m.spine[1], T: m.spine[2], H: m.head, Tm: m.tail[1], E: m.tail[2], floor: m.floor };
      delete S.states[name]; refreshShapes();
      const L0 = look(name), cur = L0.at;
      // which photo leg is which of Gav's
      const pairs = { f: ['fn', 'ff'], b: ['bn', 'bf'] }, legs = {};
      for (const [pr, sw] of [['f', swF], ['b', swB]]){
        const [a, c] = pairs[pr], tip = l => pr === 'f' ? m[l][4] : m[l][3], gtip = l => pr === 'f' ? cur[l + '2'] : cur[l + '3'];
        const swap = sw === 'auto' ? (tip(a)[0] - tip(c)[0]) * (gtip(a)[0] - gtip(c)[0]) < 0 : !!sw;
        legs[a] = m[swap ? c : a]; legs[c] = m[swap ? a : c];
      }
      const s = Lwt / BACK, P = q => mul(sub(q, f.T), s);   // (photo → cat units: one size for the set, see BACK)
      const W = P(f.W), T = [0, 0], M = P(f.M), u = unit(sub(W, T)), v = [-u[1], u[0]];
      const seg0 = (Q, i) => s * len(sub(Q[i + 1], Q[i])), ratio = {}, nb = l => l[0] === 'f' ? 2 : 3, mine = l => Array.from({ length: nb(l) }, (_, i) => bone(l, i)).reduce((a, v) => a + v, 0);
      const grow = (Q, l) => Math.max(1, mine(l) / Array.from({ length: nb(l) }, (_, i) => seg0(Q, i)).reduce((a, v) => a + v, 0)), segL = (Q, l, i) => seg0(Q, i) * grow(Q, l);   // (a photo bone's length, to Gav's back; the paws, 4 → 5, stay Gav's)
      const glob = (o, lq) => add(o, add(mul(u, lq[0]), mul(v, lq[1])));
      const tg = { W, T, M, head: P(f.H) };   // (the head where the photo has it, its point the middle of the skull: the mapping page shows Gav's head there. Till 2026-12-23 only its way from the withers, at Gav's neck's length)
      // the spine's handles: each as far and as much to the side of its point as in the photo (the head's from the head as Gav has it)
      if (m.h){ const at = { Hn: [tg.head, f.H], Wn: [W, f.W], Wb: [W, f.W], Mw: [M, f.M], Mt: [M, f.M], Tb: [T, f.T] };
        for (const k of HK) tg['h' + k] = add(at[k][0], mul(sub(m.h[k], at[k][1]), s)); }
      // (the tail is left to the walk's and the run's own pose, which follow the photos' tails: fitted here its curve's handles looped at the root)
      const toes = {}, ang = (a, c) => [Math.atan2(c[1] - a[1], c[0] - a[0]) * 180 / Math.PI];
      for (const l of ['fn', 'ff']){
        // the shoulder: from the withers along the shoulder blade (the map's 1 → 2), as far as Gav's
        const ph = legs[l].slice(1), sh = add(W, mul(unit(sub(legs[l][1], legs[l][0])), blade[l])), el = add(sh, mul(unit(sub(ph[1], ph[0])), segL(ph, l, 0))), wr = add(el, mul(unit(sub(ph[2], ph[1])), segL(ph, l, 1)));
        ratio[l] = (seg0(ph, 0) + seg0(ph, 1)) / (bone(l, 0) + bone(l, 1));
        tg[l + '0'] = sh; tg[l + '1'] = el; tg[l + '2'] = wr; tg[l + 'a'] = ang(ph[2], ph[3]);
        toes[l] = add(wr, mul(unit(sub(ph[3], ph[2])), bone(l, 2)));
      }
      for (const l of ['bn', 'bf']){
        const ph = legs[l], hip = glob(T, rootB[l]), kn = add(hip, mul(unit(sub(ph[1], ph[0])), segL(ph, l, 0))), hk = add(kn, mul(unit(sub(ph[2], ph[1])), segL(ph, l, 1)));
        const ball = add(hk, mul(unit(sub(ph[3], ph[2])), segL(ph, l, 2)));
        ratio[l] = (seg0(ph, 0) + seg0(ph, 1) + seg0(ph, 2)) / (bone(l, 0) + bone(l, 1) + bone(l, 2));
        tg[l + '0'] = hip; tg[l + '1'] = kn; tg[l + '2'] = hk; tg[l + '3'] = ball; tg[l + 'a'] = ang(ph[3], ph[4]);
        toes[l] = add(ball, mul(unit(sub(ph[4], ph[3])), bone(l, 3)));
      }
      // on the floor its lowest paw stands on it, as in the photo; off it, its middle stays where the walk or run has it
      // (a paw stands when its lower edge, points 4 and 5 and the paw's thickness as the mapping page draws it, is within 3 px of the floor)
      const pawR = 0.04 * BACK, gap = Math.min(...['fn', 'ff', 'bn', 'bf'].map(l => f.floor - (Math.max(m[l][3][1], m[l][4][1]) + pawR))), grounded = gap < 3;
      const midC = mul(add(cur.W, cur.T), 0.5), midT = mul(add(W, T), 0.5);
      let dy = midC[1] - midT[1];
      const lowT = Math.max(...Object.values(toes).map(q => q[1]), ...Object.keys(tg).filter(k => /^[fb][nf][0-3]$/.test(k)).map(k => tg[k][1]));
      const floorAt = Math.max(...['fn2', 'ff2', 'bn3', 'bf3'].map(k => cur[k][1]));   // (the moment's own floor: its lowest paw as the gait has it)
      if (grounded) dy = floorAt - lowT; else dy = Math.min(dy, floorAt - 6 - lowT);
      const sh = [midC[0] - midT[0], dy];
      for (const k in tg) if (tg[k].length === 2) tg[k] = add(tg[k], sh);
      lens(name, ratio); stateEdit = name; freeSettle(tg, 'W');
      const L1 = look(name); let worst = 0, sum = 0, n = 0; const per = {};
      for (const k in tg){ if (!L1.at[k]) continue; const e = tg[k].length === 2 ? len(sub(tg[k], L1.at[k])) : Math.abs(((tg[k][0] - L1.at[k][0]) % 360 + 540) % 360 - 180) / 10; per[k] = +e.toFixed(1); worst = Math.max(worst, e); sum += e; n++; }
      out[name] = { ...S.states[name] }; report[name] = { photo, mean: +(sum / n).toFixed(1), worst: +worst.toFixed(1), grounded, per };
    }
    return { out, report };
  }, [MAP, PICK]);
  fs.writeFileSync(process.argv[3], JSON.stringify(res, null, 1));
  for (const [k, r] of Object.entries(res.report)) console.log(k, 'photo', r.photo, r.grounded ? 'floor' : 'air', 'mean', r.mean, 'worst', r.worst, Object.entries(r.per).filter(([, e]) => e > 6).map(([a, e]) => a + ':' + e).join(' '));
  console.log(errs.filter(e => !/GPU stall/.test(e)).slice(0, 5));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
