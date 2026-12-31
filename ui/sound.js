// The click of the pegs and the gong are made here; the spinning top is a recording.
let ctx, out;
const audio = () => {
  if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); const soft = ctx.createDynamicsCompressor(); out.connect(soft).connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
};
export const setVolume = v => { audio(); out.gain.value = v * v; };

function note(freq, {at = 0, length = 0.3, gain = 0.2, type = 'triangle', cutoff = 4000} = {}) {
  const c = audio(), t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
  o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(300, t + length);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + length + 0.02);
}
export const click = (loud = 1) => note(1500, {length: 0.035, gain: 0.16 * loud, type: 'square', cutoff: 5200});
export function gong(deep = 1) {
  for (const [ratio, gain, length] of [[1, 0.5, 5], [1.48, 0.26, 4], [2.09, 0.2, 3.2], [2.56, 0.14, 2.4], [3.38, 0.1, 1.6], [4.72, 0.06, 0.9]]) note(98 * deep * ratio, {length, gain, type: 'sine', cutoff: 8000});
  note(60, {length: 0.4, gain: 0.5, type: 'sine'});
}

// The top of «Что? Где? Когда?»: «Дикая лошадь» by the dixieland of Albert Melkonov. A horse neighs, the band plays, and as the top slows down the trumpet comes in.
const TRUMPET = 27.64, END = 43.2, BARS = [2.6, 4.28, 5.96, 7.64, 9.3, 10.96, 12.62, 14.29, 15.97, 17.65, 19.33, 20.84, 22.46, 24.16, 25.88, TRUMPET]; // seconds; a jump from bar to bar keeps the beat
/** The parts [from, to] of the recording for a spin of so many seconds; the trumpet gets the last part of it. */
export function parts(seconds) {
  const solo = Math.min(END - TRUMPET - 1, seconds * 0.45), out = []; let from = 0, band = seconds - solo;
  while (band > TRUMPET - from) { out.push([from, TRUMPET]); band -= TRUMPET - from; from = BARS[0]; }
  const to = BARS.reduce((a, b) => Math.abs(b - from - band) < Math.abs(a - from - band) ? b : a);
  if (to > from) out.push([from, to]);
  return [...out, [TRUMPET, TRUMPET + seconds - out.reduce((sum, [a, b]) => sum + b - a, 0)]];
}
let record;
export const prepare = () => record ??= fetch('/audio/volchok.mp3').then(r => r.arrayBuffer()).then(b => audio().decodeAudioData(b)).catch(() => { record = null; });

function volchok(seconds, left) {
  const c = audio(), all = c.createGain(), begun = performance.now() - (seconds - left) * 1000, playing = []; let over = false; all.connect(out);
  prepare().then(buffer => {
    if (over || !buffer) return;
    const now = c.currentTime + 0.02; let at = now - (performance.now() - begun) / 1000;
    all.gain.setValueAtTime(1, now); all.gain.setValueAtTime(1, Math.max(now, at + seconds - 0.7)); all.gain.linearRampToValueAtTime(0, Math.max(now, at + seconds) + 0.05);
    for (const [from, to] of parts(seconds)) {
      const late = Math.max(0, now - at), length = to - from - late, start = Math.max(now, at); at += to - from;
      if (length <= 0) continue;
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = buffer; s.connect(g).connect(all);
      g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(1, start + 0.02); g.gain.setValueAtTime(1, start + length); g.gain.linearRampToValueAtTime(0, start + length + 0.02);
      s.start(start, from + late, length + 0.03); playing.push(s);
    }
  });
  return () => { over = true; all.gain.cancelScheduledValues(c.currentTime); all.gain.setTargetAtTime(0, c.currentTime, 0.06); for (const s of playing) s.stop(c.currentTime + 0.4); };
}

let sample;
/** A short spin to listen to; a second call stops it. ended() comes when it is over. */
export function listen(kind, file, ended) {
  if (sample || !kind) return sample?.();
  const all = {top: 12_000, file: 6000}[kind] ?? 4000, w = spinning(kind, file, all / 1000), start = performance.now(); let peg = 0;
  const t = setInterval(() => { const x = (performance.now() - start) / all, v = Math.max(0, 1 - x) ** 2; if (x >= 1) return sample(); w.turn(all * (1 - x)); if ((peg += v) > 2.5) { peg = 0; w.peg(); } }, 33);
  sample = () => { clearInterval(t); w.stop(); sample = null; ended?.(); };
}

/** kind: top | ticks | file | off, for a spin of so many seconds with so many left. Call turn(left ms) on every frame, then stop(). */
export function spinning(kind, file, seconds, left = seconds) {
  if (kind === 'off') return {turn() {}, stop() {}, peg() {}};
  audio();
  if (kind === 'top') return {turn() {}, peg() {}, stop: volchok(seconds, left)};
  let clicked = 0, music;
  if (kind === 'file' && file) { music = new Audio(`/sound?v=${file.v}`); music.loop = true; music.volume = 1; ctx.createMediaElementSource(music).connect(out); music.play().catch(() => {}); }
  return {
    peg() { // pegs faster than the ear can count would melt into a whistle
      const now = performance.now(); if (now - clicked < 55) return; clicked = now;
      click(kind === 'ticks' ? 1 : 0.35);
    },
    turn(left) { if (music) music.volume = Math.min(1, Math.max(0, left / 1500)); },
    stop() { music?.pause(); },
  };
}
