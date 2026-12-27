'use strict';
/* Small WebGL2 helpers shared by terrain.js and model.js. */
const GL = {
  program(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); }
    return { p, u };
  },
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  /* ox, oy move the picture's centre, in half-screens */
  persp(fov, asp, n, f, ox = 0, oy = 0) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, -ox, -oy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
  look(e, c) {
    const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const z = nrm(e.map((v, i) => v - c[i])), x = nrm(cross([0, 0, 1], z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  },
  /* place and turn an object: translate(t) * rotateZ(yaw) * rotateY(roll) * scale(s) */
  place(t, yaw, roll, s) {
    const c = Math.cos(yaw), n = Math.sin(yaw), a = Math.cos(roll), b = Math.sin(roll);
    return new Float32Array([c * a * s, n * a * s, -b * s, 0, -n * s, c * s, 0, 0, c * b * s, n * b * s, a * s, 0, t[0], t[1], t[2], 1]);
  },
  /* triangle builder: 8 numbers per corner (position, tone, normal, spare) */
  solid() {
    const d = [], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    return {
      d,
      /* box with its own axes: centre, three unit directions, three half sizes */
      bar(c, ax, h, tone) {
        for (let k = 0; k < 3; k++) for (const s of [1, -1]) {
          const n = ax[k].map(v => v * s), u = ax[(k + 1) % 3], v = ax[(k + 2) % 3], hu = h[(k + 1) % 3], hv = h[(k + 2) % 3];
          for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) d.push(...[0, 1, 2].map(i => c[i] + n[i] * h[k] + u[i] * a * hu + v[i] * b * hv), tone, ...n, 0);
        }
      },
      box(x, y, z, a, b, c, tone) { this.bar([x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [a, b, c], tone); },
      /* profile of [along, radius] pairs spun around an axis */
      spin(c, axis, prof, seg, tone) {
        const p = cross(axis, Math.abs(axis[2]) < .9 ? [0, 0, 1] : [1, 0, 0]), l = Math.hypot(...p); p.forEach((v, i) => { p[i] = v / l; }); const q = cross(axis, p);
        for (let j = 1; j < prof.length; j++) {
          const [u0, r0] = prof[j - 1], [u1, r1] = prof[j], m = Math.hypot(u1 - u0, r1 - r0) || 1, na = (r0 - r1) / m, nr = (u1 - u0) / m;
          const at = (t, u, r) => { const e = [0, 1, 2].map(i => p[i] * Math.cos(t) + q[i] * Math.sin(t)); return [...e.map((v, i) => c[i] + axis[i] * u + v * r), tone, ...e.map((v, i) => v * nr + axis[i] * na), 0]; };
          for (let i = 0; i < seg; i++) { const a = i / seg * 6.28319, b = (i + 1) / seg * 6.28319; d.push(...at(a, u0, r0), ...at(b, u0, r0), ...at(b, u1, r1), ...at(a, u0, r0), ...at(b, u1, r1), ...at(a, u1, r1)); }
        }
      },
    };
  },
  /* size the canvas, run draw() only while visible, turn the view on drag, and soften the picture if the device can't keep up */
  stage(cv, draw, view) {
    let on = false, id = 0, last = 0, sharp = 1, frames = 0, spent = 0;
    const small = matchMedia('(max-width:700px)').matches, dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
    const size = () => { const w = Math.round(cv.clientWidth * dpr * sharp), h = Math.round(cv.clientHeight * dpr * sharp); if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; } };
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const loop = t => { id = 0; if (!on || document.hidden) return; const dt = Math.min(.05, (t - last) / 1000); spent += t - last; last = t; if (++frames === 45) { if (spent / 45 > 36 && sharp > .5) sharp *= .75; frames = spent = 0; } size(); draw(calm ? 0 : dt); id = requestAnimationFrame(loop); };
    const go = () => { if (!id && on && !document.hidden) { last = performance.now(); id = requestAnimationFrame(loop); } };
    const seen = new IntersectionObserver(([e]) => { on = e.isIntersecting; go(); }); seen.observe(cv);
    document.addEventListener('visibilitychange', go);
    let drag = null;
    cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); cv.classList.add('drag'); });
    cv.addEventListener('pointermove', e => { if (!drag) return; view.yaw -= (e.clientX - drag[0]) * .006; view.pitch = Math.max(view.min, Math.min(view.max, view.pitch + (e.clientY - drag[1]) * .004)); drag = [e.clientX, e.clientY]; view.held = 2.5; });
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { drag = null; cv.classList.remove('drag'); });
    size();
  },
};
