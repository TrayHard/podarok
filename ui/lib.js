import {html, useEffect, useLayoutEffect, useRef, useState} from './vendor/preact-htm.js';
export * from './vendor/preact-htm.js';

export const obs = new URLSearchParams(location.search).has('obs');

// ---------- how large everything is: Ctrl with plus, minus and zero ----------
const SIZES = [70, 80, 90, 100, 110, 125, 150, 175], STEP = {Equal: 1, NumpadAdd: 1, Minus: -1, NumpadSubtract: -1, Digit0: 0, Numpad0: 0}, SIZE = document.documentElement.classList.contains('dock') ? 'gong-size-dock' : 'gong-size';
if (!obs) {
  const plate = Object.assign(document.createElement('div'), {className: 'size', popover: 'manual', role: 'status'}); let now = Number(localStorage[SIZE]), off;
  if (!SIZES.includes(now)) now = 100;
  const put = () => document.documentElement.style.setProperty('--size', now / 100); put();
  addEventListener('keydown', e => { // by the place of the key: in the Russian layout they are the same
    if (!(e.ctrlKey || e.metaKey) || e.altKey || !Object.hasOwn(STEP, e.code)) return;
    e.preventDefault(); const way = STEP[e.code]; now = way ? SIZES[SIZES.indexOf(now) + way] ?? now : 100; localStorage[SIZE] = now; put();
    plate.textContent = now + ' %'; if (!plate.isConnected) document.body.append(plate); if (plate.matches(':popover-open')) plate.hidePopover(); plate.showPopover(); clearTimeout(off); off = setTimeout(() => plate.hidePopover(), 1000); // above any window
  });
}

// ---------- the program behind the window ----------
// One message at a time. A window over the page shows it inside itself: nothing else is above a window.
let note = null, fade; const showing = new Set();
const toast = n => { note = n; clearTimeout(fade); if (n) fade = setTimeout(toast, n.act ? 9000 : 4500, null); for (const f of showing) f(n); };
export async function run(name, args = {}) {
  try {
    const r = await fetch('/do', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({...args, do: name})});
    if (r.ok) return true;
    toast({text: (await r.json()).error, bad: true});
  } catch { toast({text: 'Программа не отвечает. Перезапустите её', bad: true}); }
  return false;
}
export const say = t => toast(t);
/** lost(true) when the program has gone, lost(false) when it is back. busy(): there is text on the page that a reload would throw away. */
export function useServer({lost, busy} = {}) {
  const [state, set] = useState(null);
  useEffect(() => {
    let run, s, late;
    const connect = () => {
      s = new EventSource('/events');
      s.onmessage = e => { const now = JSON.parse(e.data); if (run && run !== now.run && !busy?.()) return location.reload(); run ??= now.run; lost?.(false); set(now); }; // OBS keeps its page while the program is closed
      s.onerror = () => { lost?.(true); if (s.readyState === EventSource.CLOSED) late = setTimeout(connect, 2000); };
    };
    connect(); return () => { clearTimeout(late); s.close(); };
  }, []);
  return state;
}
/** Milliseconds on the timer; wakes up only when the shown second changes. */
export function useLeft(timer) {
  const read = () => timer.endsAt ? Math.max(0, timer.endsAt - Date.now()) : timer.left, [left, setLeft] = useState(read);
  useLayoutEffect(() => {
    let t; const tick = () => { const now = read(); setLeft(now); if (timer.endsAt && now) t = setTimeout(tick, now % 1000 || 1000); };
    tick(); return () => clearTimeout(t);
  }, [timer.endsAt, timer.left]);
  return left;
}

