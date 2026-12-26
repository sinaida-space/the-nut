// The very first screen: a night full of snow, and two languages written on it.
import { air } from './air.js';
import { quiet, power } from './power.js';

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
  const paint = (now) => {
    const t = quiet.matches ? 0 : now / 1000; if (now - held > 2600 || quiet.matches) { want[0] = 0.5 + 0.3 * Math.sin(t * 0.31); want[1] = 0.45 + 0.2 * Math.sin(t * 0.43 + 1); }
    for (const i of [0, 1]) lamp[i] += (want[i] - lamp[i]) * (quiet.matches ? 1 : 0.035);
    snow?.draw(t + 40, [lamp[0] - 0.5, lamp[1] - 0.5]);
    for (const a of [russian, own]) { const b = a.getBoundingClientRect(); a.style.setProperty('--x', `${(lamp[0] * innerWidth - b.left).toFixed(1)}px`); a.style.setProperty('--y', `${(lamp[1] * innerHeight - b.top).toFixed(1)}px`); }
  };
  const run = (now) => { turn = 0; if (over) return; paint(now); if (!quiet.matches) turn = requestAnimationFrame(run); };
  const wake = () => { if (!over && !turn) turn = requestAnimationFrame(run); };
  on(window, 'resize', () => { snow?.fit(); wake(); }); on(room, 'pointermove', (e) => { want[0] = e.clientX / innerWidth; want[1] = e.clientY / innerHeight; held = performance.now(); });
  on(document, 'visibilitychange', wake); wake(); document.fonts?.ready.then(wake);
  const keep = (v) => { try { sessionStorage.setItem(KEY, v); } catch { /* the page works without it */ } };
  const plain = (e) => e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0;
  const russianPage = () => { location.href = russian.href; };
  const finish = () => { over = true; clearTimeout(timer); cancelAnimationFrame(turn); stop.abort(); quiet.removeEventListener('change', change); room.remove(); };
  const change = () => {
    if (quiet.matches && room.matches('.going')) finish();
    else if (quiet.matches && room.matches('.off')) { clearTimeout(timer); russianPage(); }
    else wake();
  };
  quiet.addEventListener('change', change);
  on(russian, 'click', (e) => { if (plain(e)) return; e.preventDefault(); keep('ru'); room.classList.add('off'); clearTimeout(timer); timer = setTimeout(russianPage, quiet.matches ? 0 : 700); });
  on(own, 'click', (e) => {
    if (plain(e)) return; e.preventDefault(); if (room.classList.contains('going')) return; keep('en'); room.classList.add('going'); room.inert = true; english();
    timer = setTimeout(finish, quiet.matches ? 0 : 1500);
  });
  // the page comes back from the browser's memory as it was left: the night is shown again
  on(window, 'pageshow', (e) => { if (e.persisted) { room.classList.remove('off'); wake(); } });
  if (!power.light) for (const e of ['pointerenter', 'focus']) russian.addEventListener(e, () => { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = russian.href; document.head.append(l); }, { once: true });
  // the menu can lead past this screen
  return () => { if (!over) { keep('en'); finish(); } };
}
