# putcat.py [fit.json] : the 3D cat's own (lynxfit.js → reference/lynx/fit.json, its "cat": what it has that Gav hasn't, as the page's catDiff
# makes it) into cat-stretch.html's DEFAULTS block as cats["3d"], and stamps DEFAULTS.bakedAt so open pages take it. The rest of the block,
# Gav's own, stays as it is. Then ./build.sh.
import json, os, re, sys, time
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools')); from bake_in import baked_cats
SRC = os.path.join(ROOT, 'cat-stretch.html')
fit = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'reference', 'lynx', 'fit.json')
s = open(SRC).read(); cat = json.load(open(fit))['cat']
a = s.index("Object.assign(DEFAULTS, {\n"); b = s.index("\n});\n", a)
cats = baked_cats(s) or {}; cats['3d'] = cat
item = 'cats:' + json.dumps(cats, separators=(',', ':')).replace('</', '<\\/')
m = re.search(r'(?:^|[ ,])cats:', s[a:b], re.M)
if m:
    i = a + m.end() - len('cats:'); j = json.JSONDecoder().raw_decode(s, a + m.end())[1]
    s = s[:i] + item + s[j:]
else:
    i = a + len("Object.assign(DEFAULTS, {\n"); s = s[:i] + '  ' + item + ',\n' + s[i:]
s = re.sub(r'bakedAt:\d+', f'bakedAt:{int(time.time() * 1000)}', s, count=1)
open(SRC, 'w').write(s)
print('3D cat:', {g: len(v) for g, v in cat['shapes'].items()}, 'states', len(cat.get('states', {})), 'tailLength', cat.get('tailLength'))
