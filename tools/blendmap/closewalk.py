# closewalk.py : a whole walking stride made from the drawn sheet (reference/walk-run2/map.json, the mapper's "Walk, run (drawn)"), as a
# set for the mapper (reference/walk-sheet/, "Walk (sheet, closed)") to look at and put right (the user, 2026-12-27: the sheet's walk is
# the cat setting off from standing, frames 1-11, no stride that comes round; "create it yourself to help close the cycle").
# Eight frames at the walk's eight moments (WALK_KEYS: walkK1 ... walkK8, an eighth of the stride apart from WALK_PH1), each paw down or in
# the air as Gav's walk has it then (GAITS.walk: lead, duty), so the stride closes and every paw steps once:
#  - a paw in the air: the sheet's own step at that share of its swing, the front ones from the far front leg's lift (frame 7) through
#    its swing (8, 9) and the near front leg's coming down (8) and landing (9), the back ones from the far back leg's (4 down, 5 lifting,
#    6 coming forward, 7 landed); the leg's shape against its top (withers, tail point), between the two nearest of them
#  - a paw on the floor: the sheet's planted leg (of either side) whose paw is nearest where the stride has it, from landing ahead to
#    lifting behind; the place itself is Gav's (his paws are held where they land, footing), this is only the leg's shape
#  - the body, head and tail: frames 1-8 in turn (the cat's carriage while it walks; frame 1 as it sets off)
#   python3 tools/blendmap/closewalk.py
import json, math, os, re, struct, zlib
ROOT = os.path.join(os.path.dirname(__file__), '..', '..'); OUT = os.path.join(ROOT, 'reference/walk-sheet')
M = json.load(open(os.path.join(ROOT, 'reference/walk-run2/map.json')))
src = open(os.path.join(ROOT, 'cat-stretch.html')).read()
w = re.search(r"  walk: \{ label:'Walking'.*?duty:\{ f:([\d.]+), b:([\d.]+) \}", src)
lead = dict(zip(('fn', 'bf', 'ff', 'bn'), map(float, re.search(r"lead: *\{ *fn: *([\d.]+), *bf: *([\d.]+), *ff: *([\d.]+), *bn: *([\d.]+)", src[w.start():]).groups())))
du = { 'f': float(w.group(1)), 'b': float(w.group(2)) }
PH1 = float(re.search(r'const WALK_PH1 = ([\d.]+)', src).group(1)); N = int(re.search(r'WALK_N = (\d+)', src).group(1))
mod = lambda x: ((x % 1) + 1) % 1
sub = lambda a, b: [a[0] - b[0], a[1] - b[1]]; add = lambda a, b: [a[0] + b[0], a[1] + b[1]]; lerp = lambda a, b, t: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
root = lambda m, l: m['spine'][0] if l[0] == 'f' else m['spine'][2]
shape = lambda k, l: [sub(q, root(M[str(k)], l)) for q in M[str(k)][l]]   # a sheet leg against its top
# the swings: (share of the swing, frame, leg)
SWING = { 'f': [(0, 7, 'ff'), (0.3, 8, 'ff'), (0.55, 9, 'ff'), (0.8, 8, 'fn'), (1, 9, 'fn')],
          'b': [(0, 4, 'bf'), (0.3, 5, 'bf'), (0.65, 6, 'bf'), (1, 7, 'bf')] }
def swing(pr, s):
    K = SWING[pr]
    for (a, ka, la), (b, kb, lb) in zip(K, K[1:]):
        if s <= b: t = (s - a) / (b - a); return [lerp(p, q, t) for p, q in zip(shape(ka, la), shape(kb, lb))]
    return shape(K[-1][1], K[-1][2])
