import { smooth } from './math.js';
// Scroll is the clock of the evening. The ball stays still; the light and the snow in it change.
import { projector } from './cinema.js';
import { quiet } from './power.js';
import { plain } from './return.js';
import { linkNote } from './room-note.js';
const $ = (q) => document.querySelector(q), root = document.documentElement;
let canvas = $('#ball'), beam = null;
if (!quiet.matches) {
  try { beam = projector(canvas, 'velvet'); }
  catch {
    // A canvas that already owns a WebGL context cannot also accept a 2D one.
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas = fresh;
  }
}
const sheet = beam?.sheet ?? canvas, pen = sheet.getContext('2d', { alpha: false });
if (beam) canvas.addEventListener('webglcontextlost', () => {
  // The unfiltered scene is already on the 2D canvas. Keep the current passage.
  for (const attr of ['id', 'role', 'aria-label']) sheet.setAttribute(attr, canvas.getAttribute(attr));
  canvas.replaceWith(sheet);
  canvas = sheet;
  beam = null;
  dirty = true;
  wake();
}, { once: true });
const COUNT = 192, LAST = COUNT - 1, STILLS = [0, 0.11, 0.22, 0.47, 0.68, 0.84, 1];

const lines = [...document.querySelectorAll('main section')].map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
function words(t) {
  for (const l of lines) {
    const v = (l.from <= 0 ? 1 : smooth(l.from, l.from + 0.014, t)) * (l.to >= 1 ? 1 : 1 - smooth(l.to - 0.014, l.to, t));
    if (v === l.opacity) continue;
    l.opacity = v;
    l.el.style.opacity = v.toFixed(3);
    l.el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
  }
}
const reach = () => $('#way').offsetHeight - innerHeight, progress = () => Math.min(1, Math.max(0, scrollY / Math.max(1, reach())));

// A small window follows the reader. Each free slot serves the current scene first.
const small = navigator.connection?.saveData || Math.min(innerWidth, innerHeight) * Math.min(2, devicePixelRatio) < 860;
const folder = small ? 'media/evening/s' : 'media/evening';
const frames = new Map(), pending = new Set(), failed = new Set();
const programme = $('#programme');
let dirty = true, requested = 0, here = 0, painted = -1;
function wake() {
  if (!document.hidden && !programme.open && root.classList.contains('running')) requested ||= requestAnimationFrame(loop);
}
async function load(i) {
  pending.add(i);
  try {
    const response = await fetch(`${folder}/${String(i).padStart(3, '0')}.webp`);
    if (!response.ok) throw new Error(`frame ${i}: ${response.status}`);
    frames.set(i, await createImageBitmap(await response.blob()));
    if (frames.size > (small ? 8 : 14)) {
      const far = [...frames.keys()].sort((a, b) => Math.abs(b - here) - Math.abs(a - here))[0];
      frames.get(far).close();
      frames.delete(far);
    }
  } catch (error) {
    failed.add(i);
    console.warn(error.message);
  } finally {
    pending.delete(i);
    dirty = true;
    wake();
  }
}
function want(f) {
  here = f;
  const near = Math.round(f), radius = quiet.matches ? 0 : small ? 3 : 6;
  for (let k = 0; k <= radius && pending.size < 4; k++) {
    for (const i of [near + k, near - k]) {
      if (pending.size < 4 && i >= 0 && i < COUNT && !frames.has(i) && !pending.has(i) && !failed.has(i)) load(i);
    }
  }
  if (!frames.size && !pending.size) {
    root.classList.remove('running');
    root.classList.add('plain');
  }
}

