// The auction itself: lots, donations, the timer and the wheel. No network and no files here.
import {randomInt, randomUUID} from './crypto.js';
import {preview} from './outside.js';
import {decide, exactLot, lotScore, videoId, wordLots} from './text.js';

const MINUTE = 60_000, MAX_TIME = 100 * 60 * MINUTE;
const cents = n => Math.round(n * 100);
const STEPS = {lotAdd: 'новый лот', lotRename: 'название', lotPicture: 'картинка', aliasDrop: 'слово', lotDelete: 'удаление лота', lotMerge: 'объединение', money: 'сумма', sum: 'сумма', assign: 'донат в лот', dismiss: 'донат не учтён', ask: 'возврат доната', giver: 'имя'}; // what can be taken back
export class Refusal extends Error {} // a message for the streamer, not a crash

const unread = d => d.status === 'new' || d.status === 'ask' && d.hints?.seems === 'reading';

export const newState = () => ({
  base: 'RUB', rates: {RUB: 1}, ratesDate: null, covers: true, among: 'videos', view: 'lots', nextHue: 0,
  sound: {spin: 'top', end: 'gong', volume: 0.7, file: null}, spinSeconds: 20,
  helper: true, // the model that reads donations; off: it is not even loaded
  trust: 'me', // me: the program only suggests; both: money goes to a known lot by itself, a new lot waits; all: new lots too
  own: {USD: 85, EUR: 85}, bonus: 3, limit: 60, // the streamer's own rates in rubles, minutes for a new leader, the longest video in minutes; 0 or nothing turns each off
  style: 'kortik', title: 'Аукцион', face: null, rules: ['Без копирайта и музыки', 'Без треша и зацикленных мемов', 'Смотрим до часа, +10 000 ₽ за ещё час', 'Новый лидер: +3 минуты'],
  leader: null, gift: null, // gift: the last time a new leader added minutes
  timer: {length: 10 * MINUTE, left: 10 * MINUTE, endsAt: null, done: false},
  lots: [], donations: [], wheel: null, previous: null, lastTx: {},
  superchats: null, // the last ones that are counted; null: the chat of YouTube has never been read
});

export class Auction {
  #finish; #queue = Promise.resolve(); #past = []; #future = [];

  /** read(message, lotNames) → [{quote, title}] or null while the model loads; look(title, 'videos' | 'games') → {app, names, art, title, long} or null */
  constructor(state, {changed = () => {}, read = async () => null, look = async () => null, patience = 20_000} = {}) {
    Object.assign(this, {state, changed, read, look, patience});
    this.#arm();
    for (const d of state.donations) if (unread(d)) this.#sort(d); // the program was closed while reading them
  }

