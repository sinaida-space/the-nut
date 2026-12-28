import { FLURRY } from './flurry.js';
// The page lays out the text. The canvas draws its surface.
const VERT = `#version 300 es
uniform vec4 box;
out vec2 uv;
void main() {
  vec2 p = vec2[4](vec2(0), vec2(1, 0), vec2(0, 1), vec2(1))[gl_VertexID];
  uv = p;
  vec2 q = box.xy + p * box.zw;
  gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., 0., 1.);
}`;

// A line of a title is a sheet in space: four corners, each with its distance from the eye.
const SHEET = `#version 300 es
uniform vec3 corner[4];
out vec2 uv;
void main() {
  uv = vec2[4](vec2(0), vec2(1, 0), vec2(0, 1), vec2(1))[gl_VertexID];
  vec3 c = corner[gl_VertexID];
  gl_Position = vec4((c.x * 2. - 1.) * c.z, (1. - c.y * 2.) * c.z, 0., c.z);
}`;
// The eye stands EYE screen widths in front of the page. pose: rx, ry in radians, x, y, z in pixels, pull for a stretch along the way, and the point it turns around.
const EYE = 0.86;
export function corners(box, pose, W, H) {
  const far = W * EYE, [px, py] = pose?.pivot ?? [0.5, 0.5], ox = box.x + box.w * px, oy = box.y + box.h * py;
  const { rx = 0, ry = 0, x = 0, y = 0, z = 0, pull = 0 } = pose ?? {}, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), out = [];
  for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const a = (box.x + box.w * u - ox) * (1 - pull * 0.5), b = (box.y + box.h * v - oy) * (1 + pull), y1 = b * cx, z1 = b * sx, x2 = a * cy - z1 * sy, z2 = a * sy + z1 * cy;
    const d = (far - z2 - z) / far;
    if (d < 0.05) return null;
    out.push(0.5 + (ox + x2 + x - W / 2) / d / W, 0.5 + (oy + y1 + y - H / 2) / d / H, d);
  }
  return out;
}

const SURFACE = `
uniform highp sampler2D field;
vec4 fibres(vec2 p) { return textureLod(field, (p + .5) / 256., 0.); }
vec4 smoothField(vec2 p) {
  vec2 f = fract(p);
  return fibres(floor(p) + f * f * (3. - 2. * f));
}
float noise(vec2 p) { return smoothField(p).r; }
const mat2 turn = mat2(.8, .6, -.6, .8);
vec3 powder(vec3 base, vec4 grit, float light) {
  float fleck = (grit.x - .5) * .109 + (grit.y - .5) * .066;
  float flash = smoothstep(.894, .985, grit.z) * (.5 + .5 * light);
  return min(vec3(.985, .989, .995), base + fleck + flash * .35);
}`;

const TYPE = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 o;
uniform highp sampler2D mask;
uniform vec2 size;
uniform float em, pad, settle, wear, alpha, time;
uniform vec2 lamp;
uniform vec3 tone;
uniform float drift, blur, shine;
uniform vec4 spot; // a low light near the word: its place and reach in pixels, and how dark the rest is
${SURFACE}
float ink(vec2 p, float lod) { return textureLod(mask, p / size, lod).r; }
// a letter seen through a sleepy eye
float haze(vec2 p, float r) {
  float px = r * float(textureSize(mask, 0).x) / size.x, lod = max(0., log2(px * .55)), sum = ink(p, lod);
  for (int i = 0; i < 12; i++) { float a = 2.4 * float(i), d = r * sqrt((float(i) + .5) / 12.); sum += ink(p + d * vec2(cos(a), sin(a)), lod); }
  return sum / 13.;
}
vec4 facet(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u);
  uvec4 n = (q.x ^ q.y) * uvec4(1597334673u, 2246822519u, 3266489917u, 668265263u);
  n ^= n >> 15; n *= 2246822519u; n ^= n >> 13;
  return vec4(n) / 4294967295.;
}
// A crystal is a tiny mirror: it answers only when its own tilt sends the lamp to the eye.
vec3 crystals(vec2 p, float cell, float share, float tight, float core) {
  vec2 at = p / cell, id = floor(at);
  vec4 a = facet(id + 40.), b = facet(id + 977.);
  if (a.x > share) return vec3(0.);
  vec2 d = fract(at) - .32 - .36 * b.xy;
  vec2 tilt = a.yz * 2. - 1.;
  // the lamp hangs near, so the lit angle drifts across a word
  vec2 lit = fract((lamp + p / em * vec2(.23, .31)) * .5) * 2. - 1.;
  vec2 miss = abs(tilt - lit); miss = min(miss, 2. - miss);
  float flash = exp(-dot(miss, miss) * tight);
  float r2 = dot(d, d);
  float edge = 1. - smoothstep(.20, .32, sqrt(r2));
  float point = exp(-r2 * core), halo = .20 * exp(-r2 * 30.) * edge;
  // a breath of colour at the rim of the flash, white in the middle
  vec3 prism = .62 + .38 * cos(6.2832 * (b.z + flash * .6 + vec3(0., .33, .67)));
  return flash * (point * vec3(1., .985, .95) * 1.5 + halo * prism * 1.7) * (.35 + .65 * b.w);
}

