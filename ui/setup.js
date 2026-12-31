// How the program is joined to the rest: the donation services, the chats, OBS. The settings show it as lines, the first start as steps (guide.js).
import {html, useEffect, useRef, useState, Icon, Row, Segments, run, say} from './lib.js';
import {NAMES} from './board.js';

export const SERVICES = {
  donationalerts: {name: 'DonationAlerts', get: 'https://www.donationalerts.com/dashboard/general-settings/account', key: 'Секретный токен', list: 'https://www.donationalerts.com/dashboard/activity-feed/donations'},
  donatepay: {name: 'DonatePay', get: 'https://donatepay.ru/page/api', key: 'API ключ'},
  patreon: {name: 'Patreon', gives: 'Подписчики', get: 'https://www.patreon.com/portal/registration/register-clients', three: ['Client ID', 'Client Secret', 'Creator’s Refresh Token']},
  boosty: {name: 'Boosty', gives: 'Подписчики'},
};
export const MONEY_FROM = ['donationalerts', 'donatepay'];
export const STATE = {off: 'не подключён', wait: 'подключаюсь', on: 'на связи', lost: 'нет связи, пробую снова'};
export const none = state => ['off', 'bad'].includes(state);
export const site = (id, region) => id === 'donatepay' ? SERVICES[id].get.replace('.ru', '.' + region) : SERVICES[id].get;
const askKey = id => `Скопируйте «${SERVICES[id].key}» на сайте, остальное сделаю сам`;
/** The program watches the clipboard while he copies the key on the site. Whoever has copied it before pastes it into KeyField. */
export const catchKey = (id, region) => { window.open(site(id, region), '_blank'); run('keyCatch', {service: id, region}); };

/** A key goes from the clipboard to the program and is never shown: there is nothing to give away on a stream. on: he is at it, Ctrl+V works too. done(): the program has taken it. */
export function useKey(id, {region, on, done}) {
  const about = SERVICES[id], [three, setThree] = useState([]), next = about.three?.findIndex((_, i) => !three[i]);
  const connect = async key => { const ok = await run('connect', {service: id, ...key}); if (ok || about.three) { setThree([]); done?.(); } return ok; };
  const give = async (token, i = next) => {
    if (about.three && !/^[\w.~+/=-]{8,300}$/.test(token.trim())) return say({text: `Это не ${about.three[i]}. Скопируйте ещё раз`, bad: true});
    if (about.three) say(null); // what was wrong with the last one
    const all = about.three?.map((_, n) => n === i ? token.trim() : three[n]);
    if (all?.some(t => !t)) setThree(all); else if (!await connect(all ? {three: all} : {token, region})) return;
    navigator.clipboard.writeText(' ').catch(() => {}); // nor does it stay there to be pasted into the chat
  };
  const take = i => navigator.clipboard.readText().then(t => give(t, i), () => say({text: 'Нажмите Ctrl+V, чтобы вставить ключ'}));
  useEffect(() => { if (!on) setThree([]); }, [on]);
  useEffect(() => { if (!on) return; const paste = e => { if (e.target.matches?.('input,textarea')) return; e.preventDefault(); give(e.clipboardData.getData('text')); }; addEventListener('paste', paste); return () => removeEventListener('paste', paste); }, [on, region, three]);
  return {three, next, take, give};
}
/** The field for a key shows dots instead of letters. A pasted key goes off at once, the button with an empty field takes what is copied. */
export function KeyField({id, give, take, main}) {
  const field = useRef(), send = e => { e?.preventDefault(); const t = field.current.value; field.current.value = ''; if (t.trim()) give(t); else take(); };
  return html`<form class="key-field" onSubmit=${send}><input ref=${field} type="password" autocomplete="off" placeholder=${SERVICES[id].key ? `Вставьте «${SERVICES[id].key}»` : 'Вставьте ключ'} aria-label=${`Ключ ${SERVICES[id].name}`} onInput=${e => { if (/^insertFrom(Paste|Drop)/.test(e.inputType)) send(); }} /><button class=${main ? 'main' : ''}><${Icon} n="plug" />Подключить</button></form>`;
}
/** The three keys of Patreon, one after another. */
export const Three = ({id, three, next, take}) => SERVICES[id].three.map((name, i) => html`<li key=${name}><span>Скопируйте «${name}»</span><button type="button" class=${i === next ? 'main' : three[i] ? 'has' : ''} title=${three[i] ? 'Вставить заново' : ''} disabled=${i > next && !three[i]} onClick=${() => take(i)}><${Icon} n=${three[i] ? 'check' : 'copy'} />${three[i] ? 'Есть' : 'Вставить'}</button></li>`);

