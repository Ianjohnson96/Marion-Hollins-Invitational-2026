import { NODES, LIMBS } from '../data/tree.js';
import { ALL_REPAIRS } from '../data/club.js';
import { GRAFTS, GRAFT_AT } from '../data/grafts.js';
import { cost, graftOpen, limbLevels, nodeState } from '../sim/upgrades.js';
import { createArt } from './treeart.js';
import { path2d, svg } from './icons.js';
import { money } from './format.js';
import { makeRng } from '../sim/rng.js';

/**
 * The upgrade tree is an actual tree. Buying things puts its leaves back.
 * Limbs fan out from the trunk; every upgrade is a knot on a branch.
 */
const LIMB_TINT = { trunk: '#d9b45a', mowing: '#7fb241', leaves: '#e2902f', clearing: '#c4504a', hauling: '#b98a4a', staff: '#4d97c9', carts: '#8f7fd0', club: '#e6b727' };
const ORDER = ['clearing', 'leaves', 'mowing', 'club', 'carts', 'hauling', 'staff'];

/** A point along the branch from one knot to the next. */
function curve(p, q, s) {
  const bend = 0.42, u = 1 - s, mx = p.x + Math.sin(p.a) * 60 * bend + (q.x - p.x) * 0.3, my = p.y - Math.cos(p.a) * 60 * bend + (q.y - p.y) * 0.3, nx = q.x - Math.sin(q.a) * 40, ny = q.y + Math.cos(q.a) * 40;
  return [u * u * u * p.x + 3 * u * u * s * mx + 3 * u * s * s * nx + s * s * s * q.x, u * u * u * p.y + 3 * u * u * s * my + 3 * u * s * s * ny + s * s * s * q.y];
}

function layout() {
  const kids = new Map(NODES.map((n) => [n.id, []]));
  for (const n of NODES) if (n.req) kids.get(n.req).push(n);
  kids.get('root').sort((a, b) => ORDER.indexOf(a.limb) - ORDER.indexOf(b.limb));
  const size = (n) => Math.max(1, kids.get(n.id).reduce((a, k) => a + size(k), 0));
  const at = new Map(), rng = makeRng(12), total = size(NODES[0]), SPREAD = 3.92;
  const walk = (n, from, depth) => {
    const w = size(n), a = (from + w / 2) / total * SPREAD - SPREAD / 2, r = depth ? 128 + depth * 124 + (rng() - 0.5) * 26 : 0;
    at.set(n.id, { n, x: Math.sin(a) * r * 1.3, y: -Math.cos(a) * r - (depth ? 60 : 0), a, depth, kids: kids.get(n.id) });
    let f = from; for (const k of kids.get(n.id)) { walk(k, f, depth + 1); f += size(k); }
  };
  walk(NODES[0], 0, 0);
  // Nudge knots apart so none overlap.
  const P = [...at.values()];
  for (let i = 0; i < 220; i++) for (const p of P) for (const q of P) {
    if (p === q || p.depth === 0) continue; const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1; if (d < 106) { p.x += dx / d * (106 - d) * 0.25; p.y += dy / d * (106 - d) * 0.25; }
  }
  return at;
}

const LEVELS = Object.fromEntries(Object.keys(LIMBS).map((l) => [l, NODES.reduce((a, n) => a + (n.limb === l ? n.ranks : 0), 0)]));

