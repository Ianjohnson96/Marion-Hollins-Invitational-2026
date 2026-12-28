import { K, S } from '../sim/hole.js';

const RGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const WOODS = RGB('#4c6b45'), TRAIL = RGB('#c4ab7e'), COL = { [S.FAIRWAY]: RGB('#93bd58'), [S.GREEN]: RGB('#c2e283'), [S.TEE]: RGB('#b2d474'), [S.FRINGE]: RGB('#83ab4e'), [S.BUNKER]: RGB('#f4e2b4'), [S.WATER]: RGB('#5fa9c4'), [S.PATH]: RGB('#d6cdb9') }, WILD = { [K.WEED]: RGB('#8f8f45'), [K.TALL]: RGB('#a39649'), [K.BRAMBLE]: RGB('#5d4a3c'), [K.SAND]: RGB('#8a8a48'), [K.ALGAE]: RGB('#6b8a35'), [K.DIRT]: RGB('#6b6245') };
/** The course from above, exactly as it stands right now. */
export function drawMap(cv, game, ground) {
  const { x0, z0, W, H, data } = ground, step = 2, w = Math.floor(W / step), h = Math.floor(H / step), off = document.createElement('canvas'); off.width = w; off.height = h; const o = off.getContext('2d'), im = o.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = (j * step * W + i * step) * 4, k = data[c + 2], sf = k >> 4, kind = k & 15, col = !sf ? WOODS : sf === 8 ? TRAIL : kind && data[c] > 4 && WILD[kind] ? WILD[kind] : COL[sf], q = (j * w + i) * 4, n = sf ? 0 : ((i * 7 + j * 13 + (i ^ j)) % 17) - 8; im.data[q] = col[0] + n; im.data[q + 1] = col[1] + n; im.data[q + 2] = col[2] + n; im.data[q + 3] = 255; }
  o.putImageData(im, 0, 0);
  const dpr = Math.min(devicePixelRatio, 2), cw = cv.clientWidth, ch = cv.clientHeight, c = cv.getContext('2d'); cv.width = cw * dpr; cv.height = ch * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); const k = Math.min(cw / (W / 4), ch / (H / 4)), ox = (cw - W / 4 * k) / 2, oy = (ch - H / 4 * k) / 2, at = (x, z) => [ox + (x - x0) * k, oy + (z - z0) * k];
  c.fillStyle = '#4c6b45'; c.fillRect(0, 0, cw, ch); c.imageSmoothingQuality = 'high'; c.drawImage(off, ox, oy, W / 4 * k, H / 4 * k); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const id in game.course.buildings) { const b = game.course.buildings[id], [x, y] = at(b.x - b.hw, b.z - b.hd); c.fillStyle = '#7b3f30'; c.beginPath(); if (b.round) c.arc(...at(b.x, b.z), b.hw * k, 0, 7); else c.roundRect(x, y, b.hw * 2 * k, b.hd * 2 * k, 1.5); c.fill(); }
  { const [x, y] = at(...game.course.oak); c.fillStyle = '#2f5a2c'; c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill(); c.strokeStyle = '#ffcf3c'; c.lineWidth = 2; c.stroke(); }
  for (const d of game.course.holes) {
    const done = game.logOf(d.id).finished, g = d.spine[d.spine.length - 1], [gx, gy] = at(g[0], g[1]), mid = d.spine[Math.floor(d.spine.length / 2)], [x, y] = at(mid[0], mid[1]);
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx, gy - 11); c.stroke(); c.fillStyle = done ? '#ffcf3c' : '#c8402f'; c.beginPath(); c.moveTo(gx, gy - 11); c.lineTo(gx + 9, gy - 8); c.lineTo(gx, gy - 5); c.fill();
    c.fillStyle = done ? '#1c3d30' : '#fffdf2'; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); c.fillStyle = done ? '#ffcf3c' : '#1c3d30'; c.font = '400 14px Caprasimo, Georgia, serif'; c.fillText(d.id, x, y + 1);
  }
  const p = game.player, [px, py] = at(p.x, p.z); c.save(); c.translate(px, py); c.rotate(-p.yaw); c.fillStyle = '#c8402f'; c.strokeStyle = '#fff'; c.lineWidth = 2.500; c.beginPath(); c.moveTo(0, -11); c.lineTo(7.500, 8); c.lineTo(0, 4); c.lineTo(-7.500, 8); c.closePath(); c.stroke(); c.fill(); c.restore();
}