# the planted legs the sheet has: (paw against its top, shape), each pair's, from frames 1-11
PLANT = { pr: sorted(((M[str(k)][l][4][0] - root(M[str(k)], l)[0], k, l) for k in range(1, 12) for l in (pr + 'n', pr + 'f') if M[str(k)]['floor'] - M[str(k)][l][4][1] < 12), key=lambda x: x[0]) for pr in 'fb' }
def planted(pr, x):
    P = PLANT[pr]
    if x <= P[0][0]: return shape(P[0][1], P[0][2])
    if x >= P[-1][0]: return shape(P[-1][1], P[-1][2])
    for a, b in zip(P, P[1:]):
        if x <= b[0]: t = (x - a[0]) / ((b[0] - a[0]) or 1); return [lerp(p, q, t) for p, q in zip(shape(a[1], a[2]), shape(b[1], b[2]))]
# where a planted paw is against its top: from landing ahead to lifting behind, as the sheet's planted paws reach (its range)
REACH = { pr: (PLANT[pr][-1][0], PLANT[pr][0][0]) for pr in 'fb' }
# where each paw is, as one stride over the floor (the user: the made walk's paws were not on the floor, and the front ones hardly moved
# while the back ones went 111 px: each leg's own frame put it where that frame had it). One stride for all four, as long as the sheet's
# back paws go on the floor in a stance (their reach, over the share of the stride they are down); a paw on the floor lands ahead of its
# top by Gav's walk's share (GAITS.walk land) and goes back under him at the stride's pace; one in the air goes from where it lifted to
# where it lands, as high off the floor as the sheet's step has it then. Each leg then reaches it at the sheet's bone lengths, bent as the
# sheet's own leg is there (solved from it: FABRIK)
landS = dict(zip('fb', map(float, re.search(r"land:\{ f:([\d.]+), b:([\d.]+) \}", src[w.start():]).groups())))
STRIDE = (REACH['b'][0] - REACH['b'][1]) / du['b']
import statistics
PAWR = 0.04 * statistics.median([math.dist(M[str(k)]['spine'][0], M[str(k)]['spine'][2]) for k in list(range(1, N + 1)) + [1]])   # (the mapper's pawR: its frames 1-9, 9 being 1)
BONES = { pr: [statistics.median([math.dist(M[str(k)][l][j], M[str(k)][l][j + 1]) for k in range(1, 12) for l in (pr + 'n', pr + 'f')]) for j in range(5)] for pr in 'fb' }
def pawAt(pr, u, f):   # the paw's point against its top (u: 0 … 1 round the stride from its landing), and how high it is
    d = du[pr]; ahead = landS[pr] * STRIDE * d
    if u < d: return ahead - STRIDE * u, 0
    s = (u - d) / (1 - d); ss = s * s * (3 - 2 * s)
    K = SWING[pr]; hs = [(a, M[str(k)]['floor'] - M[str(k)][l][4][1] - PAWR) for a, k, l in K]
    h = next((h0 + (h1 - h0) * (s - a0) / (a1 - a0) for (a0, h0), (a1, h1) in zip(hs, hs[1:]) if s <= a1), hs[-1][1])
    return ahead - STRIDE * d * (1 - ss), max(0, h)   # (against his top it comes forward as far as the stance took it back)
def fabrik(P, L, target):   # the chain from P[0] to its paw (index 4) at target, the bones L, starting from P's own bends
    P = [list(q) for q in P[:5]]; root = P[0][:]
    for _ in range(60):
        P[4] = list(target)
        for j in range(3, -1, -1): d = math.dist(P[j], P[j + 1]) or 1e-6; P[j] = [P[j + 1][0] + (P[j][0] - P[j + 1][0]) * L[j] / d, P[j + 1][1] + (P[j][1] - P[j + 1][1]) * L[j] / d]
        P[0] = root[:]
        for j in range(4): d = math.dist(P[j], P[j + 1]) or 1e-6; P[j + 1] = [P[j][0] + (P[j + 1][0] - P[j][0]) * L[j] / d, P[j][1] + (P[j + 1][1] - P[j][1]) * L[j] / d]
    return P
