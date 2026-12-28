import { withLocations } from './program.js';
import { drawingClock } from './frames.js';
import { clamp, cross, ease, mix } from './math.js';
// Every road: one tale and its versions as threads of light in the dark. The camera climbs along them; from far away the roads are a tree.
import { plain as plainClick, replaceAddress } from './return.js';
import { say } from './words.js';
import { cinema } from './cinema.js';
import { power, quiet } from './power.js';

const canvas = document.querySelector('#roads'), root = document.documentElement, way = document.querySelector('#way');
const stops = [...document.querySelectorAll('main section')], finds = [...document.querySelectorAll('.find')], TAU = Math.PI * 2;
root.classList.add('plain');
document.body.classList.remove('plain');

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
let seed = 7; const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---------- the places: a cone of time, the oldest at the foot, the newest at the top
const N = 11, HIGH = 5.2, TOP = N * HIGH, radius = (y) => 1.5 + 17 * (1 - y / TOP);
const node = (i) => { const y = i * HIGH, a = i * 2.05 + 0.4, r = radius(y) * 0.74; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
const NODES = Array.from({ length: N }, (_, i) => node(i)), outward = (p) => unit([p[0], 0, p[2]]);
// from, to. These are the ties that the sources on the page name.
const ROADS = [[0, 1], [1, 2], [0, 2], [2, 3], [3, 4], [2, 5], [2, 6], [3, 7], [0, 8], [2, 9], [0, 10]];

// ---------- threads: every line is a list of points, its group (0..10 a place, 11.. a road, 30 the tree) and its strength
const lines = [];
const line = (points, group, strength = 1) => lines.push({ points, group, strength });
const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const FORMS = [
  // 0: the hard nut, two halves with wrinkles and a seam
  (put) => { for (const s of [-1, 1]) for (let k = 0; k < 15; k++) { const a = (k + 0.5) / 15 * Math.PI, w = k * 1.7; put(curve(44, (t) => { const b = (t - 0.5) * Math.PI, r = 1 + 0.07 * Math.sin(b * 9 + w) + 0.05 * Math.sin(b * 17 + w * 2); return [s * (Math.sin(a) * Math.cos(b) * r * 1.12 + 0.07), Math.sin(b) * r * 1.42, Math.cos(a) * Math.cos(b) * r * 1.12]; }), 0.75); }
    for (const s of [-1, 1]) for (let k = 1; k < 13; k++) { const b = (k / 13 - 0.5) * Math.PI; put(curve(40, (t) => { const a = mix(0.12, 0.88, t) * Math.PI, w = b + 0.10 * Math.sin(a * 9 + k * 2.1) + 0.05 * Math.sin(a * 21 + k), r = 1.02 + 0.06 * Math.sin(a * 13 + k); return [s * (Math.sin(a) * Math.cos(w) * r * 1.12 + 0.07), Math.sin(w) * r * 1.42, Math.cos(a) * Math.cos(w) * r * 1.12]; }), 0.6); }
    for (const s of [-0.08, 0, 0.08]) put(curve(70, (t) => [s, Math.sin(t * TAU) * 1.52, Math.cos(t * TAU) * 1.22]), 1.5); },
  // 1: the silver house
  (put) => { const w = 1.1, h = 0.95, d = 0.8; for (const z of [-d, d]) { put([[-w, -h, z], [w, -h, z], [w, 0.25, z], [0, 1.35, z], [-w, 0.25, z], [-w, -h, z]], 1.3); for (const x of [-0.62, 0, 0.62]) { put([[x - 0.17, -0.1, z], [x + 0.17, -0.1, z], [x + 0.17, -0.62, z], [x - 0.17, -0.62, z], [x - 0.17, -0.1, z]], 1.6); put([[x, -0.1, z], [x, -0.62, z]], 0.8); } }
    for (const [x, y] of [[-w, -h], [w, -h], [w, 0.25], [0, 1.35], [-w, 0.25]]) put([[x, y, -d], [x, y, d]], 1.1); for (let k = 1; k < 9; k++) for (const s of [-1, 1]) put(curve(8, (t) => [s * w * (1 - k / 9), 0.25 + 1.1 * k / 9 + 0.03 * Math.sin(t * 30 + k), mix(-d, d, t)]), 0.45); put([[0.5, 0.85, 0.3], [0.5, 1.45, 0.3], [0.74, 1.45, 0.3], [0.74, 0.6, 0.3]], 1); },
  // 2: the stage, one painted frame behind another
  (put) => { for (let k = 0; k < 9; k++) { const z = 2.0 - k * 0.55, q = 1 - k * 0.045, w = 1.75 * q, h = 1.25 * q; put([[-w, -h, z], ...curve(24, (t) => [-Math.cos(t * Math.PI) * w, h * 0.55 + Math.sin(t * Math.PI) * h * 0.65 + 0.05 * Math.sin(t * 40 + k), z]), [w, -h, z], [-w, -h, z]], k ? 0.7 : 1.7); }
    for (let k = -6; k <= 6; k++) put([[k * 0.28, -1.25, 2], [k * 0.17, -0.8, -2.4]], 0.45); for (let k = 0; k < 9; k++) put(curve(8, (t) => { const a = t * TAU; return [(k - 4) * 0.38 + 0.05 * Math.cos(a), -1.3 + 0.05 * Math.sin(a), 2.1]; }), 1.8); },
  // 3: two rings that share one centre
  (put) => { for (const s of [0, 1]) for (let k = 0; k < 7; k++) put(curve(80, (t) => { const a = t * TAU, r = 1.35 + 0.035 * k, p = [Math.cos(a) * r, Math.sin(a) * r, 0.10 * Math.sin(a * 3 + k * 0.8)]; return s ? [p[2], p[1] * 0.94, p[0]] : p; }), 0.55 + 0.6 * (k === 3)); },
  // 4: a window, and the morning behind it
  (put) => { for (const z of [0, 0.14]) put([[-0.95, -1.35, z], ...curve(20, (t) => [-Math.cos(t * Math.PI) * 0.95, 0.55 + Math.sin(t * Math.PI) * 0.95, z]), [0.95, -1.35, z], [-0.95, -1.35, z]], 1.4); put([[0, -1.35, 0], [0, 1.5, 0]], 1); for (const y of [-0.7, 0, 0.55]) put([[-0.95, y, 0], [0.95, y, 0]], 0.9);
    for (let k = 0; k < 25; k++) { const a = (k / 24) * Math.PI, r = 1.1 + 1.1 * chance(); put([[Math.cos(a) * 0.55, -0.7 + Math.sin(a) * 0.55, -1], [Math.cos(a) * r * 1.4, -0.7 + Math.sin(a) * r * 1.4, -1.25]], 0.7); } put(curve(40, (t) => [Math.cos(t * Math.PI) * 0.45, -0.7 + Math.sin(t * Math.PI) * 0.45, -1]), 1.6); },
  // 5: sheets on which a dance was written down
  (put) => { for (let s = 0; s < 4; s++) { const turn = (s - 1.5) * 0.36, place = (x, y) => { const z = 0.20 * Math.sin(x * 2 + s) - s * 0.16; return [x * Math.cos(turn) + z * Math.sin(turn), y + s * 0.07 - 0.1, z * Math.cos(turn) - x * Math.sin(turn)]; };
      put([[-0.85, -1.2], [0.85, -1.2], [0.85, 1.2], [-0.85, 1.2], [-0.85, -1.2]].flatMap(([x, y], i, all) => (i ? curve(8, (t) => place(mix(all[i - 1][0], x, t), mix(all[i - 1][1], y, t))) : [])), 1.1);
      for (let b = 0; b < 4; b++) { for (let l = 0; l < 5; l++) put(curve(12, (t) => place(mix(-0.7, 0.7, t), 0.95 - b * 0.55 - l * 0.055)), 0.4); for (let n = 0; n < 8; n++) { const x = -0.62 + n * 0.17 + chance() * 0.05, y = 0.95 - b * 0.55 - chance() * 0.22; put([place(x, y), place(x + 0.035, y)], 2.6); put([place(x + 0.04, y), place(x + 0.04, y + 0.17)], 0.7); } } } },
  // 6: the tree that grows
  (put) => { for (let k = 0; k < 30; k++) { const y = -1.5 + k * 0.115, r = 1.45 * (1 - k / 31) * (0.82 + 0.3 * ((k * 0.37) % 1)); for (let j = 0; j < 11; j++) { const a = j / 11 * TAU + k * 0.61; put(curve(5, (t) => [Math.cos(a) * r * t, y - 0.42 * r * t * t, Math.sin(a) * r * t]), 0.55); if ((j + k) % 4 === 0) put([[Math.cos(a) * r, y - 0.42 * r, Math.sin(a) * r], [Math.cos(a) * r, y - 0.42 * r - 0.05, Math.sin(a) * r]], 3); } } put([[0, -1.9, 0], [0, 2.05, 0]], 0.9); for (let j = 0; j < 8; j++) { const a = j / 8 * TAU; put([[0, 2.08, 0], [Math.cos(a) * (j % 2 ? 0.16 : 0.34), 2.08 + Math.sin(a) * (j % 2 ? 0.16 : 0.34), 0]], 2); } },
  // 7: a length of dyed cloth in the air, thread by thread
  (put) => { const cloth = (u, v) => [mix(-1.7, 1.7, u) + 0.2 * Math.sin(v * 5), 1.05 * Math.sin(u * 5.2 + 0.5) * (0.55 + 0.4 * v) + mix(-0.75, 0.75, v), 0.75 * Math.cos(u * 6.4 + v * 2.4)]; for (let k = 0; k <= 26; k++) put(curve(46, (t) => cloth(t, k / 26)), k % 26 ? 0.5 : 1.3); for (let k = 0; k <= 34; k++) put(curve(14, (t) => cloth(k / 34, t)), 0.34); },
  // 8: a television with its aerial, and a nut on the screen
  (put) => { const w = 1.3, h = 0.95, d = 0.6; for (const z of [-d, d]) put([[-w, -h, z], [w, -h, z], [w, h, z], [-w, h, z], [-w, -h, z]], 1.3); for (const [x, y] of [[-w, -h], [w, -h], [w, h], [-w, h]]) put([[x, y, -d], [x, y, d]], 1); const round = (q, k) => curve(48, (t) => { const a = t * TAU, c = Math.cos(a), s = Math.sin(a); return [-0.25 + Math.sign(c) * Math.abs(c) ** 0.5 * 0.88 * q, Math.sign(s) * Math.abs(s) ** 0.5 * 0.74 * q, d + 0.08 * k]; }); put(round(1, 1), 1.4); for (let k = 0; k < 17; k++) { const y = -0.66 + k * 0.0825; put(curve(20, (t) => [-0.25 + mix(-0.8, 0.8, t), y, d + 0.15 - 0.09 * (t - 0.5) ** 2 * 4]), 0.32 + 0.5 * chance()); }
    put(curve(30, (t) => [-0.25 + 0.26 * Math.sin(t * TAU), 0.36 * Math.cos(t * TAU), d + 0.2]), 2.2); put([[-0.25, 0.36, d + 0.2], [-0.25, -0.36, d + 0.2]], 1.6); for (const y of [0.5, 0.15]) put(curve(16, (t) => [0.98 + 0.13 * Math.cos(t * TAU), y + 0.13 * Math.sin(t * TAU), d]), 1.5); for (const s of [-1, 1]) put([[0, h, 0], [s * 0.85, 2.0, -0.2]], 1.3); for (const x of [-0.95, 0.95]) put([[x, -h, 0], [x * 1.16, -1.55, 0.1]], 1.1); },
  // 9: a porcelain vase
  (put) => { const r = (t) => 0.32 + 0.80 * Math.sin(clamp(t * 1.18) * Math.PI) ** 0.9 * (1 - 0.35 * t) + 0.28 * Math.max(0, t - 0.82) * 4; for (let k = 0; k < 26; k++) { const a = k / 26 * TAU; put(curve(26, (t) => [Math.cos(a + t * 0.5) * r(t), mix(-1.45, 1.5, t), Math.sin(a + t * 0.5) * r(t)]), 0.5); } for (const t of [0, 0.06, 0.62, 0.68, 0.94, 1]) put(curve(48, (q) => [Math.cos(q * TAU) * r(t), mix(-1.45, 1.5, t), Math.sin(q * TAU) * r(t)]), 1.3); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; put(curve(40, (t) => { const q = t * TAU, p = 0.26 * Math.abs(Math.cos(q * 2.5)) + 0.05, y = 0.36 + p * Math.sin(q) / 2.4, b = a + p * Math.cos(q) * 0.9; return [Math.cos(b) * (r(y) + 0.02), mix(-1.45, 1.5, y), Math.sin(b) * (r(y) + 0.02)]; }), 1.4); } },
  // 10: a book lies open and the nut stands on it, already cracked
  (put) => { for (const s of [-1, 1]) for (let k = 0; k < 11; k++) put(curve(18, (t) => [s * t * 1.7, -0.95 + 0.32 * Math.sin(t * Math.PI * 0.85) - k * 0.035 * t, 1.0]), k ? 0.4 : 1.3), put(curve(18, (t) => [s * t * 1.7, -0.95 + 0.32 * Math.sin(t * Math.PI * 0.85) - k * 0.035 * t, -1.0]), k ? 0.4 : 1.3); for (const x of [-1.7, 0, 1.7]) put([[x, x ? -0.80 : -0.95, -1], [x, x ? -0.80 : -0.95, 1]], 1.3); for (const s of [-1, 1]) for (let l = 0; l < 9; l++) put(curve(10, (t) => { const x = mix(0.2, 1.5, t) / 1.7; return [s * x * 1.7, -0.93 + 0.32 * Math.sin(x * Math.PI * 0.85), -0.8 + l * 0.2]; }), 0.5);
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const a = (k + 0.5) / 9 * Math.PI; put(curve(30, (t) => { const b = (t - 0.5) * Math.PI, r = 0.62 * (1 + 0.07 * Math.sin(b * 9 + k)), x = Math.sin(a) * Math.cos(b) * r, y = Math.sin(b) * r * 1.25, c = Math.cos(0.5), z = Math.sin(0.5); return [s * (x * c + y * z + 0.42), 0.32 + y * c - x * z, Math.cos(a) * Math.cos(b) * r]; }), 0.75); } for (let j = 0; j < 28; j++) { const a = j / 28 * TAU, r = j % 2 ? 0.34 : 0.7 + 0.5 * chance(); put([[Math.cos(a) * 0.1, 0.55 + Math.sin(a) * 0.1, 0], [Math.cos(a) * r, 0.55 + Math.sin(a) * r, 0]], 1.5); } },
];
const SIZE = [1.25, 1.35, 1.35, 1.3, 1.35, 1.35, 1.35, 1.35, 1.3, 1.3, 1.35];
function drawThreads() {
  FORMS.forEach((make, i) => { const c = NODES[i], f = outward(c), r = cross([0, 1, 0], f), k = SIZE[i]; make((points, strength = 1) => line(points.map(([x, y, z]) => [c[0] + (r[0] * x + f[0] * z) * k, c[1] + y * k, c[2] + (r[2] * x + f[2] * z) * k]), i, strength)); });
  // a road is a handful of threads that keep near each other
  ROADS.forEach(([a, b], i) => { const A = NODES[a], B = NODES[b], from = add(add(A, outward(A), -0.9), [0, -2.2, 0]), to = add(add(B, outward(B), -0.9), [0, -2.2, 0]), middle = add(from, to).map((v) => v / 2), bow = add([middle[0] * 0.3, middle[1], middle[2] * 0.3], [0, -1.5, 0]);
    for (let k = 0; k < 13; k++) { const p = chance() * TAU, w = 0.10 + 0.75 * chance(); line(curve(56, (t) => { const q = from.map((v, j) => mix(mix(v, bow[j], t), mix(bow[j], to[j], t), t)), s = Math.sin(t * Math.PI) * w; return [q[0] + s * Math.sin(t * 9 + p), q[1] + s * Math.cos(t * 7 + p * 2), q[2] + s * Math.cos(t * 8 + p)]; }), 11 + i, k ? 0.55 : 1.2); } });
  // the boughs: seen near as a few threads in the dark, seen from afar as a tree
  for (let k = 0; k < (power.light ? 300 : 620); k++) { const y = TOP * (1.03 - Math.sqrt(chance()) * 1.08), a = chance() * TAU, r = radius(Math.max(-2, y)) * (0.86 + 0.28 * chance()), from = 0.30 + 0.35 * chance(); line(curve(9, (t) => { const q = mix(from, 1, t); return [Math.cos(a + t * 0.06) * r * q, y - r * 0.34 * q * q + 0.35 * t ** 6, Math.sin(a + t * 0.06) * r * q]; }), 30, 0.35 + 0.6 * chance()); }
  for (let j = 0; j < 12; j++) { const a = j / 12 * TAU, r = j % 2 ? 1.1 : 2.6; line([[0, TOP + 2.4, 0], [Math.cos(a) * r, TOP + 2.4 + Math.sin(a) * r, 0]], 30, 3); line([[0, TOP + 2.4, 0], [0, TOP + 2.4 + Math.sin(a) * r, Math.cos(a) * r]], 30, 2); }
}

