import * as THREE from 'three';
import { Config } from '../core/Config';
import type { InputManager } from '../core/InputManager';
import type { Colliders } from '../world/Colliders';
export interface PlayerState { position: THREE.Vector3; yaw: number; pitch: number; speed: number; running: boolean; crouching: boolean; grounded: boolean; moving: boolean; height: number }
/** Capsule character with acceleration, friction, stairs, crouching and sub-stepped collision. */
export class PlayerController {
  readonly position = new THREE.Vector3(0, 0, 5); readonly velocity = new THREE.Vector3(); yaw = 0; pitch = 0; crouch = 0; enabled = true; running = false; crouching = false; private vy = 0; grounded = true; distance = 0; /** visual offset absorbed after a step up or down */ stepOffset = 0; speedScale = 1; bobPhase = 0; private last = new THREE.Vector3(); actualSpeed = 0;
  constructor(private input: InputManager, private col: Colliders) {}
  setPosition(p: THREE.Vector3 | [number, number, number]): void { if (Array.isArray(p)) this.position.set(...p); else this.position.copy(p); this.velocity.set(0, 0, 0); this.vy = 0; this.stepOffset = 0; const g = this.col.groundHeightAt(this.position.x, this.position.z, this.position.y + 0.3, 0.6); if (g !== null) this.position.y = g; this.last.copy(this.position); }
  /** shift by an exact amount without touching velocity: used by portals */
  translate(dx: number, dy: number, dz: number): void { this.position.x += dx; this.position.y += dy; this.position.z += dz; this.last.x += dx; this.last.y += dy; this.last.z += dz; }
  setRotation(yaw: number, pitch: number): void { const m = (Config.player.maxPitch * Math.PI) / 180; this.yaw = yaw; this.pitch = Math.max(-m, Math.min(m, pitch)); }
  setMovementEnabled(e: boolean): void { this.enabled = e; if (!e) this.velocity.set(0, 0, 0); }
  get height(): number { return Config.player.height + (Config.player.crouchHeight - Config.player.height) * this.crouch; }
  get eye(): number { return this.height - Config.player.eyeDrop; }
  getState(): PlayerState { return { position: this.position.clone(), yaw: this.yaw, pitch: this.pitch, speed: this.actualSpeed, running: this.running && this.actualSpeed > 0.4, crouching: this.crouch > 0.5, grounded: this.grounded, moving: this.actualSpeed > 0.25, height: this.height }; }
  update(dt: number): void {
    const P = Config.player, i = this.input; let fx = 0, fz = 0; if (this.enabled) { fz = (i.held('forward') ? 1 : 0) - (i.held('back') ? 1 : 0); fx = (i.held('right') ? 1 : 0) - (i.held('left') ? 1 : 0); }
    const want = this.enabled && i.held('crouch'), head = !this.col.free(this.position.x, this.position.z, this.position.y + 0.9, P.radius * 0.8, P.height - 0.95) && this.crouch > 0.3; this.crouching = want || head; this.crouch += ((this.crouching ? 1 : 0) - this.crouch) * (1 - Math.exp(-P.crouchLerp * dt)); this.running = this.enabled && i.held('run') && !this.crouching && fz > 0;
    const l = Math.hypot(fx, fz) || 1, sp = (this.crouching ? P.crouchSpeed : this.running ? P.runSpeed : P.walkSpeed) * this.speedScale, s = Math.sin(this.yaw), c = Math.cos(this.yaw), wx = ((fx / l) * c - (fz / l) * s) * sp, wz = (-(fx / l) * s - (fz / l) * c) * sp, moving = fx !== 0 || fz !== 0, k = 1 - Math.exp(-(moving ? P.acceleration : P.friction) * dt); this.velocity.x += ((moving ? wx : 0) - this.velocity.x) * k; this.velocity.z += ((moving ? wz : 0) - this.velocity.z) * k;
    const dx = this.velocity.x * dt, dz = this.velocity.z * dt, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / P.maxSubStep)); for (let q = 0; q < n; q++) { const ox = this.position.x, oz = this.position.z; this.position.x += dx / n; this.position.z += dz / n; this.col.resolveCapsule(this.position, P.radius, this.height, P.stepHeight); const g = this.col.groundHeightAt(this.position.x, this.position.z, this.position.y, P.stepHeight); if (g === null) { this.position.x = ox; this.position.z = oz; this.velocity.multiplyScalar(0.2); break; } if (g > this.position.y && g - this.position.y <= P.stepHeight + 0.03) { this.stepOffset += this.position.y - g; this.position.y = g; this.vy = 0; } }
    const g = this.col.groundHeightAt(this.position.x, this.position.z, this.position.y, P.stepHeight) ?? this.position.y; if (this.position.y > g + 0.001) { if (this.position.y - g < 0.27 && this.grounded) { this.stepOffset += this.position.y - g; this.position.y = g; } else { this.vy -= P.gravity * dt; this.position.y = Math.max(g, this.position.y + this.vy * dt); } } if (this.position.y <= g + 0.002) { this.vy = 0; this.grounded = true; } else this.grounded = false; this.stepOffset *= Math.exp(-11 * dt); this.stepOffset = Math.max(-0.4, Math.min(0.4, this.stepOffset));
    const d = Math.hypot(this.position.x - this.last.x, this.position.z - this.last.z); this.last.copy(this.position); this.actualSpeed += ((dt > 0 ? d / dt : 0) - this.actualSpeed) * (1 - Math.exp(-14 * dt)); this.distance += d; this.bobPhase += d * P.bobFrequency * Math.PI;
  }
  dispose(): void { this.enabled = false; }
}
