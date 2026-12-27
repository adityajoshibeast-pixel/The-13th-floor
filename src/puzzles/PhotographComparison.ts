import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
import { h } from '../ui/dom';
import data from '../data/photo_regions.json';
export interface Region { id: string; name: string; boxes: [number, number, number, number][] }
export const REGIONS = data as unknown as Region[];
/** fair answers for things that are pointedly the same, or different but not part of the building */
const ASIDES: [string, [number, number, number, number]][] = [['The receptionist. No. Not a hair of her has changed.', [0.072, 0.47, 0.13, 0.76]], ['A different painting. Paintings get moved. Look for what was torn out and replaced.', [0.9, 0.36, 1, 0.49]], ['The same door, painted over. Look for what was torn out and replaced.', [0.145, 0.44, 0.208, 0.55]], ['The desk is the same desk, with newer things on it.', [0.135, 0.54, 0.31, 0.83]]];
/** P04. Five differences between 1983 and 2026, marked on either photograph. */
export class PhotographComparison implements Puzzle {
  readonly id = 'P04'; found = new Set<string>();
  constructor(private c: Ctx) {}
  static at(x: number, y: number): Region | null { return REGIONS.find(r => r.boxes.some(b => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3])) ?? null; }
  submit(p: unknown): boolean | null { const [x, y] = p as [number, number], r = PhotographComparison.at(x, y); if (!r) return false; this.found.add(r.id); return this.found.size >= REGIONS.length ? true : null; }
  reset(): void { this.found.clear(); }
  serialize(): string[] { return [...this.found]; }
  restore(d: unknown): void { this.found = new Set((d as string[]) ?? []); }
  start(): void {
    const c = this.c, L: [string, string][] = [['lobby83', 'Autumn 1983'], ['lobby26', 'October 2026']], figs = L.map(([f, t]) => { const im = h('img', { src: `./assets/textures/photos/${f}.webp`, alt: t, draggable: false }), fig = h('figure.ph', { id: 'ph-' + f, style: 'margin:0' }, h('div', { style: 'position:relative' }, im), h('figcaption', null, t)); im.addEventListener('click', e => { const b = im.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height, had = PhotographComparison.at(x, y); if (had && this.found.has(had.id)) { c.ui.puzzle.feedback(`${had.name}: already marked.`); return; } const by = had ? null : ASIDES.find(([, q]) => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]); if (by) { c.ui.puzzle.feedback(by[0]); return; } const r = c.puzzles.submit(this.id, [x, y]); mark(); if (r === false) c.audio.play('ui_error'); else { c.audio.play('pencil'); if (r === true) void c.ui.puzzle.finish(c.puzzles.info(this.id).solved, 2000); else c.ui.puzzle.feedback(`${had?.name}. ${this.found.size} of ${REGIONS.length}.`, true); } }); return fig; }), mark = (): void => { for (const f of figs) { const w = f.firstElementChild as HTMLElement; w.querySelectorAll('.hit').forEach(q => q.remove()); for (const id of this.found) { const b = REGIONS.find(r => r.id === id)!.boxes[0]; w.append(h('div.hit', { style: `left:${b[0] * 100}%;top:${b[1] * 100}%;width:${(b[2] - b[0]) * 100}%;height:${(b[3] - b[1]) * 100}%` })); } } }; mark(); c.ui.puzzle.show({ id: this.id, stage: h('div.pair', null, figs), onReset: () => { this.reset(); mark(); } });
  }
  onSolved(): void { const c = this.c; c.inventory.add('lobby83'); c.inventory.add('lobby26'); c.story.collect('lobbypair', true); }
}
