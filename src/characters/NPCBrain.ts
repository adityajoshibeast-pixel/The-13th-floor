import * as THREE from 'three';
import { Config } from '../core/Config';
import type { NPC } from './NPC';
import type { Navigation, P2 } from './Navigation';
export type NPCState = 'idle' | 'walking' | 'working' | 'sitting' | 'looking' | 'talking' | 'waiting' | 'leaving';
const REST: Record<string, string[]> = { idle: ['idle', 'breathe', 'look', 'idle2'], stand: ['idle', 'breathe', 'wait'], work: ['work'], workTable: ['workTable', 'idle'], docs: ['docs', 'docsCheck'], sit: ['sit', 'sitBreathe'], desk: ['desk', 'deskLook'], listen: ['listen'] };
const TALK = ['talk1', 'talk2', 'talk3', 'present'];
/** Small state machine: resting loops, walking along a path, turning, looking at the player and conversation gestures. */
export class NPCBrain {
  state: NPCState = 'idle'; private path: P2[] = []; private t = 0; private rest: string; private k = 0; private onDone: (() => void) | null = null; private wantYaw: number | null = null; dialogueId: string | null = null; private homeYaw: number; aware = true; private target: THREE.Vector3 | null = null;
  constructor(readonly npc: NPC, pose: string, private nav: Navigation, private player: () => THREE.Vector3) { this.rest = REST[pose] ? pose : 'idle'; this.homeYaw = npc.yaw; this.state = pose === 'sit' || pose === 'desk' ? 'sitting' : pose.startsWith('work') || pose === 'docs' ? 'working' : 'idle'; }
  start(): void { const a = REST[this.rest]; this.npc.anim.play(a[0], 0, 1, Math.random() * 4); this.t = 4 + Math.random() * 6; }
  get seated(): boolean { return this.rest === 'sit' || this.rest === 'desk'; }
  setState(s: NPCState): void { if (this.state === s) return; this.state = s; if (s === 'talking') { this.npc.anim.play(this.seated ? 'sitThink' : 'listen', 0.5); this.t = 0.4; } else if (s !== 'walking' && s !== 'leaving') { this.npc.anim.play(REST[this.rest][0], 0.5); this.t = 5; } }
  moveTo(p: { x: number; z: number }, done?: () => void, leaving = false): boolean { const c = this.npc.cell, o = c.offset, a: P2 = [this.npc.group.position.x + o.x, this.npc.group.position.z + o.z]; const q = this.nav.path(a, [p.x + o.x, p.z + o.z], 0, 0.26, true); if (!q) { done?.(); return false; } this.path = q.map(v => [v[0] - o.x, v[1] - o.z] as P2); this.onDone = done ?? null; this.state = leaving ? 'leaving' : 'walking'; this.rest = 'idle'; const s = this.npc.anim; s.play('walk', 0.3, 1.0); return true; }
  lookAt(t: THREE.Vector3 | null): void { this.target = t; }
  face(yaw: number): void { this.wantYaw = yaw; }
  startDialogue(id: string): void { this.dialogueId = id; this.setState('talking'); if (!this.seated) { const p = this.player(), g = this.npc.group.getWorldPosition(new THREE.Vector3()); this.wantYaw = Math.atan2(p.x - g.x, p.z - g.z); } }
  /** called per spoken line; picks a gesture that suits it */
  gesture(mood?: string): void { if (this.seated) { this.npc.anim.play(this.k++ % 2 ? 'sit' : 'sitThink', 0.5); return; } const n = mood === 'sad' ? 'talkSad' : mood === 'nervous' ? 'talkNervous' : mood === 'think' ? 'think' : TALK[this.k++ % TALK.length]; this.npc.anim.play(n, 0.45); }
  hush(): void { if (this.state === 'talking') this.npc.anim.play(this.seated ? 'sitBreathe' : 'listen', 0.55); }
  stopDialogue(): void { this.dialogueId = null; this.setState(this.seated ? 'sitting' : 'idle'); this.wantYaw = this.homeYaw; }
  update(dt: number, visible: boolean): void {
    const n = this.npc, g = n.group; if (!n.ready) return; const p = this.player(), w = g.getWorldPosition(new THREE.Vector3()), d = Math.hypot(p.x - w.x, p.z - w.z); n.setLod(d > 11);
    if ((this.state === 'walking' || this.state === 'leaving') && this.path.length) { const q = this.path[0], dx = q[0] - g.position.x, dz = q[1] - g.position.z, l = Math.hypot(dx, dz), hold = d < Config.npc.personalSpace && ((p.x - w.x) * dx + (p.z - w.z) * dz) > 0; if (l < 0.12) { this.path.shift(); if (!this.path.length) { const f = this.onDone; this.onDone = null; this.setState('idle'); this.homeYaw = n.yaw; f?.(); } } else { this.turn(Math.atan2(dx, dz), dt); const s = hold ? 0 : Config.npc.walkSpeed * dt; g.position.x += (dx / l) * Math.min(s, l); g.position.z += (dz / l) * Math.min(s, l); n.anim.speed('walk', hold ? 0.001 : 1.0); } }
    else if (this.wantYaw !== null) { if (this.turn(this.wantYaw, dt)) this.wantYaw = null; } if (this.state !== 'talking' && this.state !== 'walking' && this.state !== 'leaving') { this.t -= dt; if (this.t <= 0) { const a = REST[this.rest]; this.k++; n.anim.play(a[this.k % a.length], 0.7); this.t = 6 + Math.random() * 7; } }
    n.lookTarget = this.target ?? (this.aware && visible && d < Config.npc.lookRange ? new THREE.Vector3(p.x, p.y + 1.58, p.z) : null); n.update(dt, visible);
  }
  private turn(to: number, dt: number): boolean { let e = to - this.npc.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); this.npc.yaw += e * (1 - Math.exp(-Config.npc.turnSpeed * dt)); return Math.abs(e) < 0.02; }
}
