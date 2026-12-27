import { h } from './dom';
/** Speaker, line and answers. Answers can be clicked or picked with the number keys. */
export class DialogueUI {
  readonly el = h('div.talk.live', { hidden: true }); private lineEl = h('div.line'); private ans = h('div.answers'); private cb: ((i: number) => void) | null = null; onChoices: ((open: boolean) => void) | null = null; key = 'E';
  constructor(root: HTMLElement) { this.el.append(this.lineEl, this.ans); root.append(this.el); this.lineEl.setAttribute('aria-live', 'polite'); }
  line(speaker: string, text: string, own = false): void { this.el.hidden = false; if (this.cb) this.onChoices?.(false); this.cb = null; this.ans.replaceChildren(); this.lineEl.replaceChildren(h('b', null, speaker), text, h('span.more', null, `${this.key} to continue`)); this.lineEl.style.borderColor = own ? 'var(--dim)' : ''; }
  choices(list: string[], cb: (i: number) => void): void { this.cb = cb; this.ans.replaceChildren(...list.map((t, i) => h('button.answer', { onclick: () => this.pick(i) }, h('i', null, i + 1), h('span', null, t)))); this.lineEl.querySelector('.more')?.remove(); this.onChoices?.(true); (this.ans.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true }); }
  pick(i: number): void { const f = this.cb; if (!f || i < 0 || i >= this.ans.childElementCount) return; this.cb = null; this.onChoices?.(false); f(i); }
  get choosing(): boolean { return !!this.cb; }
  get text(): string { return this.lineEl.childNodes[1]?.textContent ?? ''; }
  hide(): void { this.el.hidden = true; if (this.cb) this.onChoices?.(false); this.cb = null; this.ans.replaceChildren(); }
}
