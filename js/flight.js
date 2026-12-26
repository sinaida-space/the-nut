// A model theatre with baked light, and one camera that never cuts. The path lives in flight-path.js.
import { ROOM, BALL, STILLS, SMALL, GLASS, ICE, path, stand, shell } from './flight-path.js';

const rad = Math.PI / 180, canvas = document.querySelector('#flight');
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const times = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

const HASH = `
float hash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n) * (1. / 4294967295.); }
float hash3(vec3 p) { ivec3 i = ivec3(floor(p)); return hash(vec2(i.x + i.z * 157, i.y + i.z * 113)); }
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  vec4 a = vec4(hash3(i), hash3(i + vec3(1, 0, 0)), hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0))), b = vec4(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), hash3(i + vec3(0, 1, 1)), hash3(i + 1.));
  vec4 c = mix(a, b, f.z); vec2 d = mix(c.xz, c.yw, f.x); return mix(d.x, d.y, f.y); }`;
const LAMPS = 9;
// Haze: the air is lit by every lamp in the model, and the glow a ray collects has an exact sum.
const WORLD = `
precision highp float; precision highp int; precision highp sampler2D;
uniform vec3 eye, gaze, lampAt[${LAMPS}], lampHue[${LAMPS}]; uniform vec2 level; uniform float time, skip, thick;
${HASH}
vec3 sky(vec3 d) {
  float up = d.z, moon = max(0., dot(d, normalize(vec3(.12, 1., .42))));
  vec3 c = mix(vec3(.026, .058, .108), vec3(.008, .018, .046), smoothstep(-.1, .75, up));
  return (c + vec3(.05, .11, .19) * pow(moon, 3.) + vec3(.030, .012, .022) * smoothstep(.25, -.25, up)) * level.y;
}
vec3 glow(vec3 p) {
  vec3 v = p - eye; float D = length(v); vec3 d = v / D, sum = vec3(0.);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 w = lampAt[i] - eye; float t = dot(w, d); vec3 n = w - d * t; float c = sqrt(dot(n, n) + (i < 2 ? .6 : .05));
    sum += lampHue[i] * (atan((D - t) / c) + atan(t / c)) / c;
  }
  return sum;
}
vec3 haze(vec3 col, vec3 p) {
  vec3 v = p - eye; float D = length(v), way = max(0., D - skip);
  vec3 q = p - v / D * min(way * .35, 2.5);
  float drift = .55 + .9 * noise3(q * .55 + vec3(time * .05, -time * .03, time * .012));
  float veil = 1. - exp(-way * thick * drift);
  return mix(col, sky(v / D), veil) + glow(p) * drift * .15;
}
float depth(vec3 p) { return dot(p - eye, gaze); }`;
const head = (vert) => `#version 300 es\n${vert ? 'precision highp float; precision highp int;' : ''}`;