export function Service({id, s}) {
  const about = SERVICES[id], now = s.services[id], [adding, setAdding] = useState(false), [region, setRegion] = useState(now.region ?? 'ru'), row = useRef(), off = none(now.state);
  const easy = s.window && about.get && !about.three, caught = easy && s.catching === id, stop = () => setAdding(false), key = useKey(id, {region, on: off && (adding || caught), done: stop});
  useEffect(() => { if (adding) row.current.scrollIntoView({block: 'nearest'}); }, [adding]);
  const regions = id === 'donatepay' && html`<${Segments} label="Сайт DonatePay" list=${{ru: 'donatepay.ru', eu: 'donatepay.eu'}} now=${region} pick=${setRegion} />`;
  const step = text => html`<li><span>${text}</span><a href=${site(id, region)} target="_blank"><${Icon} n="open" />Открыть сайт</a></li>`;
  return html`<div class=${`set service ${caught && off ? 'catch' : ''}`} ref=${row}><i class=${`lamp ${now.state}`}></i><p><b>${about.name}</b><small>${caught && off ? askKey(id) : now.state === 'bad' ? now.note : `${about.gives ?? 'Донаты'}: ${STATE[now.state]}${now.note ? `. ${now.note}` : ''}`}</small></p>
    <div class="by">${!off ? html`<button type="button" onClick=${() => run('disconnect', {service: id})}>Отключить</button>` : caught ? html`<button type="button" onClick=${() => run('keyStop')}>Отмена</button>` : adding ? html`<button type="button" onClick=${stop}>Отмена</button>`
      : html`${easy && regions}<button type="button" class="main" onClick=${() => easy ? catchKey(id, region) : setAdding(true)}>Подключить</button>`}</div>
    ${off && caught && html`<${KeyField} id=${id} main=${true} ...${key} /><p class="hint">Здесь ключ не покажется. На сайте он виден, поэтому не открывайте сайт на стриме.</p>`}
    ${off && adding && html`<ol class="steps">${regions && html`<li><span>Выберите свой сайт</span>${regions}</li>`}
      ${about.three ? html`${step('Откройте свой ключ на сайте')}<${Three} id=${id} ...${key} />`
        : html`${about.get ? step(`Скопируйте на сайте «${about.key}»`) : html`<li><span>Ключ даёт поддержка Boosty, скопируйте его</span></li>`}<li><${KeyField} id=${id} main=${true} ...${key} /></li>`}</ol>
      <p class="hint">Здесь ключ не покажется никогда. ${about.get ? 'На сайте он виден, поэтому открывайте сайт' : 'В письме он виден, поэтому открывайте письмо'}, пока экран не на стриме.</p>`}</div>`;
}

