import { K, S } from '../sim/hole.js';
import { STALLS } from '../data/upgrades.js';
import { money } from './format.js';

/** The same course by the sea: no woods, just sand and then water. */
const RGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const WOODS = RGB('#4c6b45'), ROUGH = RGB('#74884a'), TAR = RGB('#ded6c4'), MOSS = RGB('#a9a56f'), COL = { [S.FAIRWAY]: RGB('#93bd58'), [S.GREEN]: RGB('#c2e283'), [S.TEE]: RGB('#b2d474'), [S.FRINGE]: RGB('#83ab4e'), [S.BUNKER]: RGB('#f4e2b4'), [S.WATER]: RGB('#5fa9c4'), [S.PATH]: RGB('#d6cdb9') }, WILD = { [K.WEED]: RGB('#8f8f45'), [K.TALL]: RGB('#a39649'), [K.BRAMBLE]: RGB('#5d4a3c'), [K.SAND]: RGB('#8a8a48'), [K.ALGAE]: RGB('#6b8a35'), [K.DIRT]: RGB('#6b6245'), [K.DRIFT]: RGB('#ecd9a4') }, SAND = RGB('#e6d3a0'), TURF = RGB('#a3a45a'), SEA = RGB('#4f9fb8');
/** The course from above, exactly as it stands right now. */
export function drawMap(cv, game, ground) {
  const wild = (e) => (game.course.shore ? (e > 0 ? TURF : e > -16 ? SAND : SEA) : e > 0 ? ROUGH : WOODS), edge = game.world.edge, { x0, z0, W, H, data } = ground, step = 2, w = Math.floor(W / step), h = Math.floor(H / step), off = document.createElement('canvas'); off.width = w; off.height = h; const o = off.getContext('2d'), im = o.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = (j * step * W + i * step) * 4, k = data[c + 2], sf = k >> 4, kind = k & 15, own = data[c + 3], col = !sf ? wild(edge((i * step + 0.5) / 4 + x0, (j * step + 0.5) / 4 + z0)) : own > game.course.lawn ? (kind ? MOSS : TAR) : kind && data[c] > 4 && WILD[kind] ? WILD[kind] : COL[sf], q = (j * w + i) * 4, n = sf ? 0 : ((i * 7 + j * 13 + (i ^ j)) % 17) - 8; im.data[q] = col[0] + n; im.data[q + 1] = col[1] + n; im.data[q + 2] = col[2] + n; im.data[q + 3] = 255; }
  o.putImageData(im, 0, 0);
  const dpr = Math.min(devicePixelRatio, 2), cw = cv.clientWidth, ch = cv.clientHeight, c = cv.getContext('2d'); cv.width = cw * dpr; cv.height = ch * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); const k = Math.min(cw / (W / 4), ch / (H / 4 + 26)), ox = (cw - W / 4 * k) / 2, oy = (ch - H / 4 * k) / 2, at = (x, z) => [ox + (x - x0) * k, oy + (z - z0) * k];
  c.fillStyle = game.course.shore ? '#4f9fb8' : '#4c6b45'; c.fillRect(0, 0, cw, ch); c.imageSmoothingQuality = 'high'; c.drawImage(off, ox, oy, W / 4 * k, H / 4 * k); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const id in game.course.buildings) { const b = game.course.buildings[id], [x, y] = at(b.x - b.hw, b.z - b.hd); c.fillStyle = '#7b3f30'; c.beginPath(); if (b.round) c.arc(...at(b.x, b.z), b.hw * k, 0, 7); else c.roundRect(x, y, b.hw * 2 * k, b.hd * 2 * k, 1.5); c.fill(); }
  for (const id in game.course.stations) { const b = game.course.stations[id], [x, y] = at(b.x - b.hw, b.z - b.hd); c.fillStyle = STALLS[id].tint; c.fillRect(x, y, b.hw * 2 * k, b.hd * 2 * k); }
  { const Y = game.course.yard, [x, y] = at(Y.x - 4.6, Y.z); c.fillStyle = '#ffcf3c'; c.strokeStyle = '#1c3d30'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke(); c.fill(); }
  for (const d of game.course.holes) {
    const done = game.logOf(d.id).finished, g = d.spine[d.spine.length - 1], [gx, gy] = at(g[0], g[1]), mid = d.spine[Math.floor(d.spine.length / 2)], [x, y] = at(mid[0], mid[1]);
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx, gy - 11); c.stroke(); c.fillStyle = done ? '#ffcf3c' : '#c8402f'; c.beginPath(); c.moveTo(gx, gy - 11); c.lineTo(gx + 9, gy - 8); c.lineTo(gx, gy - 5); c.fill();
    const n = game.percent(d.id), t = done ? game.stats.golf ? money(game.guests.rate(d.id)).replace(/^\$(\d+),(\d)\d+$/, "$$$1.$2k") : 'Done' : `${n}%`; c.fillStyle = 'rgba(255,253,242,.35)'; c.beginPath(); c.arc(x, y, 14.5, 0, 7); c.fill(); if (n) { c.strokeStyle = done ? '#ffcf3c' : '#c8402f'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 13, -Math.PI / 2, -Math.PI / 2 + n / 100 * Math.PI * 2); c.stroke(); }
    c.fillStyle = done ? '#1c3d30' : '#fffdf2'; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); c.fillStyle = done ? '#ffcf3c' : '#1c3d30'; c.font = '400 14px Caprasimo, Georgia, serif'; c.fillText(d.id, x, y + 1);
    c.font = '700 13px "Familjen Grotesk Variable", sans-serif'; const w = c.measureText(t).width + 10; c.fillStyle = 'rgba(23,50,39,.82)'; c.beginPath(); c.roundRect(x - w / 2, y + 16, w, 17, 4); c.fill(); c.fillStyle = done ? '#ffcf3c' : '#fffdf2'; c.fillText(t, x, y + 25);
  }
  c.fillStyle = '#8f7fd0'; c.strokeStyle = '#fff'; c.lineWidth = 1.5; for (const k of game.hire.list) { const [x, y] = at(k.x, k.z); c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.stroke(); }
  const p = game.player, [px, py] = at(p.x, p.z); c.save(); c.translate(px, py); c.rotate(-p.yaw); c.fillStyle = '#c8402f'; c.strokeStyle = '#fff'; c.lineWidth = 2.500; c.beginPath(); c.moveTo(0, -11); c.lineTo(7.500, 8); c.lineTo(0, 4); c.lineTo(-7.500, 8); c.closePath(); c.stroke(); c.fill(); c.restore();
}
