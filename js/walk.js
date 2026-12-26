// One scroll reads everything: it brings the menu to the side, then moves a chapter sideways until its last word.
// On a narrow or low window, and when less motion is asked for, the same page simply goes down.
import { say, page } from './words.js';
import { quiet } from './power.js';
import { backLink, nextAnchor, plain } from './return.js';
const root = document.documentElement, main = document.querySelector('main'), map = document.querySelector('#map');
const chapters = [...document.querySelectorAll('.chapter')].map((room) => ({ room, stage: room.querySelector('.stage'), track: room.querySelector('.track'), far: 0 }));
const doors = [...map.querySelectorAll('li a')], clamp = (x) => Math.min(1, Math.max(0, x)), ease = (t) => t * t * (3 - 2 * t), { max } = Math; let printing = false;
// what a line of the menu stands for: a chapter, or a part of the one long chapter
const targetAt = (hash) => { try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; } };
const places = doors.map((a) => { const el = targetAt(a.hash), c = el && chapters.find((q) => q.room.contains(el)); return c && { el, c, from: 0, to: 0 }; }).filter(Boolean);
const placeAt = (hash) => { const el = targetAt(hash); return el && places.find((q) => q.el === el); };
export const walk = { on: false, places };
let set = () => {}, moved = () => {};

const side = Object.assign(document.createElement('nav'), { id: 'side', ariaLabel: say('Where you are') });
side.innerHTML = `<div class="in"><button type="button" aria-expanded="false"><span>${say('Contents')}</span><span></span></button><div class="list"><ol>${doors.map((a) => `<li><a href="${a.getAttribute('href')}">${a.querySelector('b').textContent}</a></li>`).join('')}</ol><a class="home" href="${page('index.html')}">${say('Pictures and music')}</a></div></div>`;
main.prepend(side);
const names = [...side.querySelectorAll('li a')], home = side.querySelector('.home'), bar = side.querySelector('button'), [where, count] = bar.children;
backLink(home);
const open = (on) => { side.classList.toggle('open', on); bar.setAttribute('aria-expanded', on); };
bar.addEventListener('click', () => open(!side.classList.contains('open'))); side.addEventListener('click', (e) => { if (e.target.closest('a')) open(false); });
for (const list of [doors, names]) list.forEach((a, i) => { if (places[i] && places[i].el !== places[i].c.room) a.addEventListener('click', (e) => { if (!walk.on || !plain(e)) return; e.preventDefault(); if (location.hash !== a.hash) { keep(); history.pushState(nextAnchor(), '', a.hash); } visit(places[i]); }); });

