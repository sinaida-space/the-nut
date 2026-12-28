import { smooth } from './math.js';
import { drawingClock } from './frames.js';
// Two scroll scenes: the adagio of the pas de deux, and the ending of the page.
import { opening, peak, breaking, answerBars, BEATS, LONG, HEAD } from './adagio-score.js';
import { say, ru } from './words.js';
import { PIECES, hertz } from './score.js';
import { STYLES, sound } from './sound.js';
import { LINES, lastAt, noteAt, page } from './page.js';
import { quiet as still } from './power.js';
import { linkNote } from './room-note.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];


PIECES.adagio = { level: 0.85, name: 'Pas de deux, bars 1 to 17', beats: 4, tempo: 69, bars: opening };
PIECES.adagioPeak = { level: 1.7, name: 'Pas de deux, bars 46 to 58', beats: 4, tempo: 69, bars: peak };
PIECES.adagioBreak = { ...PIECES.adagio, name: 'Pas de deux, the theme without its last note', bars: breaking };
PIECES.adagioAnswer = { ...PIECES.adagioPeak, name: 'Pas de deux, bars 55 to 58', bars: answerBars };
STYLES.adagio = { name: 'Adagio', level: 1.15, tempo: 0.93, hall: 0.95, dry: 0.62, top: 5200, wow: 0.0005, dust: 0.02, pad: 0.03, orbit: 0,
  lead: ['bow', 1.25, 0, [0.4, 0, -1.8]], reply: ['flute', 0.7, 0, [-1.1, 0.4, -2.6]], inner: ['harp', 0.5, 0, [-0.8, 0, -2.4]], bass: ['harp', 0.8, 0, [0.6, -0.3, -2.6]] };
STYLES.adagioPeak = { ...STYLES.adagio, name: 'Adagio, the return', top: 7000, hall: 1.05,
  lead: ['bow', 1.5, 0, [0.3, 0.1, -1.6]], reply: ['bow', 0.75, 0, [-1.2, 0, -2.6]], inner: ['harp', 0.42, 0, [-0.8, 0.3, -2.2]], bass: ['bow', 1, 0, [0.6, -0.3, -2.4]] };

STYLES.adagioBreak = STYLES.adagio; STYLES.adagioAnswer = STYLES.adagioPeak;

// ---- where the printed notes sound: [bar counted from the start of the passage, printed line] ----
const burn = (t, i) => (t < 0 ? 0 : (i === 5 ? 0.8 : 1) * smooth(0, 0.08, t) * (t < LONG[i] ? 1 - 0.3 * t / LONG[i] : 0.7 * Math.exp(-(t - LONG[i]) * 2.6)));
const SOUNDS = { adagio: [[3, 0], [7, 1]], adagioPeak: [[1, 2], [3, 2], [9, 2], [11, 2]] };
const FIRST = { adagio: 1, adagioPeak: 46 };

const player = sound(); let playing = null, zero = 0, stop = 0, reply = 0;
// the end of the page: 0 waits, 1 the theme breaks off, 2 asks, 3 the last note is given, 4 the orchestra answers
let act = 0, since = 0;
player.style('adagio');
player.heard((name) => {
  // the engine follows a passage with the next piece of the suite; the hall rings out and the sound stops here
  if (!PIECES[name].name.startsWith('Pas de deux')) { clearTimeout(stop); stop = setTimeout(silence, 3200); }
});
function silence() { clearTimeout(stop); clearTimeout(reply); if (act === 1) act = 0; player.set(false); playing = null; label(); wake(); }
function listen(name) {
  clearTimeout(stop);
  if (playing === name) return silence();
  const was = player.on;
  player.style(name); player.choose(name, true); if (!was) player.set(true);
  zero = player.context.currentTime + (was ? 0.4 : 0.8); playing = name; label(); wake();
}
const label = () => $$('[data-play]').forEach((b) => { b.dataset.word ??= b.textContent; b.textContent = playing === b.dataset.play ? say('Stop') : b.dataset.word; });
$$('[data-play]').forEach((b) => b.addEventListener('click', () => { listen(b.dataset.play); if (playing === 'adagioBreak') turnTo(1); }));
const beatNow = () => (playing ? (player.context.currentTime - zero) * PIECES[playing].tempo * STYLES[playing].tempo / 60 : -1);
document.addEventListener('visibilitychange', () => player.hush(document.hidden));

