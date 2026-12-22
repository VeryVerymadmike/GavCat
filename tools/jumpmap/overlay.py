import json, sys
from PIL import Image, ImageDraw
M = json.load(open(sys.argv[1])); src = sys.argv[2]; out = sys.argv[3]
COL = {'fn':(255,60,60),'ff':(255,160,40),'bn':(40,140,255),'bf':(40,210,200),'sp':(255,230,0),'tail':(200,90,255)}
def cr(pts, n=12):
    o=[]; P=[pts[0]]+pts+[pts[-1]]
    for i in range(1,len(P)-2):
        p0,p1,p2,p3=P[i-1],P[i],P[i+1],P[i+2]
        for k in range(n):
            t=k/n; t2=t*t; t3=t2*t
            o.append(tuple(0.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t2+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t3) for j in (0,1)))
    o.append(tuple(pts[-1])); return o
def draw(img, f, sc):
    im = img.convert('RGB').resize((int(img.width*sc), int(img.height*sc)), Image.LANCZOS)
    im = Image.blend(im, Image.new('RGB', im.size, 'white'), 0.35); d = ImageDraw.Draw(im)
    S = lambda q: (q[0]*sc, q[1]*sc); w = max(2, int(sc*1.2)); r = max(3, int(sc*1.6))
    if 'floor' in f: d.line([(0, f['floor']*sc), (im.width, f['floor']*sc)], fill=(120,120,120), width=1)
    d.line([S(q) for q in cr([f['E'], f['Tm'], f['T']])], fill=COL['tail'], width=w)
    d.line([S(q) for q in cr([f['T'], f['M'], f['W'], f['H']])], fill=COL['sp'], width=w+1)
    for l in ('bf','ff','bn','fn'):
        d.line([S(q) for q in f[l]], fill=COL[l], width=w)
        for q in f[l]: x,y=S(q); d.ellipse([x-r,y-r,x+r,y+r], fill=COL[l], outline=(0,0,0))
    for k in ('E','Tm','T','M','W'):
        x,y=S(f[k]); d.ellipse([x-r,y-r,x+r,y+r], fill=COL['tail' if k in ('E','Tm') else 'sp'], outline=(0,0,0)); d.text((x+r+1,y-r-9), k, fill=(0,0,0))
    x,y=S(f['H']); R=10*sc; d.ellipse([x-R,y-R,x+R,y+R], outline=COL['sp'], width=w); d.text((x-3,y-5),'H',fill=(0,0,0))
    return im
set_, key, sc = sys.argv[4], sys.argv[5], float(sys.argv[6])
draw(Image.open(src), M[set_][key], sc).save(out)
