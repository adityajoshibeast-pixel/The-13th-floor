import * as THREE from 'three';
import { ANCHOR_VARIANTS } from '../render/Screens';
import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
export const ANCHOR_IDS = ['number', 'clock', 'wall', 'painting', 'window'] as const; export type AnchorId = (typeof ANCHOR_IDS)[number];
export const ANCHOR_SOLUTION: Record<AnchorId, number> = { number: 2, clock: 1, wall: 0, painting: 0, window: 3 }; const START: Record<AnchorId, number> = { number: 0, clock: 2, wall: 2, painting: 2, window: 1 };
/** P15. Five anchors in an unfinished room; give each its true year and the room holds still. */
export class RealityRestoration implements Puzzle {
  readonly id = 'P15'; v: Record<AnchorId, number> = { ...START };
  constructor(private c: Ctx) {}
  right(): number { return ANCHOR_IDS.filter(a => this.v[a] === ANCHOR_SOLUTION[a]).length; }
  submit(q: unknown): boolean | null { const o = q as Record<AnchorId, number>; return ANCHOR_IDS.every(a => o[a] === ANCHOR_SOLUTION[a]) ? true : null; }
  start(): void { this.c.ui.hud.strip(this.c.puzzles.info(this.id).title, this.c.puzzles.info(this.id).goal, false, 9); this.show(); }
  turn(a: AnchorId): void { const c = this.c; if (c.puzzles.isSolved(this.id)) return; if (c.puzzles.active !== this.id) c.puzzles.start(this.id); const b = this.right(); this.v[a] = (this.v[a] + 1) % ANCHOR_VARIANTS[a].length; const n = this.right(); c.audio.play('anchor_turn'); this.show(); if (n > b) c.env.surge(0.12); const lab = ANCHOR_VARIANTS[a][this.v[a]].label; c.ui.hud.strip(`${lab[0]}${lab.slice(1).toLowerCase()}`, `The room is holding at ${n} of 5 corners.`, false, 5); c.puzzles.submit(this.id, this.v); }
  show(): void { this.c.screens.vals.anchors = { ...this.v }; const cell = this.c.rooms.cells.get('finalspace'); if (cell) this.c.screens.dirty(cell.screens); }
  reset(): void { this.v = { ...START }; if (this.c.screens) this.show(); }
  serialize(): unknown { return this.v; }
  restore(d: unknown): void { if (d) this.v = d as Record<AnchorId, number>; this.show(); }
  onSolved(): void { const c = this.c; this.show(); c.audio.play('anchor_lock'); c.audio.play('run_resume', { gain: 0.6, at: new THREE.Vector3(0, 2, 24) }); c.env.surge(0.5); c.ui.hud.strip(c.puzzles.info(this.id).title, c.puzzles.info(this.id).solved, false, 6); c.rooms.refresh(); c.npcs.refresh(); }
}
