# compose.py <compdir> <ovdir> <out.png> <title> name:photoFile,...  : photo with its skeleton | Gav held in that pose with his own skeleton
import json, sys
from PIL import Image, ImageDraw
COL = {'fn':(255,60,60),'ff':(255,160,40),'bn':(40,140,255),'bf':(40,210,200),'sp':(230,200,0),'tail':(200,90,255)}
def cr(pts, n=12):
    o=[]; P=[pts[0]]+pts+[pts[-1]]
    for i in range(1,len(P)-2):
        p0,p1,p2,p3=P[i-1],P[i],P[i+1],P[i+2]
        for k in range(n):
            t=k/n; t2=t*t; t3=t2*t
            o.append(tuple(0.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t2+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t3) for j in (0,1)))
    o.append(tuple(pts[-1])); return o
compdir, ovdir, out, title, items = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5].split(',')
P = json.load(open(compdir + '/pts.json'))
H = 300; panels = []
for it in items:
    name, ph = it.split(':')
    left = Image.open(f'{ovdir}/{ph}.png').convert('RGB'); left = left.resize((int(left.width * H / left.height), H))
    im = Image.open(f'{compdir}/{name}.png').convert('RGB'); p = P[name]
    xs = [q[0] for l in ('fn','ff','bn','bf') for q in p[l]] + [p[k][0] for k in ('H','E','W','T')]
    ys = [q[1] for l in ('fn','ff','bn','bf') for q in p[l]] + [p[k][1] for k in ('H','E','W','T')] + [p['floor']]
    x0, x1, y0, y1 = min(xs) - 60, max(xs) + 60, min(ys) - 60, max(ys) + 25
    im = Image.blend(im, Image.new('RGB', im.size, 'white'), 0.3); d = ImageDraw.Draw(im)
    d.line([(0, p['floor']), (im.width, p['floor'])], fill=(150,150,150), width=1)
    d.line(cr([p['E'], p['Tm'], p['T']]), fill=COL['tail'], width=3)
    d.line(cr([p['T'], p['M'], p['W'], p['H']]), fill=COL['sp'], width=4)
    for l in ('bf','ff','bn','fn'):
        d.line([tuple(q) for q in p[l]], fill=COL[l], width=3)
        for q in p[l]: d.ellipse([q[0]-4,q[1]-4,q[0]+4,q[1]+4], fill=COL[l], outline=(0,0,0))
    for k in ('E','Tm','T','M','W'):
        q = p[k]; d.ellipse([q[0]-4,q[1]-4,q[0]+4,q[1]+4], fill=COL['tail' if k in ('E','Tm') else 'sp'], outline=(0,0,0)); d.text((q[0]+6,q[1]-12), k, fill=(0,0,0))
    q = p['H']; d.ellipse([q[0]-24,q[1]-24,q[0]+24,q[1]+24], outline=COL['sp'], width=3)
    w, h = x1 - x0, y1 - y0; side = max(w, h * left.width / H)
    cx = (x0 + x1) / 2; crop = im.crop((int(cx - side/2), int(y1 - side * H / left.width), int(cx + side/2), int(y1)))
    right = crop.resize((left.width, H))
    pan = Image.new('RGB', (left.width * 2 + 6, H + 22), 'white'); pan.paste(left, (0, 22)); pan.paste(right, (left.width + 6, 22))
    ImageDraw.Draw(pan).text((4, 4), f'photo frame {ph.split("-")[1].lstrip("0")}  ->  Gav: {name}', fill=(0,0,0))
    panels.append(pan)
cols = 3 if len(panels) > 4 else 2; pw = max(p.width for p in panels); ph_ = max(p.height for p in panels)
rows = (len(panels) + cols - 1) // cols
S = Image.new('RGB', (cols * (pw + 10), rows * (ph_ + 10) + 30), (235,235,235)); ImageDraw.Draw(S).text((8, 8), title, fill=(0,0,0))
for k, pan in enumerate(panels): S.paste(pan, ((k % cols) * (pw + 10), 30 + (k // cols) * (ph_ + 10)))
S.save(out); print(out, S.size)
