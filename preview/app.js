import {html, render, useEffect, useLayoutEffect, useRef, useState} from '../ui/vendor/preact-htm.js';
import {H, LOOKS, TONES, W, paint, ready} from './draw.js';
import {cut, drop, flat, fromLink, keep, pics, sheet, start, wipe} from './pics.js';

const ICONS = {undo: 'M9 7H15a5 5 0 010 10H8M12 4L9 7l3 3', redo: 'M15 7H9a5 5 0 000 10h7M12 4l3 3-3 3', save: 'M12 3v12M6.500 10l5.500 5.500 5.500-5.500M4 20h16', flip: 'M12 3v18M9 7L4 17h5zM15 7l5 10h-5z', gray: 'M12 4a8 8 0 100 16zM12 4a8 8 0 010 16', cut: 'M6 9a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM6 20a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM8 8l12 10M8 16L20 6', up: 'M12 20V5M6 11l6-6 6 6', back: 'M4 12a8 8 0 108-8 8 8 0 00-6 2.700M5 3v4h4', bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5', close: 'M6 6l12 12M18 6L6 18', file: 'M4 18V6h5l2 2h9v10zM12 11v5M9.500 13.500h5', add: 'M12 5v14M5 12h14', wipe: 'M5 12h14', ok: 'M5 12.500l4.500 4.500L19 7.500', loop: 'M12 5c5 0 8 2.500 8 6s-3 6-8 6-8-2.500-8-6 3-6 8-6zM9 17c0 3-2 3-3 4'};
const Icon = ({n}) => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d=${ICONS[n]} /></svg>`;
const FIRST = {who: 'kortik', kortik: {look: 'row', tone: 'plum', text: 'Что сегодня смотрим?', items: [], lots: ['Почему ночью небо тёмное', 'Дискуссия о свободе воли', 'Как устроены чёрные дыры', 'Старое кино', 'Память осьминогов', 'Реклама девяностых'], edge: true, flies: true, number: ''}, kitrok: {look: 'art', tone: 'teal', text: 'Слепое прохождение', items: [], lots: [], edge: true, number: '1'}};
const read = () => { try { const d = JSON.parse(localStorage.preview); return {who: d.who, kortik: {...FIRST.kortik, ...d.kortik}, kitrok: {...FIRST.kitrok, ...d.kitrok}}; } catch { return null; } };
const view = (d, look) => ({...d[d.who], who: d.who, look: look ?? d[d.who].look, items: d[d.who].items.map(i => ({...i, pic: pics.get(i.pic)})).filter(i => i.pic)});
const own = p => p?.kind === 'photo' || p?.kind === 'drawn';

function Sheet({d, look, wide, onPlan}) {
  const ref = useRef(); useLayoutEffect(() => { const p = paint(ref.current, view(d, look)); onPlan?.(p); });
  return html`<canvas ref=${ref} width=${wide} height=${wide * 9 / 16} aria-hidden="true"></canvas>`;
}

function App() {
  const [d, setD] = useState(() => read() ?? structuredClone(FIRST)), [pick, setPick] = useState(null), [tab, setTab] = useState('photo'), [say, setSay] = useState(''), [snip, setSnip] = useState(null), [busy, setBusy] = useState(false), [over, setOver] = useState(false), [link, setLink] = useState('');
  const past = useRef([]), next = useRef([]), now = useRef(d), where = useRef(null), stage = useRef(), [, again] = useState(0), s = d[d.who];
  const show = v => { now.current = v; localStorage.preview = JSON.stringify(v); setD(v); };
  const mark = (tag = '') => { const t = Date.now(), last = past.current.at(-1); if (!tag || last?.tag !== tag || t - last.t > 900) past.current.push({v: now.current, tag, t}); else last.t = t; if (past.current.length > 200) past.current.shift(); next.current = []; };
  const set = (part, tag) => { mark(tag); const v = now.current; show({...v, [v.who]: {...v[v.who], ...part}}); };
  const step = (from, to) => { const e = from.current.pop(); if (!e) return; to.current.push({v: now.current, tag: '', t: 0}); setPick(null); show(e.v); };
  const change = (n, part, tag) => set({items: now.current[now.current.who].items.map((i, k) => k === n ? {...i, ...part} : i)}, tag);
  const put = list => {
    const me = now.current[now.current.who]; let items = me.items; for (const p of list) {
      if (own(p)) items = items.filter(i => !own(pics.get(i.pic))); else if (now.current.who === 'kitrok' && !p.cut) items = items.filter(i => pics.get(i.pic)?.cut && !pics.get(i.pic).logo);
      const one = {pic: p.id}; items = own(p) && me.items.some(i => own(pics.get(i.pic))) ? [one, ...items] : [...items, one];
    } set({items});
  };
  const toggle = p => { const n = s.items.findIndex(i => i.pic === p.id); setPick(null); if (n >= 0) set({items: s.items.filter((_, k) => k !== n)}); else put([p]); };
  const bring = async f => { setBusy(true); setSay(''); try { const got = await f(); if (got.length) { put(got); setTab('mine'); } } catch (e) { setSay(e.message); } setBusy(false); };
  const files = list => bring(async () => { const got = []; for (const f of list) if (f.type.startsWith('image/')) got.push(await keep(f, {name: f.name.replace(/\.\w+$/, '')})); if (!got.length) throw new Error('Это не картинка'); return got; });
  const save = async () => { const c = sheet(1920, 1080); paint(c, view(now.current)); let q = .94, b; do { b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); q -= .08; } while (b.size > 1.95e6 && q > .4); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = (s.text.trim().replace(/[\\/:*?"<>|\n]+/g, ' ').slice(0, 60) || 'Превью') + (d.who === 'kitrok' && s.number ? ' ' + s.number : '') + '.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); setSay('Готово, картинка в загрузках'); };

  useEffect(() => {
    const paste = e => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); files(f); return; } const t = e.clipboardData.getData('text').trim(); if (/^https?:\/\//.test(t) && !e.target.closest?.('textarea,input')) { e.preventDefault(); bring(() => fromLink(t)); } };
    const key = e => { if (document.querySelector('dialog[open]')) return; const field = e.target.closest?.('textarea,input'); if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !field) { e.preventDefault(); e.shiftKey ? step(next, past) : step(past, next); } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY' && !field) { e.preventDefault(); step(next, past); } else if (e.code === 'Escape') setPick(null); else if (e.code === 'Delete' && !field && typeof pick === 'number') { set({items: s.items.filter((_, k) => k !== pick)}); setPick(null); } };
    addEventListener('paste', paste); addEventListener('keydown', key); return () => { removeEventListener('paste', paste); removeEventListener('keydown', key); };
  });
  useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(''), 6000); return () => clearTimeout(t); }, [say]);

  /* the hand on the sheet */
  const spot = e => { const r = stage.current.getBoundingClientRect(); return [(e.clientX - r.x) / r.width * W, (e.clientY - r.y) / r.height * H]; };
  const box = n => { const p = where.current; if (!p) return null; if (n === 'text') { const t = p.text; return t && {x: t.align === 'left' ? t.x : t.x - t.w / 2, y: t.y, w: t.w, h: t.h}; } const v = view(d).items[n], b = v && p.at.get([...p.at.keys()].find(i => i.pic === v.pic)); if (!b || p.cover?.pic === v.pic) return null; const w = b.h * v.pic.w / v.pic.h; return {x: b.x - w / 2, y: b.y - b.h, w, h: b.h, ...{mid: b}}; };
  const solid = (n, x, y, b) => { const v = view(d).items[n], p = v.pic, flip = v.flip ?? b.mid.flip; if (!p.cut) return true; const c = sheet(1, 1), g = c.getContext('2d'); let u = (x - b.x) / b.w * p.w; if (flip) u = p.w - u; g.drawImage(p.img, -u, -(y - b.y) / b.h * p.h, p.w, p.h); return g.getImageData(0, 0, 1, 1).data[3] > 30; };
  const under = (x, y) => { const inside = b => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; if (inside(box('text'))) return 'text'; const order = s.items.map((i, n) => n).sort((a, b) => (s.items[b].up ?? 0) - (s.items[a].up ?? 0) || (pics.get(s.items[b].pic)?.cut ? 1 : 0) - (pics.get(s.items[a].pic)?.cut ? 1 : 0) || b - a); return order.find(n => { const b = box(n); return inside(b) && solid(n, x, y, b); }) ?? null; };
  const place = (n, part, tag) => { const look = s.look; if (n === 'text') { const t = where.current.text; set({textAt: {...now.current[d.who].textAt, [look]: {k: 1, x: t.x, y: t.y, ...now.current[d.who].textAt?.[look], ...part}}}, tag); } else { const i = now.current[d.who].items[n], b = box(n).mid; change(n, {at: {...i.at, [look]: {x: b.x, y: b.y, h: b.h, ...i.at?.[look], ...part}}}, tag); } };
  const down = e => {
    if (e.button) return; const [x, y] = spot(e), n = under(x, y); setPick(n); if (n === null) return; stage.current.setPointerCapture(e.pointerId); const from = n === 'text' ? where.current.text : box(n).mid; let far = false; const tag = 'move' + Date.now();
    const move = m => { const [u, v] = spot(m); if (!far && Math.hypot(u - x, v - y) < 5) return; far = true; place(n, {x: from.x + u - x, y: from.y + v - y}, tag); }, end = () => { stage.current.removeEventListener('pointermove', move); stage.current.removeEventListener('pointerup', end); stage.current.removeEventListener('pointercancel', end); }; stage.current.addEventListener('pointermove', move); stage.current.addEventListener('pointerup', end); stage.current.addEventListener('pointercancel', end);
  };
  const size = (n, k, tag) => { if (n === 'text') { const t = where.current.text, was = now.current[d.who].textAt?.[s.look]?.k ?? 1; place(n, {k: Math.min(3, Math.max(.3, was * k))}, tag); } else { const b = box(n).mid; place(n, {h: Math.min(1600, Math.max(50, b.h * k))}, tag); } };
  const grip = e => { e.preventDefault(); e.stopPropagation(); const el = e.currentTarget; el.setPointerCapture(e.pointerId); const b = box(pick), h0 = pick === 'text' ? (s.textAt?.[s.look]?.k ?? 1) : b.h, y0 = spot(e)[1], tag = 'size' + Date.now(); const foot = pick === 'text' ? b.y : b.y + b.h; const move = m => { const y = spot(m)[1], k = pick === 'text' ? (y - foot) / Math.max(20, y0 - foot) : (foot - y) / Math.max(20, foot - y0); if (k > .05) place(pick, pick === 'text' ? {k: Math.min(3, Math.max(.3, h0 * k))} : {h: Math.min(1600, Math.max(50, h0 * k))}, tag); }, end = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); }; el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); };
  const [hot, setHot] = useState(null);
  useEffect(() => { const el = stage.current, f = e => { if (pick === null) return; e.preventDefault(); size(pick, e.deltaY < 0 ? 1.04 : 1 / 1.04, 'wheel' + pick); }; el.addEventListener('wheel', f, {passive: false}); return () => el.removeEventListener('wheel', f); });

  const b = pick === null ? null : box(pick), it = typeof pick === 'number' ? s.items[pick] : null, ip = it && pics.get(it.pic), moved = pick === 'text' ? s.textAt?.[s.look] : it?.at?.[s.look];
  const tray = [...pics.values()].filter(p => p.kind === tab).sort((a, b) => tab === 'mine' ? b.at - a.at : (b.who === d.who) - (a.who === d.who)), used = new Set(s.items.map(i => i.pic));
  const Tool = (n, label, f, on) => html`<button type="button" title=${label} aria-label=${label} aria-pressed=${on ?? null} onClick=${f}><${Icon} n=${n} /></button>`;
  return html`<div class=${'desk ' + d.who} onDragOver=${e => { e.preventDefault(); setOver(true); }} onDragLeave=${e => { if (!e.relatedTarget) setOver(false); }} onDrop=${e => { e.preventDefault(); setOver(false); const f = [...e.dataTransfer.files], u = e.dataTransfer.getData('text/uri-list'); if (f.length) files(f); else if (u) bring(() => fromLink(u)); }}>
    <header><h1>Превью</h1><div class="who" role="group" aria-label="Чей канал">${[['kortik', 'Кортик', 'face'], ['kitrok', 'Китрок', 'kitrok']].map(([w, name, pic]) => html`<button type="button" aria-pressed=${d.who === w} onClick=${() => { if (d.who === w) return; mark(); setPick(null); show({...now.current, who: w}); }}><img src=${`../ui/art/${pic}.webp`} alt="" />${name}</button>`)}</div>
      <div class="steps"><button type="button" title="Отменить" aria-label="Отменить" disabled=${!past.current.length} onClick=${() => step(past, next)}><${Icon} n="undo" /></button><button type="button" title="Вернуть" aria-label="Вернуть" disabled=${!next.current.length} onClick=${() => step(next, past)}><${Icon} n="redo" /></button></div>
      <button type="button" class="main" onClick=${save}><${Icon} n="save" />Скачать</button></header>
    <main>
      <div class="stage" ref=${stage} onPointerDown=${down} onPointerMove=${e => { if (!e.buttons) { const n = under(...spot(e)); if (n !== hot) setHot(n); } }} style=${`cursor:${hot === null ? 'default' : 'move'}`}>
        <${Sheet} d=${d} wide=${1280} onPlan=${p => { const first = !where.current; where.current = p; if (first) again(1); }} />
        ${b && html`<div class="frame" style=${`left:${b.x / W * 100}%;top:${b.y / H * 100}%;width:${b.w / W * 100}%;height:${b.h / H * 100}%;rotate:${b.mid?.r ?? 0}deg`}><i class=${pick === 'text' ? 'low' : ''} onPointerDown=${grip}></i></div>`}
        ${b && (it || moved) && html`<div class="tools" onPointerDown=${e => e.stopPropagation()} style=${`left:${Math.min(80, Math.max(20, (b.x + b.w / 2) / W * 100))}%;top:${b.y > 110 ? Math.max(0, b.y / H * 100) : Math.min(88, (Math.min(b.y + b.h, H - 90) + 12) / H * 100)}%;translate:-50% ${b.y > 110 ? 'calc(-100% - 10px)' : '0'}`}>
          ${it && html`${Tool('flip', 'Отразить', () => change(pick, {flip: !(it.flip ?? b.mid.flip)}), !!(it.flip ?? b.mid.flip))}${Tool('gray', 'Чёрно-белое', () => change(pick, {gray: !it.gray}), !!it.gray)}${ip?.kind === 'mine' && !ip.cut && Tool('cut', 'Вырезать', () => setSnip(ip))}${s.items.length > 1 && Tool('up', 'Поверх всех', () => change(pick, {up: Math.max(0, ...s.items.map(i => i.up ?? 0)) + 1}))}`}
          ${moved && Tool('back', 'Вернуть на место', () => pick === 'text' ? set({textAt: {...s.textAt, [s.look]: undefined}}) : change(pick, {at: {...it.at, [s.look]: undefined}}))}${it && Tool('bin', 'Убрать', () => { set({items: s.items.filter((_, k) => k !== pick)}); setPick(null); })}</div>`}
        ${over && html`<div class="drop">Бросай сюда</div>`}
      </div>
      <div class="looks" role="group" aria-label="Вид">${LOOKS[d.who].map(([look, name]) => html`<button type="button" key=${look} aria-pressed=${s.look === look} onClick=${() => { setPick(null); set({look}); }}><${Sheet} d=${d} look=${look} wide=${400} /><span>${name}</span></button>`)}</div>
    </main>
    <aside>
      <section><label class="cap" for="text">Надпись</label><textarea id="text" rows="2" value=${s.text} placeholder="О чём стрим" onInput=${e => set({text: e.target.value}, 'text')}></textarea>
        ${d.who === 'kitrok' && html`<label class="row"><span>Номер серии</span><input class="short" value=${s.number} maxlength="4" onInput=${e => set({number: e.target.value}, 'number')} /></label>`}</section>
      ${s.look === 'wheel' && html`<section><label class="cap" for="lots">Лоты на колесе</label><textarea id="lots" class="lots" rows="5" value=${s.lots.join('\n')} placeholder="Каждый с новой строки" onInput=${e => set({lots: e.target.value.split('\n')}, 'lots')}></textarea></section>`}
      ${d.who === 'kortik' && html`<section class="line"><span class="cap">Фон</span><div class="tones">${Object.entries(TONES).map(([t, [name, light, dark]]) => html`<button type="button" title=${name} aria-label=${name} aria-pressed=${s.tone === t} style=${`background:radial-gradient(circle at 50% 40%,${light},${dark})`} onClick=${() => set({tone: t})}></button>`)}</div></section>`}
      <section class="grow"><span class="cap">Картинки</span>
        <form class="link" onSubmit=${e => { e.preventDefault(); if (!link.trim()) return; bring(async () => { const g = await fromLink(link.trim()); setLink(''); return g; }); }}><input value=${link} onInput=${e => setLink(e.target.value)} placeholder=${d.who === 'kitrok' ? 'Ссылка на игру в Steam' : 'Ссылка на ролик YouTube'} aria-label="Ссылка на ролик, игру или картинку" /><button type="submit" title="Добавить" aria-label="Добавить" disabled=${busy || !link.trim()}><${Icon} n="add" /></button></form>
        <label class="file"><input type="file" accept="image/*" multiple onChange=${e => { files([...e.target.files]); e.target.value = ''; }} /><${Icon} n="file" />С компьютера<small>или Ctrl+V</small></label>
        <div class="tabs" role="group" aria-label="Какие картинки">${[['photo', 'Фото'], ['drawn', 'Рисованные'], ['mine', 'Мои']].map(([t, name]) => html`<button type="button" aria-pressed=${tab === t} onClick=${() => setTab(t)}>${name}</button>`)}</div>
        <div class="tray">${tray.map(p => html`<div key=${p.id} class=${'pic' + (p.cut ? '' : ' photo')}><button type="button" title=${p.name ?? 'Картинка'} aria-label=${p.name ?? 'Картинка'} aria-pressed=${used.has(p.id)} onClick=${() => toggle(p)}><img src=${p.src} alt="" loading="lazy" /></button>${p.kind === 'mine' && html`<button type="button" class="bin" title="Удалить" aria-label="Удалить" onClick=${async () => { if (used.has(p.id)) set({items: s.items.filter(i => i.pic !== p.id)}); await drop(p.id); setPick(null); again(Math.random()); }}><${Icon} n="close" /></button>`}</div>`)}${!tray.length && html`<p class="none">Здесь будут твои картинки</p>`}</div>
      </section>
      <section class="line"><label class="check"><input type="checkbox" checked=${s.edge} onChange=${e => set({edge: e.target.checked})} />Контур</label>${d.who === 'kortik' && html`<label class="check"><input type="checkbox" checked=${s.flies} onChange=${e => set({flies: e.target.checked})} />Бабочки</label>`}</section>
    </aside>
    ${say && html`<p class="say" role="status">${say}</p>`}
    ${snip && html`<${Scissors} pic=${snip} onClose=${() => setSnip(null)} onDone=${async blob => { const p = await keep(blob, {name: snip.name, cut: true}); change(pick, {pic: p.id, at: undefined}); setSnip(null); }} />`}
  </div>`;
}

/** He draws round a person once; more strokes add or take away. */
function Scissors({pic, onClose, onDone}) {
  const box = useRef(), ref = useRef(), mask = useRef(), old = useRef([]), [mode, setMode] = useState('add'), [n, setN] = useState(0), {img} = pic, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, 1100 / w);
  const draw = way => { const c = ref.current, g = c.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.drawImage(img, 0, 0, c.width, c.height); if (old.current.length) { g.fillStyle = '#160d22c9'; g.fillRect(0, 0, c.width, c.height); const t = sheet(c.width, c.height), q = t.getContext('2d'); q.drawImage(mask.current, 0, 0, t.width, t.height); q.globalCompositeOperation = 'source-in'; q.drawImage(img, 0, 0, t.width, t.height); g.save(); g.shadowColor = '#ffdc6b'; g.shadowBlur = 5; g.drawImage(t, 0, 0); g.drawImage(t, 0, 0); g.restore(); }
    if (way?.length > 1) { g.beginPath(); way.forEach(([x, y], i) => i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k)); g.lineWidth = 3; g.strokeStyle = mode === 'add' ? '#ffdc6b' : '#ff7a6b'; g.stroke(); } };
  const keepOld = () => { const c = sheet(w, h); c.getContext('2d').drawImage(mask.current, 0, 0); old.current.push(c); };
  useLayoutEffect(() => { box.current.showModal(); mask.current = sheet(w, h); const mid = flat(img); if (mid) { keepOld(); mask.current.getContext('2d').drawImage(wipe(img, mid), 0, 0); setN(1); } draw(); }, []);
  const at = e => { const r = ref.current.getBoundingClientRect(); return [Math.min(w, Math.max(0, (e.clientX - r.x) / r.width * w)), Math.min(h, Math.max(0, (e.clientY - r.y) / r.height * h))]; };
  const down = e => { if (e.button) return; const c = ref.current; c.setPointerCapture(e.pointerId); const way = [at(e)]; const move = m => { for (const q of m.getCoalescedEvents?.() ?? [m]) { const p = at(q), l = way.at(-1); if (Math.hypot(p[0] - l[0], p[1] - l[1]) > w / 400) way.push(p); } draw(way); }, end = () => { c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', end); c.removeEventListener('pointercancel', end); if (way.length < 8) return draw(); keepOld();
    let p = way; for (let r = 0; r < 2; r++) p = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]]; });
    const g = mask.current.getContext('2d'); g.globalCompositeOperation = mode === 'add' ? 'source-over' : 'destination-out'; g.fillStyle = '#000'; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); setN(v => v + 1); draw(); }; c.addEventListener('pointermove', move); c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); };
  const back = () => { mask.current = old.current.pop(); setN(v => v + 1); draw(); };
  return html`<dialog ref=${box} class="snip" aria-label="Вырезать" onClose=${onClose}><header><h2>${old.current.length ? 'Поправь, если нужно' : 'Обведи человека мышкой'}</h2><button type="button" class="round" title="Закрыть" aria-label="Закрыть" onClick=${() => box.current.close()}><${Icon} n="close" /></button></header>
    <canvas ref=${ref} width=${Math.round(w * k)} height=${Math.round(h * k)} style=${`aspect-ratio:${w}/${h}`} onPointerDown=${down}></canvas>
    <footer><div class="tabs" role="group" aria-label="Что делает обводка"><button type="button" aria-pressed=${mode === 'add'} onClick=${() => setMode('add')}><${Icon} n="add" />Оставить</button><button type="button" aria-pressed=${mode === 'off'} disabled=${!old.current.length} onClick=${() => setMode('off')}><${Icon} n="wipe" />Стереть</button></div><button type="button" class="plain" disabled=${!old.current.length} onClick=${back}><${Icon} n="undo" />Отменить</button><button type="button" class="main" disabled=${!old.current.length} onClick=${async () => { const b = await cut(img, mask.current); if (b) onDone(b); }}><${Icon} n="ok" />Готово</button></footer></dialog>`;
}

await Promise.all([ready(), start()]);
const mine = who => [...pics.values()].find(p => p.who === who); for (const w of ['kortik', 'kitrok']) if (mine(w)) FIRST[w].items = [{pic: mine(w).id}];
render(html`<${App} />`, document.getElementById('app'));
