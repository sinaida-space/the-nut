import { clamp, mix, smooth } from './math.js';
import { drawingClock } from './frames.js';
// One lens hangs in the scene. Under its glass there are threads of light; the eye goes through it into five rooms that a pencil of light draws in the dark.
const $ = (s, from = document) => from.querySelector(s), $$ = (s, from = document) => [...from.querySelectorAll(s)];
import './return.js';
import { pencil as pencilSound } from './pencil.js';
import { volumeControl } from './volume.js';
import { cinema } from './cinema.js';
import { quiet } from './power.js';



// the model is 36 units wide and 9.6 high; the middle of each room, and the clock in the third one
// screens of scroll in which a room is drawn
const PAGES = 0.95;
const ROOM = [0, 1, 2, 3, 4].map((i) => 18 + (i - 2) * 7.0993), MID = 4.8, CLOCK = [19.768, 3.191];
// the flames of every room and their strength
const FLAMES = [[[4.88, 3.73, 1], [6.23, 4.59, 0.6]], [[8.67, 3.36, 0.22], [9.45, 2.91, 0.22], [10.23, 2.46, 0.22], [11.57, 2.46, 0.22], [12.35, 2.91, 0.22], [13.13, 3.36, 0.22]], [[18.14, 3.93, 1], [16.11, 4.86, 0.6]], [[25.2, 6.27, 1], [26.58, 3.25, 0.6]], [[33.47, 4.9, 1], [31.05, 4.4, 0.6]]];
// what the eye passes when it comes close, from the middle of the room: [across, down]
const WALKS = [[[-1.7, -1.5], [0.7, -0.5], [1.4, 0.6]], [[-1.0, -0.9], [0, -0.3], [0.8, 0.5]], [[-1.4, -0.4], [1.75, -1.5], [0.2, 0.9]], [[-1.6, -1.2], [-0.1, 0.3], [1.5, -0.6]], [[-1.0, -1.1], [0.2, -0.1], [0.9, 0.3]]];

const VERT = `#version 300 es
uniform vec4 box, tex; uniform vec2 size, spin; out vec2 uv, at;
void main() { uv = vec2[4](vec2(0), vec2(1, 0), vec2(0, 1), vec2(1))[gl_VertexID]; at = mix(tex.xy, tex.zw, uv); vec2 q = box.xy + uv * box.zw, c = spin.x == 0. ? vec2(0) : vec2(size.x * 0. + spin.y, 0); float s = sin(spin.x), k = cos(spin.x); q -= c; q = vec2(q.x * k - q.y * s, q.x * s + q.y * k) + c; q /= size; gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., 0., 1.); }`;
const COMMON = `#version 300 es
precision highp float; precision highp int;
in vec2 uv, at; out vec4 o; uniform vec2 size; uniform float time, dpr;
float hash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n) * (1. / 4294967295.); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 19.) * .17; }
vec3 grain(vec3 col) { vec2 seed = mod(floor(time * 24.), 4096.) * vec2(37., 113.); float g = hash(gl_FragCoord.xy + seed) + .52 * hash(gl_FragCoord.xy * .61 - seed + 71.) - .76, l = clamp(dot(col, vec3(.21, .72, .07)), 0., 1.); return col + g * (.009 + .10 * l * (1. - l)); }`;

