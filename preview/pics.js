// His pictures: the ready poses, what he added himself (kept in this browser), and the scissors.
import {picture} from './draw.js';
const base = () => new Promise((ok, no) => { const r = indexedDB.open('gong-preview', 1); r.onupgradeneeded = () => r.result.createObjectStore('pics', {keyPath: 'id'}); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const ask = async (mode, f) => { const db = await base(); return new Promise((ok, no) => { const r = f(db.transaction('pics', mode).objectStore('pics')); r.onsuccess = () => { ok(r.result); db.close(); }; r.onerror = () => { no(r.error); db.close(); }; }); };
export const pics = new Map();
const DRAWN = [['k-cover', 'С брошюрой', 'kortik'], ['k-leave', 'С тележкой', 'kortik'], ['k-tea', 'С чаем', 'kortik'], ['t-look', 'С картриджем', 'kitrok'], ['t-sleep', 'Спит', 'kitrok']];
const add = async (id, src, more) => { const img = await picture(src); const p = {id, src, img, w: img.naturalWidth, h: img.naturalHeight, cut: true, ...more}; pics.set(id, p); return p; };

export async function start() {
  const poses = await fetch('poses/poses.json').then(r => r.ok ? r.json() : []).catch(() => []);
  await Promise.all([...poses.map(p => add('pose-' + p.file, 'poses/' + p.file, {name: p.name, who: p.who, kind: 'photo', side: ['left', 'right'].find(e => p.cut?.includes(e))}).catch(() => 0)), ...DRAWN.map(([f, name, who]) => add('drawn-' + f, `../scenes/art/${f}.webp`, {name, who, kind: 'drawn'}))]);
  const order = [...poses.map(p => 'pose-' + p.file), ...DRAWN.map(d => 'drawn-' + d[0])], all = new Map(pics); pics.clear(); for (const id of order) if (all.has(id)) pics.set(id, all.get(id));
  for (const m of await ask('readonly', s => s.getAll()).catch(() => [])) await add(m.id, URL.createObjectURL(m.blob), {name: m.name, cut: m.cut, logo: m.logo, kind: 'mine', at: m.at}).catch(() => 0);
}
export async function keep(blob, more = {}) {
  const id = 'mine-' + crypto.randomUUID(), src = URL.createObjectURL(blob), p = await add(id, src, {kind: 'mine', at: Date.now(), ...more});
  if (Math.max(p.w, p.h) > 2200) { const k = 2000 / Math.max(p.w, p.h), c = sheet(p.w * k, p.h * k); c.getContext('2d').drawImage(p.img, 0, 0, c.width, c.height); blob = await out(c); pics.delete(id); return keep(blob, more); }
  if (more.cut === undefined) { p.cut = clear(p.img); if (p.cut) { const t = trim(p.img); if (t) { pics.delete(id); return keep(await out(t), {...more, cut: true}); } } }
  await ask('readwrite', s => s.put({id, blob, name: p.name, cut: p.cut, logo: p.logo, at: p.at})).catch(() => 0); return p;
}
export const drop = id => { pics.delete(id); return ask('readwrite', s => s.delete(id)).catch(() => 0); };

export const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
const out = c => new Promise(ok => c.toBlob(ok, 'image/webp', .93));
const pixels = (img, w, h) => { const c = sheet(w, h), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height); };
/** Is there anything to see through? */
function clear(img) { const {data} = pixels(img, 120, 120); let n = 0; for (let i = 3; i < data.length; i += 4) if (data[i] < 40) n++; return n > 120 * 120 * .02; }
function trim(img) {
  const w = img.naturalWidth ?? img.width, h = img.naturalHeight ?? img.height, {data} = pixels(img, w, h); let l = w, t = h, r = 0, b = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 20) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
  if (r <= l || (l < 3 && t < 3 && r > w - 4 && b > h - 4)) return null; const c = sheet(r - l + 1, b - t + 1); c.getContext('2d').drawImage(img, -l, -t); return c;
}

