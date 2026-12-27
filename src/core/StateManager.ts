export type Mode = 'boot' | 'menu' | 'select' | 'loading' | 'play' | 'dialogue' | 'puzzle' | 'overlay' | 'pause' | 'cinematic' | 'ending' | 'benchmark' | 'lost';
/** High level application mode with a small stack, so overlays return to where they came from. */
export class StateManager {
  private stack: Mode[] = ['boot']; private listeners = new Set<(now: Mode, before: Mode) => void>();
  get mode(): Mode { return this.stack[this.stack.length - 1]; }
  get playing(): boolean { return this.mode === 'play'; }
  /** game time advances in these modes */ get running(): boolean { return ['play', 'dialogue', 'puzzle', 'cinematic', 'ending', 'select', 'menu', 'benchmark'].includes(this.mode); }
  onChange(fn: (now: Mode, before: Mode) => void): void { this.listeners.add(fn); }
  set(m: Mode): void { const b = this.mode; this.stack = [m]; this.fire(b); }
  push(m: Mode): void { const b = this.mode; if (b === m) return; this.stack.push(m); this.fire(b); }
  pop(m?: Mode): void { const b = this.mode; if (m) { const i = this.stack.lastIndexOf(m); if (i > 0) this.stack.splice(i, 1); } else if (this.stack.length > 1) this.stack.pop(); this.fire(b); }
  has(m: Mode): boolean { return this.stack.includes(m); }
  private fire(b: Mode): void { if (b !== this.mode) for (const l of this.listeners) l(this.mode, b); }
}
