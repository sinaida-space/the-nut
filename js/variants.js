import { say } from './words.js';
import { prelude as overture } from './prelude.js';
import { ask } from './tongue.js';
import { dream, AIRS, PALETTES } from './dream.js';
import { atlas } from './globe.js';
import { veil } from './veil.js';
import { sound } from './sound.js';
import { volumeControl } from './volume.js';
import { hertz } from './score.js';
import { capitals } from './capitals.js';
import { breath } from './breath.js';
import { create as papers } from './papers.js';
import { line, lens } from './camera.js';
import { eggs } from './eggs.js';
import { power, quiet, rest, choose } from './power.js';
import { garland } from './garland.js';
import { gate } from './gate.js';
import { phone, pocket, ball } from './phone.js';
import { plain, excursion } from './return.js';
const $ = (s, from = document) => from.querySelector(s), $$ = (s, from = document) => [...from.querySelectorAll(s)];
const make = (tag, props = {}, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el; };
const entries = $$('a[href]:not(.skip), button[data-deep]');

$$('.beat h2, .tree h3, #bill, .earth h2, dialog.lid h2').forEach((t) => capitals(t));
$$('.story-title').forEach((t) => capitals(t, true));
const root = document.documentElement, canvas = $('#film'), front = $('#veil');
// a phone reads the story as a plain page: no pinned scenes, nothing redrawn under the finger
let surface = power.phone ? null : dream(canvas), cloth = surface && veil(front), reveil = null;
const acts = $$('.act').map((el) => ({ el, id: el.id, name: el.dataset.film, base: +el.dataset.base, count: Math.min(+el.dataset.count, el.dataset.film === 'orbit' ? 120 : power.frames), full: +el.dataset.count, frames: [], asked: false, beats: $$('.beat', el), through: 0, eased: 0 }));
// every scene knows its place in the journey, the sheets of its title and where its subject stands
{ let seed = 0; for (const a of acts) { a.seed = seed; seed += Math.max(1, a.beats.length); a.sheets = a.beats.map((b) => $$('.l', b)); a.says = a.beats.map((b) => $('.say', b)); a.cams = a.beats.map((b) => (b.dataset.cam ? b.dataset.cam.split(',').map(Number) : [0, 0, 1])); a.calm = a.beats.map((b) => b.classList.contains('still')); } }
const tulle = { name: 'tulle', base: 0, count: 24, full: 24, frames: [], asked: false, through: 0, beats: [] };
const bill = $('#bill'), earthTitle = $('.earth h2'), stage = $('.earth'), foot = $('.atlas');
const theatre = acts.find((a) => a.name === 'stage'), memory = acts.find((a) => a.id === 'memory'), change = acts.find((a) => a.name === 'change'), waltz = acts.find((a) => a.name === 'waltz'), versions = acts.find((a) => a.id === 'versions');
// where the globe is on screen (x, y, radius in screen heights), and which way it faces
const globe = { on: false, through: 0, turn: [0.3, 0.35], want: null, spin: 1, close: 1, stir: 0.6, whirl: 0, mark: null, lit: 0 };
const curtain = { entered: false, since: 0, open: 0, part: 0, was: 0, born: 0 };
let named = -1e9;
const planet = { el: stage, name: 'earth', count: 0, base: 0, frames: [], through: 0 };
const scenes = [...acts.filter((a) => a.id !== 'invitation'), planet, ...acts.filter((a) => a.id === 'invitation')].map((a) => Object.assign(a, { after: a.el.previousElementSibling?.matches('.act, .earth') ?? false }));
const story = acts.find((a) => a.id === 'story');
// Where a chapter is in its own scenes: 0 at the first, 1 at the second. Some of them stop between two titles, when the picture speaks.
const MARKS = {
  chest: [[0, 0], [0.4, 0.15], [0.62, 0.5], [1, 0.5]],
  memory: [[0, 0], [0.3, 1], [0.46, 1.17], [0.55, 1.5], [0.64, 1.85], [0.78, 2.15], [0.84, 2.5], [1, 2.5]],
  papers: [[0, 0], [0.17, 0.16], [0.27, 0.5], [0.6, 0.5], [0.69, 0.85], [0.8, 1.15], [0.91, 1.85], [1, 2]],
};
const place = (act, t) => {
  const m = MARKS[act.id] ?? MARKS[act.name]; if (!m) return t * Math.max(0, act.beats.length - 1);
  const i = Math.max(1, m.findIndex(([x]) => x >= t)), [a, p] = m[i - 1], [b, q] = m[i]; return p + (q - p) * clamp((t - a) / (b - a));
};
const lamps = garland(); document.querySelector('header').after(lamps.nav);
// Which part of the menu a moment belongs to: the part where its note lives. A scene without a note takes the part of its chapter.
const HOME = { prologue: 'heroes', story: 'heroes', toy: 'heroes', tale: 'heroes', order: 'backstage', memory: 'music', stage: 'backstage', waltz: 'music', adagio: 'music', papers: 'backstage', travel: 'around', school: 'dance', cities: 'around', change: 'stagings', versions: 'stagings', atlas: 'stagings' };
const partOf = (id) => $(`#d-contents a.note[href="#${id}"]`), partNamed = (k) => { const el = $(`#d-contents [data-part="${k}"], #d-contents [data-group="${k}"]`); return el && (el.matches('details') ? $('summary', el) : $('h3', el)); };
const shelves = new Map();
function shelfNow() {
  if (globe.on) return partNamed('stagings');
  let beat = active.beats[Math.round(place(active, active.through))];
  if ((power.phone || root.classList.contains('flat')) && active.beats.length) {
    const seen = power.phone ? active.beats.filter((b) => !b.classList.contains('away')) : [];
    const far = (e) => { const r = e.getBoundingClientRect(); return Math.max(0, r.top - innerHeight / 2, innerHeight / 2 - r.bottom); };
    beat = seen.length === 1 ? seen[0] : active.beats.reduce((a, b) => far(b) < far(a) ? b : a);
  }
  const key = beat ?? active.el; if (!shelves.has(key)) shelves.set(key, (beat && $('[data-deep]', beat) && partOf($('[data-deep]', beat).dataset.deep)) || partNamed(HOME[active.id] ?? 'story')); return shelves.get(key);
}
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// The light of every scene, thinned with white: a word is lit by what stands next to it.
const TONES = { chest: [1, 0.86, 0.72], 'chest-2': [1, 0.86, 0.72], 'chest-3': [1, 0.86, 0.72], adagio: [1, 0.88, 0.86], prologue: [0.94, 0.95, 1], story: [0.98, 0.88, 0.80], toy: [1, 0.88, 0.78], tale: [1, 0.87, 0.92], order: [0.84, 0.92, 1], memory: [1, 0.87, 0.74], stage: [1, 0.85, 0.79], waltz: [0.88, 0.94, 1], papers: [0.84, 0.92, 1], travel: [0.84, 0.92, 1], school: [1, 0.87, 0.92], cities: [1, 0.84, 0.79], change: [1, 0.86, 0.84], versions: [0.99, 0.89, 0.86], planet: [0.89, 0.94, 1], invitation: [1, 0.86, 0.79] };
// Three ways to set a title: snow on its shoulders, a thin line of light, a dusted poster. The number is the depth of the snow.
const LETTERS = { snow: 0.55, light: 0, poster: 0.12 }, letters = new URLSearchParams(location.search).get('letters') in LETTERS ? new URLSearchParams(location.search).get('letters') : 'light';
root.dataset.letters = letters;
const shade = $('#shade');
let open = null, lid = null, deep = 0, words = [], passing = null, hush = 1;
let looked = 0, hand = [0, 0], ease = [0, 0], at = 0, active = acts[0], running = false;
const hall = sound({ first: 'overture', stay: true }); hall.style('record');
// a scene calls its own music when the reader has stayed with it for a moment
// the film each part is shot on: velvet and lamplight, neon and rain, fog, a slide from home
const STOCK = { prologue: 'fog', chest: 'velvet', 'chest-2': 'velvet', 'chest-3': 'velvet', adagio: 'velvet', story: 'velvet', toy: 'home', tale: 'neon', order: 'fog', memory: 'velvet', stage: 'velvet', waltz: 'neon', papers: 'fog', travel: 'fog', school: 'home', cities: 'neon', change: 'velvet', money: 'fog', versions: 'home', atlas: 'fog', invitation: 'home' };
const MUSIC = { story: 'overture', toy: 'fairy', tale: 'flutes', memory: 'coffee', stage: 'march', waltz: 'flowers', lullaby: 'coffee', papers: 'coffee', travel: 'march', school: 'flutes', cities: 'fairy', change: 'coffee', versions: 'flowers', atlas: 'fairy', invitation: 'flowers' };
let heard = null, since = 0;

