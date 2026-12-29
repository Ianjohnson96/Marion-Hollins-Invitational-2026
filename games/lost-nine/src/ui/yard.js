import { NODES, LIMBS, STALLS } from '../data/upgrades.js';
import { ALL_REPAIRS, REPAIRS } from '../data/club.js';
import { DAYS, STEPS } from '../data/golf.js';
import { SPECIALS, SPECIAL_AT } from '../data/specials.js';
import { byId, cost, levels, nodeState, specialOpen, total, wants } from '../sim/upgrades.js';
import { comboHints, gains } from '../sim/gains.js';
import { bestBuys, golfGains } from '../sim/advice.js';
import { golfPreview, nextStep } from '../sim/golf.js';
import { COMBOS } from '../data/combos.js';
import { change } from './change.js';
import { svg } from './icons.js';
import { money } from './format.js';

const LIMB = Object.keys(LIMBS);
/** Every page of the book, in order. The yard's stalls are in the middle. */
const PAGES = { best: ['Best buys', 'star', '#1c3d30'], ...Object.fromEntries(LIMB.map((l) => [l, [LIMBS[l].replace('The c', 'C'), null, STALLS[l].tint]])), build: ['Buildings', 'house', '#4a6d80'], golf: ['Golf money', 'flag', '#2f7d4a'] }, ORDER = Object.keys(PAGES);

/**
 * Grubb's book: every upgrade, every building job and everything about golf, in one place. It opens at the page for the stall
 * you are standing at, or at the best buys, and anything in it can be bought from anywhere in the yard.
 */
