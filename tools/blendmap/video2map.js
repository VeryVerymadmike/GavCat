// video2map.js : a video of a cat walking (a 3D cat walking on the spot, facing left, the user 2026-12-27: "first 6 sec of this video
// have cat walk. i need a full walk cycle of this cat with 12 frames per second ready to be mapped in the mapping page for walk") as a
// set for the mapper (reference/mapper.html?set=walk-video).
//   cd tools/furcheck && node ../blendmap/video2map.js [video.mp4] [--secs=6] [--fresh]   (a map already there is kept, its pictures made again)
// The same cat running (the user 2026-12-27: "i also found the running of same cat"; "the video running is 5sec mark to 10 sec mark"),
// the same size as the walk's:
//   node ../blendmap/video2map.js "~/Downloads/m2-res_480p (1).mp4" --from=5 --secs=10 --out=run-video --size=walk-video
// (--from, --secs: the part of the video, in seconds; --out: the set's folder in reference/; --size=set: scaled so the cat's head is as big
// as in that set's pictures, the same cat at the same size, instead of by its back's height over the floor: a running cat holds it lower)
// Both sets start their stride on the same moment, the near front paw coming down, so a walk and a run can hand over there.
// The video is a screen recording of the 3D program playing the walk: 30 frames a second, but some of the walk's frames shown twice and
// some left out, so its own timing jitters. The walk under it is a loop played at 24 a second. Every frame of the first seconds is read,
// the frames showing the same pose put together (the same picture to the pixel), and the poses set in their order round the stride
// (each one's place in it from the frames that show it). That gives the walk's own frames, evenly timed: 36 in a stride of 1.5 s.
// Every other one is 12 a second: 18 frames. The set's 1 … 18 are those, 19 is 1 again (it follows 18: loopLast), so the stride
// comes round seamlessly: 18 into 1 is the same step as every other.
// Each frame mirrored to face right as the mapping's cat, one size and place for all (the camera never moves): its back as high over
// the floor as standing's (walk-run2's 1), the video's floor line on the mapping's floor, its back's middle where standing has it.
// The points start from standing moved and scaled onto each frame's back (withers and tail root, read off the cat's outline): the legs
// are only a start.
const { PNG } = require('../furcheck/node_modules/pngjs'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), opt = (k, d) => { const a = process.argv.find(a => a.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = path.join(ROOT, 'reference', opt('out', 'walk-video')), FROM = +opt('from', 0), SIZE = opt('size', '');
const ARG = process.argv.slice(2), VIDEO = ARG.find(a => !a.startsWith('--')) || path.join(os.homedir(), 'Downloads', 'm2-res_480p.mp4');
const SECS = +((ARG.find(a => a.startsWith('--secs=')) || '--secs=6').slice(7)), FRESH = ARG.includes('--fresh'), POSES = ARG.includes('--poses');
const WR = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'walk-run2', 'map.json'))), WS = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'walk-sheet', 'map.json')));
const BW = 470, BH = 345, RES = 2, FPS = 12;
const mid = a => { a = [...a].sort((x, y) => x - y); const h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

// 1 · the video's frames
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'video2map-'));
const vfps = +execFileSync('swift', [path.join(__dirname, 'videoframes.swift'), VIDEO, TMP, String(SECS), String(FROM)], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
const files = fs.readdirSync(TMP).filter(f => f.endsWith('.png')).sort(), N = files.length;
const PICS = files.map(f => PNG.sync.read(fs.readFileSync(path.join(TMP, f))));
const W = PICS[0].width, H = PICS[0].height;
// each frame small and grey, to tell the poses apart (a quarter of its size)
const SW = W >> 2, SH = H >> 2;
const small = PICS.map(p => { const g = new Float32Array(SW * SH);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++){ let s = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++){ const k = ((4 * y + j) * W + 4 * x + i) * 4; s += p.data[k] + p.data[k + 1] + p.data[k + 2]; } g[y * SW + x] = s / 48; }
  return g; });
const diff = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++){ const e = a[k] - b[k]; s += e * e; } return s / a.length; };
const DM = Array.from({ length: N }, () => new Float32Array(N));
for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) DM[i][j] = DM[j][i] = diff(small[i], small[j]);

