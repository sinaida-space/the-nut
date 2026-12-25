// Snow under a street lamp, seen by someone who looks up: it comes out of the dark, crosses the light and flies past like stars.
import { power } from './power.js';

export const FLURRY = `
vec4 chance(vec2 p, float k) {
  uvec3 q = uvec3(ivec3(vec3(p, k))) * uvec3(1597334673u, 3812015801u, 2798796415u);
  uvec4 n = (q.x ^ q.y ^ q.z) * uvec4(1597334673u, 2246822519u, 3266489917u, 668265263u);
  n ^= n >> 15; n *= 2246822519u; n ^= n >> 13;
  return vec4(n) / 4294967295.;
}
float mist(vec2 p) {
  vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f);
  return mix(mix(chance(i, 7.).x, chance(i + vec2(1, 0), 7.).x, f.x), mix(chance(i + vec2(0, 1), 7.).x, chance(i + 1., 7.).x, f.x), f.y);
}
// p and size in pixels, lamp from 0 to 1. The result is light: it is added to what lies behind it.
vec3 flurry(vec2 p, vec2 size, vec2 lamp, float t, float warm) {
  float u = min(min(size.x, size.y) * 1.15, max(size.x, size.y) * .72);
  vec2 c = (p - lamp * size) / u; float r = length(c), near = exp(-r * r * 2.1);
  vec3 cold = vec3(.60, .71, .96), gold = vec3(1., .80, .54), tint = mix(cold, gold, near * warm), sum = vec3(0.);
  for (int i = 0; i < LAYERS; i++) {
    float k = float(i), z = fract(k / float(LAYERS) + t * .032), far = mix(1., .075, sqrt(z));
    // the air turns a little, so no flake flies in a straight line
    float a = .16 * sin(t * .11 + k) * (1. - z); vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * c * far * 24.;
    q += vec2(k * 7.31 + .35 * sin(t * .23 + k * 2.), k * 3.77 - t * .05);
    vec2 id = floor(q); vec4 n = chance(id, k + 11. * floor(k / float(LAYERS) + t * .032));
    if (n.w > .62) continue;
    vec2 f = fract(q) - .5 - (n.xy - .5) * .62; float d = length(f), big = .016 + .026 * n.z * n.z;
    float seen = smoothstep(0., .2, z) * (1. - smoothstep(.72, 1., z)), soft = smoothstep(.45, .95, z);
    float body = smoothstep(big * (1. + soft), big * mix(.25, .7, soft) , d) * mix(.75, .16, soft);
    // a flake is a small mirror that turns: it flashes when it finds the lamp
    float turn = pow(.5 + .5 * sin(t * (1.1 + 2.6 * n.z) + n.x * 41.), 18.), halo = exp(-d * d / (big * big * 7.));
    float rays = exp(-abs(f.x) / (big * .16) - abs(f.y) / (big * 2.6)) + exp(-abs(f.y) / (big * .16) - abs(f.x) / (big * 2.6));
    vec3 prism = .66 + .34 * cos(6.2832 * (n.y + vec3(0., .33, .67)) + t * .4);
    sum += seen * (.26 + 1.15 * near) * (tint * (body + halo * .13) + mix(tint, prism, .32) * turn * (rays * mix(.7, 1.7, step(.8, n.z)) + halo * .85) * (1. - .6 * soft));
  }
  // the lamp itself is out of sight; its beams stand in the falling snow
  vec2 way = c / max(r, .001);
  float beam = mist(way * 2.6 + t * .04) * mist(way * 5.5 - t * .06 + 40.) * smoothstep(.02, .55, r);
  sum += mix(cold * .5, gold, warm) * (beam * exp(-r * 1.35) * .24 + near * near * .055);
  return sum + (chance(p, floor(t * 14.)).x - .5) * .014 * near;
}`.replaceAll('LAYERS', power.light ? '5' : power.phone ? '6' : '9');

// The same snow on a canvas of its own. draw(time, lamp, strength, warm)
export function flurry(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2[3](vec2(-1), vec2(3, -1), vec2(-1, 3))[gl_VertexID], 0., 1.); }'],
    [gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;\nprecision highp int;\nuniform vec2 size, lamp;\nuniform float time, strength, warm, ratio;\nout vec4 o;${FLURRY}\nvoid main() { vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio; vec3 c = max(vec3(0.), flurry(p, size, lamp, time, warm)) * strength; o = vec4(c, min(1., max(c.r, max(c.g, c.b)))); }`]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); gl.deleteShader(s);
  }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
  const at = Object.fromEntries(['size', 'lamp', 'time', 'strength', 'warm', 'ratio'].map((k) => [k, gl.getUniformLocation(prog, k)]));
  let w = 0, h = 0, ratio = 1;
  const fit = () => { ratio = Math.min(devicePixelRatio || 1, power.light ? 1 : 1.5); w = innerWidth; h = innerHeight; canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); gl.viewport(0, 0, canvas.width, canvas.height); };
  fit();
  return { fit, draw(time, lamp, strength = 1, warm = 1) { gl.uniform2f(at.size, w, h); gl.uniform2f(at.lamp, lamp[0], lamp[1]); gl.uniform1f(at.time, time); gl.uniform1f(at.strength, strength); gl.uniform1f(at.warm, warm); gl.uniform1f(at.ratio, ratio); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}
