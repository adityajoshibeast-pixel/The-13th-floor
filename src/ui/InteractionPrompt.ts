import type { Prompt } from '../player/Interactor';
import { h } from './dom';
/** Dot, contextual label and the hold ring. */
export class InteractionPrompt {
  readonly el: HTMLElement; private dot = h('div.dot'); private box = h('div.prompt'); private k = h('span.key'); private t = h('span'); private ring: HTMLElement; private arc: SVGCircleElement; private last = '';
  constructor() { this.ring = h('div.ring', { html: '<svg viewBox="0 0 50 50" width="100%" height="100%"><circle cx="25" cy="25" r="21" stroke-dasharray="132" stroke-dashoffset="132"/></svg>' }); this.arc = this.ring.querySelector('circle')!; this.box.append(this.k, this.t); this.el = h('div', null, this.dot, this.ring, this.box); }
  update(p: Prompt | null, key: string): void { const s = p ? `${p.verb}|${p.label}|${p.hold}|${key}` : ''; if (s !== this.last) { this.last = s; this.dot.classList.toggle('on', !!p); this.box.classList.toggle('on', !!p); if (p) { this.k.textContent = key; this.t.textContent = `${p.hold ? 'Hold: ' + p.verb.toLowerCase() : p.verb} ${p.label}`; } } const g = p && p.hold ? p.progress : 0; this.ring.classList.toggle('on', g > 0.01); if (g > 0) this.arc.style.strokeDashoffset = String(132 * (1 - g)); }
}
