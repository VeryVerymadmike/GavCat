# writes a stand fit (fitmap.js stand → reference/<set>/standfit.json) into cat-stretch.html: its shape keys into SHAPE_PRESET's stand line,
# its tail length into DEFAULTS, and stamps DEFAULTS.bakedAt so open pages take it
import json, re, sys, time
src, fit = sys.argv[1], sys.argv[2]
s = open(src).read(); F = json.load(open(fit))
i = s.index('\n  stand: { headSize:') + 1; j = s.index('\n', i); line = s[i:j]
for k, v in F['shape'].items():
    v = round(v, 3); pat = re.compile(r'([{ ,])' + re.escape(k) + r':-?[0-9.e]+')
    line, n = pat.subn(lambda m: f'{m.group(1)}{k}:{v}', line, count=1)
    if not n: line = re.sub(r'\s*\},?$', lambda m: f', {k}:{v}' + m.group(0), line, count=1)
s = s[:i] + line + s[j:]
if 'tailLength' in F:   # (DEFAULTS' baked block, not the plain default above it)
    d = s.index('Object.assign(DEFAULTS, {'); m = re.compile(r'tailLength:[0-9.]+').search(s, d); assert m
    s = s[:m.start()] + f"tailLength:{round(F['tailLength'], 3)}" + s[m.end():]
s = re.sub(r'bakedAt:\d+', f'bakedAt:{int(time.time() * 1000)}', s, count=1)
open(src, 'w').write(s); print('stand', len(F['shape']), 'keys, tailLength', F.get('tailLength'))
