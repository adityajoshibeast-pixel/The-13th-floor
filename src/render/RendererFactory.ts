import * as THREE from 'three';
import { Config } from '../core/Config';
/** WebGL2 renderer with sRGB output, ACES (or AgX) tone mapping, soft shadows and context-loss recovery. */
export class RendererFactory {
  readonly renderer: THREE.WebGLRenderer; readonly gpu: string; lost = false; onLost: (() => void) | null = null; onRestored: (() => void) | null = null;
  constructor(readonly canvas: HTMLCanvasElement) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false }); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = Config.render.exposure; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; /* soft filtered; PCFSoftShadowMap no longer exists in r188 */ r.info.autoReset = false; this.renderer = r;
    const gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.onLost?.(); }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.onRestored?.(); });
  }
  setToneMapping(kind: 'aces' | 'agx'): void { this.renderer.toneMapping = kind === 'agx' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping; }
}
