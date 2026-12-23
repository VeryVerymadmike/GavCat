# serve the project; every change made with the page's panel is written into cat-stretch.html (and index.html via build.sh)
# usage: python3 tools/edit_server.py [port]   then open http://127.0.0.1:8766/
# (port 8765 stays for the test scripts, so their settings never land in the source)
import json, os, subprocess, sys, threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse
from bake_in import bake, SRC
ROOT = os.path.dirname(SRC); LOCK = threading.Lock(); FUR = os.path.join(ROOT, 'fur', 'settings.json')
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8766

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def reply(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', len(body))
        self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        if urlparse(self.path).path.endswith('/__edit'): return self.reply(200, {'ok': True})
        super().do_GET()
    def do_POST(self):
        path = urlparse(self.path).path
        if not path.endswith('/__save'): return self.reply(404, {'error': 'not found'})
        origin = self.headers.get('Origin')
        if self.headers.get('Content-Type', '').split(';')[0] != 'application/json' or (origin and urlparse(origin).hostname not in ('127.0.0.1', 'localhost')):
            return self.reply(403, {'error': 'only the page served here can save'})
        if path == '/fur/__save': return self.save_fur()
        if path == '/reference/walk-run/__save': return self.save_walkrun()
        if path == '/reference/jump/__save': return self.save_jump()
        try:
            J = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))))
            assert isinstance(J, dict), 'settings must be an object'
            with LOCK:
                changed = bake(J)
                if changed: subprocess.run(['sh', os.path.join(ROOT, 'build.sh')], check=True)
        except Exception as e:
            print('save failed:', e); return self.reply(400, {'error': str(e)})
        if changed: print('saved → cat-stretch.html, index.html')
        self.reply(200, {'ok': True, 'changed': changed})
    # the fur page (fur/index.html): one set of the fur's values into fur/settings.json, which the cat reads
    def save_fur(self):
        try:
            J = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))))
            part, settings = J.get('part'), J.get('settings')
            assert isinstance(part, str) and part.isalpha() and isinstance(settings, dict), 'needs a part name and its settings'
            with LOCK:
                try:
                    with open(FUR) as f: allp = json.load(f)
                except FileNotFoundError: allp = {}
                allp[part] = settings
                with open(FUR + '.tmp', 'w') as f: json.dump(allp, f, indent=1)
                os.replace(FUR + '.tmp', FUR)
        except Exception as e:
            print('fur save failed:', e); return self.reply(400, {'error': str(e)})
        self.reply(200, {'ok': True})
    # the photos' mapping page (reference/mapper.html): a whole map into reference/walk-run/map.json or reference/jump/map-gav.json
    def save_map(self, out, parts):
        try:
            J = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))))
            assert isinstance(J, dict), 'the map must be an object'
            # a part the page sent without (a tab opened before it was added) is kept as the file has it
            try:
                with open(out) as f: old = json.load(f)
            except FileNotFoundError: old = {}
            for name, _ in parts:
                if name and name not in J and name in old: J[name] = old[name]
            for name, keys in parts:
                frames = J.get(name) if name else J
                assert isinstance(frames, dict), f'{name} is missing'
                for k in keys:
                    m = frames.get(k); assert isinstance(m, dict), f'photo {k} is missing'
                    for l in ('fn', 'ff', 'bn', 'bf'):
                        P = m.get(l); assert isinstance(P, list) and len(P) == 5 and all(isinstance(q, list) and len(q) == 2 and all(isinstance(v, (int, float)) for v in q) for q in P), f'photo {k}: {l} needs 5 points'
            with LOCK:
                with open(out + '.tmp', 'w') as f: json.dump(J, f, indent=1)
                os.replace(out + '.tmp', out)
        except Exception as e:
            print('map save failed:', e); return self.reply(400, {'error': str(e)})
        self.reply(200, {'ok': True})
    def save_walkrun(self):
        return self.save_map(os.path.join(ROOT, 'reference', 'walk-run', 'map.json'), [(None, [str(k) for k in range(1, 25)])])
    def save_jump(self):
        return self.save_map(os.path.join(ROOT, 'reference', 'jump', 'map-gav.json'), [('close', [f'{k:02d}' for k in range(2, 17)]), ('far', [str(k) for k in range(1, 8)]), ('scare', [str(k) for k in range(1, 8)])])

print(f'Edit mode: open http://127.0.0.1:{PORT}/  (changes are written into cat-stretch.html; Ctrl+C to stop)')
ThreadingHTTPServer(('127.0.0.1', PORT), partial(Handler, directory=ROOT)).serve_forever()
