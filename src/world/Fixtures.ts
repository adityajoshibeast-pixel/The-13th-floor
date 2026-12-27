/** Small things that really work: wall switches, drawers, cupboard doors and curtains. Modelled as moving parts, so no light has to be baked again. */
import * as THREE from 'three';
import type { Kit, Mat } from './Kit';
import * as P from './Props';
import type { Cell } from './RoomManager';
import type { WorldStateManager } from './WorldStateManager';
export function lightSwitch(k: Kit, room: string, x: number, y: number, z: number, ry: number): void { k.dyn('sw:' + room, x, y, z, ry, () => { k.box('flat|#ecebe6|0.35', 0.085, 0.085, 0.008, 0, -0.0425, 0.004, { r: 0.003 }); k.box('flat|#f6f5f0|0.25', 0.03, 0.05, 0.01, 0, -0.025, 0.011, { r: 0.002, rx: 0.12 }); }); k.at(x, y, z, ry, () => k.use('sw:' + room, 'Switch', 'the lamps', 0, 0, 0.02, 0.14, 0.14, 0.06)); }
/** front plate at (x,y,z) facing +z of ry; slides out by up to `depth` */
export function drawer(k: Kit, id: string, x: number, y: number, z: number, ry: number, w: number, h: number, mat: Mat, handle: Mat = P.M.brass, depth = 0.3): void {
  k.dyn('drawer:' + id, x, y, z, ry, () => { k.box(mat, w, h, 0.02, 0, 0, 0.004, { r: 0.006 }); k.box(handle, 0.1, 0.014, 0.022, 0, h * 0.5, 0.022, { r: 0.005 }); for (const s of [-1, 1]) k.box('wood', 0.012, h * 0.7, depth, s * (w / 2 - 0.02), 0.012, -depth / 2 - 0.006, { r: 0.001 }); k.box('wood', w - 0.04, 0.008, depth, 0, 0.012, -depth / 2 - 0.006, { r: 0 }); }); k.dyn('hole:drawer:' + id, x, y, z, ry, () => { k.box('flat|#070605|0.95', w - 0.02, h - 0.02, 0.004, 0, 0.01, 0.0075, { r: 0 }); }, { shadow: false }); k.at(x, y, z, ry, () => k.use('drawer:' + id, 'Open', 'the drawer', 0, h / 2, 0.03, w, h, 0.1));
}
/** hinged front; hinge -1 left, 1 right */
export function cupboard(k: Kit, id: string, x: number, y: number, z: number, ry: number, w: number, h: number, mat: Mat, hinge: 1 | -1, handle: Mat = P.M.chrome, label = 'the cupboard', inside?: () => void): void {
  k.at(x, y, z, ry, () => { k.dyn('cupboard:' + id, (hinge * w) / 2, 0, 0.004, 0, () => { k.box(mat, w, h, 0.018, (-hinge * w) / 2, 0, 0.009, { r: 0.005 }); k.rod(handle, 0.006, [-hinge * (w - 0.05), h * 0.12, 0.036], [-hinge * (w - 0.05), h * 0.12 + 0.13, 0.036]); }); k.dyn('hole:cupboard:' + id, 0, 0, 0, 0, () => { k.box('flat|#0b0a08|0.95', w - 0.016, h - 0.016, 0.003, 0, 0.008, 0.0035, { r: 0 }); k.at(0, 0, 0.006, 0, () => inside?.()); }, { shadow: false }); k.use('cupboard:' + id, 'Open', label, 0, h / 2, 0.03, w, h, 0.12); });
}
/** two drapes that meet in the middle when closed */
export function curtains(k: Kit, id: string, x: number, z: number, ry: number, w: number, top: number, mat: Mat): void { k.at(x, 0, z, ry, () => { for (const s of [-1, 1]) k.dyn(`curtain:${id}:${s}`, s * (w / 2 + 0.2), 0.04, 0.165, 0, () => k.drape(mat, w / 2 + 0.22, top + 0.1, -s * (w / 4 + 0.11), 0, 0, 0, 9, 0.032)); k.use('curtain:' + id, 'Draw', 'the curtains', 0, 1.2, 0.14, w + 0.4, 1.6, 0.16); }); }
interface Fix { cell: Cell; kind: 'drawer' | 'cupboard' | 'curtain'; id: string; parts: THREE.Group[]; hole: THREE.Group | undefined; base: THREE.Matrix4[]; t: number; spin: number }
/** Moves those parts; every state is a world flag, so it survives saving and streaming. */
export class FixtureSystem {
  private list = new Map<string, Fix>();
  constructor(private world: WorldStateManager) {}
  onCell(cell: Cell): void { for (const u of cell.bp.uses) { const [kind, id] = u.id.split(':'); if (kind !== 'drawer' && kind !== 'cupboard' && kind !== 'curtain') continue; const parts = (kind === 'curtain' ? [`curtain:${id}:-1`, `curtain:${id}:1`] : [u.id]).map(n => cell.dyn.get(n)).filter((g): g is THREE.Group => !!g); const spin = kind === 'cupboard' ? this.hinge(cell, u.id) : 0, f: Fix = { cell, kind, id: u.id, parts, hole: cell.dyn.get('hole:' + u.id), base: parts.map(g => { g.updateMatrix(); return g.matrix.clone(); }), t: this.world.is('fx.' + u.id) ? 1 : 0, spin }; this.list.set(u.id, f); this.pose(f); } }
  /** a cupboard door swings about its own origin; which way depends on the side its panel extends to */
  private hinge(cell: Cell, id: string): number { const g = cell.dyn.get(id); let sx = 0; g?.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!; if (Math.abs(b.min.x + b.max.x) > Math.abs(sx)) sx = b.min.x + b.max.x; } }); return sx < 0 ? 1 : -1; }
  removeCell(cell: Cell): void { for (const [k, f] of [...this.list]) if (f.cell === cell) this.list.delete(k); }
  isOpen(id: string): boolean { return this.world.is('fx.' + id); }
  toggle(id: string): boolean { const on = !this.isOpen(id); this.world.set('fx.' + id, on); return on; }
  private pose(f: Fix): void { const e = f.t * f.t * (3 - 2 * f.t); f.parts.forEach((g, i) => { const m = f.base[i].clone(); if (f.kind === 'drawer') m.multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.24 * e)); else if (f.kind === 'cupboard') m.multiply(new THREE.Matrix4().makeRotationY(f.spin * 1.75 * e)); else m.multiply(new THREE.Matrix4().makeScale(0.24 + 0.76 * e, 1, 1)); m.decompose(g.position, g.quaternion, g.scale); }); if (f.hole) f.hole.visible = f.t > 0.01; }
  update(dt: number): void { for (const f of this.list.values()) { const to = this.isOpen(f.id) ? 1 : 0; if (f.t === to) continue; f.t = Math.max(0, Math.min(1, f.t + (Math.sign(to - f.t) * dt) / (f.kind === 'curtain' ? 1.1 : 0.55))); this.pose(f); } }
}
