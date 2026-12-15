// runs in the cat page (global scope: the page's own top-level lets are reachable)
window.__T = {
  q: null, now: 0,
  manual(){ __T.q = []; window.requestAnimationFrame = cb => { __T.q.push(cb); return 0; }; },
  step(dtMs){
    if (!__T.now) __T.now = last;
    __T.now += dtMs;
    const q = __T.q.splice(0); for (const cb of q) cb(__T.now);
    return __T.snap();
  },
  snap(){
    const p = lastShown, r4 = v => Math.round(v * 1e4) / 1e4;
    return {
      t: r4(planT), total: plan.total, kind: plan.kind, label: curStep && curStep.label, to: curStep && curStep.to, posture, facing,
      spin: r4((p.fx && p.fx.spin) || 0), view: r4((p.skel && p.skel.view) || 0),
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
};
