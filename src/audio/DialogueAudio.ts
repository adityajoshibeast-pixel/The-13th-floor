import * as THREE from 'three';
import type { Viseme } from '../characters/FacialAnimation';
import type { AudioManager, Voice } from './AudioManager';
export interface SpokenLine { duration: number; visemes: Viseme[] | null; clock: () => number; stop: () => void }
/** Plays recorded lines and hands out the mouth-shape track that belongs to them. A line without a recording still gets a sensible duration. */
export class DialogueAudio {
  private cur: Voice | null = null; private index: Record<string, [number, string]> | null = null; private loading: Promise<void> | null = null; missing = new Set<string>();
  constructor(private audio: AudioManager) {}
  /** voice/index.json maps a line file to its length and packed visemes */
  private async load(): Promise<void> { if (this.index) return; this.loading ??= (async () => { try { const r = await fetch('./assets/audio/voice/index.json'); this.index = r.ok && !(r.headers.get('content-type') ?? '').includes('text/html') ? await r.json() as Record<string, [number, string]> : {}; } catch { this.index = {}; } })(); await this.loading; }
  static estimate(text: string): number { return Math.max(1.6, 0.55 + text.length * 0.058); }
  /** "PP12aa30..." - two letters and hundredths of a second since the last one */
  static unpack(s: string): Viseme[] { const out: Viseme[] = []; let t = 0; for (const m of s.matchAll(/(PP|FF|DD|CH|SS|aa|E_|I_|O_|U_|__)(\d+)/g)) { t += Number(m[2]) / 100; const v = m[1].replace(/_/g, ''); out.push({ t, v: v || 'rest', a: 1 }); } return out; }
  async say(path: string, text: string, at: THREE.Vector3 | null, opts: { muffled?: boolean; radio?: boolean; gain?: number } = {}): Promise<SpokenLine> {
    await this.load(); this.stop(); const key = path.replace(/^audio\//, ''), meta = this.index?.[key], a = this.audio; if (!a.ctx || !meta) { if (!meta) this.missing.add(key); const t0 = performance.now(), d = DialogueAudio.estimate(text); return { duration: d, visemes: null, clock: () => (performance.now() - t0) / 1000, stop: () => { /* silent */ } }; }
    const b = await a.buffer(key + '.ogg'); if (!b) { const t0 = performance.now(); return { duration: meta[0], visemes: DialogueAudio.unpack(meta[1]), clock: () => (performance.now() - t0) / 1000, stop: () => { /* silent */ } }; } const v = a.start(b, 'voice', { bus: 'dialogue', at: at ?? undefined, gain: (opts.gain ?? 1) * (at ? 1.5 : 1), muffled: opts.muffled }, false); this.cur = v; const t0 = v.started, c = a.ctx; return { duration: meta[0], visemes: DialogueAudio.unpack(meta[1]), clock: () => c.currentTime - t0, stop: () => v.stop(0.06) };
  }
  stop(): void { this.cur?.stop(0.06); this.cur = null; }
}
