import {html, render, useEffect, useLayoutEffect, useMemo, useRef, useState, Cash, Dialog, Field, Icon, IconButton, Key, Row, Segments, Toast, calm, cash, clock, isSign, letter, minutes, number, obs, page, parseClock, percent, plural, run, say, signed, useGlide, useLarge, useLeft, useServer} from './lib.js';
import {WheelPicture, layout, moment, release, under} from './wheel.js';
import {Board, Who as OnAir} from './board.js';
import {Guide} from './guide.js';
import {Joined, Links, MONEY_FROM, SERVICES, STATE, joining} from './setup.js';
import {People} from './people.js';
import {click, gong, listen, prepare, setVolume, spinning} from './sound.js';

const WHY = {none: 'среди лотов нет', maybe: 'похоже, но не точно', many: 'несколько лотов сразу', new: 'такого лота ещё нет', me: 'решаете вы', late: 'пришёл после конца времени', test: 'проверочный, денег нет', back: 'вернули сюда'};
const SEEMS = {...WHY, link: 'ссылка на ролик', name: 'название совпало', words: 'по словам подходит только этот лот', ai: 'похоже на этот лот', reading: 'ищу подходящий лот'};
const seems = d => d.hints?.seems ?? d.why;
const why = d => [d.why !== 'me' && d.hints?.seems ? WHY[d.why] : null, seems(d) !== 'none' ? SEEMS[seems(d)] : d.hints?.lots.length ? 'назван неточно' : d.message ? SEEMS.none : null].filter(Boolean).join(', ');
const TRUST = {me: ['Решаю всё сам', 'Программа только подсказывает'], both: ['Вместе', 'Донаты на известные лоты программа раскладывает сама, о новых лотах спрашивает вас'], all: ['Решает программа', 'Новые лоты программа тоже заводит сама. Она может принять приветствие за лот']};
const SOUNDS = {top: 'Волчок', ticks: 'Щелчки', file: 'Свой файл', off: 'Без звука'};
const SIGNS = {atom: 'Наука', space: 'Космос', mind: 'Разум', faith: 'Религия', politics: 'Политика', history: 'История', news: 'Новости', debate: 'Спор', film: 'Кино', humor: 'Юмор', game: 'Игра', animals: 'Животные'};
/** Who gave the money: the name the streamer wrote, or the one that came. */
const sent = d => d.service === 'hand' ? 'Вписано вручную' : d.name, giver = d => d.who ?? sent(d);
const hour = t => new Date(t).toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'});
const byValue = lots => [...lots].sort((a, b) => b.value - a.value || a.at - b.at);
const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
/** Does it and offers the way back. */
const act = async (name, args, text) => { const done = await run(name, args); if (done && text) say({text, label: 'Отменить', act: back}); return done; };
const again = async () => { if (await run('redo')) say({text: 'Возвращено', label: 'Отменить', act: back}); };
const back = async () => { if (await run('undo')) say({text: 'Отменено', label: 'Вернуть', act: again}); };
const over = (l, s) => s.limit > 0 && minutes(l.long) > s.limit;
const how = d => d.how === 'link' ? 'по ссылке на ролик' : d.how === 'name' ? 'название совпало' : d.how === 'words' ? 'эти слова есть только в этом лоте' : d.by === 'ai' ? `узнан по словам «${d.how ?? d.message}»` : d.by === 'you' ? 'ваше решение' : '';

const KEYS = {Space: 'go', ArrowUp: 'more', Equal: 'more', NumpadAdd: 'more', ArrowDown: 'less', Minus: 'less', NumpadSubtract: 'less'};
let setOver = () => {}; // what floats over everything: the large picture or the menu of a lot
function App() {
  const s = useServer();
  const [dialog, open] = useState(null), [board, setBoard] = useState(false), [float, setFloat] = useState(null), [edit, setEdit] = useState(null), [asked, ask] = useState(null), [aside, setAside] = useState(null), begun = useRef(false);
  setOver = setFloat;
  useEffect(() => { if (s) try { setVolume(s.sound.volume); } catch {} }, [s?.sound.volume]);
  useEffect(() => { if (s?.sound.spin === 'top' && !obs) prepare(); }, [s?.sound.spin]);
  useLayoutEffect(() => { document.documentElement.classList.toggle('plain', s?.style === 'plain'); }, [s?.style]);
  useEffect(calm, []);
  useEffect(() => { // the panel inside OBS opens this window at the page it needs: #link
    const go = () => { const page = location.hash.slice(1); if (obs || !Object.hasOwn(PAGES, page)) return; history.replaceState(null, '', location.pathname + location.search); open({kind: 'settings', page}); };
    go(); addEventListener('hashchange', go); return () => removeEventListener('hashchange', go);
  }, []);
  const latest = useRef(); latest.current = {s, dialog};
  useEffect(() => {
    if (obs) return;
    let tabbed = false; // the browser calls a button pressed with the mouse "chosen from the keyboard" as soon as any key goes down, and the space bar would press it again
    const mouse = () => { tabbed = false; }, key = e => {
      if (e.code === 'Tab') tabbed = true;
      const {s, dialog} = latest.current;
      if (e.code === 'Escape') setFloat(null);
      if (!s || typing() || document.querySelector('.guide')) return;
      if (!dialog && (e.ctrlKey || e.metaKey) && ['KeyZ', 'KeyY'].includes(e.code)) { e.preventDefault(); return e.shiftKey || e.code === 'KeyY' ? again() : back(); }
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('.menu')) return;
      if (!dialog && e.code === 'Escape' && s.view === 'wheel' && !(s.wheel && Date.now() < s.wheel.startedAt + s.wheel.seconds * 1000)) run('view', {view: 'lots'});
      const name = KEYS[e.code]; // in a window the arrows scroll its list, and a button chosen with Tab keeps the space bar
      if (!name || dialog && e.code.startsWith('Arrow') || name === 'go' && (e.repeat || tabbed && document.activeElement?.matches('button,a'))) return;
      e.preventDefault(); run('press', {key: name});
    };
    addEventListener('keydown', key); addEventListener('pointerdown', mouse); return () => { removeEventListener('keydown', key); removeEventListener('pointerdown', mouse); };
  }, []);
  const lots = useMemo(() => s ? byValue(s.lots) : [], [s]);
  useEffect(() => { if (dialog?.lot && s && !s.lots.some(l => l.id === dialog.lot)) open(null); }, [s, dialog]);
  if (!s) return null;
  begun.current ||= joining(s.obs?.state); // «done» is news only to those who saw it being done
  const trouble = joining(s.obs?.state) || s.obs?.state === 'todo' && s.obs.note || s.obs?.state === 'done' && begun.current; // «todo» without a word: he has said no
  // asked: 'all' | 'obs', what he wants to go through. aside: put away while OBS stands like this, true: until he asks.
  const guide = obs || !s.guide ? null : asked ?? (aside === true || s.view === 'wheel' ? null : !s.guide.done ? aside === null ? 'all' : null : aside !== s.obs.state && trouble ? 'obs' : null);
  const connectObs = () => { open(null); ask('obs'); run('obsSetup'); }, undoObs = () => { setAside(true); run('obsUndo'); }, whole = () => { open(null); ask('all'); };
  if (guide) return html`<${Guide} key=${guide} s=${s} only=${guide === 'obs'} end=${() => { ask(null); setAside(s.obs.state); }} />`;
  const wheel = s.view === 'wheel', lot = dialog?.lot && s.lots.find(l => l.id === dialog.lot), close = () => open(null);
  return html`<div class=${`stage ${obs ? 'obs' : ''}`}>
    <div class="sky">${STARS.map(([x, y, size, wait]) => html`<i style=${{left: x + '%', top: y + '%', width: size + 'rem', animationDelay: wait + 's'}}></i>`)}</div>
    ${!wheel && html`<${Header} s=${s} open=${open} guide=${!s.guide?.done && whole} board=${board} setBoard=${setBoard} /><main class=${board ? 'boarded' : ''}>
      <section class="lots">${lots.length ? html`<${Lots} s=${s} lots=${lots} open=${open} edit=${edit} setEdit=${setEdit} />` : html`<${Empty} s=${s} open=${open} />`}${!obs && html`<${Add} />`}<${Strip} s=${s} open=${open} /></section>
      <aside><${Timer} s=${s} total=${lots.reduce((a, l) => a + l.value, 0)} open=${open} />${board ? html`<${OnAir} s=${s} /><${Board} s=${s} />${!dialog && html`<${Toast} />`}` : html`<${Rules} s=${s} />`}</aside></main>`}
    ${wheel && html`<${Wheel} s=${s} lots=${lots} open=${open} />`}
    ${dialog?.kind === 'settings' && html`<${Settings} s=${s} asked=${dialog} connectObs=${connectObs} undoObs=${undoObs} guide=${whole} onClose=${close} />`}
    ${dialog?.kind === 'pick' && html`<${Pick} s=${s} ...${dialog} onClose=${dialog.from ? () => open(dialog.from) : close} />`}
    ${dialog?.kind === 'donations' && html`<${Donations} s=${s} open=${open} dialog=${dialog} onClose=${close} />`}
    ${dialog?.kind === 'who' && (lot || !dialog.lot) && html`<${Who} s=${s} l=${lot} open=${open} dialog=${dialog} onClose=${close} />`}
    ${lot && dialog.kind === 'picture' && html`<${Picture} s=${s} l=${lot} onClose=${close} />`}
    ${float?.menu && html`<${Menu} ...${float} />`}${float?.zoom && html`<${Zoom} s=${s} ...${float} />`}
    ${!dialog && (wheel || !board) && html`<${Toast} />`}
  </div>`;
}

