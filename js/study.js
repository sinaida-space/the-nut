// The study: a picture turns a little while its page goes by. It stays in its field of the grid and never comes nearer.
import { start, walk } from './walk.js';
import { power, quiet } from './power.js';
const films = [...document.querySelectorAll('[data-film]')].map((box) => ({ box, from: +box.dataset.from, to: +box.dataset.to, pics: new Map(), seen: -1, canvas: null }));
const STEP = power.light ? 6 : power.phone ? 3 : 2, src = (f, k) => `media/${f.box.dataset.film}/${String(k).padStart(3, '0')}.webp`;
let again = 0;
function load(f) { for (let k = f.from; k <= f.to; k += STEP) if (!f.pics.has(k)) { const p = new Image(); p.decoding = 'async'; p.src = src(f, k); f.pics.set(k, p); p.decode().then(() => { p.ready = true; again ||= requestAnimationFrame(turn); }, () => {}); } }
function draw(f, at) {
  const k = f.from + Math.round(at * (f.to - f.from) / STEP) * STEP; let best = null, far = 1e9; for (const [n, p] of f.pics) if (p.ready && Math.abs(n - k) < far) { far = Math.abs(n - k); best = n; }
  if (best === null || best === f.seen) return; f.seen = best;
  const p = f.pics.get(best), c = f.canvas ??= f.box.appendChild(document.createElement('canvas')); if (c.width !== p.naturalWidth) { c.width = p.naturalWidth; c.height = p.naturalHeight; } c.getContext('2d').drawImage(p, 0, 0);
}
function turn() {
  again = 0;  if (quiet.matches) return;
  for (const f of films) {
    const r = f.box.getBoundingClientRect(), [a, size, all] = walk.on ? [r.left, r.width, innerWidth] : [r.top, r.height, innerHeight], at = 1 - (a + size) / (all + size);
    if (at > -0.4 && at < 1.2) { load(f); draw(f, Math.min(1, Math.max(0, at))); } else if (f.pics.size && (at < -1 || at > 2)) { for (const p of f.pics.values()) if (!p.ready) p.removeAttribute('src'); f.pics.clear(); f.canvas?.remove(); f.canvas = null; f.seen = -1; }
  }
}
start(() => {}, turn);
