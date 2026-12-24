# extract.py: reads the walk and the run of a rigged cat (a .blend learnt from, not copied) frame by frame, seen from the side, into
# reference/blender/<action>.json, and renders each frame from the side (reference/blender/<action>/NN.png). Run with Blender:
#   Blender --background --factory-startup --disable-autoexec <cat.blend> --python tools/blendmap/extract.py -- <out dir>
# The model walks and runs on the spot (its hips stay put, the floor slides under it), facing -y, up +z; seen from +x (its left
# side, Gav's near legs). Points are [forward, up] in the model's units, forward = -y.
#   front legs: blade top, shoulder, elbow, wrist, knuckle (where the paw bends), toe tip
#   back legs:  hip, knee, hock, ball, toe tip
#   spine: from the tail's root to the withers; neck: withers to the skull; head: skull, jaw tip, nose tip; tail: root to tip
import bpy, json, os, sys
out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.'
arm = bpy.data.objects['Armature']; W = arm.matrix_world; pb = arm.pose.bones; sc = bpy.context.scene
def P(v): v = W @ v; return [round(-v.y, 4), round(v.z, 4)]
def head(n): return P(pb[n].head)
def tail(n): return P(pb[n].tail)
LEGS = {
  'fn': [('h', 'Shoulder_front_L'), ('h', 'Thigh_front_L'), ('h', 'Calf_Front_L'), ('h', 'Foot_front_L2'), ('t', 'Foot_front_L2'), ('t', 'Toe_Pointer_L_front')],
  'ff': [('h', 'Shoulder_front_L'), ('h', 'Thigh_front_R'), ('h', 'Calf_Front_R'), ('h', 'Foot_front_L2.002'), ('t', 'Foot_front_L2.002'), ('t', 'Toe_Pointer_L_front.002')],
  'bn': [('h', 'Thigh_Back_L'), ('h', 'Calf_back_L'), ('h', 'Foot_Back_L'), ('t', 'Foot_Back_L'), ('t', 'Toe_back_L_Pointer')],
  'bf': [('h', 'Thigh_Back_R'), ('h', 'Calf_back_R'), ('h', 'Foot_Back_R'), ('t', 'Foot_Back_R'), ('t', 'Toe_back_L_Pointer.002')],
}
SPINE = ['Spine.001', 'Spine.002', 'Spine.003', 'Spine.004']
TAIL = ['Tail'] + ['Tail.%03d' % i for i in range(1, 8)]
def frame():
  pt = lambda w, n: head(n) if w == 'h' else tail(n)
  return { 'legs': { l: [pt(w, n) for w, n in L] for l, L in LEGS.items() },
           'spine': [head('Spine')] + [tail(n) for n in SPINE],
           'neck': [head('Neck'), tail('Neck'), tail('Neck.001'), tail('Neck.002')],
           'head': [head('Head'), tail('Mouth'), tail('Nose')],
           'tail': [head('Tail')] + [tail(n) for n in TAIL] }
# a side camera, square on, for the renders
cam = bpy.data.objects.new('SideCam', bpy.data.cameras.new('SideCam')); sc.collection.objects.link(cam)
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 16.5; cam.location = (40, 1.3, 1.7); cam.rotation_euler = (1.5708, 0, 1.5708)
sc.camera = cam; sc.render.engine = 'BLENDER_WORKBENCH'; sc.render.resolution_x = 640; sc.render.resolution_y = 400; sc.render.film_transparent = True; S = sc.render.image_settings; (setattr(S, 'media_type', 'IMAGE') if hasattr(S, 'media_type') else None); S.file_format = 'PNG'
sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'SINGLE'
for o in bpy.data.objects:
  if o.type == 'MESH':
    for m in o.modifiers:
      if m.type == 'PARTICLE_SYSTEM': m.show_render = False
  if o.name in ('Plane', 'Empty', 'Camera'): o.hide_render = True
res = { 'fps': sc.render.fps, 'view': { 'cam': [-1.3, 1.7], 'scale': 16.5, 'w': 640, 'h': 400 } }
for name in ['Walk', 'run']:
  ac = bpy.data.actions[name]; arm.animation_data.action = ac
  a, b = int(ac.frame_range[0]), int(ac.frame_range[1])
  frames = []
  os.makedirs(os.path.join(out, name.lower()), exist_ok=True)
  for f in range(a, b):   # (the last frame is the first again)
    sc.frame_set(f); frames.append(frame())
    sc.render.filepath = os.path.join(out, name.lower(), '%02d.png' % (f - a + 1)); bpy.ops.render.render(write_still=True)
  res[name.lower()] = { 'frames': frames, 'loop': b - a }
json.dump(res, open(os.path.join(out, 'anim.json'), 'w'), separators=(',', ':'))
print('EXTRACTED', {k: len(v['frames']) for k, v in res.items() if isinstance(v, dict) and 'frames' in v})
