// cut the single mews out of the cat recordings, cleaned, into sounds/clips/*.wav, with sounds/clips.json as their list (sounds/index.html plays them)
// usage: node tools/cutsounds.js [folder with the recordings]      needs macOS (afconvert reads the mp3s)
// each mew: the recording's own hiss taken off, its real start and end found, and a soft fade put outside both, so nothing of the mew is cut
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const SRC = process.argv[2] || path.join(os.homedir(), 'Soundz'), OUT = path.join(__dirname, '..', 'sounds'), SR = 44100;
const FILES = [['kitten', /kitten-1/], ['cammi', /cammi/], ['loud', /meow-loud/], ['angry', /angry-cat/, true]];   // (true: a yowl, no steady note in it, kept all the same)
// the eating one has no mews
const START = 36, END = 32;      // dB under the mew's loudest: where it starts, where it has died away
const IN = 0.015, TAIL = 0.16;   // seconds of fade before the start and after the end
const SOFT = 0.35, LOW = -18;     // from this far into the mew it gets quieter, little by little, to this at its end (dB)
const RISE = 0.22, FIRST = -22;   // and it comes in softly: this many seconds from this (dB) up to its own loudness
const HP = 180, RMS = -18, PEAK = -2;   // rumble under this is taken out (Hz); every clip as loud as the others (dB)
const db = v => 20 * Math.log10(Math.max(v, 1e-7)), lin = d => 10 ** (d / 20);

