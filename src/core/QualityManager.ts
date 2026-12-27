import { Config, type Preset, type QualitySettings, type UserSettings } from './Config';
import { bus } from './EventBus';
/** Preset selection plus adaptive resolution. Adaptive scaling lowers resolution before it lowers the preset. */
export class QualityManager {
  preset: Preset = 'medium'; scale = 1; private low = 0; private high = 0; private avg = 1 / 60;
  constructor(private settings: () => UserSettings) {}
  get q(): QualitySettings { return Config.presets[this.preset]; }
  static detect(renderer: string, cores: number): Preset {
    const r = renderer.toLowerCase();
    if (/swiftshader|llvmpipe|lavapipe|software|basic render/.test(r)) return 'low';
    if (/rtx|radeon rx [67]|apple m[1-9]|geforce gtx 1[06]/.test(r)) return 'high';
    if (/intel|uhd|iris|hd graphics/.test(r)) return cores >= 8 && /iris|arc/.test(r) ? 'medium' : 'low';
    return 'medium';
  }
  apply(gpu: string): void { const p = this.settings().preset; this.preset = p === 'auto' ? QualityManager.detect(gpu, navigator.hardwareConcurrency ?? 4) : p; this.scale = 1; this.low = this.high = 0; bus.emit('quality', { preset: this.preset }); }
  /** returns true when the internal resolution changed */
  update(dt: number): boolean {
    if (!Config.quality.adaptiveEnabled || dt <= 0) return false;
    this.avg += (dt - this.avg) * 0.05; const fps = 1 / this.avg, t = Config.quality.targetFPS;
    if (fps < t * 0.93) { this.low += dt; this.high = 0; } else if (fps > t * 1.45) { this.high += dt; this.low = 0; } else { this.low = this.high = 0; }
    if (this.low > Config.quality.downAfterSeconds && this.scale > Config.quality.minScale) { this.scale = Math.max(Config.quality.minScale, this.scale - Config.quality.scaleStep); this.low = 0; return true; }
    if (this.high > Config.quality.upAfterSeconds && this.scale < 1) { this.scale = Math.min(1, this.scale + Config.quality.scaleStep); this.high = 0; return true; }
    return false;
  }
  get fps(): number { return 1 / this.avg; }
  pixelRatio(): number { return Math.min(devicePixelRatio || 1, Config.render.pixelRatioCap[this.preset]) * this.scale * this.settings().resolutionScale; }
}