// ---------- words and numbers ----------
const formats = {};
/** From a hundred up kopecks are only noise on a stream; the program counts them all the same. */
export function cash(value, currency) {
  if (Math.abs(value) >= 100) value = Math.round(value);
  const digits = Number.isInteger(value) ? 0 : 2, key = currency + digits;
  try { formats[key] ??= new Intl.NumberFormat('ru-RU', {style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits}); }
  catch { return `${value} ${currency}`; }
  return formats[key].format(value);
}
export const percent = share => (share * 100).toLocaleString('ru-RU', {maximumFractionDigits: share < 0.1 ? 1 : 0}) + ' %';
export const plural = (n, one, few, many) => `${n.toLocaleString('ru-RU')} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many}`;
export const clock = ms => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), two = n => String(n).padStart(2, '0'); return (h ? h + ':' + two(Math.floor(s / 60) % 60) : two(Math.floor(s / 60))) + ':' + two(s % 60); };
/** «10» is ten minutes, «1:30» a minute and a half, «1:30:00» an hour and a half. */
export function parseClock(text) {
  const p = text.trim().split(/[:.\s]+/).map(Number);
  if (!p.length || p.length > 3 || p.some(n => !Number.isFinite(n) || n < 0)) return NaN;
  return (p.length === 1 ? p[0] * 60 : p.reduce((s, n) => s * 60 + n, 0)) * 1000;
}
export const number = text => { const t = String(text).replace(/\s/g, '').replace(/[−–]/g, '-').replace(',', '.').replace(/[^\d.+-]+$/, ''); return t ? Number(t) : NaN; };
/** A plain number is the new sum, a number with a sign is added. */
export const signed = (t, now) => { const v = number(t); return Number.isNaN(v) ? null : /^\s*[+−–-]/.test(t) ? now + v : v; };
export const minutes = long => { const p = (long ?? '').split(':').map(Number); return p.length < 2 ? 0 : p.reduce((a, n) => a * 60 + n, 0) / 60; };

// ---------- small movements ----------
/** The sky and the timer move 30 times a second. Left alone, they would redraw the whole window as often as the screen can, 240 times on a fast one, and the processor belongs to the game and OBS. */
export function calm() {
  let last = performance.now();
  const step = () => {
    const now = performance.now(), dt = Math.min(200, now - last); last = now;
    for (const a of document.getAnimations()) {
      if (!a.effect.target?.closest('.sky,.halo,.fly')) continue;
      const end = a.effect.getComputedTiming().endTime, to = (a.currentTime ?? 0) + (a.playState === 'running' ? 0 : dt);
      if (to >= end) a.finish(); else { if (a.playState === 'running') a.pause(); a.currentTime = to; }
    }
  };
  const t = setInterval(step, 33); return () => clearInterval(t);
}

// ---------- the picture of a lot ----------
/** The large version of a preview: YouTube has none for some videos and answers with a tiny grey stub instead. */
const large = art => art.replace(/(i\.ytimg\.com\/vi\/[\w-]+)\/.*/, '$1/maxresdefault.jpg').replace(/(\/apps\/\d+)\/.*/, '$1/library_hero.jpg');
const known = new Map();
export function useLarge(art) {
  const [url, set] = useState(known.get(art) ?? art);
  useEffect(() => {
    if (!art || known.has(art)) return set(known.get(art) ?? art);
    set(art); let on = true; const i = new Image(), want = large(art); if (want === art) return;
    i.onload = () => { known.set(art, i.naturalWidth > 400 ? want : art); if (on) set(known.get(art)); }; i.src = want;
    return () => { on = false; };
  }, [art]);
  return url;
}
export const isSign = art => Boolean(art?.startsWith('art/signs/'));
/** The page the picture leads to. */
export const page = l => l.app ? String(l.app).startsWith('yt:') ? 'https://www.youtube.com/watch?v=' + l.app.slice(3) : 'https://store.steampowered.com/app/' + l.app : null;
export const letter = name => (/[\p{L}\p{N}]/u.exec(name)?.[0] ?? '?').toUpperCase();

