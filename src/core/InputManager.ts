import { DefaultKeys, type UserSettings } from './Config';
type Handler = (action: string) => void;
/** Keyboard + mouse, fully rebindable. Pointer lock with a drag-look fallback when the browser refuses the lock. */
export class InputManager {
  private down = new Set<string>(); private look = { x: 0, y: 0 }; private handlers = new Set<Handler>(); private wheelFns = new Set<(d: number) => void>(); private mouseFns = new Set<(b: number, down: boolean, e: MouseEvent) => void>();
  locked = false; wantsLock = false; captureNext: ((code: string) => void) | null = null; lastX = -1; lastY = -1; lockFailed = false; onUnlock: (() => void) | null = null; /** sees every key first; return true to keep it from becoming an action */ intercept: ((code: string) => boolean) | null = null; private lockAt = 0; private askedAt = 0; private timer = 0; private releasing = false;
  constructor(private el: HTMLElement, private settings: () => UserSettings) {
    addEventListener('keydown', e => this.key(e, true)); addEventListener('keyup', e => this.key(e, false)); addEventListener('blur', () => this.down.clear());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked, own = this.releasing; this.locked = document.pointerLockElement === this.el; this.releasing = false; this.lastX = -1;
      if (this.locked) { this.lockFailed = false; this.lockAt = performance.now(); if (!this.wantsLock) this.release(); }
      else if (was && this.wantsLock) { if (own) this.ask(); /* given back by the game and wanted again at once */ else { this.wantsLock = false; this.onUnlock?.(); } }
    });
    document.addEventListener('pointerlockerror', () => { this.lockFailed = true; });
    addEventListener('mousemove', e => {
      if (this.locked) { if (performance.now() - this.lockAt > 60) { this.look.x += e.movementX; this.look.y += e.movementY; } }
      else if (this.wantsLock && this.lockFailed) { if (this.lastX >= 0) { this.look.x += e.clientX - this.lastX; this.look.y += e.clientY - this.lastY; } }
      this.lastX = e.clientX; this.lastY = e.clientY;
    });
    addEventListener('mousedown', e => { for (const f of this.mouseFns) f(e.button, true, e); this.again(); });
    addEventListener('mouseup', e => { for (const f of this.mouseFns) f(e.button, false, e); });
    addEventListener('wheel', e => { for (const f of this.wheelFns) f(Math.sign(e.deltaY)); }, { passive: true });
    addEventListener('contextmenu', e => e.preventDefault());
  }
  private key(e: KeyboardEvent, dn: boolean): void {
    const typing = e.target instanceof HTMLInputElement && e.target.type === 'text';
    if (this.captureNext && dn) { e.preventDefault(); const f = this.captureNext; this.captureNext = null; f(e.code); return; }
    if (typing && e.code !== 'Escape') return;
    if (e.code === 'Tab' || e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) e.preventDefault();
    if (dn && e.repeat) return;
    if (dn) this.down.add(e.code); else this.down.delete(e.code);
    if (dn) { if (this.intercept?.(e.code)) { this.down.delete(e.code); e.preventDefault(); return; } const a = this.actionOf(e.code); if (a) for (const h of [...this.handlers]) h(a); if (e.code !== 'Escape') this.again(); }
  }
  actionOf(code: string): string | null { const k = this.settings().keys; for (const a of Object.keys(DefaultKeys)) if ((k[a] ?? DefaultKeys[a]) === code) return a; return code === 'ControlLeft' ? 'crouch' : null; }
  held(action: string): boolean { return this.down.has(this.settings().keys[action] ?? DefaultKeys[action]) || (action === 'crouch' && this.down.has('ControlLeft')) || (action === 'run' && this.down.has('ShiftRight')); }
  label(action: string): string { const c = this.settings().keys[action] ?? DefaultKeys[action]; return c.replace(/^Key|^Digit/, '').replace('Left', '').replace('Right', '').replace('Escape', 'Esc'); }
  onAction(h: Handler): () => void { this.handlers.add(h); return () => this.handlers.delete(h); }
  onWheel(f: (d: number) => void): () => void { this.wheelFns.add(f); return () => this.wheelFns.delete(f); }
  onMouse(f: (b: number, down: boolean, e: MouseEvent) => void): () => void { this.mouseFns.add(f); return () => this.mouseFns.delete(f); }
  consumeLook(): { x: number; y: number } { const l = this.look; this.look = { x: 0, y: 0 }; return l; }
  lock(): void {
    this.wantsLock = true; this.look = { x: 0, y: 0 }; if (!this.locked) this.ask();
  }
  /** The mouse is only given away shortly after a key or a click, and not in the first second after Esc. Until then looking works without the lock, and every key, click and a short wait ask again. */
  private ask(): void {
    this.askedAt = performance.now(); const no = (): void => { this.lockFailed = true; clearTimeout(this.timer); this.timer = window.setTimeout(() => { if (navigator.userActivation?.isActive !== false) this.again(); }, 1400); };
    try { const p = this.el.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(no); } catch { no(); }
  }
  private again(): void { if (this.wantsLock && !this.locked && performance.now() - this.askedAt > 350) this.ask(); }
  unlock(): void { this.wantsLock = false; this.release(); this.look = { x: 0, y: 0 }; }
  private release(): void { if (!document.pointerLockElement) return; this.releasing = true; document.exitPointerLock(); }
  releaseAll(): void { this.down.clear(); }
}
