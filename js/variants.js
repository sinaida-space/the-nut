import { page } from './words.js';
import { hertz } from './score.js';
import { capitals } from './capitals.js';
import { eggs } from './eggs.js';
import { power, quiet, rest } from './power.js';
import { garland } from './garland.js';
import { phone, ball, plates, stageRoom } from './phone.js';
import { plain } from './return.js';
import { clamp, smooth } from './math.js';
import { trackSections } from './sections.js';
import { approach, beatOffset, place, stormLength } from './story-position.js';
import { $, $$, make, fitTitles } from './story-dom.js';
import { navigation } from './story-navigation.js';
import { hall, voice, ring } from './story-sound.js';
import { root, main, door, opening, keep, chapterAt, noteAt, shutDoor, skipOpening, storyEntries } from './entry-state.js';

const entries = storyEntries();

$$('.beat h2, .tree h3, #bill, .earth h2, dialog.lid h2').forEach((t) => capitals(t));
$$('.story-title').forEach((t) => capitals(t, true));
const canvas = $('#film'), front = $('#veil');
// Wait for entry before asking the graphics card to make a film and a veil.
let surface = null, cloth = null, projector = null, unavailable = false, removePlates = null;
let small = null, atlasRequest = null, map = null, globeStarted = false;

// On phones and in reduced motion the illustrated column needs neither
// desktop shaders nor the frame queue. A later preference change can opt in.
let studio = null, loading = null, scenery = null;
function prepareStudio() {
  loading ??= import('./story-camera.js').then(module => { studio = module; })
    .catch(() => { unavailable = true; });
  return loading;
}
if (!power.phone && !quiet.matches) await prepareStudio();