// Frames arrive coarse to fine, so the first scroll already has something to show.
async function load(act) {
  if (act.asked || !act.count) return;
  if (act.name !== 'orbit') act.count = Math.min(act.full, power.frames);
  act.asked = true; const turn = act.turn = (act.turn ?? 0) + 1, frames = act.frames, step = act.count > 1 ? ((act.full ?? act.count) - 1) / (act.count - 1) : 1;
  const order = [];
  for (const step of [16, 8, 4, 2, 1]) for (let i = 0; i < act.count; i += step) if (!order.includes(i)) order.push(i);
  if (!order.includes(act.count - 1)) order.splice(1, 0, act.count - 1);
  if (act.name === 'orbit' && power.width) order.splice(0, order.length, ...order.filter((i) => i % 3 === 0)); // a third of the way round the tree is enough for a small screen
  const small = power.width ? { resizeWidth: power.width, resizeQuality: 'medium' } : {};
  const next = async () => {
    for (let i; act.turn === turn && act.asked && (i = order.shift()) !== undefined;) {
      try {
        const r = await fetch(`media/${act.name}/${String(Math.round(i * step) + act.base).padStart(3, '0')}.webp`);
        if (!r.ok) continue;
        const picture = await createImageBitmap(await r.blob(), small);
        if (act.turn === turn && act.asked) frames[i] = picture; else picture.close(); // the reader has moved on
      } catch { /* a missing frame is covered by its neighbour */ }
      redraw();
    }
  };
  await Promise.all(power.light ? [next(), next()] : [next(), next(), next(), next()]);
}
// a scene that is far behind or far ahead gives its memory back
function leave(act) { if (!act.asked || !act.count) return; act.asked = false; for (const f of act.frames) f?.close(); act.frames = []; }
// the room and the forest are three pictures, kept for the case the graphics card forgets them
const forest = [];
async function plant() {
  if (forest.length || !surface) return;
  forest.push(null, null, null);
  await Promise.all(['room', 'forest', 'depth'].map(async (name, i) => {
    try { forest[i] = await createImageBitmap(await (await fetch(`media/stage/${name}.webp`)).blob(), { colorSpaceConversion: 'none' }); surface.plant(i, forest[i]); } catch { /* the words are there without the picture */ }
    redraw();
  }));
}
const nearest = (act, i) => {
  for (let d = 0; d < act.count; d++) { if (act.frames[i - d]) return act.frames[i - d]; if (act.frames[i + d]) return act.frames[i + d]; }
  return null;
};

