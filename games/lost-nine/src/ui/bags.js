/** What you are carrying it all in, drawn in the corner. body: the part that fills, between `top` and `foot`. line: everything else. One for each rung of CARRY in ladders.js. */
export const BAGS = [
  { top: 42, foot: 82, body: 'M8 44c4 26 14 38 32 38s28-12 32-38c-10 8-20 11-32 11S18 52 8 44z', line: 'M8 44c-4-8-3-16 1-22M16 47c-3-10-2-20 2-28M25 50c-1-10 0-20 3-27M72 44c4-8 3-16-1-22M64 47c3-10 2-20-2-28M55 50c1-10 0-20-3-27' },
  { top: 34, foot: 86, body: 'M12 30h56v38q0 14-28 18q-28-4-28-18z', line: 'M8 20h64v13H8zM18 40v26q0 9 22 13q22-4 22-13V40M40 26v1' },
  { top: 34, foot: 87, body: 'M14 34h52l-8 53H22z', line: 'M14 34C16 6 64 6 66 34M12 34h56M37 9h6' },
  { top: 24, foot: 88, body: 'M27 20C6 38 2 88 40 88S74 38 53 20z', line: 'M27 20l-6-12q19 7 38 0l-6 12z' },
  { top: 34, foot: 68, body: 'M4 34h58L50 68H20z', line: 'M62 34l16 14M28 68l-6 16M50 68l4 16M8 80a9 9 0 1 0 18 0a9 9 0 1 0-18 0' },
  { top: 30, foot: 68, body: 'M4 30h62v38H4z', line: 'M66 60h12M20 30v38M35 30v38M50 30v38M9 78a9 9 0 1 0 18 0a9 9 0 1 0-18 0M43 78a9 9 0 1 0 18 0a9 9 0 1 0-18 0' },
  { top: 18, foot: 66, body: 'M2 18h66v48H2z', line: 'M68 62h12M2 34h66M2 50h66M18 18v48M35 18v48M52 18v48M8 77a10 10 0 1 0 20 0a10 10 0 1 0-20 0M36 77a10 10 0 1 0 20 0a10 10 0 1 0-20 0' },
  { top: 14, foot: 64, body: 'M0 14h52v50H0z', line: 'M56 64V32h13l11 16v16zM60 37v11h13M5 75a10 10 0 1 0 20 0a10 10 0 1 0-20 0M55 75a10 10 0 1 0 20 0a10 10 0 1 0-20 0' },
];
export const bagSvg = (i) => { const b = BAGS[i]; return `<svg viewBox="0 0 80 92" width="80" height="92" aria-hidden="true"><defs><clipPath id="sack"><path d="${b.body}"/></clipPath></defs><path class="sackback" d="${b.body}"/><g clip-path="url(#sack)"><path class="fill" d="M-10 0q12.500-6 25 0t25 0t25 0t25 0v100h-100z"/></g><path class="line" d="${b.body}${b.line}"/></svg>`; };
