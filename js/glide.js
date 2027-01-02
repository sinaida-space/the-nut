// @ts-check
// A wheel gives a distance in one blow. Here the page takes it the way a heavy thing moves:
// it gathers speed, runs, and settles. The distance passes through three equal lags in a row,
// so the speed draws a soft bell in place of a jolt, and never swings past the place it was sent to.
import { quiet } from './power.js';
import { clamp, frameSeconds } from './math.js';

// SLIP: a trackpad often ends a run with a pixel or two the other way. Only a longer push back is a change of mind.
const RATE = 11, LINE = 32, SLIP = 12;
/** The three lags after one frame. Exact for any step, so 60 and 120 Hz feel the same.
 * @param {number[]} lags @param {number} goal @param {number} seconds */
function settle(lags, goal, seconds) {
  const k = 1 - Math.exp(-seconds * RATE);
  let ahead = goal;
  return lags.map((v) => (ahead = v + (ahead - v) * k));
}

const root = document.documentElement, page = document.scrollingElement ?? root;
const animated = () => !root?.matches || root.matches('[data-entry="story"]:not(.waiting, .flat, .calm, .reading, .under, .lidded)');
/** @param {Element} el */
const room = (el) => el.scrollHeight - el.clientHeight;
/** @param {Element} el @param {number} by */
const free = (el, by) => (by < 0 ? el.scrollTop > 0.5 : el.scrollTop < room(el) - 1);

/** The box that this turn of the wheel should move, or nothing when the browser has to decide.
 * @param {EventTarget | null} from @param {number} by */
function mover(from, by) {
  if (!animated()) return null;
  if (from instanceof Element && from.closest?.('dialog[open]')) return null;
  for (let el = from instanceof Element ? from : null; el && el !== page && el !== document.body; el = el.parentElement) {
    const css = getComputedStyle(el);
    if (/auto|scroll/.test(css.overflowY) && room(el) > 1) {
      if (moves.has(el) || free(el, by)) return el;
      if (css.overscrollBehaviorY !== 'auto') return null;
    }
    if (el.matches('dialog[open], select, textarea')) return null;
  }
  if ([page, document.body].some((el) => /hidden|clip/.test(getComputedStyle(el).overflowY))) return null;
  return page;
}

/** @type {Map<Element, {goal: number, lags: number[], set: number, against: number}>} */
const moves = new Map();
let turn = 0, last = 0;
/** @param {number} now */
function frame(now) {
  // after a late frame the page goes on from where it stood instead of leaping to catch up
  const dt = Math.min(1 / 30, frameSeconds(now, last)); last = now;
  for (const [el, m] of moves) {
    // a link, a key or a drawn scrollbar has moved the page: the hand lets go
    if (!animated() || quiet.matches || !el.isConnected || Math.abs(el.scrollTop - m.set) > 2) { moves.delete(el); continue; }
    m.goal = clamp(m.goal, 0, room(el));
    m.lags = settle(m.lags, m.goal, dt);
    const at = m.lags[2], done = Math.abs(m.goal - at) < 0.3;
    el.scrollTo({ top: done ? m.goal : at, behavior: 'instant' });
    m.set = el.scrollTop;
    if (done) moves.delete(el);
  }
  turn = moves.size ? requestAnimationFrame(frame) : 0;
}

addEventListener('wheel', (e) => {
  if (e.defaultPrevented || !e.cancelable || quiet.matches || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  const by = e.deltaY * (e.deltaMode === 1 ? LINE : e.deltaMode === 2 ? innerHeight * 0.8 : 1);
  const el = mover(e.target, by);
  if (!by || !el) return;
  e.preventDefault();
  const at = el.scrollTop, m = moves.get(el) ?? { goal: at, lags: [at, at, at], set: at, against: 0 };
  // turning back answers at once: what was still owed is forgotten by all three lags,
  // or the page would run on towards the old place and then come back
  m.against = (m.goal - m.lags[2]) * by < 0 ? m.against + Math.abs(by) : 0;
  if (m.against > SLIP) { const here = m.lags[2]; m.goal = here; m.lags = [here, here, here]; m.against = 0; }
  m.goal = clamp(m.goal + by, 0, room(el));
  moves.set(el, m);
  if (!turn) { last = 0; turn = requestAnimationFrame(frame); }
}, { passive: false });
