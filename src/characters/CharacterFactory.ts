import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { AssetManager } from '../core/AssetManager';
import { cellUniforms, type CellUniforms, type MaterialLibrary } from '../render/MaterialLibrary';
export type CharId = 'alex' | 'amelia' | 'eleanor' | 'daniel' | 'arthur' | 'marcus' | 'evelyn' | 'clara' | 'helen' | 'thomas';
export const SEX: Record<CharId, 'm' | 'f'> = { alex: 'm', amelia: 'f', eleanor: 'f', daniel: 'm', arthur: 'm', marcus: 'm', evelyn: 'f', clara: 'f', helen: 'f', thomas: 'm' };
interface AnimHead { bones: string[]; clips: Record<string, { fps: number; n: number; off: number; dur: number }> }
export interface Rig { root: THREE.Group; bones: Map<string, THREE.Bone | THREE.Object3D>; meshes: THREE.SkinnedMesh[]; lod: THREE.SkinnedMesh[]; mats: THREE.MeshStandardMaterial[]; u: CellUniforms; id: CharId; dispose: () => void }
export const bone = (n: string): string => ('Bip01 ' + n).replace(/\s/g, '_');
/** Loads the rigged cast and the shared motion clips. Clips are stored once per skeleton type and reused by everybody. */
export class CharacterFactory {
  private clips = new Map<string, Promise<Map<string, THREE.AnimationClip>>>(); readonly speeds = new Map<string, number>();
  constructor(private assets: AssetManager, private lib: MaterialLibrary) {}
  animations(sex: 'm' | 'f'): Promise<Map<string, THREE.AnimationClip>> {
    let p = this.clips.get(sex); if (p) return p; p = (async () => { const h = await this.assets.json<AnimHead>(`animations/anims_${sex}.json`), b = await this.assets.bin(`animations/anims_${sex}.bin`), out = new Map<string, THREE.AnimationClip>(); if (!h || !b) return out; const nb = h.bones.length, names = h.bones.map(x => x.replace(/\s/g, '_'));
      for (const [name, c] of Object.entries(h.clips)) { const q = new Int16Array(b.slice(c.off, c.off + c.n * nb * 8)), pOff = c.off + c.n * nb * 8, P = new Float32Array(b.slice(pOff, pOff + c.n * 12)), times = Float32Array.from({ length: c.n }, (_, i) => (i / (c.n - 1)) * c.dur), tracks: THREE.KeyframeTrack[] = []; for (let j = 0; j < nb; j++) { const v = new Float32Array(c.n * 4); for (let i = 0; i < c.n * 4; i++) v[i] = q[((i / 4) | 0) * nb * 4 + j * 4 + (i % 4)] / 32767; tracks.push(new THREE.QuaternionKeyframeTrack(names[j] + '.quaternion', times as unknown as number[], v as unknown as number[])); }
        const dx = P[(c.n - 1) * 3] - P[0], dz = P[(c.n - 1) * 3 + 2] - P[2], walk = ['walk', 'walkSlow', 'run'].includes(name), pos = new Float32Array(P); if (walk) this.speeds.set(sex + ':' + name, Math.hypot(dx, dz) / c.dur); for (let i = 0; i < c.n; i++) { const k = i / (c.n - 1); pos[i * 3] = walk ? P[i * 3] - P[0] - dx * k : P[i * 3] - P[0]; pos[i * 3 + 2] = walk ? P[i * 3 + 2] - P[2] - dz * k : P[i * 3 + 2] - P[2]; } tracks.push(new THREE.VectorKeyframeTrack('Rig.position', times as unknown as number[], pos as unknown as number[])); out.set(name, new THREE.AnimationClip(name, c.dur, tracks)); } return out; })(); this.clips.set(sex, p); return p;
  }
  async create(id: CharId, u?: CellUniforms, copy = false): Promise<Rig> {
    const g = await this.assets.model(`characters/${id}.glb`), root = new THREE.Group(), src = cloneSkinned(g.scene) as THREE.Group; void copy; root.name = 'char:' + id; root.add(src); const bones = new Map<string, THREE.Object3D>(), meshes: THREE.SkinnedMesh[] = [], lod: THREE.SkinnedMesh[] = [], mats: THREE.MeshStandardMaterial[] = [], uu = u ?? cellUniforms(), mm = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    src.traverse(o => { bones.set(o.name, o); const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const s = m.material as THREE.MeshStandardMaterial; let q = mm.get(s); if (!q) { q = this.lib.character(s, uu); mm.set(s, q); mats.push(q); } m.material = q; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; (m.parent?.name.startsWith('BodyLOD') || m.name.startsWith('BodyLOD') ? lod : meshes).push(m); }); for (const l of lod) l.visible = false; return { root, bones, meshes, lod, mats, u: uu, id, dispose: () => { for (const m of mats) m.dispose(); for (const m of [...meshes, ...lod]) m.skeleton.dispose(); root.removeFromParent(); } };
  }
  /** make a rig use another room's light */
  relight(r: Rig, from: CellUniforms, env: THREE.Texture | undefined): void { for (const k of Object.keys(r.u)) { const a = r.u[k].value, b = from[k]?.value; if (a instanceof THREE.Vector3 && b instanceof THREE.Vector3) a.copy(b); else if (a instanceof THREE.Vector2 && b instanceof THREE.Vector2) a.copy(b); else if (a instanceof THREE.Color && b instanceof THREE.Color) a.copy(b); else r.u[k].value = b; } if (env) for (const m of r.mats) if (m.envMap !== env) { const had = !!m.envMap; m.envMap = env; if (!had) m.needsUpdate = true; } }
}