// ---------- the camera: two keys at every place, a way out through the nut and a last look from far away
const small = () => innerWidth < 760, keys = [];
function plan() {
  const tall = !small() && innerWidth < innerHeight, near = small() ? 9.6 : tall ? 9.4 : 7.3, low = small() ? 1.75 : tall ? 1.7 : 1.32, side = small() ? 0 : tall ? 0.8 : 1.7; keys.length = 0;
  const at = (i, near_, turn, lift = 0.5) => { const c = NODES[i], f = outward(c), r = cross([0, 1, 0], f), d = unit(add(f, r, turn)); return { eye: add(add(c, d, near_), [0, lift, 0]), look: add(add(c, r, -side), [0, -low, 0]) }; };
  const c = NODES[0], f = outward(c); keys.push([0, { eye: add(c, f, 0.55), look: add(c, f, -4) }], [0.35, { eye: add(c, f, 0.75), look: add(c, f, -4) }]);
  stops.slice(1, -1).forEach((_, i) => { keys.push([i + 1, at(i, near, -0.34)], [i + 1.52, at(i, near * 0.86, 0.22, 0.25)]);
    // through the stage, and out behind it
    if (i === 2) { const n = NODES[2], g = outward(n); keys.push([i + 1.72, { eye: add(add(n, g, 1.5), [0, -0.1, 0]), look: add(n, g, -6) }], [i + 1.83, { eye: add(add(n, g, -3.4), [0, 0.6, 0]), look: NODES[3] }]); } });
  const far = small() ? 126 : tall ? 104 : 82, aim = (e) => { const f = unit([-e[0], 0, -e[2]]), q = cross(f, [0, 1, 0]); return { eye: e, look: add([0, small() ? 14 : 27, 0], q, small() ? 0 : tall ? -11 : -17) }; }; keys.push([N + 1.15, aim([far * 0.80, 30, far * 0.62])], [N + 1.6, aim([far * 0.60, 25, far * 0.78])]);
}
const LAST = N + 1.6;
function camera(t) {
  let i = keys.findIndex((k) => k[0] > t); if (i < 0) i = keys.length - 1; if (i < 1) i = 1;
  const [a, A] = keys[i - 1], [b, B] = keys[i], u = clamp((t - a) / (b - a)), s = ease(u), P = (keys[i - 2] ?? keys[i - 1])[1], Q = (keys[i + 1] ?? keys[i])[1];
  const bend = (k) => A[k].map((v, j) => { const m = (B[k][j] - P[k][j]) * 0.22, n = (Q[k][j] - v) * 0.22, s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * v + (s3 - 2 * s2 + s) * m + (3 * s2 - 2 * s3) * B[k][j] + (s3 - s2) * n; });
  return { eye: bend('eye'), look: bend('look') };
}

