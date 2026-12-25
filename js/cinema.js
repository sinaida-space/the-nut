// The film stock of the whole site. Every canvas is developed here last: one set of colours, one lens, one grain.
// It copies the finished picture from the canvas, so any WebGL 2 page can use it without knowing how it works.
const VERT = `#version 300 es
out vec2 uv; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
// The shutter stays open a little longer when the page moves, and the last frames linger the way a step print does.
const SHUTTER = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D now, before; uniform float rush, keep, seed;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 c = texture(now, uv).rgb;
  if (abs(rush) > .0008) {
    vec2 way = (uv - vec2(.5, .48)) * rush; float n = hash(gl_FragCoord.xy + seed) - .5; c = vec3(0.);
    for (int i = 0; i < 8; i++) { vec3 s = texture(now, uv + way * ((float(i) + .5 + n) / 8. - .5)).rgb; c += s * s; }
    c = sqrt(c / 8.);
  }
  o = vec4(keep > .002 ? mix(c, texture(before, uv).rgb, keep) : c, 1.);
}`;
const DEVELOP = `#version 300 es
precision highp float; precision highp sampler3D; in vec2 uv; out vec4 o;
uniform sampler2D shot; uniform sampler3D stock, next; uniform vec2 size; uniform float cross, time, glow, grain, still;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 soft(float lod) { vec2 e = exp2(lod) / size * .5; return (textureLod(shot, uv + vec2(e.x, e.y * .4), lod).rgb + textureLod(shot, uv + vec2(-e.x * .4, e.y), lod).rgb + textureLod(shot, uv - vec2(e.x, e.y * .4), lod).rgb + textureLod(shot, uv + vec2(e.x * .4, -e.y), lod).rgb) * .25; }
void main() {
  vec2 c = uv - .5; float rim = dot(c, c), wide = size.x / size.y;
  // an old anamorphic lens: the colours part only near the edge of the frame
  vec2 slip = c * rim * .0045; vec3 col = vec3(texture(shot, uv + slip).r, texture(shot, uv).g, texture(shot, uv - slip).b);
  // halation: strong light goes through the film, comes back and leaves a red breath around itself
  vec3 a = soft(3.), b = soft(4.6), d = soft(6.2);
  vec3 near = max(a - .34, 0.), far = max(b - .26, 0.), haze = max(d - .16, 0.);
  col = 1. - (1. - col) * (1. - glow * (near * vec3(.42, .30, .26) + far * vec3(.62, .25, .17) + haze * vec3(.34, .20, .20)));
  col *= 1. - .62 * smoothstep(.16, .62, dot(c * vec2(min(wide, 1.35), 1.), c * vec2(min(wide, 1.35), 1.)) * 1.25);
  col = clamp(col, 0., 1.); vec3 q = col * (31. / 32.) + .5 / 32.;
  col = mix(texture(stock, q).rgb, texture(next, q).rgb, cross);
  float l = dot(col, vec3(.3, .59, .11)), t = floor(time * 24.);
  vec2 p = gl_FragCoord.xy + mod(t, 97.) * vec2(37., 113.) * still;
  vec3 n = vec3(hash(p), hash(p + 41.), hash(p + 83.)) + hash(p * .5 + 7.) - 1.;
  col += mix(vec3(n.x), n, .3) * grain * (.25 + 2.6 * l * (1. - l));
  col *= 1. + .010 * still * (hash(vec2(t, 5.)) - .5);
  o = vec4(col, 1.);
}`;