const STARS = [[77.5, 7.4, 4, 0], [19.3, 11, 2.4, -3.1], [2.2, 3, 2.6, -5.4], [18, 80.8, 3.2, -1.7], [72.1, 91.6, 3, -6.2], [97.6, 95.8, 4, -4], [8.4, 72.4, 2.6, -7.3], [4.3, 43.1, 2.4, -2.3]]; // the painted stars of the sky
function Header({s, open, guide, board, setBoard}) {
  const [edit, setEdit] = useState(false), wait = s.donations.filter(d => d.status === 'ask').length;
  const face = s.face ?? (s.style === 'kortik' ? 'art/face.webp' : null);
  if (obs) return html`<header>${face && html`<img class="face" src=${face} alt="" />`}<h1>${s.title}</h1></header>`;
  return html`<header>
    <button type="button" class=${`face ${face ? '' : 'none'}`} title="Сменить картинку" aria-label="Сменить картинку" onClick=${() => choose('image/*', f => send('/picture?face=1', f))}>${face ? html`<img src=${face} alt="" />` : html`<${Icon} n="image" />`}</button>
    <h1>${edit ? html`<${Field} value=${s.title} aria-label="Название аукциона" maxlength="60" onDone=${t => { setEdit(false); if (t !== null && t !== s.title) run('settings', {title: t}); }} />` : html`<button type="button" title="Изменить название" onClick=${() => setEdit(true)}>${s.title}</button>`}</h1>
    <nav><button type="button" class="undo" disabled=${!s.undo} title=${s.undo ? `Отменить: ${s.undo} (Ctrl+Z)` : 'Отменять нечего'} aria-label="Отменить" onClick=${back}><${Icon} n="back" size=${22} /></button><button type="button" class="undo redo" disabled=${!s.redo} title=${s.redo ? `Вернуть: ${s.redo} (Ctrl+Shift+Z)` : 'Возвращать нечего'} aria-label="Вернуть" onClick=${again}><${Icon} n="back" size=${22} /></button>
      <button type="button" onClick=${() => open({kind: 'donations', tab: wait ? 'ask' : 'done'})}><${Icon} n="gift" />Донаты${wait > 0 && html`<b>${wait}</b>`}</button>
      <button type="button" aria-pressed=${board} title="Счётчики, бинго и сборы на экране стрима" onClick=${() => setBoard(!board)}><${Icon} n="board" />Табло</button>
      ${guide ? html`<button type="button" class="to-guide" onClick=${guide}><${Icon} n="gift" />Продолжить подключение</button>` : MONEY_FROM.map(k => [k, SERVICES[k]]).map(([k, v]) => html`<button type="button" key=${k} title=${STATE[s.services[k].state] ?? s.services[k].note} onClick=${() => open({kind: 'settings', page: 'link'})}><i class=${`lamp ${s.services[k].state}`}></i>${v.name}</button>`)}
      <button type="button" title="Настройки" aria-label="Настройки" onClick=${() => open({kind: 'settings'})}><${Icon} n="gear" size=${22} /></button></nav></header>`;
}

// ---------- the list of lots ----------
function Photo({art, name, big, children}) {
  const url = useLarge(big ? art : null) ?? art;
  if (!art) return html`<span class="tile none"><b>${letter(name)}</b>${children}</span>`;
  return isSign(art) ? html`<span class="tile sign"><img src=${art} alt="" />${children}</span>` : html`<span class="tile" style=${{backgroundImage: `url("${url}")`}}>${children}</span>`;
}

/** Hover shows the picture large, a press opens the video. A lot without a video asks for one. */
function Pic({l, s, big, open}) {
  const wait = useRef(), to = page(l), time = big && l.long && html`<time class=${over(l, s) ? 'over' : ''}>${l.long}</time>`, photo = html`<${Photo} art=${l.art} name=${l.name} big=${big}>${time}${l.guess && !obs && html`<i class="guess"><${Icon} n="ask" size=${16} /></i>`}</${Photo}>`;
  const leave = () => { clearTimeout(wait.current); setOver(f => f?.zoom ? null : f); };
  useEffect(() => leave, []);
  if (obs) return html`<span class="pic">${photo}</span>`;
  const enter = e => { if (!l.art) return; const at = e.currentTarget.getBoundingClientRect(); wait.current = setTimeout(() => setOver(f => f?.menu ? f : {zoom: l, at}), 120); };
  const props = {class: 'pic', onMouseEnter: enter, onMouseLeave: leave, onClick: e => { e.stopPropagation(); leave(); if (!to) { e.preventDefault(); open({kind: 'picture', lot: l.id}); } }};
  return to ? html`<a ...${props} href=${to} target="_blank" aria-label=${`Открыть: ${l.clip ?? l.name}`}>${photo}</a>` : html`<button type="button" ...${props} title=${l.art ? '' : 'Ролик не найден. Нажмите, чтобы выбрать ролик или картинку'} aria-label="Выбрать ролик или картинку">${photo}</button>`;
}
function Zoom({zoom: l, at, s}) {
  const wide = Math.min(innerWidth * 0.42, 900), high = wide * 9 / 16 + 5.5 * parseFloat(getComputedStyle(document.documentElement).fontSize), right = at.right + 14 + wide < innerWidth, x = right ? at.right + 14 : Math.max(10, at.left - wide - 14), y = Math.max(10, Math.min(innerHeight - high - 10, at.top + at.height / 2 - high / 2));
  return html`<div class="zoom" style=${{left: x + 'px', top: y + 'px', width: wide + 'px'}}><${Photo} art=${l.art} name=${l.name} big=${true} /><p><b>${l.clip ?? l.name}</b>${l.long && html`<span class=${over(l, s) ? 'over' : ''}>${l.long}</span>`}</p>${l.guess && html`<small>Ролик подобран по словам, может быть не тот. Сменить: правая кнопка мыши</small>`}</div>`;
}

