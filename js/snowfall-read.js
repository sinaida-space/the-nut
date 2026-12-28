// The reading part: a camera over the glass crystal. Scrolling down carries it sideways along one arm,
// through the warm core and down another arm; later the same glass breaks and it drifts between the pieces.
// Places are counted on the picture, which is 1400 units wide and 630 high.
import { clamp, smooth } from './math.js';
import { quiet } from './power.js';
import { drawingClock } from './frames.js';
const read = document.querySelector('#read'), forced = new URLSearchParams(location.search).has('still');
const picture = (name, left, top, scale) => ({ src: `media/snowfall/glass-${name}.webp`, left, top, scale, img: null });
const RUNS = {
  // length in screens; path: [moment, x, y, how many units of height the screen shows, which text has to fit]
  walk: { length: 10.5, first: picture('near', 200, 219.93, 4.165), path: [[0, 332, 330, 144, 0], [0.08, 336, 332, 144, 0], [0.18, 392, 366, 144, 1], [0.28, 480, 318, 144, 2], [0.38, 550, 356, 144, 3], [0.48, 640, 302, 144, 4], [0.58, 765, 350, 144, 5], [0.65, 770, 358, 144, 5], [0.74, 652, 458, 144, 6], [0.8, 653, 468, 144, 7], [0.85, 655, 484, 144, 9], [0.89, 654, 505, 144, 8], [0.95, 650, 545, 144, 10], [1, 650, 553, 144, 10]] },
  break: { length: 9.5, first: picture('whole', 0, 0, 2000 / 1400), then: picture('broken', 0, 0, 3200 / 1400), melt: [0.1, 0.17], path: [[0, 500, 315, 600, 0], [0.1, 505, 315, 590, 0], [0.2, 440, 372, 300], [0.3, 440, 390, 250, 1], [0.44, 690, 205, 250, 2], [0.58, 720, 400, 250, 3], [0.72, 1010, 330, 250, 4], [0.88, 1170, 250, 250, 5], [1, 1185, 256, 250, 5]] },
};
// a curve through the keys that keeps its speed over every joint
const along = (path, t) => {
  let i = 0; while (i < path.length - 2 && t > path[i + 1][0]) i++;
  const key = (k) => path[clamp(k, 0, path.length - 1)], a = key(i), b = key(i + 1), o = key(i - 1), e = key(i + 2), h = b[0] - a[0], k = clamp((t - a[0]) / h), k2 = k * k, k3 = k2 * k;
  return [1, 2, 3].map((n) => { const s = (p, q) => (q[0] === p[0] ? 0 : (q[n] - p[n]) / (q[0] - p[0]) * h); return (2 * k3 - 3 * k2 + 1) * a[n] + (k3 - 2 * k2 + k) * (i ? s(o, b) : 0) + (3 * k2 - 2 * k3) * b[n] + (k3 - k2) * (i < path.length - 2 ? s(a, e) : 0); });
};

