import { Config } from '../core/Config';
import { bus } from '../core/EventBus';
import type { PlayerController } from './PlayerController';
/** Emits a step event every stride with the surface under the player. */
export class FootstepController {
  private acc = 0; private lastD = 0;
  constructor(private player: PlayerController, private surface: () => string) {}
  update(): void { const p = this.player, d = p.distance - this.lastD; this.lastD = p.distance; if (!p.grounded || p.actualSpeed < 0.3) { this.acc = Math.min(this.acc, Config.player.strideLength * 0.5); return; } this.acc += d; const s = p.running ? Config.player.runStride : p.crouching ? Config.player.strideLength * 0.75 : Config.player.strideLength; if (this.acc >= s) { this.acc -= s; bus.emit('footstep', { surface: this.surface(), run: p.running }); } }
}
