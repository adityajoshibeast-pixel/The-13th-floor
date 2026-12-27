import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';
import { Config, type Preset, type QualitySettings } from '../core/Config';
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';
/** Horizon-style ambient occlusion at half resolution with a depth-aware blur; only used on High and Ultra. */
class AOPass extends Pass {
  private a = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); private b = this.a.clone(); private q = new FullScreenQuad();
  private ao = new THREE.ShaderMaterial({ uniforms: { d: { value: null }, pi: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, near: { value: 0.05 }, far: { value: 200 }, asp: { value: 1 }, tf: { value: 1 } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D d; uniform mat4 pi; uniform vec2 res; uniform float near, far, asp, tf;
    vec3 vp(vec2 u){ float z = texture2D(d, u).r; vec4 c = pi * vec4(u * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return c.xyz / c.w; }
    void main(){ vec3 p = vp(vUv); if (-p.z > 40.0) { gl_FragColor = vec4(1.0, -p.z, 0.0, 1.0); return; } vec3 n = normalize(cross(dFdx(p), dFdy(p))); float an = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, o = 0.0; float r = 0.42 / (-p.z * tf);
      for (int i = 0; i < 12; i++) { float a = an + float(i) * 2.39996, s = sqrt((float(i) + 0.5) / 12.0) * r; vec2 u = vUv + vec2(cos(a) / asp, sin(a)) * s * 0.5; vec3 q = vp(u) - p; float l2 = dot(q, q); o += max(0.0, dot(n, q) - 0.012 * -p.z * 0.4) / (l2 + 0.012) * smoothstep(0.5, 0.1, sqrt(l2)); }
      gl_FragColor = vec4(clamp(1.0 - o * 0.055, 0.0, 1.0), -p.z, 0.0, 1.0); }` });
  private bl = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 dir; void main(){ vec4 c = texture2D(t, vUv); float s = c.r, w = 1.0; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec4 q = texture2D(t, vUv + dir * float(i)); float k = exp(-abs(q.g - c.g) * 9.0) * (1.0 - abs(float(i)) * 0.2); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }` });
  private mx = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: null } }, vertexShader: VS, fragmentShader: 'varying vec2 vUv; uniform sampler2D t, a; void main(){ vec4 c = texture2D(t, vUv); gl_FragColor = vec4(c.rgb * texture2D(a, vUv).r, c.a); }' });
  constructor(private cam: THREE.PerspectiveCamera) { super(); }
  setSize(w: number, h: number): void { this.a.setSize(w >> 1, h >> 1); this.b.setSize(w >> 1, h >> 1); }
  render(r: THREE.WebGLRenderer, wb: THREE.WebGLRenderTarget, rb: THREE.WebGLRenderTarget): void {
    const u = this.ao.uniforms; u.d.value = rb.depthTexture; (u.pi.value as THREE.Matrix4).copy(this.cam.projectionMatrixInverse); u.asp.value = this.cam.aspect; u.tf.value = Math.tan((this.cam.fov * Math.PI) / 360) * 2; const go = (m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null): void => { this.q.material = m; r.setRenderTarget(t); this.q.render(r); };
    go(this.ao, this.a); this.bl.uniforms.t.value = this.a.texture; (this.bl.uniforms.dir.value as THREE.Vector2).set(1 / this.a.width, 0); go(this.bl, this.b); this.bl.uniforms.t.value = this.b.texture; (this.bl.uniforms.dir.value as THREE.Vector2).set(0, 1 / this.a.height); go(this.bl, this.a); this.mx.uniforms.t.value = rb.texture; this.mx.uniforms.a.value = this.a.texture; go(this.mx, this.renderToScreen ? null : wb);
  }
  dispose(): void { this.a.dispose(); this.b.dispose(); this.ao.dispose(); this.bl.dispose(); this.mx.dispose(); this.q.dispose(); }
}
const FINISH = { uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uGrain: { value: 0.01 }, uVig: { value: 0.24 }, uCA: { value: 0.0009 }, uLift: { value: 0.006 }, uCon: { value: 1.03 }, uSat: { value: 0.97 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uFade: { value: 0 }, uBlur: { value: 0 }, uWarp: { value: 0 }, uAsp: { value: 1.7 } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uT, uGrain, uVig, uCA, uLift, uCon, uSat, uFade, uBlur, uWarp, uAsp; uniform vec3 uTint;
  float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec3 S(vec2 u){ return texture2D(tDiffuse, u).rgb; }
  void main(){ vec2 c = vUv - 0.5, u = vUv; float r2 = dot(c, c); if (uWarp > 0.0) u += vec2(sin(vUv.y * 9.0 + uT * 1.7), cos(vUv.x * 8.0 + uT * 1.3)) * 0.004 * uWarp; vec3 col;
    if (uBlur > 0.001) { col = vec3(0.0); float w = 0.0; for (int i = 0; i < 16; i++) { float a = float(i) * 2.39996, s = sqrt((float(i) + 0.5) / 16.0) * uBlur * 0.016; vec3 q = min(S(u + vec2(cos(a) / uAsp, sin(a)) * s), vec3(6.0)); col += q; w += 1.0; } col /= w; }
    else if (uCA > 0.0) { vec2 o = c * r2 * uCA * 8.0; col = vec3(S(u + o).r, S(u).g, S(u - o).b); } else col = S(u);
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(l), col, uSat) * uTint; col = max(vec3(0.0), 0.18 * pow(max(col, 1e-5) / 0.18, vec3(uCon))); col += uLift * vec3(0.8, 0.95, 1.15);
    float v = smoothstep(0.95, 0.25, length(c * vec2(uAsp * 0.62, 1.0))); col *= mix(1.0, v, uVig * 1.7); float g = h(vUv * vec2(1920.0, 1080.0) + fract(uT) * 71.0) - 0.5; col *= 1.0 + g * uGrain * 7.0; col += g * uGrain * 0.05; col *= 1.0 - uFade; gl_FragColor = vec4(col, 1.0); }` };
export interface Grade { tint?: [number, number, number]; saturation?: number; contrast?: number; vignette?: number }
/** Composer in the order: render, AO, bloom, AA, finishing (grade, vignette, grain, inspection blur), output. */
export class PostFX {
  private composer!: EffectComposer; private finish!: ShaderPass; private rp!: RenderPass; private bloom: UnrealBloomPass | null = null; private w = 1; private h = 1; private pr = 1; private grade: Required<Grade> = { tint: [1, 1, 1], saturation: Config.render.saturation, contrast: Config.render.contrast, vignette: Config.render.vignette }; private cur = new THREE.Vector3(1, 1, 1); fade = 0; blur = 0; warp = 0; exposure = 1;
  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private cam: THREE.PerspectiveCamera) { this.build(Config.presets.medium); }
  private build(q: QualitySettings): void {
    this.composer?.dispose(); const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa }); if (q.ao) { rt.depthTexture = new THREE.DepthTexture(4, 4); rt.depthTexture.type = THREE.UnsignedIntType; } this.composer = new EffectComposer(this.r, rt); this.rp = new RenderPass(this.scene, this.cam); this.composer.addPass(this.rp); if (q.ao) this.composer.addPass(new AOPass(this.cam)); this.bloom = null; if (q.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), Config.render.bloomStrength, Config.render.bloomRadius, Config.render.bloomThreshold); this.composer.addPass(this.bloom); } this.finish = new ShaderPass(FINISH); const u = this.finish.uniforms; u.uGrain.value = Config.render.grain; u.uCA.value = q.bloom ? Config.render.aberration : 0; u.uLift.value = Config.render.lift; if (q.msaa && q.ao) this.composer.addPass(new SMAAPass()); this.composer.addPass(this.finish); this.composer.addPass(new OutputPass()); if (!q.msaa) this.composer.addPass(new FXAAPass()); this.resize(this.w, this.h, this.pr);
  }
  setQuality(p: Preset): void { this.build(Config.presets[p]); }
  setExposure(v: number): void { this.exposure = v; }
  /** 0 = everything sharp, 1 = background fully blurred for item inspection */
  setFocus(d: number): void { this.blur = d; }
  setGrade(g: Grade): void { this.grade = { tint: g.tint ?? [1, 1, 1], saturation: g.saturation ?? Config.render.saturation, contrast: g.contrast ?? Config.render.contrast, vignette: g.vignette ?? Config.render.vignette }; }
  setEffects(s: { grain?: number; aberration?: number; warp?: number }): void { const u = this.finish.uniforms; if (s.grain !== undefined) u.uGrain.value = s.grain; if (s.aberration !== undefined) u.uCA.value = s.aberration; if (s.warp !== undefined) this.warp = s.warp; }
  resize(w: number, h: number, pr = this.pr): void { this.w = w; this.h = h; this.pr = pr; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.finish.uniforms.uAsp.value = w / Math.max(1, h); }
  render(dt: number, t = 0): void { const u = this.finish.uniforms, k = 1 - Math.exp(-dt * 1.6), T = u.uTint.value as THREE.Vector3; this.cur.lerp(new THREE.Vector3(...this.grade.tint), k); T.copy(this.cur); u.uSat.value += (this.grade.saturation - u.uSat.value) * k; u.uCon.value += (this.grade.contrast - u.uCon.value) * k; u.uVig.value += (this.grade.vignette - u.uVig.value) * k; u.uT.value = t % 1000; u.uFade.value = this.fade; u.uBlur.value = this.blur; u.uWarp.value += (this.warp - u.uWarp.value) * k; this.r.toneMappingExposure = this.exposure; this.composer.render(dt); }
  dispose(): void { this.composer.dispose(); }
}