// ---- titles, dialogs, study controls ----
// Keep the research inline unless the browser can open it as a modal.
for (const note of $$('section.study-note')) {
  const b = $(`[data-open="${note.id}"]`), d = document.createElement('dialog');
  if (!d.showModal) { b.addEventListener('click', () => note.scrollIntoView()); continue; }
  d.id = note.id; d.className = note.className; d.setAttribute('aria-labelledby', note.getAttribute('aria-labelledby'));
  d.append(...note.childNodes); note.replaceWith(d);
  linkNote(d, b);
  $('.shut', d).addEventListener('click', () => d.close());
}
$$('#study button[data-to]').forEach((b) => b.addEventListener('click', () => { scrollTo({ top: $(`#${b.dataset.to}`).offsetTop, behavior: 'instant' }); wake(); }));
$('#line').addEventListener('click', (e) => { const author = $('#author'), on = author.hidden; author.hidden = !on; e.currentTarget.setAttribute('aria-pressed', on); if (compact.matches) author.closest('.words').scrollIntoView({ block: 'center' }); else scrollTo({ top: (($('#adagio').offsetHeight - innerHeight) * 0.47), behavior: 'instant' }); wake(); });

// ---- the last note ----
const FACTS = [[2, 11, say('1891. Tchaikovsky’s sister dies while he is writing this ballet.')], [12, 19, say('1892. Choreographer Marius Petipa loses his daughter. She was fifteen.')], [20, 27, say('December 1892. The premiere. The critics are harsh.')]];
const QUESTION = say('What do you still believe in?'), NAMES = ru ? ['соль', 'фа-диез', 'ми', 'ре', 'до', 'си', 'ля', 'соль'] : ['G', 'F sharp', 'E', 'D', 'C', 'B', 'A', 'G'], KEYS = ['G5', 'F#5', 'E5', 'D5', 'C5', 'B4', 'A4', 'G4'];
// eight notes sit on nine printed heads
const struck = LONG.map(() => -99), rubs = new Float32Array(9);
const now = () => performance.now() / 1000;
function turnTo(next) { act = next; since = now(); if (next < 2) { rubs.fill(0); struck.fill(-99); } }
const keys = NAMES.map((name, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', i === 7 ? say('The last note, G') : say('Note {i} of 8, {name}', { i: i + 1, name })); b.hidden = true;
  b.addEventListener('click', () => {
    if (act === 2 && i < 7) return;
    player.key(hertz(KEYS[i])); struck[HEAD[i]] = now(); rubs[HEAD[i]] = Math.min(1, rubs[HEAD[i]] + 0.6); if (i === 4) { struck[5] = struck[4] + 0.47; rubs[5] = rubs[4]; }
    // one note is given back, there is a breath, and the whole orchestra answers
    if (act === 2) { turnTo(3); if (playing) { clearTimeout(stop); playing = null; } reply = setTimeout(() => { turnTo(4); playing = null; listen('adagioAnswer'); }, 2600); }
    wake();
  });
  $('#keys').append(b); return b;
});

// ---- snow crystals behind the gold ----
// each view melts into the next one: from inside a crystal out to a single one in the dark
const VIEWS = [30, 36, 46, 88, 90, 92, 94], HOLD = 3.8, MELT = 2; let frost = null;
const flakes = () => frost ??= VIEWS.map((f) => { const m = new Image(); m.onload = wake; m.src = `media/frost/${String(f).padStart(3, '0')}.webp`; return m; });
const staff = $('#staff'), last = $('#last'), air = $('#air'), A = air.getContext('2d');
const compact = matchMedia('(max-width: 760px), (max-height: 520px), (max-aspect-ratio: 9/10)');
const score = staff.parentElement, passages = $$('#adagio .words'), positions = [0, 0.48, 0.86];
let ratio = 1;
function size() {
  ratio = Math.min(1.5, devicePixelRatio);
  for (const c of [staff, last]) { c.width = c.clientWidth * ratio; c.height = c.clientHeight * ratio; }
  air.width = air.clientWidth; air.height = air.clientHeight;
  if (ready) { sheet?.print(tall(), !compact.matches); back?.print(tall()); }
  wake();
}
function snowfall(t) {
  A.globalAlpha = 1; A.fillStyle = '#000'; A.fillRect(0, 0, air.width, air.height); if (t <= 0) return;
  const list = flakes(), n = Math.min(list.length - 1, Math.floor(t / HOLD)), k = Math.max(air.width / 1120, air.height / 700);
  for (const i of [n - 1, n]) {
    const m = list[i], age = t - i * HOLD; if (!m?.complete || !m.naturalWidth) continue;
    const w = 1120 * k * (1.04 + 0.2 * Math.exp(-age * 0.16)), h = w * 700 / 1120; A.globalAlpha = i < n || i === 0 ? 1 : smooth(0, MELT, age);
    A.drawImage(m, (air.width - w) / 2 + (i % 2 ? -1 : 1) * w * 0.014 * Math.exp(-age * 0.2), (air.height - h) / 2, w, h);
  }
  A.globalAlpha = 1;
}

