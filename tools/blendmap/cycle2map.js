// cycle2map.js : a walk cycle drawn in 5 frames (reference/walk-cycle/drawing.png, a cat facing left) as a set for the mapper
// (reference/mapper.html?set=walk-cycle), its legs to be mapped by hand (the user, 2026-12-27: "take the legs from this cat walking cycle
// and place its legs exactly on the floor level of the current walk mapping and scale it so the back of the cat matches also the spine
// of the current mapping cat image"; "do the new drawing as cycle and add 1st and last from running mapping to blend").
// The drawing's stride is 6 frames: its 4 is its 1 with the legs swapped (near for far), so its 6 would be its 3 swapped, the same
// shapes. The set (the user, 2026-12-27: "1 is the last from running, 2 is standing and 3 starts walking, and the last walking is also
// standing"):
//   1      the run's last frame (walk-run2's 30), locked
//   2      standing: walk-run2's 1, the drawn sheet's cat setting off from standing
//   3 … 8  the cycle: the drawing's 1 … 5, and its 3 again for 8 (map the legs swapped there)
//   9      standing again: 2 (it follows 2)
// Each drawing mirrored to face right, as the mapping's cat, one size for all five: its back (withers and tail root) as high over the
// floor as standing's (2: "the current 9 pose should set the spine heights from floor on the walking cycle"), their middles; its paws
// on standing's floor, its back's middle where standing has it along the floor. Its withers: as far from the tail root toward the head as the sheet's mapping has them (the drawing's
// outline gives no withers: the back runs on into the forehead). Frames 3–8 start from standing, moved and scaled onto the
// drawing's back: their legs are only a start.
//   cd tools/furcheck && node ../blendmap/cycle2map.js [--fresh]   (a map already there is kept, its pictures made again; --fresh: all)
const { chromium } = require('../furcheck/node_modules/playwright-core'), { PNG } = require('../furcheck/node_modules/pngjs'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'reference', 'walk-cycle'), SRC = path.join(OUT, 'drawing.png');
const WS = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'walk-sheet', 'map.json'))), WR = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'walk-run2', 'map.json')));
const BW = 470, BH = 345, RES = 2, FRESH = process.argv.includes('--fresh');
const mid = a => { a = [...a].sort((x, y) => x - y); const h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
// the drawing: each cat's columns, its top outline, its floor (the lowest ink), its tail root (where the back's line ends at the tail)
const png = PNG.sync.read(fs.readFileSync(SRC)), W = png.width, H = png.height, Y0 = 90;   // (Y0: under the screenshot's badge)
const ink = (x, y) => { const i = (y * W + x) * 4; return png.data[i] < 110 && png.data[i + 1] < 110 && png.data[i + 2] < 110; };
const colInk = x => { for (let y = Y0; y < H; y++) if (ink(x, y)) return true; return false; };
const cats = [];
for (let x = 0; x < W; x++) if (colInk(x)){ const a = x; while (x < W && colInk(x)) x++; if (x - a > 40) cats.push([a, x]); }
if (cats.length !== 5) throw new Error('found ' + cats.length + ' cats, not 5');
// the sheet's mapping: the withers' share of the way from the tail point to the head's middle (frames 1–8)
const share = mid(Object.keys(WS).filter(k => +k <= 8).map(k => { const f = WS[k]; return (f.spine[0][0] - f.spine[2][0]) / (f.head[0] - f.spine[2][0]); }));
const D = cats.map(([a, b]) => {
  const top = x => { for (let y = Y0; y < H; y++) if (ink(x, y)) return y; return H; }, bot = x => { for (let y = H - 1; y >= Y0; y--) if (ink(x, y)) return y; return 0; };
  let floor = 0; for (let x = a; x < b; x++) floor = Math.max(floor, bot(x));
  const n = b - a, T = []; for (let x = a; x < b; x++) T.push(top(x));
  const lvl = mid(T.slice(Math.round(n * 0.35), Math.round(n * 0.6)));
  let j = Math.round(n * 0.45); while (j < n - 1 && Math.abs(T[j + 1] - lvl) < 14) j++;
  const tail = [a + j, T[j]], head = a + 63, wx = Math.round(tail[0] - share * (tail[0] - head));   // (the head's middle 63 px in from the nose, as the first cat's)
  return { a, b, floor, tail, withers: [wx, T[wx - a]] };
});
const ST = WR['1'], floorM = ST.floor, highD = mid(D.map(d => d.floor - (d.withers[1] + d.tail[1]) / 2)), highM = floorM - (ST.spine[0][1] + ST.spine[2][1]) / 2;
const s = highM / highD, midM = (ST.spine[0][0] + ST.spine[2][0]) / 2;
// drawing → mapping: mirrored, scaled, on the floor
const place = D.map(d => { const mx = (d.withers[0] + d.tail[0]) / 2; return { X0: midM + s * mx, Y0: floorM - s * d.floor }; });
const toM = (i, q) => [place[i].X0 - s * q[0], place[i].Y0 + s * q[1]];
const ORDER = [0, 1, 2, 3, 4, 2];   // the set's 3 … 8: the drawing's 1 … 5, and its 3 again
// a frame's skeleton moved and scaled so its withers and tail point land on a and b (a similarity: turned, scaled, moved)
const onto = (f, a, b) => { const p = f.spine[0], q = f.spine[2], u = [q[0] - p[0], q[1] - p[1]], v = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...u) ** 2;
  const c = (u[0] * v[0] + u[1] * v[1]) / L, si = (u[0] * v[1] - u[1] * v[0]) / L, T = r => { const d = [r[0] - p[0], r[1] - p[1]]; return [+(a[0] + c * d[0] - si * d[1]).toFixed(1), +(a[1] + si * d[0] + c * d[1]).toFixed(1)]; };
  const deep = o => Array.isArray(o) && typeof o[0] === 'number' ? T(o) : Array.isArray(o) ? o.map(deep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, deep(v)])) : o;
  const g = JSON.parse(JSON.stringify(f)); for (const k of ['head', 'spine', 'tail', 'h', 'fn', 'ff', 'bn', 'bf']) if (g[k]) g[k] = deep(g[k]); return g; };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ channel: 'chrome' }), pg = await b.newPage();
  const url = 'data:image/png;base64,' + fs.readFileSync(SRC).toString('base64');
  for (let i = 0; i < 5; i++){
    const data = await pg.evaluate(async ({ url, P, s, BW, BH, RES }) => {
      const im = new Image(); im.src = url; await im.decode();
      const c = document.createElement('canvas'); c.width = BW * RES; c.height = BH * RES; const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.setTransform(-s * RES, 0, 0, s * RES, P.X0 * RES, P.Y0 * RES); g.drawImage(im, 0, 0); g.fillRect(0, 0, 340, 110);   // (the screenshot's badge, top left, painted out)
      g.setTransform(1, 0, 0, 1, 0, 0); const px = g.getImageData(0, 0, c.width, c.height), d = px.data;   // (the screenshot's off-white, and its badge's shadow, white)
      for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 3 * 205) d[i] = d[i + 1] = d[i + 2] = 255;
      g.putImageData(px, 0, 0);
      return c.toDataURL('image/png').split(',')[1]; }, { url, P: place[i], s, BW, BH, RES });
    fs.writeFileSync(path.join(OUT, `d${i + 1}.png`), Buffer.from(data, 'base64'));
  }
  await b.close();
  const file = path.join(OUT, 'map.json'); let old = {}; try { old = JSON.parse(fs.readFileSync(file)); } catch (e) {}
  const map = { 1: { ...JSON.parse(JSON.stringify(WR['30'])), locked: true } };
  map[2] = !FRESH && old[2] ? old[2] : { ...JSON.parse(JSON.stringify(ST)), checked: undefined };
  for (let k = 3; k <= 8; k++){
    const i = ORDER[k - 3], d = D[i], f = onto(ST, toM(i, d.withers), toM(i, d.tail));
    map[k] = !FRESH && old[k] ? old[k] : { ...f, box: ST.box, floor: floorM, ground: floorM, checked: undefined };
  }
  map[9] = { ...JSON.parse(JSON.stringify(map[2])), locked: true };
  fs.writeFileSync(file, JSON.stringify(map, null, 1));
  console.log('scale', s.toFixed(3), '· floor', floorM, '· back over the floor: standing', highM.toFixed(0), ', drawings', D.map(d => (s * (d.floor - (d.withers[1] + d.tail[1]) / 2)).toFixed(0)).join(' '),
    '· back long: standing', dist(ST.spine[0], ST.spine[2]).toFixed(0), ', drawings', D.map(d => (s * dist(d.withers, d.tail)).toFixed(0)).join(' '));
})().catch(e => { console.error(e); process.exit(1); });
