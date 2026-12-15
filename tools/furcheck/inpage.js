// runs in the cat page (global scope: the page's own top-level lets are reachable)
window.__T = {
  errs: [], q: null, now: 0,
  install(){
    (BODY_FUR.groups || []).forEach((g, gi) => {   // (none with the rim fur)
      const o = g.fur.bend.bind(g.fur);
      g.fur.bend = (sp, view, floor, z, skip, ...more) => {   // (more: over, sil; all passed on, kept for perf.js's redraws)
        const t0 = performance.now();
        try { return o(sp, view, floor, z, skip, ...more); }
        catch (e) { __T.errs.push({ gi, part: g.part, msg: String(e), t: planT, label: curStep && curStep.label }); throw e; }
        finally { g.__last = { sp, view, floor, z, skip, more, ms: performance.now() - t0 }; g.__ms = (g.__ms || 0) + performance.now() - t0; g.__n = (g.__n || 0) + 1; }
      };
    });
  },
  manual(){ __T.q = []; window.requestAnimationFrame = cb => { __T.q.push(cb); return 0; }; },
  step(dtMs){
    if (!__T.now) __T.now = last;
    __T.now += dtMs;
    for (const g of BODY_FUR.groups || []) g.__last = null;
    const q = __T.q.splice(0); for (const cb of q) cb(__T.now);
    return __T.snap();
  },
  snap(){
    const p = lastShown, r4 = v => Math.round(v * 1e4) / 1e4;
    return {
      t: r4(planT), total: plan.total, kind: plan.kind, label: curStep && curStep.label, to: curStep && curStep.to, posture, facing,
      flipB: furSpinFlip(p), flipH: furSpinFlip(p, true), spin: r4((p.fx && p.fx.spin) || 0), view: r4((p.skel && p.skel.view) || 0), endOn: r4(furEndOn(p)),
      stack: BODY_FUR.stack, cat: document.getElementById('cat').getAttribute('transform'),
      g: (BODY_FUR.groups || []).map(g => ({
        used: true, show: g.showNow || g.show || null, vis: g.box.style.visibility, op: g.box.style.opacity, side: g.side, tf: g.box.style.transform,
        sp: g.__last ? g.__last.sp.map(P => P.map(q => q.map(r4))) : null, v: g.__last ? [g.__last.view.x, g.__last.view.y] : null,
      })),
    };
  },
  // play a move in made-up time: dtMs a step, until the cat idles again (or maxS seconds); cut: { at: share of the plan, kind } starts another move mid-way
  runMove(kind, dtMs, maxS, cut){
    const out = []; doMove(kind); let idle = 0, n = 0, did = false;
    while (n++ < maxS * 1000 / dtMs){
      const s = __T.step(dtMs); out.push(s);
      if (cut && !did && Number.isFinite(plan.total) && plan.total > 0 && planT / plan.total >= cut.at){ did = true; doMove(cut.kind); }
      if (plan.kind === 'idle'){ if (++idle > 0.25 * 1000 / dtMs) break; } else idle = 0;
    }
    return out;
  },
  // start a move and return; the caller steps it (to take pictures between steps)
  start(kind){ doMove(kind); },
  magenta(on){ for (const u of BODY_FUR.under || []) u.el.setAttribute('fill', on ? '#ff00ff' : u.col()); },
  info(){ return { rest: BODY_FUR.groups.map(g => ({ part: g.part, show: g.show || null, rest: g.rest, pad: g.pad })), axis: TURN_AXIS, floor: FLOOR_Y }; },
};
__T.install();