// ---- the printed page ----
let sheet = null, back = null;
function readPage() {
  const place = sheet && scrollY > innerHeight && $$('.words').find((w) => {
    const b = w.getBoundingClientRect();
    return !w.inert && b.top < innerHeight && b.bottom > 0;
  });
  sheet = back = null;
  document.documentElement.classList.remove('printed');
  document.documentElement.classList.add('plain');
  for (const w of $$('.words')) appear(w, 1);
  if (place) place.scrollIntoView({ block: 'center' });
}
for (const c of [staff, last]) c.addEventListener('webglcontextlost', readPage, { once: true });
try { sheet = page(staff); if (sheet) back = page(last, true); } catch (e) { console.warn(e); }
if (sheet && back) document.documentElement.classList.add('printed');
else readPage();
const tall = () => staff.clientWidth / staff.clientHeight < 0.9;
if (sheet) document.fonts.load('640 100px Stahlbaum', ru ? 'Гаммаидётвнз,Почуэлдс' : 'Aflcomedpwnrtsuvy,').then(() => { ready = true; size(); }).catch(readPage);
// stops of the camera: scroll, middle of the view, width of the view, lean, turn, roll, blur
const [tearX, tearY] = noteAt(1, 5);
const WAY = [
  [-0.3, 21, 0.8, 50, 0.1, -0.1, 0.02, 1], [0.05, 21.5, -0.6, 47, 0.26, -0.05, 0.012, 2.2], [0.2, 27, 0.2, 38, 0.72, 0.16, -0.03, 5], [0.29, 34, 0, 26, 0.95, 0.3, -0.05, 7],
  [0.42, 30, -15.2, 37, 0.3, 0.05, 0.015, 1.6], [0.6, 30.5, -15.4, 35, 0.24, -0.03, 0.02, 1.6], [0.68, 24, -28, 42, 0.8, -0.2, 0.05, 5], [0.77, 22.5, -44, 50, 0.22, 0.05, -0.01, 2], [1, 22.5, -44.4, 47, 0.4, -0.05, 0.02, 2.6]];
const TALL = [
  [-0.3, 8.4, 0.6, 19.5, 0.06, -0.05, 0.02, 1], [0.05, 9, 0, 19, 0.22, -0.04, 0.012, 2], [0.2, 24, -1, 17, 0.6, 0.12, -0.03, 4], [0.29, 36, -2, 15, 0.75, 0.2, -0.04, 5],
  [0.42, 32, -16.2, 20, 0.2, 0.03, 0.01, 1.4], [0.6, 32, -16.5, 19.5, 0.18, -0.03, 0.015, 1.4], [0.68, 20, -26, 21, 0.6, -0.12, 0.04, 4], [0.77, 8.6, -41, 20, 0.16, 0.04, -0.01, 1.6], [1, 12, -42.5, 19, 0.3, -0.04, 0.02, 2]];
