import * as THREE from 'three';
import { Config } from '../core/Config';
import type { AssetManager } from '../core/AssetManager';
import { cellUniforms, type CellUniforms, type MaterialLibrary } from '../render/MaterialLibrary';
import { LightmapManager } from '../render/LightmapManager';
import { buildSigns } from '../render/Signs';
import type { ScreenInst, ScreenManager } from '../render/Screens';
import type { LightingRig } from '../render/LightingRig';
import type { Colliders } from './Colliders';
import type { WorldStateManager } from './WorldStateManager';
import { buildRoom, LANDING, ROOMS } from './WorldBuilder';
import type { Blueprint, ModelDef } from './Kit';
export interface Cell { id: string; version: string; bp: Blueprint; group: THREE.Group; u: CellUniforms; dyn: Map<string, THREE.Group>; screens: ScreenInst[]; offset: { x: number; z: number }; baked: boolean; hasB: boolean; bytes: number; envDone: boolean; seen: number; /** its shaders are compiled, so it may be shown */ warm: boolean; statics: THREE.Mesh[]; resolve: (to: string) => string; free: (() => void)[] }
export interface CellHooks { onLoad: (c: Cell) => void | Promise<void>; onUnload: (c: Cell) => void }
/** Streams cells in and out. Rooms are deterministic functions of (id, version, world state), so unloading never loses progress. */
export class RoomManager {
  readonly cells = new Map<string, Cell>(); private pending = new Map<string, Promise<Cell | null>>(); active = 'lobby'; zone = 'G'; versions: Record<string, string> = {}; links: Record<string, string> = {}; private hooks: CellHooks[] = []; private epoch = 0; time = 0;
  constructor(private scene: THREE.Scene, private assets: AssetManager, private lib: MaterialLibrary, private maps: LightmapManager, private screens: ScreenManager, private rig: LightingRig, private col: Colliders, private world: WorldStateManager) {}
  addHooks(h: CellHooks): void { this.hooks.push(h); }
  versionOf(id: string): string { return this.versions[id] ?? ROOMS[id].versions[0]; }
  resolve(to: string): string { return to === 'landing' ? LANDING[this.zone] : to === 'link' ? this.links[this.active] ?? '' : to; }
  has(id: string): boolean { return this.cells.has(id); }
  async load(id: string, offset = { x: 0, z: 0 }): Promise<Cell | null> {
    if (!ROOMS[id]) return null; const c = this.cells.get(id); if (c) { c.seen = this.time; return c; } let p = this.pending.get(id); if (!p) { p = this.make(id, offset).finally(() => this.pending.delete(id)); this.pending.set(id, p); } return p;
  }
  preload(id: string): void { void this.load(id); }
  /** loaded, with its people and doors in place and its shaders compiled */
  async prepare(id: string): Promise<void> { await (this.pending.get(id) ?? this.load(id)); }
  private async make(id: string, offset: { x: number; z: number }): Promise<Cell | null> {
    const version = this.versionOf(id), ep = this.epoch, u = cellUniforms(), baked = await this.maps.load(id, version, u); const bp = buildRoom(id, version, baked ? 'meta' : 'full', c => this.world.evaluate(c)), group = new THREE.Group(); group.name = `cell:${id}`; const parts = baked ? baked.parts : LightmapManager.fallback(bp), hasB = baked?.hasB ?? false; if (!baked) { u.uPA0.value = this.flat(0.55); u.uPInv.value.set(0.05, 0.05, 0.05); }
    const mats: THREE.Material[] = [], statics: THREE.Mesh[] = []; for (const p of parts) { if (!hasB && p.geo.getAttribute('aLb')) p.geo.deleteAttribute('aLb'); const m = this.lib.surface(p.mat, u, 'static', hasB); mats.push(m); const mesh = new THREE.Mesh(p.geo, m); mesh.matrixAutoUpdate = false; mesh.name = p.mat; const solid = !p.mat.startsWith('emit') && p.mat !== 'glass'; mesh.receiveShadow = solid; mesh.castShadow = solid; if (p.mat === 'glass') mesh.renderOrder = 5; group.add(mesh); statics.push(mesh); }
    const cell: Cell = { id, version, bp, group, u, dyn: new Map(), screens: [], offset: { ...offset }, baked: !!baked, hasB, bytes: baked?.bytes ?? 1e6, envDone: false, seen: this.time, warm: false, statics, resolve: to => (to === 'landing' ? LANDING[this.zone] : to === 'link' ? this.links[id] ?? '' : to), free: [] };
    const dm = new Map<string, THREE.Material>(); for (const d of bp.dyn) { const g = new THREE.Group(); g.name = d.id; new THREE.Matrix4().fromArray(d.m).decompose(g.position, g.quaternion, g.scale); for (const b of d.batches) { let m = dm.get(b.mat); if (!m) { m = this.lib.surface(b.mat, u, 'dyn', false); dm.set(b.mat, m); mats.push(m); } const mesh = new THREE.Mesh(LightmapManager.geometry(b), m); mesh.castShadow = d.shadow !== false && !b.mat.startsWith('emit'); mesh.receiveShadow = !b.mat.startsWith('emit'); g.add(mesh); } g.visible = d.hidden ? !this.world.evaluate(d.hidden) : true; group.add(g); cell.dyn.set(d.id, g); }
    if (bp.signs.length) { const s = await buildSigns(bp.signs, this.assets, (t, a) => { const m = this.lib.sign(u, t, a); mats.push(m); return m; }, this.assets.anisotropy); for (const m of s.meshes) { m.matrixAutoUpdate = false; group.add(m); } cell.bytes += s.bytes; }
    for (const d of bp.screens) { const s = this.screens.create(d, u); s.mesh.visible = !d.hidden || !this.world.evaluate(d.hidden); cell.screens.push(s); group.add(s.mesh); cell.bytes += s.cv.width * s.cv.height * 4; mats.push(s.mesh.material as THREE.Material); } await Promise.all([...bp.models.map(d => this.addModel(cell, d)), ...mats.map(m => this.lib.ready(m))]);
    const free = (): void => { for (const m of mats) m.dispose(); for (const t of baked?.textures ?? []) t.dispose(); group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !m.userData.shared) m.geometry.dispose(); }); for (const s of cell.screens) s.tex.dispose(); }; if (ep !== this.epoch && id !== 'lift') { free(); return null; }
    cell.free.push(free); this.box(cell); this.place(cell, offset.x, offset.z);
    this.col.addStatic(id, bp.cols, bp.bounds, bp.base, bp.surface, offset.x, offset.z); for (const l of bp.rt) this.rig.add(`${id}/${l.id}`, l); this.scene.add(group); this.cells.set(id, cell); for (const h of this.hooks) await h.onLoad(cell); cell.warm = true; return cell;
  }
  private flat(v: number): THREE.Data3DTexture { const t = new THREE.Data3DTexture(new Uint8Array([v * 255, v * 245, v * 230, 255]), 1, 1, 1); t.needsUpdate = true; return t; }
  private async addModel(cell: Cell, d: ModelDef): Promise<void> { try { const g = await this.assets.model(`models/${d.name}.glb`), o = g.scene.clone(true); o.traverse(c => { const m = c as THREE.Mesh; if (!m.isMesh) return; m.userData.shared = true; m.castShadow = m.receiveShadow = true; m.material = this.lib.character(m.material as THREE.MeshStandardMaterial, cell.u); (m.material as THREE.MeshStandardMaterial).envMapIntensity = 0.6; }); const r = new THREE.Group(); r.name = d.id; r.applyMatrix4(new THREE.Matrix4().fromArray(d.m)); r.add(o); cell.group.add(r); cell.dyn.set(d.id, r); } catch (e) { console.warn('model missing', d.name, e); } }
  private box(c: Cell): void { const e = c.bp.env, B = c.bp.bounds; if (!e) return; const b = B.find(q => e[0] >= q.x0 && e[0] <= q.x1 && e[2] >= q.z0 && e[2] <= q.z1) ?? B[0]; c.u.uBoxMin.value.set(b.x0, b.y0, b.z0); c.u.uBoxMax.value.set(b.x1, b.y1, b.z1); c.u.uBoxPos.value.set(...e); }
  /** translate a whole cell; probes and reflection boxes are stored in world space so they move too */
  place(c: Cell, x: number, z: number): void { const dx = x - (c.group.position.x || 0), dz = z - (c.group.position.z || 0); for (const v of [c.u.uPMin.value, c.u.uBoxMin.value, c.u.uBoxMax.value, c.u.uBoxPos.value]) { v.x += dx; v.z += dz; } c.group.position.set(x, 0, z); c.group.updateMatrixWorld(true); c.offset.x = x; c.offset.z = z; this.col.setOffset(c.id, x, z); for (const l of c.bp.rt) { const q = this.rig.get(`${c.id}/${l.id}`); if (q) q.pos.set(l.p[0] + x, l.p[1], l.p[2] + z); } }
  unload(id: string): void { const c = this.cells.get(id); if (!c || id === 'lift') return; for (const h of this.hooks) h.onUnload(c); this.scene.remove(c.group); this.cells.delete(id); this.col.remove(id); this.rig.remove(id + '/'); for (const f of c.free) f(); }
  setActive(id: string): void { this.active = id; const z = ROOMS[id]?.zone; if (z && z !== '*') this.zone = z; }
  getActiveRooms(): string[] { return [...this.cells.keys()]; }
  getMemoryEstimate(): number { let b = this.assets.bytes; for (const c of this.cells.values()) b += c.bytes; return b / 1048576; }
  /** change the version of a room; a loaded cell is rebuilt */
  async setVersion(id: string, v: string): Promise<void> { if (this.versionOf(id) === v) return; this.versions[id] = v; if (this.cells.has(id)) { const o = { ...this.cells.get(id)!.offset }; this.unload(id); await this.load(id, o); } }
  roomAt(p: THREE.Vector3): string | null { let best: string | null = null; for (const c of this.cells.values()) for (const b of c.bp.bounds) { const x = p.x - c.offset.x, z = p.z - c.offset.z; if (x >= b.x0 - 0.12 && x <= b.x1 + 0.12 && z >= b.z0 - 0.12 && z <= b.z1 + 0.12 && p.y >= b.y0 - 0.6 && p.y <= b.y1) { if (c.id === this.active) return c.id; best = c.id; } } return best; }
  neighbours(id: string): string[] { const n = new Set(ROOMS[id]?.near ?? []); if (LANDING[this.zone] === id) n.add('lift'); if (this.links[id]) n.add(this.links[id]); return [...n]; }
  update(p: THREE.Vector3): string | null {
    const at = this.roomAt(p); let changed: string | null = null; if (at && at !== this.active) { this.setActive(at); changed = at; } const keep = new Map<string, number>([[this.active, 0]]); const q = [this.active]; while (q.length) { const a = q.shift()!, d = keep.get(a)!; if (d >= Config.streaming.adjacentRoomPreload) continue; for (const n of this.active === 'lift' && a === 'lift' ? [LANDING[this.zone]] : this.neighbours(a)) if (n && !keep.has(n) && ROOMS[n]) { keep.set(n, d + 1); q.push(n); } }
    for (const [n, d] of keep) { const c = this.cells.get(n); if (c) c.seen = this.time; else if (d <= 1 && !this.pending.has(n) && this.cells.size + this.pending.size < Config.streaming.activeRoomLimit + 2 && !this.links[n]) this.preload(n); } for (const c of [...this.cells.values()]) if (c.id !== 'lift' && !keep.has(c.id) && this.time - c.seen > Config.streaming.unloadDelaySeconds) this.unload(c.id); return changed;
  }
  /** drop everything except the lift */
  clear(except: string[] = []): void { this.epoch++; for (const id of [...this.cells.keys()]) if (!except.includes(id)) this.unload(id); }
  refresh(): void { for (const c of this.cells.values()) for (const d of c.bp.dyn) if (d.hidden) { const g = c.dyn.get(d.id); if (g) g.visible = !this.world.evaluate(d.hidden); } for (const c of this.cells.values()) for (const s of c.screens) if (s.def.hidden) s.mesh.visible = !this.world.evaluate(s.def.hidden); }
  dispose(): void { this.clear(); }
}
