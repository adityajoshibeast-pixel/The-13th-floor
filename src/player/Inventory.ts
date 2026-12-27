import items from '../data/items.json';
import { bus } from '../core/EventBus';
export type ItemCategory = 'keys' | 'documents' | 'photographs' | 'components' | 'recordings' | 'personal';
export interface Item { id: string; name: string; category: ItemCategory; text: string; /** what is on the back or the underside */ back?: string; model: string; doc?: string; story?: boolean }
export interface Recipe { a: string; b: string; gives: string; text: string }
const ITEMS = items.items as Record<string, Omit<Item, 'id'>>, RECIPES = items.recipes as Recipe[];
/** Everything Morgan is carrying. Story items cannot be thrown away; two items can be combined when there is a recipe for them. */
export class Inventory {
  private list: string[] = []; private examined = new Set<string>();
  static def(id: string): Item | null { const d = ITEMS[id]; return d ? { id, ...d } : null; }
  add(item: string | Item): boolean { const id = typeof item === 'string' ? item : item.id; if (!ITEMS[id] || this.list.includes(id)) return false; this.list.push(id); bus.emit('item', { id }); return true; }
  remove(id: string, force = false): boolean { const i = this.list.indexOf(id); if (i < 0 || (!force && ITEMS[id]?.story)) return false; this.list.splice(i, 1); return true; }
  has(id: string): boolean { return this.list.includes(id); }
  getItems(category?: ItemCategory): Item[] { return this.list.map(i => Inventory.def(i)!).filter(i => i && (!category || i.category === category)); }
  combine(a: string, b: string): Recipe | null { if (!this.has(a) || !this.has(b) || a === b) return null; const r = RECIPES.find(q => (q.a === a && q.b === b) || (q.a === b && q.b === a)); if (!r) return null; if (ITEMS[r.gives]) { this.list = this.list.filter(i => i !== r.a && i !== r.b); this.add(r.gives); } return r; }
  markExamined(id: string): void { this.examined.add(id); }
  wasExamined(id: string): boolean { return this.examined.has(id); }
  serialize(): { items: string[]; examined: string[] } { return { items: [...this.list], examined: [...this.examined] }; }
  restore(d: unknown): void { const q = d as { items?: string[]; examined?: string[] } | null; this.list = (q?.items ?? []).filter(i => ITEMS[i]); this.examined = new Set(q?.examined ?? []); }
  reset(): void { this.list = []; this.examined.clear(); }
}