const runs = Object.entries(RUNS).map(([id, plan]) => {
  const el = document.getElementById(id), stage = el.querySelector('.stage'), canvas = stage.querySelector('canvas');
  return { ...plan, el, stage, canvas, pen: canvas.getContext('2d'), texts: [...stage.querySelectorAll('[data-at]')].map((node) => ({ node, wide: node.dataset.at.split(' ').map(Number), small: (node.dataset.small ?? node.dataset.at).split(' ').map(Number) })), W: 0, H: 0, near: false };
});
const unit = (r, span) => (r.tall ? r.H / span : Math.max(r.W / (span * 1.6), r.H / span));
const REST = 0.4; // how long a phone stays with the last text
const view = (r, t) => {
  if (!r.tall) { const [x, y, span] = along(r.keys, t); return { x, y, u: unit(r, span) }; }
  // on a phone the camera stops at every text and glides to the next one
  const n = r.stops.length, f = Math.min(n - 1, t * (n - 1 + REST)), i = Math.min(n - 2, Math.floor(f)), k = smooth(0.3, 0.86, f - i), a = r.stops[i], b = r.stops[i + 1];
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, u: a.u * (b.u / a.u) ** k };
};
function measure() {
  const on = document.documentElement.classList.contains('ready') && !quiet.matches && !forced && innerHeight >= 560 && runs.every((r) => r.pen);
  read.classList.toggle('glide', on); read.classList.toggle('flow', !on);
  for (const r of runs) {
    if (!on) { r.el.style.height = ''; for (const p of r.texts) p.node.style.transform = p.node.style.opacity = ''; continue; }
    r.W = r.stage.clientWidth; r.H = Math.min(innerHeight, r.stage.clientHeight); r.tall = r.W < 760 || r.W < r.H * 0.9;
    r.el.style.height = `${Math.round((r.tall ? r.texts.length * 0.95 + 0.6 : r.length) * r.H)}px`;
    const k = Math.min(devicePixelRatio || 1, 1.5); r.canvas.width = Math.round(r.W * k); r.canvas.height = Math.round(r.stage.clientHeight * k); r.k = k;
    for (const p of r.texts) { p.at = r.tall ? p.small : p.wide; p.w = p.node.offsetWidth; p.h = p.node.offsetHeight; }
    if (r.tall) r.stops = r.texts.map((p, i) => { const u = r.H / (r.then && i === 0 ? 480 : r.path.at(-1)[3]); return { x: p.at[0] + p.w / 2 / u, y: p.at[1] + p.h / 2 / u - r.H * 0.09 / u, u }; });
    // on any other shape of screen the camera steps aside just enough to show its text whole
    r.keys = r.path.map(([t, x, y, span, i]) => {
      if (i === undefined) return [t, x, y, span];
      const p = r.texts[i], u = unit(r, span), fit = (c, at, size, room, m) => Math.min(at - m / u + room / 2 / u, Math.max(c, at + (size + m) / u - room / 2 / u));
      return [t, fit(x, p.at[0], p.w, r.W, r.W * 0.04), fit(y, p.at[1], p.h, r.H, r.H * 0.06), span];
    });
    r.top = r.el.getBoundingClientRect().top + scrollY; r.come = clamp((scrollY - r.top) / r.H + 1); draw(r, inside(r, scrollY), 0);
  }
  if (on) wake();
}
const load = (r) => { for (const p of [r.first, r.then]) if (p && !p.img) { const img = p.img = new Image(); img.src = p.src; img.decode().then(() => { p.ready = true; wake(); }, () => {}); } };
function draw(r, t, time) {
  const v = view(r, t), { pen, k } = r, X = r.W / 2, Y = r.H / 2, sway = Math.sin(time * 0.23) * 0.7, rise = Math.sin(time * 0.31) * 0.5;
  pen.globalAlpha = 1; pen.fillStyle = '#050918'; pen.fillRect(0, 0, r.canvas.width, r.canvas.height);
  const lay = (p, alpha) => { if (!p?.ready || alpha <= 0) return; const s = v.u * k / p.scale; pen.globalAlpha = alpha; pen.drawImage(p.img, (X + (p.left - v.x + sway) * v.u) * k, (Y + (p.top - v.y + rise) * v.u) * k, p.img.naturalWidth * s, p.img.naturalHeight * s); };
  const m = r.then ? smooth(...(r.tall ? [0.4 / (r.stops.length - 1 + REST), 0.75 / (r.stops.length - 1 + REST)] : r.melt), t) : 0;
  if (m < 1) lay(r.first, 1); lay(r.then, m);
  // the causes appear once the pieces have parted
  const apart = r.then ? (r.tall ? smooth(0.55, 1, m) : smooth(400, 290, Math.max(r.H, r.W / 1.6) / v.u)) : 1;
  for (const [i, p] of r.texts.entries()) { p.node.style.opacity = i ? (apart * smooth(0.8, 1, r.come ?? 1)).toFixed(3) : r.then && r.tall ? (1 - smooth(0, 0.45, m)).toFixed(3) : ''; p.node.style.transform = `translate(${(X + (p.at[0] - v.x) * v.u).toFixed(2)}px, ${(Y + (p.at[1] - v.y) * v.u).toFixed(2)}px)`; }
}
const clock = drawingClock();
let pos = scrollY, awake = false, last = 0;
const inside = (r, y) => clamp((y - r.top) / Math.max(1, r.el.offsetHeight - r.H));
function frame(now) {
  if (!read.classList.contains('glide') || document.hidden || !runs.some((r) => r.near)) { awake = false; return; }
  requestAnimationFrame(frame);
  if (!clock.due(now, pos !== scrollY)) return;
  const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; pos += (scrollY - pos) * (1 - Math.exp(-dt * 7)); if (Math.abs(scrollY - pos) < 0.2 || Math.abs(scrollY - pos) > innerHeight * 3) pos = scrollY;
  for (const r of runs) {
    if (!r.near) continue;
    r.top = r.el.getBoundingClientRect().top + scrollY;
    // the picture surfaces out of the dark and sinks back into it
    const come = r.come = clamp((scrollY - r.top) / r.H + 1), go = clamp((r.top + r.el.offsetHeight - scrollY) / r.H);
    r.canvas.style.setProperty('--rise', `${((1 - come) * 90).toFixed(1)}%`); r.canvas.style.setProperty('--set', `${(100 - (1 - go) * 90).toFixed(1)}%`);
    r.canvas.classList.toggle('edge', come < 1 || go < 1);
    draw(r, inside(r, pos), now / 1000);
  }
}
const wake = () => { if (!awake) { awake = true; last = performance.now(); pos = scrollY; requestAnimationFrame(frame); } };
const seen = new IntersectionObserver((list) => { for (const e of list) runs.find((q) => q.el === e.target).near = e.isIntersecting; if (runs.some((r) => r.near)) wake(); }, { rootMargin: '20%' }); runs.forEach((r) => seen.observe(r.el));
const soon = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting && read.classList.contains('glide')) load(runs.find((q) => q.el === e.target)); }, { rootMargin: '300%' });
// the keyboard takes the camera along: a link that gets the focus is brought into the picture
const moment = (r, p) => {
  if (r.tall) return r.texts.indexOf(p) / (r.texts.length - 1 + REST);
  let best = 0, least = Infinity; for (let i = 0; i <= 200; i++) { const v = view(r, i / 200), dx = ((p.at[0] - v.x) * v.u + p.w / 2) / r.W, dy = ((p.at[1] - v.y) * v.u + p.h / 2) / r.H, d = dx * dx + dy * dy; if (d < least) { least = d; best = i / 200; } }
  return best;
};
read.addEventListener('focusin', (e) => {
  if (!read.classList.contains('glide') || !e.target.matches(':focus-visible')) return;
  for (const r of runs) { const p = r.texts.find((q) => q.node.contains(e.target)); if (p) { const top = r.el.getBoundingClientRect().top + scrollY; scrollTo({ top: top + moment(r, p) * (r.el.offsetHeight - r.H), behavior: 'instant' }); } }
});
let width = 0, height = 0, wait = 0;
const again = () => { // a phone's address bar changes the height a little all the time
  if (innerWidth === width && Math.abs(innerHeight - height) < 120) return; width = innerWidth; height = innerHeight; measure(); runs.forEach((r) => { soon.unobserve(r.el); soon.observe(r.el); });
};
addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(again, 120); });
quiet.addEventListener('change', () => { width = 0; again(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
document.querySelector('#snow').addEventListener('webglcontextlost', measure, { once: true });
again(); document.fonts.ready.then(measure);

// Je suis le spectre d'une rose que tu portais hier au bal.
