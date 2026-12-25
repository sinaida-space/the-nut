// The page that melted: the same cloth as on the first screen.
import { dream, PALETTES } from './dream.js';
const s = dream(document.getElementById('film')), still = matchMedia('(prefers-reduced-motion: reduce)');
if (s) {
  Object.assign(s.look, { ribbon: 1, tint: PALETTES.tulle });
  const go = (t) => { s.draw(null, t / 1000 + 20); if (!still.matches) requestAnimationFrame(go); };
  addEventListener('resize', () => { s.fit(); s.draw(null, 20); });
  go(0);
}
