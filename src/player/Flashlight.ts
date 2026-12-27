import * as THREE from 'three';
import { Config } from '../core/Config';
import type { LightingRig } from '../render/LightingRig';
import type { CellUniforms, MaterialLibrary } from '../render/MaterialLibrary';
import { Kit } from '../world/Kit';
import { LightmapManager } from '../render/LightmapManager';
import { LAYER } from '../render/ReflectionManager';
/** Hand-held torch: a modelled barrel, a soft spot light that lags slightly behind the camera, no batteries to manage. */
export class Flashlight {
  on = false; raise = 0; private level = 0; readonly model = new THREE.Group(); private dir = new THREE.Vector3(0, 0, -1); sound: ((id: string) => void) | null = null; private grp = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }; enabled = true; /** distance to the first solid thing in a direction */ probe: ((from: THREE.Vector3, dir: THREE.Vector3) => number) | null = null; private near = 5;
  constructor(scene: THREE.Scene, private rig: LightingRig, lib: MaterialLibrary, u: CellUniforms) {
    const k = new Kit('torch', 'x', 'full'); k.dynamic = true; k.at(0, 0, 0, 0, () => { k.cyl('flat|#1c1e20|0.45', 0.0145, 0.0145, 0.12, 0, -0.06, 0, { seg: 14 }); k.cyl('flat|#26292b|0.35', 0.0145, 0.023, 0.04, 0, 0.055, 0, { seg: 16 }); k.cyl('flatm|#8d9296|0.3', 0.0235, 0.0235, 0.014, 0, 0.092, 0, { seg: 16 }); k.cyl('emit|#fff3d6|7', 0.02, 0.02, 0.003, 0, 0.1055, 0, { seg: 14 }); k.box('flat|#8a2a20|0.4', 0.008, 0.016, 0.004, 0, 0.01, 0.0145, { r: 0.001 }); }, -Math.PI / 2);
    for (const b of k.bp.batches) { const m = new THREE.Mesh(LightmapManager.geometry(b), lib.surface(b.mat, u, 'dyn', false)); m.layers.enable(LAYER.mirror); this.model.add(m); } this.model.visible = false; this.model.name = 'torch'; scene.add(this.model);
  }
  toggle(force?: boolean): void { if (!this.enabled && force === undefined) return; this.on = force ?? !this.on; this.sound?.(this.on ? 'torch_on' : 'torch_off'); }
  /** where the right hand should be, in world space */
  grip(): { position: THREE.Vector3; quaternion: THREE.Quaternion } { return this.grp; }
  update(dt: number, cam: THREE.PerspectiveCamera, moving: number, time: number): void {
    this.raise += ((this.on ? 1 : 0) - this.raise) * (1 - Math.exp(-dt * 8)); this.level += ((this.on ? 1 : 0) - this.level) * (1 - Math.exp(-dt * 16)); const f = cam.getWorldDirection(new THREE.Vector3()); this.dir.lerp(f, 1 - Math.exp(-dt * Config.flashlight.lag)).normalize(); const q = cam.getWorldQuaternion(new THREE.Quaternion()), o = new THREE.Vector3(0.2, -0.205 - (1 - this.raise) * 0.3, -0.36).add(new THREE.Vector3(Math.sin(time * 5.2) * 0.004 * moving, Math.cos(time * 10.4) * 0.004 * moving, 0)).applyQuaternion(q), p = cam.getWorldPosition(new THREE.Vector3()).add(o); this.model.visible = this.raise > 0.05; this.model.position.copy(p); this.model.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, p.clone().add(this.dir), new THREE.Vector3(0, 1, 0)));
    /* palm around the barrel: fingers wrap across, thumb on top */ this.grp.position.copy(p).add(new THREE.Vector3(0.018, -0.03, 0.055).applyQuaternion(this.model.quaternion)); this.grp.quaternion.copy(this.model.quaternion).multiply(Flashlight.hold);
    const s = this.rig.spot; s.position.copy(p).addScaledVector(this.dir, 0.1); s.target.position.copy(p).addScaledVector(this.dir, 6); s.target.updateMatrixWorld(); /* a hand does not press a lamp against the wall: dim smoothly when something is very close, so paper and paint stay readable */ this.near += ((this.probe?.(p, this.dir) ?? 5) - this.near) * (1 - Math.exp(-dt * 9)); const k = Math.max(0, Math.min(1, (this.near - 0.15) / 2.2)); s.intensity = Config.flashlight.intensity * this.level * (0.05 + 0.95 * k * k * (3 - 2 * k) * (0.55 + 0.45 * k));
  }
  static readonly hold = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, -Math.PI / 2));
}