void main() {
  // now and then the picture slips for a moment, like an old tape
  float tape = fract(time / 13.), slip = step(.955, tape) * step(tape, .972);
  vec2 p = uv * size; p.x += slip * em * .05 * (facet(vec2(floor(p.y / em * 13.) + 500., floor(time * 18.))).x - .5) * step(.55, facet(vec2(floor(p.y / em * 5.) + 90., floor(time * 9.))).y);
  vec2 q = p / em;
  float lod = log2(em * float(textureSize(mask, 0).x) / size.x);
  // the word is there at once; snow takes its time
  float here = smoothstep(0., .22, settle) * (1. - smoothstep(.35, 1., wear));
  float load = smoothstep(.08, 1., settle) * (1. - smoothstep(0., .7, wear));
  float near = ink(p, lod - 2.);
  float soft = 0., melt = smoothstep(.02, .3, blur);
  if (blur > .02) {
    soft = smoothstep(.5 - .5 * min(1., .35 + blur), .5 + .5 * min(1., .35 + blur), haze(p, em * .24 * blur)) * here;
    if (blur > .3) { o = vec4(tone * .92 * soft, soft) * alpha; return; }
  }
  if (melt <= 0. && near <= 0. && ink(p + vec2(0., .1) * em, lod - 3.) <= 0.) { o = vec4(0.); return; }

  vec4 bank = smoothField(q * vec2(7.3, 5.1)), crust = fibres(turn * q * 29.), grit = fibres(q * min(em * .78, 159.)), crumb = fibres(turn * q * min(em * .35, 67.));
  // far away the letters shrink, and the mask gives a coarser copy of itself
  float small = max(0., log2(length(fwidth(p)) * .7 * float(textureSize(mask, 0).x) / size.x));
  float body = smoothstep(.3, .7, ink(p, small));

  // a flat face in the light of the scene, with the grain of pressed snow
  float across = (p.x - pad) / (size.x - 2. * pad);
  vec3 face = tone * (.90 + (grit.x - .5) * .10 + (crumb.y - .5) * .06);

  // the cap: only edges that look up carry snow, and the counters fill a little
  vec2 warp = ((crust.xy - .5) * .006 + (crumb.xy - .5) * .003) * em * drift;
  vec2 at = p + warp;
  float up = smoothstep(.30, .82, ink(at + vec2(0., .055) * em, lod - 4.4)) * (1. - .92 * ink(at - vec2(0., .13) * em, lod - 3.8));
  float high = (.014 + .088 * bank.y * bank.y + .02 * crust.z) * up * load * drift;
  float cap = smoothstep(.35, .7, ink(at + vec2(0., high * em), max(0., lod - 6.6)));
  float sag = (.010 + .062 * bank.z * bank.z + .012 * crumb.w) * load * drift;
  float lap = body * (1. - smoothstep(.25, .75, ink(at - vec2(0., sag * em), max(0., lod - 6.8)))) * load;
  float snowy = clamp(max(cap * (1. - body) * step(.0005, high), lap), 0., 1.);
  float tall = ink(at + vec2(0., .03) * em, lod - 5.);
  vec3 snow = mix(vec3(1.), tone, .30 * smoothstep(.25, 1., tall));
  snow = powder(snow, grit, 1. - tall);
  float cover = min(1., body + snowy);
  vec3 col = mix(face, snow, snowy) * cover;

  // sparks sit in the snow and breathe with it
  float breath = .72 + .38 * sin(time * .7 + bank.x * 5. + across * 3.);
  float cell = max(2.4, em * .013);
  vec3 glint = crystals(p, cell, .55, 9., 34.) * .5 + crystals(turn * p + 31., cell * 2.1, .5, 11., 70.) * 1.1
             + crystals(p + 57., cell * 4.6, .42, 15., 210.) * 2.4 + crystals(turn * p + 83., cell * 10., .34, 20., 700.) * 3.4;
  float lit = exp(-dot(p - spot.xy, p - spot.xy) / (spot.z * spot.z));
  col *= mix(vec3(1.), mix(vec3(.30, .15, .165), vec3(1.16, 1.08, 1.), lit), spot.w);
  col += glint * breath * cover * mix(.55, 1.1, snowy) * shine * mix(1., .35 + 1.1 * lit, spot.w);
  float seen = cover * here;
  o = vec4(col * here, seen) * alpha;
  if (melt > 0.) o = mix(o, vec4(tone * .92 * soft, soft) * alpha, melt);
}`;

// Loose snow in the air. It flies over the whole window, behind the letters, while a title is there.
const AIR = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 o;
uniform vec2 size, lamp;
uniform float time, alpha, warm;
${FLURRY}
void main() { o = vec4(max(vec3(0.), flurry(uv * size, size, lamp, time, warm)) * alpha, 0.); }`;

