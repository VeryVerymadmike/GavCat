// videomask.js: the video cat's silhouette, every pixel off the flat grey background (57–61), cleaned: gaps closed, specks and the thin axis lines off, the largest blob, holes filled. Used by fitbody.js; node videomask.js <set> <n> writes a picture of it to the scratch folder given as SIL_OUT
const { PNG } = require('../furcheck/node_modules/pngjs'), fs = require('fs');
function mask(file, tol = 10){
  const im = PNG.sync.read(fs.readFileSync(file)), W = im.width, H = im.height, m = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++){ const r = im.data[4 * i], g = im.data[4 * i + 1], b = im.data[4 * i + 2]; m[i] = Math.max(Math.abs(r - 59), Math.abs(g - 59), Math.abs(b - 59)) > tol ? 1 : 0; }
  // close small gaps (3 px), then keep the largest blob and fill its holes
  const dil = (a, n) => { let A = a; for (let s = 0; s < n; s++){ const B = new Uint8Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++){ const i = y * W + x; B[i] = A[i] | A[i - 1] | A[i + 1] | A[i - W] | A[i + W]; } A = B; } return A; };
  const ero = (a, n) => { let A = a; for (let s = 0; s < n; s++){ const B = new Uint8Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++){ const i = y * W + x; B[i] = A[i] & A[i - 1] & A[i + 1] & A[i - W] & A[i + W]; } A = B; } return A; };
  let a = ero(dil(m, 3), 3);
  a = ero(a, 4); a = dil(a, 4);   // (specks off, and the video's thin axis and floor lines where they touch the cat)
  const lab = new Int32Array(W * H), sizes = [0]; let id = 0;
  for (let i = 0; i < W * H; i++) if (a[i] && !lab[i]){ id++; let n = 0; const st = [i]; lab[i] = id; while (st.length){ const j = st.pop(); n++; for (const k of [j - 1, j + 1, j - W, j + W]) if (k >= 0 && k < W * H && a[k] && !lab[k]){ lab[k] = id; st.push(k); } } sizes.push(n); }
  const big = sizes.indexOf(Math.max(...sizes)), out = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) out[i] = lab[i] === big ? 1 : 0;
  // holes: background not reached from the border
  const bg = new Uint8Array(W * H), st = []; for (let x = 0; x < W; x++){ st.push(x, (H - 1) * W + x); } for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
  while (st.length){ const j = st.pop(); if (bg[j] || out[j]) continue; bg[j] = 1; const x = j % W; if (x > 0) st.push(j - 1); if (x < W - 1) st.push(j + 1); if (j >= W) st.push(j - W); if (j < W * (H - 1)) st.push(j + W); }
  for (let i = 0; i < W * H; i++) out[i] = bg[i] ? 0 : 1;
  return { W, H, m: out, im };
}
module.exports = { mask };
if (require.main === module){
  const [set, n] = process.argv.slice(2), { W, H, m, im } = mask(`${__dirname}/../../reference/${set}/${n}.png`), o = new PNG({ width: W, height: H });
  for (let i = 0; i < W * H; i++){ for (let c = 0; c < 3; c++) o.data[4 * i + c] = m[i] ? im.data[4 * i + c] : (c === 0 ? 255 : 0); o.data[4 * i + 3] = 255; }
  fs.writeFileSync(`${process.env.SIL_OUT || '.'}/${set}-${n}.png`, PNG.sync.write(o));
}
