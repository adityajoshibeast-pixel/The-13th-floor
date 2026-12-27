/** Developer room viewer (viewer.html): renders any baked room from any named mark. Also used by the still-photograph tool. */
import '../ui/fonts.css';
import * as THREE from 'three';
import { Config, type Preset } from '../core/Config';
import { AssetManager } from '../core/AssetManager';
import { WorldStateManager } from '../world/WorldStateManager';
import { RendererFactory } from '../render/RendererFactory';
import { PostFX } from '../render/PostFX';
import { LightingRig } from '../render/LightingRig';
import { MaterialLibrary } from '../render/MaterialLibrary';
import { LightmapManager } from '../render/LightmapManager';
import { ScreenManager } from '../render/Screens';
import { loadFonts } from '../render/Signs';
import { ReflectionManager } from '../render/ReflectionManager';
import { Atmosphere } from '../render/Atmosphere';
import { RoomManager } from '../world/RoomManager';
import { Colliders } from '../world/Colliders';
import { ROOMS } from '../world/WorldBuilder';
const cv = document.getElementById('view') as HTMLCanvasElement, rf = new RendererFactory(cv), r = rf.renderer, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(Config.player.fov, 1, 0.05, 200); scene.background = new THREE.Color(0x020305);
const assets = new AssetManager(); const world = new WorldStateManager(), lib = new MaterialLibrary(assets), rig = new LightingRig(scene), col = new Colliders(), scr = new ScreenManager(assets, lib, world), refl = new ReflectionManager(r, scene, lib.capture), atm = new Atmosphere(scene), rooms = new RoomManager(scene, assets, lib, new LightmapManager(assets), scr, rig, col, world), fx = new PostFX(r, scene, cam);
rooms.addHooks({ onLoad: c => { for (const m of c.bp.mirrors) refl.createMirror(m, c); atm.addCell(c, 12, false); }, onUnload: c => { refl.removeMirrors(c); atm.removeCell(c.id); } });
const idle = async (): Promise<void> => { for (let i = 0; i < 400; i++) { if (!assets.inflight) return; await new Promise(q => setTimeout(q, 15)); } };
const api = { THREE, rooms, world, scr, scene, cam, r, ROOMS, gpu: rf.gpu, ready: false,
  async setup(p: Preset, w: number, h: number): Promise<void> { const q = Config.presets[p]; await loadFonts(); await scr.init(); rig.setQuality(q); refl.setQuality(q); atm.setQuality(q); fx.setQuality(p); fx.resize(w, h, 1); cam.aspect = w / h; cam.updateProjectionMatrix(); cv.style.width = w + 'px'; cv.style.height = h + 'px'; this.ready = true; },
  /** load a room (plus neighbours) and render from a mark or an explicit pose */
  async shot(id: string, version: string, mark: string | number[], also: string[] = [], t = 3): Promise<{ ms: number; calls: number; tris: number }> {
    rooms.clear(); rooms.zone = ROOMS[id].zone === '*' ? 'G' : ROOMS[id].zone; rooms.versions[id] = version; rooms.active = id; const c = await rooms.load(id); for (const a of also) await rooms.load(a); await idle(); if (!c) throw new Error('no cell'); for (const q of rooms.cells.values()) refl.captureEnv(q);
    if (typeof mark === 'string') { const m = c.bp.marks[mark]; cam.position.set(m.p[0], m.p[1] + 1.61, m.p[2]); cam.rotation.set(0, m.ry, 0, 'YXZ'); } else { cam.position.set(mark[0], mark[1], mark[2]); cam.rotation.set(mark[4] ?? 0, mark[3], 0, 'YXZ'); } cam.updateMatrixWorld(true); const all = [...rooms.cells.values()]; scr.update(all.flatMap(q => q.screens), t); lib.time.value = t; rig.update(t, cam.position); atm.update(t, cam.position, c, new Set(rooms.cells.keys()), rooms.cells); const t0 = performance.now(); refl.update(cam, new Set(rooms.cells.keys())); r.info.reset(); fx.render(0.016, t); r.getContext().finish(); return { ms: performance.now() - t0, calls: r.info.render.calls, tris: r.info.render.triangles };
  } };
(window as unknown as { V: typeof api }).V = api;
