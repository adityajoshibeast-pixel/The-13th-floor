import { h } from './dom';
const LINES = ['A building is the sum of small decisions about where to put a chair.', 'Twelve floors, eight apartments to a floor. Count them.', 'If the corridor is true, walk on.', 'Read the lamps, not the numbers.', 'Somebody has kept the lights on for you.', 'The lift repeats its last journey.'];
/** Shown while rooms, characters and shaders are prepared. The indicator counts floors instead of percentages. */
export class LoadingScreen {
  readonly el: HTMLElement; private led = h('div.led', null, 'G'); private bar = h('i'); private p = h('p'); private k = 0;
  constructor(root: HTMLElement) { this.el = h('div.loading', { hidden: true }, this.led, h('div.bar', null, this.bar), this.p); root.append(this.el); }
  show(): void { this.el.hidden = false; this.el.style.opacity = '1'; this.p.textContent = LINES[this.k++ % LINES.length]; this.progress(0); }
  progress(v: number): void { const f = Math.round(v * 12); this.led.textContent = f <= 0 ? 'G' : String(f); this.bar.style.width = `${Math.round(v * 100)}%`; }
  async hide(): Promise<void> { this.progress(1); this.el.style.opacity = '0'; await new Promise(r => setTimeout(r, 420)); this.el.hidden = true; }
}
