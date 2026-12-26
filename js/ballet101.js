// Ballet 101: a theatre made of glitter. It gathers out of the dark, the chandelier and the footlights fall on every grain, and at the end the whole house stands in an open nut.
import { cinema } from './cinema.js';
import { power, quiet, rest } from './power.js';

const canvas = document.querySelector('#house'), root = document.documentElement, way = document.querySelector('#way');
const steps = [...document.querySelectorAll('main section')], marks = [...document.querySelectorAll('#steps a')], TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
let seed = 11; const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---------- the grains: place, normal (zero for things that have no side), part, seed, owner, weight
const HALL = 0, SEAT = 1, LAMP = 2, FRAME = 3, VEIL = 4, STAGE = 5, PIT = 6, TREE = 7, CORPS = 8, SHOE = 9, SKIRT = 10, FLOWER = 11, SCALE = 12, SHELL = 13, SNOW = 14, PARTS = 15;
const share = power.light ? 0.34 : power.phone ? 0.62 : 1.6, sand = [];
const grain = (p, n, part, own = 0, weight = 1) => sand.push(p[0], p[1], p[2], n[0], n[1], n[2], part, chance(), own, weight);
const NONE = [0, 0, 0];
// a surface: grains fall on it at random, and each knows which way the surface looks
const cloth = (count, f, part, own = 0, weight = 1, flip = 1) => { for (let i = 0; i < count * share; i++) { const u = chance(), v = chance(), p = f(u, v), a = sub(f(u + 0.002, v), p), b = sub(f(u, v + 0.002), p); grain(p, unit(cross(a, b)).map((x) => x * flip), part, own, weight * (0.55 + 0.7 * chance())); } };
// a string of beads: even, brighter, the drawing of the thing
const beads = (count, f, part, own = 0, weight = 1.5, n = NONE) => { const k = Math.max(3, Math.round(count * Math.sqrt(share))); for (let i = 0; i <= k; i++) grain(f(i / k), typeof n === 'function' ? n(i / k) : n, part, own, weight); };

