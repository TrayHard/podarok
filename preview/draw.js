// Draws a thumbnail. Everything is measured on a 1280×720 sheet; `k` is how many real pixels one of them takes.
export const W = 1280, H = 720;
export const LOOKS = {
  kortik: [['row', 'В ряд'], ['big', 'Крупно'], ['leaf', 'Брошюра'], ['screen', 'Смотрим'], ['wheel', 'Колесо']],
  kitrok: [['art', 'Игра'], ['tv', 'Телевизор'], ['cart', 'Картридж']],
};
export const TONES = {plum: ['Слива', '#6b3f86', '#2c1a3e'], wine: ['Вино', '#a03a32', '#3a1118'], teal: ['Волна', '#2b7f7c', '#0c2a33'], ink: ['Ночь', '#3b3346', '#0b0810']};
const FONT = 'Sofia,"Segoe UI",sans-serif', TAU = Math.PI * 2;
const GOLD = {top: '#ffdc6b', low: '#f0ab27', drop: '#c22f27', edge: '#1b0a20'}, NIGHT = {top: '#fff6e0', low: '#f0dfba', drop: '#0f6d69', edge: '#03181c'}, RED = {top: '#8a1712', low: '#6a0d0a', drop: null, edge: null};
const SLICES = ['#74479a', '#e0a93d', '#357f78', '#b23d35', '#493883', '#c8703a', '#5a7fa3', '#93406b'];

const art = new Map();
/** The painted parts of the design; must be loaded before the first paint. */
export async function ready(base = '../') {
  const files = {sky: 'scenes/art/k-sky.webp', room: 'scenes/art/t-room-open.webp', wall: 'scenes/art/t-wall.webp', ring: 'ui/art/ring.webp', face: 'ui/art/face.webp', pointer: 'ui/art/pointer.webp', film: 'preview/art/film.svg', game: 'preview/art/game.svg', fly1: 'ui/art/fly1.webp', fly3: 'ui/art/fly3.webp', fly4: 'ui/art/fly4.webp'};
  await Promise.all([...Object.entries(files).map(async ([k, f]) => art.set(k, await picture(base + f))), document.fonts.load(`900 90px Sofia`, 'Жw1'), document.fonts.load(`750 30px Sofia`, 'Жw1')]);
}
export const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no picture ' + src)); i.src = src; });