const SCENE = `${COMMON}
uniform sampler2D near, threads, air, glowing;
uniform vec4 nearAt; uniform float zoom, through, inside, flame; uniform vec4 text;
uniform vec4 lens;       // centre, half width and half height in pixels
uniform vec3 eye;        // where the eye looks in the model, and how many units stand on the screen
uniform vec2 eyeAt;      // the place on the screen that it looks at
uniform float lamps[5], dim, haze; uniform vec4 star; uniform vec3 fires[8];
uniform vec2 glide;

vec3 picture(vec2 p) {
  vec2 t = vec2(textureSize(near, 0)); float k = zoom * max(size.x / t.x, size.y / t.y), away = length((p - nearAt.zw * size) / size.y);
  vec2 q = clamp((p - nearAt.zw * size) / (t * k) + nearAt.xy, .002, .998); float s = 1.1 + 1.6 * smoothstep(.25, .8, away) + 3. * through;
  vec3 c = mix(textureLod(near, q, s).rgb, textureLod(near, q, 4.).rgb, .30); float l = dot(c, vec3(.3, .6, .1));
  c = mix(vec3(l), c, .72) * vec3(1., .93, 1.05) + vec3(.020, .012, .026);
  vec2 w = max(abs(p - text.xy - text.zw * .5) - text.zw * .5, 0.); c *= 1. - .46 * exp(-dot(w, w) / (size.y * size.y * .012));
  return c * (1. - .35 * smoothstep(.2, 1.1, length((p / size - vec2(.6, .45)) * vec2(1., .9))));
}
const vec3 HAZE = vec3(1., .90, .96);
// the light that hangs in a room: real shadows of real things, taken almost without colour
vec3 hanging(vec2 p) {
  vec2 u = eye.xy + (p - eyeAt * size) / size.y * eye.z, q = u / vec2(36., 9.6); vec2 in_ = smoothstep(vec2(0.), vec2(.04, .12), q) * smoothstep(vec2(0.), vec2(.04, .12), 1. - q);
  float r = (u.x - 18.) / 7.0993 + 2.; int i = int(clamp(floor(r), 0., 4.)), j = min(4, i + 1); float on = mix(lamps[i], lamps[j], smoothstep(.40, .60, fract(clamp(r, 0., 3.999))));
  vec3 a = mix(textureLod(air, q, 1.2).rgb, textureLod(air, q, 3.2).rgb, .45); a = max(a * a - .0035, 0.) * 1.15; float dx = u.x - 18. - (float(int(clamp(floor(r + .5), 0., 4.))) - 2.) * 7.0993; a *= mix(1., .06, smoothstep(-.25, .15, u.y - 7.45 + abs(dx) * .55)) * smoothstep(-.5, .9, u.y - .95 - abs(dx) * .55); float l = dot(a, vec3(.3, .55, .15));
  return mix(vec3(l), a, .42) * HAZE * on * haze * in_.x * in_.y * (1. + .06 * flame) * (.8 + .4 * fbm(u * .9 + vec2(time * .05, 0.)));
}
// a star so bright that the air around it shows the way of its rays
vec3 beams(vec2 p) {
  vec2 d = (p - star.xy) / size.y; float r = length(d), a = atan(d.x, d.y), n = 0.; n += pow(noise(vec2(a * 9. + 40., time * .05)), 2.) * .6 + pow(noise(vec2(a * 23. + 9., time * .08 + 5.)), 3.) * .7;
  float down = smoothstep(-.1, .5, d.y); return HAZE * star.z * (n * (.02 + .05 * down) / (1. + r * r * 9.) * smoothstep(.0, .12, r) + .0085 / (r * r + .0032) * (.75 + .5 * noise(vec2(a * 5., time * .2))) + .045 / (1. + 10. * r));
}
vec3 flames(vec2 p) {
  float s = 0.; for (int i = 0; i < 8; i++) { if (fires[i].z < .001) break; vec2 d = (p - fires[i].xy) / size.y; float r = length(d), a = atan(d.x, d.y), k = 1. + .07 * sin(time * (5. + float(i)) + float(i) * 2.);
    float n = pow(noise(vec2(a * 7. + float(i) * 13., time * .12)), 3.) + pow(noise(vec2(a * 19. + float(i) * 31., time * .17)), 4.); s += fires[i].z * k * (.0011 / (r * r + .0009) + .030 / (1. + 30. * r) + n * .055 / (1. + r * r * 60.) * smoothstep(0., .05, r)); }
  return s * vec3(1., .88, .91);
}
vec3 lines(vec2 p) {
  vec2 q = vec2(p.x / size.x, 1. - p.y / size.y), away = q - .5; vec3 c;
  // the colours part only far from the middle, by a pixel or so
  float part_ = dot(away, away) * 3.2 * min(1., size.x / 1100.) / size.x; vec2 d = normalize(away + 1e-5) * part_ * 1.6;
  c = vec3(texture(threads, q + d).r, texture(threads, q - d * .6).g, texture(threads, q + d * .8).b);
  return c * 1.25 + texture(glowing, q).rgb * .42;
}
vec3 around(vec2 p) { return hanging(p) + beams(p) + flames(p); }
vec3 seen(vec3 c) { c *= 1. - dim; c = pow(1. - exp(-c * 1.35), vec3(.80)); return max(c, vec3(.0135, .0105, .0165)); }
// a window as a bulging glass shows it, cut into panes
float panes(vec2 d, vec2 at_, float s) {
  vec2 q = d - at_; float k = 1. + .55 * dot(d, d); q = mat2(.80, .60, -.60, .80) * q / s * k; q.x += .22 * q.y * q.y * .5;
  float spring = -.55, w = .62, box = max(abs(q.x) - w, q.y - 1.15), crown = length(vec2(abs(q.x) + .55, q.y - spring)) - (w + .55), shape = q.y < spring ? crown : box;
  float bars = min(abs(q.x), abs(fract((q.y + .55) / .56 + .5) - .5) * .56), blur = .05;
  return smoothstep(blur, -blur, shape) * smoothstep(.02, .08, bars) * (.55 + .45 * noise(q * 1.6 + 3.)) * smoothstep(1.02, .86, length(d));
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
  if (inside > .5) { o = vec4(grain(seen(lines(p) + around(p))), 1.); return; }
  vec2 d = (p - lens.xy) / lens.zw; float r = length(d), px = 1.5 / lens.w; vec3 col = vec3(0.);
  if (r > 1. - px * 2.) {
    col = picture(p);
    // the ring keeps the light off the picture; the glass gathers it into one bright curve
    vec2 s = (p - lens.xy - lens.w * vec2(.16, .20)) / lens.zw; float ring = abs(length(s) - 1.09);
    col *= 1. - .62 * smoothstep(.30, .02, ring) * (1. - through); col *= 1. - .30 * exp(-max(length(s) - 1.1, 0.) * 2.4);
    vec2 h = (p - lens.xy - lens.w * vec2(.40, .52)) / lens.w; float c1 = length(h), arc = exp(-pow((c1 - .92 - .10 * h.x) / .045, 2.)) * smoothstep(.15, 1., dot(normalize(h + 1e-4), normalize(vec2(.62, .78))));
    col += vec3(1., .66, .58) * (arc * .34 + .09 * exp(-pow((c1 - .6) / .35, 2.)) * smoothstep(0., 1., dot(normalize(h + 1e-4), vec2(.62, .78)))) * (1. - through);
  }
  if (r < 1.) {
    // thick glass: calm in the middle, hurried at the rim, where the colours part
    float bend = 1. - through, z = r * r; vec3 c; vec2 mid;
    for (int i = 0; i < 3; i++) { float k = 1. + bend * ((.34 + float(i - 1) * .022) * z * z + .55 * pow(r, 14.)) - .0; vec2 q = lens.xy + d * lens.zw * k; c[i] = lines(q)[i]; if (i == 1) mid = q; }
    c = seen(c + around(mid));
    float rim = smoothstep(.72, 1., r); c *= 1. - bend * (.62 * rim * rim + .10);
    c += bend * vec3(1., .78, .74) * .16 * smoothstep(.06, .0, abs(r - .965)) * (.4 + .6 * smoothstep(-.2, 1., dot(d, vec2(.6, .75))));
    // breath, dust and one long scratch, seen only near the light
    float dust = smoothstep(.80, .86, noise(d * 70. + 9.)) * smoothstep(.45, .9, noise(d * 5.)); c += bend * dust * .05;
    c += bend * vec3(.62, .70, 1.) * .055 * smoothstep(.35, .75, fbm(d * 2.4 + 3.)) * smoothstep(1., .2, length(d - vec2(-.35, -.4)));
    // the room on this side stands in the glass: a pointed window, and small candles bent along the rim
    c += bend * bend * bend * (vec3(.62, .74, 1.) * (panes(d * 1. + glide * .10, vec2(-.46, -.50), .20) * .34 + panes(-d + glide * .06, vec2(-.52, -.54), .11) * .12));
    for (int i = 0; i < 5; i++) { float a = .55 + float(i) * .17 + glide.x * .12; vec2 f = d - vec2(cos(a), sin(a)) * (.80 + glide.y * .02); f *= 1. + .3 * float(i % 2); float s = f.x * f.x * 5200. + f.y * f.y * (f.y < 0. ? 700. : 3400.); c += bend * vec3(1., .66, .46) * (exp(-s) * .85 + exp(-dot(f, f) * 260.) * .10) * (1. + .2 * flame); }
    col = mix(col, c, smoothstep(1., 1. - px * 2., r));
  }
  o = vec4(grain(col), 1.);
}`;
const RING = `${COMMON}
uniform sampler2D a, b; uniform float blend, strength; uniform vec2 veil;
// where text stands above the lens, the chain comes out of the dark below it
void main() { vec4 c = mix(texture(a, at), texture(b, at), blend) * strength * mix(1., smoothstep(veil.x, veil.x + 70., size.y - gl_FragCoord.y / dpr), veil.y); o = c.a > .001 ? vec4(grain(c.rgb / c.a) * c.a, c.a) : vec4(0.); }`;

