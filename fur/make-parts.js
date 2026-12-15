// Snapshots Gav's parts from cat-stretch.html into gav-parts.js for the fur page, in both coats:
//   head (sitting, face front, with the face stain on the Siamese) and ears (the dark outer ear), inner ears (the pink part
//   on top, with the dark ear round it as colour; Siamese only: the black cat has none), neck, body + belly, legs, tail (standing),
//   each with its spine (the line it bends along: data-fur-spine) and a flow source where its fur starts.
// Run again after changing a part's drawing:  node fur/make-parts.js
// Uses file:// so nothing is saved into the project (see tools/edit_server.py).
const path = require('path'), fs = require('fs');
// Playwright: the checks' own copy (tools/furcheck). After a fresh clone:  cd tools/furcheck && npm install
// (it was read from another project's folder on this machine, which is gone: the edit server could no longer make the parts again, 2026-12-13)
const PW = path.join(__dirname, '..', 'tools', 'furcheck', 'node_modules', 'playwright-core');
if (!fs.existsSync(PW)){ console.error('make-parts.js: Playwright is not installed. Run:  cd tools/furcheck && npm install'); process.exit(1); }
const { chromium } = require(PW);
const ROOT = path.resolve(__dirname, '..');

// runs in the page: the parts as they are drawn now (catBody units)
function snap(which) {
  const $ = id => document.getElementById(id), S = catDebug.settings, p = catDebug.shown, NS = 'http://www.w3.org/2000/svg';
  const f = v => +v.toFixed(2), Mx = m => `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map(v => +v.toFixed(4)).join(' ')})`;
  const inv = $('catBody').getCTM().inverse(), toBody = el => inv.multiply(el.getCTM());
  const shown = el => { for (let e = el; e && e.id !== 'catBody'; e = e.parentNode) if (getComputedStyle(e).display === 'none') return false; return true; };
  const refsOf = (el, set) => { for (const x of [el, ...el.querySelectorAll('*')]) for (const a of x.attributes) {
    for (const m of a.value.matchAll(/url\(["']?#([^)"']+)["']?\)/g)) set.add(m[1]);
    if (/(^|:)href$/.test(a.name) && a.value.startsWith('#')) set.add(a.value.slice(1));
  } };
  const holder = markup => { const h = document.createElementNS(NS, 'svg'); h.setAttribute('style', 'position:absolute;left:-99999px;top:0;visibility:hidden');
    h.innerHTML = markup; document.body.appendChild(h); return h; };

  if (which === 'head') {   // (as make-head.js did)
    const skull = $('skull'), face = $('ptFace'), stain = face.stain, sia = S.coat === 'siamese';
    const toSkull = el => skull.getCTM().inverse().multiply(el.getCTM());
    const nose = face.querySelector('[fill="url(#noseBody)"]'), nb = nose.getBBox();
    const n = new DOMPoint(nb.x + nb.width / 2, nb.y + nb.height / 2).matrixTransform(toSkull(nose));
    const fill = getComputedStyle(skull).fill, svg = `<svg xmlns="${NS}">` + (sia ? `<defs>${$('stainMap').outerHTML}</defs>` : '') +
      `<path data-fur-shape="" fill="${fill}" d="${skull.getAttribute('d')}"/>` +
      (sia ? `<g transform="${Mx(toSkull(stain))}"><path filter="url(#stainMap)" d="${stain.getAttribute('d')}"/></g>` : '') + (window.__L ? window.__L.head : '') + '</svg>';
    const sc = el => { const m = el.getCTM(); return Math.hypot(m.a, m.b); };
    return { svg, from: [[n.x, n.y]], bg: S.bgColor, scale: +(sc(skull) / sc($('catBody'))).toFixed(4), light: window.__L ? window.__L.head : '' };   // (scale: body units per head unit; light: the head's share of the one light)
  }

  // one item: Gav's elements as drawn (catBody units), shape: the ones that make the outline, and its spine
  // goo: the part's shapes melted into one outline the way Gav draws them (his #silhouette's soft merge, at its blur now), so the fur's
  // outline has his fillets where the shapes meet, not their small corners and bumps
  let gooUsed = false;
  // (at least FUR_MELT: with a low Fluidity the drawing keeps small corners and bumps where its shapes meet, which the fur's edge shows)
  const FUR_MELT = 4.5, gooDef = () => `<filter id="furGoo" x="-0.2" y="-0.2" width="1.4" height="1.4" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${Math.max(FUR_MELT, +$('gooBlur').getAttribute('stdDeviation') || 0)}"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -12"/></filter>`;
  // dAttr (optional): an element of els drawn by another of its own attributes instead of its d (a back leg's lower part: data-under-d, the
  // leg without its paw; data-paw-d, the paw alone)
  const item = (els, shape, spine, goo, dAttr) => {
    let s = '', outline = '', melt = ''; const refs = new Set();
    for (const el of els) {
      if (!el || !shown(el)) continue;
      const c = el.cloneNode(true), o = [el, ...el.querySelectorAll('*')], cl = [c, ...c.querySelectorAll('*')];
      const da = [].concat(dAttr || []).find(a => a.el === el);   // (one or more elements each drawn by its own attribute)
      if (da && el.hasAttribute(da.name)){ c.setAttribute('d', el.getAttribute(da.name)); c.removeAttribute('id'); }
      // (its colours' clip went by the lower leg's id, which the lower leg's and the paw's pieces both copy: it found the first, the leg
      // without its paw, and the paw stayed pale. Each piece's colours clipped to its own shape instead)
      const dl = [].concat(dAttr || []).find(a => a.el && a.el.id === `low-${a.k}`);   // (the lower leg's entry: its colours' clip)
      if (dl && c.getAttribute('clip-path') === `url(#cpLow-${dl.k})`){ const id = `furCp-${dl.k}-${dl.name}`;
        s += `<g transform="${Mx(toBody(el.parentNode))}"><clipPath id="${id}"><path d="${dl.el.getAttribute(dl.name)}"/></clipPath></g>`; c.setAttribute('clip-path', `url(#${id})`); }
      o.forEach((e, i) => { if (i && getComputedStyle(e).display === 'none') cl[i].setAttribute('display', 'none'); });
      if (shape.includes(el)) c.setAttribute('data-fur-shape', '');
      refsOf(c, refs);
      const g = `<g transform="${Mx(toBody(el.parentNode))}">${c.outerHTML}</g>`;
      if (goo && shape.includes(el)) melt += g; else s += g;
      if (shape.includes(el)) outline += g;
    }
    if (melt) { s = `<g filter="url(#furGoo)">${melt}</g>` + s; gooUsed = true; }   // (the melted shapes first, the colour-only ones over them)
    return { s, outline, refs, spine: spine.map(q => [f(q[0]), f(q[1])]) };
  };
  const pathPts = el => { const m = toBody(el), n = (el.getAttribute('d') || '').match(/-?[\d.]+/g).map(Number), out = [];
    for (let i = 0; i + 1 < n.length; i += 2) { const q = new DOMPoint(n[i], n[i + 1]).matrixTransform(m); out.push([q.x, q.y]); }
    return out; };
  const fewer = (P, k) => Array.from({ length: k }, (_, i) => P[Math.round(i * (P.length - 1) / (k - 1))]);
  // a leg's round top (hip / shoulder circle) fades out toward the body's up, so where it lies over the body it melts into it, no edge
  const fadeTop = k => { const j = p.skel.joints[LEG_JOINT[k]], r = j[3] || j[2], u = k[0] === 'b' ? p.skel.hipUp : p.skel.up, id = 'furFade-' + k;
    // the closer front leg runs up its shoulder blade to the withers (its point 1): its fur fades out from the shoulder (2) toward there, gone
    // 70% of the way (the blade's top corner by the neck too), so the blade is furred but the shoulder doesn't show round and nothing grows past the spine (the user, 2026-11-22)
    const W = k === 'fn' && p.skel.ctl && p.skel.ctl.W, B = W && p.skel.blade && p.skel.blade[0];
    if (W && B){
      return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(j[0])}" y1="${f(j[1])}" x2="${f(j[0] + (W[0] - j[0]) * 0.7)}" y2="${f(j[1] + (W[1] - j[1]) * 0.7)}"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>` +
        `<polygon data-fur-fade="" points="${B.map(q => f(q[0]) + ',' + f(q[1])).join(' ')}" fill="url(#${id})"/>`; }   // (only on the blade itself: a box round it faded the other legs laid out beside it)
    // (a back leg's once faded out over its whole hip circle (radial): its edge hairs still drew the circle round the hip, a round patch on
    // the body. Now as a front leg's: a straight fade upward from the joint, so the hip melts into the body's fur with no edge)
    return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(j[0] - u[0] * r * 0.1)}" y1="${f(j[1] - u[1] * r * 0.1)}" x2="${f(j[0] + u[0] * r * 0.9)}" y2="${f(j[1] + u[1] * r * 0.9)}"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>` +
      `<rect data-fur-fade="" x="${f(j[0] - 1.6 * r)}" y="${f(j[1] - 1.6 * r)}" width="${f(3.2 * r)}" height="${f(3.2 * r)}" fill="url(#${id})"/>`; };
  // a lower leg piece's top (its ring at the knee / elbow, leg point 2: a back leg's piece has its shin) fades in down the leg, so its fur
  // grows out of its top's, which runs on under it: no edge there (its own edge's fringe of hairs drew the ring across the leg, the lower
  // leg looking a part apart from the haunch, the user, 2026-12-14). Gone above the ring, whole a little below the joint
  const fadeLow = k => { const L = p.legs[k], K = L[1], W = L[2], d = Math.hypot(W[0] - K[0], W[1] - K[1]) || 1, u = [(W[0] - K[0]) / d, (W[1] - K[1]) / d];
    const r = foldR(p, k) * (k[0] === 'b' ? KNEE_ROUND : 1), id = 'furFadeLow-' + k;
    return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(K[0] + u[0] * r * 0.35)}" y1="${f(K[1] + u[1] * r * 0.35)}" x2="${f(K[0] - u[0] * r)}" y2="${f(K[1] - u[1] * r)}"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>` +
      `<rect data-fur-fade="" x="${f(K[0] - 1.8 * r)}" y="${f(K[1] - 1.8 * r)}" width="${f(3.6 * r)}" height="${f(3.6 * r)}" fill="url(#${id})"/>`; };
  // a paw's fur fading in from its top (2026-12-15): where it starts at the ankle (a back leg's 4, a front leg's wrist) across the leg, the
  // lower leg's dark fur above it running on over it, so the sock goes on into the paw; its top across the leg (the ring at the ankle's top
  // edge, its hairs lying toward the toe over the sock's hanging down) stood as a line round the leg, a shoe's top
  const fadePaw = k => { const L = p.legs[k], A = L[L.length - 2], B = L[L.length - 3], d = Math.hypot(A[0] - B[0], A[1] - B[1]) || 1, u = [(A[0] - B[0]) / d, (A[1] - B[1]) / d];
    const r = ankleR(p, k), id = 'furFadePaw-' + k;
    return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(A[0] + u[0] * r * PAW_FADE[0])}" y1="${f(A[1] + u[1] * r * PAW_FADE[0])}" x2="${f(A[0] - u[0] * r * PAW_FADE[1])}" y2="${f(A[1] - u[1] * r * PAW_FADE[1])}"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>` +
      `<rect data-fur-fade="" x="${f(A[0] - 4 * r)}" y="${f(A[1] - 4 * r)}" width="${f(8 * r)}" height="${f(8 * r)}" fill="url(#${id})"/>`; };
  const leg = k => { const it = item([$('leg-' + k), $('low-' + k), $('ptLow-' + k)?.parentNode], [$('leg-' + k), $('low-' + k)], furLegSpine(p, k)); return { ...it, s: it.s + fadeTop(k), far: k[1] === 'f', src: 1 }; };   // (its line starts above the hip / shoulder: see furLegSpine)   // (far: the pair behind the body, its own light)
  // a piece of a leg (LEG_PIECES in cat-stretch.html, 2026-12-14): its top (a back leg's haunch, a front leg's upper leg), its lower leg
  // without its paw, its paw (PAW_SHAPE), front and back alike. Each with its own line (FUR_SPINES.legs), and its fur starting at its top
  // (the top: at the hip / shoulder, its point 1)
  const legSp = FUR_SPINES.legs(p), piece = ([k, kind], j) => {
    const low = $('low-' + k), pt = $('ptLow-' + k)?.parentNode, sp = legSp[j], far = k[1] === 'f';
    if (kind === 'leg') return { ...leg(k), spine: sp.map(q => [f(q[0]), f(q[1])]) };
    // (a back leg's top: its haunch to the knee only (data-top-d); its shin, knee → hock (data-shin-d), is the lower leg's piece's, bent along
    // knee → hock with it. Drawn whole in the top's picture, bent along hip → knee alone, the shin stuck out behind the hips as a pale wedge
    // wherever the hock was not where it is standing, as stretching, 2026-12-14)
    const legEl = $('leg-' + k), split = legEl && legEl.hasAttribute('data-shin-d');
    if (kind === 'haunch' || kind === 'upper'){ const it = item([legEl], [legEl], sp, false, split ? { el: legEl, k, name: 'data-top-d' } : undefined); return { ...it, s: it.s + fadeTop(k), far, src: 1 }; }
    const it = kind === 'low' && split ? item([legEl, low, pt], [legEl, low], sp, false, [{ el: legEl, k, name: 'data-shin-d' }, { el: low, k, name: 'data-under-d' }])
      : item([low, pt], [low], sp, false, { el: low, k, name: kind === 'low' ? 'data-under-d' : 'data-paw-d' });
    return { ...it, s: it.s + (kind === 'low' ? fadeLow(k) : fadePaw(k)), far, src: 0 };
  };
  const bodyItem = () => item(['neck', 'body', 'massRib', 'massPel', 'bellyBlob', 'bellyShade'].map($), ['neck', 'body', 'massRib', 'massPel', 'bellyBlob'].map($), FUR_SPINES.body(p)[0], true);   // (the neck is part of the body: one spine on to the head)
  const L = which === 'ears' || which === 'innerEars' ? [['earL', 'ptInnerL', 'earSpineL'], ['earR', 'ptInnerR', 'earSpineR']]   // (the two layers: same spines)
      .map(([o, i, sp]) => which === 'ears' ? item([$(o)], [$(o)], fewer(pathPts($(sp)), 6))
        : item([$(o), $(i)], [$(i)], fewer(pathPts($(sp)), 6)))   // (inner ears: the dark ear round each only gives colour, to the hairs that lie in over it)
    : which === 'body' ? [bodyItem()]
    : which === 'legs' ? LEG_PIECES.map(piece)
    : [item([$('tail'), $('ptTailCoat')], [$('tail')], FUR_SPINES.tail(p)[0])];
  if (L.every(it => !it.outline)) return null;   // (nothing of it in this coat)
  // side by side (legs: two rows, the back pair over the front pair), apart enough that every spot of each lies nearer its own spine than any other (a round shoulder reaches far from its spine)
  // (the legs: each leg's three pieces to a row)
  const rows = which === 'legs' ? (() => { const R = []; LEG_PIECES.forEach(([k], j) => { const r = ['bf', 'bn', 'ff', 'fn'].indexOf(k); (R[r] = R[r] || []).push(j); }); return R.filter(Boolean); })() : [L.map((it, j) => j)];
  const GAP = which === 'legs' ? 60 : 42, boxes = L.map(it => { const h = holder(`<g>${it.outline}</g>`), o = h.firstChild.getBBox(); h.remove();
    // (its line too: a front leg's starts at the withers, behind its shoulder, and reached back over the leg beside it, whose fur then followed it)
    const xs = [o.x, o.x + o.width, ...it.spine.map(q => q[0])], ys = [o.y, o.y + o.height, ...it.spine.map(q => q[1])], x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }; });   // (the outline only: colour bands are bigger, cut to it)
  let body = '', y = null; const spines = [], shifts = [], refs = new Set();
  const order = [];
  for (const R of rows) {
    const row = R.map(j => L[j]), rb = R.map(j => boxes[j]), top = Math.min(...rb.map(b => b.y)); order.push(...R);
    const dy = y === null ? 0 : y - top; let x = null;
    row.forEach((it, i) => {
      const b = rb[i], dx = x === null ? 0 : x - b.x; x = (x === null ? b.x : x) + b.width + GAP;
      body += `<g transform="translate(${f(dx)} ${f(dy)})">${it.s}${window.__L ? window.__L.crop(b, it.far) : ''}<polyline data-fur-spine="" fill="none" points="${it.spine.map(q => q[0] + ',' + q[1]).join(' ')}"/></g>`;
      spines.push(it.spine.map(q => [f(q[0] + dx), f(q[1] + dy)])); shifts.push([dx, dy]);
      it.refs.forEach(k => refs.add(k));
    });
    y = (y === null ? top : y) + Math.max(...rb.map(b => b.y + b.height)) - top + GAP;
  }
  // what they refer to (gradients, filters, clips, masks), with what those refer to in turn
  const have = new Set([...body.matchAll(/ id="([^"]+)"/g)].map(m => m[1])), done = new Set(), defs = [];
  const add = id => { if (done.has(id) || have.has(id)) return; done.add(id); const e = $(id); if (!e) return; const r = new Set(); refsOf(e, r); r.forEach(add); defs.push(e.outerHTML); };
  refs.forEach(add);
  // fur starts at the root of each: the tail where it joins the spine (its line's point 1; point 0 is inside the body), ears at their first point; neck and body from the head's end; a leg at its point 1, the hip /
  // shoulder (the user, 2026-12-14; its line's first point is above that)
  const from = spines.map((s, i) => which === 'body' ? s[s.length - 1] : which === 'legs' ? s[L[order[i]].src ?? 1] : which === 'tail' ? s[1] : s[0]);
  // (fur.js takes the spines in the drawing's order, row by row: the rows keep the parts' own order, LEG_PIECES's for the legs)
  // (the source points (2026-12-14): one per part, named; the tail's at its root, a leg's on its top piece (the hip / shoulder), and steering only its own three
  // pieces (fur.js spines); shifts: how far each piece was moved here from where Gav stands, so the cat page can put a leg's one source
  // on each of its pieces at the same place on the leg)
  const names = which === 'legs' ? ['bf', 'bn', 'ff', 'fn'].map(k => [k, order.indexOf(LEG_PIECES.findIndex(q => q[0] === k))]) : which === 'body' || which === 'tail' ? [[which, 0]] : null;
  return { svg: `<svg xmlns="${NS}"><defs>${defs.join('')}${gooUsed ? gooDef() : ''}</defs>${body}</svg>`, spines, from, names, shifts: which === 'legs' ? shifts : null, layout: which === 'legs' ? 'pieces3' : undefined };
}

