import type { Ctx } from '../core/Context';
import { fmtTime, h, roving } from './dom';
import { liftPanel, type MenuItem } from './MainMenu';
export class PauseMenu {
  el: HTMLElement | null = null;
  constructor(private root: HTMLElement, private c: Ctx) {}
  show(): void {
    this.hide(); const c = this.c, led = h('div.led', { 'aria-hidden': 'true' }, c.rooms.zone === 'F' ? '13' : c.rooms.zone === 'X' ? '--' : c.rooms.zone), o = c.objectives.current(), u = c.ui; const items: MenuItem[] = [{ floor: '7', label: 'Resume', id: 'p-resume', go: () => c.game.pause(false) }, { floor: '6', label: 'Save game', id: 'p-save', go: () => void u.saves('save') }, { floor: '5', label: 'Load game', id: 'p-load', go: () => void u.saves('load') }, { floor: '4', label: 'How to play', note: 'controls, hints, all endings', id: 'p-guide', go: () => u.guide.open() }, { floor: '3', label: 'Settings', id: 'p-settings', go: () => u.openSettings() }, { floor: '2', label: 'I am stuck', note: 'go back to a safe place in this room', id: 'p-stuck', go: () => { c.game.pause(false); void c.story.unstuck(); } }, { floor: '1', label: 'Main menu', note: 'progress is saved', id: 'p-menu', go: () => void c.game.toMenu() }];
    this.el = h('div.menu.live', { role: 'dialog', 'aria-label': 'Paused' }, h('div.brand', null, led, h('div', null, h('h1', { style: 'font-size:3.2em' }, 'Paused'), h('p', null, `Chapter ${c.chapters.n}, ${c.chapters.name}. ${fmtTime(c.game.playtime)} played.`), o ? h('p', { style: 'color:var(--brass2)' }, c.objectives.label(o)) : null)), liftPanel(c, items, led, led.textContent ?? '')); roving(this.el); this.root.append(this.el); (this.el.querySelector('#p-resume') as HTMLElement).focus({ preventScroll: true });
  }
  visible(on: boolean): void { if (this.el) this.el.hidden = !on; }
  hide(): void { this.el?.remove(); this.el = null; }
}
