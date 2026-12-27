/** Geometry generators. Everything returns plain arrays so the same code runs in the browser and in the offline light baker. */
export interface Geo { p: number[]; n: number[]; u: number[]; i: number[] }
export const empty = (): Geo => ({ p: [], n: [], u: [], i: [] });
const lines = (half: number, r: number, seg: number): number[] => {
  const a = half - r, o: number[] = []; if (r > 0) o.push(-half); for (let k = 0; k <= seg; k++) o.push(-a + (2 * a * k) / seg); if (r > 0) o.push(half); return o;
};
/** rounded box: flat faces, one smooth bevel ring. tx/ty/tz = face subdivisions for vertex lighting */
export function rbox(w: number, h: number, d: number, r = 0.006, tx = 1, ty = 1, tz = 1, skip = ''): Geo {
  const g = empty(); r = Math.min(r, w * 0.49, h * 0.49, d * 0.49); const H = [w / 2, h / 2, d / 2], T = [tx, ty, tz];
  const faces: [number, number, number, string][] = [[0, 1, 2, 'r'], [0, -1, 2, 'l'], [1, 1, 0, 't'], [1, -1, 0, 'b'], [2, 1, 0, 'f'], [2, -1, 0, 'k']];
  for (const [ax, sg, , name] of faces) {
    if (skip.includes(name)) continue;
    const ua = ax === 0 ? 2 : 0, va = ax === 1 ? 2 : 1; const U = lines(H[ua], r, T[ua]), V = lines(H[va], r, T[va]); const base = g.p.length / 3;
    for (const v of V) for (const u of U) {
      const c = [0, 0, 0]; c[ax] = sg * H[ax]; c[ua] = u; c[va] = v; let nx = 0, ny = 0, nz = 0;
      if (r > 0) {
        const q = c.map((x, k) => Math.max(-H[k] + r, Math.min(H[k] - r, x))); let e = c.map((x, k) => x - q[k]); const l = Math.hypot(e[0], e[1], e[2]) || 1; e = e.map(x => x / l); for (let k = 0; k < 3; k++) c[k] = q[k] + e[k] * r; [nx, ny, nz] = e;
      } else { const e = [0, 0, 0]; e[ax] = sg; [nx, ny, nz] = e; }
      g.p.push(c[0], c[1], c[2]); g.n.push(nx, ny, nz); g.u.push(u, v);
    }
    const W = U.length, flip = (ax === 0 ? -1 : ax === 1 ? -1 : 1) * sg;
    for (let y = 0; y < V.length - 1; y++) for (let x = 0; x < W - 1; x++) { const a = base + y * W + x, b = a + 1, c = a + W, e = c + 1; if (flip > 0) g.i.push(a, b, e, a, e, c); else g.i.push(a, e, b, a, c, e); }
  }
  return g;
}
/** surface of revolution; profile is [radius, y] bottom to top */
export function lathe(profile: [number, number][], seg = 16, smooth = true): Geo {
  const g = empty(); let vlen = 0;
  const N: [number, number][] = profile.map((_, k) => { const a = profile[Math.max(0, k - 1)], b = profile[Math.min(profile.length - 1, k + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
  const ring = (r: number, y: number, n: [number, number], v: number): number => { const b = g.p.length / 3; for (let s = 0; s <= seg; s++) { const t = (s / seg) * Math.PI * 2, c = Math.cos(t), z = Math.sin(t); g.p.push(c * r, y, z * r); g.n.push(c * n[0], n[1], z * n[0]); g.u.push((s / seg) * Math.PI * 2 * Math.max(r, 0.03), v); } return b; };
  const join = (a: number, b: number): void => { for (let s = 0; s < seg; s++) g.i.push(a + s, b + s, b + s + 1, a + s, b + s + 1, a + s + 1); };
  let prev = -1;
  for (let k = 0; k < profile.length; k++) {
    if (k) vlen += Math.hypot(profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1]);
    if (smooth) { const c = ring(profile[k][0], profile[k][1], N[k], vlen); if (prev >= 0) join(prev, c); prev = c; }
    else if (k) { const a = profile[k - 1], b = profile[k], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, n: [number, number] = [dy / l, -dx / l]; const r0 = ring(a[0], a[1], n, vlen - l), r1 = ring(b[0], b[1], n, vlen); join(r0, r1); }
  }
  return g;
}
/** cylinder with softly bevelled rims */
export function cyl(r0: number, r1: number, h: number, seg = 14, bevel = 0.004, vs = 1): Geo {
  const b = Math.min(bevel, h * 0.3, Math.max(r0, r1) * 0.4), y0 = -h / 2, y1 = h / 2, pr: [number, number][] = [[0, y0], [Math.max(0, r0 - b), y0], [r0, y0 + b]];
  for (let k = 1; k < vs; k++) pr.push([r0 + (r1 - r0) * (k / vs), y0 + (h * k) / vs]); pr.push([r1, y1 - b], [Math.max(0, r1 - b), y1], [0, y1]);
  return lathe(pr, seg, false);
}
export function sphere(r: number, seg = 14, rows = 9, sy = 1, from = 0, to = 1): Geo { const pr: [number, number][] = []; for (let k = 0; k <= rows; k++) { const t = -Math.PI / 2 + Math.PI * (from + ((to - from) * k) / rows); pr.push([Math.max(0.0001, Math.cos(t) * r), Math.sin(t) * r * sy]); } return lathe(pr, seg, true); }
export function tube(pts: [number, number, number][], r: number, seg = 7, closed = false): Geo {
  const g = empty(), n = pts.length; let ref = [0, 1, 0]; let len = 0;
  for (let k = 0; k < n; k++) {
    const a = pts[closed ? (k - 1 + n) % n : Math.max(0, k - 1)], b = pts[closed ? (k + 1) % n : Math.min(n - 1, k + 1)]; let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; let l = Math.hypot(t[0], t[1], t[2]) || 1; t = t.map(x => x / l);
    if (Math.abs(t[0] * ref[0] + t[1] * ref[1] + t[2] * ref[2]) > 0.95) ref = Math.abs(t[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0];
    let s = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]]; l = Math.hypot(s[0], s[1], s[2]) || 1; s = s.map(x => x / l); const u = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]; ref = u;
    if (k) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]);
    for (let q = 0; q <= seg; q++) { const w = (q / seg) * Math.PI * 2, c = Math.cos(w), z = Math.sin(w), nn = [0, 1, 2].map(m => s[m] * c + u[m] * z); g.p.push(pts[k][0] + nn[0] * r, pts[k][1] + nn[1] * r, pts[k][2] + nn[2] * r); g.n.push(nn[0], nn[1], nn[2]); g.u.push(len, (q / seg) * r * 6.28); }
  }
  const W = seg + 1, m = closed ? n : n - 1; for (let k = 0; k < m; k++) for (let q = 0; q < seg; q++) { const a = k * W + q, b = ((k + 1) % n) * W + q; g.i.push(a, b + 1, a + 1, a, b, b + 1); }
  return g;
}
/** soft cushion / mattress: superellipsoid with a seam */
export function cushion(w: number, h: number, d: number, puff = 0.35, seg = 8): Geo {
  const g = empty(), W = seg + 1; const f = (t: number): number => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 4)), puff);
  for (const sg of [1, -1]) {
    const base = g.p.length / 3, P: number[][] = [];
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) { const e = (k: number): number => { const t = (k / seg) * 2 - 1; return Math.sin((t * Math.PI) / 2); }; const x = e(i), z = e(j), y = f(x) * f(z), k = 1 - 0.05 * (1 - y); P.push([(x * w * k) / 2, (sg * y * h) / 2, (z * d * k) / 2]); }
    const at = (i: number, j: number): number[] => P[Math.max(0, Math.min(seg, j)) * W + Math.max(0, Math.min(seg, i))];
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) { const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), e = at(i, j + 1), dx = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], dz = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; const nn = [dz[1] * dx[2] - dz[2] * dx[1], dz[2] * dx[0] - dz[0] * dx[2], dz[0] * dx[1] - dz[1] * dx[0]].map(v => v * sg), l = Math.hypot(nn[0], nn[1], nn[2]) || 1, q = at(i, j); g.p.push(q[0], q[1], q[2]); g.n.push(nn[0] / l, nn[1] / l, nn[2] / l); g.u.push(q[0], q[2]); }
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = base + j * W + i, b = a + 1, c = a + W, e = c + 1; if (sg > 0) g.i.push(a, c, e, a, e, b); else g.i.push(a, e, c, a, b, e); }
  }
  return g;
}
/** vertical fabric with folds, hanging in the XY plane */
export function drape(w: number, h: number, folds: number, depth: number, segs = 0, seed = 1): Geo {
  const g = empty(), nx = segs || Math.max(8, folds * 6), ny = 5, W = nx + 1; const z = (x: number, y: number): number => (Math.sin(x * folds * Math.PI * 2 + Math.sin(x * 9 + seed) * 0.6) * depth + Math.sin(x * folds * 3.1 + seed * 2) * depth * 0.35) * (0.55 + 0.45 * (1 - y));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = i / nx, y = j / ny, e = 0.004, dz = (z(x + e, y) - z(x - e, y)) / (2 * e * w), l = Math.hypot(dz, 1); g.p.push((x - 0.5) * w, y * h, z(x, y)); g.n.push(-dz / l, 0, 1 / l); g.u.push(x * w * 1.6, y * h); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * W + i; g.i.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); }
  return g;
}
/** single quad centred on the origin facing +Z, uv 0..1 */
export function quad(w: number, h: number, u0 = 0, v0 = 0, u1 = 1, v1 = 1): Geo { return { p: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [u0, v0, u1, v0, u1, v1, u0, v1], i: [0, 1, 2, 0, 2, 3] }; }
/** extrude a convex 2D outline (XY) along Z with a small bevel */
export function prism(outline: [number, number][], depth: number, bevel = 0): Geo {
  const g = empty(), n = outline.length, cx = outline.reduce((s, p) => s + p[0], 0) / n, cy = outline.reduce((s, p) => s + p[1], 0) / n; const inset = outline.map(([x, y]) => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return [x - (dx / l) * bevel, y - (dy / l) * bevel] as [number, number]; });
  const cap = (z: number, sg: number): void => { const b = g.p.length / 3; for (const [x, y] of inset) { g.p.push(x, y, z); g.n.push(0, 0, sg); g.u.push(x, y); } for (let k = 1; k < n - 1; k++) if (sg > 0) g.i.push(b, b + k, b + k + 1); else g.i.push(b, b + k + 1, b + k); };
  cap(depth / 2, 1); cap(-depth / 2, -1);
  for (let k = 0; k < n; k++) { const a = outline[k], b = outline[(k + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, q = g.p.length / 3; for (const [p, z] of [[a, -1], [b, -1], [b, 1], [a, 1]] as [[number, number], number][]) { g.p.push(p[0], p[1], z * (depth / 2 - bevel)); g.n.push(dy / l, -dx / l, 0); g.u.push(p === a ? 0 : l, z * depth * 0.5); } g.i.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  return g;
}
/** picture-frame style moulding: a profile swept round a w*h rectangle in the XY plane */
export function frame(w: number, h: number, t: number, d: number): Geo {
  const g = empty(); const prof: [number, number][] = [[0, 0], [0, d * 0.7], [t * 0.3, d], [t * 0.62, d * 0.72], [t, d * 0.45], [t, 0]];
  const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let s = 0; s < 4; s++) { const a = cs[s], b = cs[(s + 1) % 4]; for (let k = 0; k < prof.length - 1; k++) { const q = g.p.length / 3; const P = (c: number[], pr: [number, number]): number[] => [c[0] * (w / 2 + t - pr[0]), c[1] * (h / 2 + t - pr[0]), pr[1]]; const v = [P(a, prof[k]), P(b, prof[k]), P(b, prof[k + 1]), P(a, prof[k + 1])]; const e1 = [0, 1, 2].map(m => v[1][m] - v[0][m]), e2 = [0, 1, 2].map(m => v[3][m] - v[0][m]); const nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(nn[0], nn[1], nn[2]) || 1; for (const x of v) { g.p.push(x[0], x[1], x[2]); g.n.push(nn[0] / l, nn[1] / l, nn[2] / l); g.u.push(s % 2 ? x[1] : x[0], x[2] + k * 0.01); } g.i.push(q, q + 1, q + 2, q, q + 2, q + 3); } }
  return g;
}
