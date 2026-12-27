import * as THREE from 'three';
import { LOOP } from '../world/StaircaseBuilder';
import { Config } from '../core/Config';
import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
export type Side = 'W' | 'E';
/** everything that can be wrong with the corridor; every entry is a flag the room reads */
export const LOOP_CHANGES: Record<string, string> = { 'lp.vases': 'There were three vases.', 'lp.ext': 'The fire extinguisher had a twin.', 'lp.chair': 'There was a chair that does not belong here.', 'lp.door': 'There was one door too many.', 'lp.ajar': 'One of the doors was ajar.', 'lp.patch': 'There was a patch on the wallpaper.', 'lp.clock': 'The clock had stopped at 3:13.', 'lp.num': 'A door had the wrong number.', 'lp.flipnum': 'A door number was upside down.', 'lp.painting': 'The painting was upside down.', 'lp.art': 'The lighthouse was missing from the painting.', 'lp.red': 'The light in the middle had turned red.', 'lp.plant': 'The plant was gone.' };
/** P12. Walk on if nothing has changed, turn back if anything has. Five right in a row opens the way to the roof. */
export class RepeatingCorridor implements Puzzle {
  readonly id = 'P12'; n = 0; laps = 0; entry: Side = 'W'; change: string | null = null; private plain = 0; private last = ''; rnd: () => number = Math.random;
  constructor(private c: Ctx) {}
  install(): void { const d = new THREE.Vector3(LOOP.dx, 0, LOOP.dz); this.c.portals.register({ id: 'loop_east', room: 'loop', crossed: p => p.x > 12 && p.x < 14.3 && p.z > LOOP.east, delta: d.clone().negate(), active: true, onCross: () => this.leave('E') }); this.c.portals.register({ id: 'loop_west', room: 'loop', crossed: p => p.x < -12 && p.x > -14.3 && p.z < LOOP.west && this.laps > 0, delta: d.clone(), active: true, onCross: () => this.leave('W') }); }
  /** the first corridor is always true, so it can be learned */
  start(): void { this.c.ui.hud.strip(this.c.puzzles.info(this.id).title, this.c.puzzles.info(this.id).goal, false, 10); void this.c.dialogue.say('rule'); this.show(); }
  submit(side: unknown): boolean | null { const right = this.change ? side === this.entry : side !== this.entry; this.n = right ? this.n + 1 : 0; return !right ? false : this.n >= Config.puzzle.loopTarget ? true : null; }
  static pick(rnd: () => number, plain: number, last: string): string | null { if (plain < 2 && rnd() < 0.42) return null; const k = Object.keys(LOOP_CHANGES).filter(q => q !== last); return k[Math.floor(rnd() * k.length)]; }
  private leave(side: Side): void {
    const c = this.c, solved = c.puzzles.isSolved(this.id), was = this.change; this.laps++; if (!solved) { const r = c.puzzles.submit(this.id, side); if (r === false) { c.audio.play('stair_fail'); if (was) c.ui.hud.toast(LOOP_CHANGES[was], 'bad', 'I missed something'); else c.ui.hud.toast('Nothing had changed. I turned back for nothing.', 'bad'); } else { c.audio.play('stair_step', { rate: 1 + this.n * 0.06 }); if (was) c.ui.hud.toast(LOOP_CHANGES[was], 'good'); } }
    /* walking on through the west end means the next corridor is entered from the east */ this.entry = side === 'E' ? 'W' : 'E'; this.set(c.puzzles.isSolved(this.id) ? null : RepeatingCorridor.pick(this.rnd, this.plain, this.last));
  }
  private set(k: string | null): void { const w = this.c.world; if (this.change) w.set(this.change, false); this.change = k; this.plain = k ? 0 : this.plain + 1; if (k) { this.last = k; w.set(k, true); } this.show(); }
  show(): void { const c = this.c, cell = c.rooms.cells.get('loop'); c.screens.vals.loop = c.puzzles.isSolved(this.id) ? 5 : this.n; if (!cell) return; c.rooms.refresh(); const g = cell.dyn.get('lp_plant'); if (g) g.visible = !c.world.is('lp.plant'); const red = c.world.is('lp.red'), l = c.lighting.get('loop/lp_red'); c.env.setLamp('loop', !red); if (l) l.def.i = red ? 11 : 0; c.screens.dirty(cell.screens); }
  reset(): void { this.n = 0; this.laps = 0; this.entry = 'W'; this.plain = 0; if (this.c.world && this.change) this.c.world.set(this.change, false); this.change = null; }
  serialize(): unknown { return { n: 0 }; }
  onSolved(): void { const c = this.c; this.set(null); c.audio.play('unlock'); c.doors.unlock('dLoopA'); c.doors.unlock('dLoopB'); c.ui.hud.strip(''); }
}