const things = (l, s, open, setEdit) => [
  ['pencil', 'Изменить название', () => setEdit({id: l.id, what: 'name'})], ['equal', 'Изменить сумму', () => setEdit({id: l.id, what: 'sum'})],
  ...page(l) ? [['open', l.app.startsWith?.('yt:') ? 'Открыть ролик' : 'Открыть в Steam', () => window.open(page(l), '_blank')]] : [],
  ['image', 'Сменить ролик или картинку', () => open({kind: 'picture', lot: l.id})], ['people', 'Кто и сколько поставил', () => open({kind: 'who', lot: l.id})],
  ['merge', 'Объединить с другим лотом', () => open({kind: 'pick', title: `Объединить «${l.name}» с лотом`, without: l.id, onPick: to => act('lotMerge', {id: l.id, into: to}, 'Лоты объединены')})],
  ['trash', 'Убрать лот', () => act('lotDelete', {id: l.id}, `Лот «${l.name}» убран`)],
];
function Tools({l, s, open, setEdit}) { return html`<span class="tools">${things(l, s, open, setEdit).filter(t => ['image', 'people', 'merge', 'trash'].includes(t[0])).map(([n, t, f]) => html`<button type="button" key=${n} title=${t} aria-label=${t} onClick=${e => { e.stopPropagation(); f(); }}><${Icon} n=${n} size=${22} /></button>`)}</span>`; }
function Menu({menu, x, y}) {
  const box = useRef(), [at, set] = useState({left: x, top: y});
  useLayoutEffect(() => { const r = box.current.getBoundingClientRect(); set({left: Math.min(x, innerWidth - r.width - 8), top: Math.min(y, innerHeight - r.height - 8)}); box.current.querySelector('button').focus({focusVisible: false}); }, [x, y]);
  return html`<div class="shade" onMouseDown=${() => setOver(null)} onContextMenu=${e => { e.preventDefault(); setOver(null); }}><div class="menu" role="menu" ref=${box} style=${{left: at.left + 'px', top: at.top + 'px'}} onMouseDown=${e => e.stopPropagation()}>${menu.map(([n, t, f]) => html`<button type="button" role="menuitem" key=${t} class=${n === 'trash' ? 'bad' : ''} onClick=${() => { setOver(null); f(); }}><${Icon} n=${n} />${t}</button>`)}</div></div>`;
}

/** The name turns into a field in its place. */
function Name({l, edit, setEdit, area}) {
  if (edit?.id !== l.id || edit.what !== 'name') return l.name;
  return html`<${Field} area=${area} class="edit" value=${l.name} aria-label="Название лота" maxlength="100" onDone=${t => { setEdit(null); if (t?.trim() && t.trim() !== l.name) run('lotRename', {id: l.id, name: t}); }} />`;
}
function Sum({l, s, edit, setEdit}) {
  const [text, setText] = useState('');
  const button = html`<button type="button" class="val" title="Изменить сумму" onClick=${e => { e.stopPropagation(); setText(''); setEdit({id: l.id, what: 'sum'}); }}><${Cash} value=${l.value} currency=${s.base} /></button>`;
  if (obs) return html`<span class="cell"><span class="val"><${Cash} value=${l.value} currency=${s.base} /></span></span>`;
  if (edit?.id !== l.id || edit.what !== 'sum') return html`<span class="cell">${button}</span>`;
  const parse = t => signed(t, l.value), next = parse(text);
  const save = t => { setEdit(null); const v = t === null ? null : parse(t); if (v !== null && v !== l.value) run('sum', {id: l.id, value: Math.round(v * 100) / 100}); };
  return html`<span class="cell" onClick=${e => e.stopPropagation()}>${button}<span class="over-sum"><small>${next !== null && text ? next < 0 ? 'столько в лоте нет' : next > 1e9 ? 'не больше миллиарда' : `станет ${cash(next, s.base)}` : '+500 прибавит, −500 убавит'}</small>
    <span class="box" onMouseDown=${e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }}><${Field} value=${l.value.toLocaleString('ru-RU', {maximumFractionDigits: 2})} onType=${setText} onDone=${save} aria-label="Сумма лота" inputmode="decimal" maxlength="14" /><i>${cash(0, s.base).replace(/[\d\s]/g, '')}</i></span></span></span>`;
}

function Lots({s, lots, open, edit, setEdit}) {
  const list = useRef(), rows = useRef(), order = useRef([]), [drop, setDrop] = useState(null); useGlide(rows);
  if (edit && lots.some(l => l.id === edit.id)) { const at = l => order.current.indexOf(l.id) + 1 || Infinity; lots = [...lots].sort((a, b) => at(a) - at(b) || 0); } else order.current = lots.map(l => l.id); // a row does not leave from under the hands
  useEffect(() => obs ? tour(rows.current) : undefined, []);
  useLayoutEffect(() => { const t = rows.current.querySelector('.pic'); if (!t) return; const w = new ResizeObserver(() => { if (t.offsetWidth) document.documentElement.style.setProperty('--thumb', t.offsetWidth + 'px'); }); w.observe(t); return () => w.disconnect(); }); // the scale of the window changes it without a new drawing
  const top = Math.max(...lots.map(l => l.value)) || 1, total = lots.reduce((a, l) => a + l.value, 0) || 1, [first, ...rest] = lots;
  const over_ = l => obs ? {} : {onContextMenu: e => { e.preventDefault(); setOver({menu: things(l, s, open, setEdit), x: e.clientX, y: e.clientY}); }, onClick: () => { if (edit?.id !== l.id) setEdit({id: l.id, what: 'name'}); },
    onDragOver: e => { e.preventDefault(); setDrop(l.id); }, onDragLeave: e => { if (!e.currentTarget.contains(e.relatedTarget)) setDrop(null); }, onDrop: e => { e.preventDefault(); setDrop(null); run('assign', {id: e.dataTransfer.getData('text/plain'), to: [l.id]}); }};
  const mark = l => ({'data-edit': edit?.id === l.id ? edit.what : undefined, class: drop === l.id ? 'drop' : ''}), tools = l => !obs && html`<${Tools} l=${l} s=${s} open=${open} setEdit=${setEdit} />`;
  return html`<div class="list" ref=${list}>
    <div id="lead" key=${first.id} ...${mark(first)} ...${over_(first)}><${Pic} l=${first} s=${s} big=${true} open=${open} />${s.style === 'kortik' && html`<img class="fly" src="art/butterfly.webp" alt="" />`}
      <div class="about"><h3 title=${obs ? '' : 'Изменить название'}><${Name} l=${first} edit=${edit} setEdit=${setEdit} area=${true} /></h3><p class="sum"><${Sum} l=${first} s=${s} edit=${edit} setEdit=${setEdit} /><em>${percent(first.value / total)}</em>${tools(first)}</p></div></div>
    <ol id="rows" ref=${rows}>${rest.map(l => html`<li key=${l.id} data-id=${l.id} ...${mark(l)} style=${{'--w': (l.value / top).toFixed(3)}} ...${over_(l)}>
      <${Pic} l=${l} s=${s} open=${open} /><b class="name" title=${edit?.id === l.id ? '' : l.name}><${Name} l=${l} edit=${edit} setEdit=${setEdit} /></b>
      <span class="facts">${l.long && html`<span class=${`long ${over(l, s) ? 'over' : ''}`} title=${over(l, s) ? `Дольше, чем ${plural(s.limit, 'минута', 'минуты', 'минут')}` : ''}>${l.long}</span>`}<span class="pct">${percent(l.value / total)}</span></span>${tools(l)}<${Sum} l=${l} s=${s} edit=${edit} setEdit=${setEdit} /></li>`)}</ol></div>`;
}

