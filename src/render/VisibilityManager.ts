import * as THREE from 'three';
import type { Cell } from '../world/RoomManager';
/** Portal visibility: walks open doorways from the player's room, narrowing the screen window at each step, and hides everything else. */
export class VisibilityManager {
  private v = new THREE.Vector4(); visible = new Set<string>(); enabled = true;
  update(cells: Map<string, Cell>, start: string, cam: THREE.PerspectiveCamera, open: (door: string) => boolean): void {
    if (!this.enabled || !cells.has(start)) { for (const c of cells.values()) { c.group.visible = true; } this.visible = new Set(cells.keys()); return; }
    const m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), seen = new Set<string>(); const eye = cam.getWorldPosition(new THREE.Vector3());
    const walk = (id: string, r: [number, number, number, number], depth: number, from: string): void => { const c = cells.get(id); if (!c) return; seen.add(id); if (depth > 4) return; for (const p of c.bp.portals) { const to = c.resolve(p.to); if (!to || to === from || !cells.get(to)?.warm) continue; if (p.door && !open(p.door)) continue; const q = this.rect(m, p, c, eye); if (!q) continue; const n: [number, number, number, number] = [Math.max(r[0], q[0]), Math.max(r[1], q[1]), Math.min(r[2], q[2]), Math.min(r[3], q[3])]; if (n[0] < n[2] && n[1] < n[3]) walk(to, n, depth + 1, id); } };
    walk(start, [-1, -1, 1, 1], 0, ''); if (cells.has('lift') && start !== 'lift' && !open('lift')) seen.delete('lift'); this.visible = seen; for (const [id, c] of cells) c.group.visible = seen.has(id);
  }
  private rect(m: THREE.Matrix4, p: { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }, c: Cell, eye: THREE.Vector3): [number, number, number, number] | null {
    const ox = c.offset.x, oz = c.offset.z; const dx = Math.max(p.x0 + ox - eye.x, 0, eye.x - p.x1 - ox), dz = Math.max(p.z0 + oz - eye.z, 0, eye.z - p.z1 - oz); if (dx * dx + dz * dz < 0.5) return [-1, -1, 1, 1]; let a = 9, b = 9, d = -9, e = -9, behind = 0; for (const [x, z] of [[p.x0, p.z0], [p.x1, p.z1]]) for (const y of [p.y0, p.y1]) { this.v.set(x + ox, y, z + oz, 1).applyMatrix4(m); if (this.v.w <= 0.05) { behind++; continue; } const X = this.v.x / this.v.w, Y = this.v.y / this.v.w; a = Math.min(a, X); b = Math.min(b, Y); d = Math.max(d, X); e = Math.max(e, Y); } if (behind === 4) return null; if (behind) return [-1, -1, 1, 1]; return [Math.max(-1, a), Math.max(-1, b), Math.min(1, d), Math.min(1, e)];
  }
}
