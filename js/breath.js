// A frozen window at night. Somebody breathes a small round hole on the glass: behind it stand frozen flowers, the last red there is. The hole freezes over.
// Out of the frost one snow crystal grows. Its side rays close into a beam, its lower ray grows into a post, and it stands where the stone cross of the night graveyard stands.
// Snow settles on the stone. Then the eye backs away: the cross keeps its size while the garden closes in around it, and a storm takes them both. storm.js tells the rest.
// The graveyard is the author's own picture in two layers, cross and branches, so that they move apart in depth. The frost and the crystals are Wilson Bentley's plates of 1907 and 1902.
// breath(canvas) resolves to draw(progress, time, aspect, way). way is the flight from the grave, see storm.js. draw.hold({ ... }) paints any state given by hand, see REST. draw.soften() draws with fewer pixels from now on.
import { mix, smooth as ease } from './math.js';
import { cinema } from './cinema.js';
import { RUN, SNOWFALL, flight } from './storm.js';
const VERT = '#version 300 es\nvoid main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }';
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D cross1, branches, ice, snow, print, dust; uniform vec2 size, look, hole; // look: the point of the picture in the middle of the frame; hole: where the glass is clear
uniform float zoom, open, mist, gone, time, page, drop, seen, night, laid, back, force, run; uniform vec4 at0[6], as0[6]; // each crystal: place, size, turn; how much of a cross it is, light, blur, which picture
// how near the picture is; radius of the clear glass; breath on it; how much of the red is gone; the snow turns into the sheet; the sheet falls away
out vec4 o;
const float WIDE = 2.; const vec2 FOOT = vec2(.5, .87); // shape of the picture; the point that stays in place when the layers move apart
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float value(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return textureLod(dust, (i + f + .5) / 256., 0.).r; }
float cloud(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * value(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .5; } return s * 1.03; }
float lin(float c) { return pow(c, 2.2); }
// the branches stand nearer than the cross
// backing away with a lengthening lens, the cross holds its size and nearer things shrink towards it: d / (d + z), with the branches at z = -.35
vec2 nearer(vec2 uv) { float d = 1. + 2.4 * back; return FOOT + (uv - FOOT) / (1. + max(0., zoom - 1.) * .35) / (.65 * d / (d - .35)) + vec2(sin(time * .21) * .006 * (FOOT.y - uv.y), 0.); }
// past the edges of the photograph the garden is only a guess, so it goes dark
float known(float x) { return mix(1., smoothstep(-.16, .02, x) * smoothstep(1.16, .98, x), step(.001, back)); }
float view(vec2 uv, float blur) {
  float l = max(0., log2(3072. / (size.x / size.y > WIDE ? size.x : size.y * WIDE) / zoom)) + blur, end = mix(1., smoothstep(.0, .2, uv.y), smoothstep(1., .96, zoom)); vec2 b = nearer(uv); // a tall screen sees above the picture, there is only night
  return lin(textureLod(cross1, uv, l).r) * step(0., uv.y) * seen * smoothstep(0., .45, night) + end * known(b.x) * lin(textureLod(branches, b, l + max(0., zoom - 1.) * 1.5 * seen).r) * mix(1., smoothstep(.15, 1., night), seen);
}
// where the flower heads are
float bloom(vec2 uv) { vec2 b = nearer(uv), p = (b - vec2(.667, .335)) / vec2(.052, .085); return zoom < 1. ? 0. : exp(-pow(dot(p, p), 2.)); }
vec3 paper(vec2 uv, vec2 q, float lod, out float ink) { float pulp = cloud(q * vec2(60., 60.)), fibre = value(q * vec2(500., 190.) + pulp * 5.); ink = q.x < 0. || q.x > 1. || q.y > 1. ? 0. : textureLod(print, q, lod).r; return mix(vec3(.60, .555, .555) * (.84 + .20 * pulp + .08 * fibre), vec3(.030, .024, .030), ink * (.88 + .2 * pulp) * smoothstep(.30, .75, page)); }
// one palette for everything: black, the blue of ice at night, white glints, and a single dark red where keep says so
vec3 finish(vec3 c, float keep) {
  float grey = dot(c, vec3(.32, .52, .16)), step1 = smoothstep(0., .75, grey); c = mix(grey * mix(mix(vec3(.40, .76, 2.35), vec3(.70, .90, 1.32), page), vec3(.88, .96, 1.18), step1), grey * vec3(1.9, .07, .10), clamp(keep, 0., 1.));
  float top = max(c.r, max(c.g, c.b)) + 1e-5, curve = 1. - exp(-top * 1.35); c *= mix(curve, curve * curve * (3. - 2. * curve), .35) / top; c = pow(max(c, 0.), vec3(1. / 2.2)) + vec3(.006, .004, .012) * (1. - curve);
  vec2 g = floor(gl_FragCoord.xy / max(1., size.y / 1000.)); float beat = floor(time * 14.), speck = (hash(g + beat * 17.3) + hash(g * 1.7 + beat * 5.1 + 9.) + hash(floor(g / 2.) + beat * 3.7)) / 3. - .5; return c + speck * .12 * (.4 + sqrt(max(curve, 0.)));
}
// one ray of a crystal, laid along x: a real one, or the beam it is pressed into
float ray(vec2 q, float k, float lod, float id) { float a = k * 1.047198; vec2 t = mat2(cos(a), sin(a), -sin(a), cos(a)) * q * .5 + .5; return textureLod(snow, (clamp(t, .004, .996) + vec2(mod(id, 3.), floor(id / 3.))) / vec2(3., 2.), lod).r; }
float crystal(vec2 p, float m, float lod, float id) {
  float s = 0.;
  for (int i = 0; i < 6; i++) {
    float k = float(i), side = k == 0. || k == 3. ? 0. : k < 3. ? 1. : -1., from = k * 1.047198, to = side == 0. ? from : side > 0. ? 1.570796 : 4.712389, a = mix(from, to, m), len = mix(1., k == 3. ? 1. : k == 0. ? .635 : .63, m);
    vec2 q = vec2(p.x * sin(a) - p.y * cos(a), p.x * cos(a) + p.y * sin(a)); float x = q.x / len; if (x < -.10 || x > 1.02) continue;
    float y = q.y * mix(1., 2.7, m), half1 = mix(max(x, 0.) * .5774 + .012, .155, m); if (abs(y) > half1 * 1.12) continue;
    float in1 = smoothstep(half1 * 1.12, half1 * mix(.97, .55, m), abs(y)) * smoothstep(-.10 * m - .002, .004 - .024 * m, x); vec2 t = vec2(max(x, 0.), y);
s = max(s, in1 * ray(t, k, lod, id));
  }
  return s;
}
// The falling snow thickens around the crystal until there is only white; the eye finds its focus, and the white is a newspaper.
vec3 sheet(vec3 c, vec2 place, vec2 screen, float bow) {
  vec2 q = place * (1. + .10 * (1. - page)), g = place * vec2(size.x / size.y, 1.); float cover = smoothstep(0., .75, page * 4.4 - length(g - at0[0].xy) - .7 * cloud(g * 2.2 + vec2(0., -time * .06)));
  vec2 t = vec2(q.x * .985 + .5, (q.y + .5) * size.y / size.x * .72 + .015); if (size.x < size.y) { t = vec2(q.x + .5, (q.y + .5) * size.y / size.x * .72 * .98); if (t.y > .95) t.y -= .46; } // a tall screen needs longer columns
  float ink; vec3 s = paper(q, t, 6.5 * (1. - smoothstep(.30, .95, page)), ink); float dent = cloud(t * 9. + .02) - cloud(t * 9. - .02), light = .055 + .24 * smoothstep(1.35, .1, length(screen - vec2(.36, .30)));
  s *= vec3(1., .74, .66) * light * (1. + dent * 1.4) * mix(.45, 1., page) * (1. + bow * .25 - 1.2 * drop * place.y) * 2.6; return mix(c, s, cover);
}
float needle(vec2 g) { return textureLod(ice, g, 0.).r; }
${SNOWFALL}
// snow on every ledge of the stone, deeper as it falls
float ledges(vec2 uv) { float deep = laid * (.5 + .9 * cloud(uv * 60.)), here = smoothstep(.10, .30, textureLod(cross1, uv, 2.).r), s = 0.; for (int i = 1; i < 5; i++) s = max(s, smoothstep(.12, .34, textureLod(cross1, uv + vec2(0., .0052 * float(i) * deep), 2.).r)); vec2 name = abs(uv - vec2(.5, .278)) - vec2(.092, .036); return clamp(s - here, 0., 1.) * smoothstep(-.004, .004, max(name.x, name.y)) * step(0., uv.y) * smoothstep(.0, .1, laid) * step(uv.y, .92); }
void main() {
  vec2 screen = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size, place = screen - .5; float bow = 0., ratio = size.x / size.y;
  // the falling sheet: it leans away from its top edge, bends and slides down; the point of the sheet under this pixel is found in a few steps
  if (drop > 0.) { float v = place.y, back = 0.; for (int i = 0; i < 9; i++) { float up = .5 - v; back = drop * (.55 * up + 1.5 * up * up * drop) + drop * drop * .9 * (1. + .25 * sin(place.x * 5. + drop * 4.)); v = mix(v, place.y * (1. + back) - drop * drop * 1.75 + .10 * drop * sin(place.x * 3. + 1.), .6); } bow = back; place = vec2(place.x * (1. + back) - drop * drop * .12, v); if (abs(place.x) > .5 + .02 * drop || abs(place.y) > .5) { o = vec4(0.); return; } }
  vec2 fit = ratio > WIDE ? vec2(1., WIDE / ratio) : vec2(ratio / WIDE, 1.), at = look + place * fit / zoom;
  vec2 g = place * vec2(ratio, 1.), pane = g / 1.72 * vec2(1., 1.6) * .94 + .5; // the glass itself hardly moves
  // where the glass is clear: a breath has a soft uneven border, and the needles hold on longest
  float rough = cloud(g * 5. + 2.), fine = cloud(g * 26.), n = needle(pane), d = length((g - hole) * vec2(.86, 1.)) + (rough - .5) * .30 * min(1., open * 2.4) + (fine - .5) * .05;
  float cold = smoothstep(-.13, .10, d - open - (.5 - n) * .13), thick = textureLod(ice, pane, 4.5).r, rim = smoothstep(.16, .0, abs(d - open)) * step(.001, open);
  vec2 px = vec2(1. / 2400., 1. / 1500.) * 1.5, slope = vec2(needle(pane + vec2(px.x, 0.)) - needle(pane - vec2(px.x, 0.)), needle(pane + vec2(0., px.y)) - needle(pane - vec2(0., px.y)));
  float haze = clamp(mist * smoothstep(.95, .15, d / max(.05, open + .25)) * (.75 + .5 * rough), 0., 1.);
  float clear = view(at + slope * .006 * cold, 0.), halo = view(at, 5.), dim = view(at, 5.6), keep = bloom(at) * (1. - gone) * (1. - page), light1 = night * mix(1.5, 1.35, seen);
  // frozen drops catch the light in turn
  vec2 drop1 = floor(at * vec2(1500., 750.)); clear *= 1. + 2.2 * smoothstep(.22, .7, clear) * max(0., sin(time * (.6 + hash(drop1)) + hash(drop1 + 4.) * 40.)) * step(.6, hash(drop1 + 9.));
  clear = (clear * (.42 + .75 * clear) + halo * .13) * light1; dim *= light1;
  float c1 = mix(clear, dim * .8 + .012, haze * .94), moon = mix(.085, .030, seen) * mix(.12, 1., max(night, seen)), frost = dim * (.10 + .5 * n * n) + moon * (.03 + 1.5 * n * n + .10 * thick);
  c1 = mix(c1, frost, cold * (.80 + .20 * smoothstep(.0, .5, n + thick))); c1 += (.03 * mix(.12, 1., night) + dim * .25) * rim * n; keep *= (1. - mix(.72, 1., seen) * cold) * mix(1., smoothstep(.15, .7, night), seen * (1. - gone)); vec3 c = vec3(c1);
  // fresh snow, first on the stone and then over the ground
  if (laid > 0.) {
    float cap = ledges(at), drift = .955 - .10 * laid + .05 * (cloud(vec2(at.x * 5., 1.)) - .5) - .035 * laid * exp(-pow((at.x - .5) / .10, 2.)), ground = smoothstep(drift - .004, drift + .012, at.y) * smoothstep(.1, .7, laid), soft2 = cloud(at * vec2(16., 30.));
    vec3 white = vec3(.20 + .20 * soft2) * light1; c = mix(c, white * 1.25, cap * .95); c = mix(c, white * (.30 + .85 * exp(-max(at.y - drift, 0.) * 16.)) * smoothstep(1.15, .0, abs(at.x - .5) * 1.5), ground * .94);
  }
  // a crystal turns to the light now and then
  vec2 cell = floor(pane * vec2(1200., 750.)); c += step(.9988, hash(cell)) * step(.45, n) * cold * (.5 + .5 * sin(time * (.4 + hash(cell + 3.)) + hash(cell + 8.) * 40.)) * moon * 3.;
  // snow in front of the glass
  if (seen > 0.) {
    for (int i = 0; i < 6; i++) {
      vec4 a = at0[i], b = as0[i]; if (b.y <= 0.) continue; vec2 v = g - a.xy; float R = a.z, l = length(v) / R; c += vec3(.02) * exp(-l * l * 2.2) * b.y * (1. - b.x); if (l > 1.6) continue;
      float h1 = hash(vec2(float(i), 2.)), tilt = i == 0 ? 1. : 1.6 - .5 * h1, ta = h1 * 6.283; vec2 n1 = vec2(cos(ta), sin(ta)), q = v / R; q += n1 * dot(q, n1) * (tilt - 1.); q = mat2(cos(a.w), -sin(a.w), sin(a.w), cos(a.w)) * q;
      // light passes over it slowly; the far side of the crystal stays in the dark
      float side = dot(q, vec2(-.6, -.8)) + (value(q * 1.3 + vec2(time * .05, float(i) * 3.7)) - .5) * 1.5, lit = mix(smoothstep(-1.1, 1.0, side), .7, b.x), soft1 = b.z + (i == 0 ? 1.6 * smoothstep(.2, 1.1, abs(side + .1)) * (1. - b.x) : 0.), h = crystal(q, b.x, soft1, b.w);
      float ice1 = (h * h * .30 + pow(h, 5.) * .55) * (.12 + 1.5 * lit * lit) * b.y; c += ice1; keep *= 1. - clamp(ice1 * 30., 0., 1.);
    }
    // snow in the air, out of focus
    if (gone > 0.) for (int j = 0; j < 3; j++) { float z = 7. + float(j) * 5.; vec2 w = g * z + vec2(sin(time * .2 + float(j)) * .4 + float(j) * 3.3, -time * (.35 + .1 * float(j)) - gone * 3.), i2 = floor(w), f = w - i2 - .5, h = vec2(hash(i2 + float(j) * 17.), hash(i2 + 5.3 + float(j))); float d2 = length(f - (h - .5) * .7), r2 = .05 + .10 * h.x; c += step(h.y, .30) * smoothstep(r2, r2 * .35, d2) * .055 * gone * (1. + 3. * page) / (1. + float(j) * .4); }
  }
  c *= mix(1., smoothstep(1.0, .18, length((screen - .5) * vec2(1.02, 1.05))), .82);
  // the words stand on the left, or below on a tall screen: the glass is darker there
  c *= 1. - .62 * gone * (ratio > 1. ? smoothstep(.50, .10, screen.x) : smoothstep(.50, .80, screen.y));
  if (page > 0.) { c = sheet(c, place, screen, bow); keep *= 1. - smoothstep(0., .5, page); }
  vec3 end = finish(c, keep);
  if (back > 0.) { vec2 s = storm(vec2(g.x, -g.y), force, run, time); end = mix(end, vec3(.055, .075, .125), clamp(s.y * .92, 0., 1.)); end += vec3(.36, .46, .66) * s.x * mix(.35, .62, force) * min(1., back * 12.); }
  o = vec4(end, 1.);
}`;
const REST = { zoom: 1, open: 0, mist: 0, gone: 0, time: 0, page: 0, drop: 0, seen: 0, night: 1, laid: 0, back: 0, force: 0, run: 0, flakes: [] };
// The stone cross that the crystal becomes: middle of its beam, length of its post below the beam, in parts of the picture.
const CROSS = [0.4993, 0.2826, 0.342];
// The others only give depth: where each hangs in halves of the frame, its size and blur.
const HANG = [[-0.86, -0.62, 0.30, 4.2], [0.88, 0.70, 0.36, 4.6], [0.70, -0.80, 0.12, 3.0], [-0.62, 0.74, 0.10, 2.4], [-0.98, 0.12, 0.07, 1.8]];
function snow(p, t, look, zoom, tall) {
  const ratio = canvasRatio, fx = ratio > 2 ? 1 : ratio / 2, fy = ratio > 2 ? 2 / ratio : 1, on = (x, y) => [(x - look[0]) * zoom / fx * ratio, (y - look[1]) * zoom / fy];
  const become = ease(0.590, 0.665, p), leave = ease(0.832, 0.896, p), [x, y] = on(CROSS[0], CROSS[1]), post = CROSS[2] * zoom / fy, m = become * (1 - leave), full = tall ? 0.215 : 0.40;
  // it is ice where the stone stands, and the stone is seen through it
  const end = tall ? [0, -0.17] : [ratio * 0.21, -0.02], turn = 0.26 - 0.5 * ease(0.47, 0.66, p);
  const list = [[mix(x, end[0], leave), mix(y, end[1], leave), leave > 0 ? mix(post, full * 0.92, leave) : mix(full, post, become), (1 - m) * (leave > 0 ? 0.35 * leave + (p - 0.885) * 2 : turn), m, ease(0.470, 0.530, p) * mix(1, 0.85, m) * (1 - 0.94 * ease(0.668, 0.725, p) * (1 - ease(0.785, 0.812, p))), 0, 2]];
  HANG.forEach(([hx, hy, size, blur], i) => {
    const late = ease(0.845, 0.890, p), first = ease(0.480, 0.540, p) * (1 - ease(0.585, 0.640, p)), side = late > 0 ? -1 : 1;
    list.push([hx * side * ratio * 0.5, hy * 0.5 + (p - (late > 0 ? 0.90 : 0.55)) * (0.6 + size), size * (tall ? 0.6 : 1), i + p * 2, 0, 0.55 * Math.max(first, late * (hx * side < -0.3 && !tall ? 0.35 : 1)), blur, i]);
  });
  const near = ease(0.895, 0.960, p); list.forEach((f) => { f[2] *= 1 + 2.2 * near; f[5] *= 1 + 1.2 * near; f[6] += 4 * near; }); // they drift up to the eye and lose their shape
  return list;
}
let canvasRatio = 1.6;
// The story in one line of progress.
function scene(p, time, tall, still, way = 0) {
  const t = still ? 0 : time, later = p > 0.46, small = tall ? 0.20 : 0.235, wide = tall ? 0.70 : 0.74, back = ease(0.625, 0.770, p), dark = ease(0.455, 0.500, p);
  const go = flight(way), leave = mix(1, 0.56, go.back * go.back);
  const zoom = later ? leave * mix(tall ? 0.95 : 1.5, tall ? 0.80 : 1.03, back) : 1.5 * (1 + 0.10 * ease(0, 0.4, p));
  const look = later ? [0.4993, mix(tall ? 0.40 : 0.33, tall ? 0.375 : 0.5, back)] : [tall ? 0.687 : 0.661, 0.174];
  return {
    open: later ? wide * ease(0.468, 0.600, p) : small * ease(0.045, 0.130, p) * (1 + 0.35 * ease(0.13, 0.26, p)) * (1 - 1.25 * ease(0.315, 0.455, p)),
    mist: later ? 0 : ease(0.035, 0.065, p) * (1 - ease(0.095, 0.155, p)) + 0.7 * ease(0.30, 0.40, p),
    night: later ? (0.015 + 0.985 * ease(0.610, 0.740, p)) * (1 - 0.97 * ease(0.785, 0.850, p)) : 1 - 0.90 * ease(0.40, 0.46, p), seen: dark, flakes: later ? snow(p, t, look, zoom, tall) : [],
    gone: ease(0.755, 0.850, p), zoom, look, hole: later ? [0, 0.02] : [tall ? 0.02 : 0.10, 0.10], page: ease(0.906, 0.972, p), drop: ease(0.976, 1.02, p) * 1.25, time: t,
    laid: 0.62 * ease(0.665, 0.785, p) + 0.38 * go.back, back: go.back, force: go.force, run: way * RUN,
  };
}

const picture = async (gl, name, sharp, mirror) => { const im = await createImageBitmap(await (await fetch(new URL(`../media/breath/${name}.webp`, import.meta.url))).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); return upload(gl, im, sharp, mirror); };
function upload(gl, im, sharp, mirror) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); if (!sharp) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, sharp ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, mirror ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); return t; }
// page: a picture of the first newspaper, white ink on black; without it the frost simply stays
export async function breath(canvas, { density = 1.25, still = false, page = null } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return null; const prog = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); } gl.linkProgram(prog); gl.useProgram(prog);
  const names = {}, count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < count; i++) { const u = gl.getActiveUniform(prog, i); names[u.name] = gl.getUniformLocation(prog, u.name); }
  const tex = await Promise.all([picture(gl, 'cross', false), picture(gl, 'branches', false, true), picture(gl, 'ice', false, true), picture(gl, 'snow', false)]); tex.push(upload(gl, page ?? new ImageData(1, 1), false));
  { const n = 256, d = new Uint8Array(n * n); let k = 7; for (let i = 0; i < d.length; i++) { k = Math.imul(k ^ (k >>> 15), 0x2c1b3c6d) + 0x6D2B79F5 | 0; d[i] = (k ^ (k >>> 13)) >>> 24; } const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, d); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR); tex.push(t); }
  ['cross1', 'branches', 'ice', 'snow', 'print', 'dust'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.uniform1i(names[n], i); }); gl.bindVertexArray(gl.createVertexArray());
  const film = cinema(gl, 'fog');
  const hold = (state) => { const { look = [0.5, 0.5], hole = [0, 0], flakes = [], ...rest } = { ...REST, ...state }, k = Math.min(devicePixelRatio || 1, density), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } gl.viewport(0, 0, w, h); gl.uniform2f(names.size, w, h); gl.uniform2f(names.look, ...look); gl.uniform2f(names.hole, ...hole); if (rest.seen > 0) { const a = new Float32Array(24), b = new Float32Array(24); flakes.forEach((f, i) => { a.set(f.slice(0, 4), i * 4); b.set(f.slice(4), i * 4); }); gl.uniform4fv(names['at0[0]'], a); gl.uniform4fv(names['as0[0]'], b); } for (const [n, v] of Object.entries(rest)) gl.uniform1f(names[n], v); gl.drawArrays(gl.TRIANGLES, 0, 3); film.develop(); };
  return Object.assign((progress, time = 0, aspect = canvas.clientWidth / canvas.clientHeight, way = 0) => { canvasRatio = aspect; hold(scene(Math.max(0, Math.min(1.02, progress)), time, aspect < 0.92, still, way)); }, { hold, soften: () => { density = Math.max(0.75, Math.min(devicePixelRatio || 1, density) * 0.8); } });
}