/** Viewers cannot scroll: a list longer than the screen slowly goes down and comes back. */
function tour(el) {
  let y = 0, way = 1, wait = 5, last = performance.now(), frame;
  const step = now => {
    const dt = Math.min(0.1, (now - last) / 1000), end = el.scrollHeight - el.clientHeight; last = now;
    if (end < 8) y = 0; else if ((wait -= dt) <= 0) { y += way * 45 * dt; if (y >= end || y <= 0) { y = Math.max(0, Math.min(end, y)); way = y ? -1 : 1; wait = 5; } }
    el.scrollTop = y; frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

function Add() {
  const [name, setName] = useState(''), [sum, setSum] = useState(''), first = useRef();
  const add = async e => { e.preventDefault(); if (!name.trim()) return first.current.focus(); if (await run('lotAdd', {name, value: number(sum) || 0})) { setName(''); setSum(''); first.current.focus(); } };
  return html`<form id="add" onSubmit=${add}><button type="submit" title="Добавить лот" aria-label="Добавить лот"><${Icon} n="plus" size=${26} /></button><input ref=${first} value=${name} onInput=${e => setName(e.target.value)} placeholder="Добавить лот: название или ссылка на ролик" aria-label="Название лота" maxlength="200" /><input class="money" value=${sum} onInput=${e => setSum(e.target.value)} placeholder="Сумма" aria-label="Сумма" inputmode="decimal" /></form>`;
}
function Empty({s, open}) {
  const on = MONEY_FROM.some(k => s.services[k].state !== 'off');
  return html`<div class="empty"><h2>${on ? 'Ждём первый донат' : 'Аукцион готов начаться'}</h2>${!obs && html`<div class="row">${!on && s.guide?.done && html`<button type="button" class="main" onClick=${() => open({kind: 'settings', page: 'link'})}><${Icon} n="gift" />Подключить донаты</button>`}<button type="button" onClick=${() => run('demo')}><${Icon} n="spark" />Прислать пробный донат</button></div>`}</div>`;
}

// ---------- donations ----------
function options(d, s) {
  const {lots = [], titles = []} = d.hints ?? {}, alive = lots.map(id => s.lots.find(l => l.id === id)).filter(Boolean);
  const list = [...alive.map(l => ({key: l.id, text: l.name, to: [l.id]})), ...titles.map(t => ({key: t, text: t, fresh: true, to: [{title: t}]}))];
  return seems(d) === 'many' && list.length > 1 ? [{key: 'all', text: 'Поровну', split: true, to: list.flatMap(o => o.to)}, ...list] : list;
}
const amount = (d, s) => cash(d.value ?? d.amount, d.value === null ? d.currency : s.base), paid = (d, s) => d.currency !== s.base && d.value !== null ? cash(d.amount, d.currency) : null;
const lotNames = (d, s) => d.parts.map(p => s.lots.find(l => l.id === p.lot)?.name ?? s.gone[p.lot] ?? 'лот убран').join('», «');
const move = (d, open, from) => open({kind: 'pick', title: 'На какой лот', create: true, donation: d, from, onPick: to => act('assign', {id: d.id, to: [to].flat()}, Array.isArray(to) ? 'Донат поделён поровну' : 'Донат переложен')});
const skip = d => act('dismiss', {id: d.id}, 'Донат не учтён');
function Choices({d, s, most}) { return options(d, s).slice(0, most).map((o, i) => html`<button type="button" key=${o.key} class=${!i && seems(d) !== 'none' ? 'best' : ''} title=${o.fresh ? `Новый лот «${o.text}»` : o.text} onClick=${() => run('assign', {id: d.id, to: o.to})}>${o.fresh && html`<${Icon} n="plus" size=${18} />`}<span>${o.text}</span></button>`); }

/** One doubtful donation at a time; when there are none, the last one that found its lot. */
function Strip({s, open}) {
  const ask = s.donations.filter(d => d.status === 'ask'), d = ask[0], reading = s.donations.filter(d => d.status === 'new').length, last = s.donations.filter(d => d.status === 'done' && d.service !== 'hand').sort((a, b) => b.given - a.given)[0];
  const gap = Object.entries(s.services).find(([, x]) => x.gap);
  if (obs) return html`<div id="strip">${last && html`<p class="last"><b>${giver(last)}</b><strong>+${amount(last, s)}</strong><span>на «${lotNames(last, s)}»</span></p>`}</div>`;
  if (gap) return html`<div id="strip"><div class="ask"><${Icon} n="warn" size=${26} /><p>${SERVICES[gap[0]].name} был без связи<small>с ${hour(gap[1].gap.from)} до ${hour(gap[1].gap.to)}</small></p><span class="to"><a href=${SERVICES[gap[0]].list} target="_blank" onClick=${() => run('gapSeen', {service: gap[0]})}>Сверить донаты</a></span></div></div>`;
  return html`<div id="strip">${d ? html`<div class="ask" key=${d.id} draggable="true" onDragStart=${e => { e.dataTransfer.setData('text/plain', d.id); e.dataTransfer.effectAllowed = 'move'; }}>
      <strong title=${paid(d, s) ?? ''}>${amount(d, s)}</strong><p title=${d.message}><span>${d.message || 'Без сообщения'}</span><small>${[giver(d), paid(d, s), why(d)].filter(Boolean).join(' · ')}</small></p>
      <span class="to"><${Choices} d=${d} s=${s} most=${seems(d) === 'many' ? 3 : 2} /><button type="button" class="other" onClick=${() => move(d, open)}>${options(d, s).length ? 'Другой лот' : 'Выбрать лот'}</button></span>
      ${ask.length > 1 && html`<button type="button" class="more" title="Показать все" onClick=${() => open({kind: 'donations', tab: 'ask'})}>ещё ${ask.length - 1}</button>`}<button type="button" class="no" title="Не учитывать" aria-label="Не учитывать" onClick=${() => skip(d)}><${Icon} n="close" size=${22} /></button></div>`
    : reading ? html`<p class="last"><${Icon} n="spark" />${s.ai === 'loading' ? 'Помощник просыпается' : 'Читаю донат'}</p>`
    : last && html`<p class="last"><b>${giver(last)}</b><strong>+${amount(last, s)}</strong><span title=${last.message}>на «${lotNames(last, s)}», ${how(last)}</span><button type="button" onClick=${() => move(last, open)}>Переложить</button></p>`}</div>`;
}

/** A press changes the name: an anonymous donation may turn out to be a friend. */
function Giver({d}) {
  const [edit, setEdit] = useState(false);
  if (!edit) return html`<button type="button" class="giver" title=${d.who ? `Пришло как «${sent(d)}». Нажмите, чтобы изменить имя` : 'Изменить имя'} onClick=${() => setEdit(true)}>${giver(d)}<${Icon} n="pencil" size=${16} /></button>`;
  return html`<${Field} class="edit" value=${d.who ?? (d.service === 'hand' ? '' : d.name)} placeholder=${sent(d)} aria-label="Чей это донат" maxlength="60" onDone=${t => { setEdit(false); if (t !== null && t.trim() !== (d.who ?? '') && t.trim() !== giver(d)) act('giver', {id: d.id, name: t}, t.trim() ? `Теперь это «${t.trim()}»` : 'Имя прежнее'); }} />`;
}
function Donation({d, s, open, from, here}) {
  const hand = d.service === 'hand', day = new Date(d.at).toDateString() !== new Date().toDateString();
  const about = [here ? null : d.status === 'done' && !hand && `на «${lotNames(d, s)}»`, d.status === 'done' && !hand && d.by !== 'you' ? how(d) : d.status === 'ask' ? why(d) : null].filter(Boolean).join(', ');
  return html`<article class="don"><time title=${new Date(d.at).toLocaleString('ru-RU')}>${day && html`<small>${new Date(d.at).toLocaleDateString('ru-RU', {day: 'numeric', month: 'short'})}</small>`}${hour(d.at)}</time><strong>${amount(d, s)}${paid(d, s) && html`<small>${paid(d, s)}</small>`}</strong><div><p><${Giver} d=${d} />${d.message && html`<span>${d.message}</span>`}</p>${about && html`<small>${about}</small>`}</div>
    <span class="to">${d.status === 'ask' && html`<${Choices} d=${d} s=${s} most=${3} />`}${!hand && d.status !== 'off' && html`<button type="button" class="other" onClick=${() => move(d, open, from)}>${d.status === 'done' ? 'Переложить' : options(d, s).length ? 'Другой лот' : 'Выбрать лот'}</button>`}
      ${d.status === 'off' ? html`<button type="button" class="other" onClick=${() => run('ask', {id: d.id})}>Вернуть</button>` : html`<button type="button" class="no" title=${hand ? 'Отменить эту сумму' : 'Не учитывать'} aria-label=${hand ? 'Отменить эту сумму' : 'Не учитывать'} onClick=${() => skip(d)}><${Icon} n="close" size=${20} /></button>`}</span></article>`;
}
const MOST = 200; // rows in a window: more are of no use to the eye, the sums count all
const TABS = {ask: ['Ждут вас', 'Никто не ждёт'], done: ['В лотах', 'Пока пусто'], off: ['Не учтены', 'Таких нет']};
function Donations({s, open, dialog, onClose}) {
  const [tab, setTab] = useState(dialog.tab), sort = st => s.donations.filter(d => d.status === st && d.service !== 'hand').sort((a, b) => st === 'ask' ? a.at - b.at : (b.given ?? b.at) - (a.given ?? a.at)), list = sort(tab);
  return html`<${Dialog} title="Донаты" onClose=${onClose} wide="tall">
    <${Segments} label="Какие донаты показать" list=${Object.fromEntries(Object.entries(TABS).map(([k, v]) => [k, `${v[0]} · ${sort(k).length}`]))} now=${tab} pick=${setTab} />
    <div class="dons">${list.slice(0, MOST).map(d => html`<${Donation} key=${d.id} d=${d} s=${s} open=${open} from=${{...dialog, tab}} />`)}${!list.length && html`<p class="hint">${TABS[tab][1]}</p>`}</div></${Dialog}>`;
}

/** Who gave how much to one lot, or to the whole auction: by people and by time. */
function Who({s, l, open, dialog, onClose}) {
  const [tab, setTab] = useState(dialog.tab ?? 'people'), alive = new Set(l ? [l.id] : s.lots.map(x => x.id));
  const list = s.donations.filter(d => d.status === 'done').map(d => ({...d, value: Math.round(d.parts.reduce((a, p) => a + (alive.has(p.lot) ? p.value * 100 : 0), 0)) / 100})).filter(d => d.value).sort((a, b) => b.at - a.at), total = list.reduce((a, d) => a + d.value, 0);
  const people = new Map(); for (const d of list) { const name = giver(d), p = people.get(name.toLowerCase()) ?? {name, value: 0, times: 0}; p.value += d.value; p.times++; people.set(name.toLowerCase(), p); }
  const rows = [...people.values()].sort((a, b) => b.value - a.value), top = rows[0]?.value || 1;
  return html`<${Dialog} title=${`${cash(total, s.base)} ${l ? `на «${l.name}»` : 'в банке'}`} onClose=${onClose} wide="tall">
    <${Segments} label="Как показать" list=${{people: 'По людям', time: 'По времени'}} now=${tab} pick=${setTab} />
    ${!list.length ? html`<p class="hint">Ставок пока нет</p>` : tab === 'people'
      ? html`<ol class="people">${rows.map(p => html`<li key=${p.name} style=${{'--w': Math.max(0, p.value / top).toFixed(3)}}><b>${p.name}</b>${p.times > 1 && html`<small>${plural(p.times, 'раз', 'раза', 'раз')}</small>`}<span>${p.value > 0 && percent(p.value / total)}</span><strong>${cash(p.value, s.base)}</strong></li>`)}</ol>`
      : html`<div class="dons">${list.slice(0, MOST).map(d => html`<${Donation} key=${d.id} d=${d} s=${s} open=${open} from=${{...dialog, tab}} here=${Boolean(l)} />`)}</div>`}
    ${l?.aliases.length > 0 && html`<section class="aliases"><h3>Программа узнаёт этот лот и по словам</h3><div class="chips">${l.aliases.map(a => html`<button type="button" key=${a} title="Больше не узнавать" onClick=${() => act('aliasDrop', {id: l.id, alias: a}, `«${a}» больше не этот лот`)}>${a}<${Icon} n="close" size=${16} /></button>`)}</div></section>`}</${Dialog}>`;
}

function Pick({s, title, create, without, donation, onPick, onClose}) {
  const [text, setText] = useState(''), [many, setMany] = useState([]), t = text.trim().toLowerCase(), lots = byValue(s.lots).filter(l => l.id !== without && l.name.toLowerCase().includes(t)), exact = lots.some(l => l.name.toLowerCase() === t);
  const choose = async to => { if (await onPick(to)) onClose(); };
  return html`<${Dialog} title=${title} onClose=${onClose}>
    ${donation && html`<p class="quote"><strong>${amount(donation, s)}</strong><b>${giver(donation)}</b> ${donation.message || 'без сообщения'}</p>`}
    <form onSubmit=${e => { e.preventDefault(); if (lots.length && (!create || exact || !t)) choose(lots[0].id); else if (create && t) choose({title: text.trim()}); }}><input autofocus value=${text} onInput=${e => setText(e.target.value)} placeholder=${create ? 'Найти лот или написать новый' : 'Найти лот'} aria-label="Найти лот" maxlength="200" /></form>
    <div class="options">${create && t && !exact && html`<button type="button" class="new" onClick=${() => choose({title: text.trim()})}><${Icon} n="plus" /><span>Новый лот «${text.trim()}»</span></button>`}${lots.map(l => html`<div class="option" key=${l.id}><button type="button" onClick=${() => choose(l.id)}><${Photo} art=${l.art} name=${l.name} /><span>${l.name}</span><b>${cash(l.value, s.base)}</b></button>${donation && html`<button type="button" class=${`tick ${many.includes(l.id) ? 'on' : ''}`} aria-pressed=${many.includes(l.id)} title="Отметить несколько лотов, чтобы поделить донат" aria-label=${`Отметить «${l.name}»`} onClick=${() => setMany(m => m.includes(l.id) ? m.filter(x => x !== l.id) : [...m, l.id])}><${Icon} n="check" size=${18} /></button>`}</div>`)}</div>
    ${many.length > 0 && html`<div class="row"><button type="button" class="main" onClick=${() => choose(many.length > 1 ? many : many[0])}><${Icon} n="split" />${many.length > 1 ? `Поделить поровну на ${plural(many.length, 'лот', 'лота', 'лотов')}` : 'Отдать этому лоту'}</button></div>`}</${Dialog}>`;
}

// ---------- another picture for a lot ----------
const choose = (accept, done) => { const input = Object.assign(document.createElement('input'), {type: 'file', accept}); input.onchange = () => { if (input.files[0]) done(input.files[0]); }; input.click(); };
async function send(url, f, text) {
  const r = await fetch(url, {method: 'POST', headers: {'content-type': f.type || 'application/octet-stream'}, body: f}).catch(() => null);
  if (!r?.ok) say({text: (await r?.json().catch(() => null))?.error ?? 'Файл не загрузился', bad: true}); else if (text) say({text});
  return r?.ok;
}
function Picture({s, l, onClose}) {
  const [text, setText] = useState(l.clip ?? l.name), [found, setFound] = useState(null);
  const put = async args => { if (await act('lotPicture', {id: l.id, ...args}, 'Картинка сменилась')) onClose(); }, file = async f => { if (await send('/picture?' + new URLSearchParams({lot: l.id}), f, 'Картинка сменилась')) onClose(); };
  useEffect(() => { let on = true; setFound(null); if (!text.trim()) return setFound([]); const t = setTimeout(() => fetch('/find?' + new URLSearchParams({q: text})).then(r => r.json()).then(v => { if (on) setFound(v); }, () => { if (on) setFound([]); }), 350); return () => { on = false; clearTimeout(t); }; }, [text]);
  useEffect(() => { const paste = e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); file(f); } }; addEventListener('paste', paste); return () => removeEventListener('paste', paste); }, []);
  return html`<${Dialog} title=${`Ролик или картинка: «${l.name}»`} onClose=${onClose} wide><div class="picking" onDragOver=${e => e.preventDefault()} onDrop=${e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) file(f); }}>
    <input autofocus value=${text} onInput=${e => setText(e.target.value)} onFocus=${e => e.target.select()} placeholder="Ссылка на ролик или слова для поиска на YouTube" aria-label="Ссылка на ролик или слова для поиска" maxlength="200" />
    <div class="found">${found?.map(v => html`<button type="button" key=${v.video} class=${l.app === 'yt:' + v.video ? 'chosen' : ''} onClick=${() => put(v)}><${Photo} art=${`https://i.ytimg.com/vi/${v.video}/mqdefault.jpg`} name=${v.title}>${v.long && html`<time class=${over(v, s) ? 'over' : ''}>${v.long}</time>`}</${Photo}><b>${v.title}</b><small>${v.by}</small></button>`)}${!found?.length && html`<p class="hint">${found ? 'Ничего не нашлось' : 'Ищу на YouTube'}</p>`}</div>
    <div class="signs" role="group" aria-label="Рисунок">${Object.entries(SIGNS).map(([k, t]) => html`<button type="button" key=${k} title=${t} aria-label=${t} class=${l.art === `art/signs/${k}.webp` ? 'chosen' : ''} onClick=${() => put({sign: k})}><img src=${`art/signs/${k}.webp`} alt="" /></button>`)}</div>
    <div class="row"><button type="button" onClick=${() => choose('image/*', file)}><${Icon} n="image" />Своя картинка</button><button type="button" onClick=${() => put({})}><${Icon} n="skip" />Без картинки</button><p class="hint">Картинку можно вставить через Ctrl+V или перетащить сюда</p></div></div></${Dialog}>`;
}

