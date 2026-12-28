import { describe, expect, it } from 'vitest';
import { STEPS, createPace, guess, ratio } from '../src/pace.js';

/** Play for so many seconds on a laptop that manages `can(step)` frames a second, on a screen that shows `hz`. */
function sit(p, secs, can, hz = 60) { const seen = []; for (let t = 0; t < secs;) { const dt = 1 / Math.min(hz, can(p.at)); p.frame(dt); t += dt; seen.push(p.at); } return seen; }

describe('the first guess', () => {
  it('knows a strong card, a laptop chip and no card at all', () => {
    expect(guess('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)').tier).toBe('high');
    expect(guess('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)').tier).toBe('medium'); expect(guess('ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)').tier).toBe('medium');
    expect(guess('Google SwiftShader').tier).toBe('low'); expect(guess('Microsoft Basic Render Driver').tier).toBe('low');
  });
  it('plays safe when the browser will not say', () => { expect(guess('')).toEqual({ tier: 'medium', at: 1 }); expect(guess(null).tier).toBe('medium'); });
  it('starts an old laptop chip further down than a new one', () => { expect(guess('Intel(R) HD Graphics 520').at).toBeGreaterThan(guess('Intel(R) Iris(R) Xe Graphics').at); });
});

describe('how sharp to draw', () => {
  it('draws every pixel of a small laptop screen', () => { expect(ratio(1366, 768, 1, 'medium', 1)).toBe(1); });
  it('spends no more on a big screen than the laptop can fill', () => { const r = ratio(2560, 1440, 1.5, 'medium', 1); expect(r).toBeLessThan(1); expect(r * r * 2560 * 1440).toBeLessThan(1.7e6); });
  it('never goes below half', () => { expect(ratio(7680, 4320, 2, 'low', 0.6)).toBeGreaterThanOrEqual(0.5); });
});

describe('keeping it smooth', () => {
  it('leaves a laptop that copes alone', () => { const p = createPace({ at: 0 }); sit(p, 60, () => 90); expect(p.at).toBe(0); });
  it('comes down until it is smooth, within ten seconds, and stays there', () => {
    const can = (at) => 40 + at * 7, p = createPace({ at: 0 }); sit(p, 10, can); expect(can(p.at)).toBeGreaterThanOrEqual(58); const at = p.at, seen = sit(p, 15, can); expect(new Set(seen)).toEqual(new Set([at]));
  });
  it('tries for better looks now and then, but less and less often when it cannot hold them', () => {
    const p = createPace({ at: 3 }), seen = sit(p, 600, (at) => (at < 3 ? 50 : 70)); let tries = 0, late = 0; for (let i = 1; i < seen.length; i++) if (seen[i] < seen[i - 1]) { tries++; if (i > seen.length / 2) late++; }
    expect(p.at).toBe(3); expect(tries).toBeGreaterThan(0); expect(tries).toBeLessThan(7); expect(late).toBeLessThan(3);
  });
  it('gets its looks back once the going is easier', () => { const p = createPace({ at: 4 }); sit(p, 240, () => 90); expect(p.at).toBe(0); });
  it('does not make everything ugly for nothing when the screen itself is the limit', () => { const p = createPace({ at: 1 }); sit(p, 40, () => 200, 30); expect(p.at).toBe(1); });
  it('takes no notice of one long hiccup', () => { const p = createPace({ at: 0 }); sit(p, 3, () => 90); p.frame(0.9); sit(p, 3, () => 90); expect(p.at).toBe(0); });
  it('asks for the lighter course only when it has nothing else left to give', () => {
    const p = createPace({ at: 0 }); sit(p, 6, (at) => 18 + at * 2); expect(p.heavy && p.at < STEPS.length - 1).toBe(false); sit(p, 60, (at) => 18 + at * 2); expect(p.at).toBe(STEPS.length - 1); expect(p.heavy).toBe(true);
    const q = createPace({ at: 0 }); sit(q, 60, (at) => 40 + at * 7); expect(q.heavy).toBe(false);
  });
  it('takes away what you notice least first', () => { expect(STEPS[0].sharp).toBe(1); for (let i = 1; i < STEPS.length; i++) { expect(STEPS[i].sharp).toBeLessThanOrEqual(STEPS[i - 1].sharp); expect(STEPS[i].reach).toBeLessThanOrEqual(STEPS[i - 1].reach); } expect(STEPS[1].sharp).toBeGreaterThanOrEqual(0.9); });
});
