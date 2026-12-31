// One page for every scene, see scenes.js. ?demo (only in the show) fills the places of the camera, the chat and the screen.
const KEY = document.body.dataset.scene, S = SCENES[KEY], demo = new URLSearchParams(location.search).has('demo');
const add = (html, where = document.body) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return where.appendChild(t.content.firstChild); };
const $ = (q, el = document) => el.querySelector(q);
const calm = x => 1 - (1 - x) ** 3;
document.body.classList.add(S.who);

// ---------- time ----------
const clocks = () => { for (const c of document.querySelectorAll('.clock')) c.textContent = (c.dataset.word ?? '') + new Date().toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'}); };
setInterval(clocks, 250);

// ---------- the people who support the stream ----------
// «Гонг» writes people.js beside this page; the page reads it again and again, so a new name comes up by itself.
let levels = [], rolls = [], ones = [];
const icon = l => `<img src="art/level-${Math.min(8, Math.max(1, l.icon | 0))}.webp" alt="">`;
const text = (el, s) => { el.textContent = s; return el; };
function fill(box) {
  box.replaceChildren(...levels.map(l => {
    const el = document.createElement('section'); el.className = 'level'; el.innerHTML = `<h3>${icon(l)}<span></span></h3><ul></ul>`; text($('span', el), l.name);
    for (const p of l.names) { const li = text(el.lastChild.appendChild(document.createElement('li')), p.name); if (p.fresh) text(li.appendChild(document.createElement('small')), 'новое имя'); }
    return el;
  }));
}
/** A list that goes up without end. Short enough to stand still, it stands still, unless it must rise (always). */
function roll(place, {speed = 42, always = false} = {}) {
  const box = place.appendChild(document.createElement('div')); let motion;
  rolls.push(() => {
    const at = motion?.effect.getComputedTiming().progress ?? 0; motion?.cancel(); fill(box); box.style.paddingTop = 0;
    const tall = box.offsetHeight, room = place.offsetHeight;
    if (!always && tall <= room - 60) { box.style.paddingTop = Math.max(20, (room - tall) / 2 - 20) + 'px'; return; }
    if (always) { motion = box.animate([{transform: `translateY(${room}px)`}, {transform: `translateY(${-tall}px)`}], {duration: (room + tall) / speed * 1000, iterations: Infinity}); motion.currentTime = (demo ? 0.42 : at) * (room + tall) / speed * 1000; }
    else { box.append(...[...box.children].map(c => c.cloneNode(true))); motion = box.animate([{transform: 'none'}, {transform: `translateY(${-tall}px)`}], {duration: tall / speed * 1000, iterations: Infinity}); motion.currentTime = at * tall / speed * 1000; }
  });
  return () => { if (motion) motion.currentTime = 0; };
}
/** One name at a time, for the scenes where there is something more important to look at. */
function one(el) {
  let n = 0, seen = null;
  const next = first => {
    const all = levels.flatMap(l => l.names.map(p => [l, p])); if (!all.length) return el.replaceChildren();
    if (first === true) { const came = seen ? all.findIndex(([, p]) => !seen.has(p.name)) : -1; seen = new Set(all.map(([, p]) => p.name)); if (came >= 0) { n = came; first = false; } } // somebody has just come: thank them now
    const [l, p] = all[n++ % all.length], put = () => { el.innerHTML = `${icon(l)}<small>Спасибо,</small><b></b>`; text($('b', el), p.name); };
    if (first === true) return put();
    el.animate([{opacity: 1}, {opacity: 0}], {duration: 350}).onfinish = () => { put(); el.animate([{opacity: 0, transform: 'translateY(14px)'}, {opacity: 1, transform: 'none'}], {duration: 450, easing: 'ease-out'}); };
  };
  ones.push(() => next(true)); setInterval(next, 9000);
}
let known = '';
window.people = list => { const now = JSON.stringify(list); if (now === known) return; known = now; levels = list; document.body.classList.toggle('alone', !list.some(l => l.names.length)); document.fonts.ready.then(() => { for (const f of [...rolls, ...ones]) f(); }); };
const read = file => parent.GONG.give(file, window);

// ---------- the board: goals, counters, bingo ----------
// «Гонг» writes board.js at every change; it is read more often than the names, because the streamer waits for his +1.
let boards = [], written = '';
const fonts = document.fonts.load('800 30px Sofia', 'Аa1₽');
window.board = all => { const data = all[S.who] ?? {}, s = JSON.stringify(data); if (s === written) return; written = s; fonts.then(() => { for (const f of boards) f(data); }); };
const sum = n => Math.floor(n).toLocaleString('ru-RU'), sign = base => ({RUB: '₽', USD: '$', EUR: '€'})[base] ?? base;
/** The largest letters with which el stays inside its width and the height given. */
const fit = (el, tall, max, min) => { for (let s = max; s >= min; s--) { el.style.fontSize = s + 'px'; if (el.scrollWidth <= el.clientWidth && el.offsetHeight <= tall) return true; } return false; };
const place = (el, [x, y, w, h]) => { Object.assign(el.style, {left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px'}); return el; };
const show = (el, delay = 0) => el.animate([{opacity: 0, transform: 'translateY(-14px)'}, {opacity: 1, transform: 'none'}], {duration: 420, delay, fill: 'backwards', easing: 'ease-out'});
const drop = el => { el.animate([{opacity: 1}, {opacity: 0}], {duration: 300, fill: 'forwards'}).onfinish = () => el.remove(); };

/** One goal at a time; the one that has just grown comes up at once. */
function goals(slot) {
  const el = place(add(`<div class="goal${S.over ? ' over' : ''}"><div class="head"><b></b><em></em><i></i></div><div class="tail"><div class="bar"><i></i></div><span></span></div></div>`), slot);
  const [name, plus, marks] = $('.head', el).children, bar = $('.bar i', el), said = $('span', el);
  let list = [], base = '', at = 0, timer, change;
  const part = (n, g) => Math.min(1, Math.max(0, n / g.goal)) * 100 - 100;
  const draw = (from = list[at].sum) => {
    const g = list[at], full = g.sum >= g.goal; text(name, g.name); el.classList.toggle('full', full);
    marks.replaceChildren(...(list.length > 1 ? list.map((_, i) => { const m = document.createElement('u'); m.className = i === at ? 'on' : ''; return m; }) : []));
    text(said, full ? 'Собрали!' : `${sum(g.sum)} / ${sum(g.goal)} ${sign(base)}`); fit(name, 99, S.over ? 23 : 27, 17);
    bar.style.transition = 'none'; bar.style.transform = `translateX(${part(from, g)}%)`; bar.offsetWidth; bar.style.transition = ''; bar.style.transform = `translateX(${part(g.sum, g)}%)`;
  };
  const turn = () => { clearTimeout(timer); timer = setTimeout(() => {
    if (list.length > 1) { change = el.animate([{opacity: 1}, {opacity: 0}], {duration: 300}); change.onfinish = () => { if (list.length) { at = (at + 1) % list.length; draw(); } el.animate([{opacity: 0}, {opacity: 1}], {duration: 400}); }; }
    turn();
  }, 10000); };
  boards.push(data => {
    const old = list, id = old[at]?.id, was = g => old.find(o => o.id === g.id)?.sum ?? g.sum; change?.cancel();
    list = (data.goals ?? []).filter(g => g.goal > 0); base = data.base; el.classList.toggle('on', list.length > 0); if (!list.length) return clearTimeout(timer);
    const grown = list.findIndex(g => g.sum > was(g)); at = grown >= 0 ? grown : Math.max(0, list.findIndex(g => g.id === id)); turn();
    if (grown < 0) return draw();
    const g = list[at], from = was(g); draw(from); text(plus, `+${sum(g.sum - from)} ${sign(base)}`);
    plus.style.left = Math.max(0, Math.min(name.parentNode.clientWidth - plus.offsetWidth, bar.parentNode.clientWidth * (part(g.sum, g) + 100) / 100 - plus.offsetWidth / 2)) + 'px';
    name.animate([{opacity: 1}, {opacity: 0, offset: .08}, {opacity: 0, offset: .86}, {opacity: 1}], {duration: 3000}); // the name makes room for the money
    plus.animate([{opacity: 0, transform: 'translateY(26px)'}, {opacity: 0, transform: 'translateY(26px)', offset: .08}, {opacity: 1, transform: 'none', offset: .24}, {opacity: 1, transform: 'none', offset: .75}, {opacity: 0, transform: 'translateY(-12px)', offset: .88}, {opacity: 0}], {duration: 3000, easing: 'ease-out'});
  });
}

/** Up to three plates, name and number; tells how many there are. The slot is the room for three. */
function counters([, , , h], where) {
  const plates = new Map(), tall = (h - 16) / 3; let stood;
  return (list = [], [x, y, w], wait) => {
    const moved = x !== stood; stood = x; list = list.slice(0, 3); for (const [id, p] of plates) if (!list.some(c => c.id === id)) { drop(p.el); plates.delete(id); }
    list.forEach((c, i) => {
      let p = plates.get(c.id), fresh = !p;
      if (fresh) { const el = place(add('<div class="counter"><div><b></b></div><em></em><span></span></div>', where), [0, 0, w, tall]); plates.set(c.id, p = {el, n: c.n}); }
      const [name, plus, number] = [$('b', p.el), $('em', p.el), $('span', p.el)], put = () => text(number, c.n);
      if (moved) p.el.style.transition = 'none'; p.el.style.width = w + 'px'; p.el.style.translate = `${x}px ${y + i * (tall + 8)}px`; if (moved) { p.el.offsetWidth; p.el.style.transition = ''; } number.style.fontSize = tall * .84 + 'px'; const by = c.n - p.n; p.n = c.n;
      if (fresh || !by) put(); else {
        number.animate([{transform: 'none'}, {transform: 'rotateX(90deg)'}], {duration: 130, easing: 'ease-in'}).onfinish = () => { put(); number.animate([{transform: 'rotateX(-90deg)'}, {transform: 'scale(1.16)', offset: .5}, {transform: 'none'}], {duration: 420, easing: 'ease-out'}); };
        if (by > 0) { text(plus, '+' + by); plus.animate([{opacity: 0, transform: 'translateY(16px)'}, {opacity: 1, transform: 'none', offset: .2}, {opacity: 1, transform: 'none', offset: .7}, {opacity: 0, transform: 'translateY(-14px)'}], {duration: 1500, easing: 'ease-out'}); }
      }
      if (moved || name.textContent !== c.name) { text(name, c.name); fit(name, tall - 6, Math.round(tall * .56), 16); }
      if (fresh || moved) show(p.el, wait);
    });
    return list.length;
  };
}

const VOWEL = '[аеёиоуыэюя]', REST = '[бвгджзйклмнпрстфхцчшщьъ]';
/** Marks the places where a long Russian word may be broken. */
const breaks = s => s.replace(RegExp(`(?<=[а-яё]${VOWEL})(?=${REST}${VOWEL})|(?<=[а-яё]${VOWEL}${REST}[ьъ]?)(?=[бвгджзклмнпрстфхцчшщ]{1,2}${VOWEL})`, 'gi'), '\u00ad');
const MARK = {
  kortik: '<svg viewBox="0 0 100 100"><g fill="none" stroke="currentColor" stroke-width="3"><ellipse cx="50" cy="50" rx="46" ry="16"/><ellipse cx="50" cy="50" rx="46" ry="16" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="46" ry="16" transform="rotate(120 50 50)"/></g></svg>',
  kitrok: '',
}[S.who];
/** The sheet with the phrases; tells its height. The slot is the room for five rows; a small bingo keeps the height of a row and leaves more to the chat. */
function bingo([x, , w, h], where) {
  const HEAD = 44, PAD = 8, GAP = 4; let el, shape, size, tall = 0, struck = new Map();
  const lines = on => { const n = size, r = [...Array(n).keys()]; return [...r.map(i => r.map(k => i * n + k)), ...r.map(i => r.map(k => k * n + i)), r.map(k => k * (n + 1)), r.map(k => (k + 1) * (n - 1))].filter(l => l.every(i => on[i])); };
  return (data, y) => {
    if (!data) { if (el) drop(el); el = shape = null; return 0; }
    const now = JSON.stringify([data.title, data.size, data.cells.map(c => c.text)]), fresh = now !== shape;
    size = data.size; const row = Math.floor((h - HEAD - PAD - GAP * 4) / 5), wide = (w - PAD * 2 - GAP * (size - 1)) / size;
    tall = HEAD + PAD + size * row + GAP * (size - 1);
    if (fresh) {
      el?.remove(); shape = now; struck = new Map(); el = place(add('<div class="bingo"><h2></h2><div class="cells"><svg class="struck"></svg></div></div>', where), [x, 0, w, tall]); el.style.translate = `0 ${y}px`;
      const box = $('.cells', el); box.style.cssText = `inset:${HEAD}px ${PAD}px ${PAD}px;gap:${GAP}px;grid:repeat(${size},${row}px)/repeat(${size},1fr)`;
      for (const c of data.cells.slice(0, size * size)) {
        const cell = add(`<div class="cell"><i>${MARK}</i><b></b></div>`, box), b = text($('b', cell), c.text); if (c.on) cell.classList.add('on', 'still');
        const room = row - 14; fit(b, room, size === 3 ? 27 : 24, 14) || (text(b, c.text.replace(/[а-яё]{9,}/gi, breaks)), fit(b, row - 10, 20, 12)) || (b.classList.add('any'), fit(b, row - 10, 18, 10));
      }
      show(el);
    }
    el.style.translate = `0 ${y}px`; const cells = [...el.querySelectorAll('.cell')], on = data.cells.map(c => c.on);
    cells.forEach((c, i) => { if (c.classList.contains('on') !== on[i]) { c.classList.remove('still'); c.classList.toggle('on', on[i]); } });
    const full = lines(on), svg = $('.struck', el), mid = i => [wide / 2 + i % size * (wide + GAP), row / 2 + (i / size | 0) * (row + GAP)];
    for (const [k, l] of struck) if (!full.some(f => f.join() === k)) { l.remove(); struck.delete(k); }
    for (const f of full) if (!struck.has(f.join())) {
      const [a, b] = [mid(f[0]), mid(f.at(-1))], more = [Math.sign(b[0] - a[0]) * wide * .4, Math.sign(b[1] - a[1]) * row * .4], l = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')); struck.set(f.join(), l);
      l.setAttribute('pathLength', 1); l.setAttribute('d', `M${a[0] - more[0]} ${a[1] - more[1]}L${b[0] + more[0]} ${b[1] + more[1]}`);
      if (!fresh) l.animate([{strokeDashoffset: 1}, {strokeDashoffset: 0}], {duration: 450, delay: 260, fill: 'backwards', easing: 'ease-in-out'});
    }
    const h2 = $('h2', el), won = full.length > 0, word = won ? 'Бинго!' : data.title || 'Бинго';
    if (h2.textContent !== word) { text(h2, word); fit(h2, HEAD, 34, 14); if (won && !fresh) h2.animate([{transform: 'scale(.6)', opacity: 0}, {transform: 'scale(1.15)', opacity: 1, offset: .6}, {transform: 'none'}], {duration: 500}); } el.classList.toggle('won', won);
    return tall;
  };
}

/** Puts a text in with the largest letters that fit. A short word goes to the next line with its neighbour, a number stays with what it counts; a word that is too long is broken by syllables, and only then anywhere. */
function squeeze(el, s, tall, max, min) { s = s.replace(/(?<![а-яё])([а-яё]{1,2}) /gi, '$1\u00a0').replace(/ (?=\d+$)/, '\u00a0'); el.classList.remove('any'); text(el, s); fit(el, tall, max, min) || (text(el, s.replace(/[а-яё]{9,}/gi, breaks)), fit(el, tall, max, min)) || (el.classList.add('any'), fit(el, tall, max, 14)); }

/** A text of his own on a plate of its size. The plate stands on its corner or its middle, so other words only stretch it. */
function note(kind, [x, y, w, h], where) {
  const [max, min, px, py] = kind === 'big' ? [124, 44, 44, 26] : [54, 28, 22, 11], at = {low: {left: x + 'px', bottom: 1080 - y - h + 'px'}, high: {left: x + w / 2 + 'px', top: y + 'px'}, big: {left: x + w / 2 + 'px', top: y + h / 2 + 'px'}}[kind];
  let el, said;
  return s => {
    if (s === said) return; said = s; if (!s) { drop(el); el = null; return; }
    const fresh = !el, old = el?.lastChild; if (fresh) { el = add(`<div class="note ${kind}"></div>`, where); Object.assign(el.style, at); }
    const b = el.appendChild(document.createElement('b')), range = document.createRange(); b.style.width = w - px * 2 + 'px'; squeeze(b, s, h - py * 2, max, min);
    const size = parseFloat(b.style.fontSize), rows = () => Math.round(b.offsetHeight / parseFloat(getComputedStyle(b).lineHeight)), had = rows(); // a little smaller, if that saves a line
    if (had > 1) { for (let s = size; s >= Math.max(40, size * .75) && rows() === had; s--) b.style.fontSize = s + 'px'; if (rows() === had) b.style.fontSize = size + 'px'; }
    range.selectNodeContents(b); const lines = [...range.getClientRects()], wide = Math.ceil(Math.max(...lines.map(r => r.right)) - Math.min(...lines.map(r => r.left))) + 2;
    b.style.width = wide + 'px'; el.style.width = wide + px * 2 + 'px'; el.style.height = b.offsetHeight + py * 2 + 'px';
    if (!fresh) { old.animate([{opacity: 1}, {opacity: 0}], {duration: 130, fill: 'forwards'}).onfinish = () => old.remove(); b.animate([{opacity: 0}, {opacity: 1}], {duration: 260, delay: 130, fill: 'backwards'}); return; }
    el.animate([{opacity: 0, transform: {low: 'translateY(16px)', high: 'translateY(-16px)', big: 'scale(.95)'}[kind]}, {opacity: 1, transform: 'none'}], {duration: 420, easing: 'ease-out'});
  };
}

/** The title and the line of a break scene: his words from «Гонг», without them our own. Nothing is written before the board is read, so the wrong words are never seen. */
function words(...places) {
  let was, now;
  boards.push(({captions = {}}) => {
    const c = captions[KEY] ?? {}, first = !was; now = [c.title ?? S.title, c.text ?? S.text];
    places.forEach(([el, ...room], i) => {
      if (was?.[i] === now[i]) return; const put = () => { squeeze(el, now[i], ...room); el.parentNode.style.setProperty('--more', Math.max(0, places[1][0].offsetHeight - 42) + 'px'); };
      if (first) return put();
      el.animate([{opacity: 1}, {opacity: 0}], {duration: 240}).onfinish = () => { put(); el.animate([{opacity: 0}, {opacity: 1}], {duration: 420, easing: 'ease-out'}); };
    });
    was = now;
  });
}

// ---------- coming on the screen ----------
// OBS says when the scene goes on and off the air. Out of sight it waits covered, so the first frame of the next time is right.
let enter = () => {}, leave = () => {};
addEventListener('obsSourceVisibleChanged', e => { if (!e.detail.visible) leave(); });
addEventListener('obsSourceActiveChanged', e => { if (e.detail.active) enter(); });

// ---------- the scenes ----------
const STARS = [[1480, 34, 0], [370, 40, -3.1], [44, 250, -5.4], [1886, 420, -1.7], [1385, 1046, -6.2], [1870, 900, -4], [40, 780, -7.3]];
const sky = () => add(`<div class="fill sky">${STARS.map(([x, y, d]) => `<i style="left:${x}px;top:${y}px;animation-delay:${d}s"></i>`).join('')}</div>`);
const ORBITS = '<svg class="orbits" viewBox="0 0 400 400" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="200" cy="200" r="16"/><ellipse cx="200" cy="200" rx="180" ry="62"/><ellipse cx="200" cy="200" rx="180" ry="62" transform="rotate(60 200 200)"/><ellipse cx="200" cy="200" rx="180" ry="62" transform="rotate(120 200 200)"/><circle cx="200" cy="200" r="194" stroke-dasharray="2 9"/></svg>';
const COVER = {'k-cover': [388, 226], 'k-tea': [412, 226], 'k-leave': [480, 452]};
const KINDS = {
  leaflet() {
    sky(); const [w, top] = COVER[S.art];
    const l = add(`<div class="leaflet"><div class="panel cover"><h1></h1><p></p>${S.art === 'k-leave' ? '<div class="ground" style="top:876px"></div>' : ''}<img src="art/${S.art}.webp" width="${w}" style="top:${top}px" alt=""></div><div class="panel names"><h2>Спасибо, что поддерживаете</h2><div class="roll"></div>${ORBITS}</div><div class="panel side"><div class="shade"></div><div class="clock"></div></div></div>`);
    words([$('h1', l), 106, 92, 40], [$('p', l), top - 162, 35, 24]); const restart = roll($('.roll', l));
    const [a, , b] = l.children, sides = [[a, 88], [b, -88]], shut = deg => `rotateY(${deg}deg)`;
    leave = () => { for (const [el, deg] of sides) el.style.transform = shut(deg); };
    enter = () => { restart(); for (const [el, deg] of sides) { el.style.transform = ''; el.animate([{transform: shut(deg)}, {transform: 'none'}], {duration: 900, easing: 'cubic-bezier(.2,.9,.25,1)'}); } };
  },
  column() {
    if (S.back) add(`<div class="fill" style="background:url(art/${S.back}.webp)"></div>`);
    const c = add(`<div class="column">${ORBITS}<div class="clock"></div><div class="one"></div></div>`); one($('.one', c));
  },
  /** Night, a room, an old set: the words and the names are on its screen, he sits beside it. */
  tv() {
    document.body.classList.add('tv', {'t-look': 'open', 't-empty': 'pause'}[S.art] ?? 'on'); add('<div class="fill room"></div>'); const set = add('<div class="set"><h1></h1><p></p><h2>Спасибо, что поддерживаете</h2><div class="roll"></div></div>'); add('<div class="clock"></div>');
    words([$('h1', set), 114, 112, 44], [$('p', set), 72, 33, 25]); const restart = roll($('.roll', set), {speed: 34, always: true});
    add('<div class="under"></div>'); add(`<img class="who" src="art/${S.art}.webp" alt="">`); add('<div class="fill glow"></div>');
    leave = () => { set.style.opacity = 0; };
    enter = () => { set.style.opacity = ''; restart(); set.animate([{transform: 'scale(1,.006)', filter: 'brightness(5)'}, {transform: 'scale(1,.006)', filter: 'brightness(5)', offset: .3}, {transform: 'none', filter: 'brightness(1.7)', offset: .65}, {transform: 'none', filter: 'none'}], {duration: 800, easing: 'ease-out'}); };
  },
  game() {},
  night() { add(`<div class="fill" style="background:url(art/${S.back}.webp)"></div>`); one(add('<div class="one corner"></div>')); },
  board() {
    // Beside the camera the plates lie on what is under the chat once more: the chat goes away behind it. They are cut where it stops being solid, so the chat is never seen through the words, also while they come and go.
    const {counters: c, bingo: b} = S.slots, sheets = add('<div class="fill sheets"></div>'), plates = counters(c, sheets), sheet = bingo(b, sheets), notes = ['low', 'high', 'big'].map(k => [k, note(k, S.slots[k], document.body)]), beside = c[0] !== b[0], step = (c[3] - 16) / 3 + 8;
    if (S.behind) { const back = add('<div class="fill behind"></div>'); add(S.behind === 'column' ? `<div class="column">${ORBITS}</div>` : `<div style="width:555px;height:1080px;background:url(art/${S.behind}.webp)"></div>`, back); sheets.before(back); }
    let had = false;
    boards.push(data => {
      const has = !!data.bingo, n = plates(data.counters, has || !beside ? c : b, had && !has ? 300 : 0), y = beside ? b[1] : c[1] + n * step + (n ? 2 : 0), tall = sheet(data.bingo, y); had = has; for (const [k, say] of notes) say(data.notes?.find(n => n.place === k)?.text);
      document.body.style.setProperty('--end', n + tall ? (tall ? y + tall : y - 10) + 8 + 'px' : '');
    });
  },
};
KINDS[S.kind]();
clocks(); read('people.js', 5000); if (S.slots.goal) goals(S.slots.goal); if (boards.length) read('board.js', 700);

// ---------- the show ----------
if (demo && S.kind !== 'board') {
  const box = (kind, [x, y, w, h], html = '') => add(`<div class="demo demo-${kind}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${html}</div>`), q = S.slots;
  const man = '<svg viewBox="0 0 520 400"><g fill="#5d5168"><path d="M40 400q10-110 130-128h180q120 18 130 128z"/><path d="M212 210h96v90h-96z"/><ellipse cx="260" cy="150" rx="76" ry="98"/></g><path d="M178 160q-4-122 82-122t82 122" fill="none" stroke="#332a3d" stroke-width="17"/><rect x="160" y="138" width="34" height="66" rx="15" fill="#332a3d"/><rect x="326" y="138" width="34" height="66" rx="15" fill="#332a3d"/></svg>';
  /** The real chat over invented talk. The show is served from this folder, the escaped slashes lead to the neighbour «ui». */
  const talk = async slot => {
    const k = slot[2] / 544, el = box('chat', slot, `<div style="position:absolute;bottom:0;width:544px;height:${Math.min(946, slot[3] / k)}px;scale:${k};transform-origin:0 100%"><div></div></div>`);
    add('<link rel="stylesheet" href="..%2Fui%2Fchat.css">', document.head); const chat = await import('./..%2Fui%2Fchat.js'); fonts.then(() => chat.demo(chat.Feed(el.firstChild.firstChild, S.who), S.who));
  };
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot && q) { const [x, y, w, h] = q.game ?? q.screen ?? q.gong, el = box('shot', [x, y, w, h]); el.style.background = `url(${shot}) ${-x}px ${-y}px/1920px 1080px`; document.body.prepend(el); }
  else if (q.camera && !q.screen) box('camera', q.camera, man);
  if (!(shot && q.game)) {
    if (q.chat) talk(q.chat);
    if (q.line) box('line', q.line, 'Макс — 200 RUB &nbsp;&nbsp;&nbsp; Киромару — 300 RUB');
  }
  if (S.top) add(`<iframe class="demo-front" src="${S.top}.html"></iframe>`);
  if (new URLSearchParams(location.search).has('enter')) enter();
}