// a thread: sixteen points in space, lit by the candles of its room; it can become another thread
const THREAD = `#version 300 es
precision highp float; precision highp int; precision highp isampler2D;
layout(location = 0) in vec4 one; layout(location = 1) in vec4 two; // number, first moment, last moment, marks
uniform isampler2D points; uniform vec2 size; uniform vec3 eye; uniform vec2 eyeAt, turn; uniform vec4 pivot; uniform float time, dpr, scale, soft, spread, still, gain;
uniform float done[5], lit[5], starts[5]; uniform float weave, back, press; uniform vec3 star3; uniform int mode;
out vec3 v; out float light, wide, round_;
float h1(float n) { return fract(sin(n * 78.233 + 1.7) * 43758.5453); }
vec4 at(int id, int k) { ivec4 q = texelFetch(points, ivec2((id % 128) * 16 + k, id / 128), 0); return vec4(vec3(q.xyz) / 1000., float(q.w) / 8000.); }
vec3 air(vec3 p, float t) { return vec3(sin(p.y * 1.1 + t * .7 + p.z) + .5 * sin(p.y * 2.7 - t), cos(p.x * .9 + t * .5) + .5 * sin(p.x * 2.3 + t * .8), sin(p.x + p.y + t * .6)); }
float seed, go;
vec4 place(int k) {
  vec4 a = at(int(one.x), k);
  if (mode == 1) { vec4 b = at(int(two.x), k); float e = go * go * (3. - 2. * go), up = sin(3.14159 * go); a = mix(a, b, e);
    // on the way the threads circle the star and stretch
    vec2 d = a.xy - star3.xy; float w = up * (1.5 / (1. + .22 * length(d))) * (h1(seed + 3.) - .35) * 1.7; d = mat2(cos(w), -sin(w), sin(w), cos(w)) * d * (1. + .5 * up * (h1(seed) - .3)); a.xy = star3.xy + d; a.z += up * (h1(seed + 9.) - .5) * 5.; a.xyz += air(a.xyz * .6 + seed, time * .5) * up * .30; }
  // threads that have not found their place yet float before the eye
  if (spread > 0.) { float g = clamp(spread * 1.5 - .5 * h1(seed + 5.), 0., 1.); vec3 o = vec3(h1(seed + 1.) - .5, h1(seed + 2.) - .5, h1(seed + 4.) - .2) * vec3(9., 7., 22.); a.xyz += (o + air(a.xyz * .7 + seed, time * .3) * .8) * g * g; }
  a.xyz += air(a.xyz * 2.3 + seed * .1, time * .9) * .0045 * still; return a;
}
vec3 flat_(vec3 p) { vec3 q = p - pivot.xyz; float c = cos(turn.x), s = sin(turn.x); q.xz = vec2(q.x * c + q.z * s, q.z * c - q.x * s); c = cos(turn.y); s = sin(turn.y); q.yz = vec2(q.y * c - q.z * s, q.z * c + q.y * s); q += pivot.xyz;
  float near_ = mix(1., 26. / max(3., 26. - q.z), pivot.w); vec2 m = vec2(18. + q.x, 4.8 - q.y); return vec3(((m - eye.xy) * near_ / eye.z * size.y + eyeAt * size) * scale, q.z); }
void main() {
  int k = gl_VertexID / 2; float side = float(gl_VertexID % 2) * 2. - 1.; seed = one.x; int marks = int(one.w);
  go = clamp((weave * 1.55 - .55 * h1(seed * 1.7)) , 0., 1.); if ((marks & 32) != 0) go = clamp(weave * 2.4 - 1.35, 0., 1.);
  vec4 p = place(k); vec3 s = flat_(p.xyz), a = flat_(place(max(0, k - 1)).xyz), b = flat_(place(min(15, k + 1)).xyz);
  vec2 d = b.xy - a.xy; float l = length(d); d = l > 1e-3 ? d / l : vec2(0, 1); float f = float(k) / 15., lamp = 0., t = -1.;
  if (mode == 0) { int r = 0; for (int i = 1; i < 5; i++) if (one.x >= starts[i]) r = i; lamp = lit[r]; float when = mix(one.y, one.z, f) / 60000., go_ = done[r] * 1.02 - when; lamp *= smoothstep(0., .004, go_); t = go_; lamp *= 1. + (1.5 + 9. * press) * exp(-max(go_, 0.) * 70.) * step(done[r], .998); }
  else { bool own = (marks & 64) != 0, other = (marks & 128) != 0; lamp = mix(own ? 1. : 0., other ? 1. : 0., smoothstep(.0, .8, go)) * mix(lit[2], lit[3], back); lamp *= 1. + .5 * sin(3.14159 * go); }
  // the hand presses unevenly, and lifts at the ends
  float ends = ((marks & 1) != 0 ? 1. : smoothstep(0., .10, f)) * ((marks & 2) != 0 ? 1. : smoothstep(1., .86, f)), hard = .55 + .75 * h1(seed * 3.1); bool knot = (marks & 4) != 0; if (knot) { ends = 1.; hard = .7 + 1.5 * h1(seed * 5.3) * h1(seed * 7.7); }
  light = p.w * lamp * gain * (knot ? 1.6 * (1. + .8 * still * sin(time * (1. + 2. * h1(seed)) + seed)) : ends * (.45 + .9 * h1(seed * 2.3)) * (.75 + .5 * sin(f * 9. + seed)));
  float unit = size.y / eye.z / 100., core = (knot ? 1.5 : .50 + .55 * min(1.6, p.w)) * hard * mix(.8, 1.35, clamp(unit, 0., 1.6) / 1.6) * dpr;
  float blur_ = (soft * 1.6 + pivot.w * abs(s.z) * .13 + spread * 3. * h1(seed + 8.)) * dpr; float w = core + blur_; light *= min(1., core / .7) * core / w; core = max(w, .55); wide = core + 1.1;
  round_ = knot ? 1. : 0.; v = vec3(side * wide, core, knot ? (f * 2. - 1.) * wide : f * 40. + seed); vec2 q = s.xy + vec2(-d.y, d.x) * side * wide + (knot ? d * (f * 2. - 1.) * wide : vec2(0.)); q /= size * scale; gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., 0., 1.);
}`;
const THREADF = `#version 300 es
precision highp float; in vec3 v; in float light, wide, round_; out vec4 o; uniform float warm;
void main() { float away = round_ > .5 ? length(v.xz) : abs(v.x), x = away / max(v.y, .01), a = exp(-x * x * 2.2) * smoothstep(wide, wide - .6, away); if (round_ < .5) a *= .72 + .28 * sin(v.z * 1.7) * sin(v.z * .63 + 1.); float l = light * a; o = vec4(l * mix(vec3(.93, .95, 1.), vec3(1., .90, .91), clamp(l * warm, 0., 1.)), 1.); }`;
// light that spreads: every step is half the size of the one before
const SPREAD = `#version 300 es
precision highp float; in vec2 uv, at; out vec4 o; uniform sampler2D from; uniform vec2 px; uniform float up, cut;
void main() { vec2 q = vec2(uv.x, 1. - uv.y); vec3 c = vec3(0.); if (up == 0.) { for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(from, q + vec2(i, j) * px).rgb * float((2 - abs(i)) * (2 - abs(j))) / 16.; if (cut > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(cut * .2, cut * 2., l) * .9 + .1; c = min(c, vec3(6.)); } }
  else { for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(from, q + vec2(i, j) * px).rgb * float((2 - abs(i)) * (2 - abs(j))) / 16.; c *= up; } o = vec4(c, 1.); }`;

