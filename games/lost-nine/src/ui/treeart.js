import { makeRng } from '../sim/rng.js';

/** Pictures the upgrade tree is painted with. The leafy ones are drawn once and stamped, so a full tree stays cheap. */
const sheet = (w, h, paint) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; paint(cv.getContext('2d')); return cv; };
const leafShape = (c, s) => { c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.85, -s * 0.1, 0, s); c.quadraticCurveTo(-s * 0.85, -s * 0.1, 0, -s); c.fill(); };

const GREENS = [['#2f5f34', '#3b7038'], ['#4a8438', '#5a953d'], ['#74a944', '#8fc04f'], ['#b2d565', '#c8e27a']];
/** A round tuft of leaves: dark at the back, sunlit at the top left. */
const tuft = (seed, dim = 0) => sheet(200, 200, (c) => {
  const r = makeRng(seed); c.translate(100, 100);
  GREENS.slice(0, 4 - dim).forEach((cols, layer) => {
    for (let i = 0; i < [52, 46, 34, 13][layer]; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * [74, 64, 54, 42][layer], off = layer * -7; c.save(); c.translate(Math.cos(a) * d + off, Math.sin(a) * d * 0.86 + off); c.rotate(a + 1.57 + (r() - 0.5) * 1.4); c.fillStyle = cols[r() < 0.5 ? 0 : 1]; leafShape(c, 13 + r() * 7); c.restore();
    }
  });
});
const blossom = (tint) => sheet(48, 48, (c) => { c.translate(24, 24); for (const [r, col, k] of [[9.5, 'rgba(30,50,25,.3)', 2], [9, tint, 0]]) { c.fillStyle = col; for (let q = 0; q < 5; q++) { c.beginPath(); c.arc(Math.cos(q * 1.257) * 10 + k, Math.sin(q * 1.257) * 10 + k, r, 0, 7); c.fill(); } } c.fillStyle = 'rgba(255,255,255,.35)'; for (let q = 0; q < 5; q++) { c.beginPath(); c.arc(Math.cos(q * 1.257) * 11 - 1.5, Math.sin(q * 1.257) * 11 - 2, 4, 0, 7); c.fill(); } c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(0, 0, 5.500, 0, 7); c.fill(); });

