// Newspapers. Their flights are simulated once by tools/bake-papers.mjs and replayed here.
// create(canvas, { still, shift, density }) returns draw(progress, time, aspect): they fall, the camera comes down to the last page, a draught clears the floor.
import { ru } from './words.js';
import { LIGHT, PRINT, between, pause, printed, clock, mix, random, room, smooth, weight } from './props-gl.js';

// the Russian page prints the words as the papers had them; its fifth sheet is the Moscow daily that said the same thing
export const HEADLINES = ru ? [
  ['Биржевые ведомости', '8 декабря 1892', '«Смерть для балета»'],
  ['Новое время', '8 декабря 1892', '«Начала танцевать в половине двенадцатого»'],
  ['Петербургская газета', '9 декабря 1892', '«Браться за такую чепуху»'],
  ['Новое время', '7 декабря 1892', '«Все они сели и легли»'],
  ['Московские ведомости', '9 декабря 1892', '«Вовсе нет сюжета»'],
] : [
  ['Birzhevye vedomosti', '8 December 1892', '“Death for ballet”'],
  ['Novoye vremya', '8 December 1892', 'She began to dance at half past eleven'],
  ['Peterburgskaya gazeta', '9 December 1892', '“So much fine music is expended on nonsense”'],
  ['Novoye vremya', '7 December 1892', 'They lay down, a snowdrift'],
  ['Birzhevye vedomosti', '8 December 1892', '“There is not even a subject”'],
];
// where each sheet comes to rest on the stage: across, towards the audience, turn
const SPOTS = [[-0.52, 0.42, 0.15], [0.42, 0.20, -0.09], [1.24, 0.46, 0.12], [-0.12, -0.95, -0.17], [0.98, -0.92, 0.08]];
// a narrow stage: every next sheet lands nearer, so the floor under the words stays empty
const AISLE = [[-0.06, 0, 0.12], [0.08, 1.16, -0.07], [-0.05, 2.32, 0.09], [0.06, 3.48, -0.12], [-0.03, 4.64, 0.06]];
// every page is made up differently: which columns the quoted words take, how far down, their side, a frame, the cut of the name
const MAKEUP = [
  { from: 0, to: 5, top: 0, most: 500, at: 0.5, tall: 156, squeeze: 0.62, spread: 0.01 },
  { from: 0, to: 3, top: 0, most: 660, at: 0, tall: 170, squeeze: 0.9, spread: 0 },
  { from: 0, to: 5, top: 0.24, most: 400, at: 0.5, tall: 156, squeeze: 0.62, spread: 0.01 },
  { from: 2, to: 5, top: 0.12, most: 560, at: 0.5, frame: true, tall: 104, squeeze: 0.6, spread: 0.12 },
  { from: 1, to: 5, top: 0.46, most: 430, at: 1, tall: 190, squeeze: 0.62, spread: 0 },
];
const TAIL = 1.7; // seconds a sheet flies on after its draught clip ends, until it and its shadow are out of sight
const FINE = 3, PAGE = [1024, 1422], SHARP = 1.25;

