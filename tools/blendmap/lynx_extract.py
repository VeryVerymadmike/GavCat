# lynx_extract.py : the Canada lynx (a rigged FBX, learnt from, not copied) standing, seen from the side, for the 3D cat (the user,
# 2026-12-28: "create me this cat standing to see how it looks and rigged ready for animations … another cat to not break current").
# Its idle's first frame is it standing square. Writes reference/lynx/:
#   stand.json   its joints seen from its right side (Gav's near legs; it faces +x, up +z), [forward, up] in its own units (the floor 0):
#                front legs: blade top (withers), shoulder, elbow, wrist, paw, toe tip; back legs: hip, knee, hock, ball, paw, toe tip;
#                spine: tail's root, hip, middle, chest, withers; neck; head (the middle of the skull) and its box; tail: root to tip;
#                the camera's view (scale, size) so a pixel of the pictures is a place in those units
#   stand.png    its silhouette, white on black, 1600 × 1000 (videomask-free: it is the picture's alpha)
#   stand-colour.png   the same view in its colours, for looking at (and the panel's Picture behind)
# Run: blender -b --factory-startup --python tools/blendmap/lynx_extract.py -- <Canada_Lynx_Hero.fbx> [action] [frame]
import bpy, json, os, sys, mathutils
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
FBX = A[0] if A else os.path.expanduser('~/Downloads/canada_lynx_fbx/Models/Canada_Lynx_Hero.fbx')
ACT = A[1] if len(A) > 1 else 'idle'; FR = int(A[2]) if len(A) > 2 else 1
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'reference', 'lynx'); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=FBX)
sc = bpy.context.scene
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
arm.animation_data.action = bpy.data.actions['Lynx|' + ACT]; sc.frame_set(FR)
W = arm.matrix_world; pb = arm.pose.bones
P = lambda v: [round(v.x, 4), round(v.z, 4)]
H = lambda n: P(W @ pb[n].head)
# the deformed mesh: each bone's vertices (weight > 0.5), seen from the side
dg = bpy.context.evaluated_depsgraph_get(); ev = mesh.evaluated_get(dg); me = ev.to_mesh(); M = ev.matrix_world
names = {g.index: g.name for g in mesh.vertex_groups}; by = {}
for v in mesh.data.vertices:
  for g in v.groups:
    if g.weight > 0.5: by.setdefault(names[g.group], []).append(M @ me.vertices[v.index].co)
def box(n, side=None):
  V = [q for q in by.get(n, []) if side is None or (q.y < 0) == (side == 'R')]
  return [min(q.x for q in V), min(q.z for q in V), max(q.x for q in V), max(q.z for q in V)] if V else None
def tip(n, side):   # a paw's toe tip: its front-most vertex in the lowest fifth
  V = [q for q in by.get(n, []) if (q.y < 0) == (side == 'R')]; lo = min(q.z for q in V); hi = max(q.z for q in V)
  V = [q for q in V if q.z < lo + (hi - lo) * 0.2]; q = max(V, key=lambda q: q.x); return [round(q.x, 4), round(q.z, 4)]
def mid(b): return [round((b[0] + b[2]) / 2, 4), round((b[1] + b[3]) / 2, 4)]
legs = {}
for l, s in (('fn', 'R'), ('ff', 'L'), ('bn', 'R'), ('bf', 'L')):
  if l[0] == 'f':
    legs[l] = [H('Shoulder.' + s), H('UpperArm.' + s), H('Forearm.' + s), H('Wrist.' + s), H('ForePaw.' + s), tip('ForePaw.' + s, s)]
  else:
    legs[l] = [H('Thigh.' + s), H('Shin.' + s), H('Hock.' + s), H('HindPaw.' + s), tip('HindPaw.' + s, s)]
hb = box('Head')
tailV = by.get('Tail', []) + by.get('TailTip', [])
tend = min(tailV, key=lambda q: q.x)   # the tail's end: its hindmost vertex
res = {
  'source': os.path.basename(FBX), 'action': ACT, 'frame': FR,
  'legs': legs,
  'spine': [H('Tail'), H('Hip'), H('Spine'), H('Chest'), H('Neck')],
  'head': mid(hb), 'headBox': [round(v, 4) for v in hb], 'skull': H('Head'), 'eye': H('Eye.R'), 'ear': H('Ear.R'),
  'tail': [H('Tail'), H('TailTip'), [round(tend.x, 4), round(tend.z, 4)]], 'tailBox': [round(v, 4) for v in [min(q.x for q in tailV), min(q.z for q in tailV), max(q.x for q in tailV), max(q.z for q in tailV)]],
  'boxes': {n: [round(v, 4) for v in box(n, 'R' if n.endswith('.R') else 'L' if n.endswith('.L') else None)] for n in by if box(n)},
}
ev.to_mesh_clear()
# the side camera: orthographic, square on from its right (-y), the floor at the picture's VIEW['floor'] row
bb = [M @ mathutils.Vector(c) for c in mesh.bound_box]; x0 = min(q.x for q in bb); x1 = max(q.x for q in bb); z1 = max(q.z for q in bb)
Wpx, Hpx, scale = 1600, 1000, 1.4   # (1.4 units across the picture: 1143 px a unit)
cx, cz = (x0 + x1) / 2, 0.40
cam = bpy.data.objects.new('SideCam', bpy.data.cameras.new('SideCam')); sc.collection.objects.link(cam)
cam.data.type = 'ORTHO'; cam.data.ortho_scale = scale; cam.location = (cx, -5, cz); cam.rotation_euler = (1.5708, 0, 0)
sc.camera = cam; sc.render.resolution_x = Wpx; sc.render.resolution_y = Hpx; sc.render.film_transparent = True
sc.render.engine = 'BLENDER_WORKBENCH'; S = sc.render.image_settings; S.file_format = 'PNG'; S.color_mode = 'RGBA'
ppu = Wpx / scale
res['view'] = { 'w': Wpx, 'h': Hpx, 'ppu': ppu, 'cx': cx, 'cz': cz }   # a place [x, z] is pixel [(x - cx) * ppu + w / 2, h / 2 - (z - cz) * ppu]
sh = sc.display.shading; sh.light = 'FLAT'; sh.color_type = 'SINGLE'; sh.single_color = (1, 1, 1); sc.view_settings.view_transform = 'Standard'
sc.render.filepath = os.path.join(OUT, 'stand.png'); bpy.ops.render.render(write_still=True)
# in its colours: the base colour texture, lit
sh.light = 'STUDIO'; sh.color_type = 'TEXTURE'
tex = os.path.join(os.path.dirname(os.path.dirname(FBX)), 'Textures', 'Hero' if 'Hero' in FBX else 'Light', 'Winter_BaseColor.png')
if os.path.exists(tex):
  img = bpy.data.images.load(tex)
  for m in mesh.data.materials:
    if not m: continue
    m.use_nodes = True; nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf: nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    nt.nodes.active = t
sc.render.filepath = os.path.join(OUT, 'stand-colour.png'); bpy.ops.render.render(write_still=True)
json.dump(res, open(os.path.join(OUT, 'stand.json'), 'w'), indent=1)
print('LYNX', json.dumps({k: res[k] for k in ('legs', 'spine', 'head', 'tail', 'view')}))