function read(f){ const b = fs.readFileSync(f); let o = 12; while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  const n = Math.min(b.readUInt32LE(o + 4), b.length - o - 8) >> 1, x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(o + 8 + 2 * i) / 32768; return x; }
function write(f, x){ const b = Buffer.alloc(44 + 2 * x.length); b.write('RIFF', 0); b.writeUInt32LE(36 + 2 * x.length, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(2 * SR, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(2 * x.length, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + 2 * i)); fs.writeFileSync(f, b); }
function fft(re, im, inv){ const n = re.length;
  for (let i = 1, j = 0; i < n; i++){ let k = n >> 1; for (; j & k; k >>= 1) j ^= k; j ^= k; if (i < j){ [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let L = 2; L <= n; L <<= 1){ const a = (inv ? 2 : -2) * Math.PI / L, H = L >> 1; for (let k = 0; k < H; k++){ const c = Math.cos(a * k), s = Math.sin(a * k);
    for (let i = k; i < n; i += L){ const j = i + H, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } } }
  if (inv) for (let i = 0; i < n; i++){ re[i] /= n; im[i] /= n; } }

// the hiss: each frequency's level in the recording's quiet moments, taken off everywhere
function clean(x){ const N = 1024, H = 256, B = N / 2 + 1, win = Float64Array.from({ length: N }, (_, i) => Math.sqrt(0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)));
  const pad = new Float64Array(x.length + 2 * N); pad.set(x, N); const T = Math.floor((pad.length - N) / H), R = [], I = [], M = [], lev = [];
  for (let t = 0; t < T; t++){ const re = new Float64Array(N), im = new Float64Array(N); let e = 0; for (let i = 0; i < N; i++) re[i] = pad[t * H + i] * win[i]; fft(re, im);
    const m = new Float64Array(B); for (let k = 0; k < B; k++){ m[k] = re[k] ** 2 + im[k] ** 2; if (k * SR / N > HP) e += m[k]; } R.push(re); I.push(im); M.push(m); lev.push(e); }
  const real = lev.map((e, t) => [e, t]).filter(q => q[0] > 1e-6).sort((a, b) => a[0] - b[0]), quiet = real.slice(0, Math.max(6, real.length * 0.12 | 0)).map(q => q[1]);
  const noise = new Float64Array(B); for (const t of quiet) for (let k = 0; k < B; k++) noise[k] += M[t][k] / quiet.length;
  const G = M.map(m => Float64Array.from(m, (v, k) => k * SR / N < HP ? 0 : Math.max(0.05, Math.sqrt(Math.max(0, 1 - 3.5 * noise[k] / (v + 1e-12))))));
  const y = new Float64Array(pad.length);
  for (let t = 0; t < T; t++){ const re = R[t], im = I[t];
    for (let k = 0; k < B; k++){ let s = 0, w = 0; for (let a = -2; a <= 2; a++) for (let b = -1; b <= 1; b++){ const g = G[t + a] && G[t + a][k + b]; if (g !== undefined){ s += g; w++; } }   // evened out, or what is left of the hiss twinkles
      const g = Math.min(s / w, 1); re[k] *= g; im[k] *= g; if (k && k < N / 2){ re[N - k] = re[k]; im[N - k] = -im[k]; } }
    fft(re, im, true); for (let i = 0; i < N; i++) y[t * H + i] += re[i] * win[i] * 0.5; }
  return y.subarray(N, N + x.length); }

const E = 220;   // the loudness, every 5 ms
const env = x => Array.from({ length: Math.floor(x.length / E) }, (_, i) => { let s = 0; for (let j = 0; j < E; j++) s += x[i * E + j] ** 2; return db(Math.sqrt(s / E)); });
function pitch(x){ const N = 2048, f = []; for (let o = 0; o + 2 * N < x.length; o += 1024){ let best = 0, at = 0, e0 = 0; const r = []; for (let i = 0; i < N; i++) e0 += x[o + i] ** 2; if (e0 / N < 1e-3) continue;
    for (let l = 22; l < 260; l++){ let s = 0, e = 0; for (let i = 0; i < N; i++){ s += x[o + i] * x[o + i + l]; e += x[o + i + l] ** 2; } r[l] = s / Math.sqrt(e0 * e + 1e-12); if (r[l] > best) best = r[l]; }
    for (let l = 23; l < 259; l++) if (r[l] > 0.88 * best && r[l] >= r[l - 1] && r[l] >= r[l + 1]){ at = l; break; } if (best > 0.6 && at) f.push(SR / at); } f.sort((a, b) => a - b); return Math.round(f[f.length >> 1] || 0); }

// how much of its loud part holds a steady note
function voiced(x){ const N = 1024; let n = 0, y = 0; const top = Math.max(...env(x)); for (let o = 0; o + 2 * N < x.length; o += N){ let e0 = 0; for (let i = 0; i < N; i++) e0 += x[o + i] ** 2; if (db(Math.sqrt(e0 / N)) < top - 20) continue; n++; let best = 0;
    for (let l = 22; l < 260; l++){ let s = 0, e = 0; for (let i = 0; i < N; i++){ s += x[o + i] * x[o + i + l]; e += x[o + i + l] ** 2; } best = Math.max(best, s / Math.sqrt(e0 * e + 1e-12)); } if (best > 0.8) y++; } return n ? y / n : 0; }
// how far its top frequencies (over 7 kHz) jump above the 60 ms before and after
function crackle(x){ let h = x; for (let n = 0; n < 3; n++){ const q = Math.exp(-2 * Math.PI * 7000 / SR), o = new Float64Array(h.length); for (let i = 1; i < h.length; i++) o[i] = q * (o[i - 1] + h[i] - h[i - 1]); h = o; }
  const e = env(h), top = Math.max(...e); let m = 0; for (let i = 14; i < e.length - 14; i++) if (e[i] > top - 6){ const near = [...e.slice(i - 14, i - 3), ...e.slice(i + 4, i + 15)].sort((a, b) => a - b); m = Math.max(m, e[i] - near[near.length >> 1]); } return m; }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mews-')), list = []; fs.mkdirSync(path.join(OUT, 'clips'), { recursive: true });
for (const f of fs.readdirSync(path.join(OUT, 'clips'))) if (f.endsWith('.wav')) fs.unlinkSync(path.join(OUT, 'clips', f));
for (const [name, re, yowl] of FILES){ const file = fs.readdirSync(SRC).find(f => re.test(f)); if (!file){ console.log(name, 'not found'); continue; }
  const w = path.join(tmp, name + '.wav'); execFileSync('afconvert', ['-f', 'WAVE', '-d', `LEI16@${SR}`, '-c', '1', path.join(SRC, file), w]);
  const y = clean(read(w)), e = env(y), top = Math.max(...e), found = [];
  for (let i = 0, a = -1, q = 0; i <= e.length; i++){ const on = i < e.length && e[i] > top - 30; if (on){ if (a < 0) a = i; q = 0; } else if (a >= 0 && (++q > 24 || i === e.length)){ if (i - q - a > 30) found.push([a, i - q]); a = -1; q = 0; } }
  let no = 0; found.forEach(([a, b], n) => { const pk = Math.max(...e.slice(a, b + 1)), lo = n ? found[n - 1][1] + 4 : 0, hi = n + 1 < found.length ? found[n + 1][0] - 4 : e.length - 1;
    const still = (i, d, lim) => { for (let k = 0; k < 8; k++) if (e[i + d * k] !== undefined && e[i + d * k] > lim) return false; return true; };   // 40 ms under it
    while (a > lo && !still(a, -1, pk - START)) a--; while (b < hi && !still(b, 1, pk - END)) b++;
    const s0 = a * E, s1 = Math.min(y.length, (b + 1) * E), i0 = Math.max(0, s0 - IN * SR | 0), i1 = Math.min(y.length, s1 + TAIL * SR | 0), c = Float64Array.from(y.subarray(i0, i1));
    const nIn = Math.max(s0 - i0, 0.006 * SR | 0), nOut = Math.max(i1 - s1, 0.05 * SR | 0), cut = e[a] > pk - 30 ? 'start' : e[Math.min(b, e.length - 1)] > pk - 30 ? 'end' : '';
    for (let i = 0; i < nIn; i++) c[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / nIn); for (let i = 0; i < nOut; i++) c[c.length - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / nOut);
    // left out: knocks and rustles (no steady note in them), and mews the recording crackles in (its top frequencies jump for a moment)
    const v = voiced(c), k = crackle(c); if (!yowl && (v < 0.8 || k > 9.5) || cut){ console.log('  left out', (i0 / SR).toFixed(2), v < 0.8 ? `not a mew (${v.toFixed(2)})` : cut ? 'cut at its ' + cut : `crackles (${k.toFixed(0)} dB)`); return; }
    for (let i = 0, n = Math.min(RISE * SR, 0.3 * c.length); i < nIn + n; i++) c[i] *= lin(FIRST * (0.5 + 0.5 * Math.cos(Math.PI * Math.max(0, i - nIn) / n)));
    const from = nIn + SOFT * (c.length - nIn - nOut), to = c.length - nOut; for (let i = Math.ceil(from); i < c.length; i++) c[i] *= lin(LOW * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, (i - from) / (to - from)))));
    let p = 0, r = 0, m = 0; const ec = env(c), t2 = Math.max(...ec); for (const v of c) p = Math.max(p, Math.abs(v)); ec.forEach(v => { if (v > t2 - 20){ r += lin(v) ** 2; m++; } });
    const g = Math.min(lin(RMS) / Math.sqrt(r / m), lin(PEAK) / p); for (let i = 0; i < c.length; i++) c[i] *= g;
    const id = `${name}-${++no}`; write(path.join(OUT, 'clips', id + '.wav'), c);
    list.push({ id, from: file, at: +(i0 / SR).toFixed(2), length: +(c.length / SR).toFixed(2), pitch: pitch(c) });
    console.log(id.padEnd(10), 'at', (i0 / SR).toFixed(2).padStart(5), 'long', (c.length / SR).toFixed(2), 'pitch', String(pitch(c)).padStart(4), 'edges', e[a].toFixed(0), e[Math.min(b, e.length - 1)].toFixed(0), 'of', pk.toFixed(0), 'gain', db(g).toFixed(0), 'voiced', v.toFixed(2), 'crackle', k.toFixed(0)); });
}
fs.writeFileSync(path.join(OUT, 'clips.json'), '[\n' + list.map(c => ' ' + JSON.stringify(c)).join(',\n') + '\n]\n'); fs.rmSync(tmp, { recursive: true });