const VERT = `in vec3 spot; in vec3 slope; in vec2 leaf; uniform mat4 view; out vec3 at, up; out vec2 uv;
void main() { at = spot; up = slope; uv = leaf; gl_Position = view * vec4(spot, 1.); }`;
const FRAG = `in vec3 at, up; in vec2 uv; out vec4 o; uniform sampler2D front, rear; uniform float seed; ${LIGHT}
float crumple(vec2 p) { float s = 0.; for (int i = 0; i < 3; i++) { p = mat2(.8, .6, -.6, .8) * p * 1.9 + 3.1; s += abs(value(p) - .5) / (1. + float(i)); } return s; }
void main() {
  vec3 n = normalize(up), v = normalize(eye - at), l = lampAt - at; float r = length(l); l /= r;
  // a crease stays where the page was folded, and handling leaves small dents
  vec2 q = uv * vec2(.72, 1.); float e = .012;
  vec2 dent = vec2(crumple(q * 5. + seed + vec2(e, 0.) * 5.) - crumple(q * 5. + seed - vec2(e, 0.) * 5.), crumple(q * 5. + seed + vec2(0., e) * 5.) - crumple(q * 5. + seed - vec2(0., e) * 5.)) * 1.5;
  vec2 far = uv - .5 + (vec2(value(uv.yy * 31. + seed), value(uv.xx * 37. + seed)) - .5) * .003;
  dent += vec2(far.x * exp(-far.x * far.x * 5200.) * 30., -far.y * exp(-far.y * far.y * 8600.) * 46.);
  vec3 tx = normalize(dFdx(at) * dFdy(uv.y) - dFdy(at) * dFdx(uv.y)), ty = normalize(dFdy(at) * dFdx(uv.x) - dFdx(at) * dFdy(uv.x));
  float hand = sign(dFdx(uv.x) * dFdy(uv.y) - dFdx(uv.y) * dFdy(uv.x)); n = normalize(n - (tx * dent.x + ty * dent.y) * hand * .30);
  bool face = dot(normalize(up), v) > 0.; float side = face ? 1. : -1.;
  float mine = texture(front, uv).r, other = texture(rear, vec2(1. - uv.x, uv.y)).r; if (!face) { float t = mine; mine = other; other = t; }
  float pulp = cloud(uv * vec2(46., 64.) + seed), fibre = value(uv * vec2(420., 160.) + pulp * 5.);
  float worn = max(exp(-far.x * far.x * 90000.), exp(-far.y * far.y * 120000.)) * .55;
  float ink = mine * (.90 + .22 * pulp) * (1. - worn), through = other * .10;
  vec3 stock = vec3(.60, .555, .555) * (.86 + .17 * pulp + .07 * fibre); vec2 rim = min(uv, 1. - uv); stock *= 1. - .16 * exp(-min(rim.x, rim.y) * 26.);
  vec3 skin = mix(stock * (1. - through), vec3(.030, .024, .030), clamp(ink, 0., 1.));
  float lit = beam(at) * open(at + n * sign(dot(n, l)) * .004, hash(gl_FragCoord.xy) * 6.283), facing = dot(n * side, l);
  float direct = max(facing, 0.) * .94 + .06, passed = max(-facing, 0.);
  vec3 c = skin * lampTone * lit * direct + vec3(.60, .40, .33) * lampTone * lit * passed * .8 * (1. - .8 * mine) * (1. - .65 * other) * (.75 + .5 * pulp);
  float near = .45 + .55 * smoothstep(0., .5, at.y);
  c += skin * ambient * (.6 + .4 * n.y * side) * mix(1., near, step(0., -side * n.y));
  o = vec4(c, length(at - eye));
}`;
const DARK = 'void main() {}';