const acts = $$('.act').map((el) => ({ el, id: el.id, name: el.dataset.film, base: +el.dataset.base, count: Math.min(+el.dataset.count, el.dataset.film === 'orbit' ? 120 : power.frames), full: +el.dataset.count, frames: [], request: null, beats: $$('.beat', el), through: 0, eased: 0 }));
// every scene knows its place in the journey, the sheets of its title and where its subject stands
{ let seed = 0; for (const a of acts) { a.seed = seed; seed += Math.max(1, a.beats.length); a.sheets = a.beats.map((b) => $$('.l', b)); a.says = a.beats.map((b) => $('.say', b)); a.cams = a.beats.map((b) => (b.dataset.cam ? b.dataset.cam.split(',').map(Number) : [0, 0, 1])); a.calm = a.beats.map((b) => b.classList.contains('still')); } }
const earthTitle = $('.earth h2'), stage = $('.earth'), foot = $('.atlas');
const memory = acts.find((a) => a.id === 'memory'), waltz = acts.find((a) => a.name === 'waltz'), versions = acts.find((a) => a.id === 'versions');
// where the globe is on screen (x, y, radius in screen heights), and which way it faces
const globe = { on: false, through: 0, turn: [0.3, 0.35], want: null, spin: 1, close: 1, stir: 0.6, whirl: 0, mark: null, lit: 0 };
const curtain = { entered: false, since: 0, open: 0, part: 0, was: 0, born: 0 };
let named = -1e9;
const planet = { el: stage, name: 'earth', count: 0, base: 0, frames: [], through: 0 };
const scenes = [...acts.filter((a) => a.id !== 'invitation'), planet, ...acts.filter((a) => a.id === 'invitation')].map((a) => Object.assign(a, { after: a.el.previousElementSibling?.matches('.act, .earth') ?? false }));
const story = acts.find((a) => a.id === 'story');
const { position, invalidate } = trackSections(main, redraw);
const lamps = garland(); document.querySelector('header').after(lamps.nav);
// Which part of the menu a moment belongs to: the part where its note lives. A scene without a note takes the part of its chapter.
const HOME = { prologue: 'heroes', story: 'heroes', toy: 'heroes', tale: 'heroes', order: 'backstage', memory: 'music', stage: 'backstage', waltz: 'music', adagio: 'music', papers: 'backstage', travel: 'around', school: 'dance', cities: 'around', change: 'stagings', versions: 'stagings', atlas: 'stagings' };
const partOf = (id) => $(`#d-contents a.note[href="#${id}"]`), partNamed = (k) => { const el = $(`#d-contents [data-part="${k}"], #d-contents [data-group="${k}"]`); return el && (el.matches('details') ? $('summary', el) : $('h3', el)); };
const shelves = new Map();
function currentBeat() {
  let beat = active.beats[Math.round(place(active, active.through))];
  if ((power.phone || root.classList.contains('flat')) && active.beats.length) {
    const seen = power.phone ? active.beats.filter((b) => !b.classList.contains('away')) : [];
    if (seen.length === 1) beat = seen[0];
    else {
      const staged = root.classList.contains('staged');
      const center = (staged ? 0 : scrollY) + innerHeight / 2;
      let nearest = Infinity;
      for (const b of active.beats) {
        const r = staged ? b.getBoundingClientRect() : position(b);
        const distance = Math.max(0, r.top - center, center - r.bottom);
        if (distance < nearest) { nearest = distance; beat = b; }
      }
    }
  }
  return beat;
}
function shelfNow() {
  if (globe.on) return partNamed('stagings');
  const beat = currentBeat();
  const key = beat ?? active.el; if (!shelves.has(key)) shelves.set(key, (beat && $('[data-deep]', beat) && partOf($('[data-deep]', beat).dataset.deep)) || partNamed(HOME[active.id] ?? 'story')); return shelves.get(key);
}
// The light of every scene, thinned with white: a word is lit by what stands next to it.
const TONES = { chest: [1, 0.86, 0.72], 'chest-2': [1, 0.86, 0.72], 'chest-3': [1, 0.86, 0.72], adagio: [1, 0.88, 0.86], prologue: [0.94, 0.95, 1], story: [0.98, 0.88, 0.80], toy: [1, 0.88, 0.78], tale: [1, 0.87, 0.92], order: [0.84, 0.92, 1], memory: [1, 0.87, 0.74], stage: [1, 0.85, 0.79], waltz: [0.88, 0.94, 1], papers: [0.84, 0.92, 1], travel: [0.84, 0.92, 1], school: [1, 0.87, 0.92], cities: [1, 0.84, 0.79], change: [1, 0.86, 0.84], versions: [0.99, 0.89, 0.86], planet: [0.89, 0.94, 1], invitation: [1, 0.86, 0.79] };
// Three ways to set a title: snow on its shoulders, a thin line of light, a dusted poster. The number is the depth of the snow.
const LETTERS = { snow: 0.55, light: 0, poster: 0.12 }, letters = new URLSearchParams(location.search).get('letters') in LETTERS ? new URLSearchParams(location.search).get('letters') : 'light';
root.dataset.letters = letters;
const shade = $('#shade');
let words = [], passing = null, hush = 1, dim = 1;
// how fast the page runs, in screens a second: it stretches the titles a little along the way
let rush = 0, stood = scrollY;
let looked = 0, hand = [0, 0], ease = [0, 0], at = 0, active = acts[0], running = false;
// the film each part is shot on: velvet and lamplight, neon and rain, fog, a slide from home
const STOCK = { prologue: 'fog', chest: 'velvet', 'chest-2': 'velvet', 'chest-3': 'velvet', adagio: 'velvet', story: 'velvet', toy: 'home', tale: 'neon', order: 'fog', memory: 'velvet', stage: 'velvet', waltz: 'neon', papers: 'fog', travel: 'fog', school: 'home', cities: 'neon', change: 'velvet', money: 'fog', versions: 'home', atlas: 'fog', invitation: 'home' };
const MUSIC = { story: 'overture', toy: 'fairy', tale: 'flutes', memory: 'coffee', stage: 'march', waltz: 'flowers', lullaby: 'coffee', papers: 'coffee', travel: 'march', school: 'flutes', cities: 'fairy', change: 'coffee', versions: 'flowers', atlas: 'fairy', invitation: 'flowers' };
let heard = null;

// Quiet pages can stay on a chapter without another animation frame. A manual
// selection belongs to this part until the reader moves on.
let tune = null, cueTimer = 0, selected = false;
function pauseTune(manual = false) {
  clearTimeout(cueTimer); cueTimer = 0;
  if (manual) selected = true;
}
function cue(part) {
  if (part !== tune) { pauseTune(); tune = part; selected = false; }
  if (selected || cueTimer || !MUSIC[part] || !curtain.entered || nav.open || nav.lid) return;
  cueTimer = setTimeout(() => {
    cueTimer = 0;
    if (document.hidden || nav.open || nav.lid) return;
    selected = true;
    // Choosing only queues a piece while muted. Playback still needs consent.
    hall.choose(MUSIC[part]);
  }, 1800);
}

