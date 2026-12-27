/** One acoustic preset per kind of space: how long it rings, how bright the tail is, and how much of it you hear. */
export interface Acoustic { seconds: number; decay: number; damp: number; wet: number; pre: number }
export const Acoustics: Record<string, Acoustic> = {
  cabin: { seconds: 0.35, decay: 6, damp: 0.45, wet: 0.16, pre: 0.002 }, street: { seconds: 0.7, decay: 5, damp: 0.6, wet: 0.05, pre: 0.03 }, hall: { seconds: 2.1, decay: 3.2, damp: 0.35, wet: 0.24, pre: 0.018 }, room: { seconds: 0.55, decay: 5.2, damp: 0.6, wet: 0.13, pre: 0.006 },
  office: { seconds: 0.7, decay: 4.8, damp: 0.5, wet: 0.14, pre: 0.008 }, corridor: { seconds: 1.0, decay: 4.4, damp: 0.6, wet: 0.17, pre: 0.01 }, stairwell: { seconds: 3.0, decay: 2.8, damp: 0.3, wet: 0.34, pre: 0.016 }, tunnel: { seconds: 1.9, decay: 3.2, damp: 0.35, wet: 0.27, pre: 0.012 },
  tiled: { seconds: 1.7, decay: 3.4, damp: 0.15, wet: 0.27, pre: 0.008 }, chamber: { seconds: 3.6, decay: 2.4, damp: 0.4, wet: 0.36, pre: 0.03 },
};
/** impulse response made of decaying filtered noise plus a handful of early reflections; no recordings needed */
export function impulse(ctx: BaseAudioContext, a: Acoustic): AudioBuffer {
  const n = Math.max(1, Math.floor(a.seconds * ctx.sampleRate)), b = ctx.createBuffer(2, n, ctx.sampleRate); let seed = 7; const rnd = (): number => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; const p = Math.floor(a.pre * ctx.sampleRate); for (let i = p; i < n; i++) { const t = (i - p) / n, k = 0.05 + 0.9 * a.damp * Math.min(1, t * 2 + 0.25); lp += (rnd() - lp) * (1 - k); d[i] = lp * Math.exp(-a.decay * t * 1.9); } for (let e = 0; e < 7; e++) { const i = p + Math.floor((0.004 + 0.011 * e * (1 + 0.3 * ch)) * ctx.sampleRate * (0.5 + a.seconds * 0.4)); if (i < n) d[i] += (0.55 / (e + 1)) * (rnd() > 0 ? 1 : -1); } let s = 0; for (let i = 0; i < n; i++) s += d[i] * d[i]; const g = 1 / Math.sqrt(s + 1e-9); for (let i = 0; i < n; i++) d[i] *= g; }
  return b;
}
