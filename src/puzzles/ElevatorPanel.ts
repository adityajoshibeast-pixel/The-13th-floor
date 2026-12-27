import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
/** P02. The lift has lost its place: repeat its last journey, 1 - 4 - 9 - 12, on the real buttons. */
export class ElevatorPanel implements Puzzle {
  readonly id = 'P02'; static readonly journey = ['1', '4', '9', '12']; entered: string[] = [];
  constructor(private c: Ctx) {}
  start(): void { this.c.ui.hud.strip(this.c.puzzles.info(this.id).title, this.c.puzzles.info(this.id).goal, false, 9); }
  submit(floor: unknown): boolean | null { const J = ElevatorPanel.journey; this.entered.push(String(floor)); const i = this.entered.length - 1; if (this.entered[i] !== J[i]) { this.entered = []; return false; } return this.entered.length === J.length ? true : null; }
  /** a floor button was pressed while the puzzle is armed; returns true when the lift should not react normally */
  press(floor: string): void { const c = this.c; c.lift.light(floor, true); c.audio.play('lift_button'); const r = c.puzzles.submit(this.id, floor); if (r === false) { c.audio.play('lift_deny'); setTimeout(() => c.lift.clearLights(), 350); } else if (r === null) c.ui.hud.strip(c.puzzles.info(this.id).title, `${this.entered.join('  \u2192  ')}  \u2192`, false, 7); }
  reset(): void { this.entered = []; }
  onSolved(): void { this.c.ui.hud.strip(''); this.c.story.liftHome(); }
}
