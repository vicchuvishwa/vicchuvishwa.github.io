// Lightweight zero-dependency WebGL full-screen fragment shader runner
// Includes context-loss recovery hooks, resize-dirty reporting, and safe GPU slot cleanup.
export function createShaderProgram(canvas, fragmentSource) {
  const gl =
    canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true }) ||
    canvas.getContext('experimental-webgl', { preserveDrawingBuffer: true });
  if (!gl) return null;

  const vertexSource = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  let vs = null;
  let fs = null;
  let prog = null;
  let buf = null;
  let ready = false;

  const build = () => {
    if (gl.isContextLost()) {
      ready = false;
      return false;
    }
    vs = compile(gl.VERTEX_SHADER, vertexSource);
    fs = compile(gl.FRAGMENT_SHADER, fragmentSource);
    if (!vs || !fs) {
      ready = false;
      return false;
    }

    prog = gl.createProgram();
    if (!prog) {
      ready = false;
      return false;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(prog));
      ready = false;
      return false;
    }

    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    gl.useProgram(prog);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ready = true;
    return true;
  };

  if (!build()) return null;

  return {
    gl,
    get prog() { return prog; },
    isReady: () => ready && !gl.isContextLost(),
    isLost: () => gl.isContextLost(),
    rebuild: () => build(),
    u: (name) => (prog && !gl.isContextLost() ? gl.getUniformLocation(prog, name) : null),
    resize: (maxDpr = 1.5) => {
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const r = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(r.width * dpr));
      const h = Math.max(1, Math.floor(r.height * dpr));
      const resized = canvas.width !== w || canvas.height !== h;
      if (resized) {
        canvas.width = w;
        canvas.height = h;
      }
      if (!gl.isContextLost()) {
        gl.viewport(0, 0, w, h);
      }
      return { w, h, resized };
    },
    draw: () => {
      if (!ready || gl.isContextLost()) return false;
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return true;
    },
    dispose: () => {
      if (!gl.isContextLost()) {
        if (buf) gl.deleteBuffer(buf);
        if (prog) gl.deleteProgram(prog);
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
      }
      ready = false;
      // Release GPU context slot immediately if canvas node is unmounted (safe for StrictMode).
      setTimeout(() => {
        if (!canvas.isConnected && !gl.isContextLost()) {
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
      }, 0);
    },
  };
}
