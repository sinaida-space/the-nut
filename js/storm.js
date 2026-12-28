// From the grave to the lit window: the eye backs away from the cross, a storm takes it, the wind drops, and a window stands in a ring of ice light.
// The grave is drawn in breath.js and everything after it in dream.js; both use the same snow, so one picture can melt into the other inside the storm.
import { smooth } from './math.js';

// The whole way in one number, 0 at the grave and 1 in the room. It only depends on the scroll, so it runs back exactly as it came.
// how many screens of air go past on the way
export const RUN = 7;
/** @param {number} t */
export const flight = (t) => ({
  // how far the eye has backed away from the cross, and how much of the grave is still seen
  back: smooth(0, 0.44, t),
  grave: 1 - smooth(0.27, 0.41, t),
  // the wind: it rises, holds, and drops in a short stretch
  force: smooth(0.06, 0.32, t) * (1 - smooth(0.46, 0.6, t)),
});

// one snow for both canvases, so it brings its own chance and its own clouds
export const SNOWFALL = `
precision highp int;
float toss(vec2 p) { uvec2 q = uvec2(ivec2(floor(p))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n) * (1. / 4294967295.); }
float puff(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(toss(i), toss(i + vec2(1, 0)), f.x), mix(toss(i + vec2(0, 1)), toss(i + vec2(1, 1)), f.x), f.y); }
// one sheet of snow: long soft strokes along the wind, or round grains when len is one
float sheet(vec2 p, float wind, float cells, float run, float len, float id) {
  float s = sin(wind), k = cos(wind); vec2 q = vec2(p.x * k + p.y * s, p.y * k - p.x * s) * cells;
  // every lane has its own speed, so the lanes never line up
  float lane = floor(q.y), own = toss(vec2(lane, id * 17. + 3.)); q.x = (q.x - run * cells * (.7 + .6 * own)) / len + own * 31.;
  vec2 cell = floor(vec2(q.x, lane)), f = vec2(fract(q.x), fract(q.y)) - .5; float a = toss(cell + id * 41.), b = toss(cell + id * 41. + 19.);
  if (a < (len > 1.5 ? .34 : .55)) return 0.;
  float r = mix(.09, .24, b * b); vec2 d = vec2((f.x - (len > 1.5 ? 0. : (a - .76) * .9)) * len, f.y - (b - .5) * (1. - 2. * r)); float half_ = max(0., len * (.08 + .32 * a * a) - .22), x = abs(d.x);
  d.x -= clamp(d.x, -half_, half_);
  return smoothstep(r, r * .1, length(d)) * (1. - .8 * smoothstep(0., half_ + .2, x) * step(1.5, len)) * (.35 + .65 * b);
}
// the storm at a point of the screen: x the flakes, y the driven powder between them. run belongs to the scroll
vec2 storm(vec2 c, float force, float run, float seconds) {
  // the air turns over itself, so no stroke is a ruled line
  float gust = puff(vec2(run * .8 + 3., 1.)), swell = puff(c * 1.3 + vec2(-run * .9, 4.)), sum = 0., calm = 1. - smoothstep(.15, .7, force);
  vec2 p = c + force * vec2(.10 * sin(c.y * 3.1 + run * 1.3) + .05 * sin(c.y * 7. - run * 2.), .13 * sin(c.x * 2.2 - run * 1.1 + 1.) + .12 * (swell - .5));
  float wind = -.44 + .70 * (gust - .5);
  for (int i = 0; i < 6; i++) {
    float n = float(i), cells = 5. * pow(1.52, n), light = mix(.85, .42, n / 5.);
    if (force > .02) sum += sheet(p + n * 3.7, wind + (n - 2.) * .09, cells, run * (1.35 - n * .10) + seconds * (.55 - n * .06), 7., n + 1.) * light * smoothstep(.02 + n * .05, .35 + n * .08, force);
    if (calm > 0.) sum += sheet(c + n * 2.3, -1.52 + .1 * sin(n), cells * 1.25, run * .22 + seconds * (.05 - n * .005), 1., n + 11.) * light * calm * .7;
  }
  vec2 q = mat2(cos(wind), -sin(wind), sin(wind), cos(wind)) * p;
  float powder = puff(q * vec2(1.3, 5.) - vec2(run * 1.9 + seconds * .5, 0.)) * .6 + puff(q * vec2(3.1, 13.) - vec2(run * 4.4 + seconds, 4.)) * .4;
  return vec2(sum, force * smoothstep(.12, .72, powder * .8 + swell * .35));
}`;

