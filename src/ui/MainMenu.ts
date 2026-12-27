import type { Ctx } from '../core/Context';
import { Config } from '../core/Config';
import type { SaveData } from '../core/SaveManager';
import { fmtTime, h, roving } from './dom';
export interface MenuItem { floor: string; label: string; note?: string; id: string; off?: boolean; go: () => void }
/** The panel of the lift, used as a menu: every entry is a floor. */
export function liftPanel(c: Ctx, items: MenuItem[], led: HTMLElement, rest: string): HTMLElement { const el = h('nav.floors', null, ...items.map(i => { const on = (): void => { if (!i.off) { led.textContent = i.floor; } }, b = h('button.floor', { id: i.id, disabled: i.off, onclick: () => { c.audio.unlock(); c.audio.play('ui_click'); i.go(); }, onmouseenter: () => { on(); if (!i.off) c.audio.play('ui_hover'); }, onfocus: on, onmouseleave: () => { led.textContent = rest; } }, h('i', null, i.floor), h('span', null, i.label), i.note ? h('small', null, i.note) : null); return b; })); return el; }
export const saveNote = (s: SaveData | null | undefined): string => (s ? `${s.protagonistName}, chapter ${s.chapter}` : '');
export class MainMenu {
  el: HTMLElement | null = null;
  constructor(private root: HTMLElement, private c: Ctx) {}
  async show(): Promise<void> {
    this.hide(); const c = this.c, saves = await c.saves.list(), list = Object.values(saves).filter((s): s is SaveData => !!s).sort((a, b) => b.date - a.date), last = list[0], led = h('div.led', { 'aria-hidden': 'true' }, '13'); const u = c.ui; const items: MenuItem[] = [
      { floor: '13', label: 'Continue', note: saveNote(last), id: 'm-continue', off: !last, go: () => void c.game.load(last.slot) }, { floor: '12', label: 'New game', id: 'm-new', go: () => void u.select.open() }, { floor: '11', label: 'Load game', id: 'm-load', off: !last, go: () => void u.saves('load') }, { floor: '10', label: 'How to play', note: 'controls, hints, all endings', id: 'm-guide', go: () => u.guide.open() }, { floor: '9', label: 'Settings', id: 'm-settings', go: () => u.openSettings() }, { floor: '8', label: 'Benchmark', id: 'm-bench', go: () => void c.game.benchmark() }, { floor: '7', label: 'Credits', id: 'm-credits', go: () => u.credits.open() }, ...(c.game.isDesktop ? [{ floor: 'G', label: 'Quit', id: 'm-quit', go: () => c.game.quit() }] : [])];
    this.el = h('div.menu.live', null, h('div.brand', null, led, h('div', null, h('h1', null, 'The 13th Floor'), h('p', null, Config.tagline))), liftPanel(c, items, led, '13'), h('div.foot', null, 'paperandpixel')); roving(this.el); this.root.append(this.el); (this.el.querySelector(last ? '#m-continue' : '#m-new') as HTMLElement).focus({ preventScroll: true });
  }
  visible(on: boolean): void { if (this.el) this.el.hidden = !on; }
  hide(): void { this.el?.remove(); this.el = null; }
}
/** list of save slots with portrait, protagonist, chapter, playtime, date and completion */
export function saveList(c: Ctx, saves: Record<string, SaveData | null>, mode: 'load' | 'save', pick: (slot: string) => void, remove: (slot: string) => void): HTMLElement {
  const names: Record<string, string> = { auto: 'Autosave', slot1: 'Slot 1', slot2: 'Slot 2', slot3: 'Slot 3' }; void c; return h('div.saves', null, ...Object.entries(saves).filter(([k]) => !(mode === 'save' && k === 'auto')).map(([k, s]) => h('div', { style: 'display:grid;grid-template-columns:1fr auto;gap:.6em;align-items:center' }, h('button.save', { id: `${mode}-${k}`, disabled: mode === 'load' && !s, onclick: () => pick(k) }, s ? h('img', { src: `./assets/textures/portraits/${s.protagonist}.webp`, alt: s.protagonistName }) : h('div.ph0'), h('div', null, h('small', null, names[k]), h('b', null, s ? `${s.protagonistName}  \u2013  ${s.chapterName}` : 'Empty'), h('small', null, s ? `Chapter ${s.chapter}, ${fmtTime(s.playtime)} played, ${new Date(s.date).toLocaleString()}` : mode === 'save' ? 'Save here' : '')), h('div.pc', null, s ? `${Math.round(s.completion * 100)}%` : '')), s ? h('button.btn.ghost', { 'aria-label': `Delete ${names[k]}`, onclick: () => remove(k) }, 'Delete') : h('span'))));
}
