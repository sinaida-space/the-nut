// The scene itself: an ice crystal grown by a physical model, drawn as cut glass, multiplied into snow, and the Earth under it. WebGL2, no libraries.
import { story, smooth, mix, EARLY, LATER, NEW_YORK, HOME, when } from './snowfall-path.js';
const CRYSTAL = { w: 542, h: 324, pad: 6, far: 521, arm: [0.0003, 0.0147, 0.042, 0.0805, 0.13, 0.1898, 0.2602, 0.3419, 0.4356, 0.5425, 0.5987, 0.6331, 0.6612, 0.6849, 0.7054, 0.7233, 0.7393, 0.7537, 0.7668, 0.7789, 0.7902, 0.8008, 0.811, 0.8208, 0.8303, 0.8395, 0.8487, 0.8576, 0.8665, 0.8754, 0.8843, 0.8932, 0.9019, 0.9105, 0.9191, 0.9277, 0.9363, 0.9449, 0.9535, 0.9621, 0.9709] };
// how long the crystal has been growing when an arm is this long
const age = (r) => { const x = Math.min(39.999, Math.max(0, r * 40)), i = Math.floor(x); return mix(CRYSTAL.arm[i], CRYSTAL.arm[i + 1], x - i); };
const FOV = 0.325, RAD = Math.PI / 180, SEEDS = 24;