function read(now = performance.now()) {
  const glide = 1 - Math.exp(-Math.min(0.2, Math.max(0, now - looked) / 1000) * 7); looked = now;
  const W = innerWidth, H = innerHeight, mid = H / 2, box = (el) => el.getBoundingClientRect();
  const boxes = new Map(scenes.map((a) => [a, box(a.el)])), s = boxes.get(planet), end = box(foot);
  if (open && surface && curtain.entered) { tulle.through = clamp(open.scrollTop / Math.max(1, open.scrollHeight - open.clientHeight)); load(tulle); }
  words = [];
  // the window freezes over at the very end
  const far = Math.max(0, end.top - mid, mid - end.bottom) / H;
  const between = smooth(0.05, 0.47, far);
  curtain.part = open ? 1 : Math.min(between, curtain.open);
  // where one scene follows another directly, the eye goes through a snow crystal
  passing = null;
  if (!open) for (let i = 1; i < scenes.length; i++) {
    const top = boxes.get(scenes[i]).top;
    if (scenes[i].after && top < H * 1.12 && top > -H * 0.12) passing = { from: scenes[i - 1], to: scenes[i], t: smooth(0, 1, (H * 1.12 - top) / (H * 1.24)) };
  }
  // words leave before the crystal opens and return when the eye has arrived
  const away = passing && !quiet.matches ? passing.t : 0;
  const clear = quiet.matches ? 1 : smooth(0.55, 1, between) * Math.max(1 - smooth(0.02, 0.22, away), smooth(0.80, 0.98, away));
  for (const act of acts) {
    const r = boxes.get(act);
    if (r.top <= mid && r.bottom > mid) active = act;
    const n = act.beats.length;
    act.through = clamp(-r.top / Math.max(1, r.height - H));
    if (!surface) continue;
    if (curtain.entered) {
      // the first picture can arrive while the prologue is being read
      if (r.top < H * (act === story ? 7.5 : 2.5) && r.bottom > -H) { load(act); if (act.name === 'stage') plant(); }
      else if (r.top > H * 5 || r.bottom < -H * 3) leave(act);
      if (r.top < H * 2 && r.bottom > -H) build(act);
    }
    act.eased = quiet.matches || Math.abs(act.through - act.eased) > 0.5 ? act.through : act.eased + (act.through - act.eased) * glide;
    const here = r.top <= mid && r.bottom > mid;
    const spot = place(act, act.eased);
    act.beats.forEach((b, i) => {
      // the first words are there on arrival and the last ones stay to the end
      const off = spot - i, near = Math.abs(off), first = act === story && !i, still = quiet.matches;
      if (act.sheets[i].length) {
        // between two chapters the eye goes through a crystal: the last words fly past it, the next ones wait on the other side
        const gone = !still && passing ? (passing.from === act ? smooth(0.02, 0.34, passing.t) : passing.to === act ? -(1 - smooth(0.72, 1, passing.t)) : 0) : 0;
        const at = clamp(Math.abs(off) * 2) * 0.5 * Math.sign(off), go = Math.abs(gone) * 0.5 > Math.abs(at) ? gone * 0.5 : at;
        const live = here && near <= 0.5;
        const flat = live ? line('flat', go, 1, act.seed + i, W, H, [0, 0], still || act.calm[i] || !!b.dataset.sense) : null;
        b.style.opacity = flat ? flat.alpha.toFixed(2) : 0; b.classList.toggle('away', !flat || flat.alpha < 0.2);
        if (!live) return;
        const k = clamp((Math.abs(go) - 0.19) / 0.31), small = W < 761;
        act.says[i].style.transform = still || !k ? '' : `translate3d(${(flat.x * 0.4).toFixed(1)}px,${(flat.y * 0.4).toFixed(1)}px,0) scale(${Math.max(small ? 0.7 : 0.2, Math.min(small ? 1.3 : 3, 0.86 * W / Math.max(60, 0.86 * W - flat.z))).toFixed(3)})`;
        act.sheets[i].forEach((el, j) => { const pose = line(el.dataset.plane, go, j, act.seed + i, W, H, ease, still || act.calm[i], b.dataset.sense); if (pose.alpha > 0.005) words.push({ el, settle: 1, wear: 0, alpha: pose.alpha * (still ? clear : 1), pose }); });
        return;
      }
      const seen = here ? clamp((0.5 - near) * 6) : 0, shown = seen * (first ? 1 : clear);
      b.style.opacity = shown.toFixed(2);
      b.classList.toggle('away', shown < 0.2);
      if (near > 0.5 || !here) return;
      const born = first ? clamp((now - curtain.born) / 2600) : 1;
      words.push({ el: b.firstElementChild, settle: still ? 1 : Math.min(born, smooth(-0.5, -0.2, off)), wear: still ? 0 : smooth(0.2, 0.5, off), alpha: still ? seen : first ? 1 : clear });
    });
  }
  globe.on = s.top <= mid && s.bottom > mid;
  if (!surface) return; // without the pictures the page is a plain text, and nothing is hidden
  globe.through = clamp((H * 0.5 - s.top) / Math.max(1, s.height - H * 0.5));
  const g = globe.through, shown = smooth(0.66, 0.8, g);
  stage.style.setProperty('--panel', (shown * clear).toFixed(3)); stage.classList.toggle('ready', shown > 0.5);
  stage.style.setProperty('--head', (smooth(0.12, 0.26, g) * (1 - smooth(0.46, 0.6, g))).toFixed(3));
  if (globe.on) {
    const still = quiet.matches;
    words.push({ el: earthTitle, settle: still ? 1 : smooth(0.10, 0.28, g), wear: still ? 0 : smooth(0.44, 0.62, g), alpha: still ? smooth(0.12, 0.26, g) * (1 - smooth(0.46, 0.6, g)) : 1 });
    const name = $('#country h3');
    if (name) words.push({ el: name, settle: still ? 1 : Math.min(clamp((now - named) / 1500), smooth(0.64, 0.84, g)), wear: 0, alpha: still ? shown : clear });
  }
  // the tree of versions: its title first, then the ornament that faces the reader
  const v = versions.through, calm = quiet.matches, whole = active === versions && !globe.on ? 1 : 0;
  const ready = whole * (calm ? 1 : smooth(0.34, 0.42, v)) * clear;
  versions.el.classList.toggle('ready', ready > 0.5); versions.el.style.setProperty('--ready', ready.toFixed(3));
  const billAlpha = whole && !calm && v < 0.33 ? clear : 0;
  bill.style.setProperty('--bill', billAlpha.toFixed(3)); // the HTML title takes over if the veil goes away
  if (whole && !calm) words.push({ el: bill, settle: smooth(0, 0.12, v), wear: smooth(0.22, 0.32, v), alpha: billAlpha });
  const near = Math.round(tour.at), off = Math.abs(tour.at - near), one = ((near % 10) + 10) % 10;
  ornaments.forEach((li, i) => { li.style.opacity = i === one ? (ready * (1 - smooth(0.12, 0.34, off))).toFixed(3) : 0; li.classList.toggle('away', i !== one); });
  if (ready > 0.01) words.push({ el: $('h3', ornaments[one]), settle: 1 - smooth(0.05, 0.4, off), wear: 0, alpha: ready * (1 - smooth(0.16, 0.36, off)) });
  // the things of paper and velvet that belong to one scene
  cover = 0; drawProp = null;
  for (const [id, el] of props) { const a = acts.find((x) => x.id === id), on = a === active && !open && !globe.on, set = sets[id]; el.hidden = !on || (set && !set.draw); if (on && set) { const seen = set.seen(a.through) * clear; el.hidden = !set.draw || (!calm && seen < 0.004); el.style.opacity = calm ? 1 : seen.toFixed(3); if (!el.hidden) { cover = seen; drawProp = () => set.draw(calm ? set.calm : set.at(a.eased), calm ? 3 : now / 1000, W / H); } } else if (on) { el.style.opacity = clear.toFixed(3); el.style.setProperty('--t', calm ? 0.5 : a.through.toFixed(4)); if (id === 'cities') { if (calm) el.hidden ||= a.through < 0.42 || a.through > 0.86; seat(calm ? 1 : smooth(0.38, 0.54, a.through)); if (!calm) el.style.opacity = (clear * (1 - smooth(0.84, 0.94, a.through))).toFixed(3); } } }
  const page = H * 0.1;
  root.classList.toggle('reading', end.top < -H * 0.3 + page && end.bottom > page);
  const m = clamp(memory.through / 0.6);
  // the losses are nearly silent; the sound returns with the new instrument between them
  hush = active === memory && !globe.on && !open ? 0.1 + 0.9 * smooth(0.22, 0.44, m) * (1 - smooth(0.62, 0.84, m)) : 1;
}

// The tree is turned sideways: by hand, by a wheel moved sideways, by the arrow keys or by the two words below it.
const ornaments = $$('.tree li'), tour = { at: 0, to: 0 }, spin = $('#spin'), told = $('.round span');
const props = [['memory', $('.garden')], ['papers', $('.fall')], ['cities', $('.house')]];
// The frozen window with Evgenia's flower and the stage where the papers fall. Each is built when its chapter comes near.
const sets = {
  memory: { el: $('.garden'), make: (c) => breath(c, { density: 1, still: quiet.matches }), at: (t) => clamp((t - 0.58) / 0.42) * 0.86, seen: (t) => smooth(0.57, 0.63, t), calm: 0.17 },
  papers: { el: $('.fall'), make: (c) => papers(c, { density: 1, still: quiet.matches }), at: (t) => clamp(t / 0.66), seen: (t) => 1 - smooth(0.62, 0.7, t), calm: 0.62 },
};
let cover = 0, drawProp = null;
function build(act) {
  const s = sets[act.id]; if (!s || s.asked) return; s.asked = true;
  Promise.resolve().then(() => s.make(s.el.firstElementChild)).then((draw) => { s.draw = draw; draw?.ready?.then(redraw); redraw(); }).catch(() => { s.el.remove(); });
}
{
  let hold = null;
  const settle = () => { tour.to = Math.round(tour.to); told.textContent = `${((tour.to % 10) + 10) % 10 + 1} of 10`; redraw(); };
  spin.addEventListener('pointerdown', (e) => { hold = [e.clientX, tour.to]; spin.setPointerCapture(e.pointerId); });
  spin.addEventListener('pointermove', (e) => { if (hold) { tour.to = hold[1] - (e.clientX - hold[0]) / Math.max(260, innerWidth * 0.34); redraw(); } });
  spin.addEventListener('pointerup', (e) => { if (!hold) return; const far = (e.clientX - hold[0]) / innerWidth; if (Math.abs(far) > 0.05 && Math.round(tour.to) === hold[1]) tour.to = hold[1] - Math.sign(far); hold = null; settle(); });
  spin.addEventListener('pointercancel', () => { hold = null; settle(); });
  let quietly = 0;
  versions.el.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); tour.to += e.deltaX / 420; clearTimeout(quietly); quietly = setTimeout(settle, 180); redraw(); }, { passive: false });
  for (const b of $$('.round button')) b.addEventListener('click', () => { tour.to = Math.round(tour.to) + +b.dataset.turn; settle(); });
  addEventListener('keydown', (e) => { if (open || lid || !versions.el.classList.contains('ready') || !/^Arrow(Left|Right)$/.test(e.key) || e.target.matches?.('select')) return; e.preventDefault(); tour.to = Math.round(tour.to) + (e.key === 'ArrowRight' ? 1 : -1); settle(); });
}
// A hundred candles in the shape of a tree: 1, 3, 5 and so on up to 19. Forty-five of them take fire.
const seat = (() => {
  const house = $('.house > div'), candles = [];
  for (let row = 0; row < 10; row++) for (let i = 0, n = 2 * row + 1; i < n; i++) {
    const el = document.createElement('i'), a = i - row;
    el.style.cssText = `left:${50 + a * 4.7}%;top:${5 + row * 9.3 + 0.055 * a * a}%;--w:${((row * 7 + i * 13) % 10) / 10}`;
    house.append(el); candles.push([el, Math.abs(Math.sin(row * 7.3 + i * 12.9) * 43758.5) % 1]);
  }
  const order = candles.sort((a, b) => a[1] - b[1]).map(([el]) => el);
  let full = -1;
  return (part) => { const n = Math.round(45 * part); if (n !== full) { full = n; order.forEach((el, i) => el.classList.toggle('lit', i < n)); } };
})();

