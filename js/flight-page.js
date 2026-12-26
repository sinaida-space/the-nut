// The page around the flight: scroll becomes time, words come and go, the picture keeps its pace.
import { flight } from './flight.js';
import { STILLS } from './flight-path.js';
import { cinema } from './cinema.js';
import { quiet } from './power.js';
const canvas = document.querySelector('#flight'), root = document.documentElement;
const lines = [...document.querySelectorAll('main section')].map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const asked = new URLSearchParams(location.search), fixed = asked.has('t') ? +asked.get('t') : null;
let stage = null;
try { stage = await flight(canvas); } catch (e) { console.error(e); }
if (!stage) root.classList.add('plain');
else {
  root.classList.add('ready');
  const film = cinema(stage.gl, 'home');
  const room = document.querySelector('#way'), progress = () => Math.min(1, Math.max(0, scrollY / Math.max(1, room.offsetHeight - innerHeight)));
  let at = fixed ?? progress(), last = 0, hand = [0, 0], ease = [0, 0], still = -1, melt = 0, slow = 0, seen = 0, dirty = true;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hand = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });
  addEventListener('resize', () => { dirty = true; });
  quiet.addEventListener('change', () => { dirty = true; still = -1; melt = 0; });
  const words = (t) => { for (const l of lines) { const v = l.from <= 0 ? 1 - smooth(l.to - 0.02, l.to, t) : l.to >= 1 ? smooth(l.from, l.from + 0.02, t) : smooth(l.from, l.from + 0.015, t) * (1 - smooth(l.to - 0.015, l.to, t)); l.el.style.opacity = v.toFixed(3); l.el.style.visibility = v < 0.01 ? 'hidden' : 'visible'; } };
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
    const want = fixed ?? progress();
    if (quiet.matches || asked.has('still')) {
      // no motion: the nearest still, one dissolving into the next
      const i = STILLS.reduce((b, s, n) => (Math.abs(s - want) < Math.abs(STILLS[b] - want) ? n : b), 0);
      if (i !== still) { if (still >= 0) { stage.draw(STILLS[still], 4); stage.keep(); melt = 1; } still = i; dirty = true; }
      if (melt > 0 || dirty) { melt = Math.max(0, melt - dt / 0.6); stage.draw(STILLS[i], 4, [0, 0], melt); film.develop(); dirty = false; }
      words(STILLS[i]); return;
    }
    at += (want - at) * (1 - Math.exp(-dt * 5)); if (Math.abs(want - at) < 1e-5) at = want;
    ease = ease.map((v, i) => v + (hand[i] - v) * (1 - Math.exp(-dt * 2.5)));
    stage.draw(at, now / 1000, ease); film.load(at < 0.36 ? 'velvet' : at < 0.62 ? 'home' : at < 0.78 ? 'neon' : 'home'); film.develop(); words(at);
    // a slower machine gets a softer picture before it gets a slower one
    if (fixed === null && ++seen > 40) { slow += (dt * 1000 - slow) * 0.05; if (seen % 60 === 0 && slow > 36 && stage.scale > 0.5) { stage.scale = stage.scale * 0.88; slow = 16; } }
  };
  if (!asked.has('sheet')) requestAnimationFrame(frame);
  if (asked.has('probe')) window.stage = stage;
  // ?sheet=0,0.1,0.2 lays several moments side by side, for looking at framing
  if (asked.has('sheet')) {
    const list = asked.get('sheet').split(',').map(Number), n = Math.ceil(Math.sqrt(list.length)), board = Object.assign(document.createElement('canvas'), { width: innerWidth * 1.4, height: innerHeight * 1.4 * Math.ceil(list.length / n) / n }), c = board.getContext('2d');
    board.style.cssText = 'position:fixed;inset:0;width:100%;z-index:9;background:#223'; document.body.append(board);
    list.forEach((t, i) => { stage.draw(t, 4 + i); const w = board.width / n, h = w * innerHeight / innerWidth; c.drawImage(canvas, (i % n) * w, Math.floor(i / n) * h, w - 3, h - 3); c.fillStyle = '#fff'; c.font = '20px sans-serif'; c.fillText(t, (i % n) * w + 10, Math.floor(i / n) * h + 26); });
    board.dataset.done = 1;
  }
}