// 2 · the poses: frames the same to the pixel (bar the video's noise) are one pose
// (the same to within a quarter of the usual step from one pose to the next, and never more than 8 apart: a recording's noise)
const steps = []; for (let i = 0; i + 1 < N; i++) if (DM[i][i + 1] > 8) steps.push(DM[i][i + 1]);
const SAME = Math.max(8, 0.25 * mid(steps)), poses = [];
for (let i = 0; i < N; i++){ const c = poses.find(c => DM[i][c[0]] < SAME); if (c) c.push(i); else poses.push([i]); }
// the stride, in video frames: the shortest lag at which each frame's pose comes again (within a frame either side, the video's jitter)
let L = 0;
for (let lag = 10; lag < N / 2 && !L; lag++){ const v = []; for (let i = 0; i + lag + 1 < N; i++) v.push(Math.min(DM[i][i + lag - 1], DM[i][i + lag], DM[i][i + lag + 1])); if (mid(v) < SAME) L = lag; }
if (!L) throw new Error('no stride found in the first ' + SECS + ' s');
// and of it and the lag after, the one at which the frames are likest (the window took the frame either side)
{ const m = lag => { let s = 0, c = 0; for (let i = 0; i + lag < N; i++){ s += DM[i][i + lag]; c++; } return s / c; }; if (m(L + 1) < m(L)) L++; }
// each pose's place in the stride: the mean (round the circle) of its frames' places
const place = c => { let a = 0, b = 0; for (const i of c){ a += Math.cos(2 * Math.PI * i / L); b += Math.sin(2 * Math.PI * i / L); } return ((Math.atan2(b, a) / (2 * Math.PI)) * L + L) % L; };
poses.sort((a, b) => place(a) - place(b));
const K = poses.length, walkFps = K / (L / vfps), step = walkFps / FPS;
console.log(`video ${vfps} fps · stride ${L} video frames (${(L / vfps).toFixed(2)} s) · ${K} poses: the walk at ${walkFps.toFixed(1)} a second`);
if (POSES){ poses.forEach((c, k) => console.log(k, place(c).toFixed(1), c.join(' '))); console.log('frames in', TMP); process.exit(0); }
if (Math.abs(step - Math.round(step)) > 0.01) throw new Error(`the walk's ${walkFps.toFixed(1)} a second is no whole multiple of ${FPS}`);

