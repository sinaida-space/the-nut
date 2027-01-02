// How much this machine is asked to do. Everything here is read on the spot, used to draw the page, and never sent anywhere.
const motion = matchMedia('(prefers-reduced-motion: reduce)'),
  KEY = 'the-nut-motion';
/** @type {Set<() => void>} */
const heard = new Set();
/** @type {string | null} */
let own = null;
try {
  own = sessionStorage.getItem(KEY);
} catch {
  /* no storage: the choice lives as long as the page */
}
const side = Math.min(screen.width || 1e4, screen.height || 1e4),
  touch = matchMedia('(pointer: coarse)').matches;
const phone = side < 700,
  tablet = touch && !phone;
// signals that a browser does not give count as good news; the measured pace corrects a wrong guess
/** @type {Navigator & {connection?: {saveData?: boolean}, deviceMemory?: number}} */
const device = navigator;
const saveData = !!device.connection?.saveData;
const weak = saveData || (device.deviceMemory ?? 8) <= 2 || (device.hardwareConcurrency ?? 8) <= 2;
let tired = false;
// During a redraw Chromium can observe a new media query value before it
// delivers the change event. Keep every renderer on the same preference
// until we can switch them together.
let reduced = motion.matches;
export const power = {
  phone,
  tablet,
  light: weak,
  // pictures of one scene that are kept in memory at once, and how wide they are
  get frames() {
    return this.light ? 16 : phone ? 28 : tablet ? 36 : 60;
  },
  get width() {
    return this.light ? 640 : phone ? 800 : tablet ? 1080 : 0;
  },
};
// Data Saver starts with stills. The reader can always turn motion on in the programme.
export const quiet = {
  get matches() {
    return own ? own === 'calm' : reduced || saveData || tired;
  },
  /** @param {'change'} _ @param {() => void} f */
  addEventListener(_, f) {
    heard.add(f);
  },
  /** @param {'change'} _ @param {() => void} f */
  removeEventListener(_, f) {
    heard.delete(f);
  },
};
let calm = quiet.matches;
const tell = () => {
  if (calm === quiet.matches) return;
  document.documentElement.classList.toggle('calm', (calm = quiet.matches));
  for (const f of [...heard]) f();
};
motion.addEventListener('change', (event) => {
  reduced = event.matches;
  tell();
});
export const rest = () => {
  tired = true;
  tell();
};
/** @param {boolean} calm */
export const choose = (calm) => {
  own = calm ? 'calm' : 'alive';
  try {
    sessionStorage.setItem(KEY, own);
  } catch {
    /* as above */
  }
  tell();
};
document.documentElement.classList.toggle('calm', quiet.matches);