// ---------- light
const VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; layout(location = 2) in vec3 c; // point and place along the line; group, strength, seed
uniform vec3 eye, right, up, ahead; uniform vec2 size; uniform float time, zoom, focus, whole, still; uniform float lit[31], drawn[31];
out vec2 v; out float light, core, warm;
vec3 seen(vec3 p) { p += .025 * still * vec3(sin(time * .6 + p.y * 1.3 + c.z * 9.), sin(time * .5 + p.x * 1.1), cos(time * .4 + p.z)); vec3 d = p - eye; return vec3(dot(d, right), dot(d, up), dot(d, ahead)); }
void main() {
  int g = int(c.x + .5); vec3 p = seen(a.xyz), q = seen(b.xyz); float side = float(gl_VertexID & 1) * 2. - 1., end = float(gl_VertexID >> 1); const float NEAR = .12;
  if (max(p.z, q.z) < NEAR || lit[g] < .003) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (p.z < NEAR) p = mix(p, q, (NEAR - p.z) / (q.z - p.z)); if (q.z < NEAR) q = mix(q, p, (NEAR - q.z) / (p.z - q.z));
  vec2 m = p.xy / p.z * zoom * size.y, n = q.xy / q.z * zoom * size.y, d = n - m; float l = length(d); d = l > 1e-3 ? d / l : vec2(1., 0.);
  float z = mix(p.z, q.z, end), along = mix(a.w, b.w, end), unit_ = zoom * size.y / z, dpr = size.y / 900.;
  float soft = min(26. * dpr, abs(z - focus) / focus * 2.6 * dpr * (1. - whole) * smoothstep(.2, 1.2, abs(z - focus)));
  float w = clamp(unit_ * .0055, .55 * dpr, 2.6 * dpr); core = w + soft;
  float here = drawn[g] - along, pen = smoothstep(0., .02, here);
  if (g > 10 && g < 30) pen *= smoothstep(0., .14, along) * smoothstep(1., .86, along);
  // a pulse runs along the roads; the hand of the light is seen while a line is being drawn
  float pulse = g > 10 && g < 30 ? 2.2 * still * exp(-pow((fract(time * .07 + c.z * .4) - along) * 26., 2.)) : 0., hand = 3.5 * exp(-max(here, 0.) * 40.) * step(drawn[g], .995);
  light = 1.25 * c.y * lit[g] * pen * (1. + pulse + hand) * (.72 + .5 * fract(c.z * 7.3)) * w / core * exp(-max(z - 6., 0.) * .035 * (1. - whole)) * (1. + .22 * still * sin(time * (1. + 2. * c.z) + along * 18. + c.z * 40.)); light *= smoothstep(NEAR, .9, z);
  warm = clamp(pulse * .35 + (g == 30 ? .15 : 0.), 0., 1.); float wide = core * 1. + 24. * dpr * (1. - whole * .6); v = vec2(side * wide, 0.); vec2 s = mix(m, n, end) + vec2(-d.y, d.x) * side * wide + d * (end * 2. - 1.) * .6;
  gl_Position = vec4(s / size * 2., 0., 1.);
}`;
const FRAG = `#version 300 es
precision highp float; in vec2 v; in float light, core, warm; out vec4 o; uniform float dpr;
void main() { float x = abs(v.x) / core, y = abs(v.x) / dpr, l = light * (exp(-x * x * 2.) + .060 * exp(-y * .42) + .020 * exp(-y * .13)); o = vec4(l * mix(vec3(.86, .92, 1.), vec3(1., .74, .62), warm), 1.); }`;
// snow and dust, with now and then a grain that turns its face to the light
const SNOWV = `#version 300 es
precision highp float; uniform vec3 eye, right, up, ahead; uniform vec2 size; uniform float time, zoom, focus, whole, still; out float light, soft_;
float h(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() { float i = float(gl_VertexID); vec3 box = vec3(20.), p = vec3(h(i), h(i + 7.7), h(i + 3.1)) * box; p.y -= still * time * (.10 + .22 * h(i + 1.)); p.x += still * .5 * sin(time * .2 + i); p = mod(p - eye, box) - box * .5; float x = dot(p, right), y = dot(p, up), z = dot(p, ahead);
  if (z < .3) { gl_Position = vec4(2.); return; } float s = (.014 + .030 * h(i + 5.)) * zoom * size.y / z, b = abs(z - focus) * .5 * size.y / 900.; gl_PointSize = min(60., 2.2 * size.y / 900. + s + b); soft_ = clamp(b / 6., 0., 1.);
  float glint = pow(max(0., sin(time * (.4 + h(i + 9.)) * still + i)), 40.); light = (.60 + 3.4 * glint * step(.7, h(i + 2.))) * smoothstep(13., 5., z) * smoothstep(.3, 1.6, z) / (1. + b * .5) * (1. - whole); gl_Position = vec4(vec2(x, y) / z * zoom * size.y / size * 2., 0., 1.); }`;
const SNOWF = `#version 300 es
precision highp float; in float light, soft_; out vec4 o; void main() { float r = length(gl_PointCoord - .5) * 2.; o = vec4(vec3(.86, .91, 1.) * light * mix(exp(-r * r * 5.), smoothstep(1., .75, r) * .5, soft_) * step(r, 1.), 1.); }`;
// glitter: grains that sit on the lines and answer the light one after another
const GRAINV = `#version 300 es
precision highp float; layout(location = 0) in vec4 a; layout(location = 1) in vec3 c; uniform vec3 eye, right, up, ahead; uniform vec2 size; uniform float time, zoom, focus, whole, still, lit[31], drawn[31]; out float light, star; out vec3 tint;
void main() { int g = int(c.x + .5); vec3 d = a.xyz - eye; float x = dot(d, right), y = dot(d, up), z = dot(d, ahead); if (z < .4 || drawn[g] < a.w) { gl_Position = vec4(2.); return; }
  vec3 n = normalize(fract(sin(vec3(c.z * 127.1, c.z * 311.7, c.z * 74.7)) * 43758.5) - .5); float turn = dot(n, normalize(d)) * 9. + c.z * 60. + time * .55 * still, flash = pow(max(0., cos(turn)), 26.);
  float dpr = size.y / 900., b = abs(z - focus) * .7 * dpr * (1. - whole); star = flash; light = lit[g] * (.10 + 1.9 * flash) * c.y * mix(1. / (1. + b * .35), .8, whole) * smoothstep(.4, 1.5, z) * exp(-max(z - 7., 0.) * .05 * (1. - whole));
  gl_PointSize = (mix(4., 26., flash) * mix(1., .55, whole) + b) * dpr * clamp(7. / z, .55 + .4 * whole, 1.5); tint = mix(vec3(.84, .91, 1.), vec3(1., .80, .72), step(.72, fract(c.z * 13.7))); gl_Position = vec4(vec2(x, y) / z * zoom * size.y / size * 2., 0., 1.); }`;
const GRAINF = `#version 300 es
precision highp float; in float light, star; in vec3 tint; out vec4 o; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = length(q), l = exp(-r * r * 22.) + .10 * exp(-r * 4.) + star * .5 * (exp(-abs(q.x) * 60.) * exp(-abs(q.y) * 4.5) + exp(-abs(q.y) * 60.) * exp(-abs(q.x) * 4.5)); o = vec4(tint * l * light * smoothstep(1., .6, r), 1.); }`;
// the air: a cold breath around the lit place
const AIRV = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`;
const AIRF = `#version 300 es
precision highp float; out vec4 o; uniform vec2 size, spot; uniform float time, glow, still;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec2 p = gl_FragCoord.xy / size.y, d = p - spot; float f = n(p * 2.3 + vec2(time * .02 * still, 0.)) * .6 + n(p * 5.1 - time * .03 * still) * .4, r = length(d * vec2(1., 1.25)); o = vec4(vec3(.010, .011, .020) + vec3(.050, .070, .120) * glow * exp(-r * r * 5.) * (.45 + f) + vec3(.044, .018, .030) * f * exp(-r * 2.4) * glow, 1.); }`;

