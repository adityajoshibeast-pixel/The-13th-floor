import * as THREE from 'three';
import { Config } from '../core/Config';
import { bus } from '../core/EventBus';
import { LightmapManager } from '../render/LightmapManager';
import type { MaterialLibrary } from '../render/MaterialLibrary';
import { buildSigns } from '../render/Signs';
import type { AssetManager } from '../core/AssetManager';
import { Kit, type DoorDef, type SignDef, type UseDef } from './Kit';
import { doorLeaf } from './shared';
import type { Cell, RoomManager } from './RoomManager';
import type { Colliders } from './Colliders';
import type { WorldStateManager } from './WorldStateManager';
export interface Door { def: DoorDef; cell: Cell; pivots: THREE.Group[]; t: number; target: number; dir: number; opening: boolean; use: UseDef; ghost?: boolean }
export interface DoorSounds { play(id: string, at: THREE.Vector3): void }
const LOCK_TEXT: Record<string, string> = { sealed: 'Painted shut. It has never been opened.', story: 'Locked.', key: 'You need the right key.', puzzle: 'Something is still holding it shut.', oneway: 'It will not open from this side.' };
/** Hinged and double doors with locks, persistent state, moving colliders and neighbour preloading. */
export class DoorSystem {
  readonly doors = new Map<string, Door>(); sounds: DoorSounds | null = null; onLocked: ((id: string, text: string) => void) | null = null; beforeOpen: ((id: string) => Promise<boolean> | boolean) | null = null;
  constructor(private rooms: RoomManager, private lib: MaterialLibrary, private assets: AssetManager, private col: Colliders, private world: WorldStateManager) {}
  async addCell(cell: Cell): Promise<void> { for (const d of cell.bp.doors) await this.make(cell, d); }
  private async make(cell: Cell, d: DoorDef): Promise<void> {
    const k = new Kit('door_' + d.id, 'x', 'full'); k.dynamic = true; const n = d.double ? 2 : 1, w = d.w / n, mats: THREE.Material[] = [], signs: SignDef[] = []; const pivots: THREE.Group[] = []; const T = d.tint ?? 'paint|#d9d2c2';
    for (let i = 0; i < n; i++) { const hinge = n === 2 ? (i ? 1 : -1) : -d.hinge, kk = new Kit('d' + d.id + i, 'x', 'full'); kk.dynamic = true; kk.at((-hinge * w) / 2, 0, 0, 0, () => doorLeaf(kk, w - 0.006, d.h, T, d.style, true, -hinge)); const piv = new THREE.Group(); piv.name = 'door:' + d.id; piv.userData.hinge = hinge; const ax = d.axis === 'x'; piv.position.set(d.x + (ax ? (hinge * d.w) / 2 : 0), d.y, d.z + (ax ? 0 : (-hinge * d.w) / 2)); piv.rotation.y = ax ? 0 : Math.PI / 2; for (const b of kk.bp.batches) { const m = this.lib.surface(b.mat, cell.u, 'dyn', false); mats.push(m); const mesh = new THREE.Mesh(LightmapManager.geometry(b), m); mesh.castShadow = mesh.receiveShadow = true; piv.add(mesh); }
      if (d.number && i === 0) { const metal = d.style !== 'panel', sw = metal ? 0.34 : 0.17; for (const f of [1, -1]) signs.push({ draw: metal ? 'letters' : 'num', w: sw, h: metal ? 0.06 : 0.075, m: [f, 0, 0, 0, 0, 1, 0, 0, 0, 0, f, 0, (-hinge * w) / 2, metal ? 1.92 : 1.56, f * 0.034, 1], text: d.number, color: '#e9e4d6', ppm: metal ? 460 : 900, alpha: metal }); const s = await buildSigns(signs, this.assets, (t, a) => { const m = this.lib.sign(cell.u, t, a); mats.push(m); return m; }, 4); for (const m of s.meshes) piv.add(m); } cell.group.add(piv); pivots.push(piv); }
    await Promise.all(mats.map(m => this.lib.ready(m))); const env = (cell.group.userData as { env?: THREE.Texture }).env; if (env) for (const m of mats) if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) (m as THREE.MeshStandardMaterial).envMap = env;
    const use: UseDef = { id: 'door:' + d.id, p: [d.x, d.y + 1.05, d.z], s: d.axis === 'x' ? [d.w, 2.0, 0.24] : [0.24, 2.0, d.w], ry: 0, verb: 'Open', label: d.label ? d.label.toLowerCase() : 'the door' }; const wasOpen = this.world.get('door.' + d.id + '.open') === true; const door: Door = { def: d, cell, pivots, t: wasOpen ? 1 : 0, target: wasOpen ? 1 : 0, dir: 1, opening: false, use }; this.doors.set(d.id, door);
    for (let i = 0; i < n; i++) this.col.addDynamic(`${cell.id}/door:${d.id}:${i}`, { x: 0, z: 0, w, d: 0.06, y0: 0, y1: d.h, ry: 0, id: 'door:' + d.id }); this.pose(door); cell.free.push(() => { this.doors.delete(d.id); for (const m of mats) m.dispose(); });
  }
  removeCell(cell: Cell): void { for (const [id, d] of [...this.doors]) if (d.cell === cell) this.doors.delete(id); }
  private pose(d: Door): void { const e = d.t * d.t * (3 - 2 * d.t), a = e * Config.door.openAngle * d.dir; d.pivots.forEach((p, i) => { const h = p.userData.hinge as number, base = d.def.axis === 'x' ? 0 : Math.PI / 2; p.rotation.y = base + a * h; const w = d.def.w / d.pivots.length, r = p.rotation.y, ox = d.cell.offset.x, oz = d.cell.offset.z; this.col.setDynamic(`${d.cell.id}/door:${d.def.id}:${i}`, { x: p.position.x + ox + (Math.cos(r) * -h * w) / 2, z: p.position.z + oz + (-Math.sin(r) * -h * w) / 2, ry: r, y0: d.def.y, y1: d.def.y + d.def.h, ajar: d.target === 1 }); }); }
  lockOf(id: string): string { const s = this.world.get('door.' + id + '.lock'); if (s === '') return ''; const d = this.doors.get(id)?.def; return typeof s === 'string' ? s : d?.lock ?? ''; }
  /** hide a door that coincides with the one it is linked to */
  setGhost(id: string, on: boolean): void { const d = this.doors.get(id); if (!d) return; d.ghost = on; d.pivots.forEach((p, i) => { p.visible = !on; this.col.setDynamic(`${d.cell.id}/door:${id}:${i}`, { on: !on }); }); }
  isGhost(id: string): boolean { return !!this.doors.get(id)?.ghost; }
  isOpen(id: string): boolean { if (id === 'lift') return this.liftOpen(); const d = this.doors.get(id); return d ? d.t > 0.01 || d.target > 0 || !!d.ghost : false; }
  liftOpen: () => boolean = () => false;
  worldPos(d: Door): THREE.Vector3 { return new THREE.Vector3(d.def.x + d.cell.offset.x, d.def.y + 1, d.def.z + d.cell.offset.z); }
  /** opens away from whoever is standing at `from` */
  async open(id: string, from?: THREE.Vector3): Promise<boolean> {
    const d = this.doors.get(id); if (!d) return false; const lk = this.lockOf(id); if (lk) { this.sounds?.play('door_locked', this.worldPos(d)); this.onLocked?.(id, LOCK_TEXT[lk] ?? lk); return false; } if (d.target === 1 || d.opening) return true; d.opening = true; try { const other = d.cell.id === d.def.a ? d.def.b : d.def.a, res = d.cell.resolve(other); if (this.beforeOpen && !(await this.beforeOpen(id))) return false; if (res && other !== 'link') await this.rooms.prepare(res); } finally { d.opening = false; }
    /* dir +1 swings towards +z (axis x) or +x (axis z) */ if (d.def.fixed) d.dir = d.def.swing; else if (from) { const p = this.worldPos(d); d.dir = (d.def.axis === 'x' ? from.z > p.z : from.x > p.x) ? -1 : 1; } d.target = 1; this.world.set('door.' + id + '.open', true); this.sounds?.play(d.def.style === 'panel' ? 'door_open' : d.def.style === 'glass' ? 'door_glass' : 'door_metal', this.worldPos(d)); bus.emit('door', { id, open: true }); return true;
  }
  close(id: string, silent = false): void { const d = this.doors.get(id); if (!d) { this.world.set('door.' + id + '.open', false); return; } if (d.target === 0) return; d.target = 0; this.world.set('door.' + id + '.open', false); if (!silent) this.sounds?.play(d.def.style === 'panel' ? 'door_close' : 'door_metal_close', this.worldPos(d)); bus.emit('door', { id, open: false }); }
  slam(id: string): void { const d = this.doors.get(id); if (!d) return; d.target = 0; d.t = Math.min(d.t, 0.35); this.world.set('door.' + id + '.open', false); this.sounds?.play('door_slam', this.worldPos(d)); }
  toggle(id: string, from?: THREE.Vector3): void { const d = this.doors.get(id); if (!d) return; if (d.target === 1) this.close(id); else void this.open(id, from); }
  lock(id: string, kind = 'story'): void { this.world.set('door.' + id + '.lock', kind); this.close(id, true); }
  unlock(id: string): void { if (this.lockOf(id) !== '' || this.world.get('door.' + id + '.lock') === undefined) { this.world.set('door.' + id + '.lock', ''); const d = this.doors.get(id); if (d) this.sounds?.play('unlock', this.worldPos(d)); } }
  getState(id: string): 'open' | 'closed' | 'locked' | 'moving' { const d = this.doors.get(id); if (!d) return this.world.get('door.' + id + '.open') ? 'open' : 'closed'; if (d.t > 0.01 && d.t < 0.99) return 'moving'; return d.t >= 0.99 ? 'open' : this.lockOf(id) ? 'locked' : 'closed'; }
  update(dt: number, player: THREE.Vector3, radius: number): void {
    for (const d of this.doors.values()) { d.use.verb = d.target ? 'Close' : 'Open'; if (d.t === d.target) continue; const old = d.t; d.t = Math.max(0, Math.min(1, d.t + (Math.sign(d.target - d.t) * dt) / Config.door.openSeconds)); this.pose(d); const p = new THREE.Vector3(player.x, player.y, player.z), q = p.clone(); this.col.resolveCapsule(q, radius, 1.6); if (q.distanceTo(p) > 0.012 && p.distanceTo(this.worldPos(d)) < 1.6) { if (d.target === 0) { d.t = old; this.pose(d); } } }
  }
}
