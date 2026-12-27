import * as THREE from 'three';
import { Config, type UserSettings } from './Config';
import { bus } from './EventBus';
import { clock } from './Clock';
import type { Ctx, GameActions } from './Context';
import { StateManager } from './StateManager';
import { InputManager } from './InputManager';
import { SaveManager, type SaveData } from './SaveManager';
import { QualityManager } from './QualityManager';
import { AssetManager } from './AssetManager';
import { ResourceManager } from './ResourceManager';
import { Debug } from './Debug';
import { RendererFactory } from '../render/RendererFactory';
import { PostFX } from '../render/PostFX';
import { LightingRig } from '../render/LightingRig';
import { cellUniforms, MaterialLibrary } from '../render/MaterialLibrary';
import { LightmapManager } from '../render/LightmapManager';
import { ScreenManager } from '../render/Screens';
import { loadFonts } from '../render/Signs';
import { ReflectionManager } from '../render/ReflectionManager';
import { Atmosphere } from '../render/Atmosphere';
import { VisibilityManager } from '../render/VisibilityManager';
import { WorldStateManager } from '../world/WorldStateManager';
import { Colliders } from '../world/Colliders';
import { RoomManager } from '../world/RoomManager';
import { DoorSystem } from '../world/DoorSystem';
import { ElevatorSystem } from '../world/ElevatorSystem';
import { FloorManager } from '../world/FloorManager';
import { PortalSystem } from '../world/PortalSystem';
import { SpatialAnomalySystem } from '../world/SpatialAnomalySystem';
import { HistoricalVersionManager } from '../world/HistoricalVersionManager';
import { EnvironmentDirector } from '../world/EnvironmentDirector';
import { FixtureSystem } from '../world/Fixtures';
import { landmark, safeMark, UNSTABLE, room as roomInfo } from '../world/Layout';
import { PlayerController } from '../player/PlayerController';
import { CameraRig } from '../player/CameraRig';
import { Interactor } from '../player/Interactor';
import { Inventory } from '../player/Inventory';
import { ItemInspector } from '../player/ItemInspector';
import { Flashlight } from '../player/Flashlight';
import { FootstepController } from '../player/FootstepController';
import { CharacterFactory } from '../characters/CharacterFactory';
import { ProtagonistManager } from '../characters/ProtagonistManager';
import { FirstPersonBody } from '../characters/FirstPersonBody';
import { NPCDirector } from '../characters/NPCDirector';
import { DialogueManager } from '../characters/DialogueManager';
import { AudioManager } from '../audio/AudioManager';
import { SpatialAudio } from '../audio/SpatialAudio';
import { AmbientMixer } from '../audio/AmbientMixer';
import { MusicDirector } from '../audio/MusicDirector';
import { PuzzleManager } from '../gameplay/PuzzleManager';
import { ObjectiveManager } from '../gameplay/ObjectiveManager';
import { ChapterManager } from '../gameplay/ChapterManager';
import { Journal } from '../gameplay/Journal';
import { EvidenceBoard } from '../gameplay/EvidenceBoard';
import { EndingDirector } from '../gameplay/EndingDirector';
import { CheckpointManager } from '../gameplay/CheckpointManager';
import { AccessibilityManager } from '../gameplay/AccessibilityManager';
import { StoryDirector } from '../gameplay/StoryDirector';
import { AnomalyDirector } from '../gameplay/AnomalyDirector';
import { registerPuzzles } from '../puzzles';
import type { RadioArchive } from '../puzzles/RadioArchive';
import type { MirrorAlignment } from '../puzzles/MirrorAlignment';
import { UI } from '../ui/UI';
import { Settings } from '../ui/Settings';
import type { BenchResult } from '../ui/BenchmarkUI';
interface DesktopBridge { quit?: () => void }
/** Builds every system, runs the frame loop, and owns the transitions between menu, game and save files. */
export class Game implements GameActions {
  readonly ctx = {} as Ctx; readonly debug: Debug; private rf: RendererFactory; private vis = new VisibilityManager(); private steps: FootstepController; private beats: AnomalyDirector; private fix: FixtureSystem; private raf = 0; private lastDraw = 0; playtime = 0; private hidden = false; readonly isDesktop = !!(window as unknown as { desktop?: DesktopBridge }).desktop; private bodyU = cellUniforms(); private capQ: string[] = [];
  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    const c = this.ctx, settings: UserSettings = Settings.load(); c.settings = settings; c.saveSettings = () => Settings.save(c.settings); c.game = this; const S = (): UserSettings => c.settings; this.rf = new RendererFactory(canvas); c.renderer = this.rf.renderer; c.gpu = this.rf.gpu; c.scene = new THREE.Scene(); c.scene.background = new THREE.Color(0x020305); c.state = new StateManager(); c.saves = new SaveManager(); c.quality = new QualityManager(S); c.assets = new AssetManager(); c.world = new WorldStateManager(); c.lib = new MaterialLibrary(c.assets); c.lighting = new LightingRig(c.scene); c.col = new Colliders(); c.screens = new ScreenManager(c.assets, c.lib, c.world);
    c.input = new InputManager(canvas, S); c.player = new PlayerController(c.input, c.col); c.camera = new CameraRig(c.input, c.player, S); c.scene.add(c.camera.camera); c.camera.camera.layers.enable(1); c.refl = new ReflectionManager(c.renderer, c.scene, c.lib.capture); c.atm = new Atmosphere(c.scene); c.fx = new PostFX(c.renderer, c.scene, c.camera.camera); c.rooms = new RoomManager(c.scene, c.assets, c.lib, new LightmapManager(c.assets), c.screens, c.lighting, c.col, c.world); c.resources = new ResourceManager(c.renderer, c.assets, c.rooms);
    c.doors = new DoorSystem(c.rooms, c.lib, c.assets, c.col, c.world); c.lift = new ElevatorSystem(c.rooms, c.screens, c.col, () => c.player.position, c.lib); c.scene.add(c.lift.outer); c.doors.liftOpen = () => c.lift.open; c.floors = new FloorManager(c.lift, c.rooms, c.world); c.portals = new PortalSystem(c.rooms, c.doors, c.player); c.anomalies = new SpatialAnomalySystem(c.world); c.history = new HistoricalVersionManager(c.rooms, c.world); c.env = new EnvironmentDirector(c.rooms, c.world, c.fx, c.atm, c.refl, c.screens, c.lighting, S);
    c.audio = new AudioManager(S); c.space = new SpatialAudio(c.audio, c.rooms, c.doors); c.ambient = new AmbientMixer(c.audio); c.music = new MusicDirector(c.audio, c.world); c.interactor = new Interactor(c.camera.camera, c.col); c.inventory = new Inventory(); c.inspector = new ItemInspector(c.renderer, c.assets); c.factory = new CharacterFactory(c.assets, c.lib); c.who = new ProtagonistManager(c.factory); c.torch = new Flashlight(c.scene, c.lighting, c.lib, this.bodyU); c.torch.probe = (o, d) => c.col.raycast(o, d, 5, 1.9)?.distance ?? 5; c.torch.sound = id => c.audio.play(id); c.body = new FirstPersonBody(c.scene, c.factory, c.who, c.refl); this.steps = new FootstepController(c.player, () => c.col.surfaceAt(c.player.position.x, c.player.position.z));
    c.journal = new Journal(c.world); c.board = new EvidenceBoard(c.world); c.objectives = new ObjectiveManager(c.world); c.chapters = new ChapterManager(c.world); c.puzzles = new PuzzleManager(c.world); c.access = new AccessibilityManager(S, root); c.npcs = new NPCDirector(c); c.ui = new UI(root, c); c.dialogue = new DialogueManager(c); c.endings = new EndingDirector(c); c.checkpoint = new CheckpointManager(c.saves, slot => this.snapshot(slot)); this.fix = new FixtureSystem(c.world); c.story = new StoryDirector(c, this.fix); this.beats = new AnomalyDirector(c); registerPuzzles(c); c.story.install(); this.debug = new Debug(c);
    c.rooms.addHooks({ onLoad: async cell => { for (const m of cell.bp.mirrors) c.refl.createMirror(m, cell); c.atm.addCell(cell, cell.bp.id === 'loop' ? 12 : Number(roomInfo(cell.id)?.floor) || (cell.id === 'rooftop' ? 14 : 1), cell.version === 'y1983'); await c.doors.addCell(cell); c.env.onCell(cell); this.fix.onCell(cell); c.story.onCell(cell); await c.npcs.onCell(cell); await this.warm(cell.group, 12000, Object.values(cell.u).map(u => u.value)); this.capQ.push(cell.id); }, onUnload: cell => { c.refl.removeMirrors(cell); c.atm.removeCell(cell.id); c.story.dropCell(cell); this.fix.removeCell(cell); c.npcs.removeCell(cell); c.doors.removeCell(cell); this.capQ = this.capQ.filter(q => q !== cell.id); } });
    this.wire();
  }
  private wire(): void {
    const c = this.ctx; bus.on('footstep', e => { c.audio.play('step_' + (e.surface || 'wood'), { gain: e.run ? 1.25 : c.player.crouching ? 0.4 : 0.8, at: c.player.position.clone() }); }); bus.on('saved', () => c.ui.hud.saved()); bus.on('puzzleSolved', () => c.story.poke()); c.input.onUnlock = () => { if (c.state.mode === 'play' && !c.story.busy) this.pause(true); else if (c.state.mode === 'play') c.input.wantsLock = false; };
    c.state.onChange((now, was) => { c.ui.hud.show(['play', 'dialogue'].includes(now) || (now === 'puzzle' && !c.ui.puzzle.open && !c.ui.ending.choosing)); if (now === 'play') { c.story.poke(); c.interactor.cancel(); } c.interactor.enabled = now === 'play'; void was; });
    c.input.intercept = code => this.key(code); c.input.onAction(a => this.action(a)); c.input.onMouse((b, down, e) => this.mouse(b, down, e)); addEventListener('resize', () => this.resize()); document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; if (this.hidden && c.state.mode === 'play' && !this.debug.enabled) this.pause(true); c.audio.suspend(this.hidden && !this.debug.enabled); }); const wake = (): void => { c.audio.unlock(); }; addEventListener('pointerdown', wake); addEventListener('keydown', wake);
    this.rf.onLost = () => { cancelAnimationFrame(this.raf); const e = document.createElement('div'); e.className = 'lost'; e.innerHTML = '<h2>The picture was lost</h2><p>The graphics driver restarted. One moment.</p>'; c.ui.root.append(e); }; this.rf.onRestored = () => { location.reload(); }; bus.on('quality', () => { /* applied by applyQuality */ });
  }
  // ---- input --------------------------------------------------------------------------------------------------------------------
  private key(code: string): boolean {
    const c = this.ctx, m = c.state.mode; if (m === 'ending' || (m === 'cinematic' && this.debug.enabled && code === 'F9')) { if (c.ui.credits.isOpen) { if (code === 'Escape') { c.ui.credits.close(); return true; } return false; } if (['Escape', 'Space', 'Enter', 'KeyE'].includes(code)) { c.endings.hurry(); return true; } return false; } if (c.ui.key(code)) return true;
    if (m === 'dialogue') { if (/^(Digit|Numpad)[1-4]$/.test(code)) { c.ui.dialogue.pick(Number(code.slice(-1)) - 1); return true; } if (['Space', 'Enter'].includes(code) && !c.ui.dialogue.choosing) { this.next(); return true; } } if (m === 'benchmark' && code === 'Escape') { this.benchStop = true; return true; } return false;
  }
  private next(): void { const d = this.ctx.dialogue; if (this.ctx.ui.dialogue.choosing) return; d.advance(); d.skipAnswer(); }
  private action(a: string): void {
    const c = this.ctx, m = c.state.mode; if (a === 'pause') { if (m === 'play') this.pause(true); else if (m === 'pause') this.pause(false); return; } if (m === 'dialogue') { if (a === 'interact') this.next(); return; } if (m === 'play') { if (a === 'interact') { if (c.story.busy) c.dialogue.skipRemote(); else c.interactor.interact(); } else if (a === 'flashlight') c.torch.toggle(); else if (['inventory', 'journal', 'map', 'evidence', 'objectives'].includes(a) && !c.story.busy) c.ui.overlay(a as 'inventory'); return; } if (m === 'overlay') { if (c.ui.overlayOpen === 'read' && a === 'interact') { c.ui.closeOverlay(); return; } if (['inventory', 'journal', 'map', 'evidence', 'objectives'].includes(a)) c.ui.overlay(a as 'inventory'); }
  }
  private mouse(b: number, down: boolean, e: MouseEvent): void {
    const c = this.ctx, m = c.state.mode; if (b === 0) this.mdown = down; if (m === 'play') { if (b === 0) { if (!down) c.interactor.release(); else if (c.input.locked || c.input.lockFailed) { if (c.story.busy) c.dialogue.skipRemote(); else c.interactor.interact(); } } return; } if (!down) return; if (m === 'dialogue' && b === 0 && !(e.target as HTMLElement).closest?.('button')) this.next(); else if (b === 2 && m === 'overlay') c.ui.closeOverlay(); else if (b === 2 && m === 'puzzle' && c.ui.puzzle.open && c.ui.puzzle.id !== 'P11') c.ui.puzzle.close(); else if (m === 'ending' && b === 0 && !c.ui.credits.isOpen) c.endings.hurry();
  }
  // ---- life cycle ---------------------------------------------------------------------------------------------------------------
  async boot(): Promise<void> { const c = this.ctx; c.ui.loading.show(); c.access.apply(); await Promise.all([c.saves.init(), loadFonts()]); c.ui.loading.progress(0.2); await c.screens.init(); c.quality.apply(c.gpu); await this.applyQuality(true); c.ui.loading.progress(0.4); await c.rooms.load('lift'); c.lift.init(); c.ui.loading.progress(0.6); this.raf = requestAnimationFrame(t => this.frame(t)); await this.toMenu(true); }
  async applyQuality(first = false): Promise<void> { const c = this.ctx; if (!first) c.quality.apply(c.gpu); const q = c.quality.q; c.lighting.setQuality(q); c.refl.setQuality(q); c.atm.setQuality(q); c.fx.setQuality(c.quality.preset); c.lib.blank = c.refl.blank(); c.assets.anisotropy = q.anisotropy; if (first) c.assets.scale = q.textureScale; this.resize(); if (!first) { /* another number of lamps means other shaders: keep the last picture until they are ready */ this.hold++; try { await this.warm(c.scene); } finally { this.hold--; } } }
  resize(): void { const c = this.ctx, w = Math.max(320, innerWidth), h = Math.max(200, innerHeight); c.camera.camera.aspect = w / h; c.camera.camera.updateProjectionMatrix(); c.fx.resize(w, h, c.quality.pixelRatio()); }
  /** wait until textures, reflections and shaders for the loaded rooms are ready */
  async settle(ms = 15000): Promise<void> { const c = this.ctx, t = performance.now(); while (c.assets.inflight > 0 && performance.now() - t < ms) await new Promise(r => setTimeout(r, 16)); for (const id of [...this.capQ]) { const cell = c.rooms.cells.get(id); if (cell) this.capture(cell.id); } this.capQ = []; await this.warm(c.scene, ms); for (let i = 0; i < 2; i++) await new Promise(r => requestAnimationFrame(r)); }
  /** Compiles shaders in the background and uploads pictures a few at a time, so that a new room or person never makes the picture stop. The output format is part of a shader, which is why a render target has to be bound: the game never draws rooms straight to the window. */
  async warm(o: THREE.Object3D, ms = 12000, more: unknown[] = []): Promise<void> {
    const r = this.ctx.renderer, old = r.getRenderTarget(), t0 = performance.now(), nap = (n: number): Promise<void> => new Promise(q => setTimeout(q, n)); let mats: Set<THREE.Material>; r.setRenderTarget(this.warmTarget); try { mats = r.compile(o, this.ctx.camera.camera, this.ctx.scene); } finally { r.setRenderTarget(old); } /* rooms come and go, their shaders are worth keeping */ for (const p of r.info.programs ?? []) if (!this.kept.has(p)) { this.kept.add(p); p.usedTimes++; }
    const props = r.properties as { get: (k: object) => { currentProgram?: { isReady: () => boolean }; __webglInit?: boolean } }, tex = new Set<THREE.Texture>(); for (const v of [...[...mats].flatMap(m => Object.values(m)), ...more]) if (v instanceof THREE.Texture && v.image && !v.isRenderTargetTexture && !props.get(v).__webglInit) tex.add(v);
    let n = 0; for (const t of tex) { if (performance.now() - t0 > ms) break; r.initTexture(t); if (++n % 3 === 0) await nap(0); } while (performance.now() - t0 < ms) { for (const m of mats) { const p = props.get(m).currentProgram; if (!p || p.isReady()) mats.delete(m); } if (!mats.size) break; await nap(12); }
  }
  private hold = 0; private kept = new WeakSet<object>(); private readonly warmTarget = new THREE.WebGLRenderTarget(1, 1);
  private capture(id: string): void { const c = this.ctx, cell = c.rooms.cells.get(id); if (!cell) return; if (!cell.envDone) c.refl.captureEnv(cell); c.npcs.relight(cell); c.lift.dress(cell); }
  /** black curtain; independent of game time so it also works while the world is paused */
  fade(to: number, seconds: number): Promise<void> { const el = this.ctx.ui.hud.black, from = Number(el.style.opacity || 0), t0 = performance.now(), d = (seconds * 1000) / Math.max(1, clock.scale); return new Promise(done => { const f = (): void => { const k = d > 0 ? Math.min(1, (performance.now() - t0) / d) : 1; el.style.opacity = String(from + (to - from) * k); if (k < 1) requestAnimationFrame(f); else done(); }; f(); }); }
  /** the street in the rain, seen from across the road */
  async toMenu(first = false): Promise<void> {
    const c = this.ctx; if (!first && ['play', 'pause'].some(m => c.state.has(m as 'play')) && c.checkpoint.enabled && c.world.num('chapter') && !c.world.get('ending.chosen')) await c.checkpoint.save('auto'); if (!first) await this.fade(1, 0.5); c.ui.reset(); c.ui.loading.show(); c.state.set('menu'); c.input.unlock(); c.story.resetWorld(); this.beats.reset(); c.body.setVisibility(false); c.torch.toggle(false); c.torch.raise = 0; c.lift.place('G'); c.rooms.zone = 'G'; c.rooms.active = 'exterior'; await c.rooms.load('exterior'); c.ui.loading.progress(0.75); await c.rooms.load('lobby'); c.env.snap(); c.player.setPosition([6.4, 0, 25.5]); c.camera.release(); void c.camera.play(new THREE.Vector3(9.8, 1.9, 29.6), new THREE.Vector3(-4.5, 5.6, 13), new THREE.Vector3(6.0, 1.75, 25.8), new THREE.Vector3(-3.6, 5.0, 13), 70, { fov0: 52, ease: false }); c.audio.setAcoustic('street'); c.ambient.set('rain'); c.music.override = 'menu'; await this.settle(); c.ui.loading.progress(0.95); await c.ui.menu.show(); await c.ui.loading.hide(); await this.fade(0, 0.9);
  }
  async newGame(): Promise<void> {
    const c = this.ctx, w = c.world; c.ui.reset(); c.ui.loading.show(); c.state.set('loading'); c.story.resetWorld(); this.beats.reset(); this.playtime = 0; w.set('chapter', 1); w.set('room', 'exterior'); w.set('protagonist', c.who.getSelected().protagonistId); await c.body.init(); c.ui.loading.progress(0.5); c.lift.place('G'); await this.arrive('street'); c.music.override = null; c.objectives.quiet = true; c.objectives.update(); c.ui.loading.progress(0.9); c.body.setVisibility(false); c.state.set('cinematic'); const eye = new THREE.Vector3(2.9, 1.61, 23.4), look = new THREE.Vector3(1.7, 1.3, 18.3); void c.camera.play(new THREE.Vector3(-7.5, 2.1, 27.5), new THREE.Vector3(3, 19, 13), new THREE.Vector3(-7.5, 2.1, 27.5), new THREE.Vector3(3, 19, 13), 0); await this.settle(); await c.ui.loading.hide(); void this.fade(0, 2.2); void c.story.card(1); void c.dialogue.say('start'); await c.camera.play(new THREE.Vector3(-7.5, 2.1, 27.5), new THREE.Vector3(3, 21, 13), new THREE.Vector3(0.4, 1.8, 25.2), new THREE.Vector3(0.6, 6, 13), 6.2); await c.camera.play(new THREE.Vector3(0.4, 1.8, 25.2), new THREE.Vector3(0.6, 6, 13), eye, look, 2.6); const d = look.clone().sub(eye); c.player.setRotation(Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))); c.camera.release(); this.play(); c.objectives.quiet = false; c.objectives.reset(); c.objectives.update(); c.checkpoint.request();
  }
  private play(): void { const c = this.ctx; c.state.set('play'); c.body.setVisibility(true); c.player.setMovementEnabled(true); c.ui.hud.show(true); c.input.lock(); c.interactor.enabled = true; }
  /** put the player at a landmark: loads its room and neighbours, drops everything else */
  private async arrive(id: string, version?: string, pos?: [number, number, number], yaw?: number, pitch = 0): Promise<void> {
    const c = this.ctx, L = landmark(id); if (!L) return; const r = roomInfo(L.roomId)!; c.portals.reset(); c.rooms.clear(['lift']); if (version) c.rooms.versions[r.id] = version; c.rooms.links = {}; c.rooms.zone = r.zone === '*' ? c.rooms.zone : r.zone; c.rooms.active = r.id; await c.rooms.load(r.id); for (const n of c.rooms.neighbours(r.id).filter(q => q !== 'lift').slice(0, 3)) await c.rooms.load(n); c.player.setPosition(pos ?? L.position); c.player.setRotation(yaw ?? L.rotation, pitch); c.env.syncStory(); c.env.snap(); c.refl.clearHistory(); c.floors.sync(); bus.emit('enterRoom', { room: r.id, from: null });
  }
  async teleport(id: string, o: { version?: string; keepBlack?: boolean } = {}): Promise<void> { const c = this.ctx, L = landmark(id); if (!L) return; await this.fade(1, 0.2); const z = roomInfo(L.roomId)!.zone; if (z !== '*' && z !== 'X') c.lift.place(z); await this.arrive(id, o.version); await this.settle(); if (!o.keepBlack) await this.fade(0, 0.3); }
  pause(on: boolean): void { const c = this.ctx; if (on && c.state.mode === 'play') { c.state.push('pause'); c.input.unlock(); c.input.releaseAll(); c.ui.pause.show(); c.audio.play('ui_open'); } else if (!on && c.state.has('pause')) { c.ui.pause.hide(); c.ui.closeSheet(true); c.state.pop('pause'); c.input.lock(); c.audio.play('ui_back'); } }
  quit(): void { (window as unknown as { desktop?: DesktopBridge }).desktop?.quit?.(); }
  // ---- saves ----------------------------------------------------------------------------------------------------------------------
  private snapshot(slot: string): SaveData | null {
    const c = this.ctx, w = c.world; if (!w.num('chapter') || w.get('ending.chosen')) return null; let r = c.rooms.active; const cell = c.rooms.cells.get(r); let p: [number, number, number] = [c.player.position.x - (cell?.offset.x ?? 0), c.player.position.y, c.player.position.z - (cell?.offset.z ?? 0)], yaw = c.player.yaw; if (UNSTABLE.has(r)) { const m = safeMark(r)!; p = m.position; yaw = m.rotation; } if (r === 'lift') { r = 'lift'; p = [0, 0, -1.1]; } const who = c.who.getSelected();
    return { version: Config.saveVersion, slot, protagonist: who.protagonistId, protagonistName: who.protagonistName, chapter: c.chapters.n, chapterName: c.chapters.name, playtime: this.playtime, date: Date.now(), completion: c.objectives.completion(), world: w.serialize(), inventory: c.inventory.serialize(), puzzles: c.puzzles.serialize(), objective: c.objectives.current()?.id ?? null, zone: c.rooms.zone, room: r, position: p, yaw, pitch: c.player.pitch, versions: { ...c.rooms.versions }, doors: c.floors.serialize(), flashlight: c.torch.on };
  }
  async saveTo(slot: string): Promise<boolean> { return this.ctx.checkpoint.save(slot); }
  async load(slot: string): Promise<boolean> {
    const c = this.ctx, d = await c.saves.read(slot); if (!d) return false; c.input.lock(); await this.fade(1, 0.4); c.ui.reset(); c.ui.loading.show(); c.state.set('loading'); c.camera.release(); c.checkpoint.cancel(); c.story.resetWorld(); this.beats.reset(); c.who.restore(d); await c.who.getModel(); c.who.unloadUnused(); await c.body.init(); c.ui.loading.progress(0.4); c.world.restore(d.world); c.inventory.restore(d.inventory); c.rooms.versions = { ...d.versions }; c.floors.restore(d.doors); c.puzzles.restore(d.puzzles); c.anomalies.restore(); c.objectives.quiet = true; c.objectives.restore(); this.playtime = d.playtime; const zone = d.zone; if (zone !== 'X') c.lift.place(zone); c.rooms.zone = zone; if (d.room === 'lift') { await c.lift.stream(zone); c.player.setPosition(d.position); c.player.setRotation(d.yaw, d.pitch); c.env.syncStory(); c.env.snap(); c.rooms.active = 'lift'; bus.emit('enterRoom', { room: 'lift', from: null }); } else await this.arrive(safeMark(d.room)!.id, undefined, d.position, d.yaw, d.pitch); c.ui.loading.progress(0.8); c.history.request('apt1203', c.world.num('chapter') === 3 && !c.world.is('puzzle.P10') ? 'altered' : 'present'); await c.history.flush(); c.story.begin(c.world.num('chapter')); await this.settle(); c.music.override = null; c.torch.toggle(d.flashlight); await c.ui.loading.hide(); this.play(); c.story.resume(); if (d.room === 'lift') { c.lift.openDoors(); } c.objectives.quiet = false; c.objectives.update(); void this.fade(0, 0.9); const o = c.objectives.current(); if (o) c.ui.hud.objective(c.objectives.label(o)); return true;
  }
  // ---- benchmark --------------------------------------------------------------------------------------------------------------------
  private benchStop = false;
  async benchmark(): Promise<void> {
    const c = this.ctx, L: [string, string | undefined][] = [['lobby', undefined], ['corridor12_east', undefined], ['apt1204_living', undefined], ['corridor13_east', 'y1983'], ['archive', undefined], ['chamber', undefined], ['finalspace', undefined]], out: BenchResult[] = []; this.benchStop = false; c.ui.menu.hide(); c.state.set('benchmark'); c.world.set('chapter', 3); c.camera.release(); for (let i = 0; i < L.length && !this.benchStop; i++) { const [id, v] = L[i], m = landmark(id)!; await this.teleport(id, { version: v }); const f: number[] = []; let t = performance.now(), calls = 0, tris = 0; const end = t + 3500, yaw = m.rotation; c.ui.bench.running(roomInfo(m.roomId)!.name, i + 1, L.length, () => { this.benchStop = true; }); while (performance.now() < end && !this.benchStop) { await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); f.push(n - t); t = n; c.player.setRotation(yaw + Math.sin((end - n) / 560) * 0.7, 0); calls = Math.max(calls, c.renderer.info.render.calls); tris = Math.max(tris, c.renderer.info.render.triangles); } f.shift(); if (!f.length) continue; const s = [...f].sort((a, b) => a - b), avg = f.reduce((a, b) => a + b, 0) / f.length, lo = s[Math.max(0, Math.floor(s.length * 0.99) - 1)]; out.push({ room: roomInfo(m.roomId)!.name, avg: 1000 / avg, low1: 1000 / lo, ms: avg, calls, tris }); }
    c.ui.bench.done(); const avg = out.reduce((a, r) => a + r.avg, 0) / Math.max(1, out.length), order = ['low', 'medium', 'high', 'ultra'], at = order.indexOf(c.quality.preset), sug = avg < 32 && at > 0 ? order[at - 1] : avg > 75 && at < 3 ? order[at + 1] : null; const text = !out.length ? 'Stopped before anything was measured.' : avg < 28 && at === 0 ? 'Below 30 frames a second on Low. Lower the internal resolution in Settings, plug the laptop in, and close other programs.' : sug ? `${sug[0].toUpperCase()}${sug.slice(1)} would suit this computer better.` : 'This preset suits this computer.'; const back = (): void => { c.ui.bench.hide(); void this.toMenu(); }; c.ui.bench.show(out, c.quality.preset, text, sug ? () => { c.settings.preset = sug as 'low'; c.saveSettings(); void this.applyQuality().then(back); } : null, back);
  }
  // ---- the frame ----------------------------------------------------------------------------------------------------------------------
  private frame(now: number): void {
    this.raf = requestAnimationFrame(t => this.frame(t)); const c = this.ctx, cap = c.settings.vsyncCap; if (cap && now - this.lastDraw < 1000 / cap - 1.5) return; this.lastDraw = now; const real = clock.tick(now); if (this.rf.lost) return; if (c.state.running) { const total = real * clock.scale, n = Math.max(1, Math.min(60, Math.ceil(total / clock.maxDelta))), dt = total / n; for (let i = 0; i < n; i++) { clock.advance(dt); this.simulate(dt); } this.present(total); } else c.inspector.update(real); if (c.state.mode === 'play' || c.state.mode === 'dialogue' || c.state.mode === 'puzzle') this.playtime += real; if (c.quality.update(real) && c.state.mode === 'play' && c.settings.preset === 'auto') this.resize(); this.draw(real); this.debug.frame(real * 1000);
  }
  /** fixed-size steps: movement, doors, lift, story */
  private simulate(dt: number): void {
    const c = this.ctx, m = c.state.mode, live = ['play', 'dialogue', 'puzzle', 'cinematic', 'ending', 'benchmark'].includes(m); if (live) { if (m === 'play') { if (!c.input.held('interact') && !this.mouseHeld) c.interactor.release(); c.player.update(dt); } else if (m !== 'ending' && m !== 'cinematic') c.player.update(dt); this.steps.update(); const from = c.rooms.active, ch = c.rooms.update(c.player.position); if (ch && m !== 'ending' && m !== 'benchmark') bus.emit('enterRoom', { room: ch, from }); c.portals.update(dt); } c.rooms.time = clock.time; c.doors.update(dt, c.player.position, Config.player.radius); c.lift.update(dt); this.fix.update(dt); c.dialogue.update(dt); if (m === 'play' || m === 'puzzle') { (c.puzzles.get('P05') as RadioArchive).update(dt); } (c.puzzles.get('P08') as MirrorAlignment).update(dt); if (live && m !== 'ending' && m !== 'benchmark') { c.story.update(); this.beats.update(dt); c.checkpoint.update(m === 'play' && !c.story.busy && c.lift.getState() !== 'moving' && c.lift.getState() !== 'transitioning'); } c.history.update(this.vis.visible);
  }
  private get mouseHeld(): boolean { return this.mdown; } private mdown = false;
  /** once per picture: camera, bodies, people, sound */
  private present(dt: number): void {
    const c = this.ctx, m = c.state.mode, t = clock.time, cam = c.camera.camera, st = c.player.getState(); c.camera.shake = c.lift.shake * (c.rooms.active === 'lift' ? 1 : 0); c.camera.update(dt, t, m === 'play' && !c.story.busy ? true : m === 'play'); const cell = c.rooms.cells.get(c.rooms.active); if (cell) { c.factory.relight({ u: this.bodyU, mats: [] } as never, cell.u, undefined); c.body.relight(cell); } c.torch.update(dt, cam, st.moving ? 1 : 0, t); const live = !['menu', 'select', 'benchmark'].includes(m); if (live) c.body.update(dt, t, st, cam, c.torch, c.camera.cinematic); else { c.body.setVisibility(false); if (c.body.ready) c.body.update(0, t, st, cam, c.torch, true); } if (m === 'select') c.ui.select.update(dt); c.npcs.update(dt, this.vis.visible); c.env.update(dt, t); c.inspector.update(dt); if (m === 'play') { c.interactor.update(dt); c.ui.hud.prompt.update(c.interactor.current(), c.input.label('interact')); } else c.ui.hud.prompt.update(null, ''); c.ui.dialogue.key = c.input.label('interact'); const f = cam.getWorldDirection(new THREE.Vector3()); c.audio.setListener(cam.getWorldPosition(new THREE.Vector3()), f, new THREE.Vector3(0, 1, 0)); c.ambient.update(dt, m !== 'play' || !c.access.scares); c.music.update(dt, c.rooms.active, live && m !== 'ending'); c.resources.update();
  }
  private draw(dt: number): void {
    const c = this.ctx, t = clock.time, cam = c.camera.camera; if (c.state.mode === 'boot' || this.hold) return; cam.updateMatrixWorld(); const eye = cam.getWorldPosition(new THREE.Vector3()), start = c.camera.cinematic ? c.rooms.roomAt(new THREE.Vector3(eye.x, 1, eye.z)) ?? c.rooms.active : c.rooms.active; this.vis.update(c.rooms.cells, start, cam, d => c.doors.isOpen(d)); c.lift.showOuter(this.vis.visible); const list = [...this.vis.visible].flatMap(id => c.rooms.cells.get(id)?.screens ?? []); c.screens.update(list, t); c.lib.time.value = t; c.lighting.update(t, eye); c.atm.update(t, eye, c.rooms.cells.get(start), this.vis.visible, c.rooms.cells); if (this.capQ.length && !c.assets.inflight) { const id = this.capQ.shift()!; this.capture(id); } c.renderer.info.reset(); c.refl.update(cam, this.vis.visible); c.fx.render(dt, t); c.inspector.render(cam.aspect);
  }
  dispose(): void { cancelAnimationFrame(this.raf); this.ctx.rooms.dispose(); this.ctx.fx.dispose(); this.ctx.renderer.dispose(); }
}
