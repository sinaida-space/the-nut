// The sound of a pencil on paper, recorded by the author. It is heard only while lines appear, and falls silent with the hand.
// The strokes lie in one file, one after another: [start, seconds], long ones and short ones.
const TAKE = { url: 'media/sound/pencil.m4a',
  long: [[0, 0.295], [0.325, 0.305], [0.66, 0.33], [1.02, 0.515], [1.565, 0.345], [1.94, 0.51], [2.48, 0.29], [2.8, 0.22], [3.05, 0.22], [3.3, 0.22], [3.55, 0.27], [3.85, 0.255], [4.135, 0.5], [4.665, 0.29], [4.985, 0.285], [5.3, 0.285], [5.615, 0.295], [5.94, 0.35], [6.32, 0.37], [6.72, 0.225], [6.975, 0.44], [7.445, 0.645], [8.12, 0.27]],
  short: [[8.42, 0.11], [8.56, 0.09], [8.68, 0.075], [8.785, 0.1], [8.915, 0.095], [9.04, 0.12], [9.19, 0.155], [9.375, 0.08], [9.485, 0.09], [9.605, 0.16], [9.795, 0.12], [9.945, 0.18], [10.155, 0.16], [10.345, 0.14], [10.515, 0.105], [10.65, 0.07], [10.75, 0.08], [10.86, 0.175], [11.065, 0.12], [11.215, 0.165], [11.41, 0.185], [11.625, 0.195], [11.85, 0.1], [11.98, 0.175], [12.185, 0.085], [12.3, 0.11], [12.44, 0.12], [12.59, 0.12], [12.74, 0.08], [12.85, 0.155], [13.035, 0.2], [13.265, 0.09], [13.385, 0.1], [13.515, 0.135], [13.68, 0.165], [13.875, 0.15], [14.055, 0.115], [14.2, 0.145], [14.375, 0.135], [14.54, 0.11], [14.68, 0.1], [14.81, 0.165], [15.005, 0.16], [15.195, 0.155], [15.38, 0.08]] };
const MODE = 'the-nut-mode', LEVEL = 'the-nut-volume';
const read = (box, key) => { try { return box().getItem(key); } catch { return null; } }, keep = (box, key, v) => { try { box().setItem(key, v); } catch { /* the page works without it */ } };

export function pencil() {
  // the choice made at the entrance holds here too
  const saved = parseFloat(read(() => sessionStorage, LEVEL)), mode = read(() => sessionStorage, MODE);
  const state = { on: mode !== 'silence' && mode !== 'auto', volume: saved >= 0 && saved <= 1 ? saved : 0.6 };
  let ctx, out, take, ear, heard, due = 0, rest = 0, timer = 0; const bag = { long: [], short: [] };
  function build() {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    // the light at the point of the pencil listens to the pressure of the hand
    ear = ctx.createAnalyser(); ear.fftSize = 1024; heard = new Float32Array(1024); out.connect(ear);
    fetch(TAKE.url).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { take = b; }).catch(() => { /* the page is then silent */ });
  }
  const level = () => { if (ctx) { const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(state.on ? state.volume ** 1.6 * 2.4 : 0, t, 0.05); } };
  // every stroke is used once before any of them comes back
  const draw = (kind) => { if (!bag[kind].length) bag[kind] = [...TAKE[kind]].sort(() => Math.random() - 0.5); return bag[kind].pop(); };
  function stroke(at, kind, press) {
    const [from, sec] = draw(kind), s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), rate = 0.92 + Math.random() * 0.14; s.buffer = take; s.playbackRate.value = rate; p.pan.value = Math.random() * 0.6 - 0.15; g.gain.value = press;
    s.connect(g).connect(p).connect(out); s.onended = () => p.disconnect(); s.start(at, from, sec); return sec / rate;
  }
  return {
    state,
    get on() { return state.on && state.volume > 0; },
    get volume() { return state.volume; },
    // browsers let sound begin only after a touch
    wake() { if (!state.on || state.volume <= 0) return; clearTimeout(timer); if (!ctx) build(); ctx.resume().catch(() => {}); level(); },
    set(on, volume) {
      state.on = on; state.volume = volume; clearTimeout(timer);
      keep(() => sessionStorage, MODE, on ? 'sound' : 'silence'); keep(() => sessionStorage, LEVEL, volume);
      if (on && volume > 0) this.wake();
      else { level(); if (ctx) timer = setTimeout(() => { if (!state.on || state.volume <= 0) ctx.suspend(); }, 300); }
    },
    // speed: how much of a room is drawn in a second, stage: lines first, shade in the second half
    hand(speed, stage = 0, dt = 0.016) {
      if (!ctx || !take || !state.on || ctx.state !== 'running' || document.hidden) return; const now = ctx.currentTime; if (due < now) due = now + 0.01;
      if (speed < 0.02) { rest += dt; return; } if (rest > 0.4) due = now + 0.03; rest = 0;
      while (due < now + 0.09) {
        const kind = Math.random() < (stage > 0.55 ? 0.8 : 0.35) ? 'short' : 'long';
        due += stroke(due, kind, (0.55 + 0.45 * Math.random()) * Math.min(1, 0.45 + speed * 1.6)) + (Math.random() < 0.18 ? 0.10 + Math.random() * 0.25 : 0.015);
      }
    },
    // how hard the pencil presses now, 0..1
    press() { if (!ctx || !take || !state.on || ctx.state !== 'running') return 0.35; ear.getFloatTimeDomainData(heard); let e = 0; for (const v of heard) e += v * v; return Math.min(1, Math.sqrt(e / heard.length) / (0.09 * Math.max(0.05, out.gain.value))); },
  };
}
