import type { AudioManager, Voice } from './AudioManager';
import type { WorldStateManager } from '../world/WorldStateManager';
import { Config } from '../core/Config';
export type Track = 'menu' | 'arrival' | 'explore' | 'unease' | 'palisade' | 'reconstruction' | 'finale' | 'end_a' | 'end_b' | 'end_c' | 'end_d' | 'credits' | '';
/** Decides what should be playing and cross-fades to it. Music is quiet, sparse and often absent on purpose. */
export class MusicDirector {
  private cur: { id: Track; v: Voice } | null = null; private want: Track = ''; override: Track | null = null; private rest = 0;
  constructor(private audio: AudioManager, private world: WorldStateManager) {}
  choose(room: string): Track { const c = this.world.num('chapter'); if (room === 'finalspace') return 'finale'; if (['reception3', 'spine', 'office3', 'observation', 'envarchive', 'datastore', 'control', 'chamber'].includes(room)) return 'palisade'; if (['corridor13', 'alt1204', 'stairs', 'mirrorroom', 'loop', 'apt1207', 'apt1206'].includes(room)) return 'unease'; if (c >= 6) return 'reconstruction'; if (c <= 1) return this.world.is('c1.slept') ? 'unease' : 'arrival'; return 'explore'; }
  set(t: Track, fade = 4): void { if (this.want === t) return; this.want = t; void this.swap(t, fade); }
  private async swap(t: Track, fade: number): Promise<void> { const a = this.audio; if (!a.ctx) return; const b = t ? await a.buffer(`music/${t}.ogg`) : null; if (this.want !== t) return; this.cur?.v.stop(fade); this.cur = null; if (!b) return; const once = t.startsWith('end_') || t === 'credits', v = a.start(b, 'music', { bus: 'music', gain: 0.0001, dry: true }, !once); if (once) v.gain.gain.value = 0.0001; v.gain.gain.setTargetAtTime(1, a.ctx.currentTime, Math.max(0.2, fade / 3)); this.cur = { id: t, v }; }
  update(dt: number, room: string, playing: boolean): void { if (!this.audio.ready) return; if (this.want && !this.cur) { this.rest += dt; if (this.rest > 1.5) { this.rest = 0; const w = this.want; this.want = ''; this.set(w); } } if (this.override !== null) { this.set(this.override, Config.audio.crossfade); return; } if (playing) this.set(this.choose(room)); }
  get current(): Track { return this.want; }
}
