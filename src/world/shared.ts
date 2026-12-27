import { doorHole, type Hole, type Kit, type Mat } from './Kit';
import * as P from './Props';
const { M } = P;
/** panelled lower wall along x (axis 'x', plane z=c) or z; face = visible direction */
export function wainscot(k: Kit, axis: 'x' | 'z', c: number, a: number, b: number, face: 1 | -1, h: number, mat: Mat, holes: Hole[] = [], pw = 0.86): void {
  const cuts = [...holes].filter(q => q.c < 0.5).sort((p, q) => p.a - q.a); let s = a; const runs: [number, number][] = []; for (const q of cuts) { if (q.a - 0.13 > s) runs.push([s, q.a - 0.13]); s = q.b + 0.13; } if (s < b) runs.push([s, b]);
  const put = (w: number, hh: number, d: number, m: number, y: number, r = 0.004): void => { if (axis === 'x') k.box(mat, w, hh, d, m, y, c + face * (d / 2), { r, t: 0.3, skip: face > 0 ? 'k' : 'f' }); else k.box(mat, d, hh, w, c + face * (d / 2), y, m, { r, t: 0.3, skip: face > 0 ? 'l' : 'r' }); };
  for (const [p, q] of runs) { const L = q - p, m = (p + q) / 2; if (L < 0.06) continue; put(L, h - 0.02, 0.012, m, 0.01, 0); put(L, 0.14, 0.03, m, 0, 0.006); put(L, 0.05, 0.04, m, h - 0.05, 0.012); put(L, 0.07, 0.022, m, h - 0.12); const n = Math.max(1, Math.round(L / pw)), w = L / n; for (let i = 0; i <= n; i++) put(0.07, h - 0.24, 0.022, Math.min(q - 0.035, Math.max(p + 0.035, p + i * w)), 0.13); for (let i = 0; i < n; i++) if (w > 0.3) put(w - 0.19, h - 0.37, 0.02, p + (i + 0.5) * w, 0.19, 0.012); }
}
export type LiftStyle = 'lobby' | 'floor' | 'service' | 'lab' | 'old';
/** landing-side lift surround in the z=0 plane; the sliding doors belong to ElevatorSystem */
export function liftFront(k: Kit, st: LiftStyle, label: string): void {
  const m: Mat = st === 'lobby' ? 'marble_dark' : st === 'service' || st === 'lab' ? 'steel' : st === 'old' ? 'wood_dark' : 'paint|#cfc6b2'; const t = st === 'lobby' ? 0.2 : 0.12;
  for (const s of [-1, 1]) { k.box(m, t, 2.3, 0.07, s * (0.52 + t / 2), 0, 0.03, { r: 0.008, t: 0.3 }); k.box('steel', 0.03, 2.12, 0.14, s * 0.515, 0, -0.05, { r: 0.003 }); } k.box(m, 1.04 + t * 2, 0.2 + (t - 0.12), 0.07, 0, 2.12, 0.03, { r: 0.008, t: 0.3 }); k.box('steel', 1.04, 0.03, 0.14, 0, 2.1, -0.05, { r: 0.003 }); k.box('steel', 1.04, 0.012, 0.2, 0, -0.006, -0.06, { r: 0.003 });
  if (st === 'lobby') k.screen('lift_dial', 'dial13', 0.5, 0.25, 0, 2.56, 0.012, 0, { px: 384, glow: 0.35 }); else k.screen('lift_ind_' + label, 'ind', 0.2, 0.1, 0, 2.22, 0.068, 0, { px: 192, glow: 1.3 });
  k.box('steel', 0.09, 0.2, 0.012, 0.88, 0.98, 0.006, { r: 0.004 }); k.dyn('lift_call', 0.88, 1.08, 0.014, 0, () => { k.cyl('emit|#ffdf9e|0.9', 0.02, 0.02, 0.008, 0, 0, 0.004, { rx: Math.PI / 2, seg: 16 }); }); k.use('lift_call', 'Call', 'the lift', 0.88, 1.08, 0.03, 0.12, 0.22, 0.08);
  k.bp.portals.push({ x0: -0.5, x1: 0.5, z0: 0, z1: 0, y0: 0, y1: 2.1, to: 'lift', door: 'lift' }); k.occluder(1.06, 2.14, 0.04, 0, 0, -0.03);
}
export const LIFT_HOLE: Hole = { a: -0.52, b: 0.52, c: 0, d: 2.12 };
/** a door that belongs to somebody else: looks real, can be knocked on, never opens */
export function deadDoor(k: Kit, id: string, x: number, z: number, face: 1 | -1, num: string, mat: Mat, frameM: Mat, style = 'panel'): void {
  k.at(x, 0, z, face > 0 ? 0 : Math.PI, () => { doorLeaf(k, 0.88, 2.05, mat, style, true); if (num) k.sign('num', 0.17, 0.075, 0, 1.56, 0.032, 0, { text: num, ppm: 900 }); k.box('fabric|#4a4238', 0.72, 0.014, 0.42, 0, 0, 0.36, { r: 0.004 }); k.use('knock:' + id, 'Knock', num ? 'at ' + num : 'at the door', 0, 1.1, 0.05, 0.86, 1.9, 0.1); });
  P.doorFrame(k, x, z, 'x', 0.88, 2.05, frameM, 0.14);
}
/** door leaf standing on the floor, hinge handled by the caller, centred on x */
export function doorLeaf(k: Kit, w: number, h: number, mat: Mat, style: string, knob: boolean, hs = 1): void {
  const T = 0.044; if (style === 'metal' || style === 'lab') { k.box(mat, w, h, T, 0, 0.006, 0, { r: 0.004 }); if (style === 'lab') { k.box('glass|#8fa6a4|0.1', 0.24, 0.5, T + 0.004, 0, 1.3, 0, { r: 0 }); for (const s of [-1, 1]) k.frame('steel', 0.24, 0.5, 0.025, 0.01, 0, 1.55, s * (T / 2), { ry: s > 0 ? 0 : Math.PI }); } k.box('steel', w * 0.92, 0.2, T + 0.006, 0, 0.06, 0, { r: 0.002 }); }
  else if (style === 'glass') { for (const s of [-1, 1]) k.box(mat, 0.1, h, T, s * (w / 2 - 0.05), 0.006, 0, { r: 0.008 }); k.box(mat, w, 0.26, T, 0, 0.006, 0, { r: 0.008 }); k.box(mat, w, 0.12, T, 0, h - 0.115, 0, { r: 0.008 }); k.box(mat, w - 0.18, 0.07, T, 0, 0.98, 0, { r: 0.006 }); k.box('glass|#a9bcc0|0.05', w - 0.18, h - 0.36, 0.008, 0, 0.26, 0, { r: 0 }); }
  else { k.box(mat, w, h, T * 0.62, 0, 0.006, 0, { r: 0.003 }); const y = [[0.1, 0.72], [0.92, h - 1.02]]; for (const f of [-1, 1]) { for (const s of [-1, 1]) k.box(mat, 0.11, h, 0.011, s * (w / 2 - 0.055), 0.006, f * T * 0.38, { r: 0.004 }); for (const [a, b] of [[0, 0.17], [0.82, 0.12], [h - 0.12, 0.12]]) k.box(mat, w - 0.2, b, 0.011, 0, a + 0.006, f * T * 0.38, { r: 0.004 }); for (const [a, b] of y) for (const s of [-1, 1]) k.box(mat, w / 2 - 0.17, b - 0.12, 0.012, s * (w / 4 - 0.03), a + 0.13, f * T * 0.33, { r: 0.008 }); } }
  if (knob) for (const f of [-1, 1]) { const x = hs * (w / 2 - 0.065); if (style === 'metal' || style === 'lab') { k.box('steel', 0.045, 0.16, 0.008, x, 0.94, f * (T / 2 + 0.003), { r: 0.003 }); k.rod('steel', 0.009, [x, 1.03, f * (T / 2)], [x, 1.03, f * (T / 2 + 0.05)]); k.rod('steel', 0.009, [x, 1.03, f * (T / 2 + 0.05)], [x - hs * 0.11, 1.03, f * (T / 2 + 0.05)]); } else if (style === 'glass') k.rod('brass', 0.013, [x, 0.85, f * 0.07], [x, 1.35, f * 0.07]); else { k.box('brass', 0.05, 0.2, 0.006, x, 0.92, f * (T / 2 + 0.002), { r: 0.003 }); k.lathe('brass', [[0.012, 0], [0.012, 0.025], [0.028, 0.04], [0.03, 0.055], [0.02, 0.066], [0, 0.068]], x, 1.03, f * (T / 2 + 0.004), { rx: (f * Math.PI) / 2, seg: 14 }); } }
}
export const holes = (...x: number[]): Hole[] => x.map(q => doorHole(q));
export { M };
