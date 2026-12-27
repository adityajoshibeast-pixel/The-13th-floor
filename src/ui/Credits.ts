import type { Ctx } from '../core/Context';
import { h } from './dom';
/** name, role; the order is the order of importance */
export const CREDITS = {
  studio: 'paperandpixel', main: 'Aditya Joshi', mainRole: 'Created and directed by', second: 'Claude Opus 5.6', secondRole: 'Design, writing, code, sound and world building with',
  cast: [['Alex Morgan', 'Amelia Morgan'], ['Eleanor Hayes', 'Daniel Reed'], ['Arthur Bell', 'Marcus Shaw'], ['Evelyn Park', 'Clara Bennett'], ['Dr Helen Ward', 'Thomas Vale']],
  thanks: [
    ['Characters and motion', 'Microsoft Rocketbox Avatar Library (MIT)'], ['Engine', 'three.js (MIT)'], ['Voices', 'Generated locally with Kokoro (Apache 2.0)'],
    ['Orchestral samples', 'Versilian Studios VSCO 2 Community Edition and VCSL (CC0)'], ['Interface, step and door sounds', 'Kenney (CC0)'], ['Room and weather recordings', 'Moodist sound library (Pixabay Content License, CC0); rain by alex36917 (CC BY) and wind by felix.blume (CC0), from Blanket'],
    ['Furniture models', 'Glam Velvet Sofa by Eric Chadwick, Wayfair (CC BY 4.0); Sheen Wood Leather Sofa by Fran Calvente and Eric Chadwick, Darmstadt Graphics Group (CC BY 4.0)'], ['Parquet', 'cgbookcase.com (CC0)'],
    ['Fonts', 'Cormorant Garamond, IBM Plex, Special Elite, Courier Prime, Caveat, Oswald, Share Tech Mono (SIL OFL)'], ['Desktop', 'Electron (MIT)'],
  ],
};
export class Credits {
  private el: HTMLElement | null = null; private raf = 0; private done: (() => void) | null = null;
  constructor(private root: HTMLElement, private c: Ctx) {}
  get isOpen(): boolean { return !!this.el; }
  /** scrolls once; resolves when it has finished or was skipped */
  open(): Promise<void> {
    this.close(); const K = CREDITS; this.c.ui.behind(true); const roll = h('div.roll', null, h('h1', null, 'The 13th Floor'), h('p.note', null, 'Every time you return, something changes.'), h('p.role', null, K.mainRole), h('p.big', { id: 'credit-main' }, K.main), h('p.role', null, K.secondRole), h('p.mid', { id: 'credit-second' }, K.second), h('p.role', null, 'A game by'), h('p.studio', { id: 'credit-studio' }, K.studio), h('p.role', null, 'With'), ...K.cast.map(r => h('p.note', { style: 'font-size:1.12em;color:var(--paper)' }, r.join('   \u00b7   '))), h('p.role', null, 'Made possible by'), ...K.thanks.map(([a, b]) => h('p.note', null, h('b', { style: 'color:var(--paper)' }, a), h('br'), b)), h('p.role', null, 'All people, places and institutes in this story are invented.'), h('p.studio', { style: 'margin-top:3.2em' }, K.studio), h('p.note', { style: 'padding-bottom:3em' }, `\u00a9 2026 ${K.main}, ${K.studio}`));
    this.el = h('div.credits.live', { role: 'dialog', 'aria-label': 'Credits' }, roll, h('button.btn.skip', { id: 'credits-close', onclick: () => this.close() }, 'Close')); this.root.append(this.el); this.c.music.override = 'credits'; const calm = this.c.settings.access.reducedMotion; let y = 0, last = performance.now(); const H = innerHeight; if (calm) { roll.style.top = '6vh'; this.el.style.overflowY = 'auto'; } else { const step = (t: number): void => { if (!this.el) return; y += Math.min(0.05, (t - last) / 1000) * H * 0.072; last = t; const end = roll.offsetHeight - H * 0.45; roll.style.transform = `translate(-50%, ${-Math.min(y, H + end)}px)`; if (y > H + end + H * 0.35) { this.close(); return; } this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step); }
    return new Promise(r => { this.done = r; });
  }
  close(): void { if (!this.el) return; cancelAnimationFrame(this.raf); this.el.remove(); this.el = null; this.c.music.override = null; this.c.ui.behind(false); const d = this.done; this.done = null; d?.(); }
}
