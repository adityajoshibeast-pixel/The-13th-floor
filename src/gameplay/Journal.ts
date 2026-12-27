import docs from '../data/documents.json';
import { bus } from '../core/EventBus';
import type { WorldStateManager } from '../world/WorldStateManager';
export interface Doc { id: string; category: 'document' | 'photograph' | 'recording' | 'statement' | 'personal'; title: string; date: string; style: string; where: string; body: string }
export const Documents = docs as Record<string, Doc>;
/** Everything Morgan has read, heard or been told, in the order it was found. */
export class Journal {
  constructor(private world: WorldStateManager) {}
  static doc(id: string): Doc | null { return Documents[id] ?? null; }
  has(id: string): boolean { return this.world.is('evidence.' + id); }
  /** records a document; returns false when it was already known */
  add(id: string): boolean { if (!Documents[id] || this.has(id)) return false; this.world.increment('journal.n'); this.world.set('journal.at.' + id, this.world.num('journal.n')); this.world.set('evidence.' + id, true); bus.emit('evidence', { id }); return true; }
  entries(category?: string): Doc[] { return Object.values(Documents).filter(d => this.has(d.id) && (!category || d.category === category)).sort((a, b) => this.world.num('journal.at.' + b.id) - this.world.num('journal.at.' + a.id)); }
  /** only written evidence counts towards the endings, not the torn plan pieces */
  get count(): number { return Object.keys(Documents).filter(k => this.has(k)).length; }
  static get total(): number { return Object.keys(Documents).length; }
}