// A window at night with warmth behind it. Frost covers the glass; a breath melts it open.
const PANE = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 o;
uniform vec2 size;
uniform float part, time, dim;
${SURFACE}

// one frost fern per cell: a stem, side needles at sixty degrees, finer needles on them
float fern(vec2 p, float seed) {
  vec2 id = floor(p); float best = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = id + vec2(i, j); vec4 r = fibres(c * 3. + seed);
    float a = r.z * 6.2832; vec2 d = p - c - r.xy;
    d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
    d.y += .22 * sin(d.x * 2.1 + r.w * 6.) + .05 * sin(d.x * 9. + r.x * 6.);
    float along = d.x + .75, wide = .62 * smoothstep(0., .5, along) * smoothstep(1.7, .55, along);
    float off = abs(d.y);
    float needle = abs(fract((along - off * .577) * 11.) - .5) * 2., hair = abs(fract((along + off * .9) * 31.) - .5) * 2.;
    float leaf = smoothstep(wide, wide * .55, off) * step(.001, wide);
    float line = pow(1. - needle, 1.7) * (.35 + .75 * hair) * (.45 + .55 * noise(p * 7. + r.xy * 9.)) + exp(-off * 46.) * .55;
    best = max(best, leaf * line * (.55 + .45 * r.w));
  }
  return best;
}

