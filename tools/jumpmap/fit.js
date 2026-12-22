// fit.js <map.json> <out.json> : fits each photographed jump pose's skeleton to its frame (S.states changes), writes them out
const { open } = require('../furcheck/common'), fs = require('fs');
const MAP = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
(async () => {
  const { b, pg, errs } = await open({ w: 1400, h: 900, dpr: 1 });
  const res = await pg.evaluate(MAP => {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
    const len = a => Math.hypot(a[0], a[1]), unit = a => mul(a, 1 / (len(a) || 1)), dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    const look = name => { stateEdit = name; return freeLook(); };
    // the standing cat's measures
    editGroup = 'stand'; stateEdit = null; const St = freeLook(), sp = St.p;
    const sW = St.at.W, sT = St.at.T, Lwt = len(sub(sW, sT)), su = unit(sub(sW, sT)), sv = [-su[1], su[0]];
    const loc = (q, o) => [dot(sub(q, o), su), dot(sub(q, o), sv)];
    const D = dragPoints(sp), bone = (l, i) => len(sub(D[l][i + 1], D[l][i]));
    const tailLen = (() => { let s = 0; for (let i = 1; i < sp.tail.length; i++) s += len(sub(sp.tail[i], sp.tail[i - 1])); return s; })();
    const headR = len(sub(St.at.head, sW)), floorY = D.fn[2][1];
    const rootF = { fn: loc(D.fn[0], sW), ff: loc(D.ff[0], sW) }, rootB = { bn: loc(D.bn[0], sT), bf: loc(D.bf[0], sT) };
    const out = {}, report = {};
    const which = { close: n => n, far: n => n };
    for (const [name, [, , air, frame]] of Object.entries(PHOTO_POSE)){
      const f = MAP[name.startsWith('hop') ? 'close' : 'far'][name.startsWith('hop') ? String(frame).padStart(2, '0') : String(frame)];
      delete S.states[name]; refreshShapes();
      const L0 = look(name), cur = L0.at;
      const s = Lwt / len(sub(f.W, f.T)), P = q => mul(sub(q, f.T), s);   // photo → cat units, T at 0
      const W = P(f.W), T = [0, 0], M = P(f.M), u = unit(sub(W, T)), v = [-u[1], u[0]];
      const glob = (o, lq) => add(o, add(mul(u, lq[0]), mul(v, lq[1])));
      const tg = { W, T, M, head: add(W, mul(unit(sub(f.H, f.W)), headR)) };
      const pl = len(sub(f.Tm, f.T)) + len(sub(f.E, f.Tm));
      const tk = s * Math.min(1.25, tailLen / (pl * s)); tg.E = mul(sub(f.E, f.T), tk); const Tm = mul(sub(f.Tm, f.T), tk);
      const toes = {};
      for (const l of ['fn', 'ff']){
        const ph = f[l], sh = glob(W, rootF[l]), el = add(sh, mul(unit(sub(ph[1], ph[0])), bone(l, 0))), wr = add(el, mul(unit(sub(ph[2], ph[1])), bone(l, 1)));
        tg[l + '0'] = sh; tg[l + '1'] = el; tg[l + '2'] = wr; tg[l + 'a'] = [Math.atan2(ph[3][1] - ph[2][1], ph[3][0] - ph[2][0]) * 180 / Math.PI];
        toes[l] = add(wr, mul(unit(sub(ph[3], ph[2])), bone(l, 2)));
      }
      for (const l of ['bn', 'bf']){
        const ph = f[l], hip = glob(T, rootB[l]), kn = add(hip, mul(unit(sub(ph[1], ph[0])), bone(l, 0))), hk = add(kn, mul(unit(sub(ph[2], ph[1])), bone(l, 1)));
        const ball = add(hk, mul(unit(sub(ph[3], ph[2])), bone(l, 2)));
        tg[l + '0'] = hip; tg[l + '1'] = kn; tg[l + '2'] = hk; tg[l + '3'] = ball; tg[l + 'a'] = [Math.atan2(ph[3][1] - ph[2][1], ph[3][0] - ph[2][0]) * 180 / Math.PI];
        toes[l] = add(ball, mul(unit(sub(ph[3], ph[2])), bone(l, 3)));
      }
      // where it goes: on the floor, its lowest paw on it (as the photo has it); in the air, its middle where the pose has it
      const low = Math.max(...['fn', 'ff', 'bn', 'bf'].map(l => f[l][3][1])), grounded = !air && f.floor !== undefined && f.floor - low < 7;
      const midC = mul(add(cur.W, cur.T), 0.5), midT = mul(add(W, T), 0.5);
      let dy = midC[1] - midT[1];
      const lowT = Math.max(...Object.values(toes).map(q => q[1]), ...Object.keys(tg).filter(k => /^[fb][nf][0-3]$/.test(k)).map(k => tg[k][1]));
      if (grounded) dy = floorY - lowT; else dy = Math.min(dy, floorY - 6 - lowT);
      const sh = [midC[0] - midT[0], dy];
      for (const k in tg) if (tg[k].length === 2) tg[k] = add(tg[k], sh);
      stateEdit = name; freeSettle(tg, 'W');
      // the tail: its curve (tail point → tip, the spine's last) through the photo's middle of the tail
      const Tm2 = add(Tm, sh), hT = add(tg.T, mul(sub(Tm2, tg.T), 4 / 3)), hE = add(tg.E, mul(sub(Tm2, tg.E), 4 / 3));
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
  }, MAP);
  fs.writeFileSync(process.argv[3], JSON.stringify(res, null, 1));
  for (const [k, r] of Object.entries(res.report)) console.log(k, r.grounded ? 'floor' : 'air', 'mean', r.mean, 'worst', r.worst, Object.entries(r.per).filter(([, e]) => e > 6).map(([a, e]) => a + ':' + e).join(' '));
  console.log(errs.filter(e => !/GPU stall/.test(e)).slice(0, 5));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