/* ---- words ---- */
const ruler = document.createElement('canvas').getContext('2d');
function wrap(text, size, wide) {
  ruler.font = `900 ${size}px ${FONT}`; const out = [];
  for (const part of text.split('\n')) { let line = ''; for (const w of part.trim().split(/\s+/)) { const t = line ? line + ' ' + w : w; if (line && ruler.measureText(t).width > wide) { out.push(line); line = w; } else line = t; } out.push(line); }
  return out;
}
const widest = (lines, size) => { ruler.font = `900 ${size}px ${FONT}`; return Math.max(...lines.map(l => ruler.measureText(l).width)); };
/** The largest letters that fit the box, in lines of about the same length. */
export function fit(text, wide, high, most, max) {
  text = text.trim().toUpperCase(); if (!text) return null;
  for (let size = max; size >= 26; size -= 2) {
    let lines = wrap(text, size, wide); if (lines.length > most || lines.length * size * .94 > high || widest(lines, size) > wide) continue;
    for (let w = wide; w > wide * .4; w -= 16) { const t = wrap(text, size, w); if (t.length > lines.length || widest(t, size) > w) break; lines = t; }
    return {size, lines, w: widest(lines, size), h: lines.length * size * .94};
  }
  const lines = wrap(text, 26, wide).slice(0, most); return {size: 26, lines, w: Math.min(wide, widest(lines, 26)), h: lines.length * 25};
}
function words(g, t, x, y, align, c) {
  g.save(); g.font = `900 ${t.size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const at = i => y + t.size * (.8 + i * .94), d = t.size * .055, all = f => t.lines.forEach((l, i) => f(l, x, at(i)));
  if (c.edge) { g.strokeStyle = c.edge; g.lineWidth = t.size * .17; g.shadowColor = '#000a'; g.shadowBlur = t.size * .25 * g.k; all((l, x, y) => { g.strokeText(l, x + d / 2, y + d / 2); }); g.shadowColor = 'transparent'; }
  if (c.drop) { g.fillStyle = c.drop; for (let i = 1; i <= 4; i++) all((l, x, y) => g.fillText(l, x + d * i / 4, y + d * i / 4)); }
  t.lines.forEach((l, i) => { const f = g.createLinearGradient(0, at(i) - t.size * .72, 0, at(i)); f.addColorStop(0, c.top); f.addColorStop(1, c.low); g.fillStyle = f; g.fillText(l, x, at(i)); });
  g.restore();
}

/* ---- where everything stands ---- */
const span = (n, from, to) => Array.from({length: n}, (_, i) => from + (to - from) * (i + .5) / n);
/** Boxes for the words and for each picture: x is the middle, y the foot, h the height. What the person moved by hand stays where they put it. */
export function plan(s) {
  if (s.look === 'screen') s.film = {film: true, pic: {id: 'film', cut: false, img: art.get('film'), w: 16, h: 9}}; const cuts = s.items.filter(i => i.pic.cut), photos = s.items.filter(i => !i.pic.cut), at = new Map(), look = s.look, has = s.text.trim() !== '';
  const put = (i, x, y, h, r = 0, most = Infinity) => { if (i.pic.w / i.pic.h * h > most) h = most * i.pic.h / i.pic.w; at.set(i, {x, y, h, r}); };
  const stand = (list, from, to, h) => span(list.length, from, to).forEach((x, n) => put(list[n], x, H + 8, h, 0, (to - from) / list.length * 1.42));
  const lay = (list, x, y, w, turn = 0) => list.forEach((i, n) => { const m = (list.length - 1) / 2, wide = list.length > 1 ? w * .74 : w; put(i, x + (n - m) * w * .3, y + Math.abs(n - m) * 8, wide * i.pic.h / i.pic.w, turn + (n - m) * 5, wide); });
  let text = null, wear = s.who === 'kitrok' ? NIGHT : GOLD, align = 'center', box = null, cover = null;
  if (look === 'row') {
    text = fit(s.text, 1200, 200, 2, 150); box = [W / 2, 22]; const low = has ? 505 : 640, n = cuts.length;
    const cards = photos.length ? 1 : 0; if (cards && n) { lay(photos, 350, 676, 560, -3); stand(cuts, 660, 1260, low); } else if (cards) lay(photos, W / 2, 688, 780); else stand(cuts, n > 2 ? 0 : n > 1 ? 90 : 240, n > 2 ? W : n > 1 ? W - 90 : W - 240, low - Math.max(0, n - 2) * 28);
  } else if (look === 'big') {
    const [one, ...rest] = [...cuts, ...photos], small = rest.length > 0; align = 'left';
    text = fit(s.text, one ? 660 : 1160, small ? 380 : 620, small ? 3 : 4, 190); box = [52, small ? 34 : (H - (text?.h ?? 0)) / 2];
    if (one) one.pic.cut ? put(one, 960, H + 8, 706, 0, 720) : put(one, 940, 600, 430, 3, 600);
    if (small) span(rest.length, 40, 680).forEach((x, n) => rest[n].pic.cut ? put(rest[n], x, H + 8, 280, 0, 640 / rest.length * 1.2) : put(rest[n], x, 684, 220, n % 2 ? 3 : -3, 600 / rest.length));
  } else if (look === 'leaf') {
    wear = RED; text = fit(s.text, 480, photos.length ? 270 : 560, 5, 150); box = [336, photos.length ? 86 : (H - (text?.h ?? 0)) / 2];
    lay(photos, 336, 640, 430, -2); stand(cuts, 640, 1260, cuts.length > 1 ? 560 : 660);
  } else if (look === 'screen') {
    text = fit(s.text, 1200, 170, 2, 130); box = [W / 2, 20]; const show = photos.length ? photos : cuts.some(i => i.pic.kind === 'mine') ? null : [s.film], top = has ? 28 + Math.max(110, text.h) : 30;
    if (show) lay(show, cuts.length ? 440 : W / 2, 690, Math.min(cuts.length ? 800 : 1000, (690 - top - 26) * 16 / 9), cuts.length ? -2.5 : 0);
    stand(cuts, !show ? 40 : cuts.length > 1 ? 640 : 770, show ? 1270 : 1240, has ? 540 : 660);
  } else if (look === 'wheel') {
    align = 'left'; text = fit(s.text, 560, 300, 3, 150); box = [688, 26]; stand(cuts, 700, 1270, has ? Math.min(560, H - 34 - text.h) : 660); lay(photos, 980, 690, 460, 2);
  } else if (look === 'art') {
    cover = photos[0] ?? null; align = 'left'; const logos = cuts.filter(i => i.pic.logo), men = cuts.filter(i => !i.pic.logo);
    text = fit(s.text, men.length ? 700 : 1160, 330, 3, 140); box = [48, H - 38 - (text?.h ?? 0)]; logos.forEach((i, n) => put(i, 330 + n * 420, 330, 270, 0, 540)); stand(men, men.length > 1 ? 560 : 740, 1276, men.length > 1 ? 480 : logos.length && s.number.trim() ? 510 : 580); lay(photos.slice(1), 340, 340, 420, -3);
  } else if (look === 'tv') {
    cover = photos[0] ?? null; const logos = cuts.filter(i => i.pic.logo), men = cuts.filter(i => !i.pic.logo); text = fit(s.text, men.length ? 700 : 1190, 200, 2, 128); if (men.length) align = 'left'; box = [men.length ? 44 : W / 2, H - 46 - (text?.h ?? 0)];
    logos.forEach((i, n) => put(i, 383, 420 - n * 160, 190, 0, 420)); stand(men, 740, 1270, s.number.trim() ? 540 : 610); lay(photos.slice(1), 960, 330, 380, 3);
  } else if (look === 'cart') {
    cover = photos[0] ?? null; align = 'left'; const logos = cuts.filter(i => i.pic.logo), men = cuts.filter(i => !i.pic.logo); text = fit(s.text, 600, 290, 3, 130); box = [640, 34];
    logos.forEach((i, n) => put(i, 322, 440 - n * 160, 170, -4, 380)); stand(men, 660, 1270, has ? Math.min(560, H - 42 - text.h) : 640); lay(photos.slice(1), 950, 660, 420, 3);
  }
  // a pose cut by the edge of its photo stands at the edge of the sheet with that side
  const men = cuts.filter(i => at.has(i) && i.pic.side && i !== cover), row = cuts.filter(i => at.has(i) && !i.pic.logo);
  for (const i of men) { const b = at.get(i), left = row.length > 1 && i === row[0] && look === 'row', w = b.h * i.pic.w / i.pic.h; if (!left && i !== row.at(-1)) continue; b.flip = i.flip ?? (i.pic.side !== (left ? 'left' : 'right')); if ((i.pic.side === 'left') !== b.flip === left) b.x = left ? w / 2 - 8 : W + 8 - w / 2; }
  for (const i of s.items) if (i.at?.[look]) at.set(i, {...at.get(i), ...i.at[look]});
  if (text) { const m = s.textAt?.[look]; if (m?.k) text = {...text, size: text.size * m.k, w: text.w * m.k, h: text.h * m.k}; let [x, y] = box; if (m) { x = m.x; y = m.y; } text = {...text, x, y, align, wear}; }
  return {text, at, cover};
}

/* ---- people with a paper edge, like stickers ---- */
const shelf = new Map();
function sticker(i, high, edge, k) {
  const p = i.pic, h = Math.max(8, Math.round(high * k)), w = Math.max(8, Math.round(h * p.w / p.h)), e = edge ? Math.round(6 * k) : 0, name = [p.id, h, i.flip, i.gray, edge].join();
  if (shelf.has(name)) return shelf.get(name);
  const one = document.createElement('canvas'); one.width = w + e * 2; one.height = h + e * 2; const g = one.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (i.flip) { g.translate(one.width, 0); g.scale(-1, 1); } if (i.gray) g.filter = 'grayscale(1) contrast(1.08)'; g.drawImage(p.img, e, e, w, h);
  if (e) {
    const flat = document.createElement('canvas'); flat.width = one.width; flat.height = one.height; const f = flat.getContext('2d'); f.drawImage(one, 0, 0); f.globalCompositeOperation = 'source-in'; f.fillStyle = edge; f.fillRect(0, 0, flat.width, flat.height);
    g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'none'; g.globalCompositeOperation = 'destination-over'; for (let a = 0; a < 32; a++) g.drawImage(flat, Math.cos(a / 32 * TAU) * e, Math.sin(a / 32 * TAU) * e);
  }
  if (shelf.size > 90) shelf.delete(shelf.keys().next().value); shelf.set(name, one); return one;
}
export const forget = () => shelf.clear();

/* ---- parts of the scenes ---- */
const cover = (g, img, x, y, w, h, up = .5) => { const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k; g.drawImage(img, (iw - sw) / 2, (ih - sh) * up, sw, sh, x, y, w, h); };
const round = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function glow(g, x, y, r, stops) { const f = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([a, c]) => f.addColorStop(a, c)); g.fillStyle = f; g.fillRect(0, 0, W, H); }
function rays(g, x, y, color, r = 900, n = 36) { g.save(); const f = g.createRadialGradient(x, y, 60, x, y, r); f.addColorStop(0, color); f.addColorStop(1, color.slice(0, 7) + '00'); g.fillStyle = f; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, i / n * TAU, (i + .5) / n * TAU); g.fill(); } g.restore(); }
function sky(g, tone, x, y) {
  const [, light, dark] = TONES[tone] ?? TONES.plum; g.fillStyle = dark; g.fillRect(0, 0, W, H); g.save(); g.filter = 'brightness(1.5) saturate(1.25)'; cover(g, art.get('sky'), 0, 0, W, H); g.restore();
  if (tone !== 'plum') { g.save(); g.globalCompositeOperation = 'color'; g.globalAlpha = tone === 'ink' ? .55 : .82; g.fillStyle = light; g.fillRect(0, 0, W, H); g.restore(); }
  if (tone === 'ink') { g.fillStyle = '#0b0810a8'; g.fillRect(0, 0, W, H); }
  glow(g, x, y, 620, [[0, light + 'f0'], [.5, light + '70'], [1, light + '00']]); rays(g, x, y, '#ffcf6a3d', 980); glow(g, W / 2, H / 2, 820, [[0, '#0000'], [.62, '#0000'], [1, dark]]);
}
function flies(g, list) { for (const [name, x, y, s, r] of list) { g.save(); g.translate(x, y); g.rotate(r); g.shadowColor = '#0008'; g.shadowBlur = 14 * g.k; g.drawImage(art.get(name), -s / 2, -s / 2, s, s); g.restore(); } }
function leaflet(g, tone) {
  sky(g, tone, 940, 330); g.save(); g.shadowColor = '#000a'; g.shadowBlur = 40 * g.k; g.shadowOffsetY = 14 * g.k; const path = new Path2D('M36 30 L640 52 L640 700 L36 690 Z'); g.fillStyle = '#c1a474'; g.fill(path); g.restore();
  g.save(); g.clip(path); glow(g, 400, 300, 640, [[0, '#ecd6a4'], [.6, '#cfac6e'], [1, '#8f683b']]); rays(g, 336, 372, '#8a4a1430', 620, 40); const f = g.createLinearGradient(36, 0, 640, 0); f.addColorStop(0, '#3a214255'); f.addColorStop(.08, '#3a214200'); f.addColorStop(.9, '#fff0'); f.addColorStop(1, '#3a214266'); g.fillStyle = f; g.fillRect(0, 0, W, H); g.restore();
}
function disc(g, lots, cx, cy, r) {
  const list = lots.length ? lots : ['Твои лоты', 'появятся', 'на колесе'], n = Math.max(list.length, 3), all = list.length < 3 ? Array.from({length: list.length * 2}, (_, i) => list[i % list.length]) : list, m = all.length, inner = r * .918, turn = -TAU / m * .22;
  g.save(); g.shadowColor = '#000b'; g.shadowBlur = 50 * g.k; g.fillStyle = '#2a1a3c'; g.beginPath(); g.arc(cx, cy, r * .97, 0, TAU); g.fill(); g.restore(); g.save(); g.translate(cx, cy);
  all.forEach((lot, i) => {
    const a = turn + i / m * TAU, b = a + TAU / m; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, inner, a, b); g.closePath(); const c = SLICES[(m % SLICES.length === 1 && i === m - 1 ? 3 : i) % SLICES.length]; g.fillStyle = c; g.fill(); g.strokeStyle = '#f0c65a'; g.lineWidth = 3; g.stroke();
    g.save(); g.rotate((a + b) / 2); const wide = inner * .7, room = inner * TAU / m, text = lot.trim(), as = v => { g.font = `800 ${v}px ${FONT}`; }, long = l => Math.max(...l.map(t => g.measureText(t).width)); // the letters of a slice: one line, or two when that makes them larger
    const ways = [[text], ...text.split(' ').slice(1).map((_, k, w) => { const all = text.split(' '); return [all.slice(0, k + 1).join(' '), all.slice(k + 1).join(' ')]; })], best = ways.map(l => { as(100); const v = Math.min(42, wide / long(l) * 100, room * (l.length > 1 ? .24 : .42)); return {l, v}; }).sort((x, y) => y.v - x.v || x.l.length - y.l.length)[0], size = Math.max(17, best.v); as(size); const rows = best.l.map(t => { if (g.measureText(t).width <= wide + 1) return t; while (t.length > 3 && g.measureText(t + '…').width > wide) t = t.slice(0, -1).trimEnd(); return t + '…'; });
    g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = '#fff7e3'; g.shadowColor = '#0009'; g.shadowBlur = 5 * g.k; rows.forEach((t, n) => g.fillText(t, inner - 20, 2 + (n - (rows.length - 1) / 2) * size * 1.02)); g.restore();
  });
  g.restore();
  ring(g, cx, cy, r); g.save(); g.beginPath(); g.arc(cx, cy, r * .17, 0, TAU); g.save(); g.shadowColor = '#000a'; g.shadowBlur = 20 * g.k; g.fillStyle = '#e3b54c'; g.fill(); g.restore(); g.beginPath(); g.arc(cx, cy, r * .155, 0, TAU); g.clip(); g.drawImage(art.get('face'), cx - r * .158, cy - r * .158, r * .316, r * .316); g.restore();
  g.save(); g.translate(cx + r * .9, cy); g.shadowColor = '#000a'; g.shadowBlur = 16 * g.k; const pw = r * .62; g.drawImage(art.get('pointer'), -pw * .22, -pw * .347, pw, pw * .694); g.restore();
}
function ring(g, cx, cy, r) { g.save(); const p = new Path2D(); p.arc(cx, cy, r * 1.02, 0, TAU); p.arc(cx, cy, r * .912, 0, TAU, true); g.clip(p, 'evenodd'); g.drawImage(art.get('ring'), cx - r, cy - r * .9943, r * 2, r * 1.9887); g.restore(); }
function set(g, img) { // the old television, close
  const k = .905, ox = -14, oy = -84; g.drawImage(art.get('room'), ox, oy, 1920 * k, 1080 * k); const x = 124 * k + ox, y = 176 * k + oy, w = 670 * k, h = 470 * k;
  g.save(); round(g, x, y, w, h, [70, 70, 62, 62]); g.clip(); cover(g, img, x, y, w, h); g.fillStyle = '#01171a33'; for (let i = 0; i < h; i += 4) g.fillRect(x, y + i, w, 1.6); const f = g.createRadialGradient(x + w / 2, y + h / 2, w * .3, x + w / 2, y + h / 2, w * .68); f.addColorStop(0, '#0000'); f.addColorStop(1, '#011a1ed0'); g.fillStyle = f; g.fillRect(x, y, w, h);
  const s = g.createLinearGradient(x, y, x + w * .6, y + h * .7); s.addColorStop(0, '#d8fff62e'); s.addColorStop(.35, '#d8fff60a'); s.addColorStop(.36, '#0000'); g.fillStyle = s; g.fillRect(x, y, w, h); g.restore(); g.save(); g.globalCompositeOperation = 'screen'; glow(g, x + w + 60, y + h * .7, 520, [[0, '#1c8d8580'], [1, '#1c8d8500']]); g.restore();
  const low = g.createLinearGradient(0, 430, 0, H); low.addColorStop(0, '#03181c00'); low.addColorStop(.6, '#03181cc4'); low.addColorStop(1, '#03181cf2'); g.fillStyle = low; g.fillRect(0, 430, W, H - 430);
}
function cartridge(g, img) {
  cover(g, art.get('wall'), 0, 0, W, H); glow(g, 330, 360, 640, [[0, '#23a096b0'], [.6, '#14605e60'], [1, '#14605e00']]); rays(g, 330, 372, '#8ff0dd24', 900);
  g.save(); g.translate(326, 366); g.rotate(-.07); g.shadowColor = '#000c'; g.shadowBlur = 44 * g.k; g.shadowOffsetY = 16 * g.k; const body = new Path2D('M-262 -300 Q-262 -322 -240 -322 L240 -322 Q262 -322 262 -300 L262 236 L236 262 L236 316 L-236 316 L-236 262 L-262 236 Z'); const f = g.createLinearGradient(-262, -320, 262, 316); f.addColorStop(0, '#6a7270'); f.addColorStop(.5, '#4a5352'); f.addColorStop(1, '#2f3838'); g.fillStyle = f; g.fill(body); g.shadowColor = 'transparent'; g.lineWidth = 7; g.strokeStyle = '#0b1516'; g.stroke(body);
  g.strokeStyle = '#1d2727'; g.lineWidth = 9; g.lineCap = 'round'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-150, -290 + i * 17); g.lineTo(150, -290 + i * 17); g.stroke(); }
  g.fillStyle = '#e07b2c'; round(g, -222, -196, 444, 420, 18); g.fill(); g.stroke(); g.save(); round(g, -204, -178, 408, 338, 10); g.clip(); cover(g, img, -204, -178, 408, 338); g.restore(); g.lineWidth = 5; g.strokeStyle = '#0b1516'; round(g, -204, -178, 408, 338, 10); g.stroke();
  g.fillStyle = '#fff1d2'; g.font = `900 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('КИТРОК', 0, 195); g.beginPath(); g.moveTo(-30, 262); g.lineTo(30, 262); g.lineTo(0, 296); g.closePath(); g.fillStyle = '#1d2727'; g.fill(); g.restore();
}
function number(g, n, x, y, s, side) { if (!n) return; g.save(); const w = Math.max(s, s * .5 + n.length * s * .42); if (side) x += w; g.shadowColor = '#000b'; g.shadowBlur = 22 * g.k; g.fillStyle = '#ef7f22'; round(g, x - w, y, w, s, s * .2); g.fill(); g.shadowColor = 'transparent'; g.lineWidth = s * .055; g.strokeStyle = '#fff1d2'; g.stroke(); g.fillStyle = '#fff8e8'; g.font = `900 ${s * .86}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(n, x - w / 2, y + s * .8); g.restore(); }

/** Paints the state on a canvas and returns where things stand, for the hand on the mouse. */
export function paint(canvas, s, k = canvas.width / W) {
  const g = canvas.getContext('2d'), p = plan(s), one = [...p.at.entries()].find(([i]) => i.pic.cut)?.[1]; g.k = k; g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, W, H);
  const img = p.cover?.pic.img ?? art.get(s.who === 'kitrok' ? 'game' : 'film');
  if (s.look === 'leaf') leaflet(g, s.tone);
  else if (s.look === 'art') { cover(g, img, 0, 0, W, H, p.cover ? .5 : 1); glow(g, W * .62, H * .4, 860, [[0, '#0000'], [.55, '#03181c22'], [1, '#03181ccc']]); if (p.text) { const f = g.createLinearGradient(0, H * .42, 0, H); f.addColorStop(0, '#03181c00'); f.addColorStop(1, '#03181cd9'); g.fillStyle = f; g.fillRect(0, 0, W, H); } }
  else if (s.look === 'tv') set(g, img); else if (s.look === 'cart') cartridge(g, img);
  else { const x = s.look === 'big' ? 950 : s.look === 'wheel' ? 960 : s.look === 'screen' ? 1000 : W / 2; sky(g, s.tone, one && s.look !== 'row' ? one.x : x, 400); }
  if (s.look === 'wheel') disc(g, s.lots, 330, 372, 330);
  if (s.who === 'kortik' && s.flies !== false) flies(g, {row: [['fly1', 74, 300, 104, -.3], ['fly3', 1206, 262, 96, .25]], big: [['fly4', 1216, 84, 104, .2], ['fly1', 640, 664, 84, -.4]], leaf: [['fly1', 1200, 92, 112, .3], ['fly3', 700, 118, 84, -.3]], screen: [['fly3', 1222, 238, 92, .3]], wheel: [['fly4', 1224, 380, 88, .2]]}[s.look] ?? []);
  const cards = [...p.at].filter(([i]) => !i.pic.cut && i !== p.cover), men = [...p.at].filter(([i]) => i.pic.cut);
  for (const [i, b] of [...cards, ...men].sort((a, b) => (a[0].up ?? 0) - (b[0].up ?? 0))) {
    const w = b.h * i.pic.w / i.pic.h; g.save(); g.translate(b.x, b.y - b.h / 2); g.rotate(b.r * Math.PI / 180); g.shadowColor = '#000b'; g.shadowBlur = 26 * k; g.shadowOffsetY = 6 * k;
    if (i.pic.cut) { const c = sticker(b.flip === undefined ? i : {...i, flip: b.flip}, b.h, s.edge && !i.pic.logo ? (s.who === 'kitrok' ? '#efe0bd' : '#f8e6b8') : null, k), e = (c.height / k - b.h) / 2; g.drawImage(c, -w / 2 - e, -b.h / 2 - e, c.width / k, c.height / k); }
    else { g.fillStyle = s.who === 'kitrok' ? '#efe0bd' : '#e9b93f'; round(g, -w / 2 - 7, -b.h / 2 - 7, w + 14, b.h + 14, 12); g.fill(); g.shadowColor = 'transparent'; round(g, -w / 2, -b.h / 2, w, b.h, 6); g.clip(); if (i.flip) g.scale(-1, 1); if (i.gray) g.filter = 'grayscale(1)'; g.drawImage(i.pic.img, -w / 2, -b.h / 2, w, b.h); }
    g.restore();
  }
  if (p.text) words(g, p.text, p.text.x, p.text.y, p.text.align, p.text.wear);
  if (s.who === 'kitrok') { const n = s.number.trim(), logo = [...p.at.keys()].some(i => i.pic.logo); if (s.look === 'art' && !logo) number(g, n, 48, 40, 170, 'left'); else if (s.look === 'cart') number(g, n, 566, 566, 128); else number(g, n, W - 36, 30, 140); }
  return p;
}
