import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { buildRoom } from '../../src/world/WorldBuilder';
import { Config } from '../../src/core/Config';
import { ResearchAccess } from '../../src/puzzles/ResearchAccess';
import type { Ctx } from '../../src/core/Context';
import rooms from '../../src/data/rooms.json'; import chapters from '../../src/data/chapters.json'; import guide from '../../src/data/guide.json'; import dialogues from '../../src/data/dialogues.json';
/** what a person sees from where they stand, so that the words in the game agree with the building */
const right = (looking: Vector3): Vector3 => looking.clone().cross(new Vector3(0, 1, 0));
const OUT = new Vector3(0, 0, 1);
const side = (x: number): 'left' | 'right' => (right(OUT).x * x > 0 ? 'right' : 'left');
const door = (room: string, id: string): number => (rooms.rooms.find(r => r.id === room)!.doors.find(d => d.id === id)!).x;
const hint = (id: string): string => chapters.flatMap(c => c.objectives).find(o => o.id === id)!.hint;
describe('directions in the texts', () => {
  it('sends the player to 1204 the right way out of the lift', () => {
    const s = side(door('corridor12', 'd1204')); expect(hint('c1_home').toLowerCase()).toContain(`turn ${s} out of the lift`); expect(hint('c2_flat')).toContain(`${s} out of the lift`); const en = JSON.stringify(guide.en), hi = JSON.stringify(guide.hi); expect(en).toContain(`Turn ${s} out of the lift`); expect(hi).toContain(`Lift se nikal kar ${s}`); expect(JSON.stringify(dialogues)).toContain(`turn ${s} out of the lift`);
    for (const t of [en, hi, JSON.stringify(dialogues), JSON.stringify(chapters)]) expect(t.toLowerCase()).not.toMatch(new RegExp(`(turn ${s === 'left' ? 'right' : 'left'} out of the lift|nikal kar ${s === 'left' ? 'right' : 'left'})`));
  });
  it('puts the workshop and the archive on the side the hint says', () => { expect(hint('c3_people')).toContain(`WORKSHOP is on the ${side(door('corridorB1', 'dWorkshop'))}`); expect(hint('c3_people')).toContain(`ARCHIVE on the ${side(door('corridorB1', 'dArchive'))}`); });
  it('hangs the directory where the hint says, seen by somebody facing the lift', () => { const u = buildRoom('lobby', 'present', 'meta', () => false).uses.find(q => q.id === 'ev_directory')!; expect(right(new Vector3(0, 0, -1)).x * u.p[0]).toBeGreaterThan(0); });
});
describe('the run code on the wall of B3', () => {
  it('reads from left to right as the terminal wants it', () => {
    const bp = buildRoom('reception3', 'present', 'meta', () => false), z = (m: number[]): number => m[14]; const c = bp.screens.filter(q => q.id.startsWith('lab_clock')); expect(c.length).toBe(3); const r = right(new Vector3(-1, 0, 0));
    const seen = [...c].sort((a, b) => (z(a.m) - z(b.m)) * r.z), order = seen.map(q => 2 - Number(q.id.slice(-1))); expect(order).toEqual([0, 1, 2]);
    /* the year under every clock belongs to that clock, and the years run on from left to right */ const years = seen.map(q => bp.signs.filter(g => g.draw === 'letters' && Math.abs(z(g.m) - z(q.m)) < 0.05).map(g => Number(g.text))[0]); expect(years).toEqual(Config.puzzle.runClocks.map(q => q[0])); expect(years).toEqual([...years].sort((a, b) => a - b));
    const hours = order.map(n => Config.puzzle.runClocks[n][1]); const p = new ResearchAccess({} as Ctx); p.restore(2); expect(p.submit([...hours].reverse().join('-'))).toBe(false); expect(p.submit(hours.join('-'))).toBe(true);
  });
});
