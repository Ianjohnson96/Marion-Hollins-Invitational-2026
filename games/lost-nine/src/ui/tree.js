import { NODES, LIMBS } from '../data/tree.js';
import { ALL_REPAIRS } from '../data/club.js';
import { cost, nodeState } from '../sim/upgrades.js';
import { path2d, svg } from './icons.js';
import { money } from './format.js';
import { makeRng } from '../sim/rng.js';

/**
 * The upgrade tree is an actual tree. Buying things puts its leaves back.
 * Limbs fan out from the trunk; every upgrade is a knot on a branch.
 */
const LIMB_TINT = { trunk: '#d9b45a', mowing: '#7fb241', leaves: '#e2902f', clearing: '#c4504a', hauling: '#b98a4a', staff: '#4d97c9', carts: '#8f7fd0', club: '#e6b727' };
const ORDER = ['clearing', 'leaves', 'mowing', 'club', 'carts', 'hauling', 'staff'];

function layout() {
  const kids = new Map(NODES.map((n) => [n.id, []]));
  for (const n of NODES) if (n.req) kids.get(n.req).push(n);
  kids.get('root').sort((a, b) => ORDER.indexOf(a.limb) - ORDER.indexOf(b.limb));
  const size = (n) => Math.max(1, kids.get(n.id).reduce((a, k) => a + size(k), 0));
  const at = new Map(), rng = makeRng(12), total = size(NODES[0]), SPREAD = 3.92;
  const walk = (n, from, depth) => {
    const w = size(n), a = (from + w / 2) / total * SPREAD - SPREAD / 2, r = depth ? 118 + depth * 108 + (rng() - 0.5) * 26 : 0;
    at.set(n.id, { n, x: Math.sin(a) * r * 1.3, y: -Math.cos(a) * r - (depth ? 60 : 0), a, depth, kids: kids.get(n.id) });
    let f = from; for (const k of kids.get(n.id)) { walk(k, f, depth + 1); f += size(k); }
  };
  walk(NODES[0], 0, 0);
  // Nudge knots apart so none overlap.
  const P = [...at.values()];
  for (let i = 0; i < 160; i++) for (const p of P) for (const q of P) {
    if (p === q || p.depth === 0) continue; const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1; if (d < 92) { p.x += dx / d * (92 - d) * 0.25; p.y += dy / d * (92 - d) * 0.25; }
  }
  return at;
}

