import json, re, sys
src, fit = sys.argv[1], sys.argv[2]
s = open(src).read(); F = json.load(open(fit))['out']
i = s.index('\n  states:{"') + 1; j = s.index('\n', i); line = s[i:j]
m = re.fullmatch(r'  states:(\{.*\}),?', line); assert m, line[:80]
st = json.loads(m.group(1))
for k, v in F.items(): st[k] = {a: round(b, 3) for a, b in v.items() if abs(b) > 1e-3}
new = '  states:' + json.dumps(st, separators=(', ', ': ')) + (',' if line.endswith(',') else '')
s = s[:i] + new + s[j:]; open(src, 'w').write(s); print('states', len(st))
