/** Fixed-cap game clock. `scale` is only changed by the automated test harness. */
export class Clock {
  time = 0; delta = 0; frame = 0; scale = 1; private last = -1; readonly maxDelta = 0.05; private timers: { at: number; fn: () => void; id: number }[] = []; private nextId = 1;
  tick(now: number): number {
    if (this.last < 0) this.last = now;
    const real = Math.min((now - this.last) / 1000, 0.25); this.last = now; this.delta = real; this.frame++; return real;
  }
  advance(dt: number): void {
    this.time += dt;
    for (const t of this.timers.filter(t => t.at <= this.time).sort((a, b) => a.at - b.at)) { this.timers.splice(this.timers.indexOf(t), 1); t.fn(); }
  }
  /** run fn after `s` seconds of un-paused game time */
  after(s: number, fn: () => void): number { const id = this.nextId++; this.timers.push({ at: this.time + s, fn, id }); return id; }
  wait(s: number): Promise<void> { return new Promise(r => this.after(s, r)); }
  cancel(id: number): void { this.timers = this.timers.filter(t => t.id !== id); }
  cancelAll(): void { this.timers = []; }
}
export const clock = new Clock();