// the room and the forest are three pictures, kept for the case the graphics card forgets them
const forest = [];
const PLATES = ['snow', 'ice', 'branches'], glass = [];
async function glaze(i) {
  if (i in glass) return;
  glass[i] = null;
  try {
    const response = await fetch(`media/breath/${PLATES[i]}.webp`);
    if (!response.ok) return;
    glass[i] = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
    projector?.glaze(i, glass[i]);
    redraw();
  } catch { /* the transition also works without the photograph */ }
}
async function plant() {
  if (forest.length || !surface) return;
  forest.push(null, null, null);
  await Promise.all([stageRoom, 'media/stage/forest.webp', 'media/stage/depth.webp'].map(async (url, i) => {
    try { forest[i] = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none' }); projector?.plant(i, forest[i]); } catch { /* the words are there without the picture */ }
    redraw();
  }));
}

// the most open of Bentley's crystals, by their place on the plate
const CRYSTALS = [2, 1, 3, 0, 5];
let went = 0;
function read(now = performance.now()) {
  const beat = Math.min(0.2, Math.max(0, now - looked) / 1000), glide = 1 - Math.exp(-beat * 7); looked = now;
  const W = innerWidth, H = innerHeight, y = scrollY, mid = y + H / 2;
  // a jump to another chapter is not a run
  if (beat > 0) rush += (clamp((Math.abs(y - stood) > H ? 0 : y - stood) / H / beat, -4, 4) - rush) * glide;
  stood = y;
  const pull = 0.09 * (1 - Math.exp(-Math.abs(rush) * 0.7));
  const s = position(stage), end = position(foot);
  dim = 1 - 0.62 * smooth(1, 0.35, (end.top - y) / H);
  words = [];
  // the window freezes over at the very end
  const far = Math.max(0, end.top - mid, mid - end.bottom) / H;
  const between = smooth(0.05, 0.47, far);
  curtain.part = nav.open ? 1 : Math.min(between, curtain.open);
  // where one scene follows another directly, the eye goes through a snow crystal; from the grave it goes through a storm, and that way is longer
  passing = null;
  if (!nav.open) for (let i = 1; i < scenes.length; i++) {
    const top = position(scenes[i].el).top - y;
    if (!scenes[i].after || top >= H * approach) continue;
    if (scenes[i].id === 'stage' && !quiet.matches) {
      const goal = clamp((H * approach - top) / (H * stormLength));
      if (goal >= 1) continue;
      went += (goal - went) * (Math.abs(goal - went) > 0.3 ? 1 : glide);
      passing = { from: scenes[i - 1], to: scenes[i], t: went, way: went };
    } else if (top > -H * 0.12) passing = { from: scenes[i - 1], to: scenes[i], t: smooth(0, 1, (H * approach - top) / (H * 1.24)), which: CRYSTALS[i % CRYSTALS.length] };
  }
  // words leave before the crystal opens and return when the eye has arrived
  const away = passing && !quiet.matches ? passing.t : 0, home = passing?.way === undefined ? [0.72, 0.80, 0.98] : [0.93, 0.94, 1];
  const clear = quiet.matches ? 1 : smooth(0.55, 1, between) * Math.max(1 - smooth(0.02, 0.22, away), smooth(home[1], home[2], away));
  for (const act of acts) {
    const r = position(act.el);
    if (r.top <= mid && r.bottom > mid) active = act;
    act.through = clamp((y - r.top) / Math.max(1, r.height - H));
    if (!surface || nav.open) continue;
    if (curtain.entered && !document.hidden) {
      if (r.top < y + H * 2.5 && r.bottom > y) {
        studio.load(act, tour.at);
        if (act.name === 'stage') plant();
        if (glass.length < PLATES.length && (act === memory || act.id === 'stage')) { glaze(1); glaze(2); }
      }
      else if (r.top > y + H * 5 || r.bottom < y - H * 3) studio?.leave(act);
      if (r.top < y + H * 2 && r.bottom > y) scenery.build(act);
    }
    act.eased = quiet.matches || Math.abs(act.through - act.eased) > 0.5 ? act.through : act.eased + (act.through - act.eased) * glide;
    const here = r.top <= mid && r.bottom > mid;
    // Hide outgoing titles once. Keep their easing and nearby frames up to date.
    if (!here && act.visible === false) continue;
    act.visible = here;
    const spot = place(act, act.eased);
    act.beats.forEach((b, i) => {
      // the first words are there on arrival and the last ones stay to the end
      const off = spot - i, near = Math.abs(off), first = act === story && !i, still = quiet.matches;
      if (act.sheets[i].length) {
        // between two chapters the eye goes through a crystal: the last words fly past it, the next ones wait on the other side
        const gone = !still && passing ? (passing.from === act ? smooth(0.02, 0.34, passing.t) : passing.to === act ? -(1 - smooth(home[0], 1, passing.t)) : 0) : 0;
        const at = clamp(Math.abs(off) * 2) * 0.5 * Math.sign(off), go = Math.abs(gone) * 0.5 > Math.abs(at) ? gone * 0.5 : at;
        const live = here && near <= 0.5;
        const flat = live ? studio.line('flat', go, 1, act.seed + i, W, H, [0, 0], still || act.calm[i] || !!b.dataset.sense) : null;
        b.style.opacity = flat ? flat.alpha.toFixed(2) : 0; b.classList.toggle('away', !flat || flat.alpha < 0.2);
        if (!live) return;
        const k = clamp((Math.abs(go) - 0.19) / 0.31), small = W < 761;
        act.says[i].style.transform = still || !k ? '' : `translate3d(${(flat.x * 0.4).toFixed(1)}px,${(flat.y * 0.4).toFixed(1)}px,0) scale(${Math.max(small ? 0.7 : 0.2, Math.min(small ? 1.3 : 3, 0.86 * W / Math.max(60, 0.86 * W - flat.z))).toFixed(3)})`;
        act.sheets[i].forEach((el, j) => { const pose = studio.line(el.dataset.plane, go, j, act.seed + i, W, H, ease, still || act.calm[i], b.dataset.sense); if (!still && !act.calm[i]) pose.pull = pull; if (pose.alpha > 0.005) words.push({ el, settle: 1, wear: 0, alpha: pose.alpha * (still ? clear : 1), pose }); });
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
  if (!surface || nav.open) return; // without the pictures the page is a plain text, and nothing is hidden
  globe.through = clamp((mid - s.top) / Math.max(1, s.height - H * 0.5));
  const g = globe.through, shown = smooth(0.66, 0.8, g);
  stage.style.setProperty('--panel', (shown * clear).toFixed(3)); stage.classList.toggle('ready', shown > 0.5);
  stage.style.setProperty('--head', (smooth(0.12, 0.26, g) * (1 - smooth(0.46, 0.6, g))).toFixed(3));
  if (globe.on) {
    const still = quiet.matches;
    words.push({ el: earthTitle, settle: still ? 1 : smooth(0.10, 0.28, g), wear: still ? 0 : smooth(0.44, 0.62, g), alpha: still ? smooth(0.12, 0.26, g) * (1 - smooth(0.46, 0.6, g)) : 1 });
    const name = $('#country h3');
    if (name) words.push({ el: name, settle: still ? 1 : Math.min(clamp((now - named) / 1500), smooth(0.64, 0.84, g)), wear: 0, alpha: still ? shown : clear });
  }
  scenery.read(globe.on ? null : active, clear, words, now, W / H, passing);
  const page = y + H * 0.1;
  root.classList.toggle('reading', end.top < -H * 0.3 + page && end.bottom > page);
  const m = clamp(memory.through / 0.6);
  // the losses are nearly silent; the sound returns with the new instrument between them
  hush = active === memory && !globe.on && !nav.open ? 0.1 + 0.9 * smooth(0.22, 0.44, m) * (1 - smooth(0.62, 0.84, m)) : 1;
}

const tour = { at: 0, to: 0 };

// a story that was followed to its last chapter keeps a mark on the chest
const heardOf = (() => { try { return new Set(JSON.parse(sessionStorage.getItem('the-nut-lamps')) ?? []); } catch { return new Set(); } })();
function known(id) { if (curtain.entered) heardOf.add(id); for (const a of $$('.ways a')) a.classList.toggle('known', heardOf.has(a.dataset.last)); }

let past = null, last = 0, lastScroll = 0, speed = 0;
function paint(now = last) {
  // the same easing on a slow machine and on a fast one
  const dt = Math.min(0.2, Math.max(0, now - last) / 1000), step = (k) => (quiet.matches ? 1 : 1 - Math.exp(-dt * k));
  last = now;
  if (document.hidden) return;
  if (curtain.entered && curtain.open < 1) curtain.open = quiet.matches ? 1 : smooth(0, 1, (now - curtain.since) / 4200);
  const cord = dt ? Math.abs(curtain.part - curtain.was) / dt : 0;
  curtain.was = curtain.part;
  const y = scrollY + (nav.open?.scrollTop ?? 0);
  speed += ((dt ? Math.abs(y - lastScroll) / innerHeight / dt : 0) - speed) * step(3); lastScroll = y;
  const where = globe.on ? 'atlas' : active.id;
  if (curtain.entered) lamps.at(where, globe.on ? 0 : place(active, active.through) / Math.max(1, active.beats.length - 1));
  if (curtain.entered) lamps.tell($('summary', shelfNow().closest('details')).firstChild.textContent.trim());
  if (where !== heard) known(where);
  heard = where;
  cue(!globe.on && active === waltz && Math.round(place(active, active.through)) === 2 ? 'lullaby' : where);
  // the music stands where the words are: it goes aside with them, sinks with them and turns with the tree
  const lead = words.find((w) => w.pose), side = lead ? clamp((lead.pose.x / innerWidth + 1) / 2) * 2 - 1 : 0, rise = lead ? clamp((1 - lead.pose.y / innerHeight) / 2) * 2 - 1 : 0;
  hall.follow(speed, cord, curtain.entered ? curtain.part * hush : 0.45, nav.open || nav.lid ? 1 : 0, quiet.matches ? null : versions === active ? tour.at * 0.628 : 0.55 * Math.sin(at * 6.3) + ease[0] * 0.3, [side, rise]);
  if (!surface || nav.open) return;
  const cover = scenery.paint();
  // before the door is opened the page shows nothing of its scenes
  if (!curtain.entered) words = [];
  // the shade under the words and their colour both belong to the scene
  root.classList.toggle('tall', curtain.entered !== false && !root.classList.contains('waiting') && !nav.open && (innerWidth < innerHeight ? ['tale', 'cities', 'school'] : ['cities']).includes(active?.id) && !globe.on);
  shade.style.opacity = !words.length ? 0 : Math.max(...words.map((w) => (w.pose ? (innerWidth < 761 ? 0.8 * w.alpha : 0) : w.el.tagName === 'H1' ? 0.25 : w.alpha * w.settle * (1 - w.wear)))).toFixed(3);
  const light = TONES[globe.on ? 'planet' : active.id] ?? TONES.story;
  cloth?.draw({ tone: light, drift: LETTERS[letters], part: curtain.part, words, time: quiet.matches ? 4 : now / 1000, dim, lamp: quiet.matches ? [0.2, 0.1] : [ease[0] * 0.5 + 0.16 * Math.sin(now / 5200), ease[1] * 0.4 + 0.12 * Math.sin(now / 3900 + 1)] });
  const act = passing ? passing.from : globe.on ? planet : active;
  if (past !== act) { at = act.through; past = act; }
  at += (act.through - at) * step(9);
  tour.at += (tour.to - tour.at) * step(4.2);
  ease = ease.map((v, i) => v + (hand[i] - v) * step(3));
  const solemn = act === memory || passing?.to === memory;
  // nothing of the scene can be seen through a frozen window
  if (cloth && curtain.part <= 0 && !nav.open) return;
  const camera = { canvas, globe, ease, touched };
  const look = surface.look, time = quiet.matches ? 4 : now / 1000;
  Object.assign(look, studio.shot(act, at, now, dt, step, camera), { hand: quiet.matches ? [0, 0] : ease, scroll: quiet.matches ? 0 : y / innerHeight });
  look.snow = (solemn ? 0.35 : 1) - (solemn ? 0 : 0.55) * (globe.on ? smooth(0.5, 0.8, globe.through) : 0);
  const to = passing && { way: passing.way, which: passing.which, picture: studio.still(passing.to, passing.to.through, tour.at), look: studio.shot(passing.to, passing.to.through, now, dt, step, camera) };
  // behind a full picture nothing else has to be drawn
  if (cover > 0.996 && !passing) return;
  surface.film.load(STOCK[(passing && passing.t > 0.5 ? passing.to : act).id] ?? 'home');
  surface.draw(studio.still(act, at, tour.at), time, to, passing?.t ?? 0, quiet.matches);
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
let turn = 0, clock;
function loop(now) {
  turn = 0;
  if (!running) return;
  pace(now);
  if (!running || turn) return;
  clock ??= studio.drawingClock();
  if (clock.due(now, hall.on || curtain.open < 1)) {
    read(now);
    paint(now);
  }
  turn = requestAnimationFrame(loop);
}
function run() {
  cancelAnimationFrame(turn); turn = 0;
  running = !!surface && !quiet.matches && !document.hidden && !nav.open;
  if (running) turn = requestAnimationFrame(loop); else { read(); paint(); }
}
// A quiet desktop uses the same illustrated column as a quiet phone. Keep the
// chapter in sight when the preference changes or a graphics context is lost.
function project(keepPlace = false) {
  invalidate();
  if (power.phone || !curtain.entered) return;
  const previous = surface;
  const here = keepPlace && (globe.on ? stage : foot.getBoundingClientRect().top < innerHeight / 2 ? foot : currentBeat() ?? active.el);
  if (!quiet.matches && !unavailable) {
    if (!studio) {
      prepareStudio().then(() => { project(true); run(); });
      return;
    }
    root.classList.remove('flat');
    if (!projector) {
      projector = studio.dream(canvas);
      if (projector) {
        cloth ??= studio.veil(front);
        scenery ??= studio.scenery({ redraw, busy: () => !surface || nav.open || nav.lid, versions, tour });
        if (power.light) { projector.ease(); cloth?.ease(); eased = 1; }
        forest.forEach((p, i) => p && projector.plant(i, p)); glass.forEach((p, i) => p && projector.glaze(i, p)); glaze(0);
      } else unavailable = true;
    }
    surface = projector;
  } else surface = null;
  root.classList.toggle('typed', !!surface && !!cloth);
  root.classList.toggle('flat', !surface);
  if (surface) {
    removePlates?.(); removePlates = null;
    fitTitles(); surface.fit(); cloth?.fit(); cloth?.forget();
  } else if (!removePlates) {
    for (const act of acts) { studio?.leave(act); act.visible = undefined; }
    for (const e of $$('.beat, .tree li')) { e.classList.remove('away'); e.style.opacity = ''; }
    for (const e of $$('.beat .say')) e.style.transform = '';
    for (const e of $$('.beat .l')) e.style.marginInline = '';
    versions.el.classList.remove('ready'); root.classList.remove('reading', 'tall');
    removePlates = plates(acts.map((a) => a.el));
  }
  if (globeStarted) setupGlobe();
  if (here && previous !== surface) land(here);
}
// without motion the page is drawn once per change, in step with the screen, and once more when it has settled
let asked = 0, settled = 0;
function redraw() {
  if (running) return;
  asked ||= requestAnimationFrame(() => { asked = 0; read(); paint(); });
  clearTimeout(settled); settled = setTimeout(() => requestAnimationFrame(() => { if (!running) { read(); paint(); } }), 160);
}
addEventListener('scroll', redraw, { passive: true });
new ResizeObserver(() => { if (surface) { surface.fit(); cloth?.fit(); redraw(); } }).observe(canvas);
const refit = () => { if (surface) fitTitles(); cloth?.forget(); redraw(); };
addEventListener('resize', refit); document.fonts?.ready.then(refit);
let touched = false;
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { touched = true; hand = [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2]; if (nav.lid && !quiet.matches) { nav.lid.style.setProperty('--sx', (-hand[0]).toFixed(2)); nav.lid.style.setProperty('--sy', hand[1].toFixed(2)); } } }, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseTune(); hall.hush(document.hidden); run(); });
quiet.addEventListener('change', () => { project(true); run(); });
// a graphics card may drop its memory; the scene is then set up again
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); power.light = true; unavailable = true; projector = null;
  project(true); run();
});
canvas.addEventListener('webglcontextrestored', () => {
  unavailable = false; project(true); run();
});
front.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cloth = null; root.classList.remove('typed'); redraw(); });
front.addEventListener('webglcontextrestored', () => {
  cloth = studio.veil(front); cloth?.ease();
  if (surface && cloth) root.classList.add('typed'); redraw();
});
// Only explicit jumps skip the entrance to a scene. Ordinary scrolling
// still traverses every frame of the storm in either direction.
function land(target, keepVisible = false) {
  const beat = target.closest('.beat'), section = target.closest('.act');
  const act = surface && acts.find((a) => a.el === section);
  if (!act?.beats.length || (!beat && target !== section)) {
    if (!keepVisible) target.scrollIntoView(beat ? { block: 'center' } : undefined);
    return;
  }
  const index = beat ? act.beats.indexOf(beat) : 0;
  const { top, height } = section.getBoundingClientRect(), span = height - innerHeight;
  const offset = beatOffset(act, index, height, innerHeight);
  // Keep the exact reading position on a return to a visible link, even
  // before the first paint or after a resize has changed the chapter height.
  const t = -top / span;
  if (keepVisible && t >= 0 && t <= 1 && Math.abs(place(act, t) - index) < 0.19 &&
      (act.id !== 'stage' || -top >= innerHeight * (stormLength - approach))) {
    act.eased = t;
    return;
  }
  act.eased = offset / span;
  scrollTo(0, scrollY + top + offset);
}
$('main').addEventListener('focusin', (e) => {
  if (!surface) return;
  if (e.target.closest('.panel') && !stage.classList.contains('ready')) return scrollTo(0, stage.offsetTop + stage.offsetHeight - innerHeight);
  if (e.target.closest('.beat')) land(e.target, true);
});


