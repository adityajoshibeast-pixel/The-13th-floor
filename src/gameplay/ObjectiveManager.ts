import data from '../data/chapters.json';
import { bus } from '../core/EventBus';
import type { WorldStateManager } from '../world/WorldStateManager';
export interface Objective { id: string; text: string; done: string; room?: string; hint: string; count?: string[] }
export interface Chapter { n: number; id: string; title: string; date: string; time: string; objectives: Objective[] }
export const Chapters = data as Chapter[];
/** The current aim is always the first unfinished one of the chapter, so finding things early never breaks the order. */
export class ObjectiveManager {
  private last = ''; private doneSet = new Set<string>(); quiet = false;
  constructor(private world: WorldStateManager) {}
  private get ch(): Chapter { return Chapters[Math.max(1, Math.min(7, this.world.num('chapter') || 1)) - 1]; }
  list(): Objective[] { return this.ch.objectives; }
  isDone(o: Objective): boolean { return this.world.evaluate(o.done); }
  current(): Objective | null { return this.list().find(o => !this.isDone(o)) ?? null; }
  progress(o: Objective): { n: number; of: number } | null { return o.count ? { n: o.count.filter(c => this.world.evaluate(c)).length, of: o.count.length } : null; }
  label(o: Objective): string { const p = this.progress(o); return p ? `${o.text}  (${p.n}/${p.of})` : o.text; }
  update(): void {
    for (const o of this.list()) if (!this.doneSet.has(o.id) && this.isDone(o)) { this.doneSet.add(o.id); if (!this.quiet) bus.emit('objectiveDone', { id: o.id }); } const c = this.current(), key = c ? c.id + ':' + (this.progress(c)?.n ?? 0) : 'none:' + this.ch.n; if (key === this.last) return; const same = c && this.last.startsWith(c.id + ':'); this.last = key; if (c && !this.quiet) bus.emit('objective', { id: same ? c.id + '+' : c.id, text: this.label(c) });
  }
  completion(): number { const all = Chapters.flatMap(c => c.objectives.map(o => ({ o, n: c.n }))), ch = this.world.num('chapter'); return all.filter(q => q.n < ch || (q.n === ch && this.isDone(q.o))).length / all.length; }
  restore(): void { this.doneSet = new Set(this.list().filter(o => this.isDone(o)).map(o => o.id)); this.last = ''; }
  reset(): void { this.last = ''; this.doneSet.clear(); }
}
