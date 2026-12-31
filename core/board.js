// What the streamer keeps on the screen beside the talk: goals that grow with donations, counters of something that repeats, a bingo, a line of text, and the words of the break scenes.
import {randomUUID} from './crypto.js';
const line = (t, most) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, most), whole = (n, most) => Math.min(most, Math.max(0, Math.round(Number(n)) || 0));
const SIZES = [3, 4, 5], PLACES = ['low', 'high', 'big'], NOTES = 12;
/** A line of text for the screen keeps his line breaks. */
const lines = t => String(t ?? '').split('\n').map(l => line(l, 160)).filter(Boolean).slice(0, 4).join('\n').slice(0, 160);

/** saved: what save() was given last time. into: the goal the donations go to. */
export function Board(saved, save) {
  const state = {goals: [], into: null, counters: [], bingo: {title: 'Бинго', size: 4, cells: [], marked: [], on: false}, notes: [], captions: {}, ...saved};
  let lost = null; // the last thing thrown away, one step back
  const find = (list, id) => list.find(x => x.id === id), done = () => save(state);
  const drop = (kind, id) => { const at = state[kind].findIndex(x => x.id === id); if (at < 0) return; lost = {kind, at, item: state[kind].splice(at, 1)[0], into: state.into}; if (state.into === id) state.into = state.goals.find(g => g.on)?.id ?? null; done(); };
  const alone = n => { for (const x of state.notes) if (x !== n && x.place === n.place) x.on = false; }; // one place holds one text
  const put = (x, {name, on}) => { if (line(name, 60)) x.name = line(name, 60); if (on !== undefined) x.on = Boolean(on); };
  return {
    view: () => structuredClone({...state, back: lost ? lost.item.name ?? lost.item.text : null}),
    /** For the page in OBS: only what is shown. */
    shown: base => ({base, goals: state.goals.filter(g => g.on).map(({id, name, sum, goal}) => ({id, name, sum, goal})), counters: state.counters.filter(c => c.on).map(({id, name, n}) => ({id, name, n})), bingo: state.bingo.on ? {title: state.bingo.title, size: state.bingo.size, cells: Array.from({length: state.bingo.size ** 2}, (_, i) => ({text: state.bingo.cells[i] ?? '', on: Boolean(state.bingo.marked[i])}))} : null, notes: state.notes.filter(n => n.on).map(({id, text, place}) => ({id, text, place})), captions: state.captions}),
    donated(value) { const g = find(state.goals, state.into); if (!g || !(value > 0)) return; g.sum = Math.round((g.sum + value) * 100) / 100; done(); },
    press() { const c = state.counters.find(c => c.on); if (c) { c.n++; done(); } },
    do: {
      goalAdd: ({name, goal, sum}) => { const g = {id: randomUUID(), name: line(name, 60) || 'Сбор', goal: whole(goal, 1e9) || 10_000, sum: whole(sum, 1e9), on: true}; state.goals.push(g); state.into ??= g.id; done(); },
      goalSet: ({id, name, on, goal, sum}) => { const g = find(state.goals, id); if (!g) return; put(g, {name, on}); if (Number(goal) > 0) g.goal = whole(goal, 1e9); if (sum !== undefined && Number(sum) >= 0) g.sum = whole(sum, 1e9); done(); },
      goalInto: ({id}) => { state.into = find(state.goals, id)?.id ?? null; done(); },
      goalDrop: ({id}) => drop('goals', id),
      counterAdd: ({name}) => { state.counters.push({id: randomUUID(), name: line(name, 60) || 'Счётчик', n: 0, on: true}); done(); },
      counterSet: ({id, name, on, n}) => { const c = find(state.counters, id); if (!c) return; put(c, {name, on}); if (n !== undefined && Number(n) >= 0) c.n = whole(n, 1e6); done(); },
      counterBump: ({id, by}) => { const c = find(state.counters, id); if (!c) return; c.n = whole(c.n + (by < 0 ? -1 : 1), 1e6); done(); },
      counterDrop: ({id}) => drop('counters', id),
      noteAdd: ({text, place}) => {
        if (!lines(text)) return; const n = {id: randomUUID(), text: lines(text), place: PLACES.includes(place) ? place : 'low', on: true};
        state.notes = state.notes.filter(x => x.text !== n.text); alone(n); state.notes.unshift(n); // the same words are not kept twice
        while (state.notes.length > NOTES) state.notes.splice(state.notes.findLastIndex(x => !x.on), 1);
        done();
      },
      noteSet: ({id, text, on, place}) => { const n = find(state.notes, id); if (!n) return; if (lines(text)) n.text = lines(text); if (PLACES.includes(place)) n.place = place; if (on !== undefined) n.on = Boolean(on); if (n.on) alone(n); done(); },
      noteDrop: ({id}) => drop('notes', id),
      /** The words of a break scene; empty ones bring back what the scene says by itself. */
      captionSet: ({scene, title, text}) => { if (!/^[a-z]+-[a-z]+$/.test(scene ?? '')) return; const c = {...state.captions[scene]}; if (title !== undefined) c.title = line(title, 40); if (text !== undefined) c.text = line(text, 90); for (const k of ['title', 'text']) if (!c[k]) delete c[k]; if (Object.keys(c).length) state.captions[scene] = c; else delete state.captions[scene]; done(); },
      bingoSet: ({title, size, cells, on}) => {
        const b = state.bingo; if (line(title, 40)) b.title = line(title, 40); if (on !== undefined) b.on = Boolean(on);
        if (SIZES.includes(size)) b.size = size; // the texts past the edge stay for a larger one
        if (Array.isArray(cells)) b.cells = cells.slice(0, 25).map(t => line(t, 60)); done();
      },
      bingoMark: ({at}) => { if (!(Number.isInteger(at) && at >= 0 && at < state.bingo.size ** 2)) return; state.bingo.marked[at] = !state.bingo.marked[at]; done(); },
      bingoClear: () => { state.bingo.marked = []; done(); },
      boardBack: () => { if (!lost) return; state[lost.kind].splice(lost.at, 0, lost.item); if (lost.kind === 'goals') state.into = lost.into; lost = null; done(); },
    },
  };
}
