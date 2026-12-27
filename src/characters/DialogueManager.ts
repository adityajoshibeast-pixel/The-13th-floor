import * as THREE from 'three';
import data from '../data/dialogues.json';
import { bus } from '../core/EventBus';
import { clock } from '../core/Clock';
import type { Ctx } from '../core/Context';
import { DialogueAudio, type SpokenLine } from '../audio/DialogueAudio';
import { ProtagonistVoice } from './ProtagonistVoice';
import { PEOPLE, type Actor } from './NPCDirector';
export interface Response { text: string; nextNode?: string | null; conditions?: string; worldStateChanges?: Record<string, string | number | boolean>; evidenceReward?: string }
export interface DialogueNode { id: string; speaker: string; mood?: string; text: string; conditions?: string; responses?: Response[]; evidenceReward?: string; nextNode?: string | null; worldStateChanges?: Record<string, string | number | boolean> }
export interface Dialogue { id: string; npc: string; conditions: string; repeat: boolean; nodes: DialogueNode[] }
export const Dialogues = data as unknown as Record<string, Dialogue>;
/** Runs branching conversations from JSON: conditions, choices, rewards, world-state changes, voice and gestures. */
export class DialogueManager {
  readonly audio: DialogueAudio; private voice: ProtagonistVoice; private cur: { d: Dialogue; node: DialogueNode; actor: Actor | null; end: () => void } | null = null; private line: SpokenLine | null = null; private t = 0; private waiting: 'line' | 'choice' | 'none' = 'none'; private thought = 0; partner: string | null = null; private options: Response[] = []; auto = true; private queue: string[] = []; private speaking = 0;
  constructor(private c: Ctx) { this.audio = new DialogueAudio(c.audio); this.voice = new ProtagonistVoice(c.who); }
  get active(): boolean { return !!this.cur; }
  get node(): DialogueNode | null { return this.cur?.node ?? null; }
  get choices(): Response[] { return this.waiting === 'choice' ? this.options : []; }
  /** what this person has to say right now: first something new, then a reminder that fits the moment, and small talk only when there is nothing else */
  pick(npc: string): Dialogue | null { const q = Object.values(Dialogues).filter(d => d.npc === npc && d.conditions !== undefined && !d.id.startsWith('end_') && this.isTalk(d) && this.c.world.evaluate(d.conditions || 'true') && (d.repeat || !this.c.world.is('said.' + d.id))); return q.find(d => !d.repeat) ?? q.find(d => d.conditions) ?? q[0] ?? null; }
  private isTalk(d: Dialogue): boolean { return !['buzzer', 'intercom_notice', 'helen_phone', 'evelyn_call', 'tape1', 'tape2', 'tape3', 'thirteen_c5', 'playback', 'clara_choices', 'say'].includes(d.id); }
  private speaker(s: string): string { return s === 'player' ? this.c.who.getSelected().protagonistName : PEOPLE[s]?.full ?? s; }
  /** a full conversation with somebody in the room */
  start(id: string, actor: Actor | null): Promise<void> {
    const d = Dialogues[id]; if (!d || this.cur) return Promise.resolve(); this.stopThought(); return new Promise(end => { this.partner = actor?.id ?? null; this.c.state.push('dialogue'); this.c.player.setMovementEnabled(false); if (actor) actor.brain.startDialogue(id); bus.emit('dialogueStart', { id, npc: d.npc }); this.cur = { d, node: d.nodes[0], actor, end }; this.c.audio.setDuck(0.55); void this.show(d.nodes[0]); });
  }
  private async show(n: DialogueNode | undefined | null): Promise<void> {
    const q = this.cur; if (!q) return; while (n && n.conditions && !this.c.world.evaluate(n.conditions)) { const next: string | null | undefined = n.nextNode; n = next ? q.d.nodes.find(x => x.id === next) : null; } if (!n) { this.finish(); return; } q.node = n; this.waiting = 'line'; this.t = 0; const text = this.c.who.fill(n.text), a = q.actor; if (a) a.brain.gesture(n.mood); this.c.ui.dialogue.line(this.speaker(n.speaker), text); const path = this.voice.path(`${q.d.id}.${n.id}`, n.speaker, n.text), at = a ? a.npc.headPosition() : null; const l = await this.audio.say(path, text, at); if (this.cur !== q || q.node !== n) { l.stop(); return; } this.line = l; this.t = 0; if (a) { a.npc.face.mood = n.mood === 'warm' ? 'warm' : n.mood === 'nervous' || n.mood === 'sad' ? 'worried' : 'neutral'; a.npc.face.speak(l.visemes, l.clock); }
  }
  /** apply rewards of a node or an answer */
  private apply(n: { evidenceReward?: string; worldStateChanges?: Record<string, string | number | boolean> }): void { for (const [k, v] of Object.entries(n.worldStateChanges ?? {})) this.c.world.set(k, v); if (n.evidenceReward) this.c.story.collect(n.evidenceReward, true); }
  /** skip ahead: finish the line, or do nothing while an answer is needed */
  advance(): void { if (!this.cur || this.waiting !== 'line' || this.t < 0.12) return; this.endLine(); }
  private endLine(): void {
    const q = this.cur!; const n = q.node; this.line?.stop(); this.line = null; q.actor?.npc.face.speak(null, null); q.actor?.brain.hush(); this.apply(n); const r = (n.responses ?? []).filter(x => !x.conditions || this.c.world.evaluate(x.conditions)); if (r.length) { this.waiting = 'choice'; this.options = r; this.c.ui.dialogue.choices(r.map(x => this.c.who.fill(x.text)), i => this.choose(i)); return; } this.go(n.nextNode);
  }
  choose(i: number): void {
    const q = this.cur, r = this.options[i]; if (!q || this.waiting !== 'choice' || !r) return; this.waiting = 'none'; const n = q.node, k = (n.responses ?? []).indexOf(r), text = this.c.who.fill(r.text); this.c.ui.dialogue.line(this.speaker('player'), text, true); this.apply(r); this.c.world.set(`chose.${q.d.id}.${n.id}`, k); void this.audio.say(this.voice.path(`${q.d.id}.${n.id}.r${k}`, 'player', r.text), text, null).then(l => { if (this.cur !== q) { l.stop(); return; } clock.after(Math.min(6, l.duration) + 0.15, () => { if (this.cur === q && this.waiting === 'none') this.go(r.nextNode); }); this.speaking = clock.time; });
  }
  /** the player is impatient while Morgan is speaking */
  skipAnswer(): void { const q = this.cur; if (!q || this.waiting !== 'none' || clock.time - this.speaking < 0.25) return; const r = this.options.find(x => (q.node.responses ?? []).indexOf(x) === this.c.world.num(`chose.${q.d.id}.${q.node.id}`)); if (!r) return; this.audio.stop(); this.go(r.nextNode); }
  private go(next: string | null | undefined): void { const q = this.cur; if (!q) return; if (!next) { this.finish(); return; } this.waiting = 'line'; void this.show(q.d.nodes.find(x => x.id === next)); }
  private finish(): void { const q = this.cur; if (!q) return; this.cur = null; this.partner = null; this.waiting = 'none'; this.line?.stop(); this.line = null; this.audio.stop(); q.actor?.npc.face.speak(null, null); q.actor?.brain.stopDialogue(); this.c.world.set('said.' + q.d.id, true); this.c.ui.dialogue.hide(); this.c.audio.setDuck(1); this.c.camera.lookAt(null); this.c.player.setMovementEnabled(true); this.c.state.pop('dialogue'); bus.emit('dialogueEnd', { id: q.d.id }); q.end(); }
  update(dt: number): void { if (!this.cur) return; this.t += dt; const a = this.cur.actor; if (a) { const h = a.npc.headPosition(); h.y -= 0.05; this.c.camera.lookAt(h); } if (this.waiting === 'line' && this.line && this.auto && this.t > this.line.duration + 0.55) this.endLine(); }
  // ---- voices without a face: intercom, telephone, tapes, thoughts ------------------------------------------------------------
  /** plays a one-sided recording over the subtitles; the player keeps control. Resolves when it has finished. */
  async remote(id: string, opts: { at?: THREE.Vector3; muffled?: boolean; gain?: number; stop?: () => boolean } = {}): Promise<void> {
    const d = Dialogues[id]; if (!d) return; this.stopThought(); const tk = ++this.thought; this.c.audio.setDuck(0.6); let n: DialogueNode | undefined = d.nodes[0]; while (n && tk === this.thought) { const m: DialogueNode = n; if (!m.conditions || this.c.world.evaluate(m.conditions)) { const text = this.c.who.fill(m.text), l = await this.audio.say(this.voice.path(`${d.id}.${m.id}`, m.speaker, m.text), text, opts.at ?? null, opts); if (tk !== this.thought) { l.stop(); break; } this.c.ui.hud.subtitle(this.speaker(m.speaker), text, l.duration + 0.4); let t = l.duration + 0.35; this.skipLine = false; while (t > 0 && tk === this.thought && !opts.stop?.() && !this.skipLine) { await clock.wait(0.1); t -= 0.1; } if (this.skipLine) l.stop(); this.apply(m); if (opts.stop?.()) break; } n = m.nextNode ? d.nodes.find(x => x.id === m.nextNode) : undefined; } if (tk === this.thought) { this.audio.stop(); this.c.ui.hud.subtitle('', '', 0); this.c.audio.setDuck(1); } this.c.world.set('said.' + id, true);
  }
  /** one line of a scripted sequence (endings) */
  async speakLine(id: string, node: string, opts: { muffled?: boolean; at?: THREE.Vector3 } = {}): Promise<number> { const n = Dialogues[id]?.nodes.find(q => q.id === node); if (!n) return 0; const text = this.c.who.fill(n.text), l = await this.audio.say(this.voice.path(`${id}.${n.id}`, n.speaker, n.text), text, opts.at ?? null, opts); this.c.ui.hud.subtitle(this.speaker(n.speaker), text, l.duration + 0.8, true); return l.duration; }
  private skipLine = false;
  /** hurry a recording along (interact key) */
  skipRemote(): void { this.skipLine = true; }
  /** a short remark by the protagonist */
  async say(line: string): Promise<void> { const n = Dialogues.say.nodes.find(x => x.id === line); if (!n || this.cur) return; if (this.queue.length > 1) return; this.queue.push(line); if (this.queue.length > 1) return; while (this.queue.length) { const q = Dialogues.say.nodes.find(x => x.id === this.queue[0])!, tk = this.thought, text = this.c.who.fill(q.text); const l = await this.audio.say(this.voice.path('say.' + q.id, 'player', q.text), text, null, { gain: 0.95 }); if (tk !== this.thought || this.cur) { l.stop(); this.queue = []; return; } this.c.ui.hud.subtitle(this.speaker('player'), text, l.duration + 0.5); await clock.wait(l.duration + 0.4); this.queue.shift(); } }
  stopThought(): void { this.thought++; this.queue = []; this.audio.stop(); this.c.ui.hud.subtitle('', '', 0); this.c.audio.setDuck(1); }
  reset(): void { const q = this.cur; this.cur = null; this.partner = null; this.waiting = 'none'; this.line = null; this.stopThought(); this.c.ui.dialogue.hide(); q?.end(); }
}
