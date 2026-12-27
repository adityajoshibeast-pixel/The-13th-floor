import type { RoomManager } from './RoomManager';
import type { WorldStateManager } from './WorldStateManager';
export type Period = 'research' | 'residential' | 'present' | 'unstable';
export const PERIODS: Record<Period, { years: string; name: string; tells: string[] }> = {
  research: { years: '1968 - 1983', name: 'Ashford Institute', tells: ['terrazzo and lino floors', 'green dado with an orange band', 'reel tape, lamps and rotary dials', 'fluorescent light'] },
  residential: { years: '1979 - 1989', name: 'Early residential', tells: ['brown carpet', 'geometric or floral wallpaper', 'green tile in the lobby', 'incandescent light', 'telephones with a dial'] },
  present: { years: '2026', name: 'Present day', tells: ['blue carpet', 'striped wallpaper', 'oak panelling', 'LED light', 'flat screens and an intercom'] },
  unstable: { years: 'all of them', name: 'Unstable reconstruction', tells: ['two periods in one room', 'numbers that disagree', 'edges that turn into drawing'] },
};
const MAP: Record<string, Record<string, Period>> = { lobby: { present: 'present', y1983: 'residential', merged: 'unstable' }, corridor12: { present: 'present', open: 'present' }, corridor13: { altered: 'unstable', y1983: 'residential' }, alt1204: { altered: 'residential' }, apt1203: { present: 'present', altered: 'unstable' }, apt1207: { y1983: 'residential' }, apt1206: { y1989: 'residential' }, stairs: { unstable: 'unstable' }, mirrorroom: { unstable: 'unstable' }, loop: { unstable: 'unstable' }, finalspace: { unstable: 'unstable' } };
/** Which period every room is showing, and safe switching between versions (never while the player is standing in the room). */
export class HistoricalVersionManager {
  private queue = new Map<string, string>();
  constructor(private rooms: RoomManager, private world: WorldStateManager) {}
  periodOf(room: string, version = this.rooms.versionOf(room)): Period { return MAP[room]?.[version] ?? (['reception3', 'spine', 'office3', 'observation', 'envarchive', 'datastore', 'chamber', 'control'].includes(room) ? 'research' : 'present'); }
  /** request a change; it is applied as soon as nobody can see it happen */
  request(room: string, version: string): void { if (this.rooms.versionOf(room) === version) { this.queue.delete(room); return; } this.queue.set(room, version); }
  update(visible: Set<string>): void { for (const [r, v] of [...this.queue]) { if (r === this.rooms.active || (visible.has(r) && this.rooms.has(r))) continue; this.queue.delete(r); void this.rooms.setVersion(r, v); } }
  /** apply everything now: only used while the screen is black or the player is elsewhere */
  async flush(): Promise<void> { for (const [r, v] of [...this.queue]) { this.queue.delete(r); await this.rooms.setVersion(r, v); } }
  get pending(): number { return this.queue.size; }
  visit(room: string): void { this.world.set('era.' + this.periodOf(room), true); }
}
