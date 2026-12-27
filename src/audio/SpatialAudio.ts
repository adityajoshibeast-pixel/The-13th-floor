import * as THREE from 'three';
import type { AudioManager, PlayOpts } from './AudioManager';
import type { RoomManager } from '../world/RoomManager';
import type { DoorSystem } from '../world/DoorSystem';
/** Positional playback with a simple rule for occlusion: a source in another room is muffled unless a door between the two stands open. */
export class SpatialAudio {
  constructor(private audio: AudioManager, private rooms: RoomManager, private doors: DoorSystem) {}
  occluded(p: THREE.Vector3): boolean { const r = this.rooms.roomAt(p), a = this.rooms.active; if (!r || r === a) return false; if (r === 'lift' || a === 'lift') return !this.doors.isOpen('lift'); for (const c of [a, r]) { const cell = this.rooms.cells.get(c); for (const q of cell?.bp.portals ?? []) { const to = cell!.resolve(q.to); if ((c === a && to === r) || (c === r && to === a)) if (!q.door || this.doors.isOpen(q.door)) return false; } } return true; }
  play(id: string, at: THREE.Vector3, o: PlayOpts = {}): void { this.audio.play(id, { ...o, at, muffled: o.muffled ?? this.occluded(at) }); }
}