void main() {
  float wide = size.x / size.y;
  vec2 p = vec2((uv.x - .5) * wide, uv.y - .5);
  float n = noise(p * 5. + 9.) * .55 + noise(p * 17.) * .28 + noise(turn * p * 53.) * .17;
  float breath = .5 + .5 * sin(time * .55);
  // the clearing starts as a breath-wide spot and runs outward unevenly
  float reach = part * part * (1.9 + .55 * wide) + .035 * breath * smoothstep(0., .02, part) * (1. - part);
  float edge = length(p * vec2(1., 1.12)) + (n - .5) * .42 - reach;
  float ice = part <= 0. ? 1. : smoothstep(-.012, .10, edge);
  if (ice <= 0.) { o = vec4(0.); return; }
  float melt = part <= 0. ? 0. : exp(-pow((edge - .035) * 24., 2.));

  // ferns grow from the frame inward and leave the middle of the pane misted
  vec2 w = p + (smoothField(p * 6. + 3.).xy - .5) * .09 + (smoothField(p * 21.).zw - .5) * .022;
  float depth = smoothstep(.20, .82, length(p * vec2(1. / max(wide, .8), 1.)) + (n - .5) * .62);
  float a = fern(w * 3.6 + 4., 11.), b = fern(turn * w * 8.5 + 9., 37.), c = fern(w * 19., 73.), e = fern(turn * w * 41., 5.);
  float veins = max(a * .9, max(b * .85, max(c * .7, e * .55))) * (.10 + .90 * depth);
  float mist = .20 + .22 * n + .10 * (fibres(p * 340.).x - .5);
  float frost = clamp(mist + veins * .75 + .30 * depth, 0., 1.);

  // the room behind: two soft lamps, one breathing, seen through ice
  vec2 l1 = p - vec2(-.16 * wide, .10), l2 = p - vec2(.27 * wide, -.06);
  float glow = exp(-dot(l1, l1) * 5.5) * (.8 + .2 * breath) + .6 * exp(-dot(l2, l2) * 8.);
  // lamps far behind the glass, out of focus
  float bulbs = 0.;
  for (int i = 0; i < 9; i++) { vec4 r = fibres(vec2(float(i) * 7. + 3., 5.)); vec2 d = p - vec2((r.x - .5) * wide * 1.1, (r.y - .45) * .8); bulbs += smoothstep(.052 + .02 * r.z, .036, length(d)) * (.4 + .6 * r.w) * (.75 + .25 * sin(time * (.4 + r.z) + r.x * 9.)); }
  vec3 warm = vec3(.50, .105, .07) * glow + vec3(.42, .15, .075) * bulbs * .55 + vec3(.045, .010, .018);
  vec3 cold = vec3(.030, .040, .062) + vec3(.40, .46, .52) * frost * frost * (.55 + .45 * (1. - uv.y));
  vec3 col = warm * (1. - .62 * frost) + cold + warm * veins * .35;
  // grains of ice answer the lamp and breathe
  vec4 g = fibres(floor(gl_FragCoord.xy / 2.));
  vec4 h = fibres(floor(turn * gl_FragCoord.xy / 3.) + 91.);
  float wake = .5 + .5 * sin(time * (.5 + g.y * 1.3) + g.x * 40.);
  col += smoothstep(.97, 1., g.z) * wake * vec3(.95, .97, 1.) * (.10 + 1.1 * veins);
  col += melt * (vec3(.50, .56, .62) * (.35 + .65 * h.x) + step(.93, h.y) * wake * vec3(1.2, 1.1, 1.));
  vec2 frame = mod(floor(time * 20.) * vec2(37., 113.), 256.);
  col += (fibres(gl_FragCoord.xy - .5 + frame).w - .5) * .035;
  float vig = 1. - .38 * smoothstep(.35, 1.05, length(p / vec2(max(wide, 1.), 1.)));
  o = vec4(clamp(col, 0., 1.) * vig * dim * ice, ice);
}`;

export function veil(canvas) {
  // The DOM titles remain visible if the graphics layer cannot be compiled.
  try { return lettering(canvas); } catch { return null; }
}
function lettering(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const build = (f, v = VERT) => {
    const prog = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(prog));
    return { prog, u: new Proxy({}, { get: (c, k) => (c[k] ??= gl.getUniformLocation(prog, k)) }) };
  };
  const type = build(TYPE, SHEET), pane = build(PANE), air = build(AIR);
  // Both materials share one tile of independent random channels.
  const tile = new Uint8Array(256 * 256 * 4);
  let seed = 7943;
  for (let i = 0; i < tile.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    tile[i] = seed >>> 24;
  }
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, tile);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  for (const program of [pane, type, air]) {
    gl.useProgram(program.prog);
    gl.uniform1i(program.u.field, 1);
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindVertexArray(gl.createVertexArray());
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let coarse = devicePixelRatio >= 1.75 ? devicePixelRatio / 1.5 : 1, last = '';
  const known = new Map(), sheet = document.createElement('canvas'), pen = sheet.getContext('2d', { willReadFrequently: false });
  const widest = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const [maxWidth, maxHeight] = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(devicePixelRatio / coarse, Math.sqrt(8e6 / Math.max(1, w * h)), maxWidth / w, maxHeight / h);
    const width = Math.floor(w * k), height = Math.floor(h * k);
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width; canvas.height = height;
    gl.viewport(0, 0, canvas.width, canvas.height); last = '';
  };
  // The mask follows the browser’s line breaks and glyph positions.
  function cut(el, rect) {
    const em = parseFloat(getComputedStyle(el).fontSize), pad = Math.min(em * 0.9, 190), w = rect.width + pad * 2, h = rect.height + pad * 2;
    const k = Math.min(devicePixelRatio / coarse, widest / w, 2048 / h);
    sheet.width = Math.ceil(w * k); sheet.height = Math.ceil(h * k);
    pen.setTransform(k, 0, 0, k, 0, 0); pen.fillStyle = '#000'; pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#fff'; pen.textBaseline = 'alphabetic';
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
    for (let node; (node = walk.nextNode());) {
      const css = getComputedStyle(node.parentElement);
      pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const up = pen.measureText('H'), text = node.data;
      // Reserve a little space for the crust in tightly tracked headings.
      const tracking = parseFloat(css.letterSpacing) / parseFloat(css.fontSize) || 0;
      const widthScale = 1 + Math.max(-.063, Math.min(0, tracking));
      pen.save();
      pen.scale(widthScale, 1);
      let i = 0;
      for (const c of text) {
        range.setStart(node, i); range.setEnd(node, i += c.length);
        const r = range.getBoundingClientRect();
        if (!r.width || !c.trim()) continue;
        const mid = (up.fontBoundingBoxAscent - up.fontBoundingBoxDescent) / 2;
        const x = r.left - rect.left + pad, y = (r.top + r.bottom) / 2 - rect.top + pad + mid;
        const inset = (1 - widthScale) * pen.measureText(c).width / 2;
        pen.fillText(c, (x + inset) / widthScale, y);
      }
      pen.restore();
    }
    const old = known.get(el), tex = old?.tex ?? gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
    return { tex, em, pad, w, h, pixels: sheet.width * sheet.height, key: `${rect.width.toFixed(1)} ${rect.height.toFixed(1)} ${el.textContent}` };
  }
  return {
    fit,
    ease() { coarse *= 1.4; for (const t of known.values()) t.key = ''; last = ''; fit(); },
    forget() { for (const t of known.values()) t.key = ''; last = ''; },
    // part: 0 closed, 1 open. words: [{ el, settle, wear, alpha }]
    draw({ part, words, time = 0, dim = 1, lamp = [0, 0], tone = [.95, .93, .91], drift = .5, shine = 1, spot = null, dust = 1 }) {
      const seen = words.filter((t) => t.alpha > 0.005 && t.settle > 0 && t.wear < 1).map((t) => ({ ...t, rect: t.el.getBoundingClientRect() })).filter(({ rect: r, pose }) => r.width && (pose || r.bottom > -200 && r.top < innerHeight + 200));
      // A still frame needs one draw.
      const key = JSON.stringify([part, part < 1 || words.length ? time : 0, spot, dim, seen.length ? lamp.map((v) => v.toFixed(3)) : 0, tone, seen.map((t) => [t.settle, t.wear, t.alpha, t.rect.top, t.rect.left, t.rect.width, t.el.textContent, t.pose])]);
      if (key === last) return;
      last = key;
      // The pane replaces the entire buffer, including the clearing.
      if (part < 1) {
        gl.disable(gl.BLEND);
        const u = pane.u;
        gl.useProgram(pane.prog); gl.uniform4f(u.box, 0, 0, 1, 1); gl.uniform2f(u.size, canvas.width, canvas.height);
        gl.uniform1f(u.part, part); gl.uniform1f(u.time, time); gl.uniform1f(u.dim, dim);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.enable(gl.BLEND);
      const W = canvas.clientWidth, H = canvas.clientHeight, u = type.u, step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      const loose = Math.max(0, ...seen.map((t) => t.alpha * step(0, 0.22, t.settle) * (1 - step(0.35, 1, t.wear))));
      if (loose > 0.01) { gl.useProgram(air.prog); gl.uniform4f(air.u.box, 0, 0, 1, 1); gl.uniform2f(air.u.size, W, H); gl.uniform2f(air.u.lamp, spot ? spot[0] / W : 0.6 + lamp[0] * 0.12, spot ? spot[1] / H : -0.04 + lamp[1] * 0.1); gl.uniform1f(air.u.warm, spot ? 1 : 0.75); gl.uniform1f(air.u.time, time); gl.uniform1f(air.u.alpha, loose * (spot ? 1 : 0.8) * dust); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      for (const { el, rect, settle, wear, alpha, pose } of seen) {
        let t = known.get(el);
        if (t?.key !== `${rect.width.toFixed(1)} ${rect.height.toFixed(1)} ${el.textContent}`) t = cut(el, rect);
        known.delete(el); known.set(el, t);
        const sheet = corners({ x: rect.left - t.pad, y: rect.top - t.pad, w: t.w, h: t.h }, pose, W, H);
        if (!sheet) continue;
        gl.useProgram(type.prog); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform3fv(u.corner, sheet);
        gl.uniform2f(u.size, t.w, t.h); gl.uniform1f(u.em, t.em); gl.uniform3fv(u.tone, tone); gl.uniform1f(u.drift, drift); gl.uniform1f(u.shine, shine); gl.uniform4f(u.spot, spot ? spot[0] - rect.left + t.pad : 0, spot ? spot[1] - rect.top + t.pad : 0, spot ? spot[2] : 1, spot ? spot[3] : 0); gl.uniform1f(u.blur, pose?.blur ?? 0); gl.uniform1f(u.pad, t.pad);
        gl.uniform2f(u.lamp, lamp[0] - rect.top / 900, lamp[1] + rect.left / 1400); gl.uniform1f(u.settle, settle); gl.uniform1f(u.wear, wear); gl.uniform1f(u.alpha, alpha); gl.uniform1f(u.time, time);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      // Retire old masks first. Large titles fill the budget faster than small ones.
      let pixels = 0;
      for (const [el, t] of known) if (el.isConnected) pixels += t.pixels; else { gl.deleteTexture(t.tex); known.delete(el); }
      for (const [el, t] of known) {
        if (known.size <= 24 && pixels <= 16e6) break;
        gl.deleteTexture(t.tex); known.delete(el); pixels -= t.pixels;
      }
    },
  };
}
