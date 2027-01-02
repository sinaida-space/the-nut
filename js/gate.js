// The first screen: a dark room, one low light, and a name covered with snow. Each letter lives on its own.
import { veil } from './veil.js';
import { air } from './air.js';
import { quiet, power } from './power.js';
import { covered, resumeOnReturn } from './entry-state.js';

// The overture’s own pulse, in eighths of a bar: when each of the six letters leaves the floor.
const BEAT = [0, 2, 3, 4, 6, 7], BAR = 8, EIGHTH = 0.27;
export function gate(door) {
  const canvas = door.querySelector('.snowed'), ember = door.querySelector('.ember'), letters = [...door.querySelectorAll('#gate-name i')];
  const cloth = veil(canvas); if (!cloth) return null;
  door.classList.add('lit'); cloth.fit();
  // the same glitter and haze in both languages
  const sheet = document.createElement('canvas'); sheet.className = 'flakes'; sheet.ariaHidden = 'true'; canvas.after(sheet); const sky = air(sheet);
  const born = performance.now(), light = { x: 0.36, y: 0.45, tx: 0, ty: 0, held: -1e9 }, hop = letters.map(() => 0);
  let alive = true, mood = '', since = 0, glow = 0, w = innerWidth, h = innerHeight, boxes = [], name = { x: 0.4, y: 0.4, w: 0.5, h: 0.4 }, slow = 0, seen = 0, waiting = 0;
  const measure = () => { w = innerWidth; h = innerHeight; cloth.fit(); sky?.fit(); boxes = letters.map((l) => l.getBoundingClientRect()); { const a = boxes[0], z = boxes[5]; name = { x: (a.left + z.right) / 2 / w, y: (a.top + z.bottom) / 2 / h, w: (z.right - a.left) / w, h: (z.bottom - a.top) / h }; } if (quiet.matches) still(); };
  const move = (e) => { light.tx = e.clientX / w; light.ty = e.clientY / h; light.held = performance.now(); };
  function paint(now) {
    const t = (now - born) / 1000, calm = quiet.matches;
    // left alone, the light walks along the name and back, and rests on neither side
    if (now - light.held > 2600 || calm) { light.tx = name.x + (calm ? 0 : name.w * 0.36 * Math.sin(t * 0.36 - 1.1)); light.ty = name.y + (calm ? 0 : name.h * 0.16 * Math.sin(t * 0.53)); }
    light.x += (light.tx - light.x) * (calm ? 1 : 0.035); light.y += (light.ty - light.y) * (calm ? 1 : 0.035);
    const flicker = calm ? 1 : 0.93 + 0.05 * Math.sin(t * 3.1) + 0.03 * Math.sin(t * 7.7 + 1);
    glow += ((mood === 'silence' ? 0.55 : mood === 'sound' ? 1.18 : 1) - glow) * (calm ? 1 : 0.02);
    ember.style.transform = `translate(${light.x * w}px, ${light.y * h}px) translate(-50%, -50%) scale(${(0.94 + 0.08 * flicker) * (0.8 + 0.2 * glow)})`;
    ember.style.opacity = (glow * flicker).toFixed(3);
    sky?.draw(calm ? 9 : t + 40, calm ? [0, 0] : [light.x - 0.5, light.y - 0.5], ...(power.phone ? [0.42, 0, 0.4, 0.6] : []));
    const beat = (now - since) / 1000 / EIGHTH;
    const words = letters.map((el, i) => {
      const b = boxes[i];
      // a dancer’s jump: quick off the floor, a moment in the air, a soft landing
      let up = 0; if (mood === 'sound' && !calm) { const p = ((beat - BEAT[i]) % BAR + BAR) % BAR; if (beat > BEAT[i] && p < 1.9) up = Math.sin(Math.PI * (p / 1.9) ** 0.8); }
      hop[i] = calm ? 0 : hop[i] + (up - hop[i]) * 0.3;
      const settle = calm ? 1 : Math.min(1, Math.max(0, power.phone ? (t - BEAT[i] * 0.05) / 0.9 : (t - 0.5 - BEAT[i] * EIGHTH) / 3.4)), drop = (1 - Math.min(1, settle * 3.2)) ** 3;
      return { el, settle, wear: 0, alpha: Math.min(1, settle * 6), pose: { y: -hop[i] * b.height * 0.13 - drop * b.height * 0.12, rx: calm ? 0 : 0.05 * Math.sin(t * 0.5 + i), ry: calm ? 0 : 0.14 * Math.sin(t * 0.42 + i * 0.9) + (light.x - 0.5) * 0.25, blur: 0 } };
    });
    cloth.draw({ part: 1, words, time: calm ? 9 : t, lamp: [light.x * 1.3 + (calm ? 0 : t * 0.012), light.y], tone: [1, 0.93, 0.83], drift: 0.6, dust: power.phone ? 0.2 : 1, shine: 3 * glow, spot: [light.x * w, Math.min(light.y, name.y + name.h * 0.35) * h, Math.max(w * 0.3, h * 0.26) * (0.75 + 0.25 * glow * flicker), 0.92] });
  }
  function still() { paint(performance.now() + 9e3); }
  function run(now) {
    waiting = 0;
    if (!alive || covered()) { seen = 0; return; }
    // a slow machine gets a coarser canvas, once or twice
    if (seen && now - seen > 40 && ++slow === 24) { cloth.ease(); slow = -60; } seen = now;
    paint(now); if (!quiet.matches) waiting = requestAnimationFrame(run);
  }
  const wake = () => { if (alive && !waiting) waiting = requestAnimationFrame(run); };
  const stopResume = resumeOnReturn(wake);
  measure(); wake(); document.fonts.ready.then(() => { if (!alive) return; cloth.forget(); measure(); });
  // With enlarged text the entrance can scroll. Keep the still canvas
  // aligned with the title when the animation loop is asleep.
  door.addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', measure); door.addEventListener('pointermove', move, { passive: true }); quiet.addEventListener('change', wake);
  const feel = (m) => { if (m === mood) return; mood = m; since = performance.now(); };
  for (const b of door.querySelectorAll('.choice button')) { for (const e of ['pointerenter', 'focus']) b.addEventListener(e, () => feel(b.value)); for (const e of ['pointerleave', 'blur']) b.addEventListener(e, () => { if (!door.matches('.going')) feel(''); }); }
  canvas.addEventListener('webglcontextlost', () => { alive = false; door.classList.remove('lit'); });
  return { leave() { alive = false; cancelAnimationFrame(waiting); stopResume(); door.removeEventListener('scroll', wake); removeEventListener('resize', measure); quiet.removeEventListener('change', wake); canvas.width = canvas.height = 1; canvas.remove(); sheet.remove(); }, feel };
}