// 3 · the cat in each frame: not the viewport's grey, its grid, its green floor line or its blue upright line
const isCat = (p, x, y) => { const i = (y * W + x) * 4, r = p.data[i], g = p.data[i + 1], b = p.data[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return !((mx - mn < 14 && mn >= 42 && mx <= 90) || (g - r > 6 && g > b && mx < 130) || (b - r > 6 && b > g && mx < 140)); };
const white = (p, x, y) => { const i = (y * W + x) * 4; return Math.min(p.data[i], p.data[i + 1], p.data[i + 2]) > 140; };
// the video's floor: under the paws on it (the lowest white of any frame: the paws are white), the green line just below
let floorV = 0; for (const c of poses){ const p = PICS[c[0]]; for (let y = H - 1; y > floorV; y--){ let n = 0; for (let x = 0; x < W; x++) if (white(p, x, y)) n++; if (n > 3){ floorV = y; break; } } }
floorV += 1;
// (columns white near that floor in every pose are no paw: the viewport's marker at its middle; the floor is the paws' lowest without it)
const nearFloor = (p, x, f = floorV) => { for (let y = f - 10; y < f; y++) if (white(p, x, y)) return true; return false; };
const fixed = new Set(); for (let x = 0; x < W; x++) if (poses.every(c => nearFloor(PICS[c[0]], x))) fixed.add(x);
{ let f = 0; for (const c of poses){ const p = PICS[c[0]]; for (let y = H - 1; y > f; y--){ let n = 0; for (let x = 0; x < W; x++) if (!fixed.has(x) && white(p, x, y)) n++; if (n > 3){ f = y; break; } } } floorV = f + 1; }
// the stride's start: the near front paw coming down, as far forward as it reaches. A front paw comes down where the cat is furthest
// left at the floor (it faces left; within 10 px of the floor), once a front paw a half stride: of the two, the near one is the one
// whose leg is orange (this cat's near front leg has an orange sock, its far one is white): the orange furthest left, below the body
const reach = p => { for (let x = 0; x < W; x++) if (!fixed.has(x) && nearFloor(p, x)) return x; return W; };
const orange = p => { let m = W; for (let y = floorV - 90; y < floorV; y++) for (let x = 0; x < m; x++){ const i = (y * W + x) * 4; if (p.data[i] > 150 && p.data[i] - p.data[i + 2] > 60){ m = x; break; } } return m; };
const R = poses.map(c => reach(PICS[c[0]])), down = [];
let P0;
{
  for (let k = 0; k < K; k++) if (R[k] <= Math.min(...R.filter((_, j) => Math.min((j - k + K) % K, (k - j + K) % K) < K / 4))) down.push(k);   // (each front paw's furthest reach)
  P0 = down.reduce((a, k) => orange(PICS[poses[k][0]]) < orange(PICS[poses[a][0]]) ? k : a);
}
console.log('front paws down at poses', down.map(k => `${k} (video frame ${poses[k][0]}, ${R[k]} px; orange from ${orange(PICS[poses[k][0]])} px)`).join(', '));
const SEQ = Array.from({ length: K / step }, (_, k) => poses[(P0 + k * step) % K]);
console.log(`floor at y ${floorV} · the near front paw comes down at pose ${P0} (video frame ${poses[P0][0]}, ${R[P0]} px from the left) · ${SEQ.length} frames at ${FPS} a second: video frames ${SEQ.map(c => c[0]).join(' ')}`);
// its outline: the top of each column, the back's level, the tail root (where the top runs up into the tail), the head's middle (its black)
const share = mid(Object.keys(WS).filter(k => +k <= 8).map(k => { const f = WS[k]; return (f.spine[0][0] - f.spine[2][0]) / (f.head[0] - f.spine[2][0]); }));
const outline = p => {
  const top = x => { for (let y = 0; y < floorV; y++) if (isCat(p, x, y)) return y; return H; };
  let a = 0, b = W - 1; const tall = x => { let n = 0; for (let y = 0; y < floorV; y++) if (isCat(p, x, y)) n++; return n > 12; };
  while (a < W && !tall(a)) a++; while (b > a && !tall(b)) b--;
  const n = b - a, T = []; for (let x = a; x <= b; x++) T.push(top(x));
  const lvl = mid(T.slice(Math.round(n * 0.4), Math.round(n * 0.6)));
  let j = Math.round(n * 0.5); while (j < n && T[j + 1] - lvl > -14) j++;   // (the tail is on the right: the cat faces left)
  let hx = 0, hc = 0; for (let y = 0; y < floorV; y++) for (let x = a; x < a + n * 0.35; x++){ const i = (y * W + x) * 4; if (Math.max(p.data[i], p.data[i + 1], p.data[i + 2]) < 42){ hx += x; hc++; } }
  const tail = [a + j, T[j]], head = hx / hc, wx = Math.round(tail[0] - share * (tail[0] - head));
  return { a, b, tail, head, withers: [wx, T[wx - a]] };
};
const O = SEQ.map(c => outline(PICS[c[0]]));
// one size and place for all: the back as high over the floor as standing's, the back's middle where standing's is
const ST = WR['1'], floorM = ST.floor, highD = mid(O.map(o => floorV - (o.withers[1] + o.tail[1]) / 2)), highM = floorM - (ST.spine[0][1] + ST.spine[2][1]) / 2;
// the black head's size (its pixels darker than the viewport's grey), to match another set's cat
const headPx = p => { let n = 0; for (let i = 0; i < p.data.length; i += 4) if (Math.max(p.data[i], p.data[i + 1], p.data[i + 2]) < 42) n++; return n; };
const sizeOf = set => { const d = path.join(ROOT, 'reference', set); return mid(fs.readdirSync(d).filter(f => /^\d+\.png$/.test(f)).map(f => headPx(PNG.sync.read(fs.readFileSync(path.join(d, f)))) / RES / RES)); };
const s = SIZE ? Math.sqrt(sizeOf(SIZE) / mid(SEQ.map(c => headPx(PICS[c[0]])))) : highM / highD, midM = (ST.spine[0][0] + ST.spine[2][0]) / 2, midV = mid(O.map(o => (o.withers[0] + o.tail[0]) / 2));
const X0 = midM + s * midV, Y0 = floorM - s * floorV;   // video → mapping: mirrored, scaled, on the floor
const toM = q => [X0 - s * q[0], Y0 + s * q[1]];
// a frame's skeleton moved and scaled so its withers and tail point land on a and b (a similarity: turned, scaled, moved)
const onto = (f, a, b) => { const p = f.spine[0], q = f.spine[2], u = [q[0] - p[0], q[1] - p[1]], v = [b[0] - a[0], b[1] - a[1]], L2 = Math.hypot(...u) ** 2;
  const c = (u[0] * v[0] + u[1] * v[1]) / L2, si = (u[0] * v[1] - u[1] * v[0]) / L2, T = r => { const d = [r[0] - p[0], r[1] - p[1]]; return [+(a[0] + c * d[0] - si * d[1]).toFixed(1), +(a[1] + si * d[0] + c * d[1]).toFixed(1)]; };
  const deep = o => Array.isArray(o) && typeof o[0] === 'number' ? T(o) : Array.isArray(o) ? o.map(deep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, deep(v)])) : o;
  const g = JSON.parse(JSON.stringify(f)); for (const k of ['head', 'spine', 'tail', 'h', 'fn', 'ff', 'bn', 'bf']) if (g[k]) g[k] = deep(g[k]); return g; };

