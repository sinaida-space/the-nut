// Every sound of the snow, made in the browser from noise and sine waves and placed around the listener. No recording is used.
// The next scene is heard a moment before it is seen, so the ear leads the eye across the join.
import { CUT, when, smooth, EARLY, LATER } from './snowfall-path.js';
import { PIECES } from './score.js';
import { pieces } from './snowfall.js';
const hz = (n) => 440 * 2 ** ((n - 69) / 12), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// the six early stagings climb a chord that stays open; New York closes it
const STEPS = [62, 66, 69, 73, 74, 78], ICE = [74, 78, 81, 85, 86, 90, 93, 97, 98, 102];

export function ice({ context = null } = {}) {
  let ctx = null, out, master, hall, on = false, timer = 0, last = 0, bed = {}, grain, shut, tune = 0, bar = 0, owed = 0, ready = false, vol = 0.75, lastVol = 0.75;
  const gainOf = (v) => (v <= 0 ? 0 : (v / 0.75) ** 1.5);
  const shards = pieces().map((p, i) => ({ at: CUT.crack + 0.005 + 0.012 * p.rnd[0] + 0.04 * p.rnd[0] * (i % 3), pan: [p.mid[0] * 9, p.mid[1] * 9, -1.2 - p.rnd[2]], size: p.rnd[1] })).sort((a, b) => a.at - b.at);
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const buffer = (seconds, fill, channels = 2) => { const n = Math.round(ctx.sampleRate * seconds), b = ctx.createBuffer(channels, n, ctx.sampleRate); for (let c = 0; c < channels; c++) fill(b.getChannelData(c), n, ctx.sampleRate, c); return b; };
  const loop = (d, rate) => { const f = Math.round(rate * 0.6), n = d.length; for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * Math.sqrt(k) + d[n - f + i] * Math.sqrt(1 - k); } };
  // the same loudness for every bed, whatever chance has put into it
  const level = (d, want) => { let e = 0; for (const x of d) e += x * x; const k = want / Math.sqrt(e / d.length + 1e-9); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k * 0.8) / 0.8; };
  // one pair of hands: a short puff of noise with its own hollow
  const clap = (d, at, rate, loud) => { const tone = 700 + 1500 * Math.random(), w = 6.2832 * tone / rate, q = 0.86, n = Math.round(rate * 0.035); let a = 0, b = 0; for (let i = 0; i < n && at + i < d.length; i++) { const x = (Math.random() * 2 - 1) * Math.exp(-i / rate * 190), y = x + 2 * q * Math.cos(w) * a - q * q * b; b = a; a = y; d[at + i] += y * loud * 0.5; } };
  const applause = (people, seconds) => buffer(seconds, (d, n, rate) => { for (let p = 0; p < people; p++) { const pace = 0.2 + 0.13 * Math.random(), loud = 0.12 + 0.5 * Math.random() ** 3; for (let t = Math.random() * pace; t < seconds - 0.05; t += pace * (0.92 + 0.16 * Math.random())) clap(d, Math.floor(t * rate), rate, loud); } level(d, people < 9 ? 0.05 : 0.13); loop(d, rate); });
  // a hall before the curtain: many voices, no words
  const murmur = (voices, seconds) => buffer(seconds, (d, n, rate) => {
    for (let v = 0; v < voices; v++) {
      const child = Math.random() < 0.45, f0 = child ? 260 + 130 * Math.random() : 105 + 110 * Math.random(), loud = 0.25 + 0.75 * Math.random(); let phase = 0, a1 = 0, b1 = 0, a2 = 0, b2 = 0, say = 0, want = 0, left = 0, F1 = 500, F2 = 1500, bend = 1;
      for (let i = 0; i < n; i++) {
        if (left-- <= 0) { left = rate * (0.08 + 0.2 * Math.random()); want = Math.random() < 0.62 ? Math.random() : 0; F1 = 320 + 480 * Math.random(); F2 = 950 + 1300 * Math.random(); bend = 0.88 + 0.3 * Math.random(); }
        say += (want - say) * 0.0011; phase += f0 * bend / rate; if (phase > 1) phase -= 1;
        const x = (phase < 0.12 ? 1 : -0.13) * say, w1 = 6.2832 * F1 / rate, w2 = 6.2832 * F2 / rate, y1 = x + 1.94 * Math.cos(w1) * a1 - 0.9409 * b1, y2 = x + 1.92 * Math.cos(w2) * a2 - 0.9216 * b2; b1 = a1; a1 = y1; b2 = a2; a2 = y2; d[i] += (y1 + 0.55 * y2) * loud * 0.02;
      }
    }
    level(d, 0.09); loop(d, rate);
  });
  const stream = (b, type, freq, q) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0); s.buffer = b; s.loop = true; s.loopEnd = b.duration - 0.6; f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(g); s.start(0, Math.random() * 2); return { f, g, v: g.gain }; };

  function build() {
    ctx = context ?? new AudioContext();
    const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -16; soft.ratio.value = 5; soft.attack.value = 0.004; const edge = ctx.createWaveShaper(); edge.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.5) / 1.02); edge.oversample = '2x'; const trim = gain(0.62, edge); soft.connect(trim); master = gain(context ? 1 : gainOf(vol), ctx.destination); edge.connect(master); out = gain(context ? 0.9 : 0, soft);
    // snow swallows the high part of everything behind it
    shut = ctx.createBiquadFilter(); shut.type = 'lowpass'; shut.frequency.value = 16000; shut.Q.value = 0.3; shut.connect(out);
    const room = ctx.createConvolver(); room.buffer = buffer(3.8, (d, n, rate) => { let a = 0; for (let i = 0; i < n; i++) { const t = i / rate, k = Math.min(0.86, 0.25 + 0.25 * t); a = k * a + (1 - k) * (Math.random() * 2 - 1); d[i] = i < rate * 0.018 ? 0 : a * Math.exp(-t * 1.7); } }); hall = gain(0.55); hall.connect(room).connect(shut);
    const noise = buffer(7, (d, n, rate) => { let a = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = 0.97 * a + 0.16 * w; d[i] = a * 0.55 + w * 0.22; } loop(d, rate); });
    grain = buffer(0.3, (d, n, rate) => { for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / rate * 26) * (Math.random() < 0.5 ? 1 : 0.2); });
    bed.wind = stream(noise, 'bandpass', 240, 1.1); bed.air = stream(noise, 'highpass', 4200, 0.3); bed.hush = stream(noise, 'lowpass', 520, 0.2); for (const k of ['wind', 'air', 'hush']) bed[k].g.connect(out);
    bed.few = stream(applause(3, 6), 'lowpass', 3800, 0.3); bed.full = stream(applause(130, 6), 'lowpass', 7500, 0.3); bed.voices = stream(murmur(16, 6), 'lowpass', 2600, 0.3);
    for (const k of ['few', 'full', 'voices']) { bed[k].g.connect(shut); bed[k].g.connect(hall); }
    // the Earth: a low fifth that slowly walks around the head
    const low = gain(0, out), walk = ctx.createStereoPanner(), turn = ctx.createOscillator(), depth = gain(0.6, walk.pan); turn.frequency.value = 0.06; turn.connect(depth); turn.start(); walk.connect(low); bed.low = { v: low.gain };
    for (const [f, a] of [[36.7, 0.5], [55, 0.3], [73.6, 0.2], [110.3, 0.07], [146.6, 0.035]]) { const o = ctx.createOscillator(), g = gain(a, walk); o.frequency.value = f; o.connect(g); o.start(); }
    ready = true;
  }
  const place = ([x, y, z]) => { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.refDistance = 1.5; p.rolloffFactor = 0.6; p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; p.connect(shut); p.connect(hall); return p; };
  const later = (node, last_) => { node.onended = () => last_.disconnect(); };
  function bell(f, at, loud, where, long = 1.8, dull = 1) {
    const p = place(where), parts = [[1, 1, 1], [2.756, 0.32 * dull, 0.42], [5.404, 0.14 * dull, 0.2], [8.93, 0.05 * dull, 0.1]];
    parts.forEach(([r, a, l], i) => { if (f * r > 16000) return; const o = ctx.createOscillator(), g = gain(0, p); o.frequency.value = f * r; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud * a, at + 0.003); g.gain.exponentialRampToValueAtTime(1e-5, at + long * l); o.connect(g); o.start(at); o.stop(at + long * l + 0.02); if (!i) later(o, p); });
  }
  function crack(at, size, where) {
    const p = place(where);
    for (let i = 0; i < 2 + Math.round(3 * size); i++) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0, p), t = at + (i ? 0.012 * i + 0.05 * Math.random() : 0); s.buffer = grain; s.playbackRate.value = 0.7 + 1.4 * Math.random(); f.type = 'bandpass'; f.frequency.value = 900 + 3800 * Math.random(); f.Q.value = 1.6; g.gain.setValueAtTime((i ? 1.2 : 2.6) * (0.5 + size), t); s.connect(f).connect(g); s.start(t, Math.random() * 0.02, 0.22); }
    // the plate itself gives a dull knock, the splinters ring
    const o = ctx.createOscillator(), g = gain(0, p); o.frequency.setValueAtTime(210 + 120 * size, at); o.frequency.exponentialRampToValueAtTime(70, at + 0.09); g.gain.setValueAtTime(0.75 * size, at); g.gain.exponentialRampToValueAtTime(1e-4, at + 0.13); o.connect(g); o.start(at); o.stop(at + 0.7); later(o, p);
    bell(hz(ICE[4 + Math.floor(Math.random() * 6)] + 12) * (0.985 + 0.03 * Math.random()), at + 0.02, 0.09, where, 0.9);
  }
  const tick = (at, loud) => { const a = Math.random() * 6.2832, near = 1 + 2 * Math.random(); bell(hz(ICE[Math.floor(Math.random() * ICE.length)] + (Math.random() < 0.4 ? 12 : 0)), at, loud, [Math.cos(a) * near, Math.random() * 1.2 - 0.3, Math.sin(a) * near], 0.35 + 0.5 * Math.random(), 0.6); };
  function burst(at) {
    // the held breath lets go: a deep fall under a rising sheet of ice
    const o = ctx.createOscillator(), g = gain(0, out); o.frequency.setValueAtTime(98, at); o.frequency.exponentialRampToValueAtTime(32, at + 0.9); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.85, at + 0.012); g.gain.exponentialRampToValueAtTime(1e-4, at + 2.6); o.connect(g); o.start(at); o.stop(at + 2.7);
    [50, 57, 62, 66, 69, 74, 78, 81, 86, 90].forEach((n, i) => bell(hz(n), at + i * 0.028, 0.10, [(i % 2 ? 1 : -1) * (0.4 + i * 0.22), 0.2 * i - 0.6, -1.4], 4.2, 0.5));
    for (let i = 0; i < 46; i++) tick(at + 0.05 + 1.5 * Math.random() ** 0.7, 0.03);
  }
  // the Waltz of the Flowers, on glass, from the notes in score.js
  function waltz(until, loud) {
    const p = PIECES.flowers, beat = 60 / (p.tempo * 0.92); if (tune < ctx.currentTime) tune = ctx.currentTime + 0.05;
    while (tune < until) { const b = p.bars[bar % p.bars.length]; if (loud > 0.02) for (const [v, a, w] of [['lead', 0.12, [0.7, 0.3, -1.6]], ['reply', 0.07, [-1.5, 0.6, -1.4]], ['inner', 0.045, [-0.7, 0, -2]], ['bass', 0.09, [0.2, -0.4, -1.8]]]) for (const { at, notes } of b[v]) for (const f of notes) bell(f, tune + at * beat, a * loud / Math.sqrt(notes.length), w, v === 'bass' ? 1.6 : 1.3, 0.35); tune += p.beats * beat; bar++; }
  }
  return {
    get on() { return on; }, get volume() { return vol; }, get context() { return ctx; },
    setVolume(v) {
      vol = Math.max(0, Math.min(1, v));
      if (vol > 0) lastVol = vol;
      if (master) { const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(gainOf(vol), t, 0.04); }
    },
    set(wish, t = 0) {
      on = wish; clearTimeout(timer);
      if (on && vol <= 0) vol = lastVol || 0.75;
      if (on && !ready) build();
      if (!ready) return;
      last = t;
      if (on) { ctx.resume().catch(() => {}); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(gainOf(vol), ctx.currentTime, 0.04); }
      out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, on ? 0.5 : 0.2);
      if (!on) timer = setTimeout(() => ctx.suspend(), 1300);
    },
    // the reader walks away from the snow, and it goes quiet
    far(near) { if (ready && on) out.gain.setTargetAtTime(0.9 * near, ctx.currentTime, 0.5); },
    start() { on = true; build(); },
    hush(hidden) { if (ready && on) hidden ? ctx.suspend() : ctx.resume(); },
    follow(t, speed) {
      if (!on || !ready) return;
      const now = ctx.currentTime + 0.02, set = (p, v, slow = 0.25) => p.setTargetAtTime(v, now, slow), move = clamp(Math.abs(speed) * 9, 0, 1), ahead = t + 0.012, passed = (x) => last < x && t >= x && t - last < 0.12;
      const breath = 1 - 0.94 * smooth(CUT.hush, CUT.burst - 0.02, t) * (1 - smooth(CUT.burst - 0.004, CUT.burst + 0.01, t)), white = smooth(CUT.snow, CUT.fall + 0.03, ahead);
      set(bed.wind.v, (0.16 + 0.24 * move) * breath * (1 - 0.6 * white)); set(bed.wind.f.frequency, 200 + 260 * move + 160 * white); set(bed.air.v, (0.018 + 0.06 * move) * breath);
      // a thin, unsure applause that stops, and one that does not
      set(bed.few.v, 0.55 * smooth(0.028, 0.05, ahead) * (1 - smooth(0.056, 0.07, t)), 0.18); set(bed.voices.v, (0.30 * (1 - smooth(0.03, 0.06, t)) + 0.42 * smooth(0.525, 0.56, ahead) * (1 - smooth(0.7, 0.79, t))) * breath, 0.4); set(bed.full.v, 1.0 * smooth(0.514, 0.545, ahead) * (1 - 0.55 * smooth(0.6, 0.64, t)) * (1 - smooth(0.7, 0.8, t)), 0.35);
      set(shut.frequency, 16000 * (1 - white) + 620 * white + 1500 * smooth(0.88, 1, t), 0.5); set(bed.hush.v, 0.5 * white * (1 - 0.45 * smooth(0.86, 0.95, t)), 0.6); set(bed.low.v, 0.30 * smooth(0.77, 0.87, ahead), 0.8);
      for (const s of shards) if (passed(s.at)) crack(now + 0.02 * Math.random(), s.size, s.pan);
      EARLY.forEach((_, i) => { if (passed(when(i))) { const a = (90 - 60 * i) * Math.PI / 180, w = [Math.cos(a) * 1.8, Math.sin(a), -1.3]; bell(hz(STEPS[i]), now, 0.20, w, 3.4, 0.7); bell(hz(STEPS[i] - 12), now, 0.08, w, 2.6, 0.2); } });
      if (passed(CUT.burst)) burst(now);
      LATER.forEach((_, i) => { if (passed(0.59 + i * 0.0145)) tick(now, 0.09); });
      // ice growing: as many small rings as there are new branches
      const rate = smooth(0.2, 0.24, t) * (1 - smooth(0.46, 0.48, t)) * 90 + smooth(0.505, 0.515, t) * (1 - smooth(0.6, 0.72, t)) * 420; owed = Math.min(6, owed + Math.max(0, t - last) * rate); while (owed > 1) { owed -= 1; tick(now + 0.05 * Math.random(), 0.022); }
      waltz(now + 0.6, smooth(0.535, 0.6, ahead) * (1 - 0.35 * white)); last = t;
    },
  };
}
