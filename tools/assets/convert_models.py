"""Shrink the Khronos sample furniture for the game. usage: convert_models.py <glTF-Sample-Assets/Models> <out>"""
import bpy, sys, os
SRC, OUT = sys.argv[1:3]
JOBS = {'GlamVelvetSofa': (1024, .5), 'SheenWoodLeatherSofa': (1024, .3), 'ChairDamaskPurplegold': (512, .6), 'SheenChair': (512, .5), 'DiffuseTransmissionPlant': (512, .5), 'AntiqueCamera': (512, .4)}
for n, (sz, dec) in JOBS.items():
    p = f'{SRC}/{n}/glTF-Binary/{n}.glb'
    if not os.path.exists(p): print('skip', n); continue
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=p)
    for im in bpy.data.images:
        if im.size[0] > sz: im.scale(sz, max(4, int(sz * im.size[1] / im.size[0])))
    tris = 0; lo = [1e9] * 3; hi = [-1e9] * 3
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        bpy.context.view_layer.objects.active = o; n0 = len(o.data.polygons)
        if n0 > 6000: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = max(dec, 6000 / n0 * .8); bpy.ops.object.modifier_apply(modifier='d')
        tris += len(o.data.polygons)
        for c in o.bound_box:
            w = o.matrix_world @ __import__('mathutils').Vector(c); lo = [min(a, b) for a, b in zip(lo, w)]; hi = [max(a, b) for a, b in zip(hi, w)]
    for o in list(bpy.data.objects):
        if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
    out = f'{OUT}/{n}.glb'; bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_animations=False, export_yup=True)
    print(n, 'tris', tris, 'lo', [round(x, 2) for x in lo], 'hi', [round(x, 2) for x in hi], os.path.getsize(out) // 1024, 'KB')