const SOLID_V = `${head(1)}
layout(location=0) in vec3 p; layout(location=1) in float g; layout(location=2) in vec3 n; layout(location=3) in vec2 t;
uniform mat4 view, place; uniform vec3 low, size; out vec3 at, no; out vec2 uv; out float gloss;
void main() { vec4 w = place * vec4(low + p * size, 1.); at = w.xyz; no = mat3(place) * n; uv = vec2(t.x, 1. - t.y); gloss = g / 127.; gl_Position = view * w; }`;
const SOLID_F = `${head()}${WORLD}
in vec3 at, no; in vec2 uv; in float gloss; out vec4 o;
uniform sampler2D warm, cold, pool; uniform vec2 top; uniform vec4 frame; uniform float ground, floorAt, clip;
void main() {
  if (clip > .5 && at.z < floorAt - .01) discard;
  vec3 a = texture(warm, uv).rgb, b = texture(cold, uv).rgb, v = normalize(eye - at), n = normalize(no);
  float flame = 1. + .035 * sin(time * 7.1 + at.x * 2.) + .03 * sin(time * 11.7 + at.y * 3.);
  vec3 col = a * a * top.x * level.x * flame + b * b * top.y * level.y;
  if (ground > .5) {
    // the snow is its own sea of mist: the house stands on the only clear place
    float r = length(max(abs(at.xy - vec2(0., -1.2)) - vec2(5., 5.2), 0.));
    float m = noise3(vec3(at.xy * .22 + vec2(time * .05, -time * .02), time * .03)) * .65 + noise3(vec3(at.xy * .6 - time * .04, 4. + time * .04)) * .35;
    float spark = step(.9965, hash3(vec3(at.xy * 90., floor(dot(v, vec3(7.)) * 3.))));
    col = col * .62 + spark * b * .7;
    vec3 far = sky(normalize(vec3(-v.xy, max(.02, -v.z + .25)))) * 1.25;
    col = mix(col, far, clamp(smoothstep(.0, 9., r + (m - .5) * 7.) + .35 * smoothstep(.45, .8, m), 0., 1.));
  } else if (gloss > .1) {
    vec3 shine = vec3(0.); float hard = mix(12., 90., gloss);
    for (int i = 0; i < ${LAMPS}; i++) { vec3 l = lampAt[i] - at; float d = dot(l, l); vec3 h = normalize(l / sqrt(d) + v); shine += lampHue[i] * pow(max(dot(n, h), 0.), hard) * hard / (3. + d * 6.); }
    col += shine * gloss * .38;
    if (gloss > .8 && n.z > .9 && abs(at.z - floorAt) < .02 && frame.z > .5) {
      // boards polished by a hundred seasons: the picture in them is smeared towards the viewer
      vec2 s = gl_FragCoord.xy / frame.xy; float grain = noise3(vec3(at.x * 1.2, at.y * 60., 1.)) - .5;
      vec3 r = vec3(0.); float sum = 0.;
      for (int i = 0; i < 6; i++) { float k = float(i), w = exp(-k * .45); r += textureLod(pool, s + vec2(grain * .012, (k - .8 + grain) * .010), 1.2 + k * .55).rgb * w; sum += w; }
      float f = .07 + .75 * pow(1. - max(dot(n, v), 0.), 4.);
      col += r / sum * f;
    }
  }
  o = vec4(haze(col, at), depth(at));
}`;
// needles: one twig drawn many times. Far away a needle is never thinner than the grain of the picture.
const TWIG_V = `${head(1)}
layout(location=0) in vec4 q; layout(location=1) in vec3 a; layout(location=2) in vec3 b; layout(location=3) in vec2 k; layout(location=4) in vec2 lit;
uniform mat4 view; uniform vec3 eye; uniform float pixel, limb, time; out vec3 at, tone; out float tip, id, out_; 
float h(float n) { return fract(sin(n * 91.7 + k.y * 431.3) * 4375.85); }
void main() {
  vec3 d = b - a; float L = length(d); d /= L;
  vec3 s = normalize(cross(d, vec3(.13, .21, 1.))), u = cross(s, d), p, w;
  float r = distance(eye, a), thin;
  if (limb > .5) { p = mix(a, b, q.y); thin = limb > 1.5 ? .0095 : mix(.012, .0028, clamp(length(p.xy - vec2(0., 1.5)) / 1.1, 0., 1.)); w = normalize(cross(d, eye - p)); p += w * q.x * max(thin, pixel * r); tip = 0.; tone = vec3(q.x, .6, 0.); }
  else {
    float ang = q.z * 6.2832 + k.y * 40.; vec3 away = s * cos(ang) + u * sin(ang);
    vec3 root = a + d * L * (q.w * 1.05); vec3 dir = normalize(d * .72 + away);
    float len = .056 * (.75 + .5 * h(q.w * 13. + q.z));
    p = root + dir * len * q.y; w = normalize(cross(dir, eye - p));
    p += w * q.x * max(.0019, pixel * r * .62) * (1. - q.y * .8); tip = q.y;
    p.z -= .05 * len * q.y;
    tone = vec3(max(0., dir.z), max(0., dir.y), 0.);
  }
  p.xy += vec2(sin(time * .7 + a.z * 3.), cos(time * .6 + a.x * 3.)) * .003 * k.x;
  id = h(q.w * 7. + q.z * 3.); out_ = k.x; at = p; tone.z = lit.x; tone.y = tone.y * lit.y + lit.y * .35;
  gl_Position = view * vec4(p, 1.);
}`;
const TWIG_F = `${head()}${WORLD}
in vec3 at, tone; in float tip, id, out_; out vec4 o; uniform float limb, clip, floorAt;
void main() {
  if (clip > .5 && at.z < floorAt) discard;
  vec3 leaf = limb > .5 ? vec3(.028, .017, .014) : mix(vec3(.007, .024, .024), vec3(.022, .058, .050), id);
  // hoar frost sits on the ends that look up
  float rime = limb > .5 ? 0. : smoothstep(.45, 1., tip) * smoothstep(.35, 1., out_) * (.25 + .75 * tone.x) * step(.35, id);
  leaf = mix(leaf, vec3(.62, .72, .82), rime * .62);
  if (limb > 1.5) { float round = .55 + .45 * tone.x; o = vec4(haze(vec3(.80, .74, .72) * (vec3(1., .47, .32) * .75 * level.x * round + vec3(.2, .4, .8) * .22 * level.y), at), depth(at)); return; }
  float deep = mix(.06, 1., pow(clamp(out_, 0., 1.), 2.2));
  vec3 col = leaf * (vec3(1., .47, .30) * tone.z * level.x * mix(.22, 1., deep) * (1. + .05 * sin(time * 9. + at.x * 5.)) + vec3(.30, .55, 1.) * level.y * (tone.y * 3.4 + tone.x * .55 + .16) * deep);
  float spark = step(.985, id) * step(.5, tip) * step(.72, fract(id * 917. + dot(normalize(eye - at), vec3(13., 17., 11.))));
  col += spark * rime * vec3(.9, 1., 1.2) * 3. * level.y;
  o = vec4(haze(col, at), depth(at));
}`;
const BALL_V = `${head(1)}
layout(location=0) in vec3 p; layout(location=1) in vec4 c; layout(location=2) in float k;
uniform mat4 view; out vec3 at, no; flat out float kind; void main() { at = c.xyz + p * c.w; no = p; kind = k; gl_Position = view * vec4(at, 1.); }`;
const BALL_F = `${head()}${WORLD}
in vec3 at, no; flat in float kind; out vec4 o; uniform samplerCube round; uniform float clip, floorAt;
void main() {
  if (clip > .5 && at.z < floorAt) discard;
  vec3 n = normalize(no), v = normalize(eye - at), r = reflect(-v, n);
  float f = .10 + .90 * pow(1. - max(dot(n, v), 0.), 4.);
  vec3 tint = kind < .4 ? vec3(.85, .035, .045) : kind < .7 ? vec3(.55, .66, .80) : vec3(.34, .02, .06);
  vec3 near = texture(round, r).rgb, wide = textureLod(round, r, 4.5).rgb;
  vec3 col = near * (tint * .85 + f) + wide * tint * .9 + tint * .012;
  // a cap of snow, as on the ornament in the film
  float cap = smoothstep(.62, .70, n.z + .10 * noise3(at * 60.));
  col = mix(col, vec3(.75, .83, .95) * (textureLod(round, vec3(0., 0., 1.), 5.).rgb * 1.5 + vec3(.05, .09, .16) * level.y + vec3(.12, .05, .035) * level.x), cap);
  o = vec4(haze(col, at), depth(at));
}`;
// flames and their halos: light added on top, no shape of their own in the depth
const FIRE_V = `${head(1)}
layout(location=0) in vec2 p; layout(location=1) in vec4 c; layout(location=2) in vec2 k;
uniform mat4 view; uniform vec3 side, up, eye, gaze; uniform vec2 level; uniform float time, clip, floorAt; out vec2 uv; flat out vec3 kind; 
void main() {
  float s = c.w * (k.x < .5 ? 1. : 1. + .06 * sin(time * 8. + k.y * 50.)); uv = p; vec3 a = c.xyz;
  vec3 at = k.x < .5 ? a + side * p.x * s * .42 + vec3(0., 0., 1.) * (p.y * .5 + .42) * s * 1.7 : a + (side * p.x + up * p.y) * s;
  if (k.x < .5) at += side * .10 * s * sin(time * 2.3 + k.y * 40.) * max(0., p.y);
  // pulled a little towards the eye so that the needle beside it does not cut it
  at += normalize(eye - at) * min(.03, .2 * distance(eye, at));
  kind = vec3(k, level.x); gl_Position = view * vec4(at, 1.);
  if (clip > .5 && a.z < floorAt) gl_Position = vec4(2., 2., 2., 1.);
}`;
const FIRE_F = `${head()}
precision highp float; in vec2 uv; flat in vec3 kind; out vec4 o; uniform float time;
void main() {
  float live = kind.z * (.88 + .12 * sin(time * (6. + 5. * kind.y) + kind.y * 60.)); vec3 c;
  if (kind.x < .5) {
    float y = uv.y * .5 + .5, w = sqrt(y) * (1. - y) * 2.35, d = abs(uv.x) / max(w, .02);
    float body = smoothstep(1., .25, d) * smoothstep(0., .10, y), core = smoothstep(.75, .0, d) * smoothstep(.95, .25, y) * smoothstep(.02, .22, y);
    c = (vec3(1., .30, .15) * body * 2.2 + vec3(1., .62, .46) * core * 8.) * live;
    c = mix(c, vec3(.10, .16, .6) * body * live, smoothstep(.16, .0, y));
  } else {
    float r = length(uv); vec3 hue = kind.x < 1.5 ? vec3(1., .42, .26) : vec3(.35, .6, 1.);
    c = hue * (exp(-r * r * 9.) * .20 + .9 * exp(-r * r * 160.)) * smoothstep(1., .6, r) * live;
  }
  o = vec4(c, 0.);
}`;
// snow outside, dust inside: numbers folded round the eye, so the fall has no edge
const SNOW_V = `${head(1)}
layout(location=0) in vec2 p; uniform mat4 view; uniform vec3 side, up, eye, mid, lampAt[${LAMPS}], lampHue[${LAMPS}]; uniform vec2 level; uniform float time, pixel, reach, count, speed, grain; out vec2 uv; flat out vec3 hue;
uvec3 pcg(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
void main() {
  vec3 r = vec3(pcg(uvec3(uint(gl_InstanceID), 7u, 77u))) / 4294967295., q = vec3(pcg(uvec3(uint(gl_InstanceID), 9u, 13u))) / 4294967295.;
  vec3 a = r * reach * 2. + vec3(sin(time * (.3 + q.x) + q.y * 6.) * .25, cos(time * (.25 + q.y) + q.z * 6.) * .25, -time * (.35 + .5 * q.x)) * speed;
  a = mod(a - mid + reach, reach * 2.) - reach + mid;
  float D = distance(eye, a), s = grain * (.5 + 1.2 * q.z * q.z);
  float edge = 1. - smoothstep(.75, 1., length((a - mid) / reach)), size = max(s, pixel * D * .8), thin = (s * s) / (size * size);
  bool housed = abs(a.x) < 5.2 && a.y > -6.5 && a.y < 4.2 && a.z < 5.;
  vec3 c = vec3(.16, .26, .42) * level.y * (housed ? .30 : 1.);
  for (int i = 0; i < ${LAMPS}; i++) { vec3 l = lampAt[i] - a; c += lampHue[i] * 7. / (dot(l, l) + .12); }
  hue = c * edge * thin * smoothstep(.0, .12 * reach, D) * (a.z < -1.1 ? 0. : 1.); uv = p;
  gl_Position = view * vec4(a + (side * p.x + up * p.y) * size, 1.);
}`;
const SNOW_F = `${head()}
precision highp float; in vec2 uv; flat in vec3 hue; out vec4 o; void main() { float r = dot(uv, uv); o = vec4(hue * smoothstep(1., .1, r) * 1.6, 0.); }`;
const FULL_V = `${head(1)}
layout(location=0) in vec2 p; out vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, .99999, 1.); }`;
const RAY = `uniform vec3 side, up; uniform vec2 spread; vec3 ray(vec2 uv) { vec2 c = uv * 2. - 1.; return normalize(gaze + side * c.x * spread.x + up * c.y * spread.y); }`;
const SKY_F = `${head()}${WORLD}${RAY} in vec2 uv; out vec4 o; void main() { vec3 d = ray(uv); o = vec4(haze(sky(d), eye + d * (skip + 34.)), skip + 34.); }`;
// The ball on the desk: whatever is inside is a second picture of the whole theatre, bent at the rim.
const GLASS_F = `${head()}${WORLD}${RAY} in vec2 uv; out vec4 o;
uniform sampler2D small; uniform samplerCube round; uniform vec4 ball; uniform mat4 view; uniform float full, bed, measure;
void main() {
  vec3 d = ray(uv), w = eye - ball.xyz; float b = dot(w, d), m = dot(w, w) - b * b, r = ball.w;
  float miss = sqrt(max(m, 0.)) / r, px = fwidth(miss) * 1.2, cover = 1. - smoothstep(1. - px, 1. + px, miss);
  if (cover <= 0. || -b < 0.) discard;
  float t = -b - sqrt(max(r * r - m, 0.)); vec3 p = eye + d * t, n = normalize(p - ball.xyz);
  float rim = min(miss, 1.), f = .035 + .85 * pow(rim, 9.);
  // near the rim the glass pulls the far side inwards
  vec2 c = uv; vec4 mid = view * vec4(ball.xyz, 1.); vec2 mc = mid.xy / mid.w * .5 + .5;
  c = mix(uv, mc + (uv - mc) * (1. - .55 * pow(rim, 5.)), full);
  vec4 inner = texture(small, c); float edge = pow(rim, 6.) * full * .005;
  inner.r = texture(small, c + vec2(edge, 0.)).r; inner.b = texture(small, c - vec2(edge, 0.)).b;
  // below the level of its snow the ball is simply white
  float s = (p.z - ball.z) / r - bed, fill = 1. - smoothstep(-.012, .012, s + .012 * sin(atan(n.y, n.x) * 5.));
  vec3 snow = vec3(.80, .88, 1.) * (vec3(.10, .17, .32) * level.y + vec3(.30, .14, .10) * level.x * max(0., dot(n, normalize(vec3(.8, .45, .3))))) * (.75 + .25 * noise3(n * 14.));
  vec3 col = mix(inner.rgb, snow, fill * full);
  vec3 back = reflect(d, n); col = col * (1. - f * full) + textureLod(round, back, .5).rgb * f * full;
  float lampSpot = pow(max(0., dot(back, normalize(vec3(.83, -.10, .25)))), 700.) * 5. + pow(max(0., dot(back, normalize(vec3(-.88, .1, .45)))), 60.) * .05;
  col += lampSpot * mix(vec3(1., .55, .36) * level.x, vec3(.3, .55, 1.) * level.y, step(back.x, 0.)) * full;
  // depths of the small world are read in the measures of the large one
  float own = inner.a * measure, z = mix(own, t * dot(d, gaze), fill * full);
  vec4 q = view * vec4(p, 1.); gl_FragDepth = full > .001 ? q.z / q.w * .5 + .5 : .0001;
  o = vec4(col, z); if (cover < .5) discard;
}`;
// A frozen star on a thread. Its middle is clear, and there is already another evening behind it.
const ICE_V = `${head(1)}
layout(location=0) in vec2 p; uniform mat4 view; uniform vec3 mid, along, high; uniform float r; out vec2 q; out vec3 at; void main() { q = p * 1.12; at = mid + (along * q.x + high * q.y) * r; gl_Position = view * vec4(at, 1.); }`;
const ICE_F = `${head()}${WORLD} in vec2 q; in vec3 at; out vec4 o; uniform sampler2D small; uniform samplerCube round; uniform vec3 side, up; uniform vec4 frame; uniform float near, measure;
const float SIXTH = 1.04719755;
vec3 crystal(vec2 p) {
  float r = length(p), a = atan(p.y, p.x), arm = floor(a / SIXTH + .5); a -= arm * SIXTH;
  vec2 q = r * vec2(cos(a), abs(sin(a)));
  float d = q.x - .30, id = 0., ridge = exp(-abs(q.x - .27) * 90.) * .8 + exp(-abs(q.x - .19) * 130.) * .4;
  float stem = max(q.y - (.030 * (1. - q.x) + .008), q.x - 1.); if (stem < d) { d = stem; id = 1. + arm; ridge = exp(-q.y * 130.); }
  for (int i = 0; i < 8; i++) {
    float n = float(i), v = hash(vec2(n, 5.)), x = .32 + .080 * n + .02 * v, l = (.34 - .034 * n) * (.55 + .6 * v);
    vec2 dir = vec2(.5, .8660254), w = q - vec2(x, 0.); float along = clamp(dot(w, dir), 0., l), off = length(w - dir * along);
    float side = off - .014 * (1. - along / l * .75), into = dot(w, dir), across = abs(dot(w, vec2(-dir.y, dir.x))), cell = .036, m = floor(into / cell), h = (l - into) * .34;
    if (into > .03 && into < l) { vec2 f = vec2(into - (m + .3) * cell - across * .577, across); side = min(side, max(abs(f.x) - .004, across - h * (.4 + .6 * hash(vec2(m, n))))); }
    if (side < d) { d = side; id = 10. + arm * 11. + n; ridge = exp(-off * 260.); }
  }
  return vec3(d, id, ridge);
}
void main() {
  vec3 k = crystal(q); float px = max(fwidth(k.x), .001), body = 1. - smoothstep(-px, px, k.x);
  float string = step(abs(q.x), max(.006, px * .7)) * step(.95, q.y); if (body + string < .5) discard;
  float plate = step(k.y, .5), clear = smoothstep(.4, 3.2, near);
  vec2 s = gl_FragCoord.xy / frame.xy, tilt = vec2(hash(vec2(k.y, 3.)), hash(vec2(k.y, 9.))) - .5;
  float bevel = exp(k.x * 22.) * (1. - .7 * clear);
  vec2 b = s + (tilt * .20 * (1. - plate) + normalize(q + 1e-4) * bevel * .07) * (1. - clear * plate);
  vec3 into = vec3(texture(small, b + .003 * bevel).r, texture(small, b).g, texture(small, b - .003 * bevel).b);
  float ice = 1. - clear * plate;
  // the arms are cut like glass: steep at the edge, a crest along the middle, every facet turned its own way
  vec2 g = vec2(dFdx(k.x), dFdy(k.x)); g /= max(length(g), 1e-6); vec2 c = vec2(dFdx(k.z), dFdy(k.z)); c /= max(length(c), .02);
  vec3 v = normalize(at - eye), n = normalize(-gaze + (side * g.x + up * g.y) * (.25 + 1.3 * exp(k.x * 60.)) + (side * c.x + up * c.y) * .5 + (side * tilt.x + up * tilt.y) * .9);
  float f = .06 + .94 * pow(1. - max(dot(n, -v), 0.), 3.);
  vec3 seen = textureLod(round, refract(v, n, .76), 1.5).rgb * vec3(.80, .93, 1.05), sky2 = textureLod(round, reflect(v, n), 0.).rgb;
  float glint = pow(max(0., dot(reflect(v, n), normalize(vec3(.35, -.5, .55)))), 60.) * 2.2 + pow(max(0., dot(reflect(v, n), normalize(vec3(-.5, .6, .4)))), 30.) * .8;
  vec3 cut = seen * 1.1 + sky2 * f * 2. + glint * (vec3(.5, .75, 1.) * level.y + vec3(.5, .25, .18) * level.x) + exp(k.x * 160.) * vec3(.10, .17, .28);
  vec3 col = mix(into, cut, ice * (1. - plate * .72 * smoothstep(.05, .5, near)));
  o = vec4(mix(haze(col, at), into, clear * plate), mix(depth(at), texture(small, s).a * measure, clear * plate));
}`;
// Focus, in one pass at half size: every neighbour whose own disc is large enough to reach this pixel leaves its light here.
const LENS_F = `${head()}
precision highp float; precision highp int; in vec2 uv; out vec4 o;
uniform sampler2D film; uniform vec2 size; uniform float focus, coc, skip, most, shaft, time; uniform vec3 eye, gaze, side, up, moon, dusk; uniform vec2 spread, level; uniform float rays;
${HASH}
float disc(float z) { float a = max(z - skip, .001), f = max(focus - skip, .001); return clamp(coc * abs(1. - f / a), 0., most); }
float pane(vec2 p, vec3 w, float high) { float x = abs(p.x - w.x) / w.y, s = high - w.y * 1.5, y = p.y > s ? (p.y - s) / (high - s) : 0.; return smoothstep(1.04, .9, x + y * y * .95) * step(w.z, p.y) * step(p.y, high); }
void main() {
  vec4 c = texture(film, uv); float own = disc(c.a), sum = 1.; vec3 col = c.rgb; vec2 px = 1. / size;
  float r = .8, a = 6.2832 * hash(gl_FragCoord.xy);
  for (int i = 0; i < 64 && r < most; i++) {
    a += 2.39996323; vec2 q = uv + vec2(cos(a), sin(a)) * px * r; vec4 s = textureLod(film, q, 0.); float d = disc(s.a);
    if (s.a > c.a) d = min(d, own * 2.);
    float m = smoothstep(r - .7, r + .7, d); col += mix(col / sum, min(s.rgb, vec3(9.)), m); sum += 1.; r += most * most * .52 / r / 64.;
  }
  col /= sum;
  // window light standing in the air: walk along the ray, ask at each step whether the lamp is seen through a pane
  if (rays > .01) {
    vec2 k = uv * 2. - 1.; vec3 d = normalize(gaze + side * k.x * spread.x + up * k.y * spread.y), lo = (vec3(-5., -6.4, -.3) - eye) / d, hi = (vec3(5., 4., 5.7) - eye) / d;
    vec3 a0 = min(lo, hi), a1 = max(lo, hi); float t0 = max(max(a0.x, a0.y), max(a0.z, 0.)), t1 = min(min(a1.x, a1.y), min(a1.z, c.a / dot(d, gaze)));
    if (t1 > t0) {
      const int N = 18; float dt = (t1 - t0) / float(N), t = t0 + dt * hash(gl_FragCoord.xy + 31.), lit = 0., lit2 = 0.;
      for (int i = 0; i < N; i++, t += dt) {
        vec3 p = eye + d * t, l = moon - p, m = dusk - p; vec3 w = p + l * ((4.05 - p.y) / l.y), e = p + m * ((-5.05 - p.x) / m.x);
        float dust = .35 + 1.3 * noise3(p * 1.3 + vec3(time * .07, 0., -time * .05));
        lit += (pane(w.xz, vec3(0., 1., 1.15), 4.95) + pane(w.xz, vec3(-3.15, .56, 1.45), 4.1) + pane(w.xz, vec3(3.15, .56, 1.45), 4.1)) * dust;
        lit2 += (pane(e.yz, vec3(-3.35, .52, 1.65), 4.) + pane(e.yz, vec3(-5.35, .36, 1.85), 3.7)) * dust;
      }
      col += (vec3(.10, .21, .42) * lit * .055 + vec3(.11, .22, .42) * lit2 * .075) * dt * rays * level.y;
    }
  }
  o = vec4(col, own);
}`;
const FINAL_F = `${head()}
precision highp float; precision highp int; in vec2 uv; out vec4 o;
uniform sampler2D film, soft, bloom, past; uniform vec2 size; uniform float focus, coc, skip, most, time, melt, hot;
${HASH}
float disc(float z) { float a = max(z - skip, .001), f = max(focus - skip, .001); return clamp(coc * abs(1. - f / a), 0., most); }
vec3 agx(vec3 v) {
  v = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * v;
  v = clamp((log2(max(v, 1e-6)) + 12.47393) / 16.5, 0., 1.); vec3 a = v * v, b = a * a;
  v = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232;
  float l = dot(v, vec3(.2126, .7152, .0722)); v = l + 1.36 * (pow(max(v, 0.), vec3(1.42)) - l);
  return clamp(mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * v, 0., 1.);
}
vec3 wide(float lod) { vec2 p = vec2(textureSize(bloom, int(lod))), t = 1. / p; vec3 c = vec3(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) c += textureLod(bloom, uv + vec2(x, y) * t * .85, lod).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); return c / 16.; }
void main() {
  vec2 c = uv - .5; float r2 = dot(c, c);
  vec2 h = .95 / vec2(textureSize(soft, 0));
  vec4 s = texture(film, uv), b = (texture(soft, uv) * 2. + texture(soft, uv + h) + texture(soft, uv - h) + texture(soft, uv + vec2(h.x, -h.y)) + texture(soft, uv + vec2(-h.x, h.y))) / 6.; float own = max(disc(s.a), b.a);
  vec3 sharp = vec3(texture(film, uv - c * .0022 * r2 * 4.).r, s.g, texture(film, uv + c * .0022 * r2 * 4.).b);
  // the soft picture also carries the window light, so the sharp one borrows the difference
  vec3 col = mix(sharp + max(vec3(0.), b.rgb - textureLod(film, uv, 0.).rgb) * .0, b.rgb, smoothstep(.5, 1.6, own));
  col += (wide(1.) * .30 + wide(2.) * .28 + wide(3.) * .24 + wide(4.) * .22 + wide(5.) * .18) * .22;
  col *= 1. - 1.05 * smoothstep(.12, .75, r2);
  col = agx(col * 1.75);
  float l = dot(col, vec3(.3, .6, .1)), g = hash(gl_FragCoord.xy + mod(floor(time * 24.), 512.) * vec2(37., 113.)) + .5 * hash(gl_FragCoord.xy * .6 + mod(floor(time * 24.), 512.) * 71.) - .75;
  col += g * (.020 + .17 * l * (1. - l));
  if (melt > 0.) col = mix(col, texture(past, uv).rgb, melt);
  o = vec4(col, 1.);
}`;
const BRIGHT_F = `${head()}
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D soft; void main() { vec3 c = min(texture(soft, uv).rgb, vec3(10.)); float l = max(c.r, max(c.g, c.b)); o = vec4(c * smoothstep(.10, 1.1, l), 1.); }`;

