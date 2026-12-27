import type { Ctx } from './Context';
import { clock } from './Clock';
/** Frame counter (F3) and, only when the page is opened with ?debug, a read-and-drive handle for the automated tests. */
export class Debug {
  readonly enabled: boolean; private show = false; private acc = 0; private n = 0; frameMs: number[] = [];
  constructor(private c: Ctx) { this.enabled = new URLSearchParams(location.search).has('debug'); addEventListener('keydown', e => { if (e.code === 'F3') { e.preventDefault(); this.show = !this.show; if (!this.show) c.ui.hud.fps(''); } }); if (this.enabled) (window as unknown as { T13: unknown }).T13 = { ctx: c, clock, frameMs: this.frameMs, state: () => this.state() }; }
  state(): Record<string, unknown> { const c = this.c, p = c.player.position; return { mode: c.state.mode, room: c.rooms.active, zone: c.rooms.zone, chapter: c.world.num('chapter'), pos: [p.x, p.y, p.z], yaw: c.player.yaw, pitch: c.player.pitch, objective: c.objectives.current()?.id ?? null, prompt: c.interactor.current(), lift: c.lift.getState(), at: c.lift.at, busy: c.story.busy, puzzle: c.ui.puzzle.id, evidence: c.journal.count, cells: c.rooms.getActiveRooms(), locked: c.input.locked, choosing: c.ui.dialogue.choosing, time: clock.time }; }
  frame(ms: number): void { this.frameMs.push(ms); if (this.frameMs.length > 4000) this.frameMs.splice(0, 2000); this.acc += ms; this.n++; if (this.acc < 500) return; if (this.show) { const c = this.c, i = c.renderer.info, s = c.resources.stats(); c.ui.hud.fps(`${Math.round((1000 * this.n) / this.acc)} fps  ${(this.acc / this.n).toFixed(1)} ms  ${c.quality.preset} x${c.quality.pixelRatio().toFixed(2)}\n${i.render.calls} calls  ${i.render.triangles.toLocaleString()} tris  ${s.cells} rooms  ${s.estimateMB} MB`); } this.acc = 0; this.n = 0; }
}
