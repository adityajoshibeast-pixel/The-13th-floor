import * as THREE from 'three';
import { Config, type QualitySettings } from '../core/Config';
import type { RtLight } from '../world/Kit';
export interface LiveLight { def: RtLight; pos: THREE.Vector3; level: number }
/** Fixed pool of dynamic lights so shaders never recompile: one flashlight spot and N movable point lights shared by the nearest requests. */
export class LightingRig {
  readonly group = new THREE.Group(); readonly spot = new THREE.SpotLight(0xfff1d8, 0, Config.flashlight.distance, Config.flashlight.angle, Config.flashlight.penumbra, 1.7); private pool: THREE.PointLight[] = []; private req = new Map<string, LiveLight>();
  constructor(scene: THREE.Scene) { this.group.name = 'lights'; this.group.add(this.spot, this.spot.target); scene.add(this.group); }
  setQuality(q: QualitySettings): void { for (const l of this.pool) { this.group.remove(l); l.dispose(); } this.pool = Array.from({ length: Math.max(1, q.dynamicLights - 1) }, () => { const l = new THREE.PointLight(0xffffff, 0, 8, 2); this.group.add(l); return l; }).slice(0, 5); this.spot.castShadow = q.flashlightShadow; this.spot.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize); this.spot.shadow.bias = -0.0006; this.spot.shadow.normalBias = 0.02; this.spot.shadow.camera.near = 0.12; this.spot.shadow.camera.far = 14; this.spot.shadow.radius = 5; this.spot.shadow.map?.dispose(); this.spot.shadow.map = null; }
  add(key: string, def: RtLight): void { this.req.set(key, { def, pos: new THREE.Vector3(...def.p), level: def.off ? 0 : 1 }); }
  remove(prefix: string): void { for (const k of [...this.req.keys()]) if (k.startsWith(prefix)) this.req.delete(k); }
  get(key: string): LiveLight | undefined { return this.req.get(key); }
  setLevel(key: string, v: number): void { const l = this.req.get(key); if (l) l.level = v; }
  update(t: number, eye: THREE.Vector3): void {
    const a = [...this.req.values()].filter(l => l.def.i * l.level > 0.001).sort((p, q) => p.pos.distanceToSquared(eye) - q.pos.distanceToSquared(eye));
    this.pool.forEach((l, i) => { const r = a[i]; if (!r) { l.intensity = 0; return; } let k = 1; if (r.def.kind === 'tv') k = 0.75 + 0.18 * Math.sin(t * 7.3) + 0.1 * Math.sin(t * 13.1); else if (r.def.kind === 'pulse') k = 0.6 + 0.4 * Math.sin(t * 2.1); else if (r.def.kind === 'flicker') k = 0.86 + 0.14 * Math.sin(t * 2.3) * Math.sin(t * 5.1); l.position.copy(r.pos); l.color.set(r.def.c); l.distance = r.def.d; l.intensity = r.def.i * r.level * k; });
  }
}