// ---------- small parts ----------
const ICONS = {
  play: 'M8 5.5v13l10.5-6.5z', pause: 'M8 5v14M16 5v14', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5',
  keys: 'M3 7h18v10H3zM7 10.500h.500M11 10.500h.500M15 10.500h.500M8 14h8', screen: 'M4 5h16v11H4zM9 20h6M12 16v4', plug: 'M9 3v5M15 3v5M6.500 8h11v3.500a5.500 5.500 0 01-11 0zM12 17v4', drag: 'M5 4l6 15 2-6.500L19.500 10z',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', wheel: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4',
  spark: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z', hand: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.700 1.900 7.500 5.500', equal: 'M5 9h14M5 15h14',
  pencil: 'M5 19l.8-3.800L16 5l3 3L8.800 18.200z', trash: 'M5 7h14M10 7V4.500h4V7M7 7l.800 12.500h8.400L17 7', merge: 'M7 4v5c0 3 5 3 5 7v4M17 4v5c0 3-5 3-5 7', back: 'M9 6L4 11l5 5M4 11h10a6 6 0 016 6v1',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1', open: 'M13 5h6v6M19 5l-9 9M10 6H5v13h13v-5', sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11', gift: 'M4 9h16v4H4zM5.500 13v7h13v-7M12 9v11M12 9C8 9 7 4 9.500 4S12 9 12 9zM12 9c4 0 5-5 2.500-5S12 9 12 9z',
  board: 'M4 5h16v14H4zM4 10.500h16M12 10.500V19', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 14.800a2.800 2.800 0 100-5.600 2.800 2.800 0 000 5.600z', hide: 'M4 4l16 16M9.500 5.900c.8-.300 1.600-.400 2.500-.400 6 0 9.500 6.500 9.500 6.500a17 17 0 01-3 3.700M6 7.700C3.700 9.500 2.500 12 2.500 12S6 18.500 12 18.500c1.500 0 2.900-.400 4.100-1', heart: 'M12 20C5.500 15.500 3 12 3 8.700A4.700 4.700 0 0112 6.800a4.700 4.700 0 019 1.900c0 3.300-2.500 6.800-9 11.300z',
  ask: 'M8.500 9a3.500 3.500 0 116 2.500c-1.200 1.200-2.500 1.700-2.500 3.500M12 19v.300', image: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17', list: 'M9 6h11M9 12h11M9 18h11M4 6h.500M4 12h.500M4 18h.500', people: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 19.500c.6-3.200 3.200-5 6.500-5s5.900 1.800 6.500 5M16 4.300a3.500 3.500 0 010 6.500M18 15c1.900.7 3.100 2.300 3.500 4.500', stop: 'M7 7h10v10H7z', skip: 'M12 3a9 9 0 100 18 9 9 0 000-18zM5.800 5.800l12.400 12.400', warn: 'M12 4L2.800 20h18.400zM12 10v4.500M12 17.200v.300', split: 'M12 20v-7M12 13L5 5M12 13l7-8M5 9V5h4M15 5h4v4',
  down: 'M6 9l6 6 6-6', text: 'M5 7.500V5h14v2.500M12 5v14M9 19h6', chat: 'M4 5h16v11h-9l-5 4v-4H4z', count: 'M6 5v14M10 5v14M14 5v14M18 5v14M3 16L21 8', bingo: 'M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16', aim: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z', cup: 'M4 9h12v5a5 5 0 01-5 5H9a5 5 0 01-5-5zM16 10.500h1.500a2.300 2.300 0 010 4.600H16M8 3.500V6M12 3.500V6',
};
export const Icon = ({n, size = 20}) => html`<svg class="icon" width=${size} height=${size} viewBox="0 0 24 24" fill=${n === 'play' || n === 'stop' ? 'currentColor' : 'none'} stroke="currentColor" stroke-width=${n === 'pause' ? 4 : 2} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${ICONS[n]} /></svg>`;
export const IconButton = ({n, label, size, ...p}) => html`<button type="button" class="round" title=${label} aria-label=${label} ...${p}><${Icon} n=${n} size=${size} /></button>`;

