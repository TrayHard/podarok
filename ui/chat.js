// The chat for the scenes: /chat.html?who=kortik|kitrok, ?demo fills it without the program. Words of strangers get here only as text.
const KEEP = 40, PAUSE = 140;
const add = (to, tag, name, text = '') => { const el = to.appendChild(document.createElement(tag)); el.className = name; if (text) el.textContent = text; return el; };
const picture = (to, name, url, alt = '') => {
  if (!/^https:\/\//i.test(url)) return add(to, 'span', 'word', alt);
  const el = add(to, 'img', name); el.referrerPolicy = 'no-referrer'; el.decoding = 'async';
  el.onerror = () => { const s = document.createElement('span'); s.className = 'word'; s.textContent = alt; el.replaceWith(s); }; el.src = url;
};

/** The colour of a name keeps its hue and gets the lightness that is read on the night (OKLCH). Who has none always gets the same one. */
function ink(hex, user) {
  if (!/^#[\da-f]{6}$/i.test(hex ?? '')) { let n = 7; for (const c of user) n = (n * 31 + c.codePointAt(0)) >>> 0; return `oklch(.8 .125 ${n * 137.5 % 360})`; }
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const l = Math.cbrt(.4122 * r + .5363 * g + .0514 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
  const L = .2105 * l + .7936 * m - .0041 * s, x = 1.978 * l - 2.4286 * m + .4506 * s, y = .0259 * l + .7828 * m - .8087 * s;
  return `oklch(${Math.min(.86, Math.max(.76, L))} ${Math.min(.16, Math.hypot(x, y))} ${Math.atan2(y, x) * 180 / Math.PI})`;
}
const EMOJI = /^(?:\p{Extended_Pictographic}|[\u{1f3fb}-\u{1f3ff}\u200d\ufe0f\s])*$/u;

function line(m) {
  const el = document.createElement('div'), parts = m.parts ?? [], only = parts.length > 0 && parts.every(p => p.img || EMOJI.test(p.text ?? ''));
  el.className = `line${m.money ? ' paid' : ''}${only ? ' alone' : ''}`;
  const who = add(m.money ? add(el, 'div', 'bill') : el, 'span', 'by'); add(who, 'i', 'from ' + (m.from === 'twitch' ? 'twitch' : 'youtube'));
  if (m.badges?.length) for (const url of m.badges.slice(0, 4)) picture(who, 'badge', url); else if (['owner', 'mod', 'vip', 'member'].includes(m.role)) add(who, 'i', 'role ' + m.role);
  const name = add(who, 'b', 'name', m.name); if (m.money) add(who.parentNode, 'span', 'money', m.money); else { name.style.color = ink(m.color, m.user ?? m.name); name.append(':'); el.append(' '); }
  const said = add(el, 'span', 'said'); for (const p of parts) p.img ? picture(said, 'emote', p.img, p.alt) : said.append(p.text ?? '');
  return el;
}

/** The feed in a box. take() is given what the program sends at /talk. */
export function Feed(box, who) {
  box.classList.add('talk', who);
  const list = add(box, 'div', 'list'), lines = new Map(); let wait = [], timer = null, last = 0;
  const put = still => {
    timer = null; last = performance.now(); const fresh = wait.slice(-KEEP), before = list.offsetHeight, late = new DOMMatrix(getComputedStyle(list).transform).m42; wait = [];
    for (const m of fresh) { if (lines.has(m.id)) continue; const el = line(m); lines.set(m.id, {m, el}); list.append(el); if (!still) el.animate([{opacity: 0}, {opacity: 1}], {duration: 240}); }
    const rise = Math.min(box.clientHeight, late + list.offsetHeight - before);
    for (const [id, {el}] of lines) { if (lines.size <= KEEP) break; el.remove(); lines.delete(id); }
    if (!still && rise > 0) list.animate([{transform: `translateY(${rise}px)`}, {transform: 'none'}], {duration: 340, easing: 'cubic-bezier(.2,.7,.2,1)'}); // from where the last ones have got to
  };
  const drop = hit => { wait = wait.filter(m => !hit(m)); for (const [id, {m, el}] of lines) if (hit(m)) { el.remove(); lines.delete(id); } };
  return {take({gone, add: more = []}) {
    const whole = gone?.all && !gone.from; // the first word of every connection: what has been said so far
    if (whole) { const ids = new Set(more.map(m => m.id)); drop(m => !ids.has(m.id)); }
    else if (gone) drop(m => gone.all ? m.from === gone.from : gone.id ? m.id === gone.id : m.from === gone.from && m.user === gone.user);
    if (!more.length) return;
    wait.push(...more); if (wait.length > KEEP) wait = wait.slice(-KEEP);
    if (whole) { clearTimeout(timer); put(true); } else timer ??= setTimeout(put, Math.max(0, last + PAUSE - performance.now()));
  }};
}

// ---------- the show ----------
const PEOPLE = [['teapot_russell', '#1e2bd8', 'twitch'], ['Лёша физик', null, 'youtube', 'member'], ['marmelad', '#ff69b4', 'twitch', 'vip'], ['nightowl', '#5fa0ff', 'twitch', 'mod'], ['Дед Архимед', null, 'youtube'], ['kotleta', '#ff4500', 'twitch'], ['Аня К', null, 'youtube'], ['Борода', '#00ff00', 'twitch']];
const LUL = {img: 'https://static-cdn.jtvnw.net/emoticons/v2/425618/default/dark/3.0', alt: 'LUL'}, KAPPA = {img: 'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/3.0', alt: 'Kappa'};
const SAID = {
  kortik: [[0, 'всем привет'], [1, 'а новый год на стриме встречаем?'], [2, 'я взял три брошюрки, раздал соседям'], [3, 'соседи просят ещё ', LUL], [4, 'что почитать на праздники?'], [5, 'Докинза'], [6, 'у меня салат, я слушаю 🥗'], [7, 'что в брошюре?'], [2, LUL, LUL], [1, 'на новый микрофон', '500 ₽'], [0, '@Лёша физик спасибо!'], [3, 'ого, список сам обновился'], [4, 'Если свободы воли нет, то и на стрим я сегодня пришёл не сам. Получается, это вообще не моя заслуга, а стечение обстоятельств'], [6, 'а кто это сверху на картинке'], [5, 'ставлю на свободу воли ', KAPPA], [7, 'стрим сегодня про стол?'], [0, 'привет из Томска']],
  kitrok: [[0, 'всем бип-боп'], [1, 'какую игру сегодня?'], [2, 'а где Кортик'], [3, 'Кортик об этом молчит ', KAPPA], [4, 'другой стороной вставь'], [5, 'протри ваткой'], [2, LUL, LUL], [6, 'на картридж', '300 ₽'], [7, 'слева был сундук, вернись'], [0, 'с наступающим, Китрок 🎄'], [4, 'Я эту игру в детстве так и не прошёл, у нас на картридже был битый последний уровень'], [1, 'бип-боп']],
};
export function demo(feed, who) {
  let n = 0;
  const next = () => {
    const [by, ...rest] = SAID[who][n % SAID[who].length], [name, color, from, role = ''] = PEOPLE[by], money = /₽$/.test(rest.at(-1)) ? rest.pop() : null;
    return {id: 'show' + n++, from, user: name, name, color, badges: [], role, parts: rest.map(p => p.img ? p : {text: p}), money, at: Date.now()};
  };
  feed.take({gone: {all: true}, add: Array.from({length: SAID[who].length * 2}, next)});
  const more = () => { feed.take({add: [next()]}); setTimeout(more, 1800 + Math.random() * 3200); }; setTimeout(more, 2500);
}

if (document.body.dataset.page === 'chat') {
  const ask = new URLSearchParams(location.search), who = ask.get('who') === 'kitrok' ? 'kitrok' : 'kortik', feed = Feed(add(document.body, 'div', ''), who);
  const connect = () => { const s = new EventSource('/talk'); s.onmessage = e => feed.take(JSON.parse(e.data)); s.onerror = () => { if (s.readyState === EventSource.CLOSED) setTimeout(connect, 2000); }; }; // otherwise it comes back by itself
  Promise.all([620, 850].map(w => document.fonts.load(`${w} 30px Sofia`, 'Аa1₽'))).catch(() => {}).then(() => ask.has('demo') ? demo(feed, who) : connect());
}
