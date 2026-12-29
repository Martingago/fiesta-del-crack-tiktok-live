// Mini motor 3D (WebGL) sin dependencias: nodos, formas básicas y cámara.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}

function compose([x, y, z], [rx, ry, rz], [sx, sy, sz]) {
  const cx = Math.cos(rx), ax = Math.sin(rx), cy = Math.cos(ry), ay = Math.sin(ry), cz = Math.cos(rz), az = Math.sin(rz);
  // Ry * Rx * Rz * escala
  return new Float32Array([
    (cy * cz + ay * ax * az) * sx, cx * az * sx, (-ay * cz + cy * ax * az) * sx, 0,
    (-cy * az + ay * ax * cz) * sy, cx * cz * sy, (ay * az + cy * ax * cz) * sy, 0,
    ay * cx * sz, -ax * sz, cy * cx * sz, 0,
    x, y, z, 1,
  ]);
}

function normalMatrix(m) {
  const a = [m[0], m[1], m[2]], b = [m[4], m[5], m[6]], c = [m[8], m[9], m[10]];
  return new Float32Array([...cross(b, c), ...cross(c, a), ...cross(a, b)]);
}

function revolve(profile, seg) {
  // profile: [[radio, y, normalRadial, normalY], ...] por tramos de dos puntos
  const v = [];
  for (let p = 0; p < profile.length; p += 2) {
    for (let i = 0; i < seg; i++) {
      const at = (k, j) => {
        const a = (k / seg) * Math.PI * 2, [r, y, nr, ny] = profile[p + j];
        return [Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * nr, ny, Math.sin(a) * nr];
      };
      const q = [at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)];
      for (const k of [0, 1, 2, 0, 2, 3]) v.push(...q[k]);
    }
  }
  return v;
}

function boxData() {
  const v = [];
  for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
    const n = [0, 0, 0]; n[axis] = s;
    const quad = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => {
      const p = [0, 0, 0]; p[axis] = s * 0.5; p[(axis + 1) % 3] = u * 0.5; p[(axis + 2) % 3] = w * 0.5;
      return p;
    });
    for (const k of [0, 1, 2, 0, 2, 3]) v.push(...quad[k], ...n);
  }
  return v;
}

function sphereData(seg = 14, rings = 10) {
  const v = [];
  const at = (i, j) => {
    const a = (i / seg) * Math.PI * 2, b = (j / rings) * Math.PI;
    const p = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
    return [...p.map((c) => c * 0.5), ...p];
  };
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    for (const k of [0, 1, 2, 0, 2, 3]) v.push(...q[k]);
  }
  return v;
}

// Todas las formas miden 1 de ancho y alto y están centradas.
const SHAPES = {
  box: boxData(),
  sphere: sphereData(),
  cyl: revolve([
    [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 0],
    [0, 0.5, 0, 1], [0.5, 0.5, 0, 1],
    [0.5, -0.5, 0, -1], [0, -0.5, 0, -1],
  ], 20),
  cone: revolve([[0.5, -0.5, 0.9, 0.45], [0, 0.5, 0.9, 0.45], [0.5, -0.5, 0, -1], [0, -0.5, 0, -1]], 20),
};

export const hex = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

export class Node {
  constructor(shape = null, color = 0xffffff, { pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], glow = 0, alpha = 1 } = {}) {
    Object.assign(this, { shape, color: hex(color), pos: [...pos], scale: [...scale], rot: [...rot], glow, alpha, visible: true, children: [] });
  }
  add(...nodes) { this.children.push(...nodes); return this; }
  remove(node) { this.children = this.children.filter((n) => n !== node); }
}

