import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
import { Documents } from '../gameplay/Journal';
import { h } from '../ui/dom';
export const STATEMENTS: Record<string, string> = { eleanor: '1983', arthur: '1983', daniel: '1998', marcus: '2026', thomas: '2026' }; const YEARS = ['1979', '1983', '1989', '1998', '2026'];
/** P10. Five honest people, three different years. */
export class ResidentStatements implements Puzzle {
  readonly id = 'P10'; ans: Record<string, string> = {};
  constructor(private c: Ctx) {}
  submit(a: unknown): boolean { const q = a as Record<string, string>; return Object.entries(STATEMENTS).every(([k, v]) => q[k] === v); }
  reset(): void { this.ans = {}; }
  serialize(): unknown { return this.ans; }
  restore(d: unknown): void { this.ans = (d as Record<string, string>) ?? {}; }
  start(): void {
    const c = this.c, stage = h('div.scroll', { style: 'width:min(70em,100%);max-height:100%;display:grid;gap:.6em' }); const draw = (): void => { stage.replaceChildren(...Object.keys(STATEMENTS).map(k => { const d = Documents['st_' + k]; return h('div', { style: 'display:grid;grid-template-columns:1fr auto;gap:1.2em;align-items:center;background:rgba(255,255,255,.04);padding:.6em 1em;border-left:3px solid var(--brass)' }, h('div', null, h('b', null, d.title.replace('Statement: ', '')), h('div', { style: 'font-size:.96em;white-space:pre-line' }, d.body)), h('div.seg', null, ...YEARS.map(y => h('button' + (this.ans[k] === y ? '.sel' : ''), { id: `st-${k}-${y}`, onclick: () => { this.ans[k] = y; c.audio.play('pencil'); draw(); } }, y)))); })); }; draw();
    c.ui.puzzle.show({ id: this.id, stage, onReset: () => { this.reset(); draw(); }, extra: [h('button.btn', { onclick: () => { const l = c.journal.entries().map(d => d.title).slice(0, 4).join(', '); c.ui.puzzle.feedback(`The journal also has: ${l}.`); } }, 'What else do I know?'), h('button.btn.go', { id: 'st-go', onclick: () => { if (Object.keys(this.ans).length < 5) { c.ui.puzzle.feedback('Every statement needs a year.', false); return; } if (c.puzzles.submit(this.id, this.ans)) void c.ui.puzzle.finish(c.puzzles.info(this.id).solved, 2000); else c.audio.play('ui_error'); } }, 'Pin them up')] });
  }
  onSolved(): void { this.c.audio.play('insight'); }
}