export function createTree(root, { game, shop, onBuy, onClose, sound }) {
  const at = layout(), el = document.createElement('section');
  el.className = 'tree'; el.tabIndex = -1; el.hidden = true; el.setAttribute('aria-label', 'Upgrade tree');
  el.innerHTML = `<canvas></canvas><header><h2>The upgrade tree</h2><p class="purse"></p></header><aside aria-live="polite"></aside><button class="back" type="button">Back to work <kbd>Tab</kbd></button><p class="help">Drag to look around, scroll to zoom. Arrow keys and Enter work too.</p>`;
  root.append(el);
  const cv = el.querySelector('canvas'), c = cv.getContext('2d'), side = el.querySelector('aside'), purse = el.querySelector('.purse');
  let view = { x: 0, y: -300, k: 0.8 }, goal = null, hover = null, pick = NODES[1].id, drag = null, t = 0, raf = 0, sprout = new Map(), last = 0, W = 0, H = 0;
  const g = () => game();
  /** What a closed knot is waiting for: a short tag, and the long version. */
  const gate = (n) => { if ((n.needs ?? 0) > g().done) return [`${n.needs} hole${n.needs > 1 ? 's' : ''}`, `Opens when ${n.needs} hole${n.needs > 1 ? 's are' : ' is'} restored`]; const j = ALL_REPAIRS.find((q) => q.id === n.repair); return ['Repairs', `Needs building work first: ${j?.name}`]; };
  const stateOf = (n) => nodeState(g(), n);
  const shown = (p) => { const s = stateOf(p.n); return s !== 'bud' ? 2 : p.n.req && stateOf(at.get(p.n.req).n) !== 'bud' ? 1 : 0; };

  function fit(jump) {
    const vis = [...at.values()].filter((p) => shown(p)); let a = 1e9, b = -1e9, d = -1e9, e = 1e9;
    for (const p of vis) { a = Math.min(a, p.x); b = Math.max(b, p.x); e = Math.min(e, p.y); d = Math.max(d, p.y); }
    const w = W - (W > 900 ? 340 : 0), k = Math.min(1.12, Math.max(0.36, Math.min((w - 90) / (b - a + 150), (H - 190) / (d - e + 210))));
    goal = { k, x: (a + b) / 2 + (W > 900 ? 170 : 0) / k, y: (e + d) / 2 + 25 / k }; if (jump) { view = goal; goal = null; }
  }
  const toWorld = (px, py) => [(px - W / 2) / view.k + view.x, (py - H / 2) / view.k + view.y];
  const under = (px, py) => { const [x, y] = toWorld(px, py); let best = null, bd = 40; for (const p of at.values()) { if (shown(p) < 1) continue; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p.n.id; } } return best; };

  function branch(p, q, w0, w1, col) {
    const bend = 0.42, mx = p.x + Math.sin(p.a) * 60 * bend + (q.x - p.x) * 0.3, my = p.y - Math.cos(p.a) * 60 * bend + (q.y - p.y) * 0.3, nx = q.x - Math.sin(q.a) * 40, ny = q.y + Math.cos(q.a) * 40;
    c.strokeStyle = col; c.lineCap = 'round'; let px = p.x, py = p.y;
    for (let i = 1; i <= 10; i++) { const s = i / 10, u = 1 - s, x = u * u * u * p.x + 3 * u * u * s * mx + 3 * u * s * s * nx + s * s * s * q.x, y = u * u * u * p.y + 3 * u * u * s * my + 3 * u * s * s * ny + s * s * s * q.y; c.lineWidth = w0 + (w1 - w0) * s; c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); px = x; py = y; }
  }
  const weight = (id) => 1 + at.get(id).kids.reduce((s, k) => s + weight(k.id), 0);
  const thick = (id) => 4 + Math.sqrt(weight(id)) * 5.2;

  function leafCluster(p, grown, tint, full) {
    const r = makeRng(p.n.id.length * 97 + p.n.id.charCodeAt(0) * 13 + p.n.id.charCodeAt(1)), n = Math.round(26 * grown);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, d = 22 + Math.sqrt(r()) * 50, s = (9 + r() * 10) * Math.max(0.3, Math.min(1, grown * 1.5 - i / 60)), sway = Math.sin(t * 1.4 + i + p.x) * 0.12; const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d * 0.9, k = r();
      c.save(); c.translate(x, y); c.rotate(a + sway + 1.57); c.fillStyle = k < 0.45 ? '#6fa03f' : k < 0.8 ? '#8dbb4e' : '#4f8439'; c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.8, 0, 0, s); c.quadraticCurveTo(-s * 0.8, 0, 0, -s); c.fill(); c.restore();
      if (full && i % 6 === 0) { c.fillStyle = tint; for (let q = 0; q < 5; q++) { c.beginPath(); c.arc(x + Math.cos(q * 1.257 + a) * 4.4, y + Math.sin(q * 1.257 + a) * 4.4, 3.7, 0, 7); c.fill(); } c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }
    }
  }

  function draw(now) {
    raf = requestAnimationFrame(draw); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; t += dt;
    if (goal) { const k = 1 - Math.exp(-7 * dt); view = { x: view.x + (goal.x - view.x) * k, y: view.y + (goal.y - view.y) * k, k: view.k + (goal.k - view.k) * k }; if (Math.abs(goal.k - view.k) < 0.002 && Math.hypot(goal.x - view.x, goal.y - view.y) < 1) goal = null; }
    const dpr = Math.min(devicePixelRatio, 2); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const life = Object.values(g().owned).reduce((a, b) => a + b, 0) / NODES.reduce((a, n) => a + n.ranks, 0);
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#7fb7d8'); sky.addColorStop(0.62, '#c4e0e6'); sky.addColorStop(1, '#e4eed8'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.translate(W / 2, H / 2); c.scale(view.k, view.k); c.translate(-view.x, -view.y);
    c.fillStyle = '#d3e8ee'; for (const [x, y, s] of [[-900, -760, 1], [620, -880, 1.3], [1050, -430, 0.8], [-1250, -330, 1.1]]) { for (const [a, b, r] of [[0, 0, 60], [62, 12, 46], [-64, 14, 42], [22, -30, 44]]) { c.beginPath(); c.arc(x + a * s + Math.sin(t * 0.05) * 40, y + b * s, r * s, 0, 7); c.fill(); } }
    c.fillStyle = '#a9c77a'; c.beginPath(); c.ellipse(-700, 560, 1500, 360, 0, 0, 7); c.fill(); c.fillStyle = '#97ba69'; c.beginPath(); c.ellipse(900, 600, 1500, 380, 0, 0, 7); c.fill(); c.fillStyle = '#7fa851'; c.beginPath(); c.ellipse(0, 700, 2600, 470, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(40,60,30,.2)'; c.beginPath(); c.ellipse(30, 268, 260, 30, 0, 0, 7); c.fill();
    // Trunk
    const bark = '#6d5140', dark = '#57402f'; c.fillStyle = bark; c.beginPath(); c.moveTo(-105, 275); c.bezierCurveTo(-52, 215, -52, 110, -40, -30); c.lineTo(40, -30); c.bezierCurveTo(50, 110, 56, 215, 118, 278); c.bezierCurveTo(50, 256, -40, 256, -105, 275); c.fill();
    c.strokeStyle = dark; c.lineWidth = 4; for (const [x, a] of [[-22, -8], [4, 6], [26, 12]]) { c.beginPath(); c.moveTo(x, 235); c.bezierCurveTo(x + a, 160, x - a, 90, x * 0.7, 20); c.stroke(); }
    const list = [...at.values()];
    for (const p of list) for (const k of p.kids) { const q = at.get(k.id), bare = !g().owned[k.id]; branch(p, q, p.depth ? thick(p.n.id) * 0.8 : thick(k.id) * 1.25, thick(k.id) * 0.62, shown(q) ? bark : '#85705e'); if (!shown(q)) continue; if (!bare) branch(p, q, 2.4, 1.6, 'rgba(255,240,205,.28)'); }
    for (const p of list) { const own = g().owned[p.n.id] ?? 0; if (!own) continue; const target = 0.45 + 0.55 * own / p.n.ranks, cur = sprout.get(p.n.id) ?? 0, v = cur + (target - cur) * (1 - Math.exp(-4 * dt)); sprout.set(p.n.id, v); leafCluster(p, v, LIMB_TINT[p.n.limb], own >= p.n.ranks); }
    for (const p of list) knot(p);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (life < 0.02) { c.fillStyle = 'rgba(29,59,47,.8)'; }
  }
  function knot(p) {
    const vis = shown(p); if (!vis) { c.fillStyle = '#85705e'; c.beginPath(); c.arc(p.x, p.y, 6, 0, 7); c.fill(); return; }
    const s = stateOf(p.n), own = g().owned[p.n.id] ?? 0, sel = p.n.id === pick, hot = p.n.id === hover;
    if (vis === 1) { c.fillStyle = '#7d8f4a'; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.beginPath(); c.ellipse(0, -5, 9, 15, 0, 0, 7); c.fill(); c.fillStyle = LIMB_TINT[p.n.limb]; c.beginPath(); c.ellipse(0, -13, 5.500, 8, 0, 0, 7); c.fill(); c.restore(); if (sel || hot) ring(p, 24, '#fff', 3); return; }
    const pulse = s === 'ready' ? Math.sin(t * 3.4) * 1.6 : 0, r = (p.n.big ? 35 : 29) + pulse + (hot || sel ? 3 : 0);
    c.fillStyle = 'rgba(30,40,25,.28)'; c.beginPath(); c.arc(p.x + 2, p.y + 5, r, 0, 7); c.fill();
    c.fillStyle = s === 'full' ? LIMB_TINT[p.n.limb] : s === 'ready' ? '#fffdf2' : s === 'poor' ? '#dfe3d2' : '#a9ad9d'; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
    ring(p, r, s === 'ready' ? '#c8402f' : s === 'full' ? '#fff6d8' : own ? LIMB_TINT[p.n.limb] : '#8c917c', s === 'ready' ? 4.5 : 3.5);
    if (p.n.ranks > 1) for (let i = 0; i < p.n.ranks; i++) { const a = Math.PI / 2 + (i - (p.n.ranks - 1) / 2) * -0.34; c.fillStyle = i < own ? '#24513a' : 'rgba(60,70,50,.3)'; c.beginPath(); c.arc(p.x + Math.cos(a) * (r - 7), p.y + Math.sin(a) * (r - 7), 3, 0, 7); c.fill(); }
    c.save(); c.translate(p.x - 14.4, p.y - (p.n.ranks > 1 ? 18 : 14.4)); c.scale(1.2, 1.2); c.strokeStyle = s === 'gated' ? '#5d6153' : s === 'poor' ? '#6d7563' : s === 'full' ? '#20301f' : '#24513a'; c.lineWidth = 1.8; c.lineCap = c.lineJoin = 'round'; c.stroke(path2d(p.n.icon)); c.restore();
    if (s === 'gated') tag(p, gate(p.n)[0], '#4c5548', '#eef1e4', r); else if (s !== 'full') tag(p, money(cost(p.n, own)), s === 'ready' ? '#c8402f' : '#6c7562', '#fffdf2', r);
    if (sel || hot) { ring(p, r + 6, '#ffffff', 3); }
  }
  const ring = (p, r, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.stroke(); };
  function tag(p, text, bg, fg, r) { c.font = '700 15px "Familjen Grotesk Variable", sans-serif'; const w = c.measureText(text).width + 14; c.fillStyle = bg; c.beginPath(); c.roundRect(p.x - w / 2, p.y + r - 4, w, 21, 5); c.fill(); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, p.x, p.y + r + 7.500); }

  function panel() {
    const n = at.get(hover ?? pick)?.n; purse.textContent = `${money(g().cash)} to spend${shop() > 0 ? `. You are ${Math.round(shop())} m from the ${g().stats.shopRange ? 'nearest oak' : 'oak'}, so this is only looking.` : ''}`; if (!n) return;
    const s = stateOf(n), own = g().owned[n.id] ?? 0, vis = shown(at.get(n.id));
    if (vis < 2) { side.innerHTML = `<p class="limb">${LIMBS[n.limb]}</p><h3>A closed bud</h3><p class="fx">Buy ${at.get(n.req).n.name.replace(/^./, (x) => x)} to open it.</p>`; return; }
    const price = cost(n, own), can = s === 'ready', near = shop() <= 0;
    side.innerHTML = `<p class="limb">${n.limb === 'trunk' ? 'Where it began' : LIMBS[n.limb]}${n.ranks > 1 ? `, level ${own} of ${n.ranks}` : ''}</p><h3>${svg(n.icon, 34)}<span>${n.name}</span></h3><p class="joke">${n.joke}</p>
      <dl>${own || s === 'full' ? `<dt>Now</dt><dd>${n.show(own)}</dd>` : `<dt>Now</dt><dd>${n.show(0)}</dd>`}${s === 'full' ? '' : `<dt>Next</dt><dd class="next">${n.show(own + 1)}</dd>`}</dl>
      ${s === 'full' ? '<p class="done">All yours</p>' : s === 'gated' ? `<p class="done wait">${gate(n)[1]}</p>` : `<button type="button" class="buy" ${can && near ? '' : 'disabled'}>${can ? (near ? `Buy for ${money(price)}` : `${money(price)}. Buy it at the oak`) : `${money(price - g().cash)} short of ${money(price)}`}</button>`}`;
    side.querySelector('.buy')?.addEventListener('click', () => purchase(n.id));
  }
  function purchase(id) {
    const n = at.get(id)?.n; if (!n) return; pick = id; if (shop() > 0) { if (stateOf(n) === 'ready') sound('no'); panel(); return; }
    if (stateOf(n) === 'ready' && onBuy(id)) { sprout.set(id, (sprout.get(id) ?? 0) * 0.6); fit(); } else if (stateOf(n) !== 'full') sound('no'); panel();
  }
  const pos = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.addEventListener('pointerdown', (e) => { drag = { p: pos(e), v: { ...view }, moved: false }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { const [x, y] = pos(e); if (drag) { const dx = x - drag.p[0], dy = y - drag.p[1]; if (Math.hypot(dx, dy) > 5) drag.moved = true; if (drag.moved) { goal = null; view.x = drag.v.x - dx / view.k; view.y = drag.v.y - dy / view.k; } return; } const h = under(x, y); if (h !== hover) { hover = h; if (h) { pick = h; sound('hover'); } cv.style.cursor = h ? 'pointer' : 'grab'; panel(); } });
  cv.addEventListener('pointerup', (e) => { const d = drag; drag = null; if (d && !d.moved) { const h = under(...pos(e)); if (h) purchase(h); } });
  cv.addEventListener('pointerleave', () => { hover = null; panel(); });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); goal = null; const [x, y] = pos(e), [a, b] = toWorld(x, y); view.k = Math.min(1.7, Math.max(0.3, view.k * Math.exp(-e.deltaY * 0.0012))); const [c2, d2] = toWorld(x, y); view.x += a - c2; view.y += b - d2; }, { passive: false });
  el.querySelector('.back').addEventListener('click', () => onClose());
  const size = () => { W = el.clientWidth; H = el.clientHeight; const d = Math.min(devicePixelRatio, 2); cv.width = W * d; cv.height = H * d; };
  addEventListener('resize', () => { if (!el.hidden) { size(); fit(true); } });
  return {
    el, get open() { return !el.hidden; },
    affordable: () => NODES.filter((n) => stateOf(n) === 'ready').length,
    show() { el.hidden = false; size(); hover = null; const ready = [...at.values()].filter((p) => stateOf(p.n) === 'ready'); if (ready.length && stateOf(at.get(pick).n) !== 'ready') pick = ready[0].n.id; fit(true); panel(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); el.focus({ preventScroll: true }); },
    hide() { el.hidden = true; cancelAnimationFrame(raf); },
    key(k) {
      const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k]; hover = null;
      if (k === 'Enter') { purchase(pick); return true; } if (!d) return false;
      const p = at.get(pick); let best = null, bd = 1e9; for (const q of at.values()) { if (q === p || !shown(q)) continue; const dx = q.x - p.x, dy = q.y - p.y, f = dx * d[0] + dy * d[1], o = Math.abs(dx * d[1] - dy * d[0]); if (f < 10 || o > f * 1.7) continue; const s = f + o * 1.6; if (s < bd) { bd = s; best = q; } }
      if (best) { pick = best.n.id; sound('hover'); const m = [(best.x - view.x) * view.k, (best.y - view.y) * view.k]; if (Math.abs(m[0]) > W * 0.32 || Math.abs(m[1]) > H * 0.36) goal = { k: view.k, x: best.x + (W > 900 ? 150 / view.k : 0), y: best.y }; panel(); } return true;
    },
  };
}
