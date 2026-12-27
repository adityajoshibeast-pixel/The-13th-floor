import type { SaveData, SaveManager } from '../core/SaveManager';
import { bus } from '../core/EventBus';
import { clock } from '../core/Clock';
/** Autosaves after every finished objective, solved puzzle and chapter change; also writes the manual slots. */
export class CheckpointManager {
  private wanted = false; private last = -99; busy = false; enabled = true; private queue: Promise<unknown> = Promise.resolve();
  constructor(private saves: SaveManager, private snapshot: (slot: string) => SaveData | null) { bus.on('objectiveDone', () => this.request()); bus.on('puzzleSolved', () => this.request()); bus.on('chapter', () => this.request()); bus.on('evidence', () => this.request()); }
  request(): void { this.wanted = true; }
  /** writes one after the other, so saving by hand never collides with an autosave */
  save(slot: string): Promise<boolean> { const d = this.snapshot(slot); if (!d) return Promise.resolve(false); const job = this.queue.then(async () => { this.busy = true; const ok = await this.saves.write(d).catch(() => false); this.busy = false; if (ok) bus.emit('saved', { slot }); return ok; }); this.queue = job; return job; }
  /** `safe` is false while something scripted is going on */
  update(safe: boolean): void { if (!this.enabled || !this.wanted || !safe || this.busy || clock.time - this.last < 4) return; this.wanted = false; this.last = clock.time; void this.save('auto'); }
  cancel(): void { this.wanted = false; }
}
