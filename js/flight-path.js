// The camera path, apart from any picture. A key says what is looked at and how, never where the camera stands:
//   at    the point in the middle of the frame
//   turn  compass angle of the camera around that point, degrees
//   lift  its height above the horizon, degrees
//   tall  how much of the world the frame holds from top to bottom at that point
//   lens  vertical angle of view, degrees; near zero the lines stay parallel and the view is isometric
//   roll  the horizon, degrees
//   focus where the sharp plane lies, 1 at the point, less in front of it
//   blur  how soft things far from the point become, in thousandths of the frame
//   wide  how much an upright screen steps back to keep the sides, 0 to 1
//   warm, cold  the lamps of the house and the window; shaft  light standing in the air
// Two keys with the same `tall` and another `lens` are a dolly zoom: the subject holds still and the space behind it breathes.
const ISO = 35.264;
export const DESK = [-3.45, -3.2, 1.52], GLASS = { at: [-3.42, -3.03, 1.685], r: 0.105 };
// The box stands inside the ball on the desk, a hundred and thirty times smaller, turned to face the chair.
export const SMALL = { centre: [0, -1, 4], r: 13.5, turn: 270 };
export const ICE = { at: [0.20, 0.74, 3.20], r: 0.17, turn: 283 };
const rad = Math.PI / 180, tree = (z) => [0, 1.5, z];
const beyond = (d) => [ICE.at[0] - Math.cos(ICE.turn * rad) * d, ICE.at[1] - Math.sin(ICE.turn * rad) * d, ICE.at[2]];

// one shot in the room, up to the crystal
export const ROOM = [
  { t: 0.00, at: [-0.1, -1.15, 1.75], turn: -56, lift: ISO, tall: 12.6, lens: 5, roll: 0, blur: 9, wide: 0.9, warm: 1, cold: 1, shaft: 0.8 },
  { t: 0.07, at: [0, -1.1, 1.7], turn: -44, lift: ISO, tall: 11.4, lens: 6, roll: 0, blur: 9, wide: 0.9, warm: 1, cold: 1, shaft: 0.9 },
  { t: 0.13, at: [0.5, -1.5, 1.2], turn: -52, lift: 27, tall: 7.5, lens: 24, roll: -4, blur: 14, wide: 0.6, warm: 1, cold: 1, shaft: 1 },
  { t: 0.18, at: [0.2, -1.0, 1.0], turn: -76, lift: 12, tall: 3.3, lens: 46, roll: -5, blur: 17, wide: 0.3, warm: 1.05, cold: 0.95, shaft: 1 },
  { t: 0.23, at: [0, -0.32, 0.98], turn: -90, lift: 5, tall: 1.15, lens: 50, roll: 0, blur: 17, wide: 0.35, warm: 1.1, cold: 0.95, shaft: 1 },
  { t: 0.255, at: [0, -0.28, 1.0], turn: -90, lift: 4, tall: 0.92, lens: 54, roll: 3, blur: 17, wide: 0.3, warm: 1.1, cold: 0.95, shaft: 1 },
  { t: 0.30, at: [0, 0.55, 1.04], turn: -91, lift: 2, tall: 0.95, lens: 62, roll: 9, blur: 15, wide: 0, warm: 1.15, cold: 0.95, shaft: 1, focus: 0.62 },
  { t: 0.345, at: tree(1.55), turn: -74, lift: 3, tall: 2.05, lens: 64, roll: 5, blur: 11, wide: 0, warm: 1.2, cold: 1, shaft: 1, focus: 0.55 },
  { t: 0.39, at: tree(1.85), turn: -28, lift: -7, tall: 2.25, lens: 62, roll: -5, blur: 10, wide: 0.2, warm: 1.2, cold: 1.05, shaft: 1, focus: 0.62 },
  { t: 0.44, at: tree(2.25), turn: 50, lift: -4, tall: 2.35, lens: 60, roll: -9, blur: 10, wide: 0, warm: 1.15, cold: 1.1, shaft: 1, focus: 0.66 },
  { t: 0.49, at: tree(2.70), turn: 140, lift: 6, tall: 2.0, lens: 60, roll: -4, blur: 11, wide: 0, warm: 1.1, cold: 1.1, shaft: 1, focus: 0.7 },
  { t: 0.54, at: [0.03, 1.36, 3.10], turn: 232, lift: 9, tall: 1.25, lens: 56, roll: 7, blur: 16, wide: 0.15, warm: 1.1, cold: 1.1, shaft: 0.8, focus: 0.8 },
  { t: 0.572, at: ICE.at, turn: ICE.turn, lift: 0, tall: 0.62, lens: 50, roll: 5, blur: 16, wide: 0.2, warm: 1.1, cold: 1.1, shaft: 0.3 },
  { t: 0.612, at: beyond(0.04), turn: ICE.turn, lift: 0, tall: 0.24, lens: 50, roll: 0, blur: 12, wide: 0, warm: 1.1, cold: 1.1, shaft: 0 },
  { t: 0.66, at: beyond(0.30), turn: ICE.turn, lift: 0, tall: 0.20, lens: 50, roll: 0, blur: 8, wide: 0, warm: 1.1, cold: 1.1, shaft: 0 },
];
// the second shot begins inside the ball, in the small world's own measures, and ends in the room
const inside = (k) => {
  const s = GLASS.r / SMALL.r, a = SMALL.turn * rad, d = k.at.map((v, i) => (v - SMALL.centre[i]) * s);
  return { ...k, at: [GLASS.at[0] + d[0] * Math.cos(a) - d[1] * Math.sin(a), GLASS.at[1] + d[0] * Math.sin(a) + d[1] * Math.cos(a), GLASS.at[2] + d[2]], turn: k.turn + SMALL.turn, tall: k.tall * s };
};
const [dx, dy, dz] = DESK;
export const BALL = [
  { t: 0.56, at: [0.6, -1.6, 1.7], turn: -20, lift: 2, tall: 10.6, lens: 52, roll: 0, blur: 9, wide: 0, warm: 1, cold: 1, shaft: 0 },
  { t: 0.63, at: [0.4, -1.4, 1.6], turn: -27, lift: 5, tall: 9.4, lens: 52, roll: 0, blur: 9, wide: 0, warm: 1, cold: 1, shaft: 0 },
  { t: 0.68, at: [0, -1.1, 1.4], turn: -42, lift: 24, tall: 10.6, lens: 54, roll: -3, blur: 9, wide: 0.1, warm: 1, cold: 1, shaft: 0 },
  { t: 0.72, at: [0, -1, 2.6], turn: -45, lift: 24, tall: 17, lens: 56, roll: 0, blur: 9, wide: 0.1, warm: 1, cold: 1, shaft: 0 },
].map(inside).concat([
  { t: 0.765, at: [dx + 0.10, dy + 0.16, dz + 0.135], turn: 226, lift: 13, tall: 0.40, lens: 62, roll: 0, blur: 5, wide: 0.3, warm: 1.1, cold: 1, shaft: 0.7, focus: 0.92 },
  { t: 0.79, at: [dx + 0.15, dy + 0.14, dz + 0.135], turn: 228, lift: 10, tall: 0.46, lens: 64, roll: 0, blur: 5, wide: 0.3, warm: 1.1, cold: 1, shaft: 1, focus: 0.95 },
  { t: 0.865, at: [dx + 0.15, dy + 0.14, dz + 0.135], turn: 228, lift: 8, tall: 0.46, lens: 17, roll: 0, blur: 16, wide: 0.2, warm: 0.9, cold: 1.15, shaft: 0.6, focus: 0.98 },
  { t: 0.90, at: [dx + 0.7, dy + 0.6, dz + 0.15], turn: 256, lift: 46, tall: 2.7, lens: 42, roll: 4, blur: 10, wide: 0.3, warm: 0.7, cold: 1.25, shaft: 1 },
  { t: 0.94, at: [-0.6, 0.2, 1.6], turn: 262, lift: 78, tall: 7.0, lens: 18, roll: 5, blur: 14, wide: 0.6, warm: 0.7, cold: 1.25, shaft: 1 },
  { t: 0.96, at: [0, 0.3, 1.6], turn: 278, lift: 80, tall: 9.0, lens: 11, roll: 0, blur: 14, wide: 0.8, warm: 0.85, cold: 1.15, shaft: 0.9 },
  { t: 1.00, at: [-0.1, -1.15, 1.75], turn: 304, lift: ISO, tall: 12.6, lens: 5, roll: 0, blur: 9, wide: 0.9, warm: 1, cold: 1, shaft: 0.8 },
]);
// stills for a reader who prefers no motion
export const STILLS = [0.03, 0.18, 0.24, 0.30, 0.42, 0.575, 0.67, 0.765, 0.865, 0.95, 1];
// how far the shell stands open
export const shell = (t) => { const s = (a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); }; return 0.62 * s(0.195, 0.285) * (1 - s(0.40, 0.5)); };

