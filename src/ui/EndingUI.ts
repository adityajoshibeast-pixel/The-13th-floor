import type { Ctx } from '../core/Context';
import { h, roving } from './dom';
export interface EndingOption { id: string; title: string; text: string; open: boolean; why: string }
/** The final choice and the closing title. */
export class EndingUI {
  private el: HTMLElement | null = null; private card: HTMLElement | null = null;
  constructor(private root: HTMLElement, private c: Ctx) {}
  get choosing(): boolean { return !!this.el; }
  choose(opts: EndingOption[]): Promise<string | null> {
    return new Promise(done => { const end = (v: string | null): void => { this.el?.remove(); this.el = null; this.c.state.pop('puzzle'); this.c.player.setMovementEnabled(true); if (v === null) this.c.input.lock(); done(v); }; let armed: string | null = null; const list = h('div.choice'), draw = (): void => { list.replaceChildren(...opts.map((o, i) => h('button', { id: 'end-' + o.id, disabled: !o.open, onclick: () => { if (armed === o.id) { this.c.audio.play('anchor_lock'); end(o.id); } else { armed = o.id; this.c.audio.play('ui_click'); draw(); (list.children[i] as HTMLElement).focus(); } } }, h('i', null, i + 1), h('b', null, armed === o.id ? `${o.title}. Press again to decide.` : o.title), h('small', null, o.open ? o.text : o.why)))); }; draw();
      this.el = h('div.pz.live.clear', { role: 'dialog', 'aria-label': 'Resolution console' }, h('header', null, h('h2', null, 'How should it finish?'), h('p', null, 'The console will do whatever you tell it. This cannot be taken back.')), h('div.stage', null, list), h('footer', null, h('div.fb'), h('button.btn.ghost', { id: 'end-leave', onclick: () => end(null) }, 'Not yet  (Esc)'))); this.root.append(this.el); this.c.state.push('puzzle'); this.c.player.setMovementEnabled(false); this.c.input.unlock(); roving(this.el); this.esc = () => end(null); });
  }
  private esc: (() => void) | null = null;
  get open(): boolean { return !!this.el; }
  escape(): boolean { if (!this.el) return false; this.esc?.(); return true; }
  async title(letter: string, name: string, line: string, seconds: number, wait: (s: number) => Promise<void>): Promise<void> { this.card = h('div.endcard', { id: 'ending-card' }, h('p', { style: 'color:var(--brass2);font:600 1.1em var(--sans)' }, `Ending ${letter}`), h('h2', null, name), h('p', null, line)); this.root.append(this.card); void this.card.offsetWidth; this.card.classList.add('on'); await wait(seconds); this.card.classList.remove('on'); await wait(1.4); this.card.remove(); this.card = null; }
  clear(): void { this.el?.remove(); this.card?.remove(); this.el = this.card = null; }
}