/** A field over a value. Takes the keyboard at once; Enter or a press elsewhere gives the text, Escape gives null, and only one of them counts, unless onDone answers false: the text was not taken and stays. lines: Shift+Enter begins a new one. */
export function Field({value, onDone, onType, area, lines, ...props}) {
  const el = useRef(), over = useRef(false), [text, set] = useState(value);
  const end = async answer => { if (!over.current) { over.current = true; if (await onDone((lines ? answer : answer?.replace(/\s*\n\s*/g, ' ')) ?? null) === false && el.current) { over.current = false; el.current.dataset.late = ''; } } }; // late: sent, but the program did not take it
  useLayoutEffect(() => { el.current.focus(); el.current.select(); }, []);
  return html`<${area ? 'textarea' : 'input'} ref=${el} ...${props} value=${text} onInput=${e => { set(e.target.value); onType?.(e.target.value); }} onClick=${e => e.stopPropagation()} onBlur=${e => end(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter' && !(lines && e.shiftKey)) { e.preventDefault(); end(e.target.value); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(null); } }} />`;
}

/** A number that runs to its new value. */
export function Cash({value, currency}) {
  const [shown, set] = useState(value), from = useRef(value);
  useEffect(() => {
    if (from.current === value) return;
    const start = performance.now(), a = from.current; let frame;
    const step = t => {
      const k = Math.min(1, (t - start) / 700), v = k === 1 ? value : Math.round(a + (value - a) * (1 - (1 - k) ** 3));
      from.current = v; set(v);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return cash(shown, currency);
}

/** Children with data-id glide to their new places when the order changes. */
export function useGlide(ref) {
  const places = useRef(new Map());
  useLayoutEffect(() => {
    const next = new Map(), top = ref.current.getBoundingClientRect().top - ref.current.scrollTop;
    for (const el of ref.current.children) {
      const id = el.dataset.id; if (!id) continue;
      const y = el.getBoundingClientRect().top - top, was = places.current.get(id);
      next.set(id, y);
      if (was === undefined) { if (places.current.size) el.animate([{opacity: 0, transform: 'translateX(-40px)'}, {opacity: 1, transform: 'none'}], {duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)'}); }
      else if (Math.abs(was - y) > 1) el.animate([{transform: `translateY(${was - y}px)`}, {transform: 'none'}], {duration: 650, easing: 'cubic-bezier(.3,1.250,.4,1)'});
    }
    places.current = next;
  });
}

export function Toast() {
  const [n, set] = useState(note);
  useLayoutEffect(() => { set(note); showing.add(set); return () => showing.delete(set); }, []);
  return n && html`<div class=${`toast ${n.bad ? 'bad' : ''}`} role="status"><${Icon} n=${n.bad ? 'warn' : 'check'} /><span>${n.text}</span>${n.act && html`<button type="button" class="link" onClick=${() => { n.act(); toast(null); }}>${n.label}</button>`}</div>`;
}

export function Dialog({title, onClose, children, wide}) {
  const box = useRef();
  useEffect(() => { const d = box.current; d.showModal(); (d.querySelector('[autofocus]') ?? d.firstElementChild).focus(); return () => d.close(); }, []);
  return html`<dialog ref=${box} class=${wide === true ? 'wide' : wide || ''} aria-label=${title} onCancel=${e => { e.preventDefault(); onClose(); }} onMouseDown=${e => e.target === box.current && onClose()}>
    <div class="sheet" tabindex="-1"><header><h2>${title}</h2><${IconButton} n="close" label="Закрыть" onClick=${onClose} /></header>${children}</div><${Toast} /></dialog>`;
}

/** One of several. */
export function Segments({label, list, now, pick}) { return html`<div class="segments" role="group" aria-label=${label}>${Object.entries(list).map(([k, t]) => html`<button type="button" key=${k} aria-pressed=${String(now) === k} onClick=${() => pick(k)}>${t}</button>`)}</div>`; }
/** A line of the settings. */
export const Row = ({name, hint, children}) => html`<div class="set"><p><b>${name}</b>${hint && html`<small>${hint}</small>`}</p><div class="by">${children}</div></div>`;
export const Key = ({k}) => k.split(' ').map((x, i) => html`${i > 0 && ' + '}<kbd>${x}</kbd>`);
