import { describe, expect, it } from 'vitest';
import { besideCards } from '../src/ui/bubbles.js';

describe('where a speech bubble goes', () => {
  const at = (x, y, o = {}) => besideCards({ x, y, half: 80, width: 1366, letter: 0, ...o });
  it('stays over whoever is talking when nothing is in the way', () => { expect(at(600, 300)).toBe(600); expect(at(1300, 600, { letter: 200 })).toBe(1300); expect(at(100, 500)).toBe(100); });
  it('keeps clear of the scorecard on the left', () => expect(at(100, 200)).toBe(312 + 80));
  it('keeps clear of a letter on the right, only while there is one', () => { expect(at(1200, 250)).toBe(1200); expect(at(1200, 250, { letter: 200 })).toBe(1366 - 360 - 80); });
  it('goes under a long letter, not over it', () => { expect(at(1200, 380, { letter: 300 })).toBeLessThan(1000); expect(at(1200, 700, { letter: 300 })).toBe(1200); });
  it('never pushes a bubble off a narrow window', () => { const x = at(500, 200, { width: 760, letter: 300 }); expect(x).toBeGreaterThan(80); expect(x).toBeLessThan(680); });
});