// The page as ink on white, set like a Russian daily of the 1890s: a tall name between the dates, thick and thin rules,
// five close columns, centred titles in narrow fat letters, notices in frames, tables with dotted leaders.
// Only the name, the date and the quoted words can be read; the columns are type too small to read.
export function print(item, seed) {
  const [w, h] = PAGE, c = document.createElement('canvas'), g = c.getContext('2d'), rnd = random(seed * 977 + 5), m = 46, wide = w - 2 * m;
  c.width = w * SHARP; c.height = h * SHARP; g.scale(SHARP, SHARP); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  const set = (size, spread = 0) => { g.font = `${size}px ${PRINT}`; g.letterSpacing = `${spread * size}px`; }, span = (t) => g.measureText(t).width;
  // narrow letters come from the same punches, squeezed: heavy stems, thin joins
  const word = (t, x, y, size, squeeze, at = 0.5, spread = 0) => { set(size, spread); const l = (span(t) - spread * size) * squeeze; g.save(); g.translate(x - l * at, y); g.scale(squeeze, 1); g.fillText(t, 0, 0); g.restore(); return l; };
  const double = (x, y, l) => { g.fillRect(x, y, l, 5); g.fillRect(x, y + 8, l, 1.4); }, short = (x, y, l) => g.fillRect(x - l / 2, y, l, 1.6);
  function line(x, y, l, small = 1, strong = 1) {
    const end = x + l; while (x < end - 5) { const n = 2 + Math.floor(rnd() * 8); for (let i = 0; i < n && x < end; i++) {
      const tall = rnd(), up = i === 0 && tall < 0.3 ? 2.6 : tall < 0.12 ? 3 : 0, down = tall > 0.93 ? 2.6 : 0, q = rnd(); g.globalAlpha = (0.78 + rnd() * 0.22) * strong;
      g.fillRect(x, y - (6.2 + up) * small, 1.9 * small, (6.2 + up + down) * small); if (q < 0.7) g.fillRect(x + 3.1 * small, y - 6 * small, 1.7 * small, 5.8 * small);
      g.globalAlpha *= 0.62; g.fillRect(x - 0.5, y - 0.9, 5 * small, 0.9); if (q < 0.45) g.fillRect(x, y - 6.2 * small, 4.6 * small, 0.9); else if (q < 0.62) g.fillRect(x, y - 3.4 * small, 4 * small, 0.9);
      x += 5.5 * small; } x += 3.6 * small; } g.globalAlpha = 1;
  }
  const lead = 11.6, title = (x, y, l) => { const n = 0.45 + rnd() * 0.4; for (let p = x + l * (1 - n) / 2; p < x + l * (1 + n) / 2; p += 7.4) { if (rnd() < 0.14) continue; g.fillRect(p, y - 17, 3.4, 17); if (rnd() < 0.7) g.fillRect(p + 4.6, y - 17, 1.5, 17); g.fillRect(p, rnd() < 0.5 ? y - 17 : y - 1.6, 6, 1.6); } };
  function column(x, y, l, end) {
    const text = (n) => { for (let i = 0; i < n && y < end; i++, y += lead) line(x + (i ? 0 : 11), y, i === n - 1 ? l * (0.25 + rnd() * 0.6) : l - (i ? 0 : 11)); };
    while (y < end - 8) { const what = rnd();
      if (what < 0.16 && y + 130 < end) { const tall = 104 + rnd() * 60, top = y - 2; g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeRect(x + 4, top, l - 8, tall); g.lineWidth = 1; g.strokeRect(x + 10, top + 6, l - 20, tall - 12); for (const [a, b] of [[4, 0], [l - 4, 0], [4, tall], [l - 4, tall]]) { g.save(); g.translate(x + a, top + b); g.rotate(Math.PI / 4); g.fillRect(-6, -6, 12, 12); g.restore(); } title(x + 14, top + 36, l - 28); for (let k = top + 54; k < top + tall - 14; k += lead) { const q = (l - 40) * (0.6 + rnd() * 0.4); line(x + (l - q) / 2, k, q); } y = top + tall + 20; }
      else if (what < 0.24 && y + 90 < end) { const n = 6 + Math.floor(rnd() * 9); for (let k = 0; k < n && y < end; k++, y += lead) { const q = l * (0.35 + rnd() * 0.25); line(x, y, q); g.globalAlpha = 0.6; for (let d = x + q + 5; d < x + l - 40; d += 6) g.fillRect(d, y - 1.4, 1.5, 1.5); g.globalAlpha = 1; line(x + l - 34, y, 32); } y += 5; }
      else if (what < 0.52 && y + 80 < end) { y += 4; double(x, y - 6, l); y += 27; title(x, y, l); y += 9; short(x + l / 2, y, 26); y += 15; text(4 + Math.floor(rnd() * 7)); }
      else text(3 + Math.floor(rnd() * 9)); }
  }
  let y = m; const gap = 13, cols = 5, cw = (wide - gap * (cols - 1)) / cols, end = h - m, left = (k) => m + k * (cw + gap); let hole = null;
  if (item) {
    const [name, date, quote] = item, big = name.toUpperCase(), make = MAKEUP[(seed - 1) % MAKEUP.length], { tall, at, spread } = make;
    word(date, m, y + 22, 27, 0.86, 0); word(date, w - m, y + 22, 27, 0.86, 1); y += 34; g.fillRect(m, y, wide, 1.6);
    set(tall, spread); y += 14 + tall * 0.71; word(big, w / 2, y, tall, Math.min(make.squeeze, wide / span(big)), 0.5, spread); y += 22; double(m, y, wide); y += 32;
    const words = quote.split(' '), x = left(make.from), l = left(make.to) - gap - x, pad = make.frame ? 30 : 8, room = l - 2 * pad, narrow = 0.74; let size = 216, rows;
    do { size -= 2; set(size, -0.01); rows = ['']; for (const t of words) { const next = rows.at(-1) ? `${rows.at(-1)} ${t}` : t; if (span(next) * narrow > room && rows.at(-1)) rows.push(t); else rows[rows.length - 1] = next; } } while (rows.length * size * 0.94 > make.most || rows.some((t) => span(t) * narrow > room));
    // the last line never carries one short word alone
    if (rows.length > 1 && rows.at(-1).length < rows.at(-2).length * 0.34 && rows.at(-2).includes(' ')) { const up = rows.at(-2).split(' '), last = `${up.pop()} ${rows.at(-1)}`; if (span(last) * narrow <= room) rows.splice(-2, 2, up.join(' '), last); }
    const top = y + (end - y) * make.top, high = rows.length * size * 0.94 + size * 0.12 + 2 * pad; hole = { from: make.from, to: make.to, top: top - 14, end: top + high + 34 };
    rows.forEach((t, i) => word(t, x + pad + room * at, top + pad + size * (0.80 + 0.94 * i), size, narrow, at, -0.01));
    if (make.frame) { g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(x + 6, top, l - 12, high); g.lineWidth = 1.4; g.strokeRect(x + 15, top + 9, l - 30, high - 18); }
    else { if (make.top) double(x, top - 8, l); double(x, top + high, l); }
  } else { double(m, y, wide); y += 26; }
  for (let k = 0; k < cols; k++) {
    const inside = hole && k >= hole.from && k < hole.to, parts = inside ? [[y, hole.top - 16], [hole.end, end]] : [[y, end]];
    for (const [a, b] of parts) if (b - a > 40) { if (k) g.fillRect(left(k) - gap / 2 - 0.6, a - 10, 1.2, b - a + 10); column(left(k), a, cw, b); }
  }
  return c;
}

