import type { PlayerState } from '../player/PlayerController';
import type { AnimationController } from './AnimationController';
/** Maps player movement to locomotion weights; both protagonists use their own clip set (male / female skeleton). */
export class ProtagonistAnimation {
  private w = { idle: 1, walk: 0, run: 0, crouch: 0 }; forced: string | null = null;
  constructor(private anim: AnimationController, private speeds: { walk: number; run: number }) {}
  setAnimation(id: string | null): void { this.forced = id; if (id) this.anim.once(id, 0.25); }
  update(dt: number, s: PlayerState): void { const v = s.speed, cr = s.crouching ? 1 : 0, run = Math.max(0, Math.min(1, (v - 1.9) / 0.9)), walk = Math.max(0, Math.min(1, v / 0.9)) * (1 - run), t = { idle: (1 - Math.min(1, v / 0.9)) * (1 - cr), walk: walk * (1 - cr * 0.45), run: run * (1 - cr), crouch: cr * (v > 0.2 ? 0.55 : 1) }, k = 1 - Math.exp(-dt * 9); for (const n of ['idle', 'walk', 'run', 'crouch'] as const) this.w[n] += (t[n] - this.w[n]) * k; this.anim.blend(this.w); this.anim.speed('walk', Math.max(0.55, v / this.speeds.walk)); this.anim.speed('run', Math.max(0.7, v / this.speeds.run)); this.anim.update(dt); }
}
