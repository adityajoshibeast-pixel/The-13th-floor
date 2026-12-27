import type { Ctx } from '../core/Context';
import { PuzzleData } from '../gameplay/PuzzleManager';
import { h, clear } from './dom';
export interface PuzzleView { id: string; stage: HTMLElement; /** keep the world visible behind the interface */ see?: boolean; onClose?: () => void; onReset?: () => void; /** key presses while open; return true when used */ onKey?: (code: string) => boolean; extra?: HTMLElement[]; title?: string; goal?: string }
/** The frame shared by every puzzle that has its own interface: goal, hints, reset, feedback, close. */
export class PuzzleUI {
  private el: HTMLElement | null = null; private fb = h('div.fb'); private hint: HTMLElement | null = null; private v: PuzzleView | null = null; private closing = false;
  constructor(private root: HTMLElement, private c: Ctx) {}
  get open(): boolean { return !!this.el; }
  get id(): string | null { return this.v?.id ?? null; }
  show(v: PuzzleView): void {
    this.hide(true); this.closing = false; this.v = v; const p = PuzzleData[v.id]; this.fb = h('div.fb', { 'aria-live': 'polite' }); const foot = h('footer', null, this.c.settings.access.puzzleHints && p ? h('button.btn', { id: 'pz-hint', onclick: () => this.showHint() }, 'Hint') : null, v.onReset ? h('button.btn.ghost', { id: 'pz-reset', onclick: () => { this.c.audio.play('ui_back'); v.onReset!(); this.feedback(''); } }, 'Start again') : null, this.fb, v.extra, h('button.btn.ghost', { id: 'pz-close', onclick: () => this.close() }, 'Leave  (Esc)'));
    this.el = h('div.pz.live' + (v.see ? '.clear' : ''), { role: 'dialog', 'aria-label': v.title ?? p?.title ?? '' }, h('header', null, h('h2', null, v.title ?? p.title), h('p', null, v.goal ?? p.goal)), h('div.stage', null, v.stage), foot); this.root.append(this.el); if (!this.c.state.has('puzzle')) this.c.state.push('puzzle'); this.c.player.setMovementEnabled(false); this.c.input.unlock(); this.c.audio.play('ui_open');
  }
  key(code: string): boolean { if (!this.v) return false; if (code === 'Escape') { this.close(); return true; } return this.v.onKey?.(code) ?? false; }
  feedback(text: string, ok?: boolean): void { this.fb.textContent = text; this.fb.className = 'fb' + (ok === true ? ' good' : ok === false ? ' bad' : ''); if (ok === false) { const s = this.el?.querySelector('.stage > *'); s?.classList.remove('shake'); void (s as HTMLElement | undefined)?.offsetWidth; s?.classList.add('shake'); } }
  private showHint(): void { if (!this.v) return; const id = this.v.id, s = this.c.puzzles.getState(id), n = PuzzleData[id].hints.length, l = Math.min(n, s.hint + 1), t = this.c.puzzles.getHint(id, l); this.hint?.remove(); this.hint = h('div.hintbox', null, h('b', null, `Hint ${l} of ${n}`), t); this.el?.querySelector('.stage')?.append(this.hint); this.c.audio.play('ui_page'); }
  /** the player walks away */
  close(): void { const v = this.v; if (!v || this.closing) return; this.closing = true; this.c.puzzles.leave(v.id); this.hide(); v.onClose?.(); }
  /** solved: leave the interface up for a moment, then close it */
  async finish(text: string, ms = 1300): Promise<void> { this.closing = true; this.feedback(text, true); await new Promise(r => setTimeout(r, ms)); const v = this.v; this.hide(); v?.onClose?.(); }
  hide(keepState = false): void { if (!this.el) return; this.el.remove(); this.el = null; this.hint = null; this.v = null; clear(this.fb); if (keepState) return; this.c.state.pop('puzzle'); this.c.player.setMovementEnabled(true); if (this.c.state.mode === 'play') this.c.input.lock(); }
}
