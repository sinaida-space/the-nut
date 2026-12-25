// Scroll is the clock of the evening. The ball stays still; the light and the snow in it change.
import { projector } from './cinema.js';
const $ = (q) => document.querySelector(q), canvas = $('#ball'), beam = projector(canvas, 'velvet'), sheet = beam?.sheet ?? canvas, pen = sheet.getContext('2d', { alpha: false }), root = document.documentElement, quiet = matchMedia('(prefers-reduced-motion: reduce)');
const COUNT = 192, LAST = COUNT - 1, STILLS = [0, 0.11, 0.22, 0.47, 0.68, 0.84, 1];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lines = [...document.querySelectorAll('main section')].map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
const words = (t) => { for (const l of lines) { const v = (l.from <= 0 ? 1 : smooth(l.from, l.from + 0.014, t)) * (l.to >= 1 ? 1 : 1 - smooth(l.to - 0.014, l.to, t)); l.el.style.opacity = v.toFixed(3); l.el.style.visibility = v < 0.01 ? 'hidden' : 'visible'; } };
const reach = () => $('#way').offsetHeight - innerHeight, progress = () => Math.min(1, Math.max(0, scrollY / Math.max(1, reach())));

// ---------- frames: files are kept packed, only the ones near the present moment are unpacked
const folder = Math.min(innerWidth, innerHeight) * Math.min(2, devicePixelRatio) < 860 ? 'media/evening/s' : 'media/evening', packed = new Array(COUNT), open_ = new Map(), busy = new Set();
let here = 0, dirty = true;
async function fetchFrame(i) { if (packed[i]) return true; const r = await fetch(`${folder}/${String(i).padStart(3, '0')}.webp`); if (!r.ok) throw new Error(`frame ${i}: ${r.status}`); packed[i] = await r.blob(); return true; }
async function unpack(i) {
  if (!packed[i] || open_.has(i) || busy.has(i)) return; busy.add(i);
  try { open_.set(i, await createImageBitmap(packed[i])); dirty = true; } finally { busy.delete(i); }
  if (open_.size > 26) { const far = [...open_.keys()].sort((a, b) => Math.abs(b - here) - Math.abs(a - here))[0]; open_.get(far).close(); open_.delete(far); }
}
// the whole evening arrives coarse first, then fills in
const order = [...new Set([16, 8, 4, 2, 1].flatMap((s) => Array.from({ length: Math.ceil(COUNT / s) }, (_, i) => i * s)).concat(LAST))];
async function fill() { const queue = order.slice(); await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) { const i = queue.shift(); try { await fetchFrame(i); if (Math.abs(i - here) < 9) dirty = true; } catch (e) { console.warn(e.message); } } })); }
const nearest = (f, has) => { let best = -1; for (let i = 0; i < COUNT; i++) if (has(i) && (best < 0 || Math.abs(i - f) < Math.abs(best - f))) best = i; return best; };

// ---------- picture: the ball is centred at BALL in the frame and is WIDE across
const BALL = [0.688, 0.488], WIDE = 0.52;
function draw(f) {
  // more canvas pixels than the frames hold only cost time
  const d = Math.min(2, devicePixelRatio, Math.max(1, 1700 / canvas.clientWidth)), W = Math.round(canvas.clientWidth * d), H = Math.round(canvas.clientHeight * d);
  if (sheet.width !== W || sheet.height !== H) { sheet.width = W; sheet.height = H; }
  const tall = W < H, w = Math.min(H * 1.6 * (tall ? 1 : Math.max(1, Math.min(1.1, W / H / 1.6))), W * (tall ? 1.1 : 0.62) / WIDE), h = w / 1.6;
  const x = (tall ? W * 0.5 : W - w * WIDE / 2 - W * 0.05) - BALL[0] * w, y = H * (tall ? 0.62 : 0.5) - (tall ? BALL[1] : 0.49) * h;
  pen.fillStyle = '#000'; pen.fillRect(0, 0, W, H); pen.imageSmoothingQuality = 'high';
  const a = Math.floor(f), b = Math.min(LAST, a + 1), exact = open_.has(a) && open_.has(b), one = exact ? a : nearest(f, (i) => open_.has(i));
  if (one < 0) return false;
  pen.globalAlpha = 1; pen.drawImage(open_.get(one), x, y, w, h);
  if (exact && f > a) { pen.globalAlpha = f - a; pen.drawImage(open_.get(b), x, y, w, h); pen.globalAlpha = 1; }
  // the edges of the frame sink into the dark of the page
  const edge = (x0, y0, x1, y1, r) => { const g = pen.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(...r); }, m = w * 0.07;
  if (x > 0) edge(x, 0, x + m, 0, [x - 1, 0, m + 1, H]); if (x + w < W) edge(x + w, 0, x + w - m, 0, [x + w - m, 0, m + 1, H]);
  if (y > 0) edge(0, y, 0, y + m, [0, y - 1, W, m + 1]); if (y + h < H) edge(0, y + h, 0, y + h - m, [0, y + h - m, W, m + 1]);
  return true;
}
function want(f) {
  here = f; const ahead = [];
  for (let k = 0; k < 9; k++) ahead.push(Math.floor(f) - k, Math.floor(f) + 1 + k);
  let any = false; for (const i of ahead) if (i >= 0 && i < COUNT && packed[i]) { any = true; if (busy.size < 4) unpack(i); }
  if (!any) { const i = nearest(f, (n) => packed[n]); if (i >= 0) unpack(i); }
}

