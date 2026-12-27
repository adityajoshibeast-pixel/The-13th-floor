import * as THREE from 'three';
/** Cross-fading clip player with one base layer and one gesture layer. */
export class AnimationController {
  readonly mixer: THREE.AnimationMixer; private acts = new Map<string, THREE.AnimationAction>(); current = ''; private gesture: THREE.AnimationAction | null = null; private gEnd = 0; private time = 0;
  constructor(root: THREE.Object3D, private clips: Map<string, THREE.AnimationClip>) { this.mixer = new THREE.AnimationMixer(root); }
  has(n: string): boolean { return this.clips.has(n); }
  private act(n: string): THREE.AnimationAction | null { let a = this.acts.get(n); if (!a) { const c = this.clips.get(n); if (!c) return null; a = this.mixer.clipAction(c); a.enabled = true; a.setEffectiveWeight(0); this.acts.set(n, a); } return a; }
  play(n: string, fade = 0.35, speed = 1, offset = 0): void { const a = this.act(n); if (!a) return; a.timeScale = speed; if (this.current === n) return; const b = this.acts.get(this.current); a.reset(); a.time = offset % a.getClip().duration; a.setEffectiveWeight(1); a.play(); if (b && fade > 0) { a.crossFadeFrom(b, fade, false); } else if (b) b.stop(); this.current = n; }
  speed(n: string, s: number): void { const a = this.acts.get(n); if (a) a.timeScale = s; }
  /** weights for a set of clips that run in sync (idle / walk / run / crouch) */
  blend(w: Record<string, number>): void { for (const [n, v] of Object.entries(w)) { const a = this.act(n); if (!a) continue; if (!a.isRunning()) a.play(); a.setEffectiveWeight(v); } }
  once(n: string, fade = 0.3): number { const a = this.act(n); if (!a) return 0; this.gesture?.fadeOut(fade); a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = false; a.fadeIn(fade); a.play(); const b = this.acts.get(this.current); b?.fadeOut(fade); this.gesture = a; const d = a.getClip().duration; this.gEnd = this.time + d - fade; return d; }
  update(dt: number): void { this.time += dt; if (this.gesture && this.time >= this.gEnd) { this.gesture.fadeOut(0.35); this.gesture = null; const b = this.acts.get(this.current); if (b) { b.reset(); b.setEffectiveWeight(1); b.fadeIn(0.35); b.play(); } } this.mixer.update(dt); }
  dispose(): void { this.mixer.stopAllAction(); }
}