// the second half of the way. into: the room, already drawn; ice, branches: photographs of frost and of a frozen garden
export const WINDOW = `
uniform sampler2D into, ice, branches; uniform vec2 size; uniform float way, run, force;
in vec2 uv; out vec4 o;
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
// distance to a tall window with a round, slightly pointed head; half its height is one
const float W = .44;
float arch(vec2 p) {
  p.x = abs(p.x); float spring = 1. - W * 1.12;
  if (p.y > spring) return length(vec2(p.x + W * .24, (p.y - spring) * 1.09)) - W * 1.24;
  return max(p.x - W, -1. - p.y);
}
vec3 room(vec2 c, float scale, float lod) { vec2 q = c / vec2(size.x / size.y, 1.) / scale + .5; return textureLod(into, clamp(q, .003, .997), lod).rgb; }
// light bent by ice crystals in still air: a ring with a sharp red inner edge, and two mock suns beside it
vec3 halo(vec2 p, float R) {
  float d = length(p) - R, s = abs(p.x) - R * 1.04; vec3 a = vec3(d + .024, d, d - .026), b = vec3(s + .022, s, s - .024);
  vec3 ring = smoothstep(-.040, .012, a) * exp(-max(a, 0.) * 34.), suns = smoothstep(-.045, .012, b) * exp(-max(b, 0.) * 26.) * exp(-p.y * p.y / (R * R) * 34.);
  float torn = smoothstep(.12, .80, fbm(p * 3.1 + vec2(time * .02, 3.))), upper = .55 + .45 * smoothstep(-R, R, p.y);
  // a second, fainter bow and a pale glow keep the middle from looking like a hole
  float veil = exp(-d * d * 9.) * .050; vec3 e = a - .115, bow = smoothstep(-.05, .0, e) * exp(-max(e, 0.) * 30.);
  return ring * torn * upper * .27 + bow * torn * upper * upper * .10 + suns * (.4 + .6 * torn) * .26 + veil * vec3(.62, .70, 1.);
}
void main() {
  float wide = size.x / size.y; vec2 c = (uv - .5) * vec2(wide, 1.);
  // one long bend that straightens before the window; the horizon stays level
  float near_ = smoothstep(.44, .97, way), bend = 1. - smoothstep(.5, .86, way);
  vec2 at = bend * vec2(.20 * min(wide, 1.) * sin(way * 8.5 + .4), .07 * sin(way * 6.5 + 2.)) + vec2(0., -.02 * (1. - near_));
  float h = mix(.036, .40, smoothstep(.44, .82, way) * (.35 + .65 * smoothstep(.44, .82, way))) * exp(2.6 * pow(smoothstep(.78, 1., way), 1.6));
  vec2 p = (c - at) / h; float px = 1.4 / size.y / h, blur = px + .004 + .05 * smoothstep(.55, 1.4, h) + .10 * (1. - smoothstep(.5, .72, way));
  float seen = smoothstep(.42, .60, way);

  // the night around the house: snow light above, dark below
  vec3 night = mix(vec3(.010, .014, .028), vec3(.028, .040, .075), smoothstep(-.5, .6, c.y + .25 * fbm(c * 1.6 + 2.)));
  float d = arch(p), rough = fbm(p * 5.), grit = fbm(p * 23.);
  vec3 red = vec3(1., .20, .10);

  // the wall takes the light of the window and keeps snow in its joints
  float course = p.y * 5.2 + .03 * rough, block = fract(p.x * 2.3 + .5 * floor(course)) , joint = max(smoothstep(.05, .0, abs(fract(course) - .5) - .46 + .03), 0.);
  joint = max(smoothstep(.90, 1., fract(course)), smoothstep(.95, 1., block) * .7);
  float lodged = smoothstep(.42, .72, rough * .6 + grit * .3 + joint * .32);
  vec3 wall = vec3(.022, .028, .050) * (.5 + .9 * rough + .4 * grit) * (1. - .5 * joint) + vec3(.085, .110, .175) * lodged * (.4 + .6 * grit);
  float spill = exp(-max(d, 0.) * 3.4); wall += (vec3(.30, .035, .020) * (.35 + .8 * rough) + vec3(.42, .12, .09) * lodged) * spill * .42;
  float house = seen * smoothstep(3.4, .7, length(p * vec2(1.15, .8)) + (rough - .5) * .9) * smoothstep(.46, .72, way);
  vec3 col = mix(night, wall, house);

  // the stone frame, lit from inside on its inner edge, with a drift on top
  float frame = smoothstep(blur, -blur, d - .115 - .010 * grit) * house, lip = smoothstep(blur, -blur, d - .035);
  vec3 stone = mix(vec3(.040, .046, .072), vec3(.10, .115, .16), grit) * (.7 + .6 * rough) + vec3(.60, .085, .040) * smoothstep(.115, .0, d) * (.5 + .7 * grit);
  col = mix(col, stone, frame);
  float cap = smoothstep(blur, -blur, abs(d - .125) - .028 - .035 * rough * smoothstep(.2, .9, p.y)) * smoothstep(.30, .85, p.y + .25 * (rough - .5)) * house;
  col = mix(col, vec3(.26, .32, .46) * (.55 + .7 * grit) + vec3(.22, .05, .03) * spill, cap);

  // behind the glass is the room itself
  float scale = min(1., h * 1.55 + .26), back = 1. - smoothstep(.62, .97, way);
  vec3 inside = room(c - at * .5, mix(scale, 1., smoothstep(.86, .98, way)), 5. * (1. - smoothstep(.5, .78, way)));
  inside = mix(inside, vec3(.62, .060, .030) * (.6 + .5 * smoothstep(-1., .6, p.y)), .85 * (1. - smoothstep(.50, .74, way)));

  // two leaves of the window swing open before the eye arrives
  float open_ = smoothstep(.76, .90, way), turn_ = cos(open_ * 1.52), side = sign(p.x + 1e-5), leaf = (W - abs(p.x)) / max(.03, turn_), across = W - leaf;
  float lean = 1. + .22 * open_ * leaf / W; vec2 g = vec2(leaf, p.y * lean);
  float on = step(leaf, W + .012) * (1. - smoothstep(.93, 1., open_));
  float drift = .010 + .040 * fbm(vec2(g.x * 9. * side + 4., floor(g.y * 2.5) * 3.)), rung = g.y * 2.5 + .25, from = (fract(rung) - .5) / 2.5;
  float rail = abs(from) - .016, stile = min(abs(across) - .016, min(abs(leaf - W * .52) - .010, leaf - .022)), wood = min(rail, stile);
  float bar = smoothstep(blur, -blur, wood) * on, settled = smoothstep(blur, -blur, max(from - .016 - drift, .010 - from)) * on * smoothstep(.0, .03, leaf);
  // frost grows in from the edges of every pane and gives way in the middle
  vec2 pane = vec2(leaf * 1.1 * side, g.y) * .55 + .5; float needle = textureLod(ice, pane, 1.).r, thick = textureLod(ice, pane, 4.).r;
  float edge = min(-wood, .10) / .10, rime = smoothstep(.75, .15, edge + (needle - .35) * .9 + .55 * smoothstep(.60, .84, way) - .28) * on;
  vec3 cold = inside * .55 + (vec3(.16, .20, .30) + inside * 1.1) * (needle * 1.1 + thick * .45);
  vec3 glass = mix(inside, cold, rime * .88);
  glass = mix(glass, vec3(.050, .020, .024) + vec3(.20, .030, .015) * smoothstep(.016, 0., abs(wood)), bar);
  glass = mix(glass, vec3(.40, .40, .50) * (.55 + .6 * grit) + inside * .35, settled * (1. - open_ * .6));
  float hole = smoothstep(blur, -blur, d) * seen; col = mix(col, glass, hole);
  // snow lies on the sill, warm where the light reaches it
  float bank = -1. + .10 + .12 * fbm(vec2(p.x * 2.6, 2.)) - .22 * smoothstep(.35, 1.3, abs(p.x)), ledge = smoothstep(blur * 1.6, -blur * 1.6, p.y - bank) * smoothstep(-1.9, -1.15, p.y) * house;
  vec3 pile = vec3(.10, .13, .21) * (.6 + .5 * grit) + vec3(.95, .20, .12) * exp(-max(bank - p.y, 0.) * 7.) * exp(-p.x * p.x * 2.2) * (.55 + .5 * grit);
  col = mix(col, pile, ledge);

  // the light in the air between the window and the eye
  float far_ = length((c - at) * vec2(1., .82)); vec3 breath_ = red * (.024 / (far_ * far_ * 6. + .05) + .05 * exp(-far_ * 3.)) * seen * (1. - smoothstep(.72, .93, way));
  col += breath_ * (.6 + .6 * fbm(c * 2.4 + time * .03));
  // still air after the storm: the ring keeps its size while the window grows through it
  float ring = smoothstep(.50, .63, way) * (1. - smoothstep(.78, .92, way)); if (ring > 0.) {
    vec2 q = c - at; float R = min(.36, wide * .40); col += halo(q, R) * ring * vec3(1., .95, 1.02);
    // dust of ice, each grain with a colour of its own as it turns
    for (int i = 0; i < 2; i++) { float n = float(i), k = 34. + n * 27.; vec2 u = c * k + vec2(sin(time * .11 + n) * .6, time * (.10 + .05 * n)) + n * 9., id = floor(u); float a = hash(id + n * 7.), b = hash(id + 31.), s = pow(.5 + .5 * sin(time * (.5 + b) + a * 40.), 9.);
      float dot_ = smoothstep(.16, .0, length(fract(u) - .5 - (vec2(a, b) - .5) * .6)) * step(.80, hash(id + 57.)); vec3 hue = .6 + .4 * cos(6.283 * (a + vec3(0., .33, .67)));
      col += dot_ * s * hue * ring * (.18 + .75 * exp(-pow((length(q) - R) / .13, 2.))); }
  }
  // the frozen garden parts on both sides
  float garden = smoothstep(.55, .68, way) * (1. - smoothstep(.82, .93, way)); if (garden > 0.) {
    float grow = mix(.92, 2.5, smoothstep(.55, .95, way)); vec2 b = vec2(.5, .56) + (c - at * 1.6) * vec2(.5, -1.) / grow * .98;
    float twig = pow(textureLod(branches, b, .8 + 3.5 * smoothstep(.70, .92, way)).r, 1.7) * smoothstep(.13, .30, abs(b.x - .5)) * smoothstep(-.1, .06, b.x) * smoothstep(1.1, .94, b.x);
    col = col * (1. - .55 * twig * garden) + twig * garden * (vec3(.30, .40, .62) + red * 1.1 * exp(-far_ * 3.2));
  }
  // through the frame and in
  col = mix(col, room(c, 1., 0.), smoothstep(.93, 1., way));
  vec2 s = storm(c, force, run, time); vec3 snowy = mix(vec3(.36, .46, .66), vec3(.80, .52, .50), .7 * exp(-far_ * 3.) * seen);
  float fall = 1. - smoothstep(.80, .97, way);
  col = mix(col, vec3(.055, .075, .125) + .10 * red * exp(-far_ * 4.) * seen, clamp(s.y * .92, 0., 1.)); col += snowy * s.x * mix(.35, .62, force) * fall;
  col *= 1. - .45 * smoothstep(.45, 1.05, length((uv - .5) * vec2(1.25, 1.1))) * (1. - smoothstep(.85, 1., way));
  o = vec4(grain(col), 1.);
}`;

