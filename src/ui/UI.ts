import type { Ctx } from '../core/Context';
import type { SaveData } from '../core/SaveManager';
import { Chapters } from '../gameplay/ObjectiveManager';
import { Journal } from '../gameplay/Journal';
import { PuzzleData } from '../gameplay/PuzzleManager';
import { BenchmarkUI } from './BenchmarkUI';
import { CharacterSelection } from './CharacterSelection';
import { Credits } from './Credits';
import { DialogueUI } from './DialogueUI';
import { h, roving } from './dom';
import { EndingUI } from './EndingUI';
import { EvidenceBoardUI } from './EvidenceBoardUI';
import { Guide } from './Guide';
import { HUD } from './HUD';
import { InventoryUI } from './InventoryUI';
import { JournalUI, paper } from './JournalUI';
import { LoadingScreen } from './LoadingScreen';
import { MainMenu, saveList } from './MainMenu';
import { MapUI } from './MapUI';
import { PauseMenu } from './PauseMenu';
import { PuzzleUI } from './PuzzleUI';
import { Settings } from './Settings';
export type OverlayKind = 'inventory' | 'journal' | 'map' | 'evidence' | 'objectives' | 'read';
/** Owns every screen and decides which one is on top. */
export class UI {
  readonly hud: HUD; readonly dialogue: DialogueUI; readonly puzzle: PuzzleUI; readonly loading: LoadingScreen; readonly menu: MainMenu; readonly pause: PauseMenu; readonly settings: Settings; readonly guide: Guide; readonly credits: Credits; readonly select: CharacterSelection; readonly inventory: InventoryUI; readonly journal: JournalUI; readonly map: MapUI; readonly board: EvidenceBoardUI; readonly ending: EndingUI; readonly bench: BenchmarkUI; private sheet: HTMLElement | null = null; private cur: OverlayKind | null = null; private small: HTMLElement | null = null; private readDone: (() => void) | null = null;
  constructor(readonly root: HTMLElement, private c: Ctx) {
    this.hud = new HUD(root); this.dialogue = new DialogueUI(root); this.puzzle = new PuzzleUI(root, c); this.menu = new MainMenu(root, c); this.pause = new PauseMenu(root, c); this.settings = new Settings(c); this.inventory = new InventoryUI(root, c); this.journal = new JournalUI(root, c); this.map = new MapUI(root, c); this.board = new EvidenceBoardUI(root, c); this.ending = new EndingUI(root, c); this.bench = new BenchmarkUI(root, c); this.select = new CharacterSelection(root, c); this.guide = new Guide(root, c); this.credits = new Credits(root, c); this.loading = new LoadingScreen(root);
    this.dialogue.onChoices = open => { if (open) c.input.unlock(); else if (c.state.mode === 'dialogue') c.input.lock(); };
  }
  /** hide the menu underneath a full-screen page */
  behind(on: boolean): void { this.menu.visible(!on); this.pause.visible(!on); }
  // ---- pages reachable from both menus ----
  openSettings(): void { this.closeSheet(); this.behind(true); this.sheet = this.settings.view(() => { this.c.audio.play('ui_back'); this.closeSheet(); }); this.root.append(this.sheet); }
  async saves(mode: 'load' | 'save'): Promise<void> {
    this.closeSheet(); this.behind(true); const all = await this.c.saves.list(), body = h('div.body.scroll'), draw = (s: Record<string, SaveData | null>): void => { body.replaceChildren(saveList(this.c, s, mode, slot => { if (mode === 'load') { this.closeSheet(true); void this.c.game.load(slot); } else void this.c.game.saveTo(slot).then(async ok => { this.hud.toast(ok ? 'Game saved.' : 'The game could not be saved here.', ok ? 'good' : 'bad'); draw(await this.c.saves.list()); }); }, slot => void this.c.saves.remove(slot).then(async () => draw(await this.c.saves.list())))); }; draw(all);
    this.sheet = h('div.panel.live.solid', { role: 'dialog', 'aria-label': mode === 'load' ? 'Load game' : 'Save game' }, h('div.sheet', null, h('header', null, h('h2', null, mode === 'load' ? 'Load game' : 'Save game')), body, h('footer', null, h('span.sp'), h('button.btn.go', { id: 'saves-back', onclick: () => { this.c.audio.play('ui_back'); this.closeSheet(); } }, 'Back')))); roving(this.sheet); this.root.append(this.sheet);
  }
  closeSheet(keepHidden = false): void { if (!this.sheet) return; this.sheet.remove(); this.sheet = null; if (!keepHidden) this.behind(false); }
  // ---- in-game overlays ----
  overlay(kind: OverlayKind, arg?: string): void {
    const c = this.c, same = this.cur === kind && kind !== 'read' && !arg; if (this.cur) this.dropOverlay(); if (same) { this.leaveOverlay(); return; } this.cur = kind; if (!c.state.has('overlay')) c.state.push('overlay'); c.input.unlock(); c.input.releaseAll(); c.audio.play(kind === 'read' ? 'paper' : 'ui_open'); if (kind === 'inventory') this.inventory.open(arg); else if (kind === 'journal') this.journal.open(arg); else if (kind === 'map') this.map.open(); else if (kind === 'evidence') this.board.open(); else if (kind === 'read' && arg) this.read(arg); else this.objectives();
  }
  get overlayOpen(): OverlayKind | null { return this.cur; }
  private dropOverlay(): void { this.inventory.close(); this.journal.close(); this.map.close(); this.board.close(); this.small?.remove(); this.small = null; this.cur = null; }
  private leaveOverlay(): void { this.c.state.pop('overlay'); if (this.c.state.mode === 'play') this.c.input.lock(); const d = this.readDone; this.readDone = null; d?.(); }
  closeOverlay(): void { if (!this.cur) return; this.c.audio.play('ui_back'); this.dropOverlay(); this.leaveOverlay(); }
  /** show a document full size; resolves when it is put down */
  document(id: string): Promise<void> { this.overlay('read', id); return new Promise(r => { this.readDone = r; }); }
  private read(id: string): void { const d = Journal.doc(id); if (!d) return; this.c.world.set('read.' + id, true); this.small = h('div.panel.live', { role: 'dialog', 'aria-label': d.title, onclick: (e: Event) => { if (e.target === this.small) this.closeOverlay(); } }, h('div', { style: 'width:min(43em,92vw);max-height:92vh;display:grid;grid-template-rows:1fr auto;gap:.8em' }, h('div.scroll', { style: 'padding:.4em' }, paper(d, this.c.who.getSelected().protagonistId)), h('div', { style: 'display:flex;gap:.7em;align-items:center' }, h('span', { style: 'color:var(--dim);flex:1' }, 'Kept in your journal'), h('button.btn.go', { id: 'read-close', onclick: () => this.closeOverlay() }, 'Put it down')))); this.root.append(this.small); (this.small.querySelector('#read-close') as HTMLElement).focus({ preventScroll: true }); }
  private objectives(): void {
    const c = this.c, ch = Chapters[c.chapters.n - 1], cur = c.objectives.current(), hintOn = c.settings.access.puzzleHints, pz = cur ? Object.keys(PuzzleData).find(k => cur.done.includes('puzzle.' + k)) : undefined; const box = h('div', { style: 'min-height:3em;margin:.7em 0 0;color:var(--lamp)' }); const drawHint = (): void => { if (!cur) return; const st = pz ? c.puzzles.getState(pz) : null; box.replaceChildren(h('p', { style: 'margin:0' }, cur.hint), ...(pz && st ? PuzzleData[pz].hints.slice(0, st.hint).map(t => h('p', { style: 'margin:.35em 0 0' }, t)) : [])); };
    this.small = h('div.panel.live', { role: 'dialog', 'aria-label': 'Objectives' }, h('div.sheet', { style: 'width:min(46em,92vw);height:auto;max-height:90vh' }, h('header', null, h('h2', null, ch.title), h('p', null, `Chapter ${ch.n} of 7. ${ch.date}`)), h('div.body.scroll', null, h('ul', { style: 'list-style:none;margin:0;padding:0' }, ...ch.objectives.filter(o => c.objectives.isDone(o) || o === cur).map(o => h('li', { style: `padding:.28em 0;${o === cur ? 'font:700 1.34em/1.25 var(--serif)' : 'color:var(--dim)'}` }, o === cur ? c.objectives.label(o) : `\u2713  ${o.text}`))), box), h('footer', null, hintOn && cur ? h('button.btn', { id: 'obj-hint', onclick: () => { if (box.childElementCount && pz) c.puzzles.getHint(pz, c.puzzles.getState(pz).hint + 1); c.audio.play('ui_page'); drawHint(); } }, 'Give me a hint') : null, h('span', { style: 'color:var(--dim)' }, `${Math.round(c.objectives.completion() * 100)}% of the story`), h('span.sp'), h('button.btn.go', { id: 'obj-close', onclick: () => this.closeOverlay() }, 'Close')))); roving(this.small); this.root.append(this.small);
  }
  /** Escape and shortcut keys, from the top screen down. Returns true when something used the key. */
  key(code: string): boolean {
    if (code === 'Escape') { if (this.credits.isOpen) { this.credits.close(); return true; } if (this.guide.isOpen) { this.guide.close(); return true; } if (this.sheet) { this.closeSheet(); return true; } if (this.bench.isOpen) { (this.root.querySelector('#bench-close') as HTMLElement | null)?.click(); return true; } if (this.ending.escape()) return true; if (this.puzzle.open) return this.puzzle.key(code); if (this.select.isOpen) { void this.select.back(); return true; } if (this.cur) { this.closeOverlay(); return true; } return false; }
    if (this.puzzle.open) return this.puzzle.key(code); if (this.cur === 'inventory' && this.inventory.key(code)) return true; return false;
  }
  /** close everything (before loading, or when returning to the menu) */
  reset(): void { this.closeSheet(true); this.guide.close(true); this.puzzle.hide(true); this.ending.clear(); this.dropOverlay(); this.readDone = null; this.pause.hide(); this.menu.hide(); this.dialogue.hide(); this.hud.clear(); this.bench.hide(); this.bench.done(); }
}
