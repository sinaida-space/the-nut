// The page that melted: the same cloth as on the first screen.
import { dream, PALETTES } from './dream.js';
import { quiet as still } from './power.js';
const s = dream(document.getElementById('film'));
if (s) {
  Object.assign(s.look, { ribbon: 1, tint: PALETTES.tulle });
  let due = 0;
  const go = (t) => { due = 0; s.draw(null, still.matches ? 20 : t / 1000 + 20); if (!still.matches) wake(); };
  const wake = () => { if (!due) due = requestAnimationFrame(go); };
  addEventListener('resize', () => { s.fit(); wake(); });
  still.addEventListener('change', wake); wake();
}
