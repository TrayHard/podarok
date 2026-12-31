// Compares titles the way a person hears them: «Витчер 3», "Witcher III" and "The Witcher 3" read alike.
const CYR = {а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ж:'j',з:'z',и:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',ч:'ch',ш:'sh',щ:'sh',ъ:'',ы:'i',ь:'',э:'e',ю:'iu',я:'ia',і:'i',ї:'i',є:'e',ґ:'g'};
const ROMAN = {ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8', ix: '9'};
const FILLER = new Set('на за в и для это the a of ставлю ставка лот донат'.split(' '));

// Words that are never a title on their own: «удачи», «кидаю косарь», «за первый лот».
const GENERIC = new Set(`удачи удача привет пока спасибо пожалуйста пж плиз косарь косаря сотка сотку рублей руб топ топчик лот лота первый второй третий
последний любой стрим стрима стример игра игру игры фильм сериал аниме видео бро всем чату чат давай уже еще победителя пиво кофе`.split(/\s+/));

const DOTS = /(?<=(?<!\p{L})\p{L})\.(?=\p{L}(?!\p{L}))/gu; // S.T.A.L.K.E.R.
export const words = s => (s ?? '').toLowerCase().replace(DOTS, '').replaceAll('ё', 'е').replace(/['’`™®©]/g, '').normalize('NFKC').match(/[\p{L}]+|\d+/gu) ?? [];

const sound = w => ROMAN[w] ?? [...w].map(c => CYR[c] ?? c).join('')
  .replace(/ph/g, 'f').replace(/ck|q/g, 'k').replace(/c(?!h)/g, 'k').replace(/w/g, 'v').replace(/x/g, 'ks').replace(/y/g, 'i').replace(/ou|oo/g, 'u').replace(/(.)\1+/g, '$1');
export const sounds = s => { const all = words(s), kept = all.filter(w => !FILLER.has(w)); return [...new Set((kept.length ? kept : all).map(sound))]; };

function closeness(a, b) { // 1 - edit distance / length
  if (a === b) return 1;
  let row = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = row[j];
      row[j] = Math.min(up + 1, row[j - 1] + 1, diagonal + (a[i - 1] !== b[j - 1]));
      diagonal = up;
    }
  }
  return 1 - row[b.length] / Math.max(a.length, b.length);
}

const isNumber = w => /^\d+$/.test(w);
const stem = w => w.replace(/[aeiou]+$/, ''); // «Дудь» and «Дудя» are one man
const length = list => list.join('').length;
const initials = list => list.map(w => isNumber(w) ? w : w[0]).join('');
const clash = (x, y) => { // «Ведьмак 2» and «Ведьмак 3»
  const nx = x.filter(isNumber), ny = y.filter(isNumber);
  return nx.length > 0 && ny.length > 0 && !nx.some(n => ny.includes(n));
};

/** 0…1: how likely two titles name the same thing. Different numbers never do: «Ведьмак 2» is not «Ведьмак 3». */
export function similar(a, b) {
  const x = sounds(a), y = sounds(b);
  if (!x.length || !y.length) return 0;
  if (clash(x, y)) return 0.3;
  if (x.join('') === y.join('')) return 1;
  const [short, long] = length(x) <= length(y) ? [x, y] : [y, x];
  if (length(short) >= 3 && short.join('') === initials(long)) return 0.9; // «дс3» = Dark Souls 3
  const inside = short.every(w => long.some(l => isNumber(w) ? l === w : closeness(w, l) >= 0.72));
  const covered = Math.min(1, length(short) / length(long));
  return Math.max(closeness(x.join(''), y.join('')) * 0.95, inside && length(short) >= 3 ? 0.7 + 0.25 * covered : 0);
}

/** «Ведьмак 3» begins the full title «Ведьмак 3: Дикая Охота». */
export const begins = (short, full) => { const x = sounds(short), y = sounds(full); return x.length > 0 && x.every((w, i) => y[i] === w); };

/** Is the phrase really in the message? A model that "quotes" something else made it up. */
export function said(message, phrase) {
  const m = words(message).map(sound), p = words(phrase).map(sound);
  return p.length > 0 && (p.every(w => m.some(l => isNumber(w) ? l === w : closeness(w, l) >= 0.6)) || similar(message, phrase) >= 0.7
    || m.some((w, i) => [w, w + (m[i + 1] ?? '')].includes(initials(p)) && initials(p).length >= 3));
}

/** One telling word in common: «киберпанк от всей семьи» and "Cyberpunk 2077". */
const shareWord = (a, b, least = 0.72) => {
  const x = sounds(a), y = sounds(b);
  return !clash(x, y) && x.some(w => w.length >= 4 && !isNumber(w) && y.some(l => closeness(w, l) >= least));
};
const names = lot => [lot.name, ...lot.aliases];

/** «ведьмак 2» against the lot «Ведьмак»: maybe the lot, maybe another part. The streamer decides. */
const otherPart = (text, name) => { const n = sounds(name).filter(isNumber); return sounds(text).some(w => isNumber(w) && w !== '1' && !n.includes(w)); };
export const lotScore = (text, lot) => Math.max(...names(lot).map(n => otherPart(text, n) ? Math.min(0.8, similar(text, n)) : similar(text, n)));
const tidy = s => s.trim().replace(/^(на|за|ставлю на)\s+/iu, '').replace(/[\s!?.,)(]+$/u, '');
const ranked = (text, lots) => lots.map(lot => ({lot, score: lotScore(text, lot)})).sort((a, b) => b.score - a.score);

const SPLIT = /половин|пополам|поровну|остальн/i;
/** The whole message is the name of one lot, nothing else. */
export function exactLot(message, lots) {
  const hits = lots.filter(l => lotScore(message, l) === 1);
  return hits.length === 1 ? hits[0] : null;
}

// Words that vote for a lot without naming it, and words that people cry out without meaning a lot.
const VOTE = new Set('давай го голосую голос мой хочу поддержу поддерживаю топлю плюс все таки топ'.split(' '));
const GENERIC_SOUND = new Set([...GENERIC].map(sound)), CRY = new Set(['почему зачем когда какой какие самый вообще против между нет мир миру свобода свободу свободы война войне войну победа победы правда правду россия украина украине любовь жизнь жизни люди людей семья семью семьи мама маму здоровье здоровья родина родину друзья друзей дети детей будущее',
  'честный красавчик молодец новый год года семья семьи государство государством чат чату стрим стрима стриме история науки наука'].join(' ').split(' ').map(sound));
/** Every word of the message stands in the name of these lots: «за крестоносцев!» finds «Почему крестоносцы вообще куда-то пошли». No model is needed. */
export function wordLots(message, lots) {
  if (SPLIT.test(message)) return [];
  const said = words(message).filter(w => !FILLER.has(w) && !VOTE.has(w)).map(sound), telling = said.some(w => w.length >= 4 && !GENERIC_SOUND.has(w) && !CRY.has(w));
  if (!telling) return [];
  return lots.filter(l => names(l).some(n => { const of = words(n).map(sound); return said.every(w => of.some(o => isNumber(w) ? o === w : closeness(w, o) >= (w.length < 4 ? 1 : 0.72) || stem(w).length >= 3 && stem(w) === stem(o))); }));
}

/**
 * Turns what the model read into a decision.
 * {lot} or {title} goes to the list by itself; {why, lots, titles} waits for the streamer.
 */
export function decide(message, read, lots) {
  const found = read.filter(f => said(message, f.quote) && !words(f.quote).every(w => FILLER.has(w) || GENERIC.has(w) || isNumber(w)));
  if (!found.length) {
    const telling = words(message).filter(w => !FILLER.has(w) && !GENERIC.has(w)), split = SPLIT.test(message);
    return {why: split ? 'many' : 'none', lots: ranked(message, lots).filter(r => r.score >= 0.6 || names(r.lot).some(n => shareWord(telling.join(' '), n, 0.65))).slice(0, 3).map(r => r.lot.id), titles: telling.length > 0 && !split && words(message).length <= 5 ? [tidy(message)] : []};
  }
  if (found.length === 1 && (read.length > 1 || SPLIT.test(message))) { // the model saw several lots or the viewer says so, and only one could be checked
    const near = lots.filter(l => names(l).some(n => shareWord(message, n))).map(l => l.id), one = decideOne(found[0], lots);
    return {why: 'many', lots: [...new Set([...near, ...one.lots ?? [], one.lot ?? []].flat())].slice(0, 4), titles: one.title ? [one.title] : []};
  }
  if (found.length > 1) {
    const sure = found.map(f => decideOne(f, lots).lot);
    if (sure[0] && sure.every(l => l === sure[0])) return {lot: sure[0]};
    const each = found.map((f, i) => { const near = wordLots(f.quote, lots), lot = sure[i] ?? exactLot(f.title, lots)?.id ?? (near.length === 1 ? near[0].id : null); return lot ? {lot} : {title: f.title}; });
    return {why: 'many', lots: [...new Set(each.flatMap(e => e.lot ?? []))], titles: [...new Set(each.flatMap(e => e.title ?? []))]};
  }
  const one = decideOne(found[0], lots), heard = words(message).filter(w => !FILLER.has(w) && !VOTE.has(w)).map(sound);
  return one.lot && heard.every(w => GENERIC_SOUND.has(w) || CRY.has(w)) ? {why: 'maybe', lots: [one.lot]} : one; // a cry to the chat may repeat the words of a lot
}

function decideOne({quote, title}, lots) {
  const slip = clash(sounds(quote), sounds(title)); // the model named another part: its title is worth nothing
  if (slip) title = tidy(quote);
  const heard = ranked(quote, lots).filter(r => r.score >= 0.7 || names(r.lot).some(n => shareWord(quote, n)));
  const named = ranked(title, lots).filter(r => r.score >= 0.85).map(r => r.lot);
  const clear = heard.length === 1 || (heard.length > 1 && heard[0].score - heard[1].score > 0.12);
  if (clear && (named.includes(heard[0].lot) || (!named.length && heard[0].score >= 0.85))) return {lot: heard[0].lot.id};
  const maybe = [...new Set([...named, ...heard.map(r => r.lot), ...ranked(title, lots).filter(r => r.score >= 0.7).map(r => r.lot)])].slice(0, 3);
  const fresh = [title, tidy(quote)].filter((t, i, all) => !exactLot(t, maybe) && !(i && similar(t, all[0]) >= 0.8));
  if (maybe.length || slip) return {why: 'maybe', lots: maybe.map(l => l.id), titles: fresh, quote};
  return similar(quote, title) >= 0.5 ? {title} : {why: 'maybe', lots: [], titles: [tidy(quote), title], quote};
}

const VIDEO = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/i;
/** The number of the YouTube video a message links to. */
export const videoId = text => VIDEO.exec(text)?.[1] ?? null;
