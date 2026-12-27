import { beforeEach, describe, expect, it } from 'vitest';
import { WorldStateManager } from '../../src/world/WorldStateManager';
import { bus } from '../../src/core/EventBus';
let w: WorldStateManager; beforeEach(() => { w = new WorldStateManager(); });
describe('WorldStateManager', () => {
  it('evaluates comparisons, negation, precedence and brackets', () => {
    w.set('chapter', 3); w.set('puzzle.P05', true); w.set('name', 'alex');
    expect(w.evaluate('chapter==3')).toBe(true); expect(w.evaluate('chapter>=4')).toBe(false); expect(w.evaluate('!puzzle.P05')).toBe(false);
    expect(w.evaluate('false && false || true')).toBe(true); expect(w.evaluate('false && (false || true)')).toBe(false); expect(w.evaluate("name=='alex' && chapter<4")).toBe(true); expect(w.evaluate('!(chapter==3 && missing)')).toBe(true);
  });
  it('counts truthy keys behind a prefix', () => { w.set('mem.a', true); w.set('mem.b', true); w.set('mem.c', false); expect(w.evaluate('#mem. >= 2')).toBe(true); expect(w.evaluate('#mem. >= 3')).toBe(false); });
  it('treats an empty condition as true and an unknown key as false', () => { expect(w.evaluate('')).toBe(true); expect(w.evaluate(undefined)).toBe(true); expect(w.evaluate('never.set')).toBe(false); });
  it('announces a change once, and survives a round trip', () => { let n = 0; const off = bus.on('flag', () => { n++; }); w.set('a', 1); w.set('a', 1); w.set('a', 2); expect(n).toBe(2); (off as unknown as (() => void) | undefined)?.(); const q = new WorldStateManager(); q.restore(JSON.parse(JSON.stringify(w.serialize()))); expect(q.get('a')).toBe(2); });
});
