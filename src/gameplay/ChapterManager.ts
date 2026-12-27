import { bus } from '../core/EventBus';
import type { WorldStateManager } from '../world/WorldStateManager';
import { Chapters, type Chapter } from './ObjectiveManager';
/** Which of the seven chapters is running, and since when. */
export class ChapterManager {
  constructor(private world: WorldStateManager) {}
  get n(): number { return this.world.num('chapter') || 1; }
  get current(): Chapter { return Chapters[Math.min(7, Math.max(1, this.n)) - 1]; }
  get name(): string { return this.current.title; }
  advance(n: number): boolean { if (n <= this.world.num('chapter')) return false; this.world.set('chapter', n); bus.emit('chapter', { n }); return true; }
  isAvailable(range?: [number, number]): boolean { return !range || (this.n >= range[0] && this.n <= range[1]); }
}
