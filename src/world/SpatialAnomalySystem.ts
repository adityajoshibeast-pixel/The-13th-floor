import data from '../data/anomalies.json';
import { bus } from '../core/EventBus';
import type { WorldStateManager } from './WorldStateManager';
export interface AnomalyEffect { set?: Record<string, boolean | number | string>; mirror?: number; version?: [string, string, string]; portal?: string; grid?: number }
export interface Anomaly { id: string; name: string; room: string; trigger: string; resolve: string; effect: AnomalyEffect; why: string }
export type AnomalyPhase = 'dormant' | 'active' | 'resolved';
/** Every impossible thing in the building, with the story reason that starts it and the one that ends it. Effects are applied by handlers, never at random. */
export class SpatialAnomalySystem {
  private list = new Map<string, Anomaly>(); private state = new Map<string, AnomalyPhase>(); onEffect: ((a: Anomaly, on: boolean) => void) | null = null;
  constructor(private world: WorldStateManager) { for (const a of data as unknown as Anomaly[]) this.register(a); }
  register(a: Anomaly): void { this.list.set(a.id, a); this.state.set(a.id, 'dormant'); }
  canTrigger(id: string): boolean { const a = this.list.get(id); return !!a && this.state.get(id) === 'dormant' && this.world.evaluate(a.trigger) && !(a.resolve && this.world.evaluate(a.resolve)); }
  trigger(id: string): boolean { if (!this.canTrigger(id)) return false; const a = this.list.get(id)!; this.state.set(id, 'active'); for (const [k, v] of Object.entries(a.effect.set ?? {})) this.world.set(k, v); this.world.set('anomaly.' + id, 'active'); this.onEffect?.(a, true); bus.emit('anomaly', { id, phase: 'start' }); return true; }
  resolve(id: string): boolean { const a = this.list.get(id); if (!a || this.state.get(id) !== 'active') return false; this.state.set(id, 'resolved'); this.world.set('anomaly.' + id, 'resolved'); this.onEffect?.(a, false); bus.emit('anomaly', { id, phase: 'end' }); return true; }
  getState(): Record<string, AnomalyPhase> { return Object.fromEntries(this.state); }
  isActive(id: string): boolean { return this.state.get(id) === 'active'; }
  get(id: string): Anomaly | undefined { return this.list.get(id); }
  all(): Anomaly[] { return [...this.list.values()]; }
  /** re-evaluate after every change of world state */
  update(): void { for (const a of this.list.values()) { const s = this.state.get(a.id); if (s === 'dormant' && this.canTrigger(a.id)) this.trigger(a.id); else if (s === 'active' && a.resolve && this.world.evaluate(a.resolve)) this.resolve(a.id); } }
  /** rebuild from saved flags without firing story events twice */
  restore(): void { for (const a of this.list.values()) { const v = this.world.get('anomaly.' + a.id); const s: AnomalyPhase = v === 'active' || v === 'resolved' ? v : 'dormant'; this.state.set(a.id, s); if (s === 'active') this.onEffect?.(a, true); else if (s === 'resolved') this.onEffect?.(a, false); } }
  reset(): void { for (const k of this.state.keys()) this.state.set(k, 'dormant'); }
}