let gl;
const program = (vs, fs) => withLocations(gl, vs, fs);

function begin() {
  drawThreads();
  const roads = program(VERT, FRAG), snow = program(SNOWV, SNOWF), air = program(AIRV, AIRF), grain = program(GRAINV, GRAINF), film = cinema(gl, 'velvet');
  let count = 0; for (const l of lines) count += l.points.length - 1; const data = new Float32Array(count * 11); let k = 0;
  for (const l of lines) { const s = chance(), n = l.points.length - 1; for (let i = 0; i < n; i++, k += 11) data.set([...l.points[i], i / n, ...l.points[i + 1], (i + 1) / n, l.group, l.strength, s], k); }
  const vao = gl.createVertexArray(), empty = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  [[4, 0], [4, 16], [3, 32]].forEach(([size, from], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 44, from); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
  const sand = []; for (const l of lines) { const n = l.points.length - 1; for (let i = 0; i < n; i++) if (chance() < (l.group === 30 ? 0.42 : l.group > 10 ? 0.5 : Math.min(0.55, len(sub(l.points[i + 1], l.points[i])) * 5))) { const t = chance(); sand.push(...l.points[i].map((v, j) => mix(v, l.points[i + 1][j], t)), (i + t) / n, l.group, 0.5 + chance() * 0.9, chance()); } }
  const beach = gl.createVertexArray(), grains = sand.length / 7; gl.bindVertexArray(beach); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sand), gl.STATIC_DRAW); [[4, 0], [3, 16]].forEach(([size, from], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 28, from); }); gl.bindVertexArray(null);
  let sharp = power.light ? 0.8 : 1, at = null, last = 0, pace = 16, hand = [0, 0], lean = [0, 0]; const lit = new Float32Array(31), drawn = new Float32Array(31), taken = new Set();
  const size = () => { const d = Math.min(power.phone ? 1.6 : 2, devicePixelRatio || 1) * sharp; canvas.width = Math.round(innerWidth * d); canvas.height = Math.round(canvas.clientHeight * d); plan(); };
  addEventListener('resize', () => {
    if (!fits()) return read();
    for (const el of finds) el.style.removeProperty('transform');
    size();
  }, { signal });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hand = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { signal });
  size();
  const progress = () => clamp(scrollY / Math.max(1, way.offsetHeight - innerHeight)) * LAST;
  // the lights along the road: each belongs to the stretch between two places
  const spots = finds.map((el) => { const i = +el.dataset.after, side = i % 2 ? 1 : -1, c = camera(i + 1.66), f = unit(sub(c.look, c.eye)), r = unit(cross(f, [0, 1, 0])); return { el, from: i + 1.54, to: i + 1.98, p: add(add(add(c.eye, f, 4.2), r, side * (small() ? 0.5 : 1.3)), [0, 0.5, 0]) }; });
  const tell = document.querySelector('#found');
  finds.forEach((el, i) => {
    const button = el.querySelector('button');
    button.addEventListener('click', () => {
      button.setAttribute('aria-expanded', String(el.classList.toggle('open')));
      taken.add(i);
      tell.textContent = taken.size === finds.length ? say('You found every small light on the way.') : say('You found {n} of {m} small lights. The others are still on the road.', { n: taken.size, m: finds.length });
    }, { signal });
  });
  const draw = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
    const want = progress();
    at = at === null ? want : at + (want - at) * (1 - Math.exp(-dt * 4.2));
    lean = lean.map((v, i) => v + (hand[i] - v) * (1 - Math.exp(-dt * 2.2)));
    const view = camera(at), ahead = unit(sub(view.look, view.eye)), right = unit(cross(ahead, [0, 1, 0])), up = cross(right, ahead), whole = ease((at - N - 0.55) / 0.55), W = canvas.width, H = canvas.height, zoom = small() ? 0.86 : 1.02;
    const eye = add(add(view.eye, right, lean[0] * 0.28 * (1 - whole)), up, -lean[1] * 0.18 * (1 - whole)), here = clamp(Math.floor(at - 0.72), 0, N - 1), focus = Math.max(1.4, mix(Math.min(...NODES.map((c) => { const z = dot(sub(c, eye), ahead); return z > 0.8 ? z : 99; })), 100, whole));
    for (let i = 0; i < N; i++) { const come = ease((at - i - 0.42 + (i ? 0 : 2)) / 0.62); drawn[i] = come * 1.02; lit[i] = come * mix(i === here ? 1 : 0.5, 0.42, whole); }
    ROADS.forEach(([, b], i) => { drawn[11 + i] = ease((at - b - 0.02) / 0.9) * 1.02; lit[11 + i] = drawn[11 + i] > 0 ? mix(0.8, 0.34, whole) * (1 + 0.25 * taken.size / finds.length) : 0; }); drawn[30] = 1.02; lit[30] = mix(0.24, 0.50, whole) * clamp(at * 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(empty);
    const c = whole > 0.5 ? [0, 28, 0] : NODES[here], d = sub(c, eye), z = Math.max(0.5, dot(d, ahead)); gl.useProgram(air.p); gl.uniform2f(air.at.size, W, H); gl.uniform2f(air.at.spot, W / H / 2 + clamp(dot(d, right) / z * zoom, -1, 1), 0.5 + clamp(dot(d, up) / z * zoom, -0.5, 0.5)); gl.uniform1f(air.at.time, now / 1000); gl.uniform1f(air.at.still, 1); gl.uniform1f(air.at.glow, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (const q of [roads, snow, grain]) { gl.useProgram(q.p); gl.uniform3fv(q.at.eye, eye); gl.uniform3fv(q.at.right, right); gl.uniform3fv(q.at.up, up); gl.uniform3fv(q.at.ahead, ahead); gl.uniform2f(q.at.size, W, H); gl.uniform1f(q.at.time, (now / 1000) % 1000); gl.uniform1f(q.at.zoom, zoom); gl.uniform1f(q.at.focus, focus); gl.uniform1f(q.at.whole, whole); gl.uniform1f(q.at.still, 1); }
    gl.useProgram(roads.p); gl.uniform1fv(roads.at.lit, lit); gl.uniform1fv(roads.at.drawn, drawn); gl.uniform1f(roads.at.dpr, H / 900); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.useProgram(grain.p); gl.uniform1fv(grain.at.lit, lit); gl.uniform1fv(grain.at.drawn, drawn); gl.bindVertexArray(beach); gl.drawArrays(gl.POINTS, 0, grains);
    if (whole < 0.99) { gl.useProgram(snow.p); gl.bindVertexArray(empty); gl.drawArrays(gl.POINTS, 0, power.light ? 900 : 2600); }
    gl.disable(gl.BLEND); film.load(whole > 0.5 ? 'home' : 'velvet'); film.develop();
    stops.forEach((s, i) => {
      const end = i === stops.length - 1;
      const v = i === 0 ? 1 - ease((at - 0.28) / 0.22) : end ? ease((at - N - 1.0) / 0.3) : ease((at - i + 0.12) / 0.16) * (1 - ease((at - i - 0.50) / 0.14));
      if ((v === 0 && s.style.opacity === '0') || (v === 1 && s.style.opacity === '1')) return;
      s.style.opacity = v.toFixed(3);
      s.style.visibility = v < 0.01 ? 'hidden' : 'visible';
      s.style.setProperty('--come', v.toFixed(3));
    });
    for (const s of spots) {
      const q = sub(s.p, eye), depth = dot(q, ahead);
      const v = ease((at - s.from) / 0.08) * (1 - ease((at - s.to) / 0.06));
      if (v < 0.02) {
        if (s.el.style.visibility === 'hidden') continue;
        s.el.style.visibility = 'hidden';
        s.el.style.opacity = '0';
        s.el.style.removeProperty('transform');
        continue;
      }
      s.el.style.visibility = 'visible';
      s.el.style.opacity = v.toFixed(3);
      // The camera can pass the light while the reader is moving from its button to its source.
      if (s.el.style.transform && (depth < 0.7 || s.el.classList.contains('open') || s.el.matches(':focus-within'))) continue;
      const x = clamp((depth < 0.7 ? 0.28 : 0.5 + dot(q, right) / depth * zoom * H / W) * innerWidth, 40, innerWidth - 40);
      const y = clamp((depth < 0.7 ? 0.42 : 0.5 - dot(q, up) / depth * zoom) * canvas.clientHeight, 100, innerHeight - 210);
      s.el.style.setProperty('--x', x.toFixed(1) + 'px');
      s.el.style.transform = `translate(var(--x), ${y.toFixed(1)}px)`;
      s.el.classList.toggle('left', x > innerWidth * 0.5);
    }
    // a slower machine gets a softer picture before it gets a slower one
    pace += (clock.interval - pace) * 0.04; if (pace > 34 && sharp > 0.5) { sharp *= 0.85; pace = 16; size(); }
  };
  const clock = drawingClock();
  const frame = (now) => {
    if (signal.aborted) return;
    if (!document.hidden && !plots.open && clock.due(now)) {
      try { draw(now); } catch { read(); return; }
    }
    requestAnimationFrame(frame);
  };
  root.classList.add('ready');
  requestAnimationFrame(frame);
}

