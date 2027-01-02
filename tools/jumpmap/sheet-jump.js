// sheet-jump.js <map-gav.json> <close|far|scare> <out.png>: each jump photo with the skeleton set on it (reference/mapper.html) beside Gav
// held in the jump's frame made from it (PHOTO_POSE), as its window in the Animation tab draws it. Needs the plain server on 8765
const { open } = require('../furcheck/common'), { chromium } = require('../furcheck/node_modules/playwright-core'), fs = require('fs');
const COL = { fn:'#ff3c3c', ff:'#dd5e5e', bn:'#3a7dff', bf:'#5c88dd', spine:'#00b400', tail:'#c85aff' };
(async () => {
  const [mapF, set, out] = process.argv.slice(2), MAP = JSON.parse(fs.readFileSync(mapF))[set];
  const { b, pg, errs } = await open({ w: 1600, h: 900, dpr: 1, url: 'http://127.0.0.1:8765/cat-stretch.html?wallpaper&cat=siamese', settings: { blink: false, eyeAuto: false, bgColor: '#ffffff', size: 45, posX: 30, ground: 12 } });
  await pg.evaluate('FUR_OFF = true; furApply(); __T.manual()'); await pg.waitForTimeout(250);
  const pre = { close:'hop', far:'far', scare:'scare' }[set];
  // (on its back: Gav's frame is fitted upside down, and turned half round in the jump: shown here mirrored top to bottom as the photo has it)
  const poses = await pg.evaluate(pre => Object.entries(PHOTO_POSE).filter(([n]) => n.startsWith(pre)).map(([n, v]) => [n, v[3], v[4] || 0]), pre);
  const gav = {};
  for (const [name, frame] of poses){
    const r = await pg.evaluate(([name, set]) => {
      stateTr = { close:'hop', far:'jump', scare:'scare' }[set];
      const { P, T } = stateMoment([name]), p = poseAt(P, T); draw(p, 0);
      const C = p.skel.ctl, D = dragPoints(p), Mx = document.getElementById('skel').getScreenCTM(), sc = q => [Mx.a * q[0] + Mx.c * q[1] + Mx.e, Mx.b * q[0] + Mx.d * q[1] + Mx.f];
      const label = (TRANSITIONS[stateTr].states.find(s => s[0] === name) || [])[1];
      if (!C || !C.E) return { label, none: true };
      const o = { label, spine: [sc([p.head.x, p.head.y + HEAD_DROP]), sc(C.W), sc(C.M), sc(C.T)], tail: [sc(C.T), sc(p.tail[3]), sc(C.E)] };
      for (const l of ['fn', 'ff', 'bn', 'bf']) o[l] = (l[0] === 'f' ? [sc(C.W)] : []).concat(D[l].map(sc));
      return o;
    }, [name, set]);
    await pg.waitForTimeout(60);
    if (r.none){ gav[name] = { r, frame }; continue; }
    const all = [...r.spine, ...r.tail, ...r.fn, ...r.ff, ...r.bn, ...r.bf], xs = all.map(q => q[0]), ys = all.map(q => q[1]);
    const x0 = Math.max(0, Math.min(...xs) - 70), y0 = Math.max(0, Math.min(...ys) - 60), w = Math.max(...xs) - x0 + 70, h = Math.max(...ys) - y0 + 30;
    gav[name] = { r, frame, x0, y0, w, h, img: 'data:image/png;base64,' + (await pg.screenshot({ clip: { x: x0, y: y0, width: w, height: h } })).toString('base64') };
  }
  await b.close();
  const line = (P, c, sc = 1) => P && P.length ? `<polyline points="${P.map(q => q.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${1.2 * sc}"/>` + P.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="${2.3 * sc}" fill="${c}"/><text x="${q[0] + 2.6 * sc}" y="${q[1] - 1.5 * sc}" font-size="${6 * sc}" fill="${c}" font-weight="bold">${i + 1}</text>`).join('') : '';
  const sk = (m, sc) => line(m.spine, COL.spine, sc) + line(m.tail, COL.tail, sc) + ['ff', 'bf', 'fn', 'bn'].map(l => line(m[l], COL[l], sc)).join('');
  let html = `<body style="margin:0;background:#fff;font:15px sans-serif;width:2400px"><div style="font:bold 22px sans-serif;padding:6px">${{ close:'Close', far:'Far', scare:'Scared' }[set]} jump: each photo as mapped, beside Gav in the frame made from it</div>`;
  for (const [name, frame, flip] of poses){
    const g = gav[name], k = set === 'close' ? String(frame).padStart(2, '0') : String(frame), m = MAP[k], href = `/Users/michael/GavCat/reference/jump/${set}-${k}.png`, buf = fs.readFileSync(href), iw = buf.readUInt32BE(16), ih = buf.readUInt32BE(20);
    const sp = { spine: [m.head, ...m.spine], tail: m.tail, fn: m.fn, ff: m.ff, bn: m.bn, bf: m.bf };
    const photo = `<svg height="230" width="${230 * iw / ih}" viewBox="0 0 ${iw} ${ih}"><image href="data:image/png;base64,${buf.toString('base64')}" width="${iw}" height="${ih}"/>${sk(sp, 1)}${m.floorGuess ? '' : `<line x1="0" x2="${iw}" y1="${m.floor}" y2="${m.floor}" stroke="#888" stroke-dasharray="4 3"/>`}</svg>`;
    const cat = g.none ? '<div style="display:inline-block;width:200px">(facing you: no side skeleton)</div>' : `<svg height="230" width="${230 * g.w / g.h}" viewBox="0 0 ${g.w} ${g.h}"><g ${flip ? `transform="translate(0 ${g.h}) scale(1 -1)"` : ''}><image href="${g.img}" width="${g.w}" height="${g.h}"/>${sk(Object.fromEntries(Object.entries(g.r).filter(([q]) => COL[q]).map(([q, P]) => [q, P.map(p => [p[0] - g.x0, p[1] - g.y0])])), 3)}</g></svg>`;
    html += `<div style="display:inline-block;margin:3px;vertical-align:top"><div>Photo ${k} · Gav, "${g.r.label}"</div>${photo}${cat}</div>`;
  }
  const b2 = await chromium.launch({ channel: 'chrome' }), p2 = await (await b2.newContext({ viewport: { width: 2400, height: 900 } })).newPage();
  await p2.setContent(html); await p2.waitForTimeout(500); fs.writeFileSync(out, await p2.screenshot({ fullPage: true })); await b2.close();
  console.log(errs.filter(e => !/GPU/.test(e)).slice(0, 3).join('\n') || 'no page errors');
})();
