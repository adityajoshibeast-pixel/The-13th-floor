"""Pack Rocketbox FBX motion clips (MIT) into two compact files (one per skeleton).
Format: <name>.json header + <name>.bin (int16 quaternions, float32 hip positions)."""
import bpy, sys, os, json, struct
import numpy as np
SRC, OUT, TMP = sys.argv[1:4]
A = SRC + '/Assets/Animations/all_animations_max_motextr_'
CLIPS = {  # name: (file, folder, fps, max seconds)
    'idle': ('idle_neutral_01', 'static', 12, 9), 'idle2': ('idle_neutral_03', 'static', 12, 9), 'breathe': ('idle_breathe_01', 'static', 12, 8),
    'look': ('idle_look_around_01', 'static', 12, 8), 'nervous': ('idle_nervous_01', 'static', 12, 8), 'wait': ('idle_waiting_01', 'static', 12, 9),
    'walk': ('walk_neutral_01', 'xy', 30, 3), 'walkSlow': ('walk_slow_01', 'xy', 30, 3), 'run': ('run_neutral_01', 'xy', 30, 2), 'crouch': ('crouch_idle', 'static', 12, 5),
    'talk1': ('gestic_talk_neutral_01', 'static', 15, 8), 'talk2': ('gestic_talk_neutral_02', 'static', 15, 8), 'talk3': ('gestic_talk_relaxed_01', 'static', 15, 8),
    'talkNervous': ('gestic_talk_nervous_01', 'static', 15, 8), 'talkSad': ('gestic_talk_sad_01', 'static', 15, 8), 'listen': ('gestic_listen_neutral_01', 'static', 12, 8),
    'nod': ('gestic_listen_accept_01', 'static', 15, 5), 'think': ('gestic_thoughtful_01', 'static', 12, 7), 'present': ('gestic_presentation_left_01', 'static', 15, 6),
    'sit': ('sit_chair_idle_neutral_01', 'static', 12, 9), 'sitBreathe': ('sit_chair_breathe_01', 'static', 12, 7), 'sitThink': ('sit_chair_gestic_thoughtful', 'static', 12, 7),
    'desk': ('sit_table_idle_neutral_01', 'static', 12, 9), 'deskLook': ('sit_table_idle_look_around', 'static', 12, 8), 'deskThink': ('sit_table_gestic_thoughtful', 'static', 12, 7),
    'docs': ('documents_idle', 'static', 12, 9), 'docsCheck': ('documents_check', 'static', 12, 8), 'work': ('work_mid', 'static', 15, 9), 'workTable': ('work_table', 'static', 15, 9),
    'door': ('try_door_inwards', 'static', 20, 4), 'wave': ('wave_01', 'static', 20, 4), 'listenDoor': ('listen_door', 'static', 12, 6),
}
SKIP = ('Eye', 'Jaw', 'Lip', 'Mouth', 'Masseter', 'Caninus', 'Cheek', 'Eyebrow', 'Nose', 'Tongue')
def read_glb(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); return j, b[20 + n + 8:]
def acc(j, d, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5122: np.int16, 5120: np.int8}[a['componentType']]
    c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    r = np.frombuffer(d, t, a['count'] * c, o).astype(np.float32)
    if a.get('normalized'): r = r / {np.int16: 32767, np.uint16: 65535, np.int8: 127, np.uint8: 255}[t]
    return r.reshape(-1, c)
for g in ('m', 'f'):
    head = {'clips': {}, 'bones': None}; blob = bytearray(); bones = None
    for name, (file, folder, fps, mx) in CLIPS.items():
        bpy.ops.wm.read_factory_settings(use_empty=True)
        p = f'{A}{folder}/{g}_{file}.max.fbx'
        if not os.path.exists(p): print('missing', p); continue
        bpy.ops.import_scene.fbx(filepath=p)
        sc = bpy.context.scene
        for o in list(bpy.data.objects):
            if o.type != 'ARMATURE': bpy.data.objects.remove(o)
        arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); arm.name = 'Rig'
        act = bpy.data.actions[0]; f0, f1 = act.frame_range; sfps = sc.render.fps / sc.render.fps_base
        f1 = min(f1, f0 + mx * sfps); sc.frame_start = int(round(f0)); sc.frame_end = int(round(f1))
        t = f'{TMP}/{g}_{name}.glb'
        bpy.ops.export_scene.gltf(filepath=t, export_format='GLB', export_animations=True, export_force_sampling=True, export_frame_range=True, export_frame_step=1,
            export_optimize_animation_size=False, export_anim_slide_to_zero=True, export_yup=True, export_skins=True, export_morph=False)
        j, d = read_glb(t); an = j['animations'][0]
        dur = max(acc(j, d, s['input'])[-1, 0] for s in an['samplers'])
        n = max(2, int(round(dur * fps)) + 1); ts = np.linspace(0, dur, n)
        tr = {}
        for c in an['channels']:
            nm = j['nodes'][c['target']['node']]['name']; s = an['samplers'][c['sampler']]; tr[(nm, c['target']['path'])] = (acc(j, d, s['input'])[:, 0], acc(j, d, s['output']))
        if bones is None:
            bones = sorted({k[0] for k in tr if k[1] == 'rotation' and k[0].startswith('Bip01') and not any(s in k[0] for s in SKIP)}); bones = [b for b in bones if not b.endswith('Nub')] + ['Rig']; head['bones'] = bones
        Q = np.zeros((n, len(bones), 4), np.float32); Q[..., 3] = 1
        for i, b in enumerate(bones):
            if (b, 'rotation') not in tr: continue
            tt, q = tr[(b, 'rotation')]; q = q.copy()
            for k in range(1, len(q)):
                if np.dot(q[k], q[k - 1]) < 0: q[k] = -q[k]
            if len(tt) == 1: Q[:, i] = q[0]
            else:
                for c in range(4): Q[:, i, c] = np.interp(ts, tt, q[:, c])
        Q /= np.linalg.norm(Q, axis=-1, keepdims=True)
        P = np.zeros((n, 3), np.float32); k = ('Rig', 'translation')
        if k in tr:
            tt, v = tr[k]
            for c in range(3): P[:, c] = np.interp(ts, tt, v[:, c]) if len(tt) > 1 else v[0, c]
        rig = {n_['name']: n_ for n_ in j['nodes']}.get('Rig', {})
        if k not in tr: P[:] = rig.get('translation', [0, 0, 0])
        if ('Rig', 'rotation') not in tr: Q[:, -1] = rig.get('rotation', [0, 0, 0, 1])
        head['clips'][name] = dict(fps=(n - 1) / float(dur), n=n, off=len(blob), dur=float(dur)); blob += np.round(Q * 32767).astype(np.int16).tobytes(); blob += P.tobytes()
        if len(blob) % 4: blob += b'\0' * (4 - len(blob) % 4)
        print(g, name, 'dur %.2f' % dur, 'n', n, 'root y %.3f..%.3f' % (P[:, 1].min(), P[:, 1].max()), 'xz %.2f' % np.abs(P[:, [0, 2]]).max(), 'rigrot', ('Rig', 'rotation') in tr)
    json.dump(head, open(f'{OUT}/anims_{g}.json', 'w')); open(f'{OUT}/anims_{g}.bin', 'wb').write(blob); print(g, 'total KB', len(blob) // 1024)
