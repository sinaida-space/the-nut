// Music stamped in pale gold on the worn cloth of an old book, seen from very near by the light of one candle.
// Units are staff spaces: x runs along the line, y runs up the page.
import { ru } from './words.js';
import { cinema } from './cinema.js';
const TAU = Math.PI * 2;
const BOOK = { x: -7, y: -52, w: 60, h: 70 }, BACK = { x: -6, y: -24, w: 62, h: 42 };

// Independently drawn study of Jurgenson's 1892 engraving, op. 71, no. 14.
// See adagio-score.js for the scan. On p. 419 both cello entries (bars 4
// and 8) switch to tenor clef. Only bar 4 slurs the final two sixteenths.
// Pages 436–437 give the trumpets in A. We show their line at sounding pitch.
// steps: where each head stands, counted from the first staff line
export const LINES = [
  { y: 0, clef: 'tenor', steps: [10, 9, 8, 7, 6, 6, 5, 4, 3], last: 'tied', mark: 'ff' },
  { y: -10.5, clef: 'tenor', steps: [8, 7, 6, 5, 4, 4, 3, 2, 1], last: 'tied', mark: 'ff' },
  { y: -43, clef: 'treble', steps: [9, 8, 7, 6, 5, 5, 4, 3, 2], last: 'whole', mark: 'ffff' },
];
const SPREAD = [0, 6.2, 10, 13.8, 17.6, 21.4, 25.2, 28, 33.4], START = 10.5, WALL = 41, END = 52, GATE = 8.3;
export const noteAt = (line, i) => [START + SPREAD[i], LINES[line].y + LINES[line].steps[i] / 2];

// the last scale: one line on a wide screen, two on a tall one. The fifth note is held, so nine heads make eight notes
const HIGH = [6.8, 10.4, 13.2, 16, 18.8, 7.6, 11.2, 13.4, 17.4];
export const lastAt = (i, tall) => (tall ? [HIGH[i], (i < 5 ? 0 : -11) + LINES[0].steps[i] / 2] : noteAt(0, i));

