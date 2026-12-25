// Simulates broadsheets in the air and writes their flights to media/papers/.
// A sheet is an almost inextensible cloth with two set creases. The air pushes hard across the
// page and weakly along it, and its push gathers at the leading edge: that is what makes paper swoop.
// Usage: node tools/bake-papers.mjs, or: node tools/bake-papers.mjs search FROM TO to look for new flights
import { writeFileSync } from 'node:fs';

const NX = 15, NY = 21, W = 0.72, H = 1, N = NX * NY, FPS = 24, RANGE = 8;
const GRAVITY = 8.2, DRAG = 10, SLIP = 0.16, LEAD = 0.55, STEPS = 40, HEIGHT = 3.6;

const random = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// The page at rest: x to the reader's right, z down the page, y out of the front page.
function restShape(rnd) {
  const p = new Float64Array(N * 3), fold = 0.20 + 0.10 * rnd(), spine = 0.12 + 0.07 * rnd(), curl = 0.05 + 0.05 * rnd();
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const u = i / (NX - 1) - 0.5, v = j / (NY - 1) - 0.5, k = (j * NX + i) * 3;
    p[k] = u * W * Math.cos(spine); p[k + 2] = v * H * Math.cos(fold);
    p[k + 1] = 0.05 + Math.abs(v) * H * Math.sin(fold) - Math.abs(u) * W * Math.sin(spine) + curl * (v * v * 2.2 * (0.4 + u) + u * u * 1.4);
  }
  return p;
}

const LINKS = (() => {
  const out = [], add = (i, j, a, b, soft) => { if (i >= 0 && j >= 0 && a >= 0 && b >= 0 && i < NX && a < NX && j < NY && b < NY) out.push([j * NX + i, b * NX + a, soft]); };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    add(i, j, i + 1, j, 0); add(i, j, i, j + 1, 0); add(i, j, i + 1, j + 1, 2e-7); add(i, j, i - 1, j + 1, 2e-7);
    add(i, j, i + 2, j, 4e-6); add(i, j, i, j + 2, 4e-6); add(i, j, i + 4, j, 1.2e-5); add(i, j, i, j + 4, 1.2e-5); add(i, j, i + 3, j + 3, 3e-5); add(i, j, i - 3, j + 3, 3e-5);
  }
  return out;
})();
const TRIS = [];
for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; TRIS.push([a, a + NX, a + 1], [a + 1, a + NX, a + NX + 1]); }

function sheet(rnd) {
  const rest = restShape(rnd), len = LINKS.map(([a, b]) => Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]));
  return { rest, len, x: rest.slice(), v: new Float64Array(N * 3), f: new Float64Array(N * 3), q: new Float64Array(N * 3) };
}

function step(s, dt, wind, t, floor = true) {
  const { x, v, f, q, len } = s;
  f.fill(0);
  const c = [0, 0, 0], m = [0, 0, 0], w = [0, 0, 0];
  for (let k = 0; k < N; k++) for (let a = 0; a < 3; a++) { c[a] += x[k * 3 + a] / N; m[a] += v[k * 3 + a] / N; }
  const pace = Math.hypot(...m) + 1e-6;
  for (const [a, b, d] of TRIS) {
    const A = a * 3, B = b * 3, D = d * 3;
    const ux = x[B] - x[A], uy = x[B + 1] - x[A + 1], uz = x[B + 2] - x[A + 2], wx = x[D] - x[A], wy = x[D + 1] - x[A + 1], wz = x[D + 2] - x[A + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) + 1e-12; nx /= l; ny /= l; nz /= l;
    const px = (x[A] + x[B] + x[D]) / 3, py = (x[A + 1] + x[B + 1] + x[D + 1]) / 3, pz = (x[A + 2] + x[B + 2] + x[D + 2]) / 3;
    w[0] = w[1] = w[2] = 0; if (wind) wind(px, py, pz, t, w);
    const rx = (v[A] + v[B] + v[D]) / 3 - w[0], ry = (v[A + 1] + v[B + 1] + v[D + 1]) / 3 - w[1], rz = (v[A + 2] + v[B + 2] + v[D + 2]) / 3 - w[2];
    const vn = rx * nx + ry * ny + rz * nz, speed = Math.min(6, Math.hypot(rx, ry, rz));
    const ahead = ((px - c[0]) * m[0] + (py - c[1]) * m[1] + (pz - c[2]) * m[2]) / pace;
    const push = -DRAG * speed * vn * Math.max(0.1, 1 + LEAD * ahead * 2), slip = -SLIP * speed, share = l / 2 / 3 / (W * H) * N;
    const fx = (push * nx + slip * (rx - vn * nx)) * share, fy = (push * ny + slip * (ry - vn * ny)) * share, fz = (push * nz + slip * (rz - vn * nz)) * share;
    for (const k of [A, B, D]) { f[k] += fx; f[k + 1] += fy; f[k + 2] += fz; }
  }
  for (let k = 0; k < N * 3; k += 3) {
    f[k + 1] -= GRAVITY;
    for (let a = 0; a < 3; a++) { v[k + a] += f[k + a] * dt; q[k + a] = x[k + a]; x[k + a] += v[k + a] * dt; }
  }
  for (let i = 0; i < LINKS.length; i++) {
    const A = LINKS[i][0] * 3, B = LINKS[i][1] * 3, soft = LINKS[i][2] / (dt * dt) * 0.06;
    const dx = x[B] - x[A], dy = x[B + 1] - x[A + 1], dz = x[B + 2] - x[A + 2], l = Math.hypot(dx, dy, dz) + 1e-12, g = (l - len[i]) / l / (2 + soft);
    x[A] += dx * g; x[A + 1] += dy * g; x[A + 2] += dz * g; x[B] -= dx * g; x[B + 1] -= dy * g; x[B + 2] -= dz * g;
  }
  for (let k = 0; k < N * 3; k += 3) {
    if (floor && x[k + 1] < 0) { x[k + 1] = 0; const grip = Math.min(1, 14 * dt); x[k] += (q[k] - x[k]) * grip; x[k + 2] += (q[k + 2] - x[k + 2]) * grip; }
    for (let a = 0; a < 3; a++) v[k + a] = (x[k + a] - q[k + a]) / dt * (1 - 0.12 * dt);
  }
  // paper is dry: neighbours share their speed and a flutter dies away
  for (let i = 0; i < LINKS.length; i++) {
    const A = LINKS[i][0] * 3, B = LINKS[i][1] * 3;
    for (let a = 0; a < 3; a++) { const g = (v[B + a] - v[A + a]) * 1.1 * dt; v[A + a] += g; v[B + a] -= g; }
  }
}

