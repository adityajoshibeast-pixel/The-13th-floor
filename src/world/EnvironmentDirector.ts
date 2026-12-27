import * as THREE from 'three';
import moods from '../data/moods.json';
import { Config, type UserSettings } from '../core/Config';
import type { Atmosphere } from '../render/Atmosphere';
import type { Grade, PostFX } from '../render/PostFX';
import type { LightingRig } from '../render/LightingRig';
import type { ReflectionManager } from '../render/ReflectionManager';
import type { ScreenManager } from '../render/Screens';
import type { Cell, RoomManager } from './RoomManager';
import type { WorldStateManager } from './WorldStateManager';
interface Mood { when?: string; a?: number; b?: number; exposure?: number; grade?: Grade }
interface Flicker { room: string; t: number; dur: number; depth: number }
const ROOMS = moods.rooms as unknown as Record<string, Mood[]>, TIMES = moods.time as { when: string; t: number }[];
/** Everything about a place that follows the story: lamp levels, colour, clocks, televisions, the delay in the mirrors, power dips. */
export class EnvironmentDirector {
  private flick: Flicker[] = []; private level = new Map<string, { a: number; b: number }>(); private exp = 1; private extra = 0; /** 0 = calm, 1 = the building is awake */ unrest = 0;
  constructor(private rooms: RoomManager, private world: WorldStateManager, private fx: PostFX, private atm: Atmosphere, private refl: ReflectionManager, private screens: ScreenManager, private rig: LightingRig, private settings: () => UserSettings) {}
  mood(room: string): Mood { return (ROOMS[room] ?? []).find(m => !m.when || this.world.evaluate(m.when)) ?? {}; }
  lampOn(room: string): boolean { return this.world.get('lamp.' + room) !== false; }
  setLamp(room: string, on: boolean): void { this.world.set('lamp.' + room, on); }
  target(room: string): { a: number; b: number } { const m = this.mood(room); return { a: m.a ?? 1, b: this.lampOn(room) ? m.b ?? m.a ?? 1 : 0 }; }
  /** apply story state at once (after loading, teleporting or a cut) */
  snap(): void { for (const c of this.rooms.cells.values()) this.level.set(c.id, this.target(c.id)); this.exp = this.mood(this.rooms.active).exposure ?? 1; this.fx.setGrade(this.mood(this.rooms.active).grade ?? {}); }
  onCell(c: Cell): void { this.level.set(c.id, this.target(c.id)); this.push(c); }
  enter(room: string): void { this.fx.setGrade(this.mood(room).grade ?? {}); this.syncStory(); }
  /** clocks, televisions, mirror delay: derived from flags only, so it is safe to call at any time */
  syncStory(): void {
    const w = this.world, v = this.screens.vals; const t = TIMES.find(q => w.evaluate(q.when)); if (t) v.tod = t.t; v.tv.tv1204 = w.is('tv.tv1204'); v.run = w.is('c5.resumed') ? Math.min(99.9, 97.4 + w.count('evidence.') * 0.02 + (w.num('chapter') >= 6 ? 1.6 : 0)) : 97; Config.puzzle.runClocks.forEach(([, h], n) => { v.clocks['lab_clock' + (2 - n)] = { h, m: 0 }; });
    this.atm.setGrid(w.is('puzzle.P12') || w.num('chapter') >= 7 ? 1 : 0); const a = this.settings().access, late = w.is('anomaly.late_mirror') && w.get('anomaly.late_mirror') === 'active' && !a.reducedScares && !a.reducedMotion; this.refl.setDelay(!late ? 0 : this.rooms.active === 'alt1204' ? Config.mirror.storyDelay : Config.mirror.lateDelay); for (const c of this.rooms.cells.values()) for (const s of c.screens) if (s.next > 1e8) s.next = 0;
  }
  /** a dip in the supply; becomes a slow dim when flashing effects are off */
  flicker(room: string, dur = 1.2, depth = 0.75): void { this.flick.push({ room, t: 0, dur, depth }); }
  surge(v: number): void { this.extra = v; }
  private push(c: Cell): void { const l = this.level.get(c.id); if (!l) return; (c.u.uLG.value as THREE.Vector2).set(l.a, l.b); }
  update(dt: number, t: number): void {
    const k = 1 - Math.exp(-dt * 5), flash = this.settings().access.flashingEffects; for (const c of this.rooms.cells.values()) { const q = this.target(c.id), l = this.level.get(c.id) ?? { ...q }; l.a += (q.a - l.a) * k; l.b += (q.b - l.b) * (1 - Math.exp(-dt * 14)); this.level.set(c.id, l); let m = 1; for (const f of this.flick) if (f.room === c.id || f.room === '*') { const p = f.t / f.dur, env = Math.sin(Math.min(1, p) * Math.PI); m *= flash ? 1 - f.depth * env * (Math.sin(f.t * 43) * Math.sin(f.t * 17.3) > -0.1 ? 1 : 0.15) : 1 - f.depth * 0.6 * env; } if (this.unrest > 0) m *= 1 - 0.06 * this.unrest * (0.5 + 0.5 * Math.sin(t * 0.9) * Math.sin(t * 2.3)); (c.u.uLG.value as THREE.Vector2).set(l.a * m, l.b * m); }
    for (const f of this.flick) f.t += dt; this.flick = this.flick.filter(f => f.t < f.dur); const e = (this.mood(this.rooms.active).exposure ?? 1) * (1 + this.extra) * this.settings().brightness; this.exp += (e - this.exp) * (1 - Math.exp(-dt * 2.2)); this.fx.setExposure(this.exp * Config.render.exposure); this.extra *= Math.exp(-dt * 1.5); void this.rig;
  }
}