// a story that was followed to its last chapter keeps a mark on the chest
const heardOf = (() => { try { return new Set(JSON.parse(sessionStorage.getItem('the-nut-lamps')) ?? []); } catch { return new Set(); } })();
function known(id) { if (curtain.entered) heardOf.add(id); for (const a of $$('.ways a')) a.classList.toggle('known', heardOf.has(a.dataset.last)); }

let tune = null, past = null, last = 0, lastScroll = 0, speed = 0;
function paint(now = last) {
  // the same easing on a slow machine and on a fast one
  const dt = Math.min(0.2, Math.max(0, now - last) / 1000), step = (k) => (quiet.matches ? 1 : 1 - Math.exp(-dt * k));
  last = now;
  if (document.hidden) return;
  if (curtain.entered && curtain.open < 1) curtain.open = quiet.matches ? 1 : smooth(0, 1, (now - curtain.since) / 4200);
  const cord = dt ? Math.abs(curtain.part - curtain.was) / dt : 0;
  curtain.was = curtain.part;
  const y = scrollY + (open?.scrollTop ?? 0);
  speed += ((dt ? Math.abs(y - lastScroll) / innerHeight / dt : 0) - speed) * step(3); lastScroll = y;
  const where = globe.on ? 'atlas' : active.id;
  if (curtain.entered) lamps.at(where, globe.on ? 0 : place(active, active.through) / Math.max(1, active.beats.length - 1));
  if (curtain.entered) lamps.tell($('summary', shelfNow().closest('details')).firstChild.textContent.trim());
  if (where !== heard) known(where);
  heard = where;
  const part = active === waltz && Math.round(place(active, active.through)) === 2 ? 'lullaby' : where;
  if (part !== tune) { tune = part; since = now; } else if (since && !lid && now - since > 1800) { since = 0; if (MUSIC[part]) hall.choose(MUSIC[part]); }
  // the music stands where the words are: it goes aside with them, sinks with them and turns with the tree
  const lead = words.find((w) => w.pose), side = lead ? clamp((lead.pose.x / innerWidth + 1) / 2) * 2 - 1 : 0, rise = lead ? clamp((1 - lead.pose.y / innerHeight) / 2) * 2 - 1 : 0;
  hall.follow(speed, cord, curtain.entered ? curtain.part * hush : 0.45, open || lid ? 1 : 0, quiet.matches ? null : versions === active ? tour.at * 0.628 : 0.55 * Math.sin(at * 6.3) + ease[0] * 0.3, [side, rise]);
  if (!surface) return;
  drawProp?.(); drawProp = null;
  // while something is read against the window, the lamps go down
  const dim = 1 - 0.62 * smooth(1, 0.35, foot.getBoundingClientRect().top / innerHeight);
  // before the door is opened the page shows nothing of its scenes
  if (!curtain.entered) words = [];
  // the shade under the words and their colour both belong to the scene
  root.classList.toggle('tall', curtain.entered !== false && !root.classList.contains('waiting') && !open && (innerWidth < innerHeight ? ['tale', 'cities', 'school'] : ['cities']).includes(active?.id) && !globe.on);
  shade.style.opacity = open || !words.length ? 0 : Math.max(...words.map((w) => (w.pose ? (innerWidth < 761 ? 0.8 * w.alpha : 0) : w.el.tagName === 'H1' ? 0.25 : w.alpha * w.settle * (1 - w.wear)))).toFixed(3);
  const light = TONES[globe.on ? 'planet' : active.id] ?? TONES.story;
  cloth?.draw({ tone: light, drift: LETTERS[letters], part: open ? 1 : curtain.part, words: open ? [] : words, time: quiet.matches ? 4 : now / 1000, dim, lamp: quiet.matches ? [0.2, 0.1] : [ease[0] * 0.5 + 0.16 * Math.sin(now / 5200), ease[1] * 0.4 + 0.12 * Math.sin(now / 3900 + 1)] });
  const act = open ? tulle : passing ? passing.from : globe.on ? planet : active;
  if (past !== act) { at = act.through; past = act; }
  at += (act.through - at) * step(9);
  tour.at += (tour.to - tour.at) * step(4.2);
  ease = ease.map((v, i) => v + (hand[i] - v) * step(3));
  deep += ((open ? 1 : 0) - deep) * step(5);
  const solemn = act === memory || passing?.to === memory;
  // nothing of the scene can be seen through a frozen window
  if (cloth && curtain.part <= 0 && !open) return;
  const look = surface.look, time = quiet.matches ? 4 : now / 1000;
  Object.assign(look, shot(act, at, now, dt, step), { hand: quiet.matches ? [0, 0] : ease, scroll: quiet.matches ? 0 : y / innerHeight });
  look.snow = (solemn ? 0.35 : 1) - (solemn ? 0 : 0.55) * Math.max(deep, globe.on ? smooth(0.5, 0.8, globe.through) : 0);
  const to = passing && { picture: still(passing.to, passing.to.through, now), look: shot(passing.to, passing.to.through, now, dt, step) };
  // behind a full picture nothing else has to be drawn
  if (cover > 0.996 && !passing) return;
  surface.film.load(STOCK[(passing && passing.t > 0.5 ? passing.to : act).id] ?? 'home');
  surface.draw(still(act, at, now), time, to, passing?.t ?? 0, quiet.matches);
}
// the frame of a scene, with its neighbour and the way between them
const still = (act, t, now) => {
  if (!act.count) return null;
  if (act === versions) { const f = ((tour.at * 12) % 120 + 120) % 120, i = Math.floor(f); const g = power.width ? 3 : 1, j = Math.floor(f / g) * g; return [nearest(act, j), nearest(act, (j + g) % 120), (f - j) / g]; }
  if (act === story) t = smooth(0.55, 1, t); // the great nut stays shut while its story is told
  if (act === memory) t = clamp(t / 0.6);
  if (act.name === 'chest') t = smooth(0.34, 1, t); // the eye goes into the leather once the words have left
  if (act.id === 'toy') t = 1 - pose(t);
  const f = clamp(t + (act === tulle && !quiet.matches ? 0.06 * Math.sin(now / 2600) : 0)) * (act.count - 1), i = Math.floor(f), a = nearest(act, i);
  return [a, nearest(act, Math.min(act.count - 1, i + 1)), f - i];
};
// The toy waits at each of its three poses: the bandaged jaw, the face, the profile that turns away.
const pose = (t) => { const x = clamp(t) * 2, i = Math.min(1, Math.floor(x)); return (i + smooth(0.16, 0.84, x - i)) / 2; };
// words keep the left third of a wide screen, so the picture steps to the right
const ASIDE = { story: 0.19, tale: 0.21, memory: 0.17, school: 0.21, cities: 0.17 };
// how a scene is shown at a moment of its own time
function shot(act, t, now, dt, step) {
  const wide = canvas.clientWidth / canvas.clientHeight, calm = quiet.matches, ice = ['frost', 'candles', 'orbit', 'toy'].includes(act.name), cloth = act.name === 'tulle';
  const look = { fog: 0, own: ice ? 1 : 0, drift: t, ball: null, stage: null, ribbon: act === change ? 1 : 0, tint: PALETTES[act === change ? 'satin' : 'tulle'], aside: act === tulle ? 0.25 : act.id === 'toy' ? 0.2 - 0.12 * pose(t) : (ASIDE[act.id] ?? 0) * (act === story ? smooth(0.05, 0.22, t) : 1), pan: act === versions ? 0.17 : 0, soft: act === tulle ? 1 : act === versions ? -0.3 : act.id === 'toy' ? 0.1 : 0.5 };
  look.air = act === waltz ? AIRS.waltz.map((v, i) => v + (AIRS.bloom[i] - v) * smooth(0.46, 0.64, t)) : AIRS[['orbit', 'toy'].includes(act.name) ? 'candles' : act.name] ?? AIRS.frost;
  // each thing starts far away and ends too close
  look.zoom = (cloth ? 0.88 + (act === tulle ? 0 : 0.2 * t) : act === versions ? 1.06 : calm ? 1 : act === story ? 0.74 + 0.4 * t : act === waltz ? 1.1 : act.id === 'toy' ? 1.02 : ice ? 1.12 : 0.84 + 0.55 * t);
  // the words and the picture share one camera
  if (act.cams?.length > 1) { const [x, y, z] = lens(calm ? [act.cams[Math.min(act.cams.length - 1, Math.max(0, Math.round(place(act, t)) || 0))]] : act.cams, calm ? 0 : place(act, act.eased), act.seed); look.aside = x; look.lift = y; look.zoom = z * (act === story ? 0.9 : 1); look.dolly = Math.max(-0.06, z - 1.02); look.track = x * 0.4; }
  if (wide < 1 && innerWidth > 760 && ['tale', 'school', 'cities'].includes(act.id)) look.zoom *= 0.72; // an upright tablet keeps the words clear of the light
  if (act.name === 'chest') Object.assign(look, { aside: 0, lift: 0, zoom: 1, soft: -0.3, own: 1 });
  // without a mouse the lamp wanders by itself
  if (act.name === 'stage') look.stage = [act === theatre ? t : 0.8 * (1 - smooth(0.25, 0.8, t)), ...(calm ? [0, 0] : touched ? ease : [0.55 * Math.sin(now / 3100), 0.25 * Math.sin(now / 2300)])];
  if (act === planet) {
    const g = calm ? 1 : globe.through, up = smooth(0, 0.4, g), back = smooth(0.42, 0.74, g), tall = wide < 0.9;
    const near = [0, -1.95 + 0.62 * up, 1.5], rest = tall ? [0, 0.215, 0.405 * wide] : [0.17 * wide, 0.02, 0.385];
    globe.close += ((globe.want ? 1.05 : 1) - globe.close) * step(3);
    look.ball = near.map((v, i) => v + (rest[i] * (i === 2 ? globe.close : 1) - v) * back);
    if (globe.want) globe.turn = globe.turn.map((v, i) => v + (globe.want[i] - v) * step(4.5));
    else if (!calm) globe.turn[0] -= 0.066 * dt * globe.spin;
    look.turn = globe.turn;
    globe.stir += ((globe.want && now - globe.lit < 900 ? 0.8 : 0.08) - globe.stir) * step(globe.want && now - globe.lit < 900 ? 3 : 0.5); globe.whirl += calm ? 0 : globe.stir * dt * 0.9;
    look.stir = calm ? [0, 0] : [globe.whirl, globe.stir]; look.mark = globe.mark ? [...globe.mark, back * smooth(0, 700, now - globe.lit)] : [0, 0, 1, 0];
  }
  return look;
}
// Three slow seconds in a row, and the picture gets lighter, once.
let mark = 0, count = 0, slow = 0, eased = 0, before = 0, warm = 0;
function pace(now) {
  // a covered window gets one frame a second from the browser; that says nothing about the machine
  const gap = now - before; before = now;
  if (gap > 900) { mark = now; count = slow = 0; return; }
  count++;
  if (now - mark < 1000) return;
  if (warm < 2) { warm++; mark = now; count = 0; return; } // the first two seconds belong to loading
  const fps = count * 1000 / (now - mark);
  slow = mark && now - mark < 2000 && fps < 28 ? slow + 1 : 0;
  mark = now; count = 0;
  if (slow < 3) return;
  slow = 0; eased++;
  if (eased < 3) { power.light = true; surface.ease(); cloth?.ease(); } else if (fps < 20) rest(); // fewer pixels twice, and then stillness
}
let turn = 0;
function loop(now) { turn = 0; if (!running) return; pace(now); if (!running || turn) return; read(now); paint(now); turn = requestAnimationFrame(loop); }
function run() {
  if (turn) { cancelAnimationFrame(turn); turn = 0; }
  cancelAnimationFrame(turn); turn = 0;
  running = !!surface && !quiet.matches && !document.hidden && !root.classList.contains('waiting'); // under the first screen nothing is drawn
  if (running) turn = requestAnimationFrame(loop); else { read(); paint(); }
}
if (surface && power.light) { surface.ease(); cloth?.ease(); eased = 1; }
else if (surface && power.phone) surface.ease(); // a phone starts with a lighter picture, the letters stay sharp
if (surface && cloth) root.classList.add('typed');
if (!surface) root.classList.add('flat');
// without motion the page is drawn once per change, in step with the screen, and once more when it has settled
let asked = 0, settled = 0;
function redraw() {
  if (running) return;
  asked ||= requestAnimationFrame(() => { asked = 0; read(); paint(); });
  clearTimeout(settled); settled = setTimeout(() => requestAnimationFrame(() => { if (!running) { read(); paint(); } }), 160);
}
addEventListener('scroll', redraw, { passive: true });
new ResizeObserver(() => { surface?.fit(); cloth?.fit(); read(); paint(); }).observe(canvas);
document.fonts?.ready.then(() => { cloth?.forget(); read(); paint(); });
// an upright tablet has room to spare: every line grows until it meets the edge
function stretch() {
  const W = innerWidth, tall = W > 760 && W <= innerHeight, low = W > 760 && innerHeight <= 520;
  for (const beat of $$('.beat.set')) {
    const say = $('.say', beat), lines = $$('.l', beat); if (!say) continue;
    say.style.removeProperty('--room'); for (const el of lines) { el.style.removeProperty('--g'); el.style.marginInline = ''; }
    if (low) continue; // a phone on its side has its own two columns
    if (!tall) { // a line on the floor steps aside for a text that stands beside it
      if (W > 760) for (const el of lines) if (el.dataset.plane === 'floor') { const l = (W - el.offsetWidth * 1.12) / 2, r = say.offsetLeft + say.offsetWidth; if (say.offsetLeft < W * 0.3 && r > l && say.offsetTop < el.offsetTop + el.offsetHeight && el.offsetTop < say.offsetTop + say.offsetHeight) el.style.marginInline = `${Math.round(r + el.offsetWidth * 0.08)}px auto`; }
      continue;
    }
    // nothing may grow into its neighbour on the same height
    const box = (el, k) => ({ el, x: el.dataset.plane === 'floor' ? W * 0.045 : el.offsetLeft, y: el.offsetTop, w: Math.max(1, el.offsetWidth), h: el.offsetHeight * k }), all = [box(say, 1), ...lines.map((el) => box(el, 1.35))];
    const free = (a) => Math.min(W * 0.955, ...all.filter((b) => b !== a && b.x > a.x + 4 && b.y < a.y + a.h && a.y < b.y + b.h).map((b) => b.x - W * 0.025)) - a.x;
    say.style.setProperty('--room', Math.max(W * 0.24, free(all[0])).toFixed(0) + 'px');
    for (const a of all.slice(1)) if (a.el.dataset.plane === 'floor') { // a line on the floor steps aside for a text that stands beside it
      const s = all[0], meets = s.x < W * 0.4 && s.y < a.y + a.h && a.y < s.y + s.h; a.el.style.marginInline = meets ? `${Math.round(W * 0.41)}px auto` : ''; if (meets) { a.x = W * 0.41; a.w *= 1.12; }
    }
    for (const a of all.slice(1)) a.el.style.setProperty('--g', Math.min(1.4, Math.max(0.5, free(a) / a.w)).toFixed(3));
  }
}
stretch(); addEventListener('resize', () => { stretch(); cloth?.forget(); redraw(); }); document.fonts?.ready.then(() => { stretch(); cloth?.forget(); redraw(); });
{ const b = $('#motion'), name = () => { b.textContent = say(quiet.matches ? 'Bring the motion back' : 'Less motion, please'); }; name(); quiet.addEventListener('change', name); b.addEventListener('click', () => choose(!quiet.matches)); }
let touched = false;
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { touched = true; hand = [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2]; if (lid && !quiet.matches) { lid.style.setProperty('--sx', (-hand[0]).toFixed(2)); lid.style.setProperty('--sy', hand[1].toFixed(2)); } } }, { passive: true });
document.addEventListener('visibilitychange', () => { hall.hush(document.hidden); run(); });
quiet.addEventListener('change', run);
// a graphics card may drop its memory; the scene is then set up again
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; cancelAnimationFrame(turn); turn = 0; power.light = true; });
canvas.addEventListener('webglcontextrestored', () => {
  surface = dream(canvas); if (!surface) { root.classList.remove('typed'); return root.classList.add('flat'); }
  surface.ease(); forest.forEach((p, i) => p && surface.plant(i, p)); reveil?.(); run();
});
front.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cloth = null; root.classList.remove('typed'); redraw(); });
front.addEventListener('webglcontextrestored', () => {
  try { cloth = veil(front); cloth?.ease(); } catch { cloth = null; }
  if (surface && cloth) root.classList.add('typed'); redraw();
});
$('main').addEventListener('focusin', (e) => {
  if (!surface) return;
  if (e.target.closest('.panel') && !stage.classList.contains('ready')) return scrollTo(0, stage.offsetTop + stage.offsetHeight - innerHeight);
  const beat = e.target.closest('.beat');
  if (!beat?.classList.contains('away')) return;
  const act = acts.find((a) => a.beats.includes(beat)), i = act.beats.indexOf(beat);
  scrollTo(0, act.el.offsetTop + (i / Math.max(1, act.beats.length - 1)) * (act.el.offsetHeight - innerHeight));
});

