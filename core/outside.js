// Free public services without a key: the exchange rate of the Bank of Russia, YouTube and the Steam shop for covers.
import {begins, similar, sounds, videoId, words} from './text.js';
const json = (url, ms) => fetch(url, {signal: AbortSignal.timeout(ms)}).then(r => r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)));

/** Rubles for one unit of every currency. */
export async function bankRates() {
  const {Valute, Date: date} = await json('https://www.cbr-xml-daily.ru/daily_json.js', 15_000);
  const rates = {RUB: 1};
  for (const v of Object.values(Valute)) if (v.Value > 0 && v.Nominal > 0) rates[v.CharCode] = v.Value / v.Nominal;
  return {rates, date: date.slice(0, 10)};
}

/** The game behind a title, only when its Russian or English name really matches: a film must not get a random cover. */
export async function steamGame(title) {
  const search = (lang, term = title) => json(`https://store.steampowered.com/api/storesearch/?${new URLSearchParams({term, l: lang, cc: 'kz'})}`, 3000).then(r => r.items ?? []);
  // «Сталкер 2» is in the shop only as "stalker 2"
  const [ru, en, latin] = await Promise.all([search('russian'), search('english'), /[а-я]/i.test(title) ? search('english', sounds(title).join(' ')) : []]);
  en.push(...latin);
  const english = new Map(en.map(i => [i.id, i.name]));
  const names = i => [i.name, english.get(i.id)].filter(Boolean), games = [...ru, ...en].filter(i => i.type === 'app');
  const game = games.find(i => names(i).some(n => similar(title, n) === 1)) ?? games.find(i => names(i).some(n => begins(title, n)));
  if (!game) return null;
  // A Russian title finds nothing in the English shop: ask for the English name by the number of the game.
  const other = english.get(game.id) ?? await json(`https://store.steampowered.com/api/appdetails?appids=${game.id}&l=english&cc=kz&filters=basic`, 3000).then(r => r[game.id]?.data?.name).catch(() => null);
  const all = [...new Set([game.name, other].filter(Boolean))], whole = all.some(n => similar(title, n) === 1);
  // «Ведьмак 3» is enough for the streamer, so "The Witcher 3" without the rest of the name is enough too.
  if (!whole) all.push(...all.map(n => n.split(/:| [-–—] /)[0].trim()));
  return {app: game.id, names: [...new Set(all)], art: game.tiny_image};
}

const stems = s => words(s).filter(w => w.length > 3).map(w => w.slice(0, 5)); // «коммунисты» and «коммунистов»
/** Videos for a link (one) or for any words (up to six, as YouTube orders them). */
export async function videos(text) {
  const id = videoId(text), search = () => fetch('https://www.youtube.com/results?' + new URLSearchParams({hl: 'ru', sp: 'EgIQAQ==', search_query: id ? `"${id}"` : text}),
    {headers: {'accept-language': 'ru', cookie: 'SOCS=CAI'}, signal: AbortSignal.timeout(5000)}).then(r => r.text()).then(page => JSON.parse(/var ytInitialData = (\{.*?\});<\/script>/s.exec(page)[1]));
  // one hiccup of the network must not leave a lot without its picture for good; a link has a second way below
  const data = await search().catch(() => id ? null : new Promise(r => setTimeout(r, 1000)).then(search)).catch(() => null);
  const found = []; // shortcut: reads YouTube's own search page, because the official search needs a key; when the page changes, a link still works through oembed
  (function walk(o) {
    if (!o || typeof o !== 'object' || found.length > 5) return;
    const v = o.videoRenderer; if (v?.videoId) found.push({video: v.videoId, title: v.title?.runs?.map(r => r.text).join('') ?? '', by: v.ownerText?.runs?.[0]?.text ?? '', long: v.lengthText?.simpleText ?? null}); else Object.values(o).forEach(walk);
  })(data);
  if (id) {
    const hit = found.find(v => v.video === id); if (hit) return [hit];
    return json('https://www.youtube.com/oembed?' + new URLSearchParams({format: 'json', url: 'https://youtu.be/' + id}), 5000).then(r => [{video: id, title: r.title, by: r.author_name, long: null}]).catch(() => []);
  }
  return found;
}
/** The one video a lot is about. A title counts only when most of its words are in the name of the video or of the channel: a random topic must not get a random video. */
export async function youtube(text) {
  const found = await videos(text); if (videoId(text)) return found[0] ?? null;
  const asked = [...new Set(stems(text))]; if (asked.length < 2) return null; // one word in common proves nothing
  const share = v => { const there = new Set(stems(v.title + ' ' + v.by)); return asked.filter(w => there.has(w)).length / asked.length; };
  return found.slice(0, 3).find(v => share(v) >= 0.75) ?? null;
}

export const preview = video => `https://i.ytimg.com/vi/${video}/mqdefault.jpg`;
/** What a lot is, for its picture: a link is always a video, a title is searched where the streamer said. */
export async function look(title, among) {
  if (among === 'games' && !videoId(title)) return steamGame(title);
  const v = await youtube(title); // a video found by a title gives no second name: its own title may be about something else
  const line = s => ` ${words(s).join(' ')} `, sure = Boolean(v) && (Boolean(videoId(title)) || (words(title).length > 2 && line(v.title).includes(line(title)))); // the whole phrase stands in the name of the video
  return v && {app: 'yt:' + v.video, sure, names: [], art: preview(v.video), title: v.title, long: v.long};
}
