// Draws the wheel on a canvas. The winner is chosen by the program before the spin; this file only shows the way to it.
import {isSign} from './lib.js';
const TAU = Math.PI * 2, PEGS = 40, HOLE = 0.918, HUB = 0.135, FONT = '"Sofia","Segoe UI",sans-serif'; // HOLE: the opening of the painted ring
const LOOKS = {
  kortik: {colors: ['#74479a', '#e0a93d', '#357f78', '#b23d35', '#493883', '#c8703a', '#5a7fa3', '#93406b'], line: '#f0c65a', back: '#3c2553', dark: '#2a1a3c', flies: ['fly1', 'fly2', 'fly3', 'fly4', 'fly5', 'butterfly']},
  plain: {colors: ['#2f6f86', '#d0a350', '#3b8f7c', '#b9584f', '#47598f', '#7d8f4d', '#8a4f7b', '#4b87ab'], line: '#e9eef2', back: '#26313a', dark: '#2a1a3c', flies: null},
};

/** Large and small slices take turns, so that small ones do not crowd together. */
export function layout(slices) {
  const list = [...slices].sort((a, b) => b.value - a.value), order = [], all = slices.reduce((s, l) => s + l.value, 0);
  while (list.length) { order.push(list.shift()); if (list.length) order.push(list.pop()); }
  let a = 0;
  return order.map(l => ({...l, share: l.value / all, from: a, to: a += l.value / all * TAU}));
}

// How far the wheel has turned (0…1) by the moment x (0…1): a short push, then a long slowing down.
const WAY = (() => { const w = [0]; for (let i = 0; i < 2000; i++) { const x = i / 2000, push = Math.min(1, x / 0.035); w.push(w[i] + push * push * (3 - 2 * push) * (1 - x) ** 2.1); } return w.map(v => v / w[2000]); })();
const way = x => { const i = Math.min(1999, Math.floor(x * 2000)); return WAY[i] + (WAY[i + 1] - WAY[i]) * (x * 2000 - i); };

/** Everything about a spin at a moment: the same in the window and in OBS, because it depends on the clock alone. */
export function moment(wheel, slices, now) {
  const x = Math.min(1, Math.max(0, (now - wheel.startedAt) / (wheel.seconds * 1000)));
  const win = slices.find(s => s.id === wheel.winner), stop = win.from + (win.to - win.from) * wheel.place;
  const total = Math.max(3, Math.round(wheel.seconds * 0.62)) * TAU + (TAU - stop);
  return {x, angle: total * way(x), speed: x < 1 ? (way(Math.min(1, x + 0.001)) - way(x)) / 0.001 / 3.4 : 0, left: wheel.seconds * 1000 * (1 - x)};
}
export const under = (slices, angle) => { const a = ((-angle % TAU) + TAU) % TAU; return slices.find(s => a >= s.from && a < s.to) ?? slices.at(-1); };

const fit = (canvas, k) => { const W = Math.round(canvas.clientWidth * k), H = Math.round(canvas.clientHeight * k); if (canvas.width === W && canvas.height === H) return false; canvas.width = W; canvas.height = H; return true; };
function lines(g, text, wide, most) {
  const out = []; let line = '';
  for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width <= wide || !line) line = t; else { out.push(line); line = w; } }
  out.push(line);
  if (out.length > most) { out.length = most; out[most - 1] += '…'; }
  return out.map(l => { if (g.measureText(l).width <= wide) return l; l = l.replace(/…$/, ''); while (l && g.measureText(l + '…').width > wide) l = l.slice(0, -1); return l.trim() + '…'; });
}