// The door. The choice lives in this tab and is gone with it.
const door = $('#gate'), bell = $('#sound'), main = $('main'), night = $('#hush'), KEY = 'the-nut-mode';
const keep = { get() { try { return sessionStorage.getItem(KEY); } catch { return null; } }, set(v) { try { sessionStorage.setItem(KEY, v); } catch { /* the page works without it */ } } };
const targetAt = (hash) => { try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; } };
const chapterAt = (hash) => { const el = targetAt(hash); return el !== main && el?.closest('main') ? el : null; };
const noteAt = (hash) => { const el = targetAt(hash), d = el?.closest('dialog.lid'); return d && d.id !== 'd-place' ? { d, el } : null; };
// a tune tried from the menu before the door is opened is no answer to the question at the door
const ring = (want, trial = false) => { hall.set(want); if (!trial) keep.set(want ? 'sound' : 'silence'); voice.sync(); };
const voice = volumeControl({
  get on() { return hall.on; },
  get volume() { return hall.volume; },
  set(want, v) { hall.setVolume(v); if (want !== hall.on) ring(want); },
}, { button: bell });
let skip = location.hash === '#main';
const focusMain = () => { main.scrollIntoView(); main.focus({ preventScroll: true }); skip = false; };
function enter(slowly, chapter) {
  curtain.entered = true; curtain.since = performance.now(); if (!slowly) curtain.open = 1;
  curtain.born = performance.now(); root.classList.remove('waiting'); main.inert = false; door.hidden = true;
  if (!power.phone) chapter?.scrollIntoView();
  run();
}
// The swing of the last scroll must not carry the reader through the first scene: it waits until the hand rests.
function settle() {
  const stop = new AbortController(), from = performance.now(); let timer = 0;
  // never longer than three seconds, however restless the hand
  const free = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), Math.max(0, Math.min(from + 3000 - performance.now(), Math.max(450, from + (power.phone ? 700 : 2200) - performance.now())))); };
  for (const type of ['wheel', 'touchmove']) addEventListener(type, (e) => { if (e.target.closest?.('dialog[open]')) return; e.preventDefault(); free(); }, { passive: false, signal: stop.signal });
  free(); return () => { clearTimeout(timer); stop.abort(); };
}
// The pictures of the phone page are laid once, after the opening words are in place.
let laid = null;
const lay = (chapter, withOpening) => {
  if (laid || !power.phone) return;
  if (withOpening) { const words = $('#hush .told'); words.className = 'told opening'; main.prepend(words); }
  laid = phone({ still: quiet.matches, chapter });
};
// Between the door and the story: a few stars, and a few words written by the snow. Any movement leads on.
function prelude(chapter, withOpening = true, ready = false) {
  if (curtain.entered) return;
  if (skip) { lay(null, false); enter(false); focusMain(); return; }
  // on a phone nothing lies over the page: the opening words are its first lines, read by the same thumb
  if (power.phone) {
    if (!chapter) scrollTo(0, 0);
    lay(chapter, withOpening); enter(false); return;
  }
  night.hidden = false; if (!ready && !$('dialog[open]')) night.focus({ preventScroll: true, focusVisible: false });
  opening.night?.stop();
  opening.night = overture(night, { calm: quiet.matches, ready, done() {
    night.classList.add('going'); night.inert = true;
    if (!quiet.matches) opening.release = settle();
    enter(false); $('#contents').focus({ preventScroll: true, focusVisible: false });
    opening.hide = setTimeout(() => { night.hidden = true; }, quiet.matches ? 0 : 3300);
  } });
}
// A chapter chosen from the menu leads past every opening screen. Without an answer at the door the story starts in silence.
const opening = {};
function shutDoor() {
  clearTimeout(opening.doorEnd); door.hidden = true; opening.room?.leave(); opening.room = null;
}
quiet.addEventListener('change', () => {
  laid?.(quiet.matches);
  if (quiet.matches) opening.release?.();
  if (!door.hidden && door.matches('.going') && quiet.matches) {
    clearTimeout(opening.doorStart); shutDoor(); if (night.hidden) prelude();
  }
  if (!opening.night || night.hidden) return;
  if (!curtain.entered) prelude(null, true, true);
  else if (quiet.matches) { clearTimeout(opening.hide); opening.night.stop(); night.hidden = true; }
});
function straight(chapter, withOpening) {
  if (curtain.entered) return;
  opening.tongue?.(); root.classList.remove('asking');
  if (!keep.get()) keep.set('auto'); // Skip the door for this tab without recording an answer to it.
  clearTimeout(opening.doorStart);
  if (power.phone) { lay(chapter, withOpening); enter(false); } else { opening.night?.stop(); night.hidden = true; enter(false, chapter); }
  shutDoor(); skip = false;
}
$('.skip').addEventListener('click', (e) => {
  if (!plain(e)) return;
  e.preventDefault();
  if (curtain.entered) return focusMain();
  skip = true;
  if (!night.hidden) { opening.night?.stop(); night.hidden = true; shutDoor(); enter(false); focusMain(); }
  else if (root.classList.contains('asking')) { $('#tongue a[lang="ru"]').hash = '#main'; $('#tongue a[lang="en"]').focus(); }
  else if (!door.hidden && !door.matches('.going')) $('.choice button', door).focus();
});
curtain.born = performance.now();
const saved = history.state?.stop, chapter = saved?.entered ? null : chapterAt(location.hash);
if (keep.get()) {
  lay(chapter, saved?.entered && saved.opening); enter(false, chapter);
  if (skip) focusMain();
  // a browser lets sound begin only after a touch
  if (keep.get() === 'sound') addEventListener('pointerdown', function wakeSound(e) {
    if (voice.el.contains(e.target)) return;
    removeEventListener('pointerdown', wakeSound);
    if (keep.get() === 'sound' && !hall.on) ring(true);
  });
} else if (saved?.entered || (!saved && (chapter || noteAt(location.hash)))) straight(chapter, saved?.opening);
else {
  main.inert = true; root.classList.add('waiting');
  const begin = () => {
    if (power.phone) pocket(door, () => { dive('d-contents'); unfold(null); });
    door.hidden = false; const room = opening.room = gate(door);
    if (skip) $('.choice button', door).focus();
    for (const b of $$('.choice button', door)) b.addEventListener('click', () => {
      if (door.classList.contains('going')) return;
      hall.choose('overture', true);
      ring(b.value === 'sound'); b.classList.add('chosen'); door.classList.add('going'); door.inert = true; room?.feel(b.value); // the bar is sung, then the story opens
      if (surface) load(story);
      if (quiet.matches || skip) { shutDoor(); prelude(); return; }
      opening.doorStart = setTimeout(prelude, 700); opening.doorEnd = setTimeout(shutDoor, 2300);
    });
  };
  if (root.classList.contains('asking')) opening.tongue = ask($('#tongue'), () => { root.classList.remove('asking'); begin(); }); else begin();
}
// Going deeper: story, then a question, then the evidence.
function dive(id) {
  voice.close();
  const d = document.getElementById(id); if (!d) return;
  if (d.matches('.lid')) {
    if (lid && lid !== d) closeLid(lid);
    keepLid(d); if (d.open) return;
    lid = d; root.classList.add('lidded'); d.showModal(); const page = $('.inside', d); page.scrollTop = 0; page.focus({ preventScroll: true, focusVisible: false }); return;
  } // the scene goes on under a lid
  if (d.open) return;
  open = d;
  root.classList.add('under');
  open.showModal(); open.scrollTop = 0;
  read(); paint(); redraw();
}
let closeTimer = 0, trial = null;
const keepLid = (d) => { if (d.classList.contains('going')) { clearTimeout(closeTimer); d.classList.remove('going'); } };
function clearLid(d) {
  if (lid !== d) return;
  keepLid(d); lid = null; root.classList.remove('lidded'); if ($('[data-play]', d)) tune = null;
  if (address?.d === d) { address.el.classList.remove('called'); address = null; }
  if (trial === d) { trial = null; if (keep.get() !== 'sound') ring(false, true); hall.choose('overture'); }
}
function closeLid(d) { clearLid(d); d.close(); }
function shut(d) {
  const finish = () => {
    if (d === address?.d && noteAt(location.hash)?.d === d) {
      if (history.state?.note === address.el.id) { history.back(); return; }
      const to = new URL(location.href); to.hash = from; history.replaceState(history.state, '', to); shown = location.hash;
    }
    if (d === menu && history.state?.stop?.menu) history.replaceState(null, '');
    closeLid(d);
  };
  if (!d.matches('.lid') || quiet.matches) return finish(); if (d.matches('.going')) return; d.classList.add('going'); closeTimer = setTimeout(finish, 380);
}
for (const b of $$('[data-deep]')) b.addEventListener('click', () => { const n = noteAt(`#${b.dataset.deep}`); if (n) openNote(n, b); else dive(b.dataset.deep); });
for (const b of $$('[data-play]')) b.addEventListener('click', () => {
  if (!curtain.entered) trial = b.closest('dialog');
  if (b.hasAttribute('aria-pressed')) {
    if (!hall.on) ring(true, !curtain.entered);
    b.setAttribute('aria-pressed', hall.preview(b.dataset.play, () => b.setAttribute('aria-pressed', 'false')));
  } else { hall.choose(b.dataset.play, true); if (!hall.on) ring(true, !curtain.entered); }
});
for (const a of $$('.leave')) a.addEventListener('click', (e) => {
  if (!plain(e)) return;
  if (history.state?.stop?.menu) history.replaceState(null, '');
  a.closest('dialog').close(); if (curtain.entered && a.hash !== '#atlas') return;
  e.preventDefault(); if (!curtain.entered) { straight(); history.replaceState(null, '', a.hash); }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (a.hash === '#atlas') { scrollTo(0, stage.offsetTop + stage.offsetHeight - innerHeight); $('#where').focus({ preventScroll: true }); return; }
    const scene = document.getElementById(a.hash.slice(1)); if (scene) { scene.tabIndex = -1; scene.scrollIntoView(); scene.focus({ preventScroll: true }); }
  }));
});