const R = 5, SWEEP = 2.25, bow = (a, r = R) => [Math.sin(a) * r * 0.92, Math.cos(a) * r], inward = (a) => () => [-Math.sin(a), 0, -Math.cos(a)];
// the two legs as they stand on a picture 1330 wide: the left and the right edge at every height, turned into round bodies
const PX = 0.00279, line = (rows, y) => { let i = 1; while (i < rows.length - 1 && rows[i][0] < y) i++; const A = rows[i - 1], B = rows[i], t = clamp((y - A[0]) / (B[0] - A[0])); return A.map((v, k) => mix(v, B[k], t)); };
const close = (px, py, [x, y, X, Y], w) => { const t = clamp(((px - x) * (X - x) + (py - y) * (Y - y)) / ((X - x) ** 2 + (Y - y) ** 2)); return Math.hypot(px - mix(x, X, t), py - mix(y, Y, t)) < w; };
const leg = (rows, floor, deep, z, what, edges) => { const at = (py) => { const [, l, R] = line(rows, py); return [l, R - l]; }; return { floor, deep, at, what, edges, skin: (py, a, k = 1) => { const [l, w] = at(py); return [(l + w / 2 - 740 + Math.sin(a) * w / 2 * k) * PX, (floor - py) * PX, z + Math.cos(a) * w / 2 * k * deep * PX]; } }; };
const VAMP = [[604, 1050], [612, 1095], [632, 1150], [660, 1181], [690, 1150], [710, 1095], [717, 1050]], SIDE = [[866, 944], [858, 985], [838, 1025], [812, 1062], [792, 1100], [780, 1142]];
const LEGS = [
  leg([[-60, 560, 790], [300, 612, 806], [540, 634, 800], [600, 632, 795], [700, 628, 785], [800, 632, 755], [870, 632, 735], [930, 628, 716], [960, 620, 712], [1000, 608, 713], [1060, 602, 718], [1120, 602, 719], [1180, 604, 717], [1230, 612, 710], [1262, 619, 699], [1275, 623, 694]], 1275, 0.95, 0.06,
    (px, py, front) => { if ((py > 930 && py < 966) || (front > 0 && (close(px, py, [606, 1062, 714, 992], 17) || close(px, py, [612, 986, 717, 1062], 17)))) return 1; if (front <= 0) return py > 990 ? 0 : 3; let i = 1; while (i < VAMP.length - 1 && VAMP[i][0] < px) i++; const t = clamp((px - VAMP[i - 1][0]) / (VAMP[i][0] - VAMP[i - 1][0])); return py > mix(VAMP[i - 1][1], VAMP[i][1], t) ? 0 : 3; }, [VAMP]),
  leg([[-60, 730, 950], [300, 772, 884], [540, 792, 868], [600, 790, 865], [700, 780, 862], [800, 757, 855], [870, 737, 851], [910, 740, 848], [936, 742, 852], [948, 743, 896], [970, 744, 918], [1000, 746, 908], [1050, 750, 880], [1100, 762, 864], [1150, 779, 860], [1200, 790, 857], [1246, 803, 853]], 1246, 0.62, -0.42,
    (px, py) => { if ((py > 906 && py < 936 && px < 852) || close(px, py, [746, 1020, 858, 938], 14) || close(px, py, [744, 962, 838, 1020], 13) || close(px, py, [750, 1046, 814, 1062], 13)) return 1; const [, x] = line(SIDE.map(([a, b]) => [b, a]), py); return py > 1142 || (py > 942 && px > x) ? 0 : 3; }, [SIDE]),
];
function build() {
  // four tiers of boxes in a horseshoe
  for (let k = 0; k < 4; k++) {
    const y = 0.55 + k * 1.22, boxes = 19;
    cloth(3000, (u, v) => { const a = mix(-SWEEP, SWEEP, u), [x, z] = bow(a, R - 0.14 * Math.sin(v * Math.PI)); return [x, y + v * 0.42, z]; }, HALL, 0, 0.72);
    const face = (t) => inward(mix(-SWEEP, SWEEP, t))();
    for (const [h, w] of [[0.43, 2], [0.38, 1], [0.02, 1.4]]) beads(420, (t) => { const [x, z] = bow(mix(-SWEEP, SWEEP, t), R - 0.05); return [x, y + h, z]; }, HALL, 0, w, face);
    beads(620, (t) => { const [x, z] = bow(mix(-SWEEP, SWEEP, t), R - 0.17); return [x, y + 0.34 - 0.18 * Math.abs(Math.sin(t * Math.PI * boxes)), z]; }, HALL, 0, 1.5, face);
    for (let b = 0; b <= boxes; b++) { const a = mix(-SWEEP, SWEEP, b / boxes), [x, z] = bow(a, R + 0.1); beads(20, (t) => [x, y + 0.42 + t * 0.8, z], HALL, 0, 1.1, inward(a));
      if (b < boxes) { const m = a + SWEEP / boxes, half = SWEEP / boxes; beads(16, (t) => { const [p, q] = bow(m + (t - 0.5) * 2 * half, R + 0.1); return [p, y + 0.98 + 0.2 * Math.sin(t * Math.PI), q]; }, HALL, 0, 1, inward(m)); const [p, q] = bow(m, R - 0.22); for (let j = 0; j < 3; j++) grain([p + (j - 1) * 0.05 * Math.cos(m), y + 0.36 + (j === 1 ? 0.07 : 0), q - (j - 1) * 0.05 * Math.sin(m)], NONE, LAMP, 1, 3.4);
        cloth(60, (u, v) => { const [s, w] = bow(mix(a, a + 2 * half, u), R + 0.75); return [s, y + 0.3 + v * 0.8, w]; }, HALL, 0, 0.35); } }
  }
  // the ceiling
  const dome = (r, a) => [Math.sin(a) * r * R * 0.92, 5.55 + 1.15 * Math.cos(r * Math.PI / 2), Math.cos(a) * r * R];
  cloth(4200, (u, v) => dome(Math.sqrt(u), v * TAU), HALL, 0, 0.55, 1);
  for (const r of [0.24, 0.27, 0.55, 0.92, 0.97]) beads(r * 420, (t) => dome(r, t * TAU), HALL, 0, 1.3, (t) => [0, -1, 0]);
  for (let k = 0; k < 24; k++) beads(34, (t) => dome(mix(0.27, 0.92, t), k / 24 * TAU + 0.05 * Math.sin(t * 9)), HALL, 0, 0.9, [0, -1, 0]);
  for (let k = 0; k < 12; k++) beads(44, (t) => { const q = t * TAU; return dome(0.73 + 0.10 * Math.cos(q), (k + 0.5) / 12 * TAU + 0.16 * Math.sin(q)); }, HALL, 0, 1, [0, -1, 0]);
  // the chandelier
  for (const [r, y, n] of [[1.05, 3.95, 26], [0.74, 4.3, 18], [0.42, 4.62, 10]]) {
    beads(n * 9, (t) => [Math.cos(t * TAU) * r, y, Math.sin(t * TAU) * r], LAMP, 0, 1.3);
    for (let k = 0; k < n; k++) { const a = k / n * TAU, x = Math.cos(a), z = Math.sin(a); grain([x * r, y + 0.16, z * r], NONE, LAMP, 1, 5); beads(5, (t) => [x * r, y + t * 0.12, z * r], LAMP, 0, 0.9); beads(14, (t) => { const q = a + t * TAU / n; return [Math.cos(q) * r, y - 0.17 * Math.sin(t * Math.PI), Math.sin(q) * r]; }, LAMP, 0, 1.2); beads(18, (t) => { const q = mix(r, 0.08, t); return [x * q, y + 0.42 * t * t + 0.02, z * q]; }, LAMP, 0, 0.8); }
  }
  for (let i = 0; i < 900 * share; i++) { const a = chance() * TAU, t = chance(), r = 0.95 * Math.sin(t * Math.PI * 0.5) * (0.9 + 0.1 * chance()); grain([Math.cos(a) * r, 3.3 + 0.62 * t, Math.sin(a) * r], unit([Math.cos(a), -0.6, Math.sin(a)]), LAMP, 0, 1.2); }
  beads(40, (t) => [0, mix(4.6, 6.6, t), 0], LAMP, 0, 0.8);
  // the seats, in arcs around the stage
  let who = 0;
  for (let row = 0; row < 11; row++) { const r = 6.5 + row * 0.62, n = Math.round(r * 2.1); for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n - 0.5) * 1.5, x = Math.sin(a) * r, z = Math.cos(a) * r - 8.9, w = 0.17, y = -0.62 + row * 0.035; if (Math.hypot(x / 0.92, z) > R - 0.55 || Math.abs(x) < 0.17) continue; who++;
    const at = (u, v) => { const s = (u - 0.5) * 2 * w; return [x + s * Math.cos(a), y + v * 0.36 * (1 - 0.35 * (s / w) ** 2), z - s * Math.sin(a) + 0.03 * v]; }; cloth(30, at, SEAT, who, 0.9); beads(9, (t) => at(t, 1.05), SEAT, who, 1.5); grain([x, y + 0.52, z], NONE, SEAT, -who, 3.2); } }
  // the golden frame of the stage, with a nut above it
  const arch = (t, w, h) => { const c = 0.9, side = h - c, top = 2 * (w - c), arc = c * Math.PI / 2, all = 2 * side + top + 2 * arc; let s = t * all; if (s < side) return [-w, s]; s -= side; if (s < arc) { const q = s / c; return [-w + c - Math.cos(q) * c, side + Math.sin(q) * c]; } s -= arc; if (s < top) return [-w + c + s, h]; s -= top; if (s < arc) { const q = s / c; return [w - c + Math.sin(q) * c, side + Math.cos(q) * c]; } return [w, side - (s - arc)]; };
  cloth(6200, (u, v) => { const [x, y] = arch(u, 3.25 + v * 0.5, 4.75 + v * 0.42); return [x, y + 0.1, -4.2 + 0.2 * Math.sin(v * Math.PI)]; }, FRAME, 0, 0.8, 1);
  for (const [w, h, k] of [[3.25, 4.75, 2.1], [3.33, 4.82, 1.1], [3.66, 5.1, 1.1], [3.75, 5.17, 1.9]]) beads(560, (t) => { const [x, y] = arch(t, w, h); return [x, y + 0.1, -4.06]; }, FRAME, 0, k, [0, 0, 1]);
  for (const s of [0, Math.PI]) beads(1300, (t) => { const d = Math.sin(t * 190 + s) * 0.14, [x, y] = arch(t, 3.5 + d, 4.96 + d); return [x, y + 0.1, -3.98]; }, FRAME, 0, 1.2, [0, 0, 1]);
  cloth(900, (u, v) => { const a = u * TAU, b = (v - 0.5) * Math.PI, r = 0.4 * (1 + 0.08 * Math.sin(b * 9 + a * 5)); return [Math.cos(a) * Math.cos(b) * r, 5.42 + Math.sin(b) * r * 1.22, -4 + Math.sin(a) * Math.cos(b) * r]; }, FRAME, 0, 1.2, -1); beads(70, (t) => [0.02, 5.42 + Math.sin(t * TAU) * 0.5, -4 + Math.cos(t * TAU) * 0.42], FRAME, 0, 2);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) beads(24, (t) => { const q = 0.3 + k * 0.22, l = 0.55 + 0.35 * Math.sin(k); return [s * (0.36 + t * l * Math.cos(q - t)), 5.25 + t * l * Math.sin(q - t * 0.8) * 0.8, -3.95]; }, FRAME, 0, 1.3);
  // a veil of falling snow in place of a curtain
  const folds = (x, y) => -4.38 + 0.13 * Math.sin(x * 7 + 0.5 * Math.sin(y * 1.4)) + 0.05 * Math.sin(x * 17 + y);
  cloth(9500, (u, v) => { const x = mix(-3.2, 3.2, u), y = mix(0.12, 4.75, v); return [x, y, folds(x, y)]; }, VEIL, 0, 0.9, 1);
  for (let k = 0; k < 46; k++) { const x = mix(-3.15, 3.15, k / 45); beads(70, (t) => [x, mix(0.12, 4.7, t), folds(x, t * 4.6)], VEIL, 0, 0.8, [0, 0, 1]); }
  // the boards, and firs painted on frames
  for (let k = -9; k <= 9; k++) beads(110, (t) => [k * mix(0.36, 0.30, t), 0.08, mix(-4.2, -10.6, t)], STAGE, 0, 0.8, [0, 1, 0]);
  cloth(4200, (u, v) => [mix(-3.4, 3.4, u), 0.08, mix(-4.2, -10.6, v)], STAGE, 0, 0.55, -1);
  for (let w = 0; w < 5; w++) for (const s of [-1, 1]) { const z = -5.3 - w * 1.15, base = s * (3.15 - w * 0.10), tall = 4.3 - w * 0.22; for (let i = 0; i < 780 * share; i++) { const t = chance() ** 0.8, tier = (t * 9) % 1, half = (1 - t) * (0.75 + 0.55 * (1 - tier)) * 1.05; grain([base + (chance() * 2 - 1) * half, 0.1 + t * tall, z + 0.02 * chance()], [0, 0, 1], STAGE, 0, 0.5 + 0.8 * chance()); }
    for (let i = 0; i < 9; i++) for (const q of [-1, 1]) { const t = i / 9; beads(12, (m) => [base + q * (1 - t) * 1.35 * m, 0.1 + t * tall - 0.22 * m * m + 0.12, z + 0.05], STAGE, 0, 1.3, [0, 0, 1]); } }
  for (let i = 0; i < 260 * share; i++) grain([mix(-3.2, 3.2, chance()), mix(1.6, 4.9, chance()), -10.9], NONE, STAGE, 1, 1 + 1.6 * chance());
  // the orchestra: a rail and a small lamp on every stand
  for (const h of [-0.15, 0.05]) beads(260, (t) => { const a = (t - 0.5) * 2.1; return [Math.sin(a) * 3.6, h, -5.6 + Math.cos(a) * 2.55]; }, PIT, 0, 1.4, [0, 0.4, 1]);
  cloth(1100, (u, v) => { const a = (u - 0.5) * 2.1; return [Math.sin(a) * 3.6, -0.62 + v * 0.65, -5.6 + Math.cos(a) * 2.55]; }, PIT, 0, 0.6, -1);
  for (let k = 0; k < 28; k++) { const a = (k / 27 - 0.5) * 1.7, r = k % 2 ? 1 : 0.86, x = Math.sin(a) * 3.3 * r, z = -5.5 + Math.cos(a) * 2.2 * r; grain([x, -0.2, z], NONE, PIT, 1, 4.6); beads(8, (t) => [x + (t - 0.5) * 0.24, -0.3, z], PIT, 1, 1.4); for (let j = 0; j < 14; j++) grain([x + (chance() - 0.5) * 0.3, -0.32 - 0.18 * chance(), z + chance() * 0.16], NONE, PIT, 1, 0.7); }
  // the tree. Its foot is at the origin and the shader sets it on the stage
  for (let k = 0; k < 34; k++) { const t = k / 34, y = 0.35 + t * 3.7, r = 1.55 * (1 - t) + 0.05; for (let j = 0; j < 17; j++) { const a = j / 17 * TAU + k * 0.7, q = r * (0.8 + 0.3 * chance()); for (let i = 0; i < 15 * share; i++) { const m = Math.sqrt(chance()), w = (chance() - 0.5) * 0.16; grain([Math.cos(a + w) * q * m, y - 0.34 * q * m * m + (chance() - 0.5) * 0.05, Math.sin(a + w) * q * m], unit([Math.cos(a), 0.5, Math.sin(a)]), TREE, 0, 0.8); } if ((j * 7 + k * 3) % 5 === 0) grain([Math.cos(a) * q, y - 0.34 * q + 0.06, Math.sin(a) * q], NONE, TREE, 1, 4.4); if ((j * 5 + k) % 7 === 0) grain([Math.cos(a) * q * 0.96, y - 0.36 * q - 0.05, Math.sin(a) * q * 0.96], NONE, TREE, 2, 3); } }
  for (let j = 0; j < 10; j++) { const a = j / 10 * TAU; beads(12, (t) => [Math.cos(a) * t * (j % 2 ? 0.16 : 0.34), 4.2 + Math.sin(a) * t * (j % 2 ? 0.16 : 0.34), 0], TREE, 1, 2); }
  // the corps de ballet: from above every skirt is a snowflake
  for (let d = 0; d < 36; d++) { for (let j = 0; j < 12; j++) { const a = j / 12 * TAU; beads(9, (t) => { const r = 0.05 + 0.25 * t; return [Math.cos(a) * r, 0.02 * Math.sin(a * 5), Math.sin(a) * r]; }, CORPS, d, 1.3); beads(5, (t) => { const r = 0.16, b = a + (t - 0.5) * TAU / 12; return [Math.cos(b) * (r + 0.05 * Math.abs(t - 0.5) * 2), 0, Math.sin(b) * (r + 0.05 * Math.abs(t - 0.5) * 2)]; }, CORPS, d, 1); } for (let i = 0; i < 40 * share; i++) { const a = chance() * TAU, r = 0.3 * Math.sqrt(chance()); grain([Math.cos(a) * r, 0, Math.sin(a) * r], NONE, CORPS, d, 0.7); } grain([0, 0.12, 0], NONE, CORPS, d, 3); }
  // two feet on their tips, one from the front and one from the side, against a lamp that stands behind them
  for (const leg of LEGS) for (let i = 0; i < 15000 * share; i++) { const py = mix(560, 1275, Math.sqrt(chance())), a = chance() * TAU; if (py > leg.floor) continue; const [l, w] = leg.at(py), px = l + w / 2 + Math.sin(a) * w / 2, what = leg.what(px, py, Math.cos(a)); if (what === 3 && chance() > 0.5) continue;
    grain(leg.skin(py, a, 1.035), [Math.sin(a), 0, Math.cos(a) / leg.deep], SHOE, what, what === 1 ? 1.5 : 1); }
  for (const leg of LEGS) for (const edge of leg.edges) beads(90, (t) => { const k = t * (edge.length - 1), n = Math.min(edge.length - 2, Math.floor(k)), px = mix(edge[n][0], edge[n + 1][0], k - n), py = mix(edge[n][1], edge[n + 1][1], k - n), [l, w] = leg.at(py); return leg.skin(py, Math.asin(clamp((px - l - w / 2) / (w / 2), -1, 1)), 1.05); }, SHOE, 1, 1.4, [0, 0, 1]);
  // tulle with the lamp behind it
  for (let l = 0; l < 3; l++) { const hem = (a) => 640 + l * 16 + 34 * Math.sin(a * 5 + l * 2) + 26 * Math.sin(a * 13 + l), drop = (u, v) => { const a = u * TAU, py = mix(-60, hem(a), v), wide = mix(300, 436, v ** 1.4) * (1 - l * 0.055) * (1 + (0.02 + 0.055 * v) * Math.sin(a * 17 + l * 2.1 + 0.8 * Math.sin(v * 4)) + 0.03 * v * Math.sin(a * 7 + l)); return [(757 - 740 + Math.sin(a) * wide) * PX, (1275 - py) * PX, Math.cos(a) * wide * PX * 0.72]; };
    cloth(15000, (u, v) => drop(u, v ** 0.8), SHOE, 2, 0.8, 1); beads(620, (t) => drop(t, 1), SHOE, 2, 1.0, (t) => [Math.sin(t * TAU), 0, Math.cos(t * TAU)]); for (let k = 0; k < 40; k++) beads(56, (t) => drop((k + 0.5 * l) / 40, t), SHOE, 2, 0.75, [Math.sin(k / 40 * TAU), 0, Math.cos(k / 40 * TAU)]); }
  // the floor: the light runs towards us and the two feet cut it
  for (let i = 0; i < 42000 * share; i++) grain([mix(-4.2, 4.2, chance()), 0, mix(-2.4, 4.0, chance())], [0, 1, 0], SHOE, 4, 0.8 + 0.9 * chance());
  // a skirt that turns, seven layers of tulle
  for (let l = 0; l < 7; l++) { cloth(1500, (u, v) => { const a = u * TAU, r = 0.16 + v * (1.35 - l * 0.09), w = 0.10 * v * Math.sin(a * 14 + l * 1.3) + 0.05 * v * Math.sin(a * 5 + l); return [Math.cos(a) * r, 0.05 - l * 0.055 - 0.42 * v * v * (0.45 + l * 0.12) + w, Math.sin(a) * r]; }, SKIRT, l, 0.85, -1); beads(330, (t) => { const a = t * TAU, r = 1.51 - l * 0.09; return [Math.cos(a) * r, 0.05 - l * 0.055 - 0.42 * (0.45 + l * 0.12) + 0.10 * Math.sin(a * 14 + l * 1.3) + 0.05 * Math.sin(a * 5 + l), Math.sin(a) * r]; }, SKIRT, l, 1.5); }
  cloth(900, (u, v) => { const a = u * TAU, r = 0.16 + 0.05 * Math.cos(v * Math.PI * 1.1); return [Math.cos(a) * r, 0.05 + v * 0.5, Math.sin(a) * r * 0.8]; }, SKIRT, 0, 1.2, 1);
  // flowers of the waltz
  for (let f = 0; f < 11; f++) { const big = f ? 0.34 + 0.16 * chance() : 0.72; for (let ring = 0; ring < 3; ring++) { const n = 5 + ring * 2; for (let j = 0; j < n; j++) { const a = j / n * TAU + ring * 0.5, r = big * (0.45 + ring * 0.32), rise = (3 - ring) * 0.16 * big; const petal = (u, v) => { const s = (u - 0.5) * Math.sin(v * Math.PI * 0.86 + 0.16) * 1.25 * r * 0.62, q = 0.05 + v * r; return [Math.cos(a) * q - Math.sin(a) * s, rise + (0.5 - ring * 0.12) * v * big * (1 - 0.45 * v) + 1.3 * s * s / r, Math.sin(a) * q + Math.cos(a) * s]; }; cloth(f ? 36 : 110, petal, FLOWER, f, 0.95, -1); beads(f ? 9 : 22, (t) => petal(t, 0.93), FLOWER, f, 1.3); } } for (let i = 0; i < 12; i++) grain([(chance() - 0.5) * 0.12 * big, 0.55 * big * chance(), (chance() - 0.5) * 0.12 * big], NONE, FLOWER, -f - 1, 1.6); }
  // the adagio: a scale of eight notes that comes down, and two threads that never quite touch
  for (let n = 0; n < 8; n++) { const a = n * 0.72 - 0.6, y = 3.55 - n * 0.44, r = 1.25; for (let i = 0; i < 150 * share; i++) { const d = unit([chance() - 0.5, chance() - 0.5, chance() - 0.5]), q = 0.13 * chance() ** 0.5; grain([Math.sin(a) * r + d[0] * q, y + d[1] * q, Math.cos(a) * r + d[2] * q], d, SCALE, n, 1.1); } grain([Math.sin(a) * r, y, Math.cos(a) * r], NONE, SCALE, n, 9); }
  for (const s of [0, 1]) for (let k = 0; k < 7; k++) beads(520, (t) => { const a = t * 11 + s * Math.PI, r = (0.42 + 0.12 * Math.sin(t * 5)) * (1 - 0.35 * t) + k * 0.012; return [Math.sin(a) * r, mix(4.3, 0.12, t) + 0.05 * Math.sin(a * 2 + k), Math.cos(a) * r]; }, SCALE, 9 + s, k ? 0.8 : 1.6);
  // the nut around it all
  for (const s of [-1, 1]) { const shell = (u, v) => { const a = mix(0.02, Math.PI - 0.02, u), b = (v - 0.5) * Math.PI, r = 1 + 0.035 * Math.sin(b * 9 + a * 4) + 0.03 * Math.sin(a * 15 + Math.sin(b * 7) * 2) + 0.012 * Math.sin(b * 31 + a * 17); return [s * Math.sin(a) * Math.cos(b) * r * 7.0, 2.3 + Math.sin(b) * r * 7.8, -2.6 + Math.cos(a) * Math.cos(b) * r * 9.2]; }; cloth(9000, shell, SHELL, s, 3.2, s); for (const e of [0, 0.02]) beads(620, (t) => shell(e, t), SHELL, s, 4); for (const e of [1, 0.98]) beads(500, (t) => shell(e, t), SHELL, s, 3);
    for (let k = 1; k < 12; k++) beads(190, (t) => shell(k / 12 + 0.035 * Math.sin(t * 17 + k * 2), t), SHELL, s, 2.6); }
  for (let i = 0; i < (power.light ? 700 : 2400); i++) grain([chance() * 22, chance() * 22, chance() * 22], NONE, SNOW, 0, 0.6 + 0.9 * chance());
}