// ---------- picture: the ball is centred at BALL in the frame and is WIDE across
const BALL = [0.688, 0.488], WIDE = 0.52;
function draw(f) {
  // While a neighbour decodes, several scroll positions can use the same
  // bitmap. Reuse its canvas and WebGL texture until the actual picture changes.
  if (!frames.size) return false;
  let picture = f;
  if (!frames.has(Math.floor(f)) || !frames.has(Math.ceil(f))) {
    let distance = Infinity;
    for (const i of frames.keys()) {
      const gap = Math.abs(i - f);
      if (gap < distance) { picture = i; distance = gap; }
    }
  }
  if (picture === painted) return false;
  const one = Math.floor(picture);
  // In portrait the ball fills the screen. The source frame extends well
  // beyond both edges, so a full 2x canvas can exceed its native resolution.
  const width = canvas.clientWidth, height = canvas.clientHeight, tall = width < height;
  const span = (tall ? 1.1 : 0.62) / WIDE;
  const limit = tall ? frames.get(one).width / Math.min(height * 1.6, width * span) : 1700 / width;
  const d = Math.min(2, devicePixelRatio, Math.max(1, limit)), W = Math.round(width * d), H = Math.round(height * d);
  if (sheet.width !== W || sheet.height !== H) { sheet.width = W; sheet.height = H; }
  const w = Math.min(H * 1.6 * (tall ? 1 : Math.max(1, Math.min(1.1, W / H / 1.6))), W * span), h = w / 1.6;
  const x = (tall ? W * 0.5 : W - w * WIDE / 2 - W * 0.05) - BALL[0] * w, y = H * (tall ? 0.62 : 0.5) - (tall ? BALL[1] : 0.49) * h;
  pen.fillStyle = '#000'; pen.fillRect(0, 0, W, H); pen.imageSmoothingQuality = 'high';
  pen.globalAlpha = 1; pen.drawImage(frames.get(one), x, y, w, h);
  if (picture > one) { pen.globalAlpha = picture - one; pen.drawImage(frames.get(one + 1), x, y, w, h); pen.globalAlpha = 1; }
  // the edges of the frame sink into the dark of the page
  const edge = (x0, y0, x1, y1, r) => { const g = pen.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(...r); }, m = w * 0.07;
  if (x > 0) edge(x, 0, x + m, 0, [x - 1, 0, m + 1, H]); if (x + w < W) edge(x + w, 0, x + w - m, 0, [x + w - m, 0, m + 1, H]);
  if (y > 0) edge(0, y, 0, y + m, [0, y - 1, W, m + 1]); if (y + h < H) edge(0, y + h, 0, y + h - m, [0, y + h - m, W, m + 1]);
  painted = picture;
  return true;
}
// ---------- notes: hover, focus or tap
const note = $('#note'); let open = null, held = false, wait = 0;
const shut = () => { clearTimeout(wait); if (!open) return; open.setAttribute('aria-expanded', 'false'); open.removeAttribute('aria-describedby'); note.hidden = true; open = null; held = false; };
function show(a) {
  clearTimeout(wait); if (open === a) return; shut(); open = a; note.replaceChildren(...$(`#ref-${a.dataset.ref}`).cloneNode(true).childNodes); note.hidden = false; a.setAttribute('aria-expanded', 'true'); a.setAttribute('aria-describedby', 'note');
  const r = a.getBoundingClientRect(), s = a.closest('section').getBoundingClientRect(), w = note.offsetWidth, h = note.offsetHeight, below = s.bottom + 14 + h < innerHeight;
  note.style.left = `${Math.max(16, Math.min(r.left, innerWidth - w - 16))}px`; note.style.top = `${below ? s.bottom + 14 : Math.max(12, s.top - h - 14)}px`;
}
const later = () => { if (!held) { clearTimeout(wait); wait = setTimeout(shut, 260); } };
for (const a of document.querySelectorAll('.ref')) {
  a.setAttribute('role', 'button'); a.setAttribute('aria-controls', 'note'); a.setAttribute('aria-expanded', 'false');
  a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(a); }); a.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') later(); });
  a.addEventListener('click', (e) => { if (!plain(e)) return; e.preventDefault(); if (open === a && held) shut(); else { show(a); held = true; } });
  a.addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); a.click(); } });
}
note.addEventListener('pointerenter', () => clearTimeout(wait)); note.addEventListener('pointerleave', later);
// Tab moves from the underlined words into the open note and back out
addEventListener('keydown', (e) => { if (e.key === 'Escape') { const a = open; shut(); a?.focus(); } if (e.key === 'Tab' && !e.shiftKey && open && document.activeElement === open) { e.preventDefault(); note.querySelector('a').focus(); } });
note.addEventListener('focusout', (e) => { if (!note.contains(e.relatedTarget)) shut(); });
addEventListener('pointerdown', (e) => { if (open && !note.contains(e.target) && !e.target.closest('.ref')) shut(); });
$('#open').addEventListener('click', shut);
addEventListener('hashchange', shut);
$('#shut').onclick = () => programme.close();
programme.addEventListener('close', wake);

root.classList.add(pen ? 'running' : 'plain');
linkNote(programme, $('#open'));
if (pen) words(progress());
let at = progress(), last = performance.now(), line = -1;
addEventListener('resize', () => { painted = -1; dirty = true; shut(); wake(); });
function paint(now, goal) {
  // The film grain changes 24 times a second. Always follow a moving scene.
  const grainChanged = Math.floor(now * 0.024) !== Math.floor(last * 0.024);
  const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000)); last = now;
  if (!dirty && at === goal && !grainChanged) return;
  if (quiet.matches) at = STILLS.reduce((b, s) => (Math.abs(s - goal) < Math.abs(b - goal) ? s : b));
  else { at += (goal - at) * (1 - Math.exp(-dt * 4.5)); if (Math.abs(goal - at) < 1e-5) at = goal; }
  const f = quiet.matches ? Math.round(at * LAST) : at * LAST, moving = f !== here;
  let changed = false;
  if (dirty || moving) {
    dirty = false;
    want(f);
    changed = draw(f);
    if (changed) root.classList.add('ready');
    words(at);
  }
  if (beam && painted >= 0 && (changed || moving || (!quiet.matches && grainChanged))) {
    beam.film.load(at < 0.3 ? 'velvet' : at < 0.56 ? 'home' : at < 0.8 ? 'neon' : 'home');
    beam.show(changed);
  }
  const l = lines.findIndex((x) => at >= x.from && at <= x.to); if (l !== line) { if (open && !note.contains(document.activeElement)) shut(); line = l; }
}
function loop(now) {
  requested = 0;
  if (document.hidden || programme.open) return;
  const goal = progress();
  paint(now, goal);
  if (!quiet.matches && (beam || at !== goal)) wake();
}
addEventListener('scroll', wake, { passive: true });
document.addEventListener('visibilitychange', wake);
quiet.addEventListener('change', () => { painted = -1; dirty = true; wake(); });
wake();
