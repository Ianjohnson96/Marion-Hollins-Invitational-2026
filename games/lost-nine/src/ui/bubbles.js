const CARD = 312, LETTERS = 360, TOP = 160, TALL = 34;
/**
 * Where a speech bubble sits across the screen, so it never hides behind the scorecard or a letter.
 * @param {{ x: number, y: number, half: number, width: number, letter: number }} q `x` over the speaker, `y` the foot of the bubble,
 * `half` half its width, `letter` how tall the letter on the right is, 0 with none.
 */
export function besideCards({ x, y, half, width, letter }) {
  if (letter > 0 && y > TOP - 8 && y - TALL < TOP + letter + 12) x = Math.min(x, width - LETTERS - half);
  if (y < 340) x = Math.max(x, Math.min(CARD + half, width - half - 8)); return x;
}
