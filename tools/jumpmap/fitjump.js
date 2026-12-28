// fitjump.js <map-gav.json> <out.json> [close|far|scare|all] : fits each photographed jump pose's skeleton to its frame (S.states
// changes), from the map set by hand on reference/mapper.html (reference/jump/map-gav.json, Gav's numbering: front legs 1 top of
// the shoulder blade, 2 shoulder, 3 elbow, 4 wrist, 5 paw tip; back legs 1 hip, 2 knee, 3 hock, 4 ball, 5 toe; the spine's handles).
// As fit.js (which reads the first reading, map.json), plus: the shoulder from the withers along the shoulder blade, the spine's
// curve (its handles: the neck, the back, the loin), the back toe, and a paw stands when its lower edge is within 3 px of the floor
const { open } = require('../furcheck/common'), fs = require('fs');
const MAP = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), ONLY = process.argv[4] || 'all';
// GAV_LEGS=1: each leg Gav's own bones, only their directions the photo's (the user's kitten legs, 2026-12-24: solveLegs holds every leg to
// standing's bones, so a photo leg longer than his can't be reached, and the fit pushed the points ever further: a front leg 5 × its length)
const GAV_LEGS = !!process.env.GAV_LEGS;
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: 1 });
  const res = await pg.evaluate(([MAP, ONLY, GAV_LEGS]) => {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
    const len = a => Math.hypot(a[0], a[1]), unit = a => mul(a, 1 / (len(a) || 1)), dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    // the spine's handles, as the skeleton drags them, for the fit to move (this page only)
    const HK = ['Hn', 'Wn', 'Wb', 'Mw', 'Mt', 'Tb'], fl0 = freeLook, fa0 = freeAxes;
    freeLook = () => { const L = fl0(), C = L.p.skel.ctl; if (C && !L.front) for (const k of HK) if (C['h' + k]) L.at['h' + k] = C['h' + k].slice(0, 2); return L; };
    freeAxes = (id, L) => /^h[A-Z]/.test(id) ? [{ k:['sp' + id.slice(1) + 'x'], d:[1, 0] }, { k:['sp' + id.slice(1) + 'y'], d:[0, 1] }] : fa0(id, L);
    const look = name => { stateEdit = name; return freeLook(); };
    // the standing cat's measures
    editGroup = 'stand'; stateEdit = null; const St = freeLook(), sp = St.p;
    const sW = St.at.W, sT = St.at.T, Lwt = len(sub(sW, sT)), su = unit(sub(sW, sT)), sv = [-su[1], su[0]];
    const loc = (q, o) => [dot(sub(q, o), su), dot(sub(q, o), sv)];
    const D = dragPoints(sp), bone = (l, i) => len(sub(D[l][i + 1], D[l][i]));
    // each leg as long as the photo cat's (to Gav's back: the user 2026-12-23, Gav's kitten legs left the bends short): the share
    // its bones grow by (fnLen …), worked out on the moment as shown until its legs are that much longer than standing's
    // the photo cat's size, one for each set: the middle of its photos' backs (withers to tail point), as long as Gav's standing back. The
    // photos are one cat at one distance; the back stretches and bends as it moves (each photo's own made Gav up to a fifth too big or small)
    const median = v => { v = v.slice().sort((a, b) => a - b); const h = v.length >> 1; return v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2; };
    const BACK = Object.fromEntries(['close', 'far', 'scare'].filter(k => MAP[k]).map(k => [k, median(Object.values(MAP[k]).map(m => len(sub(m.spine[0], m.spine[2]))))]));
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
    const which = { close: n => n, far: n => n };
    for (const [name, [, , air, frame, flip]] of Object.entries(PHOTO_POSE)){
      const set = name.startsWith('hop') ? 'close' : name.startsWith('scare') ? 'scare' : 'far'; if (ONLY !== 'all' && ONLY !== set) continue;
      let m = MAP[set][set === 'close' ? String(frame).padStart(2, '0') : String(frame)];
      // on its back (the scared jump's top): fitted upside down, mirrored top to bottom (drawn turned half round, see SCARE.roll)
      if (flip){ const fy = q => [q[0], -q[1]], o = JSON.parse(JSON.stringify(m));
        for (const k of ['head', 'nose']) if (o[k]) o[k] = fy(o[k]);
        for (const k of ['spine', 'tail', 'fn', 'ff', 'bn', 'bf']) o[k] = o[k].map(fy);
        if (o.h) for (const k in o.h) o.h[k] = fy(o.h[k]);
        m = o; }
      const f = { W: m.spine[0], M: m.spine[1], T: m.spine[2], H: m.head, Tm: m.tail[1], E: m.tail[2], floor: m.floor, fn: m.fn, ff: m.ff, bn: m.bn, bf: m.bf };
      delete S.states[name]; refreshShapes();
      const L0 = look(name), cur = L0.at;
      const s = Lwt / BACK[set], P = q => mul(sub(q, f.T), s);   // (photo → cat units: one size for the set, see BACK)   // photo → cat units, T at 0
      const W = P(f.W), T = [0, 0], M = P(f.M), u = unit(sub(W, T)), v = [-u[1], u[0]];
      const seg0 = (Q, i) => s * len(sub(Q[i + 1], Q[i])), ratio = {}, nb = l => l[0] === 'f' ? 2 : 3, mine = l => Array.from({ length: nb(l) }, (_, i) => bone(l, i)).reduce((a, v) => a + v, 0);
      const grow = (Q, l) => { const g = mine(l) / Array.from({ length: nb(l) }, (_, i) => seg0(Q, i)).reduce((a, v) => a + v, 0); return GAV_LEGS ? g : Math.max(1, g); }, segL = (Q, l, i) => seg0(Q, i) * grow(Q, l);   // (a photo bone's length, to Gav's back; the paws, 4 → 5, stay Gav's)
      const glob = (o, lq) => add(o, add(mul(u, lq[0]), mul(v, lq[1])));
      const tg = { W, T, M, head: P(f.H) };   // (the head where the photo has it, its point the middle of the skull: the mapping page shows Gav's head there. Till 2026-12-23 only its way from the withers, at Gav's neck's length)
      // the spine's handles: each as far and as much to the side of its point as in the photo (the head's from the head as Gav has it)
      if (m.h){ const at = { Hn: [tg.head, f.H], Wn: [W, f.W], Wb: [W, f.W], Mw: [M, f.M], Mt: [M, f.M], Tb: [T, f.T] };
        for (const k of HK) tg['h' + k] = add(at[k][0], mul(sub(m.h[k], at[k][1]), s)); }
      const pl = len(sub(f.Tm, f.T)) + len(sub(f.E, f.Tm));
      const tk = s * Math.min(1.25, tailLen / (pl * s)); tg.E = mul(sub(f.E, f.T), tk); const Tm = mul(sub(f.Tm, f.T), tk);
      const toes = {};
      for (const l of ['fn', 'ff']){
        // the shoulder: from the withers along the shoulder blade (the map's 1 → 2), as far as Gav's
        const ph = f[l].slice(1), sh = add(W, mul(unit(sub(f[l][1], f[l][0])), blade[l])), el = add(sh, mul(unit(sub(ph[1], ph[0])), segL(ph, l, 0))), wr = add(el, mul(unit(sub(ph[2], ph[1])), segL(ph, l, 1)));
        ratio[l] = (seg0(ph, 0) + seg0(ph, 1)) / (bone(l, 0) + bone(l, 1));
        tg[l + '0'] = sh; tg[l + '1'] = el; tg[l + '2'] = wr; tg[l + 'a'] = [Math.atan2(ph[3][1] - ph[2][1], ph[3][0] - ph[2][0]) * 180 / Math.PI];
        toes[l] = add(wr, mul(unit(sub(ph[3], ph[2])), bone(l, 2)));
        if (GAV_LEGS) tg[l + '3'] = toes[l];   // (the paw: a leg is worked out from its top to its paw, see solveLegs)
      }
      for (const l of ['bn', 'bf']){
        const ph = f[l], hip = glob(T, rootB[l]), kn = add(hip, mul(unit(sub(ph[1], ph[0])), segL(ph, l, 0))), hk = add(kn, mul(unit(sub(ph[2], ph[1])), segL(ph, l, 1)));
        const ball = add(hk, mul(unit(sub(ph[3], ph[2])), segL(ph, l, 2)));
        ratio[l] = (seg0(ph, 0) + seg0(ph, 1) + seg0(ph, 2)) / (bone(l, 0) + bone(l, 1) + bone(l, 2));
        tg[l + '0'] = hip; tg[l + '1'] = kn; tg[l + '2'] = hk; tg[l + '3'] = ball; tg[l + 'a'] = [Math.atan2(ph[4][1] - ph[3][1], ph[4][0] - ph[3][0]) * 180 / Math.PI];
        toes[l] = add(ball, mul(unit(sub(ph[4], ph[3])), bone(l, 3)));
        if (GAV_LEGS) tg[l + '4'] = toes[l];
      }
      // where it goes: on the floor, its lowest paw on it (as the photo has it); in the air, its middle where the pose has it
      // (a paw stands when its lower edge, points 4 and 5 and the paw's thickness as the mapping page draws it, is within 3 px of the floor)
      const pawR = 0.04 * BACK[set], gap = Math.min(...['fn', 'ff', 'bn', 'bf'].map(l => f.floor - (Math.max(f[l][3][1], f[l][4][1]) + pawR)));
      const grounded = !air && f.floor !== undefined && !m.floorGuess && gap < 3;
      const midC = mul(add(cur.W, cur.T), 0.5), midT = mul(add(W, T), 0.5);
      let dy = midC[1] - midT[1];
      const lowT = Math.max(...Object.values(toes).map(q => q[1]), ...Object.keys(tg).filter(k => /^[fb][nf][0-3]$/.test(k)).map(k => tg[k][1]));
      if (grounded) dy = floorY - lowT; else dy = Math.min(dy, floorY - 6 - lowT);
      const sh = [midC[0] - midT[0], dy];
      for (const k in tg) if (tg[k].length === 2) tg[k] = add(tg[k], sh);
      if (!GAV_LEGS) lens(name, ratio); stateEdit = name; freeSettle(tg, 'W');
      // the tail: its curve (tail point → tip, the spine's last) through the photo's middle of the tail
      // (the photo's middle of the tail only says which way it curves, the user 2026-12-23: pulled through it, the curve bent sharply there.
      // Each end's handle a little past half way toward it, so the tail is one soft curve)
      const Tm2 = add(Tm, sh), hT = add(tg.T, mul(sub(Tm2, tg.T), 0.55)), hE = add(tg.E, mul(sub(Tm2, tg.E), 0.55));
      for (let r = 0; r < 4; r++){
        const C = look(name).p.skel.ctl, o = S.states[name];
        for (const [k, q, t] of [['spTt', C.hTt, hT], ['spEt', C.hEt, hE]]){ o[k + 'x'] = +((o[k + 'x'] || 0) + t[0] - q[0]).toFixed(3); o[k + 'y'] = +((o[k + 'y'] || 0) + t[1] - q[1]).toFixed(3); }
        refreshShapes();
      }
      freeSettle(tg, 'W');
      const L1 = look(name); let worst = 0, sum = 0, n = 0; const per = {};
      for (const k in tg){ if (!L1.at[k]) continue; const e = tg[k].length === 2 ? len(sub(tg[k], L1.at[k])) : Math.abs(((tg[k][0] - L1.at[k][0]) % 360 + 540) % 360 - 180) / 10; per[k] = +e.toFixed(1); worst = Math.max(worst, e); sum += e; n++; }
      out[name] = { ...S.states[name] }; report[name] = { mean: +(sum / n).toFixed(1), worst: +worst.toFixed(1), grounded, per };
      // the targets, for the comparison pictures
      report[name].targets = Object.fromEntries(Object.entries(tg).map(([k, q]) => [k, q.map(x => +x.toFixed(1))]));
    }
    return { out, report };
  }, [MAP, ONLY, GAV_LEGS]);
  fs.writeFileSync(process.argv[3], JSON.stringify(res, null, 1));
  for (const [k, r] of Object.entries(res.report)) console.log(k, r.grounded ? 'floor' : 'air', 'mean', r.mean, 'worst', r.worst, Object.entries(r.per).filter(([, e]) => e > 6).map(([a, e]) => a + ':' + e).join(' '));
  console.log(errs.filter(e => !/GPU stall/.test(e)).slice(0, 5));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