// ---------- the timer and the rules ----------
const RAYS = Array.from({length: 48}, (_, i) => { const a = i / 48 * Math.PI * 2, r = i % 4 ? 188 : 195; return {x1: 200 + 181 * Math.sin(a), y1: 200 - 181 * Math.cos(a), x2: 200 + r * Math.sin(a), y2: 200 - r * Math.cos(a), 'stroke-width': i % 4 ? 1.6 : 3}; });
function Timer({s, total, open}) {
  const {timer} = s, left = useLeft(timer);
  const [edit, setEdit] = useState(false), [typed, type] = useState(''), [plus, setPlus] = useState(0);
  const halo = useRef(), digits = useRef(), wave = useRef(), was = useRef({done: timer.done, gift: s.gift?.at, total}), second = Math.ceil(left / 1000), low = timer.done || (timer.endsAt && left < 60_000);
  useEffect(() => { if (timer.done && !was.current.done && !obs && s.sound.end !== 'off') gong(); was.current.done = timer.done; }, [timer.done]);
  useEffect(() => { if (!s.gift || s.gift.at === was.current.gift) return; was.current.gift = s.gift.at; setPlus(s.gift.minutes); const t = setTimeout(() => setPlus(0), 6000); return () => clearTimeout(t); }, [s.gift?.at]);
  useLayoutEffect(() => { const {second: last} = was.current; if (last !== undefined && Math.abs(second - last) > 1) { digits.current?.animate([{scale: 1}, {scale: 1.09}, {scale: 1}], 420); halo.current.classList.add('jump'); setTimeout(() => halo.current?.classList.remove('jump'), 500); } was.current.second = second; }, [second]); // minutes came or went
  useEffect(() => { if (low && timer.endsAt) halo.current.animate([{scale: 1.022}, {scale: 1}], {duration: 700, easing: 'ease-out'}); }, [second]); // the last minute beats like a heart
  useEffect(() => { if (total > was.current.total) wave.current.animate([{opacity: 0.8, scale: 0.9}, {opacity: 0, scale: 1.14}], {duration: 1100, easing: 'ease-out'}); was.current.total = total; }, [total]); // money came
  const text = clock(left), size = (edit ? typed : text).length, part = timer.length ? Math.min(1, left / timer.length) : 0, turn = e => { e.preventDefault(); run('timerAdd', {ms: e.deltaY < 0 ? 10_000 : -10_000}); };
  const save = t => { setEdit(false); if (t && t !== edit) run('timerSet', {ms: parseClock(t)}); }, chars = [...text].map((c, i) => html`<i key=${i + c}>${c}</i>`);
  return html`<div class=${`halo ${low ? 'low' : ''} ${timer.endsAt ? 'run' : ''}`} ref=${halo} style=${{'--off': 100 - part * 100, '--turn': part * 360 + 'deg'}}><i class="sweep"></i><i class="wave" ref=${wave}></i>
      <svg viewBox="0 0 400 400" aria-hidden="true">${RAYS.map(r => html`<line ...${r} />`)}<circle cx="200" cy="200" r="168" class="track" /><circle cx="200" cy="200" r="168" class="left glow" pathLength="100" /><circle cx="200" cy="200" r="168" class="left" pathLength="100" /></svg>
      ${left > 0 && html`<i class="spark"><b></b><b></b><b></b><b></b></i>`}
      <div class=${`in ${size > 7 ? 'longest' : size > 5 ? 'long' : ''}`}>${edit ? html`<${Field} class="digits" value=${edit} onType=${type} onDone=${save} aria-label="Время, например 10:00" maxlength="8" />` : obs ? html`<span class="digits" ref=${digits}>${chars}</span>` : html`<button type="button" class="digits" ref=${digits} onClick=${() => { type(clock(left)); setEdit(clock(left)); }} onWheel=${turn} aria-label=${`Осталось ${text}. Изменить время`} title="Нажмите, чтобы написать время. Колёсико меняет по 10 секунд">${chars}</button>`}
        ${plus ? html`<span class="bank"><b>+${plus} мин, новый лидер</b></span>` : timer.done ? html`<span class="bank">время вышло</span>` : obs ? html`<span class="bank">в банке <${Cash} value=${total} currency=${s.base} /></span>` : html`<button type="button" class="bank" title="Кто и сколько поставил" onClick=${() => open({kind: 'who'})}>в банке <${Cash} value=${total} currency=${s.base} /></button>`}</div></div>
    ${!obs && html`<div class="keys"><button type="button" onClick=${() => run(timer.endsAt ? 'timerPause' : 'timerStart')} disabled=${!timer.endsAt && !left} title=${`${timer.endsAt ? 'Остановить' : 'Запустить'} (пробел)`} aria-label=${timer.endsAt ? 'Остановить' : 'Запустить'}><${Icon} n=${timer.endsAt ? 'pause' : 'play'} size=${22} /></button>
      ${[[-1, '−1', ' (клавиша −)'], [1, '+1', ' (клавиша +)'], [3, '+3', ''], [5, '+5', '']].map(([m, t, k]) => html`<button type="button" key=${m} title=${t + ' мин' + k} onClick=${() => run('timerAdd', {ms: m * 60_000})}>${t}</button>`)}
      <button type="button" class=${`go ${timer.done ? 'ready' : ''}`} disabled=${!total} onClick=${() => run('view', {view: 'wheel'})}><${Icon} n="wheel" size=${22} />К колесу</button></div>`}`;
}
function Rules({s}) {
  const [edit, setEdit] = useState(null), save = (i, t) => { setEdit(null); if (t === null) return; const next = [...s.rules]; next[i] = t; if (next.join('\n') !== s.rules.join('\n')) run('settings', {rules: next}); };
  if (obs) return html`<ul class="rules">${s.rules.map(r => html`<li>${r}</li>`)}</ul>`;
  return html`<ul class="rules">${s.rules.map((r, i) => html`<li key=${i + r}>${edit === i ? html`<${Field} area=${true} class="edit" value=${r} aria-label="Правило" maxlength="90" onDone=${t => save(i, t)} />` : html`<button type="button" title="Изменить правило" onClick=${() => setEdit(i)}>${r}</button><${IconButton} n="close" label="Убрать правило" size=${18} onClick=${() => save(i, '')} />`}</li>`)}
    ${s.rules.length < 8 && html`<li class="more">${edit === 'new' ? html`<${Field} area=${true} class="edit" value="" placeholder="Новое правило" aria-label="Новое правило" maxlength="90" onDone=${t => save(s.rules.length, t)} />` : html`<button type="button" onClick=${() => setEdit('new')}>Добавить правило</button>`}</li>`}</ul>`;
}

