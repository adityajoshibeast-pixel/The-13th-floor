import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
/** Loads and caches textures, models and binary files. Textures ship as WebP: small on disk, decoded off the main thread, and scaled down for weaker presets before they reach the graphics card. */
export class AssetManager {
  readonly base = './assets/'; private tex = new Map<string, Promise<THREE.Texture>>(); private gltf = new Map<string, Promise<GLTF>>(); readonly loader = new GLTFLoader(); scale = 1; anisotropy = 4; inflight = 0; bytes = 0;
  async bin(path: string): Promise<ArrayBuffer | null> { this.inflight++; try { const r = await fetch(this.base + path); if (!r.ok || (r.headers.get('content-type') ?? '').includes('text/html')) return null; return await r.arrayBuffer(); } catch { return null; } finally { this.inflight--; } }
  async gz(path: string): Promise<ArrayBuffer | null> { const b = await this.bin(path); if (!b) return null; const u = new Uint8Array(b); if (u[0] !== 0x1f || u[1] !== 0x8b) return b; return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
  async json<T>(path: string): Promise<T | null> { const b = await this.bin(path); return b ? (JSON.parse(new TextDecoder().decode(b)) as T) : null; }
  texture(name: string, srgb: boolean, repeat = true): Promise<THREE.Texture> {
    const k = name + (srgb ? ':c' : ':l') + this.scale; let p = this.tex.get(k); if (p) return p;
    p = (async () => {
      let t: THREE.Texture; this.inflight++;
      try { const b = await this.bin('textures/' + name + '.webp'); if (!b) return new THREE.Texture(); const blob = new Blob([b], { type: 'image/webp' }); let bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: repeat ? 'none' : 'flipY' }); if (this.scale < 1 && bmp.width > 256) { const w = Math.round(bmp.width * this.scale), h = Math.round(bmp.height * this.scale); const b2 = await createImageBitmap(bmp, { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' }); bmp.close(); bmp = b2; } t = new THREE.Texture(bmp); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      } finally { this.inflight--; }
      t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = this.anisotropy; t.needsUpdate = true; once(t); const im = t.image as { width: number; height: number }; this.bytes += (im?.width ?? 0) * (im?.height ?? 0) * 5.33; return t;
    })(); this.tex.set(k, p); return p;
  }
  model(path: string): Promise<GLTF> { let p = this.gltf.get(path); if (!p) { p = this.loader.loadAsync(this.base + path); if (path.startsWith('characters/')) p = p.then(g => { g.scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) for (const v of Object.values(m)) if (v instanceof THREE.Texture) once(v); }); return g; }); this.gltf.set(path, p); } return p; }
  release(path: string): void { const p = this.gltf.get(path); if (!p) return; this.gltf.delete(path); void p.then(g => disposeTree(g.scene)); }
  image(path: string): Promise<HTMLImageElement> { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = this.base + path; }); }
}
/** Once a picture is on the graphics card, the copy in main memory is not needed again: these textures are never changed or reloaded, and a lost graphics context restarts the game. */
function once(t: THREE.Texture): void { t.onUpdate = () => { t.onUpdate = null; (t.image as Partial<ImageBitmap> | undefined)?.close?.(); }; }
export function disposeTree(o: THREE.Object3D): void { o.traverse(c => { const m = c as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) { for (const v of Object.values(q)) if (v instanceof THREE.Texture) v.dispose(); q.dispose(); } }); }