const VS = `attribute vec3 p, n; uniform mat4 vp, m; uniform mat3 nm; varying vec3 vn; varying float depth;
void main(){ vn = nm * n; gl_Position = vp * m * vec4(p, 1.0); depth = gl_Position.w; }`;
const FS = `precision mediump float; uniform vec3 color, fog; uniform float glow, alpha; varying vec3 vn; varying float depth;
void main(){
  vec3 N = normalize(vn);
  float sun = max(dot(N, normalize(vec3(-0.45, 0.8, 0.55))), 0.0);
  float rim = max(dot(N, normalize(vec3(0.7, 0.2, -0.6))), 0.0);
  vec3 lit = color * (vec3(0.42, 0.38, 0.52) + sun * vec3(0.78, 0.68, 0.55) + rim * vec3(0.45, 0.12, 0.08));
  vec3 c = mix(lit, color, glow);
  c = mix(c, fog, clamp((depth - 30.0) / 55.0, 0.0, 0.85) * (1.0 - glow * 0.7));
  gl_FragColor = vec4(c * alpha, alpha);
}`;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const loc = {};
  for (const u of ['vp', 'm', 'nm', 'color', 'fog', 'glow', 'alpha']) loc[u] = gl.getUniformLocation(prog, u);
  const ap = gl.getAttribLocation(prog, 'p'), an = gl.getAttribLocation(prog, 'n');
  gl.enableVertexAttribArray(ap);
  gl.enableVertexAttribArray(an);
  const meshes = {};
  for (const [name, data] of Object.entries(SHAPES)) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    meshes[name] = { buf, count: data.length / 6 };
  }
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let viewProj = new Float32Array(16);

  let bound = null; // con 100 invitados hay miles de piezas: no se vuelve a enlazar la misma malla
  function draw(list, mesh, m, node) {
    if (bound !== mesh) {
      bound = mesh;
      gl.bindBuffer(gl.ARRAY_BUFFER, meshes[mesh].buf);
      gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(an, 3, gl.FLOAT, false, 24, 12);
    }
    gl.uniformMatrix4fv(loc.m, false, m);
    gl.uniformMatrix3fv(loc.nm, false, normalMatrix(m));
    gl.uniform3fv(loc.color, node.color);
    gl.uniform1f(loc.glow, node.glow);
    gl.uniform1f(loc.alpha, node.alpha);
    gl.drawArrays(gl.TRIANGLES, 0, meshes[mesh].count);
  }

  return {
    render(root, camera) {
      const w = canvas.clientWidth * devicePixelRatio | 0, h = canvas.clientHeight * devicePixelRatio | 0;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      bound = null;
      const f = 1 / Math.tan((camera.fov * Math.PI) / 360), near = 0.5, far = 200;
      const proj = new Float32Array([f / (w / h), 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
      const z = norm(sub(camera.pos, camera.target)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
      const view = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, camera.pos), -dot(y, camera.pos), -dot(z, camera.pos), 1]);
      viewProj = mul(proj, view);
      gl.uniformMatrix4fv(loc.vp, false, viewProj);
      gl.uniform3fv(loc.fog, camera.fog ?? [0.36, 0.12, 0.22]); // cada escenario tiene su niebla
      const see = [];
      const walk = (node, parent) => {
        if (!node.visible) return;
        const local = compose(node.pos, node.rot, node.scale);
        const world = parent ? mul(parent, local) : local;
        if (node.shape) {
          if (node.alpha < 1) see.push([node, world]);
          else draw(null, node.shape, world, node);
        }
        for (const c of node.children) walk(c, world);
      };
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      walk(root, null);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      for (const [node, world] of see) draw(null, node.shape, world, node);
      gl.depthMask(true);
    },
    // Posición en pantalla (píxeles CSS) de un punto del mundo.
    project([px, py, pz]) {
      const m = viewProj;
      const cw = m[3] * px + m[7] * py + m[11] * pz + m[15];
      if (cw <= 0) return null;
      return {
        x: ((m[0] * px + m[4] * py + m[8] * pz + m[12]) / cw + 1) / 2 * canvas.clientWidth,
        y: (1 - (m[1] * px + m[5] * py + m[9] * pz + m[13]) / cw) / 2 * canvas.clientHeight,
      };
    },
  };
}
