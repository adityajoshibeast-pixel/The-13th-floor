import data from '../data/puzzles.json';
import { bus } from '../core/EventBus';
import type { WorldStateManager } from '../world/WorldStateManager';
export interface PuzzleInfo { title: string; chapter: number; room: string; goal: string; hints: string[]; solved: string; failed: string; optional?: boolean }
export const PuzzleData = data as Record<string, PuzzleInfo>;
export interface Puzzle {
  readonly id: string; /** opens the puzzle's interface or arms it in the world */ start(): void;
  /** true = solved, false = wrong, null = accepted but not finished */ submit(input: unknown): boolean | null;
  reset(): void; serialize?(): unknown; restore?(d: unknown): void; /** called once when solved, for rewards */ onSolved?(): void;
}
export type PuzzleStatus = 'locked' | 'open' | 'active' | 'solved';
export interface PuzzleState { status: PuzzleStatus; attempts: number; hint: number }
/** Registry and life cycle of all fifteen main and five optional puzzles. Completion lives in world state, so it is saved with everything else. */
export class PuzzleManager {
  private list = new Map<string, Puzzle>(); private st = new Map<string, PuzzleState>(); active: string | null = null; onFeedback: ((id: string, ok: boolean, text: string) => void) | null = null;
  constructor(private world: WorldStateManager) {}
  register(p: Puzzle): void { this.list.set(p.id, p); if (!this.st.has(p.id)) this.st.set(p.id, { status: 'locked', attempts: 0, hint: 0 }); }
  ids(): string[] { return [...this.list.keys()]; }
  get(id: string): Puzzle | undefined { return this.list.get(id); }
  info(id: string): PuzzleInfo { return PuzzleData[id]; }
  isSolved(id: string): boolean { return this.world.is('puzzle.' + id); }
  start(id: string): boolean { const p = this.list.get(id), s = this.st.get(id); if (!p || !s || this.isSolved(id)) return false; s.status = 'active'; this.active = id; this.world.set('seen.' + id, true); p.start(); return true; }
  leave(id: string): void { const s = this.st.get(id); if (s && s.status === 'active') s.status = 'open'; if (this.active === id) this.active = null; }
  submit(id: string, input: unknown): boolean | null {
    const p = this.list.get(id), s = this.st.get(id); if (!p || !s) return false; if (this.isSolved(id)) return true; const r = p.submit(input); if (r === true) this.complete(id); else if (r === false) { s.attempts++; const t = this.info(id).failed; if (t) this.onFeedback?.(id, false, t); bus.emit('puzzleFailed', { id }); } return r;
  }
  getState(id: string): PuzzleState { const s = this.st.get(id) ?? { status: 'locked', attempts: 0, hint: 0 }; return this.isSolved(id) ? { ...s, status: 'solved' } : { ...s }; }
  /** hints get more explicit: 1 = where to look, 2 = how it works, 3 = the answer */
  getHint(id: string, level?: number): string { const s = this.st.get(id), h = this.info(id).hints; const l = Math.max(1, Math.min(h.length, level ?? (s?.hint ?? 0) + 1)); if (s) s.hint = Math.max(s.hint, l); return h[l - 1]; }
  complete(id: string): void { const p = this.list.get(id), s = this.st.get(id); if (!p || !s || this.isSolved(id)) return; s.status = 'solved'; this.world.set('puzzle.' + id, true); if (this.active === id) this.active = null; p.onSolved?.(); this.onFeedback?.(id, true, this.info(id).solved); bus.emit('puzzleSolved', { id }); }
  reset(id: string): void { this.list.get(id)?.reset(); const s = this.st.get(id); if (s && s.status !== 'solved') s.attempts = 0; }
  solvedCount(optional: boolean): number { return this.ids().filter(i => !!PuzzleData[i].optional === optional && this.isSolved(i)).length; }
  serialize(): unknown { return Object.fromEntries([...this.list].map(([k, p]) => [k, { s: this.st.get(k), d: p.serialize?.() ?? null }])); }
  restore(d: unknown): void { const q = (d ?? {}) as Record<string, { s?: PuzzleState; d?: unknown }>; for (const [k, p] of this.list) { const e = q[k]; this.st.set(k, { status: 'locked', attempts: 0, hint: 0, ...(e?.s ?? {}) }); const s = this.st.get(k)!; if (s.status === 'active') s.status = 'open'; p.reset(); if (e?.d) p.restore?.(e.d); } this.active = null; }
  resetAll(): void { for (const [k, p] of this.list) { p.reset(); this.st.set(k, { status: 'locked', attempts: 0, hint: 0 }); } this.active = null; }
}
