/** Registry of every buildable cell: which code models it, which versions exist and where its doors lead. */
import { Kit, type Blueprint } from './Kit';
import { residentialCorridor } from './CorridorBuilder';
import { apt1203, apt1204, apt1206, apt1207 } from './ApartmentBuilder';
import { exterior, lobby, mail, rooftop, security } from './BuildingGenerator';
import { finalSpace, loopCorridor, mirrorRoom, stairs } from './StaircaseBuilder';
import { archive, corridorB1, electrical, laundry, storage, workshop } from './rooms/basement';
import { chamber, control, datastore, envarchive, observation, office3, reception3, spine } from './rooms/palisade';
import { lift } from './rooms/lift';
export interface RoomDef { id: string; name: string; zone: string; build: (k: Kit) => void; versions: string[]; acoustic: string; ambience: string; near: string[] }
const R = (id: string, name: string, zone: string, build: (k: Kit) => void, versions: string[], acoustic: string, ambience: string, near: string[]): RoomDef => ({ id, name, zone, build, versions, acoustic, ambience, near });
export const ROOMS: Record<string, RoomDef> = Object.fromEntries([
  R('lift', 'Main elevator', '*', lift, ['present'], 'cabin', 'lift', []),
  R('exterior', 'Ashford Residences, street', 'G', exterior, ['present'], 'street', 'rain', ['lobby']),
  R('lobby', 'Reception lobby', 'G', lobby, ['present', 'y1983', 'merged'], 'hall', 'lobby', ['exterior', 'mail', 'security']),
  R('mail', 'Mailbox alcove', 'G', mail, ['present'], 'room', 'lobby', ['lobby']),
  R('security', 'Security office', 'G', security, ['present'], 'office', 'office', ['lobby']),
  R('corridor12', 'Floor 12 corridor', '12', k => residentialCorridor(k, '12'), ['present', 'open'], 'corridor', 'corridor', ['apt1204', 'apt1203', 'apt1206', 'stairs']),
  R('apt1204', 'Apartment 1204', '12', apt1204, ['present'], 'room', 'apartment', ['corridor12']),
  R('apt1203', "Daniel Reed's apartment", '12', apt1203, ['present', 'altered'], 'room', 'apartment', ['corridor12']),
  R('apt1206', 'The hidden apartment', '12', apt1206, ['y1989'], 'room', 'clocks', ['corridor12']),
  R('stairs', 'Impossible staircase', '12', stairs, ['unstable'], 'stairwell', 'stairwell', ['corridor12', 'mirrorroom']),
  R('mirrorroom', 'Mirror room', '12', mirrorRoom, ['unstable'], 'room', 'mirrors', ['stairs']),
  R('corridor13', 'Floor 13 corridor', '13', k => residentialCorridor(k, '13'), ['altered', 'y1983'], 'corridor', 'corridor13', ['alt1204', 'apt1207']),
  R('alt1204', 'Altered Apartment 1204', '13', apt1204, ['altered'], 'room', 'altered', ['corridor13']),
  R('apt1207', "Arthur Bell's apartment, 1983", '13', apt1207, ['y1983'], 'room', 'clocks', ['corridor13']),
  R('corridorB1', 'Service corridor', 'B1', corridorB1, ['present'], 'tunnel', 'basement', ['laundry', 'workshop', 'archive', 'storage', 'electrical']),
  R('laundry', 'Laundry room', 'B1', laundry, ['present'], 'tiled', 'laundry', ['corridorB1']), R('storage', 'Storage room', 'B1', storage, ['present'], 'tunnel', 'basement', ['corridorB1']),
  R('workshop', 'Maintenance workshop', 'B1', workshop, ['present'], 'office', 'workshop', ['corridorB1']), R('electrical', 'Electrical utility room', 'B1', electrical, ['present'], 'tunnel', 'electrical', ['corridorB1']),
  R('archive', 'Building archive', 'B1', archive, ['present'], 'office', 'archive', ['corridorB1']),
  R('rooftop', 'Rooftop', 'R', rooftop, ['present'], 'street', 'roof', []),
  R('reception3', 'Research reception', 'B3', reception3, ['present'], 'office', 'lab', ['spine']), R('spine', 'PALISADE spine corridor', 'B3', spine, ['present'], 'corridor', 'lab', ['reception3', 'office3', 'envarchive', 'observation', 'datastore', 'control']),
  R('office3', 'Research office', 'B3', office3, ['present'], 'office', 'lab', ['spine']), R('observation', 'Observation room', 'B3', observation, ['present'], 'office', 'lab', ['spine', 'chamber']),
  R('envarchive', 'Environmental archive', 'B3', envarchive, ['present'], 'office', 'lab', ['spine']), R('datastore', 'Data storage room', 'B3', datastore, ['present'], 'office', 'data', ['spine']),
  R('chamber', 'Reconstruction chamber', 'B3', chamber, ['present'], 'chamber', 'chamber', ['observation']), R('control', 'Central control room', 'B3', control, ['present'], 'office', 'data', ['spine']),
  R('loop', 'Repeating corridor', 'X', loopCorridor, ['unstable'], 'corridor', 'corridor13', []),
  R('finalspace', 'Final reconstruction space', 'F', finalSpace, ['unstable'], 'chamber', 'final', []),
].map(r => [r.id, r]));
/** first room met when the lift doors open in each zone */
export const LANDING: Record<string, string> = { G: 'lobby', '12': 'corridor12', '13': 'corridor13', B1: 'corridorB1', R: 'rooftop', B3: 'reception3', F: 'finalspace' };
export function buildRoom(id: string, version: string, mode: 'full' | 'meta', flag?: (c: string) => boolean): Blueprint { const d = ROOMS[id]; const k = new Kit(id, version, mode, flag); d.build(k); return k.bp; }
export function allCells(): { id: string; version: string }[] { return Object.values(ROOMS).flatMap(r => r.versions.map(version => ({ id: r.id, version }))); }
