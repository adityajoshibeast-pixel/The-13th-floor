import * as THREE from 'three';
import { NPC } from './NPC';
import { NPCBrain } from './NPCBrain';
import { Navigation } from './Navigation';
import type { CharId } from './CharacterFactory';
import type { Ctx } from '../core/Context';
import type { Cell } from '../world/RoomManager';
import type { NpcSpot } from '../world/Kit';
export interface Actor { id: string; who: CharId; npc: NPC; brain: NPCBrain; cell: Cell; spot: NpcSpot | null; talk: boolean }
export const PEOPLE: Record<string, { name: string; full: string; role: string; met: string }> = {
  eleanor: { name: 'Eleanor', full: 'Eleanor Hayes', role: 'the receptionist', met: 'met.eleanor' }, daniel: { name: 'Daniel', full: 'Daniel Reed', role: 'the man at the door', met: 'met.daniel' }, arthur: { name: 'Mr Bell', full: 'Arthur Bell', role: 'the old man', met: 'met.arthur' }, marcus: { name: 'Marcus', full: 'Marcus Shaw', role: 'the security guard', met: 'met.marcus' },
  evelyn: { name: 'Evelyn', full: 'Evelyn Park', role: 'the engineer', met: 'met.evelyn' }, clara: { name: 'Clara', full: 'Clara Bennett', role: 'the woman by the desk', met: 'met.clara' }, helen: { name: 'Dr Ward', full: 'Dr Helen Ward', role: 'Dr Ward', met: 'c5.helen' }, thomas: { name: 'Thomas', full: 'Thomas Vale', role: 'the archivist', met: 'met.thomas' },
};
/** Puts people where the story says they are, lets them walk, and makes them something the player can talk to. */
export class NPCDirector {
  readonly actors = new Map<string, Actor>(); private nav: Navigation; private busy = new Set<string>(); private n = 0;
  constructor(private c: Ctx) { this.nav = new Navigation(c.col); }
  async onCell(cell: Cell): Promise<void> { for (const s of cell.bp.npcs) if (!s.when || this.c.world.evaluate(s.when)) await this.place(s, cell); }
  removeCell(cell: Cell): void { for (const a of [...this.actors.values()]) if (a.cell === cell) this.remove(a.id); }
  /** flags changed: some people arrive, others leave */
  refresh(): void { for (const cell of this.c.rooms.cells.values()) for (const s of cell.bp.npcs) { const want = !s.when || this.c.world.evaluate(s.when), a = this.actors.get(s.id); if (want && !a && !this.busy.has(s.id)) void this.place(s, cell); else if (!want && a && a.spot && this.c.dialogue.partner !== a.id) this.remove(a.id); } }
  private place(s: NpcSpot, cell: Cell): Promise<Actor | null> { return this.spawn(s.id, s.npc as CharId, cell, s.p, s.ry, s.pose, s); }
  async spawn(id: string, who: CharId, cell: Cell, p: [number, number, number], yaw: number, pose = 'idle', spot: NpcSpot | null = null, talk = true): Promise<Actor | null> {
    if (this.busy.has(id)) return null; if (this.actors.has(id)) this.remove(id); this.busy.add(id); const npc = new NPC(id, who, cell); try { await npc.load(this.c.factory); await this.c.game.warm(npc.group); } finally { this.busy.delete(id); } if (this.c.rooms.cells.get(cell.id) !== cell) { npc.dispose(); return null; } npc.group.position.set(...p); npc.yaw = yaw; cell.group.add(npc.group); const brain = new NPCBrain(npc, pose, this.nav, () => this.c.player.position); brain.start(); const a: Actor = { id, who, npc, brain, cell, spot, talk }; this.actors.set(id, a); this.n++;
    this.c.col.addDynamic(`${cell.id}/npc:${id}`, { x: 0, z: 0, w: 0.42, d: 0.42, y0: p[1], y1: p[1] + 1.7, ry: 0, id: 'npc:' + id }); this.follow(a); npc.update(0, true); this.c.interactor.register({ id: 'npc:' + id, at: () => { const v = npc.group.getWorldPosition(new THREE.Vector3()); v.y += brain.seated ? 0.95 : 1.2; return v; }, size: new THREE.Vector3(0.62, 1.15, 0.62), ry: 0, verb: () => 'Talk to', label: () => this.label(who), reach: 2.6, solid: true, available: () => a.talk && brain.state !== 'talking' && brain.state !== 'leaving' && !!this.c.dialogue.pick(who), onInteract: () => this.c.story.talk(a) }); return a;
  }
  label(who: string): string { const p = PEOPLE[who]; return p ? (this.c.world.is(p.met) ? p.name : p.role) : 'them'; }
  remove(id: string): void { const a = this.actors.get(id); if (!a) return; this.actors.delete(id); this.c.interactor.unregister('npc:' + id); this.c.col.remove(`${a.cell.id}/npc:${id}`); a.npc.dispose(); }
  get(id: string): Actor | undefined { return this.actors.get(id); }
  find(who: string): Actor | undefined { return [...this.actors.values()].find(a => a.who === who); }
  private follow(a: Actor): void { const p = a.npc.group.position, o = a.cell.offset; this.c.col.setDynamic(`${a.cell.id}/npc:${a.id}`, { x: p.x + o.x, z: p.z + o.z, y0: p.y, y1: p.y + (a.brain.seated ? 1.3 : 1.7), on: a.brain.state !== 'leaving' }); }
  update(dt: number, visible: Set<string>): void { for (const a of this.actors.values()) { const v = visible.has(a.cell.id); a.npc.group.visible = v; a.brain.update(dt, v); this.follow(a); } }
  relight(cell: Cell): void { const env = (cell.group.userData as { env?: THREE.Texture }).env; for (const a of this.actors.values()) if (a.cell === cell && a.npc.ready) this.c.factory.relight(a.npc.rig, cell.u, env); }
  clear(): void { for (const id of [...this.actors.keys()]) this.remove(id); }
}
