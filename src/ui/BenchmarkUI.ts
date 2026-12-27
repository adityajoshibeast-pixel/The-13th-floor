import type { Ctx } from '../core/Context';
import { h } from './dom';
export interface BenchResult { room: string; avg: number; low1: number; ms: number; calls: number; tris: number }
/** Shows measured frame times only: whatever this computer really did. */
export class BenchmarkUI {
  private el: HTMLElement | null = null; private bar: HTMLElement | null = null;
  constructor(private root: HTMLElement, private c: Ctx) {}
  running(name: string, i: number, n: number, stop: () => void): void { if (!this.bar) { this.bar = h('div.strip.live.on'); this.root.append(this.bar); } this.bar.replaceChildren(h('b', null, `Benchmark ${i} of ${n}`), h('span', null, name + '   '), h('button.btn.ghost', { onclick: stop }, 'Stop')); }
  done(): void { this.bar?.remove(); this.bar = null; }
  show(r: BenchResult[], preset: string, advice: string, use: (() => void) | null, close: () => void): void {
    this.hide(); const f = (v: number): string => v.toFixed(0), all = r.reduce((a, q) => a + q.avg, 0) / Math.max(1, r.length), low = Math.min(...r.map(q => q.low1)); this.el = h('div.panel.live.solid', { role: 'dialog', 'aria-label': 'Benchmark results' }, h('div.sheet', { style: 'height:auto;max-height:92vh' }, h('header', null, h('h2', null, 'Benchmark'), h('p', null, `${this.c.gpu}. Preset ${preset}, ${innerWidth} x ${innerHeight} at ${(this.c.quality.pixelRatio() * 100).toFixed(0)}% resolution.`)), h('div.body.scroll.guide', null, h('table', { id: 'bench-table' }, h('tr', null, ...['Place', 'Frames per second', 'Slowest 1%', 'Draw calls', 'Triangles'].map(t => h('th', null, t))), ...r.map(q => h('tr', null, h('td', null, q.room), h('td', null, f(q.avg)), h('td', null, f(q.low1)), h('td', null, q.calls), h('td', null, q.tris.toLocaleString()))), h('tr', null, h('td', null, h('b', null, 'Average')), h('td', null, h('b', null, f(all))), h('td', null, f(low)), h('td'), h('td'))), h('p', { style: 'margin-top:1.2em' }, advice)), h('footer', null, h('span.sp'), use ? h('button.btn', { onclick: use }, 'Use the suggested preset') : null, h('button.btn.go', { id: 'bench-close', onclick: close }, 'Close')))); this.root.append(this.el);
  }
  hide(): void { this.el?.remove(); this.el = null; }
  get isOpen(): boolean { return !!this.el; }
}