const night = $('#hush');
const focusMain = () => { main.scrollIntoView(); main.focus({ preventScroll: true }); opening.skip = false; };
function enter(slowly, chapter) {
  curtain.entered = true; curtain.since = performance.now(); if (!slowly) curtain.open = 1;
  curtain.born = performance.now(); root.classList.remove('waiting'); main.inert = false; door.hidden = true;
  project();
  if (!power.phone && chapter) land(chapter);
  run();
}
// The swing of the last scroll must not carry the reader through the first scene: it waits until the hand rests.
function settle() {
  const stop = new AbortController(), from = performance.now(); let timer = 0;
  // never longer than three seconds, however restless the hand
  const free = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), Math.max(0, Math.min(from + 3000 - performance.now(), Math.max(450, from + (power.phone ? 700 : 2200) - performance.now())))); };
  // Capture before the scene can turn the same wheel event into a queued scroll.
  for (const type of ['wheel', 'touchmove']) addEventListener(type, (e) => { if (e.target.closest?.('dialog[open]')) return; e.preventDefault(); free(); }, { capture: true, passive: false, signal: stop.signal });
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
  if (opening.skip) { lay(null, false); enter(false); focusMain(); return; }
  // on a phone nothing lies over the page: the opening words are its first lines, read by the same thumb
  if (power.phone) {
    if (!chapter) scrollTo(0, 0);
    lay(chapter, withOpening); enter(false); return;
  }
  night.hidden = false; if (!ready && !$('dialog[open]')) night.focus({ preventScroll: true, focusVisible: false });
  opening.night?.stop();
  opening.night = opening.prelude(night, { calm: quiet.matches, ready, done() {
    night.classList.add('going'); night.inert = true;
    if (!quiet.matches) opening.release = settle();
    enter(false); $('#contents').focus({ preventScroll: true, focusVisible: false });
    opening.hide = setTimeout(() => { night.hidden = true; }, quiet.matches ? 0 : 3300);
  } });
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
  shutDoor(); opening.skip = false;
}
$('.skip').addEventListener('click', (e) => {
  if (!plain(e)) return;
  e.preventDefault();
  if (curtain.entered) return focusMain();
  skipOpening();
  if (!night.hidden) { opening.night?.stop(); night.hidden = true; shutDoor(); enter(false); focusMain(); }
});
const nav = navigation({
  entries, scenes, curtain, stage, lamps, shelfNow, redraw, run, straight, loadAtlas, land, pauseTune,
});
const { dive } = nav;
export const showProgramme = nav.showProgramme;

