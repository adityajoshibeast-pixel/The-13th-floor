import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
import { h } from '../ui/dom';
export const STILLS: { id: string; cam: string }[] = [{ id: 'street', cam: 'Camera 1, street' }, { id: 'lobby', cam: 'Camera 2, lobby' }, { id: 'lift1', cam: 'Camera 3, lift' }, { id: 'corridor', cam: 'Camera 4, Floor 12' }, { id: 'lift13', cam: 'Camera 3, lift' }, { id: 'basement', cam: 'Camera 6, basement' }];
const START = ['lift13', 'lobby', 'basement', 'street', 'corridor', 'lift1'];
/** P03. Six recordings without time stamps; clocks, floor indicators and a suitcase give the order away. */
export class CCTVSequence implements Puzzle {
  readonly id = 'P03'; order = [...START]; private sel = -1;
  constructor(private c: Ctx) {}
  static readonly solution = STILLS.map(s => s.id);
  submit(o: unknown): boolean { return Array.isArray(o) && o.length === 6 && o.every((v, i) => v === CCTVSequence.solution[i]); }
  reset(): void { this.order = [...START]; this.sel = -1; }
  serialize(): string[] { return this.order; }
  restore(d: unknown): void { if (Array.isArray(d) && d.length === 6) this.order = d as string[]; }
  swap(a: number, b: number): void { [this.order[a], this.order[b]] = [this.order[b], this.order[a]]; }
  start(): void {
    const c = this.c, who = c.who.getSelected().protagonistId, stage = h('div.slots.six'); this.sel = -1; const draw = (): void => { stage.replaceChildren(...this.order.map((id, i) => { const n = STILLS.findIndex(s => s.id === id), el = h('button.still' + (i === this.sel ? '.sel' : ''), { id: 'still-' + id, draggable: true, onclick: () => { if (this.sel < 0) this.sel = i; else { if (this.sel !== i) this.swap(this.sel, i); this.sel = -1; } c.audio.play('photo_slide'); draw(); } }, h('img', { src: `./assets/textures/cctv/still${n + 1}.${who}.webp`, alt: STILLS[n].cam, draggable: false }), h('span.n', null, i + 1), h('p', null, STILLS[n].cam)); el.addEventListener('dragstart', e => { e.dataTransfer?.setData('text/plain', String(i)); }); el.addEventListener('dragover', e => e.preventDefault()); el.addEventListener('drop', e => { e.preventDefault(); const f = Number(e.dataTransfer?.getData('text/plain')); if (Number.isInteger(f) && f !== i) { this.swap(f, i); this.sel = -1; c.audio.play('photo_slide'); draw(); } }); return el; })); }; draw();
    c.ui.puzzle.show({ id: this.id, stage, onReset: () => { this.reset(); draw(); }, extra: [h('button.btn.go', { id: 'cctv-go', onclick: () => { if (c.puzzles.submit(this.id, this.order)) void c.ui.puzzle.finish(c.puzzles.info(this.id).solved, 1900); else c.audio.play('ui_error'); } }, 'Play them in this order')] });
  }
  onSolved(): void { this.c.audio.play('tape_start'); this.c.story.collect('cctv', true); }
}
