import type { ElevatorSystem } from './ElevatorSystem';
import type { RoomManager } from './RoomManager';
import type { WorldStateManager } from './WorldStateManager';
import { LANDING } from './WorldBuilder';
export interface FloorRule { when: string; no: string }
/** which condition opens each floor, and what Morgan says when it does not */
export const FLOOR_RULES: Record<string, FloorRule> = {
  G: { when: 'true', no: '' }, '12': { when: 'true', no: '' }, B1: { when: 'pass.b1', no: 'B1 needs a staff pass.' }, '13': { when: 'lift.has13 && (chapter == 2 || lift13.day)', no: 'The red button is dark. Nothing happens.' }, B3: { when: 'lift.hasB3', no: 'Nothing happens.' }, R: { when: 'puzzle.P12', no: 'The roof is locked.' },
};
const VERSIONS: Record<string, Record<string, Record<string, string>>> = { G: { present: { lobby: 'present' }, y1983: { lobby: 'y1983' }, merged: { lobby: 'merged' } }, '12': { present: { corridor12: 'present' }, open: { corridor12: 'open' } }, '13': { altered: { corridor13: 'altered' }, y1983: { corridor13: 'y1983' } } };
/** Knows which floors can be reached and which version of each one is standing at the moment. */
export class FloorManager {
  private version: Record<string, string> = { G: 'present', '12': 'present', '13': 'altered', B1: 'present', B3: 'present', R: 'present', F: 'unstable' };
  constructor(private lift: ElevatorSystem, private rooms: RoomManager, private world: WorldStateManager) {}
  getCurrentFloor(): string { return this.rooms.zone; }
  isAccessible(id: string): boolean { const r = FLOOR_RULES[id]; return !!r && this.world.evaluate(r.when) && !this.world.is('lift.out'); }
  refusal(id: string): string { if (this.world.is('lift.out')) return 'OUT OF SERVICE. The panel is dead.'; return FLOOR_RULES[id]?.no || (/^\d+$/.test(id) ? 'That floor needs a resident\u2019s key.' : 'Nothing happens.'); }
  accessible(): string[] { return Object.keys(FLOOR_RULES).filter(f => this.isAccessible(f)); }
  sync(): void { this.lift.setAvailableFloors(this.accessible()); }
  /** ride the lift there */
  requestFloor(id: string): boolean { this.sync(); if (!this.isAccessible(id) || !LANDING[id]) return false; this.lift.selectFloor(id); return true; }
  getVersion(id: string): string { return this.version[id] ?? 'present'; }
  async setVersion(id: string, version: string): Promise<void> { const v = VERSIONS[id]?.[version]; if (!v) return; this.version[id] = version; for (const [r, q] of Object.entries(v)) await this.rooms.setVersion(r, q); }
  serialize(): Record<string, string> { return { ...this.version }; }
  restore(d: Record<string, string> | undefined): void { if (d) this.version = { ...this.version, ...d }; }
}
