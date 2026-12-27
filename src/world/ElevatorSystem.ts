import * as THREE from 'three';
import { Config } from '../core/Config';
import { bus } from '../core/EventBus';
import { clock } from '../core/Clock';
import type { Cell, RoomManager } from './RoomManager';
import type { MaterialLibrary } from '../render/MaterialLibrary';
import type { ScreenManager } from '../render/Screens';
import type { Colliders } from './Colliders';
import { LANDING } from './WorldBuilder';
export type LiftState = 'idle' | 'doorsOpening' | 'doorsOpen' | 'doorsClosing' | 'moving' | 'arriving' | 'transitioning';
const ORDER = ['B3', 'B1', 'G', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', 'R'];
/** The lift never moves: the building is streamed around it while the indicator and the sound tell the story. */
export class ElevatorSystem {
  private state: LiftState = 'idle'; private floor = 'G'; private t = 0; private openFor = 0; private available = new Set<string>(['G', '12']); private busy = false; at = 'G';
  sound: ((id: string) => void) | null = null; loop: ((on: boolean) => void) | null = null; /** story hook: return a replacement floor, null to refuse, or undefined for the normal rule */ intercept: ((f: string) => string | null | undefined) | null = null; onArrive: ((f: string) => void | Promise<void>) | null = null; onRefuse: ((f: string) => void) | null = null; onDepart: ((f: string) => void) | null = null; shake = 0; /** story: keep the doors open however long nobody comes */ holdOpen = false;
  private skin: THREE.MeshStandardMaterial | null = null; private from: Cell | null = null; /** the sliding doors on the landing side, drawn with the landing even while the cabin behind them is not */ readonly outer = new THREE.Group();
  constructor(private rooms: RoomManager, private screens: ScreenManager, private col: Colliders, private player: () => THREE.Vector3, private lib: MaterialLibrary) {}
  /** the outer doors belong to the landing they face: they take its light, and they are brass wherever it is still 1983 */
  dress(cell: Cell): void {
    const lift = this.rooms.cells.get('lift'); if (!lift || LANDING[this.rooms.zone] !== cell.id) return; const m = this.lib.surface(cell.version === 'y1983' ? 'brass' : 'steel', cell.u, 'dyn', false) as THREE.MeshStandardMaterial, env = (cell.group.userData as { env?: THREE.Texture }).env; if (env) m.envMap = env;
    if (this.from !== lift) { this.outer.clear(); this.outer.name = 'landing doors'; for (const n of ['lift_lL', 'lift_lR']) { const g = lift.dyn.get(n); if (g) this.outer.add(g); } this.from = lift; } this.outer.traverse(o => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = m; }); this.skin?.dispose(); this.skin = m;
  }
  init(): void { this.col.addDynamic('liftdoor', { x: 0, z: -0.07, w: 1.04, d: 0.1, y0: 0, y1: 2.1, ry: 0 }); this.pose(); }
  getState(): LiftState { return this.state; } getCurrentFloor(): string { return this.floor; } get open(): boolean { return this.t > 0.02; } get idle(): boolean { return !this.busy; }
  setAvailableFloors(f: string[]): void { this.available = new Set(f); } availableFloors(): string[] { return [...this.available]; }
  private set(s: LiftState): void { this.state = s; bus.emit('lift', { state: s, floor: this.floor }); }
  inside(p = this.player()): boolean { return Math.abs(p.x) < 1.0 && p.z > -2.1 && p.z < -0.05; }
  private label(s: string): void { this.screens.vals.lift = s; for (const c of this.rooms.cells.values()) for (const q of c.screens) if (q.def.kind === 'ind' || q.def.kind === 'dial13') q.next = 0; }
  light(f: string, on: boolean): void { if (on) this.screens.vals.liftLit.add(f); else this.screens.vals.liftLit.delete(f); const c = this.rooms.cells.get('lift'); for (const q of c?.screens ?? []) if (q.def.kind === 'btn:' + f) q.next = 0; }
  clearLights(): void { for (const f of [...this.screens.vals.liftLit]) this.light(f, false); }
  place(f: string): void { this.floor = this.at = f; this.t = 0; this.busy = false; this.state = 'idle'; this.label(f); this.pose(); }
  /** pressed on the landing */
  async call(floor = this.at): Promise<void> {
    if (this.busy) return; if (this.state === 'doorsOpen' || this.state === 'doorsOpening') { this.openFor = 0; return; } if (this.state === 'doorsClosing') { this.openDoors(); return; } this.busy = true; this.light('call', true);
    if (this.floor !== floor) { const a = ORDER.indexOf(this.floor), b = ORDER.indexOf(floor), n = Math.min(4, Math.max(1, Math.abs(a - b))); for (let i = n; i > 0; i--) { this.label(ORDER[Math.max(0, Math.min(ORDER.length - 1, b + (a > b ? i : -i)))] ?? floor); await clock.wait(0.55); } this.floor = floor; this.label(floor); } this.sound?.('lift_chime'); await clock.wait(0.35); this.light('call', false); this.busy = false; this.openDoors();
  }
  openDoors(): void { if (this.state === 'moving' || this.state === 'transitioning') return; if (this.t < 1) { this.set('doorsOpening'); this.sound?.('lift_doors'); } this.openFor = 0; }
  closeDoors(): void { if (this.t > 0 && this.state !== 'doorsClosing') { this.set('doorsClosing'); this.sound?.('lift_doors'); } }
  /** pressed inside the cabin */
  selectFloor(f: string): void {
    if (this.busy) return; let to: string = f; const r = this.intercept?.(f); if (r === null) return; if (typeof r === 'string') to = r; else if (!this.available.has(f)) { this.sound?.('lift_deny'); this.light(f, true); clock.after(0.6, () => this.light(f, false)); this.onRefuse?.(f); return; } if (to === this.at && r === undefined) { this.openDoors(); return; } void this.travel(f, to);
  }
  private async doorsShut(): Promise<void> { this.closeDoors(); while (this.t > 0) { await clock.wait(0.1); if (this.state === 'doorsOpening' || this.state === 'doorsOpen') { if (this.openFor > 2.5) this.closeDoors(); } } }
  async travel(shown: string, to: string, opts: { seconds?: number; label?: string[] } = {}): Promise<void> {
    this.busy = true; this.sound?.('lift_button'); this.light(shown, true); await clock.wait(0.35); await this.doorsShut(); this.set('moving'); this.onDepart?.(to); this.loop?.(true); this.sound?.('lift_start');
    const a = ORDER.indexOf(this.at), b = ORDER.indexOf(to), dist = Math.max(1, Math.abs(a - b)), secs = opts.seconds ?? Math.min(Config.elevator.maxTravel, Math.max(Config.elevator.minTravel, dist * Config.elevator.secondsPerFloor)); this.set('transitioning'); const seq = opts.label ?? Array.from({ length: dist }, (_, i) => ORDER[a + Math.sign(b - a) * (i + 1)] ?? to), load = this.stream(to); this.shake = 1; for (const s of seq) { await clock.wait(secs / seq.length); this.label(s); } await load; this.shake = 0; this.floor = this.at = to; this.set('arriving'); this.loop?.(false); this.sound?.('lift_stop'); this.label(to === 'F' ? '13' : to); await clock.wait(0.5); await this.onArrive?.(to); this.sound?.('lift_chime'); this.light(shown, false); await clock.wait(0.3); this.busy = false; this.openDoors();
  }
  /** swap the building outside the closed doors */
  async stream(to: string): Promise<void> { const zone = to; this.rooms.clear(['lift']); this.rooms.zone = zone; this.rooms.active = 'lift'; this.rooms.links = {}; const l = LANDING[zone]; if (l) { await this.rooms.load(l); for (const n of this.rooms.neighbours(l).filter(n => n !== 'lift').slice(0, 2)) this.rooms.preload(n); } }
  /** only the landing in front of the doors ever sees them */
  showOuter(visible: Set<string>): void { this.outer.visible = visible.has(LANDING[this.rooms.zone] ?? ''); }
  private pose(): void { const c = this.rooms.cells.get('lift'), o = this.t * this.t * (3 - 2 * this.t) * 0.5; if (c) for (const n of ['c', 'l']) { const L = c.dyn.get(`lift_${n}L`), R = c.dyn.get(`lift_${n}R`); if (L) L.position.x = -0.26 - o; if (R) R.position.x = 0.26 + o; } this.col.setDynamic('liftdoor', { on: this.t < 0.75 }); }
  update(dt: number): void {
    const p = this.player(), block = Math.abs(p.x) < 0.75 && p.z > -0.5 && p.z < 0.45; if (this.state === 'doorsOpening') { this.t = Math.min(1, this.t + dt / Config.elevator.doorSeconds); this.pose(); if (this.t >= 1) this.set('doorsOpen'); } else if (this.state === 'doorsClosing') { if (block) { this.set('doorsOpening'); return; } this.t = Math.max(0, this.t - dt / Config.elevator.doorSeconds); this.pose(); if (this.t <= 0) this.set('idle'); } else if (this.state === 'doorsOpen') { this.openFor += dt; if (!this.holdOpen && this.openFor > Config.elevator.autoClose && !block && !this.busy && !this.inside()) this.closeDoors(); }
  }
}
