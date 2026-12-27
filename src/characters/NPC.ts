import * as THREE from 'three';
import { Config } from '../core/Config';
import { AnimationController } from './AnimationController';
import { FacialAnimation } from './FacialAnimation';
import { bone, SEX, type CharacterFactory, type CharId, type Rig } from './CharacterFactory';
import type { Cell } from '../world/RoomManager';
const UP = new THREE.Vector3(0, 1, 0);
/** One visible person: rig, clips, face, head tracking and a contact shadow. Behaviour lives in NPCBrain. */
export class NPC {
  readonly group = new THREE.Group(); anim!: AnimationController; face!: FacialAnimation; rig!: Rig; yaw = 0; private look = new THREE.Vector2(); lookTarget: THREE.Vector3 | null = null; ready = false; private blob: THREE.Mesh; ghost = 0; private lodOn = false;
  constructor(readonly id: string, readonly who: CharId, readonly cell: Cell) { this.group.name = 'npc'; const g = new THREE.PlaneGeometry(1.1, 1.1); g.rotateX(-Math.PI / 2); this.blob = new THREE.Mesh(g, NPC.shadowMat()); this.blob.position.y = 0.012; this.blob.renderOrder = 1; this.group.add(this.blob); }
  private static mat: THREE.Material | null = null;
  static shadowMat(): THREE.Material { return (NPC.mat ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: 'varying vec2 u; void main(){ u = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 u; void main(){ float r = length(u) * 2.0; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.5 * pow(max(0.0, 1.0 - r), 1.7)); }' })); }
  async load(f: CharacterFactory): Promise<void> { this.rig = await f.create(this.who); f.relight(this.rig, this.cell.u, (this.cell.group.userData as { env?: THREE.Texture }).env); this.anim = new AnimationController(this.rig.root, await f.animations(SEX[this.who])); this.face = new FacialAnimation(this.rig.meshes); this.group.add(this.rig.root); this.ready = true; }
  setLod(far: boolean): void { if (far === this.lodOn || !this.ready || !this.rig.lod.length) return; this.lodOn = far; for (const m of this.rig.meshes) m.visible = !far; for (const m of this.rig.lod) m.visible = far; }
  /** turn neck and head towards a point without breaking the pose underneath */
  private track(dt: number): void {
    const head = this.rig.bones.get(bone('Head')), neck = this.rig.bones.get(bone('Neck')); if (!head || !neck) return; let ty = 0, tp = 0; if (this.lookTarget) { const h = head.getWorldPosition(new THREE.Vector3()), d = this.lookTarget.clone().sub(h); let y = Math.atan2(d.x, d.z) - this.yaw; y = Math.atan2(Math.sin(y), Math.cos(y)); if (Math.abs(y) < 1.9) { ty = Math.max(-1.05, Math.min(1.05, y)); tp = Math.max(-0.4, Math.min(0.4, Math.atan2(d.y, Math.hypot(d.x, d.z)))); } } const k = 1 - Math.exp(-dt * 4.5); this.look.x += (ty - this.look.x) * k; this.look.y += (tp - this.look.y) * k; if (Math.abs(this.look.x) + Math.abs(this.look.y) < 0.003) return;
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); for (const [b, w] of [[neck, 0.4], [head, 0.6]] as [THREE.Object3D, number][]) { const q = new THREE.Quaternion().setFromAxisAngle(UP, this.look.x * w).multiply(new THREE.Quaternion().setFromAxisAngle(right, -this.look.y * w)); const pw = b.parent!.getWorldQuaternion(new THREE.Quaternion()), bw = b.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(pw.invert().multiply(q.multiply(bw))); b.updateMatrixWorld(true); }
  }
  update(dt: number, visible: boolean): void { if (!this.ready) return; this.group.rotation.y = this.yaw; if (!visible) { this.anim.update(Math.min(dt, 0.001)); return; } this.anim.update(dt); this.face.update(dt); this.rig.root.updateMatrixWorld(true); this.track(dt); }
  headPosition(): THREE.Vector3 { const h = this.rig?.bones.get(bone('Head')); return h ? h.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.06, 0)) : this.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.6, 0)); }
  dispose(): void { this.anim?.dispose(); this.rig?.dispose(); this.group.removeFromParent(); this.blob.geometry.dispose(); }
  static readonly size = Config.npc.personalSpace;
}