const HEAD = `#version 300 es
precision highp float; precision highp int;
`;
const COMMON = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
float noise3(vec3 p) { float z = floor(p.z), f = p.z - z; f = f * f * (3. - 2. * f); return mix(noise(p.xy + z * 37.), noise(p.xy + (z + 1.) * 37.), f); }
uniform float night, flare, house;
// the dark house around the ice: a cold window in front, lamps far behind, all out of focus
float lamp(vec3 d, vec3 at, float tight) { return exp((dot(d, normalize(at)) - 1.) * tight); }
vec3 room(vec3 d, float soft) {
  float k = 1. / (1. + soft);
  vec3 c = mix(vec3(.010, .016, .044), vec3(.030, .062, .130), smoothstep(-.9, .9, d.y + .4 * d.x));
  vec3 far = vec3(0.); d = normalize(d);
  far += vec3(.34, .55, .95) * lamp(d, vec3(-.34, .30, -1.), 26. * k) * .50;
  far += vec3(.95, .26, .30) * lamp(d, vec3(.62, -.26, -1.), 38. * k) * .34;
  far += vec3(1., .46, .34) * lamp(d, vec3(-.72, -.34, -1.), 90. * k) * .42;
  far += vec3(.80, .20, .32) * lamp(d, vec3(.30, .62, -1.), 60. * k) * .22;
  far += vec3(.50, .70, 1.) * lamp(d, vec3(.10, -.70, -1.), 70. * k) * .26;
  c += far * (1. - .72 * night);
  c += vec3(.70, .85, 1.) * lamp(d, vec3(-.55, .75, .62), 34. * k) * 1.9 + vec3(.75, .88, 1.) * lamp(d, vec3(.80, .20, .70), 60. * k) * .8 + vec3(1., .50, .45) * lamp(d, vec3(.45, -.72, .50), 40. * k) * .55;
  return c * (1. + .7 * flare);
}
// what the ice sees: a dark house, tall lattice windows and hundreds of small flames, all sharp and far brighter than the air
// how wide a piece of the house one pixel sees; small lamps melt into their mean before they can flicker
float wide_ = 0.;
vec3 lights(vec3 d) {
  d = normalize(d); vec3 c = room(d, .2) * .20; float az = atan(d.x, d.z);
  float side = abs(fract(az * .9549 + .21) - .5), high = abs(d.y - .34) - .30 + side * side * 1.6, e = .008 + wide_, pane = (1. - smoothstep(-e, e, high)) * (1. - smoothstep(.162 - e, .162 + e, side));
  float bars = smoothstep(.006, .022, abs(fract((d.y * 5. + az * 3.)) - .5) * .2) * smoothstep(.006, .022, abs(fract((d.y * 5. - az * 3.)) - .5) * .2);
  c += vec3(.50, .74, 1.) * pane * (.25 + .75 * mix(bars, .72, smoothstep(.01, .06, wide_))) * 1.9;
  vec2 g = vec2(az * 6.6845, d.y * 8.), i = floor(g), f = g - i - .5 - .5 * (vec2(hash(i + 3.), hash(i + 17.)) - .5); float r = hash(i + 41.), k = 1. / (1. / 190. + 98. * wide_ * wide_), far_ = smoothstep(.05, .22, wide_);
  c += mix(mix(vec3(1., .42, .26), vec3(.72, .86, 1.), step(.55, r)) * exp(-dot(f, f) * k) * step(.35, r) * 26. * k / 190., vec3(.85, .68, .70) * .28, far_) * (.4 + .6 * house);
  return c * (1. + 1.6 * flare);
}
vec3 fire(vec3 d, vec3 n, float ior, float spread) { vec3 a = refract(d, n, ior - spread), b = refract(d, n, ior), c = refract(d, n, ior + spread); vec3 h = vec3(dot(a, a) > 0. ? lights(a).r : 0., dot(b, b) > 0. ? lights(b).g : 0., dot(c, c) > 0. ? lights(c).b : 0.); return mix(vec3(dot(h, vec3(.3, .4, .3))), h, .62); }
float mirror(float c) { return .04 + .96 * pow(1. - clamp(c, 0., 1.), 5.); }
vec3 glass(vec3 n, vec3 v, float milk) {
  float f = mirror(dot(n, v)); vec3 a = refract(-v, n, .72);
  return lights(vec3(a.xy * 1.6, a.z)) * vec3(.80, .93, 1.) * (1. - f) + lights(reflect(-v, n)) * f * 1.4 + vec3(.42, .60, .86) * milk * (.05 + .4 * max(dot(n, vec3(-.439, .683, .585)), 0.));
}`;
// one twelfth of the crystal is stored; the rest is that piece turned and mirrored
const ICE = `
uniform sampler2D ice;
vec2 fold(vec2 p) { p = abs(p); p -= 2. * max(dot(p, vec2(-.8660254, .5)), 0.) * vec2(-.8660254, .5); p = vec2(p.x, abs(p.y)); p -= 2. * max(dot(p, vec2(-.5, .8660254)), 0.) * vec2(-.5, .8660254); return vec2(p.x, abs(p.y)); }
vec4 cell(vec2 p, float lod) { vec2 q = fold(p) * ${CRYSTAL.far}. + ${CRYSTAL.pad}.; return q.x > ${CRYSTAL.w - 1}. || q.y > ${CRYSTAL.h - 1}. ? vec4(1., 0., 0., 0.) : textureLod(ice, q / vec2(${CRYSTAL.w}., ${CRYSTAL.h}.), lod); }
float blurOf(float px, float s) { return px * s * 17.; }
// x: cover, yz: slope of the surface, w: ridge height
vec4 frozen(vec2 p, float now, float px, float lod) {
  float e = max(1.4 / ${CRYSTAL.far}., px * .8);
  vec4 a = cell(p, lod), b = cell(p + vec2(e, 0.), lod), c = cell(p + vec2(0., e), lod);
  vec2 g = vec2(b.r - a.r, c.r - a.r) / e; float s = max(length(g), 1e-3), front = (now - a.r) / s * ${CRYSTAL.far}., rim = a.b * 20.;
  float cover = smoothstep(-.5, .5, front / max(.7, px * ${CRYSTAL.far}. * 1.2)), near = min(front, rim) / 7., w = clamp(near, 0., 1.);
  vec2 lean = front < rim ? -g / s : normalize(vec2(b.b - a.b, c.b - a.b) + 1e-6);
  vec2 slope = -lean * (1. - w) * (1. - w) * 1.35 - vec2(b.g - a.g, c.g - a.g) / e * .014;
  float k = a.r * 17., step_ = fract(k), rise = exp(-step_ * 5.) * smoothstep(0., .06, step_) * smoothstep(.5, .1, blurOf(px, s)); slope -= g / s * rise * .22;
  return vec4(cover, slope, a.g);
}`;
const FULL_V = `${HEAD}layout(location=0) in vec2 p; out vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, .9999, 1.); }`;

const SKY_F = `${HEAD}${COMMON}${ICE}
in vec2 uv; out vec4 o; uniform vec2 size; uniform vec3 right, upward, ahead; uniform float fov, time; uniform vec4 ball; uniform vec2 turn; uniform sampler2D land, staged; uniform float cover, lodland; uniform vec4 seedAt[${SEEDS}]; uniform float seedAge[${SEEDS}]; uniform int seeds;
const vec3 PORT = vec3(-.7277, .6534, .2087);
float shore(vec3 v, float lod) { vec2 q = vec2(atan(v.x, v.z) / 6.2831853 + .5, .5 - asin(clamp(v.y, -1., 1.)) / 3.14159265); return textureLod(land, q, lod).r; }
float hills(vec3 v) { return .55 * noise3(v * 9.) + .28 * noise3(v * 23. + 5.) + .17 * noise3(v * 61. + 11.); }
// the snow lies as packed crystals: xyz leans the facet, w is how near its edge is
vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
vec4 packed_(vec3 p) {
  vec3 i = floor(p - .5), best = vec3(0.); float a = 9., b = 9.;
  for (int k = 0; k < 8; k++) { vec3 c = i + vec3(k & 1, (k >> 1) & 1, k >> 2), h = hash3(c), q = c + .5 + (h - .5) * .7 - p; float e = dot(q, q); if (e < a) { b = a; a = e; best = h; } else if (e < b) b = e; }
  return vec4(best - .5, sqrt(b) - sqrt(a));
}
// who danced here: x a company of the country, y a school or a small stage, z only a visiting company
vec3 kinds(vec3 v, float lod) { vec2 q = vec2(atan(v.x, v.z) / 6.2831853 + .5, .5 - asin(clamp(v.y, -1., 1.)) / 3.14159265); return textureLod(staged, q, lod).rgb; }
// how deep the snow lies here: it spreads from New York with a torn edge, and only where the ballet was staged
float depth(vec3 v, vec3 who, float h) {
  float a = .06 + .27 * acos(clamp(dot(v, PORT), -1., 1.)) + .34 * (h - .5);
  return smoothstep(a, a + .10, cover * 1.30) * smoothstep(.36, .62, who.x + who.y + who.z + .10 * (h - .5));
}
void main() {
  vec2 c = (uv * 2. - 1.) * vec2(size.x / size.y, 1.); vec3 d = normalize(ahead + (right * c.x + upward * c.y) * fov);
  float fog = .62 * noise(c * 1.3 + vec2(time * .02, 0.)) + .38 * noise(c * 3.1 - vec2(time * .03, time * .01) + 4.); vec3 col = room(d, .7) * (.05 + .34 * fog * fog * 1.6) * mix(.62, 1., night) + room(d, .7) * flare * .18;
  if (house > .01) {
    // four curved tiers of candles, far out of focus
    vec3 lamps = vec3(0.);
    for (int j = 0; j < 4; j++) for (int m = 0; m < 2; m++) {
      float k = float(j), x = c.x, w = .34 - .02 * k, col_ = floor(x / w + float(m) * .5), dx = x - (col_ + .5 - float(m) * .5) * w + .12 * (hash(vec2(col_ * 3., k + float(m) * 9.)) - .5), h_ = hash(vec2(col_, k * 7. + float(m) * 31.)), mid = x - dx, y = c.y - (-.62 + k * .44) - mid * mid * (.10 + .07 * k);
      float rr = length(vec2(dx, y + .16 * (fract(h_ * 7.3) - .5))) / (.034 + .050 * h_), disc = (1. - smoothstep(.86, 1., rr)) * (.55 + .45 * smoothstep(.5, .95, rr));
      lamps += mix(vec3(.95, .42, .30), vec3(.55, .28, .42), fract(h_ * 3.7)) * disc * smoothstep(.15, 1., h_) * (.85 + .15 * sin(time * (1. + h_) + h_ * 40.));
    }
    col += lamps * .085 * house;
  }
  vec2 q = (uv - .5) * vec2(size.x / size.y, 1.) - ball.xy; float r = length(q) / ball.z;
  if (ball.w > 0.) {
    vec3 sun = normalize(vec3(-.62, .55, .46)); float lit = smoothstep(-.7, .9, dot(normalize(vec3(q, .001)), normalize(sun.xy).xyx * vec3(1., 0., 0.) + vec3(0., normalize(sun.xy).y, 0.)));
    float h = max(r - 1., 0.) * ball.z;
    col += (vec3(.16, .34, .66) * exp(-h * 15.) * .34 + vec3(.30, .50, .80) * exp(-h * 80.) * .42) * (.06 + lit) * ball.w;
    float edge = 1.2 / (size.y * ball.z), in_ = 1. - smoothstep(1. - edge, 1. + edge, r);
    if (in_ > 0.) {
      vec3 n = vec3(q / ball.z, 0.); n.z = sqrt(max(0., 1. - dot(n.xy, n.xy)));
      float ct = cos(turn.y), st = sin(turn.y), ca = cos(turn.x), sa = sin(turn.x);
      #define OWN(n) vec3((n).x * ca + ((n).z * ct - (n).y * st) * sa, (n).y * ct + (n).z * st, ((n).z * ct - (n).y * st) * ca - (n).x * sa)
      vec3 v = OWN(n), vx = OWN(normalize(n + vec3(.006, 0., 0.))), vy = OWN(normalize(n + vec3(0., .006, 0.)));
      float lod = lodland + 1.5 * smoothstep(.7, 1., r), g = smoothstep(.34, .62, shore(v, lod) + .05 * (noise3(v * 90.) - .5)), inland = shore(v, 4.5);
      float a = hills(v), ax = hills(vx), ay = hills(vy), dx, dy;
      vec3 who = kinds(v, lod); g = max(g, smoothstep(.3, .6, who.x + who.y + who.z)); float deep = depth(v, who, a); dx = depth(vx, kinds(vx, lod), ax); dy = depth(vy, kinds(vy, lod), ay);
      vec3 dye = (who.x * vec3(1.) + who.y * vec3(.16, .80, .78) + who.z * vec3(1., .30, .46)) / max(.001, who.x + who.y + who.z);
      // frost that grows out of a town, along the curve of the globe
      float rime = 0.; vec2 rough = vec2(0.); float glow = 0., town = 0.;
      for (int i = 0; i < seeds; i++) {
        vec3 k = seedAt[i].xyz; float cs = dot(v, k), z = seedAt[i].w; if (seedAge[i] <= 0.) continue;
        float ang = acos(clamp(cs, -1., 1.)); town += exp(-ang * ang * 5200.) * (.5 + .5 * sin(time * 1.3 + float(i) * 2.1) * .3); glow += exp(-ang * ang * 420.);
        if (ang > z * 1.03) continue;
        vec3 e1 = normalize(cross(vec3(.02, 1., .01), k)), e2 = cross(k, e1); vec2 p = vec2(dot(v, e1), dot(v, e2)); p *= ang / max(length(p), 1e-5) / z;
        p += .012 * (vec2(noise3(v * 20.), noise3(v * 20. + 7.)) - .5);
        float px = 1.6 / (size.y * ball.z * z) / max(n.z, .25); vec4 f = frozen(p, seedAge[i], px, clamp(log2(px * ${CRYSTAL.far}.), 0., 4.));
        if (f.x > rime) { rime = f.x; rough = f.yz; }
      }
      float snow = max(deep, rime * .92);
      vec3 bump = normalize(n - vec3((ax - a) + (dx - deep) * .10 * (1. + g), (ay - a) + (dy - deep) * .10 * (1. + g), 0.) * (3.4 * deep * (.45 + .55 * g) + 2.4 * g * (1. - deep)) - vec3(rough, 0.) * rime * (1. - deep) * .45);
      float day = smoothstep(-.18, .75, dot(n, sun)), face = max(dot(bump, sun), 0.);
      vec3 sea = vec3(.003, .007, .018) + vec3(.008, .024, .060) * day * (.5 + .7 * a) + vec3(.6, .8, 1.) * pow(max(dot(reflect(-sun, n), vec3(0., 0., 1.)), 0.), 9.) * .05;
      vec3 rock = mix(vec3(.030, .032, .046), vec3(.105, .105, .130), a) * (.25 + 1.1 * day);
      vec3 col2 = mix(sea, rock, g);
      // land under snow is deep and bright, the frozen sea stays thin, blue and cracked
      float crackle = (1. - smoothstep(0., .06, abs(noise3(v * 13. + 3.) - .5))) * .5 + (1. - smoothstep(0., .05, abs(noise3(v * 31.) - .5))) * .3;
      vec3 white = vec3(.055, .085, .170) + vec3(.86, .92, 1.) * (face * day * 1.25 + .05 * day), thin = vec3(.030, .055, .115) + vec3(.34, .47, .66) * (face * .65 + .12) * day + vec3(.25, .4, .6) * crackle * day * .35;
      vec3 cap = mix(thin, white, mix(.25, 1., g)) * mix(vec3(1.), dye, deep); col2 = mix(col2, cap, snow); 
      // frost is clear ice: the ground shows through the flat parts, the carved edges hold the light
      if (rime > .01 && deep < .99) { float carved = min(1., length(rough) * .62); vec3 cut_ = normalize(n - vec3(rough, 0.) * .55), clear = col2 * .75 + vec3(.05, .10, .20) * (.4 + day) + lights(reflect(vec3(0., 0., -1.), cut_)) * (.10 + .5 * carved) + vec3(.80, .92, 1.) * carved * (.10 + .85 * day * max(dot(cut_, sun), 0.) + .22 * day); col2 = mix(col2, clear, rime * (1. - deep)); }
      vec3 w = v * 210.; float spark = step(.985, hash(floor(w.xy + w.z * 17.))) * pow(.5 + .5 * sin(time * 1.7 + 60. * hash(floor(w.xz)) + turn.x * 40.), 18.);
      col2 += vec3(.9, .96, 1.) * spark * snow * day * .9;
      if (deep > .01) {
        float fine = smoothstep(.10, .24, ball.z); vec4 big_ = packed_(v * 24.), little = packed_(v * 44.);
        #define LEAN(h, k) reflect(vec3(0., 0., -1.), normalize(n + (h) * (k)))
        vec3 gleam = lights(LEAN(big_.xyz, .95)) * .34 + lights(LEAN(little.xyz, 1.2)) * .40 * fine; float seam = (1. - smoothstep(0., .07, big_.w)) * .55 + (1. - smoothstep(0., .10, little.w)) * .22 * fine;
        vec3 water = mix(vec3(.30, .52, 1.) * .62, vec3(1.), g);
        col2 = mix(col2, col2 * water * (.80 + .34 * big_.x + .20 * little.y) + (gleam * vec3(.80, .93, 1.) * (.45 + .75 * day)) * mix(vec3(1.), dye, .8) + vec3(.30, .58, 1.) * dye * seam * (.16 + .42 * day), deep);
        // the line where the snow arrives burns cold, and light stays inside the ice behind it
        col2 += vec3(.36, .70, 1.) * deep * (1. - deep) * 4. * (.55 + .8 * noise3(v * 30.)) * .85 + vec3(.05, .14, .34) * dye * deep * (1. - day) * (.4 + .9 * noise3(v * 6. + time * .05));
      }
      col2 += vec3(1., .42, .30) * (town * 3.4 + glow * (.34 + .50 * deep)) * (1. - .40 * day);
      float rim = pow(r, 9.); col2 = mix(col2, vec3(.22, .40, .70) * (.08 + 1.1 * lit), rim * .42);
      col = mix(col, col2, in_ * ball.w);
    }
  }
  o = vec4(col, 1.);
}`;

const FLAKE_V = `${HEAD}layout(location=0) in vec2 p; layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec4 k; uniform mat4 view; out vec2 q; out vec3 at; flat out mat3 face; flat out vec4 kind; flat out float big;
void main() {
  float cx = cos(b.x), sx = sin(b.x), cy = cos(b.y), sy = sin(b.y), cz = cos(b.z), sz = sin(b.z);
  face = mat3(cy, 0., -sy, sx * sy, cx, sx * cy, cx * sy, -sx, cx * cy) * mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.);
  float room_ = 1.03 + k.y * 2.; q = p * room_; at = a.xyz + face * vec3(q * a.w, 0.); big = a.w; kind = vec4(b.w, k.xyz); gl_Position = view * vec4(at, 1.);
}`;
// kind: age, light, softness, own arms or not
const FLAKE_F = `${HEAD}${COMMON}${ICE}
in vec2 q; in vec3 at; flat in mat3 face; flat in vec4 kind; flat in float big; out vec4 o; uniform vec3 eye; uniform float arms[6], pixel, time;
void main() {
  if (dot(q, q) > 1.1 && kind.z < .01) discard;
  vec3 v = normalize(eye - at); float now = kind.x, soft = kind.z;
  if (kind.w > .5) { float f = atan(q.y, q.x) * .9549297 + 6., i = floor(f), w = smoothstep(.32, .68, f - i); now = mix(arms[int(i) % 6], arms[(int(i) + 1) % 6], w); }
  float px = pixel * distance(eye, at) / big / max(.3, abs(dot(face[2], v))) + soft, lod = clamp(log2(px * ${CRYSTAL.far}. * .9), 0., 6.);
  vec4 f = frozen(q, now, px, lod); if (soft > .004) { float w = .05 + soft * 1.6; f.x = (1. - smoothstep(now - w, now + w, cell(q, lod).r)) * (1. - smoothstep(.72, 1.02, length(q))) / (1. + soft * soft * 260.); }
  if (f.x < .004) discard;
  vec3 up = face[2] * sign(dot(face[2], v)), n = normalize(up + face[0] * f.y * .9 + face[1] * f.z * .9); wide_ = min(.4, px * 22. + .30 * length(fwidth(n)));
  float ridge = f.w, milk = .07 + .85 * ridge * ridge + .16 * noise(q * 70.) + .5 * dot(f.yz, f.yz);
  vec3 c; float calm = 1. - smoothstep(.0006, .0022, px);
  if (kind.w > .2) {
    #define CARVED(q) (up * 1. + (face[0] * (q).y + face[1] * (q).z) * 1.15)
    n = normalize(CARVED(f)); float m = mirror(dot(n, v)); c = lights(reflect(-v, n)) * m * 1.3;
    vec3 d = refract(-v, n, .763), pass = vec3(.86, .95, 1.) * (1. - m); vec2 at_ = q; float dir = -1.;
    for (int i = 0; i < 3; i++) {
      vec3 own = d * face; at_ += own.xy / max(abs(own.z), .25) * .020; vec4 g = frozen(at_, now, px * 1.3, lod);
      vec3 wall = normalize(dir * up + (face[0] * g.y + face[1] * g.z) * .95 * (.3 + .7 * g.x)); float m2 = mirror(dot(d, wall)); vec3 out_ = fire(d, -wall, 1.31, .018); if (dot(refract(d, -wall, 1.31), vec3(1.)) == 0.) m2 = 1.;
      c += out_ * pass * (1. - m2); pass *= mix(m2, 1., .06) * vec3(.88, .95, 1.); d = reflect(d, wall); dir = -dir;
    }
    c += lights(d) * pass * .4 + vec3(.40, .60, .90) * (.018 + .10 * ridge * ridge);
    float back = kind.w < .5 ? 1. : night; c *= vec3(.80, .97, 1.20);
    // one wide light glides over the whole crystal, too broad to flicker
    vec3 broad = normalize(up + (n - up) * .35); c += vec3(.45, .72, 1.05) * pow(max(dot(broad, normalize(vec3(.55 * sin(time * .22), .35 + .2 * sin(time * .17), .8))), 0.), 40.) * .32;
    c = c * (1. + .5 * back) + back * vec3(.30, .48, .80) * (.10 + .5 * dot(f.yz, f.yz));
  } else c = glass(n, v, milk);
  // the second face of the plate, seen through the first
  vec4 g = frozen(q + v.xy * .010, now, px * 1.5, lod + .7); c += vec3(.55, .75, 1.) * pow(length(g.yz), 2.) * .05 * g.x;
  vec2 s = floor(q * 260.); float spark = step(.993, hash(s)) * pow(max(0., sin(40. * hash(s + 9.) + dot(up, vec3(23., 31., 0.)))), 24.); c += vec3(.9, .96, 1.) * spark * 1.4 * calm * (1. - smoothstep(0., .02, soft));
  o = vec4(c * kind.y, 1.) * f.x * clamp(kind.y * 1.4, 0., 1.);
}`;

// The first crystal is set from cut stones. Every stone is convex, so a ray is followed through its real facets.
const SIDES = 23, KINDS = 5;
const SHARD_V = `${HEAD}layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec4 mid; layout(location=3) in vec4 rnd; uniform mat4 view; uniform mat3 face; uniform vec4 body; uniform float split, version, bodyLeft; out vec3 own, at; flat out vec3 no; flat out mat3 pose; flat out int kind; flat out vec4 rest; flat out float loose;
mat3 spin(vec3 a, float t) { float c = cos(t), s = sin(t), k = 1. - c; return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k); }
void main() {
  kind = int(n.w + .5); float free = kind == 0 ? 0. : 1., hair = smoothstep(0., .12, split) * free, s = free * max(0., (split - .10 - .16 * rnd.x) / (1. - .10 - .16 * rnd.x)); s = pow(s, 1.55);
  vec3 out_ = kind == 0 ? vec3(0.) : normalize(vec3(mid.xy, 0.)); float c = cos(mid.w), z = sin(mid.w);
  mat3 r = spin(normalize(rnd.yzw * 2. - 1.), s * (2.2 + 3. * rnd.x) + hair * .05 * (rnd.y - .5)) * mat3(c, z, 0., -z, c, 0., 0., 0., 1.);
  float whole = (kind == 0 ? mix(1., bodyLeft, version) : 1. - smoothstep(.86, 1., split)); vec3 q = r * p * whole + mid.xyz;
  q += out_ * (hair * (.006 + .007 * rnd.z) + s * (.30 + .75 * rnd.y)) + vec3(0., 0., s * (rnd.z * 1.25 - .35));
  at = body.xyz + face * q * body.w; at.y -= s * s * mix(.22, 1.1, version); own = p; no = n.xyz; pose = face * r; rest = mid; loose = s; gl_Position = view * vec4(at, 1.);
}`;
const SHARD_F = `${HEAD}${COMMON}
in vec3 own, at; flat in vec3 no; flat in mat3 pose; flat in int kind; flat in vec4 rest; flat in float loose; out vec4 o; uniform vec3 eye; uniform float split, heart; uniform vec4 cuts[${SIDES * KINDS}]; uniform float counts[${KINDS}];
// edges are ground a little, so each one catches a light of its own
vec3 ground(vec3 p, vec3 n, int first, int last) { float near = 1.; vec3 m = n; for (int i = first; i < last; i++) { vec4 w = cuts[i]; if (dot(w.xyz, n) > .999) continue; float e = w.w - dot(w.xyz, p); if (e < near) { near = e; m = w.xyz; } } return normalize(n + m * .8 * (1. - smoothstep(.0002, .0016, near)) + .012 * (vec3(noise(p.xy * 160.), noise(p.yx * 160. + 9.), 0.) - .5)); }
void main() {
  int first = kind * ${SIDES}, last = first + int(counts[kind] + .5); vec3 v = normalize(eye - at), d = -v * pose, p = own, n = ground(p, no, first, last);
  float m = mirror(dot(-d, n)); vec3 c = lights(pose * reflect(d, n)) * m * 1.3, pass = vec3(1. - m); d = refract(d, n, .66); float ca = cos(rest.w), sa = sin(rest.w); vec3 middle = -vec3(ca * rest.x + sa * rest.y, ca * rest.y - sa * rest.x, 0.);
  for (int i = 0; i < 4; i++) {
    float far = 9.; vec3 w = -d; for (int k = first; k < last; k++) { float a = dot(cuts[k].xyz, d); if (a > 1e-4) { float t = (cuts[k].w - dot(cuts[k].xyz, p)) / a; if (t < far) { far = t; w = cuts[k].xyz; } } }
    // a small warm light is held in the middle, and the stones carry it outwards
    far = max(far, 0.); float r = length(p + d * clamp(dot(middle - p, d), 0., far) - middle); c += pass * vec3(1., .40, .25) * heart * (exp(-r * r * 5200.) * 1.5 + exp(-r * 30.) * .10) * (1. - min(1., loose * 4.));
    p += d * far; pass *= exp(-far * vec3(3.4, 1.4, .5)); w = ground(p, w, first, last);
    vec3 out_ = refract(d, -w, 1.515); float m2 = dot(out_, out_) > 0. ? mirror(dot(out_, w)) : 1.;
    // colours part at the first two walls, deeper light is already mixed
    if (m2 < 1.) c += (i < 2 ? fire(pose * d, -(pose * w), 1.515, .024) : lights(pose * out_)) * pass * (1. - m2); pass *= m2; d = reflect(d, w);
    if (max(pass.r, pass.b) < .03) break;
  }
  c += lights(pose * d) * pass * .35; o = vec4(c, 1.);
}`;

const DUST_V = `${HEAD}layout(location=0) in vec2 p; uniform mat4 view; uniform vec3 side, up, eye; uniform float time, amount, drop, pixel, reach; out vec2 q; flat out float hue;
uvec3 pcg(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
void main() {
  vec3 r = vec3(pcg(uvec3(uint(gl_InstanceID), 7u, 77u))) / 4294967295., s = vec3(pcg(uvec3(uint(gl_InstanceID), 9u, 13u))) / 4294967295.;
  vec3 a = (r * 2. - 1.) * reach; a.y += (drop * 1.3 - time * .045 * (.5 + s.x)) * reach * .3; a.x += sin(time * (.2 + s.y * .3) + s.z * 6.) * .05 * reach; a.y = mod(a.y + reach, reach * 2.) - reach; a += vec3(0., 0., eye.z - reach * 1.02);
  float d = distance(eye, a), own = reach * .0016 * (.5 + 1.4 * s.z * s.z), blur = reach * .011 * abs(1. - d / (reach * .9)) * .55, w = max(own + blur, pixel * d * .9); hue = (own * own) / (w * w) * smoothstep(0., .1 * reach, d) * step(float(gl_InstanceID), amount) * (1. - smoothstep(.8, 1., abs(a.y / reach)));
  q = p; gl_Position = view * vec4(a + (side * p.x + up * p.y) * w, 1.);
}`;
const DUST_F = `${HEAD}in vec2 q; flat in float hue; out vec4 o; void main() { float r = dot(q, q); o = vec4(vec3(.62, .78, 1.) * hue * (1. - smoothstep(.35, 1., r)) * 1.5, 0.); }`;

// the glitter of 1954: small mirrors thrown out of the crystal, turning, falling and going out
const GLITTER_V = `${HEAD}layout(location=0) in vec2 p; uniform mat4 view; uniform vec3 side, up, eye; uniform float time, blast, pixel; out vec2 q; flat out vec3 shine;
uvec3 pcg(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
void main() {
  vec3 r = vec3(pcg(uvec3(uint(gl_InstanceID), 19u, 54u))) / 4294967295., s = vec3(pcg(uvec3(uint(gl_InstanceID), 2u, 1954u))) / 4294967295.;
  float a = r.x * 6.2831853, z = r.y * 2. - 1., speed = mix(.35, 2.6, s.x * s.x), out_ = 1. - exp(-blast * mix(5., 9., s.y));
  vec3 d = vec3(cos(a) * sqrt(1. - z * z), sin(a) * sqrt(1. - z * z), z * .55), at = d * (.10 + speed * out_) + vec3(.03 * sin(time * .7 + s.z * 30.), -.55 * blast * blast * (.4 + s.y), 0.);
  float far = distance(eye, at), turn = time * mix(1.2, 5., s.z) + blast * 40. * (.4 + s.y) + r.z * 60., flash = pow(abs(sin(turn)), 14.), own = mix(.0020, .0072, r.z * r.z * r.z) * (1. + 1.6 * flash), w = max(own, pixel * far * 1.1);
  float live = smoothstep(0., .015, blast) * (1. - smoothstep(.45 + .5 * s.z, .55 + .5 * s.z, blast)) * smoothstep(.12, .4, far);
  shine = mix(mix(vec3(.62, .80, 1.), vec3(1.), s.y), vec3(1., .46, .60), step(.80, s.z)) * (.22 + 5. * flash) * live * min(1., own * own / (w * w) * 1.4 + .1);
  float c = cos(r.z * 6.), n = sin(r.z * 6.); q = p; vec2 k = mat2(c, n, -n, c) * p * w * 3.; gl_Position = live > 0. ? view * vec4(at + side * k.x + up * k.y, 1.) : vec4(2., 2., 2., 1.);
}`;
const GLITTER_F = `${HEAD}in vec2 q; flat in vec3 shine; out vec4 o; void main() { vec2 a = abs(q); float body_ = 1. - smoothstep(.22, .34, a.x + a.y), ray = max(0., 1. - a.x) * exp(-a.y * 26.) + max(0., 1. - a.y) * exp(-a.x * 26.); o = vec4(shine * (body_ + .35 * ray * ray), 0.); }`;

const BRIGHT_F = `${HEAD}in vec2 uv; out vec4 o; uniform sampler2D film; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += min(texture(film, uv + (vec2(i & 1, i >> 1) - .5) * px * 2.).rgb, vec3(8.)); c /= 4.; float l = max(c.r, max(c.g, c.b)); o = vec4(c * smoothstep(.22, 1.2, l), 1.); }`;
const FINAL_F = `${HEAD}in vec2 uv; out vec4 o; uniform sampler2D film, bloom, past; uniform float time, melt;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 agx(vec3 v) {
  v = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * v;
  v = clamp((log2(max(v, 1e-6)) + 12.47393) / 16.5, 0., 1.); vec3 a = v * v, b = a * a;
  v = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232;
  float l = dot(v, vec3(.2126, .7152, .0722)); v = l + 1.3 * (pow(max(v, 0.), vec3(1.36)) - l);
  return clamp(mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * v, 0., 1.);
}
vec3 wide(float lod) { vec2 t = 1. / vec2(textureSize(bloom, int(lod))); vec3 c = vec3(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) c += textureLod(bloom, uv + vec2(x, y) * t * .85, lod).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); return c / 16.; }
void main() {
  vec2 c = uv - .5; float r2 = dot(c, c); vec3 col = vec3(texture(film, uv - c * .005 * r2).r, texture(film, uv).g, texture(film, uv + c * .005 * r2).b);
  col += (wide(1.) * .30 + wide(2.) * .28 + wide(3.) * .26 + wide(4.) * .24 + wide(5.) * .20) * .34; col *= 1. - .9 * smoothstep(.14, .8, r2); col = agx(col * 1.9);
  vec2 s = mod(floor(time * 24.), 512.) * vec2(37., 113.); float l = dot(col, vec3(.3, .6, .1)), g = hash(gl_FragCoord.xy + s) + .5 * hash(gl_FragCoord.xy * .6 + s + 71.) - .75; col += g * (.014 + .06 * l * (1. - l));
  if (melt > 0.) col = mix(col, texture(past, uv).rgb, melt); o = vec4(col, 1.);
}`;

const rng = (n) => () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// The outlines of the stones, each lying along x, and their half height.
const STONES = [
  { edge: [0, 1, 2, 3, 4, 5].map((i) => [Math.cos(i * 60 * RAD) * 0.073, Math.sin(i * 60 * RAD) * 0.073]), high: 0.026, flat: 0.5 },
  { edge: [[-0.106, -0.030], [-0.012, -0.040], [0.066, -0.027], [0.146, 0], [0.066, 0.027], [-0.012, 0.040], [-0.106, 0.030]], high: 0.027, flat: 0.92 },
  { edge: [[-0.058, 0], [-0.008, -0.0185], [0.026, -0.0150], [0.062, 0], [0.026, 0.0150], [-0.008, 0.0185]], high: 0.017, flat: 0.9 },
  { edge: [[-0.036, 0], [-0.004, -0.0125], [0.040, 0], [-0.004, 0.0125]], high: 0.012, flat: 0.95 },
  { edge: [[-0.036, -0.012], [0.004, -0.022], [0.048, 0], [0.004, 0.022], [-0.036, 0.012]], high: 0.018, flat: 0.8 },
];
const facets = ({ edge, high, flat }) => {
  const list = [], girdle = high * 0.16, inner = Math.min(...edge.map((p, i) => { const q = edge[(i + 1) % edge.length], n = unit([q[1] - p[1], p[0] - q[0], 0]); return n[0] * p[0] + n[1] * p[1]; })), slope = (high - girdle) / (inner * flat);
  edge.forEach((p, i) => { const q = edge[(i + 1) % edge.length], n = unit([q[1] - p[1], p[0] - q[0], 0]), w = n[0] * p[0] + n[1] * p[1]; list.push([...n, w]); for (const z of [1, -1]) { const m = unit([n[0] * slope, n[1] * slope, z]); list.push([...m, m[0] * p[0] + m[1] * p[1] + m[2] * girdle * z]); } });
  list.push([0, 0, 1, high * 0.93], [0, 0, -1, high * 0.93]); return list;
};
// corners of a stone: wherever three facets meet and no other cuts them off
const corners = (list) => list.map((f, i) => {
  const found = [];
  list.forEach((g, j) => list.forEach((h, k) => { if (j === i || k <= j || k === i) return; const a = cross(g, h), det = dot(f.slice(0, 3), a); if (Math.abs(det) < 1e-7) return; const b = cross(h, f), c = cross(f, g), p = [0, 1, 2].map((x) => (f[3] * a[x] + g[3] * b[x] + h[3] * c[x]) / det); if (list.every((w) => dot(w.slice(0, 3), p) <= w[3] + 1e-7) && !found.some((q) => Math.hypot(...sub(p, q)) < 1e-6)) found.push(p); }));
  if (found.length < 3) return []; const n = f.slice(0, 3), mid = [0, 1, 2].map((x) => found.reduce((s, p) => s + p[x], 0) / found.length), u = unit(sub(found[0], mid)), v = cross(n, u);
  return found.map((p) => [Math.atan2(dot(sub(p, mid), v), dot(sub(p, mid), u)), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
});
// A six-armed star of thirty-seven stones around one core.
export function pieces() {
  const R = rng(1892), list = [{ kind: 0, mid: [0, 0], turn: 0 }];
  for (let i = 0; i < 6; i++) {
    const a = i * 60, put = (kind, along, off, angle) => { const c = Math.cos(a * RAD), z = Math.sin(a * RAD); list.push({ kind, mid: [along * c - off * z, along * z + off * c], turn: (a + angle) * RAD }); };
    put(1, 0.170, 0, 0); for (const y of [1, -1]) { put(2, 0.188, y * 0.066, y * 60); put(3, 0.262, y * 0.042, y * 60); } put(4, 0.108 * Math.cos(30 * RAD), 0.108 * Math.sin(30 * RAD), 30);
  }
  return list.map((p) => ({ ...p, rnd: [R(), R(), R(), R()] }));
}

export async function snowfall(canvas, home = 'media/snowfall/', version = 1) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))) return null;
  gl.getExtension('OES_texture_float_linear');
  const small = Math.min(innerWidth, innerHeight) < 600;
  const [raw, bits, runs, names] = await Promise.all([home + 'crystal.bin', 'data/land.bin', 'data/stagings.bin', 'data/stagings.json'].map((u) => fetch(u).then((r) => { if (!r.ok) throw Error(u); return r.arrayBuffer(); }))).then((b) => b.map((x) => new Uint8Array(x)));
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace('[0]', '')] = [gl.getUniformLocation(p, u.name), u.type]; }
    const put = { [gl.FLOAT]: (l, v) => (v.length ? gl.uniform1fv(l, v) : gl.uniform1f(l, v)), [gl.INT]: (l, v) => gl.uniform1i(l, v), [gl.FLOAT_VEC2]: (l, v) => gl.uniform2fv(l, v), [gl.FLOAT_VEC3]: (l, v) => gl.uniform3fv(l, v), [gl.FLOAT_VEC4]: (l, v) => gl.uniform4fv(l, v), [gl.FLOAT_MAT3]: (l, v) => gl.uniformMatrix3fv(l, false, v), [gl.FLOAT_MAT4]: (l, v) => gl.uniformMatrix4fv(l, false, v) };
    return (values) => { gl.useProgram(p); let n = 0; for (const name in at) { const [l, type] = at[name], v = values[name]; if (type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, v ?? null); gl.uniform1i(l, n++); } else if (v !== undefined) put[type](l, v); } };
  };
  const sky = program(FULL_V, SKY_F), flake = program(FLAKE_V, FLAKE_F), shard = program(SHARD_V, SHARD_F), dust = program(DUST_V, DUST_F), glitter = program(GLITTER_V, GLITTER_F), bright = program(FULL_V, BRIGHT_F), final = program(FULL_V, FINAL_F);
  const texture = (w, h, inner, levels = 1, wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, inner, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  // the crystal as half floats, so the moment of freezing stays smooth between cells
  const bag = new DataView(new ArrayBuffer(4)), half = (x) => { bag.setFloat32(0, x); const b = bag.getUint32(0), e = (b >> 23 & 255) - 112; return e <= 0 ? 0 : e << 10 | b >> 13 & 1023; };
  const cells = new Uint16Array(CRYSTAL.w * CRYSTAL.h * 4), bytes = Array.from({ length: 256 }, (_, i) => half(i / 255));
  for (let i = 0; i < raw.length; i += 4) { cells[i] = half((raw[i] * 256 + raw[i + 1]) / 65535); cells[i + 1] = bytes[raw[i + 2]]; cells[i + 2] = bytes[raw[i + 3]]; }
  const ice = texture(CRYSTAL.w, CRYSTAL.h, gl.RGBA16F, 7); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, CRYSTAL.w, CRYSTAL.h, gl.RGBA, gl.HALF_FLOAT, cells); gl.generateMipmap(gl.TEXTURE_2D);
  const coast = new Uint8Array(1440 * 720); for (let i = 0; i < coast.length; i++) coast[i] = bits[i >> 3] >> (i & 7) & 1 ? 255 : 0;
  const land = texture(1440, 720, gl.R8, 8, gl.REPEAT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1440, 720, gl.RED, gl.UNSIGNED_BYTE, coast); gl.generateMipmap(gl.TEXTURE_2D);

  // the sheet of countries: which one lies in every cell, and what is known of it
  const countries = JSON.parse(new TextDecoder().decode(names)), cellOf = new Uint8Array(1440 * 720), kind = new Uint8Array(1440 * 720 * 4);
  for (let i = 0, to = 0; i < runs.length;) { const who = runs[i++]; let n = 0, s = 0, b; do { b = runs[i++]; n |= (b & 127) << s; s += 7; } while (b > 127); cellOf.fill(who, to, to += n); }
  for (let i = 0; i < cellOf.length; i++) { const c = cellOf[i], lane = c === 254 ? 0 : ['season', 'local', 'tour'].indexOf(countries[c - 1]?.[1]); if (lane >= 0) kind[i * 4 + lane] = 255; }
  const staged = texture(1440, 720, gl.RGBA8, 8, gl.REPEAT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1440, 720, gl.RGBA, gl.UNSIGNED_BYTE, kind); gl.generateMipmap(gl.TEXTURE_2D);

  const feed = (i, n, stride, at, each = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at); gl.vertexAttribDivisor(i, each); };
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const full = gl.createVertexArray(); gl.bindVertexArray(full); feed(0, 2, 0, 0);
  const many = gl.createVertexArray(), row = new Float32Array(900 * 12), rows = gl.createBuffer(); gl.bindVertexArray(many); gl.bindBuffer(gl.ARRAY_BUFFER, quad); feed(0, 2, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, rows); gl.bufferData(gl.ARRAY_BUFFER, row.byteLength, gl.DYNAMIC_DRAW); feed(1, 4, 48, 0, 1); feed(2, 4, 48, 16, 1); feed(3, 4, 48, 32, 1);
  const mesh = [], stones = STONES.map(facets), shapes = stones.map(corners), cuts = new Float32Array(SIDES * KINDS * 4), counts = stones.map((s) => s.length); stones.forEach((s, k) => cuts.set(s.flat(), k * SIDES * 4));
  for (const { kind, mid, turn, rnd } of pieces()) shapes[kind].forEach((ring, i) => { for (let j = 1; j < ring.length - 1; j++) for (const p of [ring[0], ring[j], ring[j + 1]]) mesh.push(...p, ...stones[kind][i].slice(0, 3), kind, ...mid, 0, turn, ...rnd); });
  const shards = gl.createVertexArray(); gl.bindVertexArray(shards); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW); feed(0, 3, 60, 0); feed(1, 4, 60, 12); feed(2, 4, 60, 28); feed(3, 4, 60, 44);
  gl.bindVertexArray(null);

  // two casts of sixty small crystals, and the snow behind them
  const R = rng(1954), cast = Array.from({ length: 120 }, (_, i) => ({ ring: i % 2, a: (i >> 1) / 60 * 6.2832 + R() * 0.05, r: R(), z: R() - 0.5, spin: R() * 6, tilt: [R() * 2 - 1, R() * 2 - 1], age: 0.6 + 0.37 * R(), size: 0.07 + 0.06 * R(), late: R() }));
  const crowd = Array.from({ length: small ? 260 : 520 }, (_, i) => ({ clear: i % 22 === 0, at: [R() * 2 - 1, R() * 2 - 1, R()], spin: R() * 6, tilt: [R() * 2 - 1, R() * 2 - 1], age: 0.57 + 0.4 * R(), size: 0.05 + 0.09 * R() ** 2, late: R() }));

  let width = 0, height = 0, scale = 1, film, bloom, past = null;
  const target = (w, h, samples, levels = 1) => {
    const t = texture(w, h, gl.RGBA16F, levels), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    let m = null, bufs = []; if (samples) { m = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, m); for (const [kind, at] of [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, kind, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, b); bufs.push(b); } }
    return { t, f, m, w, h, drop() { gl.deleteTexture(t); gl.deleteFramebuffer(f); if (m) gl.deleteFramebuffer(m); bufs.forEach((b) => gl.deleteRenderbuffer(b)); } };
  };
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(Math.min(devicePixelRatio || 1, 2), Math.sqrt((small ? 0.8e6 : 1.7e6) / Math.max(1, w * h))) * scale, W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k));
    if (W === width && H === height) return; width = canvas.width = W; height = canvas.height = H; film?.drop(); bloom?.drop(); if (past) gl.deleteTexture(past); past = null;
    film = target(W, H, Math.min(4, gl.getParameter(gl.MAX_SAMPLES))); bloom = target(Math.max(64, W >> 2), Math.max(64, H >> 2), 0, 6);
  }
  const place = (s, hand, time) => {
    const a = (s.swing + hand[0] * 4 + Math.sin(time * 0.21) * 1.2) * RAD, b = (s.lean + hand[1] * -3 + Math.sin(time * 0.27) * 0.9) * RAD;
    const eye = [0, -s.lift * 1, s.dist], ahead = [0, 0, -1], side = [1, 0, 0], up = [0, 1, 0], ratio = width / height, n = 0.02, f = 200, k = 1 / FOV;
    const proj = [k / ratio, 0, 0, 0, 0, k, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0], view = new Float32Array(16);
    for (let c = 0; c < 4; c++) { const v = c < 3 ? [c === 0, c === 1, c === 2].map(Number) : eye.map((x) => -x); for (let r = 0; r < 4; r++) view[c * 4 + r] = proj[r] * v[0] + proj[4 + r] * v[1] + proj[8 + r] * v[2] + (c === 3 ? proj[12 + r] : 0); }
    return { a, b, z: s.spin * RAD, eye, ahead, side, up, view, ratio };
  };
  const facing = (x, y, z) => { const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z), A = [cy, 0, -sy, sx * sy, cx, sx * cy, cx * sy, -sx, cx * cy], B = [cz, sz, 0, -sz, cz, 0, 0, 0, 1], o = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o.push(A[r] * B[c * 3] + A[3 + r] * B[c * 3 + 1] + A[6 + r] * B[c * 3 + 2]); return o; };
  const globeAt = ([lon, lat]) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
  // from a town to its place on the screen, and whether it faces us
  const onScreen = (at, s, ratio) => { const v = globeAt(at), t = s.ball.turn * RAD, p = s.ball.tip * RAD, x = v[0] * Math.cos(t) - v[2] * Math.sin(t), z = v[2] * Math.cos(t) + v[0] * Math.sin(t), y = v[1] * Math.cos(p) - z * Math.sin(p), w = z * Math.cos(p) + v[1] * Math.sin(p); return [0.5 + (s.ball.x + x * s.ball.r) / ratio, 0.5 - (s.ball.y + y * s.ball.r), w]; };

  function draw(t, time, hand = [0, 0], fade = 0) {
    fit(); const ratio = width / height, s = story(t, version, ratio), c = place(s, hand, time), pixel = 2 * FOV / height;
    s.ball.turn += look[0]; s.ball.tip = Math.max(-75, Math.min(75, s.ball.tip + look[1])); ball = { ...s.ball, ratio };
    const u = { ice, land, staged, night: s.night, flare: s.flare, house: s.house, size: [width, height], right: c.side, upward: c.up, ahead: c.ahead, fov: FOV, time, view: c.view, side: c.side, up: c.up, eye: c.eye, pixel };
    gl.bindFramebuffer(gl.FRAMEBUFFER, film.m); gl.viewport(0, 0, width, height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    const spots = new Float32Array(SEEDS * 4), ages = new Float32Array(SEEDS); s.seeds.slice(0, SEEDS).forEach((x, i) => { spots.set([...globeAt(x.at), x.size], i * 4); ages[i] = x.grow <= 0 ? 0 : age(0.02 + 0.98 * x.grow ** 1.25); });
    gl.bindVertexArray(full); sky({ ...u, ball: [s.ball.x, s.ball.y, s.ball.r, s.ball.show], turn: [s.ball.turn * RAD, s.ball.tip * RAD], cover: s.cover, lodland: Math.max(0, Math.log2(720 / (height * s.ball.r * 3.1416)) + 0.6), seedAt: spots, seedAge: ages, seeds: Math.min(SEEDS, s.seeds.length) }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const body = facing(c.b, c.a, c.z);
    if (s.split < 0.999 && s.body > 0) { gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(shards); shard({ ...u, face: body, body: [0, 0, 0, 1], split: s.split, version: version - 1, bodyLeft: s.body, heart: s.heart, cuts, counts }); gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 15); gl.disable(gl.DEPTH_TEST); }
    // every crystal of the picture, far ones first
    const list = [], blur = (z, own) => Math.min(0.16, Math.abs(1 - s.dist / Math.max(0.05, s.dist - z)) * 0.016 * s.dist / own) * (s.kids > 0 || s.swarm > 0 ? 1 : 0);
    if (s.body * s.grown > 0.004) list.push([0, 0, 0, 1, c.b, c.a, c.z, 1, 1, 0, 1, 0]);
    if (s.kids > 0) for (const k of cast) {
      const g = smooth(k.late * 0.35, 0.65 + k.late * 0.35, s.kids), way = k.ring ? -1 : 1, a = k.a + way * (time * 0.05 + (t - 0.52) * 9), r = mix(0.1, k.ring ? 1.42 : 1.16, g) + (k.r - 0.5) * 0.16, x = Math.cos(a) * r, y = Math.sin(a) * r, z = (k.z * 0.4 + 0.22 * way * Math.sin(a + 1)) * g;
      const cb = Math.cos(c.b * 0.7), sb = Math.sin(c.b * 0.7), own = k.size * g * (1 - smooth(0.82, 0.88, t)); if (own < 0.002) continue;
      const Y = y * cb - z * sb, Z = z * cb + y * sb; if (s.dist - Z < 0.1) continue;
      list.push([x, Y, Z, own, k.tilt[0] * 0.8 + time * 0.1 * k.tilt[1], k.tilt[1] * 0.8, k.spin + time * 0.12 * way, age(0.05 + 0.95 * k.age * g), 1.5, blur(Z, own), 0, 0]);
    }
    if (s.swarm > 0) for (const k of crowd) {
      const g = smooth(k.late * 0.7, k.late * 0.7 + 0.3, s.swarm) * (1 - smooth(0.93, 1, t) * 0.55); if (g <= 0) continue;
      const deep = mix(-9, s.dist < 9 ? s.dist * 0.72 : 6, k.at[2]), away = Math.min(s.dist, 9) - deep, span = away * FOV * 1.25 + 0.3, x = k.at[0] * span * Math.max(1, ratio), y = ((k.at[1] + 1 + (s.drop * 0.42 + time * 0.012) * (version === 2 ? -1 : 1) * 1) % 2 + 2) % 2 - 1, z = s.dist - away, own = k.size * g * (k.clear ? mix(1.1, 2.6, smooth(0.75, 0.82, t)) : 1.1);
      if (away < 0.35) continue;
      const b = Math.min(0.2, Math.abs(1 - Math.min(s.dist, 5) / away) * 0.05 / Math.sqrt(own * 12));
      list.push([x + 0.1 * Math.sin(time * 0.3 + k.spin), y * span * 1.12 + c.eye[1], z, own, k.tilt[0] + time * 0.16 * k.tilt[1], k.tilt[1] + s.drop * 0.3 * k.tilt[0], k.spin + s.drop * 0.2, age(k.age), (k.clear ? 1.6 : 1.25) * g, k.clear ? Math.min(b, 0.004) : b, k.clear ? 0.4 : 0, 0]);
    }
    if (list.length) {
      list.sort((a, b) => a[2] - b[2]); const n = Math.min(900, list.length); for (let i = 0; i < n; i++) { const [x, y, z, own, rx, ry, rz, old, light, soft, arms] = list[i]; row.set([x, y, z, own, rx, ry, rz, old, light, soft, arms, 0], i * 12); if (arms === 1) row[i * 12 + 8] = s.body * s.grown; }
      gl.bindVertexArray(many); gl.bindBuffer(gl.ARRAY_BUFFER, rows); gl.bufferSubData(gl.ARRAY_BUFFER, 0, row.subarray(0, n * 12)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      flake({ ...u, arms: [0, 5, 4, 3, 2, 1].map((i) => age(s.arms[i])) }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    const flakes = Math.round((small ? 900 : 2200) * (0.10 + 0.9 * Math.max(s.swarm, s.kids * 0.35))); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(full); dust({ ...u, amount: flakes, drop: s.drop * (version === 2 ? -0.4 : 1), reach: Math.min(6, Math.max(1.4, s.dist)) }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, flakes);
    if (version === 1 && s.blast > 0 && s.blast < 1) { glitter({ ...u, blast: s.blast }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, small ? 1800 : 3600); }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, film.m); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film.f); gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindVertexArray(full); gl.bindFramebuffer(gl.FRAMEBUFFER, bloom.f); gl.viewport(0, 0, bloom.w, bloom.h); bright({ film: film.t, px: [1 / width, 1 / height] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindTexture(gl.TEXTURE_2D, bloom.t); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, width, height); final({ film: film.t, bloom: bloom.t, past: past ?? film.t, time, melt: past ? fade : 0 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return pins(s, c, ratio, body, t);
  }
  // where the names stand: at the corners of the crystal, or over the towns
  function pins(s, c, ratio, body, t) {
    if (version === 2) return towns.map((p, i) => { const [x, y, z] = onScreen(p.at, s, ratio); return { x, y, on: smooth(0.2, 0.5, z) * smooth(p.from, p.from + 0.01, t) * (1 - smooth(p.to - 0.008, p.to, t)) }; });
    return EARLY.map((_, i) => { const a = -60 * i * RAD, r = s.arms[i] + 0.022, q = [Math.cos(a) * r, Math.sin(a) * r], p = [0, 1, 2].map((k) => body[k] * q[0] + body[3 + k] * q[1]), w = (s.dist - p[2]) * FOV * 2; return { x: 0.5 + p[0] / w / ratio, y: 0.5 - (p[1] - c.eye[1]) / w }; });
  }
  const towns = [{ ...HOME, from: 0.205, to: 0.24 }, ...EARLY.map((p, i) => ({ ...p, from: when(i) + 0.008, to: when(i) + (i === 5 ? 0.036 : 0.042) })), { ...NEW_YORK, from: 0.488, to: 0.575 }, ...LATER.map((p, i) => ({ ...p, from: 0.59 + i * 0.0145, to: 0.59 + i * 0.0145 + 0.042 }))];
  // which country lies under a point of the screen (0..1 both ways), or in the middle of the globe
  let look = [0, 0], ball = null;
  const under = (sx, sy) => {
    if (!ball) return null; let x = 0, y = 0;
    if (sx !== undefined) { x = ((sx - 0.5) * ball.ratio - ball.x) / ball.r; y = (0.5 - sy - ball.y) / ball.r; }
    if (x * x + y * y > 0.98) return null;
    const z = Math.sqrt(1 - x * x - y * y), p = ball.tip * RAD, t = ball.turn * RAD, Y = y * Math.cos(p) + z * Math.sin(p), Z = z * Math.cos(p) - y * Math.sin(p), X = x * Math.cos(t) + Z * Math.sin(t), W = Z * Math.cos(t) - x * Math.sin(t);
    const i = Math.min(719, Math.floor((0.5 - Math.asin(Math.max(-1, Math.min(1, Y))) / Math.PI) * 720)) * 1440 + Math.min(1439, Math.floor((Math.atan2(X, W) / (2 * Math.PI) + 0.5) * 1440));
    return countries[cellOf[i] - 1] ?? null;
  };
  const keep = () => { past ??= texture(width, height, gl.RGBA8); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, past); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height); };
  return { draw, keep, gl, under, countries, look: (turn, tip) => { look = [turn, tip]; }, get ball() { return ball; }, version, get scale() { return scale; }, set scale(v) { scale = v; }, get size() { return [width, height]; } };
}
