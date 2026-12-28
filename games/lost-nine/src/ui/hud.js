import { JOBS, doneAt } from '../sim/hole.js';
import { toolsOwned, leafModes } from '../sim/game.js';
import { svg } from './icons.js';
import { money } from './format.js';

const TOOL = { 1: ['mower', 'Mower'], 2: ['rake', 'Rake'], 3: ['loppers', 'Loppers'], 4: ['sandrake', 'Sand rake'], 5: ['net', 'Net'], 6: ['spray', 'Washer'], 7: ['hammer', 'Hammer'], 8: ['dynamite', 'Dynamite'] };
/** Which tool each job wants. */
export const JOB_TOOL = { weeds: 1, leaves: 2, brambles: 3, logs: 3, sand: 4, pond: 5, paths: 6, junk: 7, moles: 7, growth: 1, holes: 7, sprinklers: 'E', repairs: 'E', turf: 'E', flag: 'E' };
/** What stands between you and a tool, by tool number. */
const GET = { 3: 'loppers', 4: 'a sand rake', 5: 'a net', 6: 'a washer', 7: 'a hammer' };
const VIEW = 1.05; // Radians of the world the compass shows to each side

export function createHud(root) {
  const el = document.createElement('div'); el.className = 'hud';
  el.innerHTML = `<div class="card"><h2></h2><div class="whole"><i><b></b></i><em></em></div><ul></ul><p class="next"></p></div>
    <div class="compass"><i></i></div>
    <div class="money"><strong></strong><span class="streak"><i></i><b></b></span><button type="button" class="shopbtn" tabindex="-1">Upgrades <kbd>Tab</kbd><em hidden></em></button></div>
    <div class="dot"></div><div class="floats"></div><div class="act" hidden><p></p><i><b></b></i></div><div class="prompt" role="status"></div><ol class="belt"></ol>
    <div class="bag"><svg viewBox="0 0 80 92" width="80" height="92"><defs><clipPath id="sack"><path d="M27 20C6 38 2 88 40 88S74 38 53 20z"/></clipPath></defs><path class="sackback" d="M27 20C6 38 2 88 40 88S74 38 53 20z"/><g clip-path="url(#sack)"><path class="fill" d="M-10 0q12.500-6 25 0t25 0t25 0t25 0v100h-100z"/></g><path class="line" d="M27 20C6 38 2 88 40 88S74 38 53 20zM27 20l-6-12q19 7 38 0l-6 12z"/></svg><p></p></div>
    <div class="mark bin" hidden><span></span></div><div class="mark shop" hidden><span></span></div><div class="mark mess" hidden></div><div class="mark mend" hidden><span></span></div><div class="soak"></div><div class="says"></div><div class="banner"><h2></h2><p></p></div><aside class="letters"></aside><p class="fps" hidden></p>`;
  root.append(el);
  const $ = (s) => el.querySelector(s), jobs = $('.card ul'), belt = $('.belt'), floats = $('.floats'), prompt = $('.prompt'), letters = $('.letters'), compass = $('.compass'), act = $('.act'), says = $('.says'), banner = $('.banner');
  let key = '', shownCash = 0, promptKey = '', promptT = 0, pending = 0, pendT = 0, beltKey = '', actKey = '', pctT = 0, bannerT = 0, letterOn = 0; const queue = [], points = [], bubbles = [];

  return {
    el, onShop(f) { $('.shopbtn').addEventListener('click', f); },
    reset(game) {
      key = ''; beltKey = ''; queue.length = 0; letters.replaceChildren(); for (const q of points) q.m.remove(); points.length = 0;
      const add = (text, x, z, n) => { const m = document.createElement('b'); m.innerHTML = `<s></s><span>${text}</span>`; compass.append(m); points.push({ m, x, z, n }); }; for (const d of game.course.holes) add(d.id, d.tee[0], d.tee[1], d.id); add('Yard', game.course.yard.x, game.course.yard.z, 0);
    },
    update(dt, game, { affordable, auto, shop, next }) {
      const h = game.hole, s = game.stats, p = game.player, ids = Object.keys(h.jobs), own = [...toolsOwned(game), 'E'], k = game.at + ids.join() + game.rec.finished + own.length;
      if (k !== key) { key = k; $('.card h2').textContent = h.def.grounds || h.def.path ? h.def.name : `${game.at}. ${h.def.name}`; $('.card').classList.toggle('won', !!game.rec.finished); jobs.innerHTML = ids.map((id) => `<li data-id="${id}"><span>${JOBS[id].name} ${own.includes(JOB_TOOL[id]) ? `<kbd>${JOB_TOOL[id]}</kbd>` : ''}</span>${own.includes(JOB_TOOL[id]) ? '<i><b></b></i><em></em>' : `<small>Needs ${GET[JOB_TOOL[id]]}</small>`}</li>`).join(''); }
      for (const li of jobs.children) { const b = li.querySelector('b'); if (!b) continue; const id = li.dataset.id, q = h.jobs[id].done ? 1 : Math.min(1, h.progress(id) / doneAt(id)); b.style.width = `${q * 100}%`; const t = h.jobs[id].done ? 'Done' : `${Math.floor(q * 100)}%`, em = li.querySelector('em'); if (em.textContent !== t) em.textContent = t; li.classList.toggle('done', h.jobs[id].done); }
      if ((pctT -= dt) < 0) { pctT = 0.3; const n = game.percent(game.at); $('.whole b').style.width = `${n}%`; $('.whole em').textContent = n >= 100 ? 'Restored' : `${n}% restored`; for (const q of points) if (q.n) q.m.firstChild.style.width = `${game.percent(q.n)}%`; }
      const nx = $('.next'); if (nx.innerHTML !== next) nx.innerHTML = next;
      shownCash += (game.cash - shownCash) * Math.min(1, dt * 9); if (Math.abs(game.cash - shownCash) < 0.05) shownCash = game.cash; $('.money strong').textContent = money(shownCash);
      const c = game.comboNow(); $('.streak').style.visibility = c > 1.04 ? '' : 'hidden'; $('.streak b').textContent = `x${c.toFixed(1)} streak`; $('.streak i').style.width = `${game.combo.level * 100}%`;
      const em = $('.shopbtn em'); em.hidden = !affordable; em.textContent = String(affordable); $('.shopbtn').classList.toggle('on', affordable > 0); $('.shopbtn').classList.toggle('here', shop.d <= 0);
      const f = s.pipe ? 0 : game.bag.units / s.bag; $('.bag .fill').style.transform = `translateY(${89 - f * 64}px)`; $('.bag').classList.toggle('full', f >= 1); $('.bag p').textContent = s.pipe ? 'Sold as you go' : `${f >= 1 ? 'Full' : `${Math.floor(game.bag.units)} / ${Math.round(s.bag)}`}${game.bag.value >= 1 ? `, ${money(game.bag.value)}` : ''}`;
      const mode = leafModes(s)[p.leafMode] ?? 'rake', bk = own.join() + p.tool + mode + s.chainsaw + s.jet + s.ride + auto;
      if (bk !== beltKey) { beltKey = bk; belt.innerHTML = own.filter((n) => n !== 'E').map((n) => { let [i, t] = TOOL[n]; if (n === 2) { if (mode === 'vac') [i, t] = ['vacuum', 'Vacuum']; else if (s.jet) [i, t] = ['jet', 'Jet engine']; else if (s.blower) [i, t] = ['blower', 'Blower']; } if (n === 3 && s.chainsaw) [i, t] = ['chainsaw', 'Chainsaw']; if (n === 1 && s.ride) { i = s.ride > 2 ? 'combine' : 'tractor'; t = ['', 'Ride-on', 'Gang reels', 'Combine', 'Colossus'][s.ride]; } return `<li class="${n === p.tool ? 'on' : ''}"><kbd>${n}</kbd>${svg(i, 26)}<span>${n === p.tool && auto ? `${t}, kept on` : t}</span></li>`; }).join(''); }
      if (own.includes(8)) belt.lastElementChild?.style.setProperty('--wait', String(Math.max(0, game.cool) / s.fuse));
      // The compass: where each tee is, and the yard
      // The nearest come first, and the ones behind them keep out of the way.
      const shown = []; for (const q of points) q.d = q.n ? Math.hypot(q.x - p.x, q.z - p.z) : 0; points.sort((a, b) => a.d - b.d);
      for (const q of points) { const d = Math.hypot(q.x - p.x, q.z - p.z); let a = Math.atan2(-(q.x - p.x), -(q.z - p.z)) - p.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const at = -a / VIEW * 200, on = Math.abs(a) < VIEW && !shown.some(([v, w]) => Math.abs(v - at) < w + (q.n ? 16 : 32)); if (on) shown.push([at, q.n ? 15 : 32]); q.m.style.opacity = on ? String(Math.min(1, (VIEW - Math.abs(a)) * 5)) : '0'; q.m.style.transform = `translateX(${-a / VIEW * 200}px) translateX(-50%) scale(${d < 60 ? 1.15 : d < 130 ? 1 : 0.86})`; q.m.className = q.n ? `${game.logOf(q.n).finished ? 'done' : ''} ${q.n === game.at ? 'at' : ''}` : `yard ${affordable ? 'done' : ''}`; }
      pendT -= dt; if (pending > 0 && pendT <= 0) { this.float(`+${money(pending)}`); pending = 0; pendT = 0.45; }
      promptT -= dt; if (promptT <= 0 && promptKey) { prompt.classList.remove('on'); promptKey = ''; } if (bannerT > 0 && (bannerT -= dt) <= 0) banner.classList.remove('on');
      letterOn -= dt; if (queue.length && letterOn <= 0) { const q = queue.shift(); letterOn = q.secs * (queue.length > 2 ? 0.6 : 1); const d = document.createElement('article'); d.className = q.cls; d.innerHTML = q.html; letters.append(d); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('in'))); setTimeout(() => { d.classList.remove('in'); setTimeout(() => d.remove(), 500); }, letterOn * 1000 - 300); }
    },
    /** What E does here, and how far along it is. */
    action(html, done = -1) { if (!html) { act.hidden = true; actKey = ''; return; } act.hidden = false; if (html !== actKey) { actKey = html; act.firstChild.innerHTML = html; } act.lastChild.hidden = done < 0; act.lastChild.firstChild.style.width = `${done * 100}%`; },
    /** The big line across the middle: a new hole, a finished one, a new machine. */
    banner(title, text = '', secs = 4, cls = '') { banner.className = `banner ${cls}`; banner.children[0].textContent = title; banner.children[1].textContent = text; void banner.offsetWidth; banner.classList.add('on'); bannerT = secs; },
    /** Speech over people's heads: [{ text, x, y }] */
    speech(list) { while (bubbles.length < list.length) { const b = document.createElement('q'); says.append(b); bubbles.push(b); } bubbles.forEach((b, i) => { const q = list[i]; b.hidden = !q; if (!q) return; if (b.textContent !== q.text) b.textContent = q.text; b.className = q.cls ?? ''; const x = q.y < 340 ? Math.max(q.x, 312 + q.text.length * 4.2) : q.x; /* clear of the scorecard */ b.style.transform = `translate(${x}px, ${q.y}px) translate(-50%, -100%)`; }); },
    cash(v) { pending += v; },
    /** A face full of water: drops on the glass that run down and are gone. */
    soak() { const s = $('.soak'); s.innerHTML = Array.from({ length: 26 }, () => { const r = 8 + Math.random() * 46; return `<i style="left:${Math.random() * 100}%;top:${Math.random() * 90}%;width:${r}px;height:${r * (1 + Math.random() * 0.5)}px;animation-delay:${Math.random() * 0.25}s;animation-duration:${1.1 + Math.random() * 1.2}s"></i>`; }).join(''); setTimeout(() => { s.innerHTML = ''; }, 2800); },
    float(text, cls = '') { const d = document.createElement('span'); d.textContent = text; d.className = cls; d.style.left = `${(Math.random() - 0.5) * 70}px`; floats.append(d); setTimeout(() => d.remove(), 1100); if (floats.children.length > 7) floats.firstChild.remove(); },
    say(text, secs = 3, k = text) { if (promptKey === k) { promptT = Math.max(promptT, secs); return; } prompt.innerHTML = text; prompt.classList.add('on'); promptKey = k; promptT = secs; },
    hush(k) { if (promptKey === k) promptT = 0; },
    post(html, cls = 'letter', secs = 9) { if (queue.length < 6 || cls === 'letter') queue.push({ html, cls, secs }); },
    mark(which, scr, text) { const m = $(`.mark.${which}`); if (!scr) { m.hidden = true; return; } m.hidden = false; m.style.transform = `translate(${scr.x}px, ${scr.y}px)`; m.classList.toggle('off', scr.off); if (text !== undefined) { const t = m.querySelector('span'); if (t && t.textContent !== text) t.textContent = text; } },
    fps(t) { const f = $('.fps'); f.hidden = !t; f.textContent = t || ''; },
    show(on) { el.classList.toggle('away', !on); },
  };
}
