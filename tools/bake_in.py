# bake settings into cat-stretch.html as built-in defaults
# from a settings.json (Copy settings): python3 tools/bake_in.py settings.json; tools/edit_server.py calls bake() on every change
import json, os, re, sys, time
SRC = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cat-stretch.html'))
OBS = {'browColor','brows','savedAt','shapes','eyeLooks'}
LEG_KEY = re.compile(r'[fb][nf]([0-467][xy]|4a)|b[nf]5a|(t[1-5]|tail[1-3])[xy]|headRot|cat[XY]|mask[1-8][xyr]|stain\d+[xyrb]|muzzle[XY]|stp\d+[xy]|stp[56]p\d[xyw]|eyeShift')   # dragged points: legs (fn1x … bf4y, back legs' bn5a), tail (t1x … t5y), head tilt, whole cat, face stain dots (and their blend) and nose
def num(v):
    if isinstance(v,float): v=round(v,4); return '%g' % v
    return json.dumps(v).replace('</', '<\\/')
def ident(k):
    assert re.fullmatch(r'[A-Za-z_]\w*', k), 'bad key %r' % k
    return k
def P(pts): return 'eyeB(' + ', '.join(','.join(num(v) for v in q) for q in pts) + ')'   # an eye's 4 points: x, y and its two handles
def baked_cats(s):
    """the cats value in the file's DEFAULTS block, or None"""
    a=s.index("Object.assign(DEFAULTS, {\n"); b=s.index("\n});\n", a); m=re.search(r'(?:^|[ ,])cats:', s[a:b], re.M)
    return json.JSONDecoder().raw_decode(s, a+m.end())[0] if m else None
def bake(J, f=SRC):
    """write J into f; returns True when the file changed"""
    old=open(f).read(); s=old
    top={ident(k):v for k,v in J.items() if k not in OBS}
    top['bakedAt']=J.get('savedAt') or int(time.time()*1000)   # a browser's own values from before this are set aside (see the page's setAside)
    if 'cats' not in top:   # the 3D cat's own (see CAT_OWN in the page): a page from before it, or one that never had it, keeps the one in the file
        c=baked_cats(s)
        if c is not None: top['cats']=c
    items=[f"{k}:{num(v)}" for k,v in top.items()]; lines=[]; cur='  '
    for it in items:
        if len(cur)+len(it)>112: lines.append(cur.rstrip()); cur='  '
        cur+=it+', '
    lines.append(cur.rstrip().rstrip(','))
    a=s.index("Object.assign(DEFAULTS, {\n"); b=s.index("\n});\n", a)
    s=s[:a]+"Object.assign(DEFAULTS, {\n"+'\n'.join(lines)+s[b:]
    if 'shapes' in J:
        keep=lambda k,v: not k.startswith('brow') and not (LEG_KEY.fullmatch(k) and v==0)   # unmoved leg points are left out
        sh='\n'.join(f"  {ident(g)}: "+'{ '+', '.join(f"{ident(k)}:{num(v)}" for k,v in d.items() if keep(k,v))+' },' for g,d in J['shapes'].items())
        a=s.index("const SHAPE_PRESET = {\n"); b=s.index("\n};\n", a)
        s=s[:a]+"const SHAPE_PRESET = {\n"+sh+s[b:]
    for lid,d in (J.get('eyeLooks') or {}).items():
        e=d['eyes']
        if any(len(q.get('pts') or [])!=4 or any(len(a)!=6 for a in q['pts']) for q in e): continue   # eyes from before they had 4 points (an old tab): left out
        sw=lambda x: '['+', '.join(num(v) for v in x['sw'])+']' if x.get('sw') and any(v!=1 for v in x['sw']) else 'null'   # the stroke's thickness at each dot (null: 1 at every dot)
        br=lambda x: '['+', '.join(num(v) for v in x['brow'])+']' if x.get('brow') else 'null'   # where its eyebrow dab sits (null: from the top dot)
        def call(f, a, dflt):   # leave out trailing arguments that are their defaults
            while len(a)>len(dflt)-sum(x is not None for x in dflt) and a[-1]==dflt[len(a)-1]: a.pop()
            return f+'('+', '.join(a)+')'
        if d.get('sep') and len(e)>1:
            new=call('two', [P(e[0]['pts']), P(e[1]['pts']), num(e[0]['pr']), num(e[1]['pr']), sw(e[0]), sw(e[1]), br(e[0]), br(e[1])], [None, None, '1', '1', 'null', 'null', 'null', 'null'])
        else:
            new=call('one', [P(e[0]['pts']), num(e[0]['pr']), sw(e[0]), br(e[0])], [None, '1', 'null', 'null'])
        m=re.search(r"\['%s',\s+'[^']*',\s+[\d.]+,\s+\w+,\s+[^,]+,\s+(one\(.*?\)|two\(.*?\)), (mo\(|\(\) =>|t =>)" % ident(lid), s)
        if not m: continue   # an emotion that is no longer there
        s=s[:m.start(1)]+new+s[m.end(1):]
    if s==old: return False
    # written beside it and swapped in, as fur/settings.json is: a save cut short never leaves half a source
    with open(f+'.tmp','w') as t: t.write(s); t.flush(); os.fsync(t.fileno())
    os.replace(f+'.tmp', f); return True

if __name__ == '__main__':
    print('cat-stretch.html updated' if bake(json.load(open(sys.argv[1]))) else 'no change')
