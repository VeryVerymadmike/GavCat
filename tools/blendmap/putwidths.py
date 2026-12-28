# putwidths.py cat-stretch.html reference/walk-video/widths.json : the cat's widths (fitbody.js widths) into every shape of SHAPE_PRESET,
# so every position has the video cat's legs, haunches, body, tail and neck (a moment's own changes to them stay on top of these)
import json, re, sys
src, fit = sys.argv[1], sys.argv[2]
s = open(src).read(); W = json.load(open(fit))['widths']
i = s.index('const SHAPE_PRESET = {'); j = s.index('\n};', i)
lines = s[i:j].split('\n'); n = 0
for a, line in enumerate(lines):
    if not re.match(r'  [A-Za-z0-9]+: \{ ', line): continue
    for k, v in W.items():
        line, c = re.subn(r'([{ ,])' + k + r':-?[0-9.e]+', lambda m: f'{m.group(1)}{k}:{v}', line, count=1)
        if not c: line = re.sub(r'\s*\},?$', lambda m: f', {k}:{v}' + m.group(0), line, count=1)
    lines[a] = line; n += 1
s = s[:i] + '\n'.join(lines) + s[j:]
open(src, 'w').write(s); print('widths into', n, 'shapes:', W)
