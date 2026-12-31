// The panel inside the window of OBS: a narrow column with everything he changes while he is live.
import {html, render, useEffect, useLayoutEffect, useRef, useState, Icon, IconButton, Toast, cash, clock, plural, run, useLeft, useServer} from './lib.js';
import {Bingo, Counters, Each, Eye, Goals, Phrase, Text, Who, runFor, thrown, whole} from './board.js';
import {People} from './people.js';
import {MONEY_FROM, SERVICES, talks} from './setup.js';

const kept = (key, usual) => { try { return JSON.parse(localStorage[key]) ?? usual; } catch { return usual; } };
/** What is typed and not yet taken by the program: a new line, a cell, a field that is open. */
const DRAFTS = '.edit,[data-raw]', drafts = () => [...document.querySelectorAll(DRAFTS)];

// ---------- the texts ----------
const PLACES = {low: 'Внизу', high: 'Вверху', big: 'Крупно'}, NEXT = {low: 'high', high: 'big', big: 'low'};
/** The screen of the stream: the chat on the left, the camera in the corner, the plate where the text will stand. */
const Screen = ({place}) => html`<svg class="screen" viewBox="0 0 96 54" aria-hidden="true"><rect class="in-screen" width="96" height="54" rx="4" /><path class="chat" d="M5 10h13M5 16h17M5 22h11M5 28h15M5 34h12M5 40h16" /><g class="cam"><rect x="69" y="35" width="24" height="16" rx="2" /><circle cx="81" cy="41" r="2.8" /><path d="M75.500 51a5.500 5 0 0111 0z" /></g>
  ${place === 'low' && html`<rect class="plate" x="29" y="43" width="36" height="8" rx="2" />`}${place === 'high' && html`<rect class="plate" x="38" y="3" width="48" height="8" rx="2" />`}${place === 'big' && html`<rect class="plate" x="34" y="14" width="56" height="18" rx="2.500" /><path class="on-plate" d="M41 20.500h42M47 26h30" />`}</svg>`;
const LINES = 4, fit = t => { const l = t.split('\n'); return (l.length > LINES ? [...l.slice(0, LINES - 1), l.slice(LINES - 1).join(' ')].join('\n') : t).slice(0, 160); }; // the program keeps four lines, what is pasted past them joins the last one
function Notes({s}) {
  const [text, set] = useState(''), [place, setPlace] = useState(() => kept('gong-place', 'low')), field = useRef(), {notes} = s.board, run = runFor(s.who);
  const pick = p => { setPlace(p); localStorage['gong-place'] = JSON.stringify(p); };
  const show = async e => { e?.preventDefault(); if (!text.trim()) return field.current.focus(); if (await run('noteAdd', {text, place})) { set(''); field.current.focus(); } };
  const drop = async n => { if (await run('noteDrop', {id: n.id})) thrown(n.text.length > 40 ? n.text.slice(0, 38).trim() + '…' : n.text, run); };
  return html`<form class="write" onSubmit=${show}><textarea ref=${field} value=${text} rows="2" placeholder="Что написать на экране" aria-label="Надпись" title="Enter показывает, Shift+Enter начинает строку" data-raw=${text ? '' : undefined} onInput=${e => { const t = fit(e.target.value); e.target.value = t; set(t); }} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey) show(e); }} />
      <div class="places" role="group" aria-label="Место на экране">${Object.entries(PLACES).map(([k, name]) => html`<button type="button" key=${k} aria-pressed=${place === k} onClick=${() => pick(k)}><${Screen} place=${k} />${name}</button>`)}</div>
      <button type="submit" class="main" disabled=${!text.trim()}><${Icon} n="eye" />Показать</button></form>
    ${notes.length > 0 && html`<ul class="notes">${notes.map(n => html`<li key=${n.id} class=${n.on ? 'lit' : ''}><button type="button" class="where" title=${`${PLACES[n.place]}. Нажмите, чтобы переставить`} aria-label=${`Место: ${PLACES[n.place]}. Переставить`} onClick=${() => run('noteSet', {id: n.id, place: NEXT[n.place]})}><${Screen} place=${n.place} /></button>
      <div class="what"><${Text} value=${n.text} title="Изменить" area=${true} lines=${true} aria-label="Текст надписи" maxlength="160" save=${t => run('noteSet', {id: n.id, text: fit(t)})} /></div>
      <${IconButton} n="trash" size=${22} class="round bin" label="Удалить" onClick=${() => drop(n)} /><${Eye} on=${n.on} set=${on => run('noteSet', {id: n.id, on})} /></li>`)}</ul>`}`;
}