const big = (el) => parseFloat(getComputedStyle(el).fontSize);
let flight = [], H = 1, asked = 0, laid = false;
function lay() {
  const on = laid && scrollY > 0 ? here() : null, u = parseFloat(getComputedStyle(document.body).lineHeight); laid = true; root.classList.remove('walk'); walk.on = innerWidth > 900 && innerHeight >= max(600, u * 21) && !quiet.matches && !printing;
  for (const c of chapters) { c.room.style.height = c.track.style.transform = ''; }
  set(false);
  H = innerHeight; if (walk.on) root.style.setProperty('--m', `${max(2, Math.floor((H - 9 * u) / 6 / u * 2) / 2) * u}px`); else root.style.removeProperty('--m');
  for (const a of names) a.style.transform = a.style.opacity = ''; home.style.opacity = '';
  // while the names fly there is one menu for the keyboard and for a screen reader: the one at the side
  map.querySelector('nav').inert = walk.on; home.inert = false;
  if (walk.on) {
    root.classList.add('walk');
    set();
    for (const c of chapters) {
      const gap = parseFloat(getComputedStyle(map).columnGap);
      c.far = Math.max(0, c.track.scrollWidth - c.stage.clientWidth + gap); c.room.style.height = `${H + c.far}px`;
    }
    side.classList.remove('settled'); side.querySelector('.in').scrollTop = 0;
    const shift = scrollY, top = side.querySelector('.in').getBoundingClientRect().top - side.getBoundingClientRect().top;
    flight = doors.map((d, i) => { const a = d.querySelector('b').getBoundingClientRect(), b = names[i], q = b.getBoundingClientRect(), o = side.getBoundingClientRect(); return { x: a.left - q.left, y: a.top + shift - (q.top - o.top) - (big(d.querySelector('b')) / big(b) - 1) * q.height / 2 + (a.height - q.height) / 2, k: big(d.querySelector('b')) / big(b) }; });
  }
  for (const p of places) if (walk.on && p.el !== p.c.room) { p.from = p.el.offsetLeft; p.to = p.from + p.el.offsetWidth; } else { p.from = p.el === p.c.room ? 0 : p.el.getBoundingClientRect().top - p.c.room.getBoundingClientRect().top; p.to = p.from + (walk.on ? p.c.far : p.el.offsetHeight); }
  if (on) scrollTo(0, on.p.c.room.offsetTop + on.p.from + on.t * (on.p.to - on.p.from)); show();
}
const visit = (p) => { scrollTo(0, walk.on ? top(p) : p.el.getBoundingClientRect().top + scrollY - 60); p.el.tabIndex = -1; p.el.focus({ preventScroll: true }); };
const top = (p) => p.c.room.offsetTop + Math.min(p.from, walk.on ? p.c.far : 1e9);
function here() { const y = scrollY + (walk.on ? places[0].el === places[0].c.room ? H * 0.5 : innerWidth * 0.3 : H * 0.3), i = places.findLastIndex((p) => p.c.room.offsetTop + p.from <= y), p = places[i]; return p ? { i, p, t: clamp((scrollY - p.c.room.offsetTop - p.from) / Math.max(1, Math.min(p.to, walk.on ? p.c.far : p.to - H * 0.7) - p.from)) } : null; }
function show() {
  asked = 0; const now = here();
  if (walk.on) {
    for (const c of chapters) { const at = scrollY - c.room.offsetTop; if (at > -H && at < c.far + H) c.track.style.transform = `translate3d(${-Math.min(c.far, Math.max(0, at))}px,0,0)`; }
    // the names leave the first page one after another and stand in a list at the side
    const travel = 1 - ease(clamp(scrollY / H / 0.7)); side.classList.toggle('settled', !travel);
    names.forEach((a, i) => { const f = flight[i]; a.style.transform = travel ? `translate(${f.x * travel}px,${f.y * travel}px) scale(${1 + (f.k - 1) * travel})` : ''; a.style.opacity = travel ? clamp(travel > 0.5 ? (travel - 0.6) / 0.3 : (0.12 - travel) / 0.1) : ''; }); home.style.opacity = ease(clamp(scrollY / H * 2 - 1)); home.inert = scrollY < H / 2;
    map.style.setProperty('--gone', clamp(scrollY / H * 3));
  }
  // when the last words leave, the menu leaves with them: up from the side of a wide window, down from the foot of a phone
  const left = Math.min(0, main.getBoundingClientRect().bottom - innerHeight), low = innerWidth <= 900;
  side.style.transform = left ? low ? `translateY(${Math.min(120, -left)}%)` : `translateY(${left * 1.2}px)` : ''; root.classList.toggle('parting', left < 0); side.inert = left < (low ? -100 : -innerHeight * 0.6);
  names.forEach((a, i) => { if (now?.i === i) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); a.style.setProperty('--done', now?.i === i ? now.t.toFixed(4) : 0); });
  side.classList.toggle('early', !walk.on && !now); where.textContent = now ? names[now.i].textContent : say('Contents'); count.textContent = now ? say('{i} of {n}', { i: now.i + 1, n: places.length }) : ''; side.style.setProperty('--all', now ? now.t.toFixed(4) : 0); moved();
}
const ask = () => { asked ||= requestAnimationFrame(show); };
addEventListener('scroll', ask, { passive: true });
// the browser remembers a place before the columns are laid out, so the page keeps its own: it lives in the history entry and goes with it
history.scrollRestoration = 'manual'; let note = 0; const keep = () => { try { history.replaceState({ ...history.state, y: scrollY }, ''); } catch { /* a browser may limit how often this is said */ } }; addEventListener('scroll', () => { clearTimeout(note); note = setTimeout(keep, 400); }, { passive: true });
// a push to the side means the same as a push down
addEventListener('wheel', (e) => { if (walk.on && Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey) { e.preventDefault(); scrollBy(0, e.deltaX); } }, { passive: false });
// a word found by the browser, or a link reached with the keyboard, moves the page to its column
for (const c of chapters) c.stage.addEventListener('scroll', () => { const x = c.stage.scrollLeft; if (x || c.stage.scrollTop) { c.stage.scrollLeft = c.stage.scrollTop = 0; scrollTo(0, c.room.offsetTop + Math.min(c.far, Math.max(0, scrollY - c.room.offsetTop) + x)); } });
main.addEventListener('focusin', (e) => { const c = walk.on && chapters.find((q) => q.track.contains(e.target)); if (!c) return; if (e.target.tabIndex < 0) return; const r = e.target.getBoundingClientRect(), s = c.stage.getBoundingClientRect(); if (r.left < s.left || r.right > s.right) scrollTo(0, c.room.offsetTop + Math.min(c.far, Math.max(0, r.left - c.track.getBoundingClientRect().left - 40))); });
// a finger that moves to the side does the same
let hold = null; for (const c of chapters) { c.stage.addEventListener('touchstart', (e) => { hold = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true }); c.stage.addEventListener('touchmove', (e) => { if (!walk.on || !hold || e.touches.length !== 1) return; const t = e.touches[0], x = hold.clientX - t.clientX, y = hold.clientY - t.clientY; if (Math.abs(x) > Math.abs(y)) scrollBy(0, x); hold = t; }, { passive: true }); }
// the bars of a browser come and go: only a real change of the window is measured again
let width = 0, height = 0, wait = 0; const again = () => { clearTimeout(wait); wait = setTimeout(() => { if (innerWidth !== width || innerWidth > 900 && Math.abs(innerHeight - height) > 80) { width = innerWidth; height = innerHeight; lay(); } }, 120); };
addEventListener('beforeprint', () => { printing = true; lay(); }); addEventListener('afterprint', () => { printing = false; lay(); });
addEventListener('popstate', (e) => { if (e.state?.y !== undefined && walk.on) return scrollTo(0, e.state.y); const p = placeAt(location.hash); if (p && p.el !== p.c.room) visit(p); });
addEventListener('resize', again); quiet.addEventListener('change', () => lay());
// arrange: measures a page before the walk, or puts it back; follow: hears about every step
export async function start(arrange = () => {}, follow = () => {}) {
  set = arrange; moved = follow; await document.fonts.ready; await Promise.allSettled(['300 40px Stahlbaum', '16px "Old Standard"', 'italic 16px "Old Standard"', '700 16px "Old Standard"'].map((f) => document.fonts.load(f)));
  const kept = history.state?.y; width = innerWidth; height = innerHeight; lay(); if (kept) { scrollTo(0, kept); show(); return; } const p = placeAt(location.hash); if (p) scrollTo(0, walk.on ? top(p) : p.el.getBoundingClientRect().top + scrollY - 60);
}
