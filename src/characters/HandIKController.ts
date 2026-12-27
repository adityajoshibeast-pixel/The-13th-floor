import * as THREE from 'three';
import { bone, type Rig } from './CharacterFactory';
export type Hand = 'left' | 'right';
export interface HandTarget { position: THREE.Vector3; quaternion?: THREE.Quaternion; pole?: THREE.Vector3; curl?: number; weight?: number }
interface Chain { up: THREE.Object3D; fore: THREE.Object3D; hand: THREE.Object3D; fingers: THREE.Object3D[]; a: number; b: number; w: number; t: HandTarget | null; last: HandTarget | null }
const wp = (o: THREE.Object3D): THREE.Vector3 => o.getWorldPosition(new THREE.Vector3());
/** Analytic two-bone IK for both arms with eased weights, a bend hint and a simple finger curl. Runs after the animation mixer. */
export class HandIKController {
  private c: Record<Hand, Chain>;
  constructor(rig: Rig) { const mk = (s: string): Chain => { const g = (n: string): THREE.Object3D => rig.bones.get(bone(`${s} ${n}`))!, up = g('UpperArm'), fore = g('Forearm'), hand = g('Hand'); rig.root.updateMatrixWorld(true); const f: THREE.Object3D[] = []; for (let i = 0; i < 5; i++) for (const j of ['', '1', '2']) { const q = rig.bones.get(bone(`${s} Finger${i}${j}`)); if (q) f.push(q); } return { up, fore, hand, fingers: f, a: wp(up).distanceTo(wp(fore)), b: wp(fore).distanceTo(wp(hand)), w: 0, t: null, last: null }; }; this.c = { left: mk('L'), right: mk('R') }; }
  setTarget(h: Hand, t: HandTarget): void { this.c[h].t = t; this.c[h].last = t; }
  clearTarget(h: Hand): void { this.c[h].t = null; }
  weight(h: Hand): number { return this.c[h].w; }
  update(dt: number): void { for (const h of ['left', 'right'] as Hand[]) { const c = this.c[h]; c.w += ((c.t ? c.t.weight ?? 1 : 0) - c.w) * (1 - Math.exp(-dt * 11)); if (c.w > 0.004 && c.last) this.solve(c, c.last, c.w, h === 'left' ? -1 : 1); } }
  private rot(o: THREE.Object3D, d: THREE.Quaternion, w: number): void { const q = d.clone(); if (w < 1) q.slerp(new THREE.Quaternion(), 1 - w); const p = o.parent!.getWorldQuaternion(new THREE.Quaternion()), n = q.multiply(o.getWorldQuaternion(new THREE.Quaternion())); o.quaternion.copy(p.invert().multiply(n)); o.updateMatrixWorld(true); }
  private solve(c: Chain, t: HandTarget, w: number, side: number): void {
    const s = wp(c.up), dir = t.position.clone().sub(s), max = (c.a + c.b) * 0.995, d = Math.min(max, Math.max(0.12, dir.length())); dir.normalize(); const cosA = Math.max(-1, Math.min(1, (c.a * c.a + d * d - c.b * c.b) / (2 * c.a * d))), A = Math.acos(cosA); const pole = (t.pole ?? new THREE.Vector3(side * 0.3, -1, 0.1)).clone(); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-5) pole.set(0, -1, 0); pole.normalize();
    const elbow = s.clone().addScaledVector(dir, Math.cos(A) * c.a).addScaledVector(pole, Math.sin(A) * c.a); this.rot(c.up, new THREE.Quaternion().setFromUnitVectors(wp(c.fore).sub(s).normalize(), elbow.clone().sub(s).normalize()), w); const e = wp(c.fore), goal = s.clone().addScaledVector(dir, d); this.rot(c.fore, new THREE.Quaternion().setFromUnitVectors(wp(c.hand).sub(e).normalize(), goal.sub(e).normalize()), w);
    if (t.quaternion) { const p = c.hand.parent!.getWorldQuaternion(new THREE.Quaternion()), q = p.invert().multiply(t.quaternion.clone()); c.hand.quaternion.slerp(q, w); c.hand.updateMatrixWorld(true); } if (t.curl !== undefined) c.fingers.forEach((f, i) => { const thumb = i < 3; f.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -(thumb ? 0.25 : 1) * t.curl! * w * (i % 3 === 0 ? 0.75 : 1.05))); });
  }
}
