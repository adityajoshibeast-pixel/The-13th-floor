/**
 * Kit - the modelling API every room builder uses. One builder run yields a RoomBlueprint: static batches (for the light bake),
 * dynamic objects, colliders, lights, signs and interaction boxes. The offline baker runs it in 'full' mode; the game runs it in
 * 'meta' mode when a baked cell exists (static geometry then comes from disk) and in 'full' mode as a fallback.
 */
import { cushion, cyl, drape, frame, lathe, prism, quad, rbox, sphere, tube, type Geo } from './geo';
export type V3 = [number, number, number];
/** "base|#tint|roughness|scale" (roughness 0..1 for flat bases, multiplier 0..2 for textured ones) or "emit|#colour|strength|group".
 *  Tint and roughness are written per vertex, so everything that shares a base texture merges into one draw call. */
export type Mat = string;
export interface Batch { mat: string; p: number[]; n: number[]; u: number[]; c: number[]; i: number[]; chart: number[] }
export const parseMat = (mat: Mat): { key: string; c: [number, number, number, number]; base: string; scale: number } => {
  const [base, tint, r, s] = mat.split('|'); const h = (tint || '#ffffff').slice(1), f = (k: number): number => parseInt(h.slice(k, k + 2), 16);
  if (base === 'emit') return { key: `emit${s || '0'}`, base, scale: 1, c: [f(0), f(2), f(4), Math.min(255, Math.round((Number(r) || 1) * 25.5))] };
  const flat = base.startsWith('flat') || base === 'glass'; return { key: Number(s) && Number(s) !== 1 ? `${base}@${s}` : base, base: base.replace('~', ''), scale: Number(s) || 1, c: [f(0), f(2), f(4), Math.round(flat ? (r ? Number(r) : 0.55) * 255 : Math.min(1, (r ? Number(r) : 1) / 2) * 255)] };
};
export interface Chart { o: V3; u: V3; v: V3; n: V3; w: number; h: number; d: number }
export interface BakeLight { t: 'sphere' | 'rect' | 'spot' | 'shade'; p: V3; c: V3; i: number; r: number; n: V3; w: number; h: number; ry: number; cone: [number, number]; g: 0 | 1 }
export interface RtLight { id: string; p: V3; c: string; i: number; d: number; kind?: 'steady' | 'tv' | 'flicker' | 'pulse'; g?: 0 | 1; off?: boolean }
export interface BoxCol { x: number; z: number; w: number; d: number; y0: number; y1: number; ry: number; id?: string; walk?: boolean; ramp?: [number, number]; surf?: string }
export interface UseDef { id: string; p: V3; s: V3; ry: number; verb: string; label: string; hold?: number; when?: string; dyn?: string; reach?: number }
export interface DoorDef { id: string; x: number; z: number; y: number; axis: 'x' | 'z'; w: number; h: number; hinge: 1 | -1; swing: 1 | -1; style: string; a: string; b: string; lock?: string; label?: string; number?: string; double?: boolean; sliding?: boolean; auto?: boolean; tint?: string; /** always swings to its `swing` side instead of away from whoever opens it */ fixed?: boolean }
export interface DynDef { id: string; m: number[]; batches: Batch[]; spin?: boolean; shadow?: boolean; hidden?: string }
export interface SignDef { w: number; h: number; m: number[]; draw: string; text?: string; sub?: string; color?: string; bg?: string; ppm?: number; emissive?: number; alpha?: boolean; id?: string }
export interface ScreenDef { id: string; w: number; h: number; m: number[]; kind: string; px: number; glow: number; hidden?: string }
export interface ModelDef { id: string; name: string; m: number[]; scale: number }
export interface MirrorDef { id: string; w: number; h: number; m: number[]; kind: 'plain' | 'story'; tint?: string }
export interface NpcSpot { id: string; npc: string; p: V3; ry: number; pose: string; when?: string; seat?: number }
export interface Portal { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number; to: string; door?: string }
export interface Bounds { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }
export interface Blueprint {
  id: string; version: string; bounds: Bounds[]; batches: Batch[]; charts: Chart[]; cols: BoxCol[]; bake: BakeLight[]; rt: RtLight[]; uses: UseDef[]; doors: DoorDef[]; dyn: DynDef[]; signs: SignDef[]; screens: ScreenDef[]; models: ModelDef[]; mirrors: MirrorDef[]; npcs: NpcSpot[]; portals: Portal[];
  occ: { p: number[]; i: number[] }; marks: Record<string, { p: V3; ry: number }>; sky: [V3, V3]; env: V3 | null; base: number | null; texels: number; surface: string; rain: Bounds[]; dust: Bounds[]; windows: { x: number; z: number; y0: number; y1: number; w: number; axis: 'x' | 'z'; face: 1 | -1 }[];
}
export interface Hole { a: number; b: number; c: number; d: number }
export const doorHole = (x: number, w = 0.92, h = 2.08): Hole => ({ a: x - w / 2, b: x + w / 2, c: 0, d: h });
export const winHole = (x: number, w = 1.5, y0 = 0.85, y1 = 2.25): Hole => ({ a: x - w / 2, b: x + w / 2, c: y0, d: y1 });
/** metres covered by one texture tile */
export const TILE: Record<string, number> = { plaster: 2.4, plaster_old: 2.6, paint: 1.4, wood: 1.1, wood_dark: 1.1, planks: 1.9, parquet: 1.5, marble: 2.6, marble_dark: 2.2, tile_white: 0.75, tile_green: 0.6, tile_checker: 1.8, linoleum: 1.6, terrazzo: 1.5, carpet: 1.1, carpet_blue: 1.5, carpet_brown: 1.3, wallpaper_stripe: 1.1, wallpaper_damask: 1.2, wallpaper_floral: 1.0, wallpaper_geo: 0.72, wallpaper_nursery: 1.2, concrete: 3.0, concrete_floor: 3.2, steel: 1.0, metal: 1.4, rust: 1.4, brass: 0.7, fabric: 0.42, plaid: 0.6, leather: 0.55, paper: 0.7, cardboard: 0.7, asphalt: 3.6, pavement: 1.9, brick: 1.5, ceiling_tile: 1.2, gravel: 1.6, cork: 0.8, blueprint: 2.0 };
export const hex = (h: string): V3 => { const s = h.replace('#', ''), f = (k: number): number => { const c = parseInt(s.slice(k, k + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return [f(0), f(2), f(4)]; };
const ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export const mul = (a: number[], b: number[]): number[] => { const o = new Array<number>(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
export const trs = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1): number[] => {
  const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
  // Ry * Rx * Rz
  return [(cy * cz + sy * sx * sz) * s, cx * sz * s, (-sy * cz + cy * sx * sz) * s, 0, (-cy * sz + sy * sx * cz) * s, cx * cz * s, (sy * sz + cy * sx * cz) * s, 0, sy * cx * s, -sx * s, cy * cx * s, 0, x, y, z, 1];
};
export interface BoxOpt { r?: number; ry?: number; rx?: number; rz?: number; grain?: 'x' | 'y' | 'z'; t?: number; skip?: string; col?: boolean }
export interface PropOpt { ry?: number; rx?: number; rz?: number; grain?: 'x' | 'y' | 'z'; seg?: number; bevel?: number; uv?: 'keep' | 'box' }

export class Kit {
  bp: Blueprint; private st: number[][] = [ident]; private sink: Batch[]; private seed: number; dynamic = false;
  constructor(id: string, version: string, public mode: 'full' | 'meta', public flag: (cond: string) => boolean = () => false) {
    this.bp = { id, version, bounds: [], batches: [], charts: [], cols: [], bake: [], rt: [], uses: [], doors: [], dyn: [], signs: [], screens: [], models: [], mirrors: [], npcs: [], portals: [], occ: { p: [], i: [] }, marks: {}, sky: [[0.012, 0.018, 0.032], [0.05, 0.045, 0.04]], env: null, base: 0, texels: 20, surface: 'wood', rain: [], dust: [], windows: [] };
    this.sink = this.bp.batches; this.seed = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  }
  get v(): string { return this.bp.version; }
  is(...v: string[]): boolean { return v.includes(this.bp.version); }
  rand(a = 0, b = 1): number { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return a + ((b - a) * this.seed) / 4294967296; }
  pick<T>(a: T[]): T { return a[Math.floor(this.rand() * a.length) % a.length]; }
  get top(): number[] { return this.st[this.st.length - 1]; }
  at(x: number, y: number, z: number, ry: number, fn: () => void, rx = 0, rz = 0, s = 1): void { this.st.push(mul(this.top, trs(x, y, z, ry, rx, rz, s))); try { fn(); } finally { this.st.pop(); } }
  world(x: number, y: number, z: number): V3 { const m = this.top; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
  yaw(): number { const m = this.top; return Math.atan2(m[8], m[10]); }
  // ---- geometry -------------------------------------------------------------------------------------------------------------
  add(mat: Mat, g: Geo, m: number[], grain: 'x' | 'y' | 'z' = 'x', uv: 'keep' | 'box' = 'box', chart = -1): void {
    if (this.mode === 'meta' && !this.dynamic) return;
    const pm = parseMat(mat), bs = pm.base; let b = this.sink.find(q => q.mat === pm.key); if (!b) { b = { mat: pm.key, p: [], n: [], u: [], c: [], i: [], chart: [] }; this.sink.push(b); }
    const base = b.p.length / 3, w = mul(this.top, m), ts = (TILE[bs] ?? 1) * pm.scale, ou = this.rand(), ov = this.rand(), k = g.p.length / 3;
    for (let q = 0; q < k; q++) {
      const x = g.p[q * 3], y = g.p[q * 3 + 1], z = g.p[q * 3 + 2], nx = g.n[q * 3], ny = g.n[q * 3 + 1], nz = g.n[q * 3 + 2];
      b.p.push(w[0] * x + w[4] * y + w[8] * z + w[12], w[1] * x + w[5] * y + w[9] * z + w[13], w[2] * x + w[6] * y + w[10] * z + w[14]);
      const a = w[0] * nx + w[4] * ny + w[8] * nz, c = w[1] * nx + w[5] * ny + w[9] * nz, d = w[2] * nx + w[6] * ny + w[10] * nz, l = Math.hypot(a, c, d) || 1; b.n.push(a / l, c / l, d / l); b.c.push(pm.c[0], pm.c[1], pm.c[2], pm.c[3]); b.chart.push(chart);
      if (uv === 'keep') { b.u.push(g.u[q * 2] / (chart >= 0 || bs === 'emit' ? 1 : ts) , g.u[q * 2 + 1] / (chart >= 0 || bs === 'emit' ? 1 : ts)); continue; }
      const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); let u: number, v: number;
      if (ay >= ax && ay >= az) { u = x; v = z; if (grain === 'z') [u, v] = [v, u]; } else if (ax >= az) { u = z; v = y; if (grain === 'y') [u, v] = [v, u]; } else { u = x; v = y; if (grain === 'y') [u, v] = [v, u]; }
      b.u.push(u / ts + ou, v / ts + ov);
    }
    for (const q of g.i) b.i.push(base + q);
  }
  private tess(s: number, t?: number): number { return this.dynamic ? 1 : Math.max(1, Math.min(14, Math.round(s / (t ?? 0.34)))); }
  /** box centred at x,z with its base at y */
  box(mat: Mat, w: number, h: number, d: number, x = 0, y = 0, z = 0, o: BoxOpt = {}): void {
    this.add(mat, rbox(w, h, d, o.r ?? 0.006, this.tess(w, o.t), this.tess(h, o.t), this.tess(d, o.t), o.skip), trs(x, y + h / 2, z, o.ry, o.rx, o.rz), o.grain ?? (h > w && h > d ? 'y' : d > w ? 'z' : 'x'));
    if (o.col) this.solid(x, z, w, d, y, y + h, o.ry ?? 0);
  }
  cyl(mat: Mat, r0: number, r1: number, h: number, x = 0, y = 0, z = 0, o: PropOpt = {}): void { this.add(mat, cyl(r0, r1, h, o.seg ?? (r0 > 0.15 ? 20 : 12), o.bevel ?? 0.004, this.tess(h, 0.5)), trs(x, y + h / 2, z, o.ry, o.rx, o.rz), 'x', 'keep'); }
  /** cylinder whose axis runs from a to b */
  rod(mat: Mat, r: number, a: V3, b: V3, seg = 8): void { this.add(mat, tube([a, b], r, seg), ident, 'x', 'keep'); }
  tube(mat: Mat, r: number, pts: V3[], seg = 7, closed = false): void { this.add(mat, tube(pts, r, seg, closed), ident, 'x', 'keep'); }
  lathe(mat: Mat, pr: [number, number][], x = 0, y = 0, z = 0, o: PropOpt & { flat?: boolean } = {}): void { this.add(mat, lathe(pr, o.seg ?? 18, !o.flat), trs(x, y, z, o.ry, o.rx, o.rz), 'x', 'keep'); }
  ball(mat: Mat, r: number, x = 0, y = 0, z = 0, sy = 1, seg = 14): void { this.add(mat, sphere(r, seg, Math.max(5, Math.round(seg * 0.6)), sy), trs(x, y, z), 'x', 'keep'); }
  dome(mat: Mat, r: number, x: number, y: number, z: number, sy = 1, rx = 0): void { this.add(mat, sphere(r, 16, 6, sy, 0.5, 1), trs(x, y, z, 0, rx), 'x', 'keep'); }
  cushion(mat: Mat, w: number, h: number, d: number, x = 0, y = 0, z = 0, o: PropOpt & { puff?: number } = {}): void { this.add(mat, cushion(w, h, d, o.puff ?? 0.35, o.seg ?? 8), trs(x, y + h / 2, z, o.ry, o.rx, o.rz)); }
  drape(mat: Mat, w: number, h: number, x: number, y: number, z: number, ry = 0, folds = 5, depth = 0.045): void { const g = drape(w, h, folds, depth, 0, x + z), [b, ...r] = mat.split('|'); this.add([b === 'fabric' && !this.dynamic ? 'fabric~' : b, ...r].join('|'), g, trs(x, y, z, ry), 'x', 'keep'); }
  prism(mat: Mat, pts: [number, number][], depth: number, x = 0, y = 0, z = 0, o: PropOpt = {}): void { this.add(mat, prism(pts, depth, o.bevel ?? 0), trs(x, y, z, o.ry, o.rx, o.rz), o.grain ?? 'x'); }
  frame(mat: Mat, w: number, h: number, t: number, d: number, x: number, y: number, z: number, o: PropOpt = {}): void { this.add(mat, frame(w, h, t, d), trs(x, y, z, o.ry, o.rx, o.rz)); }
  quad(mat: Mat, w: number, h: number, x: number, y: number, z: number, o: PropOpt = {}): void { const g = quad(w, h); this.add(mat, g, trs(x, y, z, o.ry, o.rx, o.rz), o.grain ?? 'x', o.uv ?? 'box'); }
  // ---- lightmapped shell ----------------------------------------------------------------------------------------------------
  private shell(mat: Mat, o: V3, u: V3, v: V3, n: V3, w: number, h: number, holes: Hole[], dens = 1, grain: 'x' | 'y' | 'z' = 'x'): void {
    if (this.mode === 'meta') return;
    const id = this.bp.charts.push({ o, u, v, n, w, h, d: dens }) - 1; const us = [0, w], vs = [0, h]; for (const q of holes) { us.push(q.a, q.b); vs.push(q.c, q.d); }
    const U = [...new Set(us.map(x => Math.min(w, Math.max(0, x))))].sort((a, b) => a - b), Vv = [...new Set(vs.map(x => Math.min(h, Math.max(0, x))))].sort((a, b) => a - b);
    const ts = (TILE[mat.split('|')[0]] ?? 1) * (Number(mat.split('|')[3]) || 1), g: Geo = { p: [], n: [], u: [], i: [] };
    const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], flip = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0;
    for (let j = 0; j < Vv.length - 1; j++) for (let i = 0; i < U.length - 1; i++) {
      const mu = (U[i] + U[i + 1]) / 2, mv = (Vv[j] + Vv[j + 1]) / 2; if (holes.some(q => mu > q.a && mu < q.b && mv > q.c && mv < q.d)) continue; const b = g.p.length / 3;
      for (const [a, c] of [[U[i], Vv[j]], [U[i + 1], Vv[j]], [U[i + 1], Vv[j + 1]], [U[i], Vv[j + 1]]]) {
        const p = [0, 1, 2].map(k => o[k] + u[k] * a + v[k] * c); g.p.push(p[0], p[1], p[2]); g.n.push(n[0], n[1], n[2]);
        const wu = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], wv = p[0] * v[0] + p[1] * v[1] + p[2] * v[2]; if (grain === 'z') g.u.push(wv / ts, wu / ts); else g.u.push(wu / ts, wv / ts);
      }
      if (flip) g.i.push(b, b + 2, b + 1, b, b + 3, b + 2); else g.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const keep = this.st; this.st = [ident]; this.add(mat, g, ident, 'x', 'keep', id); this.st = keep;
  }
  /** wall on plane z=const spanning x0..x1, visible side faces +z (1) or -z (-1). holes are in world x / height above y0 */
  wallX(mat: Mat, z: number, x0: number, x1: number, y0: number, y1: number, face: 1 | -1, holes: Hole[] = [], o: { col?: boolean; dens?: number } = {}): void {
    this.shell(mat, [x0, y0, z], [1, 0, 0], [0, 1, 0], [0, 0, face], x1 - x0, y1 - y0, holes.map(q => ({ a: q.a - x0, b: q.b - x0, c: q.c, d: q.d })), o.dens);
    if (o.col !== false) this.wallCols(x0, x1, y0, y1, holes, (a, b, c, d) => this.bp.cols.push({ x: (a + b) / 2, z: z - face * 0.1, w: b - a, d: 0.2, y0: c, y1: d, ry: 0 }));
  }
  wallZ(mat: Mat, x: number, z0: number, z1: number, y0: number, y1: number, face: 1 | -1, holes: Hole[] = [], o: { col?: boolean; dens?: number } = {}): void {
    this.shell(mat, [x, y0, z0], [0, 0, 1], [0, 1, 0], [face, 0, 0], z1 - z0, y1 - y0, holes.map(q => ({ a: q.a - z0, b: q.b - z0, c: q.c, d: q.d })), o.dens);
    if (o.col !== false) this.wallCols(z0, z1, y0, y1, holes, (a, b, c, d) => this.bp.cols.push({ x: x - face * 0.1, z: (a + b) / 2, w: 0.2, d: b - a, y0: c, y1: d, ry: 0 }));
  }
  private wallCols(a: number, b: number, y0: number, y1: number, holes: Hole[], put: (a: number, b: number, c: number, d: number) => void): void {
    const hs = holes.filter(h => h.b > a && h.a < b).sort((p, q) => p.a - q.a); let s = a;
    for (const h of hs) { if (h.a > s) put(s, h.a, y0, y1); if (h.c > 0.05) put(h.a, h.b, y0, y0 + h.c); if (y0 + h.d < y1) put(h.a, h.b, y0 + h.d, y1); s = Math.max(s, h.b); }
    if (s < b) put(s, b, y0, y1);
  }
  slabY(mat: Mat, y: number, x0: number, x1: number, z0: number, z1: number, face: 1 | -1, holes: Hole[] = [], o: { grain?: 'x' | 'z'; dens?: number } = {}): void { this.shell(mat, [x0, y, z0], [1, 0, 0], [0, 0, 1], [0, face, 0], x1 - x0, z1 - z0, holes.map(q => ({ a: q.a - x0, b: q.b - x0, c: q.c - z0, d: q.d - z0 })), o.dens, o.grain === 'z' ? 'z' : 'x'); }
  /** rectangular room; n/s walls run along x, w/e walls along z */
  room(o: { x0: number; x1: number; z0: number; z1: number; h: number; y?: number; floor?: Mat; ceil?: Mat; wall?: Mat; walls?: Partial<Record<'n' | 's' | 'w' | 'e', Mat | null>>; holes?: Partial<Record<'n' | 's' | 'w' | 'e', Hole[]>>; skirt?: Mat; cornice?: Mat; grain?: 'x' | 'z'; bounds?: boolean; skirtH?: number }): void {
    const { x0, x1, z0, z1, h } = o, y = o.y ?? 0, H = o.holes ?? {}; if (o.floor) this.slabY(o.floor, y, x0, x1, z0, z1, 1, [], { grain: o.grain }); if (o.ceil) this.slabY(o.ceil, y + h, x0, x1, z0, z1, -1);
    const w = (k: 'n' | 's' | 'w' | 'e'): Mat | null => (o.walls && k in o.walls ? o.walls[k] ?? null : o.wall ?? null); const sides: [('n' | 's' | 'w' | 'e'), number, number, number, 1 | -1, boolean][] = [['n', z0, x0, x1, 1, true], ['s', z1, x0, x1, -1, true], ['w', x0, z0, z1, 1, false], ['e', x1, z0, z1, -1, false]];
    for (const [k, c, a, b, f, isX] of sides) {
      const m = w(k); if (!m) continue; const hs = H[k] ?? []; if (isX) this.wallX(m, c, a, b, y, y + h, f, hs); else this.wallZ(m, c, a, b, y, y + h, f, hs);
      const run = (mat: Mat, hh: number, yy: number, dep: number, cut: boolean): void => { let s = a; const seg = (p: number, q: number): void => { if (q - p < 0.02) return; const L = q - p, mid = (p + q) / 2; if (isX) this.box(mat, L, hh, dep, mid, yy, c + f * (dep / 2 - 0.001), { r: 0.005, t: 0.3 }); else this.box(mat, dep, hh, L, c + f * (dep / 2 - 0.001), yy, mid, { r: 0.005, t: 0.3 }); }; if (cut) for (const q of [...hs].filter(q => q.c < 0.05).sort((p, q) => p.a - q.a)) { seg(s, q.a - 0.09); s = q.b + 0.09; } seg(s, b); };
      if (o.skirt) run(o.skirt, o.skirtH ?? 0.11, y, 0.018, true); if (o.cornice) { run(o.cornice, 0.05, y + h - 0.05, 0.085, false); run(o.cornice, 0.045, y + h - 0.095, 0.045, false); }
    }
    if (o.bounds !== false) this.bounds(x0, x1, z0, z1, y, y + h);
  }
  bounds(x0: number, x1: number, z0: number, z1: number, y0 = 0, y1 = 3): void { this.bp.bounds.push({ x0, x1, z0, z1, y0, y1 }); }
  // ---- gameplay ------------------------------------------------------------------------------------------------------------
  /** collider in local coordinates */
  solid(x: number, z: number, w: number, d: number, y0 = 0, y1 = 1, ry = 0, o: Partial<BoxCol> = {}): void { if (this.dynamic) return; const c = this.world(x, 0, z); this.bp.cols.push({ x: c[0], z: c[2], w, d, y0: y0 + c[1], y1: y1 + c[1], ry: this.yaw() + ry, ...o }); }
  use(id: string, verb: string, label: string, x: number, y: number, z: number, w: number, h: number, d: number, o: { hold?: number; when?: string; dyn?: string; ry?: number; reach?: number } = {}): void { this.bp.uses.push({ id, verb, label, p: this.world(x, y, z), s: [w, h, d], ry: this.yaw() + (o.ry ?? 0), hold: o.hold, when: o.when, dyn: o.dyn, reach: o.reach }); }
  dyn(id: string, x: number, y: number, z: number, ry: number, fn: () => void, o: { occ?: boolean; shadow?: boolean; hidden?: string; rx?: number; rz?: number } = {}): void {
    const m = mul(this.top, trs(x, y, z, ry, o.rx, o.rz)), keep = this.sink, st = this.st, was = this.dynamic, b: Batch[] = []; this.sink = b; this.st = [ident]; this.dynamic = true; try { fn(); } finally { this.sink = keep; this.st = st; this.dynamic = was; }
    if (this.mode === 'full' && o.occ !== false) for (const q of b) if (!q.mat.startsWith('emit') && !q.mat.startsWith('glass')) { const base = this.bp.occ.p.length / 3; for (let k = 0; k < q.p.length; k += 3) { const x1 = q.p[k], y1 = q.p[k + 1], z1 = q.p[k + 2]; this.bp.occ.p.push(m[0] * x1 + m[4] * y1 + m[8] * z1 + m[12], m[1] * x1 + m[5] * y1 + m[9] * z1 + m[13], m[2] * x1 + m[6] * y1 + m[10] * z1 + m[14]); } for (const i of q.i) this.bp.occ.i.push(base + i); }
    this.bp.dyn.push({ id, m, batches: b, shadow: o.shadow, hidden: o.hidden });
  }
  occluder(w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): void { if (this.mode !== 'full') return; const g = rbox(w, h, d, 0), m = mul(this.top, trs(x, y + h / 2, z, ry)), base = this.bp.occ.p.length / 3; for (let k = 0; k < g.p.length; k += 3) this.bp.occ.p.push(m[0] * g.p[k] + m[4] * g.p[k + 1] + m[8] * g.p[k + 2] + m[12], m[1] * g.p[k] + m[5] * g.p[k + 1] + m[9] * g.p[k + 2] + m[13], m[2] * g.p[k] + m[6] * g.p[k + 1] + m[10] * g.p[k + 2] + m[14]); for (const i of g.i) this.bp.occ.i.push(base + i); }
  door(d: Partial<DoorDef> & { id: string; x: number; z: number; axis: 'x' | 'z'; a: string; b: string }): void {
    const q: DoorDef = { y: 0, w: 0.88, h: 2.05, hinge: 1, swing: 1, style: 'panel', ...d }; this.bp.doors.push(q); this.at(q.x, q.y, q.z, q.axis === 'x' ? 0 : Math.PI / 2, () => this.occluder(q.w + 0.1, q.h + 0.05, 0.05, 0, 0, 0));
    this.bp.portals.push(q.axis === 'x' ? { x0: q.x - q.w / 2, x1: q.x + q.w / 2, z0: q.z, z1: q.z, y0: q.y, y1: q.y + q.h, to: q.a === this.bp.id ? q.b : q.a, door: q.id } : { x0: q.x, x1: q.x, z0: q.z - q.w / 2, z1: q.z + q.w / 2, y0: q.y, y1: q.y + q.h, to: q.a === this.bp.id ? q.b : q.a, door: q.id });
  }
  /** declare the other side of a door owned by a neighbouring room, so visibility works both ways and the light bake is sealed */
  doorway(id: string, x: number, z: number, axis: 'x' | 'z', to: string, w = 0.88, h = 2.05): void { this.at(x, 0, z, axis === 'x' ? 0 : Math.PI / 2, () => this.occluder(w + 0.1, h + 0.05, 0.05, 0, 0, 0)); this.bp.portals.push(axis === 'x' ? { x0: x - w / 2, x1: x + w / 2, z0: z, z1: z, y0: 0, y1: h, to, door: id } : { x0: x, x1: x, z0: z - w / 2, z1: z + w / 2, y0: 0, y1: h, to, door: id }); }
  arch(x0: number, z0: number, x1: number, z1: number, h: number, to: string): void { this.bp.portals.push({ x0, z0, x1, z1, y0: 0, y1: h, to }); }
  light(t: BakeLight['t'], x: number, y: number, z: number, color: string, i: number, o: { r?: number; n?: V3; w?: number; h?: number; ry?: number; cone?: [number, number]; g?: 0 | 1 } = {}): void { const m = this.top, n = o.n ?? [0, -1, 0]; this.bp.bake.push({ t, p: this.world(x, y, z), c: hex(color), i, r: o.r ?? 0.06, n: [m[0] * n[0] + m[4] * n[1] + m[8] * n[2], m[1] * n[0] + m[5] * n[1] + m[9] * n[2], m[2] * n[0] + m[6] * n[1] + m[10] * n[2]], w: o.w ?? 0.3, h: o.h ?? 0.3, ry: this.yaw() + (o.ry ?? 0), cone: o.cone ?? [0.4, 0.8], g: o.g ?? 0 }); }
  rt(id: string, x: number, y: number, z: number, c: string, i: number, d: number, o: Partial<RtLight> = {}): void { this.bp.rt.push({ id, p: this.world(x, y, z), c, i, d, ...o }); }
  sign(draw: string, w: number, h: number, x: number, y: number, z: number, ry: number, o: Partial<SignDef> & { rx?: number; rz?: number } = {}): void { const { rx, rz, ...s } = o; this.bp.signs.push({ draw, w, h, m: mul(this.top, trs(x, y, z, ry, rx, rz)), ...s }); }
  screen(id: string, kind: string, w: number, h: number, x: number, y: number, z: number, ry: number, o: { px?: number; glow?: number; rx?: number; hidden?: string } = {}): void { this.bp.screens.push({ id, kind, w, h, m: mul(this.top, trs(x, y, z, ry, o.rx)), px: o.px ?? 512, glow: o.glow ?? 1, hidden: o.hidden }); }
  model(name: string, x: number, y: number, z: number, ry: number, scale = 1, occ: [number, number, number, number, number, number][] = [], id = ''): void { const m = mul(this.top, trs(x, y, z, ry, 0, 0, scale)); this.bp.models.push({ id: id || `${name}_${this.bp.models.length}`, name, m, scale }); this.at(x, y, z, ry, () => { for (const [w, h, d, a, b, c] of occ) this.occluder(w, h, d, a, b, c); }); }
  mirror(id: string, w: number, h: number, x: number, y: number, z: number, ry: number, kind: 'plain' | 'story' = 'plain'): void { this.bp.mirrors.push({ id, w, h, m: mul(this.top, trs(x, y, z, ry)), kind }); }
  npc(npc: string, x: number, z: number, ry: number, pose: string, o: { id?: string; when?: string; seat?: number; y?: number } = {}): void { this.bp.npcs.push({ id: o.id ?? npc, npc, p: this.world(x, o.y ?? 0, z), ry: this.yaw() + ry, pose, when: o.when, seat: o.seat }); }
  /** named standing point looking at (tx, tz); yaw 0 looks down -Z */
  mark(id: string, x: number, z: number, tx: number, tz: number, y = 0): void { const a = this.world(x, y, z), b = this.world(tx, y, tz); this.bp.marks[id] = { p: a, ry: Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])) }; }
}
