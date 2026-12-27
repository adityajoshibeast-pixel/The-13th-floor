import * as THREE from 'three';
import type { AssetManager } from '../core/AssetManager';
/** Uniforms shared by every material of one cell: lightmaps, probe volume, reflection box and light-group levels. */
export interface CellUniforms { [k: string]: { value: unknown }; uLm0: { value: THREE.Texture | null }; uLm1: { value: THREE.Texture | null }; uLG: { value: THREE.Vector2 }; uLC: { value: THREE.Color }; uPA0: { value: THREE.Data3DTexture | null }; uPD0: { value: THREE.Data3DTexture | null }; uPA1: { value: THREE.Data3DTexture | null }; uPD1: { value: THREE.Data3DTexture | null }; uPMin: { value: THREE.Vector3 }; uPInv: { value: THREE.Vector3 }; uBoxMin: { value: THREE.Vector3 }; uBoxMax: { value: THREE.Vector3 }; uBoxPos: { value: THREE.Vector3 }; uRefl: { value: number }; uAmb: { value: THREE.Color } }
let black3: THREE.Data3DTexture | null = null, black2: THREE.DataTexture | null = null;
const b3 = (): THREE.Data3DTexture => { if (!black3) { black3 = new THREE.Data3DTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, 1); black3.needsUpdate = true; } return black3; };
const b2 = (): THREE.DataTexture => { if (!black2) { black2 = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black2.needsUpdate = true; } return black2; };
export function cellUniforms(): CellUniforms { return { uLm0: { value: b2() }, uLm1: { value: b2() }, uLG: { value: new THREE.Vector2(1, 1) }, uLC: { value: new THREE.Color(1, 1, 1) }, uPA0: { value: b3() }, uPD0: { value: b3() }, uPA1: { value: b3() }, uPD1: { value: b3() }, uPMin: { value: new THREE.Vector3() }, uPInv: { value: new THREE.Vector3(1, 1, 1) }, uBoxMin: { value: new THREE.Vector3(-50, -50, -50) }, uBoxMax: { value: new THREE.Vector3(50, 50, 50) }, uBoxPos: { value: new THREE.Vector3() }, uRefl: { value: 1 }, uAmb: { value: new THREE.Color(0, 0, 0) } }; }
export type Mode = 'static' | 'dyn' | 'char' | 'sign';
const VPARS = `
#ifdef T13_TINT
attribute vec4 aTint; centroid varying vec4 vTint;
#endif
#ifdef T13_STATIC
attribute vec2 aLm; attribute vec4 aLa; centroid varying vec2 vLm; centroid varying vec3 vLa;
#ifdef T13_B
attribute vec4 aLb; centroid varying vec3 vLb;
#endif
#endif
varying vec3 vW;`;
const VMAIN = `
#ifdef T13_TINT
vTint = aTint;
#endif
#ifdef T13_STATIC
vLm = aLm; vLa = aLa.rgb;
#ifdef T13_B
vLb = aLb.rgb;
#endif
#endif
{ vec4 wq = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
wq = instanceMatrix * wq;
#endif
vW = (modelMatrix * wq).xyz; }`;
const FPARS = `
uniform vec2 uLG; uniform vec3 uLC, uAmb; uniform vec3 uBoxMin, uBoxMax, uBoxPos; uniform float uRefl, uCap; varying vec3 vW;
#ifdef T13_TINT
centroid varying vec4 vTint;
#endif
#ifdef T13_STATIC
uniform sampler2D uLm0; centroid varying vec2 vLm; centroid varying vec3 vLa;
#ifdef T13_B
uniform sampler2D uLm1; centroid varying vec3 vLb;
#endif
#else
precision highp sampler3D;
uniform sampler3D uPA0, uPD0, uPA1, uPD1; uniform vec3 uPMin, uPInv;
vec3 t13Probe(vec3 w, vec3 n) { vec3 q = clamp((w - uPMin) * uPInv, 0.0, 1.0); vec3 e = texture(uPA0, q).rgb * max(0.06, 1.0 + 1.3333 * dot(n, texture(uPD0, q).xyz)) * uLG.x; e += texture(uPA1, q).rgb * max(0.06, 1.0 + 1.3333 * dot(n, texture(uPD1, q).xyz)) * uLG.y; return e; }
#endif
vec3 t13Box(vec3 r) { vec3 a = (uBoxMax - vW) / r, b = (uBoxMin - vW) / r, m = max(a, b); float t = max(0.0, min(min(m.x, m.y), m.z)); return vW + r * t - uBoxPos; }
`;
const FLIGHT = `
#include <lights_fragment_maps>
{ vec3 bk;
#ifdef T13_STATIC
 bk = (vLa + texture2D(uLm0, vLm).rgb) * uLG.x;
 #ifdef T13_B
 bk += (vLb + texture2D(uLm1, vLm).rgb) * uLG.y;
 #endif
#else
 bk = t13Probe(vW, transformNormalByInverseViewMatrix(normal, viewMatrix));
#endif
 bk = bk * uLC + uAmb; irradiance = bk;
 #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
 radiance *= uRefl * clamp(dot(bk, vec3(0.2126, 0.7152, 0.0722)) * 2.2 + 0.12, 0.0, 1.15);
 #endif
}`;
/** metres per tile lives in Kit; here only surface response */
const SURF: Record<string, { metal?: number; env?: number; nrm?: number; side?: boolean }> = { steel: { env: 1 }, brass: { env: 1 }, metal: {}, fabric: { side: true, env: 0.35 }, plaid: { side: true, env: 0.3 }, leather: { env: 0.7 }, paper: { side: true, env: 0.3 }, blueprint: { side: true, env: 0.3 }, carpet: { env: 0.15 }, carpet_blue: { env: 0.15 }, carpet_brown: { env: 0.15 }, plaster: { env: 0.4 }, plaster_old: { env: 0.4 }, concrete: { env: 0.4 }, brick: { env: 0.35 } };
export class MaterialLibrary {
  readonly time = { value: 0 }; /** 1 while a reflection probe is captured: metals are drawn as diffuse so rooms full of steel are not black */ readonly capture = { value: 0 };
  /** a dark stand-in for reflections. A material has it from the start, so its shader stays the same when the real capture of its room arrives */ blank: THREE.Texture | null = null; private loads = new WeakMap<THREE.Material, Promise<void>>();
  constructor(private assets: AssetManager) {}
  /** resolves when the pictures of a material are there */
  ready(m: THREE.Material): Promise<void> { return this.loads.get(m) ?? Promise.resolve(); }
  private patch(m: THREE.MeshStandardMaterial, u: CellUniforms, mode: Mode, flat: boolean, tint: boolean, hasB: boolean, sway = false): void {
    const def: Record<string, string> = {}; if (mode === 'static') def.T13_STATIC = ''; if (tint) def.T13_TINT = ''; if (hasB && mode === 'static') def.T13_B = ''; m.defines = { ...(m.defines ?? {}), ...def }; if (!m.envMap) m.envMap = this.blank;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VPARS).replace('#include <project_vertex>', '#include <project_vertex>' + VMAIN);
      if (sway) { s.uniforms.uTime = this.time; s.vertexShader = s.vertexShader.replace('varying vec3 vW;', 'varying vec3 vW; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * sin(uTime * 0.7 + position.x * 3.1 + position.z * 2.3) * 0.012 * smoothstep(2.4, 0.2, uv.y * 0.42);'); }
      const env = THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', 'reflectVec = normalize( t13Box( transformDirectionByInverseViewMatrix( reflectVec, viewMatrix ) ) );');
      s.uniforms.uCap = this.capture; let f = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - uCap;').replace('#include <common>', '#include <common>' + FPARS).replace('#include <envmap_physical_pars_fragment>', env).replace('#include <lights_fragment_maps>', FLIGHT);
      if (tint) { f = f.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= pow(max(vTint.rgb, 0.0), vec3(2.2));').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = ' + (flat ? 'clamp(vTint.a, 0.03, 1.0);' : 'clamp(roughnessFactor * vTint.a * 2.0, 0.03, 1.0);')); }
      if (mode === 'sign') f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vEm;').replace('varying vec3 vW;', 'varying vec3 vW; varying float vEm;'); if (mode === 'sign') { s.vertexShader = s.vertexShader.replace('varying vec3 vW;', 'varying vec3 vW; attribute float aEm; varying float vEm;').replace('{ vec4 wq', 'vEm = aEm; { vec4 wq'); }
      /* with multisampling a pixel's centre can lie outside a grazing triangle, and what is interpolated there may not be a number; keep it out of the picture */ s.fragmentShader = f.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = clamp(gl_FragColor.rgb, vec3(0.0), vec3(60.0));');
    }; m.customProgramCacheKey = () => `t13|${mode}|${flat}|${tint}|${hasB}|${sway}`;
  }
  /** material for a batch key ("wood", "flat", "tile_checker@0.6", "emit1", "glass") */
  surface(key: string, u: CellUniforms, mode: 'static' | 'dyn', hasB: boolean): THREE.Material {
    if (key.startsWith('emit')) return this.emissive(u, key.endsWith('1') ? 1 : 0); if (key === 'glass') return this.glass(u);
    const sway = key.includes('~'), base = key.split('@')[0].replace('~', ''), flat = base.startsWith('flat'), d = SURF[base] ?? {}, m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: base === 'flatm' ? 1 : flat ? 0 : 1, envMapIntensity: d.env ?? 0.8, side: d.side ? THREE.DoubleSide : THREE.FrontSide }); m.name = `${key}:${mode}`; this.patch(m, u, mode, flat, true, hasB, sway); if (!flat) this.loads.set(m, this.textures(m, base).catch(() => undefined)); return m;
  }
  private async textures(m: THREE.MeshStandardMaterial, base: string): Promise<void> { m.color.set(0xffffff); const [c, n, r] = await Promise.all([this.assets.texture(base + '_c', true), this.assets.texture(base + '_n', false), this.assets.texture(base + '_r', false)]); m.map = c; m.normalMap = n; m.roughnessMap = r; m.metalnessMap = r; m.aoMap = r; m.aoMapIntensity = 0.8; m.needsUpdate = true; }
  emissive(u: CellUniforms, g: 0 | 1): THREE.Material { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); m.name = 'emit' + g; m.onBeforeCompile = s => { s.uniforms.uLG = u.uLG; s.uniforms.uLC = u.uLC; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; varying vec4 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = aTint;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint; uniform vec2 uLG; uniform vec3 uLC;').replace('#include <color_fragment>', `diffuseColor.rgb = pow(max(vTint.rgb, 0.0), vec3(2.2)) * (vTint.a * 10.0) * mix(vec3(1.0), uLC, 0.7) * (0.015 + ${g ? 'uLG.y' : 'uLG.x'});`); }; m.customProgramCacheKey = () => 't13emit' + g; return m; }
  glass(u: CellUniforms): THREE.Material { const m = new THREE.MeshStandardMaterial({ roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide }); m.name = 'glass'; this.patch(m, u, 'dyn', true, true, false); return m; }
  sign(u: CellUniforms, map: THREE.Texture, alpha: boolean, rough = 0.65): THREE.MeshStandardMaterial { const m = new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: 0, envMapIntensity: 0.3, transparent: alpha, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: !alpha }); m.name = 'sign'; /* an atlas or a screen belongs to one material */ m.addEventListener('dispose', () => map.dispose()); this.patch(m, u, 'sign', false, false, false); return m; }
  /** convert a loaded glTF material so it is lit by the probe volume of a cell */
  character(src: THREE.MeshStandardMaterial, u: CellUniforms): THREE.MeshStandardMaterial { const m = src.clone(); m.envMapIntensity = 0.45; if (m.transparent || m.alphaTest > 0 || src.name.includes('opacity')) { m.transparent = false; m.alphaTest = 0.42; m.side = THREE.DoubleSide; m.depthWrite = true; } this.patch(m, u, 'char', false, false, false); return m; }
}