function pose(s, rnd, height, look) {
  const [ax, ay, az] = [look.pitch, look.yaw, look.roll], turn = (p) => {
    let [x, y, z] = p, c = Math.cos(ax), n = Math.sin(ax); [y, z] = [y * c - z * n, y * n + z * c];
    c = Math.cos(az); n = Math.sin(az); [x, y] = [x * c - y * n, x * n + y * c];
    c = Math.cos(ay); n = Math.sin(ay); return [x * c + z * n, y, z * c - x * n];
  };
  for (let k = 0; k < N * 3; k += 3) {
    const p = turn([s.rest[k], s.rest[k + 1], s.rest[k + 2]]);
    s.x.set([p[0], p[1] + height, p[2]], k);
    s.v.set([look.vx - look.spin * (p[1]), look.vy + look.spin * p[0], look.vz], k);
  }
}

const mean = (x, a) => { let m = 0; for (let k = 0; k < N; k++) m += x[k * 3 + a] / N; return m; };
const at = (x, i, j) => [x[(j * NX + i) * 3], x[(j * NX + i) * 3 + 1], x[(j * NX + i) * 3 + 2]];
const sub = (a, b) => a.map((v, i) => v - b[i]), size = (a) => Math.hypot(...a);
function facing(x) { const a = sub(at(x, NX - 1, 10), at(x, 0, 10)), b = sub(at(x, 7, 0), at(x, 7, NY - 1)); return (a[2] * b[0] - a[0] * b[2]) / (size(a) * size(b) + 1e-9); }

function fly(seed, height, seconds, wind) {
  const rnd = random(seed), s = sheet(rnd), side = rnd() < 0.5 ? -1 : 1;
  pose(s, rnd, height, { pitch: (rnd() - 0.5) * 1.9 + (seed % 3 ? Math.PI : 0), yaw: rnd() * 6.283, roll: (rnd() - 0.5) * 1.6, vx: side * (0.3 + rnd()), vy: 0.1, vz: (rnd() - 0.5) * 1.2, spin: (rnd() - 0.5) * 7 });
  const frames = [s.x.slice()], dt = 1 / FPS / STEPS; let t = 0;
  for (let n = 1; n < seconds * FPS; n++) { for (let i = 0; i < STEPS; i++, t += dt) step(s, dt, wind, t); frames.push(s.x.slice()); }
  return { frames, s, seed };
}

function judge({ frames }) {
  const last = frames.at(-1), n = frames.length;
  const flat = size(sub(at(last, 0, 0), at(last, NX - 1, NY - 1))) / Math.hypot(W, H);
  let top = 0; for (let k = 1; k < N * 3; k += 3) top = Math.max(top, last[k]);
  const still = Math.max(...Array.from({ length: N * 3 }, (_, k) => Math.abs(last[k] - frames[n - 10][k])));
  let turns = 0, sign = 0, reach = 0, bow = 0;
  const cx = mean(last, 0), cz = mean(last, 2); let landed = n;
  frames.forEach((x, i) => {
    const f = facing(x); if (Math.abs(f) > 0.4) { if (sign && Math.sign(f) !== sign) turns++; sign = Math.sign(f); }
    reach = Math.max(reach, Math.hypot(mean(x, 0) - cx, mean(x, 2) - cz)); bow = Math.max(bow, 1 - size(sub(at(x, 7, 0), at(x, 7, NY - 1))));
    if (landed === n && mean(x, 1) < 0.12) landed = i;
  });
  return { up: facing(last), flat, top, still, turns, reach, bow, landed: landed / FPS };
}

