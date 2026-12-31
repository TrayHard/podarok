// The people who support the stream every month: from Patreon, from Boosty and written in by hand. The scenes show them by levels.
import {randomUUID} from './crypto.js';
const DAY = 86_400_000, TICK = 120_000;
const bad = message => Object.assign(new Error(message), {bad: true});
const get = (url, init = {}) => fetch(url, {...init, headers: {'user-agent': 'Gong', ...init.headers}, signal: AbortSignal.timeout(20_000)});

/** The dearest first; a sum in either money finds the dearest level it pays for. The icon is the number of the level too. */
// shortcut: these are the levels of one streamer, Kortik; make them editable when somebody else needs the list
export const LEVELS = [['БАБОЧКА', 5000, 50], ['Финка ЛГБТ', 3000, 30], ['Кукри', 2000, 20], ['Штык', 1000, 10], ['Швейцарский', 500, 5], ['Туристический', 300, 3], ['Перочинный', 100, 1], ['Пластиковый', 0, 0]].map(([name, rub, usd], i) => ({name, rub, usd, icon: 8 - i}));
export const levelOf = (sum, money) => LEVELS.find(l => sum >= l[money]).icon;

/** «Имя Фамилия» becomes «Имя Ф»: a real surname must not get to the stream by itself. A nickname stays. */
export function short(name) {
  const words = String(name ?? '').replace(/@.*$/, '').trim().split(/\s+/).slice(0, 6);
  return (words.length > 1 && words.every(w => /^\p{Lu}[\p{L}'’-]*\p{Ll}$/u.test(w)) ? `${words[0]} ${words[1][0]}` : words.join(' ')).slice(0, 40) || 'Без имени';
}

/** saved: what save() was given last time. */
export function People(saved, save) {
  const state = {own: [], last: {}, edits: {}, seen: {}, ...saved};
  const joined = () => Object.entries(state.last).flatMap(([from, list]) => list.map(p => ({...p, from, ...state.edits[p.id]})));
  const same = (own, p) => [own.name, short(own.name)].some(n => n.toLowerCase() === p.name.toLowerCase());
  /** Whom he wrote in by hand is his, even if a service brings the same name: shown once and never taken away by it. */
  const all = () => [...joined().filter(p => !state.own.some(o => same(o, p))), ...state.own.map(p => ({...p, from: 'own'}))];
  const level = n => LEVELS.some(l => l.icon === n) ? n : 1, clean = name => String(name ?? '').trim().slice(0, 40);
  return {
    all,
    /** For the scenes. fresh: came less than a day ago. */
    levels(now = Date.now()) {
      const list = all().filter(p => !p.hidden), came = p => now - (state.seen[p.id] ?? 0) < DAY, many = list.filter(came).length * 2 > list.length; // a whole list written in today is not news
      return LEVELS.map(l => ({name: l.name, icon: l.icon, names: list.filter(p => p.level === l.icon).map(p => ({name: p.name, fresh: !many && came(p)}))})).filter(l => l.names.length);
    },
    /** The whole list of a service. The first one is not news. */
    took(from, list, now = Date.now()) { const first = !state.last[from]; for (const p of list) state.seen[p.id] ??= first ? 0 : now; state.last[from] = list.map(p => ({...p, name: short(p.name)})); save(state); },
    forget(from) { delete state.last[from]; save(state); },
    /** names: one or many, each on its own line. */
    add({names, level: n}) { for (const name of String(names ?? '').split('\n').map(clean).filter(Boolean).slice(0, 200)) { const was = state.own.find(p => p.name === name); if (was) { was.level = level(n); continue; } const id = `own:${randomUUID()}`; state.own.push({id, name, level: level(n)}); state.seen[id] = Date.now(); } save(state); },
    set({id, name, level: n, hidden}) {
      const p = all().find(x => x.id === id); if (!p) return;
      const now = {...(clean(name) && {name: clean(name)}), ...(n && {level: level(n)}), ...(hidden !== undefined && {hidden: Boolean(hidden)})}, own = state.own.find(x => x.id === id);
      if (own && hidden) { for (const x of joined()) if (same(own, x)) state.edits[x.id] = {...state.edits[x.id], hidden: true}; state.own.splice(state.own.indexOf(own), 1); } else if (own) Object.assign(own, now); else state.edits[id] = {...state.edits[id], ...now};
      save(state);
    },
  };
}

/** Asks every two minutes. A wrong key ends it, a lost line does not. */
function every(ask, {list, status}) {
  let timer, stopped = false;
  const go = async () => {
    try { const people = await ask(); if (stopped) return; list(people); status({state: 'on'}); }
    catch (e) { if (stopped) return; if (e.bad) return status({state: 'bad', note: e.message}); status({state: 'lost'}); }
    timer = setTimeout(go, TICK);
  };
  status({state: 'wait'}); go();
  return () => { stopped = true; clearTimeout(timer); };
}

// ---------- Patreon: the official API of the creator's own client. The pass lives a month and is changed for a new one in time. ----------
export function patreon(key, {list, status, saveKey}) {
  let campaign;
  const renew = async () => {
    const r = await get('https://www.patreon.com/api/oauth2/token', {method: 'POST', body: new URLSearchParams({grant_type: 'refresh_token', refresh_token: key.refresh, client_id: key.id, client_secret: key.secret})});
    if ([400, 401, 403].includes(r.status)) throw bad('Ключи не подошли. Скопируйте все три ещё раз');
    if (!r.ok) throw new Error(`patreon ${r.status}`);
    const t = await r.json(); Object.assign(key, {access: t.access_token, refresh: t.refresh_token, until: Date.now() + t.expires_in * 1000}); saveKey(); // the old one is dead from now on
  };
  const api = async path => {
    const ask = () => get(`https://www.patreon.com/api/oauth2/v2/${path}`, {headers: {authorization: `Bearer ${key.access}`}});
    if (!key.access || Date.now() > key.until - DAY) await renew();
    let r = await ask(); if (r.status === 401) { await renew(); r = await ask(); }
    if (!r.ok) throw new Error(`patreon ${r.status}`);
    return r.json();
  };
  return every(async () => {
    campaign ??= (await api('campaigns')).data?.[0]?.id; if (!campaign) throw bad('У этого входа нет страницы автора');
    const people = []; let next = '';
    do {
      const page = await api(`campaigns/${campaign}/members?${new URLSearchParams({'fields[member]': 'full_name,patron_status,currently_entitled_amount_cents', 'page[count]': 500, ...(next && {'page[cursor]': next})})}`);
      people.push(...parsePatreon(page)); next = page.meta?.pagination?.cursors?.next;
    } while (next);
    return people;
  }, {list, status});
}
export const parsePatreon = page => page.data.filter(m => m.attributes.patron_status === 'active_patron').map(m => ({id: `patreon:${m.id}`, name: m.attributes.full_name, level: levelOf(m.attributes.currently_entitled_amount_cents / 100, 'usd')}));

// ---------- Boosty: its API for developers, one key ----------
export function boosty({token}, tools) {
  const api = async path => {
    const r = await get(`https://devapi.boosty.to/v1/${path}`, {headers: {'x-api-key': token}});
    if ([401, 403].includes(r.status)) throw bad('Ключ не подошёл');
    if (!r.ok) throw new Error(`boosty ${r.status}`);
    return r.json();
  };
  return every(async () => {
    const {subscriptionLevels} = await api('subscription_levels'), people = [];
    for (let at = 0, page; at !== undefined; at = page.users.length === 100 && page.extra?.nextOffset > at ? page.extra.nextOffset : undefined) people.push(...parseBoosty(page = await api(`subscribers?is_free=false&limit=100&offset=${at}`), subscriptionLevels));
    return people;
  }, tools);
}
export function parseBoosty({users, subscriptions}, levels) {
  const price = new Map(levels.map(l => [l.id, Number(String(l.price).replace(/[^\d.]/g, '')) || 0]));
  return users.map(u => ({id: `boosty:${u.id}`, name: u.name, level: levelOf(price.get(subscriptions.find(s => s.subscriberId === u.id)?.levelId) ?? 0, 'rub')}));
}