export function createCounter(root, { game, onBuy, onOrder, onDay, onFit, onClose, onBoard, onLift, sound }) {
  const el = document.createElement('section'); el.className = 'counter'; el.tabIndex = -1; el.hidden = true; el.setAttribute('aria-label', 'Upgrades');
  el.innerHTML = '<div class="sheet2"><nav aria-label="Pages"></nav><div class="page"><header><h2></h2><p class="how"></p><div class="lvl"><i></i><span></span></div></header><ul></ul></div><footer><q></q><p class="purse"></p><button class="odd" type="button">Odd jobs</button><button class="back" type="button">Done <kbd>E</kbd></button></footer></div>'; root.append(el);
  const $ = (s) => el.querySelector(s), list = $('ul'), nav = $('nav'), g = () => game();
  let page = 'best', limb = 'mowing', pick = null, at = /** @type {string|null} */ (null), fresh = null, gain = {};

  const here = () => g().shopAt().d <= 0;
  const gate = (n) => { if ((n.needs ?? 0) > g().done) return `When ${n.needs} hole${n.needs > 1 ? 's are' : ' is'} restored`; return `After building work: ${ALL_REPAIRS.find((q) => q.id === n.repair)?.name.toLowerCase()}`; };
  /** What is on the list, most useful first: what you can afford, what you are saving for, what comes later, what is fitted. */
  function rows() {
    const all = NODES.filter((n) => n.limb === limb).map((n) => { const own = g().owned[n.id] ?? 0, s = nodeState(g(), n); return { n, own, s, price: s === 'full' ? 0 : cost(n, own) }; }), by = (a, b) => a.price - b.price;
    const ready = all.filter((r) => r.s === 'ready').sort(by), poor = all.filter((r) => r.s === 'poor').sort(by), full = all.filter((r) => r.s === 'full'), past = all.filter((r) => r.s === 'past');
    const next = all.filter((r) => r.s === 'gated' || (r.s === 'bud' && nodeState(g(), byId.get(r.n.req)) !== 'bud')).sort((a, b) => (a.n.needs ?? 0) - (b.n.needs ?? 0) || by(a, b));
    return { ready, poor, next, full, past, rest: all.length - ready.length - poor.length - next.length - full.length - past.length };
  }
  const bestOf = (l) => { const was = limb; limb = l; const r = rows(); limb = was; return r.ready.filter((q) => !q.n.cosmetic).at(-1)?.n.id ?? r.poor[0]?.n.id ?? null; };

  const extra = (k) => (gain[k] > 0.5 ? `<p class="more">Golfers pay ${money(gain[k])} a minute more</p>` : '');
  /** A building's next job, to order from here. */
  function work(b, all = false) {
    const B = REPAIRS[b], j = g().nextRepair(b), n = B.jobs.filter((q) => g().built[q.id]).length, key = `building:${b}`, on = pick === key, pips = `<span class="pips">${B.jobs.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`; if (!j) return all ? `<li class="later done"><span class="ico">${svg('house', 22)}</span><div><h3>${B.name}${pips}</h3><p>Finished, and rather grand</p></div></li>` : '';
    const part = g().sites[j.id], shut = j.needs > g().done, can = !shut && g().cash >= j.cost && part === undefined; if (shut) return all ? `<li class="later"><span class="ico">${svg('house', 22)}</span><div><h3>${B.name}: ${j.name.toLowerCase()}${pips}</h3><p>When ${j.needs} hole${j.needs > 1 ? 's are' : ' is'} restored. ${j.gives}</p></div></li>` : '';
    return `<li data-id="${key}" class="${can ? 'ready' : 'poor'} big${on ? ' pick' : ''}" style="--tint:${PAGES.build[2]}"><span class="ico">${svg('house', 28)}</span><div><h3>${j.name}${pips}</h3><p class="next">${B.name}. ${j.gives}</p>${extra(key)}${part !== undefined ? `<p class="now">${j.id === 'door' ? 'Paid for. This one you do yourself, at the front door.' : `Being built, ${Math.floor(part / j.work * 100)}% done. Go and hammer if you want it sooner.`}</p>` : ''}${part !== undefined || !can ? `<div class="saving"><i style="width:${Math.min(100, (part !== undefined ? part / j.work : g().cash / j.cost) * 100).toFixed(1)}%"></i></div>` : ''}</div>${part !== undefined ? '' : `<button type="button" class="buy" data-order="${b}" ${can && here() ? '' : 'disabled'}>${money(j.cost)}</button>`}</li>`;
  }
  const upgrade = (id) => { const n = byId.get(id), own = g().owned[id] ?? 0; return { n, own, s: nodeState(g(), n), price: cost(n, own) }; }, line = (o) => (o.building ? work(o.building) : row(upgrade(o.id), true)), note = (h) => `<li class="head">${h}</li>`;
  /** Everything worth having, from every page. */
  function best() {
    const { now, soon } = bestBuys(g(), gain), waiting = LIMB.filter((l) => specialOpen(g(), l) && !g().specials[l]);
    return `${waiting.map((l) => `<li class="note walk"><button type="button" class="link" data-l="${l}">${LIMBS[l].replace('The c', 'C')}: Grubb has a special waiting, free. Pick one.</button></li>`).join('')}${now.length ? note('You can buy these now') + now.map(line).join('') : ''}${soon.length ? note('Worth saving for') + soon.map(line).join('') : ''}${now.length + soon.length ? '' : '<li class="note">There is nothing left to buy that does anything. Try the silly pages.</li>'}`;
  }
  /** How golf pays, what it pays, and what would make it pay more. */
  function golf() {
    const G = g(), open = G.stats.golf, holes = G.guests.rate(), carts = G.hire.rate() * 60, st = nextStep(G.done), all = G.course.holes.length, left = st ? st.at - G.done : 0, now = G.day(), club = G.nextRepair('club');
    const step = (ok, a, b) => `<li class="${ok ? 'on' : ''}"><i>${ok ? '&#10003;' : ''}</i><div><b>${a}</b>${b}</div></li>`;
    const top = open ? `<li class="till"><p><b>${money(holes + carts)}</b> a minute, wherever you are</p><dl><div><dt>Golfers on ${G.done} hole${G.done === 1 ? '' : 's'}</dt><dd>${money(holes)}</dd></div><div><dt>${G.stats.hire ? `${G.stats.hire} hire carts on ${G.paths} cart path${G.paths === 1 ? '' : 's'}` : 'Hire carts, not open yet'}</dt><dd>${money(carts)}</dd></div></dl></li>
      <li class="step"><span>${st ? `Restore <b>${left} more hole${left > 1 ? 's' : ''}</b> and every hole pays ${Math.round(st.by * 100 - 100)}% more` : 'All eighteen are open'}</span><i>${STEPS.map((q) => `<u style="left:${q.at / all * 100}%" class="${G.done >= q.at ? 'on' : ''}">${q.at}</u>`).join('')}<b style="width:${G.done / all * 100}%"></b></i></li>`
      : `<li class="till"><p>Golfers would pay about <b>${money(golfPreview(G))}</b> a minute</p><span>They play the holes you have finished, and pay the whole time, even while you mow somewhere else.</span></li><li class="plan"><ol>${step(G.done > 0, 'Finish any hole', G.done ? 'Done. They are at the fence already.' : 'Hole 1 is the kindest.')}${step(G.built.windows, 'Take the boards off the clubhouse', money(REPAIRS.club.jobs[0].cost))}${step(false, 'Open the pro shop', money(REPAIRS.club.jobs[1].cost))}</ol></li>`;
    const rows = NODES.filter((n) => gain[n.id]).sort((a, b) => cost(a, G.owned[a.id] ?? 0) - cost(b, G.owned[b.id] ?? 0)), jobs = Object.keys(REPAIRS).filter((b) => gain[`building:${b}`]);
    const day = (d) => { const on = d === now, shut = d.needs > G.done; return `<button type="button" data-day="${d.id}" class="${on ? 'on' : ''}" aria-pressed="${on}" ${shut || !here() ? 'disabled' : ''}>${svg(d.icon, 24)}<b>${d.name}</b><span>${shut ? `When ${d.needs} holes are restored` : d.text}</span></button>`; };
    return `${top}${open ? `${rows.length + jobs.length ? note('What would bring in more') + jobs.map((b) => work(b)).join('') + rows.map((n) => row(upgrade(n.id), true)).join('') : ''}${note('Who plays today? Swap for free')}<li class="days">${DAYS.map(day).join('')}</li>` : club && !G.stats.golf ? work('club') : ''}${G.stats.hire ? '' : note('Hire carts pay as well, on every cart path you clear') + work('stand')}`;
  }

  function row({ n, own, s, price }, mixed = false) {
    const on = pick === n.id, left = n.ranks - own; let all = 0; for (let i = own; i < n.ranks; i++) all += cost(n, i);
    const lvl = n.ranks > 1 ? (n.ranks > 8 ? `<span class="pips long" aria-label="level ${own} of ${n.ranks}"><i style="width:${own / n.ranks * 100}%"></i><em>${own} / ${n.ranks}</em></span>` : `<span class="pips" aria-label="level ${own} of ${n.ranks}">${Array.from({ length: n.ranks }, (_, i) => `<i class="${i < own ? 'on' : ''}"></i>`).join('')}</span>`) : '';
    const line = change(n.show(own), n.show(own + 1)), moved = on ? gains(g(), n.id) : [], pairs = on ? comboHints(g(), n.id) : [];
    const facts = `${moved.length ? `<dl>${moved.map((q) => `<div><dt>${q.name}</dt><dd><s>${q.from}</s> <b>${q.to}</b></dd></div>`).join('')}</dl>` : ''}${pairs.map((c) => `<p class="combo${c.found ? ' found' : ''}">${c.found ? `<b>${c.name}</b> ${c.text}` : `With ${c.with.join(' and ')} it makes <b>???</b>`}</p>`).join('')}`;
    return `<li data-id="${n.id}" class="${s}${on ? ' pick' : ''}${n.big ? ' big' : ''}${fresh === n.id ? ' fresh' : ''}"${mixed ? ` style="--tint:${STALLS[n.limb].tint}"` : ''}><span class="ico">${svg(n.icon, 30)}</span><div><h3>${n.name}${lvl}</h3><p class="next">${line}</p>${extra(n.id)}${on ? `${facts}<p class="joke">${n.joke}</p>${s === 'ready' && here() && left > 1 && all <= g().cash ? `<button type="button" class="all" data-all="${n.id}">All ${left} levels, ${money(all)}</button>` : ''}` : ''}${s === 'poor' ? `<div class="saving"><i style="width:${Math.min(100, g().cash / price * 100).toFixed(1)}%"></i></div>` : ''}</div><button type="button" class="buy" data-buy="${n.id}" ${s === 'ready' && here() ? '' : 'disabled'}>${money(price)}</button></li>`;
  }
  function special() {
    const open = specialOpen(g(), limb), own = g().specials[limb], n = levels(g(), limb); if (!n) return '';
    if (!open) return `<li class="note">Fit ${SPECIAL_AT - n} more here and Grubb will build you a special.</li>`;
    return `<li class="special${own ? '' : ' waiting'}"><h3>${own ? 'Grubb\'s special' : 'Pick a special. One of these, not both.'}</h3><div>${SPECIALS[limb].map((q) => `<button type="button" data-fit="${q.id}" class="${own === q.id ? 'on' : ''}" ${here() && own !== q.id ? '' : 'disabled'}>${svg(q.icon, 24)}<b>${q.name}</b><span>${q.text}</span><small>${own === q.id ? 'Fitted' : own ? 'Swap to this, free' : 'Free'}</small></button>`).join('')}</div></li>`;
  }
  /** Pairs you have found, and how many are left to find. */
  function pairsMade() { const got = COMBOS.filter((c) => c.of.every(([q, k]) => (g().owned[q] ?? 0) >= k)); if (!g().totals.time && !got.length) return ''; return `<li class="fitted pairs"><h3>Things that go together <em>${got.length} of ${COMBOS.length} found</em></h3><p>${got.map((c) => `<span title="${c.joke.replace(/"/g, '&quot;')}">${svg(c.icon, 18)}${c.name}: ${c.text.toLowerCase()}</span>`).join('') || 'Some upgrades get along better than others. Buy both and see.'}</p></li>`; }
  function stall() {
    const r = rows(), waiting = specialOpen(g(), limb) && !g().specials[limb];
    return `${waiting ? special() : ''}${[...r.ready].reverse().map((q) => row(q)).join('')}${r.poor.map((q) => row(q)).join('')}${waiting ? '' : special()}
      ${r.next.map(({ n: q, s }) => `<li class="later"><span class="ico">${svg(q.icon, 22)}</span><div><h3>${q.name}</h3><p>${s === 'gated' ? gate(q) : `After ${byId.get(q.req).name.replace(/^(?!Kevin|Gerald)./, (c) => c.toLowerCase())}`}</p></div></li>`).join('')}${r.rest ? `<li class="note">And ${r.rest} more after that.</li>` : ''}
      ${pairsMade()}${r.full.length ? `<li class="fitted"><h3>Fitted</h3><p>${r.full.map(({ n: q }) => `<span title="${q.show(q.ranks).replace(/"/g, '&quot;')}">${svg(q.icon, 18)}${q.name}</span>`).join('')}</p></li>` : ''}${r.past.length ? `<li class="fitted past"><h3>Outgrown</h3><p>${r.past.map(({ n: q }) => `<span>${svg(q.icon, 18)}${q.name}</span>`).join('')}</p></li>` : ''}`;
  }
  const jobsReady = () => Object.keys(REPAIRS).filter((b) => { const j = g().nextRepair(b); return j && j.needs <= g().done && g().cash >= j.cost && g().sites[j.id] === undefined; }).length;
  function draw() {
    const mine = LIMB.includes(page), n = mine ? levels(g(), page) : 0, of = mine ? total(g(), page) : 1, shop = g().shopAt(), w = wants(g()), keep = list.scrollTop; gain = golfGains(g()); w.build = jobsReady();
    const jobs = ALL_REPAIRS.length, built = ALL_REPAIRS.filter((q) => g().built[q.id]).length; el.style.setProperty('--tint', PAGES[page][2]);
    $('h2').textContent = mine ? STALLS[page].name : PAGES[page][0]; $('.how').textContent = mine ? (n ? '' : STALLS[page].note) : { best: 'The pick of every page', build: 'Order here and it builds itself. Lend a hammer and it goes faster.', golf: '' }[page];
    nav.innerHTML = ORDER.map((l) => `<button type="button" data-l="${l}" aria-pressed="${l === page}" style="--tint:${PAGES[l][2]}">${svg(PAGES[l][1] ?? ICON[l], 22)}<span>${PAGES[l][0]}</span>${w[l] ? `<em>${w[l]}</em>` : ''}</button>`).join('');
    $('.lvl').hidden = !mine && page !== 'build'; $('.lvl i').style.width = `${(mine ? n / of : built / jobs) * 100}%`; $('.lvl span').textContent = mine ? `${n} of ${of} fitted` : `${built} of ${jobs} jobs done`;
    list.innerHTML = `${shop.d > 0 ? `<li class="note walk">You are only looking. Everything here is sold in the yard, ${Math.round(shop.d)} m away${g().stats.shopRange ? ', or at any tee locker' : ''}.${g().stats.cart ? ' <button type="button" class="link" data-lift>Drive me there</button>' : ''}</li>` : ''}${page === 'best' ? best() : page === 'golf' ? golf() : page === 'build' ? Object.keys(REPAIRS).map((b) => work(b, true)).join('') : stall()}`;
    const rate = g().stats.golf ? g().guests.rate() + g().hire.rate() * 60 : 0; $('.purse').innerHTML = `<b>${money(g().cash)}</b> to spend${rate ? `<span>and ${money(rate)} a minute from golf</span>` : ''}`; $('.odd').hidden = shop.d > 0; const q = g().grubb; $('q').textContent = q.sayFor > -6 || at ? q.say : ''; list.scrollTop = keep; fresh = null;
  }
  const show = (id) => { pick = id; draw(); list.querySelector('.pick')?.scrollIntoView({ block: 'nearest' }); };
  function purchase(id, all) {
    pick = id; const n = byId.get(id), left = n.ranks - (g().owned[id] ?? 0); let did = false; for (let i = 0; i < (all ? left : 1); i++) { if (!onBuy(id)) break; did = true; }
    if (did) { fresh = id; if (!['ready', 'poor'].includes(nodeState(g(), n))) pick = LIMB.includes(page) ? bestOf(page) : null; } else sound('no'); draw(); el.focus({ preventScroll: true });
  }
  function order(b) { pick = `building:${b}`; if (!onOrder(b)) sound('no'); draw(); el.focus({ preventScroll: true }); }
  list.addEventListener('click', (e) => {
    const b = e.target.closest('button'), li = e.target.closest('li[data-id]');
    if (b?.dataset.l) turnTo(b.dataset.l); else if ('lift' in (b?.dataset ?? {})) onLift(); else if (b?.dataset.day) { onDay(b.dataset.day); draw(); el.focus({ preventScroll: true }); } else if (b?.dataset.order) order(b.dataset.order); else if (b?.dataset.fit) { if (!onFit(limb, b.dataset.fit)) sound('no'); draw(); el.focus({ preventScroll: true }); } else if (b?.dataset.buy) purchase(b.dataset.buy); else if (b?.dataset.all) purchase(b.dataset.all, true); else if (li) { if (pick !== li.dataset.id) sound('hover'); show(li.dataset.id); }
  });
  const open = (l) => { page = l; if (LIMB.includes(l)) { limb = l; pick = bestOf(l); } else { const q = l === 'best' ? bestBuys(g()) : null, o = q && (q.now[0] ?? q.soon[0]); pick = o ? o.id ?? `building:${o.building}` : null; } };
  const turnTo = (l) => { open(l); list.scrollTop = 0; sound('hover'); draw(); };
  nav.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { turnTo(b.dataset.l); el.focus({ preventScroll: true }); } });
  $('.back').addEventListener('click', () => onClose()); $('.odd').addEventListener('click', () => onBoard());
  return {
    el, /** which stall, building or tee to show behind the book */ get view() { return page === 'best' ? limb : page; }, get limb() { return limb; }, /** the station you are standing at, if you are */ get at() { return at; }, draw,
    affordable: () => Object.values(wants(g())).reduce((a, b) => a + b, 0) + jobsReady(),
    /** Open at a page, or with nothing at the best buys. */
    show(where) { at = LIMB.includes(where) ? where : null; el.hidden = false; open(where ?? 'best'); list.scrollTop = 0; draw(); el.focus({ preventScroll: true }); },
    hide() { el.hidden = true; },
    /** Keep up with what Grubb is saying. */
    live() { const q = g().grubb, t = q.sayFor > -6 || at ? q.say : ''; if ($('q').textContent !== t) $('q').textContent = t; },
    key(k) {
      if (k === 'Enter') { if (document.activeElement?.closest?.('.counter button')) return false; if (pick?.startsWith('building:')) order(pick.slice(9)); else if (pick) purchase(pick); return true; }
      if (k === 'ArrowLeft' || k === 'ArrowRight') { turnTo(ORDER[(ORDER.indexOf(page) + (k === 'ArrowLeft' ? ORDER.length - 1 : 1)) % ORDER.length]); return true; }
      if (k !== 'ArrowUp' && k !== 'ArrowDown') return false;
      const ids = [...list.querySelectorAll('li[data-id]')].map((l) => l.dataset.id); if (!ids.length) return true; const i = ids.indexOf(pick); sound('hover'); show(ids[Math.min(ids.length - 1, Math.max(0, i + (k === 'ArrowDown' ? 1 : -1)))]); return true;
    },
  };
}
export const ICON = { mowing: 'mower', leaves: 'rake', clearing: 'hammer', hauling: 'sprout', staff: 'robot', carts: 'cart', club: 'ticket' };