// Keep native links, sections and disclosures until the motion view can take over.
const controller = new AbortController(), { signal } = controller;
const section = document.querySelector('#plots'), plots = document.createElement('dialog');
const cards = [...section.querySelectorAll('.plot-card')], links = [...document.querySelectorAll('.plots-btn')];
const later = section.querySelector('.plots-part');
const plotIds = new Set([section.id, section.getAttribute('aria-labelledby'), later.id, ...cards.map((c) => c.id)]);
const inline = () => /^#(?:timeline|lights|t-lights|light-\d+)$/.test(location.hash);
const fits = () => innerHeight >= 540 && stops.every((s) => [...s.children].every((c) => c.offsetTop >= 72 && c.offsetTop + c.offsetHeight <= innerHeight));
function read() {
  if (signal.aborted) return;
  const target = document.getElementById(location.hash.slice(1)) || stops.find((s) => s.style.visibility === 'visible');
  controller.abort();
  if (plots.open) plots.close();
  if (plots.isConnected) { section.append(...plots.childNodes); plots.replaceWith(section); }
  root.classList.remove('ready', 'plots-open');
  root.classList.add('plain');
  for (const el of [...stops, ...finds, way]) el.removeAttribute('style');
  for (const a of links) a.removeAttribute('aria-haspopup');
  if (target && (scrollY > 0 || plotIds.has(target.id))) (target === plots ? section : target).scrollIntoView();
}