export class WheelPicture {
  #images = new Map(); #stale = true; #painted = -1e9; #kick = 0; #peg; #edge; #fits = new Map();
  constructor(canvas, style, face) {
    Object.assign(this, {canvas, look: LOOKS[style], plain: style === 'plain', disc: document.createElement('canvas')});
    if (!this.plain) { this.ring = this.#image('art/ring.webp'); this.dagger = this.#image('art/pointer.webp'); }
    this.face = this.plain && !face ? null : this.#image(face ?? 'art/face.webp');
  }
  refresh() { this.#stale = true; this.#fits.clear(); } // the letters of our own font are here
  #image(src) {
    let i = this.#images.get(src);
    if (!i) { i = new Image(); i.onload = () => { this.#stale = true; }; i.src = src; this.#images.set(src, i); }
    return i;
  }
  /** Where the wheel stands inside its canvas, in CSS pixels. */
  get place() { const w = this.canvas.clientWidth, h = this.canvas.clientHeight, R = Math.min(h * 0.475, w * 0.255); return {w, h, R, x: Math.max(R * 1.04, w * 0.31), y: h / 2}; }
  onHub(px, py) { const {x, y, R} = this.place; return Math.hypot(px - x, py - y) < R * HUB; }

  /** The largest letters with which the whole name stands inside its slice: more lines have to end further from the hub. */
  #words(g, text, arc, rim, end) {
    const half = Math.tan(Math.min(arc, 2.4) / 2), hub = rim * (HUB / HOLE + 0.05); let best = null;
    for (let px = rim * 0.062; px >= rim * 0.024; px *= 0.92) {
      g.font = `750 ${px}px ${FONT}`;
      for (let n = 1; n <= 4; n++) {
        const wide = end - Math.max(hub, n * px * 0.56 / half); if (wide < rim * 0.16) break;
        const t = lines(g, text, wide, n), shown = t.join(' ').length;
        if (t.join(' ') === text) return {px, t};
        if (px >= rim * 0.034 && (!best || shown > best.shown)) best = {px, t, shown};
      }
    }
    if (best) return best;
    g.font = `750 ${rim * 0.024}px ${FONT}`; return {px: rim * 0.024, t: lines(g, text, end - hub, 1)};
  }

  /** The disc is painted once and only turned afterwards. */
  #paint(slices, R, k) {
    const {disc, look, plain} = this, {colors} = look, g = disc.getContext('2d'), rim = R * (plain ? 0.84 : HOLE);
    disc.width = disc.height = Math.ceil(R * 2 * k); g.scale(k, k); g.translate(R, R);
    if (plain) { g.beginPath(); g.arc(0, 0, R * 0.86, 0, TAU); g.fillStyle = look.line; g.fill(); } else if (this.ring.naturalWidth) g.drawImage(this.ring, -R, -R, R * 2, R * 2);
    slices.forEach((s, i) => {
      const color = colors[i && i === slices.length - 1 && i % 8 === 0 ? 4 : i % 8], onGold = color === colors[1], arc = s.to - s.from, fill = g.createRadialGradient(0, 0, rim * 0.1, 0, 0, rim);
      fill.addColorStop(0, `color-mix(in srgb,${color} 72%,#1a0f26)`); fill.addColorStop(1, color);
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, rim, s.from, s.to); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = look.line; g.lineWidth = R * 0.004; if (slices.length > 1) g.stroke();
      g.save(); g.rotate((s.from + s.to) / 2);
      const p = Math.min(rim * 0.115, Math.tan(Math.min(arc, 2.4) / 2) * rim * 0.8 * 0.78), c = p > rim * 0.065 && s.art ? this.#image(s.art) : null; let end = rim * 0.95;
      if (c?.naturalWidth) { // a round picture at the rim
        const x = end - p, m = (isSign(s.art) ? 1.55 : 2) * p / Math.min(c.naturalHeight, c.naturalWidth);
        g.save(); g.beginPath(); g.arc(x, 0, p, 0, TAU); g.fillStyle = look.back; g.fill(); g.clip(); g.drawImage(c, x - c.naturalWidth * m / 2, -c.naturalHeight * m / 2, c.naturalWidth * m, c.naturalHeight * m); g.restore();
        g.beginPath(); g.arc(x, 0, p, 0, TAU); g.lineWidth = R * 0.006; g.strokeStyle = onGold ? look.dark : look.line; g.stroke(); end = x - p * 1.25;
      }
      const text = s.name.replace(/\p{Extended_Pictographic}\s*/gu, '').replace(/\s+/g, ' ').trim(), key = [text, arc, rim, end].join(), {px, t} = this.#fits.get(key) ?? this.#words(g, text, arc, rim, end); this.#fits.set(key, {px, t});
      g.font = `750 ${px}px ${FONT}`; g.fillStyle = onGold ? look.dark : '#fff6e2'; g.textBaseline = 'middle'; g.textAlign = 'right';
      t.forEach((l, j) => g.fillText(l, end, (j - (t.length - 1) / 2) * px * 0.98 + px * 0.06));
      g.restore();
    });
  }