export function enterFromGate(intro) {
  if (curtain.entered) return;
  door.removeAttribute('aria-busy');
  door.classList.add('going');
  opening.prelude = intro;
  if (!intro && !power.phone) opening.skip = true;
  if (quiet.matches || opening.skip) {
    shutDoor();
    prelude();
    return;
  }
  opening.doorStart = setTimeout(prelude, 700);
  opening.doorEnd = setTimeout(shutDoor, 2300);
}

curtain.born = performance.now();
const saved = history.state?.stop, chapter = saved?.entered ? null : chapterAt(location.hash);
if (!opening.chosen && keep.get()) {
  lay(chapter, saved?.entered && saved.opening); enter(false, chapter);
  if (opening.skip) focusMain();
  // a browser lets sound begin only after a touch
  if (keep.get() === 'sound') addEventListener('pointerdown', function wakeSound(e) {
    if (voice.el.contains(e.target)) return;
    removeEventListener('pointerdown', wakeSound);
    if (keep.get() === 'sound' && !hall.on) ring(true);
  });
} else if (saved?.entered || (!saved && (chapter || noteAt(location.hash)))) straight(chapter, saved?.opening);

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
eggs({ scene: () => (active.name === 'chest' ? 'chest' : active.id ?? 'story'), busy: () => !curtain.entered || !!nav.open || !!nav.lid || globe.on, note: (x) => { if (hall.on) hall.key([1046.5, 1174.7, 1318.5, 1568, 1760, 2093][Math.min(5, Math.floor(x * 6))]); } });

