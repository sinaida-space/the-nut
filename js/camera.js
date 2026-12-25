// One camera for the words and the picture: it waits on every scene and travels between two of them.
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const REST = 0.19;
// How each sheet of a title stands: the angle it is turned by and the edge it turns around.
const PLANES = {
  flat: { rx: 0, ry: 0, pivot: [0.5, 0.5] },
  floor: { rx: 0.98, ry: 0, pivot: [0.5, 0.8] },
  left: { rx: 0, ry: -0.42, pivot: [0, 0.5] },
  right: { rx: 0, ry: 0.42, pivot: [1, 0.5] },
  up: { rx: -0.52, ry: 0, pivot: [0.5, 1] },
};
// The plain way between two scenes: the lens finds the words and goes on through them, or steps back from them.
const WAYS = [
  { out: (k, n, W) => ({ z: k ** 1.6 * W * (0.6 + 0.06 * n), blur: 0.5 * k }), into: (k, n, W) => ({ z: -(k ** 1.4) * W * (0.9 + 0.3 * n), blur: 0.7 * k }), lens: (b) => [0, 0, 1 + 0.3 * b] },
  { out: (k, n, W) => ({ z: -(k ** 1.5) * W * (1.1 + 0.3 * n), blur: 0.7 * k }), into: (k, n, W) => ({ z: k ** 1.5 * W * (0.5 + 0.05 * n), blur: 0.5 * k }), lens: (b) => [0, 0, 1 - 0.18 * b] },
];
const way = (seed) => WAYS[((seed % 2) + 2) % 2];
const wave = Math.sin;
// Movements that say what the words say. k is 0 when the title is read and 1 when it is far; n is the number of the line. dim replaces the usual fading.
const SENSE = {
  // out of sleep: nothing travels, the eye blinks twice and the words clear and brighten
  wake: { into: (k) => ({ blur: clamp(k * 0.95 + 0.4 * k * wave(k * 9.4) ** 2), dim: 1 - smooth(0.04, 0.96, k) }) },
  // a memory: long out of focus, then suddenly known
  recall: { into: (k, n) => ({ blur: Math.sqrt(k), dim: 1 - smooth(0.3, 1, k + 0.1 * n * k) }) },
  // the last line hits the shell and trembles
  crack: { into: (k, n, W) => (n < 2 ? { blur: 0.6 * k } : { x: wave(k * 46) * k * (1 - k) * W * 0.03, ry: wave(k * 38) * k * (1 - k) * 0.25 }), out: (k, n, W) => ({ z: k ** 1.6 * W * 0.7, blur: 0.4 * k }) },
  // small steps along the floor, towards the reader
  march: { into: (k, n, W, H) => (n < 2 ? { blur: 0.7 * k } : { z: -k * W * 1.5, y: -Math.abs(wave(k * 22)) * H * 0.02 }) },
  // a spell holds: a slow turn that does not finish
  spell: { into: (k) => ({ ry: 0.7 * k, blur: 0.35 * k }), out: (k) => ({ ry: -0.7 * k, blur: 0.5 * k }) },
  give: { out: (k, n, W) => (n ? { z: -k * W * 1.6, blur: 0.4 * k } : { blur: 0.6 * k }) },
  through: { into: (k, n, W) => ({ z: -k * W * (0.7 + 0.9 * n), blur: 0.4 * k }), out: (k, n, W) => ({ z: k ** 1.4 * W * (0.55 + 0.07 * n) }) },
  // the sentence breaks off: the last line goes silent first
  hush: { out: (k, n) => ({ blur: 0.3 * k, dim: 1 - smooth(0, n === 2 ? 0.3 : 0.9, k) }) },
  // people step back from the stage
  recede: { into: (k) => ({ blur: 0.6 * k }), out: (k, n, W) => ({ z: -(k ** 1.2) * W * (0.6 + 1.1 * n), blur: 0.5 * k }) },
  // a sheet of paper is put down on the table
  lay: { into: (k, n, W, H) => ({ lift: smooth(0, 0.8, k), y: -k * H * 0.12 }) },
  // up like a curtain, and one word is late
  rise: { into: (k, n, W, H) => ({ y: k ** 1.2 * H * (0.35 + 0.35 * n) }), out: (k, n, W, H) => ({ y: -(k ** 1.4) * H * 1.1 }) },
  // everyone stays and one word is moved to the side
  aside: { into: (k, n, W) => (n === 2 ? { x: -k * W * 0.4, blur: 0.3 * k } : { blur: 0.6 * k }), out: (k, n, W) => (n === 2 ? { x: k * W * 0.5 } : { blur: 0.6 * k }) },
  // from the ground up
  grow: { into: (k, n, W) => ({ z: -(k ** 0.8) * W * (0.5 + 1.6 * n), foot: 1 }), out: (k, n, W) => ({ z: k ** 1.5 * W * 0.5, foot: 1, blur: 0.3 * k }) },
  // it thins out where it stands
  vanish: { into: (k) => ({ blur: 0.5 * k }), out: (k, n) => ({ blur: k, dim: 1 - smooth(0, n ? 0.55 : 0.9, k) }) },
  // flakes come down and swing
  settle: { into: (k, n, W, H) => ({ y: -k * H * (0.35 + 0.16 * n), x: wave(k * 6 + n * 2) * k * W * 0.05, ry: wave(k * 6 + n * 2) * 0.35 * k }), out: (k) => ({ blur: 0.8 * k }) },
  waltz: { into: (k, n, W) => ({ ry: 2.4 * k, x: wave(k * 3.1) * W * 0.12 }), out: (k, n, W) => ({ ry: -2.4 * k, x: -wave(k * 3.1) * W * 0.12 }) },
  // one step lower with every line, like the notes
  steps: { into: (k, n, W, H) => ({ y: -Math.ceil(clamp(k - 0.02) * 4) / 4 * H * (0.16 + 0.14 * n) * smooth(0, 0.1, k), dim: 1 - smooth(0.5 - 0.15 * n, 0.95, k) }) },
  // eyes fill: the words swim and run a little
  cry: { into: (k) => ({ blur: 0.7 * k }), out: (k, n, W, H) => ({ blur: Math.sqrt(k) * 0.8, y: k * H * 0.1 }) },
  // papers are thrown down
  fall: { into: (k, n, W, H) => ({ y: -(k ** 1.6) * H * (0.9 + 0.3 * n), rx: 0.9 * k, ry: (n % 2 ? 0.5 : -0.5) * k }) },
  leave: { into: (k) => ({ blur: 0.6 * k }), out: (k, n, W) => ({ x: k ** 1.4 * W * (1.3 - 0.25 * n) }) },
  // back between the branches
  hide: { into: (k) => ({ blur: 0.4 * k }), out: (k, n, W) => ({ z: -k * W * (0.5 + 0.9 * n), blur: 0.9 * k, dim: 1 - smooth(0.1, 0.8, k) }) },
  back: { into: (k, n, W) => ({ z: -(k ** 1.1) * W * 2.4, blur: 0.7 * k }) },
  // from hand to hand: the next line starts where the last one ends
  pass: { into: (k, n, W) => ({ x: -smooth(0.12 * (2 - n), 1, k) * W * 0.9 }), out: (k, n, W) => ({ x: smooth(0.1 * (2 - n), 1, k) * W * 1.2 }) },
  run: { into: (k, n, W) => (n === 1 ? { x: -k * W * 1.2 } : { blur: 0.6 * k }), out: (k, n, W, H) => (n === 1 ? { x: k * W * 1.6, y: -Math.abs(wave(k * 14)) * H * 0.04 } : { blur: 0.6 * k }) },
  turn: { into: (k, n) => (n === 2 ? { blur: 0.5 * k, ry: 1.2 * k } : { ry: (n ? -1 : 1) * 1.5 * k }), out: (k) => ({ blur: 0.7 * k }) },
  sweep: { into: (k) => ({ blur: 0.6 * k }), out: (k, n, W) => ({ x: k ** 1.2 * W * (0.9 + 0.3 * n), ry: 0.3 * k, blur: 0.4 * k }) },
};

