"""Convert Microsoft Rocketbox avatars (MIT) to game-ready GLB files with Blender (bpy).
usage: python3 convert_characters.py <rocketbox_root> <out_dir> <tmp_dir> [id ...]"""
import bpy, sys, os, glob
import numpy as np
from PIL import Image

SRC, OUT, TMP = sys.argv[1:4]
CAST = {
    'alex':    'Adults/Male_Adult_07',
    'amelia':  'Adults/Female_Adult_07',
    'eleanor': 'Professions/Business_Female_03',
    'daniel':  'Adults/Male_Adult_02',
    'arthur':  'Adults/Male_Adult_03',
    'marcus':  'Professions/Security_Male_01',
    'evelyn':  'Professions/Construction_Female_01',
    'clara':   'Professions/Business_Female_02',
    'helen':   'Professions/Medical_Female_02',
    'thomas':  'Adults/Male_Adult_13',
}
KEYS = {
    'AA_VI_01_PP': 'PP', 'AA_VI_02_FF': 'FF', 'AA_VI_04_DD': 'DD', 'AA_VI_06_CH': 'CH', 'AA_VI_07_SS': 'SS',
    'AA_VI_10_aa': 'aa', 'AA_VI_11_E': 'E', 'AA_VI_12_I': 'I', 'AA_VI_13_O': 'O', 'AA_VI_14_U': 'U',
    'AK_09_EyeBlinkLeft': 'blinkL', 'AK_10_EyeBlinkRight': 'blinkR', 'AK_03_BrowInnerUp': 'browUp',
    'AK_01_BrowDownLeft': 'browDownL', 'AK_02_BrowDownRight': 'browDownR',
    'AK_44_MouthSmileLeft': 'smileL', 'AK_45_MouthSmileRight': 'smileR', 'AK_30_MouthFrownLeft': 'frownL', 'AK_31_MouthFrownRight': 'frownR',
}
DROP_MATS = ('stetoskop',)
want = sys.argv[4:] or list(CAST)

def tex(folder, prefix, kind, size, mode):
    """TGA -> resized JPEG/PNG; kind: color/normal/specular."""
    p = os.path.join(folder, f'{prefix}_{kind}.tga')
    if not os.path.exists(p): return None
    im = Image.open(p)
    has_a = im.mode == 'RGBA' and mode == 'alpha'
    im = im.convert('RGBA' if has_a else 'RGB')
    if im.width > size: im = im.resize((size, int(size * im.height / im.width)), Image.LANCZOS)
    if kind == 'specular':
        s = np.asarray(im.convert('L')).astype(np.float32) / 255
        r = np.clip(0.86 - 0.62 * s, 0.24, 1.0)
        a = np.zeros((*r.shape, 3), np.uint8); a[..., 0] = 255; a[..., 1] = (r * 255).astype(np.uint8)
        im = Image.fromarray(a)
    out = os.path.join(TMP, f'{prefix}_{kind}.' + ('png' if has_a else 'jpg'))
    im.save(out, **({} if has_a else dict(quality=88 if kind != 'normal' else 92)))
    return out

def material(m, folder):
    prefix = m.name.split('.')[0]
    alpha = 'opacity' in prefix
    big = 'head' in prefix or 'body' in prefix or alpha
    size = 1024 if big else 512
    col = tex(folder, prefix, 'color', size, 'alpha'); nor = tex(folder, prefix, 'normal', size, 'rgb'); spe = tex(folder, prefix, 'specular', size // 2, 'rgb')
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0], o.inputs[0])
    b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = 0.6 if 'head' in prefix else 0.75
    def img(path, cs):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(path); n.image.colorspace_settings.name = cs; return n
    if col:
        n = img(col, 'sRGB'); nt.links.new(n.outputs['Color'], b.inputs['Base Color'])
        if alpha: nt.links.new(n.outputs['Alpha'], b.inputs['Alpha'])
    if nor:
        n = img(nor, 'Non-Color'); k = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs['Color'], k.inputs['Color']); nt.links.new(k.outputs[0], b.inputs['Normal'])
    if spe:
        n = img(spe, 'Non-Color'); s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(n.outputs['Color'], s.inputs[0]); nt.links.new(s.outputs['Green'], b.inputs['Roughness'])
    if alpha: m.blend_method = 'HASHED'
    print('   mat', prefix, 'col' if col else '-', 'nor' if nor else '-', 'spec' if spe else '-')

for cid in want:
    d = os.path.join(SRC, 'Assets/Avatars', CAST[cid])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=glob.glob(d + '/Export/*_facial.fbx')[0], use_anim=False)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    print(cid, [(o.name, len(o.data.polygons), [m.name for m in o.data.materials]) for o in meshes])
    body = max(meshes, key=lambda o: len(o.data.polygons))
    for o in meshes:
        if o is not body: bpy.data.objects.remove(o)
    # drop unwanted materials' faces
    drop = [i for i, m in enumerate(body.data.materials) if any(k in m.name for k in DROP_MATS)]
    bpy.context.view_layer.objects.active = body; body.select_set(True)
    if drop:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
        for p in body.data.polygons: p.select = p.material_index in drop
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT')
        for i in sorted(drop, reverse=True): body.data.materials.pop(index=i)
    sk = body.data.shape_keys
    for k in list(sk.key_blocks)[1:]:
        if k.name in KEYS: k.name = KEYS[k.name]; k.value = 0
        else: body.shape_key_remove(k)
    for m in body.data.materials: material(m, d + '/Textures')
    body.name = body.data.name = 'Body'
    # LOD1: decimated, no morphs
    lod = body.copy(); lod.data = body.data.copy(); lod.name = lod.data.name = 'BodyLOD'
    bpy.context.collection.objects.link(lod)
    lod.shape_key_clear() if hasattr(lod, 'shape_key_clear') else None
    if lod.data.shape_keys:
        bpy.context.view_layer.objects.active = lod
        for k in list(lod.data.shape_keys.key_blocks)[::-1]: lod.shape_key_remove(k)
    md = lod.modifiers.new('dec', 'DECIMATE'); md.ratio = 0.38
    bpy.ops.object.select_all(action='DESELECT'); lod.select_set(True); bpy.context.view_layer.objects.active = lod
    with bpy.context.temp_override(object=lod, active_object=lod): bpy.ops.object.modifier_move_to_index(modifier='dec', index=0); bpy.ops.object.modifier_apply(modifier='dec')
    print('   tris', len(body.data.polygons), 'lod', len(lod.data.polygons), 'keys', len(body.data.shape_keys.key_blocks) - 1)
    arm.name = 'Rig'
    bpy.ops.object.select_all(action='SELECT')
    out = os.path.join(OUT, cid + '.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=False, export_morph=True, export_morph_normal=False, export_skins=True,
        export_all_influences=False, export_image_format='AUTO', export_yup=True, export_def_bones=False, export_apply=False, export_tangents=False)
    print('   ->', out, os.path.getsize(out) // 1024, 'KB')