// ---------- the wheel ----------
function Wheel({s, lots, open}) {
  const {wheel} = s, disc = useRef(), flock = useRef(), picture = useRef(), panel = useRef(), name = useRef(), chance = useRef(), shots = useRef();
  const slices = useMemo(() => layout(wheel ? wheel.slices : lots.filter(l => l.value > 0)), [wheel?.id ?? lots.map(l => `${l.id}${l.value}${l.name}${l.art}`).join()]);
  const ended = () => wheel && Date.now() >= wheel.startedAt + wheel.seconds * 1000 ? wheel.winner : null, [won, setWon] = useState(ended), busy = Boolean(wheel) && !won, winner = won && slices.find(l => l.id === won), alive = won && s.lots.find(l => l.id === won);
  useEffect(() => { setWon(ended()); }, [wheel?.id]);
  useEffect(() => { picture.current = new WheelPicture(disc.current, s.style, s.face); document.fonts.load('750 20px Sofia', 'Аa').then(() => picture.current?.refresh()); }, [s.style, s.face]);
  useEffect(() => {
    if (!slices.length) return;
    let frame, rest_, sound, shown, shownAt = -1e9, wonAt = ended() ? -1e9 : 0, finish, rest = 0.35, last = performance.now();
    const show = (l, t) => { // while the wheel is fast the card changes at most eight times a second
      if (shown === l.id || t - shownAt < 125) return; shown = l.id; shownAt = t;
      for (const e of shots.current.children) e.hidden = e.dataset.id !== l.id;
      name.current.textContent = l.name; chance.current.replaceChildren(Object.assign(document.createElement('b'), {textContent: cash(l.value, s.base)}), `, шанс ${percent(l.share)}`);
    };
    const step = t => {
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      if (!wheel) { rest += dt * 0.05; picture.current.draw(slices, {angle: rest, now: t}); show(under(slices, rest), t); }
      else {
        const m = moment(wheel, slices, Date.now()), done = m.x >= 1;
        if (!done && !sound && !obs) sound = spinning(s.sound.spin, s.sound.file, wheel.seconds, m.left / 1000);
        if (done && !wonAt) { wonAt = t; shownAt = -1e9; sound?.stop(); if (!obs && s.sound.end !== 'off') gong(1.3); finish = release(flock.current, picture.current); setWon(wheel.winner); }
        const peg = picture.current.draw(slices, {angle: m.angle, speed: m.speed, near: done ? Math.max(0, 1 - (t - wonAt) / 1400) : Math.max(0, (m.x - 0.55) / 0.45), won: done, now: t});
        if (sound && !done) { sound.turn(m.left); if (peg) sound.peg(); }
        show(done ? slices.find(l => l.id === wheel.winner) : under(slices, m.angle), t);
      }
      if (wheel && !(wonAt && t - wonAt > 2000)) frame = requestAnimationFrame(step); else rest_ = setTimeout(() => { frame = requestAnimationFrame(step); }, 28); // a wheel at rest needs no 240 frames
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); clearTimeout(rest_); sound?.stop(); finish?.(); };
  }, [slices, wheel?.id]);
  const spin = () => { if (!busy && slices.length) run('spin', {seconds: s.spinSeconds}); }, back = () => run('view', {view: 'lots'});
  const onHub = e => !busy && !obs && picture.current?.onHub(e.offsetX, e.offsetY);
  return html`<section id="wheel" class=${`${busy ? 'busy' : ''} ${won ? 'won' : ''}`} aria-label="Колесо">
    <canvas id="disc" ref=${disc} onClick=${e => { if (onHub(e)) spin(); }} onMouseMove=${e => { e.currentTarget.style.cursor = onHub(e) ? 'pointer' : ''; }}></canvas>
    <div class="now" ref=${panel}>${!obs && html`<button type="button" class="leave" disabled=${busy} onClick=${back}><${Icon} n="back" />К списку</button>`}
      <div class="shot" ref=${shots}>${slices.map(l => html`<div key=${l.id} data-id=${l.id} hidden><${Photo} art=${l.art} name=${l.name} big=${true}>${l.long && html`<time class=${over(l, s) ? 'over' : ''}>${l.long}</time>`}</${Photo}></div>`)}</div><h2 ref=${name}></h2><p ref=${chance}></p>
      ${!obs && !busy && html`<div class="row">${winner && page(winner) && html`<a class="main" href=${page(winner)} target="_blank"><${Icon} n="play" size=${24} />Смотрим</a>`}<button type="button" class=${winner && page(winner) ? '' : 'main'} disabled=${!slices.length} title=${won ? '' : 'Крутить (пробел)'} onClick=${spin}><${Icon} n="wheel" size=${24} />${won ? 'Ещё раз' : 'Крутить'}</button>${won && html`<button type="button" onClick=${() => run('wheelClear')}>Все лоты</button>`}${alive && html`<button type="button" onClick=${async () => { if (await act('lotDelete', {id: won}, `Лот «${alive.name}» убран`)) run('wheelClear'); }}><${Icon} n="trash" size=${22} />Убрать лот</button>`}</div>
        <div class="tune"><${Seconds} s=${s} /><div class="line"><span>Звук</span><${Tune} s=${s} /><${Volume} s=${s} /></div></div>`}</div>
    <canvas id="flock" ref=${flock}></canvas></section>`;
}
function Seconds({s}) {
  const usual = [10, 20, 30, 60];
  return html`<div class="line"><span>Крутить</span><${Segments} label="Сколько крутить" list=${Object.fromEntries(usual.map(n => [n, n + ' с']))} now=${s.spinSeconds} pick=${n => run('settings', {spinSeconds: Number(n)})} /><${Num} value=${usual.includes(s.spinSeconds) ? null : s.spinSeconds} place="своё" label="Сколько секунд крутить, от 5 до 120" save=${v => run('settings', {spinSeconds: Math.max(5, Math.min(120, v || 20))})} /></div>`;
}
/** A press on a sound chooses it and plays it at once. */
function Tune({s}) {
  const [on, setOn] = useState(false), play = (kind, file) => { if (kind === 'off' || on) return; setOn(true); listen(kind, file, () => setOn(false)); };
  const pick = async k => { if (on) listen(); if (k === 'file' && !s.sound.file) return loadSound(); await run('settings', {sound: {spin: k}}); if (k !== 'off') { setOn(true); setTimeout(() => listen(k, s.sound.file, () => setOn(false)), 60); } };
  useEffect(() => () => { if (on) listen(); }, [on]);
  return html`<${Segments} label="Звук, пока колесо крутится" list=${SOUNDS} now=${s.sound.spin} pick=${pick} /><${IconButton} n=${on ? 'stop' : 'play'} label=${on ? 'Остановить' : 'Послушать'} disabled=${s.sound.spin === 'off'} onClick=${() => on ? listen() : play(s.sound.spin, s.sound.file)} />`;
}
const Volume = ({s}) => html`<label class="volume" title="Громкость"><${Icon} n="sound" /><input type="range" min="0" max="1" step="0.05" value=${s.sound.volume} onInput=${e => setVolume(+e.target.value)} onChange=${e => { run('settings', {sound: {volume: +e.target.value}}); click(); }} aria-label="Громкость" /></label>`;
const loadSound = () => choose('audio/*', f => send('/sound?' + new URLSearchParams({name: f.name}), f, `Колесо закрутится под «${f.name}»`));

