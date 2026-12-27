import * as THREE from 'three';
import { MIRRORS } from '../world/StaircaseBuilder';
import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
import type { Cell } from '../world/RoomManager';
type P2 = [number, number]; const STEPS = 8, HALF = 0.21, BOX = { x0: 13.5, x1: 21.5, z0: -7.2, z1: 1.3 }; const SRC: P2 = [14.47, -1.5], LENS: P2 = [17.55, -7.17], Y = 1.25;
export const MIRROR_START = [0, 5, 1, 4, 0], MIRROR_SOLUTION = [2, 2, 6, 2, 6];
/** the path of the light over the floor plan; pure geometry so it can be tested without a renderer. Angles are steps of 22.5 degrees of the mirror's normal. */
export function traceBeam(rot: number[]): { points: P2[]; lens: boolean } {
  let o: P2 = SRC, d: P2 = [1, 0]; const pts: P2[] = [o]; let last = -1; for (let n = 0; n < 9; n++) { let best = 1e9, hit = -1; MIRRORS.forEach(([, x, z], i) => { if (i === last) return; const a = (rot[i] * Math.PI) / STEPS, nx = Math.sin(a), nz = Math.cos(a), den = d[0] * nx + d[1] * nz; if (Math.abs(den) < 1e-4) return; const t = ((x - o[0]) * nx + (z - o[1]) * nz) / den; if (t < 0.02 || t >= best) return; const hx = o[0] + d[0] * t - x, hz = o[1] + d[1] * t - z; if (Math.abs(hx * nz - hz * nx) <= HALF) { best = t; hit = i; } }); let wall = 1e9; if (d[0] > 1e-6) wall = Math.min(wall, (BOX.x1 - o[0]) / d[0]); if (d[0] < -1e-6) wall = Math.min(wall, (BOX.x0 - o[0]) / d[0]); if (d[1] > 1e-6) wall = Math.min(wall, (BOX.z1 - o[1]) / d[1]); if (d[1] < -1e-6) wall = Math.min(wall, (BOX.z0 - o[1]) / d[1]);
    if (hit < 0 || best > wall) { const e: P2 = [o[0] + d[0] * wall, o[1] + d[1] * wall]; pts.push(e); return { points: pts, lens: Math.hypot(e[0] - LENS[0], e[1] - LENS[1]) < 0.12 }; } const [, x, z] = MIRRORS[hit], a = (rot[hit] * Math.PI) / STEPS, nx = Math.sin(a), nz = Math.cos(a), k = 2 * (d[0] * nx + d[1] * nz); o = [o[0] + d[0] * best, o[1] + d[1] * best]; void x; void z; pts.push(o); d = [d[0] - k * nx, d[1] - k * nz]; last = hit; } return { points: pts, lens: false };
}
/** P08. Five standing mirrors turn a projector beam round the room until it reaches the lens beside the door. */
export class MirrorAlignment implements Puzzle {
  readonly id = 'P08'; rot = [...MIRROR_START]; private shown: number[] = []; private grp: THREE.Group | null = null; private mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.35, 0.95), transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }); private core = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.9, 2.1) }); private dirty = true; private cell: Cell | null = null;
  constructor(private c: Ctx) {}
  onCell(cell: Cell): void { this.cell = cell; this.grp = new THREE.Group(); this.grp.name = 'beam'; cell.group.add(this.grp); /* silvered glass, not dull steel */ for (const [id] of MIRRORS) cell.dyn.get('p08_' + id)?.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.name.startsWith('flatm')) m.envMapIntensity = 2.6; }); this.shown = this.rot.map(r => (r * Math.PI) / STEPS); this.pose(); this.draw(); this.c.audio.loop('beam', 'beam_hum', true, { at: new THREE.Vector3(SRC[0], Y, SRC[1]) }); }
  dropCell(): void { this.grp?.traverse(o => (o as THREE.Mesh).geometry?.dispose()); this.grp = null; this.cell = null; this.c.audio.loop('beam', '', false); }
  start(): void { this.c.ui.hud.strip(this.c.puzzles.info(this.id).title, this.c.puzzles.info(this.id).goal, false, 7); }
  submit(rot: unknown): boolean | null { return traceBeam(rot as number[]).lens ? true : null; }
  turn(i: number): void { if (this.c.puzzles.isSolved(this.id)) return; if (this.c.puzzles.active !== this.id) this.c.puzzles.start(this.id); this.rot[i] = (this.rot[i] + 1) % STEPS; this.c.audio.play('mirror_turn'); this.dirty = true; }
  private pose(): void { MIRRORS.forEach(([id], i) => { const g = this.cell?.dyn.get('p08_' + id); if (g) g.rotation.y = this.shown[i]; }); }
  private draw(): void { const g = this.grp; if (!g) return; g.traverse(o => (o as THREE.Mesh).geometry?.dispose()); g.clear(); const { points } = traceBeam(this.shown.map(a => (a / Math.PI) * STEPS)); for (let i = 0; i < points.length - 1; i++) { const a = points[i], b = points[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(b[0] - a[0], b[1] - a[1]); for (const [r, m] of [[0.022, this.mat], [0.006, this.core]] as [number, THREE.Material][]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10, 1, true).rotateX(Math.PI / 2), m); o.position.set((a[0] + b[0]) / 2, Y, (a[1] + b[1]) / 2); o.rotation.y = ry; g.add(o); } const s = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), this.mat); s.position.set(b[0], Y, b[1]); g.add(s); } }
  update(dt: number): void { if (!this.grp) return; let mv = false; this.rot.forEach((r, i) => { const t = (r * Math.PI) / STEPS; let d = t - this.shown[i]; d = ((((d + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI) - Math.PI / 2; if (Math.abs(d) > 0.002) { this.shown[i] += Math.sign(d) * Math.min(Math.abs(d), dt * 1.9); mv = true; } }); if (mv) { this.pose(); this.draw(); } else if (this.dirty) { this.dirty = false; this.shown = this.rot.map(r => (r * Math.PI) / STEPS); this.pose(); this.draw(); if (!this.c.puzzles.isSolved(this.id)) this.c.puzzles.submit(this.id, this.rot); } this.mat.opacity = 0.3 + 0.05 * Math.sin(performance.now() * 0.004); }
  reset(): void { this.rot = [...MIRROR_START]; this.dirty = true; }
  serialize(): number[] { return this.rot; }
  restore(d: unknown): void { if (Array.isArray(d)) this.rot = d as number[]; this.dirty = true; }
  onSolved(): void { const c = this.c; c.audio.play('lens_open'); c.doors.unlock('dMirrorOut'); c.ui.hud.strip(''); }
}
