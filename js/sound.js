// The music of the page, played live by the browser from the notes in score.js. No recording is used.
// A style is a set of instruments, places in the room and an amount of age. A piece plays to its end, the hall rings out, the next one follows.
import { PIECES } from './score.js';

// a voice: instrument, level, octave shift, place [x, y, z] in metres around the listener (z below 0 is in front)
export const STYLES = {
  record: { name: 'An old record in the next room', level: 1.5, tempo: 0.86, hall: 1.15, dry: 0.42, top: 2900, low: 210, wow: 0.0017, dust: 0.3, pad: 0.05, orbit: 0,
    lead: ['celesta', 1, 0, [0.7, 0.4, -2.2]], reply: ['flute', 0.7, 0, [-1.7, 0.4, -2.6]], inner: ['felt', 0.42, 0, [-0.9, 0, -2.8]], bass: ['harp', 0.8, 0, [0.4, -0.3, -2.8]] },
  dream: { name: 'Snow globe', level: 1.15, tempo: 0.92, hall: 1.05, dry: 0.5, top: 7200, wow: 0.0006, dust: 0.05, pad: 0.05, orbit: 0,
    lead: ['celesta', 1, 0, [0.5, 0.4, -2]], reply: ['glass', 0.8, 0, [-1.4, 0.5, -2.4]], inner: ['harp', 0.55, 0, [-0.9, 0, -2.6]], bass: ['harp', 0.8, 0, [0.2, -0.3, -2.6]] },
  tape: { name: 'Worn tape', level: 0.85, tempo: 0.8, hall: 0.42, dry: 0.95, top: 2300, wow: 0.0024, dust: 0.34, pad: 0.035, orbit: 0, pulse: 0.5,
    lead: ['felt', 1.1, -1, [0.4, 0, -1.4]], reply: ['felt', 0.8, 0, [-0.7, 0, -1.6]], inner: ['felt', 0.42, 0, [-0.4, 0, -1.5]], bass: ['deep', 0.9, 0, [0, 0, -1.3]] },
  round: { name: 'All around', level: 1.2, tempo: 0.88, hall: 0.8, dry: 0.75, top: 8200, wow: 0.0005, dust: 0.04, pad: 0.05, orbit: 1,
    lead: ['celesta', 1.1, 0, [1.7, 0.6, 0]], reply: ['flute', 0.85, 0, [-1.8, 0.7, 0.4]], inner: ['harp', 0.6, 0, [0, 0, 2.1]], bass: ['bow', 0.7, 0, [0, -0.6, -2.2]] },
  far: { name: 'Behind the scenes', level: 1.7, tempo: 0.95, hall: 1.3, dry: 0.2, top: 1500, wow: 0.0009, dust: 0.12, pad: 0.06, orbit: 0,
    lead: ['bow', 0.95, 0, [0.8, 0, -5]], reply: ['flute', 0.9, 0, [-1.6, 0, -6]], inner: ['harp', 0.7, 0, [-0.8, 0, -5]], bass: ['bow', 0.8, 0, [0.4, 0, -6]] },
};
// struck and plucked bodies: partials [ratio, level, seconds], attack
const BODY = {
  celesta: [[[1, 1, 2.4], [2.002, 0.1, 1.1], [4.01, 0.2, 0.5], [9.2, 0.03, 0.09]], 0.003, 0.085],
  harp: [[[1, 1, 1.5], [2, 0.34, 0.8], [3, 0.12, 0.4], [4, 0.05, 0.2]], 0.005, 0.075],
  felt: [[[1, 1, 2.1], [2.001, 0.26, 1.1], [3.003, 0.08, 0.5], [0.5, 0.05, 0.3]], 0.016, 0.11],
  deep: [[[1, 1, 1.3], [2, 0.3, 0.6], [3, 0.1, 0.3]], 0.02, 0.15],
};
// sustained bodies: wave, brightness in multiples of the note, attack, release, level
const BREATH = { glass: ['sine', 6, 0.09, 0.9, 0.05], flute: ['triangle', 3.2, 0.06, 0.16, 0.06], bow: ['sawtooth', 2.6, 0.13, 0.3, 0.03] };