const canvas = $('#view'), root = document.documentElement;
const story = $('#story'), page = $('#lens-reading'), shut = $('.shut', story), deep = $('.deep'), mark = $('.glass'), words = $('.words');
const linked = page.contains(document.getElementById(location.hash.slice(1)));
const gl = !quiet.matches && !linked && story.showModal ? canvas.getContext('webgl2', { alpha: false, antialias: false }) : null;
let film;
const RINGS = 17, rings = [], state = { open: 0, to: 0, raw: 0, hand: [0.5, 0.5], look: [0, 0], swing: 0, speed: 0, hold: false, done: [0.5, 0, 0, 0, 0] };
let pages = [];
let scene, ring, thread, spread, near, model, blank, last = 0, asleep = true, sharp = 1, pace = 0.016, eased = 0, cues = [];

const scratch = pencilSound(), voice = volumeControl(scratch);

function program(fs, vs = VERT) {
  const p = gl.createProgram();
  for (const [kind, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; at[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
  return { p, at };
}
function texture(image, alpha = false, mips = true) {
  const t = gl.createTexture(), f = alpha ? gl.RGBA : gl.RGB; gl.bindTexture(gl.TEXTURE_2D, t);
  if (image) gl.texImage2D(gl.TEXTURE_2D, 0, f, f, gl.UNSIGNED_BYTE, image); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  if (mips && image) gl.generateMipmap(gl.TEXTURE_2D); image?.close?.();
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips && image ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
  return t;
}
// the file of threads: how many, where every room starts, the points, the moments, and who becomes whom at midnight
function threads(data) {
  const head = new Uint32Array(data, 0, 9), n = head[0], pairs = head[1], start = [...head.subarray(2)], points = new Int16Array(data, 36, n * 64), meta = new Uint16Array(data, 36 + n * 128, n * 4), pair = new Uint16Array(data, 36 + n * 136, pairs * 4);
  const rows = Math.ceil(n / 128), all = new Int16Array(rows * 128 * 64); all.set(points); const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16I, 2048, rows, 0, gl.RGBA_INTEGER, gl.SHORT, all); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  const list = (count, fill) => { const a = new Float32Array(count * 5); for (let i = 0; i < count; i++) a.set(fill(i), i * 5); const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); [[0, 4, 0], [1, 1, 16]].forEach(([at, size, from]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 20, from); gl.vertexAttribDivisor(at, 1); }); gl.bindVertexArray(null); return { vao, count }; };
  const turn = (side, bit) => list(pairs, (i) => { const [a, tree, b, first] = pair.subarray(i * 4, i * 4 + 4), id = side ? b : a, m = meta[id * 4 + 3], w = meta[tree * 4 + 3]; return [id, 0, 0, (m & w & 7) | (w & 8 ? 32 : 0) | (first & bit ? 64 : 0) | (first & 2 ? 128 : 0), tree]; });
  return { tex, start, rooms: list(start[5], (i) => [i, meta[i * 4], meta[i * 4 + 1], meta[i * 4 + 3] & 7, 0]), rise: turn(0, 1), fall: turn(1, 4) };
}
// places to draw light in: one as large as the screen, then smaller and smaller ones for the glow
let glass = [];
function surfaces(w, h) {
  if (glass[0]?.w === w && glass[0].h === h) return; glass.forEach((g) => { gl.deleteTexture(g.tex); gl.deleteFramebuffer(g.to); }); glass = [];
  for (let i = 0; i < 8; i++) { const g = { w: Math.max(2, i ? Math.ceil(w / 2 ** i) : w), h: Math.max(2, i ? Math.ceil(h / 2 ** i) : h), tex: gl.createTexture(), to: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, g.tex); if (deepLight) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, g.w, g.h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, g.w, g.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, g.to); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g.tex, 0); glass.push(g); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
