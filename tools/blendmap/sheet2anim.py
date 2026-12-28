# sheet2anim.py : the drawn walk-run sheet's map (reference/walk-run2/map.json, the mapper's "Walk, run (drawn)") as frames fitgait.js
# reads (anim.json's layout: y up, back legs hip, knee, hock, ankle, paw), written to reference/walk-run2/anim.json.
# run: one stride, frames 21–28 (8 frames: the far front paw lands at 21, the near one at 22, the back paws at 25, they push off at
# 27, fly at 28, and 29 is 21 again). Its steps (when each paw lands and lifts, in frames from 21) are GAITS.run's timing laid on the
# 8 frames, the near front paw landing at 22 (fnLand 1)
import json, os
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
M = json.load(open(os.path.join(ROOT, 'reference/walk-run2/map.json')))
import statistics, math
PAW_R = 0.04 * statistics.median([math.dist(f['spine'][0], f['spine'][2]) for f in M.values()])   # (the mapper's paw size: pawR)
def frame(n):
    m = M[str(n)]; P = lambda q: [q[0], -q[1]]
    W, Mid, T = m['spine']
    T0, Mi, E = m['tail']; h = m.get('h', {})
    if 'Tt' in h and 'Et' in h: C = [T0, h['Tt'], h['Et'], E]   # the tail's curve as mapped (root, its two handles, tip)
    else:                                                       # (none yet: the curve through its middle point)
        Q = [2 * Mi[j] - (T0[j] + E[j]) / 2 for j in (0, 1)]; C = [T0, [T0[j] + (Q[j] - T0[j]) * 2 / 3 for j in (0, 1)], [E[j] + (Q[j] - E[j]) * 2 / 3 for j in (0, 1)], E]
    return { 'pawFloor': -(m['floor'] - PAW_R),   # (the paw points' height standing on the floor, y up: a frame in the air is set as high above it as drawn)
             'neck': [P(W)], 'tail': [P(q) for q in m['tail']], 'tailC': [P(q) for q in C], 'spine': [P(Mid)] * 5, 'head': [P(m['head']), P(m['head']), P(m['head'])],
             'legs': { 'fn': [P(q) for q in m['fn']], 'ff': [P(q) for q in m['ff']], 'bn': [P(q) for q in m['bn'][:5]], 'bf': [P(q) for q in m['bf'][:5]] } }
N, L = 8, 1   # frames in the stride, the near front paw's landing
ph = lambda c: L + c * N
# GAITS.run: lands fn 0, ff -0.125, bf 0.34, bn 0.36; down f 0.22, b 0.33 of the stride
step = { l: [ph(a), ph(a + d)] for l, a, d in [('fn', 0, 0.22), ('ff', -0.125, 0.22), ('bf', 0.34, 0.33), ('bn', 0.36, 0.33)] }
for l in step:
    if step[l][0] < 0: step[l] = [step[l][0] + N, step[l][1] + N]
# walk: the sheet has no whole walking stride (frames 1–6 are the first step from standing, the near front paw up till frame 9), so one is
# made from it: frames 5 and 6 (the near front paw reaching to land, the far back one just lifted) for the near back and near front paws'
# landings, and the same two with near and far swapped for the far ones, so the stride is the same on both sides. The paws in the sheet's
# order (near front, far back, far front, near back: GAITS.walk); which are down comes from the gait itself (byGait). Its head and tail
# and everything else as those frames have them (the user 2026-12-27: the walk as the mapping)
# (after the fit, each moment's body, all but its legs, is made the same as its mirrored twin's, their average: set down on different
# back legs, near and far of different lengths, the two halves stood 9 units apart and the walk jumped each step: even, fitgait.js)
def mirror(f):
    g = dict(f); L = f['legs']; g['legs'] = { 'fn': L['ff'], 'ff': L['fn'], 'bn': L['bf'], 'bf': L['bn'] }; return g
out = { 'walk': { 'frames': [frame(5), frame(6), mirror(frame(5)), mirror(frame(6))], 'moments': { 'walkNB': 0, 'walkNF': 1, 'walkFB': 2, 'walkFF': 3 },
                  'byGait': True, 'even': [['walkNB', 'walkFB'], ['walkNF', 'walkFF']], 'step': { l: [0, 0] for l in ('fn', 'ff', 'bn', 'bf') }, 'fnLand': 0, 'group': 'stand', 'from': 'frames 5, 6 and the two mirrored' },
        'run': { 'frames': [frame(n) for n in range(21, 29)], 'step': step, 'fnLand': L, 'group': 'run', 'from': 'frames 21-28' } }
# stand: frame 1 (the cat standing as it sets off) with all four paws down: both front legs the far one's (the near one is lifting), both
# back legs the two's average (under the hips, not mid-step); its back, head and tail as drawn (fitgait.js stand: Stand itself)
f1 = frame(1); L1 = f1['legs']; avg = [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] for a, b in zip(L1['bn'], L1['bf'])]
out['stand'] = { 'frames': [dict(f1, legs={ 'fn': L1['ff'], 'ff': L1['ff'], 'bn': avg, 'bf': avg })], 'step': { l: [0, 1] for l in ('fn', 'ff', 'bn', 'bf') }, 'fnLand': 0, 'group': 'stand', 'from': 'frame 1, four paws down' }
json.dump(out, open(os.path.join(ROOT, 'reference/walk-run2/anim.json'), 'w'), indent=0)
print(step)