// The globe is near the end. Neither its coastlines nor its canvas are needed
// at the door, in the prologue or while reading an earlier chapter.
function setupGlobe() {
  globeStarted = true;
  if (!surface && !small && !root.classList.contains('noball')) {
    small = ball($('#ball'), globe, () => quiet.matches);
    if (small) quiet.addEventListener('change', small.paint);
  }
  if (small) small.canvas.style.display = surface ? 'none' : '';
  map?.wrap?.();
}
function loadAtlas() {
  if (atlasRequest) return atlasRequest;
  atlasRequest = import('./globe.js').then(({ atlas }) => atlas({
    $, make, globe, dive, nearGlobe,
    canvasFor: () => surface ? canvas : small?.canvas,
    surface: () => surface || small,
    paint: () => { if (!surface) small?.paint(); if (!running) redraw(); },
    chosen: () => { named = performance.now(); read(); },
  })).then((result) => (map = result)).catch(() => {
    // Keep the search and point each country to its sources if data is offline.
    root.classList.add('noball'); $('#country').replaceChildren(); return null;
  });
  return atlasRequest;
}
// The country search can open from the programme long before the globe is visible.
const nearGlobe = new Promise((resolve) => {
  const start = () => { setupGlobe(); resolve(); };
  if (stage.contains(chapter)) return start();
  const watch = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) { watch.disconnect(); start(); }
  }, { rootMargin: '150% 0px' });
  watch.observe(stage);
});
nearGlobe.then(loadAtlas);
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
  const total = rows.length, labels = new Map(rows.map((row) => [row, fold(row.textContent)]));
  const filter = () => {
    const query = fold(input.value); let n = 0;
    for (const { el, rows } of groups.values()) {
      let found = 0;
      for (const row of rows) { row.hidden = !labels.get(row).includes(query); found += +!row.hidden; }
      el.hidden = !found; n += found;
    }
    count.textContent = count.dataset.caption.replace('{n}', n).replace('{total}', total) + (n ? '' : ' ' + count.dataset.empty);
  };
  input.addEventListener('input', filter); filter();
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-land]'), d = list.closest('dialog');
    if (!b || list.hasAttribute('aria-busy')) return;
    list.setAttribute('aria-busy', 'true');
    const result = await loadAtlas();
    list.removeAttribute('aria-busy');
    if (!d.open) return;
    if (!result) return location.assign(page(`sources.html#land-${b.dataset.land}`));
    d.addEventListener('close', () => result.country(b.dataset.land), { once: true });
    nav.shut(d);
  });
}
nav.follow();
run();