export function createTree(root, { game, shop, onBuy, onGraft, onClose, sound, calm = () => false }) {
  const at = layout(), el = document.createElement('section'), art = createArt(LIMB_TINT);
  el.className = 'tree'; el.tabIndex = -1; el.hidden = true; el.setAttribute('aria-label', 'Upgrade tree');
  el.innerHTML = `<canvas></canvas><header><h2>The upgrade tree</h2><p class="purse"></p><p class="help">Drag to look around, scroll to zoom.</p></header><aside aria-live="polite"></aside><footer><button class="back" type="button">Back to work <kbd>Tab</kbd></button><nav aria-label="Limbs of the tree"></nav></footer>`;
  root.append(el);
  const cv = el.querySelector('canvas'), c = cv.getContext('2d'), side = el.querySelector('aside'), purse = el.querySelector('.purse'), nav = el.querySelector('nav');
  // One splice on each limb, half way to its first knot
  const splices = new Map(ORDER.map((limb, i) => { const p = [...at.values()].find((q) => q.n.limb === limb && q.depth === 1), o = at.get('root'), [x, y] = curve(o, p, i % 2 ? 0.44 : 0.72); return [`graft:${limb}`, { limb, x, y, a: p.a }]; }));
  let view = { x: 0, y: -300, k: 0.8 }, goal = null, hover = null, pick = NODES[1].id, drag = null, t = 0, raf = 0, sprout = new Map(), last = 0, W = 0, H = 0, focus = null, bits = [], navKey = '';
  const g = () => game();
  /** What a closed knot is waiting for: a short tag, and the long version. */
  const gate = (n) => { if ((n.needs ?? 0) > g().done) return [`${n.needs} hole${n.needs > 1 ? 's' : ''}`, `Opens when ${n.needs} hole${n.needs > 1 ? 's are' : ' is'} restored`]; const j = ALL_REPAIRS.find((q) => q.id === n.repair); return ['Repairs', `Needs building work first: ${j?.name}`]; };
  const stateOf = (n) => nodeState(g(), n);
  const shown = (p) => { const s = stateOf(p.n); return s !== 'bud' ? 2 : p.n.req && stateOf(at.get(p.n.req).n) !== 'bud' ? 1 : 0; };

  const spliceState = (limb) => (limbLevels(g(), limb) ? graftOpen(g(), limb) ? (g().grafts[limb] ? 'full' : 'ready') : 'gated' : 'bud');
  const spot = (id) => at.get(id) ?? splices.get(id);
  /** Every place the pointer or the arrow keys can land. */
  const spots = () => [...[...at.values()].filter((p) => shown(p)).map((p) => ({ id: p.n.id, x: p.x, y: p.y })), ...[...splices].filter(([, q]) => spliceState(q.limb) !== 'bud').map(([id, q]) => ({ id, x: q.x, y: q.y }))];

  /** Frame one limb, or the whole tree. The numbers stay readable whichever it is. */
  function fit(jump) {
    const all = [...at.values()].filter((p) => shown(p)), wide = W > 900, w = W - (wide ? 350 : 0), box = (list, low) => {
      let a = 1e9, b = -1e9, d = -1e9, e = 1e9; for (const p of list) { a = Math.min(a, p.x); b = Math.max(b, p.x); e = Math.min(e, p.y); d = Math.max(d, p.y); }
      const k = Math.min(1.12, Math.max(low, Math.min((w - 90) / (b - a + 170), (H - 210) / (d - e + 150)))); return { k, x: (a + b) / 2 + (wide ? 175 : 0) / k, y: (e + d) / 2 + 34 / k };
    };
    if (focus === null) { const whole = box(all, 0.3); if (whole.k > 0.62) focus = 'all'; else { const p = spot(pick); focus = p.n?.limb ?? p.limb; if (!LIMBS[focus]) focus = 'mowing'; } }
    goal = focus === 'all' ? box(all, 0.3) : box([...all.filter((p) => p.n.limb === focus), splices.get(`graft:${focus}`)], 0.6); if (jump) { view = goal; goal = null; }
  }
  function tabs() {
    const ready = {}; for (const n of NODES) if (stateOf(n) === 'ready') ready[n.limb] = (ready[n.limb] ?? 0) + 1;
    const rows = Object.keys(LIMBS).map((l) => [l, limbLevels(g(), l), ready[l] ?? 0, graftOpen(g(), l) && !g().grafts[l]]), key = JSON.stringify([rows, focus]); if (key === navKey) return; navKey = key;
    nav.innerHTML = `<button type="button" data-l="all" aria-pressed="${focus === 'all'}"><b>Whole tree</b></button>${rows.map(([l, own, n, cut]) => `<button type="button" data-l="${l}" aria-pressed="${focus === l}" style="--tint:${LIMB_TINT[l]};--full:${Math.round(own / LEVELS[l] * 100)}%"><b>${LIMBS[l]}</b><i>${cut ? 'Graft ready' : `${own} of ${LEVELS[l]}`}</i>${n ? `<em aria-label="${n} you can afford">${n}</em>` : ''}</button>`).join('')}`;
  }
  nav.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; focus = b.dataset.l; sound('hover'); if (focus !== 'all') { const p = spot(pick); if ((p.n?.limb ?? p.limb) !== focus) pick = best(focus) ?? pick; } hover = null; fit(); tabs(); panel(); el.focus({ preventScroll: true }); });
  /** The upgrade most worth looking at: the dearest you can afford, or else the cheapest you cannot. */
  function best(limb) {
    if (!limb && !g().owned.blade) return 'blade';
    if (limb ? graftOpen(g(), limb) && !g().grafts[limb] : false) return `graft:${limb}`;
    const list = NODES.filter((n) => (!limb || n.limb === limb) && !n.cosmetic), price = (n) => cost(n, g().owned[n.id] ?? 0), up = list.filter((n) => stateOf(n) === 'ready').sort((a, b) => price(b) - price(a)), next = list.filter((n) => stateOf(n) === 'poor').sort((a, b) => price(a) - price(b));
    return (up[0] ?? next[0] ?? list.find((n) => stateOf(n) !== 'bud'))?.id;
  }
  const toWorld = (px, py) => [(px - W / 2) / view.k + view.x, (py - H / 2) / view.k + view.y];
  const under = (px, py) => { const [x, y] = toWorld(px, py); let hit = null, bd = 44; for (const p of spots()) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; hit = p.id; } } return hit; };

  const weight = (id) => 1 + at.get(id).kids.reduce((s, k) => s + weight(k.id), 0);
  const thick = (id) => 4 + Math.sqrt(weight(id)) * 5.2;
  /** A tapering branch as one outline, worked out once: the shape never changes, only what grows on it. */
  const limbs = []; for (const p of at.values()) for (const k of p.kids) {
    const q = at.get(k.id), w0 = (p.depth ? thick(p.n.id) * 0.8 : thick(k.id) * 1.3) / 2, w1 = thick(k.id) * 0.31, L = [], R = [], hi = new Path2D(), N = 14;
    for (let i = 0; i <= N; i++) { const [x, y] = curve(p, q, i / N), [x2, y2] = curve(p, q, Math.min(1, i / N + 0.02)), [x1, y1] = curve(p, q, Math.max(0, i / N - 0.02)), l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l, ny = (x2 - x1) / l, w = w0 + (w1 - w0) * i / N; L.push([x + nx * w, y + ny * w]); R.unshift([x - nx * w, y - ny * w]); const f = nx * -0.6 + ny * -0.8 > 0 ? 1 : -1; hi[i ? 'lineTo' : 'moveTo'](x + nx * w * 0.5 * f, y + ny * w * 0.5 * f); }
    const body = new Path2D(); [...L, ...R].forEach(([x, y], i) => body[i ? 'lineTo' : 'moveTo'](x, y)); body.closePath(); body.arc(q.x, q.y, w1, 0, 7); limbs.push({ p, q, body, hi, w: w1 });
  }
  // Where tufts sit round a knot and along the branch leading to it
  const seat = new Map(limbs.map(({ p, q }) => { const r = makeRng(q.n.id.length * 97 + q.n.id.charCodeAt(0) * 13 + q.n.id.charCodeAt(1)), mk = (x, y, s, from) => ({ x, y, s, from, turn: r() * 6.28, i: Math.floor(r() * 6) }), out = [mk(q.x + (r() - 0.5) * 30, q.y - 16, 148, 0)]; for (let i = 0; i < 4; i++) { const a = r() * 6.28; out.push(mk(q.x + Math.cos(a) * 50, q.y + Math.sin(a) * 42, 86 + r() * 38, 0.2 + i * 0.2)); } if (p.depth) { const [x, y] = curve(p, q, 0.5); out.push(mk(x, y - 8, 84, 0.4)); } return [q.n.id, out]; }));

  function draw(now) {
    raf = requestAnimationFrame(draw); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; t += calm() ? 0 : dt;
    if (goal) { const k = 1 - Math.exp(-7 * dt); view = { x: view.x + (goal.x - view.x) * k, y: view.y + (goal.y - view.y) * k, k: view.k + (goal.k - view.k) * k }; if (Math.abs(goal.k - view.k) < 0.002 && Math.hypot(goal.x - view.x, goal.y - view.y) < 1) goal = null; }
    const dpr = Math.min(devicePixelRatio, 2); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const owned = g().owned, life = Object.values(owned).reduce((a, b) => a + b, 0) / NODES.reduce((a, n) => a + n.ranks, 0);
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#5f9fce'); sky.addColorStop(0.6, '#b9dbe6'); sky.addColorStop(1, '#eaf0d6'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.translate(W / 2, H / 2); c.scale(view.k, view.k); c.translate(-view.x, -view.y); art.scene(c, t, life);
    const [vx0, vy0] = toWorld(-110, -110), [vx1, vy1] = toWorld(W + 110, H + 110), seen = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
    for (const p of at.values()) { const own = owned[p.n.id] ?? 0, target = own ? 0.4 + 0.6 * own / p.n.ranks : 0, cur = sprout.get(p.n.id) ?? 0; sprout.set(p.n.id, cur + (target - cur) * (1 - Math.exp(-4 * dt))); }
    const leaves = (set, lift, size, front) => { for (const { q } of limbs) { const v = sprout.get(q.n.id); if (v < 0.03 || !seen(q.x, q.y)) continue; seat.get(q.n.id).forEach((l, i) => { if (front && i === 0) return; const grown = Math.min(1, Math.max(0, (v - l.from) * 2.2 + 0.25)); if (v <= l.from) return; art.stamp(c, set[l.i % set.length], l.x + lift * 0.6, l.y + lift, l.s * size * grown, l.turn * 0.15 + Math.sin(t * 0.9 + l.x * 0.01 + i) * 0.045); }); } };
    leaves(art.back, 14, 1.35, false);
    art.trunk(c);
    for (const l of limbs) { if (shown(l.q)) continue; c.fillStyle = '#8b7764'; c.fill(l.body); }
    for (const l of limbs) { if (!shown(l.q)) continue; c.fillStyle = '#5a4231'; c.fill(l.body); c.strokeStyle = owned[l.q.n.id] ? 'rgba(206,160,112,.62)' : 'rgba(178,140,104,.4)'; c.lineWidth = Math.max(2, l.w * 0.55); c.lineCap = 'round'; c.stroke(l.hi); }
    leaves(art.front, 0, 1, true);
    for (const { q } of limbs) if ((owned[q.n.id] ?? 0) >= q.n.ranks && seen(q.x, q.y)) seat.get(q.n.id).forEach((l, i) => { if (i % 2 === 0) art.stamp(c, art.flowers[q.n.limb], l.x + (l.x - q.x) * 0.5, l.y + (l.y - q.y) * 0.4 - (i ? 0 : 38), 30, l.turn); });
    for (const [id, q] of splices) splice(id, q);
    for (const p of at.values()) if (seen(p.x, p.y)) knot(p);
    // Whatever a purchase shook loose
    bits = bits.filter((b) => (b.life -= dt) > 0); for (const b of bits) { b.vy += 260 * dt; b.vx *= 1 - 1.4 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; c.save(); c.globalAlpha = Math.min(1, b.life * 1.6); c.translate(b.x, b.y); c.rotate(b.r); c.fillStyle = b.col; c.beginPath(); c.ellipse(0, 0, 4.500, 9, 0, 0, 7); c.fill(); c.restore(); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function shed(p, tint) { if (calm()) return; for (let i = 0; i < 22; i++) { const a = Math.random() * 6.283, v = 90 + Math.random() * 190; bits.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: a, vr: (Math.random() - 0.5) * 9, life: 0.8 + Math.random() * 0.6, col: [tint, '#8dbb4e', '#5a953d', '#ffcf3c'][i % 4] }); } }
  /** Twine and a label where a limb can take a graft. */
  function splice(id, q) {
    const s = spliceState(q.limb), sel = pick === id || hover === id; if (s === 'bud') return; const cut = GRAFTS[q.limb].find((x) => x.id === g().grafts[q.limb]), r = 24 + (s === 'ready' ? Math.sin(t * 3.4) * 1.6 : 0) + (sel ? 3 : 0);
    c.save(); c.translate(q.x, q.y); c.save(); c.rotate(q.a); c.lineCap = 'round'; for (let i = -3; i <= 3; i++) { c.strokeStyle = i % 2 ? '#e2cf9c' : '#c8b079'; c.lineWidth = 5; c.beginPath(); c.moveTo(-18, i * 9 + 3); c.lineTo(18, i * 9 - 3); c.stroke(); } c.restore();
    c.rotate(Math.PI / 4); c.fillStyle = 'rgba(30,40,25,.3)'; c.beginPath(); c.roundRect(-r * 0.8 + 3, -r * 0.8 + 3, r * 1.6, r * 1.6, 7); c.fill(); c.fillStyle = s === 'full' ? LIMB_TINT[q.limb] : s === 'ready' ? '#fffdf2' : '#c3c5b4'; c.strokeStyle = s === 'ready' ? '#c8402f' : s === 'full' ? '#fff6d8' : '#7e8371'; c.lineWidth = 4; c.beginPath(); c.roundRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6, 7); c.fill(); c.stroke(); c.restore();
    drawIcon(cut?.icon ?? 'sprout', q.x, q.y, s === 'gated' ? '#5d6153' : '#20301f', 1.1); if (sel) { c.save(); c.translate(q.x, q.y); c.rotate(Math.PI / 4); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.roundRect(-r * 1.02, -r * 1.02, r * 2.04, r * 2.04, 9); c.stroke(); c.restore(); }
    if (s !== 'full') tag(q, s === 'ready' ? 'Choose' : `${limbLevels(g(), q.limb)} of ${GRAFT_AT}`, s === 'ready' ? '#c8402f' : '#4c5548', '#fffdf2', r + 6);
  }
  const drawIcon = (name, x, y, col, k = 1.2) => { c.save(); c.translate(x - 12 * k, y - 12 * k); c.scale(k, k); c.strokeStyle = col; c.lineWidth = 1.8; c.lineCap = c.lineJoin = 'round'; c.stroke(path2d(name)); c.restore(); };
  function knot(p) {
    const vis = shown(p); if (!vis) { c.fillStyle = '#85705e'; c.beginPath(); c.arc(p.x, p.y, 6, 0, 7); c.fill(); return; }
    const s = stateOf(p.n), own = g().owned[p.n.id] ?? 0, sel = p.n.id === pick, hot = p.n.id === hover;
    if (vis === 1) { c.fillStyle = '#7d8f4a'; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.beginPath(); c.ellipse(0, -5, 9, 15, 0, 0, 7); c.fill(); c.fillStyle = LIMB_TINT[p.n.limb]; c.beginPath(); c.ellipse(0, -13, 5.500, 8, 0, 0, 7); c.fill(); c.restore(); if (sel || hot) ring(p, 24, '#fff', 3); return; }
    const pulse = s === 'ready' ? Math.sin(t * 3.4) * 1.6 : 0, r = (p.n.big ? 35 : 29) + pulse + (hot || sel ? 3 : 0);
    c.fillStyle = 'rgba(30,40,25,.28)'; c.beginPath(); c.arc(p.x + 2, p.y + 5, r, 0, 7); c.fill();
    c.fillStyle = s === 'full' ? LIMB_TINT[p.n.limb] : s === 'ready' ? '#fffdf2' : s === 'poor' ? '#dfe3d2' : '#a9ad9d'; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
    ring(p, r, s === 'ready' ? '#ffc21f' : s === 'full' ? '#fff6d8' : own ? LIMB_TINT[p.n.limb] : '#8c917c', s === 'ready' ? 4.5 : 3.5);
    if (p.n.ranks > 1) for (let i = 0; i < p.n.ranks; i++) { const a = Math.PI / 2 + (i - (p.n.ranks - 1) / 2) * -0.34; c.fillStyle = i < own ? '#24513a' : 'rgba(60,70,50,.3)'; c.beginPath(); c.arc(p.x + Math.cos(a) * (r - 7), p.y + Math.sin(a) * (r - 7), 3, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, r - 5, 3.5, 5.3); c.stroke();
    drawIcon(p.n.icon, p.x, p.y - (p.n.ranks > 1 ? 3.6 : 0), s === 'gated' ? '#5d6153' : s === 'poor' ? '#6d7563' : s === 'full' ? '#20301f' : '#24513a', p.n.big ? 1.4 : 1.2);
    if (sel || hot) { ring(p, r + 6, '#ffffff', 3); }
    if (s === 'gated') tag(p, gate(p.n)[0], '#4c5548', '#eef1e4', r); else if (s !== 'full') tag(p, money(cost(p.n, own)), s === 'ready' ? '#1c3d30' : '#6c7562', s === 'ready' ? '#ffd75e' : '#fffdf2', r);
  }
  const ring = (p, r, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.stroke(); };
  /** Prices are never drawn too small to read, however far out you are. */
  function tag(p, text, bg, fg, r) { const f = Math.max(1, 0.82 / view.k); c.font = `700 ${15 * f}px "Familjen Grotesk Variable", sans-serif`; const w = c.measureText(text).width + 13 * f; c.fillStyle = bg; c.beginPath(); c.roundRect(p.x - w / 2, p.y + r - 4, w, 21 * f, 5 * f); c.fill(); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, p.x, p.y + r - 4 + 11.500 * f); }

  function panel() {
    const id = hover ?? pick, n = at.get(id)?.n; purse.textContent = `${money(g().cash)} to spend${shop() > 0 ? `. You are ${Math.round(shop())} m from the ${g().stats.shopRange ? 'nearest oak' : 'oak'}, so this is only looking.` : ''}`; tabs();
    if (splices.has(id)) return graftPanel(splices.get(id).limb); if (!n) return;
    const s = stateOf(n), own = g().owned[n.id] ?? 0, vis = shown(at.get(n.id));
    if (vis < 2) { side.innerHTML = `<p class="limb">${LIMBS[n.limb]}</p><h3>${svg('sprout', 34)}<span>A closed bud</span></h3><p class="fx">Buy ${at.get(n.req).n.name} to open it.</p>`; return; }
    const price = cost(n, own), can = s === 'ready', near = shop() <= 0, kids = at.get(n.id).kids; let all = 0; for (let i = own; i < n.ranks; i++) all += cost(n, i);
    side.innerHTML = `<p class="limb">${n.limb === 'trunk' ? 'Where it began' : LIMBS[n.limb]}${n.ranks > 1 ? `, level ${own} of ${n.ranks}` : ''}</p><h3>${svg(n.icon, 34)}<span>${n.name}</span></h3><p class="joke">${n.joke}</p>
      <dl><dt>Now</dt><dd>${n.show(own)}</dd>${s === 'full' ? '' : `<dt>Next</dt><dd class="next">${n.show(own + 1)}</dd>`}${!own && kids.length ? `<dt>Opens</dt><dd>${kids.map((k) => k.name).join(', ')}</dd>` : ''}</dl>
      ${s === 'full' ? '<p class="done">All yours</p>' : s === 'gated' ? `<p class="done wait">${gate(n)[1]}</p>` : `${can ? '' : `<div class="saving"><i style="width:${Math.min(100, g().cash / price * 100).toFixed(1)}%"></i></div>`}<button type="button" class="buy" ${can && near ? '' : 'disabled'}>${can ? (near ? `Buy for ${money(price)}` : `${money(price)}. Buy it at the oak`) : `${money(price - g().cash)} short of ${money(price)}`}</button>${can && near && n.ranks - own > 1 && all <= g().cash ? `<button type="button" class="buyall">All ${n.ranks - own} levels for ${money(all)}</button>` : ''}`}`;
    side.querySelector('.buy')?.addEventListener('click', () => purchase(n.id)); side.querySelector('.buyall')?.addEventListener('click', () => { for (let i = own; i < n.ranks; i++) purchase(n.id); });
  }
  function graftPanel(limb) {
    const own = g().grafts[limb], open = graftOpen(g(), limb), near = shop() <= 0, have = limbLevels(g(), limb);
    side.innerHTML = `<p class="limb">${LIMBS[limb]}, graft</p><h3>${svg('sprout', 34)}<span>${open ? 'Pick one of two' : 'Room for a graft'}</span></h3><p class="joke">${open ? 'Free, and you can swap whenever you are at the oak.' : `Opens at ${GRAFT_AT} levels on this limb. You have ${have}.`}</p>
      ${GRAFTS[limb].map((q) => `<div class="cut${own === q.id ? ' on' : ''}"><h4>${svg(q.icon, 24)}<span>${q.name}</span></h4><p class="next">${q.text}</p><p>${q.joke}</p>${own === q.id ? '<p class="done">Growing nicely</p>' : open ? `<button type="button" data-g="${q.id}" ${near ? '' : 'disabled'}>${near ? own ? 'Swap to this' : 'Graft this on' : 'Do it at the oak'}</button>` : ''}</div>`).join('')}`;
    for (const b of side.querySelectorAll('[data-g]')) b.addEventListener('click', () => { if (onGraft(limb, b.dataset.g)) { shed(splices.get(`graft:${limb}`), LIMB_TINT[limb]); panel(); el.focus({ preventScroll: true }); } else sound('no'); });
  }
  function purchase(id) {
    pick = id; if (splices.has(id)) { panel(); return; } const n = at.get(id)?.n; if (!n) return; if (shop() > 0) { if (stateOf(n) === 'ready') sound('no'); panel(); return; }
    const zoomed = focus !== 'all'; if (stateOf(n) === 'ready' && onBuy(id)) { shed(at.get(id), LIMB_TINT[n.limb]); sprout.set(id, (sprout.get(id) ?? 0) * 0.6); if (zoomed && LIMBS[n.limb]) focus = n.limb; if (!zoomed) focus = null; fit(); } else if (stateOf(n) !== 'full') sound('no'); panel();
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
    affordable: () => NODES.filter((n) => stateOf(n) === 'ready').length + Object.keys(GRAFTS).filter((l) => graftOpen(g(), l) && !g().grafts[l]).length,
    show() { el.hidden = false; size(); hover = null; focus = null; bits = []; const cut = Object.keys(GRAFTS).find((l) => graftOpen(g(), l) && !g().grafts[l]); pick = cut ? `graft:${cut}` : best() ?? pick; fit(true); panel(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); el.focus({ preventScroll: true }); },
    hide() { el.hidden = true; cancelAnimationFrame(raf); },
    key(k) {
      const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k]; hover = null;
      if (k === 'Enter') { purchase(pick); return true; } if (!d) return false;
      const p = spot(pick); let next = null, bd = 1e9; for (const q of spots()) { if (q.id === pick) continue; const dx = q.x - p.x, dy = q.y - p.y, f = dx * d[0] + dy * d[1], o = Math.abs(dx * d[1] - dy * d[0]); if (f < 10 || o > f * 1.7) continue; const s = f + o * 1.6; if (s < bd) { bd = s; next = q; } }
      if (next) { pick = next.id; sound('hover'); const m = [(next.x - view.x) * view.k, (next.y - view.y) * view.k]; if (Math.abs(m[0]) > W * 0.32 || Math.abs(m[1]) > H * 0.36) goal = { k: view.k, x: next.x + (W > 900 ? 150 / view.k : 0), y: next.y }; panel(); } return true;
    },
  };
}
