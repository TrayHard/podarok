// The program without its server: the same auction, boards and names, with invented talk and money.
import {Auction, Refusal, newState} from './core/auction.js';
import {Board} from './core/board.js';
import {LEVELS, People} from './core/people.js';

const WHO = ['kortik', 'kitrok'], RUN = Date.now(), hears = new Set();
let who = 'kortik', telling = null;
const changed = () => { telling ??= setTimeout(() => { telling = null; for (const f of [...hears]) f(); }, 30); };

const people = People({own: [[7, 'orbit'], [6, 'Лена'], [5, 'Ёж', 'kotleta', 'nightowl'], [4, 'Дед Архимед', 'marmelad'], [3, 'Борода', 'Аня К', 'zxcursed'], [2, 'Мишаня', 'Лёша физик'], [1, 'teapot_russell']].flatMap(([level, ...names]) => names.map(name => ({id: 'own:' + name, name, level})))}, changed);
const boards = {
  kortik: Board({goals: [{id: 'g1', name: 'На новый микрофон', goal: 12000, sum: 8650, on: true}], into: 'g1', counters: [{id: 'c1', name: 'Умные слова гостя', n: 4, on: true}],
    notes: [{id: 'n1', text: 'Вопросы гостю пишите в чат', place: 'low', on: true}, {id: 'n2', text: 'Сегодня смотрим лекцию\nпро чёрные дыры', place: 'high', on: false}],
    bingo: {title: 'Бинго интервью', size: 4, on: true, marked: Array.from({length: 16}, (_, i) => [0, 2, 6, 8, 9, 10].includes(i)), cells: ['Это другое', 'Не перебивайте', 'Учёные доказали', 'В моём детстве', 'Долгая пауза', 'Вспомнил бабушку', 'Раньше было лучше', 'Пьёт воду', 'Все так делают', 'Как в том фильме', 'Ну вы же понимаете', 'Давайте честно', 'Показал график', 'Перешёл на шёпот', 'Хороший вопрос', 'Так задумано природой']}}, changed),
  kitrok: Board({goals: [{id: 'g1', name: 'На новый картридж', goal: 5000, sum: 1250, on: true}], into: 'g1', counters: [{id: 'c1', name: 'Смерти', n: 17, on: true}],
    notes: [{id: 'n1', text: 'Подсказки в чат не пишем', place: 'low', on: true}, {id: 'n2', text: 'Третья попытка босса', place: 'high', on: false}],
    bingo: {title: 'Бинго игры', size: 3, on: true, marked: Array.from({length: 9}, (_, i) => [0, 4, 5].includes(i)), cells: ['Упал с уступа', 'Забыл сохраниться', 'Ругает камеру', 'Пропустил сундук', 'Не туда', 'Умер боссу', 'Прочитал записку', 'Застрял в стене', 'Случайно победил']}}, changed),
};

const auction = new Auction({...newState(), covers: false, helper: false, sound: {spin: 'ticks', end: 'gong', volume: 0.5, file: null}, spinSeconds: 12}, {changed});
const GIVERS = ['Мишаня', 'kotleta', 'nightowl', 'Аня К', 'Борода', 'Дед Архимед', 'marmelad', 'zxcursed'], SUMS = [100, 150, 200, 300, 500, 700, 1000], any = list => list[Math.floor(Math.random() * list.length)];
const give = (lot, amount, name = any(GIVERS)) => { auction.donate({service: 'demo', live: crypto.randomUUID(), name, message: lot.name, amount, currency: 'RUB'}); auction.act('assign', {id: auction.state.donations.at(-1).id, to: [lot.id]}); };
for (const [name, sum, art] of [['Почему ночью небо тёмное', 3100, 'space'], ['Дискуссия о свободе воли', 2350, 'mind'], ['Как устроены чёрные дыры', 1900, 'atom'], ['Почему крестоносцы вообще куда-то пошли', 1250, 'history'], ['Старое кино с плохим переводом', 900, 'film'], ['Поесть супа и поговорить', 600, 'humor'], ['Реклама девяностых', 500, 'news'], ['Что угодно про барсуков', 350, null], ['Лекция про память осьминогов', 300, 'animals'], ['Спор о плоской Земле', 200, 'debate']]) {
  auction.act('lotAdd', {name}); const lot = auction.state.lots.at(-1); if (art) lot.art = `art/signs/${art}.webp`; give(lot, sum);
}
auction.act('timerSet', {ms: 7 * 60_000 + 35_000}); auction.act('timerStart');

