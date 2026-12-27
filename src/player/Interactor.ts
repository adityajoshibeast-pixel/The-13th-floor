import * as THREE from 'three';
import { Config } from '../core/Config';
import type { Colliders } from '../world/Colliders';
export interface Interactable {
  id: string; /** live world position of the box centre */ at: () => THREE.Vector3; size: THREE.Vector3; ry: number; verb: () => string; label: () => string; hold?: number; reach?: number; available?: () => boolean; /** walls between the eye and the target block it */ solid?: boolean; onInteract: () => void;
}
export interface Prompt { id: string; verb: string; label: string; hold: number; progress: number }
/** Finds what the player is looking at (oriented boxes, a little forgiveness, walls block), and runs press and hold interactions. */
export class Interactor {
  private items = new Map<string, Interactable>(); private cur: Interactable | null = null; private held = 0; private down = false; enabled = true; private used = false;
  constructor(private cam: THREE.PerspectiveCamera, private col: Colliders) {}
  register(i: Interactable): void { this.items.set(i.id, i); }
  unregister(id: string): void { this.items.delete(id); if (this.cur?.id === id) { this.cur = null; this.held = 0; } }
  has(id: string): boolean { return this.items.has(id); }
  get(id: string): Interactable | undefined { return this.items.get(id); }
  ids(): string[] { return [...this.items.keys()]; }
  current(): Prompt | null { const c = this.cur; return c ? { id: c.id, verb: c.verb(), label: c.label(), hold: c.hold ?? 0, progress: c.hold ? Math.min(1, this.held / c.hold) : 0 } : null; }
  /** ray against the oriented box, returns distance or null */
  private hit(i: Interactable, o: THREE.Vector3, d: THREE.Vector3, pad: number): number | null {
    const p = i.at(), c = Math.cos(i.ry), s = Math.sin(i.ry), x = o.x - p.x, z = o.z - p.z, lo = [x * c - z * s, o.y - p.y, x * s + z * c], ld = [d.x * c - d.z * s, d.y, d.x * s + d.z * c], h = [i.size.x / 2 + pad, i.size.y / 2 + pad, i.size.z / 2 + pad]; let a = 0, b = 1e9;
    for (let k = 0; k < 3; k++) { if (Math.abs(ld[k]) < 1e-9) { if (Math.abs(lo[k]) > h[k]) return null; continue; } let t0 = (-h[k] - lo[k]) / ld[k], t1 = (h[k] - lo[k]) / ld[k]; if (t0 > t1) [t0, t1] = [t1, t0]; a = Math.max(a, t0); b = Math.min(b, t1); if (a > b) return null; } return a;
  }
  update(dt: number): void {
    if (!this.enabled) { this.cur = null; this.held = 0; return; } const o = this.cam.getWorldPosition(new THREE.Vector3()), d = this.cam.getWorldDirection(new THREE.Vector3()); let best: Interactable | null = null, bs = 1e9;
    for (const i of this.items.values()) { const p = i.at(), reach = i.reach ?? Config.interaction.reach, far = o.distanceTo(p); if (far > reach + i.size.length() / 2) continue; if (i.available && !i.available()) continue; let t = this.hit(i, o, d, 0), pen = 0; if (t === null) { t = this.hit(i, o, d, Config.interaction.padding + far * 0.018); pen = 0.4; } if (t === null || t > reach) continue; const wall = this.col.raycast(o, d, Math.max(0.05, t - 0.02), 1.9); if (wall && wall.distance < t - 0.12 && i.solid !== false && wall.id !== i.id) continue; const vol = i.size.x * i.size.y * i.size.z, sc = t + pen + Math.min(0.6, vol * 0.75); if (sc < bs) { bs = sc; best = i; } }
    if (best !== this.cur) { this.cur = best; this.held = 0; this.used = false; } if (this.cur?.hold && this.down && !this.used) { this.held += dt; if (this.held >= this.cur.hold) { this.used = true; this.held = 0; this.cur.onInteract(); } } else if (!this.down) this.held = Math.max(0, this.held - dt * 3);
  }
  /** interact key went down */
  interact(): void { this.down = true; this.used = false; const c = this.cur; if (!this.enabled || !c) return; if (!c.hold) { this.used = true; c.onInteract(); } }
  release(): void { this.down = false; }
  cancel(): void { this.down = false; this.held = 0; }
}
