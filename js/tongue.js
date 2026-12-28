// The very first screen: a night full of snow, and two languages written on it.
import { air } from './air.js';
import { quiet, power } from './power.js';
import { covered, primary, resumeOnReturn } from './entry-state.js';

const KEY = 'the-nut-tongue';
// a pinch of glitter: small flakes that catch the light, drawn once and used by both lines
function glitter(seed) {
  const c = document.createElement('canvas'), n = 360; c.width = c.height = n; const g = c.getContext('2d'); let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1500; i++) { const r = 0.4 + rnd() ** 6 * 1.7; g.globalAlpha = 0.1 + rnd() ** 3 * 0.9; g.fillStyle = rnd() < 0.2 ? '#ffe2b0' : '#fff'; g.beginPath(); g.arc(rnd() * n, rnd() * n, r, 0, 7); g.fill(); }
  return `url(${c.toDataURL()})`;
}
export function ask(room, english) {
  const canvas = room.querySelector('canvas'), [russian, own] = room.querySelectorAll('a'), snow = air(canvas), stop = new AbortController(), on = (el, e, f) => el.addEventListener(e, f, { signal: stop.signal });
  const lamp = [0.5, 0.42], want = [0.5, 0.42]; let turn = 0, held = -1e9, over = false, timer = 0;
  room.style.setProperty('--a', glitter(7)); room.style.setProperty('--b', glitter(4711)); room.hidden = false;
  // Both lines stay in place between resizes. Read their positions together
  // before painting either gradient, including when the typeface changes.
  const choices = [russian, own];
  let boxes, width, height, last;
  const paint = (now) => {
    if (!boxes) {
      width = innerWidth; height = innerHeight;
      boxes = choices.map((link) => link.getBoundingClientRect());
    }
    const t = quiet.matches ? 0 : now / 1000; if (now - held > 2600 || quiet.matches) { want[0] = 0.5 + 0.3 * Math.sin(t * 0.31); want[1] = 0.45 + 0.2 * Math.sin(t * 0.43 + 1); }
    const dt = last === undefined ? 1 / 60 : Math.min(0.1, (now - last) / 1000);
    const follow = quiet.matches ? 1 : 1 - 0.965 ** (60 * dt);
    for (const i of [0, 1]) lamp[i] += (want[i] - lamp[i]) * follow;
    last = now;
    snow?.draw(t + 40, [lamp[0] - 0.5, lamp[1] - 0.5]);
    choices.forEach((link, i) => {
      const { left, top } = boxes[i];
      link.style.setProperty('--lamp', `${(lamp[0] * width - left).toFixed(1)}px ${(lamp[1] * height - top).toFixed(1)}px`);
    });
  };
  const run = (now) => {
    turn = 0;
    if (over || covered()) return;
    // Slow ambient snow needs fewer redraws. Follow the pointer at full speed.
    if (!boxes || quiet.matches || now - held < 900 || now - last >= 1000 / 30 - 1) paint(now);
    if (!quiet.matches) turn = requestAnimationFrame(run);
  };
  const wake = () => { if (!over && !turn) turn = requestAnimationFrame(run); };
  const refit = () => { boxes = null; wake(); };
  on(window, 'resize', () => { snow?.fit(); refit(); });
  on(room, 'pointermove', (e) => { want[0] = e.clientX / innerWidth; want[1] = e.clientY / innerHeight; held = performance.now(); });
  const sizes = new ResizeObserver(refit);
  choices.forEach((link) => sizes.observe(link));
  const stopResume = resumeOnReturn(refit);
  wake();
  const keep = (v) => { try { sessionStorage.setItem(KEY, v); } catch { /* the page works without it */ } };
  const russianPage = () => { location.href = russian.href; };
  const finish = () => { over = true; clearTimeout(timer); cancelAnimationFrame(turn); sizes.disconnect(); stopResume(); stop.abort(); quiet.removeEventListener('change', change); room.remove(); };
  const change = () => {
    if (quiet.matches && room.matches('.going')) finish();
    else if (quiet.matches && room.matches('.off')) { clearTimeout(timer); russianPage(); }
    else wake();
  };
  quiet.addEventListener('change', change);
  on(russian, 'click', (e) => { if (!primary(e)) return; e.preventDefault(); keep('ru'); room.classList.add('off'); clearTimeout(timer); timer = setTimeout(russianPage, quiet.matches ? 0 : 700); });
  on(own, 'click', async (e) => {
    if (!primary(e)) return;
    e.preventDefault();
    if (room.inert || room.classList.contains('off')) return;
    keep('en');
    room.inert = true;
    room.setAttribute('aria-busy', 'true');
    // Keep the choice visible until the next screen is ready, even on a slow link.
    await english();
    if (over) return;
    room.removeAttribute('aria-busy');
    room.classList.add('going');
    timer = setTimeout(finish, quiet.matches ? 0 : 1500);
  });
  // the page comes back from the browser's memory as it was left: the night is shown again
  on(window, 'pageshow', (e) => { if (e.persisted) { room.classList.remove('off'); wake(); } });
  if (!power.light) {
    let fetched = false;
    const warm = () => {
      if (fetched) return;
      fetched = true;
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = russian.href;
      document.head.append(link);
    };
    on(russian, 'pointerenter', warm);
    on(russian, 'focus', warm);
  }
  // the menu can lead past this screen
  return () => { if (!over) { keep('en'); finish(); } };
}