const lamps = {state: 'on'}, HERE = 'Это показ. Подключения настраиваются в самой программе';
const view = () => {
  const {state} = auction, totals = auction.totals();
  return {
    run: RUN, port: 0, ai: 'off', helper: false, hotkeys: {go: 'Пробел', more: '+', less: '−', count: 'C'}, drag: false, services: {donationalerts: lamps, donatepay: lamps, patreon: lamps, boosty: {state: 'off'}},
    base: state.base, bank: {}, covers: state.covers, among: state.among, trust: state.trust, own: state.own, bonus: state.bonus, limit: state.limit, gift: state.gift, undo: auction.undoable, redo: auction.redoable,
    style: state.style, title: state.title, face: state.face, rules: state.rules, sound: state.sound, spinSeconds: state.spinSeconds, view: state.view, timer: state.timer, wheel: state.wheel, hasPrevious: Boolean(state.previous?.lots.length),
    lots: auction.lots.map(l => ({...l, value: totals.get(l.id) ?? 0})), people: {levels: LEVELS.map(({name, icon}) => ({name, icon})), list: people.all()}, hall: '', who, guide: {done: true}, board: boards[who].view(),
    chat: {twitch: 'show', youtube: ['@show'], all: {kortik: {twitch: 'show', youtube: ['@show']}, kitrok: {twitch: 'show', youtube: ['@show']}}, state: {twitch: 'on', youtube: 'on'}}, obs: {state: 'none', note: null, found: {}, name: null, live: false}, catching: null, window: true, gone: {}, donations: [...state.donations].reverse(),
  };
};
const extra = {peopleAdd: people.add, personSet: people.set, whoSet: ({who: next}) => { if (WHO.includes(next)) { who = next; GONG.turned?.(who); } }, press: ({key}) => key === 'count' ? boards[who].press() : auction.act('press', {key})};
const DATA = {people: () => people.levels(), board: () => Object.fromEntries(WHO.map(w => [w, boards[w].shown(auction.state.base)]))};

export const GONG = window.GONG = {
  who: () => who, scenes: null, turned: null, opened: null,
  /** For the pages of the program: the whole state at every change. */
  listen(f) { const tell = () => f(JSON.stringify(view())); hears.add(tell); setTimeout(tell); return () => hears.delete(tell); },
  /** For the scenes: the names and the board. */
  give(file, page) { const name = file.replace('.js', ''), tell = () => page[name](DATA[name]()); hears.add(tell); page.addEventListener('pagehide', () => hears.delete(tell)); tell(); },
  /** Answers with the words of a refusal, or with nothing. */
  do({do: name, ...args}) {
    try {
      if (name === 'window') { if (args.page) return HERE; return GONG.opened?.(); }
      if (Object.hasOwn(extra, name)) extra[name](args);
      else if (Object.hasOwn(boards.kortik.do, name)) (boards[args.who] ?? boards[who]).do[name](args);
      else if (['connect', 'disconnect', 'chatSet', 'keyCatch', 'keyStop'].includes(name) || /^obs/.test(name)) return HERE;
      else auction.act(name, args);
      changed();
    } catch (e) { if (!(e instanceof Refusal)) console.error(e); return e instanceof Refusal ? e.message : 'Не получилось. Попробуйте ещё раз'; }
  },
  donate() { const amount = any(SUMS); give(any(auction.lots), amount); boards.kortik.do.goalSet({id: 'g1', sum: Math.min(12000, boards.kortik.view().goals[0]?.sum + amount)}); },
  spin() {
    if (auction.state.wheel) auction.act('wheelClear'); auction.act('spin'); const {id, seconds} = auction.state.wheel;
    setTimeout(() => { if (auction.state.wheel?.id !== id) return; auction.act('wheelClear'); auction.act('view', {view: 'lots'}); }, (seconds + 9) * 1000); return seconds * 1000;
  },
};
// The show never comes to its end by itself.
setInterval(() => { const {timer} = auction.state; if (timer.done || timer.endsAt && timer.endsAt - Date.now() < 40_000) { auction.act('timerSet', {ms: 7 * 60_000 + 35_000}); auction.act('timerStart'); } }, 5000);