// stay: the piece of the scene comes round again, and no other follows it
export function sound({ context, first = 'fairy', stay = false } = {}) {
  let ctx = null, pump = 0, bed, out, master, band, tape, horn, breeze, air, dry, wet, dirt, worn, age, wind, high, snow, pad, on = false, timer = 0, bar = 0, due = 0, calm = 1, crunch = 0, walked = 0, turn = 0, been = [0, 0], shift = [0, 0], bent = 0, vol = 0.75, lastVol = 0.75;
  let style = 'dream', want = first, piece = first, order = ['overture', 'fairy', 'flowers', 'coffee', 'flutes'], spots = {}, told = () => {}, sample = null, dismissed = null;
  const gainOf = (v) => (v <= 0 ? 0 : (v / 0.75) ** 1.5);
  function noise(seconds, shape) {
    const len = Math.round(ctx.sampleRate * seconds), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (const ch of [0, 1]) shape(b.getChannelData(ch), len, ctx.sampleRate);
    return b;
  }
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  function build() {
    try {
      ctx = context ?? new AudioContext();
      connect();
    } catch (error) {
      // The entrance can continue silently even if the device failed partway through setup.
      const failed = ctx;
      on = false;
      ctx = master = bed = out = band = tape = horn = null;
      breeze = air = dry = wet = dirt = worn = age = wind = high = snow = pad = null;
      spots = {};
      if (failed && !context) {
        try { failed.close().catch(() => {}); } catch { /* The device may already be gone. */ }
      }
      throw error;
    }
  }
  function connect() {
    const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -20; master = gain(context ? 1 : gainOf(vol), ctx.destination); soft.connect(master);
    out = gain(context ? 1 : 0, soft); bed = gain(context ? 1 : 0, out); // wind and dust are heard only under the music
    const hiss = noise(6, (d, len, rate) => {
      let a = 0, b = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; a = 0.985 * a + 0.12 * w; b = 0.7 * b + 0.3 * w; d[i] = a * 0.7 + b * 0.12; }
      // the end melts into the beginning, so the loop has no seam
      const fade = rate / 2;
      for (let i = 0; i < fade; i++) { const t = i / fade; d[i] = d[i] * Math.sqrt(t) + d[len - fade + i] * Math.sqrt(1 - t); }
    });
    // an old record: ticks of dust, and a scratch that returns once a turn
    const dust = noise(1.8 * 6, (d, len, rate) => {
      const tick = (at, loud) => { for (let i = 0; i < 90 && at + i < len; i++) d[at + i] += (Math.random() * 2 - 1) * loud * Math.exp(-i / (6 + 16 * loud)); };
      for (let k = 0; k < 90; k++) tick(Math.floor(Math.random() * len), Math.random() ** 4);
      for (let k = 0; k < 6; k++) tick(Math.floor((k * 1.8 + 0.4) * rate), 0.35);
    });
    // a step in dry snow: many small grains giving way
    snow = noise(0.42, (d, len) => { for (let i = 0; i < len; i++) { const t = i / len; d[i] = (Math.random() < 0.10 + 0.25 * t * (1 - t) ? Math.random() * 2 - 1 : 0) * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 1.5; } });
    const stream = (buffer, type, freq, q, level) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(level, bed);
      s.buffer = buffer; s.loop = true; if (buffer === hiss) s.loopEnd = 5.5; f.type = type; f.frequency.value = freq; f.Q.value = q;
      s.connect(f).connect(g); s.start(0, Math.random() * 5);
      return { f, g };
    };
    const lfo = (target, rate, depth) => { const o = ctx.createOscillator(), g = gain(depth, target); o.frequency.value = rate; o.connect(g); o.start(); return g.gain; };
    wind = stream(hiss, 'bandpass', 260, 1.4, 0.13); high = stream(hiss, 'highpass', 5200, 0.3, 0.012);
    lfo(wind.f.frequency, 0.07, 110); lfo(wind.g.gain, 0.11, 0.05);
    dirt = stream(dust, 'bandpass', 2600, 0.5, 0);
    band = gain(1);
    worn = ctx.createDelay(0.2); worn.delayTime.value = 0.05; age = [lfo(worn.delayTime, 0.43, 0), lfo(worn.delayTime, 4.7, 0)];
    tape = ctx.createBiquadFilter(); tape.type = 'lowpass'; tape.Q.value = 0.4;
    // the horn of the player has no deep notes
    horn = ctx.createBiquadFilter(); horn.type = 'highpass'; horn.Q.value = 0.5; horn.frequency.value = 20;
    // the air that a passing word moves
    air = ctx.createPanner(); air.panningModel = 'HRTF'; air.refDistance = 1.6; air.rolloffFactor = 0.5; air.positionZ.value = -1.2; air.connect(bed); breeze = stream(hiss, 'bandpass', 900, 0.8, 0); breeze.g.disconnect(); breeze.g.connect(air);
    const hall = ctx.createConvolver();
    hall.buffer = noise(4.6, (d, len, rate) => { let a = 0; for (let i = 0; i < len; i++) { const t = i / rate, k = 0.2 + 0.65 * Math.min(1, t / 2.4); a = k * a + (1 - k) * (Math.random() * 2 - 1); d[i] = i < rate * 0.022 ? 0 : a * Math.exp(-t * 1.45); } });
    dry = gain(0.6, out); wet = gain(0.8, out);
    band.connect(worn).connect(horn).connect(tape); tape.connect(dry); tape.connect(hall).connect(wet);
    for (const v of ['lead', 'reply', 'inner', 'bass']) {
      const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.6; p.rolloffFactor = 0.5; p.connect(band); spots[v] = p;
    }
    pad = gain(1, spots.inner);
    dress();
  }
  // every knob of the present style
  function dress() {
    const s = STYLES[style], t = ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.6);
    set(tape.frequency, s.top); set(horn.frequency, s.low ?? 20); set(dry.gain, s.dry); set(wet.gain, s.hall); set(dirt.g.gain, s.dust); set(age[0], s.wow); set(age[1], s.wow * 0.06);
    place(bent);
  }
  function place(angle) {
    bent = angle;
    const s = STYLES[style], c = Math.cos(angle), n = Math.sin(angle), t = ctx.currentTime;
    for (const v in spots) { const [x, y, z] = s[v][3], p = spots[v]; p.positionX.setTargetAtTime(x * c - z * n + shift[0] * (v === 'lead' ? 2.6 : 1.4), t, 0.2); p.positionY.setTargetAtTime(y + shift[1] * 1.2, t, 0.2); p.positionZ.setTargetAtTime(x * n + z * c, t, 0.2); }
  }
  function strike(freq, at, level, [partials, rise, loud], to) {
    for (const [ratio, part, long] of partials) {
      const o = ctx.createOscillator(), g = gain(0, to), last = long * Math.min(1.5, Math.max(0.6, (330 / freq) ** 0.35));
      o.frequency.value = freq * ratio;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level * loud * part, at + rise); g.gain.exponentialRampToValueAtTime(0.00002, at + rise + last);
      o.connect(g); o.start(at); o.stop(at + rise + last + 0.05); o.onended = () => { o.disconnect(); g.disconnect(); };
    }
  }
  function sing(freq, at, long, level, [wave, bright, rise, fall, loud], to) {
    const f = ctx.createBiquadFilter(), g = gain(0, to), end = at + Math.max(long, rise + 0.05), up = Math.min(rise, long * 0.6);
    f.type = 'lowpass'; f.frequency.value = Math.min(9000, freq * bright); f.Q.value = 0.3; f.connect(g);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level * loud, at + up); g.gain.setTargetAtTime(0, end, fall / 3);
    for (const cents of [-5, 6]) { const o = ctx.createOscillator(); o.type = wave; o.frequency.value = freq; o.detune.value = cents; o.connect(f); o.start(at); o.stop(end + fall * 2); o.onended = () => { o.disconnect(); if (cents > 0) { f.disconnect(); g.disconnect(); } }; }
  }
  function play(n, start, beat) {
    const s = STYLES[style], now = PIECES[piece].bars[n];
    for (const v of ['lead', 'reply', 'inner', 'bass']) {
      const [kind, part, octave] = s[v], level = part * s.level * PIECES[piece].level;
      for (const { at, notes, long } of now[v]) {
        const when = start + at * beat + 0.012 * Math.random();
        const chord = 1 / Math.sqrt(notes.length);
        notes.forEach((f, i) => { const hz = f * 2 ** octave; if (BODY[kind]) strike(hz, when + i * 0.009, level * chord * (hz < 130 ? 1.5 : 1), BODY[kind], spots[v]); else sing(hz, when, long * beat, level * chord * (hz < 130 ? 1.8 : 1), BREATH[kind], spots[v]); });
      }
    }
    // a slow breath under the harmony of the bar
    const chord = now.inner.at(0)?.notes ?? [];
    for (const f of chord.slice(0, 3)) sing(f, start, beat * PIECES[piece].beats, s.pad / 0.05, ['sine', 4, 0.9, 1.6, 0.012], pad);
    // a heartbeat, very soft, for the worn tape
    if (s.pulse) strike(52, start, s.pulse, [[[1, 1, 0.22], [1.6, 0.5, 0.06]], 0.004, 0.22], spots.bass);
  }
  function step() {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0.13), p = ctx.createStereoPanner();
    s.buffer = snow; s.playbackRate.value = 0.7 + Math.random() * 0.3; f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 900; f.Q.value = 0.7; p.pan.value = crunch++ % 2 ? 0.45 : -0.45;
    s.connect(f).connect(g).connect(p).connect(out); s.start(); s.onended = () => p.disconnect();
  }
  const start = (name, wait) => { piece = name; bar = 0; due = ctx.currentTime + wait; told(name); };
  const clearSample = () => { const last = sample; sample = null; last?.done(); };
  const endSample = () => {
    const name = sample.name; clearSample();
    if (want !== name) start(want, 1.6);
    else if (stay) dismissed = name;
    else next();
  };
  function next() { if (stay) return start(want, 5); const i = order.indexOf(piece); want = order[(i + 1) % order.length]; start(want, 5); }
  // notes are written a second ahead; a piece that ends is followed by another one
  function write(until) {
    if (!sample && piece === dismissed) return;
    const t = ctx.currentTime;
    if (due < t - 0.2) due = t + 0.2;
    while (due < until) {
      const p = PIECES[piece], beat = 60 / (p.tempo * STYLES[style].tempo);
      if (bar >= p.bars.length) {
        if (context) return;
        if (sample) { if (due > t) return; endSample(); if (piece === dismissed) return; } else next();
        continue;
      }
      play(bar++, due, beat); due += p.beats * beat;
    }
  }
  // the music goes on by itself when the page is still
  const keep = (go) => { clearInterval(pump); pump = go ? setInterval(() => { if (on && ctx?.state === 'running') write(ctx.currentTime + 1.5); }, 250) : 0; };
  const wake = () => ctx.resume().catch(() => { /* the browser waits for a touch */ });
  return {
    get on() { return on; },
    get volume() { return vol; },
    get piece() { return piece; },
    get bar() { return bar; },
    get context() { return ctx; },
    heard(call) { told = call; },
    setVolume(v) {
      vol = Math.max(0, Math.min(1, v));
      if (vol > 0) lastVol = vol;
      if (master) { const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(gainOf(vol), t, 0.04); }
    },
    set(wish) {
      const was = on;
      on = wish; clearTimeout(timer); if (!on) clearSample();
      if (on && vol <= 0) vol = lastVol || 0.75;
      if (on && !ctx) build();
      if (!ctx) return;
      keep(on); bed.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.2);
      if (on) {
        wake(); if (!was) start(want, 0.8);
        master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(gainOf(vol), ctx.currentTime, 0.04);
      }
      out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(on ? 1.5 : 0, ctx.currentTime, on ? 0.7 : 0.25);
      if (!on) timer = setTimeout(() => ctx.suspend(), 1500);
    },
    style(name) { style = name; if (ctx) dress(); },
    // the piece of a scene; the bar in progress is finished first
    choose(name, now = false) { if (name === want && !now) return; clearSample(); dismissed = null; want = name; if (ctx && on) start(name, now ? 0.4 : 1.6); },
    preview(name, done) {
      if (!on || !ctx) return false;
      if (sample?.name === name) { endSample(); return false; }
      clearSample(); sample = { name, done }; start(name, 0.4); return true;
    },
    // one note of the celesta, for a finger on its keys
    key(freq) {
      if (!ctx) build();
      wake();
      if (!on) { clearTimeout(timer); if (vol <= 0) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(1, ctx.currentTime, 0.01); } out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(1.5, ctx.currentTime, 0.01); timer = setTimeout(() => { if (!on) { out.gain.setTargetAtTime(0, ctx.currentTime, 0.4); timer = setTimeout(() => ctx.suspend(), 1800); } }, 3500); }
      strike(freq, ctx.currentTime + 0.03, 1.6, BODY.celesta, spots.lead);
    },
    // everything at once, for a context that renders faster than real time
    render(name, look, seconds) { style = look; piece = name; build(); bar = 0; due = 0.1; write(seconds); return ctx.startRendering(); },
    hush(hidden) { if (ctx && on) { keep(!hidden); if (hidden) ctx.suspend(); else wake(); } },
    // speed: how fast the page moves, part: how far the window is open, near: how close the reader is, angle: where the camera stands around the tree
    follow(speed, cord, part = 1, near = 0, angle = null, spot = null) {
      if (!on || ctx?.state !== 'running') return;
      const t = ctx.currentTime, set = (p, v, slow) => p.setTargetAtTime(v, t, slow), s = STYLES[style];
      set(wind.f.Q, 1.4 + Math.min(4, speed * 1.4), 0.4); set(high.g.gain, 0.012 + Math.min(0.05, speed * 0.02), 0.3);
      set(tape.frequency, s.top * (0.35 + 0.65 * part) * (1 - 0.45 * near), 0.5);
      calm += ((1 - 0.45 * near) - calm) * 0.1; set(band.gain, calm * (0.5 + 0.5 * part), 0.4);
      if (spot) {
        const move = Math.min(1, Math.hypot(spot[0] - been[0], spot[1] - been[1]) * 9); been = spot; shift = [shift[0] + (spot[0] - shift[0]) * 0.12, shift[1] + (spot[1] - shift[1]) * 0.12];
        set(breeze.g.gain, 0.16 * move, move > 0.02 ? 0.12 : 0.5); air.positionX.setTargetAtTime(shift[0] * 2.4, t, 0.1); air.positionY.setTargetAtTime(shift[1] * 1.4, t, 0.1);
      }
      turn += s.orbit * 0.0022; if (s.orbit || angle !== null) place(turn + (angle ?? 0));
      walked += Math.min(3, speed) * 0.016;
      if (walked > 0.42) { walked = 0; step(); }
      write(t + 1);
    },
  };
}