// ---------- the evening: where the eye stands at the beginning and at the end of every step
const EYES = [
  [[[0, 2.6, 13], [0, 1.8, -2]], [[0, 2.4, 10], [0, 1.9, -2]]],              // the title: dust in the dark
  [[[0.6, 2.5, 4.7], [0, 2.7, -4]], [[-2.2, 1.9, 4.0], [0.5, 2.8, -4]]],      // the doors
  [[[-3.0, 0.3, 3.2], [0.6, 2.2, -4]], [[3.4, 4.5, 3.0], [-0.6, 1.2, -3]]],   // the seats: up from the stalls to the gallery
  [[[2.4, 3.3, 4.2], [0, 2.7, -3]], [[-0.6, 2.4, 2.4], [0, 1.2, -4]]],   // the lights go down
  [[[0, 1.2, 1.6], [0, 2.1, -5]], [[0.7, 1.5, -0.8], [0, 2.0, -7]]],          // the veil goes up
  [[[-2.0, 1.0, -1.2], [0, 2.1, -7.2]], [[1.8, 1.4, -1.0], [0, 2.7, -7.2]]],  // the tree
  [[[0.4, 3.4, -1.6], [0, 0.2, -7.0]], [[-0.4, 6.4, -4.6], [0, 0, -7.3]]],    // the many, from above
  [[[0.8, 1.75, -2.2], [0.1, 1.05, -7]], [[-0.8, 1.35, -2.5], [0.1, 1.05, -7]]],    // the shoe
  [[[0, 2.7, -3.6], [0, 1.45, -7]], [[1.5, 1.1, -3.7], [0, 1.45, -7]]],       // the turn
  [[[-0.8, 2.6, -3.2], [0, 0.6, -7]], [[0.8, 1.5, -3.8], [0, 0.7, -7]]],      // the flowers
  [[[-2.4, 1.5, -1.1], [0, 2.4, -7]], [[2.0, 2.6, -0.9], [0, 2.3, -7]]],      // the two
  [[[0, 1.6, -8.4], [0, 2.3, 2]], [[0, 1.6, -6.0], [0, 2.4, 2]]],             // the hall, seen by the dancer
  [[[1.8, 4.2, -3.6], [0, 0.5, 1.8]], [[-1.6, 2.7, -3.8], [0, 0.8, 2.2]]],   // the hearts
  [[[10, 6.0, 20], [0, 2.3, -2.8]], [[4, 4.6, 24], [0, 2.3, -2.8]]],          // the nut
];
const LAMPS = [-0.42, 0.95, -9.3];
const LAST = steps.length - 1, LENS = [0.9, 0.66, 0.66, 0.70, 0.92, 0.92, 0.98, 0.84, 0.98, 0.98, 0.96, 0.74, 0.84, 0.98];
// what is there and how bright it is: [from step, to step, light]
const small = () => innerWidth < 760;

const VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 a; layout(location = 1) in vec3 n; layout(location = 2) in vec4 c; // c: part, seed, owner, weight
uniform vec3 eye, right, up, ahead; uniform vec2 size, slip; uniform float time, zoom, focus, lamp, foot, moon, grow, open, dance, beat, dpr, near_; uniform vec3 back; uniform vec2 foot2[2]; uniform float come[15], lit[15], turn[15];
out vec3 tint; out float light, star, soft_;
float h(float x) { return fract(sin(x * 91.345) * 47453.5453); }
vec3 rnd(float s) { return vec3(h(s + 1.7), h(s + 5.3), h(s + 9.1)) * 2. - 1.; }
void main() {
  int g = int(c.x + .5); float s = c.y, own = c.z, on = lit[g]; vec3 p = a, m = n; bool flat_ = dot(n, n) < .1;
  if (on < .003) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float q = turn[g], cs = cos(q), sn = sin(q); mat2 spin = mat2(cs, sn, -sn, cs); float glow = 0.; vec3 hue = vec3(1., .80, .66); float bright = c.w; if (g < 2 && n.y > -.9) bright *= 1.25;
  if (g == 14) { p.y -= time * (.12 + .2 * h(s)); p.x += .5 * sin(time * .2 + s * 40.); p = mod(p - eye, 22.) - 11. + eye; hue = vec3(.86, .92, 1.); glow = .5; }
  else {
    if (g == 7) { p *= grow; p.xz = spin * p.xz; m.xz = spin * m.xz; p += vec3(0., .08, -7.2); hue = own > 1.5 ? vec3(1., .42, .46) : own > .5 ? vec3(1., .74, .5) : vec3(.50, .80, .74); glow = own > .5 ? .8 + .3 * sin(time * 3. + s * 60.) : 0.; }
    if (g == 8) { float i = own, k = mod(i, 12.), ring = floor(i / 12.); float w = q * (ring == 1. ? -1. : 1.) * (1.1 - ring * .22) + k / 12. * 6.2832; vec2 circ = vec2(cos(w), sin(w)) * (.70 + ring * .80);
      vec2 line_ = vec2((k - 5.5) * .56, (ring - 1.) * 1.05) + .10 * vec2(0., sin(time * .7 + k)); float arm = floor(i / 6.), far = mod(i, 6.) + 1.; vec2 starry = vec2(cos(arm * 1.0472 + q * .35), sin(arm * 1.0472 + q * .35)) * (far * .50 + .05);
      vec2 at = mix(mix(circ, starry, smoothstep(.22, .45, dance)), line_, smoothstep(.62, .86, dance)); float o = q * 3. + i; p.xz = mat2(cos(o), sin(o), -sin(o), cos(o)) * p.xz * .74; p += vec3(at.x, .5 + .05 * sin(time * 2. + i), at.y - 7.2); hue = vec3(.86, .92, 1.); glow = .55; }
    if (g == 10) { float e = length(p.xz); p.y += .16 * e * (.5 + .5 * sin(q * .5)); p.xz = spin * p.xz; m.xz = spin * m.xz; p += vec3(0., 1.5, -7.); hue = mix(vec3(1., .66, .68), vec3(1., .86, .86), own / 6.); }
    if (g == 9) { if (own > 1.5 && own < 2.5) p.xz *= 1. + .035 * smoothstep(3.4, 1.7, p.y) * sin(time * .9 + p.x * 3. + p.y * 1.5); if (own < 3.5) { p.xz = spin * p.xz; m.xz = spin * m.xz; } p += vec3(0., .10, -7.); hue = vec3(1., .70, .56); }
    if (g == 11) { float f = own < 0. ? -own - 1. : own; float w = f * 2.399, r = f < .5 ? 0. : .75 + .62 * sqrt(f) ; float o = q * (mod(f, 2.) < .5 ? 1. : -1.) + f, bloom = smoothstep(0., 1., come[11] * 1.6 - f * .05); p.xz = mat2(cos(o), sin(o), -sin(o), cos(o)) * p.xz * bloom; p += vec3(cos(w + q * .16) * r * 1.12, .16 + .10 * sin(time * .6 + f), sin(w + q * .16) * r * .85 - 7.); hue = own < 0. ? vec3(1., .82, .6) : mix(vec3(1., .54, .62), vec3(1., .84, .82), h(f)); glow = own < 0. ? .9 : .08; }
    if (g == 12) { p.xz = spin * p.xz; m.xz = spin * m.xz; p += vec3(0., .2, -7.); hue = own > 9.5 ? vec3(1., .62, .62) : own > 8.5 ? vec3(.72, .86, 1.) : vec3(1., .82, .68); glow = own > 8.5 ? .55 + 1.6 * exp(-pow((fract(time * .09 + (own - 9.) * .06) - (4.5 - a.y) / 4.5) * 16., 2.)) : .25 + 1.5 * pow(max(0., cos(time * .55 - own * .55)), 14.); }
    if (g == 4) { float up_ = smoothstep(0., 1., open * 1.7 - s * .7); p += vec3(.5 * sin(p.y * 2. + s * 30. + time * .4), 2.2 + 2.4 * s, .9 * sin(s * 50.)) * up_; p.x += .03 * sin(time * .8 + p.y * 2.); on *= 1. - up_; hue = vec3(.88, .90, 1.); glow = .09; }
    if (g == 13) { p.x += own * mix(8., 3.1, come[13]); hue = vec3(1., .70, .54); }
    if (g == 1) { hue = vec3(1., .52, .52); if (own < 0.) { float i = -own, phase = mix(h(i) * 6.2832, 0., smoothstep(.15, .9, beat)), t = time * 5.2 * mix(.8 + .4 * h(i + 3.), 1., smoothstep(.15, .9, beat)); float b = pow(max(0., sin(t * .9 + phase)), 6.) + .5 * pow(max(0., sin(t * .9 + phase - .7)), 10.); glow = step(.001, beat) * (.5 + 2.4 * b); bright *= 1.5; hue = vec3(1., .60, .52); on *= smoothstep(0., .08, beat); } }
    if (g == 2) { glow = own > .5 ? 1.5 * lamp + .05 : .10 * lamp; hue = own > .5 ? vec3(1., .78, .58) : vec3(1., .88, .80); }
    if (g == 6) glow = own > .5 ? .75 * (1.1 - lamp * .5) : 0.;
    if (g == 5) { hue = own > .5 ? vec3(.86, .92, 1.) : vec3(.62, .78, .92); glow = own > .5 ? .8 : 0.; }
    if (g == 3) hue = vec3(1., .80, .62);
    // the grain finds its place, each in its own time
    float t = clamp(come[g] * 1.7 - s * .7, 0., 1.); t = t * t * (3. - 2. * t); vec3 lost = rnd(s * 77.) * (1.6 + 3.4 * h(s * 13.)) + .4 * vec3(sin(time * .2 + s * 50.), cos(time * .17 + s * 30.), sin(time * .13 + s * 70.)); p += lost * (1. - t); on *= mix(.35, 1., t);
    p += .006 * vec3(sin(time + s * 90.), cos(time * .8 + s * 70.), 0.);
  }
  vec3 d = p - eye; float x = dot(d, right), y = dot(d, up), z = dot(d, ahead); if (z < near_) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 v = -normalize(d), L = vec3(0., 4.2, 0.) - p, F = vec3(clamp(p.x, -2.6, 2.6), .1, -4.35) - p, M = vec3(3.2, 6., -5.2) - p; float ll = dot(L, L), fl = dot(F, F), ml = dot(M, M); L /= sqrt(ll); F /= sqrt(fl); M /= sqrt(ml);
  vec3 col = vec3(0.); float flash;
  if (g == 9) {
    m = normalize(m); vec3 b = back - p; float bd = length(b); b /= bd; float through = abs(dot(m, b)), rim = pow(max(0., 1. - abs(dot(m, v))), 2.2), face = smoothstep(-.1, .3, dot(m, v));
    if (own > 3.5) { vec2 bp = p.xz - back.xz; float far = length(bp), cut = 1.;
      for (int i = 0; i < 2; i++) { vec2 f = foot2[i] - back.xz; float reach = dot(bp, f) / dot(f, f); if (reach > .9) cut *= smoothstep(.80, 1.05, abs(bp.x * f.y - bp.y * f.x) / length(f) / (.125 * reach)); }
      float fan = smoothstep(1.25, .5, abs(bp.x) / (bp.y + .4)); col = vec3(1., .66, .42) * fan * mix(.02, 1., cut) * 3.6 / (.8 + far * far * .16); flash = cut * fan * pow(max(0., cos(s * 700. + time * (.4 + s))), 40.) * .5 / (1. + far * .3); }
    else if (own > 2.5) { col = vec3(1., .46, .30) * pow(max(0., 1. - abs(dot(m, v))), 5.) * .9 * face; flash = 0.; }
    else if (own > 1.5) { float low = smoothstep(3.5, 1.6, p.y), side = smoothstep(.10, .55, abs(p.x)); col = mix(vec3(1., .50, .34), vec3(1., .80, .62), low) * (.10 + 1.25 * low * low * (.35 + .65 * through) * (.35 + .65 * side)) * 1.25 / (.6 + bd * .55); flash = pow(max(0., cos(s * 900. + time * (.5 + s))), 60.) * low * .8; }
    else { col = vec3(1., .66, .56) * (.075 + own * .13 + .55 * rim + .20 * pow(max(0., dot(m, normalize(vec3(.75, .2, .5)))), 2.)) * face * mix(.55, 1., smoothstep(0., .9, p.y)); vec3 w = normalize(m + rnd(s * 31.) * .7); flash = pow(max(0., dot(w, normalize(v + vec3(.3 * sin(time * .5), .3, 0.)))), 60.) * .22 * face; }
  }
  else if (flat_) { col = hue * (.10 + lamp * 5. / (4. + ll) + foot * 1.6 / (1.5 + fl) + moon * 5. / (8. + ml)) * .6; flash = pow(max(0., sin(time * (.5 + s) + s * 90.)), 24.) * .7; }
  else {
    if (g > 3 && g != 13 && dot(m, v) < 0.) m = -m;                       // cloth and petals have two sides
    float face = smoothstep(-.12, .38, dot(m, v)), key = max(0., dot(m, L)), low = max(0., dot(m, F)), cold = max(0., dot(m, M));
    if (g == 13) { key = max(0., dot(m, normalize(vec3(-.5, .7, .55)))) * 1.1; ll = 0.; low = 0.; cold = max(0., dot(m, normalize(vec3(.8, .1, .4)))) * .35; ml = 0.; fl = 9.; }
    col = hue * vec3(1., .86, .74) * (key * (g == 13 ? 1. : lamp * 26. / (12. + ll)) + .02) + hue * vec3(1., .70, .52) * low * foot * 4.2 / (1.2 + fl) + mix(hue, vec3(.70, .84, 1.), .6) * cold * (g == 13 ? 1. : moon) * 9. / (9. + ml);
    col *= 2.4 * mix(.10, 1., face);
    // the glitter: every grain has a small mirror of its own
    vec3 w = normalize(m + rnd(s * 31.) * .75 + .22 * vec3(sin(time * .7 + s * 60.), cos(time * .6 + s * 80.), 0.)); float sp = max(max(pow(max(0., dot(w, normalize(L + v))), 90.) * lamp * 1.5, pow(max(0., dot(w, normalize(F + v))), 90.) * foot), pow(max(0., dot(w, normalize(M + v))), 90.) * max(moon, g == 13 ? .8 : 0.)); flash = sp * face;
  }
  col += hue * glow; star = clamp(flash, 0., 1.); tint = col + mix(hue, vec3(1.), .55) * flash * 2.6;
  float unit_ = zoom * size.y / z, b = abs(z - focus) / focus * 5.5 * dpr * smoothstep(.12, .8, abs(z - focus) / focus), w0 = unit_ * .0085 * sqrt(c.w), w = max(w0, .75 * dpr); w = min(w, 5. * dpr);
  light = on * mix(.55, 1., min(1., w0 / w)) * smoothstep(near_, near_ + .9, z) * exp(-max(z - 14., 0.) * .012) * bright / (1. + b * b * .10 / dpr / dpr); if (g == 14) light *= smoothstep(11., 5., z) * .5; soft_ = clamp(b / (5. * dpr), 0., 1.);
  gl_PointSize = min(64. * dpr, (w * 3.4 + b * 2.) * (1. + 2.4 * star + (glow > .7 ? 1.3 : 0.))); gl_Position = vec4(vec2(x, y) / z * zoom * size.y / size * 2. + slip, clamp((z - (g == 9 ? .05 : 0.)) / 40. - 1., -1., 1.), 1.);
}`;
// bodies that hide the light: drawn black before the grains
const BODYV = `#version 300 es
precision highp float; layout(location = 0) in vec3 a; uniform vec3 eye, right, up, ahead; uniform vec2 size, slip; uniform float zoom, turn;
void main() { float cs = cos(turn), sn = sin(turn); vec3 p = a; p.xz = mat2(cs, sn, -sn, cs) * p.xz; vec3 d = p + vec3(0., .10, -7.) - eye; float z = dot(d, ahead); gl_Position = vec4(vec2(dot(d, right), dot(d, up)) * zoom * size.y / size * 2. + slip * z, (z / 40. - 1.) * z, z); }`;
const BODYF = `#version 300 es
precision highp float; out vec4 o; uniform float dark; void main() { o = vec4(.016, .008, .010, dark); }`;
const FRAG = `#version 300 es
precision highp float; in vec3 tint; in float light, star, soft_; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); if (r > 1.) discard; float l = exp(-r * r * mix(9., 20., star)) + .10 * exp(-r * 3.6) * (1. - r); l = mix(l, smoothstep(1., .7, r) * .22, soft_); l += star * .55 * (exp(-abs(q.x) * 42.) * exp(-abs(q.y) * 4.) + exp(-abs(q.y) * 42.) * exp(-abs(q.x) * 4.)) * (1. - r); o = vec4(tint * light * l, 1.); }`;
const AIRV = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`;
// the air of the hall: warm under the lamp, blue over the stage
const AIRF = `#version 300 es
precision highp float; out vec4 o; uniform vec2 size, spot, spot2; uniform float time, warm, cool, hot;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec2 p = gl_FragCoord.xy / size.y; float f = n(p * 2.1 + time * .02) * .6 + n(p * 4.7 - time * .03) * .4, a = length(p - spot), b = length((p - spot2) * vec2(.8, 1.)); o = vec4(vec3(.012, .009, .016) + vec3(.20, .092, .062) * warm * exp(-a * 3.1) * (.5 + f) + vec3(.045, .075, .125) * cool * exp(-b * b * 5.) * (.45 + f) + hot * (vec3(.52, .33, .20) * exp(-a * 9.) + vec3(.20, .105, .055) * exp(-a * 3.6) * (.55 + f)), 1.); }`;