const along = (way, t) => { let i = 1; while (i < way.length - 1 && t > way[i][0]) i++; const a = way[i - 1], b = way[i], k = smooth(a[0], b[0], t); return a.map((v, j) => v + (b[j] - v) * k); };
let ready = false, torch = null, force = 0, behind = 0, candle = null, follow = 0, before = 0;
function notation(progress, time, into, playing) {
  const beat = playing ? beatNow() : -1, bar = playing ? Math.min(FIRST[playing] + PIECES[playing].bars.length - 1, FIRST[playing] + Math.max(0, Math.floor(beat / 4))) : 0;
  const narrow = compact.matches;
  if (narrow && playing) progress = positions[playing === 'adagioPeak' ? 2 : 0];
  const text = playing ? say('Bar {bar} of 74', { bar }) : say(progress < 0.31 ? 'The cellos, bars 4 and 8' : progress < 0.64 ? 'The note held across the beat' : 'The theme as it sounds in bar 55');
  if ($('#bars').textContent !== text) $('#bars').textContent = text;
  if (!sheet || !ready) return;
  const high = tall(), notes = new Float32Array(27); let now = null, line = progress > 0.66 ? 2 : narrow && (playing ? beat >= 7 * 4 - 0.6 : progress > 0.31) ? 1 : 0;
  if (playing) for (const [b, l] of SOUNDS[playing]) if (beat >= b * 4 - 0.6 && beat < b * 4 + 7) { now = beat - b * 4; line = l; }
  const [, x, y, wide, lean, turn, roll, blur] = narrow ? [0, 23, LINES[line].y + 2.5, 48, 0, 0, 0, 0] : along(high ? TALL : WAY, progress);
  LINES[line].steps.forEach((_, i) => { const t = now === null ? -1 : now - BEATS[i]; notes.set([...noteAt(line, i), burn(t, i) * (playing === 'adagioPeak' ? 1.25 : 0.85)], i * 3); });
  // the flame stands over the reader's place, and walks with the music while it sounds
  const step = Math.min(0.1, Math.max(0.001, time - before)); before = time;
  let goal = [x - wide * 0.1, y + (high ? 6 : 3.5), 8 + wide * 0.07];
  // away from the sounding line the flame stays with the reader, so the words there keep their light;
  // with reduced motion it stands still and only the notes light up
  const near = !narrow && !still.matches && (line === 2 ? progress > 0.7 : progress < 0.29);
  if (now !== null && near) { let i = 0; while (i < 7 && now > BEATS[i + 1]) i++; const k = smooth(BEATS[i], BEATS[i + 1], now), a = noteAt(line, i), b = noteAt(line, i + 1); goal = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + 1.6, 6]; }
  candle = !candle || still.matches ? goal : candle.map((v, i) => v + (goal[i] - v) * (1 - Math.exp(-step * 4)));
  const want = high && now !== null && near ? candle[0] - x : 0; follow += (want - follow) * (still.matches ? 1 : 1 - Math.exp(-step * 2.5));
  const f = still.matches ? 0 : Math.sin(time * 7.1) * 0.35 + Math.sin(time * 11.7 + 1) * 0.25 + Math.sin(time * 2.3) * 0.4, sway = still.matches ? 0 : 1;
  const fell = smooth(0.31, 0.37, progress) * (1 - smooth(0.63, 0.7, progress)), size = fell * (high ? 1.7 : 2.1);
  sheet.draw({ x: x + follow + sway * Math.sin(time * 0.23) * 0.25, y: y + sway * Math.sin(time * 0.31) * 0.15, wide, lean: lean + sway * Math.sin(time * 0.19) * 0.015, turn: turn + sway * Math.sin(time * 0.27) * 0.02, roll, blur: blur / 6, seconds: time,
    lamp: [candle[0] + f * 0.22, candle[1] + f * 0.12, candle[2] + f * 0.2], power: (2.7 + f * 0.09 + (playing === 'adagioPeak' && now !== null ? 0.5 : 0)) * (1 - smooth(0, 0.6, into)), drop: [tearX, tearY + 0.1, size], wet: fell, notes });
}

