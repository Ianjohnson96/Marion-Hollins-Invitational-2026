import { besideCards } from './bubbles.js';
import { TOY, byId } from '../sim/upgrades.js';
import { doneAt, jobName } from '../sim/hole.js';
import { toolsOwned } from '../sim/game.js';
import { CARRY, look } from '../data/ladders.js';
import { ODD } from '../data/oddjobs.js';
import { BAGS, bagSvg } from './bags.js';
import { svg } from './icons.js';
import { money, pour } from './format.js';
import { avoid } from './place.js';

/** Which tool each job wants. */
export const JOB_TOOL = { weeds: 1, leaves: 2, brambles: 3, logs: 3, sand: 4, drifts: 4, pond: 5, paths: 6, junk: 7, moles: 7, growth: 1, holes: 7, sprinklers: 'E', repairs: 'E', turf: 'E', flag: 'E' };
/** What stands between you and a tool, by tool number. */
const GET = { 4: 'a dinner fork', 5: 'a teacup', 6: 'a toothbrush', 7: 'a shoe' };
import { golfLine } from '../sim/golf.js';
const VIEW = 1.05; // Radians of the world the compass shows to each side

export function createHud(root) {
  const el = document.createElement('div'); el.className = 'hud';
  el.innerHTML = `<div class="card"><h2></h2><div class="whole"><i><b></b></i><em></em></div><ul></ul><div class="job" hidden><span></span><p></p><i><b></b></i></div></div>
    <div class="compass"><i></i></div><div class="tip" role="status"><p></p><i><b></b></i></div>
    <div class="money"><strong></strong><p class="takings" hidden></p><span class="streak"><i></i><b></b></span><span class="toy" hidden><i></i><b></b></span><button type="button" class="shopbtn" tabindex="-1">Upgrades <kbd>Tab</kbd><em hidden></em></button><button type="button" class="albumbtn" tabindex="-1" hidden>Album <kbd>B</kbd><em></em></button></div>
    <div class="dot"></div><div class="pour" aria-hidden="true"><b></b><span></span></div><div class="floats"></div><div class="act" hidden><p></p><i><b></b></i></div><div class="prompt" role="status"></div><ol class="belt"></ol>
    <div class="bag"><div></div><p></p></div>
    <div class="mark bin" hidden><span></span></div><div class="mark shop" hidden><span></span></div><div class="mark mess" hidden></div><div class="mark mend" hidden><span></span></div><div class="soak"></div><div class="says"></div><div class="banner"><h2></h2><p></p></div><aside class="letters"></aside><p class="fps" hidden></p>`;
  root.append(el);
  /** Where the two corner cards are. Measured twice a second: they only change when a job does. */
  let boxes = /** @type {DOMRect[]} */ ([]), boxed = -1e9; const cards = () => { const now = performance.now(); if (now - boxed > 500) { boxed = now; boxes = [el.querySelector('.card').getBoundingClientRect(), el.querySelector('.money').getBoundingClientRect()]; } return boxes; };
  const $ = (s) => el.querySelector(s), jobs = $('.card ul'), belt = $('.belt'), floats = $('.floats'), prompt = $('.prompt'), letters = $('.letters'), compass = $('.compass'), act = $('.act'), says = $('.says'), banner = $('.banner');
  let takeT = 0, takeKey = '', bagWas = 0, bagHop = 0, jobKey = '', rightKey = 0, tipKey = '', tipWas = '', key = '', shownCash = 0, promptKey = '', promptT = 0, pending = 0, pendT = 0, beltKey = '', bagKey = -1, pours = /** @type {any} */ (null), actKey = '', pctT = 0, bannerT = 0, letterOn = 0; const queue = [], points = [], bubbles = [];

  return {
    el, onShop(f) { $('.shopbtn').addEventListener('click', f); }, onAlbum(f) { $('.albumbtn').addEventListener('click', f); },
    reset(game) {
      key = ''; beltKey = ''; bagKey = -1; pours = null; $('.pour').classList.remove('on'); shownCash = game.cash; queue.length = 0; letters.replaceChildren(); for (const q of points) q.m.remove(); points.length = 0;
      const add = (text, x, z, n) => { const m = document.createElement('b'); m.innerHTML = `<s></s><span>${text}</span>`; compass.append(m); points.push({ m, x, z, n }); }; for (const d of game.course.holes) add(d.id, d.tee[0], d.tee[1], d.id); add('Yard', game.course.yard.x, game.course.yard.z, 0);
    },
    update(dt, game, { right = 0, affordable, auto, shop, tip }) {
      el.classList.toggle('inside', !!game.room()); const h = game.hole, s = game.stats, p = game.player, ids = Object.keys(h.jobs), own = [...toolsOwned(game), 'E'], k = game.at + ids.join() + game.rec.finished + own.length;
      if (k !== key) { key = k; $('.card h2').textContent = h.def.grounds || h.def.path ? h.def.name : `${game.at}. ${h.def.name}`; $('.card').classList.toggle('won', !!game.rec.finished); jobs.innerHTML = ids.map((id) => `<li data-id="${id}"><span>${jobName(id, h.def)} ${own.includes(JOB_TOOL[id]) ? `<kbd>${JOB_TOOL[id]}</kbd>` : ''}</span>${own.includes(JOB_TOOL[id]) ? '<i><b></b></i><em></em>' : `<small>Needs ${GET[JOB_TOOL[id]]}</small>`}</li>`).join(''); }
      for (const li of jobs.children) { const b = li.querySelector('b'); if (!b) continue; const id = li.dataset.id, q = h.jobs[id].done ? 1 : Math.min(1, h.progress(id) / doneAt(id)); b.style.width = `${q * 100}%`; const t = h.jobs[id].done ? 'Done' : `${Math.floor(q * 100)}%`, em = li.querySelector('em'); if (em.textContent !== t) em.textContent = t; li.classList.toggle('done', h.jobs[id].done); }
      if ((pctT -= dt) < 0) { pctT = 0.3; const n = game.percent(game.at); $('.whole b').style.width = `${n}%`; $('.whole em').textContent = n >= 100 ? 'Restored' : `${n}% restored`; for (const q of points) if (q.n) q.m.firstChild.style.width = `${game.percent(q.n)}%`; }
      const J = game.board.now, jb = $('.job'); jb.hidden = !J; if (J) { const O = ODD[J.id], t = `${J.text} <b>${money(J.pay)}</b>`; if (jobKey !== t) { jobKey = t; jb.firstChild.innerHTML = svg(O.icon, 20); jb.children[1].innerHTML = t; } jb.lastChild.firstChild.style.width = `${game.board.progress() * 100}%`; }
      const tp = $('.tip'); tp.classList.toggle('on', !!tip && bannerT <= 0); if (tip) { if (tipKey !== tip.html) { if (tipKey && tip.key !== tipWas) { tp.classList.remove('new'); void tp.offsetWidth; tp.classList.add('new'); } tipKey = tip.html; tipWas = tip.key; tp.firstChild.innerHTML = tip.html; } tp.lastChild.hidden = tip.part < 0; tp.lastChild.firstChild.style.width = `${Math.min(1, tip.part) * 100}%`; }
      let target = game.cash; if (pours) { // Coins still on their way are not in your pocket yet
        pours.t += dt; const k = Math.min(1, pours.t / pours.secs), e = k * k * (3 - 2 * k); if (pours.hold) target = Math.max(0, target - pours.v * (1 - e)); $('.pour b').textContent = `+${money(pours.v * e)}`; if (k >= 1 && !pours.done) { pours.done = true; $('.pour').classList.add('done'); $('.money').classList.remove('bump'); void $('.money').offsetWidth; $('.money').classList.add('bump'); } if (pours.t > pours.secs + 0.7) { pours = null; $('.pour').classList.remove('on', 'done'); }
      }
      shownCash += (target - shownCash) * Math.min(1, dt * 9); if (Math.abs(target - shownCash) < 0.05) shownCash = target; $('.money strong').textContent = money(shownCash);
      if ((takeT -= dt) < 0) { takeT = 0.5; const v = golfLine(game), t = !v ? '' : v.waiting ? `${svg('people', 17)}Golfers waiting <kbd>G</kbd>` : `${svg('people', 17)}Golf +${money(v.rate)} a minute <kbd>G</kbd>`; if (t !== takeKey) { takeKey = t; $('.takings').innerHTML = t; $('.takings').hidden = !t; } }
      const c = game.comboNow(); $('.streak').style.visibility = c > 1.04 ? '' : 'hidden'; $('.streak b').textContent = `x${c.toFixed(1)} streak`; $('.streak i').style.width = `${game.combo.level * 100}%`;
      const ty = game.toy, tv = $('.toy'); tv.hidden = !(ty.left > 0); if (ty.left > 0) { const nm = `${byId.get(ty.id)?.name ?? 'New toy'}: pays x1.5`; if (tv.lastChild.textContent !== nm) tv.lastChild.textContent = nm; tv.firstChild.style.transform = `scaleX(${ty.left / TOY})`; }
      const ab = $('.albumbtn'), an = game.album.news; ab.hidden = !an; if (an) ab.lastChild.textContent = `${an} new`;
      const em = $('.shopbtn em'); em.hidden = !affordable; em.textContent = String(affordable); $('.shopbtn').classList.toggle('on', affordable > 0); $('.shopbtn').classList.toggle('here', shop.d <= 0);
      if (s.carry !== bagKey) { bagKey = s.carry; $('.bag div').innerHTML = bagSvg(bagKey); $('.bag').title = CARRY[bagKey].name; }
      if (game.bag.units > bagWas + 0.02 && bagHop <= 0) { bagHop = 0.16; const v = $('.bag div'); v.classList.remove('hop'); void v.offsetWidth; v.classList.add('hop'); } bagHop -= dt; bagWas = game.bag.units;
      const f = s.pipe ? 0 : Math.min(1, game.bag.units / s.bag), B = BAGS[bagKey]; $('.bag .fill').style.transform = `translateY(${B.foot + 3 - f * (B.foot - B.top + 3)}px)`; $('.bag').classList.toggle('full', f >= 1); $('.bag p').textContent = s.pipe ? 'Sold as you go' : `${f >= 1 ? 'Full' : `${Math.floor(game.bag.units * 10)} / ${Math.round(s.bag * 10)}`}${game.bag.value >= 0.1 ? `, ${money(game.bag.value)}` : ''}`;
      const held = own.filter((n) => n !== 'E').map((n) => ({ n, ...look(game, n) })), bk = held.map((q) => q.name).join() + p.tool + auto;
      if (bk !== beltKey) { beltKey = bk; belt.innerHTML = held.map(({ n, name, icon }) => `<li class="${n === p.tool ? 'on' : ''}"><kbd>${n}</kbd>${svg(icon, 26)}<span>${n === p.tool && auto ? `${name}, kept on` : name}</span></li>`).join(''); }
      if (right !== rightKey || !belt.querySelector('.right') !== !(right && right !== p.tool)) { rightKey = right; held.forEach(({ n }, i) => belt.children[i]?.classList.toggle('right', n === right && n !== p.tool)); }
      if (own.includes(8)) belt.lastElementChild?.style.setProperty('--wait', String(Math.max(0, game.cool) / s.fuse));
      // The compass: where each tee is, and the yard
      // The nearest come first, and the ones behind them keep out of the way.
      const shown = []; for (const q of points) q.d = q.n ? Math.hypot(q.x - p.x, q.z - p.z) : 0; points.sort((a, b) => a.d - b.d);
      for (const q of points) { const d = Math.hypot(q.x - p.x, q.z - p.z); let a = Math.atan2(-(q.x - p.x), -(q.z - p.z)) - p.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const at = -a / VIEW * 200, on = Math.abs(a) < VIEW && !shown.some(([v, w]) => Math.abs(v - at) < w + (q.n ? 16 : 32)); if (on) shown.push([at, q.n ? 15 : 32]); q.m.style.opacity = on ? String(Math.min(1, (VIEW - Math.abs(a)) * 5)) : '0'; q.m.style.transform = `translateX(${-a / VIEW * 200}px) translateX(-50%) scale(${d < 60 ? 1.15 : d < 130 ? 1 : 0.86})`; q.m.className = q.n ? `${game.logOf(q.n).finished ? 'done' : ''} ${q.n === game.at ? 'at' : ''}` : `yard ${affordable ? 'done' : ''}`; }
      pendT -= dt; if (pending > 0 && pendT <= 0) { this.float(`+${money(pending)}`); pending = 0; pendT = 0.45; }
      promptT -= dt; if (promptT <= 0 && promptKey) { prompt.classList.remove('on'); promptKey = ''; } if (bannerT > 0 && (bannerT -= dt) <= 0) banner.classList.remove('on');
      letterOn -= dt; if (queue.length && letterOn <= 0 && bannerT <= 0) { const q = queue.shift(); letterOn = q.secs * (queue.length > 2 ? 0.6 : 1); const d = document.createElement('article'); d.className = q.cls; d.innerHTML = q.html; letters.append(d); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('in'))); setTimeout(() => { d.classList.remove('in'); setTimeout(() => d.remove(), 500); }, letterOn * 1000 - 300); }
    },
    /** What E does here, and how far along it is. */
    action(html, done = -1) { if (!html) { act.hidden = true; actKey = ''; return; } act.hidden = false; if (html !== actKey) { actKey = html; act.firstChild.innerHTML = html; } act.lastChild.hidden = done < 0; act.lastChild.firstChild.style.width = `${done * 100}%`; },
    /** The big line across the middle: a new hole, a finished one, a new machine. */
    banner(title, text = '', secs = 4, cls = '') { banner.className = `banner ${cls}`; banner.children[0].textContent = title; banner.children[1].textContent = text; void banner.offsetWidth; banner.classList.add('on'); bannerT = secs; },
    /** Speech over people's heads: [{ text, x, y }] */
    speech(list) { const tallest = list.length && letterOn > 0 && letters.lastElementChild ? letters.offsetHeight : 0; while (bubbles.length < list.length) { const b = document.createElement('q'); says.append(b); bubbles.push(b); } bubbles.forEach((b, i) => { const q = list[i]; b.hidden = !q; if (!q) return; if (b.textContent !== q.text) b.textContent = q.text; b.className = q.cls ?? ''; const x = besideCards({ x: q.x, y: q.y, half: q.text.length * 4.2, width: innerWidth, letter: tallest }); b.style.transform = `translate(${x}px, ${q.y}px) translate(-50%, -100%)`; }); },
    cash(v) { pending += v; },
    /** A bag sold: the money counts up in front of you, and only then goes in your pocket. */
    /** `hold`: keep it off the purse until it lands. Not for money you have had for a while. */
    pour(v, lucky, how, hold = true) { const q = pour(v); if (pours && !pours.done) v += pours.v * (1 - Math.min(1, pours.t / pours.secs)); pours = { v, t: 0, secs: q.secs, done: false, hold }; const el = $('.pour'); el.classList.remove('on', 'done'); void el.offsetWidth; el.classList.add('on'); el.style.setProperty('--big', String(Math.min(1.7, 0.8 + q.coins / 34))); el.lastChild.textContent = lucky ? 'Double!' : how ?? ''; },
    /** A face full of water: drops on the glass that run down and are gone. */
    soak() { const s = $('.soak'); s.innerHTML = Array.from({ length: 26 }, () => { const r = 8 + Math.random() * 46; return `<i style="left:${Math.random() * 100}%;top:${Math.random() * 90}%;width:${r}px;height:${r * (1 + Math.random() * 0.5)}px;animation-delay:${Math.random() * 0.25}s;animation-duration:${1.1 + Math.random() * 1.2}s"></i>`; }).join(''); setTimeout(() => { s.innerHTML = ''; }, 2800); },
    float(text, cls = '') { const d = document.createElement('span'); d.textContent = text; d.className = cls; d.style.left = `${(Math.random() - 0.5) * 70}px`; floats.append(d); setTimeout(() => d.remove(), 1100); if (floats.children.length > 7) floats.firstChild.remove(); },
    say(text, secs = 3, k = text) { if (promptKey === k) { promptT = Math.max(promptT, secs); return; } prompt.innerHTML = text; prompt.classList.add('on'); promptKey = k; promptT = secs; },
    hush(k) { if (promptKey === k) promptT = 0; },
    post(html, cls = 'letter', secs = 9) { if (queue.length < 6 || cls === 'letter') queue.push({ html, cls, secs }); },
    mark(which, scr, text) { const m = $(`.mark.${which}`); if (!scr) { m.hidden = true; return; } scr = avoid(scr, cards()); m.hidden = false; m.style.transform = `translate(${scr.x}px, ${scr.y}px)`; m.classList.toggle('off', scr.off); if (text !== undefined) { const t = m.querySelector('span'); if (t && t.textContent !== text) t.textContent = text; } },
    fps(t) { const f = $('.fps'); f.hidden = !t; f.textContent = t || ''; },
    show(on) { el.classList.toggle('away', !on); },
  };
}