export function createArt(tints) {
  const back = [3, 4].map((s) => tuft(s, 2)), front = [5, 6, 7].map((s) => tuft(s)), flowers = Object.fromEntries(Object.entries(tints).map(([k, v]) => [k, blossom(v)]));
  const stamp = (c, img, x, y, size, turn) => { c.save(); c.translate(x, y); c.rotate(turn); c.drawImage(img, -size / 2, -size / 2, size, size); c.restore(); };
  return {
    stamp, back, front, flowers,
    /** Sky, sun, hills and the course behind the tree. `par` drifts a little as the view moves. */
    scene(c, t, life) {
      const sun = c.createRadialGradient(-760, -720, 20, -760, -720, 900); sun.addColorStop(0, 'rgba(255,246,206,.95)'); sun.addColorStop(0.09, 'rgba(255,240,190,.6)'); sun.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = sun; c.fillRect(-1700, -1650, 2000, 2000);
      for (const [x, y, s] of [[-1150, -520, 1.2], [520, -1080, 1.4], [1250, -560, 1], [-1500, -980, 1.1], [1650, -980, 1.3], [-420, -1240, 0.9]]) {
        const dx = x + Math.sin(t * 0.04 + x) * 46; for (const [col, k] of [['rgba(150,190,208,.55)', 12], ['rgba(255,255,255,.88)', 0]]) { c.fillStyle = col; c.beginPath(); for (const [a, b, r] of [[0, 0, 62], [66, 14, 46], [-68, 15, 42], [24, -32, 46], [120, 26, 28], [-116, 26, 26]]) { c.moveTo(dx + a * s + r * s, y + b * s + k); c.arc(dx + a * s, y + b * s + k, r * s, 0, 7); } c.fill(); }
      }
      const hill = (col, y, h, w, ph) => { c.fillStyle = col; c.beginPath(); c.moveTo(-3600, 1600); for (let x = -3600; x <= 3600; x += 60) c.lineTo(x, y - Math.sin(x / w + ph) * h - Math.sin(x / w * 2.3 + ph * 2) * h * 0.35); c.lineTo(3600, 1600); c.fill(); };
      hill('#a5c6b4', 120, 62, 420, 0.4); hill('#8db88a', 172, 46, 330, 2.1);
      // The clubhouse, on its hill
      c.save(); c.translate(-880, 158); c.fillStyle = '#e9e2cb'; c.fillRect(-62, -44, 124, 50); c.fillStyle = '#8c4a38'; c.beginPath(); c.moveTo(-74, -42); c.lineTo(-52, -78); c.lineTo(52, -78); c.lineTo(74, -42); c.fill(); c.fillStyle = '#e9e2cb'; c.beginPath(); c.moveTo(-15, -64); c.lineTo(0, -98); c.lineTo(15, -64); c.fill(); c.fillStyle = '#4c5b52'; for (const x of [-46, -24, 14, 36]) c.fillRect(x, -30, 12, 16); c.restore();
      hill('#79ab58', 226, 26, 520, 1.2);
      // Mown stripes, brighter the further along you are
      c.fillStyle = '#6d9f45'; c.fillRect(-3600, 252, 7200, 1500); c.save(); c.beginPath(); c.rect(-3600, 252, 7200, 1500); c.clip(); c.fillStyle = `rgba(176,212,98,${0.18 + 0.3 * life})`; for (let i = -14; i < 14; i++) { c.beginPath(); c.moveTo(i * 130, 252); c.lineTo(i * 130 + 65, 252); c.lineTo(i * 520 + 260, 1000); c.lineTo(i * 520, 1000); c.fill(); } c.restore();
      c.save(); c.translate(760, 262); c.fillStyle = 'rgba(30,50,25,.22)'; c.beginPath(); c.ellipse(8, 2, 30, 5, 0, 0, 7); c.fill(); c.fillStyle = '#f4f1e2'; c.fillRect(-2, -92, 4, 94); c.fillStyle = '#c8402f'; const w = Math.sin(t * 2.2) * 5; c.beginPath(); c.moveTo(2, -92); c.quadraticCurveTo(22, -88 + w, 46, -80 + w); c.quadraticCurveTo(24, -72 + w, 2, -66); c.fill(); c.restore();
      c.fillStyle = 'rgba(24,46,22,.26)'; c.beginPath(); c.ellipse(46, 280, 330, 34, 0, 0, 7); c.fill();
    },
    trunk(c) {
      const g = c.createLinearGradient(-60, 0, 66, 0); g.addColorStop(0, '#94704f'); g.addColorStop(0.34, '#7b5b42'); g.addColorStop(1, '#4d382a'); c.fillStyle = g;
      c.beginPath(); c.moveTo(-190, 292); c.bezierCurveTo(-116, 268, -72, 232, -60, 150); c.bezierCurveTo(-54, 80, -52, 20, -46, -40); c.lineTo(46, -40); c.bezierCurveTo(54, 40, 54, 100, 66, 160); c.bezierCurveTo(80, 236, 130, 270, 204, 294); c.bezierCurveTo(150, 292, 112, 288, 82, 272); c.bezierCurveTo(66, 292, 44, 304, 18, 304); c.bezierCurveTo(6, 286, -10, 280, -26, 282); c.bezierCurveTo(-60, 302, -120, 288, -190, 292); c.fill();
      c.lineCap = 'round'; for (const [x, a, w, col] of [[-34, -8, 5, 'rgba(52,36,26,.55)'], [-14, 5, 4, 'rgba(52,36,26,.5)'], [10, -6, 5, 'rgba(40,28,20,.55)'], [32, 9, 4, 'rgba(40,28,20,.5)'], [-24, 6, 3, 'rgba(214,176,132,.35)'], [-44, -4, 3, 'rgba(214,176,132,.4)'], [0, 7, 3, 'rgba(190,150,110,.25)']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x * 1.7, 262); c.bezierCurveTo(x + a, 180, x - a * 2, 90, x * 0.8, -10); c.stroke(); }
      c.fillStyle = 'rgba(40,28,20,.55)'; c.beginPath(); c.ellipse(-6, 118, 13, 20, 0.1, 0, 7); c.fill(); c.strokeStyle = 'rgba(200,160,118,.4)'; c.lineWidth = 3; c.beginPath(); c.ellipse(-6, 118, 17, 25, 0.1, 0, 7); c.stroke();
    },
  };
}
