import { NODES, LIMBS, STALLS } from '../data/upgrades.js';
import { ALL_REPAIRS } from '../data/club.js';
import { SPECIALS, SPECIAL_AT } from '../data/specials.js';
import { byId, cost, levels, nodeState, specialOpen, total, wants } from '../sim/upgrades.js';
import { comboHints, gains } from '../sim/gains.js';
import { COMBOS } from '../data/combos.js';
import { change } from './change.js';
import { svg } from './icons.js';
import { money } from './format.js';

const ORDER = Object.keys(LIMBS);

/**
 * The counter at a station. The station itself stays in view on the left; this is its price list.
 * At a station you see that one alone. From a locker, by telephone, or just looking, you can turn to the others.
 */
export function createCounter(root, { game, onBuy, onFit, onClose, onBoard, sound }) {
  const el = document.createElement('section'); el.className = 'counter'; el.tabIndex = -1; el.hidden = true; el.setAttribute('aria-label', 'Upgrades');
  el.innerHTML = '<div class="sheet2"><header><nav aria-label="Stations"></nav><h2></h2><p class="how"></p><div class="lvl"><i></i><span></span></div></header><ul></ul><footer><q></q><p class="purse"></p><button class="odd" type="button" hidden>Odd jobs</button><button class="back" type="button">Done <kbd>E</kbd></button></footer></div>'; root.append(el);
  const $ = (s) => el.querySelector(s), list = $('ul'), nav = $('nav'), g = () => game();
  let limb = 'mowing', pick = null, at = /** @type {string|null} */ (null), fresh = null;

  const here = () => g().shopAt(limb).d <= 0;
  const gate = (n) => { if ((n.needs ?? 0) > g().done) return `When ${n.needs} hole${n.needs > 1 ? 's are' : ' is'} restored`; return `After building work: ${ALL_REPAIRS.find((q) => q.id === n.repair)?.name.toLowerCase()}`; };
  /** What is on the list, most useful first: what you can afford, what you are saving for, what comes later, what is fitted. */
  function rows() {
    const all = NODES.filter((n) => n.limb === limb).map((n) => { const own = g().owned[n.id] ?? 0, s = nodeState(g(), n); return { n, own, s, price: s === 'full' ? 0 : cost(n, own) }; }), by = (a, b) => a.price - b.price;
    const ready = all.filter((r) => r.s === 'ready').sort(by), poor = all.filter((r) => r.s === 'poor').sort(by), full = all.filter((r) => r.s === 'full'), past = all.filter((r) => r.s === 'past');
    const next = all.filter((r) => r.s === 'gated' || (r.s === 'bud' && nodeState(g(), byId.get(r.n.req)) !== 'bud')).sort((a, b) => (a.n.needs ?? 0) - (b.n.needs ?? 0) || by(a, b));
    return { ready, poor, next, full, past, rest: all.length - ready.length - poor.length - next.length - full.length - past.length };
  }
  const bestOf = (l) => { const was = limb; limb = l; const r = rows(); limb = was; return r.ready.filter((q) => !q.n.cosmetic).at(-1)?.n.id ?? r.poor[0]?.n.id ?? null; };

  function row({ n, own, s, price }) {
    const on = pick === n.id, left = n.ranks - own; let all = 0; for (let i = own; i < n.ranks; i++) all += cost(n, i);
    const lvl = n.ranks > 1 ? (n.ranks > 8 ? `<span class="pips long" aria-label="level ${own} of ${n.ranks}"><i style="width:${own / n.ranks * 100}%"></i><em>${own} / ${n.ranks}</em></span>` : `<span class="pips" aria-label="level ${own} of ${n.ranks}">${Array.from({ length: n.ranks }, (_, i) => `<i class="${i < own ? 'on' : ''}"></i>`).join('')}</span>`) : '';
    const line = change(n.show(own), n.show(own + 1)), moved = on ? gains(g(), n.id) : [], pairs = on ? comboHints(g(), n.id) : [];
    const facts = `${moved.length ? `<dl>${moved.map((q) => `<div><dt>${q.name}</dt><dd><s>${q.from}</s> <b>${q.to}</b></dd></div>`).join('')}</dl>` : ''}${pairs.map((c) => `<p class="combo${c.found ? ' found' : ''}">${c.found ? `<b>${c.name}</b> ${c.text}` : `With ${c.with.join(' and ')} it makes <b>???</b>`}</p>`).join('')}`;
    return `<li data-id="${n.id}" class="${s}${on ? ' pick' : ''}${n.big ? ' big' : ''}${fresh === n.id ? ' fresh' : ''}"><span class="ico">${svg(n.icon, 30)}</span><div><h3>${n.name}${lvl}</h3><p class="next">${line}</p>${on ? `${facts}<p class="joke">${n.joke}</p>${s === 'ready' && here() && left > 1 && all <= g().cash ? `<button type="button" class="all" data-all="${n.id}">All ${left} levels, ${money(all)}</button>` : ''}` : ''}${s === 'poor' ? `<div class="saving"><i style="width:${Math.min(100, g().cash / price * 100).toFixed(1)}%"></i></div>` : ''}</div><button type="button" class="buy" data-buy="${n.id}" ${s === 'ready' && here() ? '' : 'disabled'}>${money(price)}</button></li>`;
  }
  function special() {
    const open = specialOpen(g(), limb), own = g().specials[limb], n = levels(g(), limb); if (!n) return '';
    if (!open) return `<li class="note">Fit ${SPECIAL_AT - n} more here and Grubb will build you a special.</li>`;
    return `<li class="special${own ? '' : ' waiting'}"><h3>${own ? 'Grubb\'s special' : 'Pick a special. One of these, not both.'}</h3><div>${SPECIALS[limb].map((q) => `<button type="button" data-fit="${q.id}" class="${own === q.id ? 'on' : ''}" ${here() && own !== q.id ? '' : 'disabled'}>${svg(q.icon, 24)}<b>${q.name}</b><span>${q.text}</span><small>${own === q.id ? 'Fitted' : own ? 'Swap to this, free' : 'Free'}</small></button>`).join('')}</div></li>`;
  }
  /** Pairs you have found, and how many are left to find. */
  function pairsMade() { const got = COMBOS.filter((c) => c.of.every(([q, k]) => (g().owned[q] ?? 0) >= k)); if (!g().totals.time && !got.length) return ''; return `<li class="fitted pairs"><h3>Things that go together <em>${got.length} of ${COMBOS.length} found</em></h3><p>${got.map((c) => `<span title="${c.joke.replace(/"/g, '&quot;')}">${svg(c.icon, 18)}${c.name}: ${c.text.toLowerCase()}</span>`).join('') || 'Some upgrades get along better than others. Buy both and see.'}</p></li>`; }
  function draw() {
    const r = rows(), n = levels(g(), limb), of = total(g(), limb), shop = g().shopAt(limb), w = wants(g()), S = STALLS[limb], waiting = specialOpen(g(), limb) && !g().specials[limb], keep = list.scrollTop;
    el.style.setProperty('--tint', STALLS[limb].tint); $('h2').textContent = S.name; $('.how').textContent = n ? '' : S.note;
    nav.hidden = !!at; if (!at) nav.innerHTML = ORDER.map((l) => `<button type="button" data-l="${l}" aria-pressed="${l === limb}" title="${STALLS[l].name}" style="--tint:${STALLS[l].tint}">${svg(ICON[l], 24)}${w[l] ? `<em>${w[l]}</em>` : ''}</button>`).join('');
    $('.lvl i').style.width = `${n / of * 100}%`; $('.lvl span').textContent = `${n} of ${of} fitted`;
    list.innerHTML = `${shop.d > 0 ? `<li class="note walk">You are only looking. Buy these ${g().stats.shopRange ? 'at any tee locker, or ' : ''}${S.at}, ${Math.round(shop.d)} m away.</li>` : ''}${waiting ? special() : ''}${[...r.ready].reverse().map(row).join('')}${r.poor.map(row).join('')}${waiting ? '' : special()}
      ${r.next.map(({ n: q, s }) => `<li class="later"><span class="ico">${svg(q.icon, 22)}</span><div><h3>${q.name}</h3><p>${s === 'gated' ? gate(q) : `After ${byId.get(q.req).name.replace(/^(?!Kevin|Gerald)./, (c) => c.toLowerCase())}`}</p></div></li>`).join('')}${r.rest ? `<li class="note">And ${r.rest} more after that.</li>` : ''}
      ${pairsMade()}${r.full.length ? `<li class="fitted"><h3>Fitted</h3><p>${r.full.map(({ n: q }) => `<span title="${q.show(q.ranks).replace(/"/g, '&quot;')}">${svg(q.icon, 18)}${q.name}</span>`).join('')}</p></li>` : ''}${r.past.length ? `<li class="fitted past"><h3>Outgrown</h3><p>${r.past.map(({ n: q }) => `<span>${svg(q.icon, 18)}${q.name}</span>`).join('')}</p></li>` : ''}`;
    $('.odd').hidden = shop.d > 0; $('.purse').innerHTML = `<b>${money(g().cash)}</b> to spend`; const q = g().grubb; $('q').textContent = q.sayFor > -6 || at ? q.say : ''; list.scrollTop = keep; fresh = null;
  }
  const show = (id) => { pick = id; draw(); list.querySelector('.pick')?.scrollIntoView({ block: 'nearest' }); };
  function purchase(id, all) {
    pick = id; const n = byId.get(id), left = n.ranks - (g().owned[id] ?? 0); let did = false; for (let i = 0; i < (all ? left : 1); i++) { if (!onBuy(id)) break; did = true; }
    if (did) { fresh = id; if (!['ready', 'poor'].includes(nodeState(g(), n))) pick = bestOf(limb); } else sound('no'); draw(); el.focus({ preventScroll: true });
  }
  list.addEventListener('click', (e) => {
    const b = e.target.closest('button'), li = e.target.closest('li[data-id]');
    if (b?.dataset.fit) { if (!onFit(limb, b.dataset.fit)) sound('no'); draw(); el.focus({ preventScroll: true }); } else if (b?.dataset.buy) purchase(b.dataset.buy); else if (b?.dataset.all) purchase(b.dataset.all, true); else if (li) { if (pick !== li.dataset.id) sound('hover'); show(li.dataset.id); }
  });
  const turnTo = (l) => { limb = l; pick = bestOf(l); list.scrollTop = 0; sound('hover'); draw(); };
  nav.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { turnTo(b.dataset.l); el.focus({ preventScroll: true }); } });
  $('.back').addEventListener('click', () => onClose()); $('.odd').addEventListener('click', () => onBoard());
  return {
    el, get limb() { return limb; }, /** the station you are standing at, if you are */ get at() { return at; }, draw,
    affordable: () => Object.values(wants(g())).reduce((a, b) => a + b, 0),
    /** Open at one station, or with `station` null at whichever has most to offer. */
    show(station) { at = station; const w = wants(g()); limb = station ?? (w[limb] ? limb : ORDER.reduce((m, l) => ((w[l] ?? 0) > (w[m] ?? 0) ? l : m), limb)); pick = bestOf(limb); el.hidden = false; list.scrollTop = 0; draw(); el.focus({ preventScroll: true }); },
    hide() { el.hidden = true; },
    /** Keep up with what Grubb is saying. */
    live() { const q = g().grubb, t = q.sayFor > -6 || at ? q.say : ''; if ($('q').textContent !== t) $('q').textContent = t; },
    key(k) {
      if (k === 'Enter') { if (document.activeElement?.closest?.('.counter button')) return false; if (pick) purchase(pick); return true; }
      if (!at && (k === 'ArrowLeft' || k === 'ArrowRight')) { turnTo(ORDER[(ORDER.indexOf(limb) + (k === 'ArrowLeft' ? ORDER.length - 1 : 1)) % ORDER.length]); return true; }
      if (k !== 'ArrowUp' && k !== 'ArrowDown') return false;
      const ids = [...list.querySelectorAll('li[data-id]')].map((l) => l.dataset.id); if (!ids.length) return true; const i = ids.indexOf(pick); sound('hover'); show(ids[Math.min(ids.length - 1, Math.max(0, i + (k === 'ArrowDown' ? 1 : -1)))]); return true;
    },
  };
}
export const ICON = { mowing: 'mower', leaves: 'rake', clearing: 'hammer', hauling: 'sprout', staff: 'robot', carts: 'cart', club: 'ticket' };