// off: -0.5 when the scene is next, 0 in the middle of it, 0.5 when it is over. Returns how a line lies and how much of it shows.
export function line(plane, off, n, seed, W, H, sway = [0, 0], still = false, sense = '') {
  const base = PLANES[plane] ?? PLANES.flat, small = W < 761 || H < 521 ? 0.55 : 1, away = off > 0;
  const lag = Math.min(W < 761 ? 0.12 : 0.05, n * (W < 761 ? 0.05 : 0.022)), k = away ? smooth(REST + lag * 0.5, 0.5, off) : 1 - smooth(-0.5, -REST + lag, off);
  if (still) return { ...base, rx: 0, ry: 0, x: 0, y: 0, z: 0, alpha: 1 - smooth(0.5, 1, k) };
  const narrow = W < 761, say = SENSE[sense]?.[away ? 'out' : 'into'], m = k ? (say ?? way(away ? seed : seed - 1)[away ? 'out' : 'into'])(k, n, W, H) : {};
  // a slow breath forward while the scene is read
  const breath = off * W * 0.05 * (1 + (narrow ? 0 : n)), lie = base.rx * small * (1 - (m.lift ?? 0));
  return { pivot: m.foot ? [0.5, 1] : base.pivot, rx: lie + (m.rx ?? 0) - sway[1] * 0.05, ry: base.ry * small + (m.ry ?? 0) + sway[0] * 0.07, x: m.x ?? 0, y: m.y ?? 0, z: (m.z ?? 0) + breath, blur: m.blur ?? 0, alpha: m.dim ?? 1 - smooth(0.55, 0.98, k) };
}
// Where the lens stands between the scenes of one chapter: each has a place for its subject and a distance.
export function lens(cams, at, seed) {
  const i = Math.min(cams.length - 1, Math.floor(at)), f = at - i, a = cams[i], b = cams[Math.min(cams.length - 1, i + 1)];
  const t = smooth(REST, 1 - REST, f), bump = Math.sin(Math.PI * t), [x, y, z] = way(seed + i).lens(bump), breath = 1 + 0.05 * (f < 0.5 ? f : f - 1);
  return [a[0] + (b[0] - a[0]) * t + x, a[1] + (b[1] - a[1]) * t + y, (a[2] + (b[2] - a[2]) * t) * z * breath];
}
