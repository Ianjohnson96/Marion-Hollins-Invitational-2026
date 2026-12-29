/**
 * Keep a marker off the cards: if it would land on one, slide it out by the shortest way that stays on the screen. Down or
 * to the side only, since the cards hang from the top.
 * @param {{x:number, y:number, off:boolean}} at @param {{left:number, top:number, right:number, bottom:number}[]} cards
 */
export function avoid(at, cards) {
  for (const c of cards) {
    if (at.x < c.left - SIDE || at.x > c.right + SIDE || at.y < c.top || at.y > c.bottom + OVER) continue;
    const down = c.bottom + OVER - at.y, right = c.right + SIDE - at.x, left = at.x - (c.left - SIDE), corner = c.left < 100;
    if (corner && right < down) return { ...at, x: c.right + SIDE }; if (!corner && left < down) return { ...at, x: c.left - SIDE }; return { ...at, y: c.bottom + OVER };
  }
  return at;
}
const /** half a label */ SIDE = 48, /** the label sits above the arrow */ OVER = 50;
