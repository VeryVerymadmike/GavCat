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
        if path == '/puppet/__save': return self.save_puppet()
        if path == '/reference/walk-run/__save': return self.save_walkrun()
        if path == '/reference/jump/__save': return self.save_jump()
        if path == '/reference/walk-run2/__save': return self.save_walkrun2()
        if path == '/reference/walk-gav/__save': return self.save_walkgav()
        if path == '/reference/walk-sheet/__save': return self.save_walksheet()
        if path == '/reference/walk-cycle/__save': return self.save_walkcycle()
        if path == '/reference/walk-video/__save': return self.save_walkvideo()
        if path == '/reference/run-video/__save': return self.save_runvideo()
        # the cat page's panel (cat-stretch.html / index.html at the top) and only it: a save meant for a page this server doesn't know
        # never lands in the source as settings (a mapper set's save to an older server wrote its map into DEFAULTS)
        if path != '/__save': return self.reply(404, {'error': 'no save here for ' + path})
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
    # the Puppet cat's positions (the cat page, PUP_POSES): one of them into puppet/poses.json
    def save_puppet(self):
        try:
            J = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))))
            name, pose = J.get('name'), J.get('pose')
            if 'move' in J: return self.save_puppet_move(name, J['move'])
            if J.get('gone') is True: return self.drop_puppet(name)
            assert isinstance(name, str) and name.isalpha() and isinstance(pose, dict), 'needs a name and its position'
            assert all(isinstance(pose.get(k), list) and len(pose[k]) == 2 for k in ('T', 'W')) and isinstance(pose.get('legs'), dict) and set(pose['legs']) == {'back', 'front', 'backFar', 'frontFar'}, 'the position is not whole'
            out = os.path.join(ROOT, 'puppet', 'poses.json')
            with LOCK:
                with open(out) as f: allp = json.load(f)
                allp[name] = pose
                with open(out + '.tmp', 'w') as f: f.write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in allp.items()) + '\n}\n')
                os.replace(out + '.tmp', out)
        except Exception as e:
            print('puppet save failed:', e); return self.reply(400, {'error': str(e)})
        self.reply(200, {'ok': True})
    # one of the user's own positions (it has a label) deleted, and the animations from and to it; never one of the cat's built-in ones
    def drop_puppet(self, name):
        posef, movef = (os.path.join(ROOT, 'puppet', n) for n in ('poses.json', 'moves.json'))
        with LOCK:
            with open(posef) as f: allp = json.load(f)
            with open(movef) as f: allm = json.load(f)
            if name in allp:
                assert allp[name].get('label'), 'only a position that was added can be deleted'
                del allp[name]
            left = {k: m for k, m in allm.items() if name not in (m.get('from'), m.get('to'))}
            if len(left) != len(allm):
                with open(movef + '.tmp', 'w') as f: json.dump(left, f, indent=1)
                os.replace(movef + '.tmp', movef)
            with open(posef + '.tmp', 'w') as f: f.write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in allp.items()) + '\n}\n')
            os.replace(posef + '.tmp', posef)
        self.reply(200, {'ok': True})
    # one of its animations (PUP.moves) into puppet/moves.json
    def save_puppet_move(self, name, move):
        assert isinstance(name, str) and name.isalpha() and isinstance(move, dict) and isinstance(move.get('frames'), list), 'needs a name and its frames'
        assert all(isinstance(f.get('pose'), dict) and isinstance(f.get('t'), (int, float)) for f in move['frames']), 'a frame is not whole'
        out = os.path.join(ROOT, 'puppet', 'moves.json')
        with LOCK:
            with open(out) as f: allm = json.load(f)
            allm[name] = move
            with open(out + '.tmp', 'w') as f: json.dump(allm, f, indent=1)
            os.replace(out + '.tmp', out)
        self.reply(200, {'ok': True})
    # the photos' mapping page (reference/mapper.html): a whole map into reference/walk-run/map.json or reference/jump/map-gav.json
    def save_map(self, out, parts, npts=5, keep=(), loop=None):   # keep: frames saved as the file has them (locked in the page); loop: (a, b), b saved as a again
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
                        P = m.get(l); assert isinstance(P, list) and len(P) == npts and all(isinstance(q, list) and len(q) == 2 and all(isinstance(v, (int, float)) for v in q) for q in P), f'photo {k}: {l} needs {npts} points'
            for k in keep:
                if k in old: J[k] = old[k]
            if loop and loop[0] in J: J[loop[1]] = { **J[loop[0]], 'locked': True }
            with LOCK:
                with open(out + '.tmp', 'w') as f: json.dump(J, f, indent=1)
                os.replace(out + '.tmp', out)
        except Exception as e:
            print('map save failed:', e); return self.reply(400, {'error': str(e)})
        self.reply(200, {'ok': True})
    def save_walkrun(self):
        return self.save_map(os.path.join(ROOT, 'reference', 'walk-run', 'map.json'), [(None, [str(k) for k in range(1, 25)])])
    def save_walkrun2(self):   # the walk into a run drawn in 30 frames (reference/walk-run2/sheet.png): legs of 6 points
        return self.save_map(os.path.join(ROOT, 'reference', 'walk-run2', 'map.json'), [(None, [str(k) for k in range(1, 31)])], 6)
    def save_walksheet(self):  # a walking stride made from the drawn sheet (tools/blendmap/closewalk.py): 9 is 1 again
        return self.save_map(os.path.join(ROOT, 'reference', 'walk-sheet', 'map.json'), [(None, [str(k) for k in range(1, 10)])], 6, loop=('1', '9'))
    def save_walkcycle(self):  # the walk cycle drawn in 5 frames (tools/blendmap/cycle2map.js): 1, the run's last, never changed; 9 is 2 (standing) again
        return self.save_map(os.path.join(ROOT, 'reference', 'walk-cycle', 'map.json'), [(None, [str(k) for k in range(1, 10)])], 6, keep=('1',), loop=('2', '9'))
    def save_walkvideo(self):  # the 3D cat's walk from the video, 18 frames at 12 a second (tools/blendmap/video2map.js): 19 is 1 again
        return self.save_map(os.path.join(ROOT, 'reference', 'walk-video', 'map.json'), [(None, [str(k) for k in range(1, 20)])], 6, loop=('1', '19'))
    def save_runvideo(self):   # the same cat's run from a video, 12 frames at 12 a second (tools/blendmap/video2map.js): 13 is 1 again
        return self.save_map(os.path.join(ROOT, 'reference', 'run-video', 'map.json'), [(None, [str(k) for k in range(1, 14)])], 6, loop=('1', '13'))
    def save_walkgav(self):    # Gav's own walk, a stride in 8 frames and 9 = 1 again (tools/blendmap/gav2map.js): 1, the run's last, and 9 are never changed
        return self.save_map(os.path.join(ROOT, 'reference', 'walk-gav', 'map.json'), [(None, [str(k) for k in range(1, 10)])], 6, keep=('1', '9'))
    def save_jump(self):
        return self.save_map(os.path.join(ROOT, 'reference', 'jump', 'map-gav.json'), [('close', [f'{k:02d}' for k in range(2, 17)]), ('far', [str(k) for k in range(1, 8)]), ('scare', [str(k) for k in range(1, 8)])])

print(f'Edit mode: open http://127.0.0.1:{PORT}/  (changes are written into cat-stretch.html; Ctrl+C to stop)')
ThreadingHTTPServer(('127.0.0.1', PORT), partial(Handler, directory=ROOT)).serve_forever()