// 4 · the pictures: each frame mirrored, scaled and placed (smoothly sampled), the viewport's grey round it
const picture = p => { const o = new PNG({ width: BW * RES, height: BH * RES });
  for (let Y = 0; Y < BH * RES; Y++) for (let X = 0; X < BW * RES; X++){
    const x = (X0 - (X + 0.5) / RES) / s - 0.5, y = ((Y + 0.5) / RES - Y0) / s - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, j = (Y * BW * RES + X) * 4;
    for (let ch = 0; ch < 3; ch++){
      const at = (xx, yy) => xx < 0 || yy < 0 || xx >= W || yy >= H ? 60 : p.data[(yy * W + xx) * 4 + ch];
      o.data[j + ch] = Math.round((1 - fy) * ((1 - fx) * at(x0, y0) + fx * at(x0 + 1, y0)) + fy * ((1 - fx) * at(x0, y0 + 1) + fx * at(x0 + 1, y0 + 1)));
    }
    o.data[j + 3] = 255;
  }
  return PNG.sync.write(o); };
// (--every=dir: every pose of the walk, 24 a second, as dir/p0.png … the set's frame k is pose (P0 + 2(k − 1)) mod 36; nothing else written)
const EVERY = (ARG.find(a => a.startsWith('--every=')) || '').slice(8);
if (EVERY){ fs.mkdirSync(EVERY, { recursive: true }); poses.forEach((c, k) => fs.writeFileSync(path.join(EVERY, `p${k}.png`), picture(PICS[c[0]]))); console.log('every pose in', EVERY, '· frame 1 is pose', P0); process.exit(0); }
fs.mkdirSync(OUT, { recursive: true });
SEQ.forEach((c, k) => fs.writeFileSync(path.join(OUT, `${k + 1}.png`), picture(PICS[c[0]])));

// 5 · the map: standing on each frame's back to start from (a map already there kept, but for where its picture came from)
const file = path.join(OUT, 'map.json'); let old = {}; try { old = JSON.parse(fs.readFileSync(file)); } catch (e) {}
const map = {};
const BASE = SIZE ? JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', SIZE, 'map.json')))['1'] : null;
// the black head's middle in a set's picture (units), and the mapped head point's offset from it in that set's frame 1
const headC = p => { let n = 0, x = 0, y = 0; for (let j = 0; j < p.height; j++) for (let i = 0; i < p.width; i++){ const q = (j * p.width + i) * 4; if (Math.max(p.data[q], p.data[q + 1], p.data[q + 2]) < 42){ n++; x += i; y += j; } } return [x / n / RES, y / n / RES]; };
const HOFF = SIZE ? (c => [BASE.head[0] - c[0], BASE.head[1] - c[1]])(headC(PNG.sync.read(fs.readFileSync(path.join(ROOT, 'reference', SIZE, '1.png'))))) : null;
const headAt = p => { const c = headC(p); return [c[0] + HOFF[0], c[1] + HOFF[1]]; };
const moved = (f, at) => { const d = [at[0] - f.head[0], at[1] - f.head[1]], T = q => [+(q[0] + d[0]).toFixed(1), +(q[1] + d[1]).toFixed(1)];
  const deep = o => Array.isArray(o) && typeof o[0] === 'number' ? T(o) : Array.isArray(o) ? o.map(deep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, deep(v)])) : o;
  const g = {}; for (const k of ['head', 'spine', 'tail', 'h', 'fn', 'ff', 'bn', 'bf']) g[k] = deep(f[k]); return g; };
SEQ.forEach((c, k) => {
  // (--size=set: the same cat at the same size, so it starts from that set's frame 1 as mapped, moved so its head sits on this frame's
  // black head as there: the head is found surely, the run's tail root not)
  const n = String(k + 1), o = O[k], f = SIZE ? moved(BASE, headAt(PNG.sync.read(fs.readFileSync(path.join(OUT, `${n}.png`))))) : onto(ST, toM(o.withers), toM(o.tail));
  // (no leg point under the floor: standing on it is 4.8 above it, as the mapper has it)
  if (SIZE) for (const l of ['fn', 'ff', 'bn', 'bf']) for (let i = 1; i < 6; i++) f[l][i][1] = Math.min(f[l][i][1], floorM - 4.8);
  map[n] = { ...(!FRESH && old[n] ? old[n] : { ...f, checked: undefined }), box: [0, 0, BW, BH], floor: floorM, ground: floorM, video: c[0], pose: (P0 + k * step) % K };
});
const last = String(SEQ.length + 1);
map[last] = { ...JSON.parse(JSON.stringify(map['1'])), locked: true };   // (1 again: the stride come round)
fs.writeFileSync(file, JSON.stringify(map, null, 1));
fs.rmSync(TMP, { recursive: true, force: true });
console.log('scale', s.toFixed(3), '· back over the floor: standing', highM.toFixed(0), ', frames', O.map(o => (s * (floorV - (o.withers[1] + o.tail[1]) / 2)).toFixed(0)).join(' '),
  '· back long: standing', dist(ST.spine[0], ST.spine[2]).toFixed(0), ', frames', O.map(o => (s * dist(o.withers, o.tail)).toFixed(0)).join(' '));