// ---------- the words of the break scenes ----------
function Words({s}) {
  const {who} = s, run = runFor(who);
  return html`<ul class="words">${['soon', 'pause', 'end'].map(part => { const scene = `${who}-${part}`, own = SCENES[scene], mine = s.board.captions[scene] ?? {}; if (!own) return null;
      return html`<li key=${scene}><img src=${`../scenes/art/${own.art}.webp`} alt="" /><div><h4>${own.name}</h4><${Phrase} value=${mine.title ?? ''} place=${own.title} label=${`${own.name}: заголовок`} most=${40} save=${title => run('captionSet', {scene, title})} /><${Phrase} value=${mine.text ?? ''} place=${own.text} label=${`${own.name}: подпись`} most=${90} save=${text => run('captionSet', {scene, text})} /></div></li>`; })}</ul>`;
}

// ---------- the auction ----------
const openWindow = page => { const s = openWindow.state; s.window ? run('window', {page}) : window.open('/' + (page ? '#' + page : ''), '_blank'); };
/** Between auctions the donations of a usual stream do not call him. */
const waiting = s => { const {endsAt, done} = s.timer, idle = !endsAt && (done || !s.lots.length); return s.donations.filter(d => d.status === 'ask' && !(idle && d.between)).length; };
const Clock = ({timer}) => clock(useLeft(timer));
function Auction({s}) {
  const {timer} = s, left = useLeft(timer), wait = waiting(s), add = m => run('timerAdd', {ms: m * 60_000});
  return html`<div class="clock"><b class=${timer.done || timer.endsAt && left < 60_000 ? 'low' : timer.endsAt ? 'go' : ''}>${clock(left)}</b><button type="button" class="step" title=${timer.endsAt ? 'Остановить' : 'Запустить'} aria-label=${timer.endsAt ? 'Остановить' : 'Запустить'} disabled=${!timer.endsAt && !left} onClick=${() => run(timer.endsAt ? 'timerPause' : 'timerStart')}><${Icon} n=${timer.endsAt ? 'pause' : 'play'} size=${22} /></button>
      <button type="button" class="step" title="Убавить минуту" aria-label="Убавить минуту" onClick=${() => add(-1)}>−1</button><button type="button" class="step" title="Прибавить минуту" aria-label="Прибавить минуту" onClick=${() => add(1)}>+1</button></div>
    <div class="asks">${wait ? html`<p>${plural(wait, 'донат ждёт', 'доната ждут', 'донатов ждут')} решения</p>` : html`<p>${s.lots.length ? 'Все донаты разложены' : 'Лоты и колесо в окне'}</p>`}<button type="button" class=${wait ? 'main' : 'plain-button'} onClick=${() => openWindow()}><${Icon} n="open" />Открыть</button></div>`;
}

