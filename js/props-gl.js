// The room shared by the papers and the petals: one lamp with a soft shadow, a floor of dark boards,
// haze in the beam, a shallow lens and film grain.
import { ru } from './words.js';
import { cinema } from './cinema.js';
export const PRINT = '"Nut Print", Didot, "Bodoni 72", serif';
// the fat face of the nineteenth century, Abril Fatface under the Open Font License; Old Standard Bold carries the Russian letters
export const printed = async () => { const f = new FontFace('Nut Print', `url(${new URL(ru ? '../fonts/oldstandard/OldStandard-Bold-v1.woff2' : '../fonts/papers/fatface-v1.woff2', import.meta.url)})`); try { document.fonts.add(await f.load()); } catch { /* the next serif in the list prints the page */ } };

export const LIGHT = `
uniform mat4 lampView;
uniform vec3 lampAt, lampAim, lampTone, ambient, eye;
uniform vec2 cone;        // cosines of the outer and the inner edge of the beam
uniform float unit; // length that the scene is built in: a stage is one, a flower is a tenth
uniform float bulb, reach; // size of the source, distance where its light is one
uniform highp sampler2D shade, dust; // depth seen from the lamp; a square of random values
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float value(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return textureLod(dust, (i + f + .5) / 256., 0.).r; }
float cloud(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * value(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s * 1.03; }
float beam(vec3 p) {
  vec3 d = p - lampAt; float r = length(d);
  return smoothstep(cone.x, cone.y, dot(d / r, lampAim)) * min(reach * reach / (r * r), 1.7);
}
const float NEAR = .15, FAR = 14.;
float metres(float z) { z = z * 2. - 1.; return unit * 2. * NEAR * FAR / (FAR + NEAR - z * (FAR - NEAR)); }
float open(vec3 p, float turn) {
  vec4 q = lampView * vec4(p, 1.); vec3 s = q.xyz / q.w * .5 + .5;
  if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1.) return 1.;
  float here = q.w, wide = bulb / here * lampView[1][1] * .25 + .002, near = 0., n = 0.;
  for (int i = 0; i < 8; i++) {
    float r = sqrt((float(i) + .5) / 8.), a = float(i) * 2.39996 + turn;
    float z = metres(textureLod(shade, s.xy + vec2(cos(a), sin(a)) * r * wide, 0.).r);
    if (z < here - .012 * unit) { near += z; n++; }
  }
  if (n < .5) return 1.;
  near /= n;
  float blur = clamp(wide * (here - near) / near * 2.2, .0011, .05), lit = 0.;
  for (int i = 0; i < 12; i++) {
    float r = sqrt((float(i) + .5) / 12.), a = float(i) * 2.39996 + turn * 1.7;
    lit += step(here - (.010 + blur * .5) * unit, metres(textureLod(shade, s.xy + vec2(cos(a), sin(a)) * r * blur, 0.).r));
  }
  return lit / 12.;
}`;

