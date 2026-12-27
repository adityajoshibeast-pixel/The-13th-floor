import * as THREE from 'three';
import { Config, type UserSettings } from '../core/Config';
import type { InputManager } from '../core/InputManager';
import type { PlayerController } from './PlayerController';
interface Shot { from: THREE.Vector3; to: THREE.Vector3; look0: THREE.Vector3; look1: THREE.Vector3; t: number; dur: number; done: () => void; ease: boolean; fov0: number; fov1: number }
/** Pointer-lock look, head bob, look-at assists for dialogue, and cinematic moves that always hand control back to the player camera. */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera; private shot: Shot | null = null; private hold = false; private lookT: THREE.Vector3 | null = null; private sm = { x: 0, y: 0 }; shake = 0; private fov: number; lookEnabled = true; private cineLook = new THREE.Vector3(); breathing = 0;
  constructor(private input: InputManager, private player: PlayerController, private settings: () => UserSettings) { this.fov = settings().fov; this.camera = new THREE.PerspectiveCamera(this.fov, 16 / 9, Config.render.near, Config.render.far); this.camera.rotation.order = 'YXZ'; this.camera.name = 'player-camera'; }
  setFov(v: number): void { this.fov = Math.max(60, Math.min(100, v)); this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); }
  get cinematic(): boolean { return !!this.shot || this.hold; }
  /** gently turn the player towards a point (dialogue, inspection) */
  lookAt(p: THREE.Vector3 | null): void { this.lookT = p; }
  /** move between two poses; resolves when finished. The camera stays there until release() */
  play(from: THREE.Vector3, look0: THREE.Vector3, to: THREE.Vector3, look1: THREE.Vector3, dur: number, o: { ease?: boolean; fov0?: number; fov1?: number } = {}): Promise<void> { const rm = this.settings().access.reducedMotion; if (rm) { from = to.clone(); look0 = look1.clone(); } return new Promise(done => { this.shot = { from, to, look0, look1, t: 0, dur, done, ease: o.ease !== false, fov0: o.fov0 ?? this.fov, fov1: o.fov1 ?? o.fov0 ?? this.fov }; this.hold = true; }); }
  release(): void { const s = this.shot; this.shot = null; this.hold = false; if (this.camera.fov !== this.fov) { this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); } s?.done(); }
  skip(): void { if (this.shot) this.shot.t = this.shot.dur; }
  update(dt: number, time: number, control: boolean): void {
    const c = this.camera, st = this.settings(), l = this.input.consumeLook(); if (control && this.lookEnabled && !this.cinematic) { let { x, y } = l; if (st.smoothing) { const k = 1 - Math.exp(-dt * 22); this.sm.x += (x - this.sm.x) * k; this.sm.y += (y - this.sm.y) * k; x = this.sm.x; y = this.sm.y; } this.player.setRotation(this.player.yaw - x * st.sensitivity, this.player.pitch - y * st.sensitivity * (st.invertY ? -1 : 1)); }
    if (this.shot) { const s = this.shot; s.t = Math.min(s.dur, s.t + dt); let k = s.dur ? s.t / s.dur : 1; if (s.ease) k = k * k * (3 - 2 * k); c.position.lerpVectors(s.from, s.to, k); this.cineLook.lerpVectors(s.look0, s.look1, k); c.up.set(0, 1, 0); c.lookAt(this.cineLook); const f = s.fov0 + (s.fov1 - s.fov0) * k; if (Math.abs(c.fov - f) > 0.01) { c.fov = f; c.updateProjectionMatrix(); } if (s.t >= s.dur) { this.shot = null; s.done(); } c.updateMatrixWorld(); return; } if (this.hold) { c.updateMatrixWorld(); return; }
    if (this.lookT) { const e = c.position, d = this.lookT.clone().sub(e), yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); let dy = yaw - this.player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const k = 1 - Math.exp(-dt * 5); this.player.setRotation(this.player.yaw + dy * k, this.player.pitch + (pitch - this.player.pitch) * k); }
    const P = Config.player, p = this.player, rm = st.access.reducedMotion, amp = rm ? 0 : P.eyeBobAmplitude * Math.min(1.6, p.actualSpeed / P.walkSpeed), b = p.bobPhase, bx = Math.cos(b / 2) * amp * 0.8, by = Math.abs(Math.sin(b / 2)) * amp * 1.6 - amp * 0.8, br = rm ? 0 : Math.sin(time * 1.4) * 0.0022; const s = Math.sin(p.yaw), co = Math.cos(p.yaw), sh = rm ? 0 : this.shake; c.position.set(p.position.x + bx * co + Math.sin(time * 31) * 0.002 * sh, p.position.y + p.eye + p.stepOffset + by + br + Math.sin(time * 37) * 0.003 * sh, p.position.z - bx * s); c.rotation.set(p.pitch, p.yaw, rm ? 0 : Math.cos(b / 2) * amp * 0.18, 'YXZ'); c.updateMatrixWorld();
  }
}
