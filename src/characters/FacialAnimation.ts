import type * as THREE from 'three';
import { Config } from '../core/Config';
export interface Viseme { t: number; v: string; a: number }
/** Blinking, small expression drift and restrained lip movement driven by the phoneme track of a voice line. */
export class FacialAnimation {
  private next = 1.5; private blink = 0; private time = 0; private cur: Record<string, number> = {}; private track: Viseme[] | null = null; private clock: (() => number) | null = null; mood: 'neutral' | 'warm' | 'worried' = 'neutral'; amount = 0.62;
  constructor(private meshes: THREE.SkinnedMesh[]) {}
  speak(track: Viseme[] | null, clock: (() => number) | null): void { this.track = track; this.clock = clock; }
  private set(n: string, v: number): void { for (const m of this.meshes) { const i = m.morphTargetDictionary?.[n]; if (i !== undefined && m.morphTargetInfluences) m.morphTargetInfluences[i] = v; } }
  update(dt: number): void {
    this.time += dt; if (this.time > this.next) { this.blink = 1; this.next = this.time + Config.npc.blinkMin + Math.random() * (Config.npc.blinkMax - Config.npc.blinkMin); } if (this.blink > 0) { this.blink = Math.max(0, this.blink - dt * 6.5); const b = Math.sin(this.blink * Math.PI); this.set('blinkL', b); this.set('blinkR', b); }
    const want: Record<string, number> = { PP: 0, FF: 0, DD: 0, CH: 0, SS: 0, aa: 0, E: 0, I: 0, O: 0, U: 0 }; if (this.track && this.clock) { const t = this.clock(); let k = -1; for (let i = 0; i < this.track.length && this.track[i].t <= t; i++) k = i; if (k >= 0) { const q = this.track[k]; if (q.v in want) want[q.v] = q.a * this.amount; } } for (const n of Object.keys(want)) { const c = (this.cur[n] ?? 0) + (want[n] - (this.cur[n] ?? 0)) * (1 - Math.exp(-dt * 17)); if (Math.abs(c - (this.cur[n] ?? 0)) > 1e-4 || c > 1e-3) this.set(n, c); this.cur[n] = c; }
    const s = 0.04 + 0.03 * Math.sin(this.time * 0.31), w = this.mood === 'warm' ? 0.28 : 0, f = this.mood === 'worried' ? 0.35 : 0; this.set('smileL', w + s * 0.5); this.set('smileR', w + s * 0.5); this.set('browUp', f + s); this.set('frownL', f * 0.4); this.set('frownR', f * 0.4);
  }
}