function enablePlots() {
  const grid = section.querySelector('.plots-grid'), shut = section.querySelector('.plots-shut');
  plots.id = section.id;
  plots.setAttribute('aria-labelledby', section.getAttribute('aria-labelledby'));
  plots.append(...section.childNodes);
  section.replaceWith(plots);
  let opener = null;
  const openPlots = (id, trigger = null) => {
    if (!plots.open) {
      opener = trigger;
      plots.showModal();
      root.classList.add('plots-open');
    }
    for (const c of cards) c.classList.toggle('is-target', c.id === id);
    const target = id === later.id ? later : cards.find((c) => c.id === id);
    if (target) target.scrollIntoView({ block: 'start' });
    else grid.scrollTop = 0;
    (target || grid).focus({ preventScroll: true });
    if (location.hash !== '#' + id) replaceAddress('#' + id);
  };

  plots.addEventListener('close', () => {
    root.classList.remove('plots-open');
    for (const c of cards) c.classList.remove('is-target');
    if (plotIds.has(location.hash.slice(1))) replaceAddress(location.pathname + location.search);
    opener?.focus({ preventScroll: true });
    if (document.activeElement === document.body) document.querySelector('main').focus({ preventScroll: true });
    opener = null;
  }, { signal });
  for (const a of links) {
    a.setAttribute('aria-haspopup', 'dialog');
    a.addEventListener('click', (e) => {
      if (!plainClick(e)) return;
      e.preventDefault();
      openPlots(a.hash.slice(1), a);
    }, { signal });
  }
  shut.addEventListener('click', () => plots.close(), { signal });
  plots.addEventListener('click', (e) => { if (e.target === plots) plots.close(); }, { signal });
  const syncHash = () => {
    const id = location.hash.slice(1);
    if (inline()) { read(); document.getElementById(id)?.focus(); }
    else if (plotIds.has(id)) openPlots(id);
    else if (plots.open) plots.close();
  };
  addEventListener('hashchange', syncHash, { signal });
  syncHash();
}

if (!quiet.matches && !inline() && innerHeight >= 540 && plots.showModal) {
  try {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (gl) {
      root.classList.remove('plain');
      way.style.height = `${(LAST * 135 + 100).toFixed(0)}vh`;
      begin();
      enablePlots();
      canvas.addEventListener('webglcontextlost', read, { signal });
      quiet.addEventListener('change', () => { if (quiet.matches) read(); });
      document.fonts.ready.then(() => { if (!signal.aborted && !fits()) read(); });
    }
  } catch { read(); }
}