function unpackInWorker(packed, meta) {
  return new Promise((resolve) => {
    let worker;
    const finish = (bin) => { worker?.terminate(); resolve(bin); };
    try {
      worker = new Worker(new URL('./flight-worker.js', import.meta.url));
      worker.onmessage = ({ data }) => finish(data);
      worker.onerror = (e) => { e.preventDefault(); finish(null); };
      worker.onmessageerror = () => finish(null);
      worker.postMessage({ packed, meta }, [packed]);
    } catch { finish(null); }
  });
}

export async function flight(canvas, home = 'media/flight/') {
  if (typeof DecompressionStream !== 'function' || typeof Worker !== 'function') return null;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  gl.getExtension('OES_texture_float_linear');
  const small = Math.min(innerWidth, innerHeight) < 600, tag = small ? '-s' : '';
  const picture = async (name) => {
    const im = await createImageBitmap(await (await fetch(`${home}${name}${tag}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGB8, im.width, im.height); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, im.width, im.height, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const ext = gl.getExtension('EXT_texture_filter_anisotropic'); if (ext) gl.texParameteri(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    im.close(); return t;
  };
  const names = ['room-warm', 'room-cold', 'desk-warm', 'desk-cold', 'nut-warm', 'nut-cold', 'snow-warm', 'snow-cold'];
  const mesh = Promise.all([
    fetch(home + 'theatre.json').then((r) => r.json()),
    fetch(home + 'theatre.gz.bin').then((r) => {
      if (!r.ok || !r.body) throw Error(`theatre: ${r.status}`);
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }),
  ]).then(async ([meta, packed]) => [meta, await unpackInWorker(packed, meta)]);
  const [[meta, bin], pictures] = await Promise.all([mesh, Promise.all(names.map(picture))]);
  if (!bin) return null;
  const light = Object.fromEntries(pictures.map((t, i) => [names[i], t]));

  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s) + text.split('\n').slice(0, 3)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace('[0]', '')] = [gl.getUniformLocation(p, u.name), u.type]; }
    // one setter for every kind of value; names a shader does not use are skipped
    return (values) => { gl.useProgram(p); let unit = 0; for (const n in at) { const v = values[n], [l, type] = at[n]; if (type === gl.SAMPLER_2D || type === gl.SAMPLER_CUBE) { gl.activeTexture(gl.TEXTURE0 + unit); if (v !== undefined) gl.bindTexture(type === gl.SAMPLER_2D ? gl.TEXTURE_2D : gl.TEXTURE_CUBE_MAP, v); gl.uniform1i(l, unit++); continue; } if (v === undefined) continue; type === gl.FLOAT ? gl.uniform1f(l, v) : type === gl.FLOAT_VEC2 ? gl.uniform2fv(l, v) : type === gl.FLOAT_VEC3 ? gl.uniform3fv(l, v) : type === gl.FLOAT_VEC4 ? gl.uniform4fv(l, v) : gl.uniformMatrix4fv(l, false, v); } };
  };
  const solid = program(SOLID_V, SOLID_F), twig = program(TWIG_V, TWIG_F), bauble = program(BALL_V, BALL_F), fire = program(FIRE_V, FIRE_F), snow = program(SNOW_V, SNOW_F), air = program(FULL_V, SKY_F), glass = program(FULL_V, GLASS_F), ice = program(ICE_V, ICE_F), lens = program(FULL_V, LENS_F), bright = program(FULL_V, BRIGHT_F), final = program(FULL_V, FINAL_F);

  const buffer = (data, kind = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
  const shape = (make) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const r = make(); gl.bindVertexArray(null); return { v, ...r }; };
  const feed = (i, n, stride, at, each = 1, type = gl.FLOAT, unit = false) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, unit, stride, at); gl.vertexAttribDivisor(i, each); };
  const meshes = Object.fromEntries(Object.entries(meta.meshes).map(([name, m]) => [name, shape(() => {
    buffer(new Uint8Array(bin, m.vertices[0], m.vertices[1] * 16));
    feed(0, 3, 16, 0, 0, gl.UNSIGNED_SHORT, true); feed(1, 1, 16, 6, 0, gl.UNSIGNED_SHORT); feed(2, 3, 16, 8, 0, gl.BYTE, true); feed(3, 2, 16, 12, 0, gl.UNSIGNED_SHORT, true);
    buffer(new Uint8Array(bin, m.index[0], m.index[1] * 4), gl.ELEMENT_ARRAY_BUFFER);
    return { count: m.index[1], low: m.low, size: m.size };
  })]));
  // each twig learns once how much candle and how much window reaches it
  const wicks = meta.flames.map((p) => [p[0], p[1], p[2] + 0.06]), NEEDLES = small ? 20 : 34;
  const sprigs = (from, vertices) => shape(() => {
    const src = from.length === 2 ? new Float32Array(bin, from[0], from[1] * 8) : new Float32Array(from); if (from.length !== 2) from = [0, src.length / 8];
    const all = new Float32Array(from[1] * 10);
    for (let i = 0; i < from[1]; i++) {
      const s = src.subarray(i * 8, i * 8 + 8), m = [(s[0] + s[3]) / 2, (s[1] + s[4]) / 2, (s[2] + s[5]) / 2]; let e = 0.25;
      for (const w of wicks) { const d = (w[0] - m[0]) ** 2 + (w[1] - m[1]) ** 2 + (w[2] - m[2]) ** 2; e += 0.075 / (d + 0.012); }
      e += 1.5 * smooth(1.5, 0.3, m[1]) * smooth(2.8, 0.8, m[2]); // the footlights reach the lower boughs in front
      all.set(s, i * 10); all[i * 10 + 8] = Math.min(e, 7); all[i * 10 + 9] = 0.25 + 0.75 * smooth(-0.3, 1, (m[1] - meta.tree[1]) / 1.0 + 0.2);
    }
    buffer(new Float32Array(vertices)); feed(0, 4, 16, 0, 0);
    buffer(all); feed(1, 3, 40, 0); feed(2, 3, 40, 12); feed(3, 2, 40, 24); feed(4, 2, 40, 32);
    return { count: from[1], each: vertices.length / 4 };
  });
  const needle = []; for (let i = 0; i < NEEDLES; i++) { const a = (i * 0.618034) % 1, w = i / NEEDLES; needle.push(-1, 0, a, w, 1, 0, a, w, 0, 1, a, w); }
  const tree = sprigs(meta.twigs, needle), boughs = sprigs(meta.limbs, needle), stick = [-1, 0, 0, 0, 1, 0, 0, 0, -1, 1, 0, 0, -1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0], limbs = sprigs(meta.limbs, stick);
  // white candles under the flames
  const wax = sprigs(meta.flames.flatMap((p) => [p[0], p[1], p[2] - 0.01, p[0], p[1], p[2] + 0.078, 1, 0.5]), stick);
  const quad = [-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1], full = shape(() => { buffer(new Float32Array(quad)); feed(0, 2, 8, 0, 0); return {}; });
  const baubles = shape(() => {
    const p = [], N = 28; for (let i = 0; i < N; i++) for (let j = 0; j < N * 2; j++) { const v = (a, b) => { const t = a / N * Math.PI, f = b / N * Math.PI; return [Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)]; }; p.push(...v(i, j), ...v(i + 1, j), ...v(i, j + 1), ...v(i, j + 1), ...v(i + 1, j), ...v(i + 1, j + 1)); }
    buffer(new Float32Array(p)); feed(0, 3, 12, 0, 0);
    const c = meta.balls.filter((b) => Math.hypot(b[0] - ICE.at[0], b[1] - ICE.at[1], b[2] - ICE.at[2]) > 0.3).flatMap((b, i) => { const r = 0.050 + 0.030 * ((i * 0.37) % 1); return [b[0], b[1], b[2] - r - 0.02, r, (i * 0.618) % 1]; });
    buffer(new Float32Array(c)); feed(1, 4, 20, 0); feed(2, 1, 20, 16); return { each: p.length / 3, count: c.length / 5 };
  });
  const fires = shape(() => {
    const f = [], add = (p, s, kind) => f.push(...p, s, kind, (f.length * 0.0618) % 1);
    for (const p of meta.flames) { add([p[0], p[1], p[2] + 0.085], 0.042, 0); add([p[0], p[1], p[2] + 0.12], 0.26, 1); }
    add(meta.candle, 0.020, 0); add([meta.candle[0], meta.candle[1], meta.candle[2] + 0.02], 0.17, 1);
    for (const p of meta.foot) add([p[0], p[1], p[2] + 0.02], 0.30, 1);
    for (const p of meta.stands) add(p, 0.14, 1);
    buffer(new Float32Array(quad)); feed(0, 2, 8, 0, 0); buffer(new Float32Array(f)); feed(1, 4, 24, 0); feed(2, 2, 24, 16); return { count: f.length / 6 };
  });
  const texture = (w, h, format, levels = 1) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, format, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const target = (w, h, samples, levels = 1) => {
    const t = texture(w, h, gl.RGBA16F, levels), f = gl.createFramebuffer(), kept = [t]; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const out = { t, f, w, h, draw: f, levels, buffers: [] };
    if (samples !== undefined) {
      if (samples) { out.draw = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, out.draw); const c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); out.buffers.push(c); }
      const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); samples ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT32F, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); out.buffers.push(d);
    }
    out.done = () => { if (samples) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, out.draw); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); } if (levels > 1) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); } };
    out.drop = () => { gl.deleteTexture(t); gl.deleteFramebuffer(f); if (out.draw !== f) gl.deleteFramebuffer(out.draw); out.buffers.forEach((b) => gl.deleteRenderbuffer(b)); };
    return out;
  };

  // ---------- the camera as the shaders see it
  const eyeOf = (k, ratio, time = 0) => {
    const c = stand(k, ratio), gaze = c.out.map((v) => -v); let side = norm(cross(gaze, Math.abs(gaze[2]) > 0.9999 ? [-Math.cos(k.turn * rad), -Math.sin(k.turn * rad), 0] : [0, 0, 1])), up = cross(side, gaze);
    const a = k.roll * rad, s = side.map((v, i) => v * Math.cos(a) + up[i] * Math.sin(a)), u = up.map((v, i) => v * Math.cos(a) - side[i] * Math.sin(a));
    return lensOf(c.eye, gaze, s, u, Math.tan(k.lens * rad / 2), ratio, c.far, k);
  };
  const lensOf = (eye, gaze, side, up, half, ratio, far, k) => {
    const near = Math.max(0.0025, Math.min(far * 0.02, 0.05), far - 40), end = far + 70;
    const v = [side[0], up[0], -gaze[0], 0, side[1], up[1], -gaze[1], 0, side[2], up[2], -gaze[2], 0, -dot(side, eye), -dot(up, eye), dot(gaze, eye), 1];
    const p = [1 / half / ratio, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, (end + near) / (near - end), -1, 0, 0, 2 * end * near / (near - end), 0];
    return { eye, gaze, side, up, half, ratio, far, k, view: new Float32Array(times(p, v)), spread: [half * ratio, half] };
  };
  // the same camera, measured in the small world
  const shrink = (c) => {
    const s = SMALL.r / GLASS.r, a = -SMALL.turn * rad, spin = (v) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]];
    return lensOf(spin(sub(c.eye, GLASS.at)).map((v, i) => v * s + SMALL.centre[i]), spin(c.gaze), spin(c.side), spin(c.up), c.half, c.ratio, c.far * s, { ...c.k, warm: 1, cold: 1, shaft: 0 });
  };
  const LIGHTS = (k, open) => {
    const w = k.warm, c = k.cold, e = [1, 0.40, 0.25], rose = [1, 0.30, 0.26], b = [0.28, 0.55, 1];
    return [[[0, 1.5, 1.5], e, 0.030 * w], [[0, 1.5, 2.8], e, 0.018 * w], [[0, -0.8, 0.7], rose, 0.020 * w], [[-2.5, -0.8, 0.7], rose, 0.010 * w], [[2.5, -0.8, 0.7], rose, 0.010 * w], [[meta.candle[0], meta.candle[1], meta.candle[2] + 0.03], e, 0.0045 * w], [[0, -0.32, 1.0], rose, 0.014 * w * open], [[0, 4.3, 3.2], b, 0.050 * c], [[-5.2, -3.35, 2.9], b, 0.026 * c]];
  };
  const I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  let width = 0, height = 0, film, other, soft, bloom, pool, blank = null, scale = 1, round = null, past = null, melt = 0;

  // everything that stands in the room, for one camera
  function world(cam, out, time, { t = 0, clip = 0, light: lamps = true, mirror = 0, bare = false, portal = null, ball = null, pooled = null, box = null } = {}) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.draw); gl.viewport(0, 0, out.w, out.h);
    if (box) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...box); }
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 100); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const open = shell(t), L = LIGHTS(cam.k, smooth(0, 0.3, open)), skip = Math.max(0, cam.far - 16);
    const u = { view: cam.view, eye: cam.eye, gaze: cam.gaze, side: cam.side, up: cam.up, spread: cam.spread, time, skip, thick: 0.008, level: [cam.k.warm, cam.k.cold], lampAt: L.flatMap((l) => l[0]), lampHue: L.flatMap((l) => l[1].map((v) => v * l[2])), clip, floorAt: meta.tree[2], pixel: 2 * cam.half / out.h, frame: [out.w, out.h, pooled ? 1 : 0, 0], pool: pooled?.t ?? blank, round };
    const put = (name, atlas, place = I) => { const m = meshes[name]; solid({ ...u, place, low: m.low, size: m.size, warm: light[atlas + '-warm'], cold: light[atlas + '-cold'], top: [meta.top[atlas + '-warm'], meta.top[atlas + '-cold']], ground: name === 'snow' ? 1 : 0 }); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); };
    const gone = cam.k.tall < 1.6 && t > 0.42 && t < 0.8 || bare;
    if (!clip) put('snow', 'snow');
    put('room', 'room'); put('desk', 'desk');
    if (!gone) for (const [name, s] of [['left', -1], ['right', 1]]) { const a = s * open, c = Math.cos(a), k = Math.sin(a), n = meta.nut; put(name, 'nut', new Float32Array([c, 0, -k, 0, 0, 1, 0, 0, k, 0, c, 0, n[0], n[1], n[2], 1])); }
    const far = cam.k.tall > 5 || cam.far > 12 || bare;
    twig({ ...u, limb: 1 }); gl.bindVertexArray(limbs.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, limbs.each, limbs.count);
    twig({ ...u, limb: 0 }); gl.bindVertexArray(tree.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, far || clip ? 3 * Math.round(NEEDLES * 0.55) : tree.each, tree.count);
    gl.bindVertexArray(boughs.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, far || clip ? 3 * Math.round(NEEDLES * 0.5) : boughs.each, boughs.count);
    twig({ ...u, limb: 2 }); gl.bindVertexArray(wax.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, wax.each, wax.count);
    if (round && !bare) { bauble(u); gl.bindVertexArray(baubles.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, baubles.each, baubles.count); }
    gl.bindVertexArray(full.v);
    if (!clip) { gl.depthFunc(gl.LEQUAL); air(u); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    if (portal) { const a = ICE.turn * rad, n = [Math.cos(a), Math.sin(a), 0], along = [-Math.sin(a), Math.cos(a), 0], away = dot(sub(cam.eye, ICE.at), n); ice({ ...u, small: portal.t, measure: portal.measure, mid: ICE.at, along, high: [0, 0, 1], r: ICE.r, near: ICE.r / Math.max(1e-4, away * 2 * cam.half) }); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    if (ball) { glass({ ...u, small: ball.t, ball: [...GLASS.at, GLASS.r], measure: GLASS.r / SMALL.r, bed: (-1.32 - SMALL.centre[2]) / SMALL.r, full: ball.full }); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    if (lamps) {
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false);
      fire(u); gl.bindVertexArray(fires.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, fires.count);
      if (!clip && !bare) {
        gl.bindVertexArray(full.v);
        snow({ ...u, mid: [0, -1, 5], reach: 15, speed: 1.6, grain: 0.022 }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, small ? 3500 : 7000);
        const near = Math.min(3, Math.max(0.25, cam.k.tall * 1.1)); if (cam.far < 9) { snow({ ...u, mid: cam.eye.map((v, i) => v + cam.gaze[i] * near * 0.8), reach: 1.6, speed: 0.10, grain: 0.0016 }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, small ? 500 : 1100); }
      }
      gl.disable(gl.BLEND); gl.depthMask(true);
    }
    gl.disable(gl.SCISSOR_TEST); out.done();
  }

  function fit() {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight, budget = small ? 0.8e6 : 1.6e6;
    const k = Math.min(dpr, Math.sqrt(budget / Math.max(1, w * h))) * scale, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
    if (W === width && H === height) return; width = canvas.width = W; height = canvas.height = H;
    for (const x of [film, other, soft, bloom, pool]) x?.drop(); if (past) gl.deleteTexture(past); past = null;
    const S = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), h2 = [W >> 1, H >> 1], h4 = [W >> 2, H >> 2];
    film = target(W, H, S); other = target(W, H, S); soft = target(...h2); bloom = target(...h4, undefined, 7); pool = target(...h2, 0, 7);
  }
  // what a glass ball sees from the front of the stage, taken once
  function lookRound() {
    const N = 256, tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 9, gl.RGBA16F, N, N);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const f = gl.createFramebuffer(), d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, N, N);
    const faces = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];
    faces.forEach(([g, u], i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, tex, 0);
      world(lensOf([0, -1.4, 2.1], g, cross(g, u), u, 1, 1, 1, { warm: 1, cold: 1, tall: 2 }), { draw: f, w: N, h: N, done() {} }, 1, { bare: true });
    });
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.deleteFramebuffer(f); gl.deleteRenderbuffer(d); round = tex;
  }

  const room = path(ROOM), glassy = path(BALL), away = (t) => { const c = stand(room(t), 1.6), a = ICE.turn * rad; return (c.eye[0] - ICE.at[0]) * Math.cos(a) + (c.eye[1] - ICE.at[1]) * Math.sin(a); };
  // the moment at which the eye itself goes through the ice
  let through = 0.6; for (let t = 0.56; t < 0.66; t += 0.00002) if (away(t) < 0.004) { through = t; break; }

  // only the part of the second picture that will be seen is worth drawing
  const around = (cam, at, r) => {
    const d = sub(at, cam.eye), z = dot(d, cam.gaze); if (z < r * 1.5) return null;
    const k = height / 2 / (cam.half * z), x = width / 2 + dot(d, cam.side) * k, y = height / 2 + dot(d, cam.up) * k, e = r * k * 1.12 + 4;
    const a = [Math.max(0, x - e), Math.max(0, y - e), Math.min(width, x + e), Math.min(height, y + e)].map(Math.round); return a[2] > a[0] && a[3] > a[1] ? [a[0], a[1], a[2] - a[0], a[3] - a[1]] : [0, 0, 1, 1];
  };
  function draw(t, time, hand = [0, 0], fade = 0) {
    fit(); gl.disable(gl.CULL_FACE);
    if (!blank) { blank = texture(1, 1, gl.RGBA8); }
    if (!round) lookRound();
    // the hand is steady while the eye goes through the ice
    const calm = t < through ? 1 - smooth(0.50, 0.555, t) : smooth(through, through + 0.05, t), ratio = width / height, sway = (k) => { const s = Math.min(1, 1 / Math.sqrt(k.tall * 0.4 + 0.4)) * calm; return { ...k, turn: k.turn + hand[0] * 4 * calm + 0.7 * s * Math.sin(time * 0.23), lift: Math.min(89.5, k.lift + hand[1] * -2.5 * calm + 0.5 * s * Math.sin(time * 0.31)), roll: k.roll + 0.3 * calm * Math.sin(time * 0.19) }; };
    const first = t < through, cam = eyeOf(sway(first ? room(t) : glassy(t)), ratio); let shown = cam, out = film;
    if (first) {
      const seen = t > 0.53;
      const next = seen && shrink(eyeOf(glassy(Math.max(0.56, t)), ratio)); if (seen) world(next, other, time, { box: around(cam, ICE.at, ICE.r * 0.75) });
      const low = cam.k.tall < 9 && cam.eye[2] > meta.tree[2] && cam.far < 14 && t < 0.52;
      if (low) mirrored(cam, time, t);
      world(cam, film, time, { t, portal: seen ? { t: other.t, measure: cam.far / next.far } : { t: blank, measure: 1 }, pooled: low ? pool : null });
    } else {
      const gone = Math.hypot(...sub(cam.eye, GLASS.at)) / GLASS.r, tiny = shrink(cam);
      if (gone <= 1) { world(tiny, film, time); shown = tiny; }
      else {
        const big = GLASS.r / Math.max(1e-3, dot(sub(GLASS.at, cam.eye), cam.gaze) * cam.half);
        if (big > 0.03) world(tiny, other, time, { box: around(cam, GLASS.at, GLASS.r) });
        world(cam, film, time, { t, ball: { t: big > 0.03 ? other.t : blank, full: smooth(1, 1.35, gone) }, portal: { t: blank, measure: 1 } });
      }
    }
    // the lens, the light that spills in it, the film
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(full.v);
    const skip = Math.max(0, shown.far - 16), most = soft.h * 0.034, u = { film: film.t, size: [soft.w, soft.h], focus: shown.far * shown.k.focus, coc: shown.k.blur / 1000 * soft.h * 1.6, skip, most, time, eye: shown.eye, gaze: shown.gaze, side: shown.side, up: shown.up, spread: shown.spread, level: [shown.k.warm, shown.k.cold], rays: shown.k.shaft, moon: [1.6, 13.5, 9.2], dusk: [-13, -6.2, 8.2] };
    gl.bindFramebuffer(gl.FRAMEBUFFER, soft.f); gl.viewport(0, 0, soft.w, soft.h); lens(u); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloom.f); gl.viewport(0, 0, bloom.w, bloom.h); bright({ soft: soft.t }); gl.drawArrays(gl.TRIANGLES, 0, 6); bloom.done();
    if (fade > 0 && melt <= 0) { past ??= texture(width, height, gl.RGBA8); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, width, height);
    final({ ...u, soft: soft.t, bloom: bloom.t, past: past ?? blank, size: [width, height], coc: u.coc, melt: past ? fade : 0 }); gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  // the polished boards need the scene seen from below the floor
  function mirrored(cam, time, t) {
    const z = meta.tree[2], flip = (v) => [v[0], v[1], -v[2]], e = [cam.eye[0], cam.eye[1], 2 * z - cam.eye[2]];
    // the mirrored camera keeps the screen's left and right, so its picture lies exactly under the floor
    const c = lensOf(e, flip(cam.gaze), flip(cam.side), flip(cam.up), cam.half, cam.ratio, cam.far, cam.k);
    world(c, pool, time, { t, clip: 1 });
  }
  const keep = () => { past ??= texture(width, height, gl.RGBA8); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, past); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height); };
  return { draw, keep, gl, get scale() { return scale; }, set scale(v) { scale = v; }, get size() { return [width, height]; }, through };
}
