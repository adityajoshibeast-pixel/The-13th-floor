import { clock } from '../core/Clock';
import { h } from './dom';
import { InteractionPrompt } from './InteractionPrompt';
/** Everything drawn over the game world: prompt, objective, subtitles, notices, chapter cards and the black curtain. */
export class HUD {
  readonly el = h('div.hud.off'); readonly prompt = new InteractionPrompt(); readonly black = h('div.black'); private obj = h('div.objective'); private toasts = h('div.toasts'); private subs = h('div.subs'); private sv = h('div.saving', null, 'Saved'); private fpsEl = h('div.fps'); private stripEl = h('div.strip'); private cardEl = h('div.card'); private subT = 0; private objT = 0; private stripT = 0; private lastSub = '';
  constructor(root: HTMLElement) { this.el.append(this.prompt.el, this.obj, this.toasts, this.stripEl, this.sv, this.fpsEl); root.append(this.black, this.el, this.subs, this.cardEl); this.toasts.setAttribute('aria-live', 'polite'); this.subs.setAttribute('aria-live', 'polite'); }
  show(on: boolean): void { this.el.classList.toggle('off', !on); }
  subtitle(speaker: string, text: string, seconds: number, force = false): void { this.lastSub = text; if (!text) { this.subs.classList.remove('on'); return; } this.subs.replaceChildren(h('p', null, speaker ? h('b', null, speaker) : null, text)); this.subs.classList.toggle('force', force); this.subs.classList.add('on'); const id = ++this.subT; clock.after(seconds, () => { if (this.subT === id) { this.subs.classList.remove('on'); this.lastSub = ''; } }); }
  get subtitleText(): string { return this.lastSub; }
  objective(text: string, seconds = 9): void { this.obj.replaceChildren(h('b', null, 'What now'), h('span', null, text)); this.obj.classList.add('on'); const id = ++this.objT; clock.after(seconds, () => { if (this.objT === id) this.obj.classList.remove('on'); }); }
  toast(text: string, kind = '', small = ''): void { const t = h('div.toast' + (kind ? '.' + kind : ''), null, small ? h('small', null, small) : null, text); this.toasts.append(t); while (this.toasts.childElementCount > 4) this.toasts.firstElementChild?.remove(); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 420); }, 3800 + text.length * 25); }
  saved(): void { this.sv.classList.add('on'); setTimeout(() => this.sv.classList.remove('on'), 1500); }
  /** a quiet header for puzzles that are solved in the world itself */
  strip(title: string, text = '', bad = false, seconds = 0): void { if (!title) { this.stripEl.classList.remove('on'); this.stripT++; return; } this.stripEl.replaceChildren(h('b', null, title), h('span' + (bad ? '.fb' : ''), null, text)); this.stripEl.classList.add('on'); const id = ++this.stripT; if (seconds) clock.after(seconds, () => { if (this.stripT === id) this.stripEl.classList.remove('on'); }); }
  async card(top: string, title: string, bottom: string, seconds = 3.6): Promise<void> { this.cardEl.replaceChildren(h('em', null, top), h('h2', null, title), h('span', null, bottom)); this.cardEl.classList.add('on'); await clock.wait(seconds); this.cardEl.classList.remove('on'); await clock.wait(1); }
  clearCard(): void { this.cardEl.classList.remove('on'); }
  fps(text: string): void { if (this.fpsEl.textContent !== text) this.fpsEl.textContent = text; }
  setBlack(v: number): void { this.black.style.opacity = String(v); }
  clear(): void { this.toasts.replaceChildren(); this.obj.classList.remove('on'); this.subs.classList.remove('on'); this.stripEl.classList.remove('on'); this.cardEl.classList.remove('on'); this.subT++; this.objT++; this.stripT++; }
}