// The menu. It opens at the part the reader is in; on a phone all the names come first.
const menu = $('#d-contents'), groups = $$('details', menu), wide = matchMedia('(min-width: 761px) and (min-height: 521px)');
let gold = null;
function shine(a) { gold?.removeAttribute('aria-current'); gold = a; gold?.setAttribute('aria-current', 'location'); }
function unfold(at) {
  const g = at?.closest('details') ?? (wide.matches ? groups[0] : null); for (const d of groups) d.open = d === g;
  menu.scrollTop = 0; if (g) $('.leafs', g).scrollTop = 0;
  shine(at?.matches('a') ? at : null);
  if (g) requestAnimationFrame(() => (at?.matches('h3, a') ? at : g).scrollIntoView({ block: 'start' }));
}
$('#contents').addEventListener('click', () => unfold(null), { capture: true });
lamps.mark.addEventListener('click', () => { const at = shelfNow(); dive('d-contents'); unfold(at); });
// on a large screen one part is always open beside the names
for (const g of groups) $('summary', g).addEventListener('click', (e) => { if (wide.matches && g.open) e.preventDefault(); });

// Every note, and every part of a long one, has an address: #d-names, #coffee.
let address = null, shown = null, from = '';
function visit(n) {
  if (!n) { if (address) closeLid(address.d); return; }
  if (lid && lid !== n.d) closeLid(lid);
  address?.el.classList.remove('called'); address = n;
  const wasOpen = n.d.open;
  dive(n.d.id);
  if (n.el !== n.d) { n.el.tabIndex = -1; n.el.classList.add('called'); n.el.scrollIntoView({ block: 'start' }); n.el.focus({ preventScroll: true, focusVisible: false }); }
  else if (wasOpen) { const page = $('.inside', n.d); page.scrollTop = 0; page.focus({ preventScroll: true, focusVisible: false }); }
}
function stopAt(entry) {
  const g = menu.open ? groups.find((d) => d.open) : null;
  return { entered: curtain.entered, opening: !!$('.opening', main), y: scrollY, menu: menu.open, group: g?.dataset.group, top: menu.scrollTop, list: g ? $('.leafs', g).scrollTop : 0,
    entry: entries.indexOf(entry), gold: entries.indexOf(gold), noteTop: lid ? $('.inside', lid).scrollTop : null };
}
function openNote(n, entry) {
  const stop = stopAt(entry);
  history.replaceState({ ...history.state, stop }, '');
  history.pushState({ stop, note: n.el.id }, '', `#${encodeURIComponent(n.el.id)}`);
  shown = location.hash; visit(n);
}
function follow() {
  shown = location.hash; const n = noteAt(shown), stop = history.state?.stop;
  if (!stop && !curtain.entered) { const chapter = chapterAt(shown); if (chapter || n) straight(chapter); }
  if (!n) { from = scenes.some((a) => `#${a.el.id}` === shown) ? shown : ''; visit(null); }
  if (stop) {
    if (stop.entered) straight(null, stop.opening);
    scrollTo(0, stop.y);
    if (stop.menu) {
      dive('d-contents');
      const g = groups.find((d) => d.dataset.group === stop.group);
      for (const d of groups) d.open = d === g;
      menu.scrollTop = stop.top; if (g) $('.leafs', g).scrollTop = stop.list;
      const lit = Number.isInteger(stop.gold) ? entries[stop.gold] : null; shine(lit?.matches('a.note') && g?.contains(lit) ? lit : null);
    } else if (menu.open) closeLid(menu);
  } else if (!n && menu.open) closeLid(menu);
  if (n) visit(n);
  if (stop) {
    const entry = Number.isInteger(stop.entry) ? entries[stop.entry] : null, dialog = entry?.closest('dialog');
    if (n && stop.noteTop !== null) $('.inside', n.d).scrollTop = stop.noteTop;
    if (!n || dialog === n.d) entry?.focus({ preventScroll: true });
  }
}
for (const a of $$('a.note', menu)) a.addEventListener('click', (e) => { const n = noteAt(a.hash); if (n && plain(e)) { e.preventDefault(); openNote(n, a); } });
for (const a of entries.filter((el) => el.matches('a[href]'))) a.addEventListener('click', (e) => {
  if (!plain(e)) return;
  const to = excursion(a, menu.open); if (!to) return;
  e.preventDefault(); history.replaceState({ ...history.state, stop: stopAt(a) }, ''); location.assign(to);
});
let returning = 0;
const resume = () => { returning ||= requestAnimationFrame(() => { returning = 0; follow(); }); };
addEventListener('popstate', resume);
addEventListener('hashchange', () => { if (shown !== location.hash) resume(); });
addEventListener('pageshow', () => { if (history.state?.stop) resume(); });
for (const d of $$('dialog')) {
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('.shut')) shut(d); });
  d.addEventListener('cancel', (e) => { e.preventDefault(); shut(d); });
  d.addEventListener('close', () => { if (d.open) return; if (lid === d) { clearLid(d); return; } if (open !== d) return; open = null; root.classList.remove('under'); read(); paint(); redraw(); });
  d.addEventListener('scroll', redraw, { passive: true });
}