const deepLight = gl?.getExtension('EXT_color_buffer_float') ?? gl?.getExtension('EXT_color_buffer_half_float');
const bitmap = async (url, alpha) => createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: alpha ? 'premultiply' : 'none', colorSpaceConversion: 'none' });
const phone = () => innerWidth < 760;
const wake = () => { if (scene && model && asleep) { asleep = false; last = performance.now(); requestAnimationFrame(tick); } };

// ---------- the way through the rooms: every part of the page names a view, the scroll goes from one to the next
const view = (x, y, tall, at, more) => ({ x, y, tall, ax: at[0], ay: at[1], dim: 0, soft: 0, night: 0, star: 0, yaw: 0, pitch: 0, far: 0, still: 1, lamps: [0, 0, 0, 0, 0], ...more });
// night goes from 0 to 2: the third room rises into the tree, the tree falls into the fourth room
const only = (i, v = 1) => [0, 1, 2, 3, 4].map((k) => (k === i ? v : 0.10));
function measure() {
  cues = []; pages = []; const H = innerHeight, small = phone(), up = page.scrollTop, box = (el) => { const r = el.getBoundingClientRect(); return [r.top + up, r.height]; };
  const whole = small ? 5.9 * H / innerWidth : Math.max(6.9, 9.4 * H / innerWidth), at = small ? [0.5, 0.40] : [0.66, 0.53];
  $$('section', page).forEach((s) => {
    const [top, high] = box(s), i = +(s.dataset.room ?? -1), x = ROOM[i], kind = s.classList[0], cue = (y, v) => cues.push([y, v]);
    const night = i > 2 ? 2 : 0;
    if (kind === 'view') {
      if (i === 0) cue(0, view(x, MID, whole, at, { lamps: only(0) }));
      else if (i === 3) { cue(top - H * 0.05, view(x, MID, whole * 1.1, at, { lamps: only(i), night, yaw: -0.10 })); cue(top + H * 1.0, view(x, MID, whole, at, { lamps: only(i), night })); }
      else { cue(top - H * 0.15, view(x - 1.2, MID, whole * 1.10, at, { lamps: only(i), night, yaw: -0.30, pitch: 0.05 })); cue(top + H * 1.05, view(x, MID, whole, at, { lamps: only(i), night })); }
      pages[i] = i === 0 ? -1e9 : i === 3 ? top - H * 2.9 : top - H * 0.05;
      cue(top + high - H * 1.05, view(x, MID, whole * 0.95, at, { lamps: only(i), night, yaw: 0.07 }));
    } else if (kind === 'read' && i >= 0) {
      const rest = view(x, MID, small ? whole : 11, small ? at : [0.80, 0.52], { lamps: only(i, 0.8), night, dim: small ? 0.86 : 0.50, soft: 0.9, still: 0, yaw: 0.10 }); cue(top - H * 0.35, rest); cue(top + high - H * 0.75, rest);
    } else if (kind === 'strip') {
      const w = WALKS[i], end = high - H, close = small ? 4.6 : 3.9; w.forEach(([dx, dy], k) => cue(top + end * (0.06 + 0.88 * k / (w.length - 1)), view(x + dx, MID + dy, close, [0.5, small ? 0.36 : 0.40], { lamps: only(i, 1.15), night, dim: 0.10, far: 0.35, yaw: 0.16 - 0.16 * k })));
    } else if (kind === 'turn' && high > H) {
      // the hands of the clock meet, the room comes loose around them and grows into the tree; then its star falls into the next room
      const c = [0.5, 0.5], a = view(CLOCK[0], CLOCK[1], 2.7, c, { lamps: only(2), star: 0.10 }), tree = small ? 21 : 17.2, up = view(CLOCK[0], CLOCK[1] + 5.6 + (small ? 1 : 0), tree, c, { lamps: [0, 0, 1, 1, 0], night: 1, star: 1, far: 0.9 }), b = view(ROOM[3], MID, whole * 1.1, at, { lamps: only(3), night: 2, yaw: -0.10 });
      cue(top - H * 0.05, a); cue(top + H * 0.15, a); cue(top + H * 1.35, up); cue(top + H * 2.0, { ...up, tall: tree * 0.95, yaw: 0.35 }); cue(top + high - H * 0.55, b);
    } else if (kind === 'whole') {
      const far = view(18, MID, small ? 18 : Math.max(12, 37 * H / innerWidth), [0.5, small ? 0.40 : 0.42], { lamps: [1, 1, 1, 1, 1], night: 2, still: 0.4 }); cue(top + H * 0.55, far); cue(top + high - H, far);
    } else if (s.classList.contains('last')) cue(top + H * 0.1, view(18, MID, 40 * H / innerWidth, [0.5, 0.4], { lamps: [0.6, 0.6, 0.6, 0.6, 0.6], night: 2, still: 0, dim: 0.82, soft: 0.9 }));
    const track = $('ul', s); if (kind === 'strip' && !quiet.matches) s.style.setProperty('--long', Math.max(0, track.scrollWidth - innerWidth) + 'px');
  });
  cues.sort((a, b) => a[0] - b[0]);
}
function where(y) {
  if (!cues.length) return view(ROOM[0], MID, 9, [0.6, 0.5], { lamps: only(0) });
  let i = cues.findIndex((c) => c[0] > y); if (i === 0) return cues[0][1]; if (i < 0) return cues.at(-1)[1];
  const [a, A] = cues[i - 1], [b, B] = cues[i], t = quiet.matches ? Math.round((y - a) / (b - a)) : smooth(0, 1, (y - a) / (b - a)), out = {};
  for (const k in A) out[k] = Array.isArray(A[k]) ? A[k].map((v, j) => mix(v, B[k][j], t)) : k === 'tall' ? A[k] * (B[k] / A[k]) ** t : mix(A[k], B[k], t);
  return out;
}
// titles come from the side, the quotations walk past
function pose() {
  if (quiet.matches) return; const H = innerHeight;
  for (const s of page.children) {
    const r = s.getBoundingClientRect(); if (r.bottom < -H || r.top > 2 * H) continue; const y = -r.top, high = r.height - H;
    if (s.className === 'view') { const come = s.dataset.room === '0' ? 1 : (s.dataset.room === '3' ? smooth(0.7, 1, y / H) : smooth(1.14, 1.40, y / H)), go = smooth(high - 0.30 * H, high + 0.05 * H, y); s.style.setProperty('--slide', ((1 - come) * 26 - go * 8).toFixed(2) + 'vw'); s.style.setProperty('--seen', (come * (1 - go)).toFixed(3)); }
    else if (s.className === 'strip') s.style.setProperty('--way', clamp(y, 0, high).toFixed(1));
    else if (s.className === 'whole') s.style.setProperty('--seen', smooth(0.5, 0.85, y / H).toFixed(3));
  }
}

