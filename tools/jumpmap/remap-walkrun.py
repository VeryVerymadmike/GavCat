# remap-walkrun.py <old map.json> <new map.json> (run once, on the four-point map in git before 2026-12-22): Gav's skeleton numbering on the walk-run photos (the user's marks on photo 1, 2026-12-22):
# front legs 1 withers (top of the shoulder blade) 2 shoulder 3 elbow 4 wrist 5 paw tip; back legs 1 hip (high, by the spine)
# 2 knee (forward) 3 hock 4 ball of the foot 5 toe tip. Hock, ball (and toe where it is clear) read off each photo; the knee
# worked out from hip and hock with the photo cat's thigh and shin (measured on the user's marks: 36 and 46.5 px at photo 1's size)
import json, math, sys
old = json.load(open(sys.argv[1]))
H = {  # frame: { leg: (hock, ball, toe or None) }
 1: {'bn': ((66,160),(66,181),(74,183)), 'bf': ((117.6,166.4),(135.2,186),(144.3,185.2))},
 2: {'bn': ((74,160),(67,181),None), 'bf': ((120,165),(131,183),None)},
 3: {'bn': ((75.7,148),(60.7,164.3),(57.3,167)), 'bf': ((112.7,157.7),(108.7,167.7),(107.3,171))},
 4: {'bn': ((70,157.7),(62,182),None), 'bf': ((112,164.7),(120,189.3),None)},
 5: {'bn': ((93.7,161.7),(80.7,182.7),None), 'bf': ((110.7,164.7),(117.7,189),None)},
 6: {'bn': ((105,151.7),(115,161.7),None), 'bf': ((118,164.7),(122,189.3),None)},
 7: {'bn': ((140.7,154.7),(145.7,169.3),None), 'bf': ((115.7,161.7),(125.7,181.7),None)},
 8: {'bn': ((150,167.7),(160,177.7),None), 'bf': ((115,174.7),(135,183),None)},
 9: {'bn': ((150.7,171.7),(163.7,183.7),None), 'bf': ((110.7,179.7),(120.7,191.3),None)},
 10: {'bn': ((140,179.7),(150,182.7),None), 'bf': ((100,174.7),(115,187.7),None)},
 11: {'bn': ((70.7,171.7),(78.7,187.7),None), 'bf': ((102.7,179.7),(110.7,185.7),None)},
 12: {'bn': ((72,167.7),(75,187.7),None), 'bf': ((90,179.7),(105,182.7),None)},
 13: {'bn': ((45.7,169.7),(32.3,185.7),None), 'bf': ((55.7,174.7),(58.7,183.7),None)},
 14: {'bn': ((45,154.7),(25,179.7),None), 'bf': ((50,159.7),(32,179.7),None)},
 15: {'bn': ((58.7,149.7),(52.3,167.7),None), 'bf': ((65.7,151),(62.7,169.7),None)},
 16: {'bn': ((115,169.7),(130,177.7),None), 'bf': ((110,167.7),(122,176),None)},
 17: {'bn': ((140.7,174.7),(166.7,179.7),None), 'bf': ((132.7,171.7),(135.7,179.7),None)},
 18: {'bn': ((135,171.7),(157,178.6),(165.1,181.1)), 'bf': ((130,174.7),(140,177.7),None)},
 19: {'bn': ((95.7,159.7),(117.1,168),(125,171)), 'bf': ((80.7,151.7),(85.7,159.7),None)},
 20: {'bn': ((65,157.7),(80,177.7),None), 'bf': ((60,159.7),(65,177.7),None)},
 21: {'bn': ((45.7,154.7),(30.7,179.7),None), 'bf': ((50.7,154.7),(45.7,179.7),None)},
 22: {'bn': ((39.7,140.2),(25.3,158.1),(20,164.7)), 'bf': ((43.3,146),(36.7,153),None)},
 23: {'bn': ((73.3,136),(66,147.7),None), 'bf': ((75,137),(70,147),None)},
 24: {'bn': ((106.7,147.7),(116,162.7),(120,167.7)), 'bf': ((105,144.3),(112.7,157.7),None)},
}
sub = lambda a, b: (a[0]-b[0], a[1]-b[1]); add = lambda a, b: (a[0]+b[0], a[1]+b[1]); mul = lambda a, k: (a[0]*k, a[1]*k)
L = lambda a: math.hypot(*a); U = lambda a: mul(a, 1/(L(a) or 1)); R = lambda q: [round(q[0], 1), round(q[1], 1)]
new = {'_': "Muybridge cat, walk (1-6), speeding up (7-12), light run (13-24). Points in the frame's pixels. Gav's skeleton as numbered "
            "on it (the user's marks on photo 1, 2026-12-22): spine head, withers, middle, tail point; tail point, middle, tip. Front legs "
            "fn / ff: 1 withers (top of the shoulder blade), 2 shoulder, 3 elbow, 4 wrist, 5 paw tip. Back legs bn / bf: 1 hip (high, by "
            "the spine), 2 knee (forward), 3 hock, 4 ball of the foot, 5 toe tip. Which leg is near cannot be told in the photos. "
            "floor: the floor line"}
for k in [k for k in old if not k.isdigit() and k != '_']: new[k] = old[k]
for k in sorted((k for k in old if k.isdigit()), key=int):
    f = old[k]; n = int(k); T, M, W = f['spine'][2], f['spine'][1], f['spine'][0]
    s = L(sub(W, T)) / 108.2                      # this photo's size against photo 1's
    u = U(sub(M, T)); dn = (-u[1], u[0])          # along the back from the tail point, and down across it
    hip = add(add(T, mul(u, 11.4 * s)), mul(dn, 7.8 * s))
    uw = U(sub(W, M)); dw = (-uw[1], uw[0])
    top = add(add(W, mul(uw, 10.6 * s)), mul(dw, 6.8 * s))
    floor = max([f[l][3][1] for l in ('fn', 'ff')] + [H[n][l][1][1] for l in ('bn', 'bf')])
    g = {'head': f['head'], 'nose': f['nose'], 'spine': f['spine'], 'tail': f['tail'], 'floor': round(floor, 1)}
    for l in ('fn', 'ff'): g[l] = [R(top)] + [R(q) for q in f[l]]
    for l in ('bn', 'bf'):
        hock, ball, toe = H[n][l]; A, B = 36 * s, 46.5 * s; d = sub(hock, hip); D = min(L(d), A + B - 0.01); e = U(d)
        a = (A*A - B*B + D*D) / (2*D); h = math.sqrt(max(0, A*A - a*a)); p = (-e[1], e[0]); p = p if p[0] > 0 else (e[1], -e[0])
        knee = add(add(hip, mul(e, a)), mul(p, h))
        if toe is None: toe = add(ball, (8.5 * s, 1)) if ball[1] >= floor - 4 else add(ball, mul(U(sub(ball, hock)), 8.5 * s))
        g[l] = [R(hip), R(knee), R(hock), R(ball), R(toe)]
    new[k] = g
json.dump(new, open(sys.argv[2], 'w'), indent=1)
print(json.dumps(new['1']))
