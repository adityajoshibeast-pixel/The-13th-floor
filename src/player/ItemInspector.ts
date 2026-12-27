import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Config } from '../core/Config';
import { disposeTree, type AssetManager } from '../core/AssetManager';
import { buildModel } from './ItemModels';
import type { Item } from './Inventory';
interface Slot { id: string; holder: THREE.Group; model: THREE.Group; home: THREE.Vector3; q: THREE.Quaternion; r: number }
/** A small studio of its own: soft lights, one or more objects that can be turned over and brought closer. Drawn on top of the blurred world. */
export class ItemInspector {
  readonly scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(32, 1.6, 0.01, 10); active = false; private slots: Slot[] = []; selected = 0; private zoomT = 1; private zoomV = 1; private vel = new THREE.Vector2(); private seenBack = 0; onMark: ((id: string) => void) | null = null; private env: THREE.Texture | null = null; private backed = new Set<string>(); private token = 0; /** horizontal shift that leaves room for a text panel */ offset = 0;
  constructor(private r: THREE.WebGLRenderer, private assets: AssetManager) {
    const k = new THREE.DirectionalLight('#fff1dc', 2.2), f = new THREE.DirectionalLight('#bcd3ee', 0.7), b = new THREE.DirectionalLight('#ffd9a8', 1.1); k.position.set(-1.2, 1.6, 2); f.position.set(2, 0.2, 1.4); b.position.set(0.4, 1.2, -2); this.scene.add(k, f, b, new THREE.AmbientLight('#ffffff', 0.35));
  }
  private environment(): void { if (this.env) return; const p = new THREE.PMREMGenerator(this.r), s = new RoomEnvironment(); this.env = p.fromScene(s, 0.04).texture; this.scene.environment = this.env; this.scene.environmentIntensity = 0.55; p.dispose(); }
  async open(item: Item): Promise<void> { const t = ++this.token; this.environment(); const m = await buildModel(item.id, item.model, item.back ?? '', this.assets); if (t !== this.token) { disposeTree(m); return; } this.set([{ id: item.id, model: m }]); }
  /** several objects side by side; the selected one steps forward */
  set(list: { id: string; model: THREE.Group }[]): void {
    this.environment(); this.clear(); this.active = true; this.selected = 0; this.zoomT = this.zoomV = 1; list.forEach((l, i) => { const h = new THREE.Group(), b = new THREE.Box3().setFromObject(l.model), s = b.getBoundingSphere(new THREE.Sphere()), k = 0.105 / Math.max(0.01, s.radius); l.model.position.sub(s.center).multiplyScalar(k); l.model.scale.setScalar(k); h.add(l.model); const n = list.length; const home = new THREE.Vector3(n > 1 ? (i - (n - 1) / 2) * 0.19 : 0, 0, n > 1 ? -0.12 : 0); h.position.copy(home); this.scene.add(h); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, n > 1 ? 0 : -0.3, 0)); h.quaternion.copy(q); this.slots.push({ id: l.id, holder: h, model: l.model, home, q, r: 0.105 }); });
  }
  select(i: number): void { if (!this.slots.length) return; this.selected = (i + this.slots.length) % this.slots.length; this.zoomT = 1; this.seenBack = 0; }
  get count(): number { return this.slots.length; }
  drag(dx: number, dy: number): void { this.vel.x += dx * 0.05; this.vel.y += dy * 0.05; }
  zoom(d: number): void { this.zoomT = Math.max(0.55, Math.min(1.7, this.zoomT + d * 0.12)); }
  /** turn the selected object over */
  flip(): void { const s = this.slots[this.selected]; if (!s) return; s.q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)); }
  update(dt: number): void {
    if (!this.active) return; const s = this.slots[this.selected]; if (s) { const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.vel.x * dt * 3).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.vel.y * dt * 3)); s.q.premultiply(q).normalize(); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(s.holder.quaternion); if (f.z < -0.62) { this.seenBack += dt; if (this.seenBack > 0.35 && !this.backed.has(s.id)) { this.backed.add(s.id); this.onMark?.(s.id); } } else this.seenBack = 0; } this.vel.multiplyScalar(Math.exp(-dt * 9)); this.zoomV += (this.zoomT - this.zoomV) * (1 - Math.exp(-dt * 10));
    const k = 1 - Math.exp(-dt * 9), n = this.slots.length; this.slots.forEach((q, i) => { q.holder.quaternion.slerp(q.q, 1 - Math.exp(-dt * 14)); const t = n > 1 && i === this.selected ? new THREE.Vector3(0, 0.03, 0.2) : q.home; q.holder.position.lerp(t, k); const sc = n > 1 ? (i === this.selected ? 1 : 0.62) : 1; q.holder.scale.lerp(new THREE.Vector3(sc, sc, sc), k); });
  }
  render(aspect: number): void { if (!this.active) return; this.cam.aspect = aspect; const d = Config.interaction.inspectionDistance / this.zoomV; this.cam.position.set(0, 0, d + (this.slots.length > 1 ? 0.18 : 0)); this.cam.lookAt(0, 0, 0); this.cam.setViewOffset(1000, 1000 / aspect, this.offset * 1000, 0, 1000, 1000 / aspect); this.cam.updateProjectionMatrix(); const a = this.r.autoClear, tm = this.r.toneMapping, ex = this.r.toneMappingExposure; this.r.autoClear = false; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05; this.r.setRenderTarget(null); this.r.clearDepth(); this.r.render(this.scene, this.cam); this.r.autoClear = a; this.r.toneMapping = tm; this.r.toneMappingExposure = ex; }
  hasSeenBack(id: string): boolean { return this.backed.has(id); }
  private clear(): void { for (const s of this.slots) { this.scene.remove(s.holder); disposeTree(s.holder); } this.slots = []; this.backed.clear(); }
  close(): void { this.token++; this.clear(); this.active = false; this.offset = 0; }
}
