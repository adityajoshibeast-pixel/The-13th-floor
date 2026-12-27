import type * as THREE from 'three';
import type { AssetManager } from './AssetManager';
import type { RoomManager } from '../world/RoomManager';
import { Config } from './Config';
/** Watches memory: how much is loaded, what it is made of, and when distant rooms have to go early. */
export class ResourceManager {
  constructor(private renderer: THREE.WebGLRenderer, private assets: AssetManager, private rooms: RoomManager) {}
  stats(): { geometries: number; textures: number; programs: number; estimateMB: number; cells: number; heapMB: number } { const i = this.renderer.info, m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length ?? 0, estimateMB: Math.round(this.rooms.getMemoryEstimate()), cells: this.rooms.cells.size, heapMB: m ? Math.round(m.usedJSHeapSize / 1048576) : 0 }; }
  /** over budget: drop every cell that is neither active nor adjacent */
  update(): void { if (this.rooms.getMemoryEstimate() < Config.streaming.memoryBudgetMB) return; const keep = new Set([this.rooms.active, 'lift', ...this.rooms.neighbours(this.rooms.active)]); for (const id of this.rooms.getActiveRooms()) if (!keep.has(id)) { this.rooms.unload(id); return; } }
  get busy(): boolean { return this.assets.inflight > 0; }
}