// Thirteen steel bars that can be played. The next note of the theme shines, and nobody has to follow it.
{
  const row = $('.plates'), names = ['G5', 'G#5', 'A5', 'A#5', 'B5', 'C6', 'C#6', 'D6', 'D#6', 'E6', 'F6', 'F#6', 'G6'];
  const theme = 'G6 E6 G6 F#6 D#6 E6 D6 D6 D6 C#6 C#6 C#6 C6 C6 C6 B5 E6 C6 E6 B5'.split(' ');
  let step = 0;
  const plates = new Map(names.map((n, i) => { const b = make('button', { type: 'button' }); b.setAttribute('aria-label', n.replace('#', ' sharp ')); b.style.setProperty('--i', i); row.append(b); return [n, b]; }));
  const shine = () => { for (const [n, b] of plates) b.classList.toggle('next', n === theme[step]); };
  const ringing = (n) => { const b = plates.get(n); hall.key(hertz(n)); b.classList.remove('struck'); void b.offsetWidth; b.classList.add('struck'); if (n === theme[step]) step = (step + 1) % theme.length; shine(); };
  for (const [n, b] of plates) { b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.focus({ preventScroll: true, focusVisible: false }); ringing(n); }); b.addEventListener('click', (e) => { if (!e.detail) ringing(n); }); }
  shine();
}

