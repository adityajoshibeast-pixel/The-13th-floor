import * as THREE from 'three';
import { STAIR } from '../world/StaircaseBuilder';
import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
export const STAIR_ORDER = [1, 1, -1, 1, -1, 1];
/** P07. Every landing is the same landing. The lamps in the well say which way to go; the plate on the wall counts. */
export class InfiniteStaircase implements Puzzle {
  readonly id = 'P07'; n = 0; laps = 0;
  constructor(private c: Ctx) {}
  /** fold the player back into the middle storey whenever another landing is reached */
  install(): void { const y = STAIR.rise, x = STAIR.land - 0.12; this.c.portals.register({ id: 'stairs_up', room: 'stairs', crossed: p => p.y > y - 0.25 && p.x < x, delta: new THREE.Vector3(0, -y, 0), active: true, onCross: () => this.step(1) }); this.c.portals.register({ id: 'stairs_down', room: 'stairs', crossed: p => p.y < -(y - 0.25) && p.x < x, delta: new THREE.Vector3(0, y, 0), active: true, onCross: () => this.step(-1) }); }
  start(): void { this.show(); this.c.ui.hud.strip(this.c.puzzles.info(this.id).title, this.c.puzzles.info(this.id).goal, false, 8); }
  submit(dir: unknown): boolean | null { if (dir !== STAIR_ORDER[this.n]) { this.n = dir === STAIR_ORDER[0] ? 1 : 0; return false; } this.n++; return this.n >= STAIR_ORDER.length ? true : null; }
  step(dir: number): void { const c = this.c; this.laps++; if (this.laps === 1) void c.dialogue.say('landing'); if (c.puzzles.isSolved(this.id)) return; if (c.puzzles.active !== this.id) c.puzzles.start(this.id); const r = c.puzzles.submit(this.id, dir); this.show(); if (r === false) { c.audio.play('stair_fail'); c.env.flicker('stairs', 0.9, 0.8); } else c.audio.play('stair_step', { rate: 1 + this.n * 0.06 }); }
  show(): void { this.c.screens.vals.stair = this.c.puzzles.isSolved(this.id) ? 6 : this.n; const cell = this.c.rooms.cells.get('stairs'); if (cell) this.c.screens.dirty(cell.screens); }
  reset(): void { this.n = 0; if (this.c.screens) this.show(); }
  onSolved(): void { const c = this.c; this.show(); c.audio.play('unlock'); c.doors.unlock('dMirrorIn'); c.rooms.refresh(); c.ui.hud.strip(''); void c.dialogue.say('stairok'); }
}