function engrave(tall, back, titles) {
  const AREA = back ? BACK : BOOK;
  const c = document.createElement('canvas'), k = back ? 56 : tall ? 44 : 56; c.width = AREA.w * k; c.height = AREA.h * k;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  x.setTransform(k, 0, 0, -k, -AREA.x * k, (AREA.y + AREA.h) * k); x.fillStyle = x.strokeStyle = '#fff';
  const rule = (a, b, d, e, w) => { x.lineWidth = w; x.lineCap = 'butt'; x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); };
  const type = (text, px, py, size, font, space = 0) => { x.save(); x.translate(px, py); x.scale(size / 100, -size / 100); x.font = font.replace('SIZE', '100px'); x.letterSpacing = `${space}px`; x.fillText(text, 0, 0); x.restore(); };
  // a pen whose width changes along its way
  const pen = (points) => {
    const at = (t) => { const n = points.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, P = (j) => points[Math.max(0, Math.min(n, j))]; return [0, 1, 2].map((d) => { const [a, b, e, g] = [P(i - 1)[d], P(i)[d], P(i + 1)[d], P(i + 2)[d]]; return 0.5 * (2 * b + (e - a) * f + (2 * a - 5 * b + 4 * e - g) * f * f + (3 * b - a - 3 * e + g) * f * f * f); }); };
    for (let i = 0; i <= 900; i++) { const [a, b, w] = at(i / 900); x.beginPath(); x.arc(a, b, Math.max(0.03, w / 2), 0, TAU); x.fill(); }
  };
  const treble = (px, y) => pen([[1.55, 1.05, 0.34], [1.12, 0.62, 0.2], [0.98, 1.25, 0.16], [1.5, 1.88, 0.3], [2.35, 1.35, 0.42], [2.3, 0.3, 0.38], [1.35, -0.12, 0.16], [0.3, 0.45, 0.36], [0.1, 1.6, 0.46], [0.75, 2.85, 0.42], [1.65, 3.85, 0.36], [1.98, 5.05, 0.26], [1.62, 5.95, 0.12], [1.18, 5.1, 0.24], [1.22, 3.9, 0.16], [1.6, 1.4, 0.15], [1.9, -0.75, 0.14], [1.55, -1.72, 0.14], [0.85, -1.6, 0.3], [0.72, -1.2, 0.5]].map(([a, b, w]) => [px + a, y + b, w]));
  const tenor = (px, y) => {
    x.fillRect(px, y + 1, 0.52, 4); x.fillRect(px + 0.74, y + 1, 0.15, 4);
    // two mirrored curls, thick on the right, that meet in a point on the thin line
    for (const m of [1, -1]) {
      const X = (a) => px + a, Y = (b) => y + 3 + m * b, to = (a, b, c, d, e, g) => x.bezierCurveTo(X(a), Y(b), X(c), Y(d), X(e), Y(g));
      x.beginPath(); x.moveTo(X(1.06), Y(1.42)); to(1.08, 1.8, 1.42, 2.03, 1.82, 2.03); to(2.44, 2.03, 2.8, 1.64, 2.8, 1.08); to(2.8, 0.54, 2.46, 0.2, 2, 0.2); to(1.8, 0.2, 1.64, 0.26, 1.52, 0.38);
      x.lineTo(X(1.52), Y(0)); x.lineTo(X(0.86), Y(0)); to(1.12, 0.1, 1.28, 0.3, 1.34, 0.72); x.lineTo(X(1.44), Y(0.72)); to(1.5, 0.48, 1.62, 0.36, 1.8, 0.36); to(2.1, 0.36, 2.2, 0.66, 2.2, 1.1); to(2.2, 1.58, 2.08, 1.88, 1.78, 1.88); to(1.66, 1.88, 1.56, 1.84, 1.5, 1.76); x.closePath(); x.fill();
      x.beginPath(); x.arc(X(1.32), Y(1.44), 0.27, 0, TAU); x.fill();
    }
  };
  const sharp = (px, py) => { rule(px - 0.2, py - 1.4, px - 0.2, py + 1.25, 0.11); rule(px + 0.2, py - 1.25, px + 0.2, py + 1.4, 0.11); for (const s of [-0.48, 0.42]) { x.beginPath(); x.moveTo(px - 0.5, py + s - 0.26); x.lineTo(px + 0.5, py + s + 0.04); x.lineTo(px + 0.5, py + s + 0.34); x.lineTo(px - 0.5, py + s + 0.04); x.fill(); } };
  const head = (px, py, whole) => { x.save(); x.translate(px, py); x.beginPath(); if (whole) { x.ellipse(0, 0, 0.86, 0.52, 0, 0, TAU); x.fill(); x.rotate(-0.9); x.fillStyle = '#000'; x.beginPath(); x.ellipse(0, 0, 0.47, 0.3, 0, 0, TAU); x.fill(); } else { x.rotate(0.36); x.ellipse(0, 0, 0.67, 0.47, 0, 0, TAU); x.fill(); } x.restore(); };

  const split = back && tall;
  (back ? [{ ...LINES[0], mark: '' }] : LINES).forEach(({ y, clef, steps, last, mark }, l) => {
    const end = split ? 22.4 : END;
    for (let i = 0; i < 5; i++) rule(0, y + i, end, y + i, 0.12);
    if (split) { tenor(0.7, y); rule(4.4, y, 4.4, y + 4, 0.18); for (let i = 0; i < 5; i++) rule(0, i - 11, end, i - 11, 0.12); rule(15, -11, 15, -7, 0.18); tenor(0.7, -11); sharp(4.6, -10); }
    else {
      rule(WALL, y, WALL, y + 4, 0.18);
      if (clef === 'tenor') { tenor(4.7, y); rule(GATE, y, GATE, y + 4, 0.18); }
      else { treble(0.7, y); sharp(4.6, y + 4); }
    }
    const p = steps.map((_, i) => (back ? lastAt(i, tall) : noteAt(l, i)));
    p.forEach(([a, b], i) => { head(a, b, i === 8 && last === 'whole'); for (let s = 10; s <= steps[i]; s += 2) rule(a - 1.05, y + s / 2, a + 1.05, y + s / 2, 0.16); });
    const side = (up) => (up ? 0.58 : -0.58);
    const group = (list) => {
      const up = list.reduce((s, i) => s + steps[i], 0) / list.length < 4, d = up ? 1 : -1, f = list[0], z = list.at(-1), slope = Math.max(-0.09, (p[z][1] - p[f][1]) / (p[z][0] - p[f][0]) * 0.6);
      let from = p[f][1] + d * 3.5; for (const i of list) { const e = from + slope * (p[i][0] - p[f][0]); if ((e - p[i][1]) * d < 3) from += d * (3 - (e - p[i][1]) * d); }
      const Y = (a) => from + slope * (a - p[f][0] - side(up)), bar = (a, b, o) => { x.beginPath(); x.moveTo(a, Y(a) + o); x.lineTo(b, Y(b) + o); x.lineTo(b, Y(b) + o - d * 0.5); x.lineTo(a, Y(a) + o - d * 0.5); x.fill(); };
      for (const i of list) rule(p[i][0] + side(up), p[i][1] + d * 0.15, p[i][0] + side(up), Y(p[i][0] + side(up)), 0.12);
      bar(p[f][0] + side(up) - 0.06, p[z][0] + side(up) + 0.06, 0); if (list.length === 3) bar(p[list[1]][0] + side(up) - 0.06, p[z][0] + side(up) + 0.06, -d * 0.76);
    };
    const lone = (i) => { const up = steps[i] < 4, d = up ? 1 : -1; rule(p[i][0] + side(up), p[i][1] + d * 0.15, p[i][0] + side(up), p[i][1] + d * 3.5, 0.12); };
    lone(0); group([1, 2]); group([3, 4]); group([5, 6, 7]);
    // ties and slurs: two curves that meet at the ends
    const bow = (a, b, c, e, lift) => { const w = c - a, t = Math.sign(lift) * 0.24; x.beginPath(); x.moveTo(a, b); x.bezierCurveTo(a + w * 0.25, b + lift, c - w * 0.25, e + lift, c, e); x.bezierCurveTo(c - w * 0.25, e + lift - t, a + w * 0.25, b + lift - t, a, b); x.fill(); };
    if (last === 'tied') {
      // the last note is a quarter held into an eighth
      const [a, b] = p[8], t = a + (split ? 3.4 : 4.6), top = b + 3.5, sx = t + side(true); head(t, b); lone(8); rule(sx, b + 0.15, sx, top, 0.12);
      x.beginPath(); x.moveTo(sx - 0.06, top); x.bezierCurveTo(sx + 0.1, top - 0.9, sx + 1.15, top - 1.3, sx + 0.8, top - 2.8); x.bezierCurveTo(sx + 0.92, top - 1.9, sx + 0.45, top - 1.4, sx - 0.06, top - 1.15); x.fill();
      bow(a + 0.35, b - 0.75, t - 0.35, b - 0.75, -1.1);
    }
    if (split) { bow(p[4][0] + 0.5, p[4][1] + 0.72, end, p[4][1] + 1.1, 0.7); bow(5.6, p[5][1] + 1.1, p[5][0] - 0.5, p[5][1] + 0.72, 0.5); }
    else { bow(p[4][0] + 0.5, p[4][1] + 0.72, p[5][0] - 0.5, p[5][1] + 0.72, 1); if (l < 2) bow(p[3][0] + 0.4, p[3][1] + 0.85, p[5][0] - 0.1, p[5][1] + 1.05, 2.1); }
    if (l === 0) bow(p[6][0] - 0.1, p[6][1] + 0.82, p[7][0] + 0.1, p[7][1] + 0.82, 1);
    // accents, tenuto marks and diminuendo
    const above = (i) => Math.max(p[i][1] + 1.2, (split && i > 4 ? -11 : y) + 4.75), accent = (i) => { const [a] = p[i], b = above(i) + 0.1; rule(a - 0.75, b + 0.42, a + 0.75, b, 0.14); rule(a - 0.75, b - 0.42, a + 0.75, b, 0.14); };
    if (l < 2) { accent(0); for (const i of [1, 2]) rule(p[i][0] - 0.55, above(i), p[i][0] + 0.55, above(i), 0.2); } else for (const i of [0, 1, 2, 3, 4, 6, 7, 8]) accent(i);
    if (l < 2 && !split) { const a = p[3][0] - 0.6, c = p[7][0] + 0.4, b = y - 2; rule(a, b + 0.62, c, b, 0.12); rule(a, b - 0.62, c, b, 0.12); }
    if (mark) { x.save(); x.transform(1, 0, 0.24, 1, -0.24 * (y - 3.4), 0); type(mark, START - 1.2, y - (l === 2 ? 6.3 : 3.4), l === 2 ? 8 : 3, '640 SIZE Stahlbaum', 0); x.restore(); }
  });
  const title = (rows, px, py, size) => rows.forEach((r, i) => type(r, px, py - i * size * 0.98, size, '640 SIZE Stahlbaum', 0));
  if (back || !titles) return c;
  if (ru && tall) { title(['Гамма', 'идёт вниз'], 0, 12, 3.1); title(['Почему', 'здесь плачут'], 23.5, -16.8, 3.2); title(['Гамма звучит', 'снова,', 'очень громко'], 0, -28, 3.2); }
  else if (ru) { title(['Гамма идёт вниз'], 0, 8.6, 5); title(['Почему', 'здесь плачут?'], 14.5, -16.4, 2.9); title(['Гамма звучит снова, очень громко'], 0, -34.4, 3.7); }
  else if (tall) { title(['A scale', 'comes down'], 0, 12, 3.1); title(['Many people', 'cry here'], 23.5, -16.8, 3.2); title(['The scale', 'returns,', 'very loud'], 0, -28, 3.4); }
  else { title(['A scale comes down'], 0, 8.6, 5); title(['Why do some', 'people cry here?'], 14.5, -17.6, 3.3); title(['The scale returns, very loud'], 0, -34.4, 4); }
  return c;
}

