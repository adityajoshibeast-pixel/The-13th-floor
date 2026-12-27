import type { WorldStateManager } from '../world/WorldStateManager';
import { Documents } from './Journal';
export interface Connection { a: string; b: string; id: string; text: string }
/** pairs that belong together, and what follows from them */
export const Connections: Connection[] = [
  { id: 'who_reconnected', a: 'liftnote', b: 'powerlog', text: 'Evelyn joined up Circuit 13 on Thursday at 16:20. The meter has not rested since. It draws the most when I am at home.' },
  { id: 'same_voice', a: 'phone', b: 'tape1', text: 'The voice on the telephone and the voice on the receiver are one person. Dr Ward was recording herself up to the last minute.' },
  { id: 'arthur_dead', a: 'st_arthur', b: 'microfilm', text: 'Arthur Bell died in June 1998. I drank his tea on Saturday.' },
  { id: 'eleanor_1983', a: 'lobbypair', b: 'registry', text: 'HAYES E., COMPLETE, 1983. She has never left that desk because she has never been anywhere else.' },
  { id: 'missing_flat', a: 'directory', b: 'amended', text: '"Apartment 1206 - strike." The directory has no line for it because somebody ordered the plans to forget it.' },
  { id: 'my_copy', a: 'cctv', b: 'copy', text: 'The person in the archive at 03:20 was not me. It was as much of me as had been finished.' },
  { id: 'nursery', a: 'nursery', b: 'ward_journal', text: 'The first room was her own. She did not want to bring back the dead. She wanted to see the light come in.' },
  { id: 'fourth_line', a: 'options', b: 'clara_diary', text: '"It makes rooms, and rooms are lonely, so it puts people in them." The fourth course is not a year. It is a reason.' },
];
/** Links between pieces of evidence. Finding one is optional and is remembered as an insight. */
export class EvidenceBoard {
  constructor(private world: WorldStateManager) {}
  has(id: string): boolean { return this.world.is('insight.' + id); }
  connect(a: string, b: string): Connection | null { const c = Connections.find(q => (q.a === a && q.b === b) || (q.a === b && q.b === a)); if (!c || !this.world.is('evidence.' + a) || !this.world.is('evidence.' + b)) return null; this.world.set('insight.' + c.id, true); return c; }
  found(): Connection[] { return Connections.filter(c => this.has(c.id)); }
  /** documents that still have something to say to another document already found */
  openEnds(): string[] { return [...new Set(Connections.filter(c => !this.has(c.id) && this.world.is('evidence.' + c.a) && this.world.is('evidence.' + c.b)).flatMap(c => [c.a, c.b]))]; }
  get pinned(): string[] { return Object.keys(Documents).filter(k => this.world.is('evidence.' + k)); }
}
