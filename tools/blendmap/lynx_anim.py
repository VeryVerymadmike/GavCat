# lynx_anim.py : one of the Canada lynx's clips (walk, run, trot …) frame by frame, seen from its right side as lynx_extract.py sees it standing,
# for the 3D cat's moves (the user, 2026-12-29: "use the walk animation from 3d file and apply it in 3d cat"). Writes reference/lynx/<action>.json:
#   fps, frames (the clip's, its last the first again: left out), and for each frame what stand.json has (legs, spine, head, tail) plus
#   root: where its root bone is (a clip that moves over the floor: how far), low: each paw's lowest point (for when it is on the floor)
# and its pictures in its colours, reference/lynx/<action>/NN.png (800 × 500, the same view as stand-colour.png at half size).
# Run: blender -b --factory-startup --python tools/blendmap/lynx_anim.py -- <Canada_Lynx_Hero.fbx> walk
import bpy, json, os, sys, mathutils
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
FBX = A[0] if A else os.path.expanduser('~/Downloads/canada_lynx_fbx/Models/Canada_Lynx_Hero.fbx')
ACT = A[1] if len(A) > 1 else 'walk'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'reference', 'lynx'); os.makedirs(os.path.join(OUT, ACT), exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=FBX)
sc = bpy.context.scene
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
ac = bpy.data.actions['Lynx|' + ACT]; arm.animation_data.action = ac
a, b = int(ac.frame_range[0]), int(ac.frame_range[1])
names = {g.index: g.name for g in mesh.vertex_groups}
groups = {}   # each bone's vertices (weight > 0.5)
for v in mesh.data.vertices:
  for g in v.groups:
    if g.weight > 0.5: groups.setdefault(names[g.group], []).append(v.index)
R = lambda v: [round(v.x, 4), round(v.z, 4)]
def frame():
  W = arm.matrix_world; pb = arm.pose.bones; H = lambda n: R(W @ pb[n].head)
  dg = bpy.context.evaluated_depsgraph_get(); ev = mesh.evaluated_get(dg); me = ev.to_mesh(); M = ev.matrix_world
  pts = lambda n: [M @ me.vertices[i].co for i in groups.get(n, [])]
  def tip(n):   # a paw's toe tip: its front-most vertex in its lowest fifth
    V = pts(n); lo = min(q.z for q in V); hi = max(q.z for q in V); V = [q for q in V if q.z < lo + (hi - lo) * 0.2]; return R(max(V, key=lambda q: q.x))
  hv = pts('Head'); hb = [min(q.x for q in hv), min(q.z for q in hv), max(q.x for q in hv), max(q.z for q in hv)]
  tv = pts('Tail') + pts('TailTip'); te = min(tv, key=lambda q: q.x)
  legs = {}; low = {}
  for l, s in (('fn', 'R'), ('ff', 'L'), ('bn', 'R'), ('bf', 'L')):
    if l[0] == 'f': legs[l] = [H('Shoulder.' + s), H('UpperArm.' + s), H('Forearm.' + s), H('Wrist.' + s), H('ForePaw.' + s), tip('ForePaw.' + s)]; paw = 'ForePaw.' + s
    else: legs[l] = [H('Thigh.' + s), H('Shin.' + s), H('Hock.' + s), H('HindPaw.' + s), tip('HindPaw.' + s)]; paw = 'HindPaw.' + s
    low[l] = round(min(q.z for q in pts(paw)), 4)
  o = { 'legs': legs, 'low': low, 'spine': [H('Tail'), H('Hip'), H('Spine'), H('Chest'), H('Neck')],
        'head': [round((hb[0] + hb[2]) / 2, 4), round((hb[1] + hb[3]) / 2, 4)], 'skull': H('Head'),
        'tail': [H('Tail'), H('TailTip'), R(te)], 'root': R(W @ pb['Root'].head) }
  ev.to_mesh_clear(); return o
cam = bpy.data.objects.new('SideCam', bpy.data.cameras.new('SideCam')); sc.collection.objects.link(cam)
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.4; sc.camera = cam
sc.render.resolution_x = 800; sc.render.resolution_y = 500; sc.render.film_transparent = True
sc.render.engine = 'BLENDER_WORKBENCH'; S = sc.render.image_settings; S.file_format = 'PNG'; S.color_mode = 'RGBA'
sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'TEXTURE'; sc.view_settings.view_transform = 'Standard'
tex = os.path.join(os.path.dirname(os.path.dirname(FBX)), 'Textures', 'Hero' if 'Hero' in FBX else 'Light', 'Winter_BaseColor.png')
if os.path.exists(tex):
  img = bpy.data.images.load(tex)
  for m in mesh.data.materials:
    if not m: continue
    m.use_nodes = True; nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf: nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    nt.nodes.active = t
frames = []
for f in range(a, b):   # (the last frame is the first again)
  sc.frame_set(f); fr = frame(); frames.append(fr)
  cam.location = (fr['root'][0] + 0.0433, -5, 0.40); cam.rotation_euler = (1.5708, 0, 0)   # (following its root, if it moves)
  sc.render.filepath = os.path.join(OUT, ACT, '%02d.png' % (f - a + 1)); bpy.ops.render.render(write_still=True)
res = { 'action': ACT, 'fps': sc.render.fps, 'loop': b - a, 'frames': frames }
json.dump(res, open(os.path.join(OUT, ACT + '.json'), 'w'), separators=(',', ':'))
print('LYNXANIM', ACT, len(frames), 'frames at', sc.render.fps, 'fps; root x', frames[0]['root'][0], '→', frames[-1]['root'][0])
