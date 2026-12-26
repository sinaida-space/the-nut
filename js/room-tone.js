// One small glass chime when a new part of Ballet 101 comes up. Made in the browser; no recording is used.
import { volumeControl } from './volume.js';

const KEY = 'the-nut-mode';
const choice = document.querySelector('#chime-choice');
let saved = null;
try { saved = sessionStorage.getItem(KEY); } catch { /* the page works without it */ }
let ctx = null, master = null, on = saved === 'sound', volume = 0.6, last = '', rung = 0, timer = 0;

function build() { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = on ? volume : 0; master.connect(ctx.destination); }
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
  get on() { return on && ctx !== null; },
  get volume() { return volume; },
  set(next, loud) {
    on = next; volume = loud; clearTimeout(timer);
    if (on && !ctx) build();
    if (ctx) {
      if (on) ctx.resume().catch(() => {});
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(on ? volume : 0, t, 0.04);
      if (!on) timer = setTimeout(() => { if (!on) ctx.suspend(); }, 300);
    }
    try { sessionStorage.setItem(KEY, on ? 'sound' : 'silence'); } catch { /* the page works without it */ }
    choice.hidden = true;
  },
};
const voice = volumeControl(player); document.body.append(voice.el);
choice.hidden = saved === 'sound' || saved === 'silence';
for (const button of choice.querySelectorAll('button')) button.addEventListener('click', () => {
  player.set(button.value === 'sound', volume);
  voice.sync();
  voice.button.focus({ preventScroll: true }); // the question is gone; the keyboard goes on from the sound button
});

// browsers let a page sound only after a touch or a key
const wake = (e) => { if (!on || ctx || voice.el.contains(e.target)) return; build(); ctx.resume().catch(() => {}); voice.sync(); };
addEventListener('pointerdown', wake); addEventListener('keydown', wake);

const links = [...document.querySelectorAll('#steps a')];
new MutationObserver(() => {
  const i = links.findIndex((a) => a.hasAttribute('aria-current'));
  if (i < 0 || links[i].hash === last) return;
  if (last) chime(i);
  last = links[i].hash;
}).observe(document.querySelector('#steps'), { subtree: true, attributeFilter: ['aria-current'] });
