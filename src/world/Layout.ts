import data from '../data/rooms.json';
export interface Landmark { id: string; floor: string; position: [number, number, number]; rotation: number; roomId: string; version: string; cameraTarget: [number, number, number]; chapterAvailability: [number, number] }
export interface RoomInfo { id: string; name: string; floor: string; zone: string; versions: string[]; acoustic: string; ambience: string; near: string[]; chapters: [number, number]; bounds: [number, number, number, number][]; doors: { id: string; x: number; z: number; axis: string; w: number }[]; discoveries: string[] }
/** Every named place in the building. Generated from the room builders by tools/assets/build_rooms.mjs, so it can never drift from the geometry. */
export const Landmarks = data.landmarks as unknown as Landmark[];
export const RoomList = data.rooms as unknown as RoomInfo[];
const L = new Map(Landmarks.map(l => [l.id, l])), R = new Map(RoomList.map(r => [r.id, r]));
export const landmark = (id: string): Landmark | undefined => L.get(id);
export const room = (id: string): RoomInfo | undefined => R.get(id);
export const landmarksIn = (roomId: string): Landmark[] => Landmarks.filter(l => l.roomId === roomId);
/** a safe standing place in a room: the first landmark */
export const safeMark = (roomId: string): Landmark | undefined => Landmarks.find(l => l.roomId === roomId);
/** rooms where a saved position would not make sense later (they fold, repeat or are only linked for a moment) */
export const UNSTABLE = new Set(['stairs', 'loop']);
