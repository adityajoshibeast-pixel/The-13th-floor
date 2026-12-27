import * as THREE from 'three';
import type { DoorSystem } from './DoorSystem';
import type { Cell, RoomManager } from './RoomManager';
import type { PlayerController } from '../player/PlayerController';
import { bus } from '../core/EventBus';
/** an invisible fold: when the player crosses it, the player is moved by an exact amount into an identical piece of space */
export interface Portal { id: string; room: string; /** true once the player has crossed */ crossed: (p: THREE.Vector3) => boolean; delta: THREE.Vector3; active: boolean; onCross?: () => void }
interface Link { id: string; from: string; to: string; door: string; destDoor: string; offset: THREE.Vector3; state: 'open' | 'home' }
/** Seamless impossible connections. Folds translate the player inside one cell; links place a whole destination cell behind a door and re-centre the world once the door has shut behind the player. */
export class PortalSystem {
  private portals = new Map<string, Portal>(); private links = new Map<string, { to: string; destDoor: string; when?: () => boolean }>(); private live: Link | null = null; private cool = 0; onRehome: ((room: string, d: THREE.Vector3) => void) | null = null; onShift: ((d: THREE.Vector3) => void) | null = null;
  constructor(private rooms: RoomManager, private doors: DoorSystem, private player: PlayerController) {}
  register(p: Portal): void { this.portals.set(p.id, p); }
  /** connect a door to a door in another room */
  link(sourceId: string, destinationId: string, destRoom = '', when?: () => boolean): void { this.links.set(sourceId, { to: destRoom, destDoor: destinationId, when }); }
  activate(id: string): void { const p = this.portals.get(id); if (p) p.active = true; }
  deactivate(id: string): void { const p = this.portals.get(id); if (p) p.active = false; }
  isActive(id: string): boolean { return !!this.portals.get(id)?.active; }
  transformPlayer(portalId: string): boolean { const p = this.portals.get(portalId); if (!p || !p.active) return false; this.player.translate(p.delta.x, p.delta.y, p.delta.z); this.onShift?.(p.delta); this.cool = 0.08; p.onCross?.(); return true; }
  get linked(): boolean { return !!this.live; }
  /** called before a door opens. Places the destination so that both doorways coincide. */
  async prepare(doorId: string): Promise<boolean> {
    const l = this.links.get(doorId); if (!l) return true; if (l.when && !l.when()) return false; if (this.live) return this.live.door === doorId; const d = this.doors.doors.get(doorId); if (!d) return false; const src = d.cell, from = new THREE.Vector3(d.def.x + src.offset.x, 0, d.def.z + src.offset.z); let c: Cell | null | undefined = this.rooms.cells.get(l.to); if (!c) c = await this.rooms.load(l.to); if (!c) return false; const q = c.bp.doors.find(x => x.id === l.destDoor); if (!q) return false; for (const o of [...this.doors.doors.values()]) if (o.cell === c && o.def.id !== doorId) this.doors.close(o.def.id, true);
    const off = new THREE.Vector3(from.x - q.x, 0, from.z - q.z); this.rooms.place(c, off.x, off.z); this.rooms.links[src.id] = l.to; this.rooms.links[l.to] = src.id; this.doors.setGhost(l.destDoor, true); this.live = { id: doorId, from: src.id, to: l.to, door: doorId, destDoor: l.destDoor, offset: off, state: 'open' }; return true;
  }
  update(dt: number): void {
    this.cool = Math.max(0, this.cool - dt); const p = this.player.position, L = this.live; if (this.cool <= 0) for (const q of this.portals.values()) if (q.active && q.room === this.rooms.active && q.crossed(p)) { this.transformPlayer(q.id); break; } if (!L) return; const d = this.doors.doors.get(L.door); if (!d) { this.live = null; return; } const w = this.doors.worldPos(d), dist = Math.hypot(p.x - w.x, p.z - w.z); if (this.rooms.active === L.to && dist > 1.25 && d.target === 1) this.doors.close(L.door); if (this.rooms.active === L.to && d.t === 0 && d.target === 0) this.rehome(L); else if (this.rooms.active === L.from && d.t === 0 && d.target === 0 && !d.opening) this.undo(L);
  }
  /** the door has shut: forget the old place and bring the new one back to its own coordinates */
  private rehome(L: Link): void {
    this.live = null; const c = this.rooms.cells.get(L.to); if (!c) return; const dx = -L.offset.x, dz = -L.offset.z; this.rooms.links = {}; this.rooms.unload(L.from); this.rooms.clear(['lift', L.to]); this.rooms.place(c, 0, 0); this.player.translate(dx, 0, dz); const v = new THREE.Vector3(dx, 0, dz); this.onShift?.(v); this.doors.setGhost(L.destDoor, false); this.rooms.setActive(L.to); this.onRehome?.(L.to, v); bus.emit('enterRoom', { room: L.to, from: L.from });
  }
  private undo(L: Link): void { this.live = null; this.rooms.links = {}; this.doors.setGhost(L.destDoor, false); this.rooms.unload(L.to); }
  reset(): void { this.live = null; this.cool = 0; }
}
