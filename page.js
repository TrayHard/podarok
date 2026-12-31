import {GONG} from './live.js';
const $ = (q, el = document) => el.querySelector(q), W = 1920, H = 1080, ALL = [0, 0, W, H], NAMES = {kortik: 'Кортик', kitrok: 'Китрок'};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
const put = (e, [x, y, w, h]) => { Object.assign(e.style, {left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px'}); return e; };
const frame = (src, at) => put(make('iframe', {src, tabIndex: -1, ariaHidden: 'true'}), at), picture = (src, at) => put(make('img', {src, alt: ''}), at);

/** The same layers in the same order as Сцены.lua puts them into OBS. */
function layers(key) {
  const S = SCENES[key], q = S.slots, list = [], design = frame(`scenes/${key}.html`, ALL), camera = q.camera && picture(`art/man-${S.who}.svg`, q.camera);
  if (q.game) list.push(picture('art/game.svg', ALL)); if (!S.over) list.push(design); if (q.screen) list.push(picture('art/film.svg', q.screen));
  if (q.gong) list.push(frame('ui/index.html?obs', q.gong)); if (camera) list.push(camera); if (S.over) list.push(design);
  if (q.chat) { const chat = frame(`ui/chat.html?who=${S.who}&demo`, [0, 0, 544, 946]); chat.className = 'talk'; chat.style.scale = q.chat[2] / 544; list.push(put(make('div', {className: 'cut'}, chat), q.chat)); }
  if (S.top) list.push(frame(`scenes/${S.top}.html`, ALL));
  return list;
}
const loaded = e => new Promise(ok => { if (e.tagName === 'IMG' && e.complete) return ok(); e.addEventListener('load', ok, {once: true}); e.addEventListener('error', ok, {once: true}); });

/** A picture of the stream with the names of the scenes under it. Goes on to the next scene by itself until somebody touches it. */
function show(box, {who, first, turns}) {
  const stage = make('div', {className: 'stage'}), screen = make('div', {className: 'screen'}, stage), tabs = make('div', {className: 'tabs', role: 'group', ariaLabel: 'Сцены'}), more = make('div', {className: 'tabs more', hidden: true});
  box.append(screen, tabs, more); new ResizeObserver(() => { stage.style.scale = screen.clientWidth / W; }).observe(screen);
  let now = null, near = false, seen = false, touched = !turns || calm, n = 0, timer; const last = {}, keys = () => Object.keys(SCENES).filter(k => SCENES[k].who === who && SCENES[k].name);
  const open = async key => {
    now = last[who] = key; const mine = ++n; for (const b of tabs.children) b.setAttribute('aria-pressed', b.dataset.key === key);
    more.hidden = !SCENES[key].slots.gong; if (!near) return;
    const old = [...stage.children], layer = make('div', {className: 'layer'}, ...layers(key)); stage.append(layer);
    await Promise.race([Promise.all([...layer.querySelectorAll('iframe,img')].map(loaded)), new Promise(ok => setTimeout(ok, 6000))]); await new Promise(ok => setTimeout(ok, 350)); // the fonts and the first picture of the frames
    if (mine !== n) return layer.remove();
    layer.classList.add('on'); setTimeout(() => old.forEach(e => e.remove()), 600); next();
  };
  const next = () => { clearTimeout(timer); if (!touched) timer = setTimeout(() => { if (!seen || document.hidden) return next(); const all = keys(); open(all[(all.indexOf(now) + 1) % all.length]); }, 8000); };
  const set = (to, key) => {
    who = to; tabs.replaceChildren(...keys().map(k => { const b = make('button', {type: 'button', textContent: SCENES[k].name, onclick: () => { touched = true; if (k !== now) open(k); }}); b.dataset.key = k; return b; }));
    open(key ?? last[who] ?? keys().find(k => /watch|game/.test(k)));
  };
  const spin = make('button', {type: 'button', textContent: 'Крутить колесо', onclick: () => { touched = true; spin.disabled = true; setTimeout(() => { spin.disabled = false; }, GONG.spin() + 1500); }});
  more.append(make('button', {type: 'button', textContent: 'Прислать донат', onclick: () => { touched = true; GONG.donate(); }}), spin);
  new IntersectionObserver(([e]) => { if (e.isIntersecting === near) return; near = e.isIntersecting; if (near) open(now); else { n++; clearTimeout(timer); stage.replaceChildren(); } }, {rootMargin: '60% 0px'}).observe(screen); // far ones are thrown away: a phone is not a studio
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, {threshold: .4}).observe(screen);
  set(who, first); return set;
}

// ---------- the gift ----------
$('.snow').append(...Array.from({length: 34}, () => { const i = make('i'), z = 2 + Math.random() * 4; i.style.cssText = `left:${Math.random() * 100}%;width:${z}px;height:${z}px;animation-duration:${9 + Math.random() * 9}s;animation-delay:${-Math.random() * 18}s;--drift:${Math.random() * 120 - 60}px`; return i; }));
new IntersectionObserver(([e]) => $('.snow').classList.toggle('still', !e.isIntersecting)).observe($('#gift'));
const inside = $('#inside');
function begin() {
  inside.hidden = false; document.body.classList.replace('shut', 'open');
  for (const box of document.querySelectorAll('.show')) {
    const {who} = box.dataset; if (who !== 'any') { show(box, {who, first: who + '-soon', turns: true}); continue; }
    const set = show(box, {who: 'kortik'}); GONG.turned = set;
  }
  $('#dock').src = 'ui/dock.html';
}
$('#open').onclick = () => { if (document.body.classList.contains('open')) return; begin(); setTimeout(() => $('#kortik').scrollIntoView({behavior: calm ? 'auto' : 'smooth'}), 2200); };
if (location.hash && $(location.hash)?.closest('main')) { begin(); $(location.hash).scrollIntoView(); } else scrollTo(0, 0);

// ---------- the window of the auction ----------
const room = $('#window'), hold = $('div', room), SIZE = [1280, 760];
const fit = () => { const k = Math.min(1.25, (innerWidth - 32) / SIZE[0], (innerHeight - 90) / SIZE[1]); hold.style.cssText = `width:${SIZE[0] * k}px;height:${SIZE[1] * k}px;--k:${k}`; };
GONG.opened = () => { if (innerWidth < 700) return 'Окно аукциона открывается на компьютере'; hold.replaceChildren(make('iframe', {src: 'ui/index.html', title: 'Окно аукциона'})); fit(); if (!room.open) room.showModal(); };
addEventListener('resize', fit); $('button', room).onclick = () => room.close(); room.onclick = e => { if (e.target === room) room.close(); }; room.onclose = () => hold.replaceChildren();
