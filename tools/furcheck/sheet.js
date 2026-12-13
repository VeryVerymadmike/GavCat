// sheet.js <from> <kind> <every> [cut at:kind] [--magenta] [--nofur] : a contact sheet of one transition, every Nth frame (60 made-up fps), each cell centred on the cat
const { open, OUT } = require('./common'), fs = require('fs'), { PNG } = require('pngjs');
const [from, kind, everyS, cutS] = process.argv.slice(2), mag = process.argv.includes('--magenta'), DT = 1000 / 60, every = +everyS || 4;
const cut = cutS && cutS.includes(':') ? { at: +cutS.split(':')[0], kind: cutS.split(':')[1] } : null;
const CW = 720, CH = 640, COLS = +(process.env.COLS || 8), lo = +(process.env.FROM || 0), hi = +(process.env.TO || 1e9);
(async () => {
  const { b, pg } = await open({ w: 1512, h: 982, dpr: 2, settings: { blink: false, eyeAuto: false, bgColor: '#ffffff' } });
  if (process.argv.includes('--nofur')) await pg.evaluate('FUR_OFF = true; furApply()');
  await pg.evaluate('__T.manual()'); await pg.waitForTimeout(150);
  await pg.evaluate(`__T.runMove(${JSON.stringify(from)}, ${DT}, 20) && 0`); await pg.evaluate(`__T.start(${JSON.stringify(kind)})`);
  const cells = []; let did = false, idle = 0;
  for (let n = 1; n < 2400; n++){
    const s = await pg.evaluate(`(() => { const s = __T.step(${DT}); const r = document.getElementById('catBody').getBoundingClientRect(); return { t: s.t, total: s.total, kind: s.kind, label: s.label, r: [r.left, r.top, r.right, r.bottom] }; })()`);
    if (cut && !did && Number.isFinite(s.total) && s.total > 0 && s.t / s.total >= cut.at){ did = true; await pg.evaluate(`__T.start(${JSON.stringify(cut.kind)})`); }
    if (s.kind === 'idle'){ if (++idle > 6) break; } else idle = 0;
    if (n % every || n < lo || n > hi) continue;
    if (mag) await pg.evaluate('__T.magenta(true)');
    const im = PNG.sync.read(await pg.screenshot()); if (mag) await pg.evaluate('__T.magenta(false)');
    const cx = (s.r[0] + s.r[2]), by = s.r[3] * 2, x0 = Math.round(Math.max(0, Math.min(im.width - CW, cx - CW / 2))), y0 = Math.round(Math.max(0, Math.min(im.height - CH, by - CH + 50)));
    const c = new PNG({ width: CW / 2, height: CH / 2 });
    for (let j = 0; j < CH / 2; j++) for (let i = 0; i < CW / 2; i++){ const q = (j * c.width + i) * 4; for (let k = 0; k < 4; k++){ let v = 0; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) v += im.data[((y0 + 2 * j + dy) * im.width + x0 + 2 * i + dx) * 4 + k]; c.data[q + k] = v >> 2; } }
    cells.push({ c, n, label: s.label, t: s.t });
  }
  const rows = Math.ceil(cells.length / COLS), out = new PNG({ width: (CW / 2 + 4) * COLS, height: (CH / 2 + 4) * rows }); out.data.fill(200);
  cells.forEach((e, k) => PNG.bitblt(e.c, out, 0, 0, CW / 2, CH / 2, (k % COLS) * (CW / 2 + 4), Math.floor(k / COLS) * (CH / 2 + 4)));
  const file = OUT + `/sheet_${kind}${cut ? '_' + cut.kind : ''}${mag ? '_m' : ''}${process.argv.includes('--nofur') ? '_nofur' : ''}.png`; fs.writeFileSync(file, PNG.sync.write(out));
  console.log(file, out.width + 'x' + out.height, 'frames:', cells.map(e => e.n + ':' + e.label).join(' | '));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