export function create(canvas, { still = false, shift = null, density } = {}) {
  const stage = room(canvas, { density }); if (!stage) return null;
  const { gl, program, hold, HEAD } = stage, body = program(HEAD + VERT, HEAD + FRAG), cast = program(HEAD + VERT.replace('in vec3 slope;', '').replace('up = slope;', 'up = spot;'), HEAD + DARK);
  const pages = HEADLINES, heavy = weight(), soft = gl.getExtension('EXT_texture_filter_anisotropic');
  const plates = [...pages, null].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1)); return t; });
  const ink = (item, i) => {
    gl.bindTexture(gl.TEXTURE_2D, plates[i]); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, print(item, i + 1)); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (soft) gl.texParameteri(gl.TEXTURE_2D, soft.TEXTURE_MAX_ANISOTROPY_EXT, 8); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  };

  let flights = null, sheets = [], tick = null, gust = null;
  const base = new URL('../media/papers/', import.meta.url);
  async function load(name) {
    const response = await fetch(new URL(name, base));
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    return response;
  }
  const ready = Promise.all([load('flights.json').then((r) => r.json()), load('flights.bin').then((r) => r.arrayBuffer()), printed()]).then(async ([index, bin]) => {
    flights = { ...index, data: new Int16Array(bin) }; const made = [];
    // one page at a time, so the flower keeps moving while the papers are printed
    for (const [i, item] of [...pages, null].entries()) { await pause(); ink(item, i); if (item) made.push(mesh(item, i)); }
    tick = clock(pages.map((_, i) => length(`fall-${i}`)), 0.78); gust = clock(pages.map((_, i) => length(`away-${i}`) + TAIL), 1); sheets = made; draw.loaded = true;
  });
  const length = (name) => (flights.clips[name].frames - 1) / flights.clips[name].fps;

  // the simulated net is loose, so a smooth surface is stretched over it
  let cubic = null;
  function weave() {
    const make = (n) => { const m = (n - 1) * FINE + 1, out = []; for (let i = 0; i < m; i++) { const k = Math.min(n - 2, Math.floor(i / FINE)), t = i / FINE - k, a = t * t, b = a * t; out.push([[Math.max(0, k - 1), (-b + 2 * a - t) / 2], [k, (3 * b - 5 * a + 2) / 2], [k + 1, (-3 * b + 4 * a + t) / 2], [Math.min(n - 1, k + 2), (b - a) / 2]]); } return out; };
    return { x: make(flights.nx), y: make(flights.ny) };
  }
  function mesh() {
    cubic ??= weave(); const mx = cubic.x.length, my = cubic.y.length, uv = new Float32Array(mx * my * 2), idx = [];
    for (let y = 0; y < my; y++) for (let x = 0; x < mx; x++) uv.set([x / (mx - 1), y / (my - 1)], (y * mx + x) * 2);
    for (let y = 0; y < my - 1; y++) for (let x = 0; x < mx - 1; x++) { const a = y * mx + x; idx.push(a, a + mx, a + 1, a + 1, a + mx, a + mx + 1); }
    const s = { spot: new Float32Array(mx * my * 3), slope: new Float32Array(mx * my * 3), row: new Float32Array(mx * flights.ny * 3), net: new Float32Array(flights.nx * flights.ny * 3), key: null, count: idx.length, vaos: [], bufs: [gl.createBuffer(), gl.createBuffer()] };
    const leaf = gl.createBuffer(), faces = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, leaf); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    s.bufs.forEach((b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, s.spot.byteLength, gl.DYNAMIC_DRAW); });
    s.vao = gl.createVertexArray(); gl.bindVertexArray(s.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    [[s.bufs[0], 3], [s.bufs[1], 3], [leaf, 2]].forEach(([b, n], k) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 0, 0); });
    gl.bindVertexArray(null); return s;
  }
  // where the wind has taken a sheet since its clip ended: on at the speed it had, and gathering
  const speeds = [];
  function onward(i, age, turn) {
    const clip = flights.clips[`away-${i}`], t = age - length(`away-${i}`); if (t <= 0) return [0, 0, 0];
    speeds[i] ??= [0, 1, 2].map((a) => { const N = flights.nx * flights.ny, end = clip.offset / 2 + (clip.frames - 1) * N * 3; let sum = 0; for (let k = 0; k < N; k++) sum += flights.data[end + k * 3 + a] - flights.data[end - N * 3 + k * 3 + a]; return sum / N * clip.fps * flights.range / 32767; });
    const [x, y, z] = speeds[i], far = t + t * t * 0.9, c = Math.cos(turn), d = Math.sin(turn); return [(x * c + z * d) * far, Math.max(0, y) * far, (z * c - x * d) * far];
  }
  function pose(s, name, age, [ox, oz, turn], lift) {
    const key = `${name}${age.toFixed(4)} ${ox} ${oz} ${lift}`; if (s.key === key) return; s.key = key;
    const { nx, ny, range, data } = flights, clip = flights.clips[name], N = nx * ny * 3, f = Math.max(0, Math.min(clip.frames - 1.001, age * clip.fps)), n = Math.floor(f), t = f - n, start = clip.offset / 2, k = range / 32767;
    const at = [n - 1, n, n + 1, n + 2].map((v) => start + Math.max(0, Math.min(clip.frames - 1, v)) * N), t2 = t * t, t3 = t2 * t, w = [(-t3 + 2 * t2 - t) / 2 * k, (3 * t3 - 5 * t2 + 2) / 2 * k, (-3 * t3 + 4 * t2 + t) / 2 * k, (t3 - t2) / 2 * k];
    const mx = cubic.x.length, my = cubic.y.length, { row, spot, slope, net } = s, c = Math.cos(turn), d = Math.sin(turn), X = cubic.x, Y = cubic.y, across = mx * 3;
    for (let q = 0; q < N; q++) net[q] = w[0] * data[at[0] + q] + w[1] * data[at[1] + q] + w[2] * data[at[2] + q] + w[3] * data[at[3] + q];
    for (let x = 0; x < mx; x++) {
      const [[i0, g0], [i1, g1], [i2, g2], [i3, g3]] = X[x];
      for (let y = 0; y < ny; y++) { const r = y * nx, o = (y * mx + x) * 3; for (let a = 0; a < 3; a++) row[o + a] = g0 * net[(r + i0) * 3 + a] + g1 * net[(r + i1) * 3 + a] + g2 * net[(r + i2) * 3 + a] + g3 * net[(r + i3) * 3 + a]; }
    }
    for (let y = 0; y < my; y++) {
      const [[j0, g0], [j1, g1], [j2, g2], [j3, g3]] = Y[y], r0 = j0 * across, r1 = j1 * across, r2 = j2 * across, r3 = j3 * across;
      for (let q = 0, o = y * across; q < across; q += 3, o += 3) {
        const px = g0 * row[r0 + q] + g1 * row[r1 + q] + g2 * row[r2 + q] + g3 * row[r3 + q], py = g0 * row[r0 + q + 1] + g1 * row[r1 + q + 1] + g2 * row[r2 + q + 1] + g3 * row[r3 + q + 1], pz = g0 * row[r0 + q + 2] + g1 * row[r1 + q + 2] + g2 * row[r2 + q + 2] + g3 * row[r3 + q + 2];
        spot[o] = px * c + pz * d + ox; spot[o + 1] = (py > 0 ? py : 0) + lift; spot[o + 2] = pz * c - px * d + oz;
      }
    }
    for (let y = 0; y < my; y++) for (let x = 0; x < mx; x++) {
      const o = (y * mx + x) * 3, l = x ? o - 3 : o, r = x < mx - 1 ? o + 3 : o, u = y ? o - across : o, b = y < my - 1 ? o + across : o;
      const ax = spot[r] - spot[l], ay = spot[r + 1] - spot[l + 1], az = spot[r + 2] - spot[l + 2], bx = spot[b] - spot[u], by = spot[b + 1] - spot[u + 1], bz = spot[b + 2] - spot[u + 2];
      const sx = by * az - bz * ay, sy = bz * ax - bx * az, sz = bx * ay - by * ax, m = 1 / (Math.sqrt(sx * sx + sy * sy + sz * sz) || 1); slope[o] = sx * m; slope[o + 1] = sy * m; slope[o + 2] = sz * m;
    }
    [spot, slope].forEach((d2, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, s.bufs[i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d2); });
  }

  // The papers fall, the camera comes down to the last of them, and a draught clears the floor.
  function look(p, time, aspect, shown) {
    const tall = smooth(1.15, 0.7, aspect), breath = still ? 0 : Math.sin(time * 0.31) * 0.5 + Math.sin(time * 0.17 + 1) * 0.5, fall = Math.min(1, p / 0.62), step = 0.165, span = 0.30, places = aspect < 0.92 ? AISLE : SPOTS;
    let walk = 0;
    if (sheets.length) {
      const ages = tick(pages.map((_, i) => (still ? (fall >= i * step + 0.02 ? 99 : 0) : fall < i * step - 0.02 ? 0 : 0.8 + (fall + 0.02 - i * step) / span * flights.clips[`fall-${i}`].landed)), time, still);
      const gone = gust(pages.map((_, i) => still ? 0 : Math.max(0, (p - 0.87 - (4 - i) * 0.008) / 0.09) * (length(`away-${i}`) + TAIL)), time, still);
      ages.forEach((age, i) => { if (i) { const { landed } = flights.clips[`fall-${i}`]; walk += smooth(landed - 1.1, landed + 0.2, age); } if (age <= 0 || gone[i] >= length(`away-${i}`) + TAIL - 0.01) return; const [x, y, z] = onward(i, gone[i], places[i][2]); pose(sheets[i], gone[i] > 0 ? `away-${i}` : `fall-${i}`, gone[i] > 0 ? gone[i] : age, [places[i][0] + x, places[i][1] + z, places[i][2]], 0.004 + i * 0.004 + y); shown.push(i); });
    }
    // a narrow screen has room for one page, so the camera goes from page to page as they come to rest
    const i = Math.min(4, Math.floor(walk)), t = walk - i, a = places[i], b = places[Math.min(4, i + 1)], close = [mix(a[0], b[0], t), mix(a[1], b[1], t)], room = { unit: 1, fog: 0.0026, grain: 0.17, plank: 0.42, bias: [1.6, 3], time: still ? 0 : time };
    const at = [mix(mix(0.25, 0.42, fall), close[0], tall), 0.12, mix(mix(0.22, 0.02, fall), close[1] - 0.05, tall)], far = mix(3.95 * Math.max(1, 1.62 / aspect), 2.9, tall), down = places === AISLE ? close[1] : 0;
    const stand = { ...room, camera: { eye: [at[0] + mix(0.35, 0.1, fall) + breath * 0.03, far * 0.66, at[2] + far * 0.76], at, half: 0.40, shift: shift ?? [mix(0.30, 0, tall), mix(0, 0.42, tall)] }, lamp: { at: [-1.9, 5.6, -3.9 + down], to: [0.45 - 0.35 * tall, 0, -0.1 + down], cone: [0.925, 0.985], tone: [1.0, 0.72, 0.62].map((v) => v * 2.5), ambient: [0.016, 0.019, 0.036], bulb: 0.42, reach: 6.6 }, focus: far, blurOpen: mix(0.02, mix(0.006, 0.02, tall), fall), wood: [0.026, 0.0165, 0.0165] };
    const [x, z] = places[4], d = mix(1.0, 1.12, tall) * 0.46 / Math.min(1, aspect * mix(1, 1.45, tall)) * 1.05;
    const read = { ...room, camera: { eye: [x + 0.02 + breath * 0.012, d * 2.35, z + d * 0.62], at: [x, 0, z - 0.02], half: 0.42, shift: [0, 0] }, lamp: { at: [x - 3.4, 3.0, z - 2.2], to: [x, 0, z], cone: [0.955, 0.997], tone: [1.0, 0.73, 0.64].map((v) => v * 3.0), ambient: [0.016, 0.019, 0.036], bulb: 0.34, reach: 4.9 }, focus: Math.hypot(d * 2.35, d * 0.62), blurOpen: 0.03, wood: [0.017, 0.0105, 0.0112] };
    return between(stand, read, smooth(0.62, 0.80, p));
  }
  function draw(progress, time = 0, aspect = canvas.clientWidth / canvas.clientHeight) {
    const p = heavy(Math.max(0, Math.min(1, progress)), time, still), shown = [], view = look(p, time, aspect, shown);
    stage.shoot({ silver: 1, ...view, things: (light, dark) => {
      const prog = dark ? cast : body; prog.use({ ...light, front: 0, rear: 1 });
      for (const i of shown) { if (!dark) { hold(0, plates[i]); hold(1, plates[pages.length]); prog.set({ seed: i * 7.3 + 1 }); } gl.bindVertexArray(sheets[i].vao); gl.drawElements(gl.TRIANGLES, sheets[i].count, gl.UNSIGNED_SHORT, 0); }
    } });
  }
  return Object.assign(draw, { ready, loaded: false });
}
