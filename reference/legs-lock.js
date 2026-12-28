// The video cat's leg lengths, the same in every frame of the walk and the run (the user, 2026-12-28: "lock the points 4-5 and 5-6 also
// lock 1-2 and the only one we can adjust is point 3 with 2-3 and 3-4. take one good proportion from the closest to standing pose leg").
// In the mapper's numbers, 1 the leg's top on the spine … 6 the paw's tip, in mapper units (the walk video's pixels; the run video is put on
// Gav at the walk's size, so the same units there). Taken from the frame each pair stands on most upright with its paw down and its lengths
// nearest the set's middle ones: the near front leg in walk frame 8, the far hind leg in walk frame 11.
//   1–2, 4–5, 5–6: locked on every frame. 2–3 and 3–4: the walk's are as mapped (point 3 where it is put); the run's are these too, its point 3
//   found from 2 and 4 on the side it is bent to ("keep the longer length of legs and adjust the point 3 to keep running to have same length").
// Used by reference/mapper.html (while dragging, and on loading a set) and by tools/blendmap (fitmap.js: Gav's bones; lockmaps.js: the maps).
(function (root){
  const LEG_LOCK = { f: [44.5, 42.6, 57.0, 16.4, 9.5], b: [61.7, 57.6, 39.4, 17.8, 9.5] };
  const r1 = q => q.map(v => Math.round(v * 10) / 10);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = v => Math.hypot(v[0], v[1]);
  const along = (a, b, L) => { const v = sub(b, a), n = len(v); return n > 1e-6 ? [a[0] + v[0] / n * L, a[1] + v[1] / n * L] : [a[0], a[1] + L]; };
  // b at L from a, its height y (on the side of a it was), or along a → b if y is out of its reach
  const atY = (a, b, L, y) => { const dy = y - a[1]; if (Math.abs(dy) > L) return along(a, b, L); const dx = Math.sqrt(L * L - dy * dy); return [a[0] + (b[0] >= a[0] ? dx : -dx), y]; };
  // point 3 from 2 and 4 with bones A (2–3) and B (3–4), on the side of 2 → 4 that `was` is on; 4 drawn in if 2 → 4 is longer than A + B
  function knee(p2, p4, A, B, was){
    let v = sub(p4, p2), d = len(v); const far = A + B - 0.05;
    if (d > far){ p4 = [p2[0] + v[0] / d * far, p2[1] + v[1] / d * far]; v = sub(p4, p2); d = far; }
    d = Math.max(d, Math.abs(A - B) + 0.05);
    const u = [v[0] / len(v), v[1] / len(v)], a = (A * A - B * B + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A * A - a * a));
    const side = Math.sign(u[0] * (was[1] - p2[1]) - u[1] * (was[0] - p2[0])) || 1;
    return { p3: [p2[0] + u[0] * a - u[1] * h * side, p2[1] + u[1] * a + u[0] * h * side], p4 };
  }
  // one leg (m[k], six points) to the locked lengths. lim: how low 5 and 6 may be (the floor less the paw's radius): a paw on it stays on it
  function lockLeg(m, k, lim, solve3){
    const P = m[k]; if (!P || P.length < 6) return;
    const L = LEG_LOCK[k[0]], down5 = P[4][1] >= lim - 0.5, down6 = P[5][1] >= lim - 0.5;
    P[1] = r1(along(P[0], P[1], L[0]));
    if (solve3){ const K = knee(P[1], P[3], L[1], L[2], P[2]), d = sub(K.p4, P[3]);
      P[2] = r1(K.p3); if (len(d) > 1e-6){ for (const i of [3, 4, 5]) P[i] = r1([P[i][0] + d[0], P[i][1] + d[1]]); } }
    let p5 = along(P[3], P[4], L[3]); if (down5 || p5[1] > lim) p5 = atY(P[3], P[4], L[3], lim); P[4] = r1(p5);
    let p6 = along(P[4], P[5], L[4]); if (down6 || p6[1] > lim) p6 = atY(P[4], P[5], L[4], lim); P[5] = r1(p6);
  }
  function lockLegs(m, lim, solve3){ for (const k of ['fn', 'ff', 'bn', 'bf']) lockLeg(m, k, lim, solve3); }
  const api = { LEG_LOCK, lockLeg, lockLegs, knee };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LegsLock = api;
})(this);
