import { describe, expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { createPhotos } from '../src/photos.js';
import { TRINKETS } from '../src/ui/trinkets.js';
import { THINGS } from '../src/data/things.js';
import { photoSpot } from '../src/render/photo.js';

const box = (room = 1e9) => { const m = new Map(); return { m, get length() { return m.size; }, key: (i) => [...m.keys()][i], getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k), setItem(k, v) { if (v.length > room) throw new Error('full'); m.set(k, v); } }; };
describe('photographs', () => {
  it('are still there next time, and belong to one course', () => { const s = box(); createPhotos(s).put(0, 3, 'a', 'data:x'); const p = createPhotos(s); expect(p.has(0, 3, 'a')).toBe(true); expect(p.get(0, 3, 'a')).toBe('data:x'); expect(p.has(0, 3, 'b')).toBe(false); expect(p.has(1, 3, 'a')).toBe(false); });
  it('last for the visit when the browser has no room', () => { const p = createPhotos(box(3)); expect(() => p.put(0, 1, 'a', 'data:long')).not.toThrow(); expect(p.get(0, 1, 'a')).toBe('data:long'); });
  it('are cleared by a new game, and nothing else is', () => { const s = box(); s.setItem('lost-nine.scissors', 'save'); const p = createPhotos(s); p.put(0, 1, 'a', 'x'); p.clear(); expect(p.has(0, 1, 'a')).toBe(false); expect([...s.m.keys()]).toEqual(['lost-nine.scissors']); });
  it('are taken from the same place, above the ground, looking down the hole', () => { const g = createGame(); for (const h of g.holes.filter((q) => !q.def.path)) { const a = photoSpot(h.def, g.world), b = photoSpot(h.def, g.world); expect(a).toEqual(b); expect(a.pos[1] - g.world.y(a.pos[0], a.pos[2])).toBeGreaterThan(2.5); expect(Math.hypot(a.look[0] - a.pos[0], a.look[2] - a.pos[2])).toBeGreaterThan(12); } });
});
describe('lost things', () => { it('all have a drawing', () => { for (const id of Object.values(THINGS).flat()) expect(TRINKETS[id], id).toBeTruthy(); }); });
