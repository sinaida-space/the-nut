// @ts-check
/** Compile a pair of shaders, releasing intermediate handles on both paths.
 * @param {WebGL2RenderingContext} gl
 * @param {string} vertex
 * @param {string} fragment
 */
export function linkProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  if (!program) throw new Error('Cannot create a WebGL program');
  try {
    for (const kind of [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER]) {
      const shader = gl.createShader(kind);
      if (!shader) throw new Error('Cannot create a shader');
      try {
        gl.shaderSource(shader, kind === gl.VERTEX_SHADER ? vertex : fragment);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed');
        }
        gl.attachShader(program, shader);
      } finally {
        gl.deleteShader(shader);
      }
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'Program link failed');
    }
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  }
}

/** @param {WebGL2RenderingContext} gl @param {string} vertex @param {string} fragment */
export function withLocations(gl, vertex, fragment) {
  const p = linkProgram(gl, vertex, fragment);
  /** @type {Record<string, WebGLUniformLocation | null>} */
  const at = Object.create(null);
  const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const uniform = gl.getActiveUniform(p, i);
    if (uniform) at[uniform.name.replace('[0]', '')] = gl.getUniformLocation(p, uniform.name);
  }
  return { p, at };
}
