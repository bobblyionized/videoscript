/** A linked shader program with the locations of its uniforms. */
export interface Program {
  handle: WebGLProgram;
  /**
   * Location of every uniform the linked program uses, by name. A uniform the
   * compiler removed is absent; setting it through `uniform()` is then a no-op.
   */
  uniforms: Map<string, WebGLUniformLocation>;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string, label: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error(`could not create the ${label} shader (is the WebGL context lost?)`);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? "no log";
    gl.deleteShader(shader);
    throw new Error(`${label} shader did not compile: ${log}`);
  }
  return shader;
}

/**
 * Compiles and links a program. `attributes` are bound to locations 0, 1, …
 * in the order given, so one vertex array serves every program that names its
 * attributes the same way.
 */
export function createProgram(gl: WebGL2RenderingContext, name: string, vertex: string, fragment: string, attributes: string[]): Program {
  const vs = compile(gl, gl.VERTEX_SHADER, vertex, `${name} vertex`);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragment, `${name} fragment`);
  const handle = gl.createProgram();
  if (!handle) throw new Error(`could not create the ${name} program (is the WebGL context lost?)`);
  gl.attachShader(handle, vs);
  gl.attachShader(handle, fs);
  attributes.forEach((attribute, location) => gl.bindAttribLocation(handle, location, attribute));
  gl.linkProgram(handle);
  // The program keeps what it needs; the shader objects can go either way.
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(handle) ?? "no log";
    gl.deleteProgram(handle);
    throw new Error(`${name} program did not link: ${log}`);
  }

  const uniforms = new Map<string, WebGLUniformLocation>();
  const count = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const active = gl.getActiveUniform(handle, i);
    if (!active) continue;
    // An array is reported as "name[0]"; it is looked up by its plain name.
    const plain = active.name.replace(/\[0\]$/, "");
    const location = gl.getUniformLocation(handle, active.name);
    if (location) uniforms.set(plain, location);
  }
  return { handle, uniforms };
}

/** Location of a uniform, or null when the program does not use it (WebGL ignores a null location). */
export function uniform(program: Program, name: string): WebGLUniformLocation | null {
  return program.uniforms.get(name) ?? null;
}

export function deleteProgram(gl: WebGL2RenderingContext, program: Program): void {
  gl.deleteProgram(program.handle);
  program.uniforms.clear();
}