// Things that answer when they are touched. The scale of the celesta, from left to right.
eggs({ scene: () => (active.name === 'chest' ? 'chest' : active.id ?? 'story'), busy: () => !curtain.entered || !!open || !!lid || globe.on, note: (x) => { if (hall.on) hall.key([1046.5, 1174.7, 1318.5, 1568, 1760, 2093][Math.min(5, Math.floor(x * 6))]); } });

// The globe.
const small = power.phone && ball($('#ball'), globe, () => quiet.matches);
if (small) quiet.addEventListener('change', small.paint);
$('#where').addEventListener('click', () => dive('d-lands'));
{
  const input = $('#land-search'), count = $('#land-count'), list = $('#land-list'), locale = document.documentElement.lang;
  const names = new Intl.Collator(locale), rows = $$('li', list).sort((a, b) => names.compare(a.textContent, b.textContent)), groups = new Map();
  for (const row of rows) {
    const letter = row.textContent.trim()[0].toLocaleUpperCase(locale);
    if (!groups.has(letter)) {
      const ul = make('ul'), el = make('div', {}, make('h3', { textContent: letter }), ul);
      groups.set(letter, { el, ul, rows: [] });
    }
    const group = groups.get(letter); group.rows.push(row); group.ul.append(row);
  }
  list.replaceChildren(...Array.from(groups.values(), (group) => group.el));
  const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const total = rows.length;
  const filter = () => {
    const query = fold(input.value); let n = 0;
    for (const { el, rows } of groups.values()) {
      let found = 0;
      for (const row of rows) { row.hidden = !fold(row.textContent).includes(query); found += +!row.hidden; }
      el.hidden = !found; n += found;
    }
    count.textContent = count.dataset.caption.replace('{n}', n).replace('{total}', total) + (n ? '' : ' ' + count.dataset.empty);
  };
  input.addEventListener('input', filter); filter();
}
atlas({ $, $$, make, globe, canvas: small ? small.canvas : canvas, surface: () => small || surface, paint: () => { if (small) small.paint(); if (!running) paint(); }, chosen: () => { named = performance.now(); read(); }, dive }).then((wrap) => { reveil = wrap; }).catch(() => { /* the story goes on without the globe */ });
follow();
run();
