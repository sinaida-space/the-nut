import { cinema } from './cinema.js';
// The film and the map share one moving atmosphere.
const ON_FILM = `// where a point of the screen falls on the film; an upright screen shows more of its width
vec2 onFilm(vec2 uv, out float tall) {
  float wide = size.x / size.y;
  tall = 1. - smoothstep(.75, 1., wide);
  float fit = max(size.x / frame.x, size.y / frame.y);
  fit = mix(fit, min(fit, size.x / (frame.x * .56)), tall);
  vec2 q = (uv - vec2(.5 + aside * (1. - tall) - pan * tall, mix(.5 - lift, .62, tall))) * size / (frame * fit) * (1. - .02 * sin(time * .21)) / zoom + .5;
  return vec2(q.x, 1. - q.y);
}`;
const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
// Fog, focus and grain are shared by everything on the page, so all of it is one memory.
const AIR = `
precision highp int;
// an integer hash: grain made with fractions repeats on a grid and shows as stripes
float hash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n) * (1. / 4294967295.); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
const vec3 weights = vec3(.30, .60, .10);
// Two octaves per plane. Only the low, faster bank crosses the subject.
float mist(vec2 p) {
  float base = noise(p);
  return .68 * base + .32 * noise(mat2(1.9, 1.3, -1.3, 1.9) * p + base + 7.);
}
vec3 inAir(vec3 col, vec2 c, float body, float light) {
  float rear = mist(c * vec2(1.65, 2.8) + time * vec2(.018, -.009) + 3.);
  float front = mist(vec2(c.x * 2.4, c.y * 6.5 + c.x * .85) - time * vec2(.065, .018) + 11.);
  vec2 h = c - vec2(-.08, .17);
  float falloff = exp(-3.2 * dot(h, h));
  float sky = .12 + (.08 + .36 * rear) * falloff + .12 * (rear - .5);
  float back = sky + light * (.65 + .7 * rear);
  vec3 scene = col + air * back * (1. - .94 * body) * (1. - col);
  float low = 1. - smoothstep(-.62, .05, c.y + .24 * (front - .5));
  float veil = low * (.52 + .42 * front) + .16 * smoothstep(.48, .85, front);
  vec3 bank = air * (.045 + .21 * front + .30 * sky);
  scene = mix(scene, bank, min(veil, 1.));
  // At a cut both shots must resolve to the very same empty air.
  return mix(scene, mix(air * sky, bank, low), fog);
}
vec3 grain(vec3 col) {
  vec2 seed = mod(floor(time * 24.), 4096.) * vec2(37., 113.);
  float g = hash(gl_FragCoord.xy + seed) + .52 * hash(gl_FragCoord.xy * .61 - seed + 71.) - .76;
  float l = clamp(dot(col, weights), 0., 1.);
  return col + g * (.022 + .26 * l * (1. - l));
}`;
// From one world into the next. The frame stretches while its centre holds still, a snow crystal grows there, and the next world is already inside it.
const CROSS = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; out vec4 o;
uniform sampler2D from, into; uniform vec2 size; uniform float cross, time, plain;
uniform vec3 air; uniform float fog;
${AIR}
const float SIXTH = 1.04719755;
float segment(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
// distance to a six-armed crystal of radius one, which facet is near, and the ridges cut into the ice
vec3 crystal(vec2 p) {
  float r = length(p), a = atan(p.y, p.x), arm = floor(a / SIXTH + .5);
  a -= arm * SIXTH;
  vec2 q = r * vec2(cos(a), abs(sin(a)));
  float d = q.x - .19 - .012 * sin(q.y * 60.), id = 0.;
  float ridge = exp(-abs(fract(q.x * 21.) - .5) * 5.) * step(q.x, .19) * .6 + exp(-q.y * 130.) * .9;
  float stem = max(q.y - (.024 * (1. - q.x) + .006), q.x - 1.); if (stem < d) { d = stem; id = 1. + arm; }
  // branches shorten towards the tip and carry needles of their own; the six arms agree with each other
  for (int i = 0; i < 9; i++) {
    float n = float(i), v = hash(vec2(n, 5.)), x = .20 + .082 * n + .02 * v, l = (.36 - .033 * n) * (.55 + .6 * v);
    vec2 dir = vec2(.5, .8660254), w = q - vec2(x, 0.);
    float along = clamp(dot(w, dir), 0., l), off = length(w - dir * along), thick = .013 * (1. - along / l * .75);
    float side = off - thick;
    float into = dot(w, dir), across = abs(dot(w, vec2(-dir.y, dir.x)));
    float cell = .036, m = floor(into / cell), h = (l - into) * .34;
    if (into > .03 && into < l) { vec2 f = vec2(into - (m + .3) * cell - across * .577, across); side = min(side, max(abs(f.x) - .0035, across - h * (.4 + .6 * hash(vec2(m, n))))); }
    if (side < d) { d = side; id = 10. + arm * 11. + n; ridge = exp(-off * 260.); }
  }
  return vec3(d, id, ridge);
}
vec3 pick(sampler2D t, vec2 c, float lod) { return textureLod(t, clamp(c / vec2(size.x / size.y, 1.) + .5, .002, .998), lod).rgb; }
void main() {
  if (plain > .5) { o = vec4(mix(texture(from, uv).rgb, texture(into, uv).rgb, cross), 1.); return; }
  vec2 c = (uv - .5) * vec2(size.x / size.y, 1.);
  float t = cross, r = length(c);
  // dolly zoom: the edges rush outward while the middle keeps its size
  float pull = smoothstep(0., .7, t), dive = t * t * t;
  float roll = .05 * sin(3.14159 * t);
  mat2 lean = mat2(cos(roll), sin(roll), -sin(roll), cos(roll));
  vec2 a = lean * c * (1. - .62 * pull * r * r / (.16 + r * r)) / (1. + 1.4 * dive);
  float smear = 3.4 * pull * smoothstep(.12, .9, r);
  vec3 old = vec3(0.);
  for (int i = 0; i < 6; i++) old += pick(from, a * (1. - .055 * pull * r * float(i)), smear * .8) / 6.;
  // the crystal opens faster than the eye approaches
  float grow = .016 * exp(6.5 * t), spin = (.5 - t) * .55 + .2;
  vec2 q = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * c / grow;
  vec3 k = crystal(q);
  // the ice comes out of focus as it passes the lens
  float edge = k.x * grow, px = 1.2 / size.y + .0016 * grow * grow + .012 * smoothstep(.5, 2.5, grow) * smoothstep(.10, .5, r);
  float inside = 1. - smoothstep(-px, px, edge);
  // each facet bends the picture its own way until the eye is through the glass
  float settle = smoothstep(.55, 1., t), scale = mix(min(1., grow * .95 + .12), 1., settle);
  vec2 tilt = vec2(hash(vec2(k.y, 3.)), hash(vec2(k.y, 9.))) - .5;
  float bevel = exp(min(edge, 0.) * 26. / max(.3, grow));
  vec2 b = c / scale + (tilt * .22 + normalize(c + 1e-4) * bevel * .10) * (1. - settle);
  b *= 1. + .28 * (1. - smoothstep(.6, 1., t)) * dot(b, b) * .5;
  float fringe = .012 * (1. - settle);
  vec3 fresh = vec3(pick(into, b * (1. + fringe), 0.).r, pick(into, b, 0.).g, pick(into, b * (1. - fringe), 0.).b);
  // milky ice, brighter along its ridges and on the facets that face the lamp
  float facing = .5 + .5 * cos(k.y * 2.4 + 1.2 + time * .25);
  float ice = (1. - settle) * smoothstep(3.4, .15, grow);
  fresh = mix(fresh, vec3(.70, .79, .90) * (.35 + .65 * facing), .34 * ice) + ice * k.z * vec3(.55, .66, .80) * (.25 + .6 * facing);
  float awake = smoothstep(0., .12, t) * (1. - smoothstep(.72, .95, t));
  float glow = .30 * exp(-max(edge, 0.) * 22. / max(.25, grow)) * exp(-r * r * 3.);
  float rimlight = exp(-abs(edge) / (px * 1.6)) * facing * facing * .55;
  float spark = step(.988, hash(gl_FragCoord.xy * .5 + floor(time * 7.))) * exp(-abs(edge) * 70.);
  vec3 col = mix(old * (1. + .35 * exp(-r * r * 14.) * awake), fresh, inside);
  col += awake * ((glow + rimlight) * vec3(.74, .85, 1.) + spark);
  o = vec4(grain(col), 1.);
}`;
const FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; out vec4 o;
uniform sampler2D film, after; uniform vec2 size, frame, hand; uniform float time, have, soft, ribbon, drift, aside, lift, pan, between, zoom, fog, own; uniform vec3 tint[4], air;
${AIR}
${ON_FILM}
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
// two neighbouring frames melt into each other, so a slow hand sees no steps
vec3 shown(vec2 q, float lod) { vec3 a = textureLod(film, q, lod).rgb; return between > .01 ? mix(a, textureLod(after, q, lod).rgb, between) : a; }
vec3 bands(float d) { return d < .33 ? mix(tint[0], tint[1], d * 3.) : d < .66 ? mix(tint[1], tint[2], d * 3. - 1.) : mix(tint[2], tint[3], min(1., d * 3. - 2.)); }
void main() {
  vec2 c = (uv - .5) * vec2(size.x / size.y, 1.);
  float t = time * .05;
  if (ribbon > .5) {
    float y = c.y + .16 * sin(c.x * 2.1 + time * .16) + (fbm(vec2(c.x * 1.1 + t, t)) - .5) * .9;
    float body = exp(-pow(abs(y) / (.05 + .10 * fbm(c * 1.4 - t)), 1.6));
    float second = exp(-pow(abs(y + .52 + .25 * sin(c.x * 1.3 - time * .11)) / (.05 + .20 * fbm(c + 4. + t)), 1.5));
    o = vec4(grain(vec3(.012, .010, .020) + bands(clamp(fbm(c * .8 + t) * 1.5 - .25, 0., 1.)) * max(body, second * .8)), 1.);
    return;
  }
  vec3 col = vec3(0.); float body = 0., light = 0.;
  if (have > .5) {
    vec2 warp = vec2(noise(c * 1.3 + t), noise(c * 1.3 - t + 9.)) - .5;
    float tall;
    vec2 q = onFilm(uv, tall) + (warp * .008 + hand * .006) * vec2(1., -1.);
    // the picture has no border: it thins out into the air, further out of focus on the way
    vec2 e = abs(q - .5) * 2. + warp * .16;
    float rim = sqrt(length(e * e));
    float opacity = 1. - smoothstep(.58, 1., rim);
    float lod = soft + .32 + 4.5 * smoothstep(.32, 1., rim);
    vec3 image = shown(q, lod);
    vec3 closeBlur = shown(q, 3.6);
    vec3 wideBlur = shown(q, 5.8);
    float l = dot(image, weights);
    // The warm shell casts a shadow even in its grooves. Keep bright edges translucent.
    vec3 surface = mix(closeBlur, wideBlur, .55);
    body = smoothstep(.012, .085, surface.r - .48 * surface.b);
    body *= opacity * (1. - .85 * smoothstep(.05, .24, dot(surface, weights)));
    body *= smoothstep(.008, .067, l + .28 * image.b);
    vec2 lamp = (q - vec2(.44, .29)) * vec2(1.6, 1.);
    light = (.26 + .08 * drift) * exp(-6.5 * dot(lamp, lamp));
    // Let bright points bleed into darker neighbours, preserving the white core.
    float tight = max(0., dot(closeBlur, weights) - .115);
    float broad = max(0., dot(wideBlur, weights) - .085);
    float spill = .86 * tight + .70 * broad;
    col = .60 * image + l * (.76 * air + .29 * l);
    col += spill * (air + .20) * (1. - l) * (1. - .76 * l) + tight * tight * tight * .41;
    // ice and candlelight keep the colours they were lit with
    col = mix(col, .72 * image + .20 * closeBlur + .26 * wideBlur, own); body *= 1. - own; light *= 1. - own;
    // Soft shoulder keeps detail in the folds of the skirt and the snow cap.
    vec3 high = max(col - .76, 0.);
    col = opacity * (min(col, .76) + high / (1. + 3.0 * high));
  }
  o = vec4(grain(inAir(col, c, body, light)), 1.);
}`;
// A glass ball with the Earth inside. Snow lies on the land without a single border, and glitter hangs in the air.
const GLOBE = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; out vec4 o;
uniform sampler2D chart; uniform vec2 size, turn, sheet, stir; uniform vec3 ball, air; uniform vec4 mark; uniform float time, fog, have, top, texel;
${AIR}
const float M = .8660254, GLASS = 1.17;
vec2 flatten(float lon, float lat) {
  float t = asin(M * sin(lat)), a = t * t, b = a * a * a;
  float x = lon * cos(t) / (M * (1.340264 - .243318 * a + b * (.006251 + .034164 * a)));
  return vec2(x, t * (1.340264 - .081106 * a + b * (.000893 + .003796 * a)));
}
float noise3(vec3 p) { float z = floor(p.z), f = p.z - z; f = f * f * (3. - 2. * f); return mix(noise(p.xy + z * 37.), noise(p.xy + (z + 1.) * 37.), f); }
// from the eye to the globe's own directions, and back to its map
vec3 own(vec3 n) {
  vec3 v = vec3(n.x, n.y * cos(turn.y) + n.z * sin(turn.y), n.z * cos(turn.y) - n.y * sin(turn.y));
  return vec3(v.x * cos(turn.x) + v.z * sin(turn.x), v.y, v.z * cos(turn.x) - v.x * sin(turn.x));
}
vec4 map(vec3 v, float lod) {
  float lon = mod(atan(v.x, v.z) - .1919862 + 3.14159265, 6.2831853) - 3.14159265;
  vec2 q = flatten(lon, asin(clamp(v.y, -1., 1.))), at = vec2(.5 + q.x * sheet.x, (top - q.y) * sheet.y);
  return have > .5 && at.y > 0. && at.y < 1. ? textureLod(chart, at, lod) : vec4(0.);
}
// drifts: deep inland, thin and torn along the coast
float drift(vec3 v, float lod) {
  vec3 w = v + .010 * (vec3(noise3(v * 26.), noise3(v * 26. + 9.), noise3(v * 26. + 17.)) - .5);
  float shore = map(w, lod + 1.).r * .6 + map(w, lod + 3.6).r * .55;
  return smoothstep(.34, 1.05, shore + .30 * (noise3(v * 60.) - .5)) * (.72 + .40 * noise3(v * 15.));
}
// points of light scattered through space, seen where a sphere cuts them
float dust(vec3 v, float fine, float rate, float share) {
  vec3 g = v * fine, c = floor(g); vec2 k = c.xy + c.z * 57.;
  float a = hash(k), b = hash(k + 131.), e = hash(k + 277.);
  float spot = smoothstep(.34, .04, length(g - c - .5 - .22 * (vec3(a, b, e) - .5)));
  float flash = pow(.5 + .5 * sin(6.2831 * a + time * rate * (.5 + b) + dot(v, vec3(17., 11., 23.)) + 9. * turn.x), 14.);
  return step(1. - share, e) * spot * flash;
}
void main() {
  vec2 c = (uv - .5) * vec2(size.x / size.y, 1.), p = (c - ball.xy) / ball.z;
  float d = length(p), breath = .5 + .5 * sin(time * .55);
  float facing = smoothstep(-.55, .96, dot(p, vec2(-.63, .78)));
  float h = max(d - 1., 0.) * ball.z;
  float corona = facing * (.40 + .12 * breath) * exp(-9. * h) + .10 * exp(-26. * h);
  vec3 col = vec3(0.);
  float px = 1.5 / (size.y * ball.z), cover = 1. - smoothstep(1. - px, 1. + px, d);
  if (cover > 0.) {
    vec3 n = vec3(p, sqrt(max(0., 1. - d * d))), v = own(n);
    float lod = max(0., log2(texel / (size.y * ball.z)) + .35) + 2.6 * smoothstep(.80, 1., d);
    float e = .008, snow = drift(v, lod);
    float sx = drift(own(normalize(n + vec3(e, 0., 0.))), lod), sy = drift(own(normalize(n + vec3(0., e, 0.))), lod);
    vec3 bump = normalize(n - vec3(sx - snow, sy - snow, 0.) * 3.2);
    vec3 lamp = normalize(vec3(-.50, .62, .60));
    float sun = dot(n, lamp), day = smoothstep(-.45, .85, sun), lit = smoothstep(-.30, .95, dot(bump, lamp));
    // black ice where the sea is, with older frost asleep under it
    float veins = noise3(v * 9. + 3.);
    vec3 sea = vec3(.018, .030, .066) + air * (.03 + .15 * day) * (.55 + .9 * veins) + vec3(.8, .9, 1.) * pow(max(sun, 0.), 46.) * .16;
    sea += vec3(.16, .22, .34) * smoothstep(.56, .80, noise3(v * vec3(34., 12., 34.) + veins * 4.)) * .20 * day;
    vec3 white = mix(vec3(.13, .17, .32), vec3(.80, .82, .92), lit) * (.28 + .74 * day) * (.72 + .42 * noise3(v * 7. + 2.));
    white += vec3(.30, .10, .14) * (1. - day) * .35;
    float cap = smoothstep(.06, .42, snow);
    vec3 s = mix(sea, white, cap);
    // the snow answers the lamp with small mirrors, and the whole field breathes
    float glint = dust(v, 118., 1.1, .34) + .8 * dust(v + 3., 62., .8, .20);
    s += vec3(1., .97, .95) * glint * (.18 + cap) * (.35 + day) * (1.1 + .7 * breath + 2. * stir.y);
    // where the ballet has been danced, a window is lit under the snow
    float lights = map(v, max(0., lod - .6)).g, halo = map(v, lod + 2.4).g;
    float flicker = .86 + .14 * sin(time * 1.9 + 40. * noise3(v * 7.));
    // the lamp melts a rosy hollow, so it reads on the brightest snow too
    s *= 1. - min(.72, 1.6 * halo + .9 * lights) * vec3(.10, .62, .66);
    s += (vec3(1., .40, .30) * (lights * 1.5 + halo * .9) + vec3(1., .86, .80) * lights * lights * 1.6) * flicker;
    if (mark.w > 0.) {
      float far = acos(clamp(dot(v, mark.xyz), -1., 1.)), wave = fract(time * .32);
      s += vec3(1., .62, .55) * mark.w * (exp(-far * far * 900.) * 1.2 + exp(-pow((far - .20 * wave) * 90., 2.)) * (1. - wave) * .8);
    }
    s += air * pow(d, 12.) * (.05 + .75 * facing) * (1. - min(s, 1.));
    col = cover * s;
  }
  // glitter in the water between the Earth and the glass
  float g = d / GLASS;
  if (g < 1.) {
    float loose = 0.;
    for (int i = 0; i < 3; i++) {
      float r = 1.05 + .045 * float(i), z = r * r - d * d;
      if (z <= 0.) continue;
      for (int side = 0; side < 2; side++) {
        if (side == 1 && d < 1.) break;
        vec3 q = vec3(p, side == 0 ? sqrt(z) : -sqrt(z)) / r;
        float a = stir.x * (1. - .22 * float(i)) + time * .035 * (1. + float(i));
        q = vec3(q.x * cos(a) + q.z * sin(a), q.y + .06 * sin(a * 2. + q.x * 3.), q.z * cos(a) - q.x * sin(a));
        q.y += time * (.010 + .004 * float(i));
        loose += dust(q + float(i) * 5., 30. + 9. * float(i), 1.5, .10 + .34 * stir.y);
      }
    }
    col += vec3(1., .96, .97) * loose * (.75 + .8 * stir.y);
    // the glass itself: a bright rim, and a window reflected in it
    float rim = pow(g, 22.);
    col += (vec3(.55, .68, .95) * (.10 + .55 * facing) + vec3(.5, .10, .12) * smoothstep(.1, 1., dot(p, vec2(.7, -.7))) * .5) * rim * smoothstep(1., .985, g);
    vec2 w = (p / GLASS - vec2(-.50, .53)) * mat2(.80, .60, -.60, .80); w.y += w.x * w.x * .8;
    vec2 pane = smoothstep(vec2(.012), vec2(.030), abs(w)) * smoothstep(vec2(.115, .155), vec2(.085, .125), abs(w));
    col += vec3(.80, .88, 1.) * pane.x * pane.y * .13;
  }
  o = vec4(grain(inAir(col, c, cover, corona)), 1.);
}`;
// One tree in two worlds. A lamp in front of the gauze shows the room; a lamp behind it shows the forest.
const STAGE = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; out vec4 o;
uniform vec2 size, lamp; uniform vec3 air; uniform float time, fog, show, dolly, track;
${AIR}
uniform sampler2D room, woods, depth;
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
const vec2 foot = vec2(.615, .86);
// nearness of a point: red for the room, green for the forest
float close(vec2 q, float world) { vec2 d = textureLod(depth, q, 1.).rg; return smoothstep(.22, .62, mix(d.r, d.g, world)); }
// near things grow and shift more than far ones, so a flat picture gets its depth back
vec2 look(vec2 p, float world, float grow, vec2 shift) {
  vec2 q = p;
  for (int i = 0; i < 4; i++) { float n = close(q, world); q = foot + (p - foot + shift * (n - .35)) / (1. + grow * (.45 + .55 * n)); }
  return q;
}
vec3 glow(sampler2D t, vec2 q, float soft) {
  vec3 c = textureLod(t, q, soft).rgb, wide = textureLod(t, q, 4.2).rgb * .55 + textureLod(t, q, 6.).rgb * .45;
  float hot = smoothstep(.20, .50, dot(c - wide, vec3(.333)));
  c *= 1. + .30 * hot * sin(time * 2.3 + 9. * noise(q * 18.));
  return c + wide * .26 + wide * wide * .6;
}
void main() {
  float wide = size.x / size.y, tall = 1. - smoothstep(.75, 1.05, wide);
  vec2 c = (uv - .5) * vec2(wide, 1.);
  // cover the screen; an upright one stands in front of the tree
  float fit = max(wide / 1.5, 1.);
  vec2 p = vec2((uv.x - .5) * wide / 1.5, .5 - uv.y) / fit + vec2(mix(.5, foot.x, tall), .5);
  p = (p - foot) / 1.06 + foot;
  float grow = dolly + .10 * show + .48 * smoothstep(.12, .44, show) - .22 * smoothstep(.48, .74, show), behind = smoothstep(.44, .72, show);
  vec2 shift = vec2(lamp.x, -lamp.y * .5) * .030 + vec2(.006 * sin(time * .21), .004 * sin(time * .17)) - vec2(track, 0.);
  vec2 l = lamp * vec2(wide, 1.) * .5;
  float cloud = fbm(c * 2.6 + time * .03), near = smoothstep(.40, .10, length(c - l) + (cloud - .5) * .26);
  // the hand carries the lamp: before the cloth turns, a little of the forest shows; afterwards, a little of the room
  float hand = near * smoothstep(.40, .56, show) * (1. - smoothstep(.80, .96, show));
  float edge = smoothstep(-.12, .12, behind * 1.5 - .25 - length(c - vec2(.12, .05)) * .55 + (cloud - .5) * .3);
  float world = clamp(mix(edge, 1. - edge, hand * .8), 0., 1.);
  float rim = length((uv - .5) * vec2(1., .9)), soft = .55 + 3.4 * smoothstep(.34, .72, rim);
  vec3 col = vec3(0.);
  if (world < .995) col += glow(room, look(p, 0., grow, shift), soft) * (1. - world);
  if (world > .005) col += glow(woods, look(p, 1., grow, shift), soft) * world;
  // the weave catches light only while the cloth is changing
  float turning = 4. * world * (1. - world), weave = .5 + .5 * sin(gl_FragCoord.x * 1.9) * sin(gl_FragCoord.y * 1.9);
  col += (col + mix(vec3(.10, .008, .010), vec3(.010, .025, .11), world)) * turning * (.20 + .22 * weave);
  col *= 1. - .62 * smoothstep(.36, .80, rim);
  // a darker corner for the words
  col *= 1. - .50 * smoothstep(.75, .0, uv.y + .45 * uv.x * (1. - tall)) * smoothstep(1.1, .2, uv.x);
  o = vec4(grain(mix(col, air * .1, fog)), 1.);
}`;
// Snow in front of the film. Every flake is a number: its place comes from its index and the clock.
const RAND = `uvec3 pcg(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 rnd(int i, int k) { return vec3(pcg(uvec3(uint(i), uint(k), 77u))) * (1. / 4294967295.); }`;
const SNOW_V = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D lightMap;
uniform vec2 size;
uniform vec4 wake;
uniform float time, scroll, gust;
out vec2 p;
flat out vec4 flake;
flat out vec2 shape;
${RAND}
void main() {
  int id = gl_InstanceID;
  vec3 r = rnd(id, 1), s = rnd(id, 2), h = rnd(id, 3);
  bool lens = id % 211 == 31;
  bool dust = !lens && id % 4 != 0;
  bool veil = dust && id % 13 == 3;
  float z = lens ? 1. : dust ? .08 + .21 * r.z : .32 + .52 * r.z;
  float speed = (lens ? .027 : .006 + .081 * z * z) * (.74 + .56 * s.z);
  float phase = time * (lens ? .32 : .38 + .53 * s.x) + 6.28 * s.y;
  vec2 aspect = vec2(size.x / size.y, 1.);
  vec2 drift = vec2(time * (.004 + .013 * z), -time * speed + scroll * (.045 + .24 * z));
  vec2 uv = fract(r.xy + drift / 1.36) * 1.36 - .18;
  vec2 c = (uv - .5) * aspect;
  float border = max(abs(uv.x - .5), abs(uv.y - .5));
  float enter = 1. - smoothstep(.57, .68, border);

  // A crest travels through slower curls of air.
  float wave = 4.7 * c.x + 2.4 * c.y - .67 * time + .7 * sin(5. * c.y + .26 * time);
  float crest = smoothstep(-.4, 1., cos(wave));
  vec2 eddy = sin(vec2(13. * c.y + 3. * c.x, 11. * c.x - 4. * c.y) + time * vec2(.43, -.35));
  vec2 bend = vec2(.083 * (crest - .36) + .029 * sin(phase), .025 * sin(wave) + .008 * cos(phase));
  bend += (.009 + .018 * crest) * eddy;
  bend += gust * vec2(.053 * sin(wave), .038 * crest);
  // The hand pulls a pocket of air behind it.
  vec2 d = (uv - wake.xy) * aspect;
  vec2 pull = wake.zw * aspect;
  bend += exp(-32. * dot(d, d)) * (pull + vec2(-d.y, d.x) * length(pull) * 6.);
  uv += bend * (lens ? .64 : .27 + .73 * z) / aspect;

  // Powder gathers in folds, leaving clear windows between them.
  vec2 q = (uv - .5) * aspect;
  float bank = sin(6. * q.x + 8. * q.y + .27 * time + 1.6 * eddy.y)
             + .65 * sin(14. * q.y - 5. * q.x + .46 * time + eddy.x);
  float density = smoothstep(-1.04, 1.04, bank + .46 * h.x);
  float clear = smoothstep(.25, .75, uv.y + .64 * uv.x);
  float spin = phase * (1. + h.z) + wave * .3;
  float face = .5 + .5 * cos(spin);

  // Near flakes borrow light from a wider patch.
  vec2 stepUV = (lens ? 2.4 : 1.) / vec2(textureSize(lightMap, 0));
  vec3 light = .25 * (textureLod(lightMap, uv + stepUV * vec2(.8, .4), 0.).rgb
                    + textureLod(lightMap, uv + stepUV * vec2(-.4, .8), 0.).rgb
                    + textureLod(lightMap, uv - stepUV * vec2(.8, .4), 0.).rgb
                    + textureLod(lightMap, uv - stepUV * vec2(-.4, .8), 0.).rgb);
  float peak = max(light.r, max(light.g, light.b));
  float lit = smoothstep(.034, .405, peak);
  vec3 colour = mix(light / max(.05, peak), vec3(1.), .26 + .29 * face);
  float a = enter * (.01 + .99 * lit) * mix(.11, 1., clear);
  a *= mix(lens ? .72 : .12, 1., density) * (.63 + .37 * h.y);
  float passage = smoothstep(-.45, .68, sin(.41 * time + 6.28 * s.y));
  a *= lens ? .31 * passage : veil ? .091 : dust ? .50 : .69 + .38 * face * face * face;
  flake = vec4(colour, .74) * a;

  float radius = dust ? 1.55 + 2.20 * h.y : 3.7 + 10. * r.z * r.z + 2. * h.z;
  if (veil) radius = 31. + 57. * h.z;
  if (lens) radius = 43. + 66. * h.z;
  p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec2 offset = p * radius;
  if (veil) {
    offset.y = offset.y * .42 + offset.x * (.23 * eddy.x + .35);
  } else if (lens) {
    offset.y *= .9 + .09 * face;
  } else if (!dust) {
    offset.y *= .61 + .34 * face;
    offset = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * offset;
  }
  shape = vec2(lens ? -1. : dust ? 0. : 1., h.x - .5);
  gl_Position = vec4(uv * 2. - 1. + offset * (2. / 900.) / aspect, 0., 1.);
}`;
const SNOW_F = `#version 300 es
precision highp float;
in vec2 p;
flat in vec4 flake;
flat in vec2 shape;
out vec4 o;
float soft(vec2 q) {
  float k = max(0., 1. - dot(q, q));
  return k * k * k;
}
void main() {
  float k = soft(p);
  if (shape.x > .5) {
    vec2 lobe = vec2(.26, .6 * shape.y);
    k = .32 * k + .54 * soft((p + lobe * .6) * 1.52) + .47 * soft((p - lobe) * 1.72);
  }
  if (shape.x < -.5) k = .57 * k + .43 * (1. - smoothstep(.01, .87, dot(p, p)));
  o = flake * k;
}`;
// the colour of the air in each part
export const AIRS = { nut: [0.15, 0.045, 0.055], bauble: [0.78, 0.07, 0.09], stage: [0.34, 0.06, 0.08], change: [0.60, 0.40, 0.42], frost: [0.05, 0.05, 0.08], candles: [0.03, 0.03, 0.05], waltz: [0.16, 0.24, 0.46], bloom: [0.52, 0.13, 0.20], earth: [0.30, 0.43, 0.66], tulle: [0.52, 0.36, 0.62] };
export const PALETTES = {
  tulle: [[0.24, 0.14, 0.62], [0.62, 0.38, 1.0], [1.0, 0.42, 0.46], [1.0, 0.76, 0.52]],
  satin: [[0.30, 0.05, 0.09], [0.74, 0.26, 0.30], [1.0, 0.62, 0.56], [1.0, 0.86, 0.78]],
};

export function dream(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const build = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const make = (v, f) => {
    const prog = gl.createProgram();
    gl.attachShader(prog, build(gl.VERTEX_SHADER, v)); gl.attachShader(prog, build(gl.FRAGMENT_SHADER, f));
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    const u = new Proxy({}, { get: (c, k) => (c[k] ??= gl.getUniformLocation(prog, k)) });
    return { prog, u };
  };
  const screen = make(VERT, FRAG), flakes = make(SNOW_V, SNOW_F), earth = make(VERT, GLOBE), cloths = make(VERT, STAGE), passage = make(VERT, CROSS);
  const bare = gl.createVertexArray();
  const clampTo = (small) => { for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, small], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v); };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const chart = gl.createTexture();
  // four frames stay in the projector: two films, two neighbours each
  const reels = [0, 1, 2, 3].map(() => { const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); clampTo(gl.LINEAR_MIPMAP_LINEAR); return { tex, shown: null, used: 0 }; });
  let turnOf = 0;
  const load = (picture) => {
    const reel = reels.find((x) => x.shown === picture) ?? reels.reduce((a, b) => (a.used <= b.used ? a : b));
    reel.used = ++turnOf;
    gl.bindTexture(gl.TEXTURE_2D, reel.tex);
    if (picture !== reel.shown) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D); reel.shown = picture; }
    return reel;
  };
  // and two finished scenes wait here while the eye passes from one to the other
  const rooms = [0, 1].map(() => ({ tex: gl.createTexture(), frame: gl.createFramebuffer(), w: 0, h: 0 }));
  // the room, the forest and their depth arrive when the page asks for them
  const forest = [0, 1, 2].map(() => gl.createTexture());
  // The snow samples a small copy of whichever scene is on screen.
  const lightMap = gl.createTexture(), lightFrame = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE5);
  gl.bindTexture(gl.TEXTURE_2D, lightMap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, lightFrame);
  gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lightMap, 0);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  gl.activeTexture(gl.TEXTURE0);
  let mapWidth, mapHeight, lastTime, lastScroll, gust = 0;
  const wake = new Float32Array(4);
  let sheet = null;
  const look = { own: 0, soft: 0.6, ribbon: 0, drift: 0, zoom: 1, fog: 0, air: AIRS.nut, ball: null, stage: null, turn: [0, 0], stir: [0, 0], mark: [0, 0, 1, 0], tint: PALETTES.tulle, hand: [0, 0], aside: 0, lift: 0, dolly: 0, track: 0, pan: 0, snow: 0, scroll: 0 };
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  function snow(seconds) {
    const { width, height } = canvas;
    if (!width || !height || !look.snow) {
      lastTime = undefined;
      return;
    }
    const scale = look.light ? Math.SQRT2 * 8 : 8;
    const w = Math.ceil(width / scale), h = Math.ceil(height / scale);
    if (w !== mapWidth || h !== mapHeight) {
      gl.activeTexture(gl.TEXTURE5);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.activeTexture(gl.TEXTURE0);
      mapWidth = w;
      mapHeight = h;
    }
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, lightFrame);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);

    // A still frame holds both wakes in place.
    const dt = seconds - lastTime;
    if (seconds !== lastTime) {
      const reset = lastTime === undefined || dt < 0 || dt >= .5;
      const fall = reset ? 0 : Math.exp(-3 * dt);
      gust = reset ? 0 : gust * fall + 2.5 * (look.scroll - lastScroll);
      for (let i = 0; i < 2; i++) {
        const target = .5 + .5 * look.hand[i];
        const move = reset ? 0 : (target - wake[i]) * (1 - Math.exp(-8 * dt));
        wake[i] = reset ? target : wake[i] + move;
        wake[i + 2] = Math.max(-.1, Math.min(.1, wake[i + 2] * fall + move));
      }
      lastTime = seconds;
      lastScroll = look.scroll;
    }
    // Every 31 seconds the fall almost stops for a breath.
    const cycle = Math.floor(seconds / 31);
    const t = Math.max(0, Math.min(1, (seconds - 31 * cycle - 19) / 4));
    const time = seconds - 2.65 * (cycle + t * t * (3 - 2 * t));
    gl.enable(gl.BLEND); gl.bindVertexArray(bare); gl.useProgram(flakes.prog);
    const v = flakes.u;
    gl.uniform1i(v.lightMap, 5);
    gl.uniform2f(v.size, width, height); gl.uniform4fv(v.wake, wake);
    gl.uniform1f(v.time, time); gl.uniform1f(v.scroll, lastScroll); gl.uniform1f(v.gust, Math.tanh(gust));
    const count = canvas.clientWidth < 700 ? 1640 : 3600;
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(count * look.snow * (look.light ? .5 : 1)));
  }
  function scene(picture, look, seconds) {
    const [first, second, between] = Array.isArray(picture) ? picture : [picture, null, 0];
    const reel = first ? load(first) : reels[0];
    if (second && second !== first) { gl.activeTexture(gl.TEXTURE8); load(second); gl.activeTexture(gl.TEXTURE0); }
    const kit = look.stage ? cloths : look.ball ? earth : screen, w = kit.u;
    gl.useProgram(kit.prog);
    gl.uniform2f(w.size, canvas.width, canvas.height); gl.uniform1f(w.time, seconds);
    gl.uniform1f(w.fog, look.fog); gl.uniform3fv(w.air, look.air);
    if (look.stage) {
      gl.uniform1i(w.room, 2); gl.uniform1i(w.woods, 3); gl.uniform1i(w.depth, 4); gl.uniform1f(w.show, look.stage[0]); gl.uniform1f(w.dolly, look.dolly); gl.uniform1f(w.track, look.track); gl.uniform2f(w.lamp, look.stage[1], look.stage[2]);
    } else if (look.ball) {
      gl.uniform1i(w.chart, 1); gl.uniform1f(w.have, sheet ? 1 : 0);
      gl.uniform3fv(w.ball, look.ball); gl.uniform2fv(w.turn, look.turn); gl.uniform2fv(w.stir, look.stir); gl.uniform4fv(w.mark, look.mark);
      if (sheet) { gl.uniform2fv(w.sheet, sheet.k); gl.uniform1f(w.top, sheet.top); gl.uniform1f(w.texel, sheet.texel); }
    } else {
      gl.uniform2f(w.frame, reel.shown?.width || 1, reel.shown?.height || 1); gl.uniform1f(w.have, first ? 1 : 0);
      gl.uniform1i(w.film, 0); gl.uniform1i(w.after, 8); gl.uniform1f(w.between, second && second !== first ? between : 0); gl.uniform1f(w.pan, look.pan);
      gl.uniform2fv(w.hand, look.hand); gl.uniform1f(w.aside, look.aside); gl.uniform1f(w.lift, look.lift); gl.uniform1f(w.zoom, look.zoom); gl.uniform1f(w.own, look.own);
      gl.uniform1f(w.soft, look.soft); gl.uniform1f(w.ribbon, look.ribbon); gl.uniform1f(w.drift, look.drift);
      gl.uniform3fv(w['tint[0]'], look.tint.flat());
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // the canvas is a whole fraction of the screen's own pixels, so scaling it up adds no stripes
  let coarse = devicePixelRatio >= 1.75 ? 2 : 1;
  const fit = () => {
    const area = canvas.clientWidth * canvas.clientHeight, k = Math.min(devicePixelRatio / coarse, Math.sqrt((look.light ? 9e5 : 2.6e6) / Math.max(1, area)));
    const w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h;
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  fit();
  const film = cinema(gl, 'velvet');
  return {
    look, fit, film,
    plant(i, picture) {
      gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(gl.TEXTURE_2D, forest[i]);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D);
      for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
      gl.activeTexture(gl.TEXTURE0);
    },
    // for a slow machine: fewer pixels and half the snow
    ease() { coarse += 1; look.light = true; fit(); },
    // the drawn map for the globe; k is its width per unit of the projection
    wrap(map, k, top) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, chart);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);
      gl.generateMipmap(gl.TEXTURE_2D);
      for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
      gl.activeTexture(gl.TEXTURE0);
      sheet = { k: [k / map.width, k / map.height], top, texel: k };
    },
    // next: { picture, look } of the scene that follows; cross: how far the eye has gone into it
    draw(picture, seconds, next = null, cross = 0, plain = false) {
      gl.disable(gl.BLEND); gl.bindVertexArray(null);
      if (!next || cross <= 0) scene(picture, look, seconds);
      else {
        [[picture, look], [next.picture, { ...look, ...next.look }]].forEach(([p, l], i) => {
          const r = rooms[i];
          gl.activeTexture(gl.TEXTURE6 + i); gl.bindTexture(gl.TEXTURE_2D, r.tex);
          if (r.w !== canvas.width || r.h !== canvas.height) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, r.w = canvas.width, r.h = canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); clampTo(gl.LINEAR_MIPMAP_LINEAR);
            gl.bindFramebuffer(gl.FRAMEBUFFER, r.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.tex, 0);
          }
          gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, r.frame);
          scene(p, l, seconds);
          gl.activeTexture(gl.TEXTURE6 + i); gl.generateMipmap(gl.TEXTURE_2D);
          gl.activeTexture(gl.TEXTURE0);
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        const w = passage.u;
        gl.useProgram(passage.prog); gl.uniform1i(w.from, 6); gl.uniform1i(w.into, 7);
        gl.uniform2f(w.size, canvas.width, canvas.height); gl.uniform1f(w.cross, cross); gl.uniform1f(w.time, seconds); gl.uniform1f(w.plain, plain ? 1 : 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      snow(seconds);
      film.develop();
    },
  };
}