// book cloth: a plain weave of uneven threads, one tile that repeats
function cloth() {
  const N = 1024, T = 96, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), d = x.createImageData(N, N);
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // every thread has its own weight and swells here and there along its way
  const thread = () => Array.from({ length: T }, () => { const w = 0.72 + r() * 0.28, a = r() * TAU, b = r() * TAU, m = 2 + (r() * 5 | 0), n = 9 + (r() * 14 | 0), slub = r() < 0.12 ? 0.22 : 0.06; return (t) => w + slub * Math.sin(t * TAU * m + a) + 0.05 * Math.sin(t * TAU * n + b); });
  const warp = thread(), weft = thread(), fuzz = new Float32Array(N * N).map(() => r());
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N * T, v = j / N * T, a = u | 0, b = v | 0, over = (a + b) % 2 ? 1 : -1, du = u - a - 0.5, dv = v - b - 0.5;
    const one = warp[a](j / N) * (1 - 2.6 * du * du) * (0.62 + over * 0.38 * Math.cos(dv * Math.PI)), two = weft[b](i / N) * (1 - 2.6 * dv * dv) * (0.62 - over * 0.38 * Math.cos(du * Math.PI));
    const h = Math.max(one, two) * 0.86 + (fuzz[j * N + i] - 0.5) * 0.12; d.data.set([h * 255, h * 255, h * 255, 255], (j * N + i) * 4);
  }
  x.putImageData(d, 0, 0); return c;
}

