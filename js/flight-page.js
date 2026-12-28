import { smooth } from './math.js';
import { drawingClock } from './frames.js';
// The page around the flight: scroll becomes time, words come and go, the picture keeps its pace.
import { flight } from './flight.js';
import { STILLS } from './flight-path.js';
import { cinema } from './cinema.js';
import { quiet } from './power.js';
const canvas = document.querySelector('#flight'), root = document.documentElement;
const lines = [...document.querySelectorAll('main section')].map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to }));

const asked = new URLSearchParams(location.search), fixed = asked.has('t') ? Math.min(1, Math.max(0, +asked.get('t') || 0)) : null;
let stage = null, film;
function readPage() {
  const place = root.classList.contains('ready') && scrollY > innerHeight && scrollY < document.querySelector('#way').offsetHeight
    ? lines.find(({ el }) => +el.style.opacity > 0)?.el : null;
  root.classList.remove('projecting', 'ready'); root.classList.add('plain');
  for (const { el } of lines) { el.style.opacity = ''; el.style.visibility = ''; }
  if (place) place.scrollIntoView({ block: 'center' });
}
if (!quiet.matches && !asked.has('read')) {
  root.classList.add('projecting');
  try { stage = await flight(canvas); if (stage) film = cinema(stage.gl, 'home'); }
  catch (e) { console.warn(e); }
}
if (!film || stage.gl.isContextLost()) readPage();
else {
  canvas.addEventListener('webglcontextlost', readPage, { once: true });
  root.classList.add('ready');
  const room = document.querySelector('#way'), progress = () => Math.min(1, Math.max(0, scrollY / Math.max(1, room.offsetHeight - innerHeight)));
  let at = fixed ?? progress(), last = 0, hand = [0, 0], ease = [0, 0], still = -1, melt = 0, slow = 0, seen = 0, dirty = true;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hand = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });
  const clock = drawingClock();
  let due = 0;
  const wake = () => { if (!due && !asked.has('sheet') && root.classList.contains('ready')) due = requestAnimationFrame(frame); };
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  addEventListener('resize', () => { dirty = true; wake(); });
  quiet.addEventListener('change', () => { dirty = true; still = -1; melt = 0; wake(); });
  const words = (t) => { for (const l of lines) { const v = l.from <= 0 ? 1 - smooth(l.to - 0.02, l.to, t) : l.to >= 1 ? smooth(l.from, l.from + 0.02, t) : smooth(l.from, l.from + 0.015, t) * (1 - smooth(l.to - 0.015, l.to, t)); l.el.style.opacity = v.toFixed(3); l.el.style.visibility = v < 0.01 ? 'hidden' : 'visible'; } };
  const frame = (now) => {
    due = 0;
    if (document.hidden || !root.classList.contains('ready') || scrollY > room.offsetHeight) return;
    if (!clock.due(now, quiet.matches || asked.has('still'))) return wake();
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
    const want = fixed ?? progress();
    if (quiet.matches || asked.has('still')) {
      // no motion: the nearest still, one dissolving into the next
      const i = STILLS.reduce((b, s, n) => (Math.abs(s - want) < Math.abs(STILLS[b] - want) ? n : b), 0);
      if (i !== still) { if (still >= 0) { stage.draw(STILLS[still], 4); stage.keep(); melt = 1; } still = i; dirty = true; }
      if (melt > 0 || dirty) { melt = Math.max(0, melt - dt / 0.6); stage.draw(STILLS[i], 4, [0, 0], melt); film.develop(); dirty = false; }
      words(STILLS[i]); if (melt > 0) wake(); return;
    }
    at += (want - at) * (1 - Math.exp(-dt * 5)); if (Math.abs(want - at) < 1e-5) at = want;
    ease = ease.map((v, i) => v + (hand[i] - v) * (1 - Math.exp(-dt * 2.5)));
    stage.draw(at, now / 1000, ease); film.load(at < 0.36 ? 'velvet' : at < 0.62 ? 'home' : at < 0.78 ? 'neon' : 'home'); film.develop(); words(at);
    // a slower machine gets a softer picture before it gets a slower one
    if (fixed === null && ++seen > 40) { slow += (clock.interval - slow) * 0.05; if (seen % 60 === 0 && slow > 36 && stage.scale > 0.5) { stage.scale = stage.scale * 0.88; slow = 16; } }
    wake();
  };
  wake();
  if (asked.has('probe')) window.stage = stage;
  // ?sheet=0,0.1,0.2 lays several moments side by side, for looking at framing
  if (asked.has('sheet')) {
    const list = asked.get('sheet').split(',', 36).map((v) => Math.min(1, Math.max(0, +v || 0))), n = Math.ceil(Math.sqrt(list.length)), board = Object.assign(document.createElement('canvas'), { width: innerWidth * 1.4, height: innerHeight * 1.4 * Math.ceil(list.length / n) / n }), c = board.getContext('2d');
    board.style.cssText = 'position:fixed;inset:0;width:100%;z-index:9;background:#223'; document.body.append(board);
    list.forEach((t, i) => { stage.draw(t, 4 + i); const w = board.width / n, h = w * innerHeight / innerWidth; c.drawImage(canvas, (i % n) * w, Math.floor(i / n) * h, w - 3, h - 3); c.fillStyle = '#fff'; c.font = '20px sans-serif'; c.fillText(t, (i % n) * w + 10, Math.floor(i / n) * h + 26); });
    board.dataset.done = 1;
  }
}