const FIELDS = ['turn', 'lift', 'tall', 'lens', 'roll', 'focus', 'blur', 'wide', 'warm', 'cold', 'shaft'], LOG = new Set(['tall', 'lens']);
// A curve through the keys with no stops and no overshoot: slopes follow the neighbours and flatten at turning points.
function curve(keys, value) {
  const x = keys.map((k) => k.t), y = keys.map(value), n = x.length;
  const d = x.slice(1).map((v, i) => (y[i + 1] - y[i]) / (v - x[i]));
  const m = y.map((_, i) => { if (!i || i === n - 1) return 0; const a = d[i - 1], b = d[i]; if (a * b <= 0) return 0; const p = x[i] - x[i - 1], q = x[i + 1] - x[i], u = 2 * q + p, w = q + 2 * p; return (u + w) / (u / a + w / b); });
  return (t) => {
    let i = 0; while (i < n - 2 && t > x[i + 1]) i++;
    const h = x[i + 1] - x[i], s = Math.min(1, Math.max(0, (t - x[i]) / h)), r = 1 - s;
    return y[i] * (1 + 2 * s) * r * r + m[i] * h * s * r * r + y[i + 1] * s * s * (3 - 2 * s) - m[i + 1] * h * s * s * r;
  };
}
export function path(keys) {
  const at = [0, 1, 2].map((i) => curve(keys, (k) => k.at[i]));
  const rest = FIELDS.map((f) => [f, LOG.has(f) ? ((c) => (t) => Math.exp(c(t)))(curve(keys, (k) => Math.log(k[f]))) : curve(keys, (k) => k[f] ?? 1)]);
  return (t) => ({ at: at.map((c) => c(t)), ...Object.fromEntries(rest.map(([f, c]) => [f, c(t)])) });
}
// From a framing to a standing point. `ratio` is width over height.
export function stand(k, ratio) {
  const tall = k.tall * (1 + k.wide * Math.max(0, 1.5 / ratio - 1)), far = tall / 2 / Math.tan(k.lens * rad / 2);
  const a = k.turn * rad, b = k.lift * rad, out = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
  return { ...k, tall, far, out, eye: k.at.map((v, i) => v + out[i] * far) };
}
