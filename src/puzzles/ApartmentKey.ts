import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
import { h } from '../ui/dom';
import { keyModel } from '../player/ItemModels';
export interface TrayKey { tag: string; stamp: string }
export const TRAY: TrayKey[] = [{ tag: '1240', stamp: 'A-72' }, { tag: '1204', stamp: 'C-20' }, { tag: '1024', stamp: 'D-31' }, { tag: '1204', stamp: 'A-27' }, { tag: '1204', stamp: 'B-09' }];
/** P01. The tags lie; the code stamped on the back does not. */
export class ApartmentKey implements Puzzle {
  readonly id = 'P01'; private sel = 0; static readonly code = 'A-27';
  constructor(private c: Ctx) {}
  submit(i: unknown): boolean { return TRAY[i as number]?.stamp === ApartmentKey.code; }
  reset(): void { this.sel = 0; }
  start(): void {
    const c = this.c, ins = c.inspector; ins.set(TRAY.map((k, i) => ({ id: 'tray' + i, model: keyModel(k.tag, k.stamp) }))); ins.select(this.sel); c.fx.setFocus(1); const nums = h('div', { style: 'display:flex;gap:.4em' }), draw = (): void => { nums.replaceChildren(...TRAY.map((k, i) => h('button.btn' + (i === this.sel ? '.sel' : ''), { id: 'key-' + i, onclick: () => go(i) }, `Key ${i + 1}`))); }, go = (i: number): void => { this.sel = (i + TRAY.length) % TRAY.length; ins.select(this.sel); c.audio.play('key_pick'); draw(); }; draw();
    const stage = h('div', { style: 'position:absolute;inset:0;cursor:grab;display:flex;align-items:flex-end;justify-content:center;padding-bottom:1em' }, nums); let drag = false, x = 0, y = 0; stage.addEventListener('pointerdown', e => { if ((e.target as HTMLElement).closest('button')) return; drag = true; x = e.clientX; y = e.clientY; stage.setPointerCapture(e.pointerId); }); stage.addEventListener('pointermove', e => { if (drag) { ins.drag(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; } }); stage.addEventListener('pointerup', () => { drag = false; }); stage.addEventListener('wheel', e => ins.zoom(-Math.sign(e.deltaY)), { passive: true });
    c.ui.puzzle.show({ id: this.id, stage, see: true, onKey: k => { if (k === 'ArrowLeft' || k === 'KeyA') { go(this.sel - 1); return true; } if (k === 'ArrowRight' || k === 'KeyD') { go(this.sel + 1); return true; } if (k === 'KeyR') { ins.flip(); return true; } return false; }, onClose: () => { ins.close(); c.fx.setFocus(0); }, extra: [h('button.btn', { id: 'key-flip', onclick: () => { ins.flip(); c.audio.play('key_pick'); } }, 'Turn it over  (R)'), h('button.btn.go', { id: 'key-take', onclick: () => { if (c.puzzles.submit(this.id, this.sel)) void c.ui.puzzle.finish(c.puzzles.info(this.id).solved); else c.audio.play('ui_error'); } }, 'Take this key')] });
  }
  onSolved(): void { const c = this.c; c.audio.play('key_take'); c.inventory.add('key1204'); c.doors.unlock('d1204'); c.rooms.refresh(); }
}
