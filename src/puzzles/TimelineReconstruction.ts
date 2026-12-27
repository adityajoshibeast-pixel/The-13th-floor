import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
import { h } from '../ui/dom';
export const EVENTS: { id: string; year: string; text: string; from: string }[] = [
  { id: 'institute', year: '1968', text: 'The Ashford Institute opens its doors.', from: 'microfilm' }, { id: 'nursery', year: '1974', text: 'The first room is brought back: the Nursery.', from: 'nursery' }, { id: 'residences', year: '1979', text: 'Twelve storeys of flats open on top of the Institute.', from: 'plaque' }, { id: 'run', year: '1983', text: 'The full run stops at 97 per cent, with Dr Ward inside.', from: 'runlog' },
  { id: 'seal', year: '1984', text: 'The lower levels are closed with concrete.', from: 'sealing' }, { id: 'clara', year: '1989', text: 'Clara Bennett\u2019s flat disappears from the plans.', from: 'clara_diary' }, { id: 'arthur', year: '1998', text: 'Arthur Bell dies. The blue carpet is laid.', from: 'microfilm' }, { id: 'morgan', year: '2026', text: 'Circuit 13 is live again, and Morgan turns a key.', from: 'liftnote' },
];
const START = ['clara', 'run', 'morgan', 'nursery', 'arthur', 'residences', 'institute', 'seal'];
/** P14. Eight events, one order. Feedback says how many are already in place. */
export class TimelineReconstruction implements Puzzle {
  readonly id = 'P14'; order = [...START]; private sel = -1;
  constructor(private c: Ctx) {}
  static readonly solution = EVENTS.map(e => e.id);
  static placed(o: string[]): number { return o.filter((v, i) => v === TimelineReconstruction.solution[i]).length; }
  submit(o: unknown): boolean { return TimelineReconstruction.placed(o as string[]) === EVENTS.length; }
  reset(): void { this.order = [...START]; this.sel = -1; }
  serialize(): string[] { return this.order; }
  restore(d: unknown): void { if (Array.isArray(d) && d.length === 8) this.order = d as string[]; }
  move(f: number, t: number): void { const [q] = this.order.splice(f, 1); this.order.splice(t, 0, q); }
  start(): void {
    const c = this.c, stage = h('div.scroll', { style: 'width:min(54em,100%);max-height:100%;display:grid;gap:.4em' }); const draw = (): void => { stage.replaceChildren(...this.order.map((id, i) => { const e = EVENTS.find(q => q.id === id)!, known = c.journal.has(e.from), el = h('div', { id: 'ev-' + id, draggable: true, style: `display:grid;grid-template-columns:2em 1fr auto auto;gap:.8em;align-items:center;padding:.5em .9em;cursor:grab;background:${i === this.sel ? 'rgba(255,210,122,.18)' : 'rgba(255,255,255,.045)'};border-left:3px solid ${i === this.sel ? 'var(--lamp)' : 'var(--brass)'}` }, h('b', { style: 'font:400 1.4em var(--lcd);color:#ff8a3c' }, i + 1), h('div', null, e.text), h('button.btn.ghost', { style: 'min-height:2em;padding:.2em .7em', disabled: !known, onclick: (x: Event) => { x.stopPropagation(); c.ui.puzzle.feedback(known ? `"${c.journal.entries().find(d => d.id === e.from)?.title}" has the date.` : ''); } }, known ? 'Where did I read that?' : 'I have not read the source'), h('div', { style: 'display:flex' }, h('button.btn.ghost', { id: `up-${id}`, 'aria-label': 'Earlier', disabled: i === 0, style: 'min-height:2em;padding:.2em .7em', onclick: (x: Event) => { x.stopPropagation(); this.move(i, i - 1); this.sel = -1; c.audio.play('paper_slide'); draw(); (stage.querySelector(`#up-${id}`) as HTMLElement)?.focus(); } }, '\u2191'), h('button.btn.ghost', { id: `dn-${id}`, 'aria-label': 'Later', disabled: i === 7, style: 'min-height:2em;padding:.2em .7em', onclick: (x: Event) => { x.stopPropagation(); this.move(i, i + 1); this.sel = -1; c.audio.play('paper_slide'); draw(); (stage.querySelector(`#dn-${id}`) as HTMLElement)?.focus(); } }, '\u2193'))); el.addEventListener('click', () => { if (this.sel < 0) this.sel = i; else { if (this.sel !== i) this.move(this.sel, i); this.sel = -1; c.audio.play('paper_slide'); } draw(); }); el.addEventListener('dragstart', x => x.dataTransfer?.setData('text/plain', String(i))); el.addEventListener('dragover', x => x.preventDefault()); el.addEventListener('drop', x => { x.preventDefault(); const f = Number(x.dataTransfer?.getData('text/plain')); if (Number.isInteger(f)) { this.move(f, i); this.sel = -1; c.audio.play('paper_slide'); draw(); } }); return el; })); }; draw();
    c.ui.puzzle.show({ id: this.id, stage, onReset: () => { this.reset(); draw(); }, extra: [h('button.btn.go', { id: 'tl-go', onclick: () => { if (c.puzzles.submit(this.id, this.order)) void c.ui.puzzle.finish(c.puzzles.info(this.id).solved, 2600); else { c.audio.play('ui_error'); c.ui.puzzle.feedback(`${TimelineReconstruction.placed(this.order)} of 8 are in the right place.`, false); } } }, 'That is the order')] });
  }
  onSolved(): void { const c = this.c; c.audio.play('insight'); c.story.collect('timeline', true); }
}
