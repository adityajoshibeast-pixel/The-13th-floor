import * as THREE from 'three';
import { clock } from '../core/Clock';
import type { Ctx } from '../core/Context';
import type { CharId } from '../characters/CharacterFactory';
interface Beat { id: string; rooms: string[]; when: string; every: number; max: number; scare?: boolean; run: (c: Ctx, room: string) => void }
const above = (c: Ctx): THREE.Vector3 => c.player.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5, 3.1, (Math.random() - 0.5) * 5));
const BEATS: Beat[] = [
  { id: 'steps', rooms: ['apt1204', 'corridor12', 'alt1204'], when: 'chapter >= 1 && !c1.slept || chapter >= 3', every: 95, max: 5, run: c => { const p = above(c); for (let i = 0; i < 5; i++) clock.after(i * 0.62, () => c.audio.play('steps_above', { at: p.clone().add(new THREE.Vector3(i * 0.6, 0, 0)), muffled: true })); } },
  { id: 'furniture', rooms: ['apt1204', 'apt1203', 'corridor12', 'mirrorroom'], when: 'c1.home', every: 140, max: 4, run: c => { c.audio.play('furniture', { at: above(c), muffled: true }); if (!c.world.is('heard.furniture')) { c.world.set('heard.furniture', true); clock.after(3.2, () => void c.dialogue.say('lk_quiet')); } } },
  { id: 'dip', rooms: ['corridor12', 'corridor13', 'corridorB1', 'lobby', 'archive', 'spine', 'laundry', 'alt1204'], when: 'chapter >= 2', every: 75, max: 30, run: (c, r) => { c.env.flicker(r, 1.1 + Math.random(), 0.55 + Math.random() * 0.3); c.audio.play('relay', { at: above(c) }); } },
  { id: 'slam', rooms: ['corridorB1', 'stairs', 'spine', 'corridor13'], when: 'chapter >= 3', every: 150, max: 4, scare: true, run: c => { const f = new THREE.Vector3(Math.sin(c.player.yaw), 0, Math.cos(c.player.yaw)).multiplyScalar(11).add(c.player.position); f.y += 1; c.audio.play('door_slam', { at: f, muffled: true, gain: 0.8 }); } },
  { id: 'chime', rooms: ['apt1204', 'corridor12', 'apt1206'], when: 'chapter >= 3 && !lift.out', every: 210, max: 3, run: c => c.audio.play('lift_chime', { at: new THREE.Vector3(0, 1.6, 0), muffled: true, gain: 1.2 }) },
  { id: 'tv', rooms: ['apt1204'], when: 'chapter >= 3 && !tv.tv1204', every: 160, max: 2, scare: true, run: c => { c.world.set('tv.tv1204', true); c.env.syncStory(); c.audio.play('switch', { at: new THREE.Vector3(8.3, 0.9, 11.6) }); c.audio.loop('tv1204', 'tv_murmur', true, { at: new THREE.Vector3(8.3, 0.9, 11.6) }); } },
  { id: 'copy', rooms: ['corridor12', 'corridorB1', 'corridor13', 'spine'], when: 'puzzle.P03', every: 190, max: 3, scare: true, run: (c, r) => void AnomalyDirector.figure(c, r) },
];
const FAR: Record<string, [number, number, number][]> = { corridor12: [[-14.5, 0, 4.1], [14.8, 0, 4.1]], corridor13: [[-14.5, 0, 4.1], [14.8, 0, 4.1]], corridorB1: [[-12, 0, 4.1], [12, 0, 4.1]], spine: [[0, 0, 23], [0, 0, 9.2]] };
/** Paces the small, unexplained things: rarely more than one a minute, never during talk or puzzles, and quieter still with reduced scares. */
export class AnomalyDirector {
  private last = new Map<string, number>(); private count = new Map<string, number>(); private next = 40;
  constructor(private c: Ctx) {}
  /** the copy PALISADE is computing, seen for a moment at the far end of a corridor */
  static async figure(c: Ctx, r: string): Promise<void> {
    const cell = c.rooms.cells.get(r), p = c.player.position, spots = (FAR[r] ?? []).filter(s => Math.hypot(s[0] - p.x, s[2] - p.z) > 10); if (!cell || !spots.length || cell.offset.x || cell.offset.z) return; const f = new THREE.Vector3(-Math.sin(c.player.yaw), 0, -Math.cos(c.player.yaw)), s = spots.find(q => (q[0] - p.x) * f.x + (q[2] - p.z) * f.z > 0); if (!s) return; const a = await c.npcs.spawn('copy', c.who.getSelected().protagonistId as CharId, cell, s, Math.atan2(p.x - s[0], p.z - s[2]), 'stand', null, false); if (!a) return; a.brain.aware = false; const gone = (): void => { c.env.flicker(r, 0.7, 1); clock.after(0.28, () => c.npcs.remove('copy')); }; const t0 = clock.time, tick = (): void => { if (!c.npcs.get('copy')) return; if (clock.time - t0 > 3.4 || c.player.position.distanceTo(new THREE.Vector3(...s)) < 8.5) gone(); else clock.after(0.15, tick); }; c.audio.play('presence', { gain: 0.7 }); tick();
  }
  update(dt: number): void {
    const c = this.c; if (c.story.busy || c.state.mode !== 'play') return; this.next -= dt; if (this.next > 0) return; const r = c.rooms.active, t = clock.time; const ok = BEATS.filter(b => b.rooms.includes(r) && (!b.scare || c.access.scares) && (this.count.get(b.id) ?? 0) < b.max && t - (this.last.get(b.id) ?? -999) > b.every && c.world.evaluate(b.when)); this.next = ok.length ? 22 + Math.random() * 30 : 6; if (!ok.length) return; const b = ok[Math.floor(Math.random() * ok.length)]; this.last.set(b.id, t); this.count.set(b.id, (this.count.get(b.id) ?? 0) + 1); b.run(c, r);
  }
  reset(): void { this.last.clear(); this.count.clear(); this.next = 40; }
  static readonly beats = BEATS.map(b => b.id);
}
