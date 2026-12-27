import type { AudioManager } from './AudioManager';
import { Config } from '../core/Config';
import { room } from '../world/Layout';
interface Bed { id: string; v: ReturnType<AudioManager['start']> }
/** One looping bed per room, cross-faded as the player moves, plus rare one-shot details that suit the place. */
export class AmbientMixer {
  private cur: Bed | null = null; private want = ''; private next = 12; private lvl = 1;
  static readonly DETAILS: Record<string, string[]> = { rain: ['thunder'], lobby: ['far_door', 'pipe'], corridor: ['pipe', 'far_door', 'settle'], corridor13: ['settle', 'furniture', 'steps_above'], apartment: ['settle', 'pipe', 'far_thunder'], altered: ['furniture', 'settle'], stairwell: ['drip', 'far_door', 'steps_above'], mirrors: ['settle'], basement: ['drip', 'pipe', 'far_door'], electrical: ['relay'], archive: ['settle', 'paper_far'], roof: ['thunder', 'gust'], lab: ['relay', 'pipe', 'far_door'], data: ['relay'], chamber: ['settle', 'relay'], final: ['settle', 'furniture'], clocks: ['settle'] };
  constructor(private audio: AudioManager) {}
  setRoom(id: string): void { const r = room(id); if (!r) return; this.audio.setAcoustic(r.acoustic); this.set(r.ambience); }
  set(amb: string): void { if (this.want === amb) return; this.want = amb; void this.swap(amb); }
  level(v: number): void { this.lvl = v; if (this.cur && this.audio.ctx) this.cur.v.gain.gain.setTargetAtTime(v, this.audio.ctx.currentTime, 0.6); }
  private async swap(amb: string): Promise<void> { const a = this.audio; if (!a.ctx) return; const b = amb ? await a.buffer(`amb/${amb}.ogg`) : null; if (this.want !== amb) return; const old = this.cur; this.cur = null; old?.v.stop(Config.audio.crossfade * 1.6); if (b) { const v = a.start(b, 'amb', { bus: 'ambience', gain: 0.0001, dry: true }, true); v.gain.gain.setTargetAtTime(this.lvl, a.ctx.currentTime, Config.audio.crossfade / 3); this.cur = { id: amb, v }; } }
  /** restart after the audio context became available */
  resume(): void { const w = this.want; if (w && !this.cur) { this.want = ''; this.set(w); } }
  update(dt: number, calm: boolean): void { if (!this.audio.ready) return; if (!this.cur && this.want) { this.resume(); } this.next -= dt; if (this.next > 0) return; this.next = 14 + Math.random() * 26; const d = AmbientMixer.DETAILS[this.want]; if (!d || calm) return; const p = this.audio.position.clone(), a = Math.random() * 6.28, r = 5 + Math.random() * 7; p.x += Math.cos(a) * r; p.z += Math.sin(a) * r; p.y += Math.random() < 0.4 ? 2.6 : 0; this.audio.play(d[Math.floor(Math.random() * d.length)], { at: p, gain: 0.55 + Math.random() * 0.4, muffled: Math.random() < 0.6 }); }
  get current(): string { return this.want; }
}