  /** near 0…1 brings the pointer closer. Returns true when a peg has passed the pointer. */
  draw(slices, {angle, speed = 0, near = 0, won = false, now}) {
    const {canvas, look, plain, face, dagger} = this, k = Math.min(devicePixelRatio, 2), {w, h, R, x, y} = this.place;
    if (!w || !h || !slices.length) return false;
    if (fit(canvas, k) || this.slices !== slices) { this.slices = slices; this.#stale = true; this.#painted = -1e9; }
    if (this.#stale && now - this.#painted > (speed ? 1500 : 250)) { this.#stale = false; this.#painted = now; this.#paint(slices, R, k); } // pictures come one by one: not a new disc for each
    const g = canvas.getContext('2d'), zoom = 1 + 0.1 * near * near * (3 - 2 * near), tip = x + R * 0.8, hub = R * HUB;
    const edge = under(slices, angle).id, peg = Math.floor(angle / TAU * PEGS), passed = this.#peg !== undefined && peg !== this.#peg && speed > 0;
    if (speed && edge !== this.#edge) this.#kick = 1; else if (passed) this.#kick = Math.max(this.#kick, 0.4); else this.#kick *= 0.88;
    this.#edge = edge; this.#peg = peg; const kick = this.#kick;
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.translate(tip, y); g.scale(zoom, zoom); g.translate(-tip, -y);
    g.save(); g.translate(x, y); g.rotate(angle); g.drawImage(this.disc, -R, -R, R * 2, R * 2); g.restore();
    g.save(); g.beginPath(); g.arc(x, y, hub * 1.09, 0, TAU); g.fillStyle = look.line; g.shadowColor = '#0009'; g.shadowBlur = R * 0.05; g.fill(); g.restore();
    g.save(); g.beginPath(); g.arc(x, y, hub, 0, TAU); g.clip(); g.fillStyle = '#1c232b'; g.fill();
    if (face?.naturalWidth) { const m = hub * 2 / Math.min(face.naturalWidth, face.naturalHeight); g.drawImage(face, x - face.naturalWidth * m / 2, y - face.naturalHeight * m / 2, face.naturalWidth * m, face.naturalHeight * m); }
    else if (!speed) { g.beginPath(); g.moveTo(x - hub * 0.25, y - hub * 0.4); g.lineTo(x + hub * 0.45, y); g.lineTo(x - hub * 0.25, y + hub * 0.4); g.closePath(); g.fillStyle = '#5fd0b4'; g.fill(); }
    g.restore();
    g.save(); g.translate(x + R * 1.09, y); g.rotate(-kick * 0.09); g.shadowColor = '#000a'; g.shadowBlur = R * 0.03; g.shadowOffsetY = R * 0.012;
    if (plain) { g.beginPath(); g.moveTo(-R * 0.33, 0); g.lineTo(-R * 0.1, -R * 0.06); g.arc(-R * 0.09, 0, R * 0.062, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fillStyle = '#5fd0b4'; g.fill(); }
    else if (dagger.naturalWidth) { const wide = R * 0.47, high = wide * dagger.naturalHeight / dagger.naturalWidth * (1 - 0.22 * Math.max(kick, won ? Math.abs(Math.sin(now / 260)) : 0.25 + 0.25 * Math.sin(now / 900))); g.drawImage(dagger, -wide * 0.62, -high / 2, wide, high); } // the wings beat
    g.restore();
    return passed;
  }
}

/** Butterflies, or paper for another look, leave the wheel at the win. Runs once and cleans up after itself. */
export function release(canvas, picture) {
  const {look, place: {R, x, y, w, h}} = picture, k = Math.min(devicePixelRatio, 2), g = canvas.getContext('2d'), start = performance.now(), images = look.flies?.map(n => Object.assign(new Image(), {src: `art/${n}.webp`}));
  fit(canvas, k);
  const flock = Array.from({length: 46}, (_, i) => { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.7, v = R * (0.35 + Math.random() * 0.75); return {x: x + R * (0.2 + Math.random() * 0.8), y: y + (Math.random() - 0.5) * R, vx: Math.cos(a) * v * 1.25, vy: Math.sin(a) * v, born: start + Math.random() * 700, size: R * (0.05 + Math.random() * 0.075), beat: 14 + Math.random() * 10, sway: Math.random() * 6, img: images?.[i % 6], color: look.colors[i % 8]}; });
  let frame, last = start;
  const step = t => {
    const dt = Math.min(0.05, (t - last) / 1000); last = t; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
    for (const f of flock) {
      const age = (t - f.born) / 1000; if (age < 0 || age > 7) continue;
      f.x += (f.vx + Math.sin(age * 2 + f.sway) * 60) * dt; f.y += (f.vy + Math.cos(age * 3 + f.sway) * 40) * dt;
      g.save(); g.globalAlpha = Math.max(0, Math.min(1, age * 4, 7 - age)); g.translate(f.x, f.y); g.rotate(Math.sin(age * 2 + f.sway) * 0.35 + f.vx / 1800); g.scale(0.35 + 0.65 * Math.abs(Math.cos(age * f.beat / 2)), 1);
      if (f.img) { if (f.img.naturalWidth) g.drawImage(f.img, -f.size, -f.size, f.size * 2, f.size * 2); } else { g.fillStyle = f.color; g.fillRect(-f.size * 0.3, -f.size * 0.2, f.size * 0.6, f.size * 0.4); }
      g.restore();
    }
    if (t - start < 8000) frame = requestAnimationFrame(step); else g.clearRect(0, 0, w, h);
  };
  frame = requestAnimationFrame(step);
  return () => { cancelAnimationFrame(frame); g.clearRect(0, 0, w, h); };
}