const mix = (a, b, t) => a + (b - a) * t, clamp = (x) => Math.min(1, Math.max(0, x)), ramp = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// black: what the dark turns into. dark, middle, light: tints added there. sat: colour. curve: contrast.
// jade: how far a blue leans to green. dense: how much a strong colour darkens, as dye does and light does not. open: how wide the iris is.
export const STOCKS = {
  // a rainy night with a lamp in the window: jade in the dark, crimson in the light
  neon: { black: [0.016, 0.026, 0.030], dark: [-0.016, 0.026, 0.022], middle: [0.040, 0.000, -0.012], light: [0.030, 0.006, -0.050], sat: 0.94, curve: 0.30, jade: 0.34, dense: 0.30, open: 1.14 },
  // fog and distance: two colours, soft blacks
  fog: { black: [0.030, 0.038, 0.046], dark: [-0.008, 0.010, 0.018], middle: [0.018, 0.006, -0.014], light: [0.030, 0.008, -0.040], sat: 0.62, curve: 0.10, jade: 0.30, dense: 0.12, open: 1.12 },
  // red cloth and blue velvet, and everything else goes out
  velvet: { black: [0.014, 0.010, 0.020], dark: [0.004, -0.004, 0.016], middle: [0.032, -0.004, -0.004], light: [0.030, 0.002, -0.036], sat: 0.86, curve: 0.34, jade: 0.16, dense: 0.34, open: 1.24 },
  // a family slide from a drawer: plum shadows, a peach light, nothing quite black
  home: { black: [0.036, 0.024, 0.034], dark: [0.016, 0.000, 0.008], middle: [0.066, 0.020, -0.040], light: [0.030, -0.012, -0.125], sat: 0.96, curve: 0.18, jade: 0.24, dense: 0.20, open: 1.26 },
};
function table({ black, dark, middle, light, sat, curve, jade, dense, open }) {
  const N = 32, out = new Uint8Array(N * N * N * 4); let k = 0;
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
    const c = [r / 31, g / 31, b / 31].map((v) => Math.pow(v, 1 / open)), blue = Math.max(0, c[2] - Math.max(c[0], c[1])), pure = Math.max(...c) - Math.min(...c);
    c[1] += blue * jade; c[2] -= blue * jade * 0.55;
    const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], low = 1 - ramp(0, 0.42, l), high = ramp(0.3, 0.95, l), mid = ramp(0.04, 0.35, l) * (1 - high), keep = ramp(0, 0.12, l);
    // the purest colours give way first, so nothing on the screen looks electric
    const s = sat * (1 - 0.26 * pure * pure), dye = 1 - dense * pure * pure;
    for (let i = 0; i < 3; i++) {
      let v = clamp((l + (c[i] - l) * s) * dye + dark[i] * low * keep + middle[i] * mid + light[i] * high);
      v = mix(v, v * v * (3 - 2 * v), curve);
      // the shoulder: white arrives slowly
      v = v > 0.8 ? 0.8 + 0.2 * (1 - Math.exp(-(v - 0.8) / 0.2)) * 1.08 : v;
      out[k++] = Math.round(255 * clamp(black[i] + v * (1 - black[i])));
    }
    out[k++] = 255;
  }
  return out;
}