// ---------- settings ----------
function Num({value, place, label, unit, save}) {
  const [text, set] = useState(value ?? ''); useEffect(() => set(value ?? ''), [value]);
  const done = () => { const v = number(text); if (String(text) !== String(value ?? '')) save(Number.isNaN(v) ? 0 : v); };
  return html`<label class="num"><input value=${String(text).replace('.', ',')} placeholder=${place} aria-label=${label} title=${label} inputmode="decimal" maxlength="7" onInput=${e => set(e.target.value)} onBlur=${done} onKeyDown=${e => { if (e.key === 'Enter') e.target.blur(); }} />${unit}</label>`;
}
const PAGES = {auction: ['wheel', 'Аукцион'], money: ['gift', 'Донаты'], people: ['heart', 'Подписчики'], sound: ['sound', 'Звук'], keys: ['keys', 'Клавиши'], obs: ['screen', 'OBS'], link: ['plug', 'Подключения']};
const MONEY = {RUB: '₽', USD: '$', EUR: '€', KZT: '₸', UAH: '₴', BYN: 'Br'};

function Keys({s}) {
  const every = k => s.hotkeys && html`<td>${s.hotkeys[k] ? html`<${Key} k=${'Ctrl Alt ' + s.hotkeys[k]} />` : html`<small>занято другой программой</small>`}</td>`, one = (name, k, all) => html`<tr><th>${name}</th><td>${k.map((x, i) => html`${i > 0 && html`<small> или </small>`}<${Key} k=${x} />`)}</td>${all ? every(all) : s.hotkeys && html`<td></td>`}</tr>`;
  return html`<table class="hot"><thead><tr><th></th><td>В этом окне</td>${s.hotkeys && html`<td>Из любого окна</td>`}</tr></thead><tbody>${one('Остановить и пустить таймер', ['Пробел'], 'go')}${one('Прибавить минуту', ['+', '↑'], 'more')}${one('Убавить минуту', ['−', '↓'], 'less')}${one('Крутить открытое колесо', ['Пробел'], 'go')}${s.hotkeys && one('Прибавить 1 первому счётчику табло', [], 'count')}${one('Отменить', ['Ctrl Z'])}${one('Вернуть отменённое', ['Ctrl Shift Z'])}${one('Масштаб этого окна и панели в OBS', ['Ctrl +', 'Ctrl −', 'Ctrl 0'])}${s.drag && one('Во весь экран', ['F11'])}</tbody></table>`;
}
function Obs({s, connect, undo}) {
  const link = `http://127.0.0.1:${s.port}/?obs`;
  const start = e => { if (s.drag) { e.preventDefault(); return run('dragObs'); } e.dataTransfer.setData('text/uri-list', link + '&layer-name=' + encodeURIComponent('Гонг')); e.dataTransfer.effectAllowed = 'copyLink'; };
  return html`${s.obs && html`<${Joined} s=${s} connect=${connect} undo=${undo} />`}<div class="obs-card" draggable="true" onDragStart=${start} title="Возьмите мышью и перетащите в окно OBS"><${Icon} n="drag" size=${40} /><b>Перетащите меня в OBS</b><small>Источник появится сам, во весь кадр: аукцион и колесо без кнопок и настроек</small></div>
    <${Row} name="Или добавьте сами" hint="Источник «Браузер», ширина 1920, высота 1080"><button type="button" onClick=${async () => { await navigator.clipboard.writeText(link); say({text: 'Ссылка скопирована'}); }}><${Icon} n="copy" />Скопировать ссылку</button></${Row}>`;
}
function Settings({s, asked, connectObs, undoObs, guide, onClose}) {
  const [page, setPage] = useState(asked.page ?? 'auction'), set = args => run('settings', args), bank = c => s.bank[c] ? s.bank[c].toLocaleString('ru-RU', {maximumFractionDigits: 2}) : '';
  useEffect(() => { if (asked.page) setPage(asked.page); }, [asked]);
  const rate = (c, name) => html`<${Row} name=${name} hint=${s.own[c] ? `Свой курс. Банк России: ${bank(c)} ₽` : 'Курс Банка России'}><${Num} value=${s.own[c]} place=${bank(c)} label=${`${name}: свой курс в рублях, пусто: по Банку России`} unit="₽" save=${v => set({own: {[c]: v}})} /></${Row}>`;
  const pages = {
    auction: () => html`<${Row} name="Новый лидер добавляет время" hint="0 выключает"><${Num} value=${s.bonus} label="Минут за нового лидера, 0 выключает" unit="мин" save=${bonus => set({bonus})} /></${Row}>
      <${Row} name="Отмечать ролики длиннее" hint="Их время станет красным, 0 выключает"><${Num} value=${s.limit} label="Минут, 0 выключает" unit="мин" save=${limit => set({limit})} /></${Row}>
      <${Row} name="Картинки лотов" hint="Ищутся по названию"><${Segments} label="Где искать картинки" list=${{videos: 'YouTube', games: 'Игры Steam', off: 'Не искать'}} now=${s.covers ? s.among : 'off'} pick=${k => set(k === 'off' ? {covers: false} : {covers: true, among: k})} /></${Row}>
      <${Row} name="Валюта"><${Segments} label="Валюта аукциона" list=${MONEY} now=${s.base} pick=${base => set({base})} /></${Row}>
      <${Row} name="Оформление"><${Segments} label="Оформление" list=${{kortik: 'Кортик', plain: 'Нейтральное'}} now=${s.style} pick=${style => set({style})} />${s.face && html`<button type="button" onClick=${() => run('faceOff')}>Прежний аватар</button>`}</${Row}>
      <${Row} name="Начать сначала" hint="Прошлый аукцион можно вернуть">${s.hasPrevious && html`<button type="button" onClick=${async () => { if (await run('restore')) onClose(); }}><${Icon} n="back" />Вернуть прошлый</button>`}<button type="button" onClick=${async () => { if (await run('reset')) { onClose(); say({text: 'Начат новый аукцион', label: 'Вернуть прошлый', act: () => run('restore')}); } }}><${Icon} n="plus" />Новый аукцион</button></${Row}>`,
    money: () => html`<${Row} name="Кто раскладывает" hint=${TRUST[s.trust][1]}><${Segments} label="Кто раскладывает донаты" list=${Object.fromEntries(Object.entries(TRUST).map(([k, v]) => [k, v[0]]))} now=${s.trust} pick=${trust => set({trust})} /></${Row}>
      <${Row} name="Подсказки нейросети" hint="Работает на этом компьютере, в интернет ничего не отправляет"><${Segments} label="Подсказки нейросети" list=${{true: 'Включены', false: 'Выключены'}} now=${s.helper} pick=${v => set({helper: v === 'true'})} /></${Row}>
      ${rate('USD', 'Доллар')}${rate('EUR', 'Евро')}
      <${Row} name="Проверка" hint="Ненастоящий донат придёт в список, его можно отменить"><button type="button" onClick=${async () => { if (await run('demo')) say({text: 'Пробный донат пришёл'}); }}><${Icon} n="spark" />Прислать пробный</button></${Row}>`,
    sound: () => html`<${Row} name="Пока колесо крутится"><${Tune} s=${s} /></${Row}>
      ${s.sound.file && html`<${Row} name="Свой файл" hint=${s.sound.file.name}><button type="button" onClick=${loadSound}>Сменить файл</button></${Row}>`}
      <${Row} name="Гонг" hint="Когда вышло время и когда выбран победитель"><${Segments} label="Гонг в конце времени и при победе" list=${{gong: 'Звучит', off: 'Молчит'}} now=${s.sound.end ?? 'gong'} pick=${end => { set({sound: {end}}); if (end === 'gong') gong(); }} /></${Row}>
      <${Row} name="Громкость"><${Volume} s=${s} /></${Row}>`,
    people: () => html`<${People} s=${s} link=${() => setPage('link')} />`, keys: () => html`<${Keys} s=${s} />`, obs: () => html`<${Obs} s=${s} connect=${connectObs} undo=${undoObs} />`,
    link: () => html`<${Links} s=${s} guide=${guide} />`,
  };
  return html`<${Dialog} title="Настройки" onClose=${onClose} wide="setup"><div class="columns"><div class="pages">${Object.entries(PAGES).map(([k, [icon, name]]) => html`<button type="button" key=${k} aria-current=${k === page ? 'page' : undefined} onClick=${() => setPage(k)}><${Icon} n=${icon} size=${22} />${name}</button>`)}</div><div class="settings" key=${page}>${pages[page]()}</div></div></${Dialog}>`;
}

render(html`<${App} />`, document.getElementById('app'));