// the last scale: how the view and the flame stand in each act
function ending(time, into) {
  const high = tall(), beat = playing === 'adagioBreak' ? beatNow() : playing === 'adagioAnswer' ? beatNow() : -1;
  if (act === 1 && beat >= 32.4) turnTo(2);
  const t = now() - since;
  const P = Array.from({ length: 9 }, (_, i) => lastAt(i, high)), notes = new Float32Array(27), starts = act === 1 ? [4, 12, 20, 28] : act === 4 && playing ? [0, 8] : [];
  P.forEach((p, i) => {
    let v = 0; for (const s of starts) if (!(act === 1 && s === 28 && i === 8)) v = Math.max(v, burn(beat - s - BEATS[i], i) * (act === 4 ? 1.2 : 0.85));
    v = Math.max(v, burn((now() - struck[i]) * 1.07, i));
    // the note that is missing waits with a steady light
    if (i === 8 && act === 2) v = Math.max(v, smooth(1, 3.5, t) * (still.matches ? 0.55 : 0.5 + 0.1 * Math.sin(time * 1.3)));
    if (i === 0 && act === 0) v = 0.2;
    notes.set([...p, v], i * 3);
  });
  const whole = high ? [11.2, -4.4, 25, 0.16, 0.03, 0.01, 1] : [25.6, -0.6, 57, 0.4, -0.08, 0.02, 1.6], close = high ? [12.6, -7.2, 15.5, 0.3, -0.06, 0.02, 1.6] : [33.6, 3.4, 35, 0.46, 0.12, -0.02, 2.4];
  const near = act === 1 ? smooth(26, 34, beat) : act === 2 || act === 3 ? 1 : act === 4 ? 1 - smooth(0, still.matches ? 0.01 : 5, t) : 0, v = whole.map((a, i) => a + (close[i] - a) * near);
  const [x, y, wide, lean, turn, roll, blur] = v, L = P[8], sway = still.matches ? 0 : 1, f = sway * (Math.sin(time * 7.1) * 0.35 + Math.sin(time * 11.7 + 1) * 0.25 + Math.sin(time * 2.3) * 0.4);
  let goal = [x - wide * 0.12, y + (high ? 5 : 4), 8 + wide * 0.09], power = 2.6;
  if (act === 1 && !still.matches) { const s = starts.findLast((s) => beat >= s) ?? 4, n = beat - s; if (n >= 0) { let i = 0; while (i < 7 && n > BEATS[i + 1]) i++; const k = smooth(BEATS[i], BEATS[i + 1], n), a = P[i], b = P[i + 1]; goal = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + 2, 7]; } }
  // voice by voice the light goes down with the music, until one note is left
  if (act === 1) power = 2.6 - 0.75 * smooth(12, 14, beat) - 0.75 * smooth(20, 22, beat) - 0.85 * smooth(29, 32, beat);
  if (act === 2 || act === 3) { goal = [L[0] + 0.6, L[1] + 1.6, 3.4]; power = 0.25 + 0.3 * smooth(0.5, 3, t) * (act === 2) + 0.5 * (act === 3); }
  if (act === 4) { goal = [x + (still.matches ? 0 : Math.sin(time * 0.22) * wide * 0.22), y + (high ? 6 : 4.5), 9 + wide * 0.1]; power = 0.6 + 4.6 * smooth(0, 1.2, t) - 0.8 * smooth(12, 22, t); }
  const step = Math.min(0.1, Math.max(0.001, time - behind)); behind = time;
  torch = !torch || still.matches ? goal : torch.map((a, i) => a + (goal[i] - a) * (1 - Math.exp(-step * (act === 4 ? 1.5 : 4)))); force += (power - force) * (still.matches ? 1 : 1 - Math.exp(-step * 3));
  const view = { x: x + sway * Math.sin(time * 0.23) * 0.2, y: y + sway * Math.sin(time * 0.31) * 0.12, wide, lean: lean + sway * Math.sin(time * 0.19) * 0.012, turn: turn + sway * Math.sin(time * 0.27) * 0.02, roll, blur: blur / 6, seconds: time,
    lamp: [torch[0] + f * 0.2, torch[1] + f * 0.1, torch[2] + f * 0.16], power: Math.max(0, force + f * 0.07) * into, drop: [0, 0, 0], wet: 0, notes, rubs, dark: act === 1 ? 0.7 * smooth(28, 33, beat) : act === 2 || act === 3 ? 0.7 : act === 4 ? 0.7 * (1 - smooth(0, 2, t)) : 0, bare: act === 4 ? smooth(0, still.matches ? 0.01 : 5, t) : 0 };
  if (back && ready) back.draw(view);
  const fall = act === 4 ? (still.matches ? 40 : t) : 0; if (back && (fall > 0 || air.dataset.on)) { snowfall(fall); air.style.opacity = still.matches ? 0.8 : (0.8 * smooth(0.5, 5, fall)).toFixed(3); air.dataset.on = fall > 0 ? 1 : ''; } if (back && act === 1 && beat > 8) flakes();
  // the buttons lie over the printed heads
  keys.forEach((b, i) => { const on = act === 4 || (act === 2 && i === 7 && t > 1); if (b.hidden === on) { b.hidden = !on; if (on && i === 7 && act === 2 && document.activeElement === document.body) b.focus({ preventScroll: true }); } if (on && back) { const [a, c] = back.where(view, P[HEAD[i]]); b.style.left = `${(a * 100).toFixed(2)}%`; b.style.top = `${(c * 100).toFixed(2)}%`; } });
  // the words
  const say = $('#said'); let text = '', on = 0;
  if (act === 1) for (const [a, b, line] of FACTS) if (beat >= a && beat < b) { text = line; on = still.matches ? 1 : smooth(a, a + 1.4, beat) * (1 - smooth(b - 1.2, b, beat)); }
  if (act === 2) { text = QUESTION; on = still.matches ? +(t > 1.5) : smooth(1.6, 4, t); }
  if (act === 3) { text = QUESTION; on = still.matches ? 0 : 1 - smooth(0, 1.2, t); }
  if (say.textContent !== text) { say.textContent = text; say.classList.toggle('asks', text === QUESTION); } say.style.opacity = on.toFixed(3);
}