export function cinema(gl, first = 'home') {
  const canvas = gl.canvas, quiet = matchMedia('(prefers-reduced-motion: reduce)'), U0 = 20;
  const build = (f) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const at = {}; return { p, u: (n) => at[n] ??= gl.getUniformLocation(p, n) };
  };
  const shutter = build(SHUTTER), develop = build(DEVELOP), bare = gl.createVertexArray(), stocks = {};
  const unit = (n, target, tex) => { gl.activeTexture(gl.TEXTURE0 + U0 + n); gl.bindTexture(target, tex); };
  const stock = (name) => stocks[name] ??= (() => {
    const t = gl.createTexture(), flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), pre = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); unit(3, gl.TEXTURE_3D, t);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 32, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, table(STOCKS[name]));
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); return t;
  })();
  let W = 0, H = 0, now = null, rolls = [], turn = 0, from = first, to = first, cross = 1, last = 0, lastY = scrollY, rush = 0, fresh = true;
  const sheet = (small) => { const t = gl.createTexture(); unit(0, gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, small ? 8 : 1, small ? gl.RGBA8 : gl.RGB8, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const cut = () => {
    if (now) { gl.deleteTexture(now); for (const r of rolls) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); } }
    W = canvas.width; H = canvas.height; now = sheet(false); fresh = true;
    rolls = [0, 1].map(() => { const t = sheet(true), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  stock(first);
  return {
    glow: 0.6, grain: 0.022,
    load(name) { if (name === to || !STOCKS[name]) return; from = cross > 0.5 ? to : from; to = name; cross = 0; },
    // call once a frame, after the last thing drawn on the canvas
    develop() {
      if (canvas.width < 2 || canvas.height < 2) return;
      const was = { p: gl.getParameter(gl.CURRENT_PROGRAM), v: gl.getParameter(gl.VERTEX_ARRAY_BINDING), a: gl.getParameter(gl.ACTIVE_TEXTURE), box: gl.getParameter(gl.VIEWPORT), on: [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST].filter((k) => gl.isEnabled(k)) };
      for (const k of was.on) gl.disable(k);
      const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000 || 0.016); last = t;
      const want = quiet.matches ? 0 : Math.max(-2.4, Math.min(2.4, (scrollY - lastY) / innerHeight / dt)); lastY = scrollY; rush += (want - rush) * (1 - Math.exp(-dt * 9));
      if (canvas.width !== W || canvas.height !== H) cut();
      cross = quiet.matches ? 1 : Math.min(1, cross + dt / 1.6);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); unit(0, gl.TEXTURE_2D, now); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H);
      gl.bindVertexArray(bare); gl.viewport(0, 0, W, H);
      const old = rolls[turn], out = rolls[turn = 1 - turn], pull = Math.min(1, Math.abs(rush));
      gl.useProgram(shutter.p); unit(1, gl.TEXTURE_2D, old.t); gl.uniform1i(shutter.u('now'), U0); gl.uniform1i(shutter.u('before'), U0 + 1);
      gl.uniform1f(shutter.u('rush'), 0.055 * rush); gl.uniform1f(shutter.u('seed'), t % 997); gl.uniform1f(shutter.u('keep'), fresh || pull < 0.01 ? 0 : Math.pow(0.62 * Math.sqrt(pull), dt * 60));
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.f); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); fresh = false;
      unit(1, gl.TEXTURE_2D, out.t); gl.generateMipmap(gl.TEXTURE_2D);
      const a = stock(from), b = stock(to); unit(2, gl.TEXTURE_3D, a); unit(3, gl.TEXTURE_3D, b);
      gl.useProgram(develop.p); const u = develop.u; gl.uniform1i(u('shot'), U0 + 1); gl.uniform1i(u('stock'), U0 + 2); gl.uniform1i(u('next'), U0 + 3); gl.uniform2f(u('size'), W, H);
      gl.uniform1f(u('cross'), cross * cross * (3 - 2 * cross)); gl.uniform1f(u('time'), t / 1000 % 600); gl.uniform1f(u('glow'), this.glow); gl.uniform1f(u('grain'), this.grain); gl.uniform1f(u('still'), quiet.matches ? 0 : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (const k of was.on) gl.enable(k); gl.useProgram(was.p); gl.bindVertexArray(was.v); gl.viewport(...was.box); gl.activeTexture(was.a);
    },
  };
}

// The same film for a picture painted with a 2D pen: paint on `sheet`, then develop onto the visible canvas.
export function projector(canvas, first) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false }), sheet = document.createElement('canvas'); if (!gl) return null;
  const film = cinema(gl, first), tex = gl.createTexture(), p = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; in vec2 uv; out vec4 o; uniform sampler2D s; void main() { o = vec4(texture(s, vec2(uv.x, 1. - uv.y)).rgb, 1.); }']]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const empty = gl.createVertexArray();
  return { sheet, film, show(changed) {
    if (canvas.width !== sheet.width || canvas.height !== sheet.height) { canvas.width = sheet.width; canvas.height = sheet.height; }
    gl.viewport(0, 0, canvas.width, canvas.height); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); if (changed) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.useProgram(p); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); film.develop();
  } };
}
