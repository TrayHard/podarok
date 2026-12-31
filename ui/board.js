// The board: what stands on the screen of the stream beside the talk. The window of the program and the panel inside OBS (dock.js) show the same parts.
import {html, useEffect, useLayoutEffect, useRef, useState, Field, Icon, IconButton, Key, Segments, cash, number, percent, plural, run, say, signed} from './lib.js';

// ---------- the two ----------
export const NAMES = {kortik: 'Кортик', kitrok: 'Китрок'}; // the settings take them from here too
const FACES = {kortik: 'art/face.webp', kitrok: 'art/kitrok.webp'};
/** Commands for the board of one of the two: a field may give its text when the other one is already on air. */
export const runFor = who => (name, args) => run(name, {...args, who});
/** Who is on air. While OBS streams or records, the first press only asks: the scenes change before everybody. */
export function Who({s}) {
  const [asked, ask] = useState(false), box = useRef(), other = s.who === 'kortik' ? 'kitrok' : 'kortik', {live} = s.obs, note = s.obs.state === 'done' && s.obs.note, go = () => { ask(false); run('whoSet', {who: other}); };
  useEffect(() => ask(false), [s.who, live]);
  useEffect(() => {
    if (!asked) return;
    const away = e => { if (e.type === 'keydown' ? e.key === 'Escape' : !box.current.contains(e.target)) ask(false); };
    addEventListener('pointerdown', away); addEventListener('keydown', away); return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', away); };
  }, [asked]);
  return html`<div class=${`who ${asked ? 'asked' : ''}`} ref=${box} role="group" aria-label="Кто ведёт стрим">${Object.entries(NAMES).map(([k, name]) => html`<button type="button" key=${k} aria-pressed=${k === s.who} onClick=${() => k === s.who ? ask(false) : live ? ask(true) : go()}><img class=${k} src=${FACES[k]} alt="" />${name}</button>`)}
    ${asked && html`<div class="sure" role="alert"><p>Сменить сцены посреди эфира?</p><button type="button" class="main" onClick=${go}>Сменить</button><button type="button" class="plain-button" onClick=${() => ask(false)}>Нет</button></div>`}
    ${note && html`<p class="way" role="status"><${Icon} n="warn" size=${20} />${note}</p>`}</div>`;
}
/** Each of the two has a page of his own. The other one's is only put away: what was being typed there waits for him. */
export function Each({s, page}) {
  const seen = useRef({}), was = useRef(s.who); seen.current[s.who] = s;
  useLayoutEffect(() => {
    if (was.current === s.who) return; was.current = s.who;
    document.querySelector('.each:not([hidden])>*').animate([{opacity: 0, translate: s.who === 'kitrok' ? '1.6rem' : '-1.6rem'}, {opacity: 1, translate: '0'}], {duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)'});
  }, [s.who]);
  return Object.entries(seen.current).map(([who, his]) => html`<div key=${who} class=${`each ${who}`} hidden=${who !== s.who}>${page(his)}</div>`);
}

// ---------- the parts ----------
/** A press turns a value into a field in its place. A text the program did not take stays in the field. */
export function Text({value, show = value, save, title = 'Изменить', ...props}) {
  const [edit, setEdit] = useState(false);
  if (edit) return html`<${Field} class="edit" value=${String(value)} ...${props} onDone=${async t => { if (t?.trim() && t.trim() !== String(value) && await save(t.trim()) === false) return false; setEdit(false); }} />`;
  return html`<button type="button" class="text" title=${title} onClick=${() => setEdit(true)}>${show}</button>`;
}
export const Eye = ({on, set}) => html`<${IconButton} n=${on ? 'eye' : 'hide'} size=${22} label=${on ? 'Убрать с экрана стрима' : 'Показать на экране стрима'} onClick=${() => set(!on)} />`;
export const thrown = (name, run) => say({text: `Удалено: «${name}»`, label: 'Вернуть', act: () => run('boardBack')});
const Bin = ({what, x, run}) => html`<${IconButton} n="trash" size=${22} class="round bin" label="Удалить" onClick=${async () => { if (await run(what, {id: x.id})) thrown(x.name, run); }} />`;
export const whole = n => n.toLocaleString('ru-RU');

/** tight: a narrow column, there is no room for long hints. */
export function Counters({s, tight}) {
  const {counters} = s.board, run = runFor(s.who), first = counters.find(c => c.on);
  return html`${counters.length > 0 && html`<ul>${counters.map(c => html`<li key=${c.id} class=${c.on ? '' : 'hid'}><button type="button" class="bump" aria-label=${`Прибавить: ${c.name}`} onClick=${() => run('counterBump', {id: c.id, by: 1})}>+1</button>
      <span class="count"><${Text} value=${c.n} show=${html`<i key=${c.n}>${whole(c.n)}</i>`} aria-label="Число" inputmode="numeric" maxlength="8" save=${t => { const n = signed(t, c.n); if (n !== null) return run('counterSet', {id: c.id, n: Math.max(0, n)}); }} /></span>
      <div class="what"><${Text} value=${c.name} area=${tight} aria-label="Название счётчика" maxlength="60" save=${name => run('counterSet', {id: c.id, name})} />${c === first && s.hotkeys?.count && html`<small title="Работает из любого окна"><${Key} k=${'Ctrl Alt ' + s.hotkeys.count} /></small>`}</div>
      <${Bin} what="counterDrop" x=${c} run=${run} /><button type="button" class="round less" title="Убавить на 1" aria-label="Убавить на 1" disabled=${!c.n} onClick=${() => run('counterBump', {id: c.id, by: -1})}>−1</button><${Eye} on=${c.on} set=${on => run('counterSet', {id: c.id, on})} /></li>`)}</ul>`}
    <${Plus} place=${counters.length ? 'Ещё счётчик' : tight ? 'Что считать' : 'Что считать, например «ушёл от вопроса»'} label="Новый счётчик" add=${name => run('counterAdd', {name})} />`;
}
export function Goals({s, tight}) {
  const {goals, into} = s.board, run = runFor(s.who);
  return html`${goals.length > 0 && html`<ul>${goals.map(g => { const here = g.id === into, money = (key, label) => html`<${Text} value=${g[key]} show=${cash(g[key], s.base)} title=${key === 'sum' ? 'Изменить. +500 прибавит, −500 убавит' : 'Изменить цель'} aria-label=${label} inputmode="decimal" maxlength="14" save=${t => { const v = signed(t, g[key]); if (v !== null) return run('goalSet', {id: g.id, [key]: Math.max(0, v)}); }} />`;
      return html`<li key=${g.id} class=${`goal ${g.on ? '' : 'hid'}`}><button type="button" class="round into" aria-pressed=${here} title=${here ? 'Донаты идут сюда, пробные не считаются' : 'Направить донаты сюда'} aria-label="Донаты идут сюда" onClick=${() => run('goalInto', {id: here ? null : g.id})}><${Icon} n="gift" size=${22} /></button>
        <div class="what"><${Text} value=${g.name} area=${tight} aria-label="Название сбора" maxlength="60" save=${name => run('goalSet', {id: g.id, name})} /><p><b>${money('sum', 'Собрано')}</b><span>из</span>${money('goal', 'Цель')}<em>${percent(g.sum / g.goal)}</em></p></div>
        <${Bin} what="goalDrop" x=${g} run=${run} /><${Eye} on=${g.on} set=${on => run('goalSet', {id: g.id, on})} /><i class="bar" style=${{'--w': Math.min(1, g.sum / g.goal).toFixed(3)}}></i></li>`; })}</ul>`}
    <${Plus} place=${goals.length ? 'Ещё сбор' : tight ? 'На что собираем' : 'На что собираем, например «новый микрофон»'} label="Новый сбор" sum="Цель" add=${(name, goal) => run('goalAdd', {name, goal})} />`;
}
export const Board = ({s}) => html`<${Each} s=${s} page=${s => html`<div class="board">
  <section><h3>Счётчики</h3><${Counters} s=${s} /></section>
  <section class=${s.board.bingo.on ? '' : 'hid'}><${Bingo} s=${s} /></section>
  <section><h3>Сборы${s.board.goals.length > 0 && !s.board.into && html`<small>выберите, куда идут донаты</small>`}</h3><${Goals} s=${s} /></section></div>`} />`;
/** The row that adds one more. sum: the name of the second field, it must have a number. */
function Plus({place, label, sum, add}) {
  const [name, setName] = useState(''), [text, setText] = useState(''), first = useRef(), second = useRef();
  const go = async e => { e.preventDefault(); if (!name.trim()) return first.current.focus(); if (sum && !(number(text) > 0)) return second.current.focus(); if (await add(name, number(text))) { setName(''); setText(''); first.current?.focus(); } };
  return html`<form class="plus" onSubmit=${go}><${IconButton} n="plus" type="submit" label=${label} size=${22} /><input ref=${first} value=${name} onInput=${e => setName(e.target.value)} placeholder=${place} aria-label=${label} maxlength="60" />${sum && html`<input ref=${second} class="money" value=${text} onInput=${e => setText(e.target.value)} placeholder=${sum} aria-label=${sum} inputmode="decimal" maxlength="14" />`}</form>`;
}

/** «Игра»: a press marks. «Фразы»: a press writes; several lines pasted at once go into the cells one after another. */
export function Bingo({s}) {
  const b = s.board.bingo, run = runFor(s.who), [mode, setMode] = useState(b.cells.some(Boolean) ? 'play' : 'words'), grid = useRef(), latest = useRef(); latest.current = b;
  const many = b.size ** 2, at = Array.from({length: many}, (_, i) => i), marked = at.filter(i => b.marked[i]);
  const save = cells => run('bingoSet', {cells: [...cells, ...b.cells.slice(cells.length)]}), typed = () => [...grid.current.querySelectorAll('textarea')].map(t => t.value);
  const paste = (e, i, set) => {
    const lines = e.clipboardData.getData('text').split('\n').map(t => t.trim()).filter(Boolean); if (lines.length < 2) return;
    e.preventDefault(); const cells = typed(); cells.splice(i, lines.length, ...lines); set(lines[0]); save(cells.slice(0, 25));
    if (i + lines.length > many) say({text: `Вошло ${many - i} из ${plural(lines.length, 'фразы', 'фраз', 'фраз')}`});
  };
  const clear = async () => { if (await run('bingoClear')) say({text: 'Отметки сброшены', label: 'Вернуть', act: async () => { for (const i of marked) if (!latest.current.marked[i]) await run('bingoMark', {at: i}); }}); };
  return html`<h3><${Text} value=${b.title} aria-label="Название бинго" maxlength="40" save=${title => run('bingoSet', {title})} />${!b.on && html`<small>не на экране</small>`}<${Segments} label="Что делает нажатие на клетку" list=${{play: 'Игра', words: 'Фразы'}} now=${mode} pick=${setMode} /><${Eye} on=${b.on} set=${on => run('bingoSet', {on})} /></h3>
    <div class=${`bingo of${b.size}`} ref=${grid}>${at.map(i => mode === 'play' ? html`<button type="button" key=${i} aria-pressed=${Boolean(b.marked[i])} style=${longest(b.cells[i])} disabled=${!b.cells[i] && !b.marked[i]} onClick=${() => run('bingoMark', {at: i})}>${b.cells[i]}</button>` : html`<${Phrase} key=${i} value=${b.cells[i] ?? ''} place=${i ? '' : 'Например «это другое»'} save=${() => save(typed())} paste=${(e, set) => paste(e, i, set)} />`)}</div>
    <div class="line">${mode === 'play' ? html`<button type="button" disabled=${!marked.length} onClick=${clear}><${Icon} n="back" />Сбросить отметки</button>` : html`<${Segments} label="Размер бинго" list=${{3: '3 × 3', 4: '4 × 4', 5: '5 × 5'}} now=${b.size} pick=${n => run('bingoSet', {size: Number(n)})} /><span>Вставьте список, и он ляжет по клеткам</span>`}</div>`;
}
/** The longest word, in letters of usual width, decides how large the letters of a narrow cell may be. */
const longest = text => ({'--long': Math.max(4, ...(text ?? '').split(/[\s-]+/).map(w => w.length + 0.4 * (w.match(/[джмфшщыюwm]/gi)?.length ?? 0)))});
/** A text that is always a field: empty is an answer too. */
export function Phrase({value, place, save, paste, label = 'Фраза', most = 60}) {
  const [text, set] = useState(value); useEffect(() => set(value), [value]);
  const key = e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } if (e.key === 'Escape') { e.target.value = value; set(value); e.target.blur(); } };
  return html`<label style=${longest(text || place)}><textarea value=${text} placeholder=${place} aria-label=${label} maxlength=${most} rows="1" data-raw=${text.trim() !== value ? '' : undefined} onInput=${e => set(e.target.value)} onPaste=${e => paste?.(e, set)} onBlur=${() => { if (text.trim() !== value) save(text.trim()); }} onKeyDown=${key} /></label>`;
}