  // ---------- money ----------
  get lots() { return this.state.lots.filter(l => !l.deleted); }
  totals() {
    const sum = new Map();
    for (const d of this.state.donations) if (d.status === 'done') for (const p of d.parts) sum.set(p.lot, (sum.get(p.lot) ?? 0) + cents(p.value));
    return new Map([...sum].map(([lot, c]) => [lot, c / 100]));
  }
  #worth(amount, currency) {
    const {rates, base, own} = this.state, rate = c => own[c] || rates[c];
    return currency === base ? amount : rate(currency) && rate(base) ? cents(amount * rate(currency) / rate(base)) / 100 : null;
  }
  setRates(rates, date) {
    Object.assign(this.state, {rates, ratesDate: date});
    for (const d of this.state.donations) if (d.value === null && (d.value = this.#worth(d.amount, d.currency)) !== null && d.status === 'new') this.#sort(d);
    this.changed();
  }
  #setBase(base) {
    if (!this.state.rates[base]) throw new Refusal('Курс этой валюты ещё не загружен');
    this.state.base = base;
    for (const d of this.state.donations) {
      d.value = this.#worth(d.amount, d.currency);
      if (d.parts.length && d.value !== null) d.parts = split(d.value, d.parts.map(p => p.lot));
    }
  }

  // ---------- donations ----------
  /**
   * DonatePay reports one donation twice: at once over the socket ("live") and later in the list of transactions ("tx"), under
   * different ids. The second report joins the first by its content. linkOnly: an old transaction, it may join but never add money.
   */
  donate({service, live, tx, name, message, amount, currency, test = false}, {linkOnly = false} = {}) {
    if (!(amount > 0) || !Number.isFinite(amount)) return;
    const kind = tx ? 'tx' : 'live', id = String(tx ?? live), all = this.state.donations;
    if (all.some(d => d.service === service && d[kind] === id)) return;
    const twin = service === 'donatepay' && all.find(d => d.service === service && !d[kind] && d.name === name && d.message === message && d.amount === amount);
    if (twin) { twin[kind] = id; return; }
    if (linkOnly) return;
    const d = {id: randomUUID(), service, [kind]: id, name, message, amount, currency, value: this.#worth(amount, currency), at: Date.now(), status: 'new', parts: [], by: null, why: null, hints: null, test};
    all.push(d);
    if (!this.state.timer.endsAt && (this.state.timer.done || !this.lots.length)) { d.between = true; this.#stale(); }
    this.changed();
    if (d.value !== null) this.#sort(d);
    return d;
  }

  /** The program runs beside OBS on every stream. What came while no auction went on waits three hours, it may be for the next one; then it leaves. */
  #stale() { const old = Date.now() - 180 * MINUTE; this.state.donations = this.state.donations.filter(d => !(d.between && d.status === 'ask' && d.at < old)); }

  #sort(d) {
    const hold = d.test ? 'test' : this.state.timer.done ? 'late' : this.state.trust === 'me' ? 'me' : null; // the answer is only a hint, the streamer presses it
    const video = videoId(d.message), exact = video ? this.lots.find(l => l.app === 'yt:' + video) : exactLot(d.message, this.lots);
    const near = exact || video ? [] : wordLots(d.message, this.lots);
    if (near.length === 1) return hold ? this.#ask(d, hold, {lots: [near[0].id], seems: 'words'}) : this.#give(d, [near[0].id], 'rule', 'words');
    if (near.length) return this.#ask(d, hold ?? 'maybe', {lots: near.slice(0, 4).map(l => l.id), seems: 'maybe'});
    if (exact) return hold ? this.#ask(d, hold, {lots: [exact.id], seems: video ? 'link' : 'name'}) : this.#give(d, [exact.id], 'rule', video ? 'link' : 'name');
    if (hold) this.#ask(d, hold, {seems: 'reading'}); // the streamer need not wait for the hint
    const think = () => this.#think(d, hold).catch(e => { console.error(e); if (unread(d)) this.#ask(d, hold ?? 'none', {seems: 'none'}); });
    if (video) think(); else this.#queue = this.#queue.then(think); // a link needs no model
  }

  async #think(d, hold) {
    if (!unread(d)) return; // the streamer was faster
    if (videoId(d.message)) { // the link itself says what to watch
      const seen = await this.look(d.message, 'videos').catch(() => null);
      if (!unread(d)) return;
      if (!seen || hold) return this.#ask(d, hold ?? 'none', {titles: seen ? [seen.title] : [], seems: seen ? 'link' : 'none', seen});
      return this.#give(d, [(this.lots.find(l => l.app === seen.app) ?? this.#create(seen.title, seen)).id], 'rule', 'link');
    }
    const near = this.lots.map(l => [lotScore(d.message, l), l.name]).sort((a, b) => b[0] - a[0]).slice(0, 40).map(x => x[1]);
    const found = await Promise.race([this.read(d.message, near), new Promise(r => setTimeout(r, Math.max(0, d.at + this.patience - Date.now()), null).unref())]); // a heavy game may leave no processor to the model, the donation must not wait for it unseen
    if (!unread(d)) return;
    const choice = decide(d.message, found ?? [], this.lots);
    if (hold) return this.#ask(d, hold, choice.lot ? {lots: [choice.lot], seems: 'ai'} : choice.title ? {titles: [choice.title], seems: 'new'} : {...choice, seems: choice.why});
    const heard = found?.find(f => f.quote)?.quote ?? null;
    if (choice.lot) return this.#give(d, [choice.lot], 'ai', heard);
    if (!choice.title) return this.#ask(d, choice.why, choice);
    const seen = await this.#look(choice.title);
    if (!unread(d)) return;
    const same = exactLot(choice.title, this.lots) ?? (seen && this.lots.find(l => l.app === seen.app));
    if (!same && this.state.trust !== 'all') { const own = d.message.trim(); return this.#ask(d, 'new', {titles: own.length <= 60 && own.toLowerCase() !== choice.title.toLowerCase() ? [choice.title, own] : [choice.title]}); } // any phrase can be a lot here, so only a person knows a topic from a greeting
    this.#give(d, [(same ?? this.#create(choice.title, seen)).id], 'ai', heard);
  }
  #look(title) { return this.state.covers ? this.look(title, this.state.among).catch(() => null) : null; }

  /** seems: what the program thinks of the donation when it waits for another reason (why) */
  #ask(d, why, {lots = [], titles = [], quote = null, seems = null, seen = null} = {}) {
    Object.assign(d, {status: 'ask', why, hints: {lots, titles, quote, seems, seen}, parts: []});
    this.changed();
  }
  #give(d, lots, by, how = null) {
    Object.assign(d, {status: 'done', by, how, parts: split(d.value, lots), given: Date.now()});
    this.#lead(true);
    this.changed();
  }

  #create(name, seen = null) {
    const lot = {id: randomUUID(), name: name.trim().slice(0, 100), aliases: [], hue: this.state.nextHue, at: Date.now()};
    this.state.nextHue = (this.state.nextHue + 137.508) % 360; // golden angle: neighbours never look alike
    this.state.lots.push(lot);
    if (seen) this.#dress(lot, seen); else this.#search(lot);
    return lot;
  }
  #search(lot) { this.#look(lot.name)?.then(s => { if (s && !lot.art && !lot.app && !lot.plain) { this.#dress(lot, s); this.changed(); } }); } // a picture the streamer chose meanwhile stays
  #dress(lot, {app, names, art, title = null, long = null, sure = true}) {
    const link = videoId(lot.name); if (link) lot.name = title.slice(0, 100);
    Object.assign(lot, {app, art, long, clip: title, guess: !sure, aliases: [...new Set([...lot.aliases, ...names])]});
  }

  /** Who stands first. A bet that brings a new leader adds minutes; a lot that was removed or renamed does not. */
  #lead(bet) {
    const {state} = this, totals = this.totals(), worth = l => totals.get(l.id) ?? 0;
    const first = this.lots.filter(l => worth(l) > 0).sort((a, b) => worth(b) - worth(a) || a.at - b.at)[0]?.id ?? null;
    if (bet && first && state.leader && first !== state.leader && state.timer.endsAt && state.bonus > 0) { this.#setTime(this.#left() + state.bonus * MINUTE, true); state.gift = {at: Date.now(), minutes: state.bonus}; }
    state.leader = first;
  }

  // ---------- taking a step back ----------
  #again(d) { if (d.hints?.seems !== 'reading') return this.#ask(d, 'back', d.hints ?? undefined); d.status = 'new'; this.#sort(d); }
  get undoable() { return this.#past.at(-1)?.step ?? null; }
  get redoable() { return this.#future.at(-1)?.step ?? null; }
  #shot(step) { return {step, lots: structuredClone(this.state.lots), donations: structuredClone(this.state.donations)}; }
  /** One step from one pile to the other: back with undo, forward again with redo. */
  #step(from, to, nothing) {
    const past = from.pop(); if (!past) throw new Refusal(nothing);
    to.push(this.#shot(past.step));
    const {lots, donations} = this.state, copy = (to, from, keys) => { for (const k of keys) to[k] = from[k]; return to; };
    const bring = (now, was, keys) => was.map(w => { const n = now.find(x => x.id === w.id); return n ? copy(n, w, keys) : w; });
    const reading = new Map(donations.filter(d => unread(past.donations.find(w => w.id === d.id) ?? {})).map(d => [d.id, structuredClone(d)])); // sorted since then
    const before = new Set(past.donations.map(d => d.id)), kept = donations.filter(d => !before.has(d.id) && d.service !== 'hand'); // money that came later stays
    this.state.donations = [...bring(donations, past.donations, ['status', 'parts', 'by', 'how', 'why', 'hints', 'given', 'who']), ...kept];
    for (const d of this.state.donations) { const r = reading.get(d.id); if (r?.by === 'you') { d.hints = r.hints; this.#again(d); } else if (r) copy(d, r, ['status', 'parts', 'by', 'how', 'why', 'hints', 'given']); }
    const known = new Set(past.lots.map(l => l.id)), used = new Set(this.state.donations.flatMap(d => d.parts.map(p => p.lot)));
    this.state.lots = [...bring(lots, past.lots, ['name', 'aliases', 'art', 'app', 'long', 'clip', 'guess', 'plain', 'deleted']), ...lots.filter(l => !known.has(l.id) && used.has(l.id))];
  }

  #lot(id) { const lot = this.lots.find(l => l.id === id); if (!lot) throw new Refusal('Этого лота уже нет'); return lot; }
  #donation(id) { const d = this.state.donations.find(x => x.id === id); if (!d) throw new Refusal('Этого доната уже нет'); return d; }

  // ---------- the timer ----------
  #left() { const {endsAt, left} = this.state.timer; return endsAt ? Math.max(0, endsAt - Date.now()) : left; }
  #arm() {
    clearTimeout(this.#finish);
    const {timer} = this.state;
    if (!timer.endsAt) return;
    this.#finish = setTimeout(() => {
      if (timer !== this.state.timer) return;
      if (Date.now() < timer.endsAt) return this.#arm(); // setTimeout may fire a little early
      Object.assign(timer, {left: 0, endsAt: null, done: true});
      this.changed();
    }, Math.max(0, timer.endsAt - Date.now()));
    this.#finish.unref?.();
  }
  #setTime(left, running) {
    left = Math.min(MAX_TIME, Math.max(0, Math.round(left)));
    const {timer} = this.state;
    Object.assign(timer, {left, endsAt: running && left ? Date.now() + left : null, done: running && !left, length: Math.max(left, timer.length)});
    this.#arm();
  }

  // ---------- what the streamer does ----------
  do = {
    lotAdd: ({name, value}) => {
      if (!name?.trim()) throw new Refusal('Напишите название лота');
      if (value < 0) throw new Refusal('Сумма нового лота не бывает меньше нуля');
      const video = videoId(name), same = this.lots.find(l => video ? l.app === 'yt:' + video : l.name.toLowerCase() === name.trim().toLowerCase());
      if (same && !value) throw new Refusal('Такой лот уже есть');
      const lot = same ?? this.#create(name);
      if (value) this.do.money({id: lot.id, value});
    },
    lotRename: ({id, name}) => { const lot = this.#lot(id); if (!name?.trim()) return; lot.name = name.trim().slice(0, 100); if (!lot.app && !lot.art && !lot.plain) this.#search(lot); },
    /** video: another YouTube video; sign: one of our drawings; art: a file the server has saved; nothing: no picture. */
    lotPicture: ({id, video, title, long, sign, art}) => {
      const lot = this.#lot(id);
      if (/^[\w-]{11}$/.test(video ?? '')) Object.assign(lot, {app: 'yt:' + video, art: preview(video), clip: String(title ?? '').slice(0, 200) || null, long: /^[\d:]{1,9}$/.test(long ?? '') ? long : null, guess: false, plain: false});
      else if (/^[a-z]{1,20}$/.test(sign ?? '')) Object.assign(lot, {app: null, art: `art/signs/${sign}.webp`, clip: null, long: null, guess: false, plain: true});
      else if (/^\/picture\/[\w-]+\.\w+$/.test(art ?? '')) Object.assign(lot, {art, guess: false, plain: true});
      else Object.assign(lot, {app: null, art: null, clip: null, long: null, guess: false, plain: true});
    },
    aliasDrop: ({id, alias}) => { const lot = this.#lot(id); lot.aliases = lot.aliases.filter(a => a !== alias); },
    lotDelete: ({id}) => { this.#lot(id).deleted = true; },
    lotMerge: ({id, into}) => {
      const from = this.#lot(id), to = this.#lot(into);
      if (from === to) return;
      for (const d of this.state.donations) for (const p of d.parts) if (p.lot === id) p.lot = into;
      to.aliases = [...new Set([...to.aliases, from.name, ...from.aliases])];
      if (!to.art) Object.assign(to, {art: from.art, app: from.app, long: from.long, clip: from.clip, guess: from.guess});
      this.state.lots = this.state.lots.filter(l => l !== from);
    },
    money: ({id, value}) => {
      const amount = cents(Number(value)) / 100;
      if (!amount || !Number.isFinite(amount)) throw new Refusal('Напишите сумму числом');
      if (Math.abs(amount) > 1e9) throw new Refusal('Сумма не бывает больше миллиарда');
      if ((this.totals().get(this.#lot(id).id) ?? 0) + amount < 0) throw new Refusal('В лоте нет столько денег');
      this.state.donations.push({id: randomUUID(), service: 'hand', name: 'Стример', message: '', amount, currency: this.state.base, value: amount, at: Date.now(), given: Date.now(), status: 'done', by: 'you', parts: [{lot: id, value: amount}]});
      this.#lead(amount > 0);
    },
    /** The sum of a lot becomes exactly this. */
    sum: ({id, value}) => { const now = this.totals().get(this.#lot(id).id) ?? 0; if (!(value >= 0)) throw new Refusal('Напишите сумму числом'); if (cents(value) !== cents(now)) this.do.money({id, value: value - now}); },
    assign: ({id, to}) => {
      const d = this.#donation(id);
      if (d.value === null) throw new Refusal('Для этой валюты пока нет курса');
      if (!Array.isArray(to) || !to.length) throw new Refusal('Выберите лот');
      const lots = [...new Set(to.map(t => typeof t === 'string' ? this.#lot(t) : exactLot(t.title, this.lots) ?? this.#create(t.title, d.hints?.seen?.title === t.title ? d.hints.seen : null)))]; // the very video of the link
      const quote = d.hints?.quote;
      if (quote && lots.length === 1 && lotScore(quote, lots[0]) < 0.85) lots[0].aliases.push(quote); // next time it goes there by itself
      this.#give(d, lots.map(l => l.id), 'you');
    },
    undo: () => this.#step(this.#past, this.#future, 'Отменять нечего'),
    redo: () => this.#step(this.#future, this.#past, 'Возвращать нечего'),
    /** The name the streamer knows. The name that was sent stays: DonatePay's second report is found by it. */
    giver: ({id, name}) => { const d = this.#donation(id), who = String(name ?? '').trim().slice(0, 60); d.who = who && who !== d.name ? who : null; },
    dismiss: ({id}) => { Object.assign(this.#donation(id), {status: 'off', parts: []}); },
    ask: ({id}) => this.#again(this.#donation(id)),

    timerStart: () => { if (!this.#left()) throw new Refusal('Время вышло. Добавьте минуту или задайте новое'); this.#setTime(this.#left(), true); },
    timerPause: () => this.#setTime(this.#left(), false),
    timerAdd: ({ms}) => { const {endsAt, done} = this.state.timer; this.#setTime(this.#left() + Number(ms), Boolean(endsAt) || (done && ms > 0)); },
    timerSet: ({ms}) => {
      if (!(ms > 0)) throw new Refusal('Напишите время, например 10:00');
      this.state.timer.length = 0;
      this.#setTime(Number(ms), Boolean(this.state.timer.endsAt));
    },

    /** A hot key: go runs or stops the timer and spins the open wheel; more and less are a minute. A winner on the screen is not spun away by a key. */
    press: ({key}) => {
      const {view, wheel, timer} = this.state;
      if (view === 'wheel') { if (key === 'go' && !wheel) this.do.spin({}); return; }
      if (key === 'go') this.do[timer.endsAt ? 'timerPause' : 'timerStart']();
      if (key === 'more' || key === 'less') this.do.timerAdd({ms: key === 'more' ? MINUTE : -MINUTE});
    },

    view: ({view}) => { this.state.view = view === 'wheel' ? 'wheel' : 'lots'; },
    spin: ({seconds}) => {
      const {state} = this;
      if (state.wheel && Date.now() < state.wheel.startedAt + state.wheel.seconds * 1000) throw new Refusal('Колесо ещё крутится');
      const slices = this.slices();
      if (!slices.length) throw new Refusal('В лотах пока нет денег');
      state.spinSeconds = Math.min(120, Math.max(5, Number(seconds) || state.spinSeconds));
      let ticket = randomInt(slices.reduce((s, l) => s + cents(l.value), 0));
      const winner = slices.find(l => (ticket -= cents(l.value)) < 0).id;
      state.wheel = {id: randomUUID(), slices, winner, seconds: state.spinSeconds, startedAt: Date.now() + 150, place: 0.08 + randomInt(1000) / 1000 * 0.84};
      state.view = 'wheel';
    },
    wheelClear: () => { this.state.wheel = null; },

    settings: ({base, helper, covers, among, sound, spinSeconds, trust, own, bonus, limit, style, title, rules}) => {
      const {state} = this, line = (t, most) => String(t).trim().slice(0, most);
      if (['me', 'both', 'all'].includes(trust)) state.trust = trust;
      if (['kortik', 'plain'].includes(style)) state.style = style;
      if (bonus >= 0 && bonus <= 60) state.bonus = Number(bonus);
      if (limit >= 0 && limit <= 1440) state.limit = Number(limit);
      if (title !== undefined) state.title = line(title, 60) || 'Аукцион';
      if (Array.isArray(rules)) state.rules = rules.map(r => line(r, 90)).filter(Boolean).slice(0, 8);
      if (own) { // counts for the donations that are not in the lots yet
        for (const c of ['USD', 'EUR']) if (c in own) state.own[c] = own[c] > 0 && own[c] < 10_000 ? Number(own[c]) : null;
        for (const d of state.donations) if (d.status === 'ask' || d.status === 'new') d.value = this.#worth(d.amount, d.currency);
      }
      if (['gong', 'off'].includes(sound?.end)) state.sound.end = sound.end;
      if (['videos', 'games'].includes(among)) this.state.among = among;
      if (base) this.#setBase(base);
      if (typeof covers === 'boolean') this.state.covers = covers;
      if (typeof helper === 'boolean') this.state.helper = helper;
      if (Number(spinSeconds) >= 5) this.state.spinSeconds = Math.min(120, Number(spinSeconds));
      if (['top', 'ticks', 'file', 'off'].includes(sound?.spin)) this.state.sound.spin = sound.spin;
      if (sound?.volume >= 0 && sound.volume <= 1) this.state.sound.volume = Number(sound.volume);
    },
    reset: () => {
      const {lots, donations, timer} = this.state;
      this.state.previous = {lots, donations};
      Object.assign(this.state, {lots: [], donations: [], wheel: null, view: 'lots', leader: null, gift: null, timer: {length: timer.length, left: timer.length, endsAt: null, done: false}});
      this.#arm();
    },
    restore: () => {
      const {previous, lots, donations} = this.state;
      if (!previous) throw new Refusal('Прошлого аукциона нет');
      Object.assign(this.state, previous, {previous: {lots, donations}, wheel: null, view: 'lots'});
    },
  };

  slices() {
    const totals = this.totals();
    return this.lots.map(l => ({id: l.id, name: l.name, hue: l.hue, art: l.art ?? null, app: l.app ?? null, long: l.long ?? null, value: totals.get(l.id) ?? 0})).filter(l => l.value > 0).sort((a, b) => b.value - a.value);
  }

  act(name, args = {}) {
    if (!Object.hasOwn(this.do, name)) throw new Refusal('Неизвестная команда');
    if (['lotAdd', 'timerStart'].includes(name)) this.#stale();
    const step = STEPS[name], before = step && this.#shot(step);
    this.do[name](args);
    if (before) { this.#future = []; if (this.#past.push(before) > 40) this.#past.shift(); }
    if (['reset', 'restore'].includes(name) || args.base) { this.#past = []; this.#future = []; } // the sums before that are in other money or in another auction
    this.#lead(false);
    this.changed();
  }
}

/** Equal parts to the kopeck; the remainder goes to the first lot. */
function split(value, lots) {
  const all = cents(value), each = Math.trunc(all / lots.length);
  return lots.map((lot, i) => ({lot, value: (i ? each : all - each * (lots.length - 1)) / 100}));
}