/* ---- a link instead of a file ---- */
const take = async url => { const r = await fetch(url); if (!r.ok) throw new Error('нет'); return r.blob(); };
export async function fromLink(text) {
  const yt = /(?:youtu\.be\/|[?&]v=|\/(?:shorts|live|embed)\/)([\w-]{11})/.exec(text)?.[1], steam = /store\.steampowered\.com\/app\/(\d+)/.exec(text)?.[1];
  if (yt) { for (const f of ['maxresdefault', 'hqdefault']) { const b = await take(`https://i.ytimg.com/vi/${yt}/${f}.jpg`).catch(() => null); if (b && b.size > 2000) return [await keep(b, {name: 'Кадр ролика', cut: false})]; } throw new Error('У этого ролика не нашлось картинки'); }
  if (steam) {
    const at = f => take(`https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${steam}/${f}`).catch(() => null), [hero, logo, head] = await Promise.all([at('library_hero.jpg'), at('logo.png'), at('header.jpg')]);
    if (!hero && !head) throw new Error('У этой игры нет картинки в Steam'); return [await keep(hero ?? head, {name: 'Игра', cut: false}), ...(hero && logo ? [await keep(logo, {name: 'Название игры', logo: true})] : [])];
  }
  if (!/^https?:\/\//.test(text)) throw new Error('Вставь ссылку на ролик YouTube, игру в Steam или картинку');
  const b = await take(text).catch(() => null); if (!b?.type.startsWith('image/')) throw new Error('Этот сайт не отдаёт картинку. Скопируй её саму и нажми Ctrl+V'); return [await keep(b)];
}

/* ---- the scissors ---- */
/** One flat colour along the edge of a photo: then the background goes away by itself. */
export function flat(img) {
  const w = 160, h = Math.round(160 * img.naturalHeight / img.naturalWidth), {data} = pixels(img, w, h), edge = []; for (let x = 0; x < w; x++) edge.push(x * 4); for (let y = 0; y < h * .5; y++) edge.push(y * w * 4, (y * w + w - 1) * 4);
  const mid = [0, 1, 2].map(c => edge.map(i => data[i + c]).sort((a, b) => a - b)[edge.length >> 1]), near = edge.filter(i => Math.hypot(...mid.map((m, c) => data[i + c] - m)) < 38).length; return near > edge.length * .82 ? mid : null;
}
export function wipe(img, mid) {
  const w = img.naturalWidth, h = img.naturalHeight, d = pixels(img, w, h), p = d.data, seen = new Uint8Array(w * h), go = []; const far = i => Math.hypot(p[i * 4] - mid[0], p[i * 4 + 1] - mid[1], p[i * 4 + 2] - mid[2]);
  const look = i => { if (!seen[i] && far(i) < 52) { seen[i] = 1; go.push(i); } }; for (let x = 0; x < w; x++) { look(x); look((h - 1) * w + x); } for (let y = 0; y < h; y++) { look(y * w); look(y * w + w - 1); }
  while (go.length) { const i = go.pop(), x = i % w; if (x) look(i - 1); if (x < w - 1) look(i + 1); if (i >= w) look(i - w); if (i < w * (h - 1)) look(i + w); }
  const m = sheet(w, h), g = m.getContext('2d'), s = g.createImageData(w, h); for (let i = 0; i < w * h; i++) s.data[i * 4 + 3] = seen[i] ? 0 : 255; g.putImageData(s, 0, 0); return m;
}
/** The photo through the mask, trimmed; null when nothing is left. */
export async function cut(img, mask) {
  const c = sheet(img.naturalWidth, img.naturalHeight), g = c.getContext('2d'); g.filter = `blur(${Math.max(1, c.width / 900)}px)`; g.drawImage(mask, 0, 0, c.width, c.height); g.filter = 'none'; g.globalCompositeOperation = 'source-in'; g.drawImage(img, 0, 0); const t = trim(c) ?? c;
  const {data} = pixels(t, 40, 40); if (!data.some((v, i) => i % 4 === 3 && v > 40)) return null; return out(t);
}