const VERT = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 size; uniform vec3 eye, aim, lamp; uniform float fov, roll, focus, blur, power, wet, seconds; uniform vec4 area; uniform vec3 notes[9]; uniform float rubs[9], bare, dark; uniform vec3 drop;
uniform sampler2D ink, paper; out vec4 color;
// old boards are never flat
float sheet(vec2 p) { return .3 * sin(p.x * .11 + p.y * .05) + .18 * sin(p.y * .17 - p.x * .06 + 1.3); }
vec2 uv(vec2 p) { return vec2((p.x - area.x) / area.z, 1. - (p.y - area.y) / area.w); }
float print(vec2 p, float lod) { return textureLod(ink, uv(p), lod).r; }
float grain(vec2 p, float lod) { return textureLod(paper, p * .111, lod).r; }
float ggx(float nh, float a) { a *= a; float d = nh * nh * (a - 1.) + 1.; return a / (3.1416 * d * d); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float soften(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
float cloud(vec2 p) { return soften(p) * .5 + soften(p * 2.3 + 7.) * .3 + soften(p * 5.1 + 3.) * .2; }
void main() {
  vec2 q = (gl_FragCoord.xy * 2. - size) / size.y; q = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * q;
  vec3 w = normalize(aim - eye), u = normalize(cross(w, vec3(0., 1., 0.))), v = cross(u, w), ray = normalize(w + fov * (q.x * u + q.y * v));
  if (ray.z > -.02) { color = vec4(.012, .008, .016, 1.); return; }
  float far = (sheet(aim.xy) - eye.z) / ray.z; for (int i = 0; i < 6; i++) { vec3 h = eye + ray * far; far += (sheet(h.xy) - h.z) / ray.z * .85; }
  vec3 at = eye + ray * far; vec2 p = at.xy;
  float texel = far * fov * 2. / size.y, k = float(textureSize(ink, 0).x) / area.z, soft = abs(1. / focus - 1. / far) * focus * blur;
  // the grain of the footprint: longer where the page runs away from the eye
  float lod = max(0., log2(texel * k)), turn = hash(gl_FragCoord.xy) * 6.283;
  // a drop of water bends what lies under it
  vec2 away = p - drop.xy; float ang = atan(away.y, away.x), edge = drop.z * (1. + .05 * sin(ang * 3. + 1.) + .03 * sin(ang * 5.)), rim = length(away) / max(edge, .001);
  float inside = drop.z > .01 ? 1. - smoothstep(1. - texel * 2. / edge - soft * .6 / edge, 1., rim) : 0., dome = sqrt(max(0., 1. - rim * rim));
  vec2 slope = away / max(edge, .001) * smoothstep(0., .9, rim);
  vec2 seen = mix(p, drop.xy + away * (.66 + .3 * rim * rim), inside);
  float mark = 0., relief = 0.; vec2 dent = vec2(0.), tooth = vec2(0.); float e = max(.07, texel * 1.2), g = max(.05, texel * 1.5), wide = log2(max(1., soft * k * .42)), pl = max(0., log2(max(texel, soft * .5) * 113.));
  for (int i = 0; i < 14; i++) {
    float a = turn + float(i) * 2.39996, r = sqrt((float(i) + .5) / 14.) * soft; vec2 s = seen + r * vec2(cos(a), sin(a) / max(.35, -ray.z)); float l = max(lod, wide);
    mark += print(s, l); if (i < 7) { dent += vec2(print(s + vec2(e, 0.), l + 1.) - print(s - vec2(e, 0.), l + 1.), print(s + vec2(0., e), l + 1.) - print(s - vec2(0., e), l + 1.)); }
  }
  mark /= 14.; dent /= 7.;
  tooth = vec2(grain(seen + vec2(g, 0.), pl) - grain(seen - vec2(g, 0.), pl), grain(seen + vec2(0., g), pl) - grain(seen - vec2(0., g), pl));
  float fibre = grain(seen, pl);
  // hands have taken the gold from the low places first, and most of all where a note was touched
  float use = cloud(p * .42 + 3.), rub = 0.;
  for (int i = 0; i < 9; i++) { vec2 z = p - notes[i].xy; float o = dot(z, z); rub += rubs[i] * exp(-o * 1.6); }
  float thin = (use - .4) * 1.15 + rub * .3 + (.5 - fibre) * .8, foil = smoothstep(.3, .52, mark - max(0., thin) * smoothstep(.02, .5, mark)); mark = mix(foil, mark * (1. - .25 * rub), smoothstep(.08, .5, soft));
  float d = .05; vec2 wave = vec2(sheet(p + vec2(d, 0.)) - sheet(p - vec2(d, 0.)), sheet(p + vec2(0., d)) - sheet(p - vec2(0., d))) / (2. * d);
  // the hot stamp flattens the threads and leaves the letters lower than the cloth
  vec3 n = normalize(vec3(-wave - tooth * mix(1.5, .5, mark) + dent * .5, 1.));
  vec3 l = lamp - at; float dist = length(l); l /= dist; float fall = 34. / (dist * dist + 14.); vec3 h = normalize(l - ray);
  vec3 flame = vec3(1., .8, .62) * power, night = vec3(.016, .021, .036) * (1. + bare * 1.6) * (1. - dark);
  float damp = drop.z > .01 ? smoothstep(1.75, .95, rim + (fibre - .5) * .7) * wet : 0.;
  // faded blue, paler on the high threads and in the patches that saw the sun
  vec3 sheetColor = mix(vec3(.016, .036, .074), vec3(.06, .105, .165), fibre * .75 + (use - .5) * .7) * (1. - .5 * damp), leaf = vec3(1., .82, .56);
  float nl = max(0., dot(n, l)), nh = max(0., dot(n, h)), graze = pow(1. - max(0., dot(n, -ray)), 4.);
  vec3 body = sheetColor * (flame * nl * fall * 2.1 + night * 3.) + flame * fall * graze * .012 * nl;
  // foil: almost no colour of its own, bright where it throws the flame back
  vec3 m = normalize(vec3(-wave * 1.4 - tooth * .55 + dent * .5 + (vec2(soften(p * 1.3), soften(p * 1.3 + 9.)) - .5) * .5 + (vec2(soften(p * 7.), soften(p * 7. + 5.)) - .5) * .22, 1.)); float mh = max(0., dot(m, h));
  float shine = ggx(mh, .46) * .5 + ggx(mh, .2) * .16;
  float heat = 0.; for (int i = 0; i < 9; i++) { vec2 z = (seen - notes[i].xy); heat += notes[i].z * exp(-dot(z, z) * 1.1); }
  vec3 metal = leaf * (leaf * flame * fall * (.09 + nl * .09) + flame * fall * shine + night * vec3(2.9, 2.1, 1.1)) + vec3(1., .74, .46) * heat * 1.25 * (.6 + .8 * fibre);
  // in the end the cloth gives way to the snow behind it and only the gold is left
  body *= 1. - bare;
  vec3 c = mix(body, metal, clamp(mark, 0., 1.));
  // a struck note warms the cloth right beside it
  c += sheetColor * vec3(1., .74, .5) * heat * 1.6 * (1. - mark) * (1. - bare * .6);
  if (drop.z > .01) {
    vec3 dn = normalize(vec3(slope * 1.25, .55 + dome)); vec3 dh = normalize(l - ray); vec2 toward = normalize(l.xy + .0001);
    float side = dot(away / edge, toward);
    float shadow = smoothstep(1.35, 1., rim) * smoothstep(-.1, .9, -side) * (1. - inside); c *= 1. - .6 * shadow;
    vec3 water = c * (.62 + .9 * smoothstep(-.1, -.95, side) * dome + .25 * dome) + flame * fall * sheetColor * 3. * smoothstep(.2, .8, -side) * smoothstep(1., .7, rim);
    water += flame * fall * (pow(max(0., dot(dn, dh)), 420.) * 5. + pow(max(0., dot(dn, dh)), 40.) * .1); water += vec3(.10, .12, .19) * pow(1. - dome, 3.) * .55;
    c = mix(c, water, inside);
  }
  c *= 1. - .35 * dot(q, q) / (1. + size.x * size.x / size.y / size.y);
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); c = pow(max(c, 0.), vec3(1. / 2.2)); c += (1. - bare) * (hash(gl_FragCoord.xy + fract(seconds) * 61.) - .5) * .018;
  color = vec4(c, 1.);
}`;

export function page(canvas, back = false) {
  const AREA = back ? BACK : BOOK;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const make = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram(); gl.attachShader(p, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray()); const at = {}; const U = (n) => at[n] ??= gl.getUniformLocation(p, n);
  const any = gl.getExtension('EXT_texture_filter_anisotropic');
  const upload = (unit, image, wrap) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, wrap); if (any) gl.texParameterf(gl.TEXTURE_2D, any.TEXTURE_MAX_ANISOTROPY_EXT, 4); };
  upload(1, cloth(), gl.REPEAT); let shape = null, old = null;
  gl.uniform1i(U('ink'), 0); gl.uniform1i(U('paper'), 1); gl.uniform4f(U('area'), AREA.x, AREA.y, AREA.w, AREA.h);
  const FOV = 0.36, film = cinema(gl, 'velvet');
  return {
    // where a point of the cover falls on the screen, from 0 to 1
    where(v, [a, b]) {
      const away = v.wide / 2 / (FOV * canvas.width / canvas.height), cp = Math.cos(v.lean), eye = [Math.sin(v.turn) * cp, -Math.sin(v.lean), Math.cos(v.turn) * cp], dot = (m, n) => m[0] * n[0] + m[1] * n[1] + m[2] * n[2];
      const w = eye.map((e) => -e), len = Math.hypot(w[2], w[0]), u = [-w[2] / len, 0, w[0] / len], up = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const d = [a - v.x - eye[0] * away, b - v.y - eye[1] * away, -eye[2] * away], z = dot(d, w) * FOV, m = dot(d, u) / z, n = dot(d, up) / z, c = Math.cos(v.roll), s = Math.sin(v.roll);
      return [((c * m + s * n) * canvas.height / canvas.width + 1) / 2, (1 - (c * n - s * m)) / 2];
    },
    print(tall, titles = true) { const key = `${tall}:${titles}`; if (shape === key) return; shape = key; if (old) { gl.activeTexture(gl.TEXTURE0); gl.deleteTexture(old); } upload(0, engrave(tall, back, titles), gl.CLAMP_TO_EDGE); old = gl.getParameter(gl.TEXTURE_BINDING_2D); },
    draw(v) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U('size'), canvas.width, canvas.height);
      // the view is given by its middle, its width in staff spaces and how far the eye leans
      const fov = FOV, away = v.wide / 2 / (fov * canvas.width / canvas.height), cp = Math.cos(v.lean);
      gl.uniform3f(U('aim'), v.x, v.y, 0); gl.uniform3f(U('eye'), v.x + Math.sin(v.turn) * cp * away, v.y - Math.sin(v.lean) * away, Math.cos(v.turn) * cp * away);
      gl.uniform1f(U('fov'), fov); gl.uniform1f(U('focus'), away); for (const n of ['roll', 'blur', 'power', 'wet', 'seconds']) gl.uniform1f(U(n), v[n]);
      gl.uniform3f(U('lamp'), ...v.lamp); gl.uniform3f(U('drop'), ...v.drop); gl.uniform1f(U('bare'), v.bare ?? 0); gl.uniform1f(U('dark'), v.dark ?? 0); gl.uniform1fv(U('rubs'), v.rubs ?? new Float32Array(9)); gl.uniform3fv(U('notes'), v.notes); gl.drawArrays(gl.TRIANGLES, 0, 3); film.develop();
    },
  };
}
