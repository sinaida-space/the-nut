// One small glass chime when a new part of Ballet 101 comes up. Made in the browser; no recording is used.
import { soundControl } from './sound-ui.js';

let ctx = null, master = null, on = true, volume = 0.6, last = '', rung = 0;
try { on = sessionStorage.getItem('the-nut-mode') !== 'silence'; } catch { /* the page works without it */ }

function build() { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination); }
function chime(step) {
  if (!ctx || !on || document.hidden || ctx.currentTime - rung < 0.35) return;
  rung = ctx.currentTime;
  const at = ctx.currentTime + 0.02, f = [1174.7, 1318.5, 1480, 1760, 1975.5][step % 5];
  for (const [r, a, long] of [[1, 0.035, 1.8], [2.756, 0.008, 0.9]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * r;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(a, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(master); o.start(at); o.stop(at + long + 0.05);
  }
}
const player = {
  get state() { return { on: on && ctx !== null, volume }; },
  set(next, loud) { on = next; volume = loud; if (on && !ctx) build(); ctx?.resume(); if (master) master.gain.value = on ? volume : 0; },
};
const voice = soundControl(player); document.body.append(voice);

// browsers let a page sound only after a touch or a key
const wake = (e) => { if (!on || ctx || voice.contains(e.target)) return; build();
  const b = voice.querySelector('button'); voice.classList.remove('off'); b.setAttribute('aria-pressed', 'true'); };
addEventListener('pointerdown', wake); addEventListener('keydown', wake);

const links = [...document.querySelectorAll('#steps a')];
new MutationObserver(() => {
  const i = links.findIndex((a) => a.hasAttribute('aria-current'));
  if (i < 0 || links[i].hash === last) return;
  if (last) chime(i);
  last = links[i].hash;
}).observe(document.querySelector('#steps'), { subtree: true, attributeFilter: ['aria-current'] });