const gl = canvas.getContext('webgl2', { alpha: false, depth: true, antialias: false, powerPreference: 'high-performance' });
const program = (vs, fs) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(k); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; at[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return { p, at }; };

function begin() {
  build();
  const dust = program(VERT, FRAG), body = program(BODYV, BODYF), air = program(AIRV, AIRF), film = cinema(gl, 'velvet'), vao = gl.createVertexArray(), empty = gl.createVertexArray(), count = sand.length / 10;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sand), gl.STATIC_DRAW); sand.length = 0;
  const tube = []; for (const g of LEGS) { const n = 90, m = 28, at = (i, j) => g.skin(mix(-60, g.floor, i / n), j / m * TAU); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) tube.push(...at(i, j), ...at(i + 1, j), ...at(i, j + 1), ...at(i, j + 1), ...at(i + 1, j), ...at(i + 1, j + 1)); }
  [[3, 0], [3, 12], [4, 24]].forEach(([n, from], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, from); }); const legs = gl.createVertexArray(); gl.bindVertexArray(legs); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tube), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  let sharp = power.light ? 0.8 : 1, at = null, last = 0, pace = 16, hand = [0, 0], lean = [0, 0], dirty = true, starts = [0], whole = 1;
  const come = new Float32Array(PARTS), lit = new Float32Array(PARTS), turn = new Float32Array(PARTS), rows = steps.map((s) => [...s.querySelectorAll('.notes li')]);
  // a step opens with its title; then its notes come in spreads of three, two or one, as many as there are fields
  const size = () => { const d = Math.min(power.phone ? 1.6 : 2, devicePixelRatio || 1) * sharp; canvas.width = Math.round(innerWidth * d); canvas.height = Math.round(canvas.clientHeight * d); dirty = true; root.classList.toggle('alive', !quiet.matches); if (quiet.matches) steps.forEach((x) => [x, ...x.children, ...x.querySelectorAll('li')].forEach((el) => ['opacity', 'visibility', 'translate'].forEach((k) => el.style.removeProperty(k))));
    const low = innerHeight <= 560 && innerWidth >= 600, fields = low || innerWidth > 1100 ? 3 : innerWidth >= 760 ? 2 : 1;
    starts = [0]; steps.forEach((s, i) => { const row = rows[i], n = row.length === 4 && fields === 3 ? 2 : fields; s.spreads = Math.ceil(row.length / n); row.forEach((li, k) => { li.spread = Math.floor(k / n); li.style.gridColumn = k % n + 1; li.order = k % n; }); s.long = i === 0 || i === LAST ? (i === 0 ? 0.9 : 1.25) : 0.95 + s.spreads * (fields === 1 ? 0.62 : 0.85); starts.push(starts[i] + s.long); });
    whole = starts[steps.length]; way.dataset.starts = starts.map((x) => x.toFixed(3)).join(); way.style.height = quiet.matches ? '' : `${(whole + 1.25) * 100}vh`; };
  const reach = () => { const h = innerHeight, y = clamp(scrollY / h, 0, whole - 0.001); let i = 0; while (i < LAST && starts[i + 1] <= y) i++; return i + (y - starts[i]) / (starts[i + 1] - starts[i]); };
  addEventListener('resize', size); quiet.addEventListener('change', size); document.fonts?.ready.then(size); addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hand = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }); size();
  const go = (id, how) => { const i = steps.findIndex((s) => s.id === id); if (i < 0 || quiet.matches) return false; scrollTo({ top: (starts[i] + 0.16 * steps[i].long) * innerHeight, behavior: how }); return true; };
  for (const a of marks) a.addEventListener('click', (e) => { if (go(a.hash.slice(1), 'smooth')) { e.preventDefault(); history.replaceState(history.state, '', a.hash); } }); if (location.hash) setTimeout(() => go(location.hash.slice(1), 'instant'), 60);
  // between two keys: rise, stay, fall
  const span = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));
  const camera = (t) => { const i = Math.min(LAST, Math.floor(t)), u = t - i, pose = (k, w) => EYES[k][0].map((v, j) => v.map((x, m) => mix(x, EYES[k][1][j][m], w))); const A = pose(i, ease(clamp(u / 0.86))); if (i === LAST || u < 0.80) return A; const w = ease((u - 0.80) / 0.20), B = pose(i + 1, 0); return A.map((v, j) => v.map((x, m) => mix(x, B[j][m], w))); };
  const frame = (now) => {
    requestAnimationFrame(frame); if (document.hidden) return; const calm = quiet.matches, dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (calm && !dirty) return; dirty = false;
    const want = calm ? 1.55 : reach(); at = at === null || calm ? want : at + (want - at) * (1 - Math.exp(-dt * 4.4)); lean = lean.map((v, i) => v + ((calm ? 0 : hand[i]) - v) * (1 - Math.exp(-dt * 2.2)));
    const t = at, time = calm ? 3 : (now / 1000) % 4000, W = canvas.width, H = canvas.height, [e, look] = camera(t), ahead = unit(sub(look, e)), right = unit(cross(ahead, [0, 1, 0])), up = cross(right, ahead), far = t > LAST - 0.15;
    const eye = e.map((v, i) => v + right[i] * lean[0] * (far ? 1.2 : 0.22) - up[i] * lean[1] * (far ? 0.8 : 0.14)), k0 = Math.min(LAST, Math.floor(t)), lens = mix(LENS[k0], LENS[Math.min(LAST, k0 + 1)], ease((t - k0 - 0.8) / 0.2)), zoom = lens * (small() ? (far ? 0.60 : 0.74) : innerWidth < innerHeight ? 0.82 : 1), focus = Math.max(1.6, dot(sub(look, eye), ahead));
    // the light of the evening
    const down = span(t, 3.12, 3.62, 10.85, 11.25), lamp = mix(1, 0.17, down) * mix(0.45, 1, ease(t)), foot = Math.max(0.35, 1.2 * span(t, 3.5, 4.1, 11.3, 12)), tips = span(t, 6.92, 7.12, 7.88, 8.06), moon = 0.1 + 1.25 * span(t, 4.2, 4.7, 10.9, 11.3) * (1 - 0.9 * tips);
    const house = mix(1, 0.4, span(t, 3.4, 4.2, 10.8, 11.2)); come.fill(1); come[HALL] = come[SEAT] = come[FRAME] = come[LAMP] = come[PIT] = come[VEIL] = calm ? 1 : mix(0.34, 1, ease((t - 0.05) / 0.95));
    lit[HALL] = 1.0 * house; lit[SEAT] = 2.2 * house; lit[LAMP] = mix(0.5, 1, clamp(t < 1 ? 1 - t : (t - 10) / 1)); lit[FRAME] = 0.95 * mix(1, 0.7, down); lit[PIT] = 0.8; lit[SNOW] = Math.max(0.35 * (1 - ease(t)), span(t, 4.5, 5, 6.8, 7.2) * 0.8, ease((t - LAST + 0.2) / 0.3)); lit[VEIL] = 0.85 * (1 - ease((t - 4.75) / 0.1));
    const open = ease((t - 4.05) / 0.55), stage = ease((t - 3.9) / 0.4); lit[STAGE] = 0.75 * stage * (1 - 0.86 * tips) * mix(1, 0.6, span(t, 6.9, 7.2, 10.8, 11.1));
    const act = (k, part, light) => { lit[part] = light * span(t, k - 0.10, k + 0.10, k + 0.90, k + 1.06); come[part] = ease((t - k + 0.10) / 0.30) * (1 - 0.8 * ease((t - k - 0.86) / 0.2)); };
    act(5, TREE, 1.2); act(6, CORPS, 0.95); act(7, SHOE, 1); act(8, SKIRT, 0.95); act(9, FLOWER, 0.95); act(10, SCALE, 0.9); lit[SHELL] = ease((t - LAST + 0.12) / 0.3) * 0.95; come[SHELL] = ease((t - LAST + 0.1) / 0.5);
    turn[TREE] = time * 0.08; turn[CORPS] = time * 0.16 + t * 2; turn[SHOE] = Math.sin(time * 0.22) * 0.07 + (t - 7.45) * 0.5; turn[SKIRT] = time * 0.55 + (t - 8) * 9; turn[FLOWER] = time * 0.14 + (t - 9) * 1.6; turn[SCALE] = time * 0.05 + (t - 10) * 1.2;
    const wide = small() || innerWidth < innerHeight;
    const s0 = clamp((t - 0.5) / 0.5), s1 = clamp((t - LAST + 0.3) / 0.35), base = [wide ? 0 : 0.17, wide ? 0.42 : 0.30], shift = [mix(mix(0, base[0], s0), wide ? 0 : 0.26, s1), mix(mix(0.12, base[1], s0), wide ? 0.36 : 0.04, s1)];
    const shown = (p) => { const d = sub(p, eye), z = Math.max(0.6, dot(d, ahead)); return [W / H / 2 + clamp(dot(d, right) / z * zoom, -1.4, 1.4) + shift[0] * W / H / 2, 0.5 + clamp(dot(d, up) / z * zoom, -1, 1) + shift[1] / 2]; };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(empty); gl.useProgram(air.p); gl.uniform2f(air.at.size, W, H); gl.uniform2fv(air.at.spot, shown(tips > 0.01 ? LAMPS : [0, far ? 2 : 4.2, 0])); gl.uniform2fv(air.at.spot2, shown([0, 2, -7])); gl.uniform1f(air.at.time, time % 500); gl.uniform1f(air.at.warm, tips > 0.01 ? 0.2 * tips : lamp * (dot(sub([0, 4.2, 0], eye), ahead) > -1 ? 1 : 0.35)); gl.uniform1f(air.at.cool, moon); gl.uniform1f(air.at.hot, tips); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    if (tips > 0.01) { gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(body.p); const b = body.at; gl.uniform3fv(b.eye, eye); gl.uniform3fv(b.right, right); gl.uniform3fv(b.up, up); gl.uniform3fv(b.ahead, ahead); gl.uniform2f(b.size, W, H); gl.uniform2fv(b.slip, shift); gl.uniform1f(b.zoom, zoom); gl.uniform1f(b.turn, turn[SHOE]); gl.uniform1f(b.dark, ease((tips - 0.45) / 0.5)); gl.bindVertexArray(legs); gl.drawArrays(gl.TRIANGLES, 0, tube.length / 3); gl.depthMask(false); }
    gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(dust.p); const u = dust.at; gl.uniform3fv(u.eye, eye); gl.uniform3fv(u.right, right); gl.uniform3fv(u.up, up); gl.uniform3fv(u.ahead, ahead); gl.uniform2f(u.size, W, H); gl.uniform2fv(u.slip, shift); gl.uniform3fv(u.back, LAMPS); gl.uniform2fv(u.foot2, LEGS.flatMap((g) => { const [x, , z] = g.skin(g.floor - 14, 0, 0), c = Math.cos(turn[SHOE]), n = Math.sin(turn[SHOE]); return [c * x - n * z, n * x + c * z - 7]; }));
    for (const [k, v] of Object.entries({ time, zoom, focus, lamp, foot, moon, grow: mix(0.22, 1.12, ease((t - 5) / 0.7)), open, dance: clamp((t - 6) / 0.95), beat: t > 11.9 && t < LAST - 0.02 ? clamp((t - 12) / 0.8, 0.09, 1) : 0, dpr: H / 900, near_: 0.35 })) gl.uniform1f(u[k], v);
    gl.uniform1fv(u.come, come); gl.uniform1fv(u.lit, lit); gl.uniform1fv(u.turn, turn); gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, count); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); film.load(t > 3.6 && t < 11 ? 'velvet' : 'home'); film.develop();
    if (!calm) steps.forEach((s, i) => { const u = t - i, v = i === 0 ? 1 - ease((u - 0.45) / 0.35) : i === LAST ? ease((u - 0.10) / 0.2) : ease((u - 0.03) / 0.10) * (1 - ease((u - 0.86) / 0.10)); s.style.opacity = v.toFixed(3); s.style.visibility = v < 0.01 ? 'hidden' : 'visible'; s.style.setProperty('--come', v.toFixed(3)); 
      if (!rows[i].length || v < 0.01) return; const first = 0.95 / s.long, each = (0.93 - first) / s.spreads, head = 1 - ease((u - first + 0.09 / s.long) / (0.09 / s.long)); for (const el of s.children) if (!el.matches('.belt')) { el.style.opacity = head.toFixed(3); el.style.visibility = head < 0.01 ? 'hidden' : 'inherit'; }
      for (const li of rows[i]) { const a = first + li.spread * each, d = 0.10 / s.long, on = ease((u - a - li.order * d * 0.8) / d) * (li.spread === s.spreads - 1 ? 1 : 1 - ease((u - a - each + d) / d)); li.style.opacity = on.toFixed(3); li.style.visibility = on < 0.01 ? 'hidden' : 'inherit'; li.style.setProperty('--come', on.toFixed(3)); li.style.translate = `0 ${((1 - on) * 22).toFixed(1)}px`; } });
    const here = Math.min(LAST, Math.floor(t + 0.04)); marks.forEach((a) => a.toggleAttribute('aria-current', !calm && a.hash === `#${steps[here].id}`)); root.classList.toggle('inside-hall', here > 0 && here < LAST);
    if (!root.classList.contains('ready')) root.classList.add('ready');
    pace += (dt * 1000 - pace) * 0.03; if (now > 6000 && pace > 30) { if (sharp > 0.6) { sharp *= 0.8; pace = 16; size(); } else if (pace > 60) rest(); }
  };
  requestAnimationFrame(frame);
}
try { if (!gl) throw new Error('no WebGL 2'); begin(); } catch (e) { console.warn(e.message); root.classList.remove('alive'); root.classList.add('plain'); }
