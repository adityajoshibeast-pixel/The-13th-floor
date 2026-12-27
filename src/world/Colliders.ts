import * as THREE from 'three';
import type { BoxCol, Bounds } from './Kit';
interface Col extends BoxCol { c: number; s: number; r: number }
interface Set_ { cols: Col[]; grid: Map<number, Col[]>; ox: number; oz: number; bounds: Bounds[]; base: number | null; surf: string }
const CELL = 1.5; const key = (i: number, j: number): number => (i + 2048) * 4096 + (j + 2048);
const prep = (b: BoxCol): Col => ({ ...b, c: Math.cos(b.ry), s: Math.sin(b.ry), r: Math.hypot(b.w, b.d) / 2 });
/** Oriented boxes in a spatial hash. Capsules are resolved horizontally against boxes that overlap them vertically; walkable boxes and ramps give the ground height. */
export class Colliders {
  private sets = new Map<string, Set_>(); private dyn = new Map<string, Col & { on: boolean; ajar?: boolean }>();
  addStatic(id: string, boxes: BoxCol[], bounds: Bounds[] = [], base: number | null = 0, surf = 'wood', ox = 0, oz = 0): void {
    const cols = boxes.map(prep), grid = new Map<number, Col[]>(); for (const b of cols) { const i0 = Math.floor((b.x - b.r) / CELL), i1 = Math.floor((b.x + b.r) / CELL), j0 = Math.floor((b.z - b.r) / CELL), j1 = Math.floor((b.z + b.r) / CELL); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(b); } } this.sets.set(id, { cols, grid, ox, oz, bounds, base, surf });
  }
  addDynamic(id: string, b: BoxCol): void { this.dyn.set(id, { ...prep(b), on: true }); }
  setDynamic(id: string, b: Partial<BoxCol> & { on?: boolean; ajar?: boolean }): void { const q = this.dyn.get(id); if (!q) return; Object.assign(q, b); q.c = Math.cos(q.ry); q.s = Math.sin(q.ry); q.r = Math.hypot(q.w, q.d) / 2; }
  setOffset(id: string, ox: number, oz: number): void { const s = this.sets.get(id); if (s) { s.ox = ox; s.oz = oz; } }
  remove(id: string): void { this.sets.delete(id); for (const k of [...this.dyn.keys()]) if (k === id || k.startsWith(id + '/')) this.dyn.delete(k); }
  private near(x: number, z: number, r: number, fn: (b: Col, ox: number, oz: number) => void): void {
    for (const s of this.sets.values()) { const X = x - s.ox, Z = z - s.oz, seen = new Set<Col>(); for (let i = Math.floor((X - r) / CELL); i <= Math.floor((X + r) / CELL); i++) for (let j = Math.floor((Z - r) / CELL); j <= Math.floor((Z + r) / CELL); j++) for (const b of s.grid.get(key(i, j)) ?? []) if (!seen.has(b)) { seen.add(b); fn(b, s.ox, s.oz); } } for (const b of this.dyn.values()) if (b.on) fn(b, 0, 0);
  }
  /** pushes the position out of every solid; returns true if something was touched */
  resolveCapsule(p: THREE.Vector3, radius: number, height: number, step = 0.24): boolean {
    let hit = false; for (let it = 0; it < 4; it++) { let moved = false; this.near(p.x, p.z, radius, (b, ox, oz) => { if (b.ramp || (b.walk && b.y1 <= p.y + step + 0.02)) return; if (b.y1 <= p.y + step || b.y0 >= p.y + height) return; const dx = p.x - b.x - ox, dz = p.z - b.z - oz, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, hw = b.w / 2, hd = b.d / 2, cx = Math.max(-hw, Math.min(hw, lx)), cz = Math.max(-hd, Math.min(hd, lz)); let ex = lx - cx, ez = lz - cz; const d2 = ex * ex + ez * ez; if (d2 >= radius * radius) return; if (d2 > 1e-10) { const d = Math.sqrt(d2), k = (radius - d) / d; ex *= k; ez *= k; } else { const px = hw - Math.abs(lx), pz = hd - Math.abs(lz); if (px < pz) { ex = (lx < 0 ? -1 : 1) * (px + radius); ez = 0; } else { ez = (lz < 0 ? -1 : 1) * (pz + radius); ex = 0; } } p.x += ex * b.c + ez * b.s; p.z += -ex * b.s + ez * b.c; moved = hit = true; }); if (!moved) break; } return hit;
  }
  /** highest walkable surface under (x, z) that can be reached from height y; null where there is no floor */
  groundHeightAt(x: number, z: number, y = 0, step = 0.24): number | null {
    let g: number | null = null; for (const s of this.sets.values()) if (s.base !== null) { const X = x - s.ox, Z = z - s.oz; if (s.bounds.some(b => X >= b.x0 - 0.25 && X <= b.x1 + 0.25 && Z >= b.z0 - 0.25 && Z <= b.z1 + 0.25) && s.base <= y + step) g = Math.max(g ?? -1e9, s.base); }
    this.near(x, z, 0.02, (b, ox, oz) => { if (!b.walk) return; const dx = x - b.x - ox, dz = z - b.z - oz, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; if (Math.abs(lx) > b.w / 2 + 0.01 || Math.abs(lz) > b.d / 2 + 0.01) return; const t = b.ramp ? b.ramp[0] + (b.ramp[1] - b.ramp[0]) * Math.max(0, Math.min(1, lx / b.w + 0.5)) : b.y1; if (t <= y + step + 0.02 && t > (g ?? -1e9)) g = t; }); return g;
  }
  raycast(o: THREE.Vector3, d: THREE.Vector3, max: number, minHeight = 0): { distance: number; id?: string } | null {
    let best = max, id: string | undefined, found = false; const test = (b: Col, ox: number, oz: number): void => { if (b.walk || b.y1 - b.y0 < minHeight) return; const x = o.x - b.x - ox, z = o.z - b.z - oz, lx = x * b.c - z * b.s, lz = x * b.s + z * b.c, vx = d.x * b.c - d.z * b.s, vz = d.x * b.s + d.z * b.c; let t0 = 0, t1 = best; for (const [p, v, lo, hi] of [[lx, vx, -b.w / 2, b.w / 2], [o.y, d.y, b.y0, b.y1], [lz, vz, -b.d / 2, b.d / 2]]) { if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return; continue; } let a = (lo - p) / v, c = (hi - p) / v; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return; } if (t0 < best && t0 > 1e-4) { best = t0; id = b.id; found = true; } };
    for (const s of this.sets.values()) for (const b of s.cols) test(b, s.ox, s.oz); for (const b of this.dyn.values()) if (b.on) test(b, 0, 0); return found ? { distance: best, id } : null;
  }
  /** is a standing capsule free here? used by navigation */
  free(x: number, z: number, y: number, radius: number, height = 1.6, ignoreDyn: boolean | 'doors' | 'closed' = false): boolean { let ok = true; const n = this.dyn; if (ignoreDyn) /* 'doors': people are in the way, doors are not. 'closed': a door standing open is in the way as well, a shut one can be opened */ this.dyn = ignoreDyn === 'closed' ? new Map([...n].filter(([, b]) => b.id?.startsWith('npc:') || (b.id?.startsWith('door:') && b.ajar))) : ignoreDyn === 'doors' ? new Map([...n].filter(([, b]) => b.id?.startsWith('npc:'))) : new Map(); this.near(x, z, radius, (b, ox, oz) => { if (!ok || b.ramp || (b.walk && b.y1 <= y + 0.26)) return; if (b.y1 <= y + 0.24 || b.y0 >= y + height) return; const dx = x - b.x - ox, dz = z - b.z - oz, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, ex = lx - Math.max(-b.w / 2, Math.min(b.w / 2, lx)), ez = lz - Math.max(-b.d / 2, Math.min(b.d / 2, lz)); if (ex * ex + ez * ez < radius * radius) ok = false; }); this.dyn = n; return ok && this.groundHeightAt(x, z, y + 0.1, 0.3) !== null; }
  surfaceAt(x: number, z: number): string { for (const s of this.sets.values()) if (s.bounds.some(b => x - s.ox >= b.x0 && x - s.ox <= b.x1 && z - s.oz >= b.z0 && z - s.oz <= b.z1)) return s.surf; return 'wood'; }
  debugBoxes(): { x: number; z: number; w: number; d: number; y0: number; y1: number; ry: number }[] { return [...this.sets.values()].flatMap(s => s.cols.map(b => ({ ...b, x: b.x + s.ox, z: b.z + s.oz }))); }
}