// Every flight is moved and turned so that the page comes to rest at the origin, upright for the reader.
function align(frames, ref) {
  const cx = mean(ref, 0), cz = mean(ref, 2), a = sub(at(ref, 7, 0), at(ref, 7, NY - 1)), yaw = Math.atan2(a[0], -a[2]), c = Math.cos(yaw), n = Math.sin(yaw);
  return frames.map((x) => { const y = new Float64Array(N * 3); for (let k = 0; k < N * 3; k += 3) { const p = x[k] - cx, q = x[k + 2] - cz; y[k] = p * c + q * n; y[k + 1] = x[k + 1]; y[k + 2] = q * c - p * n; } return y; });
}

// Seconds in the air where the audience can see the sheet: over the stage, not over their heads.
const seen = (frames) => frames.filter((x) => { const a = mean(x, 0), y = mean(x, 1), z = mean(x, 2); return y > 0.15 && y < 2.1 + z * -0.3 && Math.abs(a) < 1.5 && z < 0.5 && z > -2.2; }).length / FPS;

const clips = [];
const keep = (name, frames, extra = {}) => clips.push({ name, frames, ...extra });
const only = process.argv[2];

if (only === 'search') {
  for (let seed = +process.argv[3]; seed < +process.argv[4]; seed++) {
    const flight = fly(seed, HEIGHT, 4.6), j = judge(flight); j.seen = seen(align(flight.frames, flight.frames.at(-1)));
    if (process.env.ALL || j.up > 0.9 && j.flat > 0.9 && j.top < 0.3 && j.still < 0.03 && j.seen > 0.85 && (j.turns || j.bow > 0.1)) console.log(seed, JSON.stringify(j, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
  }
  process.exit();
}
const CHOSEN = [137, 190, 158, 205, 142];
const good = CHOSEN.map((seed) => { const flight = fly(seed, HEIGHT, 5.4), j = judge(flight); return { ...flight, frames: flight.frames.slice(0, Math.min(130, Math.round((j.landed + 1.4) * FPS))), j }; });
good.forEach((g, i) => keep(`fall-${i}`, align(g.frames, g.frames.at(-1)), { landed: g.j.landed }));

// At the end a draught along the floor finds the lower corner of every sheet and carries it off.
const wind = (x, y, z, t, w) => {
  const front = -1.15 + t * 0.95, reach = 1 / (1 + Math.exp(-(front - (x * 0.75 - z * 0.75)) * 8)), swell = Math.min(1, t / 0.9) * (0.88 + 0.16 * Math.sin(t * 4.3)), late = Math.min(1, Math.max(0, (t - 1.9) / 1.2));
  w[0] = (0.8 + 1.5 * late) * reach * swell; w[1] = (0.95 * Math.exp(-y * 0.7) + 0.42 + 0.75 * late) * reach * swell; w[2] = (-0.35 + 0.4 * Math.sin(t * 1.9 + x * 1.5)) * reach * swell;
};
good.forEach((g, i) => {
  const last = g.frames.at(-1), s = g.s; s.x.set(align([last], last)[0]); s.v.fill(0);
  const away = [s.x.slice()], dt = 1 / FPS / STEPS; let t = 0;
  for (let n = 1; n < 3.8 * FPS; n++) { for (let k = 0; k < STEPS; k++, t += dt) step(s, dt, wind, t); if (n % 2 === 0) away.push(s.x.slice()); }
  keep(`away-${i}`, away, { fps: FPS / 2 });
});

let offset = 0; const parts = [], index = { nx: NX, ny: NY, range: RANGE, clips: {} };
for (const { name, frames, landed, fps } of clips) {
  const data = new Int16Array(frames.length * N * 3);
  frames.forEach((x, n) => x.forEach((v, k) => { data[n * N * 3 + k] = Math.round(Math.max(-1, Math.min(1, v / RANGE)) * 32767); }));
  index.clips[name] = { offset, frames: frames.length, fps: fps ?? FPS, landed: landed && +landed.toFixed(2) }; offset += data.byteLength; parts.push(Buffer.from(data.buffer));
}
writeFileSync('media/papers/flights.bin', Buffer.concat(parts)); writeFileSync('media/papers/flights.json', JSON.stringify(index));
console.log(offset, 'bytes', JSON.stringify(index.clips));
