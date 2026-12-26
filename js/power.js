// How much this machine is asked to do. Everything here is read on the spot, used to draw the page, and never sent anywhere.
const motion = matchMedia('(prefers-reduced-motion: reduce)'), KEY = 'the-nut-motion', heard = new Set();
let own = null; try { own = sessionStorage.getItem(KEY); } catch { /* no storage: the choice lives as long as the page */ }
const side = Math.min(screen.width || 1e4, screen.height || 1e4), touch = matchMedia('(pointer: coarse)').matches;
const phone = side < 700, tablet = touch && !phone;
// signals that a browser does not give count as good news; the measured pace corrects a wrong guess
const weak = !!navigator.connection?.saveData || (navigator.deviceMemory ?? 8) <= 2 || (navigator.hardwareConcurrency ?? 8) <= 2;
let tired = false;
export const power = {
  phone, tablet, light: weak,
  // pictures of one scene that are kept in memory at once, and how wide they are
  get frames() { return this.light ? 16 : phone ? 28 : tablet ? 36 : 60; },
  get width() { return this.light ? 640 : phone ? 800 : tablet ? 1080 : 0; },
};
// the calm version: asked for by the system, by the reader, or by a machine that cannot keep up
export const quiet = {
  get matches() { return own ? own === 'calm' : motion.matches || tired; },
  addEventListener(_, f) { heard.add(f); },
  removeEventListener(_, f) { heard.delete(f); },
};
let calm = quiet.matches;
const tell = () => {
  if (calm === quiet.matches) return;
  document.documentElement.classList.toggle('calm', calm = quiet.matches);
  for (const f of [...heard]) f();
};
motion.addEventListener('change', tell);
export const rest = () => { tired = true; tell(); };
export const choose = (calm) => { own = calm ? 'calm' : 'alive'; try { sessionStorage.setItem(KEY, own); } catch { /* as above */ } tell(); };
document.documentElement.classList.toggle('calm', quiet.matches);
