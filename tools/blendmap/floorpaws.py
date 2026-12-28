# floorpaws.py : the paws on the floor of the mapper's "Walk (drawn cycle)" (reference/walk-cycle/map.json, frames 3–8, one stride, a
# sixth of it apart) moved so they go back under the body evenly, as a paw standing on the floor does while the body walks on (the user,
# 2026-12-27: "fix the floor paws"; mapped by hand they went back 2, 41, 50 a frame, and forward 23 while down, so the walking cat's paws
# slid up to 155 px in two strides).
# Frame 7 (drawing 5) had its near and far legs the other way round from the rest, front and back (SWAP): swapped, every paw goes back
# while it is down and forward in the air, the near and far ones half a stride apart; as mapped they went forward while down.
# A paw is on the floor in a frame when it is less than 3 over it (its lower edge: the mapper's pawR). Each leg's frames on the floor, the
# longest run of them round the stride, ending where the paw already goes forward again (it is lifting), are where its paw stands; along them it goes back the same distance a frame, the same for all four
# legs (the body's pace, the one that fits the mapping best), from where the mapping has it on average. The paw lies on the floor, its toe
# level, and the leg is bent from the mapped one to reach it (FABRIK, from its top, each bone as long as mapped). Frames in the air are left
# as they are. Prints each paw's move.
#   python3 tools/blendmap/floorpaws.py [--dry]
import json, math, os, statistics, sys
ROOT = os.path.join(os.path.dirname(__file__), '..', '..'); FILE = os.path.join(ROOT, 'reference', 'walk-cycle', 'map.json')
M = json.load(open(FILE)); CYC = [str(k) for k in range(3, 9)]; K = len(CYC)
PAWR = 0.04 * statistics.median([math.dist(M[k]['spine'][0], M[k]['spine'][2]) for k in M])
SWAP = ['7']
for k in SWAP:
    f = M[k]
    for a, b in (('fn', 'ff'), ('bn', 'bf')): f[a], f[b] = f[b], f[a]
top = lambda f, l: f[l][0]
high = lambda f, l: f['floor'] - PAWR - max(f[l][4][1], f[l][5][1])
runs = {}
for l in ('fn', 'ff', 'bn', 'bf'):
    down = [high(M[k], l) < 3 for k in CYC]
    if all(down): runs[l] = list(range(K)); continue
    best = []
    for s in range(K):
        if down[s] and not down[(s - 1) % K]:
            r = []; j = s
            while down[j % K] and len(r) < K: r.append(j % K); j += 1
            if len(r) > len(best): best = r
    relx = lambda j: M[CYC[j]][l][4][0] - top(M[CYC[j]], l)[0]
    while len(best) > 1 and relx(best[-1]) > relx(best[-2]): best.pop()        # (going forward: lifting)
    while len(best) > 1 and relx(best[1]) > relx(best[0]): best.pop(0)          # (still coming down onto it)
    runs[l] = best
# the pace: one v for all legs, each its own start (least squares)
num = den = 0.0
for l, r in runs.items():
    if len(r) < 2: continue
    xs = [M[CYC[j]][l][4][0] - top(M[CYC[j]], l)[0] for j in r]; ks = list(range(len(r))); kb = sum(ks) / len(ks); xb = sum(xs) / len(xs)
    num += sum((k - kb) * (x - xb) for k, x in zip(ks, xs)); den += sum((k - kb) ** 2 for k in ks)
v = -num / den if den else 0
def fabrik(P, L, target):
    P = [list(q) for q in P]; root = P[0][:]
    for _ in range(80):
        P[4] = list(target)
        for j in range(3, -1, -1): d = math.dist(P[j], P[j + 1]) or 1e-6; P[j] = [P[j + 1][0] + (P[j][0] - P[j + 1][0]) * L[j] / d, P[j + 1][1] + (P[j][1] - P[j + 1][1]) * L[j] / d]
        P[0] = root[:]
        for j in range(4): d = math.dist(P[j], P[j + 1]) or 1e-6; P[j + 1] = [P[j][0] + (P[j + 1][0] - P[j][0]) * L[j] / d, P[j][1] + (P[j + 1][1] - P[j][1]) * L[j] / d]
    return P
print('pace', round(v, 1), 'a frame (a sixth of the stride)')
for l, r in runs.items():
    if not r: print(l, 'never on the floor'); continue
    xs = [M[CYC[j]][l][4][0] - top(M[CYC[j]], l)[0] for j in r]; a = statistics.mean(x + v * k for k, x in enumerate(xs))
    moves = []
    for k, j in enumerate(r):
        f = M[CYC[j]]; P = f[l]; L = [math.dist(P[i], P[i + 1]) for i in range(5)]
        want = [top(f, l)[0] + a - v * k, f['floor'] - PAWR]
        Q = fabrik(P[:5], L, want); toe = L[4] if P[5][0] >= P[4][0] else -L[4]
        Q.append([Q[4][0] + toe, Q[4][1]])
        moves.append(f'{CYC[j]}:{math.dist(P[4], Q[4]):.0f}' + ('' if math.dist(Q[4], want) < 1 else f' (reaches {math.dist(Q[4], want):.0f} short)'))
        f[l] = [[round(c, 1) for c in q] for q in Q]
    print(l, 'on the floor in frames', ' '.join(CYC[j] for j in r), '· moved', ', '.join(moves))
if '--dry' not in sys.argv:
    json.dump(M, open(FILE, 'w'), indent=1); print('written', os.path.relpath(FILE, ROOT))
