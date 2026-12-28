/**
 * Automatic graphics. A first guess from the graphics chip and the size of the screen, then small quiet steps while you
 * play, so it holds a steady sixty. What you notice least goes first: far grass, then a few pixels, then the glow.
 */
export const STEPS = [
  { sharp: 1, reach: 1, thin: 1, glow: true, every: 1 }, { sharp: 1, reach: 0.85, thin: 0.9, glow: true, every: 1 }, { sharp: 0.92, reach: 0.75, thin: 0.8, glow: true, every: 2 },
  { sharp: 0.84, reach: 0.68, thin: 0.72, glow: true, every: 2 }, { sharp: 0.8, reach: 0.6, thin: 0.64, glow: false, every: 2 }, { sharp: 0.72, reach: 0.54, thin: 0.58, glow: false, every: 3 }, { sharp: 0.62, reach: 0.48, thin: 0.5, glow: false, every: 3 },
];
const LAST = STEPS.length - 1, BUDGET = { low: 1.1e6, medium: 1.6e6, high: 4.2e6 }, SCALE = { low: 0.85, medium: 1, high: 1.5 };

/** What to start with, from what the browser says the graphics chip is. */
export function guess(gpu) {
  const s = String(gpu ?? '');
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(s)) return { tier: 'low', at: 4 };
  if (/RTX|GTX 1[06]|Radeon (Pro|RX)|RX \d{3,4}|Arc\S* [AB]\d|Apple M\d/i.test(s)) return { tier: 'high', at: 0 };
  if (/Iris|Xe|Arc|Radeon.*(Graphics|[67]\d0M)|GeForce/i.test(s)) return { tier: 'medium', at: 0 };
  if (/HD Graphics|UHD|Mali|Adreno|PowerVR/i.test(s)) return { tier: 'medium', at: 2 };
  return { tier: 'medium', at: 1 };
}
/** Pixels drawn for each pixel of the page. A big screen is not allowed to cost more than the chip can fill. */
export const ratio = (w, h, dpr, tier, sharp, auto = true) => Math.max(0.5, Math.min(dpr, SCALE[tier], auto ? Math.sqrt(BUDGET[tier] / (w * h)) : 9) * sharp);

export function createPace({ at = 1 } = {}) {
  let win = 0, n = 0, slow = 0, good = 0, wait = 12, tried = false, from = 0, down = 0, rest = 0, skip = 1;
  const P = {
    at, fps: 60, /** it has given all it can and still struggles */ heavy: false,
    reset(to = P.at) { P.at = to; win = n = slow = good = down = rest = 0; skip = 1; wait = 12; tried = false; P.heavy = false; },
    /** Tell it how long the last frame took. True when the step has changed. */
    frame(dt) {
      if (dt > 0.24) { win = n = 0; skip = 1; return false; } // Loading, or the lid was shut
      win += dt; n++; if (win < 1) return false; P.fps = n / win; win = n = 0; if (skip > 0) { skip--; return false; }
      if (rest > 0) { rest--; return false; } const f = P.fps, was = P.at;
      if (f < 55) {
        good = 0; if (++slow < (f < 42 ? 1 : 2)) return false; slow = 0;
        if (tried) { tried = false; wait = Math.min(480, wait * 3); P.at = Math.min(LAST, P.at + 1); down = 0; } // That was a step too far. Leave it longer next time.
        else {
          if (!down) from = f; else if (down >= 3 && f < from * 1.08 && f > 26) { P.at = Math.max(0, P.at - down); down = 0; rest = 90; return true; } // Nothing helps: it is the screen, not the course
          if (P.at === LAST) { P.heavy = f < 50; return false; } const k = Math.min(LAST - P.at, f < 32 ? 2 : 1); P.at += k; down += k; wait = Math.max(wait, 40);
        }
      } else { slow = 0; down = 0; if (++good >= wait) { good = 0; if (tried) { tried = false; wait = 12; } else if (P.at > 0) { P.at--; tried = true; } } else if (tried && good >= 8) { tried = false; wait = 12; good = 0; } }
      if (P.at !== was) skip = 1; return P.at !== was;
    },
  };
  return P;
}
