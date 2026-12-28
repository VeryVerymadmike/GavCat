# cycle2walk.py : the mapper's "Walk (drawn cycle)" (reference/walk-cycle/map.json, cycle2map.js, mapped by hand) as the walk's eight
# moments, for gav2anim.py and fitgait.js (the user, 2026-12-27: "lets try just the walking cycle").
# Its frames 3–8 are one stride, a sixth of it apart. Where in Gav's stride they are: the offset at which the paws up in each frame (higher
# than 3 over the floor) are the ones Gav's walk has in the air then (GAITS.walk: lead, duty), the fewest wrong, then the planted ones
# lowest. The eight moments (walkK1 … walkK8, from WALK_PH1, an eighth apart) are then read off the cycle, each point between the two
# frames either side of it (a straight line: the frames are near enough). Writes reference/walk-cycle8/map.json (1–8, 9 = 1) and
# stride.json, as the walk-sheet set has them.
#   python3 tools/blendmap/cycle2walk.py
import json, math, os, re, statistics
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
M = json.load(open(os.path.join(ROOT, 'reference', 'walk-cycle', 'map.json'))); OUT = os.path.join(ROOT, 'reference', 'walk-cycle8')
src = open(os.path.join(ROOT, 'cat-stretch.html')).read()
w = re.search(r"  walk: \{ label:'Walking'.*?duty:\{ f:([\d.]+), b:([\d.]+) \}", src); lead = re.search(r"lead: *\{ *fn: *([\d.]+), *bf: *([\d.]+), *ff: *([\d.]+), *bn: *([\d.]+)", src[w.start():])
du = { 'f': float(w.group(1)), 'b': float(w.group(2)) }; L = dict(zip(('fn', 'bf', 'ff', 'bn'), map(float, lead.groups())))
PH1 = float(re.search(r"const WALK_PH1 = ([\d.]+)", src).group(1)); N = 8
mod = lambda x: x % 1
C = [M[str(k)] for k in range(3, 9)]; K = len(C)
PAWR = 0.04 * statistics.median([math.dist(f['spine'][0], f['spine'][2]) for f in M.values()])
high = lambda f, l: f['floor'] - PAWR - max(f[l][4][1], f[l][5][1])
H = [{ l: high(f, l) for l in L } for f in C]
up = lambda c, l: mod(c - (L[l] - du[l[0]])) >= du[l[0]]
def cost(phi):
    wrong, low = 0, 0.0
    for j, f in enumerate(H):
        c = phi + j / K
        for l in L:
            a = f[l] > 3
            if a != up(c, l): wrong += 1
            if not up(c, l): low += max(0, f[l])
    return (wrong, low)
# (frame 3 at 0 of the stride: the walk's timing, GAITS.walk lead and duty, was read off this mapping so, 2026-12-27; till then the offset
# that fitted the timing best, which now shifted the frames half a frame from it)
phi = 0.0; wrong, low = cost(phi)
# the frames at the eight moments
def lerp(a, b, t):
    if isinstance(a, (int, float)): return round(a + (b - a) * t, 1)
    if isinstance(a, list): return [lerp(x, y, t) for x, y in zip(a, b)]
    if isinstance(a, dict): return { k: lerp(a[k], b[k], t) for k in a if k in b }
    return a
KEYS = ('head', 'spine', 'tail', 'h', 'fn', 'ff', 'bn', 'bf')
frames = {}
for i in range(N):
    c = mod(PH1 + i / N); p = mod(c - phi) * K; j = int(p) % K; t = p - int(p); a, b = C[j], C[(j + 1) % K]
    f = { 'box': a['box'], 'floor': a['floor'], 'ground': a.get('ground', a['floor']) }
    for k in KEYS: f[k] = lerp(a[k], b[k], t)
    frames[str(i + 1)] = f
frames[str(N + 1)] = { **json.loads(json.dumps(frames['1'])), 'locked': True }
os.makedirs(OUT, exist_ok=True)
json.dump(frames, open(os.path.join(OUT, 'map.json'), 'w'), indent=1)
json.dump({ 'ph1': PH1, 'frames': N, 'even': [['walkK%d' % (k + 1), 'walkK%d' % (k + 5)] for k in range(4)] }, open(os.path.join(OUT, 'stride.json'), 'w'))
print('the cycle\'s frame 3 at', round(phi, 3), 'of the stride;', wrong, 'of', 4 * K, 'paws up/down not as the walk has them, the planted ones', round(low / max(1, 4 * K), 1), 'over the floor on average')
for j, f in enumerate(H): print('  frame', j + 3, ' '.join(f"{l}:{'up' if up(phi + j / K, l) else 'dn'} {f[l]:+.0f}" for l in ('fn', 'ff', 'bn', 'bf')))
