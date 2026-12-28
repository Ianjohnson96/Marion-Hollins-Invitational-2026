/** Minutes and weather, worked out from time played. Only the drawing, the sound and the small talk look at this. */
const PART = 440, TURN = 70, SLOT = 700, WET = 85;
export const PARTS = ['morning', 'midday', 'golden'];
const ease = (k) => k * k * (3 - 2 * k), luck = (n) => { const v = Math.sin(n * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };

/**
 * @param {number} time seconds played
 * @returns {{ day: number, now: string, next: string, k: number, rain: number, bow: number }}
 * `k` goes 0 to 1 while one part of the day turns into the next. `rain` 0 dry to 1 raining, `bow` how strong the rainbow is.
 */
export function dayAt(time) {
  const part = Math.floor(time / PART), into = time - part * PART, k = ease(Math.max(0, (into - (PART - TURN)) / TURN));
  let rain = 0, bow = 0; const slot = Math.floor(time / SLOT), at = slot * SLOT + 330 + luck(slot) * 200, s = time - at;
  if (s > 0 && s < WET) rain = ease(Math.min(1, s / 12)) * ease(Math.min(1, (WET - s) / 14)); if (s > WET - 22 && s < WET + 60) bow = Math.min(1, (s - WET + 22) / 14) * Math.min(1, (WET + 60 - s) / 25);
  return { day: Math.floor(part / 3) + 1, now: PARTS[part % 3], next: PARTS[(part + 1) % 3], k, rain, bow };
}
export const SHOWER_SAYS = ['It is raining. The Committee has gone in to discuss it.', 'A shower. The sprinklers feel upstaged.', 'Rain. Gerald is standing under a smaller goat.', 'It is raining. Kevin has closed his eyes. He is still mowing.', 'A light shower. Two members have declared it a water hazard.', 'Rain. It will not slow you down. It would not dare.'];
export const DRY_SAYS = ['It has stopped. The Committee is claiming the credit.', 'All done. Somebody has left a rainbow out.', 'Dry again. The gopher is wringing out his hat.'];