// ---------- the chats ----------
const TALK = {off: 'не подключён', wait: 'подключаюсь', on: 'на связи', lost: 'нет связи, пробую снова'};
/** YouTube has a chat only while he is live: waiting for it is how things should be. */
export const talks = (from, state) => from === 'youtube' && state === 'wait' ? {lamp: 'rest', word: 'ждёт эфира'} : {lamp: state, word: TALK[state] ?? TALK.off};
/** Takes a name or a link; the program answers with the name. */
function Channel({value, label, save}) {
  const [text, set] = useState(value), latest = useRef(); latest.current = value; useEffect(() => set(value), [value]);
  const done = async () => { if (text.trim() !== value && await save(text.trim())) setTimeout(() => set(latest.current), 200); }; // a link to the same channel changes nothing but the field
  return html`<input class="channel" value=${text} placeholder="Ссылка или имя" aria-label=${label} maxlength="120" spellcheck="false" onInput=${e => set(e.target.value)} onBlur=${done} onKeyDown=${e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape' && text !== value) { e.preventDefault(); e.stopPropagation(); set(value); } }} />`;
}
/** The channels of one of them. brief: no empty field for one more. The state is known for the one on air: only his chat is on the line. */
export function Channels({s, who, line, brief}) {
  const {twitch, youtube} = s.chat.all[who], save = what => run('chatSet', {who, ...what}), more = brief ? youtube.length || 1 : Math.min(3, youtube.length + 1);
  const row = (from, name, fields) => { const now = s.who === who ? talks(from, s.chat.state[from]) : {lamp: '', word: 'включится, когда переключитесь на него'}; return line(name, now, fields); };
  return html`${row('youtube', 'YouTube', [...youtube, ''].slice(0, more).map((name, i) => html`<${Channel} key=${i} value=${name} label=${name ? 'Канал YouTube' : 'Ещё канал YouTube'} save=${t => save({youtube: Object.assign([...youtube], {[i]: t})})} />`))}
    ${row('twitch', 'Twitch', html`<${Channel} value=${twitch} label="Канал Twitch" save=${t => save({twitch: t})} />`)}`;
}
const line = (name, now, fields) => html`<div class="set service"><i class=${`lamp ${now.lamp}`}></i><p><b>${name}</b><small>${now.word}</small></p><div class="by">${fields}</div></div>`;
export const testChat = async () => { if (await run('chatDemo')) say({text: 'Пробное сообщение в чате'}); };
/** The page of the settings: the keys are common, the channels are his own for each. */
export function Links({s, guide}) {
  return html`<${Row} name="Подключить по шагам" hint="С картинками, по одному делу на экран"><button type="button" class="main" onClick=${guide}><${Icon} n="gift" />Начать</button></${Row}>
    <h3 class="link-part">Ключи<small>общие для Кортика и Китрока</small></h3>${Object.keys(SERVICES).map(id => html`<${Service} key=${id} id=${id} s=${s} />`)}
    ${Object.entries(NAMES).map(([who, name]) => html`<h3 class="link-part" key=${who}>Чат: ${name}${s.who === who && html`<small>сейчас выбран</small>`}</h3><${Channels} s=${s} who=${who} line=${line} />`)}
    <${Row} name="Super Chat с YouTube" hint="Сам идёт в сбор и на аукцион" />
    <${Row} name="Проверка чата" hint="Сообщение появится в чате на сценах"><button type="button" onClick=${testChat}><${Icon} n="chat" />Прислать пробное</button></${Row}>`;
}

// ---------- OBS ----------
const JOINED = {none: 'OBS на этом компьютере не нашлась', todo: 'Прежний набор сцен останется', close: 'Жду, пока вы закроете OBS', work: 'Собираю', open: 'Открываю OBS', done: 'На месте'}, BUSY = {done: 'on', bad: 'bad', close: 'wait', work: 'wait', open: 'wait'};
/** OBS asks for him or is being worked on. */
export const joining = state => ['close', 'work', 'open', 'bad'].includes(state);
export function Joined({s, connect, undo}) {
  const {state, note} = s.obs;
  return html`<div class="set service"><i class=${`lamp ${BUSY[state] ?? ''}`}></i><p><b>Наборы сцен «Кортик» и «Китрок», панель</b><small>${note ?? JOINED[state]}</small></p>
    <div class="by">${['todo', 'bad', 'none'].includes(state) ? html`<button type="button" class="main" onClick=${connect}><${Icon} n="plug" />Подключить к OBS</button>` : state === 'close' ? html`<button type="button" onClick=${() => run('obsLater')}>Не сейчас</button>` : state === 'done' && html`<button type="button" onClick=${undo}><${Icon} n="back" />Вернуть OBS как было</button>`}</div></div>`;
}