// a room is drawn once: the scroll says how far, the hand has its own speed, and what is drawn stays
function sketch(dt) {
  if (quiet.matches) { state.done.fill(1); return; } let quick = 0;
  for (let i = 0; i < 5; i++) { const want = state.open < 0.02 ? 0 : i === 0 ? mix(0.5, 1, smooth(0.05, 0.95, state.open)) : state.open < 1 ? 0 : clamp((page.scrollTop - pages[i]) / (innerHeight * PAGES)), step = Math.min(Math.max(0, want - state.done[i]), i === 3 ? 1 : dt * 0.42); state.done[i] += step; if (step > quick && i !== 3) { quick = step; state.stage = state.done[i]; } }
  state.press = mix(state.press ?? 0.35, scratch.press(), 0.4); scratch.hand(dt < 1 ? quick / Math.max(dt, 0.001) : 0, state.stage, dt);
}

function draw(now) {
  if (!scene || !model) return;
  const dpr = Math.min(devicePixelRatio || 1, phone() ? 2 : 1.5) * sharp, W = innerWidth, H = innerHeight, w = Math.round(W * dpr), h = Math.round(H * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h); gl.disable(gl.BLEND);
  const t = quiet.matches ? 3 : now / 1000, e = state.open, r = mark.getBoundingClientRect(), R0 = r.width / 2, u = scene.at;
  const flame = quiet.matches ? 0 : Math.sin(t * 7.3) * 0.4 + Math.sin(t * 12.1 + 1) * 0.3 + Math.sin(t * 2.2) * 0.3;
  const grow = Math.exp(Math.log(Math.hypot(W, H) / R0 * 1.02) * smooth(0, 0.86, e) * 1.0), R = R0 * grow, to = smooth(0, 0.7, e);
  const cx = mix(r.left + R0, W / 2, to), cy = mix(r.top + R0, H / 2, to), angle = state.swing * (1 - to), yaw = clamp(state.look[0] * 0.75 + state.swing * 5, -1, 1) * (1 - to);
  const lx = cx - Math.sin(angle) * cy, ly = Math.cos(angle) * cy, half = Math.cos(yaw * 20 * Math.PI / 180);
  const say = words.getBoundingClientRect(), v = { ...where(page.scrollTop) }; let loose = 0;
  // under the glass the threads of the first room; on the way in they fly past the eye and find their places
  if (e < 1) {
    const k = smooth(0.10, 0.92, e), small = 7.4 * H / (2 * R0); v.x = mix(ROOM[0] + state.look[0] * 0.55, v.x, k); v.y = mix(MID - 0.3 + state.look[1] * 0.4, v.y, k); v.tall = small * (v.tall / small) ** k; v.ax = mix(lx / W, v.ax, k); v.ay = mix(ly / H, v.ay, k); v.far = Math.max(v.far, 1 - smooth(0.6, 1, e)); v.yaw += (1 - k) * 0.35;
    loose = (0.36 + 0.5 * smooth(0, 0.35, e)) * (1 - smooth(0.35, 1, e));
  }
  const reach = v.lamps.map((l, i) => l * smooth(0.05, 0.9, state.done[i])), risen = v.night <= 1 ? v.night : 2 - v.night, back = v.night > 1, room = v.night > 0 && v.night < 2 ? CLOCK[0] : clamp(Math.round((v.x - 18) / 7.0993), -2, 2) * 7.0993 + 18;
  surfaces(w, h); const L = thread.at, few = v.tall > 20 ? 0.8 : 1;
  gl.bindFramebuffer(gl.FRAMEBUFFER, glass[0].to); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(thread.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, model.lines.tex); gl.uniform1i(L.points, 0);
  gl.uniform2f(L.size, W, H); gl.uniform1f(L.scale, dpr); gl.uniform1f(L.dpr, dpr); gl.uniform3f(L.eye, v.x, v.y, v.tall); gl.uniform2f(L.eyeAt, v.ax, v.ay); gl.uniform2f(L.turn, v.yaw + state.look[0] * 0.10, v.pitch + state.look[1] * 0.05); gl.uniform4f(L.pivot, room - 18, v.night > 0 && v.night < 2 ? -3 : 0, 0, v.far); gl.uniform1f(L.time, t); gl.uniform1f(L.soft, v.soft); gl.uniform1f(L.spread, loose); gl.uniform1f(L.still, quiet.matches ? 0 : v.still); gl.uniform1f(L.gain, few * 1.6 * (1 + 0.05 * flame)); gl.uniform1f(L.warm, 0.5); gl.uniform1f(L.press, state.press ?? 0.35);
  gl.uniform1fv(L.done, state.done); gl.uniform1fv(L.starts, model.lines.start.slice(0, 5)); gl.uniform3f(L.star3, CLOCK[0] - 18, 4.8 - CLOCK[1], 0);
  const turning = risen > 0, lit = v.lamps.map((l, i) => (turning && (i === 2 || i === 3) ? 0 : l)); if (turning) for (const i of [0, 1, 4]) lit[i] *= 1 - smooth(0, 0.3, risen);
  gl.uniform1i(L.mode, 0); gl.uniform1fv(L.lit, lit); gl.bindVertexArray(model.lines.rooms.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 32, model.lines.rooms.count);
  if (turning) { const q = back ? model.lines.fall : model.lines.rise; gl.uniform1i(L.mode, 1); gl.uniform1fv(L.lit, v.lamps); gl.uniform1f(L.weave, risen); gl.uniform1f(L.back, back ? 1 : 0); gl.bindVertexArray(q.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 32, q.count); }
  gl.bindVertexArray(null);
  // the glow: down to a handful of points and up again
  gl.disable(gl.BLEND); gl.useProgram(spread.p); const S = spread.at; gl.uniform4f(S.box, 0, 0, 1, 1); gl.uniform4f(S.tex, 0, 0, 1, 1); gl.uniform2f(S.size, 1, 1); gl.uniform2f(S.spin, 0, 0); gl.uniform1i(S.from, 0);
  const pass = (from, to, up, cut) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.to); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, from.tex); gl.uniform2f(S.px, 1 / from.w, 1 / from.h); gl.uniform1f(S.up, up); gl.uniform1f(S.cut, cut); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  for (let i = 1; i < 8; i++) pass(glass[i - 1], glass[i], 0, i === 1 ? 0.5 : 0); gl.enable(gl.BLEND); for (let i = 7; i > 1; i--) pass(glass[i], glass[i - 1], 0.95, 0); gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
  gl.useProgram(scene.p);
  gl.uniform4f(u.box, 0, 0, W, H); gl.uniform4f(u.tex, 0, 0, 1, 1); gl.uniform2f(u.spin, 0, 0); gl.uniform2f(u.size, W, H); gl.uniform1f(u.time, t); gl.uniform1f(u.dpr, dpr); gl.uniform1f(u.flame, flame);
  gl.uniform1f(u.through, smooth(0.15, 0.95, e)); gl.uniform1f(u.inside, e >= 1 ? 1 : 0); gl.uniform4f(u.text, say.left, say.top, say.width, say.height);
  const dx = state.look[0] * 0.006; if (phone()) { gl.uniform4f(u.nearAt, 0.575, 0.36, 0.5 - dx, 0.30); gl.uniform1f(u.zoom, 1.15 * mix(1, 1.5, to)); } else { gl.uniform4f(u.nearAt, 0.575, 0.42, 0.70 - dx, 0.42); gl.uniform1f(u.zoom, 1.28 * mix(1, 1.5, to)); }
  gl.uniform4f(u.lens, lx, ly, R * half, R); gl.uniform3f(u.eye, v.x, v.y, v.tall); gl.uniform2f(u.eyeAt, v.ax, v.ay); gl.uniform1fv(u.lamps, reach); gl.uniform1f(u.dim, v.dim); gl.uniform1f(u.haze, (1 - smooth(0, 0.35, risen)) * (1 - loose)); gl.uniform2f(u.glide, state.look[0] + state.swing * 6, state.look[1]);
  const fires = new Float32Array(24); let f = 0; v.lamps.forEach((l, i) => { if (l * state.done[i] > 0.05 || l > 0.3) for (const [x, y, k] of FLAMES[i]) if (f < 8) fires.set([(x - v.x) / v.tall * H + v.ax * W, (y - v.y) / v.tall * H + v.ay * H, k * l * smooth(0.02, 0.4, state.done[i]) * (1 - loose) * (1 - smooth(0, 0.2, risen)) * Math.min(1.3, 9 / v.tall)], f++ * 3); }); gl.uniform3fv(u.fires, fires);
  gl.uniform4f(u.star, (CLOCK[0] - v.x) / v.tall * H + v.ax * W, (CLOCK[1] - v.y) / v.tall * H + v.ay * H, v.star * (1 + 0.05 * flame), 0);
  [near, glass[0].tex, model.air, glass[1].tex].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[['near', 'threads', 'air', 'glowing'][i]], i); });
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  if (e >= 0.86) return;
  // the ring: 5.4 glass radii high, the middle of the glass three quarters down; the chain repeats up to the top of the screen
  const high = 5.4 * R, wide = 2.7 * R, link = 0.188 * 10 / 5.4, need = Math.max(0, (cy - high * 0.75) / high + 0.12), at = (yaw + 1) / 2 * (RINGS - 1), i = Math.min(RINGS - 2, Math.floor(at)), q = ring.at;
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(ring.p);
  gl.uniform2f(q.size, W, H); gl.uniform2f(q.spin, angle || 1e-6, cx); gl.uniform1f(q.time, t); gl.uniform1f(q.dpr, dpr); gl.uniform1f(q.blend, at - i); gl.uniform2f(q.veil, say.bottom, phone() ? 1 - smooth(0, 0.3, e) : 0); gl.uniform1f(q.strength, 1 - smooth(0.6, 0.86, e));
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rings[i] ?? rings[8] ?? blank); gl.uniform1i(q.a, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, rings[i + 1] ?? rings[8] ?? blank); gl.uniform1i(q.b, 1);
  const cut = 0.02, top = cy - high * 0.75;
  gl.uniform4f(q.box, cx - wide / 2, top + cut * high, wide, high * (1 - cut)); gl.uniform4f(q.tex, 0, cut, 1, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  for (let y = 0; y < need; y += link) { gl.uniform4f(q.box, cx - wide / 2, top + (cut - y - link) * high, wide, link * high); gl.uniform4f(q.tex, 0, cut, 1, cut + link); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  film.develop();
}

const clock = drawingClock();
function tick(now) {
  if (!scene) return;
  if (quiet.matches) return plain();
  if (document.hidden) { asleep = true; return; }
  if (!clock.due(now, state.open !== state.to || state.hold)) return requestAnimationFrame(tick);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  // a slow machine gets a softer picture and keeps the movement
  pace = mix(pace, clock.interval / 1000, 0.06); if (now > eased && pace > 0.030 && sharp > 0.5) { sharp -= 0.125; pace = 0.016; eased = now + 700; }
  if (state.open !== state.to) {
    state.raw = quiet.matches || !scene ? state.to : clamp(state.raw + (state.to ? dt / 3.2 : -dt / 2.2)); state.open = state.raw ** 3 * (state.raw * (state.raw * 6 - 15) + 10);
    story.style.setProperty('--there', smooth(0.88, 1, state.open).toFixed(3)); if (!state.to && state.open < 0.12) root.classList.remove('inside');
  }
  if (!quiet.matches) {
    const idle = [Math.sin(now / 2900) * 0.22, Math.cos(now / 3700) * 0.16], k = 1 - Math.exp(-dt * 3), want = [(state.hand[0] - 0.5) * 2, (state.hand[1] - 0.5) * 2];
    state.look = state.look.map((v, i) => mix(v, clamp(want[i] * 0.8 + idle[i], -1, 1), k));
    state.speed += (-state.swing * 9 - state.speed * 0.9 + (state.hold ? Math.sin(now / 420) * 0.10 : Math.sin(now / 1900) * 0.035)) * dt; state.swing = clamp(state.swing + state.speed * dt, -0.09, 0.09);
  }
  if (state.open > 0) pose();
  if (scene && model) sketch(dt);
  draw(now);
  requestAnimationFrame(tick);
}

function enter() {
  if (state.to || story.open) return; state.to = 1; state.hold = false; voice.close(); story.style.setProperty('--there', scene ? 0 : 1); root.classList.add('inside');
  if (quiet.matches && scene) canvas.animate([{ opacity: 0 }, { opacity: 1 }], 260);
  story.showModal(); story.focus({ preventScroll: true }); story.append(voice.el); scratch.wake(); page.scrollTop = 0; measure(); pose(); wake();
}
function leave() {
  if (!story.open || !state.to) return; if (quiet.matches || !scene) { story.close(); return; }
  page.animate([{ opacity: getComputedStyle(page).opacity }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).finished.then((a) => { story.close(); a.cancel(); });
}
// a browser may close the dialog on its own, so the way back hangs on the closing itself
story.addEventListener('close', () => {
  if (!scene) return;
  voice.close(); $('.top').append(voice.el); if (!state.to) return; state.to = 0; if (!scene) { state.open = state.raw = 0; root.classList.remove('inside'); }
  if (history.state?.lens) history.back(); deep.focus({ preventScroll: true }); if (quiet.matches && scene) { root.classList.remove('inside'); canvas.animate([{ opacity: 0 }, { opacity: 1 }], 260); } wake();
});
const back = $('a[data-return]', page), away = () => back.click();
shut.textContent = back.textContent;
deep.addEventListener('click', enter); shut.addEventListener('click', away); story.addEventListener('cancel', (e) => { e.preventDefault(); if (voice.open) { voice.close(true); return; } away(); }); addEventListener('popstate', leave);
story.querySelector('.skip').addEventListener('click', (e) => { e.preventDefault(); page.focus(); });
deep.addEventListener('pointerenter', (e) => { state.hold = e.pointerType !== 'touch'; wake(); }); deep.addEventListener('pointerleave', () => { state.hold = false; });
deep.addEventListener('focus', () => { state.hold = deep.matches(':focus-visible'); wake(); }); deep.addEventListener('blur', () => { state.hold = false; });
addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') state.hand = [e.clientX / innerWidth, e.clientY / innerHeight]; }, { passive: true });
page.addEventListener('scroll', wake, { passive: true }); addEventListener('resize', () => { if (state.to) measure(); wake(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
let opening = 0, warming = false;
async function warm() {
  if (!model || warming || quiet.matches) return;
  warming = true;
  for (let d = 1; d <= 8 && !quiet.matches; d++) for (const i of [8 - d, 8 + d]) if (!rings[i] && scene) {
    try { rings[i] = texture(await bitmap(`media/lens/${String(i).padStart(3, '0')}.webp`, true), true); } catch { /* the lens turns with the pictures it has */ }
  }
  warming = false;
}
// If the reader switches off motion or loses the picture, keep their place in the same article.
const plain = () => {
  clearTimeout(opening);
  scene = model = null;
  const reading = story.open && [...page.children].find((s) => s.getBoundingClientRect().bottom > innerHeight / 3);
  if (story.open) story.close();
  voice.close(); voice.el.remove();
  if (page.parentElement === story) $('#main').append(page);
  root.classList.remove('inside'); root.classList.add('plain');
  if (reading) { page.focus({ preventScroll: true }); reading.scrollIntoView(); }
};
canvas.addEventListener('webglcontextlost', plain);
quiet.addEventListener('change', () => { if (quiet.matches) plain(); });

if (history.state?.lens) {
  const here = { ...history.state }; delete here.lens; history.replaceState(here, '');
}
if (gl) try {
  film = cinema(gl, 'velvet');
  scene = program(SCENE); ring = program(RING); thread = program(THREADF, THREAD); spread = program(SPREAD); blank = texture(null);
  const [a, b, air, lines] = await Promise.all([bitmap('media/nut/018.webp').then((x) => texture(x)), bitmap('media/lens/008.webp', true).then((x) => texture(x, true)), bitmap('media/house/air.webp').then((x) => texture(x)), fetch('media/house/threads.bin').then((r) => r.arrayBuffer()).then(threads)]);
  // Never take the text away from someone who started reading while the artwork loaded.
  if (!scene || quiet.matches || scrollY > 0 || page.contains(document.activeElement)) {
    plain();
  } else {
    root.classList.remove('plain'); story.append(page); $('.top').append(voice.el);
    near = a; rings[8] = b; model = { air, lines };
    // a still for a closer look: ?open=0.5 on the way in, ?at=1200 for a place in the story
    const still = new URLSearchParams(location.search);
    if (still.has('open') || still.has('at')) { await document.fonts.ready; if (still.has('at') || +still.get('open') === 1) { root.classList.add('inside'); story.showModal(); story.focus({ preventScroll: true }); story.append(voice.el); measure(); page.scrollTop = +(still.get('at') ?? 0); measure(); state.open = 1; sketch(99); state.open = state.raw = state.to = 1; pose(); } else { state.open = state.raw = state.to = +still.get('open'); root.classList.toggle('inside', state.open > 0); sketch(99); } draw(3000); }
    else { wake(); opening = setTimeout(() => { opening = 0; enter(); }, quiet.matches ? 0 : 1700); } // the glass comes to the eye by itself
    warm();
  }
} catch (e) { console.warn(e.message); plain(); }

// Je suis le spectre d'une rose que tu portais hier au bal.
