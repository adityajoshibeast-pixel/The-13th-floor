import { bus } from '../core/EventBus';
export type Value = string | number | boolean;
/** The building remembers: a flat key/value store plus a safe condition evaluator used by all story data. */
export class WorldStateManager {
  private data = new Map<string, Value>();
  set(key: string, value: Value): void { if (this.data.get(key) === value) return; this.data.set(key, value); bus.emit('flag', { key, value }); }
  get(key: string): Value | undefined { return this.data.get(key); }
  is(key: string): boolean { return !!this.data.get(key); }
  num(key: string): number { return Number(this.data.get(key) ?? 0); }
  increment(key: string, by = 1): number { const n = this.num(key) + by; this.set(key, n); return n; }
  delete(key: string): void { this.data.delete(key); }
  keys(prefix = ''): string[] { return [...this.data.keys()].filter(k => k.startsWith(prefix)); }
  count(prefix: string): number { return this.keys(prefix).filter(k => this.is(k)).length; }
  /** grammar: or := and ('||' and)*; and := not ('&&' not)*; not := '!' not | '(' or ')' | operand (op operand)?; `#prefix` counts truthy keys */
  evaluate(condition?: string): boolean {
    if (!condition) return true;
    const t = condition.match(/\|\||&&|>=|<=|==|!=|[!()<>]|'[^']*'|#?[\w.:@-]+/g) ?? []; let i = 0;
    const operand = (): Value => {
      const w = t[i++] ?? 'false'; if (w[0] === "'") return w.slice(1, -1); if (w[0] === '#') return this.count(w.slice(1));
      if (/^-?\d+(\.\d+)?$/.test(w)) return Number(w); if (w === 'true') return true; if (w === 'false') return false; return this.data.get(w) ?? false;
    };
    const not = (): boolean => {
      if (t[i] === '!') { i++; return !not(); }
      if (t[i] === '(') { i++; const v = or(); i++; return v; }
      const a = operand(), op = t[i];
      if (op && ['>=', '<=', '==', '!=', '<', '>'].includes(op)) { i++; const b = operand(); const x = Number(a), y = Number(b); return op === '==' ? a === b || String(a) === String(b) : op === '!=' ? String(a) !== String(b) : op === '>=' ? x >= y : op === '<=' ? x <= y : op === '<' ? x < y : x > y; }
      return !!a;
    };
    const and = (): boolean => { let v = not(); while (t[i] === '&&') { i++; const r = not(); v = v && r; } return v; };
    const or = (): boolean => { let v = and(); while (t[i] === '||') { i++; const r = and(); v = v || r; } return v; };
    return or();
  }
  serialize(): Record<string, Value> { return Object.fromEntries(this.data); }
  restore(d: Record<string, Value>): void { this.data = new Map(Object.entries(d)); }
  reset(): void { this.data.clear(); }
}
