import type { UserSettings } from '../core/Config';
import { bus } from '../core/EventBus';
/** Turns the accessibility options into behaviour: DOM classes for the interface and simple questions for everything else. */
export class AccessibilityManager {
  constructor(private settings: () => UserSettings, private root: HTMLElement) { bus.on('settings', () => this.apply()); }
  apply(): void { const a = this.settings().access, s = this.root; s.style.setProperty('--sub', String(a.subtitleScale)); s.classList.toggle('calm', a.reducedMotion); s.classList.toggle('nosubs', !a.subtitles); s.classList.toggle('nodot', !a.crosshair); }
  get motion(): boolean { return !this.settings().access.reducedMotion; }
  get scares(): boolean { return !this.settings().access.reducedScares; }
  get flashes(): boolean { return this.settings().access.flashingEffects; }
  get hints(): boolean { return this.settings().access.puzzleHints; }
  get subtitles(): boolean { return this.settings().access.subtitles; }
}
