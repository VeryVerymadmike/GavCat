// Fur checks: does the fur follow Gav through every change of position without snapping, tearing or slowing down?
//   serve the project:   python3 -m http.server 8765 --bind 127.0.0.1     (plain server: nothing the checks do is saved into the source)
//   once:                cd tools/furcheck && npm install                  (playwright-core + pngjs; drives the installed Google Chrome)
//   node slide.js [name]              every transition at 60 made-up frames a second: how far the hairs slide along the part they grow on (units a frame)
//   node border.js [name …]           does the fur sit on the drawn outline? how much lies outside the drawing, how much of it is bare
//   node pixels.js [name]             every transition at 60 made-up frames a second, a picture of each frame: flags a frame that differs from the
//                                     one before far more than its neighbours do (out/pops/*.png: the frames round it)
//   node perf.js [name] [--nofur]     every transition in real time at 1512×982 @2x: frame pacing, main-thread time, head fur rebuilds, the fur's GPU time
//   node sheet.js <from> <move> <every> [at:move] [--nofur]   a contact sheet of one transition to look at (FROM= TO= COLS= in the environment)
//   node stands.js [--quick]          walks and runs set off from Stand and stop in it with no paw slide, body or tail jump, Stand as built in and changed
// Results go to tools/furcheck/out/. The transitions are SCENARIOS below; "a|b@.5" is move a cut into by b half way.
const { chromium } = require('playwright-core'), fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.CAT_URL || 'http://127.0.0.1:8765/index.html?wallpaper&cat=siamese';
// the cat left alone: nothing random starts by itself, the cursor does nothing
const QUIET = { auto: false, routine: false, followCursor: false, lickCursor: false, pounce: false, jumpCursor: false, posX: 40, holdStretch: 0.6, watchTime: 0.6, napTime: 0.6 };
async function open({ w = 1512, h = 982, dpr = 2, settings = {}, headed = false, url = URL } = {}){
  const b = await chromium.launch({ channel: 'chrome', headless: !headed, args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  // (savedAt: as saved just now. Without it the page set these aside as older than its built-in values, DEFAULTS.bakedAt, and the cat
  // started moves by himself during every check)
  const S = { savedAt: Date.now(), ...QUIET, ...settings };
  await ctx.addInitScript(`(() => { try { localStorage.setItem('cat-stretch-v2', ${JSON.stringify(JSON.stringify(S))}); } catch (e) {}
    let a = 12345; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })()`);
  const pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push('pageerror: ' + String(e)));
  pg.on('console', m => { if ((m.type() === 'warning' || m.type() === 'error') && !/404/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 300)); });
  await pg.goto(url);
  await pg.waitForFunction('typeof RIM_FUR !== "undefined" && RIM_FUR.ready && HEAD_FUR.ready', null, { timeout: 60000 });
  await pg.waitForTimeout(800);
  await pg.evaluate(fs.readFileSync(path.join(__dirname, 'inpage.js'), 'utf8'));
  return { b, pg, errs };
}
// every way from one position or move into another that the panel's buttons give, plus moves cut into mid-way
// [name, position to start from, move, cut?]
const SCENARIOS = [
  ['stand>sit', 'stand', 'sit'], ['sit>lie', 'sit', 'lie'], ['lie>sit', 'lie', 'sit'], ['sit>stand', 'sit', 'stand'], ['stand>lie', 'stand', 'lie'], ['lie>stand', 'lie', 'stand'],
  ['stretch', 'stand', 'stretch'], ['watch', 'sit', 'watch'], ['groom', 'sit', 'groom'], ['nap', 'lie', 'nap'], ['face', 'sit', 'face'], ['spine', 'sit', 'spine'],
  ['turn(stand)', 'stand', 'turn'], ['turn(sit)', 'sit', 'turn'], ['turn(lie)', 'lie', 'turn'],
  ['jumpFar', 'stand', 'jumpFar'], ['hop(stand)', 'stand', 'hop'], ['hop(sit)', 'sit', 'hop'], ['hop(lie)', 'lie', 'hop'], ['walk', 'stand', 'walk'], ['run', 'stand', 'run'], ['walkrun', 'stand', 'walkrun'],
  ['lie>stretch', 'lie', 'stretch'], ['lie>spine', 'lie', 'spine'], ['stand>face', 'stand', 'face'], ['lie>run', 'lie', 'run'],
  ['turn|sit@.3', 'stand', 'turn', { at: 0.3, kind: 'sit' }], ['turn|lie@.5', 'stand', 'turn', { at: 0.5, kind: 'lie' }], ['turn|run@.7', 'stand', 'turn', { at: 0.7, kind: 'run' }],
  ['turn|turn@.5', 'stand', 'turn', { at: 0.5, kind: 'turn' }],
  ['spine|stand@.3', 'sit', 'spine', { at: 0.3, kind: 'stand' }], ['spine|turn@.6', 'sit', 'spine', { at: 0.6, kind: 'turn' }],
  ['jumpFar|sit@.5', 'stand', 'jumpFar', { at: 0.5, kind: 'sit' }], ['face|turn@.2', 'sit', 'face', { at: 0.2, kind: 'turn' }], ['face|lie@.1', 'sit', 'face', { at: 0.1, kind: 'lie' }],
  ['stand>lie|stand@.5', 'stand', 'lie', { at: 0.5, kind: 'stand' }], ['run|sit@.5', 'stand', 'run', { at: 0.5, kind: 'sit' }], ['hop|walk@.5', 'sit', 'hop', { at: 0.5, kind: 'walk' }],
  ['stretch|turn@.2', 'stand', 'stretch', { at: 0.2, kind: 'turn' }], ['sit>lie|hop@.5', 'sit', 'lie', { at: 0.5, kind: 'hop' }], ['walk|lie@.4', 'stand', 'walk', { at: 0.4, kind: 'lie' }],
];
module.exports = { open, SCENARIOS, URL, OUT };
