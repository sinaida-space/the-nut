// The air of the first night: haze behind tulle, a few glitters and stars at three depths, very little snow, film grain and a soft dark edge.
import { power } from './power.js';

const FRAG = `#version 300 es
precision highp float;
uniform vec2 size, hand; uniform float time, amount, ratio, travel, few, fine; out vec4 o;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fog(vec2 p) { float s = 0., a = .55; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.; a *= .5; } return s; }
// one spark in some of the cells of a grid; kind 0 a star, 1 a falling glitter, 2 a snowflake
vec3 field(vec2 p, float cell, float chance, float depth, float fall, int kind) {
  // going on, the near things spread wider than the far ones
  vec2 q = (p - size * .5) / (1. + travel * (.15 + depth)) + size * .5 + hand * depth * vec2(150., 90.) + vec2(sin(time * .11 + depth * 6.) * 14. * depth, -time * fall);
  vec2 id = floor(q / cell), f = q - (id + .5) * cell;
  float h = hash(id + depth * 71.); if (h > chance * few) return vec3(0);
  f -= (vec2(hash(id + 3.1), hash(id + 8.7)) - .5) * cell * .7;
  float tw = pow(.5 + .5 * sin(time * (.5 + 1.8 * hash(id + 1.3)) + h * 400.), 8.), d = length(f);
  vec3 warm = mix(vec3(1., .84, .62), vec3(1., .95, .92), hash(id + 5.));
  if (kind == 2) {
    float r = (4. + 7. * depth) * fine, a = atan(f.y, f.x) + time * .08 + h * 30.;
    a = abs(mod(a, 1.0472) - .5236); vec2 v = vec2(cos(a), sin(a)) * d;
    float arm = exp(-v.y * v.y * 1.6) * step(v.x, r) + exp(-pow(v.y - (v.x - r * .5) * .9, 2.) * 2.) * step(r * .5, v.x) * step(v.x, r * .78);
    return warm * (arm * .42 + exp(-d * d / (r * r)) * .07) * (.7 + .5 * tw);
  }
  float s = (.7 + 1.5 * hash(id + 2.)) * (.5 + depth) * fine;
  float rays = (exp(-abs(f.x) * 2.2 / s - abs(f.y) * .22 / s) + exp(-abs(f.y) * 2.2 / s - abs(f.x) * .22 / s)) * tw;
  vec3 prism = .75 + .25 * cos(6.2832 * (h * 9. + vec3(0., .33, .67)) + time * .6);
  return warm * (exp(-d * d / (s * s)) * (.35 + .8 * tw) + exp(-d / (s * 5.)) * .08) + mix(warm, prism, kind == 1 ? .7 : .25) * rays * .9;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio, uv = p / size;
  vec3 c = vec3(0.);
  c += field(p, 130., .30, .10, 0., 0) * .7 + field(p, 210., .26, .35, 0., 0);
  c += field(p, 170., .22, .55, 9., 1) + field(p, 300., .22, 1.0, 17., 1);
  c += field(p, 300., .34, .45, 13., 2) + field(p, 470., .32, 1.1, 24., 2);
  c *= amount;
  // haze, moving slowly, gathered low and around the middle
  vec2 w = p / 420. + hand * .25;
  float a = fog(w + vec2(time * .018, 0.) + fog(w * .7 - time * .012));
  float low = smoothstep(.25, 1., uv.y) * .8 + .35 * exp(-dot(uv - vec2(.5, .42), uv - vec2(.5, .42)) * 6.);
  c += mix(vec3(.20, .11, .15), vec3(.26, .18, .14), noise(w + 4.)) * smoothstep(.28, .85, a) * low * .55;
  // tulle: two fine threads that sway, seen only where the haze is lit
  float fold = sin(uv.x * 11. + fog(uv * 3. + time * .02) * 5.) * .5 + .5;
  float net = (.5 + .5 * sin((p.x + p.y * .18 + fold * 14.) * 1.7)) * (.5 + .5 * sin((p.y - p.x * .18) * 1.7));
  c += vec3(.9, .76, .7) * (net * .022 + pow(fold, 5.) * .022) * (.4 + a);
  c += hash(p + floor(time * 16.) * 17.) * .030;
  float edge = smoothstep(.34, .86, length((uv - .5) * vec2(1., .92))) * .62;
  c *= 1. - edge * .8;
  o = vec4(c, max(edge, min(1., max(c.r, max(c.g, c.b)))));
}`;

export function air(canvas) {
  try { return sky(canvas); } catch { return null; }
}
function sky(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false }); if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2[3](vec2(-1), vec2(3, -1), vec2(-1, 3))[gl_VertexID], 0., 1.); }'], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return null; }
  gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
  const at = Object.fromEntries(['size', 'hand', 'time', 'amount', 'ratio', 'travel', 'few', 'fine'].map((k) => [k, gl.getUniformLocation(prog, k)]));
  let w = 0, h = 0, ratio = 1;
  const fit = () => {
    w = innerWidth; h = innerHeight;
    const budget = power.light ? 6e5 : 2e6;
    ratio = Math.min(devicePixelRatio || 1, power.light || power.phone ? 1 : 1.25, Math.sqrt(budget / Math.max(1, w * h)));
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); gl.viewport(0, 0, canvas.width, canvas.height);
  };
  fit();
  // hand: where the pointer is, from -0.5 to 0.5; amount: how much glitters; few and fine: how many of them there are, and how large
  return { fit, draw(time, hand, amount = 1, travel = 0, few = 1, fine = 1) { gl.uniform1f(at.few, few); gl.uniform1f(at.fine, fine); gl.uniform1f(at.travel, travel); gl.uniform2f(at.size, w, h); gl.uniform2f(at.hand, hand[0], hand[1]); gl.uniform1f(at.time, time); gl.uniform1f(at.amount, amount); gl.uniform1f(at.ratio, ratio); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}