// Between the other chapters: one of Wilson Bentley's photographed crystals, with the light passing over it, and over the ice the straight threads of light of Drosselmeier's lens.
export const CRYSTAL = `
uniform sampler2D from, into, plate; uniform vec2 size; uniform float cross, plain, which, ready;
in vec2 uv; out vec4 o;
vec3 pick(sampler2D t, vec2 c, float lod) { return textureLod(t, clamp(c / vec2(size.x / size.y, 1.) + .5, .002, .998), lod).rgb; }
float ice(vec2 q, float lod) { vec2 t = q * .5 + .5; if (t.x < .01 || t.y < .01 || t.x > .99 || t.y > .99) return 0.; return textureLod(plate, (t + vec2(mod(which, 3.), floor(which / 3.))) / vec2(3., 2.), lod).r; }
// threads of light: straight lines of even width, pressed unevenly like a pencil and lifted at the ends
float line(vec2 q, vec2 a, vec2 b, float px, float id) {
  vec2 d = b - a; float f = clamp(dot(q - a, d) / dot(d, d), 0., 1.), x = length(q - a - d * f) / px;
  return (exp(-x * x) + .10 * exp(-x * .22)) * smoothstep(0., .08, f) * smoothstep(1., .80, f) * (.45 + .75 * hash(vec2(floor(f * 7.), id))) ;
}
// the drawing under the ice: axes, hexagons and pairs of needles, all on the sixty degrees of the crystal
float drawing(vec2 q, float px) {
  float l = length(q); if (l > 1.45) return 0.;
  float a = atan(q.y, q.x), arm = floor(a / 1.04719755 + .5); a -= arm * 1.04719755; vec2 w = l * vec2(cos(a), abs(sin(a))); float id = arm * 7. + which * 31., s = 0.;
  s += line(w, vec2(.05, 0.), vec2(1.32, 0.), px, id);
  for (int i = 0; i < 4; i++) { float n = float(i), v = hash(vec2(n, which + 2.)), x = .20 + .21 * n + .06 * v, r = (.34 - .06 * n) * (.6 + .6 * v);
    s += line(w, vec2(x, 0.), vec2(x + r * .5, r * .8660254), px, id + n + 1.) * .8; s += line(w, vec2(x + .035, 0.), vec2(x + .035 + r * .36, r * .62), px, id + n + 9.) * .4; }
  // hexagons with their corners on the arms
  float side = dot(w, vec2(.8660254, .5)); for (int i = 0; i < 3; i++) { float R = (.13 + .17 * float(i) + .05 * hash(vec2(float(i), which + 9.))) * .8660254, x = abs(side - R) / px; s += (exp(-x * x) + .08 * exp(-x * .22)) * (.15 + .6 * step(.35, hash(vec2(arm, float(i) + which * 5.)))); }
  return s;
}
// the photograph itself, lit from one side
float body(vec2 q, float lod) { float h = ice(q, lod); return h * h * .42 + pow(h, 5.) * .75; }
void main() {
  if (plain > .5 || ready < .5) { o = vec4(mix(texture(from, uv).rgb, texture(into, uv).rgb, smoothstep(.25, .75, cross)), 1.); return; }
  vec2 c = (uv - .5) * vec2(size.x / size.y, 1.); float t = cross, r = length(c);
  // the old scene sinks into the dark, the new one comes up through the middle of the crystal
  float gone = smoothstep(.0, .40, t), pull = .10 * gone;
  vec3 old = pick(from, c * (1. - pull), 4. * gone) * (1. - gone) * (1. - gone);
  float grow = .20 * exp(2.5 * t) , spin = (t - .5) * .55 + which, mid = 1. - abs(2. * t - 1.);
  // two short faults run through the picture; they belong to the scroll, so a still page is still
  float beat = floor(t * 22.), row = floor((uv.y + .013 * beat) * 34.), fault = step(.93, hash(vec2(row, beat))) * step(.62, hash(vec2(beat, 8.))) * smoothstep(.15, .5, mid);
  vec2 v = c + vec2((hash(vec2(row, beat + 2.)) - .5) * .06 * fault, 0.);
  mat2 m = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)); vec2 q = m * v / grow;
  // light is drawn outwards along the arms
  float l = length(q), drawn = smoothstep(.0, .12, t * 3.4 - l), leave = 1. - smoothstep(.62, .92, t), lod = max(0., log2(340. / (grow * size.y))) + 3. * smoothstep(.52, .95, t), px = (1.0 + 2.5 * smoothstep(.55, .95, t)) * max(1., size.y / 900.) / size.y / grow;
  float part_ = (.003 + .014 * smoothstep(.2, 1.1, l) + .030 * fault) * (1. + 1.2 * smoothstep(.45, .8, t)); vec3 real, thin;
  for (int i = 0; i < 3; i++) { vec2 u = q * (1. + (float(i) - 1.) * part_); real[i] = body(u, lod); thin[i] = drawing(u, px); }
  // light passes over the ice slowly, and the far side stays in the dark
  float lit = smoothstep(-.75, .95, dot(q, vec2(cos(t * 3.4 + 2.), sin(t * 3.4 + 2.))) + (noise(q * 1.7 + which) - .5) * 1.1), halo_ = ice(q, 5.5) * .10;
  float spark = exp(-pow((l - fract(t * 2.1) * 1.4) * 8., 2.));
  vec3 light = (real * (.10 + 1.35 * lit * lit) * vec3(.90, .96, 1.10) + thin * vec3(1., .95, 1.) * (.30 + .45 * lit + 1.3 * spark) + halo_ * vec3(.6, .7, 1.)) * drawn * leave * smoothstep(0., .10, t);
  float core = ice(q, 4.5), mask = smoothstep(0., .5, smoothstep(.42, .98, t) * 2.3 - r * .95 + core * .35 - .28);
  vec3 fresh = pick(into, c * (1. + .10 * (1. - smoothstep(.5, 1., t))) , 3.5 * (1. - smoothstep(.45, .9, t)));
  o = vec4(grain(old + fresh * mask + light), 1.);
}`;