// ---------- the column ----------
/** lit: true or false for what can stand on the screen, nothing for the rest. */
function Fold({id, icon, name, brief, lit, folds, children}) {
  const [open, toggle] = folds, on = open.includes(id);
  return html`<section class=${`fold ${on ? 'open' : ''}`} id=${id}><h2><button type="button" aria-expanded=${on} onClick=${() => toggle(id)}><${Icon} n=${icon} /><b>${name}</b><span class=${lit ? 'lit' : ''}>${typeof brief === 'string' ? html`<em>${brief}</em>` : brief}</span>${lit !== undefined && html`<i class=${`lit-lamp ${lit ? 'on' : ''}`} title=${lit ? 'На экране стрима' : 'Не на экране'}></i>`}<${Icon} n="down" size=${18} /></button></h2>${on && html`<div class="inside">${children}</div>`}</section>`;
}
/** One thing that needs him, the worst first: what broke, then what was never joined. page: where it is put right. */
function trouble(s) {
  const all = Object.entries(s.services), broken = all.find(([, x]) => x.state === 'bad') ?? all.find(([, x]) => x.state === 'lost'), {state} = s.chat;
  if (s.obs.state === 'todo' && s.obs.note) return {bad: true, text: 'В OBS не хватает набора сцен', page: 'obs', label: 'Вернуть'};
  if (broken) return {bad: true, text: `${SERVICES[broken[0]].name}: ${broken[1].state === 'bad' ? 'ключ не подошёл' : 'нет связи'}`, page: 'link', label: 'Открыть'};
  for (const [k, name] of [['youtube', 'YouTube'], ['twitch', 'Twitch']]) if (state[k] === 'lost') return {bad: true, text: `Чат ${name}: нет связи`, page: 'link', label: 'Открыть'};
  if (MONEY_FROM.every(k => s.services[k].state === 'off')) return {text: 'Донаты не подключены', page: 'link', label: 'Подключить'};
  if (!s.chat.twitch && !s.chat.youtube.length) return {text: 'Чат не подключён', page: 'link', label: 'Подключить'};
  return null;
}
const worst = list => ['bad', 'lost', 'wait', 'on', 'rest'].find(x => list.includes(x)) ?? 'off';
function Foot({s, away}) {
  const of = (...ks) => worst(ks.map(k => s.services[k].state)), chat = worst([talks('youtube', s.chat.state.youtube).lamp, talks('twitch', s.chat.state.twitch).lamp]), people = of('patreon', 'boosty'), now = !away && trouble(s);
  const WORD = {bad: 'ключ не подошёл', lost: 'нет связи', wait: 'подключаюсь', on: 'на связи', rest: 'ждёт эфира', off: 'не подключено'}, one = (name, state) => html`<button type="button" title=${`${name}: ${WORD[state]}`} onClick=${() => openWindow('link')}><i class=${`lamp ${state}`}></i>${name}</button>`;
  return html`<footer><${Toast} />${away ? html`<p class="away" role="status"><i class="spin"></i>Жду программу «Гонг»</p>`
    : html`${now && html`<p class=${now.bad ? 'bad' : ''}><span>${now.text}</span><button type="button" onClick=${() => openWindow(now.page)}>${now.label}</button></p>`}<div class="lamps">${one('Донаты', of(...MONEY_FROM))}${one('Чат', chat)}${one('Подписчики', people === 'off' && s.people.list.length ? 'on' : people)}</div>`}</footer>`;
}
/** Everything of one of the two. */
function Page({s, away}) {
  const KEY = 'gong-folds-' + s.who, [open, setOpen] = useState(() => kept(KEY, ['notes']));
  const toggle = id => setOpen(now => { const next = now.includes(id) ? now.filter(x => x !== id) : [...now, id]; localStorage[KEY] = JSON.stringify(next); return next; }), folds = [open, toggle];
  const {notes, counters, bingo, goals, into, captions} = s.board, lit = notes.filter(n => n.on), count = counters.find(c => c.on) ?? counters[0], goal = goals.find(g => g.id === into) ?? goals.find(g => g.on) ?? goals[0];
  const marked = Array.from({length: bingo.size ** 2}, (_, i) => bingo.marked[i]).filter(Boolean).length, wait = waiting(s), own = Object.keys(captions).length;
  return html`<main class=${away ? 'gone' : ''}>
      <${Fold} id="notes" icon="text" name="Надпись" lit=${lit.length > 0} brief=${lit.length ? lit[0].text : 'нет'} folds=${folds}><${Notes} s=${s} /></${Fold}>
      <${Fold} id="counters" icon="count" name="Счётчики" lit=${counters.some(c => c.on)} brief=${count ? html`<em>${count.name}</em> ${whole(count.n)}` : 'нет'} folds=${folds}><${Counters} s=${s} tight=${true} /></${Fold}>
      <${Fold} id="bingo" icon="bingo" name="Бинго" lit=${bingo.on} brief=${bingo.cells.some(Boolean) ? `${marked} из ${bingo.size ** 2}` : 'пусто'} folds=${folds}><div class=${bingo.on ? '' : 'hid'}><${Bingo} s=${s} /></div></${Fold}>
      <${Fold} id="goals" icon="aim" name="Сбор" lit=${goals.some(g => g.on)} brief=${goal ? cash(goal.sum, s.base) : 'нет'} folds=${folds}>${goals.length > 0 && !into && html`<p class="hint">Выберите, куда идут донаты</p>`}<${Goals} s=${s} tight=${true} /></${Fold}>
      <${Fold} id="words" icon="cup" name="Заставки" brief=${own ? 'свои слова' : ''} folds=${folds}><${Words} s=${s} /></${Fold}>
      <${Fold} id="people" icon="heart" name="Подписчики" brief=${String(s.people.list.filter(p => !p.hidden).length || 'нет')} folds=${folds}><${People} s=${s} link=${() => openWindow('link')} tight=${true} /></${Fold}>
      ${(s.who === 'kortik' || s.timer.endsAt || wait > 0) && html`<${Fold} id="auction" icon="wheel" name="Аукцион" brief=${html`${wait > 0 && html`<u title="Донаты ждут решения">${wait}</u>`}<${Clock} timer=${s.timer} />`} folds=${folds}><${Auction} s=${s} /></${Fold}>`}
    </main>`;
}
function Dock() {
  const [away, setAway] = useState(false), s = useServer({lost: setAway, busy: () => drafts().length > 0});
  useLayoutEffect(() => { const {classList} = document.documentElement; classList.toggle('plain', s?.style === 'plain'); classList.toggle('kitrok', s?.who === 'kitrok'); }, [s?.style, s?.who]);
  useEffect(() => { if (!away) for (const e of drafts()) if ((e !== document.activeElement || 'late' in e.dataset) && !e.closest('.write')) e.dispatchEvent(new FocusEvent('blur')); }, [away]); // what he wrote while the program was closed goes to it now
  if (!s) return null;
  openWindow.state = s;
  return html`<div class=${`top ${away ? 'gone' : ''}`}><${Who} s=${s} /></div><${Each} s=${s} page=${s => html`<${Page} s=${s} away=${away} />`} /><${Foot} s=${s} away=${away} />`;
}
render(html`<${Dock} />`, document.getElementById('app'));
