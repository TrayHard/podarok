// The gift: the first start leads him by the hand, one thing at a time. The same step mends OBS later.
import {html, useEffect, useRef, useState, Icon, IconButton, Segments, Toast, plural, run, say} from './lib.js';
import {NAMES} from './board.js';
import {Channels, KeyField, SERVICES, Three, catchKey, none, site, talks, useKey} from './setup.js';

const LINE = {donationalerts: 'DonationAlerts', donatepay: 'DonatePay', chat: 'Чат', names: 'Имена', obs: 'OBS'}, ORDER = ['gift', 'inside', ...Object.keys(LINE), 'ready'];
const PLACE = 'gong-guide', kept = () => { try { return JSON.parse(localStorage[PLACE]); } catch { return {}; } }; // he may close the program half way
const OBS_SITE = 'https://obsproject.com/ru/download';
const ready = {
  donationalerts: s => s.services.donationalerts.state === 'on', donatepay: s => s.services.donatepay.state === 'on', names: s => s.people.list.length > 0, obs: s => s.obs.state === 'done',
  chat: s => ['youtube', 'twitch'].some(from => ['on', 'rest'].includes(talks(from, s.chat.state[from]).lamp)),
};

/** only: nothing but the step of OBS. end(): away with it, for now or for good. */
export function Guide({s, only, end}) {
  const [{at, not = []}, set] = useState(() => { const was = kept(); return only ? {at: 'obs'} : ORDER.includes(was.at) ? was : {at: s.guide.done ? Object.keys(LINE).find(k => !ready[k](s)) ?? 'donationalerts' : 'gift'}; }), n = ORDER.indexOf(at);
  useEffect(() => { if (!only) localStorage[PLACE] = JSON.stringify({at, not}); }, [at, not]);
  useEffect(() => say(null), [at]); // a word about the last step is not about this one
  useEffect(() => { const key = e => { if (e.key === 'Escape') end(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); });
  const nav = {
    only, end, not, go: at => set({at, not}), back: only || n < 1 ? null : () => set({at: ORDER[n - 1], not}), next: () => only ? end() : set({at: ORDER[n + 1], not: not.filter(k => k !== at)}), never: () => set({at: ORDER[n + 1], not: [...new Set([...not, at])]}),
    finish: async () => { if (!s.guide.done && !await run('guideDone')) return; delete localStorage[PLACE]; end(); },
  };
  const Step = {gift: Gift, inside: Inside, donationalerts: Key, donatepay: Key, chat: Chat, names: Names, obs: Obs, ready: Ready}[at];
  return html`<div class=${`guide at-${at}`}><div class="sky"></div>${['gift', 'ready'].includes(at) && html`<${Snow} />`}
    ${at !== 'gift' && html`<header>${only ? html`<h1>OBS</h1>` : html`<${Lights} s=${s} at=${at} not=${not} go=${nav.go} />`}</header>`}
    <${IconButton} n="close" size=${24} class="round shut" label=${only || s.guide.done ? 'Закрыть' : 'Закрыть, продолжить можно потом'} onClick=${end} />
    <${Step} key=${at} id=${at} s=${s} nav=${nav} /><${Toast} /></div>`;
}

const FLAKES = Array.from({length: 26}, (_, i) => ({left: `${(i * 37.7) % 100}%`, '--size-of': `${.22 + (i * 7 % 5) * .07}rem`, '--drift': `${(i % 2 ? 1 : -1) * (1 + i % 4)}rem`, animationDuration: `${11 + i * 5 % 9}s`, animationDelay: `${-(i * 3.1) % 19}s`}));
const Snow = () => html`<div class="sky snow">${FLAKES.map(style => html`<i style=${style}></i>`)}</div>`; // .sky: moves as seldom as the stars do, see calm()

/** A string of lights: one for every step, lit when it is done. */
function Lights({s, at, not, go}) {
  const keys = Object.keys(LINE), n = keys.indexOf(at);
  return html`<p class="count">${n < 0 ? at === 'ready' ? '' : 'Пять шагов' : `Шаг ${n + 1} из ${keys.length}`}</p><nav class="lights" aria-label="Шаги">${keys.map((k, i) => { const ok = ready[k](s), no = !ok && not.includes(k); return html`<button type="button" key=${k} class=${`${ok ? 'lit' : ''} c${i}`} aria-current=${k === at ? 'step' : undefined} title=${ok ? 'Готово' : no ? 'Не нужно' : ''} onClick=${() => go(k)}>
    <svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 2Q50 26 100 2" /></svg><svg class="bulb" viewBox="0 0 24 34" aria-hidden="true"><path class="cap" d="M8.500 1h7v7h-7z" /><path class="glass" d="M12 8c5 0 8.500 4 8.500 9.500S16 32 12 32 3.500 23 3.500 17.500 7 8 12 8z" />${ok && html`<path class="mark" d="M8 19l3 3.200 5.500-6.200" />`}${no && html`<path class="mark" d="M8.500 19h7" />`}</svg><span>${LINE[k]}</span></button>`; })}</nav>`;
}

/** Enter is the main button, unless another one is chosen. */
function useEnter(act) {
  const latest = useRef(); latest.current = act;
  useEffect(() => { const key = e => { if (e.key !== 'Enter' || e.repeat || e.target.closest?.('button,a,input,textarea')) return; e.preventDefault(); latest.current(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, []);
}
/** One screen: what it is about, the middle that scrolls, the buttons that are always seen. main and more: {text, icon, act, soft}. */
function Page({nav, title, text, main, more = [], back = nav.back, children}) {
  useEnter(() => main?.act());
  const button = (b, kind) => html`<button type="button" key=${kind + b.text} class=${kind} onClick=${b.act}>${b.icon && html`<${Icon} n=${b.icon} size=${22} />`}${b.text}</button>`;
  return html`<div class="middle"><div class="in"><h2>${title}</h2>${text && html`<p class="lead">${text}</p>`}${children}</div></div>
    <footer>${back && button({text: 'Назад', icon: 'back', act: back}, 'soft')}<span></span>${more.map(b => button(b, 'soft'))}${main && button(main, main.soft ? 'soft' : 'main')}</footer>`;
}
const FORWARD = nav => ({text: 'Дальше', act: nav.next});

// ---------- the gift ----------
function Gift({nav}) {
  const [open, setOpen] = useState(false), go = () => { if (open) return; setOpen(true); run('obsLook'); };
  useEnter(go);
  useEffect(() => { if (!open) return; const t = setTimeout(nav.next, 1900); return () => clearTimeout(t); }, [open]);
  const hide = e => { e.target.hidden = true; };
  return html`<div class=${`gift ${open ? 'open' : ''}`}><div class="scene"><img src="art/gift.webp" alt="" onError=${hide} /><img class="after" src="art/gift-open.webp" alt="" onError=${hide} /></div><div class="wish"><h2>С Новым годом!</h2><button type="button" class="main" disabled=${open} onClick=${go}><${Icon} n="gift" size=${26} />Открыть подарок</button></div></div>`;
}
const INSIDE = [
  ['guide-kortik', 'Сцены Кортика', 'Начало, просмотр, аукцион, разговор, перерыв и конец'],
  ['guide-kitrok', 'Сцены Китрока', 'Начало, игра, разговор, перерыв и конец'],
  [null, 'Панель в OBS', 'Надписи, счётчики, бинго, сбор и таймер. Кортик и Китрок переключаются одной кнопкой'],
];
const Inside = ({nav}) => html`<${Page} nav=${nav} title="Оформление для ваших стримов" text="Подключим за пять шагов. Любой можно пропустить. Прежние сцены останутся." main=${{text: 'Начать', act: nav.next}}>
  <ul class="cards">${INSIDE.map(([art, name, text]) => html`<li key=${name}>${art ? html`<img src=${`art/${art}.webp`} alt="" />` : html`<${ObsPicture} mark="panel" />`}<b>${name}</b><p>${text}</p></li>`)}</ul></${Page}>`;

// ---------- the keys ----------
/** A page of a site, as a sketch: only the words that are really there. */
const Sketch = ({address, children}) => html`<svg class="sketch" viewBox="0 0 280 158" aria-hidden="true"><rect class="win" x="1" y="1" width="278" height="156" rx="10" /><path class="top" d="M1 27V11A10 10 0 0111 1h258a10 10 0 0110 10v16z" /><circle cx="14" cy="14" r="3.200" /><circle cx="25" cy="14" r="3.200" /><circle cx="36" cy="14" r="3.200" /><rect class="address" x="50" y="6" width="216" height="16" rx="8" /><text class="small" x="60" y="18">${address}</text>${children}</svg>`;
const Hand = ({x, y}) => html`<path class="hand" transform=${`translate(${x} ${y})`} d="M0 0l3.200 19 4.600-5 4.800 8.500 4.600-2.600-4.800-8.400 6.600-1.300z" />`;
const Dots = ({x, y, n}) => Array.from({length: n}, (_, i) => html`<circle class="dot" cx=${x + i * 8} cy=${y} r="2.500" />`);
const bars = (list, x, y, step) => list.map((w, i) => html`<rect class="bar" x=${x} y=${y + i * step} width=${w} height="6" rx="3" />`);
const Entry = ({name, chosen, children}) => html`<text class="name" x="28" y="66">${name}</text><rect class=${`field ${chosen ? 'on' : ''}`} x="28" y="76" width="224" height="30" rx="6" />${children}`;
const copied = (address, name) => html`<${Sketch} address=${address}><${Entry} name=${name} chosen=${true}><rect class="chosen" x="36" y="82" width="126" height="18" rx="2" />${bars([112], 43, 88, 0)}</${Entry}><g class="keys"><rect x="82" y="118" width="46" height="26" rx="6" /><text x="105" y="136">Ctrl</text><text class="plus" x="140" y="136">+</text><rect x="152" y="118" width="30" height="26" rx="6" /><text x="167" y="136">C</text></g></${Sketch}>`;
const KEYS = {
  donationalerts: {
    why: 'Чтобы донаты приходили в программу, нужен ключ с сайта. Там он называется «Секретный токен».',
    ways: () => [
      [html`<${Sketch} address="donationalerts.com"><path class="side" d="M2 28h66v128H11a9 9 0 01-9-9z" />${bars([40, 48, 34, 44], 12, 44, 18)}<text class="big" x="84" y="58">Основные настройки</text>${bars([150, 120], 84, 74, 14)}<rect class="side" x="84" y="106" width="168" height="30" rx="6" /></${Sketch}>`, 'Откройте сайт', 'Попросит войти, войдите как обычно'],
      [html`<${Sketch} address="donationalerts.com"><${Entry} name="Секретный токен"><${Dots} x=${42} y=${91} n=${12} /><rect class="press" x="150" y="80" width="98" height="22" rx="5" /><text class="onpress" x="199" y="95">Показать токен</text></${Entry}><${Hand} x=${214} y=${97} /></${Sketch}>`, 'Нажмите «Показать токен»', 'Сброс не нажимайте: виджеты в OBS отключатся', 'never'],
      [copied('donationalerts.com', 'Секретный токен'), 'Выделите его и нажмите Ctrl+C', 'И вернитесь сюда'],
    ],
  },
  donatepay: {
    why: 'То же самое, если пользуетесь DonatePay. Там ключ называется «API ключ».',
    ways: address => [
      [html`<${Sketch} address=${address}><path class="side" d="M2 28h78v128H11a9 9 0 01-9-9z" />${bars([44, 52, 38], 12, 42, 17)}<rect class="press" x="8" y="92" width="66" height="22" rx="5" /><text class="onpress" x="41" y="107">API</text>${bars([48], 12, 126, 0)}<text class="big" x="98" y="62">API</text>${bars([140, 110, 126], 98, 78, 14)}</${Sketch}>`, 'Откройте сайт', 'Попросит войти, войдите как обычно'],
      [html`<${Sketch} address=${address}><${Entry} name="API ключ" chosen=${true}>${bars([150], 40, 88, 0)}</${Entry}><${Hand} x=${166} y=${96} /></${Sketch}>`, 'Найдите «API ключ»', 'Ключ из ссылки виджета не подойдёт, это другой'],
      [copied(address, 'API ключ'), 'Выделите его и нажмите Ctrl+C', 'И вернитесь сюда'],
    ],
  },
};
const Hidden = ({live}) => html`<p class=${`hidden ${live ? 'live' : ''}`}><${Icon} n=${live ? 'warn' : 'hide'} size=${26} />${live ? html`<span><b>В OBS идёт эфир или запись.</b> На сайте ключ увидят зрители. Вернитесь к этому шагу после.</span>` : html`<span><b>Не делайте это на стриме:</b> на сайте ключ виден. Здесь он не покажется никогда.</span>`}</p>`;
const Big = ({n = 'check', wait, name, text}) => html`<div class=${`big-state ${wait ? 'wait' : n === 'check' ? 'fine' : ''}`} role="status"><i>${!wait && html`<${Icon} n=${n} />`}</i><b>${name}</b>${text && html`<p>${text}</p>`}</div>`;
function Key({id, s, nav}) {
  const about = SERVICES[id], now = s.services[id], {state} = now, [region, setRegion] = useState(now.region ?? 'ru'), [went, setWent] = useState(false), found = id === 'donationalerts' && s.obs.found?.donationalerts, live = s.obs.live;
  const off = none(state), waits = off && (s.window ? s.catching === id : went), key = useKey(id, {region, on: off}), latest = useRef(); latest.current = s.catching === id;
  useEffect(() => () => { if (latest.current) run('keyStop'); }, []); // the clipboard is watched only while he looks at this
  const open = () => { setWent(true); if (s.window) catchKey(id, region); else window.open(site(id, region), '_blank'); }, {why, ways} = KEYS[id], bad = state === 'bad' && now.note;
  if (!off) return html`<${Page} nav=${nav} title=${about.name} main=${FORWARD(nav)}>${state === 'on' ? html`<${Big} name=${found ? 'Уже подключил' : 'На связи'} text=${found ? 'Ключ нашёлся в вашем OBS, делать ничего не нужно' : 'Донаты будут приходить в программу'} />`
    : state === 'lost' ? html`<${Big} n="warn" name="Нет связи с сайтом" text=${`${now.note ? `${now.note}. ` : ''}Пробую снова сам, можно идти дальше`} />` : html`<${Big} wait=${true} name=${found ? 'Нашёл ключ в вашем OBS, подключаю' : 'Ключ принят, подключаю'} text=${`${now.note ? `${now.note}. ` : ''}Можно идти дальше, закончу сам`} />`}</${Page}>`;
  const change = r => { setRegion(r); setWent(false); if (s.catching === id) run('keyStop'); };
  return html`<${Page} nav=${nav} title=${about.name} text=${why} main=${live ? {text: 'Позже', act: nav.next} : {text: waits ? 'Открыть сайт ещё раз' : `Открыть ${about.name}`, icon: 'open', act: open, soft: waits}}
      more=${[{text: 'Не пользуюсь', act: nav.never}, live ? {text: `Открыть ${about.name}`, icon: 'open', act: open} : {text: 'Позже', act: nav.next}]}>
    ${id === 'donatepay' && html`<div class="which"><span>Ваш сайт</span><${Segments} label="Сайт DonatePay" list=${{ru: 'donatepay.ru', eu: 'donatepay.eu'}} now=${region} pick=${change} /></div>`}
    <ol class="ways">${ways('donatepay.' + region).map(([picture, name, text, kind]) => html`<li key=${name}>${picture}<b>${name}</b><small class=${kind}>${text}</small></li>`)}</ol>
    <div class=${`catching ${waits ? 'on' : ''} ${bad ? 'bad' : ''}`} role="status"><i>${bad && !waits && html`<${Icon} n="warn" />`}</i><p><b>${bad ? `${bad}.` : waits ? 'Жду ключ.' : 'Ключ уже скопирован?'}</b> ${bad ? 'Скопируйте его ещё раз, целиком' : waits ? 'Скопируете, и я подключу сам' : 'Вставьте его сюда'}</p><${KeyField} id=${id} ...${key} /></div>
    <${Hidden} live=${live} /></${Page}>`;
}

// ---------- the chat ----------
function Chat({s, nav}) {
  const line = (name, now, fields) => html`<div class="talk" key=${name}><b>${name}</b><div>${fields}</div><small><i class=${`lamp ${now.lamp}`}></i>${now.word}</small></div>`;
  const lamps = ['twitch', 'youtube'].map(from => talks(from, s.chat.state[from]).lamp), title = lamps.includes('on') || lamps.includes('rest') && !lamps.includes('wait') && !lamps.includes('lost') ? 'Чат уже подключён' : lamps.includes('lost') ? 'Чат пока без связи' : 'Подключаю чат';
  return html`<${Page} nav=${nav} title=${title} text="Проверьте, что каналы ваши. Входить никуда не нужно." main=${{text: 'Всё верно', icon: 'check', act: nav.next}} more=${[{text: 'Позже', act: nav.next}]}>
    <ul class="both">${Object.entries(NAMES).map(([who, name]) => html`<li key=${who} class=${who}><h3><img src=${who === 'kortik' ? 'art/face.webp' : 'art/kitrok.webp'} alt="" />${name}</h3><${Channels} s=${s} who=${who} line=${line} brief=${true} /></li>`)}</ul>
    <p class="hint">«Ждёт эфира» это нормально: у YouTube чат появляется вместе со стримом. Super Chat оттуда сам идёт в сбор и на аукцион.</p></${Page}>`;
}

// ---------- the names on the scenes ----------
const FORM = s => [['App Name', 'Stream subscribers'], ['Description', 'Stream subscribers'], ['Author or Company Name', s.chat.all.kortik.youtube[0]?.replace('@', '') || 'Kortik'], ['Redirect URIs', 'http://localhost'], ['Client API Version', '2', true]];
const PATREON = [['Client ID', true], ['Client Secret', true], ['Creator’s Access Token', false], ['Creator’s Refresh Token', true]];
function Names({s, nav}) {
  const [way, setWay] = useState(null), [text, setText] = useState(''), count = s.people.list.length, lines = text.split('\n').filter(t => t.trim()).length;
  const add = async () => { if (await run('peopleAdd', {names: text})) { setText(''); say({text: 'Имена на заставках'}); } };
  if (way) return html`<${Patreon} s=${s} nav=${nav} back=${() => setWay(null)} />`;
  const {state} = s.services.patreon;
  return html`<${Page} nav=${nav} title="Имена на заставках" text="Те, кто поддерживает вас каждый месяц. Это по желанию." main=${lines ? {text: `Добавить ${plural(lines, 'имя', 'имени', 'имён').replace('1 имя', 'имя')}`, icon: 'plus', act: add} : {text: count ? 'Дальше' : 'Потом', act: nav.next}} more=${lines ? [{text: 'Потом', act: nav.next}] : []}>
    <div class="names"><img src="art/guide-names.webp" alt="" /><div><label for="names">Вставьте имена списком</label><textarea id="names" value=${text} rows="6" placeholder=${'Каждое с новой строки'} onInput=${e => setText(e.target.value)}></textarea>
      ${count > 0 && html`<p class="hint has"><${Icon} n="check" />В списке: ${plural(count, 'имя', 'имени', 'имён')}. Уровни меняются в Настройках, раздел «Подписчики»</p>`}
      <button type="button" class="other" onClick=${() => setWay('patreon')}><i class=${`lamp ${state}`}></i><p><b>${state === 'on' ? 'Patreon на связи' : 'Или подключить Patreon'}</b><small>${state === 'on' ? 'Имена приходят сами' : 'Имена будут приходить сами'}</small></p><${Icon} n="down" /></button></div></div></${Page}>`;
}
function Patreon({s, nav, back}) {
  const now = s.services.patreon, off = none(now.state), bad = now.state === 'bad', wrong = useRef(), [went, setWent] = useState(false), key = useKey('patreon', {on: off}), copy = async text => { await navigator.clipboard.writeText(text); say({text: `Скопировано: ${text}`}); };
  useEffect(() => { if (bad) wrong.current.scrollIntoView({block: 'center'}); }, [bad]); // the keys are at the bottom of a long page
  if (!off) return html`<${Page} nav=${nav} back=${back} title="Patreon" main=${FORWARD(nav)}>${now.state === 'on' ? html`<${Big} name="На связи" text="Имена приходят сами" />` : now.state === 'lost' ? html`<${Big} n="warn" name="Нет связи с Patreon" text="Пробую снова сам. Проверьте интернет или идите дальше" />` : html`<${Big} wait=${true} name="Подключаю Patreon" />`}</${Page}>`;
  return html`<${Page} nav=${nav} back=${back} title="Patreon" text="Делается один раз. Нужны три ключа, вот где они." more=${[{text: 'Потом', act: nav.next}]}>
    <ol class=${`path ${went ? '' : 'fresh'}`}><li><div><b>Откройте сайт и нажмите «Create Client»</b><button type="button" class=${went ? 'soft' : 'main'} onClick=${() => { setWent(true); window.open(SERVICES.patreon.get, '_blank'); }}><${Icon} n="open" size=${22} />Открыть Patreon</button></div></li>
      <li><div><b>Заполните форму, необязательные поля оставьте пустыми</b><dl>${FORM(s).map(([name, value, pick]) => html`<div key=${name}><dt>${name}</dt><dd>${value}</dd>${pick ? html`<small>выберите</small>` : html`<button type="button" class="soft" aria-label=${`Скопировать для ${name}`} onClick=${() => copy(value)}><${Icon} n="copy" />Скопировать</button>`}</div>`)}</dl></div></li>
      <li><div><b>Раскройте созданное стрелкой у названия</b><${Sketch} address="patreon.com"><text class="big" x="22" y="50">Stream subscribers</text><path class="arrow" d="M236 41l8 8 8-8" /><circle class="ring" cx="244" cy="45" r="13" />${PATREON.map(([name, needed], i) => html`<g class=${needed ? '' : 'no'}><text class="name" x="22" y=${78 + i * 20}>${name}</text>${needed ? bars([82], 170, 72 + i * 20, 0) : html`<text class="skip" x="170" y=${78 + i * 20}>не нужен</text>`}</g>`)}</${Sketch}></div></li>
      <li><div><b>Три ключа по одному: скопировали там, вернулись, нажали «Вставить»</b>${bad && html`<div class="catching bad" role="status" ref=${wrong}><i><${Icon} n="warn" /></i><p><b>${now.note}</b></p></div>`}<ul class="three"><${Three} id="patreon" ...${key} /></ul></div></li></ol>
    <${Hidden} live=${s.obs.live} /></${Page}>`;
}

// ---------- OBS ----------
const HEAD = {todo: 'Поставлю сцены и панель в OBS', close: 'Закройте OBS, дальше всё сделаю я', work: 'Собираю сцены и панель', open: 'Открываю OBS', done: 'OBS готова', bad: 'Не получилось', none: 'OBS на этом компьютере не нашлась'};
function Obs({s, nav}) {
  const {state, note, live, name} = s.obs, latest = useRef(), built = ['open', 'done'].includes(state), own = note && !(state === 'close' && note.startsWith('Закройте')); latest.current = state;
  const start = () => run('obsSetup');
  useEffect(() => { if (state === 'todo' && !note) start(); return () => { if (latest.current === 'close') run('obsLater'); }; }, []); // nothing happens to OBS while he is not looking at this step
  const [title, ...rest] = state === 'bad' ? [HEAD.bad, note] : own ? note.split(/(?<=[.?!])\s+/) : [HEAD[state]];
  const text = rest[0] ? rest.join(' ') : {close: live ? 'Сейчас идёт эфир или запись. Закончите, я подожду.' : 'Крестик справа вверху, как обычно.', none: 'Это бесплатная программа для стрима. Поставьте её, откройте один раз и вернитесь сюда.', done: `Прежний набор сцен${name ? ` «${name}»` : ''} цел: он в меню «Коллекция сцен».`}[state];
  const later = {text: nav.only ? 'Не сейчас' : 'Позже', act: nav.next};
  const main = state === 'done' ? {text: nav.only ? 'Понятно' : 'Дальше', act: nav.next} : state === 'none' ? {text: 'Скачать OBS', icon: 'open', act: () => window.open(OBS_SITE, '_blank')} : ['todo', 'bad'].includes(state) ? {text: state === 'bad' ? 'Ещё раз' : 'Подключить', act: start} : null;
  const tick = (name, ok, busy) => html`<li class=${ok ? 'ok' : busy ? 'busy' : ''}><i>${ok && html`<${Icon} n="check" />`}</i>${name}</li>`;
  return html`<${Page} nav=${nav} title=${title.replace(/\.$/, '')} text=${text} main=${main} more=${state === 'none' ? [{text: 'Проверить ещё раз', act: start}, later] : state === 'open' ? [{text: 'Дальше', act: nav.next}] : ['work', 'done'].includes(state) ? [] : [later]}>
    <div class="obs-step">${state === 'none' ? html`<i class="absent"><${Icon} n="screen" /></i>` : html`<${ObsPicture} mark=${state === 'close' ? 'close' : built || note?.startsWith('Панель') ? 'panel' : 'scenes'} />`}
      ${!['none', 'bad'].includes(state) && html`<ul class="done-list" role="status">${tick('Набор сцен «Кортик»', built, state === 'work' && !note)}${tick('Набор сцен «Китрок»', built, state === 'work' && !note)}${tick('Панель «Гонг»', built, state === 'work' && !note)}${tick('OBS открыта', state === 'done', state === 'open')}</ul>`}</div></${Page}>`;
}

/** The window of OBS in a few lines. mark: what to look at: close | panel | scenes | switch. */
function ObsPicture({mark}) {
  const side = ['panel', 'switch'].includes(mark), wide = side ? 206 : 300, on = m => mark === m ? 'on' : '', line = (x, y, w, c = '') => html`<rect class=${`ln ${c}`} x=${x} y=${y} width=${w} height="5" rx="2.5" />`, dock = (x, y, w, h, c = '') => html`<rect class=${`dock ${c}`} x=${x} y=${y} width=${w} height=${h} rx="5" />`;
  return html`<svg class="obs-pic" viewBox="0 0 320 206" aria-hidden="true"><rect class="win" x="1" y="1" width="318" height="204" rx="11" />
    <circle class="logo" cx="17" cy="15" r="6" />${line(29, 12.5, 40)}
    <g class=${`cross ${on('close')}`}><circle cx="301" cy="15" r="10" /><path d="M297 11l8 8M305 11l-8 8" /></g>
    ${dock(10, 30, wide, 106, 'view')}${side ? html`<image href="art/guide-kortik.webp" x="12" y="32" width=${wide - 4} height="102" preserveAspectRatio="xMidYMid slice" />` : html`<path class="cam" d="M128 134c0-20 12-28 32-28s32 8 32 28zM160 60a19 21 0 010 42 19 21 0 010-42z" />`}
    ${dock(10, 143, 92, 53, on('scenes'))}${[0, 1, 2, 3].map(i => line(18, 151 + i * 11, [62, 48, 68, 40][i], on('scenes')))}
    ${dock(109, 143, side ? 107 : 92, 53)}${[0, 1, 2].map(i => line(117, 152 + i * 13, [50, 64, 38][i]))}${!side && html`${dock(208, 143, 102, 53)}${[0, 1, 2].map(i => line(216, 152 + i * 13, [80, 58, 70][i]))}`}
    ${side && html`<image href="art/guide-panel.webp" x="223" y="30" width="87" height="166" preserveAspectRatio="xMidYMin slice" /><rect class="frame" x="223" y="30" width="87" height="166" rx="4" />`}
    ${mark === 'switch' && html`<rect class="ring" x="222" y="29" width="89" height="18" rx="5" />`}</svg>`;
}

// ---------- the end ----------
function Ready({s, nav}) {
  const {state} = s.obs, ok = ['done', 'open', 'work'].includes(state), rest = Object.keys(LINE).filter(k => k !== 'obs' && !ready[k](s) && !nav.not.includes(k)).map(k => LINE[k]);
  const left = rest.length > 0 && html`<p class="hint">Осталось на потом: ${rest.join(', ')}. Это в Настройках, раздел «Подключения».</p>`;
  if (!ok) return html`<${Page} nav=${nav} title="Почти готово" text="Осталась OBS: без этого шага в ней не будет ни сцен, ни панели." main=${{text: 'Вернуться к OBS', act: () => nav.go('obs')}} more=${[{text: 'Закончить без OBS', act: nav.finish}]}><div class="obs-step"><${ObsPicture} mark="scenes" /></div>${left}</${Page}>`;
  return html`<${Page} nav=${nav} title="Готово" main=${{text: 'Готово', icon: 'check', act: nav.finish}}>
    <div class="ready"><${ObsPicture} mark="switch" /><ul>
      <li><${Icon} n="board" /><p><b>Панель справа в OBS</b><small>Надписи, счётчики, бинго, сбор и таймер</small></p></li>
      <li><${Icon} n="people" /><p><b>Кортик или Китрок</b><small>Кнопка наверху панели меняет и сцены, и надписи</small></p></li>
      <li><${Icon} n="play" /><p><b>Дальше открывайте только OBS</b><small>«Гонг» запустится вместе с ней сам</small></p></li></ul></div>${left}</${Page}>`;
}