# the body, its spine and the legs' tops (withers, tail point) where the drawing has them, as the run's mapping (the user, 2026-12-27: "set
# the spine and point 1 as in running, on the image"), never set down: each frame's legs as long as that frame's own drawn legs (its near
# and far ones, bone by bone, the longer), which reach its floor as drawn. The stride shortens till every leg on the floor reaches its paw
# at 99% of its length
SLACK = 0.99
BONESF = [{ pr: [max(math.dist(M[str(i + 1)][pr + s][j], M[str(i + 1)][pr + s][j + 1]) for s in 'nf') for j in range(5)] for pr in 'fb' } for i in range(N)]
def need(i, dy):
    c = mod(PH1 + i / N); body = M[str(1 + i)]; f = { 'spine': [[p[0], p[1] + dy] for p in body['spine']], 'tail': body['tail'], 'floor': body['floor'] }
    for l in ('fn', 'ff', 'bn', 'bf'):
        pr = l[0]; d = du[pr]; u = mod(c - (lead[l] - d))
        if u >= d: continue
        r = root(f, l); x, h = pawAt(pr, u, f)
        if math.dist(r, [r[0] + x, body['floor'] - PAWR]) > SLACK * sum(BONESF[i][pr][:4]): return False
    return True
while not all(need(i, 0) for i in range(N)): STRIDE *= 0.98
DROP = [0] * N
def lower(v, dy): return [v[0], v[1] + dy] if isinstance(v[0], (int, float)) else [lower(q, dy) for q in v]
frames, info = {}, []
for i in range(N):
    c = mod(PH1 + i / N); body = M[str(1 + i)]; f = { 'box': body['box'], 'floor': body['floor'], 'ground': body.get('ground', body['floor']) }
    for k in ('head', 'spine', 'tail', 'h'): f[k] = json.loads(json.dumps(body[k]))
    f['head'], f['spine'], f['tail'] = (lower(f[k], DROP[i]) for k in ('head', 'spine', 'tail')); f['h'] = { k: lower(v, DROP[i]) for k, v in f['h'].items() }
    note = []
    for l in ('fn', 'ff', 'bn', 'bf'):
        pr = l[0]; d = du[pr]; u = mod(c - (lead[l] - d)); r = root(f, l)
        x, h = pawAt(pr, u, f); tgt = [r[0] + x, f['floor'] - PAWR - h]
        S = planted(pr, x) if u < d else swing(pr, (u - d) / (1 - d))   # (the sheet's leg there: how it bends)
        P = fabrik([add(r, q) for q in S], BONESF[i][pr], tgt)
        toe = sub(S[5], S[4]); tl = math.hypot(*toe) or 1
        if u < d: toe = [BONESF[i][pr][4], 0]                       # (a paw on the floor lies flat on it)
        else: toe = [toe[0] * BONESF[i][pr][4] / tl, toe[1] * BONESF[i][pr][4] / tl]
        P.append(add(P[4], toe)); f[l] = [[round(v, 1) for v in q] for q in P]
        note.append(f"{l} {'down' if u < d else 'up'} x{x:+.0f} h{h:.0f}")
    frames[str(i + 1)] = f; info.append(f'{i + 1}: ' + ' '.join(note))
# frame 9: frame 1 again (the stride come round), as the walk-gav set has it
frames[str(N + 1)] = { **json.loads(json.dumps(frames['1'])), 'locked': True }
os.makedirs(OUT, exist_ok=True)
json.dump(frames, open(os.path.join(OUT, 'map.json'), 'w'), indent=1)
# a plain picture under the lines (the frames are made, no drawing has them): white, the box's size
W, H = frames['1']['box'][2], frames['1']['box'][3]
def png(w, h):
    raw = b''.join(b'\x00' + b'\xff\xff\xff' * w for _ in range(h)); ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
open(os.path.join(OUT, 'blank.png'), 'wb').write(png(W, H))
# (even: each moment's body the same as the one half a stride on, near and far swapped: set down on the sheet's near and far legs, the
# two halves' hips stood 20 units apart)
json.dump({ 'ph1': PH1, 'frames': N, 'even': [['walkK%d' % (i + 1), 'walkK%d' % (i + 1 + N // 2)] for i in range(N // 2)] }, open(os.path.join(OUT, 'stride.json'), 'w'))
print('\n'.join(info)); print('stride', round(STRIDE), 'set down', DROP, 'bones', {k: [round(v) for v in b] for k, b in BONES.items()})