// words come out of the mist and go back into it
function appear(el, on) { el.style.opacity = on.toFixed(3); el.inert = on < 0.25; const fixed = still.matches || compact.matches, blur = fixed ? 0 : (1 - on) * 14; el.style.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none'; el.style.transform = fixed ? '' : `translateX(${((1 - on) * -34).toFixed(1)}px)`; }
const span = (t, a, b, soft) => (still.matches ? +(t >= a - soft / 2 && t < b + soft / 2) : smooth(a - soft, a, t) * (1 - smooth(b, b + soft, t)));

const clock = drawingClock();
let due = 0;
function wake() { if (!due) due = requestAnimationFrame(paint); }
function paint(at) {
  due = 0;
  if (!sheet) {
    if (act || keys.some((b) => !b.hidden)) ending(0, 1);
    if (player.on) player.follow(0, 0);
    if (playing || player.on || act === 2 || act === 3) wake();
    return;
  }
  if (!clock.due(at, still.matches || !!playing || player.on || act === 2 || act === 3)) return wake();
  const narrow = compact.matches, time = still.matches ? 0 : at / 1000, parts = $$('.scene').map((s) => { const b = s.getBoundingClientRect(); return [s, -b.top / Math.max(1, b.height - innerHeight), b]; });
  const [, first] = parts[0], [, , box] = parts[1], into = smooth(0.9, 0.1, box.top / innerHeight);
  for (const [sec, t, b] of parts) {
    if (narrow) for (const w of $$('.words', sec)) appear(w, 1);
    if (b.bottom < 1 || b.top > innerHeight - 1) continue;
    if (!narrow) for (const w of $$('.words', sec)) appear(w, sec.id === 'end' ? into * (act === 0) : span(t, +w.dataset.from, +w.dataset.to, 0.05));
    if (sec.id === 'adagio') {
      const edge = narrow ? score.getBoundingClientRect().bottom + 24 : 0;
      const passage = narrow ? passages.findLastIndex((w) => w.getBoundingClientRect().top <= edge) : -1;
      notation(narrow ? positions[Math.max(0, passage)] : first, time, narrow ? 0 : into, SOUNDS[playing] ? playing : null);
    } else ending(time, narrow ? 1 : into);
  }
  // sound leaves with its scene, and the end begins again for the next visit
  const mine = playing === 'adagio' || playing === 'adagioPeak'; if (mine && box.top < innerHeight * 0.35) silence();
  if (box.top > innerHeight * 0.6 && act) { if (!mine) silence(); clearTimeout(reply); turnTo(0); }
  if (player.on) player.follow(0, 0);
  const visible = box.bottom > 0 && !$('dialog[open]');
  if ((visible && !still.matches) || playing || player.on || act === 2 || act === 3) wake();
}
size(); addEventListener('resize', size); addEventListener('scroll', wake, { passive: true });
still.addEventListener('change', wake);
for (const d of $$('dialog')) d.addEventListener('close', wake);
document.documentElement.classList.add('listening');
if (!due) due = requestAnimationFrame(paint);
// a small door for checks from the console
window.adagio = { turnTo, get act() { return act; }, player, opening, peak, PIECES, STYLES, sound, listen, beatNow, get playing() { return playing; } };
