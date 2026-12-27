'use strict';
/* The Omni-AGV chassis. The frame is the project's own CAD mesh; the wheels and motors are redrawn at the sizes measured from it.
   Wheel layout and speed limits come from the repo's URDF and Nav2 config. */
async function AgvModel(cv, opt = {}) {
  const gl = cv.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) return null;
  const bin = await fetch((opt.base || '') + 'assets/data/agv.bin').then(r => { if (!r.ok) throw new Error('agv.bin ' + r.status); return r.arrayBuffer(); });
  const [nv, ni] = new Uint32Array(bin, 0, 2), frame = gl.createVertexArray(); gl.bindVertexArray(frame);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Int16Array(bin, 8, nv * 4), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 8, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(bin, 8 + nv * 8, ni), gl.STATIC_DRAW);

  /* omni wheel, axis along y: two rows of 18 barrel rollers, half a step apart, on a six-spoke hub */
  const r = .1011, L = .3282, T = GL.solid(), y = [0, 1, 0], ring = (h, a, b) => [[-h, a], [-h, b], [h, b], [h, a], [-h, a]], turn = a => [[Math.cos(a), 0, Math.sin(a)], y, [-Math.sin(a), 0, Math.cos(a)]];
  const RC = .0921, barrel = [[-.0122, 0]]; for (let i = 0; i <= 6; i++) { const u = -.0122 + i * .0244 / 6; barrel.push([u, Math.sqrt(r * r - u * u) - RC]); } barrel.push([.0122, 0]);
  T.spin([0, 0, 0], y, ring(.0125, .052, .0825), 72, 0); T.spin([0, 0, 0], y, ring(.0125, .0135, .037), 40, 0); T.spin([0, 0, 0], y, ring(.017, .0135, .021), 32, 2);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 - .3, [e, , t] = turn(a), b = turn(a + Math.PI / 6)[0]; T.bar(e.map(v => v * .0445), [e, y, t], [.0085, .0105, .007], 0); T.spin(b.map(v => v * .029), y, [[-.0145, 0], [-.0145, .003], [.0145, .003], [.0145, 0]], 10, 2); }
  for (const s of [-1, 1]) for (let k = 0; k < 18; k++) {
    const a = (k + (s > 0 ? .5 : 0)) * Math.PI / 9, [e, , t] = turn(a), [f, , g] = turn(a + Math.PI / 18);
    T.spin([e[0] * RC, s * .0105, e[2] * RC], t, barrel, 14, 1); T.bar([f[0] * .0872, s * .0105, f[2] * .0872], [f, y, g], [.0062, .0072, .0022], 0);
  }
  /* motor on the wheel's axis: y runs from the wheel towards the middle of the vehicle */
  const Q = GL.solid(), can = (r0, r1, rad, tone, seg = 36) => Q.spin([0, 0, 0], y, [[L - r1, 0], [L - r1, rad], [L - r0, rad], [L - r0, 0]], seg, tone);
  can(.19, .206, .0195, 2); can(.206, .23, .021, 0); can(.23, .234, .0218, 2); can(.234, .279, .021, 0); can(.279, .283, .0218, 2); can(.283, .306, .008, 0, 20); can(.296, .305, .015, 2, 28); can(.305, .3125, .026, 0); Q.box(0, L - .256, .0225, .013, .022, .005, 2);
  const solid = d => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 16], [2, 1, 12]].forEach(([i, n, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, at); }); return { v, n: d.length / 8 }; };
  const wheel = solid(T.d), motor = solid(Q.d);

  const F = []; for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) F.push(i * .1, j * .1);
  const fl = gl.createVertexArray(); gl.bindVertexArray(fl); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(F), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const pm = GL.program(gl, `layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in float d; uniform mat4 V,W; uniform float K; out vec3 q,m; out float t; void main(){ vec4 p=W*vec4(a*K,1.); q=p.xyz; m=mat3(W)*b; t=d; gl_Position=V*p; }`,
    `in vec3 q,m; in float t; uniform vec3 E; out vec4 o; void main(){ vec3 n=dot(m,m)>.1?normalize(m):normalize(cross(dFdx(q),dFdy(q))),v=normalize(E-q); if(dot(n,v)<0.) n=-n; vec3 l=normalize(vec3(-.5,-.6,1.)),C=t<.5?vec3(.78,.85,.94):t<1.5?vec3(1.,.47,.26):vec3(.32,.40,.52);
      float d=max(0.,dot(n,l))+.35*max(0.,dot(n,normalize(vec3(.8,.4,.2)))), s=pow(max(0.,dot(n,normalize(l+v))),30.), r=pow(1.-max(0.,dot(n,v)),3.); o=vec4(C*(.2+.78*d)+s*.3+vec3(.31,.88,.75)*r*.3,1.); }`);
  const pf = GL.program(gl, `layout(location=0) in vec2 a; uniform mat4 V; uniform vec3 M; uniform float S; out float k; void main(){ vec2 p=mod(a-M.xy+4.05,8.1)-4.05; float c=cos(-M.z),s=sin(-M.z); p=vec2(c*p.x-s*p.y,s*p.x+c*p.y); gl_Position=V*vec4(p,-.1011,1.); k=smoothstep(2.1,.3,length(p)); gl_PointSize=clamp(S/gl_Position.w,1.5,8.); }`,
    `in float k; out vec4 o; void main(){ if(length(gl_PointCoord-.5)>.5) discard; o=vec4(.31,.7,.85,k*.75); }`);
  const AL = [Math.PI, -Math.PI / 3, Math.PI / 3];
  const view = { yaw: -.65, pitch: .5, min: -.05, max: 1.5, held: 0 }, api = { v: [0, 0, 0], apart: 0, speeds: [0, 0, 0], onframe: opt.onframe || (() => {}) };
  const spin = [0, 0, 0], cur = [0, 0, 0], pose = [0, 0, 0]; let apart = 0;
  const draw = dt => {
    const e = dt ? Math.min(1, dt * 4) : 1; for (let i = 0; i < 3; i++) cur[i] += (api.v[i] - cur[i]) * e; apart += (api.apart - apart) * e;
    const [vx, vy, w] = cur; AL.forEach((a, i) => { api.speeds[i] = (-Math.sin(a) * vx + Math.cos(a) * vy + L * w) / r; spin[i] += api.speeds[i] * dt; });
    pose[2] += w * dt; const c = Math.cos(pose[2]), s = Math.sin(pose[2]); pose[0] += (c * vx - s * vy) * dt; pose[1] += (s * vx + c * vy) * dt;
    if (view.held > 0) view.held -= dt; else if (!api.v.some(Boolean)) view.yaw += dt * .16;
    const asp = cv.width / cv.height, wide = asp > 1.2, dist = (1.12 + apart * .55) * Math.max(1, 1.3 / asp), E = [Math.cos(view.yaw) * Math.cos(view.pitch) * dist, Math.sin(view.yaw) * Math.cos(view.pitch) * dist, Math.sin(view.pitch) * dist];
    const V = GL.mul(GL.persp(.75, asp, .05, 20, 0, wide ? .2 : 0), GL.look(E, [0, 0, -.02]));
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(pm.p); gl.uniformMatrix4fv(pm.u.V, false, V); gl.uniform3fv(pm.u.E, E);
    gl.uniform1f(pm.u.K, 1 / 20000); gl.uniformMatrix4fv(pm.u.W, false, GL.place([0, 0, apart * .16], Math.PI / 2, 0, 1)); gl.bindVertexArray(frame); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0);
    gl.uniform1f(pm.u.K, 1);
    AL.forEach((a, i) => { for (const [m, R, turn] of [[wheel, L + apart * .17, spin[i]], [motor, L + apart * .06, 0]]) { gl.uniformMatrix4fv(pm.u.W, false, GL.place([R * Math.cos(a), R * Math.sin(a), 0], a + Math.PI / 2, turn, 1)); gl.bindVertexArray(m.v); gl.drawArrays(gl.TRIANGLES, 0, m.n); } });
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE); gl.useProgram(pf.p); gl.uniformMatrix4fv(pf.u.V, false, V); gl.uniform3f(pf.u.M, ((pose[0] % 8.1) + 8.1) % 8.1, ((pose[1] % 8.1) + 8.1) % 8.1, pose[2]); gl.uniform1f(pf.u.S, cv.height * .009); gl.bindVertexArray(fl); gl.drawArrays(gl.POINTS, 0, F.length / 2);
    api.onframe(api);
  };
  api.view = view; api.draw = () => draw(0);
  GL.stage(cv, draw, view); draw(0); cv.classList.add('ready');
  return api;
}
