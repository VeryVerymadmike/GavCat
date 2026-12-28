# gav2anim.py : the mapper's "Walk (Gav)" (reference/walk-gav/map.json, made by gav2map.js and put right by hand) as the frames fitgait.js
# reads, written to reference/walk-gav/anim.json (y up, back legs tail point, knee, hock, ankle, paw: as sheet2anim.py).
# One stride in frames 1–8, an eighth of a stride apart (9 is 1 again, left out: the frames go round). Frame 1 is where the stride is
# stride.json's ph1, so the near front paw lands (walkNF, GAITS.walk) at frame (walkNF - ph1) * 8 from it. Which paws are down at each
# moment comes from the gait (byGait). The walk's eight moments (walkK1 … walkK8, WALK_KEYS) are the frames, one each.
#   python3 tools/blendmap/gav2anim.py [set]      (set: a folder of reference/ with map.json and stride.json; walk-gav by default)
import json, os, re, statistics, math
import sys
ROOT = os.path.join(os.path.dirname(__file__), '..', '..'); D = os.path.join(ROOT, 'reference', sys.argv[1] if len(sys.argv) > 1 else 'walk-gav')   # (another set: walk-sheet, closewalk.py's)
M = json.load(open(os.path.join(D, 'map.json'))); ST = json.load(open(os.path.join(D, 'stride.json'))); N = ST['frames']
src = open(os.path.join(ROOT, 'cat-stretch.html')).read()
w = re.search(r"  walk: \{ label:'Walking'.*?duty:\{ f:([\d.]+), b:([\d.]+) \}", src); lead = re.search(r"lead: *\{ *fn: *([\d.]+), *bf: *([\d.]+), *ff: *([\d.]+), *bn: *([\d.]+)", src[w.start():])
du = { 'f': float(w.group(1)), 'b': float(w.group(2)) }; L = dict(zip(('fn', 'bf', 'ff', 'bn'), map(float, lead.groups())))
PAW_R = 0.04 * statistics.median([math.dist(M[str(k)]['spine'][0], M[str(k)]['spine'][2]) for k in range(1, N + 1)])   # (the mapper's pawR)
P = lambda q: [q[0], -q[1]]
def frame(k):
    m = M[str(k)]; W, Mid, T = m['spine']; h = m['h']
    return { 'pawFloor': -(m['floor'] - PAW_R), 'neck': [P(W)], 'tail': [P(q) for q in m['tail']], 'tailC': [P(q) for q in (m['tail'][0], h['Tt'], h['Et'], m['tail'][2])],
             'spine': [P(Mid)] * 5, 'head': [P(m['head'])] * 3, 'legs': { l: [P(q) for q in (m[l] if l[0] == 'f' else m[l][:5])] for l in ('fn', 'ff', 'bn', 'bf') } }
fr = lambda c: ((c - ST['ph1']) % 1) * N   # (a time in the stride: its frame from 1, 0 … N)
step = { l: [fr(L[l] - du[l[0]]), fr(L[l] - du[l[0]]) + du[l[0]] * N] for l in L }
out = { 'walk': { 'frames': [frame(k) for k in range(1, N + 1)], 'step': step, 'fnLand': fr(L['fn'] - du['f']), 'byGait': True,
                  'moments': { 'walkK%d' % k: k - 1 for k in range(1, N + 1) }, **({ 'even': ST['even'] } if 'even' in ST else {}), 'group': 'stand', 'from': 'walk-gav frames 1-%d (the user\'s mapping of Gav\'s walk)' % N } }
json.dump(out, open(os.path.join(D, 'anim.json'), 'w'), indent=0)
print('fn lands at frame', round(out['walk']['fnLand'] + 1, 2), {l: [round(a + 1, 2), round(b + 1, 2)] for l, (a, b) in step.items()})