// in the page, standing: one light over Gav's whole outline (body units), so the fur is shaded as one cat, not part by part. His
// outline is puffed up into a soft round surface (a spot R units in from the edge is as high as it gets: a leg is a round tube,
// the body a cushion with a flat top) and lit from straight above and a little from the front: how much each spot is darkened
// (0…1, times a part's Shading). The far legs get their own (with the body they come from), as they are seen behind the near ones.
// Each part gets its piece of it (data-fur-light, an image under its own box, carried with it when the parts are laid out apart);
// fur.js shades with it instead of with the part's own outline. The head gets its piece in its own units.
async function makeLight() {
  const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
  const Mx = m => `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map(v => +v.toFixed(4)).join(' ')})`, f = v => +v.toFixed(2);
  const inv = $('catBody').getCTM().inverse(), toBody = el => inv.multiply(el.getCTM());
  const R = 16, LIGHT = [0, -0.6, 0.8];   // (how far in the surface rounds off, units; the light's direction: up, toward you)
  const BODY = ['tail', 'body', 'massRib', 'massPel', 'bellyBlob', 'neck', 'earL', 'earR', 'skull'], FAR = ['leg-bf', 'low-bf', 'leg-ff', 'low-ff'], NEAR = ['leg-bn', 'low-bn', 'leg-fn', 'low-fn'];
  const svgOf = ids => ids.map($).filter(e => e && getComputedStyle(e).display !== 'none').map(e => `<g transform="${Mx(toBody(e.parentNode))}">${e.outerHTML}</g>`).join('');
  const h = document.createElementNS(NS, 'svg'); h.setAttribute('style', 'position:absolute;left:-99999px;top:0;visibility:hidden'); h.innerHTML = `<g>${svgOf([...BODY, ...FAR, ...NEAR])}</g>`;
  document.body.appendChild(h); const b = h.firstChild.getBBox(); h.remove();
  const pad = 30, x0 = b.x - pad, y0 = b.y - pad, W = Math.ceil(b.width + 2 * pad), H = Math.ceil(b.height + 2 * pad), N = W * H;
  const blur = (a, r) => { const t = new Float32Array(N);
    for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x < W + r; x++) { if (x + r < W) s += a[y * W + x + r]; if (x - r - 1 >= 0) s -= a[y * W + x - r - 1]; if (x >= 0 && x < W) t[y * W + x] = s / (2 * r + 1); } }
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y < H + r; y++) { if (y + r < H) s += t[(y + r) * W + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * W + x]; if (y >= 0 && y < H) a[y * W + x] = s / (2 * r + 1); } } };
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d', { willReadFrequently: true });
  const maskOf = async ids => {   // (1 inside these parts)
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="${x0} ${y0} ${W} ${H}">` +
      `<style>*{fill:#000!important;fill-opacity:1!important;opacity:1!important;stroke:none!important;filter:none!important}</style>${svgOf(ids)}</svg>`);
    await img.decode();
    cx.clearRect(0, 0, W, H); cx.drawImage(img, 0, 0);
    const px = cx.getImageData(0, 0, W, H).data, M = new Uint8Array(N); for (let i = 0; i < N; i++) M[i] = px[i * 4 + 3] > 127 ? 1 : 0;
    return M;
  };
  // how far each spot is from the nearest one in M (and which that is)
  const F = [[-1, 0, 1], [-1, -1, 1.414], [0, -1, 1], [1, -1, 1.414]];
  const distTo = (M, nr) => { const d = new Float32Array(N); for (let i = 0; i < N; i++) { d[i] = M[i] ? 0 : 1e9; if (nr) nr[i] = M[i] ? i : -1; }
    for (const dir of [1, -1]) for (let k = 0; k < N; k++) {
      const i = dir > 0 ? k : N - 1 - k, x = i % W, y = i / W | 0;
      for (const [fx, fy, c] of F) { const X = x + fx * dir, Y = y + fy * dir; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X;
        if (d[j] + c < d[i]) { d[i] = d[j] + c; if (nr) nr[i] = nr[j]; } }
    }
    return d; };
  // the inside corners where a leg meets the body (armpits, groin) filled in for the light, rounded by CLOSE units: the light is painted
  // on the standing cat once and goes with the fur, so their shade would show wherever the leg moves away from the body
  const CLOSE = 20, TORSO = ['body', 'massRib', 'massPel', 'bellyBlob', 'neck'];
  const lightOf = async (ids, legs) => {
    const IN = await maskOf(ids), T = await maskOf([...TORSO, ...legs]);
    const grown = distTo(T).map(v => v <= CLOSE ? 0 : 1), closed = distTo(grown).map(v => v > CLOSE ? 1 : 0);   // (0 = grown, for the distance back in)
    const SH = IN.map((v, i) => v || closed[i]);   // (the outline the light rounds off from)
    // distance in from the outline; outside spots remember the nearest inside one
    const near = new Int32Array(N), din = distTo(SH.map(v => 1 - v)); distTo(IN, near);
    // the puffed-up surface (round over its first R units in), smoothed, and its slope
    const Z = new Float32Array(N); for (let i = 0; i < N; i++) { const d = SH[i] ? Math.min(din[i] - 0.5, R) : 0; Z[i] = Math.sqrt(Math.max(0, R * R - (R - d) * (R - d))); }
    blur(Z, 1); blur(Z, 1);
    const out = cx.createImageData(W, H), shade = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!IN[i]) continue;
      const gx = (Z[y * W + Math.min(W - 1, x + 1)] - Z[y * W + Math.max(0, x - 1)]) / 2, gy = (Z[Math.min(H - 1, y + 1) * W + x] - Z[Math.max(0, y - 1) * W + x]) / 2;
      const l = Math.hypot(gx, gy, 1), lit = (-gx * LIGHT[0] - gy * LIGHT[1] + LIGHT[2]) / l;
      shade[i] = Math.min(1, Math.max(0, (LIGHT[2] - lit) / 1.1)); }   // (facing you: none, facing up: a little, side on: more, facing down: all)
    for (let i = 0; i < N; i++) { const v = Math.round(255 * shade[near[i] >= 0 ? near[i] : i]); out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = v; out.data[i * 4 + 3] = 255; }
    const pic = document.createElement('canvas'); pic.width = W; pic.height = H; pic.getContext('2d').putImageData(out, 0, 0);
    return pic;
  };
  const maps = { near: await lightOf([...BODY, ...NEAR], NEAR), far: await lightOf([...BODY, ...FAR], FAR) };
  // a piece of it (box in body units, a little round it), as an image in body units
  const crop = (bb, far, m = 12) => {
    const X0 = Math.max(0, Math.floor(bb.x - m - x0)), Y0 = Math.max(0, Math.floor(bb.y - m - y0)), X1 = Math.min(W, Math.ceil(bb.x + bb.width + m - x0)), Y1 = Math.min(H, Math.ceil(bb.y + bb.height + m - y0));
    if (X1 <= X0 || Y1 <= Y0) return '';
    const c = document.createElement('canvas'); c.width = X1 - X0; c.height = Y1 - Y0; c.getContext('2d').drawImage(far ? maps.far : maps.near, X0, Y0, c.width, c.height, 0, 0, c.width, c.height);
    return `<image data-fur-light="" preserveAspectRatio="none" x="${f(x0 + X0)}" y="${f(y0 + Y0)}" width="${c.width}" height="${c.height}" href="${c.toDataURL('image/png')}"/>`;
  };
  // the head: its box in body units, placed in the skull's own units (as it stands)
  const sk = $('skull'), sb = sk.getBBox(), m = toBody(sk), cs = [[sb.x, sb.y], [sb.x + sb.width, sb.y], [sb.x, sb.y + sb.height], [sb.x + sb.width, sb.y + sb.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
  const hb = { x: Math.min(...cs.map(q => q.x)), y: Math.min(...cs.map(q => q.y)) }; hb.width = Math.max(...cs.map(q => q.x)) - hb.x; hb.height = Math.max(...cs.map(q => q.y)) - hb.y;
  const toSkull = sk.getCTM().inverse().multiply($('catBody').getCTM());
  window.__L = { crop, head: `<g data-fur-light="" transform="${Mx(toSkull)}">${crop(hb, false, 16)}</g>` };
}

// in the page: where points land in fur.js's stage (0–1), as it fits the outline (margin 110)
function stagePoints([svg, pts, shifts]) {
  const NS = 'http://www.w3.org/2000/svg', h = document.createElementNS(NS, 'svg');
  h.setAttribute('style', 'position:absolute;left:-99999px;top:0;visibility:hidden');
  h.innerHTML = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement.innerHTML;
  document.body.appendChild(h);
  if (h.querySelector('[data-fur-shape]')) h.querySelectorAll('path,ellipse,circle,rect,polygon,polyline,line,text,use,image')
    .forEach(el => { if (!el.closest('[data-fur-shape]') && !el.closest('defs')) el.remove(); });
  const b = h.getBBox(); h.remove();
  const s = Math.min(560 / b.width, 560 / b.height), tx = (780 - b.width * s) / 2 - b.x * s, ty = (780 - b.height * s) / 2 - b.y * s;
  const points = pts.map(([x, y]) => ({ x: +((tx + x * s) / 780).toFixed(4), y: +((ty + y * s) / 780).toFixed(4), type: 'source', strength: 1 }));
  return shifts ? { points, shifts: shifts.map(([x, y]) => [+(x * s / 780).toFixed(5), +(y * s / 780).toFixed(5)]) } : points;
}

(async () => {
  const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));   // (Playwright's own browser if it has one, else the Google Chrome installed here)
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  // a still cat: a clock that only moves when stepped and the same 'random' numbers every run (breathing, the tail's sway), so the same
  // drawing always gives the same snapshot (the edit server makes it again after saves, and only a real change should reach the fur)
  await page.addInitScript(() => {
    let T = 1000, q = [], r = 7;
    performance.now = () => T; Date.now = () => 1.7e12 + T;
    Math.random = () => { r = (r * 16807) % 2147483647; return (r - 1) / 2147483646; };
    window.requestAnimationFrame = cb => { q.push(cb); return q.length; }; window.cancelAnimationFrame = () => {};
    window.__tick = (n, ms = 16) => { for (let i = 0; i < n; i++){ T += ms; const run = q; q = []; run.forEach(cb => cb(T)); } };
  });
  // the fur page's own values for Gav's drawing (Back leg socks): the cat page has no fur loaded here to read them from
  const furCfg = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'fur', 'settings.json'), 'utf8')); } catch (e) { return {}; } })();
  await page.addInitScript(c => { window.__FURCFG = c; }, furCfg);
  await page.goto('file://' + path.join(ROOT, 'cat-stretch.html'));
  await page.waitForFunction(() => window.catDebug);
  // the fur's template paws: the toe's ring (5, a front leg's 4 on the page) as big as the wrist's / ball's, so the paw is even from one to the
  // other; the fur then takes each position's own two rings, its width running straight between them (from Gav's own standing cone, the
  // two scaled differently, it bulged up half way: the user, 2026-11-22). Only in this snapshot: see furLegWidths
  // and longer (PAW_LONG × its length): a short paw's fur all lay within its wrist's ring, tied to the leg and the paw alike, and stayed there
  // when the paw turned (the toe's ring showed bare); bent to each position it takes that position's own paw length
  // (the toe's ring stays the standing paw's own since 2026-12-15: the paw's toe circle is that ring (see pawCircles), and it was 2× 4's)
  await page.evaluate(() => { const st = catDebug.settings.shapes.stand; st.pawW = (st.pawW ?? 1) * 2.4; });
  const GAV = {};
  // the one light, from Gav standing (the Siamese: the outline is the same in both coats)
  await page.evaluate(() => document.querySelector('input[name=coat][value=siamese]').click());
  await page.evaluate(() => catDebug.pose('stand')); await page.evaluate(() => __tick(40));
  await page.evaluate(makeLight);
  for (const coat of ['siamese', 'black']) {
    await page.evaluate(c => document.querySelector(`input[name=coat][value=${c}]`).click(), coat);
    for (const [pose, parts] of [['sit', ['head']], ['stand', ['ears', 'innerEars', 'body', 'legs', 'tail']]]) {
      await page.evaluate(n => catDebug.pose(n), pose);
      await page.evaluate(() => __tick(40));
      for (const part of parts) {
        const r = await page.evaluate(snap, part);
        if (!r) continue;
        const P = GAV[part] = GAV[part] || {};
        P[coat] = r.svg;
        if (r.spines) P.spines = r.spines;
        if (r.layout) P.layout = r.layout; else delete P.layout;
        P.points = await page.evaluate(stagePoints, [r.svg, r.from]);
        if (r.names) P.points = r.names.map(([name, j]) => ({ ...P.points[j], name, on: j }));   // (one source each: see snap)
        if (r.shifts) P.shifts = (await page.evaluate(stagePoints, [r.svg, [], r.shifts])).shifts; else delete P.shifts;
        if (r.bg) GAV.bg = r.bg;
        if (r.scale) P.scale = r.scale;
        if (r.light) P.light = r.light;
      }
    }
  }
  // Gav's own positions, to try the fur in on the fur page (its Pose menu): each bending part's spines in them, moved as far as its
  // drawing was laid out from where Gav stands (each spine by its first point)
  const POSE_LIST = ['sit', 'sitMid', 'lie', 'lieMid', 'stretch', 'reach', 'jumpReady', 'jumpPush', 'jumpFly', 'jumpAbsorb'], POSED = ['body', 'legs', 'tail'];
  const spinesNow = async pose => { await page.evaluate(n => catDebug.pose(n), pose); await page.evaluate(() => __tick(30));
    return page.evaluate(parts => Object.fromEntries(parts.map(k => [k, FUR_SPINES[k](catDebug.shown)])), POSED); };
  const stand = await spinesNow('stand');
  for (const pose of POSE_LIST) {
    const now = await spinesNow(pose);
    for (const k of POSED) {
      const P = GAV[k], S = P && P.spines, A = stand[k], B = now[k];
      if (!S || !A || !B || B.length !== S.length || B.some((L, i) => !L || L.length !== S[i].length || A[i].length !== L.length)) continue;
      (P.poses = P.poses || {})[pose] = B.map((L, i) => { const dx = S[i][0][0] - A[i][0][0], dy = S[i][0][1] - A[i][0][1];
        return L.map(q => [+(q[0] + dx).toFixed(2), +(q[1] + dy).toFixed(2)]); });
    }
  }
  await browser.close();
  // (written whole, then put in place: an open Gav page reading it never gets half of it)
  const to = path.join(__dirname, 'gav-parts.js'), body = `export const GAV = ${JSON.stringify(GAV, null, 1)};\n`;
  if (fs.existsSync(to) && fs.readFileSync(to, 'utf8').endsWith(body)){ console.log('gav-parts.js: no change'); return; }   // (the same drawings: an open Gav page has nothing to make again)
  fs.writeFileSync(to + '.tmp', `// made by make-parts.js from cat-stretch.html (${new Date().toISOString().slice(0, 10)}): Gav's parts in both coats\n` +
    body);
  fs.renameSync(to + '.tmp', to);
  for (const [k, v] of Object.entries(GAV)) if (v.siamese) console.log(k.padEnd(9), 'siamese', v.siamese.length, 'black', v.black ? v.black.length : '-', 'spines', (v.spines || []).map(s => s.length).join('+') || '-', 'points', v.points.length);
})();
