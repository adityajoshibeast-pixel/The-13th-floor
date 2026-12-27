import * as THREE from 'three';
import manifest from '../data/audio.json';
import { Config, type UserSettings } from '../core/Config';
import { bus } from '../core/EventBus';
import { Acoustics, impulse } from './AcousticZones';
export type BusName = 'ambience' | 'music' | 'dialogue' | 'sfx';
export interface SoundDef { f: string | string[]; g?: number; /** metres at which it is at full level */ r?: number; bus?: BusName; loop?: boolean }
export interface PlayOpts { at?: THREE.Vector3; gain?: number; rate?: number; bus?: BusName; delay?: number; /** heard through a wall or a closed door */ muffled?: boolean; dry?: boolean }
export interface Voice { stop: (fade?: number) => void; src: AudioBufferSourceNode; gain: GainNode; pan: PannerNode | null; started: number }
const DEF = manifest.sounds as Record<string, SoundDef>;
/** megabytes of decoded sound kept per kind; what was used longest ago is let go first and simply decoded again when it is needed */
const KEEP: Record<string, number> = { music: 56, amb: 72, sfx: 110, voice: 20, protagonists: 20 };
/** Web Audio graph: master > ambience, music, dialogue, sfx, plus one shared room reverb. Decoded buffers are cached; every element is optional. */
export class AudioManager {
  ctx: AudioContext | null = null; private master!: GainNode; readonly buses = {} as Record<BusName, GainNode>; private send!: GainNode; private rev: { node: ConvolverNode; gain: GainNode }[] = []; private revI = 0; private acoustic = ''; private bufs = new Map<string, Promise<AudioBuffer | null>>(); private sizes = new Map<string, number>(); private loops = new Map<string, Voice>(); private lastPick = new Map<string, number>(); private irs = new Map<string, AudioBuffer>(); muted = false; played: string[] = []; private wantLoops = new Map<string, PlayOpts & { id: string }>(); private listener = new THREE.Vector3(); private duck = 1; private duckT = 1;
  constructor(private settings: () => UserSettings) { bus.on('settings', () => this.applyVolumes()); }
  get ready(): boolean { return !!this.ctx && this.ctx.state === 'running'; }
  /** must be called from a user gesture at least once */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; } try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; } const c = this.ctx; this.master = c.createGain(); const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 6; lim.attack.value = 0.004; lim.release.value = 0.2; this.master.connect(lim).connect(c.destination); this.send = c.createGain(); for (const b of ['ambience', 'music', 'dialogue', 'sfx'] as BusName[]) { this.buses[b] = c.createGain(); this.buses[b].connect(this.master); } for (let i = 0; i < 2; i++) { const node = c.createConvolver(), gain = c.createGain(); gain.gain.value = 0; this.send.connect(node); node.connect(gain).connect(this.master); this.rev.push({ node, gain }); } this.applyVolumes(); this.setAcoustic(this.acoustic || 'room', true); if (c.state === 'suspended') void c.resume(); for (const [k, o] of this.wantLoops) this.loop(k, o.id, true, o);
  }
  applyVolumes(): void { if (!this.ctx) return; const a = this.settings().audio, t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.muted ? 0 : a.master, t, 0.05); for (const b of Object.keys(this.buses) as BusName[]) this.buses[b].gain.setTargetAtTime(a[b] * (b === 'music' || b === 'ambience' ? this.duck : 1), t, 0.12); }
  /** pull music and ambience down while somebody speaks */
  setDuck(v: number): void { if (this.duckT === v) return; this.duckT = this.duck = v; this.applyVolumes(); }
  buffer(file: string): Promise<AudioBuffer | null> { let p = this.bufs.get(file); if (p) { this.bufs.delete(file); this.bufs.set(file, p); } else { p = (async () => { try { const r = await fetch(`./assets/audio/${file}`); if (!r.ok || (r.headers.get('content-type') ?? '').includes('text/html')) return null; const b = await this.ctx!.decodeAudioData(await r.arrayBuffer()); this.sizes.set(file, (b.length * b.numberOfChannels * 4) / 1048576); this.trim(file.split('/')[0]); return b; } catch { return null; } })(); this.bufs.set(file, p); } return p; }
  /** a sound that is playing keeps its own data, so letting go here never interrupts anything */
  private trim(kind: string): void { const l = [...this.bufs.keys()].filter(k => k.startsWith(kind + '/') && this.sizes.has(k)); let sum = l.reduce((a, k) => a + this.sizes.get(k)!, 0); for (const k of l.slice(0, -1)) { if (sum <= (KEEP[kind] ?? 40)) break; sum -= this.sizes.get(k)!; this.bufs.delete(k); this.sizes.delete(k); } }
  /** megabytes of decoded sound at the moment */
  get held(): number { return [...this.sizes.values()].reduce((a, b) => a + b, 0); }
  preload(ids: string[]): void { if (this.ctx) for (const i of ids) for (const f of this.files(i)) void this.buffer(f); }
  has(id: string): boolean { return id in DEF; }
  private files(id: string): string[] { const d = DEF[id]; return !d ? [] : Array.isArray(d.f) ? d.f : [d.f]; }
  private pick(id: string): string | null { const f = this.files(id); if (!f.length) return null; let i = Math.floor(Math.random() * f.length); if (f.length > 1 && i === this.lastPick.get(id)) i = (i + 1) % f.length; this.lastPick.set(id, i); return f[i]; }
  /** plays a sound by name, optionally at a place in the world */
  play(id: string, o: PlayOpts = {}): void { this.played.push(id); if (this.played.length > 400) this.played.splice(0, 200); if (!this.ctx) return; const f = this.pick(id); if (!f) return; void this.buffer(f).then(b => { if (b) this.start(b, id, o, false); }); }
  start(b: AudioBuffer, id: string, o: PlayOpts, loop: boolean): Voice {
    const c = this.ctx!, d = DEF[id] ?? { f: '' }, src = c.createBufferSource(), g = c.createGain(), at = c.currentTime + (o.delay ?? 0); src.buffer = b; src.loop = loop; src.playbackRate.value = (o.rate ?? 1) * (loop || id.startsWith('ui') || o.bus === 'dialogue' ? 1 : 0.97 + Math.random() * 0.06); let node: AudioNode = src; if (o.muffled) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Config.audio.occludedCutoff; node.connect(f); node = f; } node.connect(g); let pan: PannerNode | null = null; const bn = this.buses[o.bus ?? d.bus ?? 'sfx'], lvl = (o.gain ?? 1) * (d.g ?? 1); if (o.at) { pan = c.createPanner(); pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = d.r ?? 1.6; pan.rolloffFactor = 1.25; pan.maxDistance = 60; pan.positionX.value = o.at.x; pan.positionY.value = o.at.y; pan.positionZ.value = o.at.z; g.connect(pan).connect(bn); if (!o.dry) pan.connect(this.send); } else { g.connect(bn); if (!o.dry && (o.bus ?? d.bus ?? 'sfx') === 'sfx' && !id.startsWith('ui')) { const s = c.createGain(); s.gain.value = 0.6; g.connect(s).connect(this.send); } } g.gain.value = loop ? 0 : lvl; if (loop) g.gain.setTargetAtTime(lvl, at, 0.25); src.start(at); const v: Voice = { src, gain: g, pan, started: at, stop: (fade = 0.08) => { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, fade / 3 + 0.001); try { src.stop(t + fade + 0.05); } catch { /* already stopped */ } } }; src.onended = () => { g.disconnect(); pan?.disconnect(); }; return v;
  }
  /** named looping sound; calling it again with on=false fades it out */
  loop(key: string, id: string, on: boolean, o: PlayOpts = {}): void {
    if (!on) { this.wantLoops.delete(key); this.loops.get(key)?.stop(0.5); this.loops.delete(key); return; } this.wantLoops.set(key, { ...o, id }); if (!this.ctx) return; const cur = this.loops.get(key); if (cur) { if (o.at && cur.pan) { cur.pan.positionX.value = o.at.x; cur.pan.positionY.value = o.at.y; cur.pan.positionZ.value = o.at.z; } if (o.gain !== undefined) cur.gain.gain.setTargetAtTime(o.gain * (DEF[id]?.g ?? 1), this.ctx.currentTime, 0.12); if (o.rate !== undefined) cur.src.playbackRate.setTargetAtTime(o.rate, this.ctx.currentTime, 0.12); return; } const f = this.pick(id); if (!f) return; void this.buffer(f).then(b => { if (b && this.wantLoops.get(key)?.id === id && !this.loops.has(key)) this.loops.set(key, this.start(b, id, this.wantLoops.get(key)!, true)); });
  }
  loopKeys(): string[] { return [...this.wantLoops.keys()]; }
  stopLoops(except: (k: string) => boolean = () => false): void { for (const k of [...this.wantLoops.keys()]) if (!except(k)) this.loop(k, '', false); }
  setListener(p: THREE.Vector3, f: THREE.Vector3, u: THREE.Vector3): void { this.listener.copy(p); const l = this.ctx?.listener; if (!l) return; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  /** cross-fade to the reverb of another kind of space */
  setAcoustic(name: string, now = false): void { if (this.acoustic === name && !now) return; this.acoustic = name; if (!this.ctx) return; const a = Acoustics[name] ?? Acoustics.room; let ir = this.irs.get(name); if (!ir) { ir = impulse(this.ctx, a); this.irs.set(name, ir); } const t = this.ctx.currentTime, old = this.rev[this.revI]; this.revI ^= 1; const n = this.rev[this.revI]; n.node.buffer = ir; n.gain.gain.setTargetAtTime(a.wet, t, now ? 0.01 : 0.35); old.gain.gain.setTargetAtTime(0, t, 0.35); }
  suspend(on: boolean): void { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }
  get position(): THREE.Vector3 { return this.listener; }
}