const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
const FULL = `${HEAD}out vec2 uv; void main() { uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;

const FLOOR_V = `${HEAD}uniform mat4 view; out vec3 at; void main() { vec2 p = vec2[4](vec2(-1), vec2(1, -1), vec2(-1, 1), vec2(1))[gl_VertexID] * 16.; at = vec3(p.x, 0., p.y); gl_Position = view * vec4(at, 1.); }`;
const FLOOR_F = `${HEAD}in vec3 at; out vec4 o; uniform float plank; uniform vec3 wood; ${LIGHT}
void main() {
  float far = length(at - eye);
  vec2 p = at.xz / plank; float row = floor(p.x), side = fract(p.x);
  float shift = hash(vec2(row, 3.)) * 9., ends = fract((p.y + shift) / 7.);
  float px = fwidth(p.x) + .004, seam = smoothstep(.012 + px, .004, min(side, 1. - side)) * .8, butt = smoothstep(.0016 + px * .2, .0005, min(ends, 1. - ends)) * .7;
  float id = hash(vec2(row, floor((p.y + shift) / 7.)));
  vec2 q = vec2(p.x * 5. + id * 40., p.y * .55 + id * 17.);
  float grain = cloud(q * vec2(1.6, .7) + cloud(q * .5) * 1.6), fine = value(vec2(p.x * 90. + grain * 9., p.y * 2.4)), worn = cloud(at.xz * 1.3 + 4.);
  float scratch = smoothstep(.93, 1., value(vec2(p.x * 34. + p.y * 1.7, p.y * .7 + id * 9.))) * worn;
  vec3 base = wood * (.45 + .7 * id * .5 + .65 * grain) * (.82 + .3 * fine) * (.55 + .8 * worn);
  base *= 1. - max(seam, butt);
  vec3 n = normalize(vec3((side - .5) * .10 + (grain - .5) * .16 + (fine - .5) * .10, 1., (worn - .5) * .14));
  vec3 l = lampAt - at; float r = length(l); l /= r; vec3 v = normalize(eye - at), h = normalize(l + v);
  float lit = beam(at); if (lit > .002) lit *= open(at, hash(gl_FragCoord.xy) * 6.283);
  float rough = mix(26., 70., worn), spec = pow(max(dot(n, h), 0.), rough) * (.35 + .65 * worn) * (.012 + .42 * pow(1. - max(dot(v, h), 0.), 4.)) * rough * .05;
  vec3 c = base * (lampTone * lit * max(dot(n, l), 0.) + ambient * (1. - .5 * seam)) + lampTone * lit * (spec * (1. - seam) + scratch * .006);
  o = vec4(c, far);
}`;

const HAZE_F = `${HEAD}in vec2 uv; out vec4 o; uniform sampler2D scene; uniform mat4 back; uniform float haze, time; ${LIGHT}
void main() {
  vec4 a = back * vec4(uv * 2. - 1., 1., 1.); vec3 way = normalize(a.xyz / a.w - eye);
  vec4 s = textureLod(scene, uv, 0.); float end = min(s.a, 13. * unit), sum = 0., j = hash(gl_FragCoord.xy + fract(time) * 61.);
  for (int i = 0; i < 12; i++) {
    vec3 p = eye + way * end * (float(i) + j) / 12.;
    vec4 q = lampView * vec4(p, 1.); vec3 c = q.xyz / q.w * .5 + .5;
    float lit = c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1. ? 1. : step(q.w - .02 * unit, metres(textureLod(shade, c.xy, 0.).r));
    sum += min(beam(p), 3.) * lit * (.55 + .9 * value(p.xz * 1.1 + p.y * .8 + time * .05));
  }
  vec3 glow = max(s.rgb - 1.1, 0.) * vec3(.3, .22, .2);
  o = vec4(glow + lampTone * sum * end / 12. / unit * haze, 1.);
}`;
const BLUR_F = `${HEAD}in vec2 uv; out vec4 o; uniform sampler2D scene; uniform vec2 way; void main() { vec4 s = vec4(0.); float n = 0.; for (int i = -7; i <= 7; i++) { float w = exp(-float(i * i) / 18.); s += w * textureLod(scene, uv + way * float(i), 0.); n += w; } o = s / n; }`;
const LENS_F = `${HEAD}in vec2 uv; out vec4 o; uniform sampler2D scene, air; uniform vec2 size; uniform float focus, open, grain, fade, time, silver; uniform vec3 edge;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float circle(float d) { return min(abs(d - focus) / d * open, .034); }
void main() {
  vec2 asp = vec2(size.y / size.x, 1.); if (size.x < size.y) asp = vec2(1., size.x / size.y);
  vec4 mid = textureLod(scene, uv, 0.); float own = circle(mid.a), turn = hash(gl_FragCoord.xy) * 6.283; vec3 sum = mid.rgb; float n = 1.;
  float far = own; for (int i = 0; i < 6; i++) { float a = float(i) * 1.047 + turn; float d = textureLod(scene, uv + vec2(cos(a), sin(a)) * asp * .017, 0.).a; if (d < mid.a) far = max(far, circle(d)); }
  if (far > .0007) for (int i = 0; i < 28; i++) {
    float r = sqrt((float(i) + .5) / 28.) * far, a = float(i) * 2.39996 + turn;
    vec4 s = textureLod(scene, uv + vec2(cos(a), sin(a)) * r * asp, 0.); float c = circle(s.a); if (s.a > mid.a) c = min(c, own);
    float w = smoothstep(r - .0012, r + .0004, c); sum += min(s.rgb, 3.) * w; n += w;
  }
  vec3 c = sum / n + textureLod(air, uv, 0.).rgb;
  vec2 q = (uv - .5) * vec2(1.05, 1.1); c *= mix(1., smoothstep(.95, .18, length(q)), .72); c *= fade;
  // the curve is taken from the strongest channel, so a bright copper stays copper
  float top = max(c.r, max(c.g, c.b)) + 1e-5, curve = 1. - exp(-top * 1.35); curve = mix(curve, curve * curve * (3. - 2. * curve), .55);
  c *= curve / top; c = mix(c, vec3(dot(c, vec3(.35, .5, .15))), .10 * curve);
  float grey = dot(c, vec3(.32, .52, .16)); c = mix(c, grey * mix(vec3(.70, .90, 1.32), vec3(.88, .96, 1.18), smoothstep(0., .75, grey)), silver); // the cold palette of the window
  c = pow(max(c, 0.), vec3(1. / 2.2)) + edge * (1. - curve);
  vec2 g = floor(gl_FragCoord.xy / max(1., size.y / 1000.)); float f = floor(time * 14.);
  float speck = (hash(g + f * 17.3) + hash(g * 1.7 + f * 5.1 + 9.) + hash(floor(g / 2.) + f * 3.7)) / 3. - .5;
  c += speck * grain * (.35 + 1.1 * sqrt(max(curve, 0.)) * (1.2 - curve));
  o = vec4(c, 1.);
}`;

export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export function times(a, b) { const m = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) m[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return m; }
export function look(eye, at, up, half, aspect, shift = [0, 0], near = 0.15, far = 14) {
  const z = norm(eye.map((v, i) => v - at[i])), x = norm(cross(up, z)), y = cross(z, x), f = 1 / half, dot = (a) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
  const v = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, dot(x), dot(y), dot(z), 1];
  return times([f / aspect, 0, 0, 0, 0, f, 0, 0, -shift[0], -shift[1], (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0], v);
}
export function inverse(m) {
  const a = [0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => (c < 4 ? m[c * 4 + r] : +(c - 4 === r))));
  for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; a[i] = a[i].map((v) => v / d); for (let r = 0; r < 4; r++) if (r !== i) { const f = a[r][i]; a[r] = a[r].map((v, c) => v - f * a[i][c]); } }
  return new Float32Array(16).map((_, i) => a[i % 4][4 + (i >> 2)]);
}
export const random = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Gives the browser a turn between two pieces of work. A message waits less than a timer does.
export const pause = () => new Promise((go) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); go(); }; port2.postMessage(0); });

// A thing set loose by the scroll finishes its fall on its own; scrolled back, it rewinds like film.
// Time running backwards starts the scene afresh at the given progress.
export function clock(lengths, pace = 1) {
  const age = lengths.map(() => 0); let last = null;
  return (wanted, time, still) => {
    const dt = last === null ? 0 : Math.max(0, Math.min(0.1, time - last)); const first = last === null || time < last; last = time;
    return age.map((a, i) => {
      const w = Math.max(0, Math.min(lengths[i], wanted[i]));
      if (still || first) return age[i] = w;
      return age[i] = wanted[i] > 0 ? Math.min(lengths[i], Math.max(w, a + dt * pace)) : Math.max(0, a - dt * pace * 3.5);
    });
  };
}

// Progress as the camera feels it: it follows the scroll with a little weight.
export function weight(lag = 0.28) {
  let at = null, last = 0;
  return (to, time, still) => { const dt = time - last; last = time; if (still || at === null || dt < 0) return at = to; return at += (to - at) * (1 - Math.exp(-Math.min(dt, 0.1) / lag)); };
}

// One shot between two views. Distance changes by ratio, so a pull back from a petal to a stage runs at an even pace.
export function between(a, b, t) {
  if (t <= 0) return a; if (t >= 1) return b;
  const list = (x, y, k = t) => x.map((v, i) => mix(v, y[i], k)), ratio = (x, y) => x * (y / x) ** t;
  const travel = (from, to, eye, end) => {
    const p = eye.map((v, i) => v - from[i]), q = end.map((v, i) => v - to[i]), l = Math.hypot(...p), m = Math.hypot(...q), d = ratio(l, m), way = norm(list(norm(p), norm(q))), k = Math.abs(m - l) < 1e-3 ? t : (d - l) / (m - l), at = list(from, to, k);
    return { at, eye: at.map((v, i) => v + way[i] * d), d };
  };
  const c = travel(a.camera.at, b.camera.at, a.camera.eye, b.camera.eye), l = travel(a.lamp.to, b.lamp.to, a.lamp.at, b.lamp.at), far = (v) => Math.hypot(...v.at.map((x, i) => x - v.to[i]));
  return {
    camera: { eye: c.eye, at: c.at, half: mix(a.camera.half, b.camera.half, t), shift: list(a.camera.shift, b.camera.shift) },
    lamp: { at: l.eye, to: l.at, cone: list(a.lamp.cone, b.lamp.cone), tone: list(a.lamp.tone, b.lamp.tone), ambient: list(a.lamp.ambient, b.lamp.ambient), bulb: ratio(a.lamp.bulb, b.lamp.bulb), reach: l.d * mix(a.lamp.reach / far(a.lamp), b.lamp.reach / far(b.lamp), t) },
    unit: ratio(a.unit, b.unit), focus: ratio(a.focus, b.focus), blurOpen: mix(a.blurOpen, b.blurOpen, t), fog: mix(a.fog, b.fog, t), grain: mix(a.grain, b.grain, t), plank: mix(a.plank, b.plank, t), wood: list(a.wood, b.wood), bias: list(a.bias, b.bias), time: b.time,
  };
}

export function room(canvas, { density = 1.25, shadow = 1536 } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const deep = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  const kind = deep ? [gl.RGBA16F, gl.HALF_FLOAT] : [gl.RGBA8, gl.UNSIGNED_BYTE];
  const program = (vert, frag) => {
    const prog = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(prog));
    const names = {}, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(prog, i); names[u.name] = [gl.getUniformLocation(prog, u.name), u.type]; }
    return { use: (values) => { gl.useProgram(prog); set(values); }, set };
    function set(values) {
      for (const k in values) { const u = names[k]; if (!u) continue; const v = values[k];
        if (u[1] === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u[0], false, v); else if (u[1] === gl.SAMPLER_2D || u[1] === gl.INT) gl.uniform1i(u[0], v); else if (v.length) gl[`uniform${v.length}fv`](u[0], v); else gl.uniform1f(u[0], v); }
    }
  };
  const texture = (w, h, [inner, type] = kind, filter = gl.LINEAR, format = gl.RGBA) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const frame = (tex, at = gl.COLOR_ATTACHMENT0) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, tex, 0); return f; };
  const floor = program(FLOOR_V, FLOOR_F), haze = program(FULL, HAZE_F), blur = program(FULL, BLUR_F), lens = program(FULL, LENS_F), bare = gl.createVertexArray();
  const dark = texture(shadow, shadow, [gl.DEPTH_COMPONENT24, gl.UNSIGNED_INT], gl.NEAREST, gl.DEPTH_COMPONENT), darkFrame = frame(dark, gl.DEPTH_ATTACHMENT); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  const speckle = random(7), dust = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, dust); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from({ length: 65536 }, () => speckle() * 256)); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  let set = null;
  function fit() {
    const ratio = Math.min(globalThis.devicePixelRatio || 1, density), w = Math.max(2, Math.round((canvas.clientWidth || canvas.width) * ratio)), h = Math.max(2, Math.round((canvas.clientHeight || canvas.height) * ratio));
    if (set && set.w === w && set.h === h) return;
    if (set) { set.tex.forEach((t) => gl.deleteTexture(t)); set.frames.forEach((f) => gl.deleteFramebuffer(f)); set.buffers.forEach((b) => gl.deleteRenderbuffer(b)); }
    canvas.width = w; canvas.height = h; const sw = Math.ceil(w / 4), sh = Math.ceil(h / 4);
    const tex = [texture(w, h, kind, gl.NEAREST), texture(sw, sh), texture(sw, sh)], frames = tex.map((t) => frame(t)), many = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), buffers = [gl.createRenderbuffer(), gl.createRenderbuffer()], f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, buffers[0]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, kind[0], w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, buffers[0]);
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffers[1]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, buffers[1]);
    set = { w, h, sw, sh, tex, frames: [...frames, f], buffers };
  }
  const hold = (unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };
  // things(program values, shadowOnly) draws whatever stands in the room
  function shoot({ camera, lamp, things, time, plank = 0.42, wood = [0.026, 0.0165, 0.0165], unit = 1, fog = 0.02, focus, blurOpen = 0.03, grain = 0.1, fade = 1, silver = 0, edge = [0.004, 0.003, 0.009], bias = [1.6, 3] }) {
    if (gl.isContextLost()) return;
    fit(); const aspect = set.w / set.h, view = look(camera.eye, camera.at, camera.up ?? [0, 1, 0], camera.half, aspect, camera.shift, 0.08 * unit, 40);
    const aim = norm(lamp.to.map((v, i) => v - lamp.at[i])), wide = Math.acos(Math.max(-1, lamp.cone[0]));
    const lampView = look(lamp.at, lamp.to, Math.abs(aim[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], Math.tan(Math.min(1.25, wide)), 1, [0, 0], 0.15 * unit, 14 * unit);
    const light = { view, lampView, lampAt: lamp.at, lampAim: aim, lampTone: lamp.tone, ambient: lamp.ambient, cone: lamp.cone, bulb: lamp.bulb, reach: lamp.reach, unit, eye: camera.eye, shade: 7, dust: 6, time };
    hold(6, dust); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, darkFrame); gl.viewport(0, 0, shadow, shadow); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(...bias); things({ ...light, view: lampView }, true); gl.disable(gl.POLYGON_OFFSET_FILL);
    hold(7, dark); gl.bindFramebuffer(gl.FRAMEBUFFER, set.frames[3]); gl.viewport(0, 0, set.w, set.h); gl.clearColor(0, 0, 0, 20); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(bare); floor.use({ ...light, plank, wood }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); things(light, false);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, set.frames[3]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, set.frames[0]); gl.blitFramebuffer(0, 0, set.w, set.h, 0, 0, set.w, set.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(bare); gl.viewport(0, 0, set.sw, set.sh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, set.frames[1]); hold(0, set.tex[0]); haze.use({ ...light, scene: 0, back: inverse(view), haze: fog }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (const s of [1, 2.6]) for (const [from, to, way] of [[1, 2, [s / set.sw, 0]], [2, 1, [0, s / set.sh]]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, set.frames[to]); hold(0, set.tex[from]); blur.use({ scene: 0, way }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, set.w, set.h); hold(0, set.tex[0]); hold(1, set.tex[1]);
    lens.use({ scene: 0, air: 1, size: [set.w, set.h], focus, open: blurOpen, grain, fade, time, silver, edge }); gl.drawArrays(gl.TRIANGLES, 0, 3); film.develop();
  }
  const film = cinema(gl, 'fog');
  return { gl, program, hold, shoot, HEAD };
}
