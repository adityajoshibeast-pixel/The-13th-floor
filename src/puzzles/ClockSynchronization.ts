import * as THREE from 'three';
import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
import { h } from '../ui/dom';
export type ClockId = 'opening' | 'run' | 'sealing' | 'arrival';
export const TIMES: Record<ClockId, [number, number]> = { opening: [10, 30], run: [3, 13], sealing: [4, 45], arrival: [7, 20] };
const START: Record<ClockId, [number, number]> = { opening: [6, 5], run: [9, 40], sealing: [12, 0], arrival: [1, 50] }, NAME: Record<ClockId, string> = { opening: 'The Opening', run: 'The Run', sealing: 'The Sealing', arrival: 'The Arrival' };
/** P06. Four wall clocks set by hand; each belongs to a moment that is written down somewhere in the building. */
export class ClockSynchronization implements Puzzle {
  readonly id = 'P06'; t: Record<ClockId, [number, number]> = structuredClone(START); which: ClockId = 'opening';
  constructor(private c: Ctx) {}
  right(k: ClockId): boolean { return this.t[k][0] % 12 === TIMES[k][0] % 12 && this.t[k][1] === TIMES[k][1]; }
  submit(v?: unknown): boolean | null { if (v) { const [k, hh, mm] = v as [ClockId, number, number]; this.t[k] = [hh, mm]; } return (Object.keys(TIMES) as ClockId[]).every(k => this.right(k)) ? true : null; }
  reset(): void { this.t = structuredClone(START); this.show(); }
  serialize(): unknown { return this.t; }
  restore(d: unknown): void { if (d) this.t = d as Record<ClockId, [number, number]>; this.show(); }
  /** push the hands to the real clocks in the room, and let the right ones tick */
  show(): void { const v = this.c.screens?.vals; if (!v) return; for (const k of Object.keys(TIMES) as ClockId[]) { v.clocks['p06_' + k] = { h: this.t[k][0], m: this.t[k][1] }; } for (const cell of this.c.rooms.cells.values()) if (cell.id === 'apt1206') { this.c.screens.dirty(cell.screens); const ok = (Object.keys(TIMES) as ClockId[]).filter(k => this.right(k)).length; this.c.audio.loop('p06tick', 'clock_tick', ok > 0, { at: new THREE.Vector3(-4.3, 1.7, -4.3), gain: 0.25 * ok }); } }
  move(min: number): void { const k = this.which; let m = this.t[k][0] * 60 + this.t[k][1] + min; m = ((m % 720) + 720) % 720; this.t[k] = [Math.floor(m / 60) || 12, m % 60]; this.c.audio.play('clock_wind'); this.show(); }
  start(): void {
    const c = this.c, cell = c.rooms.cells.get('apt1206'), use = cell?.bp.uses.find(u => u.id === 'p06_' + this.which); if (!cell || !use) return; const eye = c.camera.camera.position.clone(), dir = c.camera.camera.getWorldDirection(new THREE.Vector3()).add(eye), to = new THREE.Vector3(use.p[0], use.p[1] + 0.02, use.p[2]); void c.camera.play(eye, dir, new THREE.Vector3(to.x, to.y + 0.03, to.z + 0.82), to, 0.7, { fov1: 50 }); c.env.surge(0.12);
    const read = h('div', { id: 'clock-read', style: 'font:400 2.3em var(--lcd);color:var(--lamp);min-width:3.4em;text-align:center' }), draw = (): void => { read.textContent = `${this.t[this.which][0]}:${String(this.t[this.which][1]).padStart(2, '0')}`; }, mv = (m: number): void => { this.move(m); draw(); }; draw(); const b = (id: string, t: string, m: number): HTMLElement => h('button.btn', { id, onclick: () => mv(m) }, t); const stage = h('div', { style: 'position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:center;gap:.6em;padding-bottom:1em' }, b('ck-h-', 'Hour \u2212', -60), b('ck-h+', 'Hour +', 60), read, b('ck-m-', 'Minute \u2212', -1), b('ck-m+', 'Minute +', 1), b('ck-5', '+ 5 min', 5)); stage.addEventListener('wheel', e => mv(-Math.sign(e.deltaY) * (e.shiftKey ? 60 : 1)), { passive: true });
    c.body.setVisibility(false); c.ui.puzzle.show({ id: this.id, title: NAME[this.which], stage, see: true, onKey: k => { const q: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 60, ArrowDown: -60, KeyA: -1, KeyD: 1, KeyW: 60, KeyS: -60 }; if (q[k] === undefined) return false; mv(q[k]); return true; }, onReset: () => { this.reset(); draw(); }, onClose: () => { c.body.setVisibility(true); c.camera.release(); }, extra: [h('button.btn.go', { id: 'ck-set', onclick: () => { c.audio.play('clock_set'); const r = c.puzzles.submit(this.id, undefined); if (r === true) void c.ui.puzzle.finish(c.puzzles.info(this.id).solved, 1600); else c.ui.puzzle.feedback(this.right(this.which) ? 'It starts to tick.' : 'The hands stay where they are. Nothing ticks.', this.right(this.which)); } }, 'Let go of the hands')] });
  }
  onSolved(): void { const c = this.c; this.show(); c.audio.play('clocks_sync'); c.rooms.refresh(); c.npcs.refresh(); }
}
