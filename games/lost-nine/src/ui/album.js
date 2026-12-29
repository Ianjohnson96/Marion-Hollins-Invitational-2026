import { CHAPTERS } from '../data/album.js';
import { FINDS } from '../data/letters.js';
import { THINGS } from '../data/things.js';
import { STAMP } from '../sim/album.js';
import { svg } from './icons.js';
import { trinket } from './trinkets.js';

const TABS = [['things', 'Lost things'], ['stamps', 'Stamps'], ['story', '1987'], ['photos', 'Before and after']], PICTURE = ['sign', 'umbrella', 'photo', 'handle', 'biscuit', 'card', 'flask', 'map', 'key', 'hinge'];
const pct = (n) => `${Math.round(n * STAMP * 100)}%`;
/** The club album. Four pages: what you have found, what you have done, what happened in 1987, and what it all used to look like. */
export function openAlbum(open, api, page = null) {
  const g = api.game(), A = g.album, own = [...g.course.holes, g.holes[g.course.lawn - 1].def], where = (d) => (d.grounds ? 'The lawn' : `${d.id}. ${d.name}`), photos = api.photos; let hole = /** @type {any} */ (null);
  const at = () => TABS.find(([id]) => A.fresh[id])?.[0] ?? 'things'; page ??= at();
  const el = open('albumscreen', `<div class="book"><header><h2>Club album</h2><p>${A.count} of ${A.all} stamps${A.count ? `<b>+${pct(A.count)} on everything you earn</b>` : '<b>Each one makes everything pay 2% more</b>'}</p><button class="shut" data-do="ok" aria-label="Close the album">Close <kbd>B</kbd></button></header><nav></nav><main tabindex="-1"></main></div>`, { ok: () => api.play() }, () => api.play());
  const main = el.querySelector('main'), nav = el.querySelector('nav');
  const pages = {
    things() {
      const n = A.found(); main.className = 'things';
      main.innerHTML = `<ol>${own.map((d) => { const has = g.logOf(d.id).finds; return `<li class="${has.length === 5 ? 'full' : ''}"><h3>${where(d)}</h3><div>${THINGS[d.id].map((t, i) => (has.includes(i) ? `<button data-t="${FINDS[d.id][i].replace(/"/g, '&quot;')}" data-w="${where(d)}" aria-label="${FINDS[d.id][i].replace(/"/g, '&quot;')}">${trinket(t, 40)}</button>` : '<i></i>')).join('')}</div></li>`; }).join('')}</ol><p class="says"></p>`;
      const says = main.querySelector('.says'), rest = `<b>${n} of ${A.total} found</b><span>${n ? 'Point at one to read its label. All five from one hole earn a stamp.' : 'Look for the golden glint in the long grass, and walk over it.'}</span>`; says.innerHTML = rest;
      for (const b of main.querySelectorAll('button')) { const on = () => { says.innerHTML = `<b>${b.dataset.w}</b><span></span>`; says.lastChild.textContent = b.dataset.t; }; b.addEventListener('mouseenter', on); b.addEventListener('focus', on); b.addEventListener('click', on); }
    },
    stamps() {
      const L = A.list(), next = L.filter((s) => !s.done && s.part > 0).sort((a, b) => b.part - a.part)[0]; main.className = 'stamps';
      main.innerHTML = `<ol>${L.map((s, i) => `<li><button class="${s.done ? 'got' : ''}" data-i="${i}" aria-label="${s.name}. ${s.how}. ${s.done ? 'Done' : `${Math.floor(s.part * 100)}%`}"><span>${svg(s.icon, 30)}<b>${s.name}</b></span>${s.done ? '' : `<i><b style="width:${s.part * 100}%"></b></i>`}</button></li>`).join('')}</ol><p class="says"></p>`;
      const says = main.querySelector('.says'), show = (s) => { says.innerHTML = `<b>${s.name}</b><span>${s.how}. ${s.done ? s.says : `${Math.floor(s.part * 100)}% there.`}</span><em>${s.done ? '+2%, stuck in' : 'Worth +2%'}</em>`; };
      if (next) show(next); else says.innerHTML = '<b>Every stamp makes everything you earn go up by 2%, for good.</b><span>Point at one to see what it wants.</span>';
      for (const b of main.querySelectorAll('button')) for (const e of ['mouseenter', 'focus', 'click']) b.addEventListener(e, () => show(L[+b.dataset.i]));
    },
    story(i = A.chapters - 1) {
      const found = A.found(); main.className = 'story'; const c = CHAPTERS[i];
      main.innerHTML = `<ol>${CHAPTERS.map((q, k) => `<li>${k < A.chapters ? `<button class="${k === i ? 'on' : ''}" data-i="${k}">${q.title}</button>` : `<span>${k === A.chapters ? `Find ${q.at - found} more lost thing${q.at - found === 1 ? '' : 's'}` : 'Not known yet'}</span>`}</li>`).join('')}</ol><article>${c ? `<h3>${c.title}</h3><p>${c.text}</p><div>${trinket(PICTURE[i], 132)}</div>` : '<h3>What happened here?</h3><p>The club closed for a fortnight in 1987 and never opened again. Nobody will say why. The things people dropped on the way out might.</p>'}</article>`;
      for (const b of main.querySelectorAll('button')) b.addEventListener('click', () => { api.sound('tap'); pages.story(+b.dataset.i); main.querySelectorAll('button')[+b.dataset.i]?.focus(); });
    },
    photos() {
      main.className = 'photos'; const C = g.courses, has = (d, w) => photos.has(C, d.id, w); hole ??= own.find((d) => has(d, 'before') && has(d, 'after')) ?? own.find((d) => has(d, 'before') || has(d, 'after')) ?? own[0];
      const a = photos.get(C, hole.id, 'before'), b = photos.get(C, hole.id, 'after'), none = '<p>Nobody took one. It was mostly hedge.</p>';
      main.innerHTML = `<figure class="${a && b ? 'both' : ''}" style="--at:50%"><div class="was">${a ? `<img src="${a}" alt="${where(hole)}, before">` : none}</div>${b ? `<div class="now"><img src="${b}" alt="${where(hole)}, after"></div>` : ''}${a && b ? '<input type="range" min="0" max="100" value="50" aria-label="Slide between before and after">' : ''}<figcaption><b>${where(hole)}</b><span>${b ? (a ? 'Drag across the picture' : 'After') : `Before. ${g.percent(hole.id)}% restored so far`}</span></figcaption></figure><ol>${own.map((d) => { const p = photos.get(C, d.id, has(d, 'after') ? 'after' : 'before'); return `<li><button data-n="${d.id}" class="${d === hole ? 'on' : ''} ${has(d, 'after') ? 'won' : ''}" aria-label="${where(d)}">${p ? `<img src="${p}" alt="" loading="lazy">` : '<i></i>'}<span>${d.grounds ? 'Lawn' : d.id}</span></button></li>`; }).join('')}</ol>`;
      const f = main.querySelector('figure'), r = main.querySelector('input'); r?.addEventListener('input', () => { f.style.setProperty('--at', `${r.value}%`); f.style.setProperty('--n', String(r.value / 100)); });
      for (const q of main.querySelectorAll('button')) q.addEventListener('click', () => { api.sound('tap'); hole = own.find((d) => d.id === +q.dataset.n); const y = main.querySelector('ol').scrollTop; pages.photos(); main.querySelector('ol').scrollTop = y; main.querySelector('.on')?.focus({ preventScroll: true }); });
    },
  };
  const turn = (id) => { page = id; A.look(id); nav.innerHTML = TABS.map(([k, name]) => `<button class="${k === id ? 'on' : ''}" data-p="${k}" ${k === id ? 'aria-current="page"' : ''}>${name}${A.fresh[k] ? `<em>${A.fresh[k]}</em>` : ''}</button>`).join(''); for (const b of nav.children) b.addEventListener('click', () => { api.sound('tap'); turn(b.dataset.p); nav.querySelector('.on').focus(); }); pages[id](); main.scrollTop = 0; };
  turn(page); nav.querySelector('.on').focus({ preventScroll: true });
}