// ---------- notes: hover, focus or tap
const note = $('#note'); let open = null, held = false, wait = 0;
const shut = () => { clearTimeout(wait); if (!open) return; open.removeAttribute('aria-expanded'); open.removeAttribute('aria-describedby'); note.hidden = true; open = null; held = false; };
function show(a) {
  clearTimeout(wait); if (open === a) return; shut(); open = a; note.innerHTML = $(`#ref-${a.dataset.ref}`).innerHTML; note.hidden = false; a.setAttribute('aria-expanded', 'true'); a.setAttribute('aria-describedby', 'note');
  const r = a.getBoundingClientRect(), s = a.closest('section').getBoundingClientRect(), w = note.offsetWidth, h = note.offsetHeight, below = s.bottom + 14 + h < innerHeight;
  note.style.left = `${Math.max(16, Math.min(r.left, innerWidth - w - 16))}px`; note.style.top = `${below ? s.bottom + 14 : Math.max(12, s.top - h - 14)}px`;
}
const later = () => { if (!held) { clearTimeout(wait); wait = setTimeout(shut, 260); } };
for (const a of document.querySelectorAll('.ref')) {
  a.setAttribute('role', 'button');
  a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(a); }); a.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') later(); });
  a.addEventListener('click', (e) => { e.preventDefault(); if (open === a && held) shut(); else { show(a); held = true; } });
  a.addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); a.click(); } });
}
note.addEventListener('pointerenter', () => clearTimeout(wait)); note.addEventListener('pointerleave', later);
// Tab moves from the underlined words into the open note and back out
addEventListener('keydown', (e) => { if (e.key === 'Escape') { const a = open; shut(); a?.focus(); } if (e.key === 'Tab' && !e.shiftKey && open && document.activeElement === open) { e.preventDefault(); note.querySelector('a').focus(); } });
note.addEventListener('focusout', (e) => { if (!note.contains(e.relatedTarget)) shut(); });
addEventListener('pointerdown', (e) => { if (open && !note.contains(e.target) && !e.target.closest('.ref')) shut(); });
$('#open').onclick = () => { shut(); $('#programme').showModal(); }; $('#shut').onclick = () => $('#programme').close();

words(progress());
let at = progress(), last = performance.now(), drawn = -1, line = -1;
addEventListener('resize', () => { dirty = true; shut(); });
function paint(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000)), goal = progress(); last = now;
  if (quiet.matches) at = STILLS.reduce((b, s) => (Math.abs(s - goal) < Math.abs(b - goal) ? s : b));
  else { at += (goal - at) * (1 - Math.exp(-dt * 4.5)); if (Math.abs(goal - at) < 1e-5) at = goal; }
  const f = at * LAST; want(quiet.matches ? Math.round(f) : f);
  let changed = false;
  if (dirty || f !== drawn) { dirty = false; if (draw(quiet.matches ? Math.round(f) : f)) { drawn = f; changed = true; root.classList.add('ready'); } words(at); }
  if (beam && drawn >= 0 && (changed || !quiet.matches)) { beam.film.load(at < 0.3 ? 'velvet' : at < 0.56 ? 'home' : at < 0.8 ? 'neon' : 'home'); beam.show(changed); }
  const l = lines.findIndex((x) => at >= x.from && at <= x.to); if (l !== line) { if (open && !note.contains(document.activeElement)) shut(); line = l; }
}
const loop = (now) => { requestAnimationFrame(loop); if (!document.hidden) paint(now); };
try { await fetchFrame(Math.round(at * LAST / 16) * 16 > LAST ? LAST : Math.round(at * LAST / 16) * 16); fill(); requestAnimationFrame(loop); }
catch (e) { console.warn(e.message); root.classList.add('plain'); }
