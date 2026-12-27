import type { Ctx } from '../core/Context';
import type { Puzzle } from '../gameplay/PuzzleManager';
import { Config } from '../core/Config';
import { h } from '../ui/dom';
const STEPS: { ask: string; ok: (s: string) => boolean; note: string }[] = [{ ask: 'STAFF ID ?', ok: s => ['PB0447', '0447'].includes(s), note: 'It is on every badge.' }, { ask: 'PASSPHRASE ?', ok: s => ['NURSERY', 'THENURSERY'].includes(s), note: 'The first room they ever brought back.' }, { ask: 'RUN CODE ?', ok: s => s === Config.puzzle.runClocks.map(q => q[1]).join(''), note: 'Three clocks, left to right.' }];
/** P13. A terminal from 1983 that still wants to know who is asking. */
export class ResearchAccess implements Puzzle {
  readonly id = 'P13'; step = 0; private log: string[] = [];
  constructor(private c: Ctx) {}
  static clean(s: string): string { return s.toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  submit(v: unknown): boolean | null { if (!STEPS[this.step].ok(ResearchAccess.clean(String(v)))) return false; this.step++; return this.step >= STEPS.length ? true : null; }
  reset(): void { this.step = 0; this.log = []; }
  serialize(): number { return this.step; }
  restore(d: unknown): void { this.step = Math.min(2, Number(d) || 0); }
  private lines(): string[] { return ['ASHFORD INSTITUTE', 'ACCESS CONTROL', ...this.log, this.step < STEPS.length ? STEPS[this.step].ask : 'WELCOME BACK, C. BENNETT.']; }
  private mirror(): void { this.c.screens.vals.term = this.lines(); }
  start(): void {
    const c = this.c, scr = h('div', { style: 'white-space:pre-wrap;min-height:9.4em' }), inp = h<HTMLInputElement>('input', { type: 'text', id: 'term-in', maxLength: 24, autocomplete: 'off', spellcheck: false, 'aria-label': 'Terminal input', style: 'background:none;border:0;outline:0;color:inherit;font:inherit;width:14em;text-transform:uppercase' }); const draw = (): void => { scr.textContent = this.lines().join('\n'); this.mirror(); }; const go = (): void => { const v = inp.value.trim(); if (!v) return; inp.value = ''; const st = STEPS[this.step]; this.log.push(`${st.ask}  ${v.toUpperCase()}`); const r = c.puzzles.submit(this.id, v); if (r === false) { this.log.push('NOT RECOGNISED.'); c.audio.play('terminal_bad'); c.ui.puzzle.feedback(st.note, false); } else { c.audio.play('terminal_ok'); c.ui.puzzle.feedback(''); if (r === true) { this.log = this.log.slice(-3); draw(); inp.disabled = true; void c.ui.puzzle.finish(c.puzzles.info(this.id).solved, 1900); return; } } this.log = this.log.slice(-5); draw(); }; inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); else if (e.key === 'Escape') c.ui.puzzle.close(); else if (e.key.length === 1) c.audio.play('terminal_key'); }); draw();
    const stage = h('div', { style: 'width:min(44em,100%);background:#06100a;color:#7dffa9;font:400 1.7em/1.45 var(--lcd);padding:1.2em 1.5em;border:.5em solid #b9b59f;border-radius:1em;text-shadow:0 0 .4em rgba(125,255,169,.45)', onclick: () => inp.focus() }, scr, h('div', null, '> ', inp)); c.ui.puzzle.show({ id: this.id, stage, onReset: () => { this.reset(); draw(); inp.focus(); }, extra: [h('button.btn.go', { id: 'term-go', onclick: () => { go(); inp.focus(); } }, 'Enter')] }); setTimeout(() => inp.focus(), 60);
  }
  onSolved(): void { const c = this.c; c.screens.vals.term = this.lines(); c.audio.play('unlock'); c.doors.unlock('dAccess'); }
}
